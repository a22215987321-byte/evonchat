import { useState } from 'react';
import Head from 'next/head';
import FormattingLibrary from '../components/FormattingLibrary';

const USER = { uid: 'formatting-local-preview' };
const SAMPLE = 'Crowded with 人潮擠滿了車站。\n這一行可以單獨選取。\n\nTake your time. 慢慢來，不用急。這一段比較長，手機上會自動換行，點旁邊空白仍能選取完整的一段內容。\n\nKeep going. 繼續前進。';
const TABLE_ROWS = [['人稱', '變位'], ['Yo', 'tenía'], ['Tú', 'tenías'], ['Él/Ella/Usted', 'tenía'], ['Nosotros/as', 'teníamos'], ['Vosotros/as', 'teníais'], ['Ellos/Ellas/Ustedes', 'tenían']];
const TABLE_HTML = '<h2>Pretérito imperfecto</h2><p>表示過去持續的狀態、習慣，或描述背景。</p><table><tbody>' + TABLE_ROWS.map((row, i) => `<tr>${row.map(value => `<${i ? 'td' : 'th'}><p>${value}</p></${i ? 'td' : 'th'}>`).join('')}</tr>`).join('') + '</tbody></table><p></p>';
const TABLE_TEXT = 'Pretérito imperfecto\n\n表示過去持續的狀態、習慣，或描述背景。\n\n' + TABLE_ROWS.map(row => row.join('\t')).join('\n') + '\n';
function createPreviewRepository(stallOnce = false) {
  let rows = [{ id: 'sample', uid: USER.uid, projectId: 'default', library: 'formatting', name: 'Crowded with.txt', format: 'text', content: SAMPLE, size: new TextEncoder().encode(SAMPLE).length, folder: '', createdAt: { seconds: 1 } }];
  rows.push({ ...rows[0], id: 'table-sample', name: 'Pretérito imperfecto.txt', content: TABLE_TEXT, editorHtml: TABLE_HTML, size: new TextEncoder().encode(TABLE_TEXT + TABLE_HTML).length });
  const stalledUntil = Date.now() + (stallOnce ? 9000 : 0);
  const listeners = new Set();
  const publish = () => listeners.forEach(listener => listener(rows.map(row => ({ ...row }))));
  return {
    subscribe: (_, listener) => { if (Date.now() < stalledUntil) return () => {}; listeners.add(listener); listener([...rows]); return () => listeners.delete(listener); },
    create: async data => { const id = crypto.randomUUID(); rows.push({ ...data, id, updatedAt: { seconds: Date.now() / 1000 } }); publish(); return { id }; },
    update: async (id, data) => { rows = rows.map(row => row.id === id ? { ...row, ...data, updatedAt: { seconds: Date.now() / 1000 } } : row); publish(); },
    remove: async id => { rows = rows.filter(row => row.id !== id); publish(); },
  };
}
export default function FormattingPreview({ stallOnce = false }) {
  const [repository] = useState(() => createPreviewRepository(stallOnce));
  const [open, setOpen] = useState(true);
  return <>
    <Head><title>格式化 · 操作預覽</title><meta name="robots" content="noindex,nofollow" /></Head>
    <main style={{ padding: 24, fontFamily: 'system-ui', color: '#292936' }}><button type="button" onClick={() => setOpen(true)}>格式化</button></main>
    {open && <FormattingLibrary user={USER} repository={repository} onClose={() => setOpen(false)} />}
    <style jsx global>{`body { margin:0; background:#f5f4f9; } .theme-toggle-floating { display:none; }`}</style>
  </>;
}
export function getServerSideProps({ query }) { return process.env.NODE_ENV === 'development' ? { props: { stallOnce: query.loading === '1' } } : { notFound: true }; }
