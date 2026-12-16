import assert from "node:assert/strict";
import { test, type TestContext } from "node:test";
import { setImmediate } from "node:timers/promises";
import { directusItems, DirectusError } from "../../server/directus";
import { directusWsRelay, ensureDirectusRelayStarted } from "../../realtime/directus-ws-relay";
import { lastMessageByConversation, unreadCountByConversation } from "../conversation-reads";

function mockDirectus(t: TestContext, reply: (url: URL) => Response) {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL;
  process.env.NEXT_PUBLIC_API_BASE_URL = "https://mock.invalid";
  const original = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = original;
    if (base === undefined) delete process.env.NEXT_PUBLIC_API_BASE_URL;
    else process.env.NEXT_PUBLIC_API_BASE_URL = base;
  });
  const stats = { active: 0, peak: 0, calls: 0 };
  globalThis.fetch = async (input) => {
    stats.calls++;
    stats.peak = Math.max(stats.peak, ++stats.active);
    try {
      await setImmediate();
      return reply(new URL(String(input)));
    } finally {
      stats.active--;
    }
  };
  return stats;
}

test("a busy thread cannot hide quieter previews or multiply reads per conversation", async (t) => {
  const ids = Array.from({ length: 20 }, (_, i) => i + 1);
  const busy = Array.from({ length: 410 }, (_, i) => ({ conversation_id: 1, message_id: 1000 - i }));
  const quiet = ids.slice(1).map((id) => ({ conversation_id: id, message_id: id }));
  const stats = mockDirectus(t, ({ pathname, searchParams: params }) => {
    if (pathname.endsWith("/vs_message_read")) {
      assert.equal(params.get("filter[user_id][_eq]"), "42");
      return Response.json({ data: [{ message_id: 2 }, { message_id: 999 }] });
    }
    const requested = params.get("filter[conversation_id][_in]")!.split(",").map(Number);
    const data = [...busy, ...quiet].filter((r) => requested.includes(r.conversation_id));
    return Response.json({ data: data.slice(0, Number(params.get("limit"))) });
  });
  const [previews, unread] = await Promise.all([
    lastMessageByConversation(ids), unreadCountByConversation(42, ids),
  ]);
  assert.equal(previews.size, 20);
  assert.equal(previews.get(1)?.message_id, 1000);
  assert.equal(previews.get(20)?.message_id, 20);
  assert.equal(unread.get(1), 19);
  assert.equal(unread.has(2), false);
  assert.equal(unread.get(20), 1);
  assert.equal(stats.calls, 5);
  assert.equal(stats.peak, 2);
});

test("overlapping inbox, applicant and badge reads share four slots and release them on failure", async (t) => {
  let failures = 4;
  const stats = mockDirectus(t, () => {
    if (failures-- > 0) return Response.json({ error: "Busy" }, { status: 503 });
    return Response.json({ data: [] });
  });
  const results = await Promise.allSettled(Array.from({ length: 24 }, (_, index) =>
    directusItems(["vs_message", "vs_message_read", "vs_conversation", "vs_job_application"][index % 4])
  ));
  assert.equal(results.filter((r) => r.status === "rejected" && r.reason instanceof DirectusError).length, 4);
  assert.equal(results.filter((r) => r.status === "fulfilled").length, 20);
  assert.equal(stats.calls, 24);
  assert.equal(stats.peak, 4);
  assert.equal(stats.active, 0);
});

test("browser stream joins do not register another set of relay subscriptions", async (t) => {
  const original = globalThis.WebSocket;
  const sockets: FakeSocket[] = [];
  class FakeSocket {
    static OPEN = 1;
    readyState = 1;
    subscriptions: string[] = [];
    onmessage?: (event: { data: string }) => Promise<void>;
    constructor() { sockets.push(this); }
    send(body: string) {
      const message = JSON.parse(body);
      if (message.type === "subscribe") this.subscriptions.push(message.uid);
    }
    close() {}
    async authenticate() {
      await this.onmessage?.({ data: JSON.stringify({ type: "auth", status: "ok" }) });
    }
  }
  globalThis.WebSocket = FakeSocket as unknown as typeof WebSocket;
  t.after(() => {
    directusWsRelay.destroy();
    globalThis.WebSocket = original;
  });
  ensureDirectusRelayStarted();
  ensureDirectusRelayStarted();
  assert.equal(sockets[0].subscriptions.length, 0);
  await sockets[0].authenticate();
  const initial = [...sockets[0].subscriptions];
  assert.ok(initial.includes("sub_vs_message_create"));
  for (let i = 0; i < 10; i++) ensureDirectusRelayStarted();
  assert.equal(sockets.length, 1);
  assert.deepEqual(sockets[0].subscriptions, initial);
  directusWsRelay.destroy();
  ensureDirectusRelayStarted();
  await sockets[1].authenticate();
  assert.deepEqual(sockets[1].subscriptions, initial);
});
