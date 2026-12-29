import Head from "next/head";
import { useRouter } from "next/router";
import PhotoCraftRoom from "../../components/PhotoCraftRoom";

export default function PhotoCraftPage() {
  const router = useRouter();
  return <main className="editor">
    <Head><title>PhotoCraft · EVONCHAT</title></Head>
    <PhotoCraftRoom onClose={() => router.push("/")} />
    <style jsx>{`
      .editor { display: flex; flex-direction: column; height: 100vh; height: 100dvh; background: #262626; }
    `}</style>
  </main>;
}
