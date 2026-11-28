import React, { useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { Search, Users, X } from "lucide-react-native";
import { mobileApi, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  AlertBanner,
  EmptyState,
  ScreenShell,
  SkeletonBlock,
  StatusBadge,
} from "@/design/components";
import { formatMoney } from "@/utils/format";

export default function CustomersScreen() {
  const router = useRouter();
  const { activeStoreId, merchantData, isOffline } = useAuthStore();
  const currency = merchantData?.context.currency || "PKR";
  const [search, setSearch] = useState("");

  const query = useQuery({
    queryKey: queryKeys.customers(activeStoreId, search.trim()),
    queryFn: ({ signal }) => mobileApi.getCustomers(search.trim(), signal),
    enabled: Boolean(activeStoreId),
  });

  const customers = query.data?.customers || [];

  return (
    <ScreenShell
      title="Customers"
      subtitle={`${customers.length} profiles`}
      scrollable={false}
      isOffline={isOffline}
    >
      <View style={styles.toolbar}>
        <View style={styles.searchBox}>
          <Search size={16} color={colors.textMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search customer name, email, or phone..."
            placeholderTextColor={colors.textMuted}
            style={styles.searchInput}
          />
          {search ? (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <X size={16} color={colors.textMuted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {query.isLoading ? (
        <View style={styles.padList}>
          <SkeletonBlock height={76} />
          <SkeletonBlock height={76} />
          <SkeletonBlock height={76} />
        </View>
      ) : query.isError ? (
        <View style={styles.padList}>
          <AlertBanner
            tone="critical"
            title="Could not load customers"
            message={(query.error as Error)?.message}
            actionLabel="Retry"
            onAction={() => query.refetch()}
          />
        </View>
      ) : (
        <FlatList
          data={customers}
          keyExtractor={(item) => item.id}
          refreshing={query.isRefetching}
          onRefresh={() => query.refetch()}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <EmptyState
              icon={<Users size={28} color={colors.textMuted} />}
              title="No customers found"
              subtitle="Customer profiles appear automatically when shoppers sign up or place orders."
            />
          }
          renderItem={({ item }) => (
            <Pressable
              onPress={() => router.push(`/customers/${item.id}` as any)}
              style={({ pressed }) => [styles.custCard, pressed && styles.pressed]}
            >
              <View style={styles.topRow}>
                <Text numberOfLines={1} style={styles.name}>
                  {item.name || item.email || item.phone || "Guest Customer"}
                </Text>
                <Text style={styles.spent}>{formatMoney(item.totalSpent, currency)}</Text>
              </View>
              <Text numberOfLines={1} style={styles.contact}>
                {item.email || "No email"}
                {item.phone ? ` · ${item.phone}` : ""}
              </Text>
              <View style={styles.badges}>
                <StatusBadge label={`${item.ordersCount} order(s)`} tone="neutral" />
                {item.abandonedCartCount > 0 ? (
                  <StatusBadge label={`${item.abandonedCartCount} in cart`} tone="warning" />
                ) : null}
              </View>
            </Pressable>
          )}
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
  custCard: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 5,
  },
  pressed: { backgroundColor: colors.bgSurfaceHover },
  topRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  name: { flex: 1, fontFamily: typography.fontSansSemiBold, fontSize: 14, color: colors.textPrimary },
  spent: { fontFamily: typography.fontMonoMedium, fontSize: 13, color: colors.textPrimary },
  contact: { fontFamily: typography.fontSansRegular, fontSize: 12, color: colors.textSecondary },
  badges: { flexDirection: "row", gap: 6, marginTop: 4 },
});
