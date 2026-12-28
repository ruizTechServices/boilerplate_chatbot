import test from "node:test";
import assert from "node:assert/strict";
import { ChatSession, parseHistory } from "../lib/chatSession.ts";

function recorder() {
  const calls = [];
  return {
    calls,
    request: async (url, { body }) => {
      calls.push({ url, ...JSON.parse(body) });
      return Response.json({ text: "reply" });
    },
  };
}

for (const provider of ["openai", "anthropic", "mistral", "google", "huggingface", "xai"]) {
  test(provider + " receives only its own complete exchanges", async () => {
    const { calls, request } = recorder();
    const model = "mistralai/example";
    const session = new ChatSession(provider, model);
    await session.send("first", request);
    await session.send("second", request);
    assert.equal(calls.length, 2);
    const url = provider === "openai" ? "/api/openai/responses" : "/api/" + provider + "/chat";
    assert.deepEqual(calls[0], { url, model, message: "first", history: [] });
    assert.deepEqual(calls[1], { url, model, message: "second", history: [
      { role: "user", content: "first" }, { role: "assistant", content: "reply" },
    ] });
    await new ChatSession("google", "other").send("new", request);
    assert.deepEqual(calls[2].history, []);
  });
}

test("no fallback, concurrent submissions or failed exchanges", async () => {
  assert.throws(() => new ChatSession("unknown", "x"));
  const session = new ChatSession("anthropic", "claude");
  const { calls, request } = recorder();
  await assert.rejects(session.send(" ", request));
  await assert.rejects(session.send("failed", async () => new Response(null, { status: 500 })));
  await assert.rejects(session.send("empty", async () => Response.json({ text: "" })));
  const first = session.send("ok", request);
  await assert.rejects(session.send("duplicate", request));
  await first;
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].history, []);
});

test("history evicts whole pairs by count and size", async () => {
  const { calls, request } = recorder();
  const session = new ChatSession("openai", "chat");
  for (let i = 0; i < 12; i++) await session.send(String(i), request);
  assert.equal(calls[11].history.length, 20);
  assert.equal(calls[11].history[0].content, "1");
  await session.send("a".repeat(32000), request);
  await session.send("after", request);
  assert.deepEqual(calls.at(-1).history, []);
});

test("legacy requests work and malformed or privileged history is rejected", () => {
  const user = { role: "user", content: "ok" };
  const assistant = { role: "assistant", content: "hi" };
  assert.deepEqual(parseHistory(), []);
  assert.deepEqual(parseHistory([{ ...user, extra: 1 }, assistant]), [user, assistant]);
  for (const bad of [null, {}, [user], [assistant, user], [user, user],
    [{ ...user, role: "system" }, assistant], [user, { ...assistant, content: " " }],
    [user, { ...assistant, content: "a".repeat(32000) }], Array(11).fill([user, assistant]).flat()]) {
    assert.equal(parseHistory(bad), null);
  }
});
