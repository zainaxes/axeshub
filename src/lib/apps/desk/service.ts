import { SupabaseClient } from '@supabase/supabase-js';

export interface SupportTicket {
  id: string;
  store_id: string;
  ticket_number: string;
  customer_id?: string | null;
  customer_email: string;
  customer_name?: string | null;
  order_id?: string | null;
  subject: string;
  status: 'open' | 'pending' | 'resolved' | 'closed';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  channel: 'web' | 'email' | 'chat' | 'api';
  assigned_agent_id?: string | null;
  sla_due_at?: string | null;
  tags: string[];
  last_activity_at: string;
  created_at: string;
  updated_at: string;
}

export interface TicketMessage {
  id: string;
  store_id: string;
  ticket_id: string;
  sender_type: 'customer' | 'agent' | 'system';
  sender_id?: string | null;
  sender_name: string;
  is_internal: boolean;
  body: string;
  attachments: Array<{ name: string; url: string; size_bytes?: number }>;
  created_at: string;
}

export interface TicketEvent {
  id: string;
  store_id: string;
  ticket_id: string;
  actor_type: 'customer' | 'agent' | 'system';
  actor_id?: string | null;
  event_type: string;
  details: Record<string, unknown>;
  created_at: string;
}

export interface DeskCannedReply {
  id: string;
  store_id: string;
  title: string;
  shortcut: string;
  content: string;
  created_at: string;
}

export class DeskService {
  constructor(private supabase: SupabaseClient) {}

  generateTicketNumber(): string {
    const randomHex = Math.floor(1000 + Math.random() * 9000).toString();
    const timeSuffix = Date.now().toString(36).toUpperCase().slice(-4);
    return `TIK-${randomHex}-${timeSuffix}`;
  }

  async createTicket(params: {
    storeId: string;
    customerEmail: string;
    customerName?: string;
    customerId?: string;
    orderId?: string;
    subject: string;
    initialMessage: string;
    priority?: 'low' | 'normal' | 'high' | 'urgent';
    channel?: 'web' | 'email' | 'chat' | 'api';
    tags?: string[];
  }): Promise<{ success: boolean; ticket?: SupportTicket; error?: string }> {
    if (!params.storeId) return { success: false, error: 'Store ID is required' };
    if (!params.customerEmail || !params.customerEmail.includes('@')) {
      return { success: false, error: 'Valid customer email is required' };
    }
    if (!params.subject?.trim()) return { success: false, error: 'Subject is required' };
    if (!params.initialMessage?.trim()) return { success: false, error: 'Initial message is required' };

    const ticketNumber = this.generateTicketNumber();
    const priority = params.priority || 'normal';
    const channel = params.channel || 'web';
    const tags = params.tags || [];

    // Calculate SLA target: urgent=4h, high=12h, normal=24h, low=48h
    const slaHours = priority === 'urgent' ? 4 : priority === 'high' ? 12 : priority === 'normal' ? 24 : 48;
    const slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();

    const { data: ticket, error: ticketError } = await this.supabase
      .from('support_tickets')
      .insert({
        store_id: params.storeId,
        ticket_number: ticketNumber,
        customer_id: params.customerId || null,
        customer_email: params.customerEmail.toLowerCase().trim(),
        customer_name: params.customerName?.trim() || null,
        order_id: params.orderId || null,
        subject: params.subject.trim(),
        status: 'open',
        priority,
        channel,
        sla_due_at: slaDueAt,
        tags,
        last_activity_at: new Date().toISOString(),
      })
      .select()
      .single();

    if (ticketError || !ticket) {
      return { success: false, error: ticketError?.message || 'Failed to create support ticket' };
    }

    // Insert first customer message
    await this.supabase.from('ticket_messages').insert({
      store_id: params.storeId,
      ticket_id: ticket.id,
      sender_type: 'customer',
      sender_id: params.customerId || null,
      sender_name: params.customerName || params.customerEmail,
      is_internal: false,
      body: params.initialMessage.trim(),
      attachments: [],
    });

    // Record audit event
    await this.supabase.from('ticket_events').insert({
      store_id: params.storeId,
      ticket_id: ticket.id,
      actor_type: 'customer',
      actor_id: params.customerId || null,
      event_type: 'ticket.created',
      details: { ticket_number: ticketNumber, channel, priority, subject: params.subject },
    });

    return { success: true, ticket: ticket as SupportTicket };
  }

