'use server';

import { createClient } from '@/lib/supabase/server';
import { DeskService } from '@/lib/apps/desk/service';

export async function getDeskTicketsAction(
  storeId: string,
  filters?: { status?: string; priority?: string; search?: string }
) {
  try {
    const supabase = await createClient();
    const service = new DeskService(supabase);
    return await service.getTickets(storeId, filters);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, tickets: [], error: msg };
  }
}

export async function createDeskTicketAction(params: {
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
}) {
  try {
    const supabase = await createClient();
    const service = new DeskService(supabase);
    return await service.createTicket(params);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}

export async function getDeskTicketDetailsAction(storeId: string, ticketId: string) {
  try {
    const supabase = await createClient();
    const service = new DeskService(supabase);
    return await service.getTicketDetails(storeId, ticketId, true);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, messages: [], events: [], error: msg };
  }
}

export async function addDeskMessageAction(params: {
  storeId: string;
  ticketId: string;
  senderName: string;
  isInternal: boolean;
  body: string;
  senderId?: string;
}) {
  try {
    const supabase = await createClient();
    const service = new DeskService(supabase);
    return await service.addMessage({
      storeId: params.storeId,
      ticketId: params.ticketId,
      senderType: 'agent',
      senderId: params.senderId,
      senderName: params.senderName,
      isInternal: params.isInternal,
      body: params.body,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}

export async function updateDeskTicketStatusAction(
  storeId: string,
  ticketId: string,
  status: 'open' | 'pending' | 'resolved' | 'closed',
  actorName?: string
) {
  try {
    const supabase = await createClient();
    const service = new DeskService(supabase);
    return await service.updateStatus(storeId, ticketId, status, undefined, actorName);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}

export async function updateDeskTicketPriorityAction(
  storeId: string,
  ticketId: string,
  priority: 'low' | 'normal' | 'high' | 'urgent'
) {
  try {
    const supabase = await createClient();
    const service = new DeskService(supabase);
    return await service.updatePriority(storeId, ticketId, priority);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}

export async function listDeskCannedRepliesAction(storeId: string) {
  try {
    const supabase = await createClient();
    const service = new DeskService(supabase);
    return await service.listCannedReplies(storeId);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, replies: [], error: msg };
  }
}

export async function createDeskCannedReplyAction(
  storeId: string,
  params: { title: string; shortcut: string; content: string }
) {
  try {
    const supabase = await createClient();
    const service = new DeskService(supabase);
    return await service.createCannedReply(storeId, params);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Unknown error';
    return { success: false, error: msg };
  }
}
