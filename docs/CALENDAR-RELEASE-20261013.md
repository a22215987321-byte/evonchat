# 排程站內提醒發布紀錄 — 2026-10-13

## 發布

- 正式網址：https://www.evonchat.com
- 新部署：`dpl_53XuYfDH82sVtXegBPNTrvjVcau7`
- 新部署 URL：`https://my-food-site-v2-main-71uxoxese-a22215987321-6406s-projects.vercel.app`
- 已執行 `vercel promote`，並以 `vercel inspect https://www.evonchat.com` 確認新部署及 Ready。
- 回退基準：`dpl_DoMNeF6QaZCaVA33H3i9iUMBkHjZ`，需要時可在同一專案執行 `vercel promote dpl_DoMNeF6QaZCaVA33H3i9iUMBkHjZ`；本次未執行回退。
- 隔離發布來源：`.tmp/calendar-inapp-release-20261013`。
- 差異清單：`.tmp/calendar-inapp-release-manifest-20261013.json`，共 18 個允許的檔案差異；其他來源沿用上線基準。
- `package.json`、`package-lock.json`、`vercel.json`、`public/sw.js` SHA256 與基準相同。沒有新增付費方案、cron、OS 通知或背景推播端點。
- Vercel 打包預檢 709 個檔案，排除秘密檔、暫存、測試及文件，沒有已取消的推播原型。

## 本次實際驗證

- 隔離發布版本完整 Jest：47 suites、563 tests 通過；其中排程與手機導航相關 7 suites、137 tests。
- 本機與 Vercel `npm run build` 通過；沿用既有 Next 設定跳過 type/lint，沒有宣稱通過獨立 type/lint 驗證。
- 本機 Edge 瀏覽器 17 項操作／版面檢查：新增、編輯自訂時長、全天／半日休假、同日多筆、刪除取消與確認、舊備忘、日期切換、白卡提醒，320/375/1440px 及 240px 嵌入欄無水平溢出，無頁面 runtime error。
- 本機 Firestore Emulator：12 組必要檢查通過，包含實際排程模型寫入、owner CRUD/query、跨 UID／匿名／未登入拒絕、多筆同日、舊備忘及重新建立登入情境後由 server 讀回。
- 預覽截图：`.tmp/calendar-preview-1440.png`、`.tmp/calendar-preview-375.png`；可操作本機預覽 `http://localhost:3040` 使用合成記憶體資料，不寫正式資料。

## 範圍與限制

- Emulator 使用提供的 `firebase/worker-rollout/firestore.before.rules` 規則快照，不代表重新讀取或部署過正式規則。
- 額外的未加 userId 篩選集合查詢在本機模擬器逾時，未列為通過；必需的 owner 篩選查詢及跨帳號文件拒絕已通過。
- 未使用正式帳號新增／刪除資料；未做真實手機硬體驗證，手機操作為 Edge 觸控／視窗模擬。
- 僅網站／手機網頁前景提醒，關閉網站、背景或鎖屏不跳系統通知。回站時，若事項尚未到開始／全天 09:00 提醒基準，補最新一個已到期提醒。
- 提醒開關與去重記錄按帳號保存於本瀏覽器；行程仍在原有 Firebase 配額內保存。

## 已完成的上線煙霧檢查

`node .tmp/calendar-production-smoke.cjs` 實際執行通過，僅匿名 GET／HEAD，未登入或寫入正式資料。

- 正式首頁在 375×812 及 1440×900 均回傳 HTTP 200，登入畫面可見、無水平溢出、無頁面 JavaScript runtime error。
- 正式首頁引用的 24 個 JavaScript 資源中確認包含站內排程開關、通知及去重三個新版標記。
- 正式 `/sw.js` SHA256 與基準相同：`e1f8a916122beb9d52f7d31515e74027eca5954a204d7f4c93aad8fee1f80bbc`。
- 取消的 `/api/calendar-push`、`/api/cron/calendar-reminders` 皆回傳 404。
- 正式匿名畫面截圖：`.tmp/calendar-production-mobile.png`、`.tmp/calendar-production-desktop.png`。
