# 斯洛維尼亞語字典庫（dict-sl）資料來源與授權

建置日期：2027-01-02

本字典庫整合以下公開、免費、可核實的語言學資料來源（所有繁體中文釋義皆由真實來源匯入或經 `opencc-js` 簡繁轉換，絕不從英文詞義隨機拼湊中文）：

1. **Open Slovene WordNet (OSWN 1.0)** — 95,262 同義詞集（synsets）、164,904 詞條（經斯洛維尼亞翻譯者與詞典編纂者人工審校）
   - 來源：CLARIN.SI / CJVT (http://hdl.handle.net/11356/1888)
   - 作者：Jaka Čibej, Luka Terčon, Simon Krek, Andraž Repar, Erik Novak, Polona Gantar, Iztok Kosem, Špela Arhar Holdt, Kaja Dobrovoljc 等
   - 授權：**CC BY-SA 4.0**

2. **English Wiktionary (Kaikki.org Wiktextract extract)** — 含《SSKJ²／Slovenski pravopis》聲調重音詞形、IPA 音標、詞性／陰陽性／動詞體、詞源、例句及維基共享資源原生音檔連結
   - 來源：https://kaikki.org/dictionary/Slovene/kaikki.org-dictionary-Slovene.jsonl.gz
   - 授權：**CC BY-SA 4.0**

3. **Chinese Wiktionary (Kaikki.org Wiktextract extract)** — 斯洛維尼亞語詞條人工中文釋義（統一轉換為繁體中文）
   - 來源：https://kaikki.org/zhwiktionary/raw-wiktextract-data.jsonl.gz
   - 授權：**CC BY-SA 4.0**

4. **open-dict-data / wikidict-zh (`sl-zh_wiki.txt`)** — Wikidata／Wikipedia 斯洛維尼亞語—中文平行詞條（經簡繁轉換，僅用於補齊缺乏中文釋義之精確對應條目）
   - 來源：https://github.com/open-dict-data/wikidict-zh
   - 授權：**CC BY-SA 3.0 / 4.0**（依 Wikipedia / Wikidata 原授權）

5. **EvonChat A0–A1 斯洛維尼亞語課程核對詞彙（Fran.si / SSKJ² 核對）** — 核心 50 詞繁體中文釋義、重音形式、IPA 與日常無重音例句
   - 檔案：`data/slovene/vocabulary.json`（來源清單見 `data/slovene/sources.json`）
   - 註記：`izpít` 與 `évro` 維持標示「待核實」。

## 統計摘要

- 總詞條數：100579
- 含繁體中文釋義：9048
- 含字典重音詞形：4461
- 含 IPA 音標：4946
- 含斯洛維尼亞語釋義（OSWN）：98773
- 含原生發音音檔（Wikimedia）：86
- 含雙語例句：341
- 分片總大小：17344 KB（另附中文反查索引 `zh-index.json`：312 KB）
