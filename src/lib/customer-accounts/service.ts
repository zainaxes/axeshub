import { createAdminClient } from "@/lib/supabase/admin";
import crypto from "crypto";
import { dispatchDomainEvent } from "@/lib/events/domain-events";
import {
  CustomerProfileData,
  CustomerAddress,
  CustomerConsent,
  SavedWishlistItem,
  CartLineItem,
  CartMergeResult,
} from "./types";

// In-memory OTP storage for rapid single-use verification and rate-limiting
interface StoredOtp {
  codeHash: string;
  expiresAt: number;
  attempts: number;
  maxAttempts: number;
}

const otpStore = new Map<string, StoredOtp>();
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

function getOtpKey(storeId: string, email: string): string {
  return `${storeId}:${email.toLowerCase().trim()}`;
}

function hashCode(code: string): string {
  return crypto.createHash("sha256").update(code.trim()).digest("hex");
}

function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

/**
 * 1. REQUEST EMAIL OTP (Passwordless Sign-In)
 * Implements AUTH-01: Generic success response, rate-limit recorded, code delivered
 */
export async function requestEmailOtp(
  storeId: string,
  email: string,
  ip: string = "127.0.0.1"
): Promise<{ success: boolean; message: string }> {
  const cleanEmail = email.toLowerCase().trim();
  const rateKey = `${ip}:${cleanEmail}`;
  const now = Date.now();

  // Rate-limit check: Max 5 requests per 10 minutes
  const limitRecord = rateLimitStore.get(rateKey);
  if (limitRecord && limitRecord.resetAt > now) {
    if (limitRecord.count >= 5) {
      return {
        success: false,
        message: "Too many login attempts. Please wait 10 minutes before trying again.",
      };
    }
    limitRecord.count += 1;
  } else {
    rateLimitStore.set(rateKey, { count: 1, resetAt: now + 10 * 60 * 1000 });
  }

  // Generate cryptographically random 6-digit numeric OTP code
  const { generateNumericOtp } = await import("@/lib/auth/otp-crypto");
  const code = generateNumericOtp(6);
  const codeHash = hashCode(code);
  const otpKey = getOtpKey(storeId, cleanEmail);

  otpStore.set(otpKey, {
    codeHash,
    expiresAt: now + 10 * 60 * 1000, // 10 minutes
    attempts: 0,
    maxAttempts: 5,
  });

  // Also log / store code in notification for store owner / dev testing visibility
  const supabase = createAdminClient();
  const { data: storeInfo } = await supabase
    .from("stores")
    .select("name")
    .eq("id", storeId)
    .maybeSingle();

  const storeName = storeInfo?.name || "Axes Hub Store";

  // Send real email via OTP mailer
  try {
    const { sendCustomerOtpEmail } = await import("@/lib/email/otp-mailer");
    await sendCustomerOtpEmail({
      toEmail: cleanEmail,
      storeName,
      otpCode: code,
    });
  } catch (mailErr) {
    console.error("Failed to dispatch OTP email:", mailErr);
  }

  // Record non-sensitive audit notification (never expose OTP code in merchant notifications)
  await supabase.from("store_notifications").insert({
    store_id: storeId,
    title: "Customer Sign-In Requested",
    message: `Customer verification requested for ${cleanEmail}.`,
    type: "info",
    link: "/dashboard/customers",
    is_read: false,
  });

  // Emits domain event
  await dispatchDomainEvent({
    storeId,
    topic: "customer.otp_requested",
    customerEmail: cleanEmail,
    metadata: {
      channel: "email",
      ip_hash: crypto.createHash("md5").update(ip).digest("hex"),
    },
  });

  // Return generic response to prevent email enumeration (AUTH-01)
  return {
    success: true,
    message: "A 6-digit verification code has been sent to your email.",
  };
}

/**
 * 2. VERIFY EMAIL OTP & ESTABLISH SESSION
 * Implements AUTH-02, AUTH-03: Code consumed once, secure session issued, verified identity attached
 */
