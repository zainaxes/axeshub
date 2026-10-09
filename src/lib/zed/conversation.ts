import type {
  ZedAmbiguousEntity,
  ZedClarificationRequest,
  ZedConfirmationRequest,
} from "./types";

export interface ConversationTurn {
  role: "user" | "zed";
  text: string;
  timestamp: number;
}

export interface ConversationState {
  conversationId: string;
  storeId: string;
  userId: string;
  pendingConfirmation?: ZedConfirmationRequest;
  pendingClarification?: ZedClarificationRequest;
  pendingAmbiguity?: {
    ambiguous: ZedAmbiguousEntity;
    originalCommandId: string;
    originalParams: Record<string, any>;
    targetSlotKey: string;
  };
  lastEntityContext?: {
    type: "product" | "order" | "customer" | "discount";
    id: string;
    name: string;
  };
  lastQueryResult?: any[];
  turns: ConversationTurn[];
  updatedAt: number;
}

// In-process cache scoped by conversationId with TTL cleanup
const conversationStore = new Map<string, ConversationState>();
const CONVERSATION_TTL_MS = 15 * 60 * 1000; // 15 minutes

export function getOrCreateConversation(
  conversationId: string,
  storeId: string,
  userId: string
): ConversationState {
  cleanExpiredConversations();

  let state = conversationStore.get(conversationId);
  if (!state) {
    state = {
      conversationId,
      storeId,
      userId,
      turns: [],
      updatedAt: Date.now(),
    };
    conversationStore.set(conversationId, state);
  }
  return state;
}

export function saveConversationState(state: ConversationState): void {
  state.updatedAt = Date.now();
  conversationStore.set(state.conversationId, state);
}

export function clearPendingInteraction(conversationId: string): void {
  const state = conversationStore.get(conversationId);
  if (state) {
    state.pendingConfirmation = undefined;
    state.pendingClarification = undefined;
    state.pendingAmbiguity = undefined;
    state.updatedAt = Date.now();
  }
}

function cleanExpiredConversations(): void {
  const now = Date.now();
  for (const [id, state] of conversationStore.entries()) {
    if (now - state.updatedAt > CONVERSATION_TTL_MS) {
      conversationStore.delete(id);
    }
  }
}
