import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronDown, ChevronRight, Eye, EyeOff, GripVertical, Trash2 } from "lucide-react";
import NavItem from "./nav/NavItem";
import ScheduleNavItem from "./nav/ScheduleNavItem";
import FavoritesNavItem from "./nav/FavoritesNavItem";
import FormattingNavItem from "./nav/FormattingNavItem";
import NoteProjectNavItem from "./nav/NoteProjectNavItem";
import PhotoCraftNavItem from "./nav/PhotoCraftNavItem";
import StockTableNavItem from "./nav/StockTableNavItem";
import GuestModeNavItem from "./nav/GuestModeNavItem";

const LS_HIDDEN_KEYS = "cr-mobile-more-hidden-v1";
const LS_DELETED_KEYS = "cr-mobile-more-deleted-v1";
const LS_COLLAPSED_SECTIONS = "cr-mobile-more-collapsed-v1";
const LS_SECTION_ORDER = "cr-mobile-more-section-order-v1";
const PREFS_EVENT = "evon:mobile-more-prefs";
const ACTION_WIDTH = 116; // 隱藏 (56px) + gap (4px) + 刪除 (56px)
const SNAP_THRESHOLD = 44;
const LONG_PRESS_MS = 2000;
const DEFAULT_SECTION_ORDER = ["english", "spanish", "slovene"];
const SECTION_META = {
  english: { label: "🇬🇧 英語學習" },
  spanish: { label: "🇪🇸 西班牙語" },
  slovene: { label: "🇸🇮 斯洛維尼亞語" },
};

function normalizeSectionOrder(rawList) {
  const valid = rawList.filter(k => DEFAULT_SECTION_ORDER.includes(k));
  const seen = new Set(valid);
  const missing = DEFAULT_SECTION_ORDER.filter(k => !seen.has(k));
  return [...valid, ...missing];
}

function readKeyList(storageKey) {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(v => typeof v === "string") : [];
  } catch {
    return [];
  }
}

function writeKeyList(storageKey, list) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, JSON.stringify(list));
  } catch {}
}

