'use strict';
/* 遊戲化六維學習系統
   名單與分數可在介面編輯，保存在 localStorage；可匯入/匯出 JSON、CSV。
   首次開啟（或恢復範例）使用中性範例名單。 */
const STORAGE_KEY = 'six-dimension-learning-v1';
const STAT_KEYS = ['str', 'int', 'foc', 'mor', 'coop', 'cre'];
const statNames = { str: '體力 (STR)', int: '智力 (INT)', foc: '專注 (FOC)', mor: '品德 (MOR)', coop: '合作 (COOP)', cre: '創意 (CRE)' };
const statColors = { str: '#dc2626', int: '#2563eb', foc: '#9333ea', mor: '#d97706', coop: '#16a34a', cre: '#db2777' };

const SAMPLE = [
  { name: '學生01', stats: { str: 15, int: 20, foc: 18, mor: 10, coop: 12, cre: 8 } },
  { name: '學生02', stats: { str: 10, int: 12, foc: 14, mor: 15, coop: 18, cre: 10 } },
  { name: '學生03', stats: { str: 22, int: 15, foc: 16, mor: 21, coop: 19, cre: 15 } },
  { name: '學生04', stats: { str: 18, int: 28, foc: 20, mor: 16, coop: 22, cre: 25 } },
  { name: '學生05', stats: { str: 12, int: 22, foc: 25, mor: 22, coop: 25, cre: 18 } }
];

const levelTiers = [ // 由高至低
  { score: 100, title: '大師級', level: 6 },
  { score: 70, title: '高階鬥士', level: 5 },
  { score: 45, title: '精英挑戰者', level: 4 },
  { score: 25, title: '熟練冒險者', level: 3 },
  { score: 10, title: '初階冒險者', level: 2 },
  { score: 0, title: '新手學徒', level: 1 }
];
const jobTiers = [
  { name: '智者 (Sage)', skill: '可提供一次作業提示或考試加分卷。', condition: s => s.int >= 25 && s.cre >= 15 },
  { name: '守護者 (Guardian)', skill: '可保護組員免於被懲罰一次。', condition: s => s.str >= 20 && s.mor >= 15 },
  { name: '協作者 (Diplomat)', skill: '組內衝突時可進行協調並獲加分。', condition: s => s.coop >= 20 && s.mor >= 20 },
  { name: '專注大師 (Focused)', skill: '可為全組爭取一次專注加時。', condition: s => s.foc >= 25 && s.int >= 15 },
  { name: '創意工匠 (Creator)', skill: '作品展示時可獲得一次額外發表機會。', condition: s => s.cre >= 25 && s.coop >= 15 }
];

let students = [];
let editingId = null;
const $ = id => document.getElementById(id);
const clampStat = v => Math.max(0, Math.min(999, Math.round(Number(v) || 0)));
const uid = () => 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

function normalize(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const name = String(raw.name ?? '').trim().slice(0, 30);
  if (!name) return null;
  const src = raw.stats && typeof raw.stats === 'object' ? raw.stats : raw;
  const stats = {};
  STAT_KEYS.forEach(k => { stats[k] = clampStat(src[k] ?? 10); });
  return { id: typeof raw.id === 'string' && raw.id ? raw.id : uid(), name, stats };
}
function load() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (Array.isArray(parsed)) {
      students = parsed.map(normalize).filter(Boolean);
      // 去除重複 id
      const seen = new Set();
      students.forEach(s => { if (seen.has(s.id)) s.id = uid(); seen.add(s.id); });
      return;
    }
  } catch (e) { /* 損壞資料改用範例 */ }
  students = SAMPLE.map(normalize);
}
function save(showError) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(students)); return true; }
  catch (e) { if (showError) toast('⚠️ 本機儲存失敗（空間不足或瀏覽器限制），請先匯出備份'); return false; }
}
let toastTimer = null;
function toast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2600);
}

const totalOf = s => STAT_KEYS.reduce((a, k) => a + s.stats[k], 0);
function levelInfo(total) {
  const idx = levelTiers.findIndex(t => total >= t.score);
  const tier = levelTiers[idx === -1 ? levelTiers.length - 1 : idx];
  const next = idx > 0 ? levelTiers[idx - 1] : null;
  return { ...tier, next };
}
const jobOf = s => jobTiers.find(j => j.condition(s.stats)) || null;

