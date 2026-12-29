import { useEffect, useState } from 'react';
import { Pencil } from 'lucide-react';
import { friendshipRepository as defaultRepository } from '../lib/friendshipRepository';
import { formatFriendshipSince } from '../lib/friendshipDate';
import useCalendarClock from '../lib/useCalendarClock';
import styles from './FriendInfoView.module.css';

export default function FriendshipSince({ myUid, friendUid, myProfile, repository = defaultRepository }) {
  const scope = `${myUid}:${friendUid}`;
  const [record, setRecord] = useState(null);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(null);
  const now = useCalendarClock();
  const custom = saved?.scope === scope ? saved.value : myProfile?.friendSinceDates?.[friendUid];
  const current = record?.scope === scope ? record : null;
  const known = formatFriendshipSince(custom, now) || formatFriendshipSince(current?.value, now);
  const today = formatFriendshipSince(now, now)?.date.replaceAll('/', '-');
  const canEdit = (myProfile?.friends || []).includes(friendUid);

  useEffect(() => {
    setEditing(false); setDraft(''); setError(''); setSaved(null); setBusy(false);
    if (!myUid || !friendUid || myUid === friendUid) return undefined;
    let live = true;
    const timeout = window.setTimeout(() => {
      if (live) setRecord(previous => previous?.scope === scope ? previous : { scope, error: true });
    }, 10000);
    const unsubscribe = repository.subscribe(myUid, friendUid, value => {
      if (!live) return;
      window.clearTimeout(timeout);
      setRecord({ scope, value });
    }, () => {
      if (!live) return;
      window.clearTimeout(timeout);
      setRecord({ scope, error: true });
    });
    return () => { live = false; window.clearTimeout(timeout); unsubscribe?.(); };
  }, [myUid, friendUid, repository, scope]);

  async function save(value) {
    if (busy) return;
    if (value !== null && !formatFriendshipSince(value, now)) {
      setError('請選擇今天或之前的有效日期'); return;
    }
    setBusy(true); setError('');
    try {
      await repository.saveDate(myUid, friendUid, value);
      setSaved({ scope, value }); setEditing(false);
    } catch { setError('儲存失敗，請再試一次'); }
    finally { setBusy(false); }
  }

  if (!myUid || !friendUid || myUid === friendUid) return null;
  return <div className={styles.since} data-friendship-since>
    <div className={styles.sinceHeading}>
      <span>認識時間</span>
      {canEdit && !editing && <button type="button" aria-label="設定認識日期" title="設定認識日期" className={styles.editDate}
        onClick={() => { setDraft(known?.date.replaceAll('/', '-') || ''); setEditing(true); setError(''); }}>
        {known ? <Pencil size={15} /> : '設定'}
      </button>}
    </div>
    {editing ? <form className={styles.dateForm} onSubmit={event => { event.preventDefault(); save(draft); }}>
      <input type="date" aria-label="認識日期" value={draft} max={today} min="1900-01-01" required disabled={busy}
        onChange={event => setDraft(event.target.value)} />
      <div className={styles.dateActions}>
        {custom && <button type="button" disabled={busy} onClick={() => save(null)}>清除</button>}
        <button type="button" disabled={busy} onClick={() => { setEditing(false); setError(''); }}>取消</button>
        <button type="submit" disabled={busy || !draft}>{busy ? '儲存中…' : '儲存'}</button>
      </div>
    </form> : known ? <div className={styles.sinceValue}>
      <time dateTime={known.dateTime}>{known.date}</time><span>已認識 {known.days} 天</span>
    </div> : <span className={styles.sinceEmpty}>{!current ? '載入中…' : current.error ? '暫時無法讀取' : '未有記錄'}</span>}
    {error && <div role="alert" className={styles.dateError}>{error}</div>}
  </div>;
}
