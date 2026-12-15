# EdutechHub Archive｜教育科技成果統整

2026 年前自製課堂工具典藏與中央控制系統。根目錄 `index.html` 是中央控制頁，
13 個工具各放在 `tools/<slug>/`，工具元資料集中在 `data/tools.js`（資料與視圖分離）。
純靜態、零建置：把整個資料夾放到任何靜態網站空間（例如 GitHub Pages）即可使用，
本機直接開啟 `index.html` 也能運作。

## 強化版中央控制頁

- **Hero 區塊**：標題、副標與即時統計（工具數／分類數／典藏年份／第三方後端連線數），
  漸層底色加裝飾光暈與點陣，投影大螢幕字級自動放大。
- **分類色彩系統**：6 個分類各有主題色（淺色／深色各一組、另有漸層副色），
  卡片圖示色塊、分類標籤、篩選 chip、分類標題與「開啟工具」按鈕共用同一色。
- **卡片視覺層級**：圖示、標題、分類／年份標籤、簡介、特色標籤、按鈕列；
  hover 浮起加深陰影，進場與篩選有交錯淡入動畫（尊重 `prefers-reduced-motion`）。
- **即時搜尋**：比對標題、簡介、關鍵字、分類與特色標籤，支援多關鍵字與模糊比對；
  按 `/` 或 `Ctrl+K`（Mac 為 `Cmd+K`）聚焦，`ESC` 清空，結果數量即時播報。
- **分類篩選與釘選**：分類 chips 顯示各類工具數；卡片右上角圖釘可釘選置頂，
  另有「只看釘選」切換；最近開啟的 6 個工具會出現在最上方，可一鍵清除紀錄。
- **每卡三個動作**：開啟工具（新分頁）、QR Code（高對比白底 Modal，可下載 PNG、
  可複製連結，方便平板掃描）、複製連結（Toast 提示）。
- **深淺色模式**：跟隨系統偏好，可手動切換並記住選擇；切換時無閃爍（FOUC 防護）。
- **無障礙**：跳到清單連結、完整 `aria-label`／`aria-pressed`、可見 focus 框、
  Modal 焦點鎖定與還原、鍵盤全程可操作、文字對比達 WCAG AA。
- **響應式**：手機單欄、平板雙欄、桌機多欄、1600px 以上投影大字級。

每個工具本身也已強化：題庫／名單／菜單可自訂並保存在瀏覽器本機、響應式版面、
內含回中央頁連結，課堂上改完下次打開還在。

## 工具清單（13）

| 分類 | 工具 | 路徑 |
| --- | --- | --- |
| 語文生字遊戲 | 國語數位基地－生字英雄傳 | `tools/chinese-learning-game-2026/` |
| 語文生字遊戲 | 環遊生字小島－RPG 冒險版 | `tools/word-island-rpg/` |
| 語文生字遊戲 | 環遊生字小島－多人自訂版 | `tools/word-island-multiplayer/` |
| 語文生字遊戲 | 國語生字賓果遊戲 | `tools/word-bingo/` |
| 語文生字遊戲 | 魔法生字花 | `tools/chinese-learning-flower/` |
| 語文生字遊戲 | 動文字－線上單人挑戰 | `tools/chinese-move-word/` |
| 班級經營 | 智慧教室座位管理系統（旗艦版） | `tools/class-seat/` |
| 班級經營 | 遊戲化六維學習系統 | `tools/six-dimension-learning/` |
| 資訊課程 | 四年級電腦課互動學習網 | `tools/computer-class/` |
| 自然科學 | 六年級防災教育互動學習平台 | `tools/science-disaster-class/` |
| 數學與生活 | 付錢小高手（互動教案） | `tools/money-payment-game/` |
| 數學與生活 | 輕鬆點餐系統 | `tools/food-menu/` |
| 校務行政 | 活動與行政數位工具中控台 | `tools/school-tools/` |

## 如何新增工具

1. 把工具檔案放進 `tools/<slug>/`，入口檔名為 `index.html`
   （工具內建議放一個回中央頁的連結：`../../index.html`）。
2. 在 `data/tools.js` 的 `TOOLS` 陣列加一筆：

   ```js
   { id: "my-new-tool", name: "工具名稱", category: "chinese",
     icon: "sparkles", fallback: "✨", year: 2026, path: "tools/my-new-tool/",
     desc: "一句話簡介，說明用途與自訂／保存方式。",
     features: ["題庫可自訂", "本機保存", "響應式"],
     keywords: "搜尋 關鍵字 空格分隔" }
   ```

   - `category` 填 `TOOL_CATEGORIES` 裡既有的分類 `id`；要新分類就在該陣列加一筆
     （含 `color`、`colorDark`、`color2` 三色與 Lucide `icon` 名稱）。
   - `icon` 是 [Lucide](https://lucide.dev/icons) 圖示名稱；`fallback` 是圖示 CDN
     載入失敗時顯示的 emoji。
   - `year` 可填 `null`，卡片會顯示「典藏作品」。
3. 重新整理中央頁即可，統計、chips 數量、搜尋索引都會自動更新，不必改其他檔案。

工具網址由中央頁以 `new URL()` 相對目前頁面動態解析，倉庫改名或換網域都不會失效。

## 隱私與連線說明

- **零第三方後端**：中央頁與各工具都不連任何後端服務、不含 API key，
  自訂題庫／名單／菜單、釘選、最近開啟與主題偏好只存在使用者瀏覽器的
  `localStorage`（讀寫皆有容錯，隱私模式下功能降級但不報錯）。
- **不含個人資料**：頁面與資料檔不寫入姓名、學校名稱、電子郵件或電話等個人資料。
- **CDN 僅供圖示與 QR**：Lucide 圖示、qrcodejs 與 Google Fonts 由 CDN 載入；
  載入失敗時自動降級（emoji 圖示、QR 改顯示純網址、系統字體），
  開啟工具、搜尋、釘選等核心功能不受影響，離線也能用。
