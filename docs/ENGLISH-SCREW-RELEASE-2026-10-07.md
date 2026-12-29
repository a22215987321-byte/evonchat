# 英語模式與螺絲配對遊戲發布紀錄

## 正式部署

- 日期：2026-10-07（UTC+8）
- Deployment：`dpl_8YabHYnJqhMJihRuzKMBDEbx8T5j`
- 發布網址：https://www.evonchat.com/ 與 https://evonchat.com/
- Vercel 部署網址：https://my-food-site-v2-main-mxr924i8n-a22215987321-6406s-projects.vercel.app
- 狀態：Ready，透過 `vercel promote` 完成正式網址切換。
- 舊正式版：`dpl_26GG9dSMpGrJ56kv8U2qWz5jkv1Q`；保留為回復版本。

## 來源與範圍

正式來源是 `.tmp/english-screw-release-20261007` 隔離副本，以實際已部署的 `.tmp/audio-release-20261006` 為基底，保留音訊修正與既有大富翁。沒有將工作區其他未完成修改納入，沒有 commit 或 push。

工作區 HEAD 為 `6e64307905a96b27f260b58c15de703ca656daed`，本輪包含未提交的功能修改；正式部署不是直接使用整個 dirty 工作區。

新增／修改來源：

- `components/board-game/GameHub.js`、`GameHub.module.css`：增加螺絲遊戲卡片，保留原有大富翁。
- `components/board-game/ScrewGame.js`、`ScrewGame.module.css`：手機自適應 iframe、返回遊戲列表、雜湊帳號分開存檔、切換分頁暫停。
- `public/games/screw-match.html`：完整 100 關單檔遊戲，加入帳號存檔 key 與可信父頁暫停訊息。
- `components/english/EnglishMode.js`、`EnglishMode.module.css`：淡粉紅英語模式、好友老師選單、文字課堂與公開直播介面。
- `lib/englishMedia.js`、`lib/useEnglishCall.js`：媒體生命週期工具；私人通話 hook 本次明確停用。
- `components/ChatRoom.js`：桌面／手機／深連結入口、既有私訊整合、英語直播與 offerId 重進隔離；普通電影院保留舊主持端相容分支。
- `components/ChatMoreMenu.js`：手機「更多」的英語模式入口。
- `components/ChatComposerActions.js`：可選 popover zIndex，避免課堂附件選單被覆蓋。
- `pages/english-preview.js`：僅 development 的合成資料預覽，production 回傳 404。

依賴清單與正式基底一致；沒有部署 Firebase 規則、索引、TURN 或其他第三方設定。秘密檔案、測試、文件和本機快取不在部署上傳範圍內。

## 驗證結果

- 發布副本 Jest：31 組、255 項測試全部通過。
- 新／修改獨立元件 ESLint 通過；Next 的全專案 types/lint skip 是繼承正式基底，本次未擴大。
- 本機正式建置與 Vercel 正式建置成功。
- 遊戲 VM 驗證：10,000 個生成種子、100 關完整解法、92 次孔滿復活、限步／撤回／動畫鎖／最後關、帳號存檔隔離、來源不可信訊息排除、切頁暫停、損壞存檔及每日挑戰，執行錯誤 0。
- 瀏覽器 390px 預覽：遊戲中心、第一關畫布、返回列表；英語模式首頁、加入老師、文字課堂與直播入口。未宣稱真機或雙裝置直播驗收。
- 兩個正式網址首頁及 `/games/screw-match.html`：HTTP 200；遊戲 SHA-256 與發布副本一致。
- 兩個正式網址及本機 production 的 `/english-preview`、`/game-preview`：HTTP 404。
- 正式首頁 JavaScript：包含英語模式入口及 `privateCallsEnabled:!1`。
- 正式網址瀏覽器 390px 驗收：主選單可開始第 1 關，點選螺絲後木板剩餘數 18 → 17、步數 0 → 1，螺絲進入暫存孔；瀏覽器 error 日誌為空。使用獨立合成存檔 key，沒有操作真實用戶進度。

## 使用入口與限制

- 訪客：開側欄 → 遊戲 → 擰螺絲配對。
- Google 登入：桌面側欄／手機「更多」→ 遊戲；手機「更多」→ 英語模式。
- 英語深連結：`/?view=english`，需登入一般模式。
- 英語老師由用戶從好友自行選擇，並非認證教師。
- 私人視訊明確保持停用，待參與者權限規則、TURN 和真機驗證完成才啟用。
- 公開直播沿用既有電影院與 STUN。跨網路／iOS 實際媒體播放未完成真機測試，不能保證所有網路均可連線。
- 遊戲存檔限本機瀏覽器，沒有雲端進度同步、金流或真實廣告。

## 預覽

- `.tmp/screw-release-mobile.jpg`：390px 發布副本遊戲畫面。
- `.tmp/english-release-live-mobile.jpg`：390px 英語公開直播介面，合成資料預覽。
- `.tmp/screw-production-mobile.jpg`：正式網址 390px、點選螺絲後的畫面。
