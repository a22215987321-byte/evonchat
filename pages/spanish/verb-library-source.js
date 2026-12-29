import Head from "next/head";
import Link from "next/link";
import { B2_CATEGORIES, B2_ALL_ENTRIES } from "../../lib/spanishB2Catalog";
import master from "../../data/spanish-verb-master/metadata.json";
export default function SpanishVerbLibrarySource() {
  return <><Head><title>西語學習內容與資料來源 · EVONCHAT</title></Head><main style={{ maxWidth:760, margin:"0 auto", padding:"70px 22px 50px", lineHeight:1.9, color:"var(--text)", overflowWrap:"anywhere" }}>
    <Link href="/spanish/verb-library">← 西語動詞庫</Link><h1 style={{fontSize:25}}>內容與資料來源</h1>
    <h2>動詞主庫</h2><p>全庫收錄 {master.totalVerbs.toLocaleString("en-US")} 個經來源確認的動詞詞條，依原始拼寫去重計算。反身／代詞形式依來源保留為獨立詞條；變位形式、用法卡及跨級內容不計作新增動詞。搜尋始終涵蓋全庫，不受瀏覽級別限制。</p>
    <p>原有 A1–B1 的 {master.usageCardCount} 張用法卡對應 {master.teachingVerbCount} 個不同動詞；舊變位 API 已能精確查詢上述完整詞庫，本次將動詞庫入口改為直接搜尋主庫，並補上分頁瀏覽、部分輸入建議與教學內容關聯。這不是新增同等數量的來源動詞。</p>
    <p>精確反查保留全部有效候選及語法分析；建置時建立部分輸入索引。重音容錯僅用於找候選，原字形與 ñ 不合併。未收錄詞不猜造變位，缺少釋義或例句不影響已有變位。</p>
    <h2>分級與例句</h2><p>A1、A2、B1 各 20 張用法卡，共 60 張、120 句原創雙語例句。級別針對這張卡的用法與例句，不代表動詞只能出現在一個級別；數量是產品編排，並非官方配額。</p>
    <p>分級參考 Instituto Cervantes 的 PCIC 框架，並用 UNED 的相應課綱交叉核對。編排時 PCIC 網頁處於維護狀態，未能逐項讀取完整雙欄清單；級別屬學習建議，並非官方認證。</p>
    <ul><li><a href="https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_a1-a2.htm">PCIC A1–A2 文法</a></li><li><a href="https://cvc.cervantes.es/ensenanza/biblioteca_ele/plan_curricular/niveles/02_gramatica_inventario_b1-b2.htm">PCIC B1–B2 文法</a></li><li><a href="https://contenido.uned.es/cuid/oferta_idiomas/guias_2018/espanol_intermedio_b1_online_2018.pdf">UNED B1 課綱</a></li></ul>
    <p>例句、繁體中文翻譯與逐詞分析預先儲存；以程式檢查位置、詞形與結構，再核對語法和語境。未宣稱由外部專業教師逐句審核，亦不在點擊時即時生成分析。</p>
    <h2>完整變位</h2><p>共用固定版本 <a href="https://github.com/jirimracek/conjugate-esp">conjugate-esp 2.3.6</a> 的已宣告動詞資料，採西班牙用法，提供 23 個指定項目。保留來源合法變體，明確區分缺變動詞限制和未提供資料。未收錄動詞不按字尾猜造。</p>
    <p>複合不定式與複合副動詞依 <a href="https://www.rae.es/dpd/haber">RAE／ASALE haber</a> 所述結構，由已知分詞建立。命令式、反身代詞與抽樣金標另參考 <a href="https://www.rae.es/dpd/ayuda/modelos-de-conjugacion-verbal">RAE 動詞變位範例</a>；並非全庫每一格均經人工重審。</p>
    <p><a href="/licenses/spanish-conjugation-MIT.txt">原始 MIT 版權與授權聲明</a></p>
    <h2 id="b2">B2 核心動詞清單</h2><p>獨立的 B2 學習建議清單。共 {B2_CATEGORIES.length} 類，每類 45 個不同動詞，共 {B2_ALL_ENTRIES.length} 個動詞及原創雙語例句。語氣提示按實際表達功能區分，不把同一動詞一律標成必須使用虛擬式。</p>
    <p>固定搭配及條件句核對 <a href="https://www.rae.es/dpd/si">RAE／ASALE si</a>、<a href="https://www.rae.es/dpd/">DPD</a>、<a href="https://dle.rae.es/">DLE</a> 及 NGLE 的相關說明。第 8 類針對所列義項的介系詞搭配；某些動詞亦有其他合法結構，並非所有用法都必須帶同一介系詞。內容經逐項回讀及獨立交叉檢查，未宣稱由外部教師專業審核。</p>
    <p>PCIC／DELE 以能力、功能、語法及用法組織內容；本清單不宣稱是官方固定的 350–400 個新增或必考動詞名單。部分動詞可在較低級別接觸，本清單著重其進階搭配及表達用法。</p>
    <p>已關聯 {master.b2LinkedCount} 項 B2 用法。{master.unlinkedTeachingEntries.map(item => item.lemma).join("、")} 尚未收錄於目前固定版本的變位來源，其原有 B2 教學內容保留；不以其他詞的變位代替。</p>
    <ul>{B2_CATEGORIES.map(category => <li key={category.id}><Link href={`/spanish/b2-core-verbs?category=${category.id}`}>第 {category.id} 類：{category.title}</Link></li>)}</ul>
  </main></>;
}
