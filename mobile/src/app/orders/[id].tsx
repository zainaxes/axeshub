import React, { useEffect, useState } from "react";
import { Linking as RNLinking, Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { MessageCircle, Phone, Truck, X } from "lucide-react-native";
import { mobileApi, queryClient, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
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
import { formatDateTime, formatMoney } from "@/utils/format";

const COURIERS = [
  { value: "trax", label: "Trax" },
  { value: "postex", label: "PostEx" },
  { value: "tcs", label: "TCS" },
  { value: "leopards", label: "Leopards" },
  { value: "manual", label: "Manual AWB" },
];

export default function OrderDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { activeStoreId, merchantData, isOffline } = useAuthStore();
  const currency = merchantData?.context.currency || "PKR";

  const [notes, setNotes] = useState("");
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [courier, setCourier] = useState("trax");
  const [manualAwb, setManualAwb] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [restock, setRestock] = useState(true);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: queryKeys.order(activeStoreId, String(id)),
    queryFn: ({ signal }) => mobileApi.getOrderDetail(String(id), signal),
    enabled: Boolean(id && activeStoreId),
  });

  useEffect(() => {
    if (query.data?.order) {
      setNotes(query.data.order.admin_notes || "");
    }
  }, [query.data?.order]);

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.order(activeStoreId, String(id)) });
    queryClient.invalidateQueries({ queryKey: ["orders"] });
    queryClient.invalidateQueries({ queryKey: ["context"] });
  };

  const mutation = useMutation({
    mutationFn: (payload: Parameters<typeof mobileApi.updateOrder>[1]) =>
      mobileApi.updateOrder(String(id), payload),
    onSuccess: () => {
      setBannerError(null);
      setDispatchOpen(false);
      setCancelOpen(false);
      invalidate();
    },
    onError: (err: Error) => {
      setBannerError(err.message);
    },
  });

  const order = query.data?.order;
  const items = query.data?.items || [];
  const events = query.data?.events || [];

  return (
    <ScreenShell
      title={order ? order.order_code || `Order #${order.order_number}` : "Order"}
      subtitle={order ? formatDateTime(order.created_at) : undefined}
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      isOffline={isOffline}
    >
      {bannerError ? <AlertBanner tone="critical" title="Update failed" message={bannerError} /> : null}

      {query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <SkeletonBlock height={120} />
          <SkeletonBlock height={180} />
        </View>
      ) : query.isError || !order ? (
        <AlertBanner
          tone="critical"
          title="Could not load order"
          message={(query.error as Error)?.message || "Order not found."}
        />
      ) : (
        <>
          <SectionCard title="Status & fulfillment">
            <View style={styles.badgeRow}>
              <StatusBadge label={order.fulfillment_status} />
              <StatusBadge label={order.payment_status} />
              {order.courier_name ? (
                <StatusBadge label={`${order.courier_name} ${order.tracking_number || ""}`} tone="neutral" />
              ) : null}
            </View>

            {order.fulfillment_status !== "cancelled" ? (
              <View style={styles.actionStack}>
                <View style={styles.btnPair}>
                  <ActionButton
                    label="Dispatch Courier"
                    compact
                    icon={<Truck size={15} color={colors.textOnPrimary} />}
                    onPress={() => setDispatchOpen(true)}
                    style={styles.flex}
                  />
                  {order.fulfillment_status !== "delivered" ? (
                    <ActionButton
                      label="Mark Delivered"
                      variant="secondary"
                      compact
                      loading={mutation.isPending}
                      onPress={() => mutation.mutate({ fulfillment_status: "delivered" })}
                      style={styles.flex}
                    />
                  ) : null}
                </View>

                <View style={styles.btnPair}>
                  {order.payment_status !== "paid" ? (
                    <ActionButton
                      label="Mark Paid"
                      variant="secondary"
                      compact
                      loading={mutation.isPending}
                      onPress={() => mutation.mutate({ payment_status: "paid" })}
                      style={styles.flex}
                    />
                  ) : null}
                  {order.fulfillment_status !== "shipped" &&
                  order.fulfillment_status !== "delivered" ? (
                    <ActionButton
                      label="Cancel Order"
                      variant="destructive"
                      compact
                      onPress={() => setCancelOpen(true)}
                      style={styles.flex}
                    />
                  ) : null}
                </View>
              </View>
            ) : null}
          </SectionCard>

          <SectionCard title="Customer & delivery">
            <Text style={styles.customerName}>{order.customer_name}</Text>
            {order.customer_email ? (
              <Text style={styles.metaText}>{order.customer_email}</Text>
            ) : null}
            {order.customer_phone ? (
              <Text style={styles.monoMeta}>{order.customer_phone}</Text>
            ) : null}
            {order.shipping_address ? (
              <Text style={styles.metaText}>
                {order.shipping_address}
                {order.city ? `, ${order.city}` : ""}
              </Text>
            ) : null}

            {order.customer_phone ? (
              <View style={styles.btnPair}>
                <ActionButton
                  label="Call"
                  variant="secondary"
                  compact
                  icon={<Phone size={14} color={colors.textPrimary} />}
                  onPress={() => RNLinking.openURL(`tel:${order.customer_phone}`)}
                  style={styles.flex}
                />
                <ActionButton
                  label="WhatsApp"
                  variant="secondary"
                  compact
                  icon={<MessageCircle size={14} color={colors.textPrimary} />}
                  onPress={() => {
                    const digits = (order.customer_phone || "").replace(/\D/g, "");
                    const msg = encodeURIComponent(
                      `Hello ${order.customer_name}, update regarding order ${order.order_code || `#${order.order_number}`}.`
                    );
                    RNLinking.openURL(`https://wa.me/${digits}?text=${msg}`);
                  }}
                  style={styles.flex}
                />
              </View>
            ) : null}
          </SectionCard>

          <SectionCard title="Line items" noPadding>
            {items.map((item, idx) => (
              <DividerRow
                key={item.id}
                title={item.product_name}
                subtitle={
                  `${item.variant_name ? `${item.variant_name} · ` : ""}Qty ${item.quantity} × ${formatMoney(item.unit_price, currency)}`
                }
                rightText={formatMoney(item.line_total, currency)}
                showBorder={idx < items.length - 1}
              />
            ))}
            <View style={styles.totalsBox}>
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Subtotal</Text>
                <Text style={styles.totalVal}>
                  {formatMoney(order.subtotal ?? order.total_price, currency)}
                </Text>
              </View>
              {Number(order.discount_amount) > 0 ? (
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Discount</Text>
                  <Text style={styles.totalVal}>
                    -{formatMoney(order.discount_amount, currency)}
                  </Text>
                </View>
              ) : null}
              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Shipping</Text>
                <Text style={styles.totalVal}>
                  {formatMoney(order.shipping_fee ?? 0, currency)}
                </Text>
              </View>
              <View style={[styles.totalRow, styles.grandRow]}>
                <Text style={styles.grandLabel}>Total ({order.payment_method || "COD"})</Text>
                <Text style={styles.grandVal}>{formatMoney(order.total_price, currency)}</Text>
              </View>
            </View>
          </SectionCard>

          <SectionCard title="Merchant notes">
            <FormField
              label="Internal notes"
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="Add packing instructions or courier call notes..."
            />
            <ActionButton
              label="Save Notes"
              variant="secondary"
              compact
              loading={mutation.isPending}
              onPress={() => mutation.mutate({ admin_notes: notes })}
            />
          </SectionCard>

          {events.length > 0 ? (
            <SectionCard title="Timeline" noPadding>
              {events.map((ev, idx) => (
                <DividerRow
                  key={ev.id}
                  title={ev.message}
                  subtitle={formatDateTime(ev.created_at)}
                  showBorder={idx < events.length - 1}
                />
              ))}
            </SectionCard>
          ) : null}
        </>
      )}

      <Modal
        visible={dispatchOpen}
        transparent
        animationType="slide"
        onRequestClose={() => setDispatchOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Book courier shipment</Text>
              <Pressable onPress={() => setDispatchOpen(false)} hitSlop={8}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <FilterChipBar options={COURIERS} value={courier} onChange={setCourier} />
            <FormField
              label={courier === "manual" ? "Tracking Number (AWB)" : "Tracking Number (optional override)"}
              value={manualAwb}
              onChangeText={setManualAwb}
              monospace
              placeholder={courier === "manual" ? "Enter courier AWB" : "Leave blank for automatic API booking"}
            />
            <ActionButton
              label="Confirm Dispatch"
              loading={mutation.isPending}
              onPress={() =>
                mutation.mutate({
                  action: "dispatch",
                  provider: courier,
                  trackingNumber: manualAwb.trim() || undefined,
                })
              }
            />
          </View>
        </View>
      </Modal>

      <Modal
        visible={cancelOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelOpen(false)}
      >
        <View style={styles.centerBackdrop}>
          <View style={styles.centerModal}>
            <Text style={styles.modalTitle}>Cancel order?</Text>
            <Text style={styles.metaText}>
              This marks the order cancelled. Optionally return purchased units back to inventory.
            </Text>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Restock item quantities</Text>
              <Switch
                value={restock}
                onValueChange={setRestock}
                trackColor={{ false: colors.borderDefault, true: colors.actionPrimary }}
              />
            </View>
            <View style={styles.btnPair}>
              <ActionButton
                label="Keep Order"
                variant="secondary"
                onPress={() => setCancelOpen(false)}
                style={styles.flex}
              />
              <ActionButton
                label="Cancel Order"
                variant="destructive"
                loading={mutation.isPending}
                onPress={() => mutation.mutate({ action: "cancel", restock })}
                style={styles.flex}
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
  badgeRow: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  actionStack: { gap: spacing.sm, marginTop: spacing.xs },
  btnPair: { flexDirection: "row", gap: spacing.sm },
  customerName: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  metaText: {
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  monoMeta: {
    fontFamily: typography.fontMonoRegular,
    fontSize: 13,
    color: colors.textPrimary,
  },
  totalsBox: {
    padding: spacing.lg,
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
    backgroundColor: colors.bgSubtle,
  },
  totalRow: { flexDirection: "row", justifyContent: "space-between" },
  totalLabel: { fontFamily: typography.fontSansRegular, fontSize: 13, color: colors.textSecondary },
  totalVal: { fontFamily: typography.fontMonoRegular, fontSize: 13, color: colors.textPrimary },
  grandRow: {
    marginTop: 4,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
  },
  grandLabel: { fontFamily: typography.fontSansSemiBold, fontSize: 14, color: colors.textPrimary },
  grandVal: { fontFamily: typography.fontMonoMedium, fontSize: 15, color: colors.textPrimary },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    justifyContent: "flex-end",
  },
  modalCard: {
    backgroundColor: colors.bgSurface,
    padding: spacing.xl,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    gap: spacing.md,
  },
  modalHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalTitle: { fontFamily: typography.fontSansSemiBold, fontSize: 16, color: colors.textPrimary },
  centerBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  centerModal: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: colors.bgSurface,
    borderRadius: radii.lg,
    padding: spacing.xl,
    gap: spacing.md,
  },
  switchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 4,
  },
  switchLabel: { fontFamily: typography.fontSansMedium, fontSize: 14, color: colors.textPrimary },
});
