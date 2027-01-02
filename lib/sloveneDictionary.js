export const SL_LETTERS = [
  "a", "b", "c", "č", "d", "e", "f", "g", "h", "i", "j", "k", "l",
  "m", "n", "o", "p", "r", "s", "š", "t", "u", "v", "z", "ž",
];

export const SL_SHARD_FILES = { č: "c-caron", š: "s-caron", ž: "z-caron" };
export const SL_PLAIN_TO_CARON = { c: "č", s: "š", z: "ž" };

export function stripSloveneStress(value = "") {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300\u0301\u0302\u0304\u0306\u030F\u0311\u0323]/g, "")
    .normalize("NFC");
}

export function stripSloveneAllDiacritics(value = "") {
  return stripSloveneStress(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC");
}

export function getSloveneShardKey(ch) {
  const cleaned = stripSloveneStress(ch).toLowerCase();
  const first = cleaned.charAt(0);
  if (first === "č" || first === "š" || first === "ž") return first;
  const base = first.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  return SL_LETTERS.includes(base) ? base : "other";
}

export function isValidSloveneQueryStart(query = "") {
  const stripped = stripSloveneStress(String(query || "").trim()).toLowerCase();
  return Boolean(stripped) && /[a-zčšžćđ]/i.test(stripped.charAt(0));
}

export function filterAndSortSloveneEntries(shardData, rawQuery = "") {
  const entries = Object.entries(shardData || {});
  if (!entries.length) return [];
  const q = String(rawQuery || "").trim().normalize("NFC").toLowerCase();
  if (!q) {
    return entries.sort(([a], [b]) => a.localeCompare(b, "sl"));
  }
  const qIsCjk = /[\u4e00-\u9fff]/.test(q);
  if (qIsCjk) {
    return entries
      .filter(([, d]) => String(d?.t || "").includes(q))
      .sort(([, da], [, db]) =>
        Number(db?.t === q) - Number(da?.t === q)
        || Number(String(db?.t || "").startsWith(q)) - Number(String(da?.t || "").startsWith(q))
        || String(da?.t || "").length - String(db?.t || "").length
      );
  }
  const qKeepCaron = stripSloveneStress(q);
  const qFolded = stripSloveneAllDiacritics(q);

  const matched = entries.filter(([w, d]) => {
    const wKeepCaron = stripSloveneStress(w).toLowerCase();
    const wFolded = stripSloveneAllDiacritics(w);
    return wKeepCaron.includes(qKeepCaron)
      || wFolded.includes(qFolded)
      || (d?.w && stripSloveneStress(d.w).toLowerCase().includes(qKeepCaron));
  });

  const rankOf = (w) => {
    const wKeepCaron = stripSloveneStress(w).toLowerCase();
    if (wKeepCaron === qKeepCaron) return 0;
    const wFolded = stripSloveneAllDiacritics(w);
    if (wFolded === qFolded) return 1;
    if (wKeepCaron.startsWith(qKeepCaron)) return 2;
    if (wFolded.startsWith(qFolded)) return 3;
    return 4;
  };

  return matched.sort(([a], [b]) => rankOf(a) - rankOf(b) || a.localeCompare(b, "sl"));
}
