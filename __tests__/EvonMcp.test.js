import {
  checkWriteRateLimit,
  decodeDoc,
  fromFirestoreValue,
  sealMcpToken,
  toFirestoreValue,
  unsealMcpToken,
} from "../lib/server/evonMcp";
import mcpHandler from "../pages/api/mcp";

function mockRes() {
  const headers = {};
  const res = {
    statusCode: 200,
    body: null,
    ended: false,
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    getHeader(k) { return headers[k.toLowerCase()]; },
    status(code) { this.statusCode = code; return this; },
    json(obj) { this.body = obj; this.ended = true; return this; },
    end() { this.ended = true; return this; },
  };
  return res;
}

describe("EvonChat MCP server & token sealing", () => {
  const prevSecret = process.env.EVON_MCP_SECRET;
  beforeAll(() => {
    process.env.EVON_MCP_SECRET = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
  });
  afterAll(() => {
    if (prevSecret === undefined) delete process.env.EVON_MCP_SECRET;
    else process.env.EVON_MCP_SECRET = prevSecret;
  });

  test("sealMcpToken and unsealMcpToken round-trip and reject tampering", () => {
    const token = sealMcpToken({ uid: "user_123", refreshToken: "rt_secret_xyz", tokenVersion: 1700000000 });
    expect(token.startsWith("evon_mcp_")).toBe(true);
    const decoded = unsealMcpToken(token);
    expect(decoded).toEqual({ uid: "user_123", refreshToken: "rt_secret_xyz", tokenVersion: 1700000000 });

    const tampered = token.slice(0, -2) + (token.endsWith("AA") ? "BB" : "AA");
    expect(() => unsealMcpToken(tampered)).toThrow();
    expect(() => unsealMcpToken("invalid_prefix")).toThrow();
  });

  test("Firestore value encoder/decoder round-trips nested values", () => {
    const sample = {
      title: "晚餐聚會",
      count: 3,
      allDay: false,
      tags: ["a", "b"],
      nested: { ok: true },
    };
    const encoded = Object.fromEntries(Object.entries(sample).map(([k, v]) => [k, toFirestoreValue(v)]));
    const doc = decodeDoc({ name: "projects/p/databases/(default)/documents/memos/m1", fields: encoded });
    expect(doc).toEqual({ id: "m1", ...sample });
    expect(fromFirestoreValue({ timestampValue: "2027-01-02T00:00:00Z" })).toBe("2027-01-02T00:00:00Z");
  });

  test("GET /api/mcp returns metadata and OPTIONS returns 204 CORS", async () => {
    const getRes = mockRes();
    await mcpHandler({ method: "GET", headers: {}, query: {} }, getRes);
    expect(getRes.statusCode).toBe(200);
    expect(getRes.body.name).toBe("evonchat-mcp");
    expect(getRes.body.toolCount).toBe(10);

    const optRes = mockRes();
    await mcpHandler({ method: "OPTIONS", headers: {}, query: {} }, optRes);
    expect(optRes.statusCode).toBe(204);
    expect(optRes.getHeader("access-control-allow-origin")).toBe("*");
  });

  test("POST /api/mcp handles initialize, tools/list, and rejects unauthenticated tools/call", async () => {
    const initRes = mockRes();
    await mcpHandler(
      { method: "POST", headers: {}, query: {}, body: { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } } },
      initRes,
    );
    expect(initRes.statusCode).toBe(200);
    expect(initRes.body.result.serverInfo.name).toBe("evonchat-mcp");
    expect(initRes.body.result.protocolVersion).toBe("2025-03-26");

    const listRes = mockRes();
    await mcpHandler(
      { method: "POST", headers: {}, query: {}, body: { jsonrpc: "2.0", id: 2, method: "tools/list", params: {} } },
      listRes,
    );
    expect(listRes.statusCode).toBe(200);
    expect(listRes.body.result.tools.length).toBe(10);

    const callRes = mockRes();
    await mcpHandler(
      { method: "POST", headers: {}, query: {}, body: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "evonchat_get_profile", arguments: {} } } },
      callRes,
    );
    expect(callRes.statusCode).toBe(401);
    expect(callRes.body.error.code).toBe(-32001);
  });

  test("write rate limiter allows 15 writes and rejects the 16th in the same minute", () => {
    const uid = "rate_test_user";
    for (let i = 0; i < 15; i++) {
      expect(checkWriteRateLimit(uid)).toBe(true);
    }
    expect(checkWriteRateLimit(uid)).toBe(false);
  });
});
