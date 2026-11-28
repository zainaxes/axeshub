import React, { useMemo, useState } from "react";
import { FlatList, Image, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Package, Plus, Search, X } from "lucide-react-native";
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
import { formatMoney } from "@/utils/format";
import type { ProductRecord } from "@/api/types";

const PRODUCT_FILTERS = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
  { value: "low_stock", label: "Low Stock" },
  { value: "out_stock", label: "Out of Stock" },
];

export default function ProductsScreen() {
  const router = useRouter();
  const { activeStoreId, merchantData, isOffline } = useAuthStore();
  const currency = merchantData?.context.currency || "PKR";

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [page, setPage] = useState(1);

  const apiParams = useMemo(() => {
    const p: { q?: string; status?: string; stock?: string; page: number; limit: number } = {
      q: search.trim() || undefined,
      page,
      limit: 30,
    };
    if (filter === "published" || filter === "draft") p.status = filter;
    if (filter === "low_stock") p.stock = "low";
    if (filter === "out_stock") p.stock = "out";
    return p;
  }, [search, filter, page]);

  const cacheNamespace = `products:${filter}:${search.trim()}:${page}`;

  const query = useQuery({
    queryKey: queryKeys.products(activeStoreId, { filter, q: search.trim(), page }),
    queryFn: async ({ signal }) => {
      try {
        const res = await mobileApi.getProducts(apiParams, signal);
        if (activeStoreId) writeCache(activeStoreId, cacheNamespace, res);
        return { ...res, cachedAt: null as number | null };
      } catch (err) {
        if (activeStoreId) {
          const cached = readCache<{ products: ProductRecord[]; total: number }>(
            activeStoreId,
            cacheNamespace
          );
          if (cached) return { ...cached.data, cachedAt: cached.cachedAt };
        }
        throw err;
      }
    },
    enabled: Boolean(activeStoreId),
  });

  const products = query.data?.products || [];
  const total = query.data?.total || 0;

  return (
    <ScreenShell
      title="Products"
      subtitle={`${total} items`}
      scrollable={false}
      isOffline={isOffline}
      offlineLabel={query.data?.cachedAt ? `Offline · ${formatCachedTime(query.data.cachedAt)}` : undefined}
      rightSlot={
        <ActionButton
          label="Add"
          compact
          icon={<Plus size={15} color={colors.textOnPrimary} />}
          onPress={() => router.push("/products/new")}
        />
      }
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
            placeholder="Search name, SKU, or barcode..."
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
          options={PRODUCT_FILTERS}
          value={filter}
          onChange={(val) => {
            setFilter(val);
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
            title="Could not load products"
            message={(query.error as Error)?.message}
            actionLabel="Retry"
            onAction={() => query.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={products}
          keyExtractor={(item) => item.id}
          refreshing={query.isRefetching}
          onRefresh={() => query.refetch()}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon={<Package size={28} color={colors.textMuted} />}
              title="No products found"
              subtitle="Add your first product with photos and inventory tracking."
              actionLabel="Add Product"
              onAction={() => router.push("/products/new")}
            />
          }
          renderItem={({ item }) => {
            const stockTone =
              !item.stock_tracking_enabled
                ? "neutral"
                : item.stock_quantity === 0
                  ? "critical"
                  : item.stock_quantity <= 5
                    ? "warning"
                    : "success";
            const stockLabel = !item.stock_tracking_enabled
              ? "Untracked"
              : item.stock_quantity === 0
                ? "Out of stock"
                : `${item.stock_quantity} in stock`;

            return (
              <Pressable
                onPress={() => router.push(`/products/${item.id}` as any)}
                style={({ pressed }) => [styles.productCard, pressed && styles.pressed]}
              >
                <View style={styles.thumbBox}>
                  {item.primaryImageUrl ? (
                    <Image source={{ uri: item.primaryImageUrl }} style={styles.thumbImg} />
                  ) : (
                    <Package size={20} color={colors.textMuted} />
                  )}
                </View>
                <View style={styles.prodMain}>
                  <View style={styles.prodTopRow}>
                    <Text numberOfLines={1} style={styles.prodName}>
                      {item.name}
                    </Text>
                    <Text style={styles.prodPrice}>
                      {formatMoney(item.sale_price ?? item.price, currency)}
                    </Text>
                  </View>
                  <Text numberOfLines={1} style={styles.prodMeta}>
                    {item.categories?.name ? `${item.categories.name} · ` : ""}
                    {item.sku ? `SKU ${item.sku}` : "No SKU"}
                  </Text>
                  <View style={styles.badgeRow}>
                    <StatusBadge label={item.status} />
                    <StatusBadge label={stockLabel} tone={stockTone} />
                  </View>
                </View>
              </Pressable>
            );
          }}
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
  productCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    padding: spacing.md,
  },
  pressed: { backgroundColor: colors.bgSurfaceHover },
  thumbBox: {
    width: 60,
    height: 60,
    borderRadius: radii.md,
    backgroundColor: colors.bgSubtle,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  thumbImg: { width: "100%", height: "100%" },
  prodMain: { flex: 1, gap: 4 },
  prodTopRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  prodName: {
    flex: 1,
    fontFamily: typography.fontSansSemiBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  prodPrice: {
    fontFamily: typography.fontMonoMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },
  prodMeta: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  badgeRow: { flexDirection: "row", gap: 6, marginTop: 2 },
});
