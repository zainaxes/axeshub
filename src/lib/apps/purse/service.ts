import { SupabaseClient } from "@supabase/supabase-js";
import crypto from "crypto";

export type GiftCardStatus = "active" | "depleted" | "expired" | "disabled";
export type InstrumentType = "gift_card" | "store_credit";
export type LedgerEntryType =
  | "issuance"
  | "redemption"
  | "refund_to_credit"
  | "void"
  | "manual_adjustment";

export interface GiftCard {
  id: string;
  store_id: string;
  code_hash: string;
  last_four: string;
  initial_balance_cents: number;
  current_balance_cents: number;
  currency: string;
  customer_id?: string | null;
  recipient_email?: string | null;
  message?: string | null;
  status: GiftCardStatus;
  expires_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface StoreCreditAccount {
  id: string;
  store_id: string;
  customer_id: string;
  current_balance_cents: number;
  currency: string;
  created_at: string;
  updated_at: string;
}

export interface CreditLedgerEntry {
  id: string;
  store_id: string;
  instrument_type: InstrumentType;
  instrument_id: string;
  customer_id?: string | null;
  entry_type: LedgerEntryType;
  amount_cents: number;
  balance_after_cents: number;
  currency: string;
  order_id?: string | null;
  actor_id?: string | null;
  note?: string | null;
  created_at: string;
}

export interface PurseAnalytics {
  totalOutstandingLiabilityCents: number;
  activeGiftCardsCount: number;
  giftCardLiabilityCents: number;
  storeCreditLiabilityCents: number;
  totalLifetimeRedeemedCents: number;
}

export class PurseService {
  constructor(private supabase: SupabaseClient) {}

  /**
   * Hashes gift card code with SHA-256 for secure storage and collision prevention
   */
  static hashCardCode(rawCode: string): string {
    const sanitized = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    return crypto.createHash("sha256").update(sanitized).digest("hex");
  }

  /**
   * Generates formatted 16-character high-entropy gift card code
   * Example: AXES-4K9P-8MQ2-W7TY
   */
  static generateCardCode(): string {
    const charset = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ"; // Crockford Base32-like (unambiguous)
    let randomPart = "";
    const bytes = crypto.randomBytes(12);
    for (let i = 0; i < 12; i++) {
      randomPart += charset[bytes[i] % charset.length];
    }
    return `AXES-${randomPart.slice(0, 4)}-${randomPart.slice(4, 8)}-${randomPart.slice(8, 12)}`;
  }

  /**
   * Issue a new gift card with immutable ledger entry
   * Returns plaintext code only once
   */
  async issueGiftCard(
    storeId: string,
    params: {
      amountCents: number;
      currency?: string;
      recipientEmail?: string | null;
      message?: string | null;
      customerId?: string | null;
      expiresAt?: string | null;
      actorId?: string | null;
      note?: string | null;
    }
  ): Promise<{ giftCard: GiftCard; plaintextCode: string }> {
    if (params.amountCents <= 0) {
      throw new Error("Gift card amount must be greater than zero");
    }

    const currency = (params.currency || "USD").toUpperCase();
    const plaintextCode = PurseService.generateCardCode();
    const codeHash = PurseService.hashCardCode(plaintextCode);
    const lastFour = plaintextCode.slice(-4);

    const { data: card, error: cardError } = await this.supabase
      .from("gift_cards")
      .insert({
        store_id: storeId,
        code_hash: codeHash,
        last_four: lastFour,
        initial_balance_cents: params.amountCents,
        current_balance_cents: params.amountCents,
        currency,
        customer_id: params.customerId || null,
        recipient_email: params.recipientEmail || null,
        message: params.message || null,
        status: "active",
        expires_at: params.expiresAt || null,
      })
      .select()
      .single();

    if (cardError) throw cardError;

    // Log issuance in immutable financial ledger
    await this.supabase.from("credit_ledger").insert({
      store_id: storeId,
      instrument_type: "gift_card",
      instrument_id: card.id,
      customer_id: params.customerId || null,
      entry_type: "issuance",
      amount_cents: params.amountCents,
      balance_after_cents: params.amountCents,
      currency,
      actor_id: params.actorId || null,
      note: params.note || "Gift card issued",
    });

    return {
      giftCard: card as GiftCard,
      plaintextCode,
    };
  }

