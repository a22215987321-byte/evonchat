# 工作者模式規則合併包

## 檔案與範圍

- `firestore.before.rules`：使用者於 2026-10-10 提供的現有規則備份，並非本工具從正式 Firebase 讀回的版本。
- `firestore.rules`：完整合併檔；只在 documents match 中新增 workerWorkspaces 區塊，原有集合規則保留不變。
- `firebase.json`：規則路徑與僅綁定 127.0.0.1 的本機 Emulator 設定，沒有索引部署設定，也沒有預選正式專案。
- `../../scripts/worker-rules-check.cjs`：使用官方測試 SDK 與合成帳號的本機驗證。

這不是對全站既有規則的完整安全認證。原有規則中的公開快取、會員資料及其他集合權限沒有在本次被擴大或收緊。

## 保護界線

- 只有非匿名且 UID 與路徑相符的登入者能存取自己的私人工作區；不能列出其他使用者的工作區。
- 最多 20 個固定 chunks，每個 UTF-8 內容最多 262,144 bytes，內容合計最多 5 MiB。文件名稱、metadata 與索引的額外雲端儲存不包含在此數字。
- 應用程式以交易更新版本並偵測跨裝置衝突，讀取時驗證 JSON、owner、版本與位元組數；異常時停止載入，不當成空白覆寫。
- 規則本身不跨 20 個 chunks 加總 totalBytes 或驗證完整 JSON，也不能阻止 owner 刻意單獨改 manifest 而損壞自己的工作區。這不是跨帳號讀寫能力；不得將本規則描述成伺服器完整內容一致性驗證。
- 前端 `NEXT_PUBLIC_WORKER_CLOUD_ENABLED` 不是安全邊界；Firebase rules 才是。正式規則未發布與驗收前，不開啟前端旗標。

## 發布順序

1. 在 Firebase Console 確認專案 ID 是 `my-chat-app-24641`、資料庫正確。比對目前已發布規則與 `firestore.before.rules`；若不同，先重新合併，勿覆蓋較新的修改。
2. 把完整 `firestore.rules` 貼入 Firestore Database → Rules，檢查差異僅新增 Worker 區塊，再發布。不要只貼舊的獨立 `firestore.worker.rules`，那會取代其他集合規則。
3. 建議在 Firestore 單一欄位索引新增 `chunks` collection group 的 `content` 欄位豁免，停用其索引；保留其他既有索引。發布包刻意不附完整索引檔，避免誤刪未知現有索引。
4. 使用經授權的測試帳號做一次最小正式驗證：私人工作區建立、重新載入及跨帳號拒絕。不得以真實使用者資料作測試。
5. 確認規則生效後，以最新正式站 source snapshot 為基準加入本次允許的變更，把 `NEXT_PUBLIC_WORKER_CLOUD_ENABLED=true` 設為 build/runtime 值並重新建置、部署。
6. 若驗證失敗，保持旗標 false，保留使用者資料。規則回復只可在確認期間沒有其他規則更新後，使用備份；不能覆蓋新的全站變更。

## 重跑本機驗證

不需要 Firebase 密碼、service account 或正式資料庫連線。使用 demo 專案，勿替換為正式 project ID。

在專案根目錄，測試工具可安裝在隔離暫存目錄，無須改網站依賴：

```powershell
npm install --prefix .tmp/worker-rules-tools --no-save --package-lock=false --ignore-scripts --no-audit --no-fund firebase-tools@15.33.0 @firebase/rules-unit-testing@5.0.2 firebase@12.14.0
```

準備 Java 21 或相容版本後啟動本機模擬器：

```powershell
node .tmp/worker-rules-tools/node_modules/firebase-tools/lib/bin/firebase.js emulators:start --only firestore --project demo-evonchat-worker --config firebase/worker-rollout/firebase.json --non-interactive
```

另開終端執行：

```powershell
node scripts/worker-rules-check.cjs
node node_modules/jest/bin/jest.js __tests__/ProfileView.test.js __tests__/WorkerMode.test.js __tests__/WorkerSchema.test.js __tests__/WorkerStorage.test.js --runInBand
```

本機 Emulator 通過不等於正式規則已部署，mock 測試通過也不等於真實手機同步已驗收。實際結果以本次對話與測試輸出為準。

## 2026-10-10 實際驗證結果

- Firebase Emulator 1.22.0 / Java 21 / rules-unit-testing 5.0.2：19 組檢查通過，包含完整規則編譯、合併前後原集合 token 相同、帳號隔離、匿名拒絕、UTF-8 位元組限制、20 塊合計 5 MiB 的交易、縮小刪除，以及貼文／公共大廳代表性權限回歸。
- 已明確重現 owner 單改 manifest 可造成自己的 chunks 過期之限制；沒有把這項行為誤稱為「規則已拒絕」。
- ProfileView / WorkerMode / WorkerSchema / WorkerStorage：4 組測試、103 項通過。儲存測試是 mock，與上述真實 Emulator 規則驗證分開計算。
- `/worker-preview` 在 1440px 桌面與 375px 手機模擬視窗，均實際由 UI 建立合成專案及任務；建立前後無頁面橫向溢出、無未捕捉的 JavaScript 例外。所有外部連線均阻擋，console 的資源錯誤只來自被刻意阻擋的 Google Fonts。這是記憶體預覽，不能代表正式雲端同步或 iPhone 真機已通過。
- 所有資料皆為本機合成資料；未修改正式 Firebase 規則或正式帳號資料，未啟用正式雲端旗標，未部署網站。
