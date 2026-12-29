# Breakfast Trails 五主題正式發布

日期：2026-10-09（UTC+8）。

正式入口：https://www.evonchat.com/breakfast-trails

獨立 HTML：https://www.evonchat.com/games/breakfast-trails.html

## 發布範圍

- 原早餐主題保留，新增居家、學校、購物及旅行，共五題、30 個雙語答案。
- 手機預設可從棋盤中央捲頁；另有觸控拖曳開關，滑鼠拖曳保留。
- 點答案顯示英文與中文但不計分，獨立發音按鈕以系統英文語音及 0.8 語速朗讀。
- 路徑逐字重播放慢至 450ms，主題之間的進度在本次開啟期間獨立保留。
- 共用 GameHub 入口文字更新，沒有修改帳號、聊天、Firestore 規則或正式使用者資料。

## 發布識別

- 新 deployment：`dpl_DoMNeF6QaZCaVA33H3i9iUMBkHjZ`，Ready。
- 建置 URL：`https://my-food-site-v2-main-ingj4th4k-a22215987321-6406s-projects.vercel.app`。
- 上一正式版／回復參考：`dpl_4uiyq13AzGamYzmt9mEQzeUNrkq6`。
- 新隔離來源：`.tmp/breakfast-daily-release-20261009`。
- 基準來源：`.tmp/word-games-release-20261009`，發布前與切換前均確認正式域名仍指向該基準版本。
- 差異清單：`.tmp/breakfast-daily-release-manifest-20261009.json`；僅九個允許檔案不同，沒有刪除或範圍外變更。基準 753 檔、發布副本 755 檔。
- Vercel dry-run 打包 702 檔；既有忽略規則排除 `.env*`、node_modules、快取、測試及文件。

## 已執行的發布驗證

- 隔離發布副本三組遊戲測試 39/39 通過，限定 Wordloom TypeScript 檢查通過。
- 發布前獨立靜態複核未發現阻擋問題，五題內嵌資料與 JSON 題庫完全一致。
- Vercel 雲端正式建置成功。先使用 `--skip-domain` 建置，成功後才 promote。
- Promote 成功，再次 inspect 正式域名已指向新 deployment。
- 正式站共用遊戲驗收 7 項通過：HTML 與驗證來源 SHA256 一致、Wordloom 三題全部通關、雙語答案與公開詞表授權正常、Breakfast iframe 正常、375px 早餐通關與兩款無溢出、無 console error。
- 正式站 Breakfast Trails 完整驗收另 28 項通過：五題分別以桌面與 375px 觸控操作通關、棋盤中央原生捲動、明確拖曳模式、單字揭示不計分、0.8 英文語音請求與不支援回饋、重播及重來，沒有 console error。結果與截圖位於 `.tmp/breakfast-production-check/`。

## 限制

手機檢查是 375px 瀏覽器觸控模擬，未使用實體 iPhone／Android 聽測。英文發音驗證了 Web Speech 呼叫、語言、語速與錯誤回饋，不保證每台裝置都有英文語音或離線語音。沒有解除 Vercel 的部署保護，也沒有為驗收建立真實會員／訪客或發送訊息。

本次未 commit 或 push；依使用者要求以隔離副本發布至既有 Vercel 專案。
