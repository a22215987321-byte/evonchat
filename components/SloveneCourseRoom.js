import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { doc, getDoc, setDoc, deleteField } from "firebase/firestore";
import lessons from "../data/slovene/lessons.json";
import vocabulary from "../data/slovene/vocabulary.json";
import dialogues from "../data/slovene/dialogues.json";
import exercises from "../data/slovene/exercises.json";

// 斯洛維尼亞語 A0–A1 課程（資料來源與核對紀錄見 data/slovene/sources.json）。
// 進度存在 Firestore users/{uid}.sloveneCourse（跨裝置、長期保存），
// 另外在 IndexedDB 留一份快照當離線／訪客備援——不只靠 localStorage。

const SLOW_TTS_RATE = 0.72; // 固定慢速，不提供倍速調整
const LETTERS = ["A", "B", "C", "Č", "D", "E", "F", "G", "H", "I", "J", "K", "L", "M", "N", "O", "P", "R", "S", "Š", "T", "U", "V", "Z", "Ž"];
const BOX_INTERVALS_DAYS = [1, 3, 7, 14, 30];
const EMPTY_PROGRESS = { learned: {}, favorites: {}, mistakes: {}, srs: {} };
const TABS = [
  ["pron", "發音"],
  ["vocab", "詞彙"],
  ["phr", "日常句"],
  ["gram", "文法"],
  ["dlg", "對話"],
  ["ex", "練習"],
  ["rev", "復盤"],
];

