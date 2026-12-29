# Breakfast Trails / 日常英文連字

完整單一 HTML：`public/games/breakfast-trails.html`。下載後直接以瀏覽器開啟即可使用，HTML、CSS、JavaScript、SVG 圖示和五題資料全部內嵌，沒有字型、CDN、圖片或遊戲 API 依賴。英文朗讀使用裝置的 Web Speech 語音能力；可用聲音及離線支援取決於瀏覽器與已安裝語音，不保證所有裝置皆可發聲。

EVONCHAT 路由 `/breakfast-trails` 使用同一份檔案。會員與訪客共用遊戲中心新增獨立卡片，不會取代原本 Wordloom，也不會改變 Wordloom 可斜連的玩法。

## 題目與規則

所有主題均為 6 欄 × 8 列，每題 6 個答案。上方選單可切換：

| 主題 | 中文 | 答案格／干擾格 |
| --- | --- | --- |
| Breakfast Foods | 早餐食物 | 39／9 |
| Home Essentials | 居家用品 | 38／10 |
| School Essentials | 上學用品 | 36／12 |
| Grocery Shopping | 採買食材 | 37／11 |
| Ready to Travel | 旅行準備 | 38／10 |

早餐題仍為預設，原有路徑保持不變：

| 英文 | 中文 | 類型 |
| --- | --- | --- |
| BREAKFAST | 早餐 | Spangram |
| PANCAKE | 美式煎餅 | 主題詞 |
| WAFFLE | 格子鬆餅 | 主題詞 |
| CEREAL | 穀片、玉米片 | 主題詞 |
| YOGURT | 優格 | 主題詞 |
| TOAST | 吐司 | 主題詞 |

只能上下左右，斜連或不相鄰格會被忽略。同格不能重複使用，退回前一格可撤銷一步。每次提交會核對英文和完整座標路徑。

手機預設「Tap & scroll／點選＋捲動」：逐格輕點，按 Submit 送出；手指從棋盤中央上下滑動也可正常捲頁，不會同時選字。需要拖曳連字時，切換到「Touch drag／觸控拖曳」，此模式才鎖定棋盤捲動，拖過兩格以上放開即送出。電腦滑鼠拖曳維持可用。路徑重播放慢至每字 450ms，拖曳以較小的字母命中區减少擦過誤選；正常輕點不使用會遺漏操作的延遲。

6 個答案共 39 格，另有 9 格干擾字母；找齊六詞即通關，不必清空整盤。答案路徑不重疊，每個答案的四方向 DFS 結果恰好一條，BREAKFAST 橫跨左、右兩邊。

中文線索從開始即顯示，英文起初以符合字母數的圓點遮蔽。點答案方塊可不限次查看英文與中文，不會增加找到數量、鎖住格子或觸發通關。旁邊的發音按鈕使用英文語音與 0.8 倍語速，可重複聆聽；切題或隱藏頁面會停止朗讀，不支援時顯示說明且不影響遊戲。

Hint 指出未找到詞的起點和字母數；已找到列可點擊依序重播。Restart 先確認、清除目前題目的進度與計時。計時在頁面隱藏、EVONCHAT 分頁 inactive 及重來確認視窗暫停。切換主題時，各題進度在目前頁面內分開保留；此獨立版不保存刷新後的進度，重新載入會重新開始。

## 程式生成與驗證

來源資料：`data/breakfastTrails/puzzles.json`（五題），`puzzle.json` 保留原早餐題相容資料。產生器先放置不重疊的四方向路徑，然後填入答案與固定種子的隨機干擾字母；最後以四方向 DFS 檢查拼字、唯一性、覆蓋及 Spangram 對邊。

```sh
node scripts/breakfast-trails-board.cjs validate
node scripts/breakfast-trails-board.cjs validate data/breakfastTrails/puzzles.json
node scripts/breakfast-trails-board.cjs generate 20261009
node scripts/breakfast-trails-board.cjs generate-all
node scripts/breakfast-trails-board.cjs inspect-provided
```

`generate` 與 `generate-all` 只輸出 JSON，不改檔。新增題目需在產生器 `THEMES` 設定六個雙語答案（包含一個 Spangram）、生成並驗證 JSON，再同步 HTML 的內嵌題庫；HTML 每次啟動會驗證所有題目，驗證失敗就停止遊戲並顯示錯誤，而不提供無解棋盤。

使用者提供的候選棋盤六詞均可找到，但 WAFFLE 和 TOAST 存在其他路徑，BREAKFAST 不跨相對邊界，故採用程式重生且通過嚴格檢查的盤面，沒有改成斜連。

## 本次五主題版本實際驗收（本機，2026-10-09）

- Breakfast Trails、Wordloom、GameHub 三組單元測試共 39 項通過。
- 五題皆通過四方向 DFS、唯一答案路徑、互不重疊及 Spangram 對邊檢查；另對每個主題測試 100 個種子，共 500 個生成盤面。
- 新版瀏覽器驗收 32 項通過：五題分別以桌面與 375px 觸控完成全部答案；包含原有錯字、重複、退回、提示、重來及通關測試。
- 原生觸控模擬從棋盤中央上下捲動成功，不會誤選字母；EVONCHAT 遊戲中心內的 iframe 同樣通過。切換觸控拖曳模式後也可連字通關。
- 答案揭示不增加找到數，重播每字約 450ms；切換主題可保留各題獨立的頁面內進度。
- 發音 API 以可控替身驗證文字、英文語言、0.8 語速、重複播放與切題取消；不支援語音的瀏覽器有說明且仍可遊玩。這不是實體裝置音色或音量的聽感驗收。
- 五題手機畫面、內嵌入口與通關視窗均無水平溢出，格子至少 44px。獨立 HTML 可直接用 `file://` 開啟，全部瀏覽器檢查沒有 console error 或未捕捉例外。
- 未修改的 Wordloom 另通過 20 項瀏覽器回歸檢查。
- 本次已依使用者後續要求部署正式環境；正式版發布與驗收另見 `BREAKFAST-DAILY-RELEASE-2026-10-09.md`。

## 上一版發布驗收（單一早餐主題）

- 三組單元測試（Breakfast Trails、Wordloom、GameHub）共 31 項通過。
- Breakfast Trails 本機瀏覽器 15 項通過：桌面與 375px 觸控均完整通關，包含斜連忽略、退回、清除、錯字回饋、提示、已找到不重複計數、依序重播、計時、重來確認、通關視窗及遊戲中心。
- 手機格子至少 44px，頁面與遊戲中心 iframe 無水平溢出。
- 獨立 `file://` 開啟成功，沒有 console error 或未捕捉例外。
- 原 Wordloom 20 項瀏覽器檢查也重新通過，包括三題全部通關與手機存檔恢復。

可用現有 Playwright 重跑 `node scripts/breakfast-trails-browser-check.cjs`。預設本機網址為 `http://localhost:3022`，可用 `BREAKFAST_URL` 改成本機測試埠；`PLAYWRIGHT_MODULE` 可指向已安裝的套件。截圖與結果位於 `.tmp/breakfast-verification/`。

手機驗收為桌面瀏覽器的觸控模擬，不聲稱已用實體 iPhone／Android 測試。
