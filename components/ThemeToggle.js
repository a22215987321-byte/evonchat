import { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useRouter } from "next/router";
import { auth, db } from "../lib/firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import PortalPopover from "./PortalPopover";
import { CHAT_WORLDS, getWorldById, getSavedWorldId, getSavedVariantId, applyWorld } from "../lib/chatWorlds";
import { getSavedAccounts } from "../lib/accountSwitcher";
import { restoreAccountSession, beginAccountLogin, logoutCurrentAccount } from "../lib/accountSessions";
import { toast } from "../lib/toast";
import { getLoginLabel } from "../lib/usernameAuth";
import SpanishConjugationSettings from "./SpanishConjugationSettings";
import MuseConnectorModal from "./MuseConnectorModal";

// hidden:true 的主題暫時不在選單裡顯示（先隱藏、不是刪除）——如果使用者
// 之前剛好選到這個主題存在 localStorage 裡，套用邏輯還是正常運作，只是
// 這裡的清單不會再列出來讓人選。
const THEMES = [
  { id: "default", label: "☀️ 淺色預設" },
  { id: "neon", label: "🌌 霓虹深色", hidden: true },
  { id: "glass", label: "🥂 玻璃質感", hidden: true },
  { id: "pastel-pearl", label: "🪞 柔和珠光" },
  { id: "shadow-window", label: "🌙 幽影深窗" },
  // 從零重建的版面，第一階段只確立四張大卡（見 theme.css 的 Style 6）。
  { id: "clean-cards", label: "◻️ 簡約四卡" },
];
const VISIBLE_THEMES = THEMES.filter(t => !t.hidden);

const PASTEL_PALETTES = [
  { id: "champagne", label: "香檳奶油", color: "#F4BF45" },
  { id: "coral-peach", label: "珊瑚蜜桃", color: "#F5A58C" },
  { id: "mist-blue", label: "霧霾粉藍", color: "#A2C3E7" },
  { id: "lavender", label: "灰紫薰衣草", color: "#C0ADDE" },
  { id: "pearl-silver", label: "珍珠銀灰", color: "#D9D8D9" },
  { id: "mint-sea-salt", label: "薄荷海鹽", color: "#A7D7CC" },
];
const PASTEL_PALETTE_IDS = PASTEL_PALETTES.map(p => p.id);
const DEFAULT_PASTEL_PALETTE = "mist-blue";

function getStatusMeta(status) {
  switch (status) {
    case "online": return { label: "線上", color: "#22c55e" };
    case "away": return { label: "離開", color: "#eab308" };
    case "dnd": return { label: "勿擾", color: "#ef4444" };
    default: return { label: "離線", color: "#6b7280" };
  }
}

function AvatarCircle({ avatarImage, avatar, color, size = 40, status }) {
  const statusMeta = status !== undefined ? getStatusMeta(status) : null;
  const dotSize = size >= 44 ? 11 : 10;
  return (
    <div style={{ position: "relative", flexShrink: 0, width: size, height: size }}>
      {avatarImage ? (
        <img
          src={avatarImage}
          alt="頭像"
          style={{ width: size, height: size, borderRadius: "50%", objectFit: "cover", display: "block" }}
        />
      ) : (
        <div
          style={{
            width: size,
            height: size,
            borderRadius: "50%",
            background: color || "var(--accent)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: Math.round(size * 0.5),
          }}
        >
          {avatar || "😊"}
        </div>
      )}
      {statusMeta && (
        <span
          role="img"
          aria-label={statusMeta.label}
          title={statusMeta.label}
          style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: dotSize,
            height: dotSize,
            borderRadius: "50%",
            background: statusMeta.color,
            border: "2px solid var(--panel)",
          }}
        />
      )}
    </div>
  );
}

function applyTheme(next) {
  localStorage.setItem("theme", next);
  if (next === "default") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", next);
}

function applyPalette(id) {
  localStorage.setItem("pastelPalette", id);
  document.documentElement.setAttribute("data-pastel-palette", id);
}

function PaletteSwatch({ palette, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(palette.id)}
      aria-label={`${palette.label}配色${selected ? "（目前選中）" : ""}`}
      aria-pressed={selected}
      style={{
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5,
        minWidth: 44, minHeight: 44, padding: "8px 4px",
        background: selected ? "var(--panel-hover)" : "transparent",
        border: selected ? "1.5px solid #444444" : "1.5px solid transparent",
        borderRadius: 12, cursor: "pointer", fontFamily: "var(--font-body)",
      }}
    >
      <span style={{
        width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
        background: palette.color, border: "1px solid rgba(0,0,0,0.15)",
        display: "flex", alignItems: "center", justifyContent: "center",
      }}>
        {selected && <span aria-hidden="true" style={{ fontSize: 12, fontWeight: 900, color: "#444444" }}>✓</span>}
      </span>
      <span style={{ fontSize: 10, color: "var(--text)", whiteSpace: "nowrap", lineHeight: 1.2, userSelect: "text", WebkitUserSelect: "text" }}>{palette.label}</span>
    </button>
  );
}

