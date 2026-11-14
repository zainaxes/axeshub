import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import {
  generatePairingCredential,
  verifyAndConsumePairingCredential,
  issueWebSocketTicket,
  validateAndConsumeWebSocketTicket,
  revokeDevice,
} from "../devices/device-manager";
import { generateDeviceKeyPair, signPayload, verifySignature } from "../../../../companion/src/identity";

// Mock Supabase client backed by memory tables
function createMockDb() {
  const pairingTable: any[] = [];
  const devicesTable: any[] = [];
  const sessionsTable: any[] = [];

  const client = {
    from: (table: string) => {
      let currentTable =
        table === "agent_pairing_credentials"
          ? pairingTable
          : table === "agent_devices"
            ? devicesTable
            : sessionsTable;

      return {
        insert: (row: any) => {
          const inserted = { id: row.id || crypto.randomUUID(), ...row };
          currentTable.push(inserted);
          return {
            then: (onfulfilled: any) => Promise.resolve({ error: null }).then(onfulfilled),
            select: () => ({
              single: async () => ({ data: inserted, error: null }),
            }),
            error: null,
          };
        },
        select: (_cols?: string) => {
          let filtered = [...currentTable];
          const query = {
            eq: (col: string, val: any) => {
              filtered = filtered.filter((r) => r[col] === val);
              return query;
            },
            is: (col: string, val: any) => {
              if (val === null) {
                filtered = filtered.filter((r) => r[col] === null || r[col] === undefined);
              } else {
                filtered = filtered.filter((r) => r[col] === val);
              }
              return query;
            },
            gt: (col: string, val: any) => {
              filtered = filtered.filter((r) => r[col] > val);
              return query;
            },
            single: async () => {
              const item = filtered[0];
              return { data: item || null, error: item ? null : { message: "Not found" } };
            },
          };
          return query;
        },
        update: (updates: any) => {
          let targetFilter: Record<string, any> = {};
          let nullFilter: string | null = null;
          let gtFilter: { col: string; val: any } | null = null;

          const updater = {
            eq: (col: string, val: any) => {
              targetFilter[col] = val;
              return updater;
            },
            is: (col: string, val: any) => {
              if (val === null) nullFilter = col;
              return updater;
            },
            gt: (col: string, val: any) => {
              gtFilter = { col, val };
              return updater;
            },
            then: (onfulfilled: any) => {
              for (const r of currentTable) {
                let match = true;
                for (const [k, v] of Object.entries(targetFilter)) {
                  if (r[k] !== v) { match = false; break; }
                }
                if (match) Object.assign(r, updates);
              }
              return Promise.resolve({ error: null }).then(onfulfilled);
            },
            select: () => ({
              single: async () => {
                const idx = currentTable.findIndex((r) => {
                  for (const [k, v] of Object.entries(targetFilter)) {
                    if (r[k] !== v) return false;
                  }
                  if (nullFilter && r[nullFilter] !== null && r[nullFilter] !== undefined) return false;
                  if (gtFilter && !(r[gtFilter.col] > gtFilter.val)) return false;
                  return true;
                });
                if (idx === -1) return { data: null, error: { message: "No match" } };
                Object.assign(currentTable[idx], updates);
                return { data: currentTable[idx], error: null };
              },
            }),
          };
          return updater;
        },
      };
    },
  };

  return { client, pairingTable, devicesTable, sessionsTable };
}

test("Phase 4 Device Pairing — Generates 256-bit entropy credential with 5-min expiration", async () => {
  const { client, pairingTable } = createMockDb();
  const res = await generatePairingCredential({
    client,
    userId: "user-123",
    storeId: "store-456",
  });

  assert.ok(res.rawCredential.startsWith("axh_pair_axp_"));
  assert.ok(pairingTable.length === 1);
  assert.equal(pairingTable[0].consumed_at, undefined);
  assert.ok(Date.parse(res.expiresAt) > Date.now() + 4 * 60 * 1000);
  assert.ok(Date.parse(res.expiresAt) <= Date.now() + 5 * 60 * 1000 + 1000);
});

test("Phase 4 Device Pairing — Atomically consumes credential and registers device identity", async () => {
  const { client, pairingTable, devicesTable } = createMockDb();
  const pair = await generatePairingCredential({
    client,
    userId: "user-123",
    storeId: "store-456",
  });

  const session = await verifyAndConsumePairingCredential({
    client,
    rawCredential: pair.rawCredential,
    deviceName: "MacBook Pro M3",
    platform: "macos",
    publicKey: "ed25519-public-key-sample-12345",
    clientVersion: "1.0.0",
  });

  assert.ok(session.deviceId);
  assert.equal(session.deviceName, "MacBook Pro M3");
  assert.ok(session.accessToken);
  assert.ok(session.refreshToken);

  // Credential marked consumed
  assert.ok(pairingTable[0].consumed_at !== null && pairingTable[0].consumed_at !== undefined);
  // Device registered
  assert.equal(devicesTable.length, 1);
  assert.equal(devicesTable[0].device_name, "MacBook Pro M3");
  assert.equal(devicesTable[0].status, "active");
});

