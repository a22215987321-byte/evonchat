import Head from "next/head";
import { useRouter } from "next/router";
import SpanishB2CoreVerbs from "../../components/SpanishB2CoreVerbs";
import { getB2Category } from "../../lib/spanishB2Catalog";
export default function SpanishB2CoreVerbsPage() {
  const router = useRouter();
  const initialCategory = getB2Category(router.query.category).id;
  function selectCategory(category) {
    void router.replace({ pathname: router.pathname, query: { ...router.query, category: String(category) } }, undefined, { shallow: true, scroll: false });
  }
  return <><Head><title>西班牙語 B2 等級核心動詞清單 · EVONCHAT</title></Head><main style={{ height:"100dvh", maxWidth:1400, margin:"0 auto", display:"flex", flexDirection:"column", paddingTop:"env(safe-area-inset-top)", boxSizing:"border-box", background:"var(--panel)" }}>
    <SpanishB2CoreVerbs initialCategory={initialCategory} onCategoryChange={selectCategory} backHref="/" />
  </main></>;
}