function SwipeableFeatureRow({
  itemKey, label, padding, isOpen, isHidden, onOpenChange, onToggleHide, onRequestDelete, children,
}) {
  const [dragOffset, setDragOffset] = useState(null); // null = not dragging; number in [0, ACTION_WIDTH]
  const gestureRef = useRef(null);
  const suppressClickRef = useRef(false);

  const offset = dragOffset !== null ? dragOffset : (isOpen ? ACTION_WIDTH : 0);
  const showActions = offset > 0;

  const onTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    gestureRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      startOffset: isOpen ? ACTION_WIDTH : 0,
      locked: null, // "x" | "y" | null
      lastOffset: isOpen ? ACTION_WIDTH : 0,
      moved: false,
    };
  };

  const onTouchMove = (e) => {
    const g = gestureRef.current;
    if (!g || e.touches.length !== 1) return;
    const t = e.touches[0];
    const dx = t.clientX - g.startX;
    const dy = t.clientY - g.startY;
    if (!g.locked) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        g.locked = "y";
        return;
      }
      g.locked = "x";
      if (!isOpen) onOpenChange(itemKey);
    }
    if (g.locked !== "x") return;
    g.moved = true;
    // dx < 0 表示向左滑，offset 變大（露出右側圖示）
    const next = Math.max(0, Math.min(ACTION_WIDTH, g.startOffset - dx));
    g.lastOffset = next;
    setDragOffset(next);
  };

  const finishGesture = () => {
    const g = gestureRef.current;
    gestureRef.current = null;
    if (!g) return;
    if (g.locked === "x" && g.moved) {
      suppressClickRef.current = true;
      const shouldOpen = g.lastOffset >= SNAP_THRESHOLD;
      onOpenChange(shouldOpen ? itemKey : null);
      setDragOffset(null);
      return;
    }
    setDragOffset(null);
  };

  const handleClickCapture = (e) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    if (isOpen) {
      e.preventDefault();
      e.stopPropagation();
      onOpenChange(null);
    }
  };

  return (
    <div style={{ padding }} data-disable-drawer-swipe="true" data-more-item={itemKey}>
      <div
        style={{
          position: "relative",
          overflow: "hidden",
          borderRadius: "var(--navcard-radius, var(--radius-md))",
        }}
      >
        <div
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={finishGesture}
          onTouchCancel={finishGesture}
          onClickCapture={handleClickCapture}
          style={{
            position: "relative",
            zIndex: 2,
            background: "var(--panel-alt)",
            borderRadius: "var(--navcard-radius, var(--radius-md))",
            transform: offset ? `translate3d(${-offset}px, 0, 0)` : undefined,
            transition: dragOffset === null ? "transform 0.2s ease" : "none",
            opacity: isHidden ? 0.65 : 1,
            touchAction: "pan-y",
          }}
        >
          {children}
        </div>

        {showActions && (
          <div
            style={{
              position: "absolute",
              top: 0,
              right: 0,
              bottom: 0,
              width: ACTION_WIDTH,
              zIndex: 1,
              display: "flex",
              alignItems: "stretch",
              gap: 4,
              paddingLeft: 4,
              boxSizing: "border-box",
            }}
          >
            <button
              type="button"
              aria-label={isHidden ? `取消隱藏${label}` : `隱藏${label}`}
              title={isHidden ? "移回上方" : "隱藏至最底"}
              onClick={(e) => {
                e.stopPropagation();
                onOpenChange(null);
                onToggleHide(itemKey);
              }}
              style={{
                flex: 1,
                border: "none",
                borderRadius: 10,
                background: "#64748b",
                color: "#ffffff",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                cursor: "pointer",
                padding: 0,
                fontSize: 10,
                fontWeight: 600,
              }}
            >
              {isHidden ? <Eye size={17} aria-hidden="true" /> : <EyeOff size={17} aria-hidden="true" />}
              <span>{isHidden ? "恢復" : "隱藏"}</span>
            </button>
            <button
              type="button"
              aria-label={`刪除${label}`}
              title="刪除"
              onClick={(e) => {
                e.stopPropagation();
                onOpenChange(null);
                onRequestDelete({ key: itemKey, label });
              }}
              style={{
                flex: 1,
                border: "none",
                borderRadius: 10,
                background: "#ef4444",
                color: "#ffffff",
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                justifyContent: "center",
                gap: 2,
                cursor: "pointer",
                padding: 0,
                fontSize: 10,
                fontWeight: 600,
              }}
            >
              <Trash2 size={17} aria-hidden="true" />
              <span>刪除</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// Mobile-only "更多" tab & mobile left feature drawer: collects the non-chat
// features that live in the desktop sidebar, with left-swipe hide (move to
// bottom) and delete (with confirmation dialog).
export default function ChatMoreMenu({ state, setters, onOpen }) {
  const [hiddenKeys, setHiddenKeys] = useState(() => readKeyList(LS_HIDDEN_KEYS));
  const [deletedKeys, setDeletedKeys] = useState(() => readKeyList(LS_DELETED_KEYS));
  const [collapsedSections, setCollapsedSections] = useState(() => readKeyList(LS_COLLAPSED_SECTIONS));
  const [sectionOrder, setSectionOrder] = useState(() => normalizeSectionOrder(readKeyList(LS_SECTION_ORDER)));
  const [holdingSection, setHoldingSection] = useState(null);
  const [draggingSection, setDraggingSection] = useState(null);
  const [hiddenCollapsed, setHiddenCollapsed] = useState(false);
  const [openKey, setOpenKey] = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null); // { key, label } | null

  const sectionRefs = useRef({});
  const holdTimerRef = useRef(null);
  const pressOriginRef = useRef(null);
  const dragAnchorYRef = useRef(null);
  const draggingSectionRef = useRef(null);
  const sectionOrderRef = useRef(sectionOrder);
  const suppressSectionClickRef = useRef(false);
  const suppressResetTimerRef = useRef(null);
  const lastTouchTimeRef = useRef(0);

  useEffect(() => {
    sectionOrderRef.current = sectionOrder;
  }, [sectionOrder]);

  useEffect(() => {
    draggingSectionRef.current = draggingSection;
  }, [draggingSection]);

  useEffect(() => {
    const sync = () => {
      setHiddenKeys(readKeyList(LS_HIDDEN_KEYS));
      setDeletedKeys(readKeyList(LS_DELETED_KEYS));
      setCollapsedSections(readKeyList(LS_COLLAPSED_SECTIONS));
      setSectionOrder(normalizeSectionOrder(readKeyList(LS_SECTION_ORDER)));
    };
    window.addEventListener(PREFS_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(PREFS_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  useEffect(() => {
    if (!pendingDelete) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setPendingDelete(null);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [pendingDelete]);

  const notifyPrefsChanged = useCallback(() => {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(PREFS_EVENT));
    }
  }, []);

  const toggleHide = useCallback((key) => {
    const cur = readKeyList(LS_HIDDEN_KEYS);
    const next = cur.includes(key) ? cur.filter(k => k !== key) : [...cur, key];
    writeKeyList(LS_HIDDEN_KEYS, next);
    setHiddenKeys(next);
    notifyPrefsChanged();
  }, [notifyPrefsChanged]);

  const confirmDelete = useCallback(() => {
    if (!pendingDelete) return;
    const targetKey = pendingDelete.key;
    const curDeleted = readKeyList(LS_DELETED_KEYS);
    const nextDeleted = curDeleted.includes(targetKey) ? curDeleted : [...curDeleted, targetKey];
    writeKeyList(LS_DELETED_KEYS, nextDeleted);
    setDeletedKeys(nextDeleted);

    const curHidden = readKeyList(LS_HIDDEN_KEYS);
    if (curHidden.includes(targetKey)) {
      const nextHidden = curHidden.filter(k => k !== targetKey);
      writeKeyList(LS_HIDDEN_KEYS, nextHidden);
      setHiddenKeys(nextHidden);
    }
    setPendingDelete(null);
    notifyPrefsChanged();
  }, [pendingDelete, notifyPrefsChanged]);

  const restoreDeleted = useCallback(() => {
    setDeletedKeys([]);
    writeKeyList(LS_DELETED_KEYS, []);
    notifyPrefsChanged();
  }, [notifyPrefsChanged]);

  const toggleSectionCollapse = useCallback((sectionKey) => {
    const cur = readKeyList(LS_COLLAPSED_SECTIONS);
    const next = cur.includes(sectionKey) ? cur.filter(k => k !== sectionKey) : [...cur, sectionKey];
    writeKeyList(LS_COLLAPSED_SECTIONS, next);
    setCollapsedSections(next);
    notifyPrefsChanged();
  }, [notifyPrefsChanged]);

  const clearHoldTimer = useCallback(() => {
    if (holdTimerRef.current) {
      clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
    setHoldingSection(null);
  }, []);

  const handleDragMoveY = useCallback((clientY) => {
    const activeKey = draggingSectionRef.current;
    if (!activeKey) return;
    const order = sectionOrderRef.current;
    const renderedKeys = order.filter(k => sectionRefs.current[k]);
    const curIdx = renderedKeys.indexOf(activeKey);
    if (curIdx === -1) return;

    const anchorY = dragAnchorYRef.current ?? clientY;
    const dy = clientY - anchorY;
    const STEP_PX = 56;

    let swapTargetKey = null;
    if (dy < -12 && curIdx > 0) {
      const prevKey = renderedKeys[curIdx - 1];
      const prevRect = sectionRefs.current[prevKey]?.getBoundingClientRect();
      if ((prevRect && clientY < prevRect.top + prevRect.height * 0.5) || dy <= -STEP_PX) {
        swapTargetKey = prevKey;
      }
    }
    if (!swapTargetKey && dy > 12 && curIdx < renderedKeys.length - 1) {
      const nextKey = renderedKeys[curIdx + 1];
      const nextRect = sectionRefs.current[nextKey]?.getBoundingClientRect();
      if ((nextRect && clientY > nextRect.top + nextRect.height * 0.5) || dy >= STEP_PX) {
        swapTargetKey = nextKey;
      }
    }

    if (swapTargetKey) {
      const nextOrder = [...order];
      const a = nextOrder.indexOf(activeKey);
      const b = nextOrder.indexOf(swapTargetKey);
      if (a !== -1 && b !== -1) {
        [nextOrder[a], nextOrder[b]] = [nextOrder[b], nextOrder[a]];
        sectionOrderRef.current = nextOrder;
        dragAnchorYRef.current = clientY;
        setSectionOrder(nextOrder);
      }
    }
  }, []);

  const finishSectionDrag = useCallback(() => {
    clearHoldTimer();
    pressOriginRef.current = null;
    dragAnchorYRef.current = null;
    if (draggingSectionRef.current) {
      const finalOrder = normalizeSectionOrder(sectionOrderRef.current);
      writeKeyList(LS_SECTION_ORDER, finalOrder);
      setSectionOrder(finalOrder);
      draggingSectionRef.current = null;
      setDraggingSection(null);
      notifyPrefsChanged();
      if (suppressResetTimerRef.current) clearTimeout(suppressResetTimerRef.current);
      suppressResetTimerRef.current = setTimeout(() => {
        suppressSectionClickRef.current = false;
        suppressResetTimerRef.current = null;
      }, 400);
    }
  }, [clearHoldTimer, notifyPrefsChanged]);

  useEffect(() => {
    const onTouchMoveWin = (e) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      if (draggingSectionRef.current) {
        if (e.cancelable) e.preventDefault();
        handleDragMoveY(t.clientY);
        return;
      }
      const origin = pressOriginRef.current;
      if (origin && holdTimerRef.current) {
        if (Math.hypot(t.clientX - origin.x, t.clientY - origin.y) > 10) {
          clearHoldTimer();
          pressOriginRef.current = null;
        }
      }
    };
    const onMouseMoveWin = (e) => {
      if (draggingSectionRef.current) {
        e.preventDefault();
        handleDragMoveY(e.clientY);
        return;
      }
      const origin = pressOriginRef.current;
      if (origin && holdTimerRef.current) {
        if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) > 10) {
          clearHoldTimer();
          pressOriginRef.current = null;
        }
      }
    };
    const onEndWin = () => {
      finishSectionDrag();
    };

    window.addEventListener("touchmove", onTouchMoveWin, { passive: false });
    window.addEventListener("touchend", onEndWin);
    window.addEventListener("touchcancel", onEndWin);
    window.addEventListener("mousemove", onMouseMoveWin);
    window.addEventListener("mouseup", onEndWin);
    return () => {
      window.removeEventListener("touchmove", onTouchMoveWin);
      window.removeEventListener("touchend", onEndWin);
      window.removeEventListener("touchcancel", onEndWin);
      window.removeEventListener("mousemove", onMouseMoveWin);
      window.removeEventListener("mouseup", onEndWin);
      if (holdTimerRef.current) clearTimeout(holdTimerRef.current);
      if (suppressResetTimerRef.current) clearTimeout(suppressResetTimerRef.current);
    };
  }, [clearHoldTimer, finishSectionDrag, handleDragMoveY]);

  const startSectionHold = useCallback((sectionKey, clientX, clientY) => {
    clearHoldTimer();
    pressOriginRef.current = { x: clientX, y: clientY };
    setHoldingSection(sectionKey);
    holdTimerRef.current = setTimeout(() => {
      holdTimerRef.current = null;
      suppressSectionClickRef.current = true;
      setHoldingSection(null);
      dragAnchorYRef.current = pressOriginRef.current ? pressOriginRef.current.y : clientY;
      draggingSectionRef.current = sectionKey;
      setDraggingSection(sectionKey);
      if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
        try { navigator.vibrate(25); } catch {}
      }
    }, LONG_PRESS_MS);
  }, [clearHoldTimer]);

  const items = useMemo(() => [
    {
      key: "schedule", label: "排程", section: "main", padding: "10px 10px 6px",
      render: () => <ScheduleNavItem mobileTouch active={state.calendarOpen} onClick={() => onOpen(setters.setCalendarOpen)} />,
    },
    {
      key: "workerMode", label: "工作者模式", section: "main", padding: "10px 10px 6px",
      render: () => (
        <NavItem icon="✓" iconBg="#4361ee" label="工作者模式" sublabel="專案・任務・行事曆" mobileTouch
          active={state.showWorkerMode} onClick={() => onOpen(setters.setShowWorkerMode)} />
      ),
    },
    {
      key: "townGame", label: "遊戲", section: "main", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="🎮" iconBg="linear-gradient(135deg,#6e8e77,#52695f)" label="遊戲" sublabel="遊戲中心" mobileTouch
          active={state.showTownGame} onClick={() => onOpen(setters.setShowTownGame)} />
      ),
    },
    {
      key: "stockTable", label: "麻雀股票", section: "main", padding: "0 10px 6px",
      render: () => <StockTableNavItem mobileTouch active={state.showStockTable} onClick={() => onOpen(setters.setShowStockTable)} />,
    },
    {
      key: "projectFiles", label: "專案檔案", section: "main", padding: "10px 10px 6px",
      render: () => (
        <NavItem icon="📁" iconBg="linear-gradient(135deg,#475569,#1e293b)" label="專案檔案" sublabel="文件閱讀・編輯" mobileTouch
          active={state.showProjectFiles} onClick={() => onOpen(setters.setShowProjectFiles)} />
      ),
    },
    {
      key: "favorites", label: "收藏", section: "main", padding: "0 10px 6px",
      render: () => <FavoritesNavItem mobileTouch active={state.showFavorites} onClick={() => onOpen(setters.setShowFavorites)} />,
    },
    {
      key: "formatting", label: "排版", section: "main", padding: "0 10px 6px",
      render: () => <FormattingNavItem mobileTouch active={state.showFormatting} onClick={() => onOpen(setters.setShowFormatting)} />,
    },
    {
      key: "zettlr", label: "Zettlr", section: "main", padding: "0 10px 6px",
      render: () => <NoteProjectNavItem project="zettlr" mobileTouch active={state.showZettlr} onClick={() => onOpen(setters.setShowZettlr)} />,
    },
    {
      key: "joplin", label: "Joplin", section: "main", padding: "0 10px 6px",
      render: () => <NoteProjectNavItem project="joplin" mobileTouch />,
    },
    {
      key: "leaderboard", label: "排行榜", section: "main", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="🏆" iconBg="linear-gradient(135deg,#f59e0b,#fbbf24,#d97706)" label="排行榜" sublabel="積分排名" mobileTouch
          active={state.showLeaderboard} onClick={() => onOpen(setters.setShowLeaderboard)} />
      ),
    },
    {
      key: "cinema", label: "電影院", section: "main", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="🎬" iconBg="linear-gradient(135deg,var(--accent-hover),#2563eb)" label="電影院" sublabel="同步觀看影片" mobileTouch
          active={state.showCinema} onClick={() => onOpen(setters.setShowCinema)} />
      ),
    },
    {
      key: "audio", label: "音頻音樂", section: "main", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="🎵" iconBg="linear-gradient(135deg,#8b5cf6,#6366f1)" label="音頻音樂" sublabel="收藏的音樂" mobileTouch
          active={state.showAudio} onClick={() => onOpen(setters.setShowAudio)} />
      ),
    },
    {
      key: "imageEditor", label: "圖片編輯", section: "main", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="🖼️" iconBg="linear-gradient(135deg,#0891b2,#0e7490)" label="圖片編輯" sublabel="裁剪・濾鏡・貼圖" mobileTouch
          active={state.showImageEditor} onClick={() => onOpen(setters.setShowImageEditor)} />
      ),
    },
    {
      key: "photoCraft", label: "PhotoCraft", section: "main", padding: "0 10px 10px",
      render: () => <PhotoCraftNavItem mobileTouch active={state.showPhotoCraft} onClick={() => onOpen(setters.setShowPhotoCraft)} />,
    },
    {
      key: "aiChat", label: "AI 助手", section: "main", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="🤖" iconBg="linear-gradient(135deg,#4f46e5,#7c3aed)" label="AI 助手" sublabel="有問題都可以問我" mobileTouch
          active={state.showAiChat} onClick={() => onOpen(setters.setShowAiChat)} />
      ),
    },
    {
      key: "guestMode", label: "訪客模式", section: "main", padding: "0 10px 10px",
      render: () => <GuestModeNavItem mobileTouch active={state.showGuestMode} onClick={() => onOpen(setters.setShowGuestMode)} />,
    },
    {
      key: "docConvert", label: "文檔轉換", section: "main", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="🔄" iconBg="linear-gradient(135deg,#0d9488,#0891b2)" label="文檔轉換" sublabel="圖片・影音格式互轉" mobileTouch
          active={state.showDocConvert} onClick={() => onOpen(setters.setShowDocConvert)} />
      ),
    },
    {
      key: "aiCompanion", label: "AI 夥伴", section: "main", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="💞" iconBg="linear-gradient(135deg,#db2777,#9333ea)" label="AI 夥伴" sublabel="語音陪伴" mobileTouch
          active={state.showAiCompanion} onClick={() => onOpen(setters.setShowAiCompanion)} />
      ),
    },
    {
      key: "upgrade", label: "升級會員", section: "main", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="👑" iconBg="linear-gradient(135deg,#7c3aed,#4338ca)" label="升級會員" sublabel="解鎖完整 AI 體驗" mobileTouch
          active={state.showUpgrade} onClick={() => onOpen(setters.setShowUpgrade)} />
      ),
    },
    {
      key: "englishMode", label: "英語模式", section: "english", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="E" iconBg="linear-gradient(135deg,#f3b7ce,#d86f9d)" label="英語模式" sublabel="一對一教學・老師直播" mobileTouch
          active={state.showEnglishMode} onClick={() => onOpen(setters.setShowEnglishMode)} />
      ),
    },
    {
      key: "typeWords", label: "TypeWords", section: "english", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="⌨️" iconBg="var(--accent-active)" label="TypeWords" sublabel="單字・文章打字練習" mobileTouch
          active={state.showTypeWords} onClick={() => onOpen(setters.setShowTypeWords)} />
      ),
    },
    {
      key: "englishPron", label: "英語發音", section: "english", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="🔤" iconBg="linear-gradient(135deg,#1e3a5f,#3b82f6)" label="英語發音" sublabel="音標・母音・子音" mobileTouch
          active={state.showEnglishPron} onClick={() => onOpen(setters.setShowEnglishPron)} />
      ),
    },
    {
      key: "ieltsBand4", label: "IELTS 4.0 入門", section: "english", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="🎯" iconBg="linear-gradient(135deg,#1e3a1e,#6366f1)" label="IELTS 4.0 入門" sublabel="詞彙・聽力・口說" mobileTouch
          active={state.showIeltsBand4} onClick={() => onOpen(setters.setShowIeltsBand4)} />
      ),
    },
    {
      key: "vocab", label: "IELTS 詞彙", section: "english", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="📚" iconBg="linear-gradient(135deg,#065f46,#10b981)" label="IELTS 詞彙" sublabel="IELTS 單字練習" mobileTouch
          active={state.showVocab} onClick={() => onOpen(setters.setShowVocab)} />
      ),
    },
    {
      key: "englishMcq", label: "英文選擇題練習", section: "english", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="📝" iconBg="linear-gradient(135deg,#0c4a6e,#0ea5e9)" label="英文選擇題練習" sublabel="短文理解・錯題解析" mobileTouch
          active={state.showEnglishMcq} onClick={() => onOpen(setters.setShowEnglishMcq)} />
      ),
    },
    {
      key: "spanish", label: "西班牙語學習", section: "spanish", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="🇪🇸" iconBg="linear-gradient(135deg,#7c1d1d,#dc2626)" label="西班牙語學習" sublabel="CEFR A1/A2" mobileTouch
          active={state.showSpanish} onClick={() => onOpen(setters.setShowSpanish)} />
      ),
    },
    {
      key: "spanishCourse", label: "西語 A1 路線", section: "spanish", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="🗺️" iconBg="linear-gradient(135deg,#1e1b4b,#6366f1)" label="西語 A1 路線" sublabel="初學者情境課程" mobileTouch
          active={state.showSpanishCourse} onClick={() => onOpen(setters.setShowSpanishCourse)} />
      ),
    },
    {
      key: "spanishPron", label: "西語發音", section: "spanish", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="🔤" iconBg="linear-gradient(135deg,#7c1d1d,#b91c1c)" label="西語發音" sublabel="母音 · 子音 · 重音" mobileTouch
          active={state.showSpanishPron} onClick={() => onOpen(setters.setShowSpanishPron)} />
      ),
    },
    {
      key: "spanishGrammar", label: "西語文法", section: "spanish", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="📐" iconBg="linear-gradient(135deg,#14532d,#16a34a)" label="西語文法" sublabel="ser/estar · 代詞 · 動詞" mobileTouch
          active={state.showSpanishGrammar} onClick={() => onOpen(setters.setShowSpanishGrammar)} />
      ),
    },
    {
      key: "spanishVerbs", label: "西語動詞變位", section: "spanish", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="🧩" iconBg="linear-gradient(135deg,#7c2d12,#dc2626)" label="西語動詞變位" sublabel="完整變位查詢" mobileTouch
          active={state.showSpanishVerbs} onClick={() => onOpen(setters.setShowSpanishVerbs)} />
      ),
    },
    {
      key: "spanishVerbLibrary", label: "西語動詞庫", section: "spanish", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="📘" iconBg="linear-gradient(135deg,#8d7be9,#6550bf)" label="西語動詞庫" sublabel="全庫搜尋・完整變位" mobileTouch
          active={state.showSpanishVerbLibrary} onClick={() => onOpen(setters.setShowSpanishVerbLibrary)} />
      ),
    },
    {
      key: "spanishB2Core", label: "西班牙語 B2 等級核心動詞清單", section: "spanish", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="📗" iconBg="linear-gradient(135deg,#6c85ca,#5365ae)" label="西班牙語 B2 等級核心動詞清單" sublabel="論證・立場・讓步" mobileTouch
          active={state.showSpanishB2Core} onClick={() => onOpen(setters.setShowSpanishB2Core)} />
      ),
    },
    {
      key: "spanishMcq", label: "西語選擇題練習", section: "spanish", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="📝" iconBg="linear-gradient(135deg,#7c1d1d,#dc2626)" label="西語選擇題練習" sublabel="短文理解・動詞變位填空" mobileTouch
          active={state.showSpanishMcq} onClick={() => onOpen(setters.setShowSpanishMcq)} />
      ),
    },
    {
      key: "sloveneCourse", label: "斯洛維尼亞語 A0–A1", section: "slovene", padding: "0 10px 10px",
      render: () => (
        <NavItem icon="🇸🇮" iconBg="linear-gradient(135deg,#1e3a8a,#2b7a9b)" label="斯洛維尼亞語 A0–A1" sublabel="發音・詞彙・對話・練習" mobileTouch
          active={state.showSloveneCourse} onClick={() => onOpen(setters.setShowSloveneCourse)} />
      ),
    },
    {
      key: "customVocab", label: "自定詞彙", section: "other", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="✏️" iconBg="linear-gradient(135deg,var(--accent-hover),#7c3aed)" label="自定詞彙" sublabel="建立個人單字本" mobileTouch
          active={state.showCustomVocab} onClick={() => onOpen(setters.setShowCustomVocab)} />
      ),
    },
    {
      key: "dict", label: "字典", section: "other", padding: "0 10px 6px",
      render: () => (
        <NavItem icon="📖" iconBg="linear-gradient(135deg,#0f2e1c,#166534)" label="字典" sublabel="英・西・法・斯 A–Ž" mobileTouch
          active={state.showDict} onClick={() => onOpen(setters.setShowDict)} />
      ),
    },
    {
      key: "githubTrending", label: "GitHub 熱門", section: "other", padding: "0 10px 16px",
      render: () => (
        <NavItem icon="🔥" iconBg="linear-gradient(135deg,#1f2937,#111827)" label="GitHub 熱門" sublabel="每日新專案 Top 10" mobileTouch
          active={state.showGithubTrending} onClick={() => onOpen(setters.setShowGithubTrending)} />
      ),
    },
  ], [state, setters, onOpen]);

  const deletedSet = useMemo(() => new Set(deletedKeys), [deletedKeys]);
  const hiddenSet = useMemo(() => new Set(hiddenKeys), [hiddenKeys]);

  const visibleMain = items.filter(it => it.section === "main" && !deletedSet.has(it.key) && !hiddenSet.has(it.key));
  const visibleEnglish = items.filter(it => it.section === "english" && !deletedSet.has(it.key) && !hiddenSet.has(it.key));
  const visibleSpanish = items.filter(it => it.section === "spanish" && !deletedSet.has(it.key) && !hiddenSet.has(it.key));
  const visibleSlovene = items.filter(it => it.section === "slovene" && !deletedSet.has(it.key) && !hiddenSet.has(it.key));
  const visibleOther = items.filter(it => it.section === "other" && !deletedSet.has(it.key) && !hiddenSet.has(it.key));

  // 已隱藏的項目依點隱藏的順序放在最底
  const itemByKey = useMemo(() => new Map(items.map(it => [it.key, it])), [items]);
  const hiddenItems = hiddenKeys
    .filter(k => !deletedSet.has(k) && itemByKey.has(k))
    .map(k => itemByKey.get(k));

  const renderRow = (it, isHidden = false) => (
    <SwipeableFeatureRow
      key={it.key}
      itemKey={it.key}
      label={it.label}
      padding={isHidden ? "0 10px 6px" : it.padding}
      isOpen={openKey === it.key}
      isHidden={isHidden}
      onOpenChange={setOpenKey}
      onToggleHide={toggleHide}
      onRequestDelete={setPendingDelete}
    >
      {it.render()}
    </SwipeableFeatureRow>
  );

  const collapsedSet = useMemo(() => new Set(collapsedSections), [collapsedSections]);

  const sectionItemsMap = useMemo(() => ({
    english: visibleEnglish,
    spanish: visibleSpanish,
    slovene: visibleSlovene,
  }), [visibleEnglish, visibleSpanish, visibleSlovene]);

  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "var(--panel-alt)", overflowY: draggingSection ? "hidden" : "auto", minHeight: 0, touchAction: draggingSection ? "none" : "pan-y" }}>
      {visibleMain.map(it => renderRow(it, false))}

      {sectionOrder.map((secKey) => {
        const secItems = sectionItemsMap[secKey] || [];
        if (secItems.length === 0) return null;
        const meta = SECTION_META[secKey];
        const isCollapsed = collapsedSet.has(secKey);
        const isDragging = draggingSection === secKey;
        const isHolding = holdingSection === secKey;

        return (
          <div
            key={secKey}
            ref={(el) => {
              if (el) sectionRefs.current[secKey] = el;
              else delete sectionRefs.current[secKey];
            }}
            data-more-section={secKey}
            style={{
              position: "relative",
              zIndex: isDragging ? 20 : 1,
              borderRadius: isDragging ? 12 : 0,
              background: isDragging ? "var(--panel)" : "transparent",
              boxShadow: isDragging ? "0 8px 24px rgba(0, 0, 0, 0.16)" : "none",
              outline: isDragging ? "1.5px solid var(--accent)" : "none",
              transform: isDragging ? "scale(1.015)" : "none",
              transition: "transform 0.15s ease, box-shadow 0.15s ease, background 0.15s ease",
              margin: isDragging ? "2px 6px" : 0,
            }}
          >
            <div
              role="button"
              tabIndex={0}
              aria-expanded={!isCollapsed}
              data-more-section-header={secKey}
              data-disable-drawer-swipe="true"
              onTouchStart={(e) => {
                if (e.touches.length !== 1) return;
                lastTouchTimeRef.current = Date.now();
                const t = e.touches[0];
                startSectionHold(secKey, t.clientX, t.clientY);
              }}
              onMouseDown={(e) => {
                if (Date.now() - lastTouchTimeRef.current < 800 || e.button !== 0) return;
                startSectionHold(secKey, e.clientX, e.clientY);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
              }}
              onClick={() => {
                if (suppressSectionClickRef.current) {
                  suppressSectionClickRef.current = false;
                  return;
                }
                toggleSectionCollapse(secKey);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  toggleSectionCollapse(secKey);
                }
              }}
              style={{
                position: "relative",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                padding: "8px 14px 6px",
                cursor: isDragging ? "grabbing" : "pointer",
                userSelect: "none",
                WebkitUserSelect: "none",
                WebkitTouchCallout: "none",
                touchAction: isDragging ? "none" : "pan-y",
              }}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 600, color: isDragging ? "var(--accent)" : "var(--text-dim)", letterSpacing: "0.06em", textTransform: "uppercase" }}>
                <span>{meta.label}</span>
                {isCollapsed && (
                  <span style={{ fontSize: 10, fontWeight: 500, opacity: 0.72 }}>({secItems.length})</span>
                )}
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, color: isDragging ? "var(--accent)" : "var(--text-dim)" }}>
                {isDragging && <span style={{ fontSize: 10, fontWeight: 600 }}>上下拖曳</span>}
                {isDragging && <GripVertical size={13} aria-hidden="true" />}
                {isCollapsed ? <ChevronRight size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
              </span>
              {isHolding && (
                <span
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    left: 14,
                    right: 14,
                    bottom: 0,
                    height: 2,
                    borderRadius: 2,
                    background: "var(--accent)",
                    opacity: 0.55,
                  }}
                />
              )}
            </div>
            {!isCollapsed && secItems.map(it => renderRow(it, false))}
          </div>
        );
      })}

      {visibleOther.map(it => renderRow(it, false))}

      {hiddenItems.length > 0 && (
        <div data-more-hidden-section style={{ marginTop: 8, paddingTop: 8, paddingBottom: 12, borderTop: "1px dashed var(--border)" }}>
          <div
            role="button"
            tabIndex={0}
            aria-expanded={!hiddenCollapsed}
            onClick={() => setHiddenCollapsed(v => !v)}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setHiddenCollapsed(v => !v); } }}
            style={{ padding: "0 14px 6px", display: "flex", alignItems: "center", justifyContent: "space-between", cursor: "pointer", userSelect: "none" }}
          >
            <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
              <EyeOff size={12} style={{ color: "var(--text-dim)" }} aria-hidden="true" />
              <span style={{ fontSize: 11, fontWeight: 600, color: "var(--text-dim)", letterSpacing: "0.04em" }}>
                已隱藏（{hiddenItems.length}）
              </span>
            </span>
            <span style={{ color: "var(--text-dim)", display: "inline-flex" }}>
              {hiddenCollapsed ? <ChevronRight size={14} aria-hidden="true" /> : <ChevronDown size={14} aria-hidden="true" />}
            </span>
          </div>
          {!hiddenCollapsed && hiddenItems.map(it => renderRow(it, true))}
        </div>
      )}

      {deletedKeys.length > 0 && (
        <div style={{ padding: "8px 14px 18px", textAlign: "center" }}>
          <button
            type="button"
            onClick={restoreDeleted}
            style={{
              background: "none",
              border: "none",
              color: "var(--text-dim)",
              fontSize: 11,
              cursor: "pointer",
              textDecoration: "underline",
              padding: "4px 8px",
            }}
          >
            已刪除 {deletedKeys.length} 個功能・還原全部
          </button>
        </div>
      )}

      {pendingDelete && typeof document !== "undefined" && createPortal(
        <div
          role="alertdialog"
          aria-modal="true"
          aria-label="確認刪除功能方塊"
          onClick={() => setPendingDelete(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 2147483002,
            background: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: 16,
          }}
        >
          <div
            onClick={e => e.stopPropagation()}
            style={{
              width: "100%",
              maxWidth: 320,
              background: "var(--panel)",
              border: "1px solid var(--border)",
              borderRadius: 16,
              boxShadow: "0 20px 50px rgba(0, 0, 0, 0.28)",
              padding: "18px 20px",
              display: "flex",
              flexDirection: "column",
              gap: 12,
              fontFamily: "var(--font-body)",
            }}
          >
            <div style={{ fontWeight: 700, fontSize: 15, color: "var(--text)" }}>確認刪除</div>
            <div style={{ fontSize: 13, color: "var(--text-muted)", lineHeight: 1.6 }}>
              確定要刪除<strong style={{ color: "var(--text)" }}>「{pendingDelete.label}」</strong>功能方塊嗎？
            </div>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 }}>
              <button
                type="button"
                onClick={() => setPendingDelete(null)}
                style={{
                  padding: "8px 14px",
                  borderRadius: 10,
                  border: "1px solid var(--border)",
                  background: "var(--panel-alt)",
                  color: "var(--text)",
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                取消
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                style={{
                  padding: "8px 16px",
                  borderRadius: 10,
                  border: "none",
                  background: "#ef4444",
                  color: "#ffffff",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                }}
              >
                確認刪除
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
