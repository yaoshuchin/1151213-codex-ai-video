# ANTIGRAVITY.md — 專案開發規範

## 資安與門禁原則
- 嚴格遵守內部資源門禁保護規範：前端通行驗證採用原生 Web Crypto API（SHA-256 雜湊比對），任何程式碼、文件、資料檔與 Git 提交日誌均不得出現通行金鑰明文或相關提示字樣。
- 靜態資源路徑統一經由 `encodeURIComponent` 逐段編碼，確保中文、空白與特殊符號檔名於 GitHub Pages 正常載入。

## 技術架構
- 純靜態前端（`index.html`、`styles.css`、`app.js`、`data/course_data.json`）。
- 投影片圖檔位於 `slides_img/`，完整原始教材位於 `materials/` 目錄。
