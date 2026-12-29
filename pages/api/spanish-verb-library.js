import { searchSpanishVerbLibrary } from '../../lib/spanishVerbMasterServer';

export default function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'method-not-allowed' }); }
  const { q = '', offset = '0', limit = '24' } = req.query;
  if (typeof q !== 'string' || q.length > 100 || typeof offset !== 'string' || !/^\d{1,6}$/.test(offset)
      || typeof limit !== 'string' || !/^\d{1,3}$/.test(limit) || Number(limit) < 1 || Number(limit) > 100) {
    return res.status(400).json({ error: 'invalid-query' });
  }
  try {
    const result = searchSpanishVerbLibrary(q, { offset: Number(offset), limit: Number(limit) });
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
    return res.status(200).json(result);
  } catch (error) {
    console.error('Spanish verb library index unavailable:', error?.code || error?.name);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ error: 'verb-library-unavailable' });
  }
}
