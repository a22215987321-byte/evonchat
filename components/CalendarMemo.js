import { useCallback, useContext, useEffect, useId, useMemo, useRef, useState } from 'react';
import { calendarRepository } from '../lib/calendarRepository';
import { createSchedule, dateKey, formatScheduleTime, isActiveCalendarSchedule, newScheduleDraft, scheduleToDraft, validateSchedule } from '../lib/calendarSchedule';
import { deleteCalendarDurationPreset, formatCalendarDuration, readCalendarDurationPresets, saveCalendarDurationPreset } from '../lib/calendarDurationPresets';
import useCalendarToday from '../lib/useCalendarToday';
import useCalendarClock from '../lib/useCalendarClock';
import useIsMobile from '../lib/useIsMobile';
import ScheduleNotificationSettings from './ScheduleNotificationSettings';
import CalendarDayPopover from './CalendarDayPopover';
import CalendarMonthPicker from './CalendarMonthPicker';
import { CalendarCloseContext } from './CalendarMobileOverlay';
import { getHongKongHoliday } from '../lib/hongKongHolidays2026';
import styles from './CalendarMemo.module.css';

const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六'];
const DURATIONS = [15, 30, 60, 90, 120, 240, 480];
const PRESETS_CHANGED = 'evonchat:calendar-duration-presets-changed';
const VALIDATION_MESSAGES = new Map([
  ['請先登入', '請先登入'],
  ['事項名稱限 1–100 字', '名稱限 1–100 字'],
  ['請選擇行程或休假', '請選擇行程或休假'],
  ['時長限 1–10080 分鐘', '時長限 1–10080 分鐘'],
  ['請選擇有效日期與時間', '請選擇有效日期與時間'],
  ['此時間因夏令時間不存在，請選其他時間', '此時間因夏令時間不存在，請另選時間'],
]);
const SAVE_ERROR_MESSAGES = new Map([
  ['permission-denied', '無法儲存（資料權限）'],
  ['unauthenticated', '登入已失效，請重新登入'],
  ['unavailable', '暫時無法連線，請稍後再試'],
  ['deadline-exceeded', '儲存逾時，請檢查連線後再試'],
  ['aborted', '排程已變更，請再試一次'],
]);
const reminderLabel = allDay => allDay
  ? '提醒：前一天 09:00、當天 07:00（以當日 09:00 為準）'
  : '提醒：前一天、開始前 2 小時';

