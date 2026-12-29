import { useEffect, useRef, useState } from "react";
import Head from "next/head";
import { ChevronLeft, Menu, Plus, SendHorizontal } from "lucide-react";
import WorkspaceBlock from "../components/nav/WorkspaceBlock";
import NavItem from "../components/nav/NavItem";
import { TabBar, TabDragGhost, useTabDragController } from "../components/nav/TabbedBlock";
import ChatThreadSurface from "../components/ChatThreadSurface";
import ChatMobileTabBar from "../components/ChatMobileTabBar";
import SelfNotesComposer from "../components/SelfNotesComposer";
import SelfNoteSaveStatus from "../components/SelfNoteSaveStatus";
import CalendarMemo from "../components/CalendarMemo";
import CalendarMobileOverlay from "../components/CalendarMobileOverlay";
import ThemeToggle from "../components/ThemeToggle";
import { FeedToolbar } from "../components/Feed";
import feedStyles from "../components/Feed.module.css";
import { chooseWorkspaceBlock, migrateWorkspaceBlocks, normalizeWorkspaceLayout, visibleWorkspaceBlocks } from "../lib/workspaceLayout";
import { createSchedule, dateKey, newScheduleDraft } from "../lib/calendarSchedule";

// Local-only geometry harness. No ChatRoom, Firestore query, media upload or
// messaging API is mounted; every person, post and message below is synthetic.
const TAB_META = {
  conversations: { icon: "💬", label: "公共大廳" },
  "private:one": { icon: "💬", label: "預覽好友一" },
  "private:two": { icon: "💬", label: "預覽好友二" },
  "private:self": { icon: "💬", label: "自己（筆記）" },
  feed: { icon: "📰", label: "動態消息" },
  calendar: { icon: "▦", label: "排程" },
};
const EXAMPLE_BLOCKS = {
  A: { tabs: ["conversations"], active: "conversations" },
  B: { tabs: ["private:one"], active: "private:one" },
  C: { tabs: ["private:two"], active: "private:two" },
  D: { tabs: ["feed"], active: "feed" },
};
const NAV_ITEMS = [
  ["feed", "📰", "動態消息", "查看好友動態", "linear-gradient(135deg,#ec4899,#f59e0b)"],
  ["conversations", "💬", "對話", "公共大廳・群組・好友", "linear-gradient(135deg,#8b5cf6,#a855f7)"],
  ["private:self", "📝", "自己（筆記）", "本機合成筆記・不會上傳", "#22a6a1"],
  ["calendar", "▦", "排程", "任務・休假・多選日期", "#0891b2"],
  ["private:one", "🙂", "預覽好友一", "今天也要開心", "#22a6a1"],
  ["private:two", "😊", "預覽好友二", "純文字的用戶狀態", "#4361ee"],
  ["worker", "✓", "工作者模式", "專案・任務・行事曆", "#4361ee"],
  ["english", "E", "英語模式", "一對一教學・老師直播", "#d86f9d"],
  ["games", "🎮", "遊戲", "遊戲中心", "#52695f"],
  ["audio", "🎵", "音頻", "收藏的音樂", "#6366f1"],
  ["spanish", "📝", "西語選擇題練習", "短文理解・動詞變位填空", "#991b1b"],
  ["github", "↗", "GitHub 熱門", "每日新專案 Top 10", "#1f2937"],
  ["files", "📁", "專案檔案", "文件閱讀・編輯", "#475569"],
];
const messages = Array.from({ length: 24 }, (_, index) => ({
  id: index,
  own: index % 3 === 1,
  text: index === 4 ? "很長的網址測試：https://example.invalid/a-very-long-synthetic-path-to-check-that-messages-wrap-without-horizontal-overflow" :
    index % 4 === 0 ? "這是本機合成對話。閱讀區保留置中的最大寬度，左右欄不會因訊息長度被撐開。" :
      index % 4 === 1 ? "今天想分享一個小小的進步，也想聽聽你的近況。" :
        index % 4 === 2 ? "每個方塊都有自己的捲動區，頂部只框住名稱，不再是一條長方形。" : "收到，週末見！",
}));

