"use client";

import React, { useState } from "react";
import {
  StorePaymentGateway,
  StoreManualPaymentMethod,
  StorePaymentSettings,
  PaymentCaptureMethod,
  GiftCardExpirationType,
  ManualPaymentType,
} from "@/lib/settings/checkout-payment-types";
import {
  updatePaymentCaptureMethod,
  togglePaymentGateway,
  saveManualPaymentMethod,
  deleteManualPaymentMethod,
  updateGiftCardExpiration,
  toggleAppleWalletPasses,
} from "@/app/dashboard/settings/checkout-actions";
import {
  CreditCard,
  Building2,
  Wallet,
  CheckCircle2,
  AlertCircle,
  Plus,
  Trash2,
  Edit3,
  Clock,
  ExternalLink,
  Lock,
  Apple,
  Sliders,
  DollarSign,
  HelpCircle,
  ShieldAlert,
} from "lucide-react";

interface PaymentSettingsViewProps {
  settings: StorePaymentSettings;
  gateways: StorePaymentGateway[];
  manualMethods: StoreManualPaymentMethod[];
}

export function PaymentSettingsView({
  settings: initialSettings,
  gateways: initialGateways,
  manualMethods: initialManualMethods,
}: PaymentSettingsViewProps) {
  // 1. Payment Capture Method State
  const [captureMethod, setCaptureMethod] = useState<PaymentCaptureMethod>(
    initialSettings.payment_capture_method || "automatic"
  );
  const [savingCapture, setSavingCapture] = useState(false);

  // 2. Gateways State
  const [gateways, setGateways] = useState<StorePaymentGateway[]>(initialGateways);
  const [activeGatewayModal, setActiveGatewayModal] = useState<StorePaymentGateway | null>(null);
  const [gatewayCredentials, setGatewayCredentials] = useState<Record<string, string>>({});
  const [savingGateway, setSavingGateway] = useState(false);

  // 3. Manual Payment Methods State
  const [manualMethods, setManualMethods] = useState<StoreManualPaymentMethod[]>(initialManualMethods);
  const [manualModalOpen, setManualModalOpen] = useState(false);
  const [editingManual, setEditingManual] = useState<StoreManualPaymentMethod | null>(null);
  const [manualFormType, setManualFormType] = useState<ManualPaymentType>("custom");
  const [manualFormName, setManualFormName] = useState("");
  const [manualFormDetails, setManualFormDetails] = useState("");
  const [manualFormInstructions, setManualFormInstructions] = useState("");
  const [manualFormEnabled, setManualFormEnabled] = useState(true);
  const [savingManual, setSavingManual] = useState(false);

  // 4. Gift Card Expiration State
  const [giftCardType, setGiftCardType] = useState<GiftCardExpirationType>(
    initialSettings.gift_card_expiration_type || "no_expiry"
  );
  const [giftCardMonths, setGiftCardMonths] = useState<number>(
    initialSettings.gift_card_expiration_months || 12
  );
  const [savingGiftCard, setSavingGiftCard] = useState(false);

  // 5. Apple Wallet State
  const [appleWalletEnabled, setAppleWalletEnabled] = useState(
    initialSettings.apple_wallet_passes_enabled ?? false
  );
  const [applePassTypeId, setApplePassTypeId] = useState(
    initialSettings.apple_wallet_pass_type_id || ""
  );
  const [savingAppleWallet, setSavingAppleWallet] = useState(false);

  // Status feedback
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  const showStatus = (type: "success" | "error", text: string) => {
    setStatusMessage({ type, text });
    setTimeout(() => setStatusMessage(null), 5000);
  };

  // --------------------------------------------------------------------------
  // Handlers: Payment Capture Method
  // --------------------------------------------------------------------------
  const handleSaveCaptureMethod = async (method: PaymentCaptureMethod) => {
    setSavingCapture(true);
    setCaptureMethod(method);
    const res = await updatePaymentCaptureMethod(method);
    setSavingCapture(false);
    if (res.success) {
      showStatus("success", `Payment capture method updated to ${method}.`);
    } else {
      showStatus("error", res.error || "Failed to update payment capture method.");
    }
  };

  // --------------------------------------------------------------------------
  // Handlers: Gateway Toggling & Credentials
  // --------------------------------------------------------------------------
  const openGatewayConfig = (gw: StorePaymentGateway) => {
    setActiveGatewayModal(gw);
    setGatewayCredentials({
      apiKey: gw.credentials?.apiKey || "",
      secretKey: gw.credentials?.secretKey || "",
      merchantId: gw.credentials?.merchantId || "",
    });
  };

  const handleSaveGateway = async () => {
    if (!activeGatewayModal) return;
    setSavingGateway(true);
    const res = await togglePaymentGateway(
      activeGatewayModal.provider_key,
      activeGatewayModal.is_enabled,
      gatewayCredentials
    );
    setSavingGateway(false);
    if (res.success) {
      setGateways((prev) =>
        prev.map((g) =>
          g.provider_key === activeGatewayModal.provider_key
            ? { ...g, credentials: gatewayCredentials }
            : g
        )
      );
      setActiveGatewayModal(null);
      showStatus("success", `Gateway ${activeGatewayModal.display_name} credentials updated.`);
    } else {
      showStatus("error", res.error || "Failed to save gateway credentials.");
    }
  };

  const handleToggleGatewayStatus = async (providerKey: string, currentStatus: boolean) => {
    const nextStatus = !currentStatus;
    const res = await togglePaymentGateway(providerKey, nextStatus);
    if (res.success) {
      setGateways((prev) =>
        prev.map((g) => (g.provider_key === providerKey ? { ...g, is_enabled: nextStatus } : g))
      );
      showStatus("success", `Gateway ${nextStatus ? "enabled" : "disabled"}.`);
    } else {
      showStatus("error", res.error || "Failed to toggle gateway.");
    }
  };

  // --------------------------------------------------------------------------
  // Handlers: Manual Payment Methods
  // --------------------------------------------------------------------------
  const openCreateManual = (type: ManualPaymentType = "custom") => {
    setEditingManual(null);
    setManualFormType(type);
    if (type === "cod") {
      setManualFormName("Cash on Delivery (COD)");
      setManualFormDetails("Pay in cash upon doorstep delivery anywhere across Pakistan.");
      setManualFormInstructions("Please keep exact cash ready for the courier representative.");
    } else if (type === "bank_deposit") {
      setManualFormName("Bank Deposit / Raast / IBFT");
      setManualFormDetails("Direct transfer to our official bank account or Raast ID.");
      setManualFormInstructions(
        "Transfer funds to Title: Zedwix Commerce, IBAN: PK36MEZN0000000000000000. Send receipt via WhatsApp."
      );
    } else if (type === "money_order") {
      setManualFormName("Money Order");
      setManualFormDetails("Postal money order or cashier cheque.");
      setManualFormInstructions("Mail cashier cheque payable to store head office before order picking.");
    } else {
      setManualFormName("");
      setManualFormDetails("");
      setManualFormInstructions("");
    }
    setManualFormEnabled(true);
    setManualModalOpen(true);
  };

  const openEditManual = (method: StoreManualPaymentMethod) => {
    setEditingManual(method);
    setManualFormType(method.type);
    setManualFormName(method.name);
    setManualFormDetails(method.additional_details);
    setManualFormInstructions(method.payment_instructions);
    setManualFormEnabled(method.is_enabled);
    setManualModalOpen(true);
  };

  const handleSaveManualMethod = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualFormName.trim()) {
      showStatus("error", "Payment method name is required.");
      return;
    }

    setSavingManual(true);
    const res = await saveManualPaymentMethod({
      id: editingManual?.id,
      type: manualFormType,
      name: manualFormName,
      additionalDetails: manualFormDetails,
      paymentInstructions: manualFormInstructions,
      isEnabled: manualFormEnabled,
    });
    setSavingManual(false);

    if (res.success) {
      showStatus("success", `Manual payment method "${manualFormName}" saved successfully.`);
      setManualModalOpen(false);
      // Refresh local manual list
      if (editingManual) {
        setManualMethods((prev) =>
          prev.map((m) =>
            m.id === editingManual.id
              ? {
                  ...m,
                  name: manualFormName,
                  additional_details: manualFormDetails,
                  payment_instructions: manualFormInstructions,
                  is_enabled: manualFormEnabled,
                }
              : m
          )
        );
      } else {
        window.location.reload();
      }
    } else {
      showStatus("error", res.error || "Failed to save manual payment method.");
    }
  };

  const handleDeleteManual = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete "${name}"?`)) return;
    const res = await deleteManualPaymentMethod(id);
    if (res.success) {
      setManualMethods((prev) => prev.filter((m) => m.id !== id));
      showStatus("success", `Payment method "${name}" removed.`);
    } else {
      showStatus("error", res.error || "Failed to delete payment method.");
    }
  };

  const handleToggleManualStatus = async (method: StoreManualPaymentMethod) => {
    const nextStatus = !method.is_enabled;
    const res = await saveManualPaymentMethod({
      id: method.id,
      type: method.type,
      name: method.name,
      additionalDetails: method.additional_details,
      paymentInstructions: method.payment_instructions,
      isEnabled: nextStatus,
    });
    if (res.success) {
      setManualMethods((prev) =>
        prev.map((m) => (m.id === method.id ? { ...m, is_enabled: nextStatus } : m))
      );
      showStatus("success", `Method "${method.name}" ${nextStatus ? "activated" : "deactivated"}.`);
    } else {
      showStatus("error", res.error || "Failed to toggle payment method.");
    }
  };

  // --------------------------------------------------------------------------
  // Handlers: Gift Card Expiration
  // --------------------------------------------------------------------------
  const handleSaveGiftCard = async () => {
    setSavingGiftCard(true);
    const res = await updateGiftCardExpiration(giftCardType, giftCardMonths);
    setSavingGiftCard(false);
    if (res.success) {
      showStatus("success", "Gift card expiration policy saved.");
    } else {
      showStatus("error", res.error || "Failed to update gift card policy.");
    }
  };

  // --------------------------------------------------------------------------
  // Handlers: Apple Wallet Passes
  // --------------------------------------------------------------------------
  const handleSaveAppleWallet = async () => {
    setSavingAppleWallet(true);
    const res = await toggleAppleWalletPasses(appleWalletEnabled, applePassTypeId);
    setSavingAppleWallet(false);
    if (res.success) {
      showStatus("success", "Apple Wallet pass preferences saved.");
    } else {
      showStatus("error", res.error || "Failed to update Apple Wallet passes.");
    }
  };

  return (
    <div className="space-y-8">
      {/* Status banner */}
      {statusMessage && (
        <div
          className={`p-4 rounded-xl flex items-center gap-3 border text-sm transition-all duration-300 ${
            statusMessage.type === "success"
              ? "bg-[#e9e9e0] border-[#d6d6cb] text-[#111111] dark:text-neutral-200 dark:bg-neutral-800/40 dark:border-neutral-700 dark:text-neutral-200"
              : "bg-rose-50 border-rose-200 text-rose-800 dark:bg-rose-950/40 dark:border-rose-800 dark:text-rose-200"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-5 h-5 flex-shrink-0 text-neutral-900 dark:text-neutral-100 dark:text-neutral-300" />
          ) : (
            <AlertCircle className="w-5 h-5 flex-shrink-0 text-rose-600 dark:text-rose-400" />
          )}
          <span className="font-medium">{statusMessage.text}</span>
        </div>
      )}

      {/* ==================================================================== */}
      {/* E1. PAYMENT PROVIDERS (Task 32)                                       */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-primary" />
              Payment Providers
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Connect payment gateways to accept credit cards, debit cards, and local mobile wallets.
            </p>
          </div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-medium bg-secondary text-secondary-foreground border border-border">
            PCI-DSS Level 1 Ready
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {gateways.map((gw) => {
            const isConfigured = Boolean(gw.credentials && Object.keys(gw.credentials).length > 0);
            return (
              <div
                key={gw.id}
                className={`p-5 rounded-xl border transition-all duration-200 ${
                  gw.is_enabled
                    ? "border-primary/40 bg-primary/5 shadow-sm"
                    : "border-border bg-muted/20 hover:bg-muted/30"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground text-base">
                        {gw.display_name}
                      </span>
                      {gw.is_enabled && (
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-[#e9e9e0] text-[#111111] dark:text-neutral-200 dark:bg-neutral-800/60 dark:text-neutral-200">
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Transaction Fee:{" "}
                      <span className="font-medium text-foreground">
                        {gw.transaction_fee_rate}% + 0 PKR
                      </span>{" "}
                      per successful charge
                    </p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5 pt-1">
                      {isConfigured ? (
                        <span className="text-neutral-900 dark:text-neutral-100 dark:text-neutral-300 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> API Keys Connected
                        </span>
                      ) : (
                        <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" /> Credentials Required
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openGatewayConfig(gw)}
                      className="p-2 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground text-xs font-medium transition-colors"
                      title="Configure Credentials"
                    >
                      <Sliders className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleGatewayStatus(gw.provider_key, gw.is_enabled)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        gw.is_enabled
                          ? "bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-900"
                          : "bg-primary text-primary-foreground border-transparent hover:opacity-90"
                      }`}
                    >
                      {gw.is_enabled ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* ==================================================================== */}
      {/* E2. MORE WAYS TO PAY (Task 33)                                        */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Wallet className="w-5 h-5 text-primary" />
              More Ways to Pay
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Add offsite checkout integrations, Buy Now Pay Later (BNPL) or alternative payment channels.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreateManual("custom")}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80 border border-border text-xs font-medium transition-colors"
          >
            <Plus className="w-4 h-4" />
            Add Custom Offsite Method
          </button>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* E3. PAYMENT CAPTURE METHOD (Task 34)                                  */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <DollarSign className="w-5 h-5 text-primary" />
            Payment Capture Method
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Select when payment authorization turns into a captured charge on your customer&apos;s statement.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Automatic */}
          <div
            onClick={() => handleSaveCaptureMethod("automatic")}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              captureMethod === "automatic"
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border bg-muted/10 hover:bg-muted/30"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="payment_capture"
                checked={captureMethod === "automatic"}
                onChange={() => handleSaveCaptureMethod("automatic")}
                className="mt-1 h-4 w-4 text-primary focus:ring-primary"
              />
              <div className="space-y-1">
                <span className="font-medium text-foreground text-sm block">
                  Automatically capture payment for orders
                </span>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  The customer&apos;s payment method is immediately authorized and charged when the order is placed. Best for physical goods with reliable stock and instant digital products.
                </p>
              </div>
            </div>
          </div>

          {/* Manual */}
          <div
            onClick={() => handleSaveCaptureMethod("manual")}
            className={`p-4 rounded-xl border cursor-pointer transition-all ${
              captureMethod === "manual"
                ? "border-primary bg-primary/5 ring-1 ring-primary"
                : "border-border bg-muted/10 hover:bg-muted/30"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="payment_capture"
                checked={captureMethod === "manual"}
                onChange={() => handleSaveCaptureMethod("manual")}
                className="mt-1 h-4 w-4 text-primary focus:ring-primary"
              />
              <div className="space-y-1">
                <span className="font-medium text-foreground text-sm block">
                  Manually capture payment for orders
                </span>
                <p className="text-xs text-muted-foreground leading-relaxed">
                  The payment is authorized at checkout, but not charged until you manually capture the authorization in the orders manager prior to fulfillment.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* E4. MANUAL PAYMENT METHODS (Tasks 35, 36, 37)                         */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
          <div>
            <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary" />
              Manual Payment Methods
            </h2>
            <p className="text-sm text-muted-foreground mt-0.5">
              Payments made outside the online store (Cash on Delivery, Bank Deposit, Money Order).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateManual("cod")}
              className="px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-medium text-foreground transition-colors"
            >
              + COD
            </button>
            <button
              type="button"
              onClick={() => openCreateManual("bank_deposit")}
              className="px-3 py-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted text-xs font-medium text-foreground transition-colors"
            >
              + Bank Deposit
            </button>
            <button
              type="button"
              onClick={() => openCreateManual("custom")}
              className="px-3.5 py-1.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Manual Method
            </button>
          </div>
        </div>

        {/* Informational banner on approval-before-fulfillment */}
        <div className="p-4 rounded-xl border border-amber-200 bg-amber-50/60 dark:border-amber-900/60 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-200 flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
          <div className="leading-relaxed">
            <span className="font-semibold">Fulfillment Enforcement:</span> Orders placed via manual payment methods are marked with payment status <span className="font-mono font-semibold">Pending / Unpaid</span>. By system policy, manually paid orders must be formally approved and marked paid by staff before shipping fulfillment can execute.
          </div>
        </div>

        {manualMethods.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-border rounded-xl text-muted-foreground text-sm">
            No manual payment methods configured yet. Click above to add Cash on Delivery or Bank Deposit.
          </div>
        ) : (
          <div className="divide-y divide-border border border-border rounded-xl overflow-hidden">
            {manualMethods.map((method) => (
              <div
                key={method.id}
                className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-card hover:bg-muted/10 transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center gap-2.5">
                    <span className="font-semibold text-foreground text-sm">
                      {method.name}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-muted text-muted-foreground uppercase tracking-wider">
                      {method.type.replace("_", " ")}
                    </span>
                    {method.is_enabled ? (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-[#e9e9e0] text-[#111111] dark:text-neutral-200 dark:bg-neutral-800 dark:text-neutral-300">
                        Enabled
                      </span>
                    ) : (
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                        Disabled
                      </span>
                    )}
                  </div>
                  {method.additional_details && (
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      <span className="font-medium text-foreground">Checkout detail:</span>{" "}
                      {method.additional_details}
                    </p>
                  )}
                  {method.payment_instructions && (
                    <p className="text-xs text-muted-foreground line-clamp-1">
                      <span className="font-medium text-foreground">Instructions:</span>{" "}
                      {method.payment_instructions}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center">
                  <button
                    type="button"
                    onClick={() => handleToggleManualStatus(method)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      method.is_enabled
                        ? "bg-muted text-foreground border-border hover:bg-muted/80"
                        : "bg-[#e9e9e0] text-neutral-900 dark:text-neutral-100 border-[#d6d6cb] hover:bg-[#e9e9e0] dark:bg-neutral-800/40 dark:text-neutral-300 dark:border-neutral-700"
                    }`}
                  >
                    {method.is_enabled ? "Deactivate" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditManual(method)}
                    className="p-2 rounded-lg border border-border bg-background hover:bg-muted text-muted-foreground hover:text-foreground text-xs transition-colors"
                    title="Edit Method"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteManual(method.id, method.name)}
                    className="p-2 rounded-lg border border-rose-200 hover:bg-rose-50 text-rose-600 dark:border-rose-900 dark:hover:bg-rose-950/40 dark:text-rose-400 text-xs transition-colors"
                    title="Delete Method"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ==================================================================== */}
      {/* E5. GIFT CARD EXPIRATION (Task 38)                                    */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Clock className="w-5 h-5 text-primary" />
            Gift Card Expiration
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Set whether gift cards expire automatically after issuance.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-2">
            <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/10 cursor-pointer hover:bg-muted/30">
              <input
                type="radio"
                name="gift_card_expiry"
                checked={giftCardType === "no_expiry"}
                onChange={() => setGiftCardType("no_expiry")}
                className="h-4 w-4 text-primary focus:ring-primary"
              />
              <span className="text-sm font-medium text-foreground">
                Gift cards never expire (Recommended)
              </span>
            </label>

            <label className="flex items-center gap-3 p-3 rounded-lg border border-border bg-muted/10 cursor-pointer hover:bg-muted/30">
              <input
                type="radio"
                name="gift_card_expiry"
                checked={giftCardType === "expires_after_months"}
                onChange={() => setGiftCardType("expires_after_months")}
                className="h-4 w-4 text-primary focus:ring-primary"
              />
              <span className="text-sm font-medium text-foreground">
                Gift cards expire after a set period
              </span>
            </label>
          </div>

          {giftCardType === "expires_after_months" && (
            <div className="flex items-center gap-3 pl-7">
              <span className="text-sm text-muted-foreground">Expires after:</span>
              <input
                type="number"
                min={1}
                max={120}
                value={giftCardMonths}
                onChange={(e) => setGiftCardMonths(Math.max(1, parseInt(e.target.value) || 12))}
                className="w-24 px-3 py-1.5 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <span className="text-sm text-muted-foreground">months from issue date</span>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              disabled={savingGiftCard}
              onClick={handleSaveGiftCard}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium transition-colors"
            >
              {savingGiftCard ? "Saving..." : "Save Gift Card Policy"}
            </button>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* E6. APPLE WALLET PASSES (Task 39)                                     */}
      {/* ==================================================================== */}
      <div className="rounded-xl border border-border bg-card p-6 shadow-sm space-y-5">
        <div className="border-b border-border pb-3">
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Apple className="w-5 h-5 text-primary" />
            Apple Wallet Passes
          </h2>
          <p className="text-sm text-muted-foreground mt-0.5">
            Allow customers on iOS devices to add digital gift cards and loyalty passes directly to Apple Wallet.
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-xl border border-border bg-muted/10">
            <div className="space-y-0.5">
              <span className="text-sm font-medium text-foreground block">
                Enable Apple Wallet Digital Passes
              </span>
              <p className="text-xs text-muted-foreground">
                Generates a signed .pkpass bundle on order confirmation and customer account pages.
              </p>
            </div>
            <input
              type="checkbox"
              checked={appleWalletEnabled}
              onChange={(e) => setAppleWalletEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
            />
          </div>

          {appleWalletEnabled && (
            <div className="space-y-2">
              <label className="text-xs font-medium text-foreground">
                Apple Pass Type Identifier (pass.com.store.giftcard)
              </label>
              <input
                type="text"
                value={applePassTypeId}
                onChange={(e) => setApplePassTypeId(e.target.value)}
                placeholder="pass.com.yourstore.giftcard"
                className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary font-mono"
              />
              <p className="text-[11px] text-muted-foreground">
                Requires an active Apple Developer Program certificate uploaded to store assets.
              </p>
            </div>
          )}

          <div className="pt-2">
            <button
              type="button"
              disabled={savingAppleWallet}
              onClick={handleSaveAppleWallet}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium transition-colors"
            >
              {savingAppleWallet ? "Saving..." : "Save Apple Wallet Configuration"}
            </button>
          </div>
        </div>
      </div>

      {/* ==================================================================== */}
      {/* MODAL: Gateway Credentials                                           */}
      {/* ==================================================================== */}
      {activeGatewayModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-xl shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-semibold text-foreground text-base flex items-center gap-2">
                <Lock className="w-4 h-4 text-primary" />
                Configure {activeGatewayModal.display_name}
              </h3>
              <button
                type="button"
                onClick={() => setActiveGatewayModal(null)}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  API Key / Merchant Identifier
                </label>
                <input
                  type="text"
                  value={gatewayCredentials.apiKey || ""}
                  onChange={(e) =>
                    setGatewayCredentials({ ...gatewayCredentials, apiKey: e.target.value })
                  }
                  placeholder="e.g. pk_live_... or Merchant ID"
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Secret Key / Password Hash
                </label>
                <input
                  type="password"
                  value={gatewayCredentials.secretKey || ""}
                  onChange={(e) =>
                    setGatewayCredentials({ ...gatewayCredentials, secretKey: e.target.value })
                  }
                  placeholder="e.g. sk_live_... or Secure Hash"
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Sub-account / Terminal ID (Optional)
                </label>
                <input
                  type="text"
                  value={gatewayCredentials.merchantId || ""}
                  onChange={(e) =>
                    setGatewayCredentials({ ...gatewayCredentials, merchantId: e.target.value })
                  }
                  placeholder="Optional terminal identifier"
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs font-mono focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
              <button
                type="button"
                onClick={() => setActiveGatewayModal(null)}
                className="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-muted text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingGateway}
                onClick={handleSaveGateway}
                className="px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium"
              >
                {savingGateway ? "Saving..." : "Save Credentials"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* MODAL: Add / Edit Manual Payment Method                              */}
      {/* ==================================================================== */}
      {manualModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-card border border-border rounded-xl shadow-2xl max-w-lg w-full p-6 space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-semibold text-foreground text-base flex items-center gap-2">
                <Building2 className="w-4 h-4 text-primary" />
                {editingManual ? "Edit Manual Payment Method" : "Add Manual Payment Method"}
              </h3>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveManualMethod} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Payment Method Type
                </label>
                <select
                  value={manualFormType}
                  onChange={(e) => setManualFormType(e.target.value as ManualPaymentType)}
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                >
                  <option value="cod">Cash on Delivery (COD)</option>
                  <option value="bank_deposit">Bank Deposit / Raast / IBFT</option>
                  <option value="money_order">Money Order / Cashier Cheque</option>
                  <option value="custom">Custom Manual Payment Method</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Display Name (visible to customers at checkout)
                </label>
                <input
                  type="text"
                  required
                  value={manualFormName}
                  onChange={(e) => setManualFormName(e.target.value)}
                  placeholder="e.g. Bank Transfer (Meezan Bank / Raast)"
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Additional Details (shown at checkout step)
                </label>
                <textarea
                  rows={2}
                  value={manualFormDetails}
                  onChange={(e) => setManualFormDetails(e.target.value)}
                  placeholder="Short note explaining this payment method at checkout..."
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-foreground block mb-1">
                  Payment Instructions (displayed on thank you page & order email)
                </label>
                <textarea
                  rows={3}
                  value={manualFormInstructions}
                  onChange={(e) => setManualFormInstructions(e.target.value)}
                  placeholder="Provide bank account details, IBAN, and confirmation instructions..."
                  className="w-full px-3.5 py-2 rounded-lg border border-border bg-background text-foreground text-xs focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="manual_is_enabled"
                  checked={manualFormEnabled}
                  onChange={(e) => setManualFormEnabled(e.target.checked)}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
                <label htmlFor="manual_is_enabled" className="text-xs text-foreground cursor-pointer">
                  Activate this payment method immediately
                </label>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-border text-foreground hover:bg-muted text-xs font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
                  className="px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-90 text-xs font-medium"
                >
                  {savingManual ? "Saving..." : "Save Payment Method"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
