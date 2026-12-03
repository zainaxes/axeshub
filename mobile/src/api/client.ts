import { QueryClient } from "@tanstack/react-query";
import { ENV } from "@/config/env";
import { supabase } from "./supabase";
import { getStoredActiveStoreId } from "@/storage/secure";
import type {
  AgentConversationSummary,
  AnalyticsResponse,
  CategoryRecord,
  ContextResponse,
  CouponRecord,
  CustomerRecord,
  MarketAppRecord,
  OperationsResponse,
  OrderEvent,
  OrderItem,
  OrderSummary,
  ProductRecord,
  StoreSettingsResponse,
} from "./types";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 25_000,
      gcTime: 5 * 60_000,
      retry: 1,
    },
  },
});

export const queryKeys = {
  context: (storeId?: string | null) => ["context", storeId || "default"] as const,
  orders: (storeId: string | null, filters: Record<string, string | number>) =>
    ["orders", storeId || "default", filters] as const,
  order: (storeId: string | null, id: string) => ["order", storeId || "default", id] as const,
  products: (storeId: string | null, filters: Record<string, string | number>) =>
    ["products", storeId || "default", filters] as const,
  product: (storeId: string | null, id: string) => ["product", storeId || "default", id] as const,
  categories: (storeId: string | null) => ["categories", storeId || "default"] as const,
  customers: (storeId: string | null, q: string) => ["customers", storeId || "default", q] as const,
  customer: (storeId: string | null, id: string) => ["customer", storeId || "default", id] as const,
  analytics: (storeId: string | null, days: number) =>
    ["analytics", storeId || "default", days] as const,
  marketing: (storeId: string | null) => ["marketing", storeId || "default"] as const,
  operations: (storeId: string | null) => ["operations", storeId || "default"] as const,
  apps: (storeId: string | null) => ["apps", storeId || "default"] as const,
  agent: (storeId: string | null, conversationId?: string) =>
    ["agent", storeId || "default", conversationId || "list"] as const,
  settings: (storeId: string | null) => ["settings", storeId || "default"] as const,
};

