"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  GiftCard,
  CreditLedgerEntry,
  PurseAnalytics,
} from "@/lib/apps/purse/service";
import { issueGiftCardAction, adjustStoreCreditAction } from "./actions";

interface PurseViewProps {
  storeId: string;
  initialGiftCards: GiftCard[];
  initialLedger: CreditLedgerEntry[];
  initialAnalytics: PurseAnalytics;
}

export function PurseView({
  storeId,
  initialGiftCards,
  initialLedger,
  initialAnalytics,
}: PurseViewProps) {
  const [giftCards, setGiftCards] = useState<GiftCard[]>(initialGiftCards);
  const [ledger, setLedger] = useState<CreditLedgerEntry[]>(initialLedger);
  const [analytics, setAnalytics] = useState<PurseAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<"overview" | "cards" | "ledger" | "issue">("overview");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Issue card form state
  const [issueAmount, setIssueAmount] = useState("50.00");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [message, setMessage] = useState("");
  const [revealedCode, setRevealedCode] = useState<string | null>(null);

  const handleIssueCard = async (e: React.FormEvent) => {
    e.preventDefault();
    const dollars = parseFloat(issueAmount);
    if (isNaN(dollars) || dollars <= 0) {
      alert("Please enter a valid amount.");
      return;
    }
    const amountCents = Math.round(dollars * 100);

    setSaving(true);
    setStatusMessage(null);
    const res = await issueGiftCardAction(storeId, {
      amountCents,
      currency: "USD",
      recipientEmail: recipientEmail.trim() || null,
      message: message.trim() || null,
    });
    setSaving(false);

    if (res.success) {
      setGiftCards([res.giftCard, ...giftCards]);
      setAnalytics((prev) => ({
        ...prev,
        totalOutstandingLiabilityCents: prev.totalOutstandingLiabilityCents + amountCents,
        giftCardLiabilityCents: prev.giftCardLiabilityCents + amountCents,
        activeGiftCardsCount: prev.activeGiftCardsCount + 1,
      }));
      setRevealedCode(res.plaintextCode);
      setRecipientEmail("");
      setMessage("");
    } else {
      setStatusMessage("Failed to issue card: " + (res.error || "Unknown error"));
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-4 pb-4 border-b border-[#E7E3D8]">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/apps"
              className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
            >
              Apps
            </Link>
            <span className="text-xs text-[#E7E3D8]">/</span>
            <span className="text-xs text-[#292923] font-medium">Purse</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Purse
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Gift cards, store credit accounts, and double-entry liability ledger.
          </p>
        </div>

        <Link
          href="/dashboard/apps/purse"
          className="text-xs text-[#68665D] hover:text-[#292923] transition-colors self-start"
        >
          App details
        </Link>
      </div>

      {statusMessage && (
        <div className="py-2 px-3 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]">
          {statusMessage}
        </div>
      )}

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Outstanding liability: </span>
          <span className="font-semibold text-[#292923]">
            ${(analytics.totalOutstandingLiabilityCents / 100).toFixed(2)}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Active cards: </span>
          <span className="font-semibold text-[#292923]">
            {analytics.activeGiftCardsCount} (${(analytics.giftCardLiabilityCents / 100).toFixed(2)})
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Store credit: </span>
          <span className="font-semibold text-[#292923]">
            ${(analytics.storeCreditLiabilityCents / 100).toFixed(2)}
          </span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Lifetime redemptions: </span>
          <span className="font-medium text-[#292923]">
            ${(analytics.totalLifetimeRedeemedCents / 100).toFixed(2)}
          </span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`pb-2.5 transition-colors ${
            activeTab === "overview"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Overview &amp; policies
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("cards")}
          className={`pb-2.5 transition-colors ${
            activeTab === "cards"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Gift cards ({giftCards.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("issue")}
          className={`pb-2.5 transition-colors ${
            activeTab === "issue"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Issue gift card
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("ledger")}
          className={`pb-2.5 transition-colors ${
            activeTab === "ledger"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Financial ledger ({ledger.length})
        </button>
      </div>

      {/* Tab: Overview */}
      {activeTab === "overview" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] divide-y divide-[#E7E3D8]">
          <div className="p-4 space-y-1">
            <h2 className="text-xs font-semibold text-[#292923]">Cryptographic security &amp; hashing at rest</h2>
            <p className="text-xs text-[#68665D] leading-relaxed">
              Purse stores gift card codes exclusively as irreversible SHA-256 hashes at rest. Full codes are revealed only once to the merchant at issuance time. Store staff and logs never retain plaintext codes, preventing card compromise.
            </p>
          </div>
          <div className="p-4 space-y-1">
            <h2 className="text-xs font-semibold text-[#292923]">Immutable double-entry ledger</h2>
            <p className="text-xs text-[#68665D] leading-relaxed">
              Every balance movement (issuance, redemption, return refund, manual adjustment) generates an immutable ledger row. Balances cannot be altered directly via raw database updates; balances are mathematically reconciled from ledger history.
            </p>
          </div>
        </div>
      )}

      {/* Tab: Issue Card */}
      {activeTab === "issue" && (
        <div className="max-w-xl">
          {revealedCode ? (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4">
              <div className="border-b border-[#E7E3D8] pb-2">
                <span className="text-[11px] font-mono text-[#68665D]">[Card issued successfully]</span>
                <h2 className="text-xs font-semibold text-[#292923] mt-1">One-time plaintext gift card code</h2>
                <p className="text-xs text-[#68665D] mt-0.5">
                  Copy and save this code now. For security, it is hashed at rest and cannot be recovered or displayed again.
                </p>
              </div>

              <div className="p-3 bg-[#F7F5EE] border border-[#E7E3D8] text-center font-mono text-sm font-semibold tracking-wider text-[#292923]">
                {revealedCode}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(revealedCode);
                    alert("Card code copied to clipboard.");
                  }}
                  className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
                >
                  Copy code
                </button>
                <button
                  type="button"
                  onClick={() => setRevealedCode(null)}
                  className="text-xs text-[#68665D] hover:text-[#292923] underline"
                >
                  Issue another card
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleIssueCard} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4">
              <div className="border-b border-[#E7E3D8] pb-2">
                <h2 className="text-xs font-semibold text-[#292923]">Issue gift card</h2>
                <p className="text-xs text-[#68665D] mt-0.5">
                  Creates an encrypted store instrument with full initial value credited.
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">
                  Card value (USD $)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1.00"
                  value={issueAmount}
                  onChange={(e) => setIssueAmount(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">
                  Recipient email (optional)
                </label>
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="recipient@example.com"
                  className="w-full text-xs px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292923] mb-1">
                  Personal message (optional)
                </label>
                <textarea
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  rows={2}
                  placeholder="Note for recipient"
                  className="w-full text-xs px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
              >
                {saving ? "Issuing..." : "Generate & issue gift card"}
              </button>
            </form>
          )}
        </div>
      )}

      {/* Tab: Gift Cards */}
      {activeTab === "cards" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          {giftCards.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#68665D]">
              No gift cards issued yet. Select &quot;Issue gift card&quot; to create one.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Card identifier</th>
                  <th className="py-2.5 px-4 font-medium">Recipient</th>
                  <th className="py-2.5 px-4 font-medium text-right">Initial value</th>
                  <th className="py-2.5 px-4 font-medium text-right">Current balance</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Issued</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {giftCards.map((card) => (
                  <tr key={card.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-[#292923]">
                      •••• {card.last_four}
                    </td>
                    <td className="py-3 px-4 text-[#68665D]">{card.recipient_email || "Anonymous"}</td>
                    <td className="py-3 px-4 text-right text-[#68665D]">
                      ${(card.initial_balance_cents / 100).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#292923]">
                      ${(card.current_balance_cents / 100).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 capitalize text-[#292923]">
                      {card.status}
                    </td>
                    <td className="py-3 px-4 text-right text-[#68665D]">
                      {new Date(card.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab: Ledger */}
      {activeTab === "ledger" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          {ledger.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#68665D]">
              No transactions recorded in the ledger yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Timestamp</th>
                  <th className="py-2.5 px-4 font-medium">Instrument</th>
                  <th className="py-2.5 px-4 font-medium">Entry type</th>
                  <th className="py-2.5 px-4 font-medium text-right">Amount</th>
                  <th className="py-2.5 px-4 font-medium text-right">Balance after</th>
                  <th className="py-2.5 px-4 font-medium">Order / Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                    <td className="py-3 px-4 text-[#68665D] font-mono text-[11px]">
                      {new Date(entry.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#292923] capitalize">
                      {entry.instrument_type.replace("_", " ")}
                    </td>
                    <td className="py-3 px-4 text-[11px] font-mono text-[#292923] uppercase">
                      {entry.entry_type.replace(/_/g, " ")}
                    </td>
                    <td className="py-3 px-4 text-right font-medium text-[#292923]">
                      {entry.amount_cents >= 0 ? "+" : ""}
                      ${(entry.amount_cents / 100).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right text-[#68665D]">
                      ${(entry.balance_after_cents / 100).toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-[#68665D] truncate max-w-xs">
                      {entry.order_id ? `Order #${entry.order_id.slice(0, 8)}` : entry.note || "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
}