/* ---------- 文字工具 ---------- */
// 去掉字典重音／聲調符號，但保留 č š ž 的倒勾（U+030C）
function toPlainSlovene(text) {
  return String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300\u0301\u0302\u0304\u0306\u030F\u0311\u0323]/g, "")
    .normalize("NFC")
    .trim();
}
function normalizeForSearch(text) {
  return String(text ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
}
function hasCjk(str) {
  return /[\u3400-\u9fff]/.test(String(str ?? ""));
}
function splitGloss(opt) {
  const m = String(opt).match(/^(.+?)（(.+?)）$/);
  return m ? [m[1], m[2]] : [String(opt), ""];
}
function exerciseSloveneRef(ex) {
  if (!ex) return "";
  if (ex.type === "listen") return ex.audioText || "";
  if (ex.type === "reorder") return ex.answer || "";
  if (ex.type === "fill" && ex.sentenceTemplate) return ex.sentenceTemplate.replace("___", ex.answer);
  if (ex.type === "mcq" && ex.answer && !hasCjk(ex.answer)) return ex.answer;
  return "";
}
function plainAnswer(ex) {
  return ex.type === "listen" ? splitGloss(ex.answer)[0] : ex.answer;
}
function dueLabel(dueAt) {
  const diff = Number(dueAt || 0) - Date.now();
  if (diff <= 0) return "現在到期";
  const mins = Math.round(diff / 60000);
  if (mins < 60) return `${mins} 分鐘後`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} 小時後`;
  return `${Math.round(hours / 24)} 天後`;
}

/* ---------- IndexedDB 快照 ---------- */
const IDB_NAME = "evonchat_slovene_course";
const IDB_STORE = "snapshots";
function openIdb() {
  return new Promise((resolve) => {
    if (typeof indexedDB === "undefined") return resolve(null);
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => {
      if (!req.result.objectStoreNames.contains(IDB_STORE)) req.result.createObjectStore(IDB_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}
async function idbGet(key) {
  const db = await openIdb();
  if (!db) return null;
  return new Promise((resolve) => {
    const r = db.transaction(IDB_STORE, "readonly").objectStore(IDB_STORE).get(key);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = () => resolve(null);
  });
}
async function idbPut(key, value) {
  const db = await openIdb();
  if (!db) return;
  await new Promise((resolve) => {
    const tx = db.transaction(IDB_STORE, "readwrite");
    tx.objectStore(IDB_STORE).put(value, key);
    tx.oncomplete = resolve;
    tx.onerror = resolve;
  });
}
function hasAnyProgress(p) {
  return Boolean(p && ["learned", "favorites", "mistakes", "srs"].some((k) => p[k] && Object.keys(p[k]).length));
}

/* ---------- 朗讀與複製 ---------- */
function pickSloveneVoice() {
  if (typeof window === "undefined" || !window.speechSynthesis) return null;
  const voices = window.speechSynthesis.getVoices() || [];
  return voices.find((v) => (v.lang || "").toLowerCase() === "sl-si") || voices.find((v) => (v.lang || "").toLowerCase().startsWith("sl")) || null;
}

const CSS = `
.slv-root{flex:1;height:100%;min-height:0;min-width:0;display:flex;flex-direction:column;background:var(--bg,#f5f7f9);color:var(--text,#18222d);overflow:hidden;font-size:14px;line-height:1.5}
.slv-top{flex-shrink:0;display:flex;align-items:center;gap:6px;padding:8px 10px;border-bottom:1px solid var(--border,#dce3ea);background:var(--panel,#fff)}
.slv-search{flex:1;min-width:0;height:34px;padding:0 12px;border-radius:999px;border:1px solid var(--border,#dce3ea);background:var(--bg,#fff);color:var(--text,#18222d);font-size:13px;outline:none}
.slv-search:focus{border-color:#2b7a9b}
.slv-scroll{flex:1;min-height:0;overflow-y:auto;overflow-x:hidden}
.slv-inner{max-width:640px;margin:0 auto;padding:10px 10px 16px}
.slv-nav{flex-shrink:0;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:3px;padding:5px 6px calc(5px + env(safe-area-inset-bottom,0px));border-top:1px solid var(--border,#dce3ea);background:var(--panel,#fff)}
.slv-navbtn{min-height:38px;border-radius:10px;border:1px solid transparent;background:transparent;color:var(--text-muted,#5b6978);font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;padding:2px;touch-action:manipulation}
.slv-navbtn.on{background:rgba(43,122,155,.14);border-color:rgba(43,122,155,.35);color:#2b7a9b}
.slv-acc{background:var(--panel,#fff);border:1px solid var(--border,#dce3ea);border-radius:12px;margin-bottom:8px;overflow:hidden}
.slv-sum{list-style:none;display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:42px;padding:8px 12px;cursor:pointer;user-select:none;font-weight:600;font-size:14px;touch-action:manipulation}
.slv-sum::-webkit-details-marker{display:none}
.slv-chev{font-size:10px;color:var(--text-muted,#5b6978);transition:transform .15s;flex-shrink:0}
.slv-acc[open]>.slv-sum{border-bottom:1px solid var(--border,#dce3ea)}
.slv-acc[open]>.slv-sum .slv-chev{transform:rotate(90deg)}
.slv-body{padding:10px 12px;display:flex;flex-direction:column;gap:9px}
.slv-tw{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}
.slv-tag{display:inline-flex;align-items:center;padding:1px 8px;border-radius:999px;font-size:11px;font-weight:500;background:rgba(127,127,127,.12);color:var(--text-muted,#5b6978);white-space:nowrap}
.slv-tag.warn{background:rgba(217,119,6,.14);color:#b45309}
.slv-tag.box{background:rgba(43,122,155,.14);color:#2b7a9b}
.slv-btn{display:inline-flex;align-items:center;justify-content:center;gap:3px;min-height:30px;padding:3px 10px;border-radius:999px;border:1px solid var(--border,#dce3ea);background:var(--panel,#fff);color:var(--text,#18222d);font-size:12px;font-weight:500;line-height:1.1;cursor:pointer;white-space:nowrap;touch-action:manipulation}
.slv-btn:active{transform:scale(.97)}
.slv-btn.tts{background:rgba(43,122,155,.12);border-color:rgba(43,122,155,.3);color:#2b7a9b}
.slv-btn.tts.speaking{background:#2b7a9b;color:#fff}
.slv-btn.ok{background:rgba(22,163,74,.12);border-color:rgba(22,163,74,.35);color:#15803d}
.slv-btn.fav{background:rgba(217,119,6,.12);border-color:rgba(217,119,6,.35);color:#b45309}
.slv-btn.danger{color:#dc2626;border-color:rgba(220,38,38,.3)}
.slv-btn.sel{border-color:#2b7a9b;background:rgba(43,122,155,.14);color:#2b7a9b;font-weight:600}
.slv-letters{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px}
.slv-letter{min-width:30px;min-height:30px;padding:2px 7px;font-weight:600}
.slv-letter.on{background:#2b7a9b;border-color:#2b7a9b;color:#fff}
.slv-list{margin:0;padding-left:18px;display:flex;flex-direction:column;gap:5px;font-size:13.5px}
.slv-card{border:1px solid var(--border,#dce3ea);border-radius:10px;padding:9px 10px;background:var(--bg,#fcfdfe);display:flex;flex-direction:column;gap:6px}
.slv-head{display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap}
.slv-word{font-size:16px;font-weight:700}
.slv-ipa{font-family:"Segoe UI","Lucida Sans Unicode",sans-serif;font-size:12.5px;color:var(--text-muted,#5b6978)}
.slv-copy{cursor:pointer;border-radius:4px}
.slv-copy:active{background:rgba(43,122,155,.14)}
.slv-row{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.slv-zh{font-size:14px;font-weight:600}
.slv-note{font-size:13px;color:var(--text-muted,#5b6978)}
.slv-ex{border-top:1px dashed var(--border,#dce3ea);padding-top:6px;display:flex;flex-direction:column;gap:4px}
.slv-line{display:flex;align-items:center;justify-content:space-between;gap:6px}
.slv-sent{font-size:14.5px;font-weight:600;word-break:break-word}
.slv-img{border:1px dashed var(--border,#c5d0dc);border-radius:8px;color:var(--text-muted,#5b6978);font-size:11.5px;min-height:42px;display:flex;align-items:center;justify-content:center}
.slv-dl{border-bottom:1px solid var(--border,#edf1f5);padding-bottom:7px;display:flex;flex-direction:column;gap:3px}
.slv-dl:last-child{border-bottom:none;padding-bottom:0}
.slv-spk{font-size:11.5px;font-weight:700;color:#2b7a9b;margin-right:4px}
.slv-q{font-size:14px;font-weight:600}
.slv-tpl{font-size:14.5px;font-weight:600;color:#2b7a9b;background:rgba(127,127,127,.08);padding:6px 10px;border-radius:8px}
.slv-opts{display:flex;flex-wrap:wrap;gap:6px}
.slv-opt{min-height:34px;padding:5px 12px;font-size:13px;text-align:left;white-space:normal}
.slv-optzh{font-size:12px;color:var(--text-muted,#5b6978);margin-left:6px}
.slv-zone{min-height:38px;padding:6px;border:1px dashed var(--border,#dce3ea);border-radius:8px;display:flex;flex-wrap:wrap;gap:5px;align-items:center}
.slv-fb{font-size:13px;padding:7px 9px;border-radius:8px;display:flex;flex-direction:column;gap:3px}
.slv-fb.ok{background:rgba(22,163,74,.12);color:#15803d}
.slv-fb.err{background:rgba(220,38,38,.1);color:#dc2626}
.slv-empty{font-size:13px;color:var(--text-muted,#5b6978);padding:4px 2px}
.slv-toast{position:absolute;left:50%;bottom:64px;transform:translateX(-50%);z-index:5;background:rgba(24,34,45,.92);color:#fff;font-size:12.5px;padding:6px 14px;border-radius:999px;pointer-events:none;white-space:nowrap}
`;

/* ---------- 小元件 ---------- */
function Acc({ id, title, tag, warn, openSet, onToggle, forceOpen, children }) {
  const open = forceOpen || openSet.has(id);
  return (
    <details className="slv-acc" data-group-id={id} open={open}
      onToggle={(e) => { if (!forceOpen) onToggle(id, e.currentTarget.open); }}>
      <summary className="slv-sum">
        <span className="slv-tw">
          <span>{title}</span>
          {tag != null && tag !== "" && <span className={`slv-tag${warn ? " warn" : ""}`}>{tag}</span>}
        </span>
        <span className="slv-chev">▶</span>
      </summary>
      {open && <div className="slv-body">{children}</div>}
    </details>
  );
}

function ImgSlot({ src, alt }) {
  if (src) return <img src={src} alt={alt} loading="lazy" style={{ width: "100%", maxHeight: 180, objectFit: "cover", borderRadius: 8 }} />;
  return <div className="slv-img" aria-label="圖片待補">圖片待補</div>;
}

export default function SloveneCourseRoom({ user, db, onNav }) {
  const uid = user?.uid || null;
  const idbKey = `progress_${uid || "guest"}`;
  const [progress, setProgress] = useState(EMPTY_PROGRESS);
  const progressRef = useRef(EMPTY_PROGRESS);
  const [tab, setTab] = useState("pron");
  const [query, setQuery] = useState("");
  const [letter, setLetter] = useState("ALL");
  const [openSets, setOpenSets] = useState({});
  const [feedback, setFeedback] = useState({});
  const [drafts, setDrafts] = useState({});
  const [revealed, setRevealed] = useState({});
  const [speakingKey, setSpeakingKey] = useState(null);
  const [toast, setToast] = useState("");
  const toastTimer = useRef(null);
  const lastTap = useRef({ t: 0, el: null });
  const scrollRef = useRef(null);

  const exById = useMemo(() => new Map(exercises.map((e) => [e.id, e])), []);

  /* ----- 載入進度：Firestore 為主，IndexedDB 為備援 ----- */
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cached = await idbGet(idbKey);
      let remote = null;
      if (uid && db) {
        try {
          const snap = await getDoc(doc(db, "users", uid));
          remote = snap.exists() ? snap.data()?.sloveneCourse || null : null;
        } catch (_) { remote = null; }
      }
      let next = { ...EMPTY_PROGRESS, ...(remote || {}) };
      if (!hasAnyProgress(remote) && hasAnyProgress(cached)) {
        next = { ...EMPTY_PROGRESS, ...cached };
        if (uid && db) {
          try { await setDoc(doc(db, "users", uid), { sloveneCourse: next }, { merge: true }); } catch (_) {}
        }
      }
      if (cancelled) return;
      progressRef.current = next;
      setProgress(next);
      idbPut(idbKey, next);
    })();
    return () => { cancelled = true; };
  }, [uid, db, idbKey]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      const h = () => pickSloveneVoice();
      window.speechSynthesis.addEventListener?.("voiceschanged", h);
      return () => window.speechSynthesis.removeEventListener?.("voiceschanged", h);
    }
    return undefined;
  }, []);

  const showToast = useCallback((msg) => {
    setToast(msg);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(""), 1400);
  }, []);

  /* ----- 寫入：ops = [[section, id, value|null], ...] ----- */
  const commit = useCallback((ops) => {
    const cur = progressRef.current;
    const next = { ...cur };
    const remotePatch = {};
    for (const [section, id, value] of ops) {
      next[section] = { ...next[section] };
      if (value == null) delete next[section][id];
      else next[section][id] = value;
      remotePatch[section] = remotePatch[section] || {};
      remotePatch[section][id] = value == null ? deleteField() : value;
    }
    progressRef.current = next;
    setProgress(next);
    idbPut(idbKey, next);
    if (uid && db) {
      setDoc(doc(db, "users", uid), { sloveneCourse: remotePatch }, { merge: true })
        .catch(() => showToast("雲端同步失敗，已暫存在本機"));
    }
  }, [uid, db, idbKey, showToast]);

  /* ----- 朗讀（sl-SI 固定慢速） ----- */
  const speak = useCallback((raw, key) => {
    const text = toPlainSlovene(raw);
    if (!text) return;
    if (typeof window !== "undefined") window.__slvLastTts = { text, lang: "sl-SI", rate: SLOW_TTS_RATE };
    if (typeof window === "undefined" || !window.speechSynthesis || typeof SpeechSynthesisUtterance === "undefined") {
      showToast(`sl-SI：${text}`);
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = "sl-SI";
      u.rate = SLOW_TTS_RATE;
      const v = pickSloveneVoice();
      if (v) u.voice = v;
      setSpeakingKey(key);
      u.onend = () => setSpeakingKey((k) => (k === key ? null : k));
      u.onerror = () => setSpeakingKey((k) => (k === key ? null : k));
      window.speechSynthesis.speak(u);
    } catch (_) {
      setSpeakingKey(null);
    }
  }, [showToast]);

  const copyText = useCallback(async (raw) => {
    const text = String(raw ?? "").trim();
    if (!text) return;
    if (typeof window !== "undefined") window.__slvLastCopied = text;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        showToast("已複製");
        return;
      }
    } catch (_) {}
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); showToast("已複製"); } finally { document.body.removeChild(ta); }
  }, [showToast]);

  const copyProps = (text) => ({
    className: "slv-copy",
    onDoubleClick: (e) => { e.preventDefault(); copyText(text); },
    onTouchEnd: (e) => {
      const now = Date.now();
      if (lastTap.current.el === e.currentTarget && now - lastTap.current.t < 320) {
        e.preventDefault();
        copyText(text);
        lastTap.current = { t: 0, el: null };
      } else {
        lastTap.current = { t: now, el: e.currentTarget };
      }
    },
  });

  const TtsBtn = ({ text, k, label = "🔊 慢速" }) => (
    <button type="button" className={`slv-btn tts${speakingKey === k ? " speaking" : ""}`} data-action="tts"
      onClick={(e) => { e.stopPropagation(); speak(text, k); }}>{label}</button>
  );

  /* ----- 已學／收藏／錯題／間隔重複 ----- */
  const toggleLearned = (id, kind, sl, zh) => {
    const now = new Date().toISOString();
    if (progressRef.current.learned[id]) return commit([["learned", id, null]]);
    const ops = [["learned", id, { kind, sl, zh, at: now }]];
    if (sl && !hasCjk(sl) && !progressRef.current.srs[id]) {
      ops.push(["srs", id, { kind, sl, zh, box: 1, intervalDays: 1, dueAt: Date.now(), lastReviewedAt: now }]);
    }
    commit(ops);
  };
  const toggleFavorite = (id, kind, sl, zh) => {
    const now = new Date().toISOString();
    if (progressRef.current.favorites[id]) return commit([["favorites", id, null]]);
    const ops = [["favorites", id, { kind, sl, zh, at: now }]];
    if (sl && !hasCjk(sl) && !progressRef.current.srs[id]) {
      ops.push(["srs", id, { kind, sl, zh, box: 1, intervalDays: 1, dueAt: Date.now(), lastReviewedAt: now }]);
    }
    commit(ops);
  };
  const recordAttempt = (ex, correct, userAnswer, inReview) => {
    const now = new Date().toISOString();
    const srsId = `ex_${ex.id}`;
    const sl = exerciseSloveneRef(ex);
    if (!correct) {
      const prev = progressRef.current.mistakes[ex.id];
      const ops = [["mistakes", ex.id, { wrongCount: (prev?.wrongCount || 0) + 1, lastAnswer: userAnswer, lastWrongAt: now }]];
      if (sl && !hasCjk(sl)) ops.push(["srs", srsId, { kind: "錯題", sl, zh: ex.promptZh, box: 1, intervalDays: 0, dueAt: Date.now(), lastReviewedAt: now }]);
      commit(ops);
    } else if (inReview) {
      const ops = [["mistakes", ex.id, null]];
      const card = progressRef.current.srs[srsId];
      if (card) {
        const box = Math.min(5, Number(card.box || 1) + 1);
        const days = BOX_INTERVALS_DAYS[box - 1];
        ops.push(["srs", srsId, { ...card, box, intervalDays: days, dueAt: Date.now() + days * 86400000, lastReviewedAt: now }]);
      }
      commit(ops);
    }
  };
  const gradeSrs = (id, grade) => {
    const card = progressRef.current.srs[id];
    if (!card) return;
    let box = Number(card.box || 1);
    let intervalDays = 0;
    let dueAt = Date.now() + 10 * 60 * 1000;
    if (grade === "good") box = Math.min(5, box + 1);
    if (grade === "easy") box = Math.min(5, box + 2);
    if (grade === "again") box = 1;
    else { intervalDays = BOX_INTERVALS_DAYS[box - 1]; dueAt = Date.now() + intervalDays * 86400000; }
    setRevealed((r) => ({ ...r, [id]: false }));
    commit([["srs", id, { ...card, box, intervalDays, dueAt, lastReviewedAt: new Date().toISOString() }]]);
  };

  const ActionPills = ({ id, kind, sl, zh, speakText }) => {
    const isL = Boolean(progress.learned[id]);
    const isF = Boolean(progress.favorites[id]);
    return (
      <div className="slv-row">
        {speakText ? <TtsBtn text={speakText} k={`a_${id}`} /> : null}
        <button type="button" className={`slv-btn${isL ? " ok" : ""}`} data-action="toggle-learned"
          onClick={() => toggleLearned(id, kind, sl, zh)}>{isL ? "✓ 已學" : "已學"}</button>
        <button type="button" className={`slv-btn${isF ? " fav" : ""}`} data-action="toggle-favorite"
          onClick={() => toggleFavorite(id, kind, sl, zh)}>{isF ? "★ 收藏" : "收藏"}</button>
      </div>
    );
  };

  /* ----- 收起／打開狀態（預設全部收起） ----- */
  const openSet = useMemo(() => new Set(Object.keys(openSets).filter((k) => openSets[k])), [openSets]);
  const onToggle = useCallback((id, isOpen) => {
    setOpenSets((s) => (Boolean(s[id]) === isOpen ? s : { ...s, [id]: isOpen }));
  }, []);
  const accProps = { openSet, onToggle };

  const switchTab = (t) => {
    setTab(t);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  /* ---------- 各分頁 ---------- */
  const renderPron = () => (lessons.pronunciation || []).map((unit) => (
    <Acc key={unit.id} id={unit.id} title={unit.titleZh} tag={unit.badge} {...accProps}>
      <ul className="slv-list">{(unit.points || []).map((p, i) => <li key={i}>{p}</li>)}</ul>
      {(unit.items || []).map((item, idx) => {
        const id = `${unit.id}_${idx}`;
        const display = item.sl !== item.sampleAccented ? `${item.sl} · ${item.sampleAccented}` : item.sampleAccented;
        return (
          <div className="slv-card" key={id}>
            <div className="slv-head">
              <div className="slv-tw">
                <span className="slv-word" {...copyProps(item.samplePlain)}>{display}</span>
                <span className="slv-ipa">{item.ipa}</span>
              </div>
              <ActionPills id={id} kind="發音" sl={item.sampleAccented} zh={item.noteZh} speakText={item.samplePlain} />
            </div>
            <div className="slv-note">{item.noteZh}</div>
          </div>
        );
      })}
    </Acc>
  ));

  const qRaw = query.trim();
  const qNorm = normalizeForSearch(qRaw);
  const searching = qRaw.length > 0;

  const renderVocab = () => {
    const groups = LETTERS.filter((L) => letter === "ALL" || letter === L).map((L) => {
      const words = vocabulary.filter((v) => v.letter === L && (!searching
        || normalizeForSearch(v.accentedWord).includes(qNorm)
        || normalizeForSearch(v.plainWord).includes(qNorm)
        || v.meaningZh.includes(qRaw)
        || normalizeForSearch(v.exampleSl).includes(qNorm)
        || v.exampleZh.includes(qRaw)));
      if (searching && words.length === 0) return null;
      const gid = `vocab_${L}`;
      return (
        <Acc key={gid} id={gid} title={L} tag={`${words.length} 詞`} forceOpen={searching || letter === L} {...accProps}>
          {words.map((v) => (
            <article className="slv-card" key={v.id} data-vocab-id={v.id}>
              <div className="slv-head">
                <div className="slv-tw">
                  <span className="slv-word" {...copyProps(v.plainWord)}>{v.accentedWord}</span>
                  <span className="slv-ipa">{v.ipa}</span>
                  <span className="slv-tag">{v.pos}</span>
                  {v.verificationStatus !== "verified" && <span className="slv-tag warn">待核實</span>}
                </div>
                <ActionPills id={v.id} kind="詞彙" sl={v.accentedWord} zh={v.meaningZh} speakText={v.plainWord} />
              </div>
              <div className="slv-zh">{v.meaningZh}</div>
              <ImgSlot src={v.imageSlot} alt={v.meaningZh} />
              <div className="slv-ex">
                <div className="slv-line">
                  <span className="slv-sent" {...copyProps(v.exampleSl)}>{v.exampleSl}</span>
                  <TtsBtn text={v.exampleSl} k={`ex_${v.id}`} />
                </div>
                <div className="slv-note">{v.exampleZh}</div>
              </div>
            </article>
          ))}
        </Acc>
      );
    }).filter(Boolean);
    return (
      <>
        <div className="slv-letters">
          <button type="button" className={`slv-btn slv-letter${letter === "ALL" ? " on" : ""}`} onClick={() => setLetter("ALL")}>A–Ž</button>
          {LETTERS.map((L) => (
            <button type="button" key={L} className={`slv-btn slv-letter${letter === L ? " on" : ""}`} onClick={() => setLetter(L)}>{L}</button>
          ))}
        </div>
        {groups.length ? groups : <div className="slv-empty">找不到符合的詞彙</div>}
      </>
    );
  };

  const renderPhrases = () => {
    const groups = (lessons.dailyPhrases || []).map((topic) => {
      const items = topic.sentences
        .map((s, idx) => ({ ...s, idx }))
        .filter((s) => !searching
          || normalizeForSearch(s.sl).includes(qNorm)
          || s.zh.includes(qRaw)
          || topic.topicZh.includes(qRaw));
      if (searching && items.length === 0) return null;
      return (
        <Acc key={topic.id} id={topic.id} title={topic.topicZh} tag={`${items.length} 句`} forceOpen={searching} {...accProps}>
          {items.map((s) => {
            const id = `${topic.id}_${s.idx}`;
            return (
              <div className="slv-card" key={id}>
                <span className="slv-sent" {...copyProps(s.sl)}>{s.sl}</span>
                <div className="slv-note">{s.zh}</div>
                <ActionPills id={id} kind="日常句" sl={s.sl} zh={s.zh} speakText={s.sl} />
              </div>
            );
          })}
        </Acc>
      );
    }).filter(Boolean);
    return groups.length ? groups : <div className="slv-empty">找不到符合的日常句</div>;
  };

  const renderGrammar = () => (lessons.grammar || []).map((g) => (
    <Acc key={g.id} id={g.id} title={g.titleZh} {...accProps}>
      <div className="slv-zh">{g.summaryZh}</div>
      <ul className="slv-list">{(g.rules || []).map((r, i) => <li key={i}>{r}</li>)}</ul>
      {(g.examples || []).map((ex, idx) => {
        const id = `${g.id}_ex_${idx}`;
        return (
          <div className="slv-card" key={id}>
            <span className="slv-sent" {...copyProps(ex.sl)}>{ex.sl}</span>
            <div className="slv-note">{ex.zh}</div>
            <ActionPills id={id} kind="文法例句" sl={ex.sl} zh={ex.zh} speakText={ex.sl} />
          </div>
        );
      })}
    </Acc>
  ));

  const renderDialogues = () => dialogues.map((d) => (
    <Acc key={d.id} id={d.id} title={d.titleZh} tag={d.settingZh} {...accProps}>
      <ImgSlot src={d.imageSlot} alt={d.titleZh} />
      <div className="slv-card">
        {d.lines.map((line, i) => (
          <div className="slv-dl" key={i}>
            <div className="slv-line">
              <div>
                <span className="slv-spk">{line.speaker}</span>
                <span className="slv-sent" {...copyProps(line.sl)}>{line.sl}</span>
              </div>
              <TtsBtn text={line.sl} k={`${d.id}_l${i}`} />
            </div>
            <div className="slv-note">{line.zh}</div>
          </div>
        ))}
      </div>
      <div className="slv-card">
        <div className="slv-zh">重點詞彙</div>
        {(d.keyVocab || []).map((kv, i) => {
          const plain = toPlainSlovene(kv.accentedWord);
          return (
            <div className="slv-head" key={i}>
              <div className="slv-tw">
                <span className="slv-word" {...copyProps(plain)}>{kv.accentedWord}</span>
                <span className="slv-ipa">{kv.ipa}</span>
                <span className="slv-note">{kv.meaningZh}</span>
                {String(kv.ipa || "").includes("待核實") && <span className="slv-tag warn">待核實</span>}
              </div>
              <TtsBtn text={plain} k={`${d.id}_kv${i}`} />
            </div>
          );
        })}
      </div>
      <ActionPills id={d.id} kind="對話" sl={d.lines[0]?.sl || ""} zh={d.titleZh} />
    </Acc>
  ));

  const answerChoice = (ex, choice, inReview) => {
    const key = `${inReview ? "rev_" : ""}${ex.id}`;
    const correct = choice === ex.answer;
    setFeedback((f) => ({ ...f, [key]: { correct, userAnswer: choice } }));
    recordAttempt(ex, correct, choice, inReview);
  };

  const ExerciseCard = ({ ex, inReview }) => {
    const key = `${inReview ? "rev_" : ""}${ex.id}`;
    const fb = feedback[key];
    const slRef = exerciseSloveneRef(ex);
    let body = null;
    if (ex.type === "mcq" || ex.type === "listen") {
      body = (
        <>
          {ex.type === "listen" && <div className="slv-row"><TtsBtn text={ex.audioText} k={`q_${key}`} label="🔊 慢速播放題目" /></div>}
          <div className="slv-opts">
            {ex.options.map((opt) => {
              const [main, gloss] = ex.type === "listen" ? splitGloss(opt) : [opt, ""];
              return (
                <button type="button" key={opt} className={`slv-btn slv-opt${fb?.userAnswer === opt ? " sel" : ""}`}
                  data-ex-id={ex.id} data-choice={opt} onClick={() => answerChoice(ex, opt, inReview)}>
                  <b>{main}</b>{gloss && <span className="slv-optzh">{gloss}</span>}
                </button>
              );
            })}
          </div>
        </>
      );
    } else if (ex.type === "fill") {
      body = (
        <>
          <div className="slv-tpl">{ex.sentenceTemplate}</div>
          <div className="slv-opts">
            {ex.wordBank.map((w) => (
              <button type="button" key={w} className={`slv-btn slv-opt${fb?.userAnswer === w ? " sel" : ""}`}
                data-ex-id={ex.id} data-choice={w} onClick={() => answerChoice(ex, w, inReview)}>{w}</button>
            ))}
          </div>
        </>
      );
    } else if (ex.type === "reorder") {
      const draft = drafts[key] || [];
      const remaining = [...ex.tokens];
      for (const used of draft) {
        const i = remaining.indexOf(used);
        if (i !== -1) remaining.splice(i, 1);
      }
      body = (
        <>
          <div className="slv-zone">
            {draft.length === 0
              ? <span className="slv-note">點擊下方詞塊依序組句</span>
              : draft.map((tok, i) => (
                <button type="button" key={`${tok}_${i}`} className="slv-btn sel"
                  onClick={() => setDrafts((d) => ({ ...d, [key]: draft.filter((_, j) => j !== i) }))}>{tok}</button>
              ))}
          </div>
          <div className="slv-opts">
            {remaining.map((tok, i) => (
              <button type="button" key={`${tok}_${i}`} className="slv-btn slv-opt" data-token={tok}
                onClick={() => setDrafts((d) => ({ ...d, [key]: [...draft, tok] }))}>{tok}</button>
            ))}
          </div>
          <div className="slv-row">
            <button type="button" className="slv-btn tts" data-action="reorder-submit" onClick={() => {
              const userAnswer = draft.join(" ").trim();
              const correct = userAnswer === ex.answer;
              setFeedback((f) => ({ ...f, [key]: { correct, userAnswer } }));
              recordAttempt(ex, correct, userAnswer, inReview);
            }}>核對</button>
            <button type="button" className="slv-btn" onClick={() => {
              setDrafts((d) => ({ ...d, [key]: [] }));
              setFeedback((f) => { const n = { ...f }; delete n[key]; return n; });
            }}>重設</button>
          </div>
        </>
      );
    }
    return (
      <div className="slv-card" data-exercise-card={key}>
        <div className="slv-q">{ex.promptZh}</div>
        {body}
        {fb && (
          <div className={`slv-fb ${fb.correct ? "ok" : "err"}`}>
            <strong>{fb.correct ? "答對了！" : `答錯了（正確答案：${plainAnswer(ex)}）`}</strong>
            <div>{ex.explanationZh}</div>
            {slRef && (
              <div className="slv-row">
                <span className="slv-sent" {...copyProps(slRef)}>{slRef}</span>
                <TtsBtn text={slRef} k={`fb_${key}`} />
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderExercises = () => {
    const sections = [
      ["ex_group_mcq", "選擇題", "mcq"],
      ["ex_group_fill", "填空", "fill"],
      ["ex_group_listen", "聽音選詞", "listen"],
      ["ex_group_reorder", "句子重組", "reorder"],
    ];
    const mistakeExs = Object.keys(progress.mistakes).map((id) => exById.get(id)).filter(Boolean);
    return (
      <>
        {sections.map(([gid, title, type]) => {
          const items = exercises.filter((e) => e.type === type);
          return (
            <Acc key={gid} id={gid} title={title} tag={`${items.length} 題`} {...accProps}>
              {items.map((ex) => <ExerciseCard key={ex.id} ex={ex} inReview={false} />)}
            </Acc>
          );
        })}
        <Acc id="ex_group_mistakes" title="錯題複習" tag={`${mistakeExs.length} 題`} {...accProps}>
          {mistakeExs.length === 0
            ? <div className="slv-empty">目前沒有待複習錯題</div>
            : mistakeExs.map((ex) => <ExerciseCard key={`rev_${ex.id}`} ex={ex} inReview />)}
        </Acc>
      </>
    );
  };

  const SavedRow = ({ id, item, section }) => {
    const plain = toPlainSlovene(item.sl);
    const canSpeak = Boolean(plain) && !hasCjk(plain);
    return (
      <div className="slv-card">
        <div className="slv-head">
          <div className="slv-tw">
            {canSpeak ? <span className="slv-word" {...copyProps(plain)}>{item.sl}</span> : <span className="slv-word">{item.sl}</span>}
            <span className="slv-tag">{item.kind}</span>
          </div>
          <div className="slv-row">
            {canSpeak && <TtsBtn text={plain} k={`${section}_${id}`} />}
            <button type="button" className="slv-btn danger" onClick={() => commit([[section, id, null]])}>
              {section === "favorites" ? "取消收藏" : "移除"}
            </button>
          </div>
        </div>
        <div className="slv-note">{item.zh}</div>
      </div>
    );
  };

  const renderReview = () => {
    const learned = Object.entries(progress.learned).sort((a, b) => String(b[1].at).localeCompare(String(a[1].at)));
    const favs = Object.entries(progress.favorites).sort((a, b) => String(b[1].at).localeCompare(String(a[1].at)));
    const mistakes = Object.entries(progress.mistakes);
    const srs = Object.entries(progress.srs).sort((a, b) => Number(a[1].dueAt) - Number(b[1].dueAt));
    const dueCount = srs.filter(([, c]) => Number(c.dueAt || 0) <= Date.now()).length;
    return (
      <>
        <Acc id="rev_learned" title="已學" tag={String(learned.length)} {...accProps}>
          {learned.length === 0 ? <div className="slv-empty">尚無已學項目</div>
            : learned.map(([id, item]) => <SavedRow key={id} id={id} item={item} section="learned" />)}
        </Acc>
        <Acc id="rev_favorites" title="收藏" tag={String(favs.length)} {...accProps}>
          {favs.length === 0 ? <div className="slv-empty">尚無收藏項目</div>
            : favs.map(([id, item]) => <SavedRow key={id} id={id} item={item} section="favorites" />)}
        </Acc>
        <Acc id="rev_mistakes" title="錯題" tag={String(mistakes.length)} {...accProps}>
          {mistakes.length === 0 ? <div className="slv-empty">尚無錯題紀錄</div> : mistakes.map(([exId, m]) => {
            const ex = exById.get(exId);
            if (!ex) return null;
            const slRef = exerciseSloveneRef(ex);
            return (
              <div className="slv-card" key={exId}>
                <div className="slv-head">
                  <span className="slv-tag warn">錯誤 {m.wrongCount} 次</span>
                  <div className="slv-row">
                    {slRef && <TtsBtn text={slRef} k={`m_${exId}`} />}
                    <button type="button" className="slv-btn" onClick={() => {
                      setOpenSets((s) => ({ ...s, ex_group_mistakes: true }));
                      switchTab("ex");
                    }}>前往重練</button>
                    <button type="button" className="slv-btn danger" onClick={() => commit([["mistakes", exId, null]])}>移出</button>
                  </div>
                </div>
                <div className="slv-zh">{ex.promptZh}</div>
                <div className="slv-note">上次作答：{m.lastAnswer || "—"} ／ 正解：{plainAnswer(ex)}</div>
              </div>
            );
          })}
        </Acc>
        <Acc id="rev_srs" title="間隔重複清單" tag={`到期 ${dueCount} / 共 ${srs.length}`} {...accProps}>
          {srs.length === 0 ? <div className="slv-empty">標記已學、收藏或答錯題目後會自動加入</div> : srs.map(([id, card]) => {
            const plain = toPlainSlovene(card.sl);
            return (
              <div className="slv-card" key={id} data-srs-id={id}>
                <div className="slv-head">
                  <div className="slv-tw">
                    <span className="slv-word" {...copyProps(plain)}>{card.sl}</span>
                    <span className="slv-tag box">第 {card.box} 階</span>
                    <span className="slv-tag">{dueLabel(card.dueAt)}</span>
                  </div>
                  <TtsBtn text={plain} k={`s_${id}`} />
                </div>
                {revealed[id] ? (
                  <>
                    <div className="slv-zh">{card.zh}</div>
                    <div className="slv-row">
                      <button type="button" className="slv-btn danger" onClick={() => gradeSrs(id, "again")}>重來（10 分）</button>
                      <button type="button" className="slv-btn ok" onClick={() => gradeSrs(id, "good")}>記得（進階）</button>
                      <button type="button" className="slv-btn tts" onClick={() => gradeSrs(id, "easy")}>很熟（跳階）</button>
                    </div>
                  </>
                ) : (
                  <div className="slv-row">
                    <button type="button" className="slv-btn" onClick={() => setRevealed((r) => ({ ...r, [id]: true }))}>顯示解釋</button>
                  </div>
                )}
              </div>
            );
          })}
        </Acc>
      </>
    );
  };

  const activeTab = searching ? (tab === "phr" ? "phr" : "vocab") : tab;
  let content = null;
  if (activeTab === "pron") content = renderPron();
  else if (activeTab === "vocab") content = renderVocab();
  else if (activeTab === "phr") content = renderPhrases();
  else if (activeTab === "gram") content = renderGrammar();
  else if (activeTab === "dlg") content = renderDialogues();
  else if (activeTab === "ex") content = renderExercises();
  else content = renderReview();

  return (
    <div className="slv-root" style={{ position: "relative" }}>
      <style>{CSS}</style>
      <div className="slv-top">
        {onNav && (
          <button type="button" className="slv-btn" aria-label="返回" onClick={() => onNav()} style={{ minWidth: 34, padding: 0 }}>←</button>
        )}
        <input type="search" className="slv-search"
          placeholder={tab === "phr" ? "搜尋日常句（斯語／中文）" : "搜尋詞彙（A–Ž／中文）"}
          value={query}
          onChange={(e) => setQuery(e.target.value)} aria-label={tab === "phr" ? "搜尋日常句" : "搜尋詞彙"} autoComplete="off" />
        {searching && (
          <button type="button" className="slv-btn" aria-label="清除搜尋" onClick={() => setQuery("")} style={{ minWidth: 34, padding: 0 }}>✕</button>
        )}
      </div>
      <div className="slv-scroll" ref={scrollRef}>
        <div className="slv-inner">{content}</div>
      </div>
      <nav className="slv-nav" aria-label="課程分頁">
        {TABS.map(([k, label]) => (
          <button type="button" key={k} className={`slv-navbtn${activeTab === k ? " on" : ""}`} data-tab={k}
            onClick={() => { if (searching) setQuery(""); switchTab(k); }}>{label}</button>
        ))}
      </nav>
      {toast && <div className="slv-toast" role="status">{toast}</div>}
    </div>
  );
}