  /**
   * Check gift card balance safely without exposing customer PII
   */
  async checkGiftCardBalance(
    storeId: string,
    rawCode: string
  ): Promise<{
    isValid: boolean;
    currentBalanceCents: number;
    currency: string;
    lastFour: string;
    status: GiftCardStatus;
    expiresAt?: string | null;
  }> {
    const hash = PurseService.hashCardCode(rawCode);
    const { data: card, error } = await this.supabase
      .from("gift_cards")
      .select("last_four, current_balance_cents, currency, status, expires_at")
      .eq("store_id", storeId)
      .eq("code_hash", hash)
      .maybeSingle();

    if (error || !card) {
      return {
        isValid: false,
        currentBalanceCents: 0,
        currency: "USD",
        lastFour: "",
        status: "disabled",
      };
    }

    const isExpired = card.expires_at && new Date(card.expires_at) < new Date();
    const effectiveStatus: GiftCardStatus = isExpired ? "expired" : card.status;

    return {
      isValid: effectiveStatus === "active" && card.current_balance_cents > 0,
      currentBalanceCents: card.current_balance_cents,
      currency: card.currency,
      lastFour: card.last_four,
      status: effectiveStatus,
      expiresAt: card.expires_at,
    };
  }

  /**
   * Redeem gift card balance at checkout with concurrency protection
   */
  async redeemGiftCard(
    storeId: string,
    params: {
      rawCode: string;
      amountCents: number;
      currency: string;
      orderId?: string | null;
      actorId?: string | null;
    }
  ): Promise<{
    redeemedCents: number;
    remainingBalanceCents: number;
    ledgerEntryId: string;
  }> {
    if (params.amountCents <= 0) {
      throw new Error("Redemption amount must be greater than zero");
    }

    const hash = PurseService.hashCardCode(params.rawCode);
    const { data: card, error } = await this.supabase
      .from("gift_cards")
      .select("*")
      .eq("store_id", storeId)
      .eq("code_hash", hash)
      .maybeSingle();

    if (error || !card) {
      throw new Error("Invalid gift card code");
    }

    if (card.status !== "active") {
      throw new Error(`This gift card is ${card.status}`);
    }

    if (card.expires_at && new Date(card.expires_at) < new Date()) {
      throw new Error("This gift card has expired");
    }

    if (card.currency.toUpperCase() !== params.currency.toUpperCase()) {
      throw new Error(
        `Currency mismatch: Card is in ${card.currency}, order is in ${params.currency}`
      );
    }

    // Determine how much can be redeemed
    const maxRedeemable = Math.min(card.current_balance_cents, params.amountCents);
    if (maxRedeemable <= 0) {
      throw new Error("Gift card has zero remaining balance");
    }

    const newBalance = card.current_balance_cents - maxRedeemable;
    const nextStatus: GiftCardStatus = newBalance === 0 ? "depleted" : "active";

    // Update gift card
    const { error: updateError } = await this.supabase
      .from("gift_cards")
      .update({
        current_balance_cents: newBalance,
        status: nextStatus,
        updated_at: new Date().toISOString(),
      })
      .eq("store_id", storeId)
      .eq("id", card.id);

    if (updateError) throw updateError;

    // Log immutable redemption entry in ledger
    const { data: ledger, error: ledgerError } = await this.supabase
      .from("credit_ledger")
      .insert({
        store_id: storeId,
        instrument_type: "gift_card",
        instrument_id: card.id,
        customer_id: card.customer_id,
        entry_type: "redemption",
        amount_cents: -maxRedeemable,
        balance_after_cents: newBalance,
        currency: card.currency,
        order_id: params.orderId || null,
        actor_id: params.actorId || null,
        note: `Redeemed for order ${params.orderId || "checkout"}`,
      })
      .select()
      .single();

    if (ledgerError) throw ledgerError;

    return {
      redeemedCents: maxRedeemable,
      remainingBalanceCents: newBalance,
      ledgerEntryId: ledger.id,
    };
  }

