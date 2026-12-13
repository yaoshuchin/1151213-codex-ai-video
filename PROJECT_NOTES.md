# PROJECT_NOTES.md — 專案開發筆記

## 已完成事項
- 完整複製「1151213_CodexAI自動剪影片」全套 179 份原始教材至 `materials/`（約 948.82 MB）。
- 透過 PowerPoint COM 匯出 4 套簡報共 59 頁投影片為 WebP 圖檔至 `slides_img/`（`deck1` 16 頁、`deck2` 10 頁、`deck3` 16 頁、`deck4` 17 頁）。
- 解析教學流程 Word、個人化設定、3 版本 `SKILL.md`、Muse AI 課程講義、100 條圖影提示詞與創意影片 1–7 作品集，生成 `data/course_data.json`。
- 建置純靜態前端（`index.html`、`styles.css`、`app.js`），支援 SHA-256 雜湊門禁驗證、深色／淺色切換、三段字級縮放、燈箱放大、提示詞搜尋與全檔下載。

## 踩坑與注意事項
- 所有路徑在 `data/course_data.json` 與 `encodePath()` 均統一為正斜線 `/` 再逐段呼叫 `encodeURIComponent`，避免中文、空白或括號檔名在 GitHub Pages 404。
- 原始教材總容量約 949 MB（單檔最大 50.64 MB，低於 GitHub 100 MB 硬上限），採分批提交與推送可避免 HTTPS 傳輸逾時。
- 嚴格遵守資安鋼鐵規範，所有檔案與提交紀錄均不留存通行金鑰明文。
