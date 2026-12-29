import handler from "../pages/api/ai/chat";
import { AI_SKILLS, getAiSkill, getAiSkillPrompt } from "../lib/aiSkills";

const SKILL_ID = "english-learning-assistant";
const DEFAULT_SYSTEM = "你是 EVONCHAT 裡的 AI 助手，用繁體中文回覆，語氣自然親切。";
const messages = [{ role: "user", content: "Explain the word 'observe'." }];

function response() {
  return { statusCode: 200, body: null, status(code) { this.statusCode = code; return this; }, json(body) { this.body = body; return this; } };
}

const originalEnv = process.env;
const originalFetch = global.fetch;
beforeEach(() => {
  process.env = { ...originalEnv, DEEPSEEK_API_KEY: "test-deepseek", OPENROUTER_API_KEY: "test-openrouter", FREELLMAPI_BASE_URL: "https://router.example.com", FREELLMAPI_API_KEY: "test-freellm", FREELLMAPI_MODEL: "auto" };
  global.fetch = jest.fn().mockResolvedValue({ ok: true, headers: { get: () => null }, json: async () => ({ choices: [{ message: { content: "Observe means to watch carefully.", reasoning_content: "test reasoning" } }] }) });
});
afterEach(() => { process.env = originalEnv; global.fetch = originalFetch; });

test("built-in skill retains the supplied learning template and observe example", () => {
  expect(AI_SKILLS).toHaveLength(1);
  const skill = getAiSkill(SKILL_ID);
  expect(skill.name).toBe("English Learning Assistant");
  for (const phrase of ["词汇辨析", "词根词缀", "动词变位与语法", "多语言对比", "至少一个地道的英文例句"]) expect(skill.instructions).toContain(phrase);
  expect(skill.examples[0].user).toBe("Explain the word 'observe'.");
  expect(skill.examples[0].assistant).toContain("Scientists **observe** the behavior of the birds.");
  expect(skill.instructions).toContain("不要为了套用模板而编造拆解");
  expect(getAiSkill("__proto__")).toBeNull();
  expect(getAiSkillPrompt("unknown")).toBe("");
});

test.each([undefined, null, ""])("absent or cleared skill (%p) preserves the original generic system prompt", async skillId => {
  const res = response();
  await handler({ method: "POST", body: { messages, skillId, skillPrompt: "CLIENT-UNTRUSTED-TEMPLATE" } }, res);
  expect(res.statusCode).toBe(200);
  const body = JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(body.messages).toEqual([{ role: "system", content: DEFAULT_SYSTEM }, ...messages]);
  expect(body.extra_body).toEqual({ thinking: { type: "disabled" } });
  expect(JSON.stringify(body)).not.toContain("CLIENT-UNTRUSTED-TEMPLATE");
});

test.each([
  ["deepseek-v4-flash", "deepseek", "deepseek-v4-flash"],
  ["deepseek-v4-pro", "deepseek", "deepseek-v4-pro"],
  ["claude-sonnet", "openrouter", "anthropic/claude-sonnet-5"],
  ["claude-haiku", "openrouter", "anthropic/claude-haiku-4.5"],
  ["gpt-5", "openrouter", "openai/gpt-5"],
  ["gpt-5-mini", "openrouter", "openai/gpt-5-mini"],
  ["freellm-auto", "freellmapi", "auto"],
])("%s forwards the selected canonical skill to its existing provider", async (model, provider, upstreamModel) => {
  const res = response();
  await handler({ method: "POST", body: { messages, model, skillId: SKILL_ID, thinking: true, skillPrompt: "CLIENT-UNTRUSTED-TEMPLATE" } }, res);
  expect(res.statusCode).toBe(200);
  expect(res.body).toEqual(expect.objectContaining({ provider, reply: "Observe means to watch carefully.", reasoning: "test reasoning" }));
  expect(global.fetch).toHaveBeenCalledTimes(1);
  const body = JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(body.model).toBe(upstreamModel);
  expect(body.messages).toEqual([{ role: "system", content: `${DEFAULT_SYSTEM}\n\n${getAiSkillPrompt(SKILL_ID)}` }, ...messages]);
  expect(JSON.stringify(body)).not.toContain("CLIENT-UNTRUSTED-TEMPLATE");
  if (provider === "deepseek") {
    expect(body.extra_body.thinking.type).toBe("enabled");
    expect(body.reasoning_effort).toBe("high");
  } else {
    expect(body.extra_body).toBeUndefined();
    expect(body.reasoning_effort).toBeUndefined();
  }
});

test.each(["unknown", "__proto__", "constructor", " ", 1, {}, [SKILL_ID]])("rejects invalid skill ID %p before any upstream call", async skillId => {
  const res = response();
  await handler({ method: "POST", body: { messages, skillId } }, res);
  expect(res.statusCode).toBe(400);
  expect(res.body.error).toBe("無效的 Skill，請重新選擇");
  expect(global.fetch).not.toHaveBeenCalled();
});

test("turning the skill off removes it from the next request without changing conversation history", async () => {
  const thread = [...messages, { role: "assistant", content: "Observe means to watch carefully." }, { role: "user", content: "What about watch?" }];
  await handler({ method: "POST", body: { messages: thread, skillId: SKILL_ID } }, response());
  await handler({ method: "POST", body: { messages: thread } }, response());
  const on = JSON.parse(global.fetch.mock.calls[0][1].body);
  const off = JSON.parse(global.fetch.mock.calls[1][1].body);
  expect(on.messages[0].content).toContain("English Learning Assistant");
  expect(off.messages).toEqual([{ role: "system", content: DEFAULT_SYSTEM }, ...thread]);
});

test("the existing companion system prompt stays intact and a selected skill is appended once", async () => {
  const custom = "  You are a friendly voice companion.  ";
  await handler({ method: "POST", body: { messages, systemPrompt: custom } }, response());
  await handler({ method: "POST", body: { messages, systemPrompt: custom, skillId: SKILL_ID } }, response());
  expect(JSON.parse(global.fetch.mock.calls[0][1].body).messages[0].content).toBe(custom.trim());
  expect(JSON.parse(global.fetch.mock.calls[1][1].body).messages[0].content).toBe(`${custom.trim()}\n\n${getAiSkillPrompt(SKILL_ID)}`);
});

test("regeneration-style history gets one skill system message while message limits still apply", async () => {
  const history = Array.from({ length: 24 }, (_, index) => ({ role: index % 2 ? "assistant" : "user", content: `message ${index}` }));
  history.push({ role: "system", content: "x".repeat(5000) });
  await handler({ method: "POST", body: { messages: history, skillId: SKILL_ID } }, response());
  const body = JSON.parse(global.fetch.mock.calls[0][1].body);
  expect(body.messages).toHaveLength(21);
  expect(body.messages.filter(message => message.role === "system")).toHaveLength(1);
  expect(body.messages[20]).toEqual({ role: "user", content: "x".repeat(4000) });
  expect(body.messages[0].content).toContain("Scientists **observe**");
});
