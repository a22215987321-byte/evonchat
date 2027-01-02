import crypto from "node:crypto";

const PROJECT_ID = "my-chat-app-24641";
const FIREBASE_WEB_API_KEY = process.env.FIREBASE_WEB_API_KEY || "AIzaSyBATCKKV9bqDaBeWTxehvc9i3vg4hQ8I9w";
const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${PROJECT_ID}/databases/(default)/documents`;
const TOKEN_PREFIX = "evon_mcp_";

// In-memory sliding window rate limiter for MCP write tools (per user, per instance)
const WRITE_WINDOW_MS = 60_000;
const WRITE_LIMIT_PER_WINDOW = 15;
const writeBuckets = new Map();

export function checkWriteRateLimit(uid) {
  const now = Date.now();
  const prev = writeBuckets.get(uid) || [];
  const recent = prev.filter(ts => now - ts < WRITE_WINDOW_MS);
  if (recent.length >= WRITE_LIMIT_PER_WINDOW) {
    writeBuckets.set(uid, recent);
    return false;
  }
  recent.push(now);
  writeBuckets.set(uid, recent);
  return true;
}

function getSealKey() {
  const raw = process.env.EVON_MCP_SECRET?.trim();
  if (!raw) throw new Error("EVON_MCP_SECRET 尚未設定");
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, "hex");
  return crypto.createHash("sha256").update(raw, "utf8").digest();
}

export function sealMcpToken({ uid, refreshToken, tokenVersion }) {
  const key = getSealKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const plaintext = Buffer.from(JSON.stringify({ u: uid, r: refreshToken, v: Number(tokenVersion) }), "utf8");
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return TOKEN_PREFIX + Buffer.concat([iv, tag, encrypted]).toString("base64url");
}

export function unsealMcpToken(token) {
  const str = String(token || "").trim();
  if (!str.startsWith(TOKEN_PREFIX)) throw new Error("無效的 EvonChat MCP 金鑰格式");
  const raw = Buffer.from(str.slice(TOKEN_PREFIX.length), "base64url");
  if (raw.length < 29) throw new Error("無效的 EvonChat MCP 金鑰");
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(12, 28);
  const ciphertext = raw.subarray(28);
  const key = getSealKey();
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
  const data = JSON.parse(plain);
  if (!data?.u || !data?.r || !Number.isFinite(Number(data?.v))) {
    throw new Error("金鑰內容不完整");
  }
  return { uid: String(data.u), refreshToken: String(data.r), tokenVersion: Number(data.v) };
}

export async function verifyFirebaseIdToken(idToken) {
  const res = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ idToken }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.users?.[0]?.localId) {
    throw new Error("登入驗證失敗，請重新登入後再試");
  }
  return {
    uid: String(data.users[0].localId),
    email: String(data.users[0].email || ""),
  };
}

export async function exchangeRefreshToken(refreshToken) {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
  const res = await fetch(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.id_token || !data?.user_id) {
    throw new Error("金鑰已過期或失效，請到 EvonChat 重新產生金鑰");
  }
  return {
    uid: String(data.user_id),
    idToken: String(data.id_token),
  };
}

/* ---------- Firestore REST Value Encoding / Decoding ---------- */
export function toFirestoreValue(val) {
  if (val === null || val === undefined) return { nullValue: null };
  if (typeof val === "boolean") return { booleanValue: val };
  if (typeof val === "number") {
    if (Number.isInteger(val) && Number.isSafeInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === "string") return { stringValue: val };
  if (val instanceof Date) return { timestampValue: val.toISOString() };
  if (Array.isArray(val)) {
    return { arrayValue: { values: val.map(toFirestoreValue) } };
  }
  if (typeof val === "object") {
    if (val.__timestampIso) return { timestampValue: val.__timestampIso };
    const fields = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) fields[k] = toFirestoreValue(v);
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function fromFirestoreValue(v) {
  if (!v || typeof v !== "object") return null;
  if ("nullValue" in v) return null;
  if ("booleanValue" in v) return Boolean(v.booleanValue);
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("stringValue" in v) return v.stringValue;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (v.arrayValue?.values || []).map(fromFirestoreValue);
  if ("mapValue" in v) {
    const out = {};
    for (const [k, val] of Object.entries(v.mapValue?.fields || {})) {
      out[k] = fromFirestoreValue(val);
    }
    return out;
  }
  return null;
}

export function decodeDoc(docObj) {
  if (!docObj || !docObj.name) return null;
  const parts = docObj.name.split("/");
  const id = parts[parts.length - 1];
  const out = { id };
  for (const [k, v] of Object.entries(docObj.fields || {})) {
    out[k] = fromFirestoreValue(v);
  }
  return out;
}

export function toFirestoreFields(obj) {
  const fields = {};
  for (const [k, v] of Object.entries(obj || {})) {
    if (v !== undefined) fields[k] = toFirestoreValue(v);
  }
  return fields;
}

async function firestoreFetch(idToken, urlPath, init = {}) {
  const url = urlPath.startsWith("http") ? urlPath : `${FIRESTORE_BASE}${urlPath}`;
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${idToken}`,
      "Content-Type": "application/json",
      ...(init.headers || {}),
    },
  });
  const text = await res.text();
  let json = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!res.ok) {
    const msg = json?.error?.message || `Firestore 錯誤 (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    throw err;
  }
  return json;
}

export async function fsGetDoc(idToken, docPath) {
  try {
    const data = await firestoreFetch(idToken, `/${docPath}`);
    return decodeDoc(data);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

export async function fsCreateDoc(idToken, collectionPath, dataObj) {
  const data = await firestoreFetch(idToken, `/${collectionPath}`, {
    method: "POST",
    body: JSON.stringify({ fields: toFirestoreFields(dataObj) }),
  });
  return decodeDoc(data);
}

export async function fsPatchDoc(idToken, docPath, dataObj) {
  const keys = Object.keys(dataObj || {}).filter(k => dataObj[k] !== undefined);
  const mask = keys.map(k => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&");
  const data = await firestoreFetch(idToken, `/${docPath}${mask ? `?${mask}` : ""}`, {
    method: "PATCH",
    body: JSON.stringify({ fields: toFirestoreFields(dataObj) }),
  });
  return decodeDoc(data);
}

export async function fsRunQuery(idToken, parentRelPath, structuredQuery) {
  const prefix = parentRelPath ? `/${parentRelPath}` : "";
  const rows = await firestoreFetch(idToken, `${prefix}:runQuery`, {
    method: "POST",
    body: JSON.stringify({ structuredQuery }),
  });
  if (!Array.isArray(rows)) return [];
  return rows.filter(r => r?.document).map(r => decodeDoc(r.document));
}

export async function authenticateMcpRequest(req) {
  const authHeader = String(req.headers.authorization || "").trim();
  let token = "";
  if (/^Bearer\s+/i.test(authHeader)) {
    token = authHeader.replace(/^Bearer\s+/i, "").trim();
  } else if (typeof req.query?.token === "string" && req.query.token.trim()) {
    token = req.query.token.trim();
  }
  if (!token) {
    const err = new Error("缺少 EvonChat MCP 個人金鑰（請在 Authorization Bearer 或 ?token= 提供）");
    err.status = 401;
    throw err;
  }

  let unsealed;
  try {
    unsealed = unsealMcpToken(token);
  } catch (e) {
    const err = new Error(e.message || "金鑰無效");
    err.status = 401;
    throw err;
  }

  const exchanged = await exchangeRefreshToken(unsealed.refreshToken);
  if (exchanged.uid !== unsealed.uid) {
    const err = new Error("金鑰身份不符");
    err.status = 401;
    throw err;
  }

  // Verify revocation version stored on users/{uid}
  const userDoc = await fsGetDoc(exchanged.idToken, `users/${unsealed.uid}`);
  if (!userDoc || !userDoc.mcpTokenVersion || Number(userDoc.mcpTokenVersion) !== unsealed.tokenVersion) {
    const err = new Error("此金鑰已被撤銷或更新，請到 EvonChat「個人身份證 → Muse MCP 連接器」重新複製最新金鑰");
    err.status = 401;
    throw err;
  }

  return {
    uid: unsealed.uid,
    idToken: exchanged.idToken,
    profile: userDoc,
  };
}
