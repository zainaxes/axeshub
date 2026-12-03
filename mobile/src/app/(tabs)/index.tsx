import React, { useState } from "react";
import { Linking as RNLinking, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  Circle,
  ExternalLink,
  Plus,
  ShoppingBag,
  Store,
  Terminal,
  X,
} from "lucide-react-native";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  DividerRow,
  MetricCard,
  ScreenShell,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
} from "@/design/components";
import { formatDateTime, formatMoney } from "@/utils/format";

export default function HomeDashboardScreen() {
  const router = useRouter();
  const {
    merchantData,
    isOffline,
    cacheLabel,
    remoteConfig,
    updateState,
    contextError,
    refreshContext,
    switchStore,
    signOut,
    session,
  } = useAuthStore();
  const isClairOwner =
    session?.user?.email?.toLowerCase() === "info.zainaxes@gmail.com";
  const [refreshing, setRefreshing] = useState(false);
  const [storeModalOpen, setStoreModalOpen] = useState(false);

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refreshContext();
    } finally {
      setRefreshing(false);
    }
  };

  if (!merchantData && contextError) {
    return (
      <ScreenShell title="Axes Hub" isOffline={isOffline} offlineLabel={cacheLabel || undefined}>
        <AlertBanner tone="critical" title="Store workspace unavailable" message={contextError} />
        <SectionCard title="Next steps" subtitle="Connect or create a merchant store for this account.">
          <View style={{ gap: spacing.sm }}>
            <ActionButton label="Retry Loading Store" onPress={handleRefresh} loading={refreshing} />
            <ActionButton
              label="Create New Store"
              variant="secondary"
              onPress={() => router.push("/(auth)/create-store")}
            />
            <ActionButton label="Sign Out" variant="ghost" onPress={signOut} />
          </View>
        </SectionCard>
      </ScreenShell>
    );
  }

  if (!merchantData) {
    return (
      <ScreenShell title="Axes Hub">
        <View style={{ gap: spacing.md }}>
          <SkeletonBlock height={92} />
          <SkeletonBlock height={92} />
          <SkeletonBlock height={180} />
        </View>
      </ScreenShell>
    );
  }

  const { context, metrics, urgentAlerts, checklist, recentOrders } = merchantData;
  const completedCount = checklist.filter((c) => c.completed).length;

  const handleChecklistTap = (key: string) => {
    if (key === "product") router.push("/products/new");
    else if (key === "category") router.push("/categories");
    else if (key === "theme") router.push("/storefront");
    else router.push("/settings");
  };

  return (
    <ScreenShell
      title={context.storeName}
      subtitle={`${context.storeSlug} · ${context.planTier.toUpperCase()}`}
      refreshing={refreshing}
      onRefresh={handleRefresh}
      isOffline={isOffline}
      offlineLabel={cacheLabel || undefined}
      rightSlot={
        <View style={styles.headerActions}>
          <Pressable
            onPress={() => setStoreModalOpen(true)}
            style={styles.storeSwitchBtn}
            accessibilityLabel="Switch store"
          >
            <Store size={15} color={colors.textPrimary} />
            <ChevronDown size={14} color={colors.textSecondary} />
          </Pressable>
          <Pressable
            onPress={() => WebBrowser.openBrowserAsync(context.liveUrl)}
            style={styles.storeSwitchBtn}
            accessibilityLabel="Open live storefront"
          >
            <ExternalLink size={15} color={colors.textPrimary} />
          </Pressable>
        </View>
      }
    >
      {remoteConfig?.announcement?.enabled && remoteConfig.announcement.text ? (
        <AlertBanner
          tone="neutral"
          title={remoteConfig.announcement.text}
          actionLabel={remoteConfig.announcement.href ? "Open" : undefined}
          onAction={
            remoteConfig.announcement.href
              ? () => RNLinking.openURL(remoteConfig.announcement.href!)
              : undefined
          }
        />
      ) : null}

      {updateState.hasNewerApk && remoteConfig ? (
        <AlertBanner
          tone="warning"
          title={`New version ${remoteConfig.latestVersionName} available`}
          message={remoteConfig.releaseNotes || "Update your APK for the latest improvements."}
          actionLabel="Download APK"
          onAction={() => RNLinking.openURL(remoteConfig.apkUrl)}
        />
      ) : null}

      <View style={styles.kpiGrid}>
        <MetricCard
          label="Today Sales"
          value={formatMoney(metrics.todaySales, context.currency)}
          hint={`${metrics.todayOrdersCount} order(s) today`}
          onPress={() => router.push("/analytics")}
        />
        <MetricCard
          label="Total Revenue"
          value={formatMoney(metrics.totalRevenue, context.currency)}
          hint={`${metrics.totalOrdersCount} valid order(s)`}
          onPress={() => router.push("/analytics")}
        />
        <MetricCard
          label="Pending Fulfillment"
          value={String(metrics.pendingOrdersCount)}
          hint="Tap to fulfill"
          onPress={() => router.push("/(tabs)/orders")}
        />
        <MetricCard
          label="Catalog Inventory"
          value={String(metrics.totalProductsCount)}
          hint={
            metrics.outOfStockCount > 0
              ? `${metrics.outOfStockCount} out of stock`
              : `${metrics.lowStockCount} low stock`
          }
          onPress={() => router.push("/(tabs)/products")}
        />
      </View>

      <View style={styles.quickRow}>
        <ActionButton
          label="Add Product"
          compact
          icon={<Plus size={15} color={colors.textOnPrimary} />}
          onPress={() => router.push("/products/new")}
          style={styles.flex}
        />
        <ActionButton
          label={isClairOwner ? "Founder Console" : "Axes Agent"}
          variant="secondary"
          compact
          icon={<Terminal size={15} color={colors.textPrimary} />}
          onPress={() => router.push(isClairOwner ? "/clair" : "/agent")}
          style={styles.flex}
        />
      </View>

      {urgentAlerts.length > 0 ? (
        <SectionCard title="Action required" noPadding>
          {urgentAlerts.map((alert, idx) => (
            <DividerRow
              key={`${alert.type}-${idx}`}
              title={alert.title}
              leftSlot={<AlertTriangle size={16} color={colors.statusWarningText} />}
              onPress={() => router.push(alert.route as any)}
              showBorder={idx < urgentAlerts.length - 1}
            />
          ))}
        </SectionCard>
      ) : null}

      <SectionCard
        title="Launch checklist"
        subtitle={`${completedCount} of ${checklist.length} steps completed`}
        noPadding
      >
        {checklist.map((item, idx) => (
          <DividerRow
            key={item.key}
            title={item.label}
            leftSlot={
              item.completed ? (
                <Check size={16} color={colors.statusSuccessText} />
              ) : (
                <Circle size={15} color={colors.textMuted} />
              )
            }
            rightSlot={<StatusBadge label={item.completed ? "done" : "pending"} tone={item.completed ? "success" : "neutral"} />}
            onPress={() => handleChecklistTap(item.key)}
            showBorder={idx < checklist.length - 1}
          />
        ))}
      </SectionCard>

      <SectionCard
        title="Recent orders"
        noPadding
        rightAction={
          <Pressable onPress={() => router.push("/(tabs)/orders")}>
            <Text style={styles.viewAllText}>View all</Text>
          </Pressable>
        }
      >
        {recentOrders.length === 0 ? (
          <View style={styles.emptyBox}>
            <ShoppingBag size={20} color={colors.textMuted} />
            <Text style={styles.emptyMsg}>No orders yet. Share your storefront URL to get started.</Text>
          </View>
        ) : (
          recentOrders.map((ord, idx) => (
            <DividerRow
              key={ord.id}
              title={`${ord.order_code || `#${ord.order_number}`} · ${ord.customer_name}`}
              subtitle={formatDateTime(ord.created_at)}
              rightText={formatMoney(ord.total_price, context.currency)}
              rightSlot={<StatusBadge label={ord.fulfillment_status} />}
              onPress={() => router.push(`/orders/${ord.id}` as any)}
              showBorder={idx < recentOrders.length - 1}
            />
          ))
        )}
      </SectionCard>

      <Modal
        visible={storeModalOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setStoreModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Switch store</Text>
              <Pressable onPress={() => setStoreModalOpen(false)} hitSlop={8}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            {context.availableStores.map((s) => {
              const selected = s.id === context.storeId;
              return (
                <DividerRow
                  key={s.id}
                  title={s.name}
                  subtitle={`${s.slug} · Role: ${s.role}`}
                  rightSlot={selected ? <Check size={18} color={colors.textPrimary} /> : undefined}
                  onPress={async () => {
                    setStoreModalOpen(false);
                    if (!selected) await switchStore(s.id);
                  }}
                />
              );
            })}
            <View style={{ padding: spacing.lg }}>
              <ActionButton
                label="View Live Storefront"
                variant="secondary"
                icon={<ExternalLink size={15} color={colors.textPrimary} />}
                onPress={() => {
                  setStoreModalOpen(false);
                  WebBrowser.openBrowserAsync(context.liveUrl);
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  headerActions: { flexDirection: "row", gap: spacing.xs },
  storeSwitchBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 10,
    height: 36,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.md,
  },
  quickRow: { flexDirection: "row", gap: spacing.md },
  viewAllText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 12,
    color: colors.textSecondary,
  },
  emptyBox: {
    padding: spacing.xl,
    alignItems: "center",
    gap: spacing.sm,
  },
  emptyMsg: {
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalSheet: {
    backgroundColor: colors.bgSurface,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    borderTopWidth: 1,
    borderColor: colors.borderDefault,
    maxHeight: "75%",
  },
  modalHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
  },
  modalTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 16,
    color: colors.textPrimary,
  },
});
