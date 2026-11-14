import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizePublicThemeConfig } from "../security/public-sanitizer";
import {
  AgentCredentialVault,
  decryptSecret,
  encryptSecret,
  isEncryptedSecret,
  maskApiKey,
} from "../security/vault";

function createFakeVaultClient() {
  const rows: any[] = [];
  return {
    rows,
    from(table: string) {
      assert.equal(table, "agent_provider_credentials");
      return {
        upsert: async (payload: any) => {
          const idx = rows.findIndex(
            (r) => r.store_id === payload.store_id && r.provider_id === payload.provider_id
          );
          if (idx >= 0) rows[idx] = { ...rows[idx], ...payload };
          else rows.push({ ...payload });
          return { error: null };
        },
        update: (patch: any) => {
          const filters: Record<string, any> = {};
          const builder: any = {
            eq(col: string, val: any) {
              filters[col] = val;
              return builder;
            },
            then(resolve: any) {
              for (const r of rows) {
                if (
                  Object.entries(filters).every(([k, v]) => r[k] === v)
                ) {
                  Object.assign(r, patch);
                }
              }
              return Promise.resolve({ error: null }).then(resolve);
            },
          };
          return builder;
        },
        select: () => {
          const filters: Record<string, any> = {};
          let isNullCol: string | null = null;
          const matches = () =>
            rows.filter(
              (r) =>
                Object.entries(filters).every(([k, v]) => r[k] === v) &&
                (!isNullCol || r[isNullCol] === null || r[isNullCol] === undefined)
            );
          const builder: any = {
            eq(col: string, val: any) {
              filters[col] = val;
              return builder;
            },
            is(col: string, val: any) {
              if (val === null) isNullCol = col;
              return builder;
            },
            maybeSingle: async () => ({ data: matches()[0] || null, error: null }),
            then(resolve: any) {
              return Promise.resolve({ data: matches(), error: null }).then(resolve);
            },
          };
          return builder;
        },
      };
    },
  };
}

describe("Phase 2 BYOK Vault & Public Storefront Sanitizer", () => {
  it("encrypts secrets with AES-256-GCM, masks hints, and rejects tampered ciphertexts", () => {
    const plain = "AIzaSySecretKey1234567890abcdefghijk";
    const enc = encryptSecret(plain);
    assert.equal(isEncryptedSecret(enc), true);
    assert.equal(enc.includes(plain), false);
    assert.equal(decryptSecret(enc), plain);
    assert.equal(maskApiKey(plain), "AIza••••••••hijk");

    // Tamper with ciphertext
    const parts = enc.split(":");
    parts[3] = Buffer.from("tampered_payload").toString("base64");
    assert.throws(() => decryptSecret(parts.join(":")));
  });

  it("isolates vault credentials per tenant store, masks summaries, and supports revocation", async () => {
    const client = createFakeVaultClient();
    const vault = new AgentCredentialVault(client);

    await vault.saveCredential({
      storeId: "store_A",
      userId: "user_1",
      providerId: "openai",
      apiKey: "sk-proj-storeA-1234567890",
    });
    await vault.saveCredential({
      storeId: "store_B",
      userId: "user_2",
      providerId: "openai",
      apiKey: "sk-proj-storeB-abcdefghij",
    });

    const summariesA = await vault.listSummaries("store_A");
    assert.equal(summariesA.length, 1);
    assert.equal(summariesA[0].keyHint, "sk-p••••••••7890");
    assert.equal(JSON.stringify(summariesA).includes("storeA-1234567890"), false);

    const secretA = await vault.resolveSecret("store_A", "openai");
    const secretB = await vault.resolveSecret("store_B", "openai");
    assert.equal(secretA?.apiKey, "sk-proj-storeA-1234567890");
    assert.equal(secretB?.apiKey, "sk-proj-storeB-abcdefghij");

    await vault.revokeCredential("store_A", "openai");
    assert.equal(await vault.resolveSecret("store_A", "openai"), null);
    assert.equal((await vault.resolveSecret("store_B", "openai"))?.apiKey, "sk-proj-storeB-abcdefghij");
  });

  it("completely strips BYOK keys, zed_config, fallback arrays, and MCP auth headers from public store config", () => {
    const dirtyThemeConfig = {
      primaryColor: "#1e3f20",
      fontFamily: "Inter",
      hero: { title: "Summer Drop", badge: "New" },
      axes_agent_config: {
        providerId: "gemini",
        apiKey: "AIzaSyPLAINTEXT_LEAK_12345678901234",
        providerKeys: { openai: "sk-proj-leak12345678901234" },
      },
      zed_config: {
        apiKey: "AIzaSyZED_LEAK_12345678901234567",
      },
      axes_agent_conversations_fallback: [{ title: "Internal chat" }],
      metafields_config: {
        announcementText: "Free shipping!",
        axes_agent_config: { apiKey: "sk-ant-leak123456789012345" },
        mcpServers: [
          {
            name: "ERP",
            url: "https://erp.example.com",
            authHeader: "Bearer super_secret_bearer_token_123456789",
          },
        ],
      },
    };

    const clean = sanitizePublicThemeConfig(dirtyThemeConfig) as any;
    assert.equal(clean.primaryColor, "#1e3f20");
    assert.equal(clean.hero.title, "Summer Drop");
    assert.equal(clean.metafields_config.announcementText, "Free shipping!");
    assert.equal("axes_agent_config" in clean, false);
    assert.equal("zed_config" in clean, false);
    assert.equal("axes_agent_conversations_fallback" in clean, false);
    assert.equal("axes_agent_config" in clean.metafields_config, false);

    const serialized = JSON.stringify(clean);
    assert.equal(serialized.includes("AIzaSy"), false);
    assert.equal(serialized.includes("sk-proj-"), false);
    assert.equal(serialized.includes("sk-ant-"), false);
    assert.equal(serialized.includes("super_secret_bearer_token"), false);
  });
});
