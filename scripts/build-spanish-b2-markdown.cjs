const fs = require("node:fs");
const path = require("node:path");
const assert = require("node:assert/strict");

const root = path.resolve(__dirname, "..");
const outputFile = path.join(root, "public", "spanish", "b2-core-verbs.md");
const fields = ["expression", "meaning", "grammar", "example", "translation"];
const asModule = source => `data:text/javascript;base64,${Buffer.from(source).toString("base64")}`;

function cell(value) {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/\|/g, "\\|").replace(/\r?\n/g, "<br>");
}

async function main() {
  // Load the same catalog used by React without changing the project's module mode.
  let source = fs.readFileSync(path.join(root, "lib/spanishB2Catalog.js"), "utf8");
  for (const file of ["spanishB2CoreVerbs.js", ...Array.from({ length: 7 }, (_, i) => `spanishB2Category${i + 2}.js`)]) {
    source = source.replace(`"./${file}"`, JSON.stringify(asModule(fs.readFileSync(path.join(root, "lib", file), "utf8"))));
  }
  const { B2_CATEGORIES: categories, B2_ALL_ENTRIES: entries, B2_CATALOG_META: meta } = await import(asModule(source));
  assert.equal(categories.length, 8);
  assert.equal(entries.length, 360);
  assert.deepEqual(entries.map(entry => entry.id), Array.from({ length: 360 }, (_, i) => i + 1), "Entry numbers must be continuous");
  const uniqueVerbs = new Set(entries.map(entry => (entry.lemma || entry.expression.split(/\s/)[0]).replace(/se$/, ""))).size;
  assert.equal(uniqueVerbs, entries.length, "Do not count alternate constructions or pronominal variants of one verb as separate verbs");
  assert.equal(meta.completedCategories, 8);
  assert.equal(meta.totalCategories, 8);
  for (const category of categories) assert.equal(category.entries.length, 45, `Category ${category.id} must have 45 entries`);
  for (const entry of entries) {
    if (entry.id > 90) assert.ok(entry.lemma && /^[a-záéíóúüñ]+$/.test(entry.lemma), `Entry ${entry.id}: missing verb lemma`);
    for (const field of fields) assert.ok(typeof entry[field] === "string" && entry[field].trim(), `Entry ${entry.id}: missing ${field}`);
    assert.ok(!/[\u4e00-\u9fff]/.test(entry.example), `Entry ${entry.id}: Chinese mixed into Spanish sentence`);
    assert.ok(/[\u4e00-\u9fff]/.test(entry.translation), `Entry ${entry.id}: missing Chinese translation`);
    assert.equal(entry.example, entry.example.normalize("NFC"), `Entry ${entry.id}: Spanish must use NFC`);
  }
  const rows = [];
  const sections = categories.flatMap(category => {
    const categoryRows = category.entries.map(entry => `| ${entry.id} | ${cell(entry.expression)} | ${cell(entry.meaning)} | ${cell(entry.grammar)} | ${cell(entry.example)}<br>${cell(entry.translation)} |`);
    rows.push(...categoryRows);
    return [
      `## 第 ${category.id} 類：${category.title}`, "", category.titleEs, "",
      `本類 ${category.entries.length} 個動詞，編號 ${category.entries[0].id}–${category.entries.at(-1).id}。`, "",
      "| 編號 | 動詞／表達 | 中文意思與語意差別 | 文法與搭配 | 進階例句與繁中翻譯 |",
      "| --- | --- | --- | --- | --- |", ...categoryRows, "",
    ];
  });
  const markdown = [
    `# ${meta.title}`, "",
    `進度：**${meta.completedCategories}／${meta.totalCategories} 類**，共 **${entries.length} 個不同動詞及雙語例句**。`, "",
    meta.note, "",
    "每句至少包含未完成虛擬式、條件式或複合時態之一；語氣依實際語境判斷。西語例句與繁中翻譯為原創學習內容，未經外部專家認證。", "",
    ...sections,
    "## 來源與使用說明", "",
    "分級採溝通功能導向，參考 [PCIC B1–B2 功能清單](https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/05_funciones_inventario_b1-b2.htm) 與 [DELE B2 能力說明](https://examenes.cervantes.es/es/dele/examenes/b2)。PCIC 原頁有維護轉向，框架以可見的官方搜尋索引核對；不據此宣稱本清單是官方逐詞分級。", "",
    "語氣參考 [RAE／ASALE NGLE 25.3](https://www.rae.es/gram%C3%A1tica/sintaxis/el-modo-en-las-subordinadas-sustantivas-i-contextos-b%C3%A1sicos-de-selecci%C3%B3n-del-modo) 與 [25.4](https://www.rae.es/gram%C3%A1tica/sintaxis/el-modo-en-las-subordinadas-sustantivas-ii-alternancias-de-los-modos-reinterpretaci%C3%B3n-de-los-contenidos-l%C3%A9xicos)，第 2 類的條件句另核對 [DPD si](https://www.rae.es/dpd/si)，搭配核對 DPD／DLE 個別動詞條目。全表例句、翻譯及說明為本專案原創，沒有複製詞典或教材的整段內容。", "",
    "[EVONCHAT 內容與來源說明](https://www.evonchat.com/spanish/verb-library-source#b2)", "",
  ].join("\n");
  for (const row of rows) assert.equal(row.split(/(?<!\\)\|/).length - 1, 6, "Markdown row must contain five columns");
  fs.mkdirSync(path.dirname(outputFile), { recursive: true });
  fs.writeFileSync(outputFile, markdown, "utf8");
  console.log(JSON.stringify({ passed: true, entries: entries.length, uniqueVerbs, columns: 5, completedCategories: categories.length, output: path.relative(root, outputFile).replaceAll("\\", "/") }));
}

main().catch(error => { console.error(error); process.exitCode = 1; });