function render() {
  const q = $('search').value.trim().toLowerCase();
  const sort = $('sortBy').value;
  let list = students.filter(s => !q || s.name.toLowerCase().includes(q));
  if (sort === 'total') list = [...list].sort((a, b) => totalOf(b) - totalOf(a));
  if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name, 'zh-Hant'));

  const board = $('student-dashboard');
  board.innerHTML = '';
  $('empty').hidden = list.length > 0;

  list.forEach(student => {
    const total = totalOf(student);
    const lv = levelInfo(total);
    const job = jobOf(student);
    const topStat = STAT_KEYS.reduce((a, b) => student.stats[a] >= student.stats[b] ? a : b);
    const pct = lv.next ? Math.min(100, Math.round((total - lv.score) / (lv.next.score - lv.score) * 100)) : 100;

    const card = document.createElement('article');
    card.className = 'student-card';
    card.style.borderTopColor = statColors[topStat];

    const head = document.createElement('div'); head.className = 'card-header';
    const nameEl = document.createElement('div'); nameEl.className = 'student-name'; nameEl.textContent = student.name;
    const lvEl = document.createElement('div'); lvEl.className = 'student-level';
    lvEl.textContent = `Lv.${lv.level} ${lv.title}`;
    head.append(nameEl, lvEl);

    const totalEl = document.createElement('div'); totalEl.className = 'total';
    totalEl.innerHTML = '總分 <b></b>';
    totalEl.querySelector('b').textContent = total;
    const bar = document.createElement('div'); bar.className = 'progress';
    bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuenow', pct);
    bar.setAttribute('aria-valuemin', '0'); bar.setAttribute('aria-valuemax', '100');
    bar.setAttribute('aria-label', `${student.name} 升級進度`);
    const fill = document.createElement('i'); fill.style.width = pct + '%'; bar.appendChild(fill);
    const hint = document.createElement('div'); hint.className = 'next-hint';
    hint.textContent = lv.next ? `再 ${lv.next.score - total} 分升上 Lv.${lv.next.level}「${lv.next.title}」` : '已達最高等級 🎉';

    const grid = document.createElement('div'); grid.className = 'stats-grid';
    STAT_KEYS.forEach(k => {
      const item = document.createElement('div'); item.className = 'stat-item';
      const icon = document.createElement('span'); icon.className = 'stat-icon'; icon.style.background = statColors[k];
      const nm = document.createElement('span'); nm.className = 'stat-name'; nm.textContent = statNames[k];
      const minus = document.createElement('button'); minus.type = 'button'; minus.className = 'step'; minus.textContent = '−';
      minus.setAttribute('aria-label', `${student.name} ${statNames[k]} 減 1 分`);
      minus.addEventListener('click', () => adjust(student.id, k, -1));
      const val = document.createElement('span'); val.className = 'stat-value'; val.textContent = student.stats[k];
      const plus = document.createElement('button'); plus.type = 'button'; plus.className = 'step'; plus.textContent = '+';
      plus.setAttribute('aria-label', `${student.name} ${statNames[k]} 加 1 分`);
      plus.addEventListener('click', () => adjust(student.id, k, 1));
      item.append(icon, nm, minus, val, plus);
      grid.appendChild(item);
    });

    const jobEl = document.createElement('div');
    jobEl.className = 'job-info' + (job ? '' : ' none');
    const jt = document.createElement('div'); jt.className = 'job-title';
    jt.textContent = job ? `🛡️ ${job.name}` : '尚未轉職';
    const js = document.createElement('div'); js.className = 'job-skill';
    js.textContent = job ? `✨ 技能：${job.skill}` : '特定能力組合達標後自動轉職。';
    jobEl.append(jt, js);

    const actions = document.createElement('div'); actions.className = 'card-actions';
    const edit = document.createElement('button'); edit.type = 'button'; edit.className = 'btn'; edit.textContent = '✏️ 編輯 / 改名';
    edit.addEventListener('click', () => openEditor(student.id));
    const del = document.createElement('button'); del.type = 'button'; del.className = 'btn danger'; del.textContent = '刪除';
    del.setAttribute('aria-label', `刪除 ${student.name}`);
    del.addEventListener('click', () => removeStudent(student.id));
    actions.append(edit, del);

    card.append(head, totalEl, bar, hint, grid, jobEl, actions);
    board.appendChild(card);
  });

  const avg = students.length ? Math.round(students.reduce((a, s) => a + totalOf(s), 0) / students.length) : 0;
  const jobs = students.filter(s => jobOf(s)).length;
  $('summary').innerHTML = '';
  [[`${students.length}`, '位冒險者'], [`${avg}`, '平均總分'], [`${jobs}`, '位已轉職']].forEach(([n, label]) => {
    const span = document.createElement('span');
    const b = document.createElement('b'); b.textContent = n;
    span.append(b, document.createTextNode(' ' + label));
    $('summary').appendChild(span);
  });
}

function adjust(id, key, delta) {
  const s = students.find(x => x.id === id); if (!s) return;
  const before = levelInfo(totalOf(s)).level;
  s.stats[key] = clampStat(s.stats[key] + delta);
  save(true); render();
  const after = levelInfo(totalOf(s)).level;
  if (after > before) toast(`🎉 ${s.name} 升級到 Lv.${after}！`);
}
function removeStudent(id) {
  const s = students.find(x => x.id === id); if (!s) return;
  if (!confirm(`確定刪除「${s.name}」嗎？`)) return;
  students = students.filter(x => x.id !== id);
  save(true); render(); toast(`已刪除 ${s.name}`);
}

