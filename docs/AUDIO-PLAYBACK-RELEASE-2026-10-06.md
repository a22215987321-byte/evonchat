# 音訊播放修正正式發布

- 正式網址：https://www.evonchat.com/
- 日期：2026-10-06（Asia/Hong_Kong）。
- Vercel 專案：my-food-site-v2-main。
- 部署：dpl_26GG9dSMpGrJ56kv8U2qWz5jkv1Q，已確認 Ready。
- 部署網址：https://my-food-site-v2-main-pnfgj5bb6-a22215987321-6406s-projects.vercel.app
- 正式首頁 build ID：JG-ZzXX33y8KXCMV9OIxK。

## 發布來源與範圍

使用 `.tmp/audio-release-20261006` 隔離發布副本；基底是先前正式版本
`dpl_3sHU6eBFzZbip9sqDHLxC3cDSGjN` 的 `.tmp/town-release-20261002` 副本。
保留已上線的遊戲功能；不包含工作區未發布的個人頁返回鍵／頭像列等 UI 草稿。
沒有提交或推送 Git，也沒有修改正式資料庫或授權規則。

相對基底，產品程式只修改以下 6 個檔案：

- `components/AudioQueuePlayer.js`：拆分點擊播放與長按排序，加入真正的播放模式選單。
- `components/AudioRoom.js`：共用音訊元件與播放模式。
- `components/ChatRoom.js`：固定掛載原生音訊元素，使用點擊事件直接播放。
- `components/FloatingAudioPlayer.js`：共用播放控制，避免再次播放／換歌時重建音訊元素；修正未儲存音量被當成靜音。
- `components/ProfileView.js`：僅替換音訊收藏元件與模式接線，保留正式版其他 UI。
- `lib/useAudioPlayback.js`：直接播放與換歌、原生單曲循環、Media Session 控制與錯誤處理。

`.vercelignore` 額外排除 `.swc`。測試、快取、環境秘密與本機音訊預覽頁均未上傳。

## 驗證

- 隔離發布副本：27 個 test suites，229 項測試通過。
- Vercel 正式建置成功；`www.evonchat.com`、`evonchat.com` 已指向上述部署。
- 正式首頁 HTTP 200；首頁引用的公開 JS 含 `長按排序`、`mediaSession`、`repeatOne` 新版功能標記。
- 工作區音訊修改先前已通過 49 項針對性回歸測試、音訊檔案 lint 與本機 production build。
- iPhone 真機鎖屏／背景連續播放尚未驗收；不能將程式測試視為 iOS 實機保證。
- 網頁 Media Session 沒有自訂順序／循環按鈕；鎖屏僅接標準播放、暫停、上一首、下一首、進度控制，實際按鈕顯示由作業系統決定。

本輪首次上傳因網路中斷失敗；查明未建立部署後重試成功，未產生重複正式部署。
