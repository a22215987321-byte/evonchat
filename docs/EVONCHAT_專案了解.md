# EVONCHAT 專案了解與接手指南

> 整理日期：2026-09-28（香港時間）  
> 程式碼基準：`1f5a913dcca276415a3a6d5d73a34b8800fc6b0b`  
> 用途：讓專案擁有人、接手開發者或其他 AI 快速了解現況。這是程式碼與既有發佈紀錄的整理，不是完整安全稽核，也不表示所有外部服務已重新實測。

## 1. 一分鐘了解 EVONCHAT

EVONCHAT 是結合即時聊天、社群動態、個人頁、AI 助手與工具的網站，並提供獨立的訪客工作區。桌面與手機共用同一套 Next.js 專案。

- 正式網站：[EVONCHAT](https://www.evonchat.com/)。
- 原始碼：[GitHub — MYKK](https://github.com/a22215987321-byte/MYKK)，目前分支為 `main`。
- 本機專案：`C:\GPT專用 1\EVONCHAT`。
- 網站與 API 部署在 Vercel；Firebase 負責登入及 Firestore 資料；Cloudflare R2 儲存上傳附件。
- 會員與訪客使用不同聊天元件、資料路徑及功能範圍，不能視為同一套 AI 對話。
- 訪客有 27 個 Skills 提示模板，但**尚未接上訪客 AI 回覆 API**。
- 會員 AI 助手已有後端串接；目前前端只對指定擁有者帳號開放，不是所有 Google 登入者都可用。

## 2. 技術架構

| 層級 | 現有技術與用途 |
| --- | --- |
| 網站框架 | Next.js 14.2.5，使用 Pages Router，不是 App Router |
| UI | React 18；主要是 JavaScript，部分 AI Office 模組使用 TypeScript |
| 樣式 | CSS Modules、全域 CSS、元件內樣式及 Tailwind 混合使用 |
| Authentication | Firebase Authentication：Email／密碼、Google、Anonymous |
| 即時資料 | Cloud Firestore；聊天透過 `onSnapshot` 訂閱 |
| 附件儲存 | Cloudflare R2，使用 S3 相容 API 與預簽名上傳網址 |
| AI API | Next.js API Routes 轉接 DeepSeek、OpenRouter，以及可選的 FreeLLMAPI |
| 富文字／AI Markdown | Tiptap、react-markdown、remark-gfm 等 |
| 測試 | Jest、ESLint、TypeScript 檢查、Next.js build |
| 正式部署 | Vercel，專案名稱仍為 `my-food-site-v2-main` |

套件名稱 `my-food-site-v2` 是歷史名稱，不代表網站目前仍是食品專案。套件的實際安裝版本以 `package-lock.json` 為準。

主要資料流：

```text
瀏覽器／手機
├─ Firebase Auth → 登入身分與 UID
├─ Firestore → 個人資料、聊天、貼文、AI 對話紀錄
├─ /api/upload → 取得預簽名網址 → 瀏覽器直接 PUT 檔案到 R2
└─ /api/ai/chat、/api/ai/image → 外部 AI Provider
```

聊天不是由本專案自架 WebSocket 伺服器傳遞。Firebase Storage 雖有初始化，但目前檢查的主要附件上傳流程使用 R2。

## 3. 登入與兩種工作區

### 3.1 會員模式

- 支援 Email／密碼、Google 登入及註冊。
- 主入口為 `pages/index.js`，登入後載入 `components/ChatRoom.js`。
- 主要功能包含公共大廳、私人聊天、群組、好友、動態消息、個人頁及媒體。
- 手機底部分頁為「首頁／動態消息／AI 助手／我」。
- AI 助手、浮動 AI 與 AI Office 入口目前受 `aiChatAllowed` 的指定 Email 條件限制。
- **這個前端條件不是後端授權保護**；正式權限仍需在 API 驗證。

### 3.2 訪客模式

- 使用 Firebase 原生 `signInAnonymously`，不是所有人共用固定帳密。
- 每個匿名使用者有 Firebase UID；同一瀏覽器保留登入狀態時可沿用原身分，並非每次重新整理都建立新人。
- `pages/index.js` 依 `user.isAnonymous` 切換至 `components/GuestChatRoom.js`。
- 訪客資料包含 `accountType: "guest"`、`isGuest: true` 與 `ownerId`。
- 可建立訪客聊天、儲存自己的文字訊息、使用 Skills 草稿及切換外觀。
- EVON 名稱及預設問候是介面／預設內容；不能當成真人已回覆或 AI 已連線。
- HIGH／EXTRA 目前是訪客介面的選擇，不代表已調用對應推理模型。
- 訪客目前沒有附件上傳或真實 AI 自動回覆。
- 登出使用 Firebase Authentication 的登出流程。

Firebase Console 必須啟用 Anonymous 登入供應商。匿名登入啟用與否、Firestore 權限是否正確，是兩件不同的事。

## 4. 資料存在哪裡

以下為主要路徑，並非完整 schema：

| Firestore 路徑 | 用途 |
| --- | --- |
| `users/{uid}` | 會員個人資料 |
| `hall_messages/{messageId}` | 公共大廳訊息 |
| `private_chats/{chatId}/messages/{messageId}` | 私人聊天訊息 |
| `groups/{groupId}/messages/{messageId}` | 群組訊息 |
| `posts/{postId}`、其 `comments` 子集合 | 動態貼文與留言 |
| `aiChats/{uid}/conversations/{conversationId}` | 會員 AI 對話紀錄 |
| `guest_users/{uid}` | 訪客個人資料 |
| `guest_users/{uid}/chats/{chatId}` | 該訪客的聊天 |
| `guest_users/{uid}/chats/{chatId}/messages/{messageId}` | 該訪客的訊息 |
| `projectFiles/{fileId}` | 專案文件與資料夾紀錄 |

UID 路徑和前端查詢只能表達資料歸屬，**真正的存取隔離必須由 Firestore Security Rules 強制執行**。

[訪客權限說明](GUEST_AUTH_FIRESTORE_RULES.md) 提供可合併的規則範例，不是完整正式版規則。正式部署中的完整 Rules 不在目前版本庫內，因此不能僅憑此專案保證所有集合均已正確隔離。尤其不能用「任何已登入者均可讀寫」的全域規則涵蓋匿名使用者。

## 5. AI 助手的真實能力與限制

### 5.1 會員 AI

- 元件：`components/AiChatRoom.js`。
- 文字 API：`pages/api/ai/chat.js`。
- 圖片生成 API：`pages/api/ai/image.js`。
- 文字請求由伺服器依允許的模型 ID 選擇 Provider，API Key 不應放到瀏覽器端。
- 目前文字 API 使用非串流回覆，單次上游請求逾時約 30 秒。
- 圖片生成 API 的逾時約 60 秒；有實作不等於所有模型與帳號額度均可用。
- 模型選單中的 ID 是程式配置，不能用來證明上游模型一定存在、可用或與顯示名稱完全一致。
- 歷史對話列表目前查詢最近 50 筆，不代表帳號只能建立 50 筆。
- 對話歷史可多選刪除；刪除是真實資料操作，不應拿正式使用者資料做測試。

FreeLLMAPI 路由已預留。需配置後端服務網址與金鑰；Vercel 上的服務不能連到使用者電腦的 `localhost`。配置存在的檢查也不等於上游健康檢查。詳見 [FreeLLMAPI 設定](FREELLMAPI.md)。

### 5.2 尚未具備的能力

- 訪客 AI 自動回覆尚未接入；這是先前確認可延後的工作。
- 訪客 Skills 選單未同步加入會員 AI 助手。
- AI 助手沒有真正的附件分析流程；某些版型的附件按鈕僅顯示「即將推出」。
- 上傳到聊天或專案文件庫的檔案，不會自動送給 AI 閱讀。
- 尚不能把 Excel Skill 當成可下載 `.xlsx` 的產檔引擎。
- AI Office 有獨立元件與 API，但不是把桌面版執行環境、瀏覽器操作、資料庫工具完整搬到網站。

## 6. Skills：目前共 27 個

這裡的 Skill 是**版本化的專業提示模板**，不是安裝在伺服器上的執行工具。

流程：選擇 Skill → 方法與欄位填入草稿、保留原草稿 → 使用者修改 → 手動送出。選取本身不呼叫模型、不建立權限，也不執行外部動作。

| 分組 | 數量 | 模板 |
| --- | --- | --- |
| 一般任務 | 6 | 整理重點、幫我寫作、翻譯潤飾、拆解計畫、腦力激盪、解釋概念 |
| 研究與決策 | 8 | 學術論證架構、客戶研究證據、競爭情報分析、決策分析寫作、證據式學術寫作、市場擴張分析、市場研究分析、商機證據評分 |
| 資料與模型 | 3 | 產能模型、資料查詢方法、公式規格驗證 |
| 財務控制 | 5 | 預算模型控制、佣金規則正式化、財務差異分析、發票草稿驗證、對帳控制方法 |
| 銷售規劃 | 4 | 銷售管線覆蓋分析、銷售通話策略、銷售預測情境模型、報價與定價控制 |
| 試算表與報表 | 1 | Excel 試算表製作 |

重要邊界：

- 方法已改編進專案，不會即時同步 AI Office 的本機 Skill 目錄。
- 沒有額外安裝 DuckDB、精確計算器、CRM 連接器或 Excel 產檔工具。
- 沒有來源的數字應標為未知；沒有工具驗證時不能宣稱計算已驗證。
- 不得假造下載連結、引用、已開立發票、已核准報價或已聯絡客戶。

相關檔案：`lib/guestSkills.js`、`lib/dataFinanceSalesSkills.js`、`lib/excelGeneratorSkill.js`、`components/GuestSkillsSheet.js`。詳見 [Skills 接入說明](skills-data-finance-sales.md)。

## 7. 文字與上傳限制

**不同入口限制不同，不能把「檔案 25MB／圖片 20MB／影片 200MB」視為已統一套用全站。**

| 入口 | 目前程式中的限制 | 注意事項 |
| --- | --- | --- |
| 會員 AI 文字 API | 最近 20 則，每則最多 4,000 個 JavaScript 字串單位 | 超出部分用 `slice` 截斷；不是 4,000 tokens；Emoji 可能占多個單位 |
| AI 圖片生成提示 | 2,000 個字串單位 | 與文字聊天 API 分開 |
| AI Office 文字 API | 最近 24 則，每則 4,000 個字串單位 | 獨立於一般 AI 聊天 |
| 一般聊天／訪客文字 | 檢查的發送程式未設統一字數上限 | 不代表無限；仍受資料庫文件大小與正式 Rules 限制 |
| 大廳／私訊／群組文件附件 | 單檔 25 MiB，前端限制 | 不涵蓋任意副檔名 |
| 大廳／私訊／群組圖片及影片 | 該附件檢查路徑未套用上述文件大小上限 | 不能宣稱此入口已有 20／200 MiB 限制 |
| 動態／個人頁貼文圖片 | 每張 20 MiB，最多 9 張 | 前端媒體驗證 |
| 動態／個人頁貼文影片 | 單支 200 MiB，每篇一支 | 前端媒體驗證 |
| 動態／個人頁貼文音樂 | MP3 單檔 25 MiB，每篇一首 | 圖片、影片、音樂不能混合於同一篇 |
| 專案文件庫 | 文字檔單檔 512 KiB，每位使用者總容量 5 MiB | 目前程式限制；不是一般二進位附件庫，也不是 AI 知識庫 |
| 訪客／會員 AI 附件 | 尚未提供完整可用流程 | 不可與一般聊天附件混為一談 |

介面通常顯示 MB，但這些檔案限制使用 `1024 × 1024` 計算，即 MiB。

一般聊天文件允許的副檔名為 `md、markdown、txt、json、csv、log、yml、yaml、pdf、doc、docx、xls、xlsx、ppt、pptx`。專案文件庫只接收其中的純文字格式，不接收 PDF／Office 二進位檔。

Firestore 單一文件上限為 1 MiB，包含欄位與相關開銷，不能換算成固定中文字數。AI 對話以訊息陣列存入對話文件時，也要考慮長對話累積大小。[Firebase 官方配額](https://firebase.google.com/docs/firestore/quotas)

### 200MB 的 1080p 影片大約多長？

1080p 只是解析度，時間取決於影片加音訊的總位元率。用 200MB 概算：

| 總位元率 | 大約長度 |
| --- | --- |
| 4 Mbps | 6 分 40 秒 |
| 8 Mbps | 3 分 20 秒 |
| 12 Mbps | 2 分 13 秒 |
| 20 Mbps | 1 分 20 秒 |

這是容量換算，並非編碼品質承諾。實際還會受容器開銷與可變位元率影響；若使用程式中的 200 MiB，時間會略長。

## 8. 上傳流程與目前需要補強的地方

1. 前端傳送檔名與 MIME type 至 `/api/upload`。
2. API 回傳有效期約 5 分鐘的 R2 預簽名 PUT 網址及公開網址。
3. 瀏覽器把檔案直接傳到 R2。
4. 應用程式把附件網址等資料寫入對應聊天或貼文。

大檔案本體不經過 Next.js 上傳 API，因此不是單純把 Vercel 的 request body 設大就能改善。

目前 `/api/upload` 的處理函式未驗證 Firebase ID token，也未依使用者檢查檔案大小、配額或內容。前端選檔限制可以被繞過。附件回傳的是公開 URL；Firestore 的聊天權限不會自動保護 R2 物件，私密附件的下載授權亦需另行核對。

建議先補上伺服器授權、使用者隔離、上傳／下載權限、檔案驗證及配額，再考慮擴大流量。此文件只記錄問題，沒有修改任何正式設定。

## 9. 主要程式碼導覽

| 檔案／目錄 | 主要責任 |
| --- | --- |
| [pages/index.js](../pages/index.js) | 登入生命週期、會員／匿名分流 |
| [lib/firebase.js](../lib/firebase.js) | Firebase 初始化與登入工具 |
| [components/AuthScreen.js](../components/AuthScreen.js) | 深紫色登入頁、各登入入口 |
| [components/ChatRoom.js](../components/ChatRoom.js) | 會員聊天主體、好友／群組、功能切換與手機主畫面 |
| [components/GuestChatRoom.js](../components/GuestChatRoom.js) | 獨立訪客聊天、草稿、Skills 與訪客選項 |
| [components/AiChatRoom.js](../components/AiChatRoom.js) | 會員 AI、模型選擇、歷史、模式列與輸入區 |
| [components/ChatMobileTabBar.js](../components/ChatMobileTabBar.js) | 手機底部四個分頁與 AI 玻璃效果 |
| [components/Feed.js](../components/Feed.js) | 動態消息、貼文與互動 |
| [components/ProfileView.js](../components/ProfileView.js) | 個人頁與個人內容 |
| [components/ProjectFilesPanel.js](../components/ProjectFilesPanel.js) | 專案文件管理與富文字編輯 |
| [components/office/OfficeMode.js](../components/office/OfficeMode.js) | 網頁版 AI Office 入口 |
| [lib/useMediaAttachments.js](../lib/useMediaAttachments.js) | 貼文圖片／影片／音訊選擇與上傳流程 |
| [components/media-editor/mediaValidation.js](../components/media-editor/mediaValidation.js) | 貼文媒體格式與大小驗證 |
| [pages/api/upload.js](../pages/api/upload.js) | R2 預簽名網址 API |
| [pages/api/ai/chat.js](../pages/api/ai/chat.js) | AI 文字後端、模型路由與文字限制 |
| [pages/api/ai/image.js](../pages/api/ai/image.js) | AI 圖片生成後端 |
| [styles/theme.css](../styles/theme.css) | 全站主題變數 |
| [components/ThemeToggle.js](../components/ThemeToggle.js) | 會員主題切換 |
| [__tests__](../__tests__) | UI、互動與 API 測試；另有分散於模組內的測試 |

此外還有語言學習、GitHub 熱門、媒體編輯、貼圖、日曆等模組。存在元件或 API 不代表本次已逐項驗證，不應一律宣稱是完整可用產品。

## 10. UI／UX 已確立的方向

- 訪客工作區朝 Manus 類型的簡潔、文件式聊天呈現發展，不使用厚重彩色 AI 泡泡。
- 訪客可選四種外觀：淺色預設、柔和珠光、幽影深窗、簡約四卡。會員主題系統是另一套，不限這四種。
- 登入頁固定深色紫色，不再放右上主題選擇器。
- 手機需保留 drawer、底部分頁、安全區與正常捲動；不能以固定高度把內容裁掉。
- AI 全頁模式上方工具列與下方輸入／導覽區有半透明玻璃效果，訊息可從後方透出。
- AI 引用／重點段落使用淡背景區塊，而不只有左側直線。
- AI 模型選擇已移到上方模式列，模式列可收合；歷史對話使用最多兩欄與批次刪除。
- 一般社交聊天、會員 AI、訪客聊天不是完全相同版型，不能把某一處的樣式要求全域套用。

後續微調應限定到指定元件及樣式，避免順手重寫 Authentication、資料結構、聊天發送流程或其他頁面。

## 11. 本機開發、檢查與部署

### 本機啟動

在專案根目錄執行：

```powershell
npm ci
npm run dev -- --port 3002
```

已安裝依賴且未更動 lockfile 時，不必每次重裝。`http://127.0.0.1:3002/` 只在該電腦服務啟動時可用，手機上的 `127.0.0.1` 是手機自己，不是開發電腦。

### 功能變更的驗證指令

```powershell
npx tsc --noEmit --incremental false
npm run lint
npm test -- --runInBand
npm run build
git diff --check
```

`package.json` 沒有 `typecheck` script。`next.config.js` 設定了 `typescript.ignoreBuildErrors` 與 `eslint.ignoreDuringBuilds`，因此 **build 成功不能取代獨立 typecheck／lint**；型別檢查的範圍也受 `tsconfig.json` 影響。

不要讓同一專案的 dev 與 build 同時寫入同一個 `.next`。依改動風險選擇驗證；純文件變更不用重建整站。

### 部署現況

- 目前正式環境使用 Vercel，GitHub 儲存庫是上述 `MYKK`。
- 最近已確認成功的正式發佈為本文件基準 commit，包含新增 Skills 與 AI 玻璃介面。
- 推送成功與正式部署成功是不同狀態；有部署要求時應分別回報。
- 變更金鑰／環境變數需依 Vercel 的環境與重新部署流程處理。
- 此次新增說明文件不包含 push、部署或後台設定變更。

上一輪功能發佈紀錄：20 個測試套件、178 個測試通過；獨立 TypeScript 檢查及 build 通過，lint 無錯誤但有既存警告。本文件整理期間未重跑這些檢查。上一輪沒有完成真機手機視覺驗證，不能把 JSDOM 測試當成 iPhone 實測。

### 後端環境變數

以下只列名稱，不記錄任何金鑰內容；並非全站所有模組的完整清單。

| 模組 | 變數 |
| --- | --- |
| R2 上傳 | `R2_ENDPOINT`、`R2_ACCESS_KEY_ID`、`R2_SECRET_ACCESS_KEY`、`R2_BUCKET_NAME`、`R2_PUBLIC_URL` |
| 文字／圖片 AI | `DEEPSEEK_API_KEY`、`OPENROUTER_API_KEY` |
| 可選 FreeLLMAPI | `FREELLMAPI_BASE_URL`、`FREELLMAPI_API_KEY`、可選 `FREELLMAPI_MODEL` |

秘密金鑰不可加上 `NEXT_PUBLIC_`、貼到文件或提交 Git。`.env*` 已在忽略清單，但提交前仍需確認 diff。

## 12. 已知風險與建議優先順序

### 優先：權限與成本保護

1. 為 `/api/upload`、AI API 等端點補上伺服器端身分與權限驗證；目前檢查的 AI／upload 處理函式沒有 Firebase ID token 驗證。
2. 加入速率限制、每人配額與濫用保護，不能靠前端指定 Email 保護付費 AI 額度。
3. 取得並版本化正式 Firestore Rules，測試匿名／會員／跨 UID／群組成員等權限邊界。
4. 釐清 R2 公開附件與私人附件策略；聊天室資料不能讀，不代表持有附件 URL 的人不能下載。

### 然後：容量與使用體驗

1. 統一各上傳入口的大小規則，並建立後端可執行的驗證，不只改前端提示。
2. AI 長訊息改成明確提示／拒絕／分段策略，避免目前無提示截斷。
3. 長 AI 對話評估改成訊息子集合或其他分頁儲存，避免整段歷史累積在同一文件。
4. 若要 AI 讀附件，需新增解析、OCR、內容切分及授權傳遞；單純上傳不會自動分析。
5. 若要 Excel 下載，需真正的產檔、計算／驗算與下載授權流程。
6. 訪客 AI、會員 Skills 選單與上游模型驗證應獨立規劃，不假裝現有模板已完成整合。

這些是接手建議，**不是本文件已實作的改動，也不構成購買服務或擴大權限的授權**。

## 13. 是否需要另外租伺服器？

目前已經有 Vercel、Firebase 與 R2，並不是「沒有伺服器」。現有文字截斷及多數檔案限制來自程式設定，租 VPS 不會自動解除。

- 一般聊天與附件：先補權限、驗證、配額及上傳穩定性，未必需要搬家。
- 200MB 影片：可評估分段／可續傳上傳；現有直接 PUT 不等於已有斷點續傳。
- 大量轉碼、長時間 OCR、批次 Excel 或背景工作：才評估獨立 worker／容器／VPS。
- 自架 FreeLLMAPI：需可被 Vercel 存取的服務，不代表免費無限模型額度。

應依同時在線人數、儲存量、下載流量、AI 用量及背景工作時間估算，再選主機，不先假定租機器就能解決全部問題。

## 14. 給下一位開發者／AI 的交接提醒

1. 先讀本文與 `CLAUDE.md`，檢查 `git status`，保留使用者既有改動。
2. 先辨別要求的是會員聊天、會員 AI、訪客工作區還是 AI Office。
3. 不要把 Skill 提示模板、實際 AI API 與工具執行能力混為一談。
4. 不要假設所有 Google 登入者能用 AI，也不要把前端按鈕隱藏當成授權。
5. 測試用本機假資料／隔離帳號，不刪除正式對話或任意發布貼文。
6. 手機至少檢查 390px、鍵盤彈出、長文、捲動、浮層及底部安全區。
7. UI 改動提供可見預覽；遇到無法核對的後台狀態或重大問題，明確回報，不反覆繞圈。
8. 回報區分「已修改」「已測試」「已推送」「已部署」，不能互相代替。

---

維護方式：新增功能、修改限制、變更權限或部署架構後，同步更新本文日期、程式碼基準與對應章節；不要把尚未完成的需求寫成既有能力。
