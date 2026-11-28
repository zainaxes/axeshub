import React, { useMemo, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Search, ShoppingBag, X } from "lucide-react-native";
import { mobileApi, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { formatCachedTime, readCache, writeCache } from "@/storage/offline-cache";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  EmptyState,
  FilterChipBar,
  ScreenShell,
  SkeletonBlock,
  StatusBadge,
} from "@/design/components";
import { formatDateTime, formatMoney } from "@/utils/format";
import type { OrderSummary } from "@/api/types";

const FULFILLMENT_FILTERS = [
  { value: "all", label: "All" },
  { value: "unfulfilled", label: "Unfulfilled" },
  { value: "processing", label: "Processing" },
  { value: "shipped", label: "Shipped" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export default function OrdersScreen() {
  const router = useRouter();
  const { activeStoreId, merchantData, isOffline } = useAuthStore();
  const currency = merchantData?.context.currency || "PKR";

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);

  const filters = useMemo(() => ({ status, q: search.trim(), page, limit: 30 }), [status, search, page]);
  const cacheNamespace = `orders:${status}:${search.trim()}:${page}`;

  const query = useQuery({
    queryKey: queryKeys.orders(activeStoreId, filters),
    queryFn: async ({ signal }) => {
      try {
        const res = await mobileApi.getOrders(filters, signal);
        if (activeStoreId) writeCache(activeStoreId, cacheNamespace, res);
        return { ...res, cachedAt: null as number | null };
      } catch (err) {
        if (activeStoreId) {
          const cached = readCache<{ orders: OrderSummary[]; total: number; page: number; pageSize: number }>(
            activeStoreId,
            cacheNamespace
          );
          if (cached) {
            return { ...cached.data, cachedAt: cached.cachedAt };
          }
        }
        throw err;
      }
    },
    enabled: Boolean(activeStoreId),
  });

  const orders = query.data?.orders || [];
  const total = query.data?.total || 0;

  return (
    <ScreenShell
      title="Orders"
      subtitle={`${total} total`}
      scrollable={false}
      isOffline={isOffline}
      offlineLabel={query.data?.cachedAt ? `Offline · ${formatCachedTime(query.data.cachedAt)}` : undefined}
    >
      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Search size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={(text) => {
              setSearch(text);
              setPage(1);
            }}
            placeholder="Search order #, customer, or phone..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {search ? (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
        <FilterChipBar
          options={FULFILLMENT_FILTERS}
          value={status}
          onChange={(val) => {
            setStatus(val);
            setPage(1);
          }}
        />
      </View>

      {query.isLoading ? (
        <View style={styles.padList}>
          <SkeletonBlock height={80} />
          <SkeletonBlock height={80} />
          <SkeletonBlock height={80} />
        </View>
      ) : query.isError ? (
        <View style={styles.padList}>
          <AlertBanner
            tone="critical"
            title="Could not load orders"
            message={(query.error as Error)?.message}
            actionLabel="Retry"
            onAction={() => query.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={orders}
          keyExtractor={(item) => item.id}
          refreshing={query.isRefetching}
          onRefresh={() => query.refetch()}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon={<ShoppingBag size={28} color={colors.textMuted} />}
              title="No matching orders"
              subtitle={search || status !== "all" ? "Try clearing your search or status filter." : "New orders will appear here in real time."}
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/orders/${item.id}` as any)}
              style={({ pressed }) => [styles.orderCard, pressed && styles.pressed]}
            >
              <View style={styles.orderTop}>
                <Text style={styles.orderCode}>
                  {item.order_code || `#${item.order_number}`}
                </Text>
                <Text style={styles.orderPrice}>{formatMoney(item.total_price, currency)}</Text>
              </View>
              <Text numberOfLines={1} style={styles.customerLine}>
                {item.customer_name}
                {item.city ? ` · ${item.city}` : ""}
              </Text>
              <View style={styles.orderMetaRow}>
                <View style={styles.badgePair}>
                  <StatusBadge label={item.fulfillment_status} />
                  <StatusBadge label={item.payment_status} />
                </View>
                <Text style={styles.dateText}>{formatDateTime(item.created_at)}</Text>
              </View>
            </Pressable>
          )}
          ListFooterComponent={
            total > orders.length ? (
              <View style={{ paddingTop: spacing.sm }}>
                <ActionButton
                  label={page > 1 ? `Page ${page} · Next Page` : "Next Page"}
                  variant="secondary"
                  compact
                  onPress={() => setPage((p) => p + 1)}
                />
              </View>
            ) : page > 1 ? (
              <ActionButton
                label="Back to Page 1"
                variant="secondary"
                compact
                onPress={() => setPage(1)}
              />
            ) : undefined
          }
        />
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  toolbar: {
    backgroundColor: colors.bgSurface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
    gap: spacing.sm,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    height: 42,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontFamily: typography.fontSansRegular,
    fontSize: 14,
    color: colors.textPrimary,
  },
  padList: { padding: spacing.lg, gap: spacing.md },
  listContent: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xxxl },
  orderCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 6,
  },
  pressed: { backgroundColor: colors.bgSurfaceHover },
  orderTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  orderCode: {
    fontFamily: typography.fontMonoMedium,
    fontSize: 14,
    color: colors.textPrimary,
  },
  orderPrice: {
    fontFamily: typography.fontMonoMedium,
    fontSize: 14,
    color: colors.textPrimary,
  },
  customerLine: {
    fontFamily: typography.fontSansMedium,
    fontSize: 13,
    color: colors.textSecondary,
  },
  orderMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
    gap: spacing.sm,
  },
  badgePair: { flexDirection: "row", gap: 6 },
  dateText: {
    fontFamily: typography.fontSansRegular,
    fontSize: 11,
    color: colors.textMuted,
  },
});