test("Phase 4 Device Pairing — Replay attack is rejected on already-consumed credential", async () => {
  const { client } = createMockDb();
  const pair = await generatePairingCredential({
    client,
    userId: "user-123",
    storeId: "store-456",
  });

  // First consumption succeeds
  await verifyAndConsumePairingCredential({
    client,
    rawCredential: pair.rawCredential,
    deviceName: "Laptop 1",
    platform: "windows",
    publicKey: "key-1",
  });

  // Second consumption attempt must be rejected
  await assert.rejects(
    () =>
      verifyAndConsumePairingCredential({
        client,
        rawCredential: pair.rawCredential,
        deviceName: "Laptop 2 (Replay Attacker)",
        platform: "windows",
        publicKey: "key-attacker",
      }),
    /consumed|revoked/i
  );
});

test("Phase 4 Device Pairing — Expired credential is rejected", async () => {
  const { client, pairingTable } = createMockDb();
  const pair = await generatePairingCredential({
    client,
    userId: "user-123",
    storeId: "store-456",
  });

  // Simulate expiration
  pairingTable[0].expires_at = new Date(Date.now() - 1000).toISOString();

  await assert.rejects(
    () =>
      verifyAndConsumePairingCredential({
        client,
        rawCredential: pair.rawCredential,
        deviceName: "Expired PC",
        platform: "linux",
        publicKey: "key-expired",
      }),
    /expired/i
  );
});

test("Phase 4 Device Pairing — WebSocket ticket lifecycle and single-use atomic consumption", async () => {
  const { client } = createMockDb();
  const pair = await generatePairingCredential({
    client,
    userId: "user-123",
    storeId: "store-456",
  });

  const session = await verifyAndConsumePairingCredential({
    client,
    rawCredential: pair.rawCredential,
    deviceName: "Linux Workstation",
    platform: "linux",
    publicKey: "key-linux-1",
  });

  // Issue 30s ticket
  const ticketRes = await issueWebSocketTicket({
    client,
    deviceId: session.deviceId,
    userId: "user-123",
    storeId: session.storeId,
  });

  assert.ok(ticketRes.ticket.startsWith("axh_wst_"));

  // Validate and consume ticket
  const valResult = await validateAndConsumeWebSocketTicket({
    client,
    ticket: ticketRes.ticket,
  });
  assert.equal(valResult.valid, true);
  assert.equal(valResult.device?.deviceName, "Linux Workstation");

  // Replaying the consumed ticket must fail
  const replayResult = await validateAndConsumeWebSocketTicket({
    client,
    ticket: ticketRes.ticket,
  });
  assert.equal(replayResult.valid, false);
  assert.match(replayResult.error || "", /consumed|expired|invalid/i);
});

test("Phase 4 Device Revocation — Revoked device cannot issue tickets or connect", async () => {
  const { client } = createMockDb();
  const pair = await generatePairingCredential({
    client,
    userId: "user-123",
    storeId: "store-456",
  });

  const session = await verifyAndConsumePairingCredential({
    client,
    rawCredential: pair.rawCredential,
    deviceName: "Old Office PC",
    platform: "windows",
    publicKey: "key-office",
  });

  // Revoke device
  const revoked = await revokeDevice(client, session.storeId, session.deviceId);
  assert.equal(revoked, true);

  // Attempt to issue ticket on revoked device must fail
  await assert.rejects(
    () =>
      issueWebSocketTicket({
        client,
        deviceId: session.deviceId,
        userId: "user-123",
        storeId: session.storeId,
      }),
    /revoked/i
  );
});

test("Phase 4 Ed25519 Device Cryptography — Generates keypair, signs handshake, and verifies proof of possession", () => {
  const keys = generateDeviceKeyPair();
  assert.ok(keys.publicKeyPem.includes("BEGIN PUBLIC KEY"));
  assert.ok(keys.privateKeyPem.includes("BEGIN PRIVATE KEY"));

  const payload = "axes-auth-nonce::" + Date.now();
  const signature = signPayload(keys.privateKeyPem, payload);
  assert.ok(signature.length > 20);

  const isValid = verifySignature(keys.publicKeyPem, payload, signature);
  assert.equal(isValid, true);

  const isTamperedValid = verifySignature(keys.publicKeyPem, payload + "-tampered", signature);
  assert.equal(isTamperedValid, false);
});
