import Head from "next/head";
import { useRouter } from "next/router";
import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth } from "../../lib/firebase";
import ZettlrRoom from "../../components/ZettlrRoom";

export default function ZettlrPage() {
  const [ownerId, setOwnerId] = useState(null);
  const router = useRouter();
  useEffect(() => onAuthStateChanged(auth, user => setOwnerId(user?.uid || "@guest")), []);
  return <main className="zettlr-page">
    <Head><title>Zettlr · EVONCHAT</title></Head>
    <ZettlrRoom ownerId={ownerId} onClose={() => router.push("/")} />
    <style jsx>{`
      .zettlr-page { display: flex; flex-direction: column; height: 100vh; height: 100dvh; background: var(--panel-alt); padding-top: max(50px, env(safe-area-inset-top)); box-sizing: border-box; }
    `}</style>
  </main>;
}
