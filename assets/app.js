// EdutechHub Archive 中央控制頁邏輯（純前端、零建置、零後端）
// 功能：即時搜尋（標題/簡介/關鍵字/分類/特色）、分類 chips、只看釘選、
// 釘選置頂、最近開啟、QR Modal（含下載 PNG）、複製連結 Toast、深淺色。
// 降級：Lucide / QRCode CDN 載入失敗時改用 emoji 圖示與純網址顯示；
// localStorage 全部 try-catch，隱私模式或配額滿也不會讓頁面壞掉。
(function () {
  "use strict";
  var TOOLS = Array.isArray(window.TOOLS) ? window.TOOLS : [];
  var CATS = Array.isArray(window.TOOL_CATEGORIES) ? window.TOOL_CATEGORIES : [];
  var catById = {};
  CATS.forEach(function (c) { catById[c.id] = c; });

  // ---------- localStorage 容錯 ----------
  function lsGet(key, fallback) {
    try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
    catch (e) { return fallback; }
  }
  function lsSet(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 忽略 */ }
  }
  function validIds(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(function (id) {
      return TOOLS.some(function (t) { return t.id === id; });
    });
  }
  var pinned = validIds(lsGet("edutech-pinned", []));
  var recent = validIds(lsGet("edutech-recent", []));

  var state = { query: "", category: "all", pinnedOnly: false };

  // ---------- 工具網址：動態解析，倉庫改名／換網域也不失效 ----------
  function toolUrl(tool) {
    if (/^https?:\/\//i.test(tool.path)) return tool.path;
    return new URL(tool.path, window.location.href).href;
  }

  // ---------- 搜尋：子字串優先，退回模糊（子序列）比對；多關鍵字 AND ----------
  function fuzzyMatch(query, text) {
    if (!query) return true;
    var q = query.toLowerCase(), t = text.toLowerCase();
    if (t.indexOf(q) !== -1) return true;
    var i = 0;
    for (var j = 0; j < t.length && i < q.length; j++) {
      if (t[j] === q[i]) i++;
    }
    return i === q.length;
  }
  function matches(tool) {
    if (state.category !== "all" && tool.category !== state.category) return false;
    if (state.pinnedOnly && pinned.indexOf(tool.id) === -1) return false;
    if (!state.query) return true;
    var cat = catById[tool.category];
    var hay = [tool.name, tool.desc, tool.keywords || "",
               (tool.features || []).join(" "),
               cat ? cat.name : "", tool.year || "", tool.id].join(" ");
    return state.query.split(/\s+/).filter(Boolean).every(function (w) {
      return fuzzyMatch(w, hay);
    });
  }

  // ---------- DOM ----------
  var $ = function (id) { return document.getElementById(id); };
  var groupsEl = $("groups"), chipsEl = $("chips"), searchEl = $("search"),
      searchClear = $("searchClear"), emptyEl = $("empty"),
      recentSection = $("recentSection"), recentGrid = $("recentGrid"),
      resultCount = $("resultCount"), pinnedOnlyBtn = $("pinnedOnly"),
      pinnedCount = $("pinnedCount");

  function refreshIcons() {
    if (window.lucide && typeof lucide.createIcons === "function") {
      try { lucide.createIcons(); document.body.classList.remove("no-lucide"); return; }
      catch (e) { /* 落到降級 */ }
    }
    document.body.classList.add("no-lucide");
  }
  function safeIcon(name) { return /^[a-z0-9-]+$/.test(name || "") ? name : "wrench"; }
  function applyCatColor(el, cat) {
    if (!cat) return;
    el.classList.add("cat-colored");
    el.style.setProperty("--cat-light", cat.color || "#0e7c86");
    el.style.setProperty("--cat-dark", cat.colorDark || cat.color || "#2dd4bf");
    el.style.setProperty("--cat-2", cat.color2 || cat.color || "#173a7d");
  }

  // ---------- 卡片 ----------
  function cardEl(tool, index) {
    var cat = catById[tool.category] || { name: "未分類", color: "#0e7c86" };
    var isPinned = pinned.indexOf(tool.id) !== -1;
    var card = document.createElement("article");
    card.className = "card";
    card.style.setProperty("--i", index || 0);
    applyCatColor(card, cat);
    card.innerHTML =
      '<div class="card-top">' +
        '<span class="icon-badge" aria-hidden="true"><i data-lucide="' + safeIcon(tool.icon) + '"></i>' +
        '<span class="icon-fallback"></span></span>' +
        "<h3></h3>" +
        '<button type="button" class="pin-btn' + (isPinned ? " pinned" : "") + '"' +
          ' aria-pressed="' + isPinned + '">' +
          '<i data-lucide="pin" aria-hidden="true"></i>' +
          '<span class="icon-fallback" aria-hidden="true">' + (isPinned ? "📌" : "📍") + "</span></button>" +
      "</div>" +
      '<div class="meta"><span class="cat"></span>' +
        '<span class="year">' + (tool.year ? tool.year + " 年" : "典藏作品") + "</span>" +
        (isPinned ? '<span class="pinned-tag">📌 已釘選</span>' : "") +
      "</div>" +
      "<p></p>" +
      '<ul class="features"></ul>' +
      '<div class="actions">' +
        '<a class="btn btn-open" target="_blank" rel="noopener">' +
          '<i data-lucide="external-link" aria-hidden="true"></i>' +
          '<span class="icon-fallback" aria-hidden="true">↗</span>開啟工具</a>' +
        '<button type="button" class="btn btn-ghost btn-qr">' +
          '<i data-lucide="qr-code" aria-hidden="true"></i>' +
          '<span class="icon-fallback" aria-hidden="true">▦</span>QR Code</button>' +
        '<button type="button" class="btn btn-ghost btn-copy">' +
          '<i data-lucide="link" aria-hidden="true"></i>' +
          '<span class="icon-fallback" aria-hidden="true">🔗</span>複製連結</button>' +
      "</div>";
    card.querySelector(".icon-fallback").textContent = tool.fallback || "🧰";
    card.querySelector("h3").textContent = tool.name;
    card.querySelector(".cat").textContent = cat.name;
    card.querySelector("p").textContent = tool.desc;
    var feat = card.querySelector(".features");
    (tool.features || []).slice(0, 4).forEach(function (f) {
      var li = document.createElement("li");
      li.textContent = f;
      feat.appendChild(li);
    });
    if (!feat.children.length) feat.remove();

    var pinBtn = card.querySelector(".pin-btn");
    pinBtn.setAttribute("aria-label",
      (isPinned ? "取消釘選「" : "釘選置頂「") + tool.name + "」");
    pinBtn.title = isPinned ? "取消釘選" : "釘選置頂";
    pinBtn.dataset.pinFor = tool.id;
    pinBtn.addEventListener("click", function () { togglePin(tool.id); });

    var open = card.querySelector(".btn-open");
    open.href = toolUrl(tool);
    open.setAttribute("aria-label", "開啟工具「" + tool.name + "」（新分頁）");
    open.addEventListener("click", function () { remember(tool.id); });

    var qrBtn = card.querySelector(".btn-qr");
    qrBtn.setAttribute("aria-label", "顯示「" + tool.name + "」的 QR Code");
    qrBtn.addEventListener("click", function () { showQr(tool, qrBtn); });

    var copyBtn = card.querySelector(".btn-copy");
    copyBtn.setAttribute("aria-label", "複製「" + tool.name + "」的連結");
    copyBtn.addEventListener("click", function () { copyLink(tool); });
    return card;
  }

  function remember(id) {
    recent = [id].concat(recent.filter(function (x) { return x !== id; })).slice(0, 6);
    lsSet("edutech-recent", recent);
  }
  function togglePin(id) {
    var tool = TOOLS.filter(function (t) { return t.id === id; })[0];
    var nowPinned;
    if (pinned.indexOf(id) !== -1) {
      pinned = pinned.filter(function (x) { return x !== id; });
      nowPinned = false;
    } else {
      pinned.push(id);
      nowPinned = true;
    }
    lsSet("edutech-pinned", pinned);
    render();
    // 重新渲染後把焦點還給同一顆釘選鈕，鍵盤操作不中斷
    var btn = document.querySelector('[data-pin-for="' + id + '"]');
    if (btn) btn.focus();
    toast(nowPinned ? "📌 已釘選置頂：" + (tool ? tool.name : id)
                    : "已取消釘選：" + (tool ? tool.name : id));
  }
  function sortedTools(list) {
    // 釘選者置頂（依釘選先後），其餘維持 data/tools.js 原順序（穩定排序）
    return list.slice().sort(function (a, b) {
      var pa = pinned.indexOf(a.id), pb = pinned.indexOf(b.id);
      if (pa === -1 && pb === -1) return 0;
      if (pa === -1) return 1;
      if (pb === -1) return -1;
      return pa - pb;
    });
  }

  // ---------- 分類 chips（只建一次，篩選時只更新狀態，保留鍵盤焦點） ----------
  var chipBtns = {};
  (function buildChips() {
    var defs = [{ id: "all", name: "全部工具", n: TOOLS.length, cat: null }]
      .concat(CATS.map(function (c) {
        return { id: c.id, name: c.name, cat: c,
                 n: TOOLS.filter(function (t) { return t.category === c.id; }).length };
      }));
    defs.forEach(function (d) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip";
      b.setAttribute("aria-pressed", "false");
      if (d.cat) applyCatColor(b, d.cat);
      else { b.style.setProperty("--cat-light", "#173a7d");
             b.style.setProperty("--cat-dark", "#7aa7f5");
             b.style.setProperty("--cat-2", "#0e7c86");
             b.classList.add("cat-colored"); }
      var dot = document.createElement("span");
      dot.className = "dot"; dot.setAttribute("aria-hidden", "true");
      var n = document.createElement("span");
      n.className = "n"; n.textContent = d.n;
      b.appendChild(dot);
      b.appendChild(document.createTextNode(d.name));
      b.appendChild(n);
      b.setAttribute("aria-label", "只顯示分類「" + d.name + "」，共 " + d.n + " 個工具");
      b.addEventListener("click", function () { state.category = d.id; render(); });
      chipBtns[d.id] = b;
      chipsEl.appendChild(b);
    });
  })();
  function syncChips() {
    Object.keys(chipBtns).forEach(function (id) {
      var on = state.category === id;
      chipBtns[id].classList.toggle("on", on);
      chipBtns[id].setAttribute("aria-pressed", String(on));
    });
    pinnedOnlyBtn.classList.toggle("on", state.pinnedOnly);
    pinnedOnlyBtn.setAttribute("aria-pressed", String(state.pinnedOnly));
    pinnedCount.textContent = pinned.length;
  }

  // ---------- 主渲染 ----------
  function render() {
    syncChips();

    var showRecent = !state.query && state.category === "all" &&
                     !state.pinnedOnly && recent.length > 0;
    recentSection.hidden = !showRecent;
    recentGrid.innerHTML = "";
    if (showRecent) {
      recent.map(function (id) {
        return TOOLS.filter(function (t) { return t.id === id; })[0];
      }).filter(Boolean).forEach(function (t, i) {
        recentGrid.appendChild(cardEl(t, i));
      });
    }

    groupsEl.innerHTML = "";
    var visible = 0, stagger = 0;
    CATS.forEach(function (cat) {
      var list = sortedTools(TOOLS.filter(function (t) {
        return t.category === cat.id && matches(t);
      }));
      if (!list.length) return;
      visible += list.length;
      var sec = document.createElement("section");
      sec.className = "group";
      sec.setAttribute("aria-label", cat.name);
      applyCatColor(sec, cat);
      var h = document.createElement("h2");
      h.innerHTML = '<span class="group-icon" aria-hidden="true">' +
        '<i data-lucide="' + safeIcon(cat.icon) + '"></i>' +
        '<span class="icon-fallback">📂</span></span>';
      h.appendChild(document.createTextNode(cat.name));
      var cnt = document.createElement("span");
      cnt.className = "count";
      cnt.textContent = list.length + " 個工具";
      h.appendChild(cnt);
      var grid = document.createElement("div");
      grid.className = "grid";
      list.forEach(function (t) { grid.appendChild(cardEl(t, stagger++ % 12)); });
      sec.appendChild(h);
      sec.appendChild(grid);
      groupsEl.appendChild(sec);
    });

    emptyEl.hidden = visible !== 0;
    var filtering = state.query || state.category !== "all" || state.pinnedOnly;
    resultCount.textContent = filtering
      ? "符合條件的工具：" + visible + " / " + TOOLS.length + " 個" +
        (state.pinnedOnly && pinned.length === 0 ? "（尚未釘選任何工具，點卡片右上角圖釘即可釘選）" : "")
      : "共 " + TOOLS.length + " 個工具、" + CATS.length + " 個分類" +
        (pinned.length ? "，已釘選 " + pinned.length + " 個置頂" : "");
    refreshIcons();
  }

  // ---------- Hero 統計 ----------
  (function stats() {
    var years = TOOLS.map(function (t) { return t.year; }).filter(Boolean);
    var range = years.length
      ? Math.min.apply(null, years) + "–" + Math.max.apply(null, years) : "—";
    var items = [
      [TOOLS.length, "個自製工具"],
      [CATS.length, "個分類"],
      [range, "典藏年份"],
      ["0", "第三方後端連線"]
    ];
    $("stats").innerHTML = items.map(function (it) {
      return '<span class="stat"><b>' + it[0] + "</b>" + it[1] + "</span>";
    }).join("");
  })();

  // ---------- 搜尋與快捷鍵 ----------
  var searchTimer = null;
  searchEl.addEventListener("input", function () {
    searchClear.hidden = !searchEl.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(function () {
      state.query = searchEl.value.trim();
      render();
    }, 60);
  });
  function clearSearch() {
    searchEl.value = "";
    searchClear.hidden = true;
    state.query = "";
    render();
  }
  searchClear.addEventListener("click", function () { clearSearch(); searchEl.focus(); });
  $("emptyClear").addEventListener("click", function () {
    state.category = "all";
    state.pinnedOnly = false;
    clearSearch();
    searchEl.focus();
  });
  pinnedOnlyBtn.addEventListener("click", function () {
    state.pinnedOnly = !state.pinnedOnly;
    render();
  });
  $("recentClear").addEventListener("click", function () {
    recent = [];
    lsSet("edutech-recent", recent);
    render();
    toast("已清除最近開啟紀錄");
  });
  document.addEventListener("keydown", function (e) {
    var el = document.activeElement;
    var typing = el && /INPUT|TEXTAREA|SELECT/.test(el.tagName);
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault(); searchEl.focus(); searchEl.select();
    } else if (e.key === "/" && !typing && modal.hidden) {
      e.preventDefault(); searchEl.focus();
    } else if (e.key === "Escape") {
      if (!modal.hidden) { closeQr(); return; }
      if (state.query || searchEl.value) { clearSearch(); }
      if (typing) searchEl.blur();
    }
  });

  // ---------- 深淺色切換 ----------
  var themeBtn = $("themeToggle"), themeLabel = $("themeLabel"), themeIcon = $("themeIcon");
  function syncTheme() {
    var dark = document.documentElement.dataset.theme === "dark";
    themeLabel.textContent = dark ? "淺色" : "深色";
    themeBtn.setAttribute("aria-pressed", String(dark));
    themeBtn.setAttribute("aria-label", dark ? "切換為淺色模式" : "切換為深色模式");
    themeIcon.innerHTML = '<i data-lucide="' + (dark ? "sun" : "moon") + '"></i>' +
      '<span class="icon-fallback">' + (dark ? "☀️" : "🌙") + "</span>";
    refreshIcons();
  }
  themeBtn.addEventListener("click", function () {
    var dark = document.documentElement.dataset.theme === "dark";
    if (dark) delete document.documentElement.dataset.theme;
    else document.documentElement.dataset.theme = "dark";
    try { localStorage.setItem("edutech-theme", dark ? "light" : "dark"); }
    catch (e) { /* 忽略 */ }
    syncTheme();
  });

  // ---------- QR Code Modal（高對比白底、可下載 PNG、焦點管理） ----------
  var modal = $("qrModal"), qrBox = $("qrBox"),
      qrDownload = $("qrDownload"), qrCopy = $("qrCopy");
  var qrTool = null, qrReturnFocus = null;
  function showQr(tool, trigger) {
    qrTool = tool;
    qrReturnFocus = trigger || document.activeElement;
    var url = toolUrl(tool);
    $("qrTitle").textContent = tool.name;
    $("qrUrl").textContent = url;
    qrBox.innerHTML = "";
    var ok = false;
    if (window.QRCode) {
      try {
        new QRCode(qrBox, { text: url, width: 320, height: 320,
          colorDark: "#0b1e42", colorLight: "#ffffff",
          correctLevel: QRCode.CorrectLevel.M });
        ok = true;
      } catch (e) { ok = false; }
    }
    if (!ok) {
      qrBox.innerHTML = '<p>QR Code 套件載入失敗（可能離線）。<br>' +
        "請直接輸入下方網址，或重新整理頁面再試一次。</p>";
    }
    qrDownload.disabled = !ok;
    modal.hidden = false;
    refreshIcons();
    $("qrClose").focus();
  }
  function closeQr() {
    modal.hidden = true;
    if (qrReturnFocus && document.contains(qrReturnFocus)) qrReturnFocus.focus();
    qrReturnFocus = null;
  }
  $("qrClose").addEventListener("click", closeQr);
  modal.addEventListener("click", function (e) { if (e.target === modal) closeQr(); });
  modal.addEventListener("keydown", function (e) {
    if (e.key !== "Tab") return;
    var focusables = modal.querySelectorAll("button:not([disabled])");
    if (!focusables.length) return;
    var first = focusables[0], last = focusables[focusables.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault(); last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault(); first.focus();
    }
  });
  qrDownload.addEventListener("click", function () {
    if (!qrTool) return;
    // qrcodejs 會同時產生 canvas 與 img；優先用 canvas，退回 img
    var canvas = qrBox.querySelector("canvas");
    var img = qrBox.querySelector("img");
    var dataUrl = null;
    try {
      if (canvas && canvas.toDataURL) dataUrl = canvas.toDataURL("image/png");
      else if (img && img.src) dataUrl = img.src;
    } catch (e) { dataUrl = null; }
    if (!dataUrl) { toast("此瀏覽器無法產生 PNG，請截圖或複製連結"); return; }
    // 加白邊留白（quiet zone）再輸出，掃描更可靠
    var image = new Image();
    image.onload = function () {
      try {
        var pad = 48, size = 720;
        var out = document.createElement("canvas");
        out.width = size + pad * 2;
        out.height = size + pad * 2;
        var ctx = out.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, out.width, out.height);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(image, pad, pad, size, size);
        triggerDownload(out.toDataURL("image/png"));
      } catch (e) { triggerDownload(dataUrl); }
    };
    image.onerror = function () { triggerDownload(dataUrl); };
    image.src = dataUrl;
    function triggerDownload(href) {
      var a = document.createElement("a");
      a.href = href;
      a.download = qrTool.id + "-qr.png";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      toast("已下載 QR Code PNG：" + qrTool.name);
    }
  });
  qrCopy.addEventListener("click", function () { if (qrTool) copyLink(qrTool); });

  // ---------- 複製連結 + Toast ----------
  var toastTimer = null;
  function toast(msg) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, 2600);
  }
  function copyLink(tool) {
    var url = toolUrl(tool);
    function done() { toast("🔗 已複製連結：" + tool.name); }
    function fallback() {
      var ta = document.createElement("textarea");
      ta.value = url;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand("copy"); done(); }
      catch (e) { toast("複製失敗，網址：" + url); }
      document.body.removeChild(ta);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, fallback);
    } else fallback();
  }

  syncTheme();
  render();
})();
