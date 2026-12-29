# EVONCHAT 排程（站內提醒版）

## 使用

從左側功能選單的「排程」開啟。先點「休假」或「任務」，再點方塊日期（可複選，再點一次取消）；按「確定」才儲存。可跨月選擇，單次最多 62 天。休假預設全天，不需要另填名稱；任務輸入事項，選開始時間及時長（15 分鐘到 8 小時的選項，或自訂 1–10080 分鐘）。休假也可取消全天改用時段。

下方按日期、時間排列可見月份的全部排程，以長方條顯示事項、日期、時間及編輯／刪除。單筆編輯可換日期、時間、時長和事項，保留原 ID；不會誤改同批其他日期。刪除前需要確認。同一天可有多筆。原有文字備忘保留在日期「備忘」，不會改寫成排程。

畫面只保留短標籤。休假採淺綠、任務採淺藍，日期為至少 44px 高的圓角方塊，事項輸入採 20px 字級；時間等欄位至少 16px，日曆所在容器可垂直捲動。桌面頁內通知為右上角白卡，只顯示名稱、時間及關閉圖示。

## 提醒語義

- 固定預設：當地時間前一天同一時刻、開始前 2 小時。
- 全天休假以當日 09:00 作提醒基準，即前一天 09:00、當日 07:00。
- 儲存每筆事項的 IANA 時區；夏令時間不存在的時刻拒絕儲存。
- 建立時已過的提醒不補發。回到網站時，只要事項尚未到提醒基準時間，就補顯示最近一個已到期提醒；不一次補彈前一天及兩小時兩張。
- 開著頁面時每 15 秒檢查。相同帳號的提醒以穩定 key 去重。

## 資料與結構

- `lib/calendarSchedule.js`：純日期、時區、時長、提醒判定。
- `lib/calendarRepository.js`：FireStore `memos` 的私人排程與舊備忘。新排程獨立文件，`kind: schedule`，以 `userId` 隔離。
- `saveCalendarSchedules`：多日期新增先完整驗證、去除同批重複日期風險，再用一次 Firestore writeBatch 原子提交。驗證或提交失敗不會只新增其中一部分；畫面保留選取與草稿供重試。每個日期仍各佔一份文件及一次寫入，沿用原有配額；未新增付費服務。
- `components/CalendarMemo.js`：月曆與編輯器。
- `components/CalendarReminderHost.js`：登入隔離、前景提醒及白卡。
- `lib/calendarInAppSettings.js`：本瀏覽器、每帳號獨立的站內提醒開關。預設開啟，不要求系統通知權限。

## 明確不包含

依使用者 2026-10-13 選擇，只有網站及手機網頁內的提醒。關閉網站、切到背景或鎖屏時不顯示 OS 通知，不保證背景準時執行。不增加 cron、不啟用 Vercel Pro、Google Cloud Scheduler 或 Firebase 計費方案。資料仍使用既有 Firebase `memos` 容量與配額，並非另購提醒服務。

未曾上線的背景推播原型已移到 `.tmp/calendar-push-retired-20261013` 留作可恢復備份，不包含在此次正式發布；`public/sw.js` 保留原有快取功能，沒有新增推播處理。

## 本機驗證

執行 `node node_modules/jest/bin/jest.js __tests__/CalendarSchedule.test.js __tests__/CalendarMemo.test.js __tests__/CalendarInAppRules.test.js __tests__/CalendarInAppSettings.test.js __tests__/CalendarInAppReminder.test.js __tests__/CalendarRepository.test.js __tests__/ChatRoomMobile.test.js --runInBand`。

單元測試中的認證及雲端介面使用 mock，不操作正式資料；提醒以真 React/JSDOM 和合成時鐘驗證。另有本機 Firebase Emulator 規則測試，不等同重新讀取或發布正式規則。本機隔離預覽 `.tmp/calendar-preview` 使用記憶體資料，不改正式資料、重新整理不保存；真正應用使用 Firestore 保存。

新增本機預覽執行：在 `.tmp/calendar-preview` 執行 `node ../../node_modules/next/dist/bin/next dev -p 3040`，開啟 `http://localhost:3040`。視窗尺寸／CRUD 驗收腳本為 `.tmp/calendar-browser-check.cjs`，使用本機 Edge 與已安裝的 Playwright。
