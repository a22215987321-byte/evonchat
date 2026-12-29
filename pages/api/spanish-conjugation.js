import { lookupSpanishVerbCandidates, readSpanishConjugation } from '../../lib/spanishConjugationServer';

export default function handler(req, res) {
  if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return res.status(405).json({ error: 'method-not-allowed' }); }
  const { q, lemma } = req.query;
  if ((q !== undefined && typeof q !== 'string') || (lemma !== undefined && typeof lemma !== 'string')
      || (q !== undefined && lemma !== undefined) || (q?.length || lemma?.length || 0) > 100) {
    return res.status(400).json({ error: 'invalid-query' });
  }
  try {
    const result = lemma !== undefined ? readSpanishConjugation(lemma) : lookupSpanishVerbCandidates(q || '');
    res.setHeader('Cache-Control', 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800');
    if (!result) return res.status(404).json({ error: 'not-found' });
    return res.status(200).json(result);
  } catch (error) {
    console.error('Spanish conjugation dataset could not be read:', error?.code || error?.name);
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).json({ error: 'conjugation-unavailable' });
  }
}
