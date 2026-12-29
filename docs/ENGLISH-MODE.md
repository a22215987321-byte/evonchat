# EVONCHAT 英語模式

## 已實作

- Google 登入工作區的桌面側欄、手機「更多」均有「英語模式」入口；`/?view=english` 也可進入。
- 精簡雙分頁：一對一、直播課堂。淡粉紅 `#FFF5F8 → #FADCE8`，按鈕 `#D86F9D`。
- 用戶從現有好友選擇「我的老師」，名單以 UID 分隔保存在本機。不是教師認證或權限角色；沒有假老師、預約或付款功能。
- 一對一文字完全沿用 `private_chats/{chatId}/messages`、既有訂閱及發送函式；課堂只移除重複身份列和介紹。
- 私人視訊具邀請、接聽、拒絕、麥克風／攝影機開關、結束、逾時、ICE 暫存及媒體清理。
- 英語直播沿用電影院 `cinemaRooms`，新增 `category: 'english'`。公開課堂支援攝影機／麥克風、螢幕分享及既有留言。原電影院也能使用攝影機。
- 專屬模式採延後載入，CSS 限定在英語模式，不改其他主題。

## 尚未開通：私人視訊

`NEXT_PUBLIC_ENGLISH_CALLS_ENABLED` 預設未設定／false；停用時不讀取、不寫入私人通話集合、不自動取得媒體權限。文字及公開直播不受此旗標影響。

專案沒有正式 Firebase 權限規則的副本，不能假設新集合已有安全保護。`firestore.english.rules` 是整合片段，**不是可直接取代整份規則的檔案**。

啟用前必須：

1. 取得目前正式 Firestore 規則，合併片段至既有 documents scope；保留其餘資料權限。檢查並移除任何會讓 `englishCalls` 被廣泛允許的重疊規則。
2. 在 Firebase Emulator 驗證：未登入／匿名／第三方不可讀寫、只限雙方好友建立、參與者不可變更、只能被邀請者接聽、結束後不能繼續寫 ICE。
3. 注意 SDP／ICE 可能包含網路位址：只允許參與者讀取，不加入日誌、不發送到公開電影院。決定並設定資料保留與清除政策；目前程式只標記 ended，不會清掉既有子集合。
   `expiresAt` 是兩分鐘的接聽期限，不是資料 TTL；不能直接用它刪除仍在進行中的通話。
4. 套用並驗證規則後，再將 `NEXT_PUBLIC_ENGLISH_CALLS_ENABLED=true` 加入部署環境並重新編譯。
5. 使用兩個測試帳號／兩台裝置，實測接聽、拒絕、掛斷、切換帳號、網路切換及 iPhone Safari。

規則限制通話參與者、對稱好友關係、封鎖、狀態轉換及資料大小；既有 users/friends 的寫入規則仍必須另行驗證。此輪沒有執行 Emulator，也沒有修改 Firebase 正式規則。

## 直播與網路限制

- 公開英語直播不是私密課堂，所有用戶均可在電影院看到。
- 攝影機由點擊開課／開始視訊觸發；拒絕權限顯示錯誤，不偷偷改用另一種媒體來源。
- 螢幕分享是否可用由瀏覽器能力決定，不可用時顯示攝影機替代提示。
- 現有 WebRTC 只有 STUN，沒有 TURN。部分 NAT／公司網路不能直接連線；正式跨網路驗收及具短效憑證的 TURN 中繼仍待配置。不要把永久 TURN 密碼放入公開環境變數。
- 未新增錄影、教師資格審核、收費、排課系統。

## 預覽與測試

- `/english-preview` 僅開發環境可用，正式環境 404。
- 預覽使用明示示範資料及模擬等待畫面；不使用真實帳號、不連接 Firestore、不請求攝影機、不代表真實視訊已驗收。
- `EnglishMode.test.js`：老師清單、空狀態、文字區、通話入口、離開確認、直播篩選、建課、留言及媒體 API 選擇。
- `EnglishCall.test.js`：停用旗標、雙方邀請、接聽、逾時前提、提早 ICE、拒絕權限、取消中的媒體取得、卸載清理。
- `ChatRoomMobile.test.js`：手機模式入口、僅一份原私訊 Composer、原訊息發送路徑、公開英語電影院建立及離開。

## 本次檔案

- 修改 `components/ChatRoom.js`：模式入口、原私訊嵌入、公開電影院攝影機與媒體清理；不改原訊息發送函式。
- 修改 `components/ChatMoreMenu.js`：手機英語模式入口。
- 修改 `pages/_app.js`：開發预覽隱藏全站非必要浮動工具。
- 修改 `__tests__/ChatRoomMobile.test.js`：英語模式整合及 IME 回歸。
- 新增 `components/english/EnglishMode.js`、`EnglishMode.module.css`：精簡模式介面、視訊控制、老師清單、公開直播。
- 新增 `lib/useEnglishCall.js`、`lib/englishMedia.js`：私人訊號流程、媒體取得及清理。
- 新增 `firestore.english.rules`：待合併驗證的權限片段。
- 新增 `pages/english-preview.js`：開發用合成資料預覽。
- 新增 `__tests__/EnglishMode.test.js`、`EnglishCall.test.js`：UI 與通話單元測試。

## 驗證紀錄

2026-10-06：33 個測試組／282 個測試通過；ESLint 無錯誤，新檔案無警告（主聊天室保留 7 個既有 Hook 警告）。本機 Next.js 正式編譯成功，未部署。

瀏覽器操作預覽：390×844 手機、1280×800 桌面；測試老師選擇、文字送出、公開課堂入口及留言。頁面 scrollWidth 分別等於 390／1280，無橫向溢出。截圖位於 `.tmp/english-preview-shots/`。

以上瀏覽器操作只針對明示示範資料頁；沒有真實雙人 WebRTC、正式 Firebase 權限或 iPhone 實機驗收。
