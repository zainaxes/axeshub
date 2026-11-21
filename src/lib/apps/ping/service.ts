import { SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";

export type ConversationStatus = "open" | "pending" | "closed";
export type MessageSenderType = "visitor" | "agent" | "system";

export interface ChatConfig {
  id: string;
  store_id: string;
  welcome_message: string;
  is_online: boolean;
  auto_reply_offline: string;
  operating_hours?: Record<string, any> | null;
  created_at: string;
  updated_at: string;
}

export interface ChatMessage {
  id: string;
  store_id: string;
  conversation_id: string;
  sender_type: MessageSenderType;
  sender_id?: string | null;
  content: string;
  is_read: boolean;
  created_at: string;
}

export interface ChatConversation {
  id: string;
  store_id: string;
  visitor_session_token: string;
  customer_id?: string | null;
  status: ConversationStatus;
  assigned_agent_id?: string | null;
  subject?: string | null;
  last_message_at: string;
  created_at: string;
  updated_at: string;
  messages?: ChatMessage[];
}

export interface CannedResponse {
  id: string;
  store_id: string;
  shortcut: string;
  title: string;
  content: string;
  created_at: string;
}

export interface PingAnalytics {
  openConversationsCount: number;
  closedConversationsCount: number;
  totalMessagesCount: number;
  isOnline: boolean;
  recentConversations: ChatConversation[];
}

export class PingService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Helper to generate a cryptographically strong visitor session token
   */
  static generateVisitorToken(): string {
    return crypto.randomBytes(24).toString("base64url");
  }

  /**
   * Fetch or initialize store chat config
   */
  async getOrCreateChatConfig(storeId: string): Promise<ChatConfig> {
    const { data: existing } = await this.supabase
      .from("chat_configs")
      .select("*")
      .eq("store_id", storeId)
      .maybeSingle();

    if (existing) {
      return existing as ChatConfig;
    }

    const { data: created, error } = await this.supabase
      .from("chat_configs")
      .insert({
        store_id: storeId,
        welcome_message: "Hi! How can we help you today?",
        is_online: true,
        auto_reply_offline: "Our team is currently offline. Leave your email and message and we will respond shortly.",
      })
      .select()
      .single();

    if (error) throw error;
    return created as ChatConfig;
  }

  /**
   * Update chat settings
   */
  async updateChatConfig(
    storeId: string,
    params: Partial<Omit<ChatConfig, "id" | "store_id" | "created_at" | "updated_at">>
  ): Promise<ChatConfig> {
    const { data, error } = await this.supabase
      .from("chat_configs")
      .update({
        ...params,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .select()
      .single();

    if (error) throw error;
    return data as ChatConfig;
  }

  /**
   * Visitor side: get existing active conversation or create one
   */
  async getOrCreateVisitorConversation(
    storeId: string,
    visitorSessionToken: string,
    customerId?: string | null
  ): Promise<ChatConversation> {
    const config = await this.getOrCreateChatConfig(storeId);

    // Look for active open conversation
    const { data: existing } = await this.supabase
      .from("chat_conversations")
      .select("*")
      .eq("store_id", storeId)
      .eq("visitor_session_token", visitorSessionToken)
      .eq("status", "open")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      return (await this.getConversationWithMessages(storeId, existing.id))!;
    }

    // Create new conversation
    const { data: conv, error: convErr } = await this.supabase
      .from("chat_conversations")
      .insert({
        store_id: storeId,
        visitor_session_token: visitorSessionToken,
        customer_id: customerId || null,
        status: "open",
        subject: "Visitor Inquiry",
      })
      .select()
      .single();

    if (convErr) throw convErr;

    // Send initial welcome greeting
    const greeting = config.is_online ? config.welcome_message : config.auto_reply_offline;
    await this.supabase.from("chat_messages").insert({
      store_id: storeId,
      conversation_id: conv.id,
      sender_type: "system",
      content: greeting,
      is_read: true,
    });

    return (await this.getConversationWithMessages(storeId, conv.id))!;
  }

  /**
   * Visitor sends a message (strict Anti-IDOR: token must match conversation)
   */
  async sendVisitorMessage(
    storeId: string,
    params: {
      visitorSessionToken: string;
      content: string;
    }
  ): Promise<ChatMessage> {
    const content = params.content.trim();
    if (!content) {
      throw new Error("Message content cannot be empty");
    }

    // Fetch conversation by session token
    const conversation = await this.getOrCreateVisitorConversation(
      storeId,
      params.visitorSessionToken
    );

    // Anti-IDOR check
    if (conversation.visitor_session_token !== params.visitorSessionToken) {
      throw new Error("Unauthorized conversation access");
    }

    const { data: msg, error: msgErr } = await this.supabase
      .from("chat_messages")
      .insert({
        store_id: storeId,
        conversation_id: conversation.id,
        sender_type: "visitor",
        content,
        is_read: false,
      })
      .select()
      .single();

    if (msgErr) throw msgErr;

    // Update conversation last_message_at
    await this.supabase
      .from("chat_conversations")
      .update({
        last_message_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("id", conversation.id);

    return msg as ChatMessage;
  }

  /**
   * Merchant Agent sends a response
   */
  async sendAgentMessage(
    storeId: string,
    params: {
      conversationId: string;
      agentId?: string | null;
      content: string;
    }
  ): Promise<ChatMessage> {
    const content = params.content.trim();
    if (!content) {
      throw new Error("Message content cannot be empty");
    }

    const { data: msg, error } = await this.supabase
      .from("chat_messages")
      .insert({
        store_id: storeId,
        conversation_id: params.conversationId,
        sender_type: "agent",
        sender_id: params.agentId || null,
        content,
        is_read: true,
      })
      .select()
      .single();

    if (error) throw error;

    await this.supabase
      .from("chat_conversations")
      .update({
        last_message_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", params.conversationId);

    return msg as ChatMessage;
  }

  /**
   * Close conversation
   */
  async closeConversation(storeId: string, conversationId: string): Promise<void> {
    await this.supabase
      .from("chat_conversations")
      .update({
        status: "closed",
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", conversationId);
  }

  /**
   * Get conversation with messages
   */
  async getConversationWithMessages(
    storeId: string,
    conversationId: string
  ): Promise<ChatConversation | null> {
    const { data: conv, error } = await this.supabase
      .from("chat_conversations")
      .select("*")
      .eq("store_id", storeId)
      .eq("id", conversationId)
      .maybeSingle();

    if (error || !conv) return null;

    const { data: messages } = await this.supabase
      .from("chat_messages")
      .select("*")
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });

    return {
      ...(conv as ChatConversation),
      messages: (messages || []) as ChatMessage[],
    };
  }

  /**
   * List conversations
   */
  async getConversations(
    storeId: string,
    options?: { status?: ConversationStatus; limit?: number }
  ): Promise<ChatConversation[]> {
    let query = this.supabase
      .from("chat_conversations")
      .select("*")
      .eq("store_id", storeId)
      .order("last_message_at", { ascending: false });

    if (options?.status) {
      query = query.eq("status", options.status);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as ChatConversation[];
  }

  /**
   * Canned responses CRUD
   */
  async getCannedResponses(storeId: string): Promise<CannedResponse[]> {
    const { data, error } = await this.supabase
      .from("chat_canned_responses")
      .select("*")
      .eq("store_id", storeId)
      .order("shortcut", { ascending: true });

    if (error) throw error;
    return (data || []) as CannedResponse[];
  }

  async createCannedResponse(
    storeId: string,
    params: { shortcut: string; title: string; content: string }
  ): Promise<CannedResponse> {
    const { data, error } = await this.supabase
      .from("chat_canned_responses")
      .insert({
        store_id: storeId,
        shortcut: params.shortcut.trim().toLowerCase(),
        title: params.title.trim(),
        content: params.content.trim(),
      })
      .select()
      .single();

    if (error) throw error;
    return data as CannedResponse;
  }

  /**
   * Analytics
   */
  async getPingAnalytics(storeId: string): Promise<PingAnalytics> {
    const config = await this.getOrCreateChatConfig(storeId);
    const conversations = await this.getConversations(storeId, { limit: 100 });

    let open = 0;
    let closed = 0;

    for (const c of conversations) {
      if (c.status === "open") open++;
      else if (c.status === "closed") closed++;
    }

    const { count: msgCount } = await this.supabase
      .from("chat_messages")
      .select("*", { count: "exact", head: true })
      .eq("store_id", storeId);

    return {
      openConversationsCount: open,
      closedConversationsCount: closed,
      totalMessagesCount: msgCount || 0,
      isOnline: config.is_online,
      recentConversations: conversations.slice(0, 10),
    };
  }
}
