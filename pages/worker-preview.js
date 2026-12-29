import dynamic from "next/dynamic";
const WorkerWorkspace = dynamic(() => import("../components/worker/WorkerWorkspace"), { ssr: false });
export default function WorkerPreview() {
  return <WorkerWorkspace preview identity={{ uid: "worker-preview-user", name: "預覽使用者", email: "preview@example.invalid" }} />;
}
export function getServerSideProps() {
  if (process.env.NODE_ENV !== "development") return { notFound: true };
  return { props: {} };
}