export default function CalendarMemo({ uid, repository = calendarRepository, onClose }) {
  const { date: today, weekday: todayWeekday } = useCalendarToday();
  const isMobile = useIsMobile();
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(today);
  const [items, setItems] = useState([]);
  const [committedLeaveView, setCommittedLeaveView] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [editor, setEditor] = useState(null);
  const [memoEditor, setMemoEditor] = useState(null);
  const [deleteItem, setDeleteItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [dayPreview, setDayPreview] = useState(null);
  const [presetState, setPresetState] = useState({ uid: null, values: [] });
  const [presetNotice, setPresetNotice] = useState('');
  const [presetError, setPresetError] = useState('');
  const [showAgenda, setShowAgenda] = useState(false);
  const holidayKind = 'statutory';
  const calendarRef = useRef(null);
  const scope = useRef(0);
  const pending = useRef(null);
  const snapshotVersion = useRef(0);
  const editorRef = useRef(null);
  const deleteRef = useRef(null);
  const fieldId = useId();
  const beforeCloseRef = useContext(CalendarCloseContext);
  const leaveSelection = editor?.draft.type === 'leave' && !editor.id;
  const leaveChangeCount = leaveSelection ? editor.dates.length + (editor.removedLeaveDates?.length || 0) : 0;
  const dismissDayPreview = useCallback(() => setDayPreview(null), []);
  const durationPresets = presetState.uid === uid ? presetState.values : [];
  const durationOptions = [...new Set([...DURATIONS, ...durationPresets])].sort((a, b) => a - b);
  // Keep a draft's value even when its saved option is removed in another pane.
  const customDuration = !!editor && (editor.customDuration || !durationOptions.includes(Number(editor.draft.durationMinutes)));

  useEffect(() => {
    const refresh = () => setPresetState({ uid, values: readCalendarDurationPresets(uid) });
    refresh(); setPresetNotice(''); setPresetError('');
    window.addEventListener('storage', refresh);
    window.addEventListener(PRESETS_CHANGED, refresh);
    return () => { window.removeEventListener('storage', refresh); window.removeEventListener(PRESETS_CHANGED, refresh); };
  }, [uid]);

  useEffect(() => {
    const current = ++scope.current;
    snapshotVersion.current = 0;
    setItems([]); setCommittedLeaveView(null); setLoaded(false); setEditor(null); setMemoEditor(null); setDeleteItem(null);
    setError(''); setNotice(''); setSaving(false); setDayPreview(null); setShowAgenda(false);
    if (!uid) return undefined;
    let unsubscribe;
    try {
      unsubscribe = repository.subscribeCalendar(uid, records => {
        if (scope.current === current) { snapshotVersion.current += 1; setItems(Array.isArray(records) ? records : []); setLoaded(true); }
      }, () => {
        if (scope.current === current) { setLoaded(false); setError('無法載入日曆'); }
      });
    } catch { setError('無法載入日曆'); }
    return () => { scope.current += 1; unsubscribe?.(); };
  }, [uid, repository]);

  // An item near the bottom of a long month must not open controls off-screen.
  // Focus the form itself, not the text field, so mobile keyboards stay closed.
  useEffect(() => {
    if (!editor?.id) return;
    editorRef.current?.focus({ preventScroll: true });
    editorRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [editor?.id]);
  useEffect(() => {
    if (!deleteItem) return;
    deleteRef.current?.focus({ preventScroll: true });
    deleteRef.current?.scrollIntoView?.({ block: 'nearest' });
  }, [deleteItem]);

  const currentLeaveView = committedLeaveView?.uid === uid && committedLeaveView.scope === scope.current ? committedLeaveView : null;
  useEffect(() => {
    if (!currentLeaveView || snapshotVersion.current <= currentLeaveView.afterSnapshot) return;
    const additionsArrived = currentLeaveView.additions.every(added => items.some(item => item.id === added.id
      && item.userId === uid && item.kind === 'schedule' && item.type === 'leave' && item.date === added.date));
    const removalsArrived = currentLeaveView.removals.every(id => !items.some(item => item.id === id));
    if (additionsArrived && removalsArrived) setCommittedLeaveView(null);
  }, [items, currentLeaveView, uid]);
  const visibleItems = useMemo(() => {
    if (!currentLeaveView) return items;
    const replaced = new Set([...currentLeaveView.removals, ...currentLeaveView.additions.map(item => item.id)]);
    return [...items.filter(item => !replaced.has(item.id)), ...currentLeaveView.additions];
  }, [items, currentLeaveView]);
  const validSchedules = useMemo(() => visibleItems.filter(item => validateSchedule(item)), [visibleItems]);
  const nowMs = useCalendarClock(validSchedules, isMobile);
  // Expiry only changes the phone's read model. Cloud records and desktop
  // history remain available, and legacy memos keep their existing behavior.
  const schedules = useMemo(() => isMobile
    ? validSchedules.filter(item => isActiveCalendarSchedule(item, nowMs))
    : validSchedules, [validSchedules, isMobile, nowMs]);
  const previewItems = schedules.filter(item => item.date === dayPreview?.date)
    .sort((a, b) => a.startsAtMs - b.startsAtMs || a.title.localeCompare(b.title));
  const previewOpen = !!dayPreview && dayPreview.uid === uid && !editor && previewItems.length > 0;
  useEffect(() => {
    // A removed last item must not cause the card to reappear on a later sync.
    if (dayPreview && !previewOpen) setDayPreview(null);
  }, [dayPreview, previewOpen]);
  const memos = useMemo(() => items.filter(item => item.kind !== 'schedule' && typeof item.date === 'string' && typeof item.text === 'string'), [items]);
  const allSchedules = [...schedules].sort((a, b) => a.startsAtMs - b.startsAtMs || a.title.localeCompare(b.title));
  const memo = memos.find(item => item.date === selected);
  const firstDay = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
  const dayCount = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const days = [...Array(firstDay).fill(null), ...Array.from({ length: dayCount }, (_, i) => i + 1)];
  const selectedHoliday = getHongKongHoliday(selected, holidayKind);

  async function prepareClose() {
    if (saving || pending.current === scope.current) return false;
    if (leaveSelection && leaveChangeCount) return saveSchedule();
    return true;
  }
  useEffect(() => {
    if (!beforeCloseRef) return;
    beforeCloseRef.current = prepareClose;
    return () => { if (beforeCloseRef.current === prepareClose) beforeCloseRef.current = null; };
  });
  async function requestClose() {
    if (await prepareClose()) onClose?.();
  }

  function closeEditors() {
    setEditor(null); setMemoEditor(null); setDeleteItem(null); setError(''); setNotice(''); setDayPreview(null);
    setPresetNotice(''); setPresetError('');
  }
  function releaseCommittedSchedule(id) {
    setCommittedLeaveView(previous => {
      if (!previous || previous.uid !== uid || previous.scope !== scope.current) return previous;
      if (!previous.additions.some(item => item.id === id) && !previous.removals.includes(id)) return previous;
      const additions = previous.additions.filter(item => item.id !== id), removals = previous.removals.filter(value => value !== id);
      return additions.length || removals.length ? { ...previous, additions, removals } : null;
    });
  }
  function selectDate(value, anchor, keyboard) {
    if (saving || pending.current === scope.current) return;
    setSelected(value); setError(''); setNotice('');
    if (editor) {
      setDayPreview(null);
      if (leaveSelection) {
        const savedLeave = schedules.some(item => item.date === value && item.type === 'leave');
        const removed = editor.removedLeaveDates || [];
        const changed = editor.dates.includes(value) || removed.includes(value);
        if (!changed && leaveChangeCount >= 62) { setError('每次最多選擇 62 天'); return; }
        setEditor(current => {
          const dates = current.dates.filter(date => date !== value);
          const removedDates = (current.removedLeaveDates || []).filter(date => date !== value);
          if (savedLeave) {
            if (!current.removedLeaveDates?.includes(value)) removedDates.push(value);
          } else if (!current.dates.includes(value)) dates.push(value);
          return { ...current, dates: dates.sort(), removedLeaveDates: removedDates.sort() };
        });
        return;
      }
      const hasDate = editor.dates.includes(value);
      if (!hasDate && !editor.id && editor.dates.length >= 62) { setError('每次最多選擇 62 天'); return; }
      setEditor(current => {
        if (!current) return current;
        const alreadySelected = current.dates.includes(value);
        if (!alreadySelected && !current.id && current.dates.length >= 62) return current;
        return { ...current, dates: alreadySelected ? current.dates.filter(date => date !== value) : current.id ? [value] : [...current.dates, value].sort() };
      });
    } else {
      setMemoEditor(null); setDeleteItem(null);
      const canPreview = schedules.some(item => item.date === value);
      setDayPreview(current => canPreview && current?.date !== value ? { date: value, anchor, uid, keyboard } : null);
    }
  }
  function changeMonth(next) {
    if (saving) return;
    setMonth(next); setSelected(dateKey(next)); setMemoEditor(null); setDeleteItem(null); setError(''); setNotice(''); setDayPreview(null);
  }
  function openSchedule(item) {
    closeEditors();
    setShowAgenda(false);
    const draft = scheduleToDraft(item);
    const [year, monthNumber] = item.date.split('-').map(Number);
    setSelected(item.date); setMonth(new Date(year, monthNumber - 1, 1));
    setEditor({ id: item.id, dates: [item.date], draft, customDuration: !durationOptions.includes(draft.durationMinutes) });
  }
  function chooseType(type) {
    if (saving || pending.current === scope.current) return;
    if (type === 'leave' && editor?.draft.type === 'leave') {
      if (editor.dates.length || editor.removedLeaveDates?.length) saveSchedule();
      else { closeEditors(); setShowAgenda(false); }
      return;
    }
    setMemoEditor(null); setDeleteItem(null); setError(''); setNotice(''); setDayPreview(null); setShowAgenda(false);
    setPresetNotice(''); setPresetError('');
    setEditor(current => {
      if (current?.draft.type === type) return current;
      const draft = current?.draft || newScheduleDraft(selected);
      const title = type === 'leave' ? draft.title || '休假' : draft.title === '休假' ? '' : draft.title;
      return { id: current?.id, dates: current?.dates || [], removedLeaveDates: [], customDuration: current?.customDuration || false,
        draft: { ...draft, type, title, allDay: type === 'leave', time: draft.time === '00:00' ? '09:00' : draft.time } };
    });
  }
  function updateDraft(patch, editingCustomDuration = false) {
    setPresetNotice(''); setPresetError('');
    setEditor(current => ({ ...current, ...(editingCustomDuration ? { customDuration: true } : {}), draft: { ...current.draft, ...patch } }));
  }
  function saveDurationPreset() {
    if (!uid || !editor || saving) return;
    const minutes = Number(editor.draft.durationMinutes);
    setPresetNotice(''); setPresetError('');
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 10080) { setPresetError('時長限 1–10080 分鐘'); return; }
    if (durationPresets.includes(minutes)) { setEditor(current => ({ ...current, customDuration: false })); setPresetNotice('已在常用時長'); return; }
    if (durationPresets.length >= 12) { setPresetError('最多儲存 12 個常用時長'); return; }
    try {
      setPresetState({ uid, values: saveCalendarDurationPreset(uid, minutes) });
      setEditor(current => current ? { ...current, customDuration: false } : current);
      window.dispatchEvent(new window.Event(PRESETS_CHANGED));
      setPresetNotice('常用時長已儲存');
    } catch { setPresetError('無法儲存常用時長，請檢查瀏覽器儲存設定'); }
  }
  function removeDurationPreset(minutes) {
    if (!uid || saving) return;
    setPresetNotice(''); setPresetError('');
    try {
      setPresetState({ uid, values: deleteCalendarDurationPreset(uid, minutes) });
      window.dispatchEvent(new window.Event(PRESETS_CHANGED));
      setPresetNotice('常用時長已刪除');
    } catch { setPresetError('無法刪除常用時長，請再試一次'); }
  }
  async function commit(action, onSuccess, message) {
    if (saving || !uid || !loaded || pending.current === scope.current) return false;
    const current = scope.current;
    pending.current = current;
    setSaving(true); setError(''); setNotice('');
    try {
      const result = await action();
      if (scope.current === current) { onSuccess(result); setNotice(message); return true; }
    } catch (saveError) {
      const code = typeof saveError?.code === 'string' ? saveError.code.replace(/^firestore\//, '') : '';
      if (scope.current === current) setError(SAVE_ERROR_MESSAGES.get(code) || '儲存失敗，請再試一次');
    } finally {
      if (pending.current === current) pending.current = null;
      if (scope.current === current) setSaving(false);
    }
    return false;
  }
  async function saveSchedule(event) {
    event?.preventDefault();
    if (!editor || saving || !loaded || pending.current === scope.current) return false;
    const { draft, id, dates } = editor;
    if (leaveSelection && editor.removedLeaveDates?.length) {
      const removeDates = new Set(editor.removedLeaveDates);
      const remove = validSchedules.filter(item => item.type === 'leave' && removeDates.has(item.date)).map(({ id, date }) => ({ id, date }));
      const addDates = dates.filter(date => !validSchedules.some(item => item.type === 'leave' && item.date === date));
      const afterSnapshot = snapshotVersion.current;
      let addedSchedules;
      try { addedSchedules = addDates.map(date => createSchedule({ ...newScheduleDraft(date), type: 'leave', title: '休假', allDay: true }, { uid })); }
      catch (validationError) { setError(VALIDATION_MESSAGES.get(validationError?.message) || '請檢查日期與時間'); return false; }
      return commit(() => repository.applyCalendarLeaveChanges(uid, { addDates, remove }), result => {
        // The write acknowledgement may precede its query snapshot. Keep the
        // committed dates visible until that subscription confirms the change.
        const ids = result?.addedIds;
        if (Array.isArray(ids) && ids.length === addedSchedules.length && ids.every(id => typeof id === 'string' && id)) {
          setCommittedLeaveView(previous => {
            const previousView = previous?.uid === uid && previous.scope === scope.current ? previous : null;
            const removals = new Set([...(previousView?.removals || []), ...remove.map(item => item.id)]);
            const additions = [...(previousView?.additions || []).filter(item => !removals.has(item.id)),
              ...addedSchedules.map((item, index) => ({ ...item, id: ids[index] }))];
            additions.forEach(item => removals.delete(item.id));
            return { uid, scope: scope.current, additions, removals: [...removals], afterSnapshot };
          });
        }
        setEditor(null); setShowAgenda(false);
      }, '已儲存');
    }
    if (!dates.length) { setError('請選擇日期'); return; }
    const inputs = dates.filter(date => !leaveSelection || !validSchedules.some(item => item.type === 'leave' && item.date === date))
      .map(date => ({ ...draft, date, durationMinutes: Number(draft.durationMinutes) }));
    if (!inputs.length) { setEditor(null); setShowAgenda(false); return true; }
    try {
      // Validate locally before the write; only known, user-facing model errors
      // are mapped to UI text. Repository errors still use the safe generic text.
      inputs.forEach(input => createSchedule(input, { uid }));
    } catch (validationError) {
      setError(VALIDATION_MESSAGES.get(validationError?.message) || '請檢查日期與時間');
      return;
    }
    return commit(() => id ? repository.saveCalendarSchedule(uid, inputs[0], id) : repository.saveCalendarSchedules(uid, inputs), () => {
      if (id) releaseCommittedSchedule(id);
      // Finishing a save must not navigate away from the calendar the user is
      // looking at, including a selection spanning more than one month.
      setEditor(null); setShowAgenda(false);
    }, dates.length > 1 ? `已儲存 ${dates.length} 天` : '已儲存');
  }

  return (
    <section ref={calendarRef} className={`cal-inner ${styles.calendar} ${showAgenda ? styles.agendaMode : ''}`} aria-label="日曆排程" data-calendar data-calendar-skin="white" data-calendar-panel-open={showAgenda ? '' : undefined}>
      <header className={`${styles.monthHeader} ${onClose ? styles.mobileHeader : ''}`} data-calendar-mobile-header={onClose ? '' : undefined} data-calendar-sheet-handle>
        <button className={styles.agendaToggle} type="button" aria-label="排程" aria-expanded={showAgenda} aria-controls={`${fieldId}-saved-agenda`}
          onClick={() => { setShowAgenda(value => !value); setDayPreview(null); setDeleteItem(null); }}>排程</button>
        <div className={styles.headerTypes} role="group" aria-label="事項類型">
          <button type="button" className={`${styles.typeButton} ${styles.leaveType}`} aria-pressed={editor?.draft.type === 'leave'} disabled={!uid || !loaded || saving} onClick={() => chooseType('leave')}>休假</button>
          <button type="button" className={`${styles.typeButton} ${styles.taskType}`} aria-pressed={editor?.draft.type === 'event'} disabled={!uid || saving} onClick={() => chooseType('event')}>任務</button>
        </div>
        <CalendarMonthPicker value={month} onChange={changeMonth} disabled={saving} />
        {onClose && <button className={styles.closeButton} type="button" aria-label="關閉排程" disabled={saving} onClick={requestClose}>×</button>}
      </header>
      {showAgenda && <section id={`${fieldId}-saved-agenda`} tabIndex={-1} className={styles.savedAgenda} aria-label="所有排程">
        <div className={styles.agendaGrip} data-calendar-sheet-handle aria-hidden="true"><span /></div>
        {deleteItem && <div ref={deleteRef} tabIndex={-1} className={styles.confirm} role="alertdialog" aria-label="確認刪除行程">
          <span>刪除「{deleteItem.title}」？</span>
          <div className={styles.actions}>
            <button type="button" className={styles.smallButton} disabled={saving} onClick={() => setDeleteItem(null)}>取消</button>
            <button type="button" className={styles.dangerButton} disabled={saving} onClick={() => commit(() => repository.deleteCalendarSchedule(uid, deleteItem.id), () => { releaseCommittedSchedule(deleteItem.id); setDeleteItem(null); }, '已刪除')}>確認刪除</button>
          </div>
        </div>}
        <div className={styles.events} data-calendar-events tabIndex={0} aria-label="已儲存排程">
          {allSchedules.map(item => <div key={item.id} className={`${styles.event} ${item.type === 'leave' ? styles.leaveEvent : styles.taskEvent}`} data-schedule-id={item.id}>
            <button type="button" className={styles.eventMain} aria-label={`編輯 ${item.title}`} disabled={saving || !!editor} onClick={() => openSchedule(item)}>
              <span className={styles.eventTitle}>{item.title}</span>
              <span className={styles.eventMeta}>{item.type === 'leave' ? '休假' : '任務'} · {item.date.replaceAll('-', '/')}</span>
              <span className={styles.eventMeta}>{item.allDay ? '全天 · 00:00–24:00' : formatScheduleTime(item)}</span>
              {!item.allDay && <span className={styles.eventMeta}>時長 · {formatCalendarDuration(item.durationMinutes)}</span>}
            </button>
            <div className={styles.eventActions}>
              <button type="button" className={styles.smallButton} aria-label={`修改 ${item.title}`} disabled={saving || !!editor} onClick={() => openSchedule(item)}>編輯</button>
              <button type="button" className={styles.smallButton} aria-label={`刪除 ${item.title}`} disabled={saving || !!editor} onClick={() => { setDayPreview(null); setDeleteItem(item); setError(''); setNotice(''); }}>刪除</button>
            </div>
          </div>)}
          {!allSchedules.length && <p className={styles.emptyAgenda}>尚無排程</p>}
        </div>
        {error && <div className={styles.error} role="alert">{error}</div>}
        <span className={styles.notice} role="status">{notice}</span>
      </section>}
      {editor && editor.dates.length > 0 && <div className={styles.dateSelection} data-calendar-selection hidden={showAgenda} role="group" aria-label="已選日期">
        <div className={styles.selectedDates}>
          {editor.dates.map(date => <button key={date} type="button" disabled={saving} aria-label={`移除所選 ${date}`}
            onClick={() => setEditor(current => ({ ...current, dates: current.dates.filter(value => value !== date) }))}>{date.slice(5).replace('-', '/')} ×</button>)}
        </div>
      </div>}
      <div className={styles.grid} aria-label="日期" hidden={showAgenda}>
        {WEEKDAYS.map((day, index) => <span className={`${styles.weekday} ${index === todayWeekday ? styles.todayWeekday : ''}`} key={day}
          data-calendar-weekday={index} data-calendar-today-weekday={index === todayWeekday ? '' : undefined}
          aria-label={index === todayWeekday ? `今天星期${day}` : undefined}>{day}</span>)}
        {days.map((day, index) => {
          if (!day) return <span key={`blank-${index}`} />;
          const date = dateKey(new Date(month.getFullYear(), month.getMonth(), day));
          const holiday = getHongKongHoliday(date, holidayKind);
          const removingLeave = leaveSelection && editor.removedLeaveDates?.includes(date);
          const dateItems = schedules.filter(item => item.date === date && !(removingLeave && item.type === 'leave'));
          const picked = editor ? editor.dates.includes(date) || (leaveSelection && dateItems.some(item => item.type === 'leave')) : selected === date;
          const neutralTrial = day === 1 && dateItems.length === 0 && !(editor && picked);
          // A picked leave is a draft preview until confirmed. Do not classify
          // it as a saved plan, or mix it into an existing task's saved color.
          const savedItems = editor && picked && editor.id ? dateItems.filter(item => item.id !== editor.id) : dateItems;
          const draftLeave = !!(editor && editor.dates.includes(date) && editor.draft.type === 'leave');
          const hasLeave = savedItems.some(item => item.type === 'leave');
          const hasTask = savedItems.some(item => item.type === 'event') || !!(editor && picked && editor.draft.type === 'event');
          const dayType = hasLeave && hasTask ? 'mixed' : hasLeave ? 'leave' : hasTask ? 'event' : '';
          const holidayNameId = `${fieldId}-holiday-${date}`;
          return <button key={date} type="button" aria-label={date} aria-pressed={picked} aria-current={date === today ? 'date' : undefined}
            aria-expanded={!editor && dateItems.length ? previewOpen && dayPreview.date === date : undefined}
            aria-controls={previewOpen && dayPreview.date === date ? `${fieldId}-day-preview` : undefined}
            className={`${styles.day} ${date === today ? styles.today : ''} ${picked ? styles.selectedDay : ''} ${dayType === 'mixed' ? styles.mixedDay : dayType === 'leave' ? styles.leaveDay : dayType === 'event' ? styles.taskDay : ''} ${draftLeave ? styles.draftLeaveDay : ''} ${!editor && picked ? styles.browseSelected : ''} ${neutralTrial ? styles.neutralTrial : ''}`}
            disabled={saving} onClick={event => selectDate(date, event.currentTarget, event.detail === 0)} data-calendar-date={date} data-calendar-neutral-trial={neutralTrial ? '' : undefined}
            data-calendar-day-type={dayType || undefined} data-calendar-draft-type={draftLeave ? 'leave' : undefined} data-calendar-holiday={holiday ? holidayKind : undefined} data-calendar-holiday-conditional={holiday?.conditional ? '' : undefined}
            title={[holiday ? `${holiday.name}${holiday.conditional ? '（由僱主擇一）' : ''}` : '', dayType === 'mixed' ? '休假＋任務' : ''].filter(Boolean).join(' · ') || undefined}
            aria-description={[draftLeave ? '已選休假日期，確認後儲存' : '', dayType === 'mixed' ? '同日有休假及任務' : ''].filter(Boolean).join(' · ') || undefined}
            aria-describedby={holiday ? `${holidayNameId}${picked ? ` ${fieldId}-holiday` : ''}` : undefined}>
            <span className={`${styles.dayNumber} ${editor && picked ? styles.pickedNumber : ''} ${holiday ? styles.holidayNumber : ''}`}>{day}</span>
            {holiday && <span id={holidayNameId} className={styles.holidayName} data-calendar-holiday-name>{holiday.name}{holiday.conditional ? '＊' : ''}</span>}
            {editor && picked ? <span className={styles.tick} aria-hidden="true">✓</span> : date !== today && (dateItems.length > 0 || memos.some(item => item.date === date && item.text.trim())) && <span className={styles.marker} aria-label="有事項" />}
          </button>;
        })}
      </div>
      {!showAgenda && selectedHoliday && <p id={`${fieldId}-holiday`} className={styles.selectedHoliday} data-calendar-selected-holiday>
        {selected.slice(5).replace('-', '/')} · {selectedHoliday.name}{selectedHoliday.conditional ? '（由僱主擇一）' : ''}
      </p>}
      {previewOpen && <CalendarDayPopover key={dayPreview.date} id={`${fieldId}-day-preview`} date={dayPreview.date}
        anchor={dayPreview.anchor} calendar={calendarRef.current} items={previewItems} keyboard={dayPreview.keyboard} onDismiss={dismissDayPreview} />}
      <div className={styles.agenda} hidden={showAgenda}>
        {editor && <form ref={editorRef} tabIndex={-1} className={`${styles.editor} ${editor.draft.type === 'leave' ? styles.leaveEditor : styles.taskEditor}`} aria-label={editor.id ? '編輯行程' : '新增行程'} aria-description={reminderLabel(editor.draft.allDay)} onSubmit={saveSchedule}>
          <fieldset disabled={saving}>
            {(editor.draft.type === 'event' || editor.id) && <label className={styles.field} htmlFor={`${fieldId}-title`}><span className={styles.fieldLabel} id={`${fieldId}-title-label`}>事項</span>
              <textarea className={styles.taskInput} id={`${fieldId}-title`} aria-labelledby={`${fieldId}-title-label`} value={editor.draft.title} onChange={event => updateDraft({ title: event.target.value })} maxLength={100} rows={2} placeholder="輸入事項" required />
            </label>}
            {!editor.draft.allDay && <div className={styles.timeFields}>
              <label className={styles.field} htmlFor={`${fieldId}-time`}><span className={styles.fieldLabel} id={`${fieldId}-time-label`}>開始</span>
                <input id={`${fieldId}-time`} aria-labelledby={`${fieldId}-time-label`} type="time" step="60" value={editor.draft.time} onChange={event => updateDraft({ time: event.target.value })} required />
              </label>
              <label className={styles.field} htmlFor={`${fieldId}-duration`}><span className={styles.fieldLabel} id={`${fieldId}-duration-label`}>時長</span>
                <select id={`${fieldId}-duration`} aria-labelledby={`${fieldId}-duration-label`} value={customDuration ? 'custom' : editor.draft.durationMinutes} onChange={event => {
                  const customDuration = event.target.value === 'custom';
                  setPresetNotice(''); setPresetError('');
                  setEditor(current => ({ ...current, customDuration, draft: { ...current.draft, durationMinutes: customDuration ? current.draft.durationMinutes : Number(event.target.value) } }));
                }}>
                  {durationOptions.map(value => <option key={value} value={value}>{formatCalendarDuration(value)}</option>)}
                  <option value="custom">自訂</option>
                </select>
              </label>
            </div>}
            {!editor.draft.allDay && customDuration && <label className={styles.field} htmlFor={`${fieldId}-custom`}><span className={styles.fieldLabel}>自訂分鐘</span>
              <input id={`${fieldId}-custom`} type="number" inputMode="numeric" min="1" max="10080" step="1" value={editor.draft.durationMinutes} onChange={event => updateDraft({ durationMinutes: event.target.value }, true)} required />
            </label>}
            {editor.draft.type === 'event' && !editor.draft.allDay && <div className={styles.presets} role="group" aria-label="常用時長">
              <button type="button" className={styles.smallButton} aria-label="儲存常用時長" onClick={saveDurationPreset}>＋ 儲存常用時長</button>
              {durationPresets.includes(Number(editor.draft.durationMinutes)) && <button type="button" className={styles.removePreset}
                aria-label={`刪除常用時長 ${formatCalendarDuration(Number(editor.draft.durationMinutes))}`}
                onClick={() => removeDurationPreset(Number(editor.draft.durationMinutes))}>刪除此常用時長</button>}
              {presetError && <span className={styles.error} role="alert">{presetError}</span>}
              {presetNotice && <span className={styles.notice} role="status">{presetNotice}</span>}
            </div>}
            {error && <div className={styles.error} role="alert">{error}</div>}
            <div className={`${styles.actions} ${styles.editorActions}`}>
              <button type="button" className={styles.smallButton} onClick={() => setEditor(null)}>取消</button>
              <button type="submit" className={styles.saveButton} disabled={leaveSelection ? !leaveChangeCount : !editor.dates.length}>{saving ? '儲存中…' : '確定'}</button>
            </div>
          </fieldset>
        </form>}
        <div className={styles.dayHeader}>
          <button type="button" className={styles.smallButton} aria-label="編輯備忘" disabled={!uid || saving || !!editor} onClick={() => { closeEditors(); setMemoEditor({ date: selected, text: memo?.text || '' }); }}>{selected.slice(5).replace('-', '/')} 備忘</button>
        </div>
        <div className={styles.events}>
          {!editor && !memoEditor && !!memo?.text.trim() && <button type="button" className={styles.memoPreview} aria-label="編輯當日備忘" disabled={saving} onClick={() => { closeEditors(); setMemoEditor({ date: selected, text: memo.text }); }}>
            <span>{selected.slice(5).replace('-', '/')} 備忘</span><span>{memo.text}</span>
          </button>}
        </div>
        {memoEditor && <form className={styles.editor} aria-label="編輯備忘" onSubmit={event => {
          event.preventDefault();
          commit(() => repository.saveLegacyMemo(uid, memoEditor.date, memoEditor.text), () => setMemoEditor(null), '備忘已儲存');
        }}>
          <fieldset disabled={saving}>
            <label className={styles.field} htmlFor={`${fieldId}-memo`}><span>備忘</span>
              <textarea id={`${fieldId}-memo`} value={memoEditor.text} onChange={event => setMemoEditor(current => ({ ...current, text: event.target.value }))} maxLength={10000} rows={3} autoFocus />
            </label>
            <div className={styles.actions}>
              <button type="button" className={styles.smallButton} onClick={() => setMemoEditor(null)}>取消</button>
              <button type="submit" className={styles.saveButton}>{saving ? '儲存中…' : '儲存'}</button>
            </div>
          </fieldset>
        </form>}
        {!editor && error && <div className={styles.error} role="alert">{error}</div>}
        <span className={styles.notice} role="status">{notice}</span>
      </div>
      <div className={styles.notifications} hidden={showAgenda}><ScheduleNotificationSettings uid={uid} preview={repository !== calendarRepository} /></div>
    </section>
  );
}
