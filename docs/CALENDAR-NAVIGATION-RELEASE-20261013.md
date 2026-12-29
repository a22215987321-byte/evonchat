# 排程入口修正發布紀錄 — 2026-10-13

## 結果與位置

- 正式網址：https://www.evonchat.com
- 桌面：左欄「對話」下方固定「排程」，不再依賴可拖曳排序或資料夾設定。
- 手機：左側功能選單第一項「排程」，點擊後關閉抽屜並開啟日曆浮層。
- 既有登入後直達網址：https://www.evonchat.com/?calendar=1

## 原因與修正範圍

- 桌面 `cr-sidebar-v1` 舊設定可能把 calendar 存在資料夾內；既有資料夾列被隱藏，遷移又將它視為已放置，導致入口無法到達。這是已由程式與合成設定重現的情境，未讀取使用者實際瀏覽器儲存內容。
- 手機實際使用 `ChatMoreMenu`，原本並未列出排程入口。
- 新增共用 `ScheduleNavItem`，桌面與手機分別固定入口，排除舊列表的重複 calendar，但保留使用者原排序及資料夾資料。
- 比對目前正式來源，僅有 3 個產品檔案與 2 個測試檔案差異；沒有發布工作目錄的其他未完成修改。

## 部署

- 基準部署：`dpl_53XuYfDH82sVtXegBPNTrvjVcau7`。
- 新部署：`dpl_ARaGVvkjrjL2ybAuxrR2EpEEhRJD`。
- 部署網址：https://my-food-site-v2-main-a4q6ak3vo-a22215987321-6406s-projects.vercel.app
- 先以 `--prod --skip-domain` 建立候選版，Ready 後核對正式網域仍為基準，再執行 promote。
- promote 成功後以 `vercel inspect https://www.evonchat.com` 確認新部署及 Ready。
- 隔離来源：`.tmp/calendar-navigation-release-20261013`。
- 雜湊差異清單：`.tmp/calendar-navigation-release-manifest-20261013.json`。
- 打包預檢 710 檔，秘密、暫存、測試及文件均未包含在上傳清單。
- package、lock、Vercel 設定、service worker、Worker 頁面及全域 App 設定與基準相同。未修改 Firebase Rules、未啟用 Worker 雲端開關、未新增付費服務或 OS 通知。

## 本輪實際驗證

- 相關測試 2 suites、47 tests 通過；隔離版本完整 Jest 48 suites、569 tests 通過。
- 覆蓋真實手機選單與 setter、抽屜關閉、日曆浮層，以及桌面 calendar 已在頂層／缺失／藏在舊資料夾的情境，固定唯一入口、原設定保留、指定工作區與不重複分頁。
- 本機與 Vercel `npm run build` 成功。沿用既有設定跳過 type/lint，未宣稱獨立型別或 lint 驗證通過。
- 本機 Edge 預覽 1440、375、320px：唯一入口、至少 44px 點擊高度、點擊開啟日曆、手機抽屜關閉、無水平溢出、無頁面 runtime error。
- 本機預覽使用共用導航元件與真實 CalendarMemo，以及合成記憶體資料；不是正式帳號登入測試，也未做實體手機驗證。
- 本機預覽：http://localhost:3043/navigation；截图 `.tmp/calendar-navigation-open-1440.png`、`.tmp/calendar-navigation-entry-375.png`、`.tmp/calendar-navigation-open-375.png`。
- 上線後 `node .tmp/calendar-production-smoke.cjs --navigation` 通過：375×812 與 1440×900 匿名首頁 HTTP 200、登入介面可見、無溢出、無 runtime error；24 個首頁靜態 JS 中確認固定入口及共用「行事曆・休假」標記。
- service worker 雜湊與基準相同，取消的 OS push API 仍為 404。正式檢查僅匿名 GET/HEAD，未登入、未新增或修改正式資料。

## 尚待處理

- 工作者模式仍等待使用者手動發布先前提供的完整 Firebase Rules 並確認，再進行雲端啟用；本次排程入口修正不代表 Worker 問題已完成。