function PaletteGrid({ selected, onSelect }) {
  return (
    <div role="group" aria-label="選擇柔和珠光配色" style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 4, padding: "6px 8px 10px" }}>
      {PASTEL_PALETTES.map(p => (
        <PaletteSwatch key={p.id} palette={p} selected={selected === p.id} onSelect={onSelect} />
      ))}
    </div>
  );
}

function WorldSwatch({ world, thumbSrc, selected, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect(world.id)}
      aria-label={`${world.label}${selected ? "（目前選中）" : ""}`}
      aria-pressed={selected}
      style={{
        display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 5,
        minWidth: 44, minHeight: 44, padding: "8px 4px",
        background: selected ? "var(--panel-hover)" : "transparent",
        border: selected ? "1.5px solid var(--accent)" : "1.5px solid transparent",
        borderRadius: 12, cursor: "pointer", fontFamily: "var(--font-body)",
      }}
    >
      <span style={{
        width: 30, height: 30, borderRadius: "50%", flexShrink: 0, overflow: "hidden",
        border: "1px solid rgba(0,0,0,0.15)", display: "flex", alignItems: "center", justifyContent: "center",
        background: thumbSrc ? `url(${thumbSrc}) center/cover` : "var(--panel-alt)", fontSize: 16,
      }}>
        {!thumbSrc && "🚫"}
        {selected && <span aria-hidden="true" style={{ fontSize: 12, fontWeight: 900, color: "#fff", textShadow: "0 0 3px rgba(0,0,0,0.8)" }}>✓</span>}
      </span>
      <span style={{ fontSize: 10, color: "var(--text)", whiteSpace: "nowrap", lineHeight: 1.2, userSelect: "text", WebkitUserSelect: "text" }}>{world.label.replace(/^\S+\s/, "")}</span>
    </button>
  );
}

function WorldGrid({ selected, onSelect }) {
  return (
    <div role="group" aria-label="選擇聊天背景" style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 4, padding: "6px 8px 10px" }}>
      {CHAT_WORLDS.map(w => (
        <WorldSwatch key={w.id} world={w} thumbSrc={w.variants?.[0]?.src} selected={selected === w.id} onSelect={onSelect} />
      ))}
    </div>
  );
}

function WorldVariantGrid({ world, selected, onSelect }) {
  return (
    <div role="group" aria-label={`選擇${world.label}款式`} style={{ display: "flex", gap: 4, padding: "0 8px 10px", justifyContent: "center" }}>
      {world.variants.map(v => (
        <button key={v.id} type="button" onClick={() => onSelect(v.id)}
          aria-label={`${v.label}${selected === v.id ? "（目前選中）" : ""}`} aria-pressed={selected === v.id}
          style={{
            display: "flex", flexDirection: "column", alignItems: "center", gap: 4, padding: 4,
            background: selected === v.id ? "var(--panel-hover)" : "transparent",
            border: selected === v.id ? "1.5px solid var(--accent)" : "1.5px solid transparent",
            borderRadius: 10, cursor: "pointer",
          }}>
          <span style={{ width: 52, height: 36, borderRadius: 6, overflow: "hidden", background: `url(${v.src}) center/cover`, border: "1px solid rgba(0,0,0,0.15)" }} />
          <span style={{ fontSize: 10, color: "var(--text)", userSelect: "text", WebkitUserSelect: "text" }}>{v.label}</span>
        </button>
      ))}
    </div>
  );
}

