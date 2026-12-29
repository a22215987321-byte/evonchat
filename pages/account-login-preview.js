import { useState } from "react";
import Head from "next/head";
import AuthScreen from "../components/AuthScreen";

// This development-only page uses synthetic state. It never mounts Firebase,
// restores a session, or calls an authentication provider.
const syntheticLoginAccount = "123";

export default function AccountLoginPreview({ initialLoginMethod = "email", initialTab = "login" }) {
  const [loginMethod, setLoginMethod] = useState(initialLoginMethod);
  const [tab, setTab] = useState(initialTab);
  const [loginAccount, setLoginAccount] = useState(syntheticLoginAccount);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [nickname, setNickname] = useState("");
  const [avatar, setAvatar] = useState("😊");
  const [color, setColor] = useState("#3b82f6");
  const [authError, setAuthError] = useState("");
  const previewAction = action => setAuthError(`本機預覽：已收到「${action}」操作，沒有建立帳號或執行登入。`);

  return <>
    <Head><title>帳號登入本機預覽 · EVONCHAT</title><meta name="robots" content="noindex, nofollow" /></Head>
    <div style={{ padding: "9px 20px", textAlign: "center", background: "#073e62", color: "#fff", fontSize: 12, lineHeight: 1.6 }}>
      本機 UI 預覽 · 合成帳號資料 · 操作不會登入或建立帳號
    </div>
    <AuthScreen tab={tab} setTab={setTab}
      loginMethod={loginMethod} onLoginMethodChange={setLoginMethod}
      loginAccount={loginAccount} setLoginAccount={setLoginAccount}
      email={email} setEmail={setEmail} password={password} setPassword={setPassword}
      nickname={nickname} setNickname={setNickname} avatar={avatar} setAvatar={setAvatar}
      color={color} setColor={setColor} authError={authError} setAuthError={setAuthError}
      busy={false} guestBusy={false}
      onLogin={() => previewAction("登入")}
      onRegister={() => previewAction("建立帳號")}
      onGoogleLogin={() => previewAction("使用 Google 繼續")}
      onGuestLogin={() => previewAction("以訪客身分進入")} />
  </>;
}

export async function getServerSideProps({ query = {} }) {
  if (process.env.NODE_ENV !== "development") return { notFound: true };
  return { props: {
    initialLoginMethod: query.mode === "account" ? "account" : "email",
    initialTab: query.tab === "register" ? "register" : "login",
  } };
}
