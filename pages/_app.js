import { useEffect } from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import "../globals.css";
import "../styles/theme.css";
// AI Office 的排版樣式——Next.js 規定 global CSS 只能在這裡 import。這份
// styles.css 已經整份跑過腳本，把 :root/body/裸標籤那些會全站漏出去的規則
// 拿掉，其餘每一條選擇器都加上 .ai-office-root 前綴（見
// components/office/office.css），所以平常不會影響到其他頁面，只有真的
// 進入 AI Office 模式（.ai-office-root 那個容器掛上去時）才會生效。
import "../components/office/office.css";
import ThemeToggle from "../components/ThemeToggle";
import InstallPrompt from "../components/InstallPrompt";
import ToastHost from "../components/ToastHost";
import MessageNotificationHost from "../components/MessageNotificationHost";
import CalendarReminderHost from "../components/CalendarReminderHost";
import GlobalAudioHost from "../components/GlobalAudioHost";

export default function App({ Component, pageProps }) {
  const router = useRouter();
  const localGamePreview = process.env.NODE_ENV === "development" && ["/game-preview", "/male-base-preview", "/friend-info-preview", "/audio-preview", "/english-preview", "/mobile-feed-preview", "/workspace-preview", "/account-login-preview"].includes(router.pathname);
  const workerPage = router.pathname === "/worker" || router.pathname === "/worker-preview";
  const wordloomPage = router.pathname === "/wordloom" || router.pathname === "/breakfast-trails";
  const showPageControls = router.pathname !== "/" && !localGamePreview && !workerPage && !wordloomPage && router.pathname !== "/apps/photocraft";
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    // Production assets are content-hashed; development chunk URLs are not.
    // An old PWA worker must not mix yesterday's JS with today's local HTML.
    if (process.env.NODE_ENV === "development") {
      navigator.serviceWorker.getRegistrations().then(registrations => {
        for (const registration of registrations) {
          const worker = registration.active || registration.waiting;
          if (worker && new URL(worker.scriptURL).origin === window.location.origin && new URL(worker.scriptURL).pathname === "/sw.js") registration.unregister();
        }
      }).catch(() => {});
      return;
    }
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }, []);

  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>
      {/* The home page owns its login UI; ChatRoom keeps its inline theme picker. */}
      {showPageControls && router.pathname !== "/spanish/verb-library" && router.pathname !== "/spanish/b2-core-verbs" && <ThemeToggle />}
      <Component {...pageProps} />
      {showPageControls && <InstallPrompt />}
      {!workerPage && !wordloomPage && <ToastHost />}
      {!localGamePreview && !workerPage && !wordloomPage && <MessageNotificationHost />}
      {!localGamePreview && !workerPage && <CalendarReminderHost />}
      {!localGamePreview && <GlobalAudioHost />}
    </>
  );
}