const PREVIEW_CALENDAR_UID = "workspace-calendar-preview";
function createPreviewCalendarRepository() {
  const now = new Date();
  const soon = new Date(now.getTime() + 2 * 60000);
  const soonTime = `${String(soon.getHours()).padStart(2, '0')}:${String(soon.getMinutes()).padStart(2, '0')}`;
  const yesterday = dateKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  const monthDate = day => dateKey(new Date(now.getFullYear(), now.getMonth(), day));
  const nextMonthDate = day => dateKey(new Date(now.getFullYear(), now.getMonth() + 1, day));
  const leaveStoragePreview = typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('leave-storage') === '1';
  let simulatedFailure = leaveStoragePreview;
  let sequence = 0;
  const listeners = new Set();
  const fixture = (date, type, title, extra = {}) => ({
    ...createSchedule({ ...newScheduleDraft(date), date, type, title, allDay: type === "leave", timeZone: "Asia/Hong_Kong", ...extra },
      { uid: PREVIEW_CALENDAR_UID, now: now.getTime() - 86400000 }),
    id: `preview-calendar-${++sequence}`,
  });
  let records = [
    fixture(yesterday, 'event', '任務', { time: '08:00', durationMinutes: 15 }),
    fixture(yesterday, 'leave', '休假'),
    fixture(dateKey(now), 'event', '任務', { time: soonTime, durationMinutes: 1 }),
    fixture(dateKey(now), 'leave', '休假'),
    fixture(dateKey(now), "event", "任務", { time: "09:30", durationMinutes: 75 }),
    fixture(monthDate(14), "leave", "休假"),
    fixture(monthDate(15), "leave", "休假"),
    fixture(monthDate(15), "event", "任務", { time: "19:00" }),
    fixture(dateKey(new Date(now.getFullYear(), now.getMonth() + 1, 1)), "event", "任務", { durationMinutes: 45 }),
    fixture(nextMonthDate(23), "leave", "休假"),
    fixture(nextMonthDate(23), "event", "任務", { time: "19:00" }),
    fixture(nextMonthDate(24), "leave", "休假"),
  ];
  const assertPreviewUser = uid => { if (uid !== PREVIEW_CALENDAR_UID) throw new Error("只能使用合成預覽資料"); };
  const publish = () => listeners.forEach(listener => listener(records.map(record => ({ ...record }))));
  return {
    subscribeCalendar(uid, listener) {
      assertPreviewUser(uid); listeners.add(listener);
      listener(records.map(record => ({ ...record })));
      return () => listeners.delete(listener);
    },
    async saveCalendarSchedules(uid, inputs) {
      assertPreviewUser(uid);
      if (!Array.isArray(inputs) || !inputs.length || inputs.length > 62 || new Set(inputs.map(input => input.date)).size !== inputs.length) throw new Error("請選擇不同日期");
      const validated = inputs.map(input => createSchedule(input, { uid }));
      const added = validated.map(record => ({ ...record, id: `preview-calendar-${++sequence}` }));
      records = [...records, ...added]; publish();
      return added.map(record => record.id);
    },
    async saveCalendarSchedule(uid, input, id) {
      assertPreviewUser(uid);
      const existing = records.find(record => record.id === id && record.kind === "schedule");
      if (id && !existing) throw new Error("排程已移除");
      const record = { ...createSchedule(input, { uid, existing }), id: id || `preview-calendar-${++sequence}` };
      records = [...records.filter(previous => previous.id !== record.id), record]; publish();
      return record.id;
    },
    async deleteCalendarSchedule(uid, id) {
      assertPreviewUser(uid);
      records = records.filter(record => record.id !== id); publish();
    },
    async applyCalendarLeaveChanges(uid, { addDates, remove }) {
      assertPreviewUser(uid);
      if (simulatedFailure) {
        simulatedFailure = false;
        throw Object.assign(new Error('Synthetic local network interruption'), { code: 'unavailable' });
      }
      const added = addDates.map(date => fixture(date, 'leave', '休假'));
      for (const target of remove) {
        const existing = records.find(record => record.id === target.id);
        if (existing && (existing.userId !== uid || existing.type !== 'leave' || existing.date !== target.date)) throw new Error('休假已變更');
      }
      records = [...records.filter(record => !remove.some(target => target.id === record.id)), ...added];
      if (leaveStoragePreview) setTimeout(publish, 1500);
      else publish();
      return { addedIds: added.map(record => record.id), removedIds: remove.map(record => record.id) };
    },
    async saveLegacyMemo(uid, date, text) {
      assertPreviewUser(uid);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || typeof text !== "string" || text.length > 10000) throw new Error("備忘格式無效");
      const id = `preview-memo-${date}`;
      records = [...records.filter(record => record.id !== id), { id, userId: uid, date, text: text.trim() }]; publish();
    },
  };
}

