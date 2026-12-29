# EVON TOWN 第一階段交付與驗收

日期：2026-10-02。狀態：**已部署正式版 https://www.evonchat.com**，Vercel 狀態 Ready。

正式部署：`dpl_3sHU6eBFzZbip9sqDHLxC3cDSGjN`。採用獨立發布目錄，沒有把既有未完成的 ProfileView 修改一起發布，也沒有推送 Git 或修改正式資料庫規則。

## 本次地圖、角色與入口更新

- EVONCHAT 一般帳號與訪客新增「遊戲」中心，點選「大富翁 3D」遊玩；手機功能選單也有入口。
- 地圖上色，預建 24 間商店及屋頂、窗框、遮陽棚；增加監獄欄杆與瞭望塔、警局、銀行、河道橋樑、公園與噴水池。
- 男女角色重新製作髮束、眼睛與五官、衣物、手指及鞋底。女生沒有帽子；男生沒有背包或胸帶。新增可旋轉、縮放的「角色展示」。
- 監獄不只是裝飾：前往監獄格會移送；可付 $100 保釋或擲雙骰出獄，最多等待兩次，第 3 次強制付費出獄。路過監獄只是探訪。
- 規則升級為 v2，既有 v1 本機存檔保留金錢、土地與回合後自動遷移。
- 角色展示開啟時卸載棋盤畫布；手機棋子降低曲面細分，保留造型特徵。
- 本輪最終測試：**30 suites、259 tests 全部通過**；1,000 場完整模擬、監獄／保釋／舊存檔遷移、遊戲中心入口及回歸測試通過。獨立發布建置與 Vercel 正式建置均成功。
- 390px 實測無水平溢出；四人資產列正常；離開再進入可恢復已買土地與現金；手機角色視窗可用且同時僅有一個 3D 畫布。
- 上線後另於正式站以訪客開啟遊戲中心、開始新局、擲骰 3 + 4 並買下綠蔭餐館；現金由 $1,500 降至 $1,250、土地數變為 1。正式版 390px 寬度檢查為 390/390，沒有 console error；實際截圖 `.tmp/town-validation/production-mobile.png`。
- 下方「第二輪修正／實測結果」保留第一階段驗收紀錄；上列為本輪新增與最新測試數。

## 預覽及入口

- 本機驗收：http://127.0.0.1:3016/game-preview
- 直接遊玩：http://127.0.0.1:3016/game-preview?embedded=1
- 一般帳號、訪客模式側欄「遊戲」→「大富翁 3D」；手機也可從功能選單進入。
- 本機遊戲中心驗收：http://127.0.0.1:3016/game-preview?hub=1
- 預覽使用與聊天入口相同的 TownGame，不是另外一套展示動畫。預覽帳號僅作本機存檔隔離，不建立 Firebase 使用者。
- `/game-preview` 只在 development 可用，production 回傳 404。localhost 連結僅供這台電腦使用，不是手機或朋友可連線的公開網址。

## 本階段玩法

- 1 位玩家對 1–3 位規則型電腦，32 格原創小鎮地圖。
- 兩顆骰子、逐格 3D 移動、買地、收租、升級、出售、城市事件、稅金、破產及結算。
- 每人起始 $1,500；經過起點 $200。最後生還者獲勝，或第 20 回合依總資產結算，同分並列。
- 現金不足付債會自動變賣土地；仍不足就破產。電腦不使用 AI API。
- 暫停、速度切換、角色選擇、土地資訊、回合紀錄、2D 備援；沒有真實金錢或獎品。
- 這是簡化的完整單局規則，含監獄；不含拍賣、抵押、玩家交易或官方 Monopoly 品牌素材。

## 帳號、儲存與隔離

- 沿用 EVONCHAT UID、暱稱及頭像，不改聊天資料格式、發送 API、Firebase rules 或登入邏輯。
- 遊戲存檔在 `evonchat:town:v1:<UID>` 的 localStorage；只保存這個裝置與瀏覽器，不跨裝置同步。
- Web Locks 限制同帳號同時只有一個分頁寫入。沒有這項瀏覽器能力時明確提示只能在記憶體遊玩。
- 格式、規則版本、UID、數值與狀態驗證；損壞或存檔空間不足會顯示警告。
- 使用者仍能自行修改本機資料；這不是多人防作弊機制，不可把本機結算拿來發獎或做可信排行榜。

## 第二輪修正

1. 規則指令含回合／revision 驗證，防止快速重複點擊造成重複擲骰、扣款。
2. 修正 React StrictMode 初次掛載被誤判成其他分頁佔用。
3. 切回遊戲時重新讀取最新存檔；其他分頁的新局即使 revision 較低，也不再被舊局覆寫。
4. 遊戲背景、其他工作區最大化、切換聊天及頁面隱藏時，停止電腦計時器並釋放 WebGL。
5. 場景部分初始化失敗也會清理 GPU 資源；WebGL 無法使用或 context loss 有 2D 備援。
6. 限制像素比、陰影大小及動畫更新頻率；靜止場景不持續重繪。
7. 遊戲手勢不觸發聊天工作區收合；390px 無橫向溢出，窄版四人資產列改為 2×2。
8. 遊戲依需求載入，CSS module 隔離；開發與 build 使用分開輸出目錄。

