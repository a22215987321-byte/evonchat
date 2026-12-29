# 西語動詞庫內容與標註紀錄

首版有 A1、A2、B1 各 20 張用法卡，共 60 張、120 個互不重複的原創例句。用法卡涉及 39 個不重複動詞；包含例句中的助動詞及其他動詞後，詞條共 62 個。卡片數、卡片動詞數和標註動詞數分開計算。這些數字是產品規劃，不是 CEFR、PCIC 或 DELE 官方配額。

## 來源與分級限制

- [PCIC 詞彙累計與搭配說明](https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/08_nociones_generales_introduccion.htm)
- [PCIC A1–A2 文法](https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_a1-a2.htm)
- [PCIC B1–B2 文法](https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_b1-b2.htm)
- [UNED 官方 B1 課綱（2017–2018）](https://contenido.uned.es/cuid/oferta_idiomas/guias_2018/espanol_intermedio_b1_online_2018.pdf)：其 B1 單元列出現在虛擬式以及 querer que、espero que 等願望表達，作為 B1 願望句型的獨立交叉參考。
- [Instituto Cervantes 對 PCIC 正字法的說明](https://cvc.cervantes.es/ensenanza/biblioteca_ele/sicele/sicele03/009_diez.htm)：搜尋可見資料列出 A2 單附著代詞重音與 B1 複雜重音規則。雙代詞 dímelo 保守放在 B1。

2026-11-09 存取三個指定 PCIC 網址時均被導向 Instituto Cervantes 官方維護頁，未能閱讀並逐欄核對全文。不能把本批內容描述為「已逐項依 PCIC 官方級別校定」。介面標示為「參考 PCIC 編排的學習建議」。同一動詞可跨級，但用法不同。B1 僅使用保守的願望、請求、建議、敘事、理由和常見迂說結構，沒有因某頁標示 B1–B2 就將整頁內容當作 B1。

例句、翻譯、逐詞解釋及句型說明由 AI 協助原創編寫，未複製來源的成套例句。原創作品不額外引入外部例句授權。唯一指定測試句「Quiero que vengas mañana.」沿用使用者要求。外部來源提供分類與語法核對參考，並非例句資料庫。

## 實際校對方式

作者稿保存在 `scripts/build-spanish-verb-library-content.cjs`。開發過程逐句閱讀西語、自然繁體中文、語境詞義及語法標籤；所有出現的動詞包含輔助和非目標動詞均單獨列出。儲存 JSON 由作者稿一次產生，不會在使用者點擊例句時生成或猜測分析。

結構驗證程式核對數量、唯一識別碼、資料關聯、級別、所有動詞的 grammar、性質正確的非人稱形式、完整詞語覆蓋、順序與 offset、附著代詞/縮合詞子範圍、以及詞組邊界。Jest 的獨立人工預期案例覆蓋願望雙動詞、完成式、將來/進行迂說、反身、附著代詞、縮合詞、非人稱 haber、分詞形容詞、同形異原形、重複字詞；測試預期不由內容產生器或變位引擎推導。

另一個代理將 184 個動詞詞元（155 個有限形式、29 個非限定形式）及 3 個複合時態結構與共用變位資料交叉比對，發現上游引擎將 hay 缺列；內容標註本身正確，變位資料已依 RAE 核實補正，最終交叉檢查為 0 個不符。主代理獨立閱讀全部 120 句，指出兩個 juntos 應是與複數主詞配合的形容詞，已修正作者稿、重新產生 JSON 並加入測試。這是開發階段核對，未經西語教師或專業編輯校審。

## 資料契約

`lib/spanishVerbLibraryData.js` 匯出 `VERBS`、`USAGES`、`EXAMPLES` 陣列及 `CONTENT_METADATA`、`VERB_BY_ID`、`EXAMPLE_BY_ID`。實際存檔為 `data/spanish-verb-library.json`。

- 動詞：唯一 id/lemma、繁中核心意思、代詞用法旗標、共用變位來源、是否有學習卡。
- 用法卡：id、verbId、level、title、meaning、reference 物件（label/url/section/status）、exampleIds。
- 例句：id、usageId、text、translation、level、tokens、structures、note。
- 標註：tokens 的 surface、meaning、繁中 pos、start/end；動詞有 lemma/grammar，縮合詞和附著代詞有 parts；structures 表達跨詞語法範圍。

所有位置是已正規化為 NFC 的原句 UTF-16 半開區間 `[start,end)`。作者稿按順序組裝明確列出的詞語，產生後 JSON 已儲存每一次出現的位置；不使用字串第一次匹配的 `indexOf`。同一個 `era` 或 `a` 再次出現時有不同位置及適用的解釋。

動詞的 grammar.moodId 使用既有的 `indicativo`、`subjuntivo`、`imperativo`、`impersonal`；有限形式使用 `presente`、`preterito`、`imperfecto`、`perfecto`、`futuro`、`condicional` 等穩定 tenseId。一般人稱為 `yo/tu/elEllaUsted/nosotros/vosotros/ellosEllasUstedes`，命令式獨立使用 `tu/usted/nosotros/vosotros/ustedes`。非人稱形式使用 `nonfinite=infinitivo/gerundio/participio`，不填人稱或單複數。非人稱存在動詞 hay 仍是有限形式的直陳式現在式、文法第三人稱單數，加上 `impersonal:true`，而非將它誤標成非限定形式。

`cerrada/cerradas` 是形容詞，帶 `derivation.form=participio`，不填虛構的動詞時態。`Dímelo` 保留原寫法；parts 對應 `Dí/me/lo` 的實際範圍，normalized 為 `di/me/lo`。`al/del` 的 parts 保留實際字母範圍，最後的 `l` 以 normalized=`el` 解釋縮合，避免宣稱原句有不存在的字母。

## 更新與驗證

```text
node scripts/build-spanish-verb-library-content.cjs
node scripts/validate-spanish-verb-library-content.cjs
npm test -- --runInBand __tests__/SpanishVerbLibraryContent.test.js
```

更新作者稿後必須重新產生 JSON，再執行驗證。不可只改產物而讓可閱讀的作者稿失去同步。
