# 日期方塊、多日期休假／任務 — 2026-10-13

## 正式發布

- 正式網址：https://www.evonchat.com
- 部署：`dpl_HtoQSUtByZmcouMZXd2v3j2mbL2c`，已 promote，正式網域 inspect 確認 Ready。
- 不變部署網址：https://my-food-site-v2-main-9ihdsan8k-a22215987321-6406s-projects.vercel.app
- 基準：`dpl_3hUnfdMPqejVQMo253ndMRPJ2LW3`；先使用 `--prod --skip-domain` 建置，確認基準未變再切換。
- 來源：`.tmp/calendar-selection-release-20261013`。差異清單：`.tmp/calendar-selection-release-manifest-20261013.json`。
- 僅改 3 個產品檔案、2 個測試檔及排程使用文件；其他未提交工作未夾帶發布。未 commit、push、改 Firebase 規則或新增付費服务。
- 保留 `NEXT_PUBLIC_WORKER_CLOUD_ENABLED=true`、既有對話收合、站內提醒、套件與 service worker。

## 使用

左側功能選單 →「排程」。手機先開功能選單。

- 每個日期均有方框；休假淺綠 `#E4F4E9`、任務淺藍 `#E7F0FF`。
- 點類型，再複選日期；已選日期顯色及勾號，再點取消。跨月保留選取，單次最多 62 天。
- 休假預設全天，直接確定；也能取消全天選開始時間與時長。
- 任務事項為 20px 大字輸入。選開始時間、時長再確定；未確認不写入。
- 月清單按日期與時間排序，長方條包含事項、日期、時間及編輯／刪除。全天明示 00:00–24:00。
- 單筆編輯可改日期與內容，保留 ID，不改同批其他日期。刪除需確認。從清單下方打開編輯／刪除會捲動到操作區。
- 多日期先全部驗證，再用一次 writeBatch 原子新增。錯誤保留草稿供重試，連點不重複寫入。舊備忘不變。
- 每天一份 Firestore 文件及一次寫入，沿用既有容量配額，未購買額外服務。

## 實際驗證

- 最終隔離 Jest：50 suites、635 tests PASS；CalendarMemo 25、CalendarRepository 42。涵蓋跨月、62 天、快速連點、無日期、DST、批次失敗、單筆改期、刪除取消、舊備忘、帳號切換及舊 pending 完成不污染新帳號。
- 最終 `npm run build` 本機與 Vercel 成功；沿用專案跳過 type/lint 設定，未宣稱獨立 typecheck/lint 通過。
- Edge 隔離合成資料預覽 26 項 PASS：觸控複選／取消、休假及任務批次新增、20px 事項字級、改期保留 ID、刪除確認、操作區捲入畫面、跨月選取與月清單、320／375／768／1440px 及 240px 嵌入無橫向溢出、無 runtime error。
- Vercel dry-run 712 檔，排除秘密、暫存、測試及文件，必要產品檔案齊全；產品來源 hash 與本機最終版一致。
- 正式匿名唯讀：375／1440 首頁 HTTP 200、登入畫面正常、無水平溢出或 runtime error；首頁 JS 找到新版月清單／62 天／日期格／全天時間標記。
- Service worker SHA-256 不變：`e1f8a916122beb9d52f7d31515e74027eca5954a204d7f4c93aad8fee1f80bbc`。已取消背景推播 API 維持 404。
- 正式 `/worker` 375／1440 HTTP 200，匿名登入保護正常，已編譯的會員工作區分支保留，`/worker-preview` 404。

## 預覽與限制

- 本機可操作預覽：http://localhost:3043 （記憶體合成資料，重新整理清空，不改正式資料）。
- 手機圖：`.tmp/calendar-selection-mobile.png`；大字編輯圖：`.tmp/calendar-selection-mobile-editor.png`；深色工作區圖：`.tmp/calendar-selection-dark-workspace.png`。
- 預覽脚本：`.tmp/calendar-selection-browser-check.cjs`；正式唯讀检查：`.tmp/calendar-production-smoke.cjs --navigation --thread-headers --date-selection`。
- 未測實體 iPhone；未用正式會員帳號新增／編輯／刪除資料，也未重新取得正式 Firebase Rules。資料 CRUD 證據来自 local mock／合成資料，不宣稱正式帳號雲端持久化已實測。
- 若需回復網站，可 promote 基準部署；不刪除任何使用者排程或改動 Firebase 規則。
