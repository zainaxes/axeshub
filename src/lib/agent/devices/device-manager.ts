import crypto from "crypto";

export interface AgentDeviceRecord {
  id: string;
  userId: string;
  storeId: string;
  deviceName: string;
  platform: "windows" | "macos" | "linux" | "unknown";
  publicKey: string;
  clientVersion: string;
  status: "active" | "disconnected" | "revoked";
  lastSeenAt: string;
  lastAuthenticatedAt: string;
  revokedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface PairingCredentialResult {
  publicId: string;
  rawCredential: string;
  expiresAt: string;
}

export interface DeviceSessionResult {
  deviceId: string;
  deviceName: string;
  storeId: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
}

function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(`axeshub::device::${secret}`).digest("hex");
}

/**
 * Generates a single-use 256-bit CSPRNG pairing credential with 5-minute expiration.
 * The raw credential is shown once to the user and never stored on the server.
 */
export async function generatePairingCredential(params: {
  client: any;
  userId: string;
  storeId: string;
}): Promise<PairingCredentialResult> {
  const { client, userId, storeId } = params;
  const publicId = `axp_${crypto.randomBytes(8).toString("hex")}`;
  const secret = crypto.randomBytes(32).toString("hex"); // 256 bits of entropy
  const rawCredential = `axh_pair_${publicId}_${secret}`;
  const secretHash = hashSecret(secret);
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString();

  const { error } = await client.from("agent_pairing_credentials").insert({
    public_id: publicId,
    user_id: userId,
    store_id: storeId,
    secret_hash: secretHash,
    expires_at: expiresAt,
  });

  if (error) {
    throw new Error(`Failed to create pairing credential: ${error.message}`);
  }

  return {
    publicId,
    rawCredential,
    expiresAt,
  };
}

/**
 * Atomically consumes a pairing credential, registers the device's public identity,
 * and issues device session tokens. Replays, reused, or expired credentials fail.
 */
export async function verifyAndConsumePairingCredential(params: {
  client: any;
  rawCredential: string;
  deviceName: string;
  platform: "windows" | "macos" | "linux" | "unknown";
  publicKey: string;
  clientVersion?: string;
}): Promise<DeviceSessionResult> {
  const { client, rawCredential, deviceName, platform, publicKey, clientVersion = "1.0.0" } = params;

  const parts = String(rawCredential || "").trim().split("_");
  // Format: axh_pair_axp_<publicHex>_<secretHex>
  if (parts.length < 4 || parts[0] !== "axh" || parts[1] !== "pair") {
    throw new Error("Invalid pairing credential format. Expected axh_pair_axp_<id>_<secret>");
  }

  const publicId = `${parts[2]}_${parts[3]}`;
  const secret = parts.slice(4).join("_");
  if (!publicId || !secret) {
    throw new Error("Malformed pairing credential structure.");
  }

  const providedHash = hashSecret(secret);

  // 1. Fetch unconsumed pairing record
  const { data: record, error: fetchErr } = await client
    .from("agent_pairing_credentials")
    .select("id, user_id, store_id, secret_hash, expires_at, consumed_at")
    .eq("public_id", publicId)
    .single();

  if (fetchErr || !record) {
    throw new Error("Pairing credential not found or revoked.");
  }

  if (record.consumed_at) {
    throw new Error("Pairing credential has already been consumed.");
  }

  if (new Date(record.expires_at).getTime() < Date.now()) {
    throw new Error("Pairing credential has expired. Please generate a new pairing credential.");
  }

  // 2. Timing-safe verification of secret hash
  const storedBuf = Buffer.from(record.secret_hash, "hex");
  const providedBuf = Buffer.from(providedHash, "hex");
  if (storedBuf.length !== providedBuf.length || !crypto.timingSafeEqual(storedBuf, providedBuf)) {
    throw new Error("Invalid pairing secret.");
  }

  // 3. Atomically consume credential first to prevent race conditions
  const now = new Date().toISOString();
  const { data: consumedCheck, error: consumeErr } = await client
    .from("agent_pairing_credentials")
    .update({ consumed_at: now })
    .eq("id", record.id)
    .is("consumed_at", null)
    .select("id")
    .single();

  if (consumeErr || !consumedCheck) {
    throw new Error("Pairing credential was concurrently consumed by another session.");
  }

  // 4. Create or activate registered device
  const { data: device, error: devErr } = await client
    .from("agent_devices")
    .insert({
      user_id: record.user_id,
      store_id: record.store_id,
      device_name: deviceName.trim().slice(0, 80) || "Developer PC",
      platform,
      public_key: publicKey.trim(),
      client_version: clientVersion,
      status: "active",
      last_seen_at: now,
      last_authenticated_at: now,
    })
    .select("id, device_name, store_id")
    .single();

  if (devErr || !device) {
    throw new Error(`Failed to register device: ${devErr?.message || "Unknown error"}`);
  }

  // Update pairing credential with associated device_id
  await client
    .from("agent_pairing_credentials")
    .update({ device_id: device.id })
    .eq("id", record.id);

  // 5. Issue session tokens
  const sessionToken = crypto.randomBytes(32).toString("hex");
  const refreshToken = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(); // 24h

  await client.from("agent_device_sessions").insert({
    device_id: device.id,
    user_id: record.user_id,
    store_id: record.store_id,
    session_token_hash: hashSecret(sessionToken),
    expires_at: expiresAt,
    is_active: true,
  });

  return {
    deviceId: device.id,
    deviceName: device.device_name,
    storeId: device.store_id,
    accessToken: sessionToken,
    refreshToken,
    expiresAt,
  };
}

