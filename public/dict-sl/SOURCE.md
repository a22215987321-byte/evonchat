# 斯洛維尼亞語字典庫（dict-sl）資料來源與授權

建置日期：2027-01-02（v2：補齊 Sloleks 2.0 人工校對重音與 IPA、還原 Wiktionary 常用變位詞形與核心日常詞彙）

本字典庫整合以下公開、免費、可核實的語言學資料來源（所有繁體中文釋義皆由真實來源匯入或經 `opencc-js` 簡繁轉換，絕不從英文詞義隨機拼湊中文；所有重音與 IPA 皆源自 Sloleks 2.0／Wiktionary／Fran.si，絕不自行編造）：

1. **Morphological Lexicon Sloleks 2.0 (CLARIN.SI / CJVT)** — 100,805 筆人工校對斯洛維尼亞語詞條之標準重音詞形（`naglašena_beseda_1`）、IPA 音標（`IPA_1`）、詞性、陰陽性與動詞體
   - 來源：CLARIN.SI / 盧比安納大學 CJVT (http://hdl.handle.net/11356/1230)
   - 授權：**CC BY-NC-SA 4.0**（非商業教育用途）

2. **Open Slovene WordNet (OSWN 1.0)** — 95,262 同義詞集（synsets）、164,904 詞條（經斯洛維尼亞翻譯者與詞典編纂者人工審校）
   - 來源：CLARIN.SI / CJVT (http://hdl.handle.net/11356/1888)
   - 授權：**CC BY-SA 4.0**

3. **English Wiktionary (Kaikki.org Wiktextract extract)** — 含《SSKJ²／Slovenski pravopis》聲調重音詞形、IPA 音標、常用屈折／變位詞形、詞源、例句及維基共享資源原生音檔連結
   - 來源：https://kaikki.org/dictionary/Slovene/kaikki.org-dictionary-Slovene.jsonl.gz
   - 授權：**CC BY-SA 4.0**

4. **Chinese Wiktionary (Kaikki.org Wiktextract extract)** — 斯洛維尼亞語詞條人工中文釋義（統一轉換為繁體中文並清除殘留模板語法）
   - 來源：https://kaikki.org/zhwiktionary/raw-wiktextract-data.jsonl.gz
   - 授權：**CC BY-SA 4.0**

5. **open-dict-data / wikidict-zh (`sl-zh_wiki.txt`)** — Wikidata／Wikipedia 斯洛維尼亞語—中文平行詞條（區分大小寫專有名詞與一般小寫詞彙，避免專名覆蓋常見詞）
   - 來源：https://github.com/open-dict-data/wikidict-zh
   - 授權：**CC BY-SA 3.0 / 4.0**

6. **EvonChat A0–A1 斯洛維尼亞語課程與核心日常補充詞表（Fran.si / SSKJ² 核對）** — 核心 A0–A1 詞彙、家庭稱謂、雙數人稱代名詞與高頻動詞現在式／否定式／未來式（含 `mama`、`tata`、`ata`、`oprosti`、`midva`、`vidva`、`onadva`、`kateri` 等）
   - 檔案：`data/slovene/vocabulary.json`（來源清單見 `data/slovene/sources.json`）
   - 註記：`izpít` 與 `évro` 維持標示「待核實」。

## 統計摘要

- 總詞條數：102668
- 含繁體中文釋義：9640
- 含字典重音詞形：38025
- 含 IPA 音標：38291
- 含斯洛維尼亞語釋義（OSWN）：98744
- 含原生發音音檔（Wikimedia）：86
- 含雙語例句：418
- 分片總大小：18841 KB（另附中文反查索引 `zh-index.json`：359 KB）