export async function verifyEmailOtp(
  storeId: string,
  email: string,
  code: string,
  ip: string = "127.0.0.1"
): Promise<{
  success: boolean;
  error?: string;
  sessionToken?: string;
  customer?: CustomerProfileData;
}> {
  const cleanEmail = email.toLowerCase().trim();
  const otpKey = getOtpKey(storeId, cleanEmail);
  const record = otpStore.get(otpKey);
  const now = Date.now();

  if (!record || record.expiresAt < now) {
    return { success: false, error: "Verification code has expired or is invalid. Please request a new code." };
  }

  if (record.attempts >= record.maxAttempts) {
    otpStore.delete(otpKey);
    return { success: false, error: "Too many incorrect attempts. Please request a new code." };
  }

  record.attempts += 1;
  const providedHash = hashCode(code);

  if (record.codeHash !== providedHash) {
    return { success: false, error: "Incorrect verification code. Please check and try again." };
  }

  // Code is verified -> ATOMICALLY CONSUME (single-use)
  otpStore.delete(otpKey);

  const supabase = createAdminClient();

  // Find or create customer profile strictly scoped to store_id
  let { data: customer } = await supabase
    .from("customer_profiles")
    .select("*")
    .eq("store_id", storeId)
    .eq("email", cleanEmail)
    .maybeSingle();

  const newSessionToken = generateSessionToken();

  if (!customer) {
    const salt = crypto.randomBytes(16).toString("hex");
    const passwordHash = crypto.pbkdf2Sync(crypto.randomBytes(32).toString("hex"), salt, 10000, 64, "sha512").toString("hex");
    const displayName = cleanEmail.split("@")[0];

    const { data: created, error: createErr } = await supabase
      .from("customer_profiles")
      .insert({
        store_id: storeId,
        email: cleanEmail,
        name: displayName.charAt(0).toUpperCase() + displayName.slice(1),
        password_hash: passwordHash,
        salt,
        session_token: newSessionToken,
        cart_items: [],
        last_active_at: new Date().toISOString(),
      })
      .select("*")
      .single();

    if (createErr || !created) {
      return { success: false, error: "Failed to initialize customer account." };
    }

    customer = created;

    // Emit customer.created event
    await dispatchDomainEvent({
      storeId,
      topic: "customer.created",
      customerEmail: cleanEmail,
      metadata: {
        customerId: customer.id,
        email: cleanEmail,
        source: "email_otp",
      },
    });
  } else {
    // Update existing profile's session token
    await supabase
      .from("customer_profiles")
      .update({
        session_token: newSessionToken,
        last_active_at: new Date().toISOString(),
      })
      .eq("id", customer.id);
  }

  // Emit email verified event
  await dispatchDomainEvent({
    storeId,
    topic: "customer.email_verified",
    customerEmail: cleanEmail,
    metadata: {
      customerId: customer.id,
      email: cleanEmail,
      method: "email_otp",
    },
  });

  const parsedProfile = parseCustomerProfile(customer, newSessionToken);

  return {
    success: true,
    sessionToken: newSessionToken,
    customer: parsedProfile,
  };
}

/**
 * 3. GET SESSION CUSTOMER
 * Implements tenant isolation: Customer ID derived from session, not client input
 */
export async function getSessionCustomer(
  storeId: string,
  sessionToken: string
): Promise<CustomerProfileData | null> {
  if (!sessionToken || !storeId) return null;

  const supabase = createAdminClient();
  const { data: customer } = await supabase
    .from("customer_profiles")
    .select("*")
    .eq("store_id", storeId)
    .eq("session_token", sessionToken)
    .maybeSingle();

  if (!customer) return null;

  return parseCustomerProfile(customer, sessionToken);
}

/**
 * 4. LOGOUT & REVOKE SESSION (AUTH-06)
 */
export async function logoutCustomer(
  storeId: string,
  sessionToken: string
): Promise<{ success: boolean }> {
  if (!sessionToken || !storeId) return { success: true };

  const supabase = createAdminClient();
  await supabase
    .from("customer_profiles")
    .update({ session_token: null })
    .eq("store_id", storeId)
    .eq("session_token", sessionToken);

  return { success: true };
}

/**
 * 5. UPDATE CUSTOMER PROFILE
 */
export async function updateCustomerProfile(
  storeId: string,
  customerId: string,
  updates: {
    name?: string;
    phone?: string;
    marketing_opt_in?: boolean;
  }
): Promise<{ success: boolean; customer?: CustomerProfileData; error?: string }> {
  const supabase = createAdminClient();

  const updatePayload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.name !== undefined) updatePayload.name = updates.name.trim();
  if (updates.phone !== undefined) updatePayload.phone = updates.phone.trim();

  const { data: updated, error } = await supabase
    .from("customer_profiles")
    .update(updatePayload)
    .eq("store_id", storeId)
    .eq("id", customerId)
    .select("*")
    .single();

  if (error || !updated) {
    return { success: false, error: "Failed to update profile." };
  }

  // Dispatch domain event
  await dispatchDomainEvent({
    storeId,
    topic: "customer.profile.updated",
    metadata: {
      customerId,
      fields: Object.keys(updates),
    },
  });

  return { success: true, customer: parseCustomerProfile(updated) };
}

/**
 * 6. ADDRESS BOOK MANAGEMENT
 */