  async getTickets(
    storeId: string,
    filters?: {
      status?: string;
      priority?: string;
      assignedAgentId?: string;
      search?: string;
      limit?: number;
    }
  ): Promise<{ success: boolean; tickets: SupportTicket[]; error?: string }> {
    if (!storeId) return { success: false, tickets: [], error: 'Store ID is required' };

    let query = this.supabase
      .from('support_tickets')
      .select('*')
      .eq('store_id', storeId)
      .order('last_activity_at', { ascending: false });

    if (filters?.status && filters.status !== 'all') {
      query = query.eq('status', filters.status);
    }
    if (filters?.priority && filters.priority !== 'all') {
      query = query.eq('priority', filters.priority);
    }
    if (filters?.assignedAgentId) {
      query = query.eq('assigned_agent_id', filters.assignedAgentId);
    }
    if (filters?.search?.trim()) {
      const term = `%${filters.search.trim()}%`;
      query = query.or(`subject.ilike.${term},customer_email.ilike.${term},ticket_number.ilike.${term}`);
    }
    if (filters?.limit) {
      query = query.limit(filters.limit);
    }

    const { data, error } = await query;
    if (error) {
      return { success: false, tickets: [], error: error.message };
    }
    return { success: true, tickets: (data || []) as SupportTicket[] };
  }

  async getTicketDetails(
    storeId: string,
    ticketId: string,
    isStaffView: boolean = true
  ): Promise<{
    success: boolean;
    ticket?: SupportTicket;
    messages: TicketMessage[];
    events: TicketEvent[];
    error?: string;
  }> {
    if (!storeId || !ticketId) {
      return { success: false, messages: [], events: [], error: 'Missing required parameters' };
    }

    const { data: ticket, error: ticketError } = await this.supabase
      .from('support_tickets')
      .select('*')
      .eq('store_id', storeId)
      .eq('id', ticketId)
      .single();

    if (ticketError || !ticket) {
      return { success: false, messages: [], events: [], error: 'Ticket not found' };
    }

    let msgQuery = this.supabase
      .from('ticket_messages')
      .select('*')
      .eq('store_id', storeId)
      .eq('ticket_id', ticketId)
      .order('created_at', { ascending: true });

    // Enforce private notes isolation: customers NEVER see internal notes
    if (!isStaffView) {
      msgQuery = msgQuery.eq('is_internal', false);
    }

    const { data: messages } = await msgQuery;

    let events: TicketEvent[] = [];
    if (isStaffView) {
      const { data: eventData } = await this.supabase
        .from('ticket_events')
        .select('*')
        .eq('store_id', storeId)
        .eq('ticket_id', ticketId)
        .order('created_at', { ascending: true });
      events = (eventData || []) as TicketEvent[];
    }

    return {
      success: true,
      ticket: ticket as SupportTicket,
      messages: (messages || []) as TicketMessage[],
      events,
    };
  }

  async addMessage(params: {
    storeId: string;
    ticketId: string;
    senderType: 'customer' | 'agent' | 'system';
    senderId?: string;
    senderName: string;
    isInternal: boolean;
    body: string;
    attachments?: Array<{ name: string; url: string; size_bytes?: number }>;
  }): Promise<{ success: boolean; message?: TicketMessage; error?: string }> {
    if (!params.storeId || !params.ticketId) {
      return { success: false, error: 'Store ID and Ticket ID are required' };
    }
    if (!params.body?.trim()) {
      return { success: false, error: 'Message content cannot be empty' };
    }

    const now = new Date().toISOString();

    const { data: msg, error: msgError } = await this.supabase
      .from('ticket_messages')
      .insert({
        store_id: params.storeId,
        ticket_id: params.ticketId,
        sender_type: params.senderType,
        sender_id: params.senderId || null,
        sender_name: params.senderName,
        is_internal: params.isInternal,
        body: params.body.trim(),
        attachments: params.attachments || [],
        created_at: now,
      })
      .select()
      .single();

    if (msgError || !msg) {
      return { success: false, error: msgError?.message || 'Failed to send message' };
    }

    // Update ticket activity and status (if agent replies publicly, move to pending/waiting customer)
    const updatePayload: Record<string, unknown> = {
      last_activity_at: now,
      updated_at: now,
    };

    if (params.senderType === 'agent' && !params.isInternal) {
      updatePayload.status = 'pending';
    } else if (params.senderType === 'customer') {
      updatePayload.status = 'open';
    }

    await this.supabase
      .from('support_tickets')
      .update(updatePayload)
      .eq('store_id', params.storeId)
      .eq('id', params.ticketId);

    // Audit event
    await this.supabase.from('ticket_events').insert({
      store_id: params.storeId,
      ticket_id: params.ticketId,
      actor_type: params.senderType,
      actor_id: params.senderId || null,
      event_type: params.isInternal ? 'ticket.note_added' : 'ticket.replied',
      details: { sender_name: params.senderName, is_internal: params.isInternal },
    });

    return { success: true, message: msg as TicketMessage };
  }

