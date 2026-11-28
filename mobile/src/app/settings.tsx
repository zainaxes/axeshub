import React, { useEffect, useState } from "react";
import { Linking as RNLinking, StyleSheet, Switch, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Bell, Database, LogOut, RefreshCw, Trash2 } from "lucide-react-native";
import { mobileApi, queryClient, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { ENV } from "@/config/env";
import { registerForPushNotificationsAsync } from "@/notifications/push";
import { checkAndApplyOtaUpdate } from "@/config/updates";
import { colors, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  ConfirmModal,
  DividerRow,
  FilterChipBar,
  FormField,
  ScreenShell,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
} from "@/design/components";
import { formatDateTime } from "@/utils/format";

const CURRENCIES = [
  { value: "PKR Rs.", label: "PKR" },
  { value: "USD $", label: "USD" },
  { value: "GBP £", label: "GBP" },
  { value: "AED", label: "AED" },
];

export default function SettingsScreen() {
  const router = useRouter();
  const { activeStoreId, isOffline, remoteConfig, refreshRemoteConfig, signOut } = useAuthStore();

  const [storeName, setStoreName] = useState("");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [currency, setCurrency] = useState("PKR Rs.");
  const [shippingFee, setShippingFee] = useState("250");
  const [freeThreshold, setFreeThreshold] = useState("3000");
  const [codEnabled, setCodEnabled] = useState(true);
  const [holidayMode, setHolidayMode] = useState(false);

  const [statusBanner, setStatusBanner] = useState<{ type: "success" | "critical" | "neutral"; text: string } | null>(null);
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [otaBusy, setOtaBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const query = useQuery({
    queryKey: queryKeys.settings(activeStoreId),
    queryFn: ({ signal }) => mobileApi.getSettings(signal),
    enabled: Boolean(activeStoreId),
  });

  useEffect(() => {
    const s = query.data?.store;
    if (!s) return;
    setStoreName(s.name || "");
    setWhatsappNumber(s.whatsappNumber || "");
    setCurrency(s.currency || "PKR Rs.");
    setShippingFee(String(s.shippingFee ?? 250));
    setFreeThreshold(String(s.freeShippingThreshold ?? 3000));
    setCodEnabled(Boolean(s.codEnabled));
    setHolidayMode(Boolean(s.holidayMode));
  }, [query.data?.store]);

  const updateMutation = useMutation({
    mutationFn: (payload: Record<string, any>) => mobileApi.updateSettings(payload),
    onSuccess: (_res, vars) => {
      if (vars.action === "create_backup") {
        setStatusBanner({ type: "success", text: "Manual backup triggered successfully." });
      } else {
        setStatusBanner({ type: "success", text: "Store settings saved." });
      }
      queryClient.invalidateQueries({ queryKey: queryKeys.settings(activeStoreId) });
      queryClient.invalidateQueries({ queryKey: ["context"] });
    },
    onError: (err: Error) => setStatusBanner({ type: "critical", text: err.message }),
  });

  const deleteMutation = useMutation({
    mutationFn: () => mobileApi.deleteAccount(),
    onSuccess: async () => {
      setDeleteOpen(false);
      await signOut();
    },
    onError: (err: Error) => {
      setDeleteOpen(false);
      setStatusBanner({ type: "critical", text: err.message });
    },
  });

  const handleSaveSettings = () => {
    updateMutation.mutate({
      name: storeName.trim(),
      whatsappNumber: whatsappNumber.trim(),
      currency,
      shippingFee: Number(shippingFee || 0),
      freeShippingThreshold: Number(freeThreshold || 0),
      codEnabled,
      holidayMode,
    });
  };

  const handlePushSetup = async () => {
    const res = await registerForPushNotificationsAsync();
    setPushStatus(res.statusMessage);
  };

  const handleCheckUpdates = async () => {
    setOtaBusy(true);
    try {
      const [cfg, ota] = await Promise.all([refreshRemoteConfig(), checkAndApplyOtaUpdate()]);
      const apkMsg = cfg
        ? `Remote APK version: v${cfg.latestVersionName} (build ${cfg.latestVersionCode}). `
        : "";
      setStatusBanner({ type: "neutral", text: `${apkMsg}${ota.message}` });
    } finally {
      setOtaBusy(false);
    }
  };

  const data = query.data;

  return (
    <ScreenShell
      title="Settings"
      subtitle={data?.store.slug || "Configuration"}
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      isOffline={isOffline}
      footer={
        data ? (
          <ActionButton
            label="Save Store Settings"
            loading={updateMutation.isPending}
            onPress={handleSaveSettings}
          />
        ) : undefined
      }
    >
      {statusBanner ? <AlertBanner tone={statusBanner.type} title={statusBanner.text} /> : null}

      {query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <SkeletonBlock height={160} />
          <SkeletonBlock height={140} />
        </View>
      ) : query.isError || !data ? (
        <AlertBanner
          tone="critical"
          title="Could not load settings"
          message={(query.error as Error)?.message}
          actionLabel="Retry"
          onAction={() => query.refetch()}
        />
      ) : (
        <>
          <SectionCard title="General store details">
            <FormField label="Store Name" value={storeName} onChangeText={setStoreName} />
            <FormField
              label="WhatsApp / Contact Number"
              value={whatsappNumber}
              onChangeText={setWhatsappNumber}
              keyboardType="number-pad"
              monospace
            />
            <View style={{ gap: 6 }}>
              <Text style={styles.fieldLabel}>Store Currency</Text>
              <FilterChipBar options={CURRENCIES} value={currency} onChange={setCurrency} />
            </View>
          </SectionCard>

          <SectionCard title="Shipping & checkout">
            <View style={styles.btnPair}>
              <View style={styles.flex}>
                <FormField
                  label="Flat Delivery Fee"
                  value={shippingFee}
                  onChangeText={setShippingFee}
                  keyboardType="numeric"
                  monospace
                />
              </View>
              <View style={styles.flex}>
                <FormField
                  label="Free Shipping Above"
                  value={freeThreshold}
                  onChangeText={setFreeThreshold}
                  keyboardType="numeric"
                  monospace
                />
              </View>
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Cash on Delivery (COD)</Text>
              <Switch
                value={codEnabled}
                onValueChange={setCodEnabled}
                trackColor={{ false: colors.borderDefault, true: colors.actionPrimary }}
              />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Holiday mode (pause new orders)</Text>
              <Switch
                value={holidayMode}
                onValueChange={setHolidayMode}
                trackColor={{ false: colors.borderDefault, true: colors.actionPrimary }}
              />
            </View>
          </SectionCard>

          <SectionCard title="Team & access roles" subtitle={`${data.staff.length} staff member(s)`} noPadding>
            {data.staff.length === 0 ? (
              <DividerRow title="Only store owner currently active." showBorder={false} />
            ) : (
              data.staff.map((st: any, idx: number) => (
                <DividerRow
                  key={st.id}
                  title={st.full_name || st.email}
                  subtitle={st.email}
                  rightSlot={<StatusBadge label={st.status || "active"} />}
                  showBorder={idx < data.staff.length - 1}
                />
              ))
            )}
          </SectionCard>

          <SectionCard title="Backups & storage" noPadding>
            <View style={{ padding: spacing.lg, gap: spacing.sm }}>
              <Text style={styles.meta}>
                Connected storage destinations: {data.connectors.length} · Recent snapshots:{" "}
                {data.backups.length}
              </Text>
              <ActionButton
                label="Run Manual Backup"
                variant="secondary"
                compact
                icon={<Database size={14} color={colors.textPrimary} />}
                loading={updateMutation.isPending}
                onPress={() => updateMutation.mutate({ action: "create_backup" })}
              />
            </View>
            {data.backups.slice(0, 3).map((b: any, idx: number) => (
              <DividerRow
                key={b.id}
                title={`${b.provider || "Backup"} snapshot`}
                subtitle={formatDateTime(b.created_at)}
                rightSlot={<StatusBadge label={b.status || "completed"} />}
                showBorder={idx < Math.min(3, data.backups.length) - 1}
              />
            ))}
          </SectionCard>

          <SectionCard title="Notifications & app updates">
            {pushStatus ? <AlertBanner tone="neutral" title={pushStatus} /> : null}
            <ActionButton
              label="Enable Push Notifications"
              variant="secondary"
              icon={<Bell size={15} color={colors.textPrimary} />}
              onPress={handlePushSetup}
            />
            <Text style={styles.meta}>
              Installed: v{ENV.appVersion} (build {ENV.androidVersionCode}) · Package {ENV.packageId}
            </Text>
            {remoteConfig ? (
              <Text style={styles.meta}>
                Remote Cloudflare config ({remoteConfig.source}): v{remoteConfig.latestVersionName} (build{" "}
                {remoteConfig.latestVersionCode})
              </Text>
            ) : null}
            <View style={styles.btnPair}>
              <ActionButton
                label="Check for Updates"
                variant="secondary"
                compact
                loading={otaBusy}
                icon={<RefreshCw size={14} color={colors.textPrimary} />}
                onPress={handleCheckUpdates}
                style={styles.flex}
              />
              {remoteConfig && remoteConfig.latestVersionCode > ENV.androidVersionCode ? (
                <ActionButton
                  label="Download APK"
                  compact
                  onPress={() => RNLinking.openURL(remoteConfig.apkUrl)}
                  style={styles.flex}
                />
              ) : null}
            </View>
          </SectionCard>

          <SectionCard title="Account & session">
            <View style={{ gap: spacing.sm }}>
              <ActionButton
                label="Sign Out"
                variant="secondary"
                icon={<LogOut size={15} color={colors.textPrimary} />}
                onPress={signOut}
              />
              <ActionButton
                label="Delete Account & Data"
                variant="destructive"
                icon={<Trash2 size={15} color={colors.textOnPrimary} />}
                onPress={() => setDeleteOpen(true)}
              />
            </View>
          </SectionCard>
        </>
      )}

      <ConfirmModal
        visible={deleteOpen}
        title="Permanently delete account?"
        message="This removes your merchant account and owned storefront data permanently. This cannot be undone."
        confirmLabel="Delete Forever"
        destructive
        requiredPhrase="DELETE"
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteOpen(false)}
        onConfirm={() => deleteMutation.mutate()}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  fieldLabel: {
    fontFamily: typography.fontSansMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },
  btnPair: { flexDirection: "row", gap: spacing.sm },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  switchLabel: { fontFamily: typography.fontSansMedium, fontSize: 14, color: colors.textPrimary },
  meta: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textSecondary,
    lineHeight: 18,
  },
});
