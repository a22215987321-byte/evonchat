import { RULESET, validateSave } from "./engine";
export const saveKey = uid => `evonchat:town:v1:${encodeURIComponent(uid)}`;
export function readGame(storage, uid) {
  try {
    const raw = storage.getItem(saveKey(uid));
    if (!raw) return { game: null, warning: "" };
    if (raw.length > 120000) return { game: null, warning: "存檔過大，無法載入；開始新局會替換這份本機存檔。" };
    const game = JSON.parse(raw);
    // V1 had the same 32 spaces and property IDs. Keep money, deeds and turns;
    // add the jail field instead of deleting an existing first-stage match.
    if (game?.ruleset === 1 && Array.isArray(game.players)) {
      game.ruleset = RULESET;
      game.players = game.players.map(player => ({ ...player, jailedTurns: 0 }));
    }
    if (!validateSave(game, uid)) return { game: null, warning: "舊存檔不相容或已損壞；開始新局會替換這份本機存檔。" };
    return { game, warning: "" };
  } catch { return { game: null, warning: "無法讀取本機存檔。此局可能無法在重新整理後恢復。" }; }
}
export function writeGame(storage, uid, game) {
  if (!validateSave(game, uid)) return false;
  try { storage.setItem(saveKey(uid), JSON.stringify(game)); return true; } catch { return false; }
}
