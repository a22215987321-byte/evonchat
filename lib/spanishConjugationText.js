// NFC preserves Spanish accents, ü and ñ. Do not accent-fold morphology keys.
export function normalizeSpanishQuery(value) {
  return typeof value === 'string' ? value.normalize('NFC').trim().toLocaleLowerCase('es').replace(/\s+/g, ' ') : '';
}
