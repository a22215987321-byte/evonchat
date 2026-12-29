# EVONCHAT 版面與手機介面發布紀錄（2026-10-07）

## 已發布

- 正式網址：https://www.evonchat.com/ 與 https://evonchat.com/。
- Vercel 部署：`dpl_7S3QRDbSoedsu7NMJyfpy2tmQzk3`，狀態 Ready，已完成 promote。
- 部署網址：`https://my-food-site-v2-main-2osco739w-a22215987321-6406s-projects.vercel.app`。
- 正式 Build ID：`69J7u2x1s5wNZaGfgmUl4`。
- 保留的前一部署：`dpl_8YabHYnJqhMJihRuzKMBDEbx8T5j`。
- 發布來源：`.tmp/workspace-release-20261007`；以先前正式版為基礎，納入限定的手機介面、版面設定及工作者入口，不直接發布整個未提交工作目錄。
- 原始碼基準 HEAD：`6e64307905a96b27f260b58c15de703ca656daed`，包含本次相關未提交變更；沒有 commit 或 push。

## 本次功能

- 對話頂部全寬條改為左上角內容寬度的小方塊，保留半透明效果。
- 縮窄左側功能卡片到捲動條的多餘距離。
- 設定新增「保留分頁功能」；取消勾選時不渲染頂部分頁條。
- 設定新增單格、左右雙格及上下各兩格的四格版面；切換時保留已開啟的分頁。
- 版面偏好按使用者 UID 保存在本機；手機版仍保持單格滿版。
- 修正窄版多格的訊息輸入列與動態消息工具列溢出。
- 一併納入前次手機動態消息發布彈窗、下拉排序、好友搜尋與功能選單調整。
- 納入工作者模式入口、介面及每人 5MiB 資料上限，但正式雲端儲存保持停用。

## 驗證結果

- 隔離發布來源：37 個測試套件、382 項測試通過。
- TypeScript 獨立檢查通過；相關修改的 ESLint 檢查通過。
- 本機正式建置與 Vercel 正式建置成功。
- 使用合成資料在瀏覽器檢查 320、390、768、900、1366、1920px 視窗，以及單格、雙格、四格與分頁開關；已檢查區域無水平溢出。
- 窄欄輸入列、動態消息搜尋與發布工具列已修正；手機發布彈窗與設定選單在已測尺寸內未超出視窗。
- 工作模式手機預覽使用記憶體合成資料，沒有寫入正式 Firebase 資料。
- 正式兩個域名首頁及 `/worker`、`/worker/ui.css`、`/games/screw-match.html` 回應 HTTP 200。
- `/worker-preview`、`/workspace-preview`、`/mobile-feed-preview` 在正式站回應 HTTP 404。
- 公開共用程式分包 `/_next/static/chunks/3022-8a4edcaea993460e.js` 已確認包含版面偏好、四格配置與工作者入口。
- 公開 CSS `/_next/static/css/3649c890734752f4.css` 已確認包含內容寬標題與 chat-thread / feed-content 窄欄容器規則。

## 預覽與限制

- 本機預覽：`http://127.0.0.1:3016/workspace-preview?layout=quad&theme=dark`。
- 四格合成資料預覽：`.tmp/workspace-quad-desktop.jpg`。
- 設定桌面／手機預覽：`.tmp/workspace-settings-desktop.jpg`、`.tmp/workspace-settings-mobile.jpg`。
- 手機發布彈窗：`.tmp/mobile-feed-composer-final.jpg`。
- 正式設定 `NEXT_PUBLIC_WORKER_CLOUD_ENABLED=false`：尚未驗證或部署實際 Firebase 規則，因此不能宣稱工作者正式雲端儲存已可用。
- 沒有測試真實使用者帳號或匯出正式資料；沒有部署 Firebase 規則。
- 瀏覽器響應式預覽不等同實體 iPhone／Safari、所有既有功能或完整正式登入流程的驗證。

