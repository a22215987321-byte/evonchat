# EVONCHAT 工作者模式

來源為使用者指定的 `C:\Projects\taskflow`。整合副本位於 `components/worker/taskflow`，不修改原始 Taskflow，亦不升級 EVONCHAT 的 Next.js 或 React。

## 使用方式

- Desktop 左側功能列「工作者模式」；Mobile 左側功能抽屜／更多選單同一個入口。
- 私人工作區沿用 EVONCHAT 的登入帳號，不提供第二套密碼／登入，也不能用 demo 使用者切換充當認證。
- 完整功能介面：專案、任務清單、看板、行事曆、任務詳情、子任務、留言、依賴、通知、模板及頁面內自動化。
- 原始程式未完成的表單、其他專案 views 等不作為可用入口公開。
- 附件目前是經驗證的 http/https 連結，不是實際檔案上傳；自動化只在工作頁開啟時執行，沒有伺服器背景排程。

## 每帳號容量

- 上限 **5 MiB = 5,242,880 bytes**，以完整 UTF-8 JSON 計算，包含任務、專案、留言、內建模板、活動紀錄及工作資料 metadata。
- 與「專案檔案」的既有 5 MiB 功能上限分開計算；兩者仍使用同一個 Firebase 專案，並非額外雲端容量。
- 顯示使用量，80% 以上提醒。超額修改與超大備份匯入不得覆蓋現有資料。
- 此上限是邏輯工作資料容量；Firestore 文件名稱、欄位及索引另有儲存開銷，實際帳單儲存不一定等於 JSON 大小。
- UTF-8 分塊不切斷字元，最後接近上限的最多 60 bytes 可能因區塊邊界無法塞入 20 個位置；前端在提交前也檢查此情形，拒絕時保留原資料。

## 儲存與安全

- `workerWorkspaces/{uid}` 為單一登入帳號擁有的私人工作區；沒有真實多人共用／邀請功能。
- JSON 分成最多 20 個固定位置的 chunks，每個 UTF-8 payload 不超過 256 KiB，避免單一 Firestore 文件的 1 MiB 限制。
- 以 revision 檢查和原子交易避免另一裝置更新被靜默覆蓋；遇到衝突保留本頁草稿，允許匯出、確認後重新載入雲端版本。
- 載入或寫入失敗，不把空工作區回寫雲端，也不顯示虛假的「已同步」。
- 不用跨帳號共用的 Taskflow localStorage key 儲存工作資料；帳戶切換／退出清理 session 與待寫入工作。
- 匯入在取代前檢查容量、版本、各實體、值域、關聯、附件 URL 與 owner。舊 Taskflow demo／不同帳號的備份不能直接當作此帳號的資料匯入。
- 安全規則位於 `firestore.worker.rules`，只供合併與驗證，**不可直接取代現有全站規則**。

## 雲端啟用的必要步驟

1. 取得並檢查目前 Firestore 規則，確認沒有廣泛 allow 規則覆蓋私人資料或繞過容量限制。Firestore 多個 match 的允許規則會 OR 合併，新增較嚴規則不會抵銷其他寬鬆規則。
2. 合併 `firestore.worker.rules` 的 worker match 規則，使用測試帳號驗證跨 uid 拒絕、chunk 上限與原子更新。
3. 考慮停用 chunk content 的索引（以完整既有索引設定為準，不覆蓋其他索引）。
4. 規則驗收後才設定 `NEXT_PUBLIC_WORKER_CLOUD_ENABLED=true` 並重新建置。預設為未啟用，避免在未驗證的規則下公開私人工作資料。

本輪不部署正式網站、不更新正式 Firestore 規則或建立正式工作資料。

## 本機預覽與驗收

- `/worker-preview` 只在 development 開放，production 回傳 404；僅合成帳號與記憶體資料，不會讀寫正式 Firebase 或修改原 Taskflow 資料。
- `npm run worker:css` 產生僅在工作者 iframe 載入的 `public/worker/ui.css`；不把 Taskflow reset/theme 注入父頁。
- 建置腳本先更新 worker CSS。驗收需涵蓋 320/390px、桌面、專案與任務 CRUD、子任務、看板移動、匯入匯出、容量邊界、帳戶切換、失敗與衝突。
- 測試、建置與預覽結果以本輪實際工具輸出為準；文件描述不代表已執行驗證。

### 本輪驗收狀態

- 已完成程式接線與獨立靜態檢查；修正了任務移出／跨專案移動、容量拒絕後誤報成功、重新載入期間遺漏遠端版本事件等問題。
- `package.json` 及 lock 已新增 Zustand 5.0.15／Immer 11.1.18；尚未安裝。新增套件的 lock metadata 取自原 Taskflow 的既有 lock，不變更其他依賴版本。
- 已準備 schema／容量、雲端儲存 mock、入口與手機選單測試，**尚未執行**。
- 尚未產生 worker CSS、執行建置或開啟桌面／手機實際預覽；本輪已向使用者詢問本機安裝、測試、建置及預覽授權，等待確認。
- Firebase 正式規則未取得／合併／驗證，雲端保護開關維持關閉。本輪不宣稱已上線或已可儲存正式工作資料。

### 後續版面發布驗收（2026-10-07）

- 使用者已要求完成後部署，允許本機安裝、測試、建置與預覽；上述「尚未」及本輪不部署描述為此前狀態。
- 依賴安裝完成；WorkerSchema／WorkerStorage／WorkerMode 共 98 項測試通過，完整發布副本 37 組、382 項測試通過。
- 發布副本 TypeScript 與 Next 正式建置通過。Worker CSS 產物約 80 KB，驗證已生成必要 utilities；修正 Windows glob 漏掃造成假成功的問題。
- 合成記憶體工作區已於瀏覽器建立專案及任務，390／320px 無頁面橫向溢出。此結果不是正式 Firestore、跨裝置或 iOS 真機同步驗收。
- 入口與介面可隨版面發布，但 Firebase 正式規則仍未驗證。發布的 build/runtime 雲端開關明確設為 false，不宣稱工作者已可儲存正式資料。