function SettingsSurface({ isPill, open, anchorRef, openUp, onClose, bodyRef, leftContent, rightContent, children }) {
  if (isPill) {
    return (
      <PortalPopover anchorRef={anchorRef} open={open} onClose={onClose}
        placement={openUp ? "top-right" : "bottom-right"} constrainToViewport zIndex={2147483001}>
        <div
          role="region"
          aria-label="設定"
          className="profile-settings-menu"
          style={{
            width: 280,
            maxWidth: "calc(100vw - 24px)",
            boxSizing: "border-box",
            background: "var(--panel)",
            border: "1px solid var(--border)",
            borderRadius: "var(--radius-md)",
            boxShadow: "var(--card-shadow)",
            backdropFilter: "var(--panel-blur)",
            WebkitBackdropFilter: "var(--panel-blur)",
            fontFamily: "var(--font-body)",
          }}
        >
          <style>{`.profile-settings-menu button:focus-visible, .workspace-layout-settings input:focus-visible { outline: 2px solid var(--accent); outline-offset: -3px; }`}</style>
          {children}
        </div>
      </PortalPopover>
    );
  }

  if (!open || typeof document === "undefined") return null;

  // 尺寸對齊「專案檔案」寬版視窗（ProjectFilesPanel：min(90vw, 1180px) × min(86vh, 820px)）
  // 三欄設計：左欄（左上角頭像/名字/狀態 + 固定收起的主題與背景等設定）、中間空白預留區、右欄好友清單。
  return createPortal(
    <div
      className="settings-modal-overlay"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0, 0, 0, 0.5)",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        zIndex: 2147483001,
        padding: 20,
        boxSizing: "border-box",
      }}
    >
      <div
        role="region"
        aria-label="設定"
        className="profile-settings-menu"
        style={{
          width: "min(90vw, 1180px)",
          maxWidth: "calc(100vw - 24px)",
          height: "min(86vh, 820px)",
          maxHeight: "calc(100vh - 40px)",
          boxSizing: "border-box",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          background: "var(--panel)",
          border: "1px solid var(--border)",
          borderRadius: "var(--radius-lg)",
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.28)",
          backdropFilter: "var(--panel-blur)",
          WebkitBackdropFilter: "var(--panel-blur)",
          fontFamily: "var(--font-body)",
        }}
      >
        <style>{`
          .profile-settings-menu button:focus-visible, .workspace-layout-settings input:focus-visible { outline: 2px solid var(--accent); outline-offset: -3px; }
          .settings-modal-close:hover { background: var(--panel-hover); color: var(--text); }
          .idcard-scroll::-webkit-scrollbar { width: 6px; }
          .idcard-scroll::-webkit-scrollbar-track { background: transparent; }
          .idcard-scroll::-webkit-scrollbar-thumb { background: rgba(120, 120, 130, 0.42); border-radius: 999px; }
          .idcard-friend-btn:hover { background: var(--panel-hover); }
          .idcard-columns { display: flex; flex: 1; min-height: 0; overflow: hidden; }
          .idcard-col-left { width: 296px; flex-shrink: 0; border-right: 1px solid var(--border-soft); overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; }
          .idcard-col-center { flex: 1; min-width: 0; background: var(--panel); overflow-y: auto; }
          .idcard-col-right { width: 264px; flex-shrink: 0; border-left: 1px solid var(--border-soft); display: flex; flex-direction: column; min-height: 0; }
          @media (max-width: 780px) {
            .settings-modal-overlay { padding: 0 !important; }
            .settings-modal-overlay .profile-settings-menu {
              width: 100% !important;
              max-width: 100% !important;
              height: 100dvh !important;
              max-height: 100dvh !important;
              border-radius: 0 !important;
              border: none !important;
            }
            .idcard-columns { flex-direction: column; overflow-y: auto; }
            .idcard-col-left { width: 100%; border-right: none; border-bottom: 1px solid var(--border-soft); overflow-y: visible; }
            .idcard-col-center { display: none; }
            .idcard-col-right { width: 100%; border-left: none; }
          }
        `}</style>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            height: 58,
            flexShrink: 0,
            padding: "0 14px 0 20px",
            borderBottom: "1px solid var(--border-soft)",
          }}
        >
          <div style={{ fontSize: 18, fontWeight: 700, letterSpacing: "-0.01em", color: "var(--text)" }}>個人身份證</div>
          <button
            type="button"
            className="settings-modal-close"
            onClick={onClose}
            title="關閉"
            aria-label="關閉個人身份證"
            style={{
              background: "none",
              border: "none",
              color: "var(--text-muted)",
              cursor: "pointer",
              width: 34,
              height: 34,
              borderRadius: 9,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              lineHeight: 1,
            }}
          >
            ✕
          </button>
        </div>
        <div ref={bodyRef} className="idcard-columns">
          <aside className="idcard-col-left idcard-scroll">
            {leftContent}
          </aside>
          <div className="idcard-col-center" aria-label="中央保留區" />
          <aside className="idcard-col-right">
            {rightContent}
          </aside>
        </div>
      </div>
    </div>,
    document.body,
  );
}