  async updateStatus(
    storeId: string,
    ticketId: string,
    status: 'open' | 'pending' | 'resolved' | 'closed',
    actorId?: string,
    actorName?: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!storeId || !ticketId) return { success: false, error: 'Missing parameters' };

    const now = new Date().toISOString();
    const { error } = await this.supabase
      .from('support_tickets')
      .update({ status, updated_at: now, last_activity_at: now })
      .eq('store_id', storeId)
      .eq('id', ticketId);

    if (error) return { success: false, error: error.message };

    await this.supabase.from('ticket_events').insert({
      store_id: storeId,
      ticket_id: ticketId,
      actor_type: 'agent',
      actor_id: actorId || null,
      event_type: 'ticket.status_changed',
      details: { new_status: status, actor_name: actorName || 'Agent' },
    });

    return { success: true };
  }

  async updatePriority(
    storeId: string,
    ticketId: string,
    priority: 'low' | 'normal' | 'high' | 'urgent',
    actorId?: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!storeId || !ticketId) return { success: false, error: 'Missing parameters' };

    const slaHours = priority === 'urgent' ? 4 : priority === 'high' ? 12 : priority === 'normal' ? 24 : 48;
    const slaDueAt = new Date(Date.now() + slaHours * 3600 * 1000).toISOString();

    const { error } = await this.supabase
      .from('support_tickets')
      .update({ priority, sla_due_at: slaDueAt, updated_at: new Date().toISOString() })
      .eq('store_id', storeId)
      .eq('id', ticketId);

    if (error) return { success: false, error: error.message };

    await this.supabase.from('ticket_events').insert({
      store_id: storeId,
      ticket_id: ticketId,
      actor_type: 'agent',
      actor_id: actorId || null,
      event_type: 'ticket.priority_changed',
      details: { new_priority: priority, new_sla: slaDueAt },
    });

    return { success: true };
  }

  async assignTicket(
    storeId: string,
    ticketId: string,
    agentId: string | null,
    actorId?: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!storeId || !ticketId) return { success: false, error: 'Missing parameters' };

    const { error } = await this.supabase
      .from('support_tickets')
      .update({ assigned_agent_id: agentId, updated_at: new Date().toISOString() })
      .eq('store_id', storeId)
      .eq('id', ticketId);

    if (error) return { success: false, error: error.message };

    await this.supabase.from('ticket_events').insert({
      store_id: storeId,
      ticket_id: ticketId,
      actor_type: 'agent',
      actor_id: actorId || null,
      event_type: 'ticket.assigned',
      details: { assigned_agent_id: agentId },
    });

    return { success: true };
  }

  async listCannedReplies(storeId: string): Promise<{ success: boolean; replies: DeskCannedReply[]; error?: string }> {
    if (!storeId) return { success: false, replies: [], error: 'Store ID is required' };

    const { data, error } = await this.supabase
      .from('desk_canned_replies')
      .select('*')
      .eq('store_id', storeId)
      .order('created_at', { ascending: false });

    if (error) return { success: false, replies: [], error: error.message };
    return { success: true, replies: (data || []) as DeskCannedReply[] };
  }

  async createCannedReply(
    storeId: string,
    params: { title: string; shortcut: string; content: string }
  ): Promise<{ success: boolean; reply?: DeskCannedReply; error?: string }> {
    if (!storeId) return { success: false, error: 'Store ID is required' };
    if (!params.title?.trim() || !params.shortcut?.trim() || !params.content?.trim()) {
      return { success: false, error: 'Title, shortcut, and content are required' };
    }

    const shortcut = params.shortcut.startsWith('/') ? params.shortcut : `/${params.shortcut}`;

    const { data, error } = await this.supabase
      .from('desk_canned_replies')
      .insert({
        store_id: storeId,
        title: params.title.trim(),
        shortcut: shortcut.toLowerCase().trim(),
        content: params.content.trim(),
      })
      .select()
      .single();

    if (error || !data) {
      return { success: false, error: error?.message || 'Failed to create canned reply' };
    }
    return { success: true, reply: data as DeskCannedReply };
  }
}
