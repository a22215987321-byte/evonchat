import Head from "next/head";
import Link from "next/link";
import DictionaryRoom from "../components/DictionaryRoom";

export default function DictionaryPage({ initialLang, initialQuery }) {
  return <>
    <Head><title>西語字典 · EVONCHAT</title><meta name="description" content="西語字典、動詞變位與自訂顯示項目" /></Head>
    <main style={{ height: "100dvh", display: "flex", flexDirection: "column", maxWidth: 960, margin: "0 auto", background: "var(--bg)", fontFamily: "var(--font-body)" }}>
      <div style={{ padding: "12px 18px", paddingTop: "calc(12px + env(safe-area-inset-top))" }}><Link href="/" style={{ color: "var(--accent)", textDecoration: "none", fontSize: 14 }}>← EVONCHAT</Link></div>
      <DictionaryRoom initialLang={initialLang} initialQuery={initialQuery} />
    </main>
  </>;
}

export function getServerSideProps({ query }) {
  return { props: { initialLang: ["en", "es", "fr"].includes(query.lang) ? query.lang : "es", initialQuery: typeof query.q === "string" ? query.q.slice(0, 100) : "" } };
}
