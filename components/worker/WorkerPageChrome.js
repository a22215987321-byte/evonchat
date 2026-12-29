import Head from "next/head";

export function exitWorkerPage() {
  if (window.parent !== window) window.parent.postMessage({ type: "evon-worker:close" }, window.location.origin);
  else window.location.assign("/");
}

export function WorkerDocumentHead({ preview = false }) {
  return <Head><title>EVONCHAT · 工作者模式{preview ? "預覽" : ""}</title>
    <meta name="robots" content="noindex,nofollow" />
    <link rel="stylesheet" href="/worker/ui.css" />
  </Head>;
}