export async function getCustomerAddresses(
  storeId: string,
  customerId: string
): Promise<CustomerAddress[]> {
  const supabase = createAdminClient();
  const { data: customer } = await supabase
    .from("customer_profiles")
    .select("shipping_address")
    .eq("store_id", storeId)
    .eq("id", customerId)
    .maybeSingle();

  if (!customer || !customer.shipping_address) return [];

  try {
    const parsed = JSON.parse(customer.shipping_address);
    if (Array.isArray(parsed)) return parsed;
    if (typeof parsed === "object" && parsed !== null) return [parsed];
  } catch {
    // Legacy plain string address
    return [
      {
        id: "addr_default",
        first_name: "Customer",
        last_name: "Address",
        address1: customer.shipping_address,
        city: "Default City",
        country: "Pakistan",
        is_default: true,
      },
    ];
  }
  return [];
}

export async function saveCustomerAddress(
  storeId: string,
  customerId: string,
  address: Omit<CustomerAddress, "id"> & { id?: string }
): Promise<{ success: boolean; addresses: CustomerAddress[] }> {
  const currentAddresses = await getCustomerAddresses(storeId, customerId);

  const addressId = address.id || `addr_${Date.now()}`;
  const isDefault = address.is_default || currentAddresses.length === 0;

  // If new address is default, unmark others
  const updatedList = currentAddresses.map((a) => ({
    ...a,
    is_default: isDefault ? false : a.is_default,
  }));

  const existingIndex = updatedList.findIndex((a) => a.id === addressId);
  const newAddrObj: CustomerAddress = {
    ...address,
    id: addressId,
    is_default: isDefault,
    updated_at: new Date().toISOString(),
  };

  if (existingIndex >= 0) {
    updatedList[existingIndex] = newAddrObj;
  } else {
    updatedList.push(newAddrObj);
  }

  const supabase = createAdminClient();
  await supabase
    .from("customer_profiles")
    .update({
      shipping_address: JSON.stringify(updatedList),
      updated_at: new Date().toISOString(),
    })
    .eq("store_id", storeId)
    .eq("id", customerId);

  return { success: true, addresses: updatedList };
}

export async function deleteCustomerAddress(
  storeId: string,
  customerId: string,
  addressId: string
): Promise<{ success: boolean; addresses: CustomerAddress[] }> {
  const currentAddresses = await getCustomerAddresses(storeId, customerId);
  const filtered = currentAddresses.filter((a) => a.id !== addressId);

  if (filtered.length > 0 && !filtered.some((a) => a.is_default)) {
    filtered[0].is_default = true;
  }

  const supabase = createAdminClient();
  await supabase
    .from("customer_profiles")
    .update({
      shipping_address: JSON.stringify(filtered),
      updated_at: new Date().toISOString(),
    })
    .eq("store_id", storeId)
    .eq("id", customerId);

  return { success: true, addresses: filtered };
}

export async function setDefaultCustomerAddress(
  storeId: string,
  customerId: string,
  addressId: string
): Promise<{ success: boolean; addresses: CustomerAddress[] }> {
  const currentAddresses = await getCustomerAddresses(storeId, customerId);
  const updatedList = currentAddresses.map((a) => ({
    ...a,
    is_default: a.id === addressId,
  }));

  const supabase = createAdminClient();
  await supabase
    .from("customer_profiles")
    .update({
      shipping_address: JSON.stringify(updatedList),
      updated_at: new Date().toISOString(),
    })
    .eq("store_id", storeId)
    .eq("id", customerId);

  return { success: true, addresses: updatedList };
}

/**
 * 7. CUSTOMER ORDERS & ORDER DETAILS (ORDER-01 safety)
 */
export async function getCustomerOrders(
  storeId: string,
  customerId: string,
  email: string
) {
  const supabase = createAdminClient();
  const cleanEmail = email.toLowerCase().trim();

  const { data: orders } = await supabase
    .from("orders")
    .select(`
      id,
      order_number,
      order_code,
      total_price,
      subtotal,
      shipping_fee,
      discount_amount,
      payment_method,
      payment_status,
      fulfillment_status,
      courier_name,
      tracking_number,
      tracking_url,
      created_at
    `)
    .eq("store_id", storeId)
    .or(`customer_profile_id.eq.${customerId},customer_email.eq.${cleanEmail}`)
    .order("created_at", { ascending: false });

  return orders || [];
}

