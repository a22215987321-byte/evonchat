import {
  exchangeRefreshToken,
  sealMcpToken,
  verifyFirebaseIdToken,
} from "../../../lib/server/evonMcp";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const { idToken, refreshToken, tokenVersion } = req.body || {};
    if (!idToken || !refreshToken || !Number.isFinite(Number(tokenVersion)) || Number(tokenVersion) <= 0) {
      return res.status(400).json({ error: "缺少必要驗證資訊" });
    }

    const [verified, exchanged] = await Promise.all([
      verifyFirebaseIdToken(String(idToken)),
      exchangeRefreshToken(String(refreshToken)),
    ]);

    if (verified.uid !== exchanged.uid) {
      return res.status(403).json({ error: "登入憑證與帳號不一致" });
    }

    const token = sealMcpToken({
      uid: verified.uid,
      refreshToken: String(refreshToken),
      tokenVersion: Number(tokenVersion),
    });

    const host = req.headers["x-forwarded-host"] || req.headers.host || "www.evonchat.com";
    const proto = req.headers["x-forwarded-proto"] || (String(host).startsWith("localhost") ? "http" : "https");
    const mcpUrl = `${proto}://${host}/api/mcp`;

    return res.status(200).json({
      token,
      mcpUrl,
      mcpUrlWithToken: `${mcpUrl}?token=${encodeURIComponent(token)}`,
    });
  } catch (err) {
    return res.status(401).json({ error: err?.message || "無法產生 MCP 金鑰" });
  }
}
