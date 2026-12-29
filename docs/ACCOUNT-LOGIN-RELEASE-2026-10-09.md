# 帳號登入入口發布紀錄

日期：2026-10-09（香港時間）。

## 已發布

- 正式站：https://www.evonchat.com/
- 新部署：`dpl_GrYWJdhLu5MsviThsBxuHtbL12e2`，Ready。
- 正式 Build ID：`0TvSbnPzUMJtZddoPIw0R`。
- 原正式版本／回復參考：`dpl_7S3QRDbSoedsu7NMJyfpy2tmQzk3`。
- 隔離發布來源：`.tmp/account-login-release-20261009`。
- 來源基準：`.tmp/workspace-release-20261007`；不是整個未提交工作目錄。
- Worker 雲端旗標仍為 false；未修改 Firebase 規則或認證政策。

## 行為與限制

登入首頁新增「使用帳號登入」，可在此選「建立帳號」。帳號支援 3–24 個 ASCII 英文字母、數字、底線或連字號，首字須為英文字母或數字；純數字帳號如 123 可以提交註冊，是否已使用由 Firebase 判定。

此入口將帳號轉為保留命名空間的登入識別，仍使用 Firebase Email/password provider 驗證原密碼並取得 UID。不新增身份繞過、管理員權限或硬編碼密碼。一般 Email、Google 及既有帳號切換流程保留。

密碼前端下限維持 6 個字元，亦須符合 Firebase 專案的實際政策。123 不符合下限。帳號沒有聯絡 Email，介面明確提醒無法使用郵件找回密碼。尚未實作帳號專用復原流程。

## 驗證

- 根工作目錄：8 個相關測試套件、120 項測試通過。
- 隔離發布版本：7 個相關測試套件、112 項測試通過。
- 隔離版本 tsc、Next 正式建置及 Vercel 雲端建置通過。
- 獨立唯讀覆核：基準與發布來源差異限指定 12 個登入／預覽／測試檔案；原 data 模組保留。
- 本機合成資料 UI 預覽：桌面、390px、320px 登入與註冊畫面無橫向溢出。
- 正式首頁 HTTP 200；首頁引用的公開 JS 包含新帳號識別模組。
- 正式瀏覽器確實顯示「使用帳號登入」按鈕。
- `/account-login-preview` 正式 HTTP 404；該頁只在 development 展示合成資料，不登入或建立帳號。

## 尚待使用者操作

未建立實際帳號 123，未設定密碼，未執行真實 Firebase 註冊／登入驗證。依 computer-use 的認證操作限制，首次密碼設定與登入交由使用者在正式頁完成。

指定的 direct-comparison-2026-10-09.jpg 尚未發到公共大廳；需要有效已登入工作階段。後續應透過圖片上傳發送實際圖片，不傳路徑、不替使用者繞過認證。

預覽截圖：`.tmp/account-login-mobile-20261009.png`（合成資料）及 `.tmp/account-login-production-20261009.png`（正式登入首頁）。
