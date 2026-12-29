# Wordloom

EVONCHAT 內的原創英文找字遊戲。沿用 Next.js / React / TypeScript，題庫與判定完全在前端運作，不需登入、AI API 或後端服務。沒有使用 Strands 的名稱、美術或題目。

## 啟動與入口

在 EVONCHAT 專案根目錄執行：

```sh
npm run dev -- --port 3022
```

開啟 `http://localhost:3022/wordloom`。也已加入會員和訪客共用的「遊戲」中心，點選 **Wordloom**。開發用入口為 `/game-preview?hub=1`。

## 遊玩

- 6 × 8 字母棋盤；水平、垂直、斜向連接，拖曳放開送出，逐格點選後按 Submit。
- 退回前一格撤銷一個字母，Clear 清空；Esc 取消，鍵盤方向鍵可移動焦點。
- 藍色為主題字，金色為跨越對邊的 Spangram。所有答案共覆蓋 48 格。
- 每 3 個不同的詞表有效非主題字（至少 4 字母）累積一個 Hint。第一次顯示一組字母，第二次顯示同一組的連線順序；不提示 Spangram。
- **Show Answers 可無限使用**，顯示英文、繁體中文意思與字根／構詞說明，不扣 Hint、不自動解題。不適合拆解的字會如實說明。這個學習視窗是全英文介面中唯一按需求加入的雙語部分。
- 存檔位於此瀏覽器的 `localStorage`，以 `evonchat:wordloom:v1:<puzzle-id>` 分開儲存。不是跨裝置雲端存檔。Restart 先確認，只重設目前一題；完成最後一題可返回第一題。

## 結構

| 路徑 | 功能 |
| --- | --- |
| `data/letterWeave/puzzles.ts` | 3 題原創題目、所有座標、中文釋義和構詞、18 個非主題驗證例字 |
| `data/letterWeave/wordlist.json` | 78,914 詞的本機 SCOWL 字庫 |
| `lib/letterWeave/selection.ts` | 鄰接、選字、退回、鎖定規則 |
| `lib/letterWeave/rules.ts` | 精確座標判定、提示、通關、資料與唯一性驗證 |
| `lib/letterWeave/storage.ts` | 存檔還原、格式檢查及儲存失敗處理 |
| `components/letter-weave/` | 棋盤、SVG 連線、英文 UI 與雙語學習視窗 |
| `pages/wordloom.tsx` | 獨立可玩入口 |

## 新增關卡

1. 在 `puzzles.ts` 新增唯一 `id`、英文 `themeClue`，資料型別依 `lib/letterWeave/types.ts`。
2. **先設計路徑**，使用 `[row, column]` 零起算座標（row 0–7、column 0–5），再填入字母。普通答案和恰好一個 Spangram 必須互不重疊，共使用 48 格。
3. 路徑逐步八方向相鄰，同一路徑不能重複使用格子。Spangram 必須接觸一組相對邊界。
4. 每個答案加上 `meaning` 和 `root`，不要捏造詞源；片語 `word` 可保留空格，但棋盤省略空格。
5. 每題至少 6 個 `nonThemeExamples`，字串必須在附帶詞表中，附上可連出的合法路徑。
6. 執行下列驗證；validator 會枚舉每個答案的全盤拼字路徑，**任何多路徑歧義都必須改題**，不能僅接受同字串再占用錯誤格子。

`scripts/letter-weave-generate.cjs` 保留這三題的固定種子產生方法；`validate` 不會改寫題庫。生成命令會重建指定題目，請先保存自己新增的資料。

## 可重跑的驗證

```sh
node scripts/letter-weave-generate.cjs validate
node scripts/letter-weave-wordlist.cjs --check
node node_modules/jest/bin/jest.js --runInBand __tests__/LetterWeave.test.js __tests__/GameHub.test.js
node node_modules/typescript/bin/tsc -p tsconfig.wordloom.json
```

本機瀏覽器驗收：先啟動上面的預覽，再使用已安裝的 Playwright（可用 `PLAYWRIGHT_MODULE` 指向現有套件）執行：

```sh
node scripts/wordloom-browser-check.cjs
```

預設使用本機 Edge，`WORDLOOM_BROWSER_CHANNEL` 可改為 `chrome`；`WORDLOOM_URL` 可改本機網址。程式只允許 localhost / 127.0.0.1，不操作正式資料。實際操作涵蓋三題通關、滑鼠與 375px 觸控、提示、答案視窗、重新整理與重啟，截圖及結果輸出到 `.tmp/wordloom-verification/`。

## 字庫授權

採用 SCOWL 2020.12.07 的 modified selection，美英拼法均接受。來源、固定版本、來源壓縮檔 SHA-256、完整授權與重建方式見 `data/letterWeave/WORDLIST-SOURCE.md`。發佈檔附帶 `public/games/wordloom/WORDLIST-LICENSE.txt` 和 `SOURCE.txt`，請保留。

## 範圍與限制

### 本次實際驗收（2026-10-09）

- 三題資料驗證：每題 48/48 覆蓋、路徑相鄰／無重複、答案互不重疊、Spangram 跨對邊、共 20 個答案全盤各有唯一拼字路徑；18 個非主題例字均獲詞表接受。
- Jest：`LetterWeave.test.js` 與 `GameHub.test.js`，共 **23 項通過**。
- Wordloom 獨立 TypeScript 檢查通過。
- 瀏覽器腳本：**20 項通過**，三題全部透過 UI 操作通關，含滑鼠拖曳／逐格點選、Esc／越界／觸控取消、斜線格角誤選回歸、兩階提示、重複字不可刷取、無限雙語答案、重新整理、Restart 確認、最後一題導覽及獨立存檔。
- 375px 觸控模擬、540px 嵌入面板、實際 EVONCHAT 共用遊戲中心的開啟／返回均通過，無水平溢出；沒有 console error 或未捕捉例外。
- Next.js production build 成功；隔離產物在 `.tmp/wordloom-next-build`，未部署。

第一版為三題本機題庫，不含每天自動更新、帳號同步或線上排行。清除網站資料會清除進度。觸控驗收使用瀏覽器手機模擬，不能取代實體 iPhone / Android 上的檢查。

2026-10-09 已隨 Breakfast Trails 一起發布至正式站 `https://www.evonchat.com/wordloom`，兩款遊戲在會員／訪客共用遊戲中心各有獨立入口。正式站三題均已透過 UI 重新完成通關；發布版本與驗收範圍見 `docs/WORD-GAMES-RELEASE-2026-10-09.md`。
