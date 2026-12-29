TypeWords 書庫修復已於 2026-11-12 部署至 [EvonChat 正式詞書庫](https://www.evonchat.com/apps/typewords/dict-list)。

確認的倉庫是 `a22215987321-byte/MYKK`。開始工作時遠端 `main` 為 `6e64307905a96b27f260b58c15de703ca656daed`，實際正式版則來自既有 Vercel CLI 發布快照。Vercel 雖連接 `main`，該分支仍缺少多項已上線功能，因此本次已提交並推送專屬分支、建立 [PR #1](https://github.com/a22215987321-byte/MYKK/pull/1)，未把舊主線直接合併部署而覆蓋正式版。

根因是完整書庫的四份索引實際各只有一筆，不是頁面限制一筆，也不是只顯示目前選用教材。上游固定版本只附 CET-4 和新概念英語 1 的樣本。正式 HTTP 與來源相符；不存在的 NCE-2 JSON 反而由 SPA fallback 回傳 200 HTML，原讀取流程未完善處理此錯誤。另有數量錯誤：NCE-1 索引寫 72 篇，實際 JSON 只有 5 篇。

| 可用教材 | 修復前 | 修復後 |
| --- | ---: | ---: |
| 完整單字詞書庫 | 1 本 | 8 本 |
| 文章書庫 | 1 本 | 1 本 |
| 新概念英語 1 的真實內容 | 5 篇，錯標 72 | 5 篇，正確標示試讀 |

| 詞書 | 實際詞條 |
| --- | ---: |
| CET-4（原有） | 2,607 |
| 中考 · ECDICT | 1,603 |
| 高考 · ECDICT | 3,677 |
| CET-6 · ECDICT | 5,407 |
| 考研 · ECDICT | 4,801 |
| IELTS · ECDICT | 5,040 |
| TOEFL · ECDICT | 6,974 |
| GRE · ECDICT | 7,504 |

新增詞書來自 ECDICT 的真實原始標記，並非完整官方考綱。七個詞集合與內容雜湊均不同，正常考試詞彙交集沒有當作新增詞條宣稱。沒有建立空書、複製整本內容湊數，亦沒有下載未附授權的 NCE2–4 或官網專屬教材。

來源與授權：

- TypeWords：`zyronon/TypeWords@1bcc2a2c0a169b37bea26b73f5a46a91d803558f`，GPL-3.0；修改後的 343 份來源檔、lockfile 和授權均包含在 [對應原始碼封裝](https://www.evonchat.com/apps/typewords/typewords-source.zip)。
- ECDICT：`skywind3000/ECDICT@39cfb9672c0906b63569e0453c2e6abfb9ab182a`，完整 MIT 聲明、CSV 與輸出 SHA-256、重建步驟已保存於 [來源紀錄](https://www.evonchat.com/apps/typewords/ECDICT-SOURCE.md)。
- 沿用 Node 24、Next.js 14.2.5 及獨立靜態 Nuxt 架構；Nuxt lockfile 實際固定 4.5.2／Vue 3.5.41。無新增後端服務或環境變數。

主要變更檔案：

- `vendor/typewords/public/list/{word,article,recommend_word,recommend_article}.json`：真實書目與數量。
- `vendor/typewords/public/dicts/en/word/ECDICT_*.json`：七份實際教材；`scripts/build-ecdict-library.py` 可核對固定來源後重建。
- `vendor/typewords/app/core/utils/libraryResource.ts`、`app/core/composables/useLibraryCatalog.ts`：錯誤、逾時、取消與重試。
- `vendor/typewords/app/pages/(words)/dict-list.vue`、`dict.vue`、`words.vue`、`practice-words/[id].vue`、文章對應頁及 `app/core/hooks/dict.ts`：選書、已存進度、舊回應防護、完成單字即時保存。
- `vendor/typewords/app/components/Book.vue`：舊快取書目的真實數量。
- `vendor/typewords/nuxt.config.ts`：專案獨立 buildDir，修正 Windows 暖快取錯誤，移除缺少內容的 NCE2–4 預先產生頁。
- `public/apps/typewords/**`：正式可執行靜態產物、授權及對應來源 ZIP。
- Git PR 另包含遠端舊主線尚未收錄的 TypeWords 宿主入口、元件、rewrite、重建工具及測試；正式宿主已經有這些入口，部署沒有覆寫其他宿主程式。

驗收結果：

- 最終 Nuxt 建置退出碼 0，10 個路由成功。全部 9 個書目都核對了對應內容、數量、ID 與雜湊。
- 宿主元件 6 項行為測試、文字安全 11 項、匯入安全 7 項及載入錯誤／重試／逾時檢查通過。
- 正式站 83 項操作檢查全部通過：1440px、390px、360px；從首頁進入 8 本詞書；CET-6、IELTS、TOEFL 加入、切換、打字、完成一詞後不額外等待立即刷新，均可續練。
- 舊版 CET-4 未完成進度、收藏、錯詞、自訂詞書、筆記與設定均保留；重新選書不重設進度、不重複加入。
- 本機故障注入通過：索引 503、內容 200 HTML、首頁教材 500 均可重試；慢速舊請求不覆蓋新書；舊 NCE 快取的 72 更正為 5 且保留閱讀位置。
- 正式站無 JavaScript 錯誤、破損同源資源或橫向溢出。手機是隔離 Chrome 尺寸模擬，未宣稱實體 iPhone 驗證；全部練習資料僅寫入測試瀏覽器，未登入或操作正式帳號資料。

GitHub 推送與正式部署分別確認：

- Commit：[673470b5e2b5f785d098048daf22ebf0dfb7a4cc](https://github.com/a22215987321-byte/MYKK/commit/673470b5e2b5f785d098048daf22ebf0dfb7a4cc)。
- 分支：`fix/typewords-real-library-20261112`；PR #1 已開啟，未合併，原因是 `main` 落後於正式版，而非缺少 GitHub 權限。
- 正式 deployment：`dpl_5n8USHegk9heLi9e6hw7MtiUPwBW`；狀態 READY、已 promote。
- Next build：`ESRp9oNP92AxCYH-SNCJP`；已從 `www.evonchat.com` 核對。
- 最新發布快照：`.tmp/typewords-library-release-20261112`。與前一正式版相比只改動 TypeWords 範圍 141 個靜態檔案差異，其他來源檔雜湊完全相同；西語全庫 14,456 詞及 B2 360 項仍可用。
- 來源 ZIP SHA-256：`491039e299869438c74c0117aa0c9afb409f5448309f3a60d6431cc62caae5ef`；Git 索引、測試產物、Vercel 成品與正式網址內容一致。
- 發布前遇到的 Windows Nuxt 快取問題已修正；Vercel 逐檔上傳連線中斷以官方封裝上傳方式解決，沒有遺留部署阻礙。

![正式詞書庫](<C:/GPT專用 1/artifacts/EVONCHAT-TypeWords-書庫修復-production-1440-20261112/1440px-library.png>)

[手機練習截圖](<C:/GPT專用 1/artifacts/EVONCHAT-TypeWords-書庫修復-production-390-20261112/390px-practice.png>)
