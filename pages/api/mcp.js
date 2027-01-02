import {
  authenticateMcpRequest,
  checkWriteRateLimit,
  fsCreateDoc,
  fsGetDoc,
  fsPatchDoc,
  fsRunQuery,
} from "../../lib/server/evonMcp";
import { createSchedule } from "../../lib/calendarSchedule";

const SERVER_INFO = {
  name: "evonchat-mcp",
  version: "1.0.0",
};

const SUPPORTED_PROTOCOL_VERSIONS = ["2025-03-26", "2024-11-05"];

const TOOLS = [
  {
    name: "evonchat_get_profile",
    description: "取得目前登入使用者在 EvonChat 的個人資料、好友清單（含 uid 與暱稱）及已加入的群組清單（含 groupId 與群組名稱）。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "evonchat_list_feed",
    description: "讀取 EvonChat 動態消息最新貼文。",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 30, description: "最多回傳幾則貼文，預設 12" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "evonchat_create_post",
    description: "以本人名義在 EvonChat 動態消息發布一則純文字貼文。",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", minLength: 1, maxLength: 3000, description: "貼文內容" },
        visibility: {
          type: "string",
          enum: ["public", "friends", "private"],
          description: "可見範圍：public（公開）、friends（僅好友）、private（僅自己），預設 friends",
        },
      },
      required: ["text"],
      additionalProperties: false,
    },
  },
  {
    name: "evonchat_list_schedules",
    description: "讀取本人在 EvonChat 行事曆中的所有排程與休假。",
    inputSchema: {
      type: "object",
      properties: {
        fromDate: { type: "string", description: "選填起始日期 YYYY-MM-DD" },
        toDate: { type: "string", description: "選填結束日期 YYYY-MM-DD" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "evonchat_create_schedule",
    description: "在本人的 EvonChat 排程行事曆新增一筆行程或休假。",
    inputSchema: {
      type: "object",
      properties: {
        title: { type: "string", minLength: 1, maxLength: 100, description: "事項名稱" },
        date: { type: "string", description: "日期 YYYY-MM-DD" },
        time: { type: "string", description: "開始時間 HH:MM（24小時制），全天時可省略" },
        durationMinutes: { type: "integer", minimum: 1, maximum: 10080, description: "時長（分鐘），預設 60" },
        type: { type: "string", enum: ["event", "leave"], description: "event（行程）或 leave（休假），預設 event" },
        allDay: { type: "boolean", description: "是否全天，預設 false" },
        timeZone: { type: "string", description: "IANA 時區，例如 Asia/Taipei，預設 Asia/Taipei" },
      },
      required: ["title", "date"],
      additionalProperties: false,
    },
  },
  {
    name: "evonchat_read_self_notes",
    description: "讀取本人在 EvonChat「自己（筆記）」裡的最新筆記訊息。",
    inputSchema: {
      type: "object",
      properties: {
        limit: { type: "integer", minimum: 1, maximum: 40, description: "最多回傳幾則筆記，預設 20" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "evonchat_add_self_note",
    description: "新增一則筆記到本人的 EvonChat「自己（筆記）」。適合保存摘要、待辦與外部網頁重點。",
    inputSchema: {
      type: "object",
      properties: {
        text: { type: "string", minLength: 1, maxLength: 4000, description: "筆記文字內容" },
      },
      required: ["text"],
      additionalProperties: false,
    },
  },
  {
    name: "evonchat_read_messages",
    description: "讀取好友私訊、群組、公共大廳或 Muse 空間（muse_space）的最新訊息。呼叫前可先用 evonchat_get_profile 取得 friend uid 或 groupId。",
    inputSchema: {
      type: "object",
      properties: {
        targetType: { type: "string", enum: ["friend", "group", "hall", "muse_space"], description: "聊天室類型（muse_space 為 Muse 空間雙欄對話，含左側 muse 與右側用戶訊息）" },
        targetId: { type: "string", description: "當 targetType 為 friend 時填入好友 uid；為 group 時填入群組 ID；hall 與 muse_space 不需填" },
        limit: { type: "integer", minimum: 1, maximum: 40, description: "最多回傳幾則訊息，預設 20" },
      },
      required: ["targetType"],
      additionalProperties: false,
    },
  },
  {
    name: "evonchat_send_message",
    description: "以本人名義發送文字訊息到指定好友私訊、群組、公共大廳，或發送 Muse 回覆至 Muse 空間左側 muse 對話框（targetType: muse_space）。敏感對外發言請先向使用者確認後再呼叫。",
    inputSchema: {
      type: "object",
      properties: {
        targetType: { type: "string", enum: ["friend", "group", "hall", "muse_space"], description: "聊天室類型（muse_space 會顯示在 Muse 空間左側 muse 對話框）" },
        targetId: { type: "string", description: "好友 uid 或群組 ID（hall 與 muse_space 免填）" },
        text: { type: "string", minLength: 1, maxLength: 2000, description: "訊息文字" },
        activity: { type: "string", enum: ["working", "walking", "resting"], description: "選填（僅 muse_space 有效）：同步切換 Muse 空間方塊內人物活動狀態" },
      },
      required: ["targetType", "text"],
      additionalProperties: false,
    },
  },
  {
    name: "evonchat_list_vocab_and_study",
    description: "讀取本人在 EvonChat 的自定詞彙本與斯洛維尼亞語學習進度（已學、收藏、錯題），方便出題或複習。",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
];

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type, Accept, Mcp-Session-Id, MCP-Protocol-Version");
  res.setHeader("Cache-Control", "no-store");
}

function rpcOk(id, result) {
  return { jsonrpc: "2.0", id: id ?? null, result };
}

function rpcError(id, code, message) {
  return { jsonrpc: "2.0", id: id ?? null, error: { code, message } };
}

function clampLimit(val, fallback, max) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(1, Math.min(max, Math.floor(n)));
}

function formatMessageList(docs) {
  return docs
    .filter(m => !m.recalled)
    .reverse()
    .map(m => ({
      id: m.id,
      senderId: m.senderId || "",
      sender: m.sender || "",
      ...(m.channel ? { channel: m.channel } : {}),
      ...(m.activity ? { activity: m.activity } : {}),
      text: m.text || (m.imageUrl ? "[圖片]" : m.videoUrl ? "[影片]" : m.audioUrl ? "[語音]" : ""),
      createdAt: m.createdAt || null,
    }));
}

async function runTool(toolName, args, ctx) {
  const { uid, idToken, profile } = ctx;
  const a = args && typeof args === "object" ? args : {};

  if (toolName === "evonchat_get_profile") {
    const friendIds = Array.isArray(profile.friends) ? profile.friends.filter(f => f && f !== uid) : [];
    const [friendDocs, groupDocs] = await Promise.all([
      Promise.all(friendIds.slice(0, 100).map(fid => fsGetDoc(idToken, `users/${fid}`).catch(() => null))),
      fsRunQuery(idToken, "", {
        from: [{ collectionId: "groups" }],
        where: {
          fieldFilter: {
            field: { fieldPath: "members" },
            op: "ARRAY_CONTAINS",
            value: { stringValue: uid },
          },
        },
        limit: 50,
      }).catch(() => []),
    ]);

    return {
      me: {
        uid,
        nickname: profile.nickname || "",
        status: profile.status || "offline",
        signature: profile.signature || "",
        bio: profile.bio || "",
      },
      friends: friendDocs.filter(Boolean).map(f => ({
        uid: f.id,
        nickname: f.nickname || "",
        status: f.status || "offline",
        signature: f.signature || "",
      })),
      groups: groupDocs.map(g => ({
        groupId: g.id,
        name: g.name || "",
        memberCount: Array.isArray(g.members) ? g.members.length : 0,
      })),
    };
  }

  if (toolName === "evonchat_list_feed") {
    const lim = clampLimit(a.limit, 12, 30);
    const friendSet = new Set(Array.isArray(profile.friends) ? profile.friends : []);
    const posts = await fsRunQuery(idToken, "", {
      from: [{ collectionId: "posts" }],
      orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
      limit: Math.min(50, lim * 2),
    });
    const visible = posts
      .filter(p => {
        const v = p.visibility || "public";
        if (p.userId === uid) return true;
        if (v === "public") return true;
        if (v === "friends") return friendSet.has(p.userId);
        return false;
      })
      .slice(0, lim)
      .map(p => ({
        id: p.id,
        authorId: p.userId,
        author: p.userNickname || "",
        text: p.text || "",
        visibility: p.visibility || "public",
        likeCount: Array.isArray(p.likes) ? p.likes.length : 0,
        hasImage: Boolean(p.imageUrl || (Array.isArray(p.imageUrls) && p.imageUrls.length)),
        createdAt: p.createdAt || null,
      }));
    return { count: visible.length, posts: visible };
  }

  if (toolName === "evonchat_create_post") {
    if (!checkWriteRateLimit(uid)) throw new Error("寫入頻率過高，請稍候一分鐘再試");
    const text = String(a.text || "").trim();
    if (!text || text.length > 3000) throw new Error("貼文內容需為 1–3000 字");
    const visibility = ["public", "friends", "private"].includes(a.visibility) ? a.visibility : "friends";
    const created = await fsCreateDoc(idToken, "posts", {
      userId: uid,
      userNickname: profile.nickname || "使用者",
      userAvatar: profile.avatar || "😊",
      userAvatarImage: profile.avatarImage || "",
      userColor: profile.color || "var(--accent)",
      text,
      imageUrl: null,
      imageUrls: [],
      videoUrl: null,
      audioUrl: null,
      thumbnailUrl: null,
      subtitles: null,
      likes: [],
      bookmarks: [],
      audioBookmarks: [],
      visibility,
      createdAt: { __timestampIso: new Date().toISOString() },
    });
    return { ok: true, postId: created.id, visibility, text };
  }

  if (toolName === "evonchat_list_schedules") {
    const docs = await fsRunQuery(idToken, "", {
      from: [{ collectionId: "memos" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "userId" },
          op: "EQUAL",
          value: { stringValue: uid },
        },
      },
      limit: 200,
    });
    const fromDate = typeof a.fromDate === "string" ? a.fromDate.trim() : "";
    const toDate = typeof a.toDate === "string" ? a.toDate.trim() : "";
    const items = docs
      .filter(d => d.kind === "schedule")
      .filter(d => (!fromDate || d.date >= fromDate) && (!toDate || d.date <= toDate))
      .sort((x, y) => Number(x.startsAtMs || 0) - Number(y.startsAtMs || 0))
      .map(d => ({
        id: d.id,
        title: d.title,
        type: d.type,
        date: d.date,
        time: d.time,
        allDay: Boolean(d.allDay),
        durationMinutes: d.durationMinutes,
        timeZone: d.timeZone,
      }));
    return { count: items.length, schedules: items };
  }

  if (toolName === "evonchat_create_schedule") {
    if (!checkWriteRateLimit(uid)) throw new Error("寫入頻率過高，請稍候一分鐘再試");
    const allDay = a.allDay === true;
    const type = a.type === "leave" ? "leave" : "event";
    const sched = createSchedule(
      {
        title: String(a.title || "").trim(),
        date: String(a.date || "").trim(),
        time: allDay ? "00:00" : String(a.time || "09:00").trim(),
        durationMinutes: Number.isInteger(Number(a.durationMinutes)) ? Number(a.durationMinutes) : 60,
        type,
        allDay,
        timeZone: typeof a.timeZone === "string" && a.timeZone.trim() ? a.timeZone.trim() : "Asia/Taipei",
      },
      { uid },
    );
    const created = await fsCreateDoc(idToken, "memos", {
      ...sched,
      updatedAt: { __timestampIso: new Date().toISOString() },
    });
    return { ok: true, scheduleId: created.id, title: sched.title, date: sched.date, time: sched.time, allDay: sched.allDay };
  }

  if (toolName === "evonchat_read_self_notes") {
    const lim = clampLimit(a.limit, 20, 40);
    const cid = `${uid}_${uid}`;
    const docs = await fsRunQuery(idToken, `private_chats/${cid}`, {
      from: [{ collectionId: "messages" }],
      orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
      limit: lim,
    });
    return { count: docs.length, notes: formatMessageList(docs) };
  }

  if (toolName === "evonchat_add_self_note") {
    if (!checkWriteRateLimit(uid)) throw new Error("寫入頻率過高，請稍候一分鐘再試");
    const text = String(a.text || "").trim();
    if (!text || text.length > 4000) throw new Error("筆記內容需為 1–4000 字");
    const cid = `${uid}_${uid}`;
    const nowIso = new Date().toISOString();
    const created = await fsCreateDoc(idToken, `private_chats/${cid}/messages`, {
      senderId: uid,
      sender: profile.nickname || "自己（筆記）",
      avatar: profile.avatar || "📝",
      senderAvatarImage: profile.avatarImage || "",
      text,
      createdAt: { __timestampIso: nowIso },
    });
    return { ok: true, noteId: created.id, text };
  }

  if (toolName === "evonchat_read_messages") {
    const lim = clampLimit(a.limit, 20, 40);
    const targetType = a.targetType;
    const targetId = String(a.targetId || "").trim();
    let parentPath = "";
    let collectionId = "messages";
    if (targetType === "hall") {
      parentPath = "";
      collectionId = "hall_messages";
    } else if (targetType === "muse_space") {
      parentPath = `private_chats/${uid}_muse`;
    } else if (targetType === "friend") {
      if (!targetId) throw new Error("請提供好友的 targetId (uid)");
      const cid = [uid, targetId].sort().join("_");
      parentPath = `private_chats/${cid}`;
    } else if (targetType === "group") {
      if (!targetId) throw new Error("請提供群組的 targetId (groupId)");
      parentPath = `groups/${targetId}`;
    } else {
      throw new Error("無效的 targetType");
    }

    const docs = await fsRunQuery(idToken, parentPath, {
      from: [{ collectionId }],
      orderBy: [{ field: { fieldPath: "createdAt" }, direction: "DESCENDING" }],
      limit: lim,
    });
    return { targetType, targetId: targetId || targetType, count: docs.length, messages: formatMessageList(docs) };
  }

  if (toolName === "evonchat_send_message") {
    if (!checkWriteRateLimit(uid)) throw new Error("寫入頻率過高，請稍候一分鐘再試");
    const targetType = a.targetType;
    const targetId = String(a.targetId || "").trim();
    const text = String(a.text || "").trim();
    if (!text || text.length > 2000) throw new Error("訊息需為 1–2000 字");

    const nowIso = new Date().toISOString();
    const msgPayload = {
      senderId: uid,
      sender: profile.nickname || "使用者",
      avatar: profile.avatar || "😊",
      senderAvatarImage: profile.avatarImage || "",
      text,
      imageUrl: "",
      videoUrl: "",
      createdAt: { __timestampIso: nowIso },
    };

    if (targetType === "muse_space") {
      const activity = ["working", "walking", "resting"].includes(a.activity) ? a.activity : undefined;
      const musePayload = {
        channel: "muse",
        senderId: uid,
        sender: "muse",
        avatar: "✨",
        senderAvatarImage: "",
        text,
        ...(activity ? { activity } : {}),
        createdAt: { __timestampIso: nowIso },
      };
      const created = await fsCreateDoc(idToken, `private_chats/${uid}_muse/messages`, musePayload);
      return { ok: true, targetType: "muse_space", channel: "muse", messageId: created.id, text, ...(activity ? { activity } : {}) };
    }
    if (targetType === "hall") {
      const created = await fsCreateDoc(idToken, "hall_messages", msgPayload);
      return { ok: true, targetType: "hall", messageId: created.id, text };
    }
    if (targetType === "friend") {
      if (!targetId) throw new Error("請提供好友的 targetId (uid)");
      const cid = [uid, targetId].sort().join("_");
      const created = await fsCreateDoc(idToken, `private_chats/${cid}/messages`, msgPayload);
      await fsPatchDoc(idToken, `private_chats/${cid}`, {
        lastMessage: text.slice(0, 50),
        lastMessageAt: { __timestampIso: nowIso },
        lastSenderId: uid,
      }).catch(() => {});
      return { ok: true, targetType: "friend", targetId, messageId: created.id, text };
    }
    if (targetType === "group") {
      if (!targetId) throw new Error("請提供群組的 targetId (groupId)");
      const created = await fsCreateDoc(idToken, `groups/${targetId}/messages`, msgPayload);
      await fsPatchDoc(idToken, `groups/${targetId}`, {
        lastMessage: text.slice(0, 50),
        lastMessageAt: { __timestampIso: nowIso },
        lastSenderId: uid,
      }).catch(() => {});
      return { ok: true, targetType: "group", targetId, messageId: created.id, text };
    }
    throw new Error("無效的 targetType");
  }

  if (toolName === "evonchat_list_vocab_and_study") {
    const lists = await fsRunQuery(idToken, "", {
      from: [{ collectionId: "vocabLists" }],
      where: {
        fieldFilter: {
          field: { fieldPath: "uid" },
          op: "EQUAL",
          value: { stringValue: uid },
        },
      },
      limit: 30,
    }).catch(() => []);

    const slv = profile.sloveneCourse || {};
    return {
      customVocabLists: lists.map(l => ({
        id: l.id,
        name: l.name || "",
        wordCount: Array.isArray(l.words) ? l.words.length : 0,
        wordsSample: Array.isArray(l.words) ? l.words.slice(0, 30) : [],
      })),
      sloveneCourse: {
        learnedCount: Object.keys(slv.learned || {}).length,
        favoriteCount: Object.keys(slv.favorites || {}).length,
        mistakeIds: Object.keys(slv.mistakes || {}),
        learnedItems: Object.values(slv.learned || {}).slice(0, 30),
        favoriteItems: Object.values(slv.favorites || {}).slice(0, 30),
      },
    };
  }

  throw new Error(`找不到工具：${toolName}`);
}

export default async function handler(req, res) {
  setCors(res);

  if (req.method === "OPTIONS") {
    return res.status(204).end();
  }

  if (req.method === "GET") {
    return res.status(200).json({
      name: SERVER_INFO.name,
      version: SERVER_INFO.version,
      transport: "streamable-http",
      protocolVersions: SUPPORTED_PROTOCOL_VERSIONS,
      auth: "Per-user Bearer token (Authorization: Bearer evon_mcp_... or ?token=evon_mcp_...)",
      toolCount: TOOLS.length,
      tools: TOOLS.map(t => ({ name: t.name, description: t.description })),
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const body = req.body;
  if (!body || typeof body !== "object") {
    return res.status(400).json(rpcError(null, -32700, "Invalid JSON-RPC payload"));
  }

  const { id, method, params } = body;

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return res.status(202).end();
  }

  if (method === "ping") {
    return res.status(200).json(rpcOk(id, {}));
  }

  if (method === "initialize") {
    const requested = params?.protocolVersion;
    const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(requested)
      ? requested
      : SUPPORTED_PROTOCOL_VERSIONS[0];
    return res.status(200).json(
      rpcOk(id, {
        protocolVersion,
        capabilities: { tools: {} },
        serverInfo: SERVER_INFO,
      }),
    );
  }

  if (method === "tools/list") {
    return res.status(200).json(rpcOk(id, { tools: TOOLS }));
  }

  if (method === "tools/call") {
    let ctx;
    try {
      ctx = await authenticateMcpRequest(req);
    } catch (err) {
      return res.status(err.status || 401).json(rpcError(id, -32001, err.message || "未授權"));
    }

    const toolName = params?.name;
    const toolArgs = params?.arguments || {};
    if (!toolName || !TOOLS.some(t => t.name === toolName)) {
      return res.status(200).json(rpcError(id, -32602, `未知的工具：${toolName}`));
    }

    try {
      const output = await runTool(toolName, toolArgs, ctx);
      return res.status(200).json(
        rpcOk(id, {
          content: [{ type: "text", text: JSON.stringify(output, null, 2) }],
          isError: false,
        }),
      );
    } catch (err) {
      return res.status(200).json(
        rpcOk(id, {
          content: [{ type: "text", text: `執行失敗：${err?.message || String(err)}` }],
          isError: true,
        }),
      );
    }
  }

  return res.status(200).json(rpcError(id, -32601, `不支援的 MCP 方法：${method}`));
}
