import React from "react";
import { Linking as RNLinking, StyleSheet, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { MessageCircle, Phone } from "lucide-react-native";
import { mobileApi, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  DividerRow,
  ScreenShell,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
} from "@/design/components";
import { formatDateTime, formatMoney } from "@/utils/format";

export default function CustomerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { activeStoreId, merchantData, isOffline } = useAuthStore();
  const currency = merchantData?.context.currency || "PKR";

  const query = useQuery({
    queryKey: queryKeys.customer(activeStoreId, String(id)),
    queryFn: ({ signal }) => mobileApi.getCustomerDetail(String(id), signal),
    enabled: Boolean(id && activeStoreId),
  });

  const customer = query.data?.customer;
  const orders = query.data?.orders || [];
  const totalSpent = orders.reduce((s, o) => s + (Number(o.total_price) || 0), 0);

  return (
    <ScreenShell
      title={customer?.name || "Customer profile"}
      subtitle={customer?.email || undefined}
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      isOffline={isOffline}
    >
      {query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <SkeletonBlock height={110} />
          <SkeletonBlock height={160} />
        </View>
      ) : query.isError || !customer ? (
        <AlertBanner
          tone="critical"
          title="Could not load customer"
          message={(query.error as Error)?.message || "Customer not found."}
        />
      ) : (
        <>
          <SectionCard title="Contact summary">
            <Text style={styles.name}>{customer.name || "Customer"}</Text>
            {customer.email ? <Text style={styles.meta}>{customer.email}</Text> : null}
            {customer.phone ? <Text style={styles.monoMeta}>{customer.phone}</Text> : null}
            {customer.shipping_address ? (
              <Text style={styles.meta}>{customer.shipping_address}</Text>
            ) : null}
            <Text style={styles.meta}>
              Orders placed: {orders.length} · Total spend: {formatMoney(totalSpent, currency)}
            </Text>

            {customer.phone ? (
              <View style={styles.btnPair}>
                <ActionButton
                  label="Call"
                  variant="secondary"
                  compact
                  icon={<Phone size={14} color={colors.textPrimary} />}
                  onPress={() => RNLinking.openURL(`tel:${customer.phone}`)}
                  style={styles.flex}
                />
                <ActionButton
                  label="WhatsApp"
                  variant="secondary"
                  compact
                  icon={<MessageCircle size={14} color={colors.textPrimary} />}
                  onPress={() => {
                    const digits = (customer.phone || "").replace(/\D/g, "");
                    const text =
                      Array.isArray(customer.cart_items) && customer.cart_items.length > 0
                        ? `Hello ${customer.name || ""}, you still have items waiting in your cart at ${merchantData?.context.storeName || "our store"}. Complete checkout here: ${merchantData?.context.liveUrl || ""}`
                        : `Hello ${customer.name || ""}, reaching out from ${merchantData?.context.storeName || "our store"}.`;
                    RNLinking.openURL(`https://wa.me/${digits}?text=${encodeURIComponent(text)}`);
                  }}
                  style={styles.flex}
                />
              </View>
            ) : null}
          </SectionCard>

          <SectionCard title="Order history" noPadding>
            {orders.length === 0 ? (
              <DividerRow title="No completed orders linked to this email yet." showBorder={false} />
            ) : (
              orders.map((ord, idx) => (
                <DividerRow
                  key={ord.id}
                  title={ord.order_code || `#${ord.order_number}`}
                  subtitle={formatDateTime(ord.created_at)}
                  rightText={formatMoney(ord.total_price, currency)}
                  rightSlot={<StatusBadge label={ord.fulfillment_status} />}
                  onPress={() => router.push(`/orders/${ord.id}` as any)}
                  showBorder={idx < orders.length - 1}
                />
              ))
            )}
          </SectionCard>
        </>
      )}
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  name: { fontFamily: typography.fontSansSemiBold, fontSize: 16, color: colors.textPrimary },
  meta: { fontFamily: typography.fontSansRegular, fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  monoMeta: { fontFamily: typography.fontMonoRegular, fontSize: 13, color: colors.textPrimary },
  btnPair: { flexDirection: "row", gap: spacing.sm, marginTop: spacing.xs },
});
