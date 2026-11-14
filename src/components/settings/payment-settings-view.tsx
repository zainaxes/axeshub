"use client";

import React, { useState } from "react";
import { confirmDialog } from "@/components/ui/feedback";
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
  Lock,
  Smartphone,
  Sliders,
  Banknote,
  ShieldAlert,
  X,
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
  const [manualBankName, setManualBankName] = useState("");
  const [manualAccountTitle, setManualAccountTitle] = useState("");
  const [manualAccountNumber, setManualAccountNumber] = useState("");
  const [manualIban, setManualIban] = useState("");
  const [manualRaastId, setManualRaastId] = useState("");
  const [manualBranchCode, setManualBranchCode] = useState("");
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
    setManualBankName("");
    setManualAccountTitle("");
    setManualAccountNumber("");
    setManualIban("");
    setManualRaastId("");
    setManualBranchCode("");
    if (type === "cod") {
      setManualFormName("Cash on Delivery (COD)");
      setManualFormDetails("Pay in cash upon doorstep delivery anywhere across Pakistan.");
      setManualFormInstructions("Please keep exact cash ready for the courier representative.");
    } else if (type === "bank_deposit") {
      setManualFormName("Bank Deposit / Raast / IBFT");
      setManualFormDetails("Direct transfer to our official bank account or Raast ID.");
      setManualFormInstructions(
        "Please transfer order total to our bank account and upload your payment slip/screenshot below."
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
    setManualBankName(method.bank_name || "");
    setManualAccountTitle(method.account_title || "");
    setManualAccountNumber(method.account_number || "");
    setManualIban(method.iban || "");
    setManualRaastId(method.raast_id || "");
    setManualBranchCode(method.branch_code || "");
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
      bankName: manualBankName,
      accountTitle: manualAccountTitle,
      accountNumber: manualAccountNumber,
      iban: manualIban,
      raastId: manualRaastId,
      branchCode: manualBranchCode,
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
                bank_name: manualBankName,
                account_title: manualAccountTitle,
                account_number: manualAccountNumber,
                iban: manualIban,
                raast_id: manualRaastId,
                branch_code: manualBranchCode,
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
    const ok = await confirmDialog({
      title: "Remove payment method",
      message: `Are you sure you want to delete "${name}"?`,
      confirmLabel: "Delete",
      destructive: true,
    });
    if (!ok) return;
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
    <div className="space-y-6 max-w-4xl pb-16">
      {/* Status banner */}
      {statusMessage && (
        <div
          className={`p-3.5 rounded-xl flex items-center gap-2.5 border text-xs font-medium ${
            statusMessage.type === "success"
              ? "bg-[#c1d3c1] border-[#87a987] text-[#1e3f20]"
              : "bg-[#dfc5cc] border-[#b98390] text-[#7f1d1d]"
          }`}
        >
          {statusMessage.type === "success" ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[#1e3f20]" strokeWidth={1.5} />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-[#7f1d1d]" strokeWidth={1.5} />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* E1. PAYMENT PROVIDERS */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#a59cb0] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#000000] flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
              Payment providers
            </h2>
            <p className="text-xs text-[#1f1c24] mt-0.5">
              Connect payment gateways to accept credit cards, debit cards, and local mobile wallets.
            </p>
          </div>
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-[11px] font-medium bg-[#bbb4c4] text-[#000000] border border-[#968da3] self-start sm:self-center">
            PCI-DSS Level 1 Ready
          </span>
        </div>

        <div className="rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/60 p-3 text-xs text-[#1f1c24] flex items-start gap-2.5">
          <Clock className="w-4 h-4 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <span className="font-semibold text-[#000000]">Storefront Policy:</span> Card gateways are active on the backend infrastructure. On customer checkout, external online card gateways are badged as <strong className="font-mono text-[#1e3f20]">Coming Soon</strong> so buyers settle directly via Bank Transfer / Raast or Cash on Delivery.
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {gateways.map((gw) => {
            const isConfigured = Boolean(gw.credentials && Object.keys(gw.credentials).length > 0);
            return (
              <div
                key={gw.id}
                className={`p-4 rounded-xl border transition-colors ${
                  gw.is_enabled
                    ? "border-[#15803d] bg-[#c1d3c1]"
                    : "border-[#a59cb0] bg-[#c8c2cf]/60 hover:bg-[#bbb4c4]/60"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-[#000000] text-sm">
                        {gw.display_name}
                      </span>
                      {gw.is_enabled && (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20]" />
                          Active
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#1f1c24] tabular-nums">
                      Transaction fee:{" "}
                      <span className="font-mono font-medium text-[#000000]">
                        {gw.transaction_fee_rate}% + 0 PKR
                      </span>{" "}
                      per charge
                    </p>
                    <p className="text-xs flex items-center gap-1.5 pt-1">
                      {isConfigured ? (
                        <span className="text-[#1e3f20] font-medium flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#1e3f20]" strokeWidth={1.5} /> API keys connected
                        </span>
                      ) : (
                        <span className="text-[#1e3f20] font-medium flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5 text-[#1e3f20]" strokeWidth={1.5} /> Credentials required
                        </span>
                      )}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => openGatewayConfig(gw)}
                      className="p-2 rounded-lg border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-[#1f1c24] hover:text-[#000000] text-xs font-medium transition-colors"
                      title="Configure credentials"
                      aria-label={`Configure ${gw.display_name} credentials`}
                    >
                      <Sliders className="w-3.5 h-3.5" strokeWidth={1.5} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleGatewayStatus(gw.provider_key, gw.is_enabled)}
                      className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors ${
                        gw.is_enabled
                          ? "bg-[#dfc5cc] text-[#7f1d1d] border-[#b98390] hover:bg-[#fee2e2]"
                          : "bg-[#1e3f20] text-[#e1dde7] border-transparent hover:bg-[#142c16]"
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

      {/* E2. MORE WAYS TO PAY */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#000000] flex items-center gap-2">
              <Wallet className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
              More ways to pay
            </h2>
            <p className="text-xs text-[#1f1c24] mt-0.5">
              Add offsite checkout integrations, installment plans, or alternative payment channels.
            </p>
          </div>
          <button
            type="button"
            onClick={() => openCreateManual("custom")}
            className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[#bbb4c4] text-[#000000] hover:bg-[#bbb4c4] border border-[#968da3] text-xs font-medium transition-colors self-start sm:self-center"
          >
            <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
            Add offsite method
          </button>
        </div>
      </div>

      {/* E3. PAYMENT CAPTURE METHOD */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
        <div className="border-b border-[#a59cb0] pb-3">
            <h2 className="text-sm font-semibold text-[#000000] flex items-center gap-2">
            <Banknote className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
            Payment capture method
          </h2>
            <p className="text-xs text-[#1f1c24] mt-0.5">
            Select when payment authorization turns into a captured charge on your customer&apos;s statement.
          </p>
        </div>

        <div className="rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/60 p-3 text-xs text-[#1f1c24] flex items-start gap-2.5">
          <Clock className="w-4 h-4 text-[#1e3f20] shrink-0 mt-0.5" strokeWidth={1.5} />
          <div>
            <span className="font-semibold text-[#000000]">Storefront Policy:</span> Card gateways are active on the backend infrastructure. On customer checkout, external online card gateways are badged as <strong className="font-mono text-[#1e3f20]">Coming Soon</strong> so buyers settle directly via Bank Transfer / Raast or Cash on Delivery.
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div
            onClick={() => handleSaveCaptureMethod("automatic")}
            className={`p-4 rounded-xl border cursor-pointer transition-colors ${
              captureMethod === "automatic"
                ? "border-[#15803d] bg-[#c1d3c1] ring-1 ring-[#15803d]"
                : "border-[#a59cb0] bg-[#c8c2cf]/50 hover:bg-[#bbb4c4]/70"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="payment_capture"
                checked={captureMethod === "automatic"}
                onChange={() => handleSaveCaptureMethod("automatic")}
                disabled={savingCapture}
                className="mt-1 h-4 w-4 accent-[#15803d]"
              />
              <div className="space-y-1">
                <span className="font-medium text-[#000000] text-xs block">
                  Automatically capture payment for orders
                </span>
                <p className="text-xs text-[#1f1c24] leading-relaxed">
                  Payment is immediately authorized and charged when the order is placed. Best for stocked inventory and instant digital products.
                </p>
              </div>
            </div>
          </div>

          <div
            onClick={() => handleSaveCaptureMethod("manual")}
            className={`p-4 rounded-xl border cursor-pointer transition-colors ${
              captureMethod === "manual"
                ? "border-[#15803d] bg-[#c1d3c1] ring-1 ring-[#15803d]"
                : "border-[#a59cb0] bg-[#c8c2cf]/50 hover:bg-[#bbb4c4]/70"
            }`}
          >
            <div className="flex items-start gap-3">
              <input
                type="radio"
                name="payment_capture"
                checked={captureMethod === "manual"}
                onChange={() => handleSaveCaptureMethod("manual")}
                disabled={savingCapture}
                className="mt-1 h-4 w-4 accent-[#15803d]"
              />
              <div className="space-y-1">
                <span className="font-medium text-[#000000] text-xs block">
                  Manually capture payment for orders
                </span>
                <p className="text-xs text-[#1f1c24] leading-relaxed">
                  Payment is authorized at checkout and captured manually in the orders manager prior to dispatch.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* E4. MANUAL PAYMENT METHODS */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-[#a59cb0] pb-4">
          <div>
            <h2 className="text-sm font-semibold text-[#000000] flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
              Manual payment methods
            </h2>
            <p className="text-xs text-[#1f1c24] mt-0.5">
              Payments settled outside online card processing (Cash on Delivery, Bank Deposit, Money Order).
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openCreateManual("cod")}
              className="h-8 px-3 rounded-lg border border-[#968da3] bg-[#bbb4c4] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] transition-colors"
            >
              + COD
            </button>
            <button
              type="button"
              onClick={() => openCreateManual("bank_deposit")}
              className="h-8 px-3 rounded-lg border border-[#968da3] bg-[#bbb4c4] hover:bg-[#bbb4c4] text-xs font-medium text-[#000000] transition-colors"
            >
              + Bank deposit
            </button>
            <button
              type="button"
              onClick={() => openCreateManual("custom")}
              className="h-8 px-3.5 rounded-lg bg-[#1e3f20] text-[#e1dde7] hover:bg-[#142c16] text-xs font-medium transition-colors flex items-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Add manual method
            </button>
          </div>
        </div>

        {/* Informational banner */}
        <div className="p-3.5 rounded-xl border border-[#87a987] bg-[#c1d3c1] text-xs text-[#1e3f20] flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5 text-[#1e3f20]" strokeWidth={1.5} />
          <div className="leading-relaxed">
            <span className="font-semibold">Fulfillment policy:</span> Orders placed via manual payment methods carry payment status <span className="font-mono font-medium">Pending / Unpaid</span> until marked paid or dispatched for COD collection.
          </div>
        </div>

        {manualMethods.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[#968da3] bg-[#c8c2cf] rounded-xl text-[#1f1c24] text-xs">
            No manual payment methods configured yet. Add Cash on Delivery or Bank Deposit above.
          </div>
        ) : (
          <div className="divide-y divide-[#a59cb0] border border-[#a59cb0] rounded-xl overflow-hidden">
            {manualMethods.map((method) => (
              <div
                key={method.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-[#d6d1dc] hover:bg-[#c8c2cf]/70 transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-medium text-[#000000] text-sm">
                      {method.name}
                    </span>
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#bbb4c4] text-[#1f1c24] border border-[#a59cb0] capitalize">
                      {method.type.replace("_", " ")}
                    </span>
                    {method.is_enabled ? (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1e3f20]" />
                        Enabled
                      </span>
                    ) : (
                        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[11px] font-medium bg-[#c1d3c1] text-[#1e3f20] border border-[#87a987]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#3d3745]" />
                        Disabled
                      </span>
                    )}
                  </div>
                  {method.additional_details && (
                    <p className="text-xs text-[#1f1c24] line-clamp-1">
                      <span className="font-medium text-[#000000]">Checkout detail:</span>{" "}
                      {method.additional_details}
                    </p>
                  )}
                  {method.payment_instructions && (
                    <p className="text-xs text-[#1f1c24] line-clamp-1">
                      <span className="font-medium text-[#000000]">Instructions:</span>{" "}
                      {method.payment_instructions}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleManualStatus(method)}
                    className={`h-8 px-3 rounded-lg text-xs font-medium border transition-colors ${
                      method.is_enabled
                          ? "bg-[#dfc5cc] text-[#7f1d1d] border-[#b98390] hover:bg-[#fee2e2]"
                          : "bg-[#1e3f20] text-[#e1dde7] border-transparent hover:bg-[#142c16]"
                    }`}
                  >
                    {method.is_enabled ? "Deactivate" : "Activate"}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditManual(method)}
                    className="p-1.5 rounded-lg border border-[#968da3] bg-[#d6d1dc] hover:bg-[#bbb4c4] text-[#1f1c24] hover:text-[#000000] transition-colors"
                    title="Edit method"
                    aria-label={`Edit ${method.name}`}
                  >
                    <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteManual(method.id, method.name)}
                    className="p-1.5 rounded-lg border border-[#b98390] bg-[#d6d1dc] hover:bg-[#dfc5cc] text-[#7f1d1d] transition-colors"
                    title="Delete method"
                    aria-label={`Delete ${method.name}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* E5. GIFT CARD EXPIRATION */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
        <div className="border-b border-[#a59cb0] pb-3">
            <h2 className="text-sm font-semibold text-[#000000] flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
            Gift card expiration
          </h2>
            <p className="text-xs text-[#1f1c24] mt-0.5">
            Set whether gift cards expire automatically after issuance.
          </p>
        </div>

        <div className="space-y-3">
          <div className="space-y-2">
            <label className="flex items-center gap-3 p-3 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 hover:bg-[#bbb4c4]/70 cursor-pointer transition-colors">
              <input
                type="radio"
                name="gift_card_expiry"
                checked={giftCardType === "no_expiry"}
                onChange={() => setGiftCardType("no_expiry")}
                className="h-4 w-4 accent-[#000000]"
              />
              <span className="text-xs font-medium text-[#000000]">
                Gift cards never expire (recommended)
              </span>
            </label>

            <label className="flex items-center gap-3 p-3 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 hover:bg-[#bbb4c4]/70 cursor-pointer transition-colors">
              <input
                type="radio"
                name="gift_card_expiry"
                checked={giftCardType === "expires_after_months"}
                onChange={() => setGiftCardType("expires_after_months")}
                className="h-4 w-4 accent-[#000000]"
              />
              <span className="text-xs font-medium text-[#000000]">
                Gift cards expire after a set period
              </span>
            </label>
          </div>

          {giftCardType === "expires_after_months" && (
            <div className="flex items-center gap-2.5 pl-7">
              <span className="text-xs text-[#1f1c24]">Expires after</span>
              <input
                type="number"
                min={1}
                max={120}
                value={giftCardMonths}
                onChange={(e) => setGiftCardMonths(Math.max(1, parseInt(e.target.value) || 12))}
                className="w-20 h-8 px-2.5 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs font-mono tabular-nums focus:outline-none focus:border-[#000000]"
              />
              <span className="text-xs text-[#1f1c24]">months from issue date</span>
            </div>
          )}

          <div className="pt-1">
            <button
              type="button"
              disabled={savingGiftCard}
              onClick={handleSaveGiftCard}
              className="h-8 px-4 rounded-lg bg-[#1e3f20] text-[#e1dde7] hover:bg-[#142c16] text-xs font-medium transition-colors"
            >
              {savingGiftCard ? "Saving..." : "Save gift card policy"}
            </button>
          </div>
        </div>
      </div>

      {/* E6. APPLE WALLET PASSES */}
      <div className="rounded-xl border border-[#a59cb0] bg-[#d6d1dc] p-5 space-y-4">
        <div className="border-b border-[#a59cb0] pb-3">
            <h2 className="text-sm font-semibold text-[#000000] flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
            Apple Wallet passes
          </h2>
            <p className="text-xs text-[#1f1c24] mt-0.5">
            Allow customers on iOS devices to save digital gift cards and loyalty passes in Apple Wallet.
          </p>
        </div>

        <div className="space-y-4">
          <div className="flex items-center justify-between p-4 rounded-xl border border-[#a59cb0] bg-[#c8c2cf]/60 gap-4">
            <div className="space-y-0.5">
              <span className="text-xs font-medium text-[#000000] block">
                Apple Wallet digital pass metadata (Upcoming)
              </span>
              <p className="text-xs text-[#1f1c24]">
                Save your Pass Type Identifier in advance. Native Apple .pkpass signing requires server certificate upload support planned for post-Early Access release.
              </p>
            </div>
            <input
              type="checkbox"
              checked={appleWalletEnabled}
              onChange={(e) => setAppleWalletEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-[#000000]"
            />
          </div>

          {appleWalletEnabled && (
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#000000] block">
                Apple Pass Type identifier (pass.com.store.giftcard)
              </label>
              <input
                type="text"
                value={applePassTypeId}
                onChange={(e) => setApplePassTypeId(e.target.value)}
                placeholder="pass.com.yourstore.giftcard"
                className="w-full h-9 px-3 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs font-mono focus:outline-none focus:border-[#000000]"
              />
              <p className="text-[11px] text-[#3d3745]">
                Requires an active Apple Developer Program certificate uploaded to store assets.
              </p>
            </div>
          )}

          <div>
            <button
              type="button"
              disabled={savingAppleWallet}
              onClick={handleSaveAppleWallet}
              className="h-8 px-4 rounded-lg bg-[#1e3f20] text-[#e1dde7] hover:bg-[#142c16] text-xs font-medium transition-colors"
            >
              {savingAppleWallet ? "Saving..." : "Save Apple Wallet settings"}
            </button>
          </div>
        </div>
      </div>

      {/* MODAL: Gateway Credentials */}
      {activeGatewayModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4"
          onClick={() => setActiveGatewayModal(null)}
        >
          <div
            className="bg-[#d6d1dc] border border-[#a59cb0] rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#a59cb0] pb-3">
              <h3 className="font-semibold text-[#000000] text-sm flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
                Configure {activeGatewayModal.display_name}
              </h3>
              <button
                type="button"
                onClick={() => setActiveGatewayModal(null)}
                aria-label="Close modal"
                className="text-[#1f1c24] hover:text-[#000000] p-1 rounded-md hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-medium text-[#000000] block mb-1.5">
                  API key / Merchant identifier
                </label>
                <input
                  type="text"
                  value={gatewayCredentials.apiKey || ""}
                  onChange={(e) =>
                    setGatewayCredentials({ ...gatewayCredentials, apiKey: e.target.value })
                  }
                  placeholder="e.g. pk_live_... or Merchant ID"
                  className="w-full h-9 px-3 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] text-xs font-mono focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[#000000] block mb-1.5">
                  Secret key / Password hash
                </label>
                <input
                  type="password"
                  value={gatewayCredentials.secretKey || ""}
                  onChange={(e) =>
                    setGatewayCredentials({ ...gatewayCredentials, secretKey: e.target.value })
                  }
                  placeholder="e.g. sk_live_... or Secure Hash"
                  className="w-full h-9 px-3 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] text-xs font-mono focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[#000000] block mb-1.5">
                  Sub-account / Terminal ID (optional)
                </label>
                <input
                  type="text"
                  value={gatewayCredentials.merchantId || ""}
                  onChange={(e) =>
                    setGatewayCredentials({ ...gatewayCredentials, merchantId: e.target.value })
                  }
                  placeholder="Optional terminal identifier"
                  className="w-full h-9 px-3 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] text-xs font-mono focus:outline-none focus:border-[#000000]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#a59cb0]">
              <button
                type="button"
                onClick={() => setActiveGatewayModal(null)}
                className="h-8 px-3 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] text-xs font-medium transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={savingGateway}
                onClick={handleSaveGateway}
              className="h-8 px-4 rounded-lg bg-[#1e3f20] text-[#e1dde7] hover:bg-[#142c16] text-xs font-medium transition-colors"
              >
                {savingGateway ? "Saving..." : "Save credentials"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Add / Edit Manual Payment Method */}
      {manualModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#000000]/50 p-4"
          onClick={() => setManualModalOpen(false)}
        >
          <div
            className="bg-[#d6d1dc] border border-[#a59cb0] rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#a59cb0] pb-3">
              <h3 className="font-semibold text-[#000000] text-sm flex items-center gap-2">
              <Building2 className="w-4 h-4 text-[#1f1c24]" strokeWidth={1.5} />
                {editingManual ? "Edit manual payment method" : "Add manual payment method"}
              </h3>
              <button
                type="button"
                onClick={() => setManualModalOpen(false)}
                aria-label="Close modal"
                className="text-[#1f1c24] hover:text-[#000000] p-1 rounded-md hover:bg-[#bbb4c4] transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSaveManualMethod} className="space-y-4">
              <div>
                <label className="text-xs font-medium text-[#000000] block mb-1.5">
                  Payment method type
                </label>
                <select
                  value={manualFormType}
                  onChange={(e) => setManualFormType(e.target.value as ManualPaymentType)}
                  className="w-full h-9 px-3 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
                >
                  <option value="cod">Cash on Delivery (COD)</option>
                  <option value="bank_deposit">Bank Deposit / Raast / IBFT</option>
                  <option value="money_order">Money Order / Cashier Cheque</option>
                  <option value="custom">Custom Manual Payment Method</option>
                </select>
              </div>

              <div>
                <label className="text-xs font-medium text-[#000000] block mb-1.5">
                  Display name (visible at checkout)
                </label>
                <input
                  type="text"
                  required
                  value={manualFormName}
                  onChange={(e) => setManualFormName(e.target.value)}
                  placeholder="e.g. Bank Transfer (Meezan Bank / Raast)"
                  className="w-full h-9 px-3 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] text-xs focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div>
                <label className="text-xs font-medium text-[#000000] block mb-1.5">
                  Additional details (shown at checkout step)
                </label>
                <textarea
                  rows={2}
                  value={manualFormDetails}
                  onChange={(e) => setManualFormDetails(e.target.value)}
                  placeholder="Short note explaining this payment method at checkout..."
                  className="w-full px-3 py-2 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] text-xs focus:outline-none focus:border-[#000000]"
                />
              </div>

              {(manualFormType === "bank_deposit" || manualFormType === "custom") && (
                <div className="p-3.5 rounded-lg border border-[#a59cb0] bg-[#c8c2cf]/50 space-y-3">
                  <div className="text-xs font-semibold text-[#000000] flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#1e3f20]" strokeWidth={1.5} />
                    <span>Store Bank Account Details (Displayed at Checkout)</span>
                  </div>
                  
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24] block mb-1">Bank Name</label>
                      <input
                        type="text"
                        value={manualBankName}
                        onChange={(e) => setManualBankName(e.target.value)}
                        placeholder="e.g. Meezan Bank, HBL, Bank Alfalah"
                        className="w-full h-8 px-2.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24] block mb-1">Account Title</label>
                      <input
                        type="text"
                        value={manualAccountTitle}
                        onChange={(e) => setManualAccountTitle(e.target.value)}
                        placeholder="e.g. Axes Hub Official Store"
                        className="w-full h-8 px-2.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs focus:outline-none focus:border-[#000000]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24] block mb-1">Account Number / IBAN</label>
                      <input
                        type="text"
                        value={manualIban}
                        onChange={(e) => setManualIban(e.target.value)}
                        placeholder="e.g. PK82MEZN000123456789"
                        className="w-full h-8 px-2.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs font-mono focus:outline-none focus:border-[#000000]"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-medium text-[#1f1c24] block mb-1">Raast ID / Mobile (Optional)</label>
                      <input
                        type="text"
                        value={manualRaastId}
                        onChange={(e) => setManualRaastId(e.target.value)}
                        placeholder="e.g. 03001234567"
                        className="w-full h-8 px-2.5 rounded-md border border-[#968da3] bg-[#d6d1dc] text-[#000000] text-xs font-mono focus:outline-none focus:border-[#000000]"
                      />
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-medium text-[#000000] block mb-1.5">
                  Payment instructions (thank-you page &amp; order email)
                </label>
                <textarea
                  rows={3}
                  value={manualFormInstructions}
                  onChange={(e) => setManualFormInstructions(e.target.value)}
                  placeholder="Provide bank account details, IBAN, and confirmation instructions..."
                  className="w-full px-3 py-2 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] text-xs focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="manual_is_enabled"
                  checked={manualFormEnabled}
                  onChange={(e) => setManualFormEnabled(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#000000]"
                />
                <label htmlFor="manual_is_enabled" className="text-xs text-[#000000] cursor-pointer">
                  Activate this payment method immediately
                </label>
              </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#a59cb0]">
                <button
                  type="button"
                  onClick={() => setManualModalOpen(false)}
                className="h-8 px-3 rounded-lg border border-[#968da3] bg-[#d6d1dc] text-[#000000] hover:bg-[#bbb4c4] text-xs font-medium transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingManual}
              className="h-8 px-4 rounded-lg bg-[#1e3f20] text-[#e1dde7] hover:bg-[#142c16] text-xs font-medium transition-colors"
                >
                  {savingManual ? "Saving..." : "Save payment method"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