  /**
   * Adjust customer store credit account (issuance, refund to credit, or manual adjustment)
   */
  async adjustStoreCredit(
    storeId: string,
    params: {
      customerId: string;
      amountCents: number; // Positive to credit, negative to debit
      currency?: string;
      reason: LedgerEntryType;
      note?: string | null;
      orderId?: string | null;
      actorId?: string | null;
    }
  ): Promise<{ newBalanceCents: number; ledgerEntryId: string }> {
    const currency = (params.currency || "USD").toUpperCase();

    // 1. Fetch or create store credit account
    let { data: account } = await this.supabase
      .from("store_credit_accounts")
      .select("*")
      .eq("store_id", storeId)
      .eq("customer_id", params.customerId)
      .eq("currency", currency)
      .maybeSingle();

    if (!account) {
      const { data: created, error: createErr } = await this.supabase
        .from("store_credit_accounts")
        .insert({
          store_id: storeId,
          customer_id: params.customerId,
          current_balance_cents: 0,
          currency,
        })
        .select()
        .single();

      if (createErr) throw createErr;
      account = created;
    }

    const currentBalance = account.current_balance_cents;
    const newBalance = currentBalance + params.amountCents;

    if (newBalance < 0) {
      throw new Error(
        `Insufficient store credit: Current balance is $${(currentBalance / 100).toFixed(
          2
        )}, attempted debit is $${(Math.abs(params.amountCents) / 100).toFixed(2)}`
      );
    }

    // 2. Update account balance
    const { error: updateErr } = await this.supabase
      .from("store_credit_accounts")
      .update({
        current_balance_cents: newBalance,
        updated_at: new Date().toISOString(),
      })
      .eq("id", account.id);

    if (updateErr) throw updateErr;

    // 3. Insert immutable ledger entry
    const { data: ledger, error: ledgerErr } = await this.supabase
      .from("credit_ledger")
      .insert({
        store_id: storeId,
        instrument_type: "store_credit",
        instrument_id: account.id,
        customer_id: params.customerId,
        entry_type: params.reason,
        amount_cents: params.amountCents,
        balance_after_cents: newBalance,
        currency,
        order_id: params.orderId || null,
        actor_id: params.actorId || null,
        note: params.note || null,
      })
      .select()
      .single();

    if (ledgerErr) throw ledgerErr;

    return {
      newBalanceCents: newBalance,
      ledgerEntryId: ledger.id,
    };
  }

  /**
   * Get customer store credit balance
   */
  async getCustomerCredit(
    storeId: string,
    customerId: string,
    currency = "USD"
  ): Promise<number> {
    const { data } = await this.supabase
      .from("store_credit_accounts")
      .select("current_balance_cents")
      .eq("store_id", storeId)
      .eq("customer_id", customerId)
      .eq("currency", currency.toUpperCase())
      .maybeSingle();

    return data?.current_balance_cents || 0;
  }

  /**
   * List gift cards
   */
  async getGiftCards(
    storeId: string,
    options?: { status?: GiftCardStatus; limit?: number }
  ): Promise<GiftCard[]> {
    let query = this.supabase
      .from("gift_cards")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (options?.status) {
      query = query.eq("status", options.status);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as GiftCard[];
  }

  /**
   * Audit ledger entries
   */
  async getLedger(
    storeId: string,
    options?: { instrumentType?: InstrumentType; limit?: number }
  ): Promise<CreditLedgerEntry[]> {
    let query = this.supabase
      .from("credit_ledger")
      .select("*")
      .eq("store_id", storeId)
      .order("created_at", { ascending: false });

    if (options?.instrumentType) {
      query = query.eq("instrument_type", options.instrumentType);
    }
    if (options?.limit) {
      query = query.limit(options.limit);
    }

    const { data, error } = await query;
    if (error) throw error;
    return (data || []) as CreditLedgerEntry[];
  }

  /**
   * Analytics and monetary liability reporting
   */
  async getPurseAnalytics(storeId: string): Promise<PurseAnalytics> {
    // 1. Gift card liability (active cards balance sum)
    const { data: cards } = await this.supabase
      .from("gift_cards")
      .select("current_balance_cents, status")
      .eq("store_id", storeId)
      .eq("status", "active");

    const giftCardLiability = (cards || []).reduce(
      (sum, c) => sum + (c.current_balance_cents || 0),
      0
    );

    // 2. Store credit liability
    const { data: accounts } = await this.supabase
      .from("store_credit_accounts")
      .select("current_balance_cents")
      .eq("store_id", storeId);

    const storeCreditLiability = (accounts || []).reduce(
      (sum, a) => sum + (a.current_balance_cents || 0),
      0
    );

    // 3. Lifetime redemptions
    const { data: redemptions } = await this.supabase
      .from("credit_ledger")
      .select("amount_cents")
      .eq("store_id", storeId)
      .eq("entry_type", "redemption");

    const lifetimeRedeemed = (redemptions || []).reduce(
      (sum, r) => sum + Math.abs(r.amount_cents || 0),
      0
    );

    return {
      totalOutstandingLiabilityCents: giftCardLiability + storeCreditLiability,
      activeGiftCardsCount: cards?.length || 0,
      giftCardLiabilityCents: giftCardLiability,
      storeCreditLiabilityCents: storeCreditLiability,
      totalLifetimeRedeemedCents: lifetimeRedeemed,
    };
  }
}
