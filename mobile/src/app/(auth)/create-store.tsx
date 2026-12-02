import React, { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Check, Circle } from "lucide-react-native";
import { mobileApi } from "@/api/client";
import { supabase } from "@/api/supabase";
import { ENV } from "@/config/env";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  ConfirmModal,
  FilterChipBar,
  FormField,
  ScreenShell,
  SectionCard,
} from "@/design/components";
import { slugifyText } from "@/utils/format";
import { getPasswordRules, isPasswordValid, sanitizeDigitsOnly } from "@/utils/validation";
import { useAuthStore } from "@/context/AuthStoreContext";

const CATEGORIES = [
  { value: "General", label: "General" },
  { value: "Fashion", label: "Fashion" },
  { value: "Electronics", label: "Electronics" },
  { value: "Beauty", label: "Beauty" },
  { value: "Food", label: "Food & Grocery" },
  { value: "Home", label: "Home & Living" },
];

const CURRENCIES = [
  { value: "PKR Rs.", label: "PKR (Rs.)" },
  { value: "USD $", label: "USD ($)" },
  { value: "GBP £", label: "GBP (£)" },
  { value: "AED", label: "AED" },
];

export default function CreateStoreScreen() {
  const router = useRouter();
  const { session, refreshContext } = useAuthStore();
  const isExistingUser = Boolean(session?.user?.id);
  const [step, setStep] = useState(1);

  // Step 1: Store Identity
  const [storeName, setStoreName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugTouched, setSlugTouched] = useState(false);
  const [category, setCategory] = useState("General");
  const [slugStatus, setSlugStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [slugError, setSlugError] = useState<string | null>(null);
  const [slugConfirmOpen, setSlugConfirmOpen] = useState(false);
  const [slugConfirmed, setSlugConfirmed] = useState(false);

  // Step 2: Contact & Currency
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [currency, setCurrency] = useState("PKR Rs.");

  // Step 3: Bank / Payout Details (optional)
  const [bankName, setBankName] = useState("");
  const [accountTitle, setAccountTitle] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [iban, setIban] = useState("");
  const [raastId, setRaastId] = useState("");

  // Step 4: Owner Account
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (session?.user?.email && !email) {
      setEmail(session.user.email);
    }
  }, [session?.user?.email, email]);

  useEffect(() => {
    if (!slugTouched) {
      setSlug(slugifyText(storeName));
    }
  }, [storeName, slugTouched]);

  useEffect(() => {
    const cleaned = slugifyText(slug);
    if (!cleaned || cleaned.length < 3) {
      setSlugStatus("idle");
      setSlugError(cleaned.length > 0 ? "Store URL must be at least 3 characters." : null);
      return;
    }
    setSlugStatus("checking");
    setSlugError(null);
    const timer = setTimeout(async () => {
      try {
        const res = await mobileApi.checkSlugAvailability(cleaned);
        if (res.available) {
          setSlugStatus("available");
          setSlugError(null);
        } else {
          setSlugStatus("taken");
          setSlugError(res.error || "This store web address is already taken.");
        }
      } catch {
        setSlugStatus("idle");
      }
    }, 350);
    return () => clearTimeout(timer);
  }, [slug]);

  const rules = getPasswordRules(password);
  const passwordValid = isPasswordValid(password);

  const handleNext = () => {
    setSubmitError(null);
    if (step === 1) {
      if (!storeName.trim()) {
        setSubmitError("Enter your store name.");
        return;
      }
      const cleaned = slugifyText(slug);
      if (cleaned.length < 3) {
        setSubmitError("Store web address must be at least 3 characters.");
        return;
      }
      if (slugStatus === "taken") {
        setSubmitError(slugError || "Choose another store web address.");
        return;
      }
      if (!slugConfirmed) {
        setSlugConfirmOpen(true);
        return;
      }
    }
    if (step === 2 && !whatsappNumber.trim()) {
      setSubmitError("Enter a store WhatsApp / contact number for customer orders.");
      return;
    }
    setStep((s) => Math.min(4, s + 1));
  };

  const handleCreate = async () => {
    setSubmitError(null);
    const cleanEmail = (isExistingUser ? session?.user?.email || email : email).trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setSubmitError("Enter a valid owner email address.");
      return;
    }
    if (!isExistingUser) {
      if (!passwordValid) {
        setSubmitError("Password must meet all requirements below.");
        return;
      }
      if (password !== confirmPassword) {
        setSubmitError("Passwords do not match.");
        return;
      }
    }

    setSubmitting(true);
    try {
      await mobileApi.registerStore(
        {
          storeName: storeName.trim(),
          slug: slugifyText(slug),
          category,
          whatsappNumber: whatsappNumber.trim(),
          currency,
          bankName: bankName.trim() || undefined,
          accountTitle: accountTitle.trim() || undefined,
          accountNumber: accountNumber.trim() || undefined,
          iban: iban.trim() || undefined,
          raastId: raastId.trim() || undefined,
          email: cleanEmail,
          ...(isExistingUser ? {} : { password }),
        },
        isExistingUser
      );

      if (!isExistingUser) {
        const { error: signErr } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (signErr) {
          setSubmitError(
            "Store created. Please verify your email if prompted or sign in from the login screen."
          );
          return;
        }
      }

      await refreshContext();
      router.replace("/(tabs)");
    } catch (err: any) {
      setSubmitError(err?.message || "Failed to create store.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScreenShell
      title="Create your store"
      subtitle={`Step ${step} of 4`}
      onBack={() => (step > 1 ? setStep((s) => s - 1) : router.back())}
      footer={
        <View style={styles.footerRow}>
          {step > 1 ? (
            <ActionButton
              label="Back"
              variant="secondary"
              onPress={() => setStep((s) => s - 1)}
              style={styles.flex}
            />
          ) : null}
          {step < 4 ? (
            <ActionButton label="Continue" onPress={handleNext} style={styles.flex} />
          ) : (
            <ActionButton
              label="Launch Store"
              loading={submitting}
              onPress={handleCreate}
              style={styles.flex}
            />
          )}
        </View>
      }
    >
      <View style={styles.progressRow}>
        {[1, 2, 3, 4].map((num) => (
          <View key={num} style={[styles.progressSeg, num <= step && styles.progressSegActive]} />
        ))}
      </View>

      {submitError ? <AlertBanner tone="critical" title="Cannot continue" message={submitError} /> : null}

      {step === 1 ? (
        <SectionCard title="Store identity" subtitle="Choose your brand name and storefront URL.">
          <FormField
            label="Store Name"
            value={storeName}
            onChangeText={setStoreName}
            placeholder="e.g. Studio Karakoram"
          />
          <FormField
            label="Store Web Address (Permanent)"
            value={slug}
            onChangeText={(text) => {
              setSlugTouched(true);
              setSlugConfirmed(false);
              setSlug(text.toLowerCase().replace(/[^a-z0-9-]/g, ""));
            }}
            autoCapitalize="none"
            monospace
            placeholder="e.g. veronica (Permanent — cannot be changed)"
            suffix={`.${ENV.storeBaseDomain}`}
            error={slugError || undefined}
            helper={
              slugStatus === "checking"
                ? "Checking availability..."
                : slugStatus === "available"
                  ? `${slug}.${ENV.storeBaseDomain} is available. Warning: permanent one-time slug.`
                  : "Warning: Store slug is permanent & one-time only. Cannot be changed later."
            }
          />
          <ConfirmModal
            visible={slugConfirmOpen}
            title="Confirm Permanent Store Slug"
            message={`You are about to lock in "${slugifyText(slug)}". Store slugs are permanent and cannot be changed or reassigned later.`}
            confirmLabel="Yes, Lock Slug"
            onCancel={() => setSlugConfirmOpen(false)}
            onConfirm={() => {
              setSlugConfirmed(true);
              setSlugConfirmOpen(false);
              setStep(2);
            }}
          />
          <View style={{ gap: 6 }}>
            <Text style={styles.fieldLabel}>Business Category</Text>
            <FilterChipBar options={CATEGORIES} value={category} onChange={setCategory} />
          </View>
        </SectionCard>
      ) : null}

      {step === 2 ? (
        <SectionCard title="Contact & currency" subtitle="Used for customer WhatsApp alerts and pricing.">
          <FormField
            label="WhatsApp / Contact Number"
            value={whatsappNumber}
            onChangeText={(t) => setWhatsappNumber(sanitizeDigitsOnly(t))}
            keyboardType="number-pad"
            monospace
            placeholder="923001234567"
            helper="Digits only, include country code without +"
          />
          <View style={{ gap: 6 }}>
            <Text style={styles.fieldLabel}>Default Store Currency</Text>
            <FilterChipBar options={CURRENCIES} value={currency} onChange={setCurrency} />
          </View>
        </SectionCard>
      ) : null}

      {step === 3 ? (
        <SectionCard
          title="Bank & Raast payouts"
          subtitle="Optional — enables direct bank transfer instructions at checkout. Cash on Delivery is enabled automatically."
        >
          <FormField
            label="Bank Name"
            value={bankName}
            onChangeText={setBankName}
            placeholder="e.g. Meezan Bank / SadaPay"
          />
          <FormField
            label="Account Title"
            value={accountTitle}
            onChangeText={setAccountTitle}
            placeholder="Account holder name"
          />
          <FormField
            label="Account Number"
            value={accountNumber}
            onChangeText={setAccountNumber}
            monospace
            placeholder="0123456789"
          />
          <FormField
            label="IBAN"
            value={iban}
            onChangeText={setIban}
            autoCapitalize="characters"
            monospace
            placeholder="PK00MEZN000..."
          />
          <FormField
            label="Raast ID"
            value={raastId}
            onChangeText={setRaastId}
            keyboardType="number-pad"
            monospace
            placeholder="03001234567"
          />
          <Pressable onPress={() => setStep(4)} style={{ alignSelf: "flex-start" }}>
            <Text style={styles.skipText}>Skip bank setup for now</Text>
          </Pressable>
        </SectionCard>
      ) : null}

      {step === 4 ? (
        isExistingUser ? (
          <SectionCard
            title="Link to your signed-in account"
            subtitle={`This new storefront will be connected to ${session?.user?.email}.`}
          >
            <AlertBanner
              tone="neutral"
              title="Ready to launch"
              message={`Owner: ${session?.user?.email}\nStore URL: https://${slug || "your-store"}.${ENV.storeBaseDomain}`}
            />
          </SectionCard>
        ) : (
        <SectionCard title="Merchant login credentials" subtitle="Use these details to manage your store on mobile or web.">
          <FormField
            label="Owner Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            placeholder="you@domain.com"
          />
          <FormField
            label="Password"
            value={password}
            onChangeText={setPassword}
            isPassword
            autoCapitalize="none"
            placeholder="Create strong password"
          />
          <View style={styles.rulesWrap}>
            {rules.map((r) => (
              <View key={r.id} style={styles.ruleItem}>
                {r.met ? (
                  <Check size={14} color={colors.statusSuccessText} />
                ) : (
                  <Circle size={12} color={colors.textMuted} />
                )}
                <Text style={[styles.ruleText, r.met && { color: colors.statusSuccessText }]}>
                  {r.label}
                </Text>
              </View>
            ))}
          </View>
          <FormField
            label="Confirm Password"
            value={confirmPassword}
            onChangeText={setConfirmPassword}
            isPassword
            autoCapitalize="none"
            placeholder="Re-enter password"
          />
        </SectionCard>
        )
      ) : null}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  progressRow: { flexDirection: "row", gap: 6 },
  progressSeg: {
    flex: 1,
    height: 4,
    borderRadius: radii.pill,
    backgroundColor: colors.borderDefault,
  },
  progressSegActive: { backgroundColor: colors.actionPrimary },
  fieldLabel: {
    fontFamily: typography.fontSansMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },
  rulesWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
    backgroundColor: colors.bgSubtle,
    borderRadius: radii.md,
    padding: spacing.md,
  },
  ruleItem: { flexDirection: "row", alignItems: "center", gap: 6, width: "47%" },
  ruleText: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  skipText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 13,
    color: colors.textSecondary,
    textDecorationLine: "underline",
  },
  footerRow: { flexDirection: "row", gap: spacing.md },
});