async function resolveAuthHeaders(extraHeaders?: Record<string, string>): Promise<Record<string, string>> {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  let accessToken = session?.access_token;
  if (!accessToken) {
    const refreshed = await supabase.auth.refreshSession();
    accessToken = refreshed.data.session?.access_token;
  }
  if (!accessToken) {
    throw new ApiError("Your session has expired. Please sign in again.", 401);
  }

  const activeStoreId = await getStoredActiveStoreId();
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${accessToken}`,
    ...(activeStoreId ? { "x-store-id": activeStoreId } : {}),
    ...extraHeaders,
  };
}

export async function apiRequest<T>(
  path: string,
  options: {
    method?: "GET" | "POST" | "PATCH" | "DELETE";
    body?: unknown;
    signal?: AbortSignal;
    authenticated?: boolean;
  } = {}
): Promise<T> {
  const { method = "GET", body, signal, authenticated = true } = options;
  const headers = authenticated
    ? await resolveAuthHeaders()
    : { "Content-Type": "application/json" };

  const url = `${ENV.apiUrl}${path.startsWith("/") ? path : `/${path}`}`;
  const res = await fetch(url, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    signal,
  });

  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const message = json?.error || json?.message || `Request failed (${res.status})`;
    throw new ApiError(message, res.status);
  }
  return json as T;
}

export const mobileApi = {
  getContext: (signal?: AbortSignal) =>
    apiRequest<ContextResponse>("/api/mobile/v1/context", { signal }),

  getOrders: (
    params: { status?: string; payment?: string; q?: string; page?: number; limit?: number },
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams();
    if (params.status) qs.set("status", params.status);
    if (params.payment) qs.set("payment", params.payment);
    if (params.q) qs.set("q", params.q);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    return apiRequest<{ orders: OrderSummary[]; total: number; page: number; pageSize: number }>(
      `/api/mobile/v1/orders?${qs.toString()}`,
      { signal }
    );
  },

  getOrderDetail: (id: string, signal?: AbortSignal) =>
    apiRequest<{ order: OrderSummary; items: OrderItem[]; events: OrderEvent[] }>(
      `/api/mobile/v1/orders/${encodeURIComponent(id)}`,
      { signal }
    ),

  updateOrder: (
    id: string,
    payload:
      | { action: "cancel"; restock?: boolean }
      | { action: "dispatch"; provider: string; trackingNumber?: string }
      | { fulfillment_status?: string; payment_status?: string; admin_notes?: string }
  ) =>
    apiRequest<{ success: boolean; trackingNumber?: string; trackingUrl?: string }>(
      `/api/mobile/v1/orders/${encodeURIComponent(id)}`,
      { method: "PATCH", body: payload }
    ),

  getProducts: (
    params: { q?: string; status?: string; stock?: string; categoryId?: string; page?: number; limit?: number },
    signal?: AbortSignal
  ) => {
    const qs = new URLSearchParams();
    if (params.q) qs.set("q", params.q);
    if (params.status) qs.set("status", params.status);
    if (params.stock) qs.set("stock", params.stock);
    if (params.categoryId) qs.set("categoryId", params.categoryId);
    if (params.page) qs.set("page", String(params.page));
    if (params.limit) qs.set("limit", String(params.limit));
    return apiRequest<{ products: ProductRecord[]; total: number; page: number; pageSize: number }>(
      `/api/mobile/v1/products?${qs.toString()}`,
      { signal }
    );
  },

  getProductDetail: (id: string, signal?: AbortSignal) =>
    apiRequest<{ product: ProductRecord }>(`/api/mobile/v1/products/${encodeURIComponent(id)}`, {
      signal,
    }),

  createProduct: (payload: {
    name: string;
    price: number;
    salePrice?: number | null;
    sku?: string;
    barcode?: string;
    categoryId?: string | null;
    description?: string;
    stockTrackingEnabled?: boolean;
    stockQuantity?: number;
    status?: "published" | "draft";
    variants?: { name: string; stockQuantity: number; sku?: string }[];
  }) =>
    apiRequest<{ success: boolean; product: ProductRecord }>("/api/mobile/v1/products", {
      method: "POST",
      body: payload,
    }),

  updateProduct: (id: string, payload: Record<string, any>) =>
    apiRequest<{ success: boolean; newStock?: number; image?: any }>(
      `/api/mobile/v1/products/${encodeURIComponent(id)}`,
      { method: "PATCH", body: payload }
    ),

  deleteProduct: (id: string) =>
    apiRequest<{ success: boolean }>(`/api/mobile/v1/products/${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  getCategories: (signal?: AbortSignal) =>
    apiRequest<{ categories: CategoryRecord[] }>("/api/mobile/v1/categories", { signal }),

  createCategory: (name: string) =>
    apiRequest<{ success: boolean; category: CategoryRecord }>("/api/mobile/v1/categories", {
      method: "POST",
      body: { name },
    }),

  deleteCategory: (id: string) =>
    apiRequest<{ success: boolean }>(`/api/mobile/v1/categories?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  getCustomers: (q = "", signal?: AbortSignal) =>
    apiRequest<{ customers: CustomerRecord[] }>(
      `/api/mobile/v1/customers?q=${encodeURIComponent(q)}`,
      { signal }
    ),

  getCustomerDetail: (id: string, signal?: AbortSignal) =>
    apiRequest<{ customer: CustomerRecord; orders: OrderSummary[] }>(
      `/api/mobile/v1/customers?id=${encodeURIComponent(id)}`,
      { signal }
    ),

  getAnalytics: (days: number, signal?: AbortSignal) =>
    apiRequest<AnalyticsResponse>(`/api/mobile/v1/analytics?days=${days}`, { signal }),

  getMarketing: (signal?: AbortSignal) =>
    apiRequest<{ coupons: CouponRecord[]; discounts: any[]; abandonedCheckouts: any[] }>(
      "/api/mobile/v1/marketing",
      { signal }
    ),

  createCoupon: (payload: {
    code: string;
    discountType: "percentage" | "fixed" | "free_shipping";
    discountValue: number;
    minOrderAmount?: number;
    usageLimit?: number | null;
  }) => apiRequest<{ success: boolean; coupon: CouponRecord }>("/api/mobile/v1/marketing", {
    method: "POST",
    body: payload,
  }),

  toggleCoupon: (id: string, isActive: boolean) =>
    apiRequest<{ success: boolean }>("/api/mobile/v1/marketing", {
      method: "PATCH",
      body: { id, isActive },
    }),

  deleteCoupon: (id: string) =>
    apiRequest<{ success: boolean }>(`/api/mobile/v1/marketing?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    }),

  getOperations: (signal?: AbortSignal) =>
    apiRequest<OperationsResponse>("/api/mobile/v1/operations", { signal }),

  updateOperation: (payload: Record<string, any>) =>
    apiRequest<{ success: boolean; session?: any }>("/api/mobile/v1/operations", {
      method: "PATCH",
      body: payload,
    }),

  getApps: (signal?: AbortSignal) =>
    apiRequest<{ apps: MarketAppRecord[] }>("/api/mobile/v1/apps", { signal }),

  mutateApp: (slug: string, action: "install" | "uninstall" | "settings", settings?: Record<string, any>) =>
    apiRequest<{ success: boolean; message?: string }>("/api/mobile/v1/apps", {
      method: "POST",
      body: { slug, action, settings },
    }),

  getAgentList: (signal?: AbortSignal) =>
    apiRequest<{
      conversations: AgentConversationSummary[];
      hasApiKeyConfigured: boolean;
      providerId: string;
      modelId: string;
    }>("/api/mobile/v1/agent", { signal }),

  getAgentConversation: (conversationId: string, signal?: AbortSignal) =>
    apiRequest<{ conversation: any }>(
      `/api/mobile/v1/agent?conversationId=${encodeURIComponent(conversationId)}`,
      { signal }
    ),

  sendAgentMessage: (
    payload: {
      conversationId?: string;
      message: string;
      providerId?: string;
      modelId?: string;
      mode?: "auto" | "plan" | "build" | "ask";
      reasoningLevel?: "low" | "medium" | "high";
      attachments?: Array<{
        id: string;
        name: string;
        mimeType: string;
        size: number;
        dataUrl?: string;
        textPreview?: string;
      }>;
    },
    signal?: AbortSignal
  ) =>
    apiRequest<{
      conversationId: string;
      threadId?: string;
      runId?: string;
      status?: string;
      reply: string;
      approvalId?: string;
      pendingApproval?: {
        approvalId: string;
        runId: string;
        riskTier: number;
        title: string;
        description: string;
      } | null;
      uiCards?: Array<{
        callId?: string;
        toolName?: string;
        uiComponentType?: string;
        undoSnapshotId?: string;
      }>;
      metrics?: {
        modelId?: string;
        inputTokens?: number;
        outputTokens?: number;
        cachedTokens?: number;
        cacheHitRatio?: number;
        latencyMs?: number;
      };
      steps?: {
        id: string;
        label: string;
        detail: string;
        toolName: string;
        status: "done" | "error";
        durationMs?: number;
      }[];
      toolHistory: { id: string; toolName: string; fnName?: string; success: boolean; message: string }[];
      mode?: string;
      providerId?: string;
      modelId?: string;
      usedToday?: number;
      dailyLimit?: number | null;
    }>("/api/mobile/v1/agent", { method: "POST", body: payload, signal }),

  approveAgentAction: (payload: {
    runId: string;
    approvalId?: string;
    typedConfirmation?: string;
  }) =>
    apiRequest<{
      ok: boolean;
      approvalId: string;
      undoAuditId?: string;
      finalText: string;
      status: string;
    }>("/api/mobile/v1/agent", {
      method: "POST",
      body: { action: "approve", ...payload },
    }),

  rejectAgentAction: (payload: { runId: string; approvalId?: string; reason?: string }) =>
    apiRequest<{ ok: boolean; approvalId: string; status: string }>("/api/mobile/v1/agent", {
      method: "POST",
      body: { action: "reject", ...payload },
    }),

  undoAgentAction: (auditId: string) =>
    apiRequest<{ ok: boolean; success: boolean; summary: string }>("/api/mobile/v1/agent", {
      method: "POST",
      body: { action: "undo", auditId },
    }),

  transcribeAgentVoice: (payload: { audioBase64: string; mimeType: string }) =>
    apiRequest<{ text: string }>("/api/mobile/v1/agent", {
      method: "POST",
      body: { action: "transcribe", ...payload },
    }),

  cancelAgentRun: (runId: string) =>
    apiRequest<{ success: boolean }>("/api/mobile/v1/agent", {
      method: "POST",
      body: { action: "cancel", runId },
    }),

  getSettings: (signal?: AbortSignal) =>
    apiRequest<StoreSettingsResponse>("/api/mobile/v1/settings", { signal }),

  updateSettings: (payload: Record<string, any>) =>
    apiRequest<{ success: boolean; backup?: any }>("/api/mobile/v1/settings", {
      method: "PATCH",
      body: payload,
    }),

  deleteAccount: () =>
    apiRequest<{ success: boolean }>("/api/mobile/v1/settings", {
      method: "DELETE",
      body: { confirmation: "DELETE" },
    }),

  checkSlugAvailability: (slug: string) =>
    apiRequest<{ available: boolean; error?: string }>(
      `/api/stores/check-slug?slug=${encodeURIComponent(slug)}`,
      { authenticated: false }
    ),

  registerStore: (payload: Record<string, any>, authenticated = false) =>
    apiRequest<{
      success: boolean;
      store: { id: string; name: string; slug: string };
      liveUrl: string;
    }>("/api/stores/register", { method: "POST", body: payload, authenticated }),

  clairChat: (payload: {
    message: string;
    previousInteractionId?: string;
    imageBase64?: string;
    imageMimeType?: string;
  }) =>
    apiRequest<{
      ok: boolean;
      interactionId?: string;
      runId?: string;
      threadId?: string;
      status?: string;
      approvalId?: string;
      reply: string;
    }>("/api/clair/chat", { method: "POST", body: payload }),

  clairTts: (text: string) =>
    apiRequest<{ ok: boolean; mode?: string; audioBase64: string; mimeType: string }>(
      "/api/clair/tts",
      { method: "POST", body: { text } }
    ),

  verifyDomain: (payload: {
    domain: string;
    token: string;
    method: "meta" | "dns_txt" | "well_known";
  }) =>
    apiRequest<{ ok: boolean; verified: boolean; domain?: string; error?: string }>(
      "/api/stores/verify-domain",
      { method: "POST", body: payload }
    ),

  otpAction: (payload: {
    action: "send" | "verify";
    purpose: "signup" | "password_reset" | "account_deletion";
    email: string;
    token?: string;
  }) =>
    apiRequest<{
      ok: boolean;
      maskedEmail?: string;
      verified?: boolean;
      message?: string;
    }>("/api/auth/otp", { method: "POST", body: payload, authenticated: false }),

  scheduleAccountDeletion: (payload: { password: string; otp: string }) =>
    apiRequest<{
      ok: boolean;
      graceDays: number;
      purgeAt: string;
      reactivateUrl: string;
      message: string;
    }>("/api/auth/account-deletion", { method: "POST", body: payload }),
};
