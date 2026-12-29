# 西語字典變位資料與驗證

## 固定來源及授權

正式資料從 `@jirimracek/conjugate-esp` **2.3.6** 的已發布 npm 套件建立。來源為 [Jiri Mracek 的 conjugate-esp](https://github.com/jirimracek/conjugate-esp)，程式及其附帶的 `dist/data/definitions.json` 採用 MIT 授權；套件內沒有為定義資料另列其他授權。原始版權及完整 MIT 文字保存在 `public/licenses/spanish-conjugation-MIT.txt`，資料回應也提供該連結。MIT 允許商業使用、修改及散布，並要求保留授權與版權聲明。

建置使用的唯一上游執行依賴 `fast-diff` 固定 **1.2.0**、Apache-2.0 授權。它用於原始套件的差異標示功能；此功能在匯出時停用。兩個套件只在隔離的 `.tmp` 建置目錄執行，不是 EVONCHAT 的瀏覽器或正式 API 執行依賴，也未變更根目錄 package.json / package-lock.json。發布的是產生的確定性資料及自己的讀取程式。套件 SHA-512 integrity、來源網址及轉換說明存入 `data/spanish-conjugations/catalog.json`；每個壓縮分片也記錄 SHA-256。

沒有採用 GitHub 主分支未發布的 2.4.0。已有專案引擎僅含 89 個索引動詞，未知原形會套用一般字尾規則，反身命令式尚未提供，反查還會刪除所有重音記號；因此新字典變位功能沒有以該引擎猜補資料。

## 範圍及資料結構

- 收錄上游列出的 **14,456 個原形**（包括其明確收錄的反身形式）。未收錄原形不自動生成。
- 字典的「我的時態」保留原來 11 個選項及其穩定 ID；西語動詞庫的完整表共 **23 項**：10 種直陳式、6 種虛擬式、2 種命令式和 5 種非人稱形式。API 共用同一份 `items`，不按級別複製。反查涵蓋全部 23 項，共 **1,597,708 個不同形式**、**1,777,318 個分析記錄**。
- 正字法固定 2010。一般表格採用 castellano 的 yo、tú、él/ella/usted、nosotros/nosotras、vosotros/vosotras、ellos/ellas/ustedes。沒有混入 voseo 或 Canarias 的第二人稱形式。
- 命令式從同一套上游 castellano 表取得 tú、nosotros、vosotros，並從上游 formal 表取得 **usted、ustedes** 對應形式，五行彼此明確分開，不以第三人稱一般表或六行表冒充。對應來源模式、缺變位分類及分詞版本會在建置時核對一致。
- 每個反查分析包含 `moodId`、`tenseId`、`itemId`、`personId`、`region` 及 `sourceRegion`。不以畫面中文標題判斷資料。
- 未完成虛擬式與過去完成虛擬式保留 -ra / -se 合法變體；雙分詞與多組合法變位去重後並列。15 個詞條在上游將 `-crito/-cripto` 分詞放在同一字串，匯出時只拆分這種已核實的形式，再保留於上游已有的 haber 複合式。UI 說明 `-cripto` 主要見於拉普拉塔河地區；人稱仍統一使用 tú／vosotros，不混入 voseo。
- 上游 `-` 改為 `null`。每格的 `status` 區分 `available`、`defective`（來源明列的缺變用法限制）和 `missingData`（來源或必要材料不足）。命令式的 `notApplicablePersons: ['yo']` 明示文法上不適用，而非補一個 yo 空行。非人稱一行的 `personId` 固定為 `nonfinite`，不捏造人稱、單複數。
- `sourceVariants.unavailable` 和 `unavailabilityReasons` 保留全部 23 項的來源限制；若同一字同時有完整、缺變位用法，完整用法的形式仍有效。已經核實補齊的上游缺漏另附 `supplement`，可同時看見可用形式及原來源缺漏。
- 反查為 NFC、大小寫與前後空白正規化後的**精確**匹配，保留 ñ、ü 及重音差異。沒有把 `venis` 誤當作 `venís`。
- 64 份表格分片及 64 份反查分片，以 Brotli 壓縮共 **17,520,249 bytes**（約 17.5 MB）。API 只解壓當次需要的分片，最多快取八份。瀏覽器不下載整個反查索引。發布檔案仍為 128 個分片及 catalog，共 129 個資料檔。

本範圍不是所有西語可能用法／方言的保證；未收錄的詞和時態明確回報缺資料，且不使用 LLM 自由生成。每個收錄字的形式沿用固定版本來源；並非所有 14,456 個字均經人工逐格重新編審。

## 非人稱形式的限定補充規則

實際檢查 2.3.6 的 `conjugation.Impersonal`，只有 `Infinitivo`、`Gerundio`、`Participio`；不存在複合不定式及複合副動詞欄位。前面三項直接讀取來源。後兩項依 [RAE 動詞變位模型](https://www.rae.es/dpd/ayuda/modelos-de-conjugacion-verbal)的結構，在建置時組合 `haber + 分詞`、`habiendo + 分詞`。同一個上游變體必須已有該分詞的 haber 複合用法，才可組合；不把單純形容詞當作動詞分詞，也不跨用法解除缺變限制。

[RAE 弱讀人稱代詞 §3e](https://www.rae.es/dpd/pronombres%20personales%20%C3%A1tonos)規定複合非人稱中的附著代詞接在 haber，而不是分詞。因此反身詞條顯示 `haberse lavado`、`habiéndose lavado`；分詞單獨仍是 `lavado`。這是以詞條 se 呈現的引用形式，介面明示實際句子須依主語調整為 me、te、se、nos 或 os，且代詞是否移到其他助動詞前取決於句型，資料層不對任意句子套用位置規則。

複合形式唯一逐詞核實的補充例外是 [RAE DLE usucapir](https://dle.rae.es/usucapir)：2.3.6 將所有複合形式清空，但 RAE 現行表列出其複合不定式、複合副動詞及 haber 有限複合式。匯出器只對這個已核實詞條使用來源中的 haber 助動詞與 usucapido 組合，簡單副動詞及簡單有限形式仍保留缺變限制。每個補充項標記 `origin: 'rae-verified-composition'`，並保存網址與原來源缺資料記錄。

另以 [RAE DPD haber §1／§4](https://www.rae.es/dpd/haber)核對並補正兩個上游錯誤：非人稱存在用法的現在式第三人稱單數應為 `hay`（上游重複列 `ha`），以及歷史上的 tú 肯定命令應為 `habe`（上游列 `he`）。助動詞用法的 `ha` 仍保留；`hay` 的查詢分析及表格註記明示沒有主語、表示存在。haber 命令式加上罕用／歷史用法說明。兩項均標記 `origin: 'rae-verified-correction'`，不據此猜補其他動詞。

`lib/spanishFullConjugationOptions.js` 提供完整表的繁中／西語標題與罕用標籤（前過去式、兩個未來虛擬式）；不修改既有自訂時態或帳號／本機偏好設定。

## 獨立驗證來源

預期值寫在 `__tests__/SpanishConjugationData.test.js`，不從正式來源函式回算：

- [RAE/ASALE DPD 動詞變位範例](https://www.rae.es/dpd/ayuda/modelos-de-conjugacion-verbal)：用 amar / temer / partir 的三類規則範例核對 hablar / comer / vivir，以及 venir、ser、ir、tener、hacer、decir 的三個預設時態、虛擬式和命令式。venir 現在式六人稱與需求示例一致。
- [RAE venir](https://www.rae.es/dpd/venir)：原義及 tú 肯定命令 `ven`。
- [RAE ser](https://www.rae.es/dpd/ser) 與 [RAE ir](https://www.rae.es/dpd/ir)：`fui` 同時屬於兩者，不能選其中一個當唯一答案。
- [RAE vengar](https://www.rae.es/dpd/vengar)：此動詞確實存在且可作及物用法；其規則現在式 yo 為 `vengo`。所以完整來源的 `vengo` 反查會保留 **venir 和 vengar**，不能為配合示例而排除有效候選。
- [RAE 弱讀人稱代詞](https://www.rae.es/dpd/pronombres%20personales%20%C3%A1tonos)：核對 lavarse 的反身代詞位置、肯定命令式 -s/-d 脫落及連寫。測試 `lávate / lávese / lavémonos / lavaos / lávense` 及否定形式。
- [RAE freír](https://www.rae.es/dpd/fre%C3%ADr)：`he freído / he frito` 均合法，測試不刪除變體。
- [RAE describir](https://www.rae.es/dpd/describir)、[RAE inscribir](https://www.rae.es/dpd/inscribir)、[RAE suscribir](https://www.rae.es/dpd/suscribir)及 [RAE escribir](https://www.rae.es/dpd/escribir)：核實來源列出的 `-crito/-cripto` 變體，並避免錯誤生成現代 escribir 的 *escripto。
- 完整表的獨立字面預期值覆蓋全部新增有限時態、規則／不規則／反身非人稱、雙分詞、命令人稱與 usucapir 限定補充；預期值不呼叫正式引擎計算。

測試亦包含：`hablamos` 現在式／簡單過去式重疊、`venía` 的 yo／第三人稱重疊、`lloviznar` 缺變位空格、NFC 組合重音、ñ 保留、查無資料與失敗區別、取消舊請求、快取重用及回應詞條不相符時拒絕顯示。

2026-11-09 完整分片稽核：14,456 個詞條皆有 23 項正確人稱結構，共 1,604,616 格，保留 3,516 格缺變用法限制，沒有未補齊的 `missingData` 格。128 個分片的 byte count／SHA-256 全數吻合 manifest；資料、客戶端及偏好三組測試共 44 項通過。另與首版 120 個教學例句的 184 個動詞標註（155 個有限形式、29 個非人稱形式）及 3 個複合時態整組標註交叉核對相符。這是結構、來源及獨立範例核對，不宣稱逐格專業語言審訂。

## 重建

在專案根目錄執行：

```powershell
npm pack @jirimracek/conjugate-esp@2.3.6 --pack-destination .tmp --ignore-scripts
npm pack fast-diff@1.2.0 --pack-destination .tmp --ignore-scripts
node scripts/build-spanish-conjugations.cjs --check-source
node scripts/build-spanish-conjugations.cjs
node node_modules/jest/bin/jest.js --runInBand __tests__/SpanishConjugationData.test.js __tests__/SpanishConjugationClient.test.js
```

建置先驗證固定 SHA-512，再解開套件、關閉差異標示、跑小型獨立 RAE 金標，通過後才依明確欄位映射產生資料。`--check-source` 僅執行來源與金標核對，不改資料分片。除了快取原始套件的不可變原形清單以加快驗證，沒有修改上游變位引擎；上述補充是明確可追溯的匯出轉換規則。
