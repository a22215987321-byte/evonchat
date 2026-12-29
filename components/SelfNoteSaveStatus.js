import { CheckCheck, Clock3 } from 'lucide-react';

// This is a save acknowledgement for self-notes, never a peer read receipt.
export default function SelfNoteSaveStatus({ state }) {
  if (state !== 'saved' && state !== 'saving') return null;
  const saved = state === 'saved';
  return <span data-self-note-save-state={state} aria-label={saved ? '已儲存' : '儲存中'}
    title={saved ? '已儲存到自己的筆記' : '等待儲存，尚未確認成功'}
    style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0, color: saved ? '#73c9ff' : 'var(--text-muted)', fontSize: 11 }}>
    {saved ? <CheckCheck size={16} aria-hidden="true" /> : <><Clock3 size={13} aria-hidden="true" /><span>儲存中</span></>}
  </span>;
}
