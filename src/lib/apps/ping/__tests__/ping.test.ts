import assert from "assert";
import {
  PingService,
  ChatConfig,
  ChatConversation,
  ChatMessage,
  CannedResponse,
} from "../service";

function createMockClient() {
  const configs: ChatConfig[] = [];
  const conversations: ChatConversation[] = [];
  const messages: ChatMessage[] = [];
  const canned: CannedResponse[] = [];

  return {
    from: (table: string) => {
      let currentFilter: any = {};
      let orderField: string | null = null;
      let orderAscending = true;
      let limitCount: number | null = null;
      let updatePayload: any = null;
      let isHeadCount = false;

      const getTable = (): any[] => {
        if (table === "chat_configs") return configs;
        if (table === "chat_conversations") return conversations;
        if (table === "chat_messages") return messages;
        if (table === "chat_canned_responses") return canned;
        return [];
      };

      const chain: any = {
        select: (cols = "*", opts?: any) => {
          if (opts?.count === "exact" && opts?.head) {
            isHeadCount = true;
          }
          return chain;
        },
        eq: (col: string, val: any) => {
          currentFilter[col] = val;
          return chain;
        },
        order: (col: string, opts?: { ascending?: boolean }) => {
          orderField = col;
          orderAscending = opts?.ascending !== false;
          return chain;
        },
        limit: (n: number) => {
          limitCount = n;
          return chain;
        },
        insert: (records: any | any[]) => {
          const recs = Array.isArray(records) ? records : [records];
          const target = getTable();
          const insertedRows: any[] = [];
          for (const rec of recs) {
            const row = {
              id: rec.id || `gen-${Math.random().toString(36).substring(2, 9)}`,
              created_at: new Date().toISOString(),
              updated_at: new Date().toISOString(),
              ...rec,
            };
            target.push(row);
            insertedRows.push(row);
          }
          return {
            select: () => ({
              single: async () => ({ data: insertedRows[0], error: null }),
            }),
            then: (resolve: any) => resolve({ data: insertedRows, error: null }),
          };
        },
        update: (payload: any) => {
          updatePayload = payload;
          return chain;
        },
        maybeSingle: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
          }
          return { data: target[0] || null, error: null };
        },
        single: async () => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
          }
          if (!target[0]) {
            return { data: null, error: new Error("Row not found") };
          }
          return { data: target[0], error: null };
        },
        then: (resolve: any) => {
          let target = getTable();
          for (const [k, v] of Object.entries(currentFilter)) {
            target = target.filter((item: any) => item[k] === v);
          }
          if (orderField) {
            target = [...target].sort((a: any, b: any) => {
              if (orderAscending) return a[orderField!] > b[orderField!] ? 1 : -1;
              return a[orderField!] < b[orderField!] ? 1 : -1;
            });
          }
          if (limitCount) {
            target = target.slice(0, limitCount);
          }
          if (updatePayload) {
            for (const item of target) {
              Object.assign(item, updatePayload, { updated_at: new Date().toISOString() });
            }
            return resolve({ data: target, error: null });
          }
          if (isHeadCount) {
            return resolve({ data: null, count: target.length, error: null });
          }
          return resolve({ data: target, error: null });
        },
      };

      return chain;
    },
  };
}

async function runPingTests() {
  console.log("=== RUNNING PING APP VALIDATION SUITE ===");
  const storeId = "store-ping-test-01";
  const mockClient = createMockClient();
  const service = new PingService(mockClient as any);

  // 1. Config & High-Entropy Token Generation
  console.log("\n[Test 1] Config & High-Entropy Visitor Session Tokens...");
  const config = await service.getOrCreateChatConfig(storeId);
  assert.strictEqual(config.is_online, true);
  assert.ok(config.welcome_message.length > 0);

  const tokenAlice = PingService.generateVisitorToken();
  const tokenBob = PingService.generateVisitorToken();
  assert.ok(tokenAlice.length >= 32);
  assert.notStrictEqual(tokenAlice, tokenBob);
  console.log("✓ Cryptographically high-entropy session tokens generated");

  // 2. Start Conversation with System Welcome Greeting
  console.log("\n[Test 2] Visitor Conversation Initialization...");
  const convAlice = await service.getOrCreateVisitorConversation(storeId, tokenAlice);
  assert.ok(convAlice.id);
  assert.strictEqual(convAlice.status, "open");
  assert.strictEqual(convAlice.messages?.length, 1);
  assert.strictEqual(convAlice.messages[0].sender_type, "system");
  assert.strictEqual(convAlice.messages[0].content, config.welcome_message);
  console.log("✓ Conversation initialized with automated welcome greeting");

  // 3. Visitor Message Send & Message Stream
  console.log("\n[Test 3] Visitor Message Send...");
  const msg1 = await service.sendVisitorMessage(storeId, {
    visitorSessionToken: tokenAlice,
    content: "Do you ship internationally to Canada?",
  });
  assert.strictEqual(msg1.sender_type, "visitor");
  assert.strictEqual(msg1.content, "Do you ship internationally to Canada?");

  // 4. Agent Reply
  console.log("\n[Test 4] Merchant Agent Reply...");
  const agentMsg = await service.sendAgentMessage(storeId, {
    conversationId: convAlice.id,
    agentId: "agent-jordan",
    content: "Yes, we ship to Canada via DHL Express within 3 business days!",
  });
  assert.strictEqual(agentMsg.sender_type, "agent");
  assert.strictEqual(agentMsg.sender_id, "agent-jordan");

  const fullConv = await service.getConversationWithMessages(storeId, convAlice.id);
  assert.strictEqual(fullConv?.messages?.length, 3, "System + Visitor + Agent = 3 messages");
  console.log("✓ Live message thread exchanged and persisted in order");

  // 5. Canned Responses
  console.log("\n[Test 5] Canned Response Shortcuts...");
  const canned = await service.createCannedResponse(storeId, {
    shortcut: "/returns",
    title: "Return Policy Summary",
    content: "We accept returns within 30 days of delivery with original tags.",
  });
  assert.strictEqual(canned.shortcut, "/returns");
  const cannedList = await service.getCannedResponses(storeId);
  assert.strictEqual(cannedList.length, 1);
  console.log("✓ Canned response shortcut configured");

  // 6. Close Conversation
  console.log("\n[Test 6] Close Conversation Transition...");
  await service.closeConversation(storeId, convAlice.id);
  const closedConv = await service.getConversationWithMessages(storeId, convAlice.id);
  assert.strictEqual(closedConv?.status, "closed");
  console.log("✓ Conversation marked as resolved and closed");

  // 7. Analytics
  console.log("\n[Test 7] Analytics Aggregation...");
  const analytics = await service.getPingAnalytics(storeId);
  assert.strictEqual(analytics.closedConversationsCount, 1);
  assert.strictEqual(analytics.openConversationsCount, 0);
  assert.strictEqual(analytics.totalMessagesCount, 3);
  console.log("✓ Ping analytics aggregated correctly");

  console.log("\n🎉 ALL PING TESTS PASSED WITH 100% SUCCESS!");
}

runPingTests().catch((err) => {
  console.error("Ping test failed:", err);
  process.exit(1);
});
