import Head from "next/head";
import SpanishVerbLibrary from "../../components/SpanishVerbLibrary";

export default function SpanishVerbLibraryPage({ initialQuery }) {
  return <><Head><title>西語動詞庫 · EVONCHAT</title><meta name="description" content="全庫搜尋、變位反查與完整西語動詞變位；附分級用法、雙語例句及逐詞解釋。" /></Head>
    <main style={{ height:"100dvh", maxWidth:1100, margin:"0 auto", display:"flex", flexDirection:"column", paddingTop:"env(safe-area-inset-top)", boxSizing:"border-box", background:"var(--panel)" }}>
      <SpanishVerbLibrary initialQuery={initialQuery} backHref="/" />
    </main></>;
}
export function getServerSideProps({ query }) {
  return { props:{ initialQuery:typeof query.q === "string" ? query.q.slice(0,100) : typeof query.verb === "string" ? query.verb.slice(0,100) : "" } };
}