/* 編輯對話框 */
function buildStatFields() {
  const wrap = $('statFields'); wrap.innerHTML = '';
  STAT_KEYS.forEach(k => {
    const label = document.createElement('label');
    label.textContent = statNames[k];
    const input = document.createElement('input');
    input.type = 'number'; input.min = '0'; input.max = '999'; input.id = 'f_' + k; input.value = '10';
    label.appendChild(input); wrap.appendChild(label);
  });
}
function openEditor(id) {
  editingId = id || null;
  const s = id ? students.find(x => x.id === id) : null;
  $('editorTitle').textContent = s ? `編輯：${s.name}` : '新增學生';
  $('deleteBtn').style.visibility = s ? 'visible' : 'hidden';
  $('fName').value = s ? s.name : `學生${String(students.length + 1).padStart(2, '0')}`;
  STAT_KEYS.forEach(k => { $('f_' + k).value = s ? s.stats[k] : 10; });
  $('editor').showModal();
  $('fName').select();
}
$('editorForm').addEventListener('submit', e => {
  e.preventDefault();
  const name = $('fName').value.trim();
  if (!name) { toast('請輸入姓名'); return; }
  const stats = {}; STAT_KEYS.forEach(k => { stats[k] = clampStat($('f_' + k).value); });
  if (editingId) {
    const s = students.find(x => x.id === editingId);
    if (s) { s.name = name; s.stats = stats; }
    toast(`已儲存 ${name}`);
  } else {
    students.push({ id: uid(), name, stats });
    toast(`已新增 ${name}`);
  }
  save(true); render(); $('editor').close();
});
$('cancelBtn').addEventListener('click', () => $('editor').close());
$('deleteBtn').addEventListener('click', () => {
  if (!editingId) return;
  $('editor').close(); removeStudent(editingId);
});
$('addBtn').addEventListener('click', () => openEditor(null));

/* 匯出 / 匯入 */
function download(filename, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a'); a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const csvCell = v => `"${String(v).replace(/"/g, '""')}"`;
$('exportJsonBtn').addEventListener('click', () => {
  download('six-dimension-students.json', JSON.stringify(students.map(({ name, stats }) => ({ name, stats })), null, 2), 'application/json');
  toast('已匯出 JSON');
});
$('exportCsvBtn').addEventListener('click', () => {
  const rows = [['name', ...STAT_KEYS].join(',')];
  students.forEach(s => rows.push([csvCell(s.name), ...STAT_KEYS.map(k => s.stats[k])].join(',')));
  download('six-dimension-students.csv', '\uFEFF' + rows.join('\n'), 'text/csv;charset=utf-8');
  toast('已匯出 CSV');
});

function parseDelimited(text) {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  const out = [];
  lines.forEach((line, i) => {
    const cells = line.split(/\t|,/).map(c => c.trim().replace(/^"|"$/g, '').replace(/""/g, '"'));
    if (i === 0 && /^(name|姓名)$/i.test(cells[0])) return; // 表頭
    if (!cells[0]) return;
    const stats = {};
    STAT_KEYS.forEach((k, j) => { stats[k] = clampStat(cells[j + 1] ?? 10); });
    out.push({ name: cells[0], stats });
  });
  return out;
}
function replaceAll(list, sourceLabel) {
  const normalized = list.map(normalize).filter(Boolean);
  if (!normalized.length) { toast('⚠️ 沒有解析到任何學生資料'); return false; }
  if (!confirm(`${sourceLabel}共 ${normalized.length} 位，將取代目前 ${students.length} 位名單，確定嗎？`)) return false;
  students = normalized; save(true); render();
  toast(`✅ 已匯入 ${normalized.length} 位學生`);
  return true;
}
$('importFile').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = '';
  if (!file) return;
  try {
    const text = await file.text();
    let list = null;
    try { const j = JSON.parse(text); list = Array.isArray(j) ? j : (Array.isArray(j.students) ? j.students : null); } catch (_) {}
    if (!list) list = parseDelimited(text);
    replaceAll(list, '檔案匯入');
  } catch (err) { toast('⚠️ 讀取檔案失敗，請確認格式'); }
});
$('pasteBtn').addEventListener('click', () => { $('pasteDialog').showModal(); $('pasteArea').focus(); });
$('pasteCancel').addEventListener('click', () => $('pasteDialog').close());
$('pasteForm').addEventListener('submit', e => {
  e.preventDefault();
  if (replaceAll(parseDelimited($('pasteArea').value), '貼上匯入')) $('pasteDialog').close();
});
$('sampleBtn').addEventListener('click', () => {
  if (!confirm('恢復範例名單將取代目前資料，確定嗎？（建議先匯出備份）')) return;
  students = SAMPLE.map(normalize); save(true); render(); toast('已恢復範例名單');
});

$('search').addEventListener('input', render);
$('sortBy').addEventListener('change', render);

buildStatFields();
load();
render();