## 實測結果

- `npm test -- --runInBand`：**30 suites、258 tests 全部通過**。
- 規則測試包含 **1,000 場不同 seed 的完整模擬**、每次指令後驗證狀態、資產／破產／回合不變量。
- 新增 UI 驗證：重複點擊、UID 隔離、鎖定、多分頁新局、暫停、確認視窗、2D fallback、context loss 回呼、場景釋放。
- 既有整套聊天／訪客／個人頁回歸測試通過。
- 瀏覽器實際使用按鈕完成一場 20 回合對局，包含買地、收租、現金不足略過、變賣及自然結算；重新整理後結算恢復。
- 該局最終資產：小晴 $3,062、阿森 $2,101、玩家 $2,022。
- 瀏覽器切至其他分頁後 canvas 數量為 0，對局 revision 停止；切回後正常接續。
- 390px、768px、1180px DOM 寬度檢查均未水平溢出；切換測試帳號後各自存檔隔離。
- 最新重新整理後沒有新增瀏覽器 error / warning。開發途中曾出現舊 Service Worker 腳本導致的 hydration 訊息，重新載入更新後未再出現。
- 新增遊戲程式、測試及預覽頁 ESLint 通過；`git diff --check` 通過。
- `npm run build` 通過。環境無法下載兩份既有 Google Fonts 樣式，Next 跳過字型最佳化，不影響 build 成功。
- 手機版與桌面實際截圖：`.tmp/town-validation/mobile-390.png`、`.tmp/town-validation/desktop-game.png`。

## 還未完成／不能宣稱已驗證

- 好友房間、多人同步、斷線重連及伺服器權威防作弊是下一階段，尚未開發。
- 目前是可旋轉、可行走的真正 3D 幾何角色；已依定案造型增加髮束、五官、衣物與鞋履細節，但仍是程序建模，不是逐像素還原參考圖片的精修 Blender 模型。
- 響應式是瀏覽器 viewport 實測，尚未做實體 iPhone／低階 Android 長時間發熱、耗電與 GPU 壓力測試。
- WebGL context-loss 路徑有模擬回呼測試，未以實體裝置製造 GPU crash。
- 本機存檔不是雲端備份；清除網站資料、換裝置或換網域不會帶走進度。
- 本次已依使用者要求部署；沒有推送 Git 或改正式資料庫規則，現有 ProfileView 等使用者未提交修改保留不動且未納入發布。

## 修改檔案

| 檔案 | 內容 |
| --- | --- |
| `lib/board-game/engine.js` | 純規則、電腦策略、資產結算及存檔驗證 |
| `lib/board-game/storage.js` | UID 分隔的本機存檔 |
| `components/board-game/useGameSession.js` | 儲存鎖、恢复、背景暫停及寫入失敗提示 |
| `components/board-game/townScene.js` | 3D 地圖、角色、移動、鏡頭與資源清理 |
| `components/board-game/townArchitecture.js` | 上色地圖、商店、監獄、銀行與景觀 |
| `components/board-game/characterModel.js` | 男女主角的細化幾何模型與材質 |
| `components/board-game/CharacterStudio.js` | 可旋轉縮放的角色展示 |
| `components/board-game/GameHub.js`、`GameHub.module.css` | 遊戲中心與手機入口樣式 |
| `components/board-game/BoardCanvas.js` | 3D 生命週期、2D 備援及地圖互動 |
| `components/board-game/TownGame.js` | 可玩遊戲、控制、資產資訊、結算及錯誤邊界 |
| `components/board-game/TownGame.module.css` | 桌面／手機隔離樣式 |
| `components/ChatRoom.js` | 一般帳號與工作區入口、啟用／暫停狀態 |
| `components/GuestChatRoom.js` | 訪客入口，返回聊天保留草稿 |
| `components/ChatMoreMenu.js` | 手機功能選單入口 |
| `components/nav/WorkspaceBlock.js` | 遊戲區手勢排除工作區收合 |
| `pages/game-preview.js` | development-only 可操作驗收頁與尺寸切換 |
| `pages/_app.js` | 僅本機遊戲驗收頁排除全域浮動工具與訊息訂閱 |
| `next.config.js` | 開發專用輸出目錄可由環境變數指定 |
| `package.json`、`package-lock.json` | Three.js 0.180.0，沒有升級現有框架 |
| `public/games/evon-town/male.png`、`female.png` | 已核定角色的選擇畫面素材 |
| `__tests__/TownGameEngine.test.js` | 規則、完整模擬與存檔測試 |
| `__tests__/TownGameUI.test.js` | 操作、帳號、鎖定與還原測試 |
| `__tests__/TownGameCanvas.test.js` | 3D 失敗／卸載／2D 備援測試 |
| `__tests__/ChatRoomMobile.test.js` | 遊戲入口與工作區暫停回歸測試（保留原有修改） |
| `__tests__/GuestSkillsIntegration.test.js` | 訪客遊戲與聊天草稿回歸測試 |