/**
 * Issues a one-time single-use WebSocket connection ticket valid for 30 seconds.
 */
export async function issueWebSocketTicket(params: {
  client: any;
  deviceId: string;
  userId: string;
  storeId: string;
}): Promise<{ ticket: string; expiresAt: string }> {
  const { client, deviceId, userId, storeId } = params;

  // Verify device is active and not revoked
  const { data: device } = await client
    .from("agent_devices")
    .select("id, status")
    .eq("id", deviceId)
    .single();

  if (!device || device.status === "revoked") {
    throw new Error("Device is revoked or not found.");
  }

  const rawTicket = `axh_wst_${crypto.randomBytes(24).toString("hex")}`;
  const ticketHash = hashSecret(rawTicket);
  const expiresAt = new Date(Date.now() + 30 * 1000).toISOString(); // 30 seconds

  const { error } = await client.from("agent_device_sessions").insert({
    device_id: deviceId,
    user_id: userId,
    store_id: storeId,
    session_token_hash: ticketHash,
    ws_ticket_hash: ticketHash,
    ws_ticket_expires_at: expiresAt,
    expires_at: expiresAt,
    is_active: true,
  });

  if (error) {
    throw new Error(`Failed to issue connection ticket: ${error.message}`);
  }

  return { ticket: rawTicket, expiresAt };
}

/**
 * Validates and atomically consumes a WebSocket connection ticket.
 */
export async function validateAndConsumeWebSocketTicket(params: {
  client: any;
  ticket: string;
}): Promise<{ valid: boolean; device?: AgentDeviceRecord; error?: string }> {
  const { client, ticket } = params;
  if (!ticket || !ticket.startsWith("axh_wst_")) {
    return { valid: false, error: "Invalid ticket format." };
  }

  const ticketHash = hashSecret(ticket);
  const now = new Date().toISOString();

  // Atomically find and consume ticket
  const { data: session, error: sessErr } = await client
    .from("agent_device_sessions")
    .update({ ws_ticket_consumed_at: now, is_active: true })
    .eq("ws_ticket_hash", ticketHash)
    .is("ws_ticket_consumed_at", null)
    .gt("ws_ticket_expires_at", now)
    .select("id, device_id, user_id, store_id")
    .single();

  if (sessErr || !session) {
    return { valid: false, error: "Connection ticket expired, invalid, or already consumed." };
  }

  // Fetch device and ensure active
  const { data: device, error: devErr } = await client
    .from("agent_devices")
    .select("*")
    .eq("id", session.device_id)
    .single();

  if (devErr || !device) {
    return { valid: false, error: "Associated device not found." };
  }

  if (device.status === "revoked") {
    return { valid: false, error: "Device has been revoked by account owner." };
  }

  // Update last seen
  await client
    .from("agent_devices")
    .update({ last_seen_at: now, last_authenticated_at: now, status: "active" })
    .eq("id", device.id);

  return {
    valid: true,
    device: {
      id: device.id,
      userId: device.user_id,
      storeId: device.store_id,
      deviceName: device.device_name,
      platform: device.platform,
      publicKey: device.public_key,
      clientVersion: device.client_version,
      status: device.status,
      lastSeenAt: now,
      lastAuthenticatedAt: now,
      revokedAt: device.revoked_at,
      createdAt: device.created_at,
      updatedAt: device.updated_at,
    },
  };
}

/**
 * Lists all registered devices for a store/user.
 */
export async function listStoreDevices(
  client: any,
  storeId: string
): Promise<AgentDeviceRecord[]> {
  const { data, error } = await client
    .from("agent_devices")
    .select("*")
    .eq("store_id", storeId)
    .order("created_at", { ascending: false });

  if (error || !data) return [];
  return data.map((d: any) => ({
    id: d.id,
    userId: d.user_id,
    storeId: d.store_id,
    deviceName: d.device_name,
    platform: d.platform,
    publicKey: d.public_key,
    clientVersion: d.client_version,
    status: d.status,
    lastSeenAt: d.last_seen_at,
    lastAuthenticatedAt: d.last_authenticated_at,
    revokedAt: d.revoked_at,
    createdAt: d.created_at,
    updatedAt: d.updated_at,
  }));
}

/**
 * Immediately revokes an individual device and invalidates all its sessions.
 */
export async function revokeDevice(
  client: any,
  storeId: string,
  deviceId: string
): Promise<boolean> {
  const now = new Date().toISOString();
  const { error: devErr } = await client
    .from("agent_devices")
    .update({ status: "revoked", revoked_at: now, updated_at: now })
    .eq("id", deviceId)
    .eq("store_id", storeId);

  if (devErr) return false;

  await client
    .from("agent_device_sessions")
    .update({ is_active: false, updated_at: now })
    .eq("device_id", deviceId);

  return true;
}

/**
 * Invalidate all devices for a store following an account security event.
 */
export async function revokeAllStoreDevices(
  client: any,
  storeId: string
): Promise<boolean> {
  const now = new Date().toISOString();
  await client
    .from("agent_devices")
    .update({ status: "revoked", revoked_at: now, updated_at: now })
    .eq("store_id", storeId)
    .neq("status", "revoked");

  await client
    .from("agent_device_sessions")
    .update({ is_active: false, updated_at: now })
    .eq("store_id", storeId);

  return true;
}
