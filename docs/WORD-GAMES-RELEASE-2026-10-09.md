# 兩款找字遊戲正式發布

日期：2026-10-09（香港）。

## 正式入口

- Wordloom（原三題、八方向）：https://www.evonchat.com/wordloom
- Breakfast Trails（早餐雙語、僅四方向）：https://www.evonchat.com/breakfast-trails
- 完整單一 HTML：https://www.evonchat.com/games/breakfast-trails.html
- 會員和訪客共用的 GameHub 已加入兩張卡片，桌面及手機共用同一實作。

## 發布識別

- Vercel project：`my-food-site-v2-main`。
- 新 deployment：`dpl_4uiyq13AzGamYzmt9mEQzeUNrkq6`，Ready。
- 建置 URL：`https://my-food-site-v2-main-gkypcsad9-a22215987321-6406s-projects.vercel.app`。
- 原正式版／回復參考：`dpl_GrYWJdhLu5MsviThsBxuHtbL12e2`。
- 來源：`.tmp/word-games-release-20261009`，基於已確認正式版本的 `.tmp/account-login-release-20261009`，不是整個 dirty 工作區。
- SHA256 差異記錄：`.tmp/word-games-release-manifest-20261009.json`，32 項符合 allowlist 的差異，無刪除、無範圍外差異。未改秘密、認證政策、Firestore 規則或正式資料。

## 實際完成的檢查

- 隔離發布副本獨立 TypeScript 檢查通過。
- 3 套件、31 項測試通過（兩款找字遊戲、生成器及共享遊戲入口）。
- 本機 Wordloom 20 項瀏覽器檢查通過：三題全部操作通關、提示防重複刷取、兩階提示、無限雙語答案、儲存恢復、重玩、滑鼠和 375px 觸控、540px 分欄、實際 GameHub 開啟／返回。
- 本機 Breakfast Trails 15 項瀏覽器檢查通過：六詞全部操作通關、四向限制、中文線索、紅色錯字回饋、提示起點、計時、重播、重玩確認、375px 觸控與獨立 file:// 開啟，無 console error。
- 早餐資料先以 seed 20261009 程式生成再用四向 DFS 驗證，39 個答案格＋9 個干擾格，六詞均只有一條路徑，BREAKFAST 跨左右邊。使用者候選棋盤因歧義和未跨對邊而未採用。
- Vercel 雲端 `npm run build` 成功。
- `vercel promote` 完成；隨後 inspect 正式域名，確認已指向新 deployment。
- 正式站驗收腳本 `scripts/word-games-production-check.cjs` 的 7 項通過：早餐 HTML 與本機檔案 SHA256 完全一致；Wordloom 三題再度完整 UI 通關；雙語答案與公開授權可用；早餐 iframe 可開；早餐於 375px 全通關、39 著色格＋9 干擾格；兩款無水平溢出、無 console error。
- 早餐完整驗收腳本另以正式域名重跑 **12 項通過**，包含真正的瀏覽器觸控事件模擬、觸控拖曳／點選完整通關、取消、斜連忽略、重播、計時及手機通關視窗；結果在 `.tmp/breakfast-production-check/results.json`。

## 過程與限制

首次 Vercel 上傳因網路 fetch failed 中止；確認原正式版仍 Ready 後，第二次相同來源上傳成功。新部署網址受 Vercel 登入保護，匿名驗收讀到 Login 頁，沒有把它誤判成遊戲錯誤，也沒有解除保護。切換公開正式域名後才完成正式網址的瀏覽器驗收。

本機與正式站手機檢查均為瀏覽器 375px 視窗／觸控模擬，未使用實體 iPhone 或 Android。沒有為測試建立真實會員／訪客帳號，也未發送訊息。會員／訪客入口使用已驗證的共用 GameHub，正式端遊戲內容以公開路由直接驗收。

Wordloom 保留每題 localStorage 進度；Breakfast Trails 為獨立單頁，重新載入會重新開始。兩者均不使用遊戲後端、排行榜或 AI API。