function ExampleThread({ tab, centered, mobile, onNotice, draft, setDraft, extraMessages, setExtraMessages }) {
  const selfNotes = tab === 'private:self';
  const scrollerRef = useRef(null);
  const label = TAB_META[tab]?.label || "公共大廳";
  useEffect(() => {
    if (extraMessages.length && scrollerRef.current) scrollerRef.current.scrollTop = scrollerRef.current.scrollHeight;
  }, [extraMessages.length]);
  const send = event => {
    event?.preventDefault();
    if (!draft.trim()) return;
    setExtraMessages(previous => [...previous, { id: `local-${previous.length}`, own: true, text: draft.trim() }]);
    setDraft("");
  };
  const shownMessages = selfNotes ? [
    { id: 'note-1', own: true, text: '這是本機合成的自己筆記。\n不會有自動回覆，也不會上傳正式資料。' },
    { id: 'note-2', own: true, text: '明天的練習\n1. 複習英文單字\n2. 整理工作待辦\n3. 記下今天的想法' },
    ...extraMessages,
  ] : [...messages, ...extraMessages];
  return <ChatThreadSurface centered={centered} mobile={mobile} conversationKey={tab} selfNotes={selfNotes}>
    {!mobile && <div className="cr-chat-header" style={{ height: 56, display: "flex", alignItems: "center", gap: 12, padding: "0 20px", flexShrink: 0 }}>
      <img className="wp-thread-avatar" src="/evon-avatar.png" width={32} height={32} alt="合成好友頭像" />
      <div><strong>{tab === "conversations" ? "# 公共大廳" : label}</strong><div style={{ fontSize: 12, color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{selfNotes ? '自己的合成筆記' : tab === "conversations" ? "大家都可以看到這裡的訊息" : "合成好友・純文字狀態"}</div></div>
    </div>}
    <div ref={scrollerRef} className="cr-chat-panel" data-conversation={tab} style={{ flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", padding: "20px 24px" }}>
      <div className="cr-message-column" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="cr-chat-date">今天</div>
        {shownMessages.map(message => <div key={message.id} style={{ display: "flex", gap: 8, alignItems: "flex-end", justifyContent: message.own ? "flex-end" : "flex-start", minWidth: 0 }}>
          {!message.own && <img className="wp-thread-avatar" src="/evon-avatar.png" width={32} height={32} alt="合成好友頭像" />}
          <div style={{ minWidth: 0, maxWidth: "min(85%, 680px)" }}>
            {!message.own && <div style={{ marginBottom: 4, fontSize: 12, color: "var(--text-muted)" }}>{label === "公共大廳" ? "合成好友" : label}</div>}
            <div className="cr-message-body" data-message-direction={message.own ? "outgoing" : "incoming"} style={{ padding: "12px 16px", background: "#fff", color: "#222", border: "1px solid #e7e7e7", borderRadius: 16, lineHeight: 1.6, overflowWrap: "anywhere", minWidth: 0 }}>
              <span style={{ whiteSpace: selfNotes ? 'pre-wrap' : undefined }}>{message.text}</span>
              <span className="cr-message-timestamp" style={{ display: "flex", justifyContent: 'flex-end', alignItems: 'center', gap: 5, marginTop: 3, textAlign: "right", fontSize: 11, color: "var(--text-muted)", whiteSpace: "nowrap" }}>下午 02:{String(Number(message.id) % 60 || 0).padStart(2, "0")}{selfNotes && <SelfNoteSaveStatus state="saved" />}</span>
            </div>
          </div>
        </div>)}
      </div>
    </div>
    {selfNotes ? <div className="cr-input-bar" style={{ padding: '12px 16px', boxSizing: 'border-box' }}>
      <div><SelfNotesComposer value={draft} onChange={setDraft} onSend={send}
        actions={<button type="button" className="wp-action" aria-label="筆記附件（本機預覽）" onClick={() => onNotice('本機合成預覽不會上傳附件')}><Plus size={24} aria-hidden="true" /></button>} /></div>
    </div> : <form className="cr-input-bar" onSubmit={send} style={{ padding: "12px 16px", boxSizing: "border-box", flexShrink: 0 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8, minWidth: 0, height: 'var(--inputbar-field-h, auto)' }}>
        <button type="button" className="wp-action" aria-label="新增附件（本機預覽）" onClick={() => onNotice("本機預覽：附件不會上傳，可先試用文字傳送")}><Plus size={24} aria-hidden="true" /></button>
        <input type="text" aria-label={`傳送訊息給${label}`} placeholder={`傳送訊息給 ${label}...`} value={draft} onChange={event => setDraft(event.target.value)} style={{ flex: 1, minWidth: 0, height: 'var(--inputbar-field-h, auto)', padding: "9px 14px", boxSizing: "border-box", border: "1px solid var(--border)", borderRadius: 16, color: "var(--text)", background: "var(--inputfield-bg, var(--panel))", fontSize: 16 }} />
        <button type="submit" className="wp-send sb" aria-label="傳送訊息" disabled={!draft.trim()}
          style={{ background: draft.trim() ? 'var(--sendbtn-bg, var(--accent))' : 'var(--panel)', color: draft.trim() ? 'var(--accent-text)' : 'var(--text-dim)',
            width: 'var(--sendbtn-width, auto)', height: 'var(--sendbtn-height, auto)', padding: '9px 16px', fontSize: 14, whiteSpace: 'nowrap' }}>傳送</button>
      </div>
    </form>}
  </ChatThreadSurface>;
}

function ExampleFeed() {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState("latest");
  const [notice, setNotice] = useState("");
  const posts = Array.from({ length: 12 }, (_, index) => ({ id: index, title: `預覽好友 ${index + 1}`, text: "每天記錄一點美好，讓生活多一點值得期待的事。這是用來檢查四格版面的合成貼文，不會讀取或修改正式資料。" })).filter(post => `${post.title}${post.text}`.includes(search));
  const shown = sort === "hot" ? [...posts].reverse() : posts;
  return <section className="wp-feed" aria-label="合成動態消息"><div className={feedStyles.content}>
    <FeedToolbar searchQuery={search} onSearchChange={setSearch} sortMode={sort} onSortChange={setSort} onCompose={() => setNotice("本機預覽：不會發佈或修改正式貼文")} />
    {notice && <p role="status" style={{ fontSize: 12, overflowWrap: "anywhere" }}>{notice}</p>}
    {shown.map(post => <article key={post.id}><strong>{post.title}</strong><p>{post.text}</p><small>剛剛 · ♡ 0</small></article>)}
  </div></section>;
}

export default function WorkspacePreview() {
  const shellRef = useRef(null);
  const [layout, setLayout] = useState("split");
  const [blocks, setBlocks] = useState(() => migrateWorkspaceBlocks(EXAMPLE_BLOCKS, "split", "A"));
  const [focused, setFocused] = useState("A");
  const [showTabs, setShowTabs] = useState(true);
  const [maximized, setMaximized] = useState(null);
  const [isMobile, setIsMobile] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [mobileTab, setMobileTab] = useState("conversations");
  const [threadDrafts, setThreadDrafts] = useState({});
  const [threadMessages, setThreadMessages] = useState({});
  const [dark, setDark] = useState(false);
  const [notice, setNotice] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [previewCalendarRepository] = useState(createPreviewCalendarRepository);
  useEffect(() => {
    const previous = document.documentElement.getAttribute("data-theme");
    const update = () => setIsMobile(window.innerWidth < 768);
    update(); window.addEventListener("resize", update);
    const query = new URLSearchParams(window.location.search);
    const next = normalizeWorkspaceLayout(query.get("layout"));
    const initialBlocks = migrateWorkspaceBlocks(EXAMPLE_BLOCKS, next, "A");
    if (query.get("calendar") === "1") {
      initialBlocks.A = { tabs: [...new Set([...initialBlocks.A.tabs, "calendar"])], active: "calendar" };
      setCalendarOpen(true);
    }
    if (query.get('notes') === '1') {
      initialBlocks.A = { tabs: [...new Set([...initialBlocks.A.tabs, 'private:self'])], active: 'private:self' };
      setMobileTab('private:self');
    } else if (query.get('chat') === 'one') {
      initialBlocks.A = { tabs: [...new Set([...initialBlocks.A.tabs, 'private:one'])], active: 'private:one' };
      setMobileTab('private:one');
    }
    setLayout(next); setBlocks(initialBlocks);
    const initialDark = query.get("theme") === "dark";
    setDark(initialDark);
    if (initialDark) document.documentElement.setAttribute("data-theme", "shadow-window"); else document.documentElement.removeAttribute("data-theme");
    // The real settings component may render saved-account controls. Those
    // are out of scope here: prevent authentication/profile actions while
    // preserving the real theme, world, checkbox and radio interactions.
    const blockAccountActions = event => {
      const button = event.target.closest?.(".profile-settings-menu button");
      if (!button || button.closest('[role="group"]')) return;
      const text = button.textContent.trim();
      if (/淺色預設|柔和珠光|幽影深窗|簡約四卡/.test(text)) return;
      event.preventDefault(); event.stopPropagation();
      setNotice("本機預覽：不操作真實帳號或個人資料");
    };
    document.addEventListener("click", blockAccountActions, true);
    return () => {
      window.removeEventListener("resize", update);
      document.removeEventListener("click", blockAccountActions, true);
      if (previous == null) document.documentElement.removeAttribute("data-theme"); else document.documentElement.setAttribute("data-theme", previous);
    };
  }, []);
  const changeLayout = value => {
    const next = normalizeWorkspaceLayout(value);
    setBlocks(previous => migrateWorkspaceBlocks(previous, next, focused));
    setLayout(next); setMaximized(null); setFocused("A");
  };
  const activateTab = (block, key) => {
    setCalendarOpen(key === "calendar");
    setBlocks(previous => ({ ...previous, [block]: { ...previous[block], active: key } }));
  };
  const closeTab = (block, key) => setBlocks(previous => {
    const tabs = previous[block].tabs.filter(tab => tab !== key);
    return { ...previous, [block]: { tabs, active: previous[block].active === key ? tabs[0] || null : previous[block].active } };
  });
  const openTab = key => {
    if (!TAB_META[key]) { setNotice("這個入口僅示範導覽寬度，不會開啟正式功能"); return; }
    setCalendarOpen(key === "calendar"); setDrawer(false);
    if (isMobile && key === "calendar") return;
    setMobileTab(key === "calendar" ? "conversations" : key);
    const target = chooseWorkspaceBlock(blocks, key, layout, focused);
    setBlocks(previous => ({ ...previous, [target]: { tabs: [...new Set([...previous[target].tabs, key])], active: key } }));
    setFocused(target);
  };
  const tabDrag = useTabDragController({
    onMoveTab: (key, from, to, before) => setBlocks(previous => {
      const tabs = previous[to].tabs.filter(tab => tab !== key);
      const at = before ? tabs.indexOf(before) : -1;
      tabs.splice(at < 0 ? tabs.length : at, 0, key);
      const fromTabs = previous[from].tabs.filter(tab => tab !== key);
      return { ...previous, [from]: { tabs: fromTabs, active: previous[from].active === key ? fromTabs[0] || null : previous[from].active }, [to]: { tabs, active: key } };
    }),
    onReorderTab: (block, key, before) => setBlocks(previous => {
      const tabs = previous[block].tabs.filter(tab => tab !== key); tabs.splice(Math.max(0, tabs.indexOf(before)), 0, key);
      return { ...previous, [block]: { ...previous[block], tabs } };
    }),
  });
  const settings = { keepWorkspaceTabs: showTabs, onKeepWorkspaceTabsChange: setShowTabs, workspaceLayout: layout, onWorkspaceLayoutChange: changeLayout };
  const toggleTheme = () => {
    const next = !dark; setDark(next);
    if (next) document.documentElement.setAttribute("data-theme", "shadow-window"); else document.documentElement.removeAttribute("data-theme");
  };
  const content = key => key === "feed" ? <ExampleFeed /> : key === "calendar" ? <section className="wp-calendar-panel" aria-label="合成排程預覽">
    <CalendarMemo uid={PREVIEW_CALENDAR_UID} repository={previewCalendarRepository} />
  </section> : <ExampleThread key={key} tab={key} centered={layout === "single" || Boolean(maximized)} mobile={isMobile} onNotice={setNotice}
    draft={threadDrafts[key] || ''} setDraft={value => setThreadDrafts(previous => ({ ...previous, [key]: value }))}
    extraMessages={threadMessages[key] || []} setExtraMessages={update => setThreadMessages(previous => ({ ...previous, [key]: typeof update === 'function' ? update(previous[key] || []) : update }))} />;
  const visible = visibleWorkspaceBlocks(layout);
  const mobileConversationVisible = isMobile && (mobileTab === "conversations" || mobileTab.startsWith("private:"));
  return <>
    <Head><title>EVONCHAT · 版面預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <div className="workspace-preview-root">
      <div className="wp-controls" aria-label="本機版面預覽控制">
        <button className="wp-mobile-menu" aria-label="顯示左側功能頁" onClick={() => setDrawer(true)}><Menu size={20} aria-hidden="true" /></button>
        <span>本機合成預覽 · 筆記僅存於記憶體</span>
        <select aria-label="預覽版面" value={layout} onChange={event => changeLayout(event.target.value)}><option value="single">一個方塊</option><option value="split">左右兩個</option><option value="quad">四個方塊</option></select>
        <label><input type="checkbox" checked={showTabs} onChange={event => setShowTabs(event.target.checked)} />保留分頁</label>
        <button type="button" aria-pressed={calendarOpen} onClick={() => openTab(calendarOpen ? "conversations" : "calendar")}>{calendarOpen ? "聊天預覽" : "排程預覽"}</button>
        <button onClick={toggleTheme}>{dark ? "淺色" : "深色"}</button>
        <button onClick={() => { setBlocks(migrateWorkspaceBlocks(EXAMPLE_BLOCKS, layout, "A")); setMaximized(null); }}>重載範例</button>
        <div className="wp-mobile-settings"><ThemeToggle {...settings} mode="inline" /></div>
      </div>
      <div ref={shellRef} className="cr-shell wp-shell" data-mobile-conversation={mobileConversationVisible ? "true" : undefined} onClickCapture={event => {
        if (!event.target.closest?.('.cr-tabbar a[href="/feed"]')) return;
        event.preventDefault(); event.stopPropagation(); openTab("feed");
      }}>
        {isMobile && mobileTab !== "feed" && <header className="cr-mobile-topbar">
          <button type="button" className="wp-mobile-header-button" aria-label="返回列表" onClick={() => setDrawer(true)}><ChevronLeft size={24} aria-hidden="true" /></button>
          <img className="wp-thread-avatar" src="/evon-avatar.png" width={38} height={38} alt="合成好友頭像" />
          <div className="wp-mobile-identity"><strong>{TAB_META[mobileTab]?.label || "公共大廳"}</strong><span>{mobileTab === 'private:self' ? '自己的合成筆記' : '合成好友・今天也要開心'}</span></div>
          <button type="button" className="wp-mobile-header-button" aria-label="顯示左側功能頁" onClick={() => setDrawer(true)}><Menu size={22} aria-hidden="true" /></button>
        </header>}
        {drawer && <button className="wp-backdrop" aria-label="關閉左側功能頁" onClick={() => setDrawer(false)} />}
        <aside className={`cr-sidebar wp-sidebar${drawer ? " drawer-open" : ""}`} aria-label="聊天導覽">
          <div className="wp-profile"><img className="wp-avatar" src="/evon-avatar.png" width={42} height={42} alt="預覽用戶頭像" /><div><strong>預覽用戶</strong><small>純文字用戶狀態</small></div><ThemeToggle {...settings} mode="inline" /><button className="wp-drawer-close" aria-label="關閉功能頁" onClick={() => setDrawer(false)}>×</button></div>
          <div className="cr-sidebar-scroll" style={{ flex: 1, minHeight: 0, overflowY: "auto" }}>
            <div className="wp-search"><input placeholder="搜尋好友…" aria-label="搜尋好友（預覽）" /><button className="wp-action" onClick={() => setNotice("本機合成好友，不會新增真實資料")}>＋</button></div>
            {NAV_ITEMS.map(([key, icon, label, sublabel, iconBg]) => <div key={key} style={{ padding: "4px 4px 0 10px" }}><NavItem icon={icon} iconBg={iconBg} label={label} sublabel={sublabel} active={visible.some(block => blocks[block].active === key)} onClick={() => openTab(key)} mobileTouch={isMobile} /></div>)}
            {Array.from({ length: 8 }, (_, index) => <div key={index} style={{ padding: "4px 4px 0 10px" }}><NavItem icon="📖" iconBg="#075985" label={`語言學習 ${index + 1}`} sublabel="測試側欄捲動及右側間距" onClick={() => setNotice("本機合成功能入口")} /></div>)}
          </div>
        </aside>
        <main className="cr-main wp-main" style={{ gridTemplateColumns: isMobile || layout === "single" || maximized ? "minmax(0, 1fr)" : "repeat(2, minmax(0, 1fr))", gridTemplateRows: !isMobile && layout === "quad" && !maximized ? "repeat(2, minmax(0, 1fr))" : "minmax(0, 1fr)" }}>
          {isMobile ? content(mobileTab) : visible.map(block => <WorkspaceBlock key={block} block={block} showTabs={showTabs} maximized={maximized === block} hidden={Boolean(maximized && maximized !== block)} active={blocks[block].active} onFocusBlock={() => setFocused(block)} tabBar={<TabBar block={block} tabs={blocks[block].tabs} active={blocks[block].active} meta={TAB_META} onActivate={activateTab} onClose={closeTab} onDoubleClickTab={() => setMaximized(previous => previous === block ? null : block)} controller={tabDrag} />}>
            {blocks[block].tabs.length ? blocks[block].tabs.map(key => <div key={key} style={{ display: blocks[block].active === key ? "flex" : "none", flexDirection: "column", flex: 1, minWidth: 0, minHeight: 0 }}>{content(key)}</div>) : <div className="wp-empty">從側欄開啟對話或功能，或把分頁拖到這裡</div>}
          </WorkspaceBlock>)}
        </main>
        <aside className="wp-members" aria-label="合成成員清單"><NavItem icon="💬" iconBg="#8b5cf6" label="# 公共大廳" sublabel="和大家聊天吧" onClick={() => openTab("conversations")} /><h3>群組 2</h3><NavItem icon="👥" iconBg="#0891b2" label="預覽群組一" sublabel="3 人" onClick={() => openTab("conversations")} /><NavItem icon="👥" iconBg="#6b7280" label="預覽群組二" sublabel="5 人" onClick={() => openTab("conversations")} /><h3>好友 2</h3>{["one", "two"].map((id, index) => <NavItem key={id} icon="🙂" iconBg="#78c6ca" label={`預覽好友${index === 0 ? "一" : "二"}`} sublabel="今天也要開心" onClick={() => openTab(`private:${id}`)} />)}</aside>
        {isMobile && !mobileConversationVisible && <ChatMobileTabBar overlayRootRef={shellRef} activeTab={mobileTab === "feed" ? "feed" : "home"}
          onSelectHome={() => openTab("conversations")}
          onSelectAi={() => setNotice("本機預覽：AI 助手未連線，可繼續試用合成聊天")}
          onOpenProfile={() => setNotice("本機預覽：個人頁面不會讀取或修改真實帳號")} />}
      </div>
      {notice && <output className="wp-notice" onClick={() => setNotice("")}>{notice}　×</output>}
      {isMobile && <CalendarMobileOverlay open={calendarOpen} onClose={() => setCalendarOpen(false)} unifiedHeader>
        {calendarOpen && <CalendarMemo uid={PREVIEW_CALENDAR_UID} repository={previewCalendarRepository} onClose={() => setCalendarOpen(false)} />}
      </CalendarMobileOverlay>}
      <TabDragGhost controller={tabDrag} />
    </div>
    <style jsx global>{`
      .workspace-preview-root { height:100dvh; display:flex; flex-direction:column; min-width:0; background:var(--shell-bg); color:var(--text); font-family:var(--font-body); overflow:hidden; }
      .workspace-preview-root * { box-sizing:border-box; }
      .wp-controls { display:flex; gap:8px; align-items:center; flex-wrap:wrap; padding:8px 12px; flex-shrink:0; font-size:12px; min-width:0; background:var(--panel); }
      .wp-controls select,.wp-controls > button { border:1px solid var(--border); border-radius:8px; background:var(--panel-alt); color:var(--text); padding:6px 10px; min-height:32px; max-width:100%; }
      .wp-controls label { display:flex; gap:5px; align-items:center; }
      .wp-shell { position:relative; display:flex; flex:1; min-height:0; min-width:0; gap:var(--panel-gap,12px); padding:12px; background:var(--shell-bg); }
      .wp-sidebar { width:var(--sidebar-w-override,236px); flex-shrink:0; display:flex; flex-direction:column; min-height:0; overflow:hidden; }
      .wp-sidebar,.wp-members { background:var(--panel-alt); border:var(--col-border); border-radius:var(--col-radius); box-shadow:var(--col-shadow); }
      .wp-profile { display:flex; gap:10px; align-items:center; padding:14px; border-bottom:1px solid var(--border-soft); }
      .wp-profile > div { flex:1; min-width:0; overflow:hidden; }
      .wp-profile strong,.wp-profile small { display:block; white-space:nowrap; text-overflow:ellipsis; overflow:hidden; }
      .wp-profile small { font-size:11px; color:var(--text-muted); margin-top:3px; }
      .wp-avatar { height:42px; width:42px; flex-shrink:0; display:grid; place-items:center; border-radius:50%; background:#78c6ca; font-size:24px; }
      .wp-thread-avatar { flex-shrink:0; border-radius:50%; object-fit:cover; }
      .wp-search { display:flex; gap:8px; padding:10px 12px 6px; }
      .wp-search input { flex:1; min-width:0; background:var(--inputfield-bg,var(--panel)); border:1px solid var(--border); border-radius:12px; color:var(--text); padding:0 12px; }
      .wp-main { flex:1; min-width:0; min-height:0; display:grid; gap:var(--panel-gap,12px); }
      .wp-main > * { min-width:0; min-height:0; }
      .wp-members { width:var(--cal-w-override,252px); flex-shrink:0; padding:12px; overflow:auto; }
      .wp-members h3 { margin:20px 0 8px; font-size:12px; color:var(--text-muted); }
      .wp-action { flex-shrink:0; width:44px; height:44px; padding:0; border:1px solid var(--border); border-radius:12px; background:var(--panel-alt); color:var(--text-muted); font-size:24px; cursor:pointer; display:grid; place-items:center; }
      .wp-send { flex-shrink:0; height:44px; min-width:44px; padding:0 12px; border:none; border-radius:50%; background:var(--accent); color:white; font-weight:600; cursor:pointer; display:grid; place-items:center; }
      .wp-send:disabled { opacity:.45; cursor:default; }
      .workspace-preview-root .cr-input-bar { min-height:var(--inputbar-height,auto); }
      .wp-empty { flex:1; display:grid; place-items:center; padding:24px; color:var(--text-muted); font-size:13px; text-align:center; }
      .wp-feed { flex:1; min-width:0; min-height:0; overflow:auto; }
      .wp-feed h2 { margin:0 0 16px; font-size:20px; }
      .wp-feed article { border:1px solid var(--border); background:var(--panel); border-radius:14px; padding:16px; margin-bottom:12px; overflow-wrap:anywhere; }
      .wp-feed p { line-height:1.6; margin:12px 0; }
      .wp-feed small { color:var(--text-muted); }
      .wp-calendar-panel { flex:1; min-width:0; min-height:0; overflow:auto; background:#fff; padding:12px; }
      .workspace-preview-root .cr-blocktabs { display:flex; align-items:center; overflow-x:auto; flex-shrink:0; gap:8px; padding:10px 10px 9px; scrollbar-width:thin; background:linear-gradient(180deg,var(--panel),var(--panel-alt)); box-shadow:inset 0 -1px 0 var(--border-soft); }
      .workspace-preview-root .cr-blocktabs.drop-target { background:var(--accent-subtle); }
      .workspace-preview-root .cr-blocktab { position:relative; display:flex; align-items:center; gap:6px; flex:0 1 168px; min-width:100px; padding:8px 14px; white-space:nowrap; overflow:hidden; cursor:pointer; border:1px solid var(--border-soft); background:var(--panel-alt); border-radius:var(--radius-lg,14px); color:var(--text-muted); font-size:12px; box-shadow:var(--card-shadow); }
      .workspace-preview-root .cr-blocktab.act { background:var(--accent-active); color:var(--text); font-weight:600; border-color:var(--accent-border,transparent); }
      .workspace-preview-root .cr-blocktab.act::after { content:""; position:absolute; left:14px; right:14px; bottom:0; height:2px; background:linear-gradient(90deg,var(--accent),var(--accent-2)); }
      .workspace-preview-root .cr-blocktab-icon,.workspace-preview-root .cr-blocktab-close { flex-shrink:0; }
      .workspace-preview-root .cr-blocktab-label { flex:1; min-width:0; text-overflow:ellipsis; overflow:hidden; }
      .workspace-preview-root .cr-blocktab-close { height:16px; width:16px; display:grid; place-items:center; color:var(--text-faint); }
      .workspace-preview-root .cr-blocktabs-empty { color:var(--text-muted); font-size:12px; padding:8px 12px; }
      .workspace-preview-root ::-webkit-scrollbar { width:4px; height:4px; }
      .workspace-preview-root ::-webkit-scrollbar-thumb { background:var(--border); border-radius:4px; }
      .wp-notice { position:fixed; bottom:16px; left:50%; transform:translateX(-50%); max-width:calc(100vw - 24px); padding:12px 16px; border-radius:14px; border:1px solid var(--border); background:var(--panel); z-index:600; cursor:pointer; font-size:13px; }
      .wp-mobile-menu,.wp-mobile-settings,.wp-drawer-close,.wp-shell > .cr-mobile-topbar { display:none; }
      @media (max-width:767px) {
        .wp-controls { padding:8px; gap:6px; }
        .wp-controls > span,.wp-controls > button:last-of-type { display:none; }
        .wp-controls select { min-width:0; width:105px; }
        .wp-controls select,.wp-controls > button { min-height:36px; padding:4px 8px; }
        .wp-mobile-menu,.wp-mobile-settings { display:grid; place-items:center; }
        .wp-shell { padding:0; gap:0; flex-direction:column; }
        .wp-shell > .cr-mobile-topbar { position:relative; z-index:5; display:flex; align-items:center; flex-shrink:0; gap:8px; min-height:calc(60px + env(safe-area-inset-top)); padding:calc(env(safe-area-inset-top) + 8px) 12px 8px; background:var(--panel); border-bottom:1px solid var(--border); backdrop-filter:blur(18px) saturate(135%); -webkit-backdrop-filter:blur(18px) saturate(135%); }
        .wp-mobile-header-button { display:flex; align-items:center; justify-content:center; flex:0 0 44px; width:44px; height:44px; padding:0; border:0; background:transparent; color:var(--text); cursor:pointer; }
        .wp-mobile-header-button:focus-visible { outline:2px solid var(--accent); outline-offset:2px; }
        .wp-mobile-identity { display:flex; flex:1; min-width:0; flex-direction:column; gap:2px; }
        .wp-mobile-identity strong,.wp-mobile-identity span { min-width:0; overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
        .wp-mobile-identity strong { color:var(--text); font-size:17px; }
        .wp-mobile-identity span { color:var(--text-muted); font-size:12px; }
        .wp-sidebar { position:fixed; top:0; bottom:0; left:0; width:min(280px,85vw); height:100dvh; z-index:501; transform:translateX(-110%); border-radius:0; transition:transform .15s; }
        .wp-sidebar.drawer-open { transform:translateX(0); }
        .wp-backdrop { position:fixed; inset:0; z-index:500; background:#0008; border:0; }
        .wp-drawer-close { display:block; flex-shrink:0; background:none; border:0; color:var(--text); font-size:24px; width:32px; height:44px; }
        .wp-members { display:none; }
        .wp-main { display:flex; flex-direction:column; width:100%; gap:0; }
        .wp-notice { bottom:80px; }
      }
    `}</style>
  </>;
}

export function getServerSideProps() {
  return process.env.NODE_ENV === "development" ? { props: {} } : { notFound: true };
}