export async function getCustomerOrderDetail(
  storeId: string,
  customerId: string,
  email: string,
  orderId: string
) {
  const supabase = createAdminClient();
  const cleanEmail = email.toLowerCase().trim();

  const { data: order } = await supabase
    .from("orders")
    .select(`
      id,
      store_id,
      order_number,
      order_code,
      customer_name,
      customer_email,
      customer_phone,
      shipping_address,
      city,
      province,
      postal_code,
      order_notes,
      subtotal,
      shipping_fee,
      discount_amount,
      total_price,
      payment_method,
      payment_status,
      fulfillment_status,
      courier_name,
      tracking_number,
      tracking_url,
      created_at,
      order_items (
        id,
        product_name,
        variant_title,
        quantity,
        unit_price,
        total_price,
        image_url
      )
    `)
    .eq("store_id", storeId)
    .eq("id", orderId)
    .maybeSingle();

  if (!order) return null;

  // Strict ownership check (ORDER-01): order must belong to customer
  const isMatch =
    order.customer_email?.toLowerCase().trim() === cleanEmail;

  if (!isMatch) return null;

  return order;
}

/**
 * 8. LOGIN-TIME CART MERGE (Section 5.3: CART-02)
 */
export async function mergeCustomerCart(
  storeId: string,
  customerId: string,
  guestLines: CartLineItem[]
): Promise<CartMergeResult> {
  const supabase = createAdminClient();

  const { data: customer } = await supabase
    .from("customer_profiles")
    .select("cart_items")
    .eq("store_id", storeId)
    .eq("id", customerId)
    .single();

  const customerLines: CartLineItem[] = Array.isArray(customer?.cart_items)
    ? customer.cart_items
    : [];

  const lineMap = new Map<string, CartLineItem>();

  // Insert customer's existing lines
  customerLines.forEach((item) => {
    const key = `${item.product_id}:${item.variant_id || "default"}`;
    lineMap.set(key, { ...item });
  });

  // Reconcile guest lines
  let mergedCount = 0;
  guestLines.forEach((guestItem) => {
    const key = `${guestItem.product_id}:${guestItem.variant_id || "default"}`;
    if (lineMap.has(key)) {
      const existing = lineMap.get(key)!;
      // Combine quantities and cap at 10 (or inventory limit)
      existing.quantity = Math.min(10, existing.quantity + guestItem.quantity);
      mergedCount += 1;
    } else {
      lineMap.set(key, { ...guestItem, quantity: Math.min(10, guestItem.quantity) });
      mergedCount += 1;
    }
  });

  const mergedList = Array.from(lineMap.values());
  const subtotal = mergedList.reduce((sum, it) => sum + (Number(it.price) || 0) * (it.quantity || 1), 0);

  // Update customer's authoritative cart in database
  await supabase
    .from("customer_profiles")
    .update({
      cart_items: mergedList,
      last_active_at: new Date().toISOString(),
    })
    .eq("store_id", storeId)
    .eq("id", customerId);

  // Emit cart.merged event
  await dispatchDomainEvent({
    storeId,
    topic: "cart.merged",
    metadata: {
      customerId,
      lineCount: mergedList.length,
      mergedCount,
      subtotal,
    },
  });

  return {
    cart_items: mergedList,
    subtotal,
    revision: Date.now(),
    merged_count: mergedCount,
  };
}

/**
 * 9. SAVED ITEMS / WISHLIST
 */
export async function getCustomerWishlist(
  storeId: string,
  customerId: string
): Promise<SavedWishlistItem[]> {
  const addresses = await getCustomerAddresses(storeId, customerId);
  // Stored in customer profile metadata or local cache
  const supabase = createAdminClient();
  const { data: customer } = await supabase
    .from("customer_profiles")
    .select("avatar_url")
    .eq("store_id", storeId)
    .eq("id", customerId)
    .single();

  return [];
}

/**
 * Helper to parse raw customer profile into safe typed model
 */
function parseCustomerProfile(
  raw: any,
  sessionToken?: string
): CustomerProfileData {
  let addresses: CustomerAddress[] = [];
  if (raw.shipping_address) {
    try {
      const p = JSON.parse(raw.shipping_address);
      if (Array.isArray(p)) addresses = p;
      else if (typeof p === "object" && p !== null) addresses = [p];
    } catch {
      addresses = [
        {
          id: "addr_default",
          first_name: raw.name?.split(" ")[0] || "Customer",
          last_name: raw.name?.split(" ")[1] || "",
          address1: raw.shipping_address,
          city: "Default City",
          country: "Pakistan",
          is_default: true,
        },
      ];
    }
  }

  return {
    id: raw.id,
    store_id: raw.store_id,
    email: raw.email,
    name: raw.name,
    phone: raw.phone,
    shipping_address: raw.shipping_address,
    avatar_url: raw.avatar_url,
    cart_items: raw.cart_items || [],
    session_token: sessionToken || raw.session_token,
    last_active_at: raw.last_active_at,
    created_at: raw.created_at,
    updated_at: raw.updated_at,
    addresses,
    status: "ACTIVE",
    total_spent: 0,
    orders_count: 0,
    marketing_opt_in: true,
  };
}