export default function ThemeToggle({
  mode = "floating",
  label,
  onOpenProfile,
  openUp = false,
  msgFontSize,
  onChangeMsgFontSize,
  onResetMsgFontSize,
  keepWorkspaceTabs = true,
  onKeepWorkspaceTabsChange,
  workspaceLayout = "split",
  onWorkspaceLayoutChange,
  profile,
  friends,
  onSelectFriend,
}) {
  const [theme, setTheme] = useState("default");
  const [pastelPalette, setPastelPalette] = useState(DEFAULT_PASTEL_PALETTE);
  const [chatWorld, setChatWorld] = useState("none");
  const [chatWorldVariant, setChatWorldVariant] = useState(null);
  const [open, setOpen] = useState(false);
  const [themesOpen, setThemesOpen] = useState(false);
  const [worldsOpen, setWorldsOpen] = useState(false);
  const [spanishSettingsOpen, setSpanishSettingsOpen] = useState(false);
  const [museConnectorOpen, setMuseConnectorOpen] = useState(false);
  const [loggedIn, setLoggedIn] = useState(false);
  const [savedAccounts, setSavedAccounts] = useState([]);
  const [switching, setSwitching] = useState(false);
  const [fetchedProfile, setFetchedProfile] = useState(null);
  const [fetchedFriends, setFetchedFriends] = useState([]);
  const buttonRef = useRef(null);
  const modalBodyRef = useRef(null);
  const workspaceLayoutName = useId();
  const closeMenu = useCallback(() => setOpen(false), []);
  const router = useRouter();

  useEffect(() => {
    const saved = localStorage.getItem("theme");
    if (THEMES.some(t => t.id === saved)) {
      setTheme(saved);
    } else {
      const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
      setTheme(prefersDark ? "neon" : "default");
    }

    const savedPalette = localStorage.getItem("pastelPalette");
    setPastelPalette(PASTEL_PALETTE_IDS.includes(savedPalette) ? savedPalette : DEFAULT_PASTEL_PALETTE);

    const savedWorld = getSavedWorldId();
    const savedVariant = getSavedVariantId(savedWorld);
    setChatWorld(savedWorld);
    setChatWorldVariant(savedVariant);
    applyWorld(savedWorld, savedVariant);
  }, []);

  useEffect(() => onAuthStateChanged(auth, u => setLoggedIn(!!u)), []);

  // 每次開啟時更新已儲存帳號列表，並確保「主題顏色」與「聊天背景」維持預設收起狀態。
  useEffect(() => {
    if (open) {
      setSavedAccounts(getSavedAccounts());
      setThemesOpen(false);
      setWorldsOpen(false);
    }
  }, [open]);

  const isPill = mode === "floating" || mode === "card";

  // 若呼叫端未傳入 profile / friends（例如 /feed 或 /profile 頁），開啟視窗時從 Firestore 補讀。
  useEffect(() => {
    if (!open || isPill || !loggedIn) return;
    const uid = auth.currentUser?.uid;
    if (!uid) return;
    if (profile && Array.isArray(friends)) return;
    let cancelled = false;
    (async () => {
      try {
        const snap = await getDoc(doc(db, "users", uid));
        if (!snap.exists() || cancelled) return;
        const data = { uid, ...snap.data() };
        if (!profile) setFetchedProfile(data);
        if (!Array.isArray(friends)) {
          const friendIds = Array.isArray(data.friends) ? data.friends : [];
          if (friendIds.length === 0) {
            if (!cancelled) setFetchedFriends([]);
          } else {
            const docs = await Promise.all(
              friendIds.map(fid => getDoc(doc(db, "users", fid)).catch(() => null))
            );
            if (!cancelled) {
              setFetchedFriends(
                docs
                  .filter(d => d && d.exists())
                  .map(d => ({ uid: d.id, ...d.data() }))
              );
            }
          }
        }
      } catch {
        // 靜默忽略，避免影響設定操作
      }
    })();
    return () => { cancelled = true; };
  }, [open, isPill, loggedIn, profile, friends]);

  // 內嵌方塊改成置中大視窗後，維持開啟聚焦與 Esc 關閉還原焦點。
  useEffect(() => {
    if (!open || isPill) return;
    modalBodyRef.current?.querySelector("button:not(:disabled), [href], input")?.focus({ preventScroll: true });
    const onKeyDown = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      closeMenu();
      buttonRef.current?.focus({ preventScroll: true });
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [open, isPill, closeMenu]);

  if (mode === "floating" && loggedIn) return null;

  const selectTheme = (id) => {
    setTheme(id);
    applyTheme(id);
    if (id === "pastel-pearl") {
      if (!localStorage.getItem("pastelPalette")) applyPalette(pastelPalette);
    } else if (isPill) {
      setOpen(false);
    }
  };

  const selectPalette = (id) => {
    setPastelPalette(id);
    applyPalette(id);
    if (isPill) setOpen(false);
  };

  const selectWorld = (id) => {
    setChatWorld(id);
    const world = CHAT_WORLDS.find(w => w.id === id);
    if (world?.variants) {
      const variant = getSavedVariantId(id);
      setChatWorldVariant(variant);
      applyWorld(id, variant);
    } else {
      setChatWorldVariant(null);
      applyWorld(id, null);
      if (isPill) setOpen(false);
    }
  };

  const selectWorldVariant = (variantId) => {
    setChatWorldVariant(variantId);
    applyWorld(chatWorld, variantId);
    if (isPill) setOpen(false);
  };

  const openProfile = () => {
    if (onOpenProfile) onOpenProfile();
    else window.dispatchEvent(new CustomEvent("evon:open-profile"));
    setOpen(false);
  };

  const switchToAccount = async (account) => {
    if (switching) return;
    setSwitching(true);
    try {
      if (!account || !await restoreAccountSession(account.uid)) await beginAccountLogin(account?.email || "");
      setOpen(false);
      await router.push("/");
    } catch { toast("切換失敗，請檢查網路後再試；目前帳號仍保持登入。"); }
    finally { setSwitching(false); }
  };
  const addAccount = () => switchToAccount(null);
  const logout = async () => {
    if (switching) return;
    setSwitching(true);
    try { await logoutCurrentAccount(); setOpen(false); await router.push("/"); }
    catch { toast("登出失敗，請再試一次。"); }
    finally { setSwitching(false); }
  };

  const activeProfile = profile || fetchedProfile || null;
  const activeFriends = Array.isArray(friends) ? friends : fetchedFriends;
  const currentThemeObj = THEMES.find(t => t.id === theme) || VISIBLE_THEMES[0];
  const currentWorldObj = getWorldById(chatWorld) || CHAT_WORLDS[0];
  const showPaletteGrid = open && theme === "pastel-pearl" && (isPill || themesOpen);
  const myStatusMeta = getStatusMeta(activeProfile?.status || "online");
  const mySubline = activeProfile?.statusText || activeProfile?.signature || "";

  const identityCard = (loggedIn || activeProfile) && !isPill && (
    <div
      style={{
        padding: "14px 14px 12px",
        borderBottom: "1px solid var(--border-soft)",
        display: "flex",
        alignItems: "center",
        gap: 11,
      }}
    >
      <button
        type="button"
        onClick={openProfile}
        title="編輯個人資料"
        style={{ background: "none", border: "none", padding: 0, cursor: "pointer", flexShrink: 0 }}
      >
        <AvatarCircle
          avatarImage={activeProfile?.avatarImage}
          avatar={activeProfile?.avatar}
          color={activeProfile?.color}
          size={46}
          status={activeProfile?.status || "online"}
        />
      </button>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6, minWidth: 0 }}>
          <span
            style={{
              fontWeight: 700,
              fontSize: 15,
              color: "var(--text)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            {activeProfile?.nickname || getLoginLabel(auth.currentUser?.email || "") || "使用者"}
          </span>
          <span
            style={{
              fontSize: 11,
              fontWeight: 600,
              color: myStatusMeta.color,
              flexShrink: 0,
            }}
          >
            {myStatusMeta.label}
          </span>
        </div>
        {mySubline && (
          <div
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
              marginTop: 2,
            }}
          >
            {mySubline}
          </div>
        )}
      </div>
    </div>
  );

  const collapsibleThemeSection = (
    <div style={{ borderBottom: "1px solid var(--border-soft)" }}>
      <button
        type="button"
        onClick={() => setThemesOpen(v => !v)}
        aria-expanded={themesOpen}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          width: "100%",
          minHeight: 42,
          padding: "9px 14px",
          background: "none",
          border: "none",
          color: "var(--text)",
          fontSize: 13,
          cursor: "pointer",
          textAlign: "left",
        }}
        onMouseEnter={e => e.currentTarget.style.background = "var(--panel-hover)"}
        onMouseLeave={e => e.currentTarget.style.background = "none"}
      >
        <span style={{ fontWeight: 600 }}>主題顏色</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-muted)" }}>
          <span>{currentThemeObj?.label}</span>
          <span aria-hidden="true" style={{ fontSize: 11 }}>{themesOpen ? "▾" : "▸"}</span>
        </span>
      </button>
      {themesOpen && (
        <div style={{ paddingBottom: 4 }}>
          {VISIBLE_THEMES.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTheme(t.id)}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, width: "100%",
                padding: "8px 18px", background: "none", border: "none",
                color: "var(--text)", fontSize: 13, textAlign: "left", cursor: "pointer",
                userSelect: "text", WebkitUserSelect: "text",
              }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--panel-hover)"}
              onMouseLeave={e => e.currentTarget.style.background = "none"}
            >
              <span>{t.label}</span>
              {theme === t.id && <span>✓</span>}
            </button>
          ))}
          {showPaletteGrid && (
            <PaletteGrid selected={pastelPalette} onSelect={selectPalette} />
          )}
        </div>
      )}
    </div>
  );

  const collapsibleWorldSection = (
    <div style={{ borderBottom: "1px solid var(--border-soft)" }}>
      <button
        type="button"
        onClick={() => setWorldsOpen(v => !v)}
        aria-expanded={worldsOpen}
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 8,
          width: "100%",
          minHeight: 42,
          padding: "9px 14px",
          background: "none",
          border: "none",
          color: "var(--text)",
          fontSize: 13,
          cursor: "pointer",
          textAlign: "left",
        }}
        onMouseEnter={e => e.currentTarget.style.background = "var(--panel-hover)"}
        onMouseLeave={e => e.currentTarget.style.background = "none"}
      >
        <span style={{ fontWeight: 600 }}>聊天背景</span>
        <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12, color: "var(--text-muted)" }}>
          <span>{currentWorldObj?.label}</span>
          <span aria-hidden="true" style={{ fontSize: 11 }}>{worldsOpen ? "▾" : "▸"}</span>
        </span>
      </button>
      {worldsOpen && (
        <div>
          <WorldGrid selected={chatWorld} onSelect={selectWorld} />
          {chatWorld === "water" && (
            <WorldVariantGrid world={getWorldById("water")} selected={chatWorldVariant} onSelect={selectWorldVariant} />
          )}
        </div>
      )}
    </div>
  );

  const sharedSettingsItems = (
    <>
      {identityCard}

      {loggedIn && (
        <button
          type="button"
          onClick={openProfile}
          style={{
            display: "flex", alignItems: "center", gap: 8, width: "100%",
            padding: "10px 14px", background: "none", border: "none",
            borderBottom: "1px solid var(--border-soft)", color: "var(--text)",
            fontSize: 13, textAlign: "left", cursor: "pointer",
            userSelect: "text", WebkitUserSelect: "text",
          }}
          onMouseEnter={e => e.currentTarget.style.background = "var(--panel-hover)"}
          onMouseLeave={e => e.currentTarget.style.background = "none"}
        >
          👤 個人資料設定
        </button>
      )}

      {loggedIn && savedAccounts.filter(a => a.uid !== auth.currentUser?.uid).length > 0 && (
        <div style={{ borderBottom: "1px solid var(--border-soft)", padding: "6px 0" }}>
          {savedAccounts.filter(a => a.uid !== auth.currentUser?.uid).map(a => (
            <button key={a.uid} type="button" disabled={switching} onClick={() => switchToAccount(a)}
              style={{
                display: "flex", alignItems: "center", gap: 8, width: "100%",
                padding: "8px 14px", background: "none", border: "none",
                color: "var(--text)", fontSize: 13, textAlign: "left", cursor: "pointer",
                userSelect: "text", WebkitUserSelect: "text",
              }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--panel-hover)"}
              onMouseLeave={e => e.currentTarget.style.background = "none"}>
              {a.avatarImage ? (
                <img src={a.avatarImage} alt="" style={{ width: 22, height: 22, borderRadius: "50%", objectFit: "cover", flexShrink: 0 }} />
              ) : (
                <span style={{ width: 22, height: 22, borderRadius: "50%", background: a.color || "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 12, flexShrink: 0 }}>{a.avatar || "😊"}</span>
              )}
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{a.nickname || getLoginLabel(a.email)}</span>
            </button>
          ))}
        </div>
      )}

      {loggedIn && (
        <button
          type="button"
          onClick={addAccount} disabled={switching}
          style={{
            display: "flex", alignItems: "center", gap: 8, width: "100%",
            padding: "10px 14px", background: "none", border: "none",
            borderBottom: "1px solid var(--border-soft)", color: "var(--text)",
            fontSize: 13, textAlign: "left", cursor: "pointer",
            userSelect: "text", WebkitUserSelect: "text",
          }}
          onMouseEnter={e => e.currentTarget.style.background = "var(--panel-hover)"}
          onMouseLeave={e => e.currentTarget.style.background = "none"}
        >
          ➕ 新增帳號
        </button>
      )}
      {onChangeMsgFontSize && (
        <div style={{ padding: "10px 14px", borderBottom: "1px solid var(--border-soft)" }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>訊息文字大小</span>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <span style={{ fontSize: 12, color: "var(--text-faint)" }}>{msgFontSize}</span>
              <button type="button" onClick={onResetMsgFontSize} title="復原文字大小與側欄/日曆版面尺寸"
                style={{ background: "none", border: "1px solid var(--border)", borderRadius: 6, padding: "1px 6px", color: "var(--text-faint)", fontSize: 11, cursor: "pointer", userSelect: "text", WebkitUserSelect: "text" }}>
                復原
              </button>
            </div>
          </div>
          <input type="range" min={10} max={30} step={1} value={msgFontSize}
            onChange={e => onChangeMsgFontSize(Number(e.target.value))}
            style={{ width: "100%", cursor: "pointer" }} />
        </div>
      )}
      {(typeof onKeepWorkspaceTabsChange === "function" || typeof onWorkspaceLayoutChange === "function") && (
        <div className="workspace-layout-settings" style={{ padding: "8px 14px 12px", borderBottom: "1px solid var(--border-soft)", minWidth: 0 }}>
          {typeof onKeepWorkspaceTabsChange === "function" && (
            <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 40, fontSize: 13, color: "var(--text)", cursor: "pointer" }}>
              <input type="checkbox" checked={Boolean(keepWorkspaceTabs)} onChange={event => onKeepWorkspaceTabsChange(event.target.checked)}
                style={{ width: 16, height: 16, margin: 0, flexShrink: 0, accentColor: "var(--accent)", cursor: "pointer" }} />
              <span>保留分頁功能</span>
            </label>
          )}
          {typeof onWorkspaceLayoutChange === "function" && (
            <fieldset style={{ border: "none", padding: 0, margin: "4px 0 0", minWidth: 0 }}>
              <legend style={{ fontSize: 12, color: "var(--text-muted)", padding: 0, marginBottom: 4 }}>版面設定</legend>
              {[
                { value: "single", label: "中間大方塊" },
                { value: "split", label: "中間兩個方塊（左右）" },
                { value: "quad", label: "中間四個方塊（上下各兩個）" },
              ].map(option => (
                <label key={option.value} style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 38, padding: "4px 8px", boxSizing: "border-box", borderRadius: 8,
                  background: workspaceLayout === option.value ? "var(--panel-hover)" : "transparent", fontSize: 13, color: "var(--text)", cursor: "pointer" }}>
                  <input type="radio" name={workspaceLayoutName} value={option.value} checked={workspaceLayout === option.value}
                    onChange={() => onWorkspaceLayoutChange(option.value)}
                    style={{ width: 16, height: 16, margin: 0, flexShrink: 0, accentColor: "var(--accent)", cursor: "pointer" }} />
                  <span style={{ minWidth: 0, overflowWrap: "anywhere" }}>{option.label}</span>
                </label>
              ))}
            </fieldset>
          )}
        </div>
      )}
      <div style={{ padding: "8px 14px", borderBottom: "1px solid var(--border-soft)" }}>
        <div style={{ fontSize: 12, color: "var(--text-muted)", padding: "2px 0 4px" }}>西語字典</div>
        <button type="button" onClick={() => { setOpen(false); setSpanishSettingsOpen(true); }}
          style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", minHeight: 40, padding: "4px 0", border: 0, background: "transparent", color: "var(--text)", fontSize: 13, textAlign: "left", cursor: "pointer" }}>
          <span>動詞變位顯示</span><span aria-hidden="true">›</span>
        </button>
      </div>
      {loggedIn && !isPill && (
        <div style={{ padding: "8px 14px", borderBottom: "1px solid var(--border-soft)" }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)", padding: "2px 0 4px" }}>AI 連接器</div>
          <button type="button" onClick={() => { setOpen(false); setMuseConnectorOpen(true); }}
            style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", minHeight: 40, padding: "4px 0", border: 0, background: "transparent", color: "var(--text)", fontSize: 13, textAlign: "left", cursor: "pointer" }}>
            <span>Muse MCP 連接器</span><span aria-hidden="true">›</span>
          </button>
        </div>
      )}

      {isPill ? (
        <>
          {VISIBLE_THEMES.map(t => (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTheme(t.id)}
              style={{
                display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, width: "100%",
                padding: "9px 14px", background: "none", border: "none",
                borderBottom: t.id === "pastel-pearl" && showPaletteGrid ? "1px solid var(--border-soft)" : "none",
                color: "var(--text)", fontSize: 13, textAlign: "left", cursor: "pointer",
                userSelect: "text", WebkitUserSelect: "text",
              }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--panel-hover)"}
              onMouseLeave={e => e.currentTarget.style.background = "none"}
            >
              <span>{t.label}</span>
              {theme === t.id && <span>✓</span>}
            </button>
          ))}
          {showPaletteGrid && (
            <PaletteGrid selected={pastelPalette} onSelect={selectPalette} />
          )}
          <div style={{ borderTop: "1px solid var(--border-soft)", padding: "8px 14px 0" }}>
            <div style={{ fontSize: 12, color: "var(--text-muted)" }}>聊天背景</div>
          </div>
          <WorldGrid selected={chatWorld} onSelect={selectWorld} />
          {chatWorld === "water" && (
            <WorldVariantGrid world={getWorldById("water")} selected={chatWorldVariant} onSelect={selectWorldVariant} />
          )}
        </>
      ) : (
        <>
          {collapsibleThemeSection}
          {collapsibleWorldSection}
        </>
      )}

      {loggedIn && (
        <button
          type="button"
          onClick={logout} disabled={switching}
          style={{
            display: "flex", alignItems: "center", gap: 8, width: "100%",
            padding: "10px 14px", background: "none", border: "none",
            borderTop: isPill ? "1px solid var(--border-soft)" : "none", color: "#ef4444",
            fontSize: 13, textAlign: "left", cursor: "pointer",
            userSelect: "text", WebkitUserSelect: "text",
          }}
          onMouseEnter={e => e.currentTarget.style.background = "var(--panel-hover)"}
          onMouseLeave={e => e.currentTarget.style.background = "none"}
        >
          🚪 登出
        </button>
      )}
    </>
  );

  const rightFriendsPanel = (
    <>
      <div
        style={{
          padding: "12px 14px",
          borderBottom: "1px solid var(--border-soft)",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          flexShrink: 0,
        }}
      >
        <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text)" }}>好友清單</span>
        <span style={{ fontSize: 12, color: "var(--text-muted)" }}>{activeFriends.length}</span>
      </div>
      <div className="idcard-scroll" style={{ flex: 1, minHeight: 0, overflowY: "auto", padding: "6px 8px 12px" }}>
        {activeFriends.length === 0 ? (
          <div style={{ textAlign: "center", padding: "24px 12px", color: "var(--text-muted)", fontSize: 13 }}>
            還沒有好友
          </div>
        ) : (
          activeFriends.map(friend => {
            const sub = friend.statusText || friend.signature || "";
            return (
              <button
                key={friend.uid}
                type="button"
                className="idcard-friend-btn"
                onClick={() => {
                  if (typeof onSelectFriend === "function") {
                    onSelectFriend(friend.uid);
                    setOpen(false);
                  }
                }}
                style={{
                  width: "100%",
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 10px",
                  borderRadius: 10,
                  border: "none",
                  background: "transparent",
                  color: "var(--text)",
                  textAlign: "left",
                  cursor: typeof onSelectFriend === "function" ? "pointer" : "default",
                }}
              >
                <AvatarCircle
                  avatarImage={friend.avatarImage}
                  avatar={friend.avatar}
                  color={friend.color}
                  size={38}
                  status={friend.status}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600, color: "var(--text)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {friend.nickname || "好友"}
                  </div>
                  {sub && (
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginTop: 1 }}>
                      {sub}
                    </div>
                  )}
                </div>
              </button>
            );
          })
        )}
      </div>
    </>
  );

  return (
    <div className={mode === "floating" ? "theme-toggle-floating" : undefined} style={mode === "floating"
      ? { position: "fixed", top: 12, right: 12, zIndex: 2147483000 }
      : mode === "card"
      ? { position: "relative", display: "inline-flex", zIndex: 20 }
      : { position: "relative", display: "inline-flex" }}>
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen(v => !v)}
        title="個人身份證"
        aria-label="設定選單"
        aria-expanded={open}
        style={isPill ? {
          display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
          height: 42, padding: "0 14px", background: "var(--panel)", border: "1px solid var(--border)",
          borderRadius: 999, boxShadow: "var(--card-shadow)",
          backdropFilter: "var(--panel-blur)", WebkitBackdropFilter: "var(--panel-blur)",
          color: "var(--text)", fontSize: 14, fontWeight: 600, cursor: "pointer",
          whiteSpace: "nowrap",
        } : {
          background: "none", border: "none", color: "var(--text-faint)",
          cursor: "pointer", fontSize: 16, padding: label ? "8px 4px" : 4, borderRadius: 6,
          display: "inline-flex", alignItems: "center", gap: 4, minHeight: label ? 36 : undefined,
        }}
      >
        {isPill ? (
          <>
            <span aria-hidden="true">{(THEMES.find(t => t.id === theme)?.label || "☀️ 淺色預設").slice(0, 2)}</span>
            <span>{(THEMES.find(t => t.id === theme)?.label || "☀️ 淺色預設").slice(2).trim()}</span>
            <span aria-hidden="true" style={{ fontSize: 10, color: "var(--text-faint)" }}>▾</span>
          </>
        ) : <><span aria-hidden="true">⚙️</span>{label && <span style={{ fontSize: 13, fontWeight: 700, color: "var(--text)" }}>{label}</span>}</>}
      </button>

      <SettingsSurface
        isPill={isPill}
        open={open}
        anchorRef={buttonRef}
        openUp={openUp}
        onClose={closeMenu}
        bodyRef={modalBodyRef}
        leftContent={sharedSettingsItems}
        rightContent={rightFriendsPanel}
      >
        {sharedSettingsItems}
      </SettingsSurface>
      <SpanishConjugationSettings open={spanishSettingsOpen} onClose={() => setSpanishSettingsOpen(false)} returnFocusRef={buttonRef} />
      <MuseConnectorModal open={museConnectorOpen} onClose={() => setMuseConnectorOpen(false)} returnFocusRef={buttonRef} />
    </div>
  );
}
