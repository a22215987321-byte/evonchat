import { useState } from 'react';
import Head from 'next/head';
import FormattingLibrary from '../components/FormattingLibrary';

function previewRepository() {
  let rows = [], next = 0;
  const listeners = new Set();
  const publish = () => listeners.forEach(listener => listener(rows.map(row => ({ ...row }))));
  return {
    subscribe: (_, callback) => { listeners.add(callback); callback([...rows]); return () => listeners.delete(callback); },
    create: async data => { const id = `private-${++next}`; rows.push({ ...data, id, updatedAt: { seconds: Date.now() / 1000 } }); publish(); return { id }; },
    update: async (id, data) => { rows = rows.map(row => row.id === id ? { ...row, ...data } : row); publish(); },
    remove: async id => { rows = rows.filter(row => row.id !== id); publish(); },
  };
}
export default function FormattingTemplatePreview() {
  const [repository] = useState(previewRepository);
  const [account, setAccount] = useState('A');
  const [open, setOpen] = useState(true);
  return <>
    <Head><title>學習回答模板 · 預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <main style={{ padding: 24, display: 'flex', gap: 16, fontFamily: 'system-ui' }}>
      {['A','B'].map(value => <button key={value} type="button" aria-pressed={account === value} onClick={() => setAccount(value)}>帳號 {value}</button>)}
      <button type="button" onClick={() => setOpen(true)}>格式化</button>
    </main>
    {open && <FormattingLibrary user={{ uid: `preview-${account}` }} repository={repository} onClose={() => setOpen(false)} />}
    <style jsx global>{`body { margin:0; background:#f5f4f9; } .theme-toggle-floating { display:none; }`}</style>
  </>;
}
export function getServerSideProps() { return process.env.NODE_ENV === 'development' ? { props: {} } : { notFound: true }; }
