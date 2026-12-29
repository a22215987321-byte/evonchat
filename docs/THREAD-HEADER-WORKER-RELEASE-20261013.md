# 對話資訊卡收合／工作者模式啟用 — 2026-10-13

## 已發布

- 正式網址：https://www.evonchat.com
- 工作區直達：https://www.evonchat.com/worker （須非匿名會員登入）。
- 新部署：`dpl_3hUnfdMPqejVQMo253ndMRPJ2LW3`。
- 新部署網址：https://my-food-site-v2-main-69a9lt1ou-a22215987321-6406s-projects.vercel.app
- 基準部署：`dpl_ARaGVvkjrjL2ybAuxrR2EpEEhRJD`。
- 使用 `--prod --skip-domain` 建立候選版，建置成功、確認正式網域仍為基準後才 promote；發布後 inspect 確認正式網域指向新版本且 Ready。
- 沒有 commit、push、發布 Firebase 規則或新增付費服務。

## 行為

- 公共大廳、私訊及群組資訊卡初始展開，10 秒後向左收起，只留固定頭像／大廳圖示。
- 滑鼠移入頭像時展開並重算 10 秒，不因持續滑鼠移動無限續期。手機支援點擊展開，收合後首點不誤觸個人資訊或群組頭像上傳。
- 多個對話元件計時互相獨立；對話切換重算，卸載清除計時器。
- 隱藏內容使用 inert 與 aria-hidden；鍵盤焦點留在資訊控制時不收合，離開後再計時。支援 prefers-reduced-motion。
- 頭像位置、訊息／輸入框及保留的頂部高度不因收合跳動。手機右側原控制保持靠右。
- 原群組頭像上傳、好友資訊、個人檔案功能保留。

## 工作者模式

- 使用者本轮明確確認「FIREBASE完成」並要求一起發布。
- 比對 172 個 Worker 原始檔與上線基準相同，未另行變更產品碼。
- Vercel Production 新增非敏感公開旗標 `NEXT_PUBLIC_WORKER_CLOUD_ENABLED=true`；候選版建置與 runtime 覆寫均 true，重新建置而非只變更 runtime。
- 仍保留非匿名登入限制、私人 UID 隔離及每人工作內容合計 5 MiB 上限；Firestore 文件／索引額外空間不包含於此內容上限。
- 正式安全規則已發布的依據是使用者確認；本輪未登入管理帳號重新讀取正式規則，也未使用會員帳號測正式雲端 CRUD、同步或跨帳號拒絕。
- 不將本輪 mock 單元測試或匿名 HTTP 檢查宣稱為正式 Firestore 持久化驗收。

## 驗證

- 隔離完整 Jest：50 suites、601 tests 通過。
- 新資訊卡 13 項、真 ChatRoom 大廳／私訊首點與再點整合測試通過；Worker gate 18 項涵蓋旗標、未登入／匿名拒絕、換帳號卸載、監聽清理。既有 WorkerMode／Schema／Storage 98 項通過。
- 本機及 Vercel `npm run build` 成功。沿用專案既有忽略 type/lint 的 build 設定，未宣稱通過獨立 type/lint 檢查。
- 真實元件＋合成資料的 Edge 預覽：1440px 的 1／2／4 方塊、375px／320px 觸控模擬、240px 嵌入方塊均通過十秒收合／展開、無水平溢出、頭像與輸入框不移動、無頁面 runtime error。
- 額外驗證實際 Tab 可到展開的連結、鍵盤焦點保護、inert 阻止收起連結聚焦、減少動態效果。
- 正式匿名 GET/HEAD：首頁 375／1440px HTTP 200，靜態 JS 確認新收合與既有排程入口；無溢出／runtime error，service worker 雜湊不變。
- 正式 `/worker`：1440／375px HTTP 200；匿名仍要求登入；客戶端旗標已內嵌且包含登入後 workspace 分支；`/worker-preview` 皆 404。
- 未測實體 iPhone；所有正式檢查未登入或寫入使用者資料。

## 發布來源與預覽

- 隔離来源：`.tmp/thread-header-worker-release-20261013`。
- 差異清單：`.tmp/thread-header-worker-release-manifest-20261013.json`，僅 4 個產品檔案與 3 個測試檔案。
- 打包預檢 712 檔，排除秘密、暫存、測試及文件。package／lock／Vercel 設定／service worker／Worker 頁面／全域 App 來源與基準相同。
- 可操作本機預覽：http://localhost:3043/thread-header （合成訊息；點「重播動畫」重新觀看）。
- 展開截图：`.tmp/thread-header-expanded-1440.png`。
- 收合截图：`.tmp/thread-header-collapsed-1440.png`。
- 瀏覽器檢查：`.tmp/thread-header-browser-check.cjs`、`.tmp/worker-enabled-production-smoke.cjs`。

## 回復注意

- 如需回復網站，可 promote 基準 `dpl_ARaGVvkjrjL2ybAuxrR2EpEEhRJD`；其既有 bundle 尚未啟用 Worker。
- Production 的持久旗標需另行恢復為 false 或移除，才會影響之後的新建置。不得僅回退網站便宣稱環境開關已回復。
- 不回退使用者剛發布的 Firebase 規則，不刪除任何工作資料。
