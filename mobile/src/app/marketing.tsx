import React, { useState } from "react";
import { Linking as RNLinking, Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Megaphone, MessageCircle, Plus, Trash2, X } from "lucide-react-native";
import { mobileApi, queryClient, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  DividerRow,
  EmptyState,
  FilterChipBar,
  FormField,
  ScreenShell,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
} from "@/design/components";
import { formatMoney } from "@/utils/format";

const TABS = [
  { value: "coupons", label: "Coupons" },
  { value: "abandoned", label: "Abandoned Carts" },
  { value: "discounts", label: "Discounts" },
];

export default function MarketingScreen() {
  const router = useRouter();
  const { activeStoreId, merchantData, isOffline } = useAuthStore();
  const currency = merchantData?.context.currency || "PKR";

  const [tab, setTab] = useState("coupons");
  const [modalOpen, setModalOpen] = useState(false);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed" | "free_shipping">(
    "percentage"
  );
  const [discountValue, setDiscountValue] = useState("10");
  const [minOrder, setMinOrder] = useState("0");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const query = useQuery({
    queryKey: queryKeys.marketing(activeStoreId),
    queryFn: ({ signal }) => mobileApi.getMarketing(signal),
    enabled: Boolean(activeStoreId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.marketing(activeStoreId) });
    queryClient.invalidateQueries({ queryKey: ["context"] });
  };

  const createMutation = useMutation({
    mutationFn: () =>
      mobileApi.createCoupon({
        code: code.trim().toUpperCase(),
        discountType,
        discountValue: discountType === "free_shipping" ? 0 : Number(discountValue),
        minOrderAmount: Number(minOrder || 0),
      }),
    onSuccess: () => {
      setModalOpen(false);
      setCode("");
      setErrorMsg(null);
      invalidate();
    },
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const toggleMutation = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) =>
      mobileApi.toggleCoupon(id, isActive),
    onSuccess: invalidate,
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mobileApi.deleteCoupon(id),
    onSuccess: invalidate,
    onError: (err: Error) => setErrorMsg(err.message),
  });

  const coupons = query.data?.coupons || [];
  const discounts = query.data?.discounts || [];
  const abandoned = query.data?.abandonedCheckouts || [];

  return (
    <ScreenShell
      title="Marketing"
      subtitle="Coupons, promos & cart recovery"
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      isOffline={isOffline}
      rightSlot={
        <ActionButton
          label="New Coupon"
          compact
          icon={<Plus size={14} color={colors.textOnPrimary} />}
          onPress={() => {
            setErrorMsg(null);
            setModalOpen(true);
          }}
        />
      }
    >
      {errorMsg ? <AlertBanner tone="critical" title="Marketing notice" message={errorMsg} /> : null}

      <FilterChipBar options={TABS} value={tab} onChange={setTab} />

      {query.isLoading ? (
        <SkeletonBlock height={150} />
      ) : tab === "coupons" ? (
        coupons.length === 0 ? (
          <EmptyState
            icon={<Megaphone size={28} color={colors.textMuted} />}
            title="No promo coupons"
            subtitle="Create discount codes for percentage off, fixed amounts, or free shipping."
            actionLabel="Create Coupon"
            onAction={() => setModalOpen(true)}
          />
        ) : (
          <SectionCard title="Promo codes" noPadding>
            {coupons.map((c, idx) => (
              <DividerRow
                key={c.id}
                title={c.code}
                subtitle={
                  `${c.discount_type === "percentage" ? `${c.discount_value}% off` : c.discount_type === "fixed" ? `${formatMoney(c.discount_value, currency)} off` : "Free shipping"} · Used ${c.times_used}×`
                }
                rightSlot={
                  <View style={styles.rowActions}>
                    <Switch
                      value={c.is_active}
                      onValueChange={(v) => toggleMutation.mutate({ id: c.id, isActive: v })}
                      trackColor={{ false: colors.borderDefault, true: colors.actionPrimary }}
                    />
                    <Pressable onPress={() => deleteMutation.mutate(c.id)} hitSlop={8}>
                      <Trash2 size={16} color={colors.actionDestructive} />
                    </Pressable>
                  </View>
                }
                showBorder={idx < coupons.length - 1}
              />
            ))}
          </SectionCard>
        )
      ) : tab === "abandoned" ? (
        abandoned.length === 0 ? (
          <EmptyState
            title="No abandoned carts"
            subtitle="Customers who leave items in their checkout cart appear here."
          />
        ) : (
          <SectionCard title="Recoverable carts" noPadding>
            {abandoned.map((cust: any, idx: number) => (
              <DividerRow
                key={cust.id}
                title={cust.name || cust.email || cust.phone || "Shopper"}
                subtitle={`${cust.cart_items?.length || 0} item(s) in cart`}
                rightSlot={
                  cust.phone ? (
                    <ActionButton
                      label="Remind"
                      variant="secondary"
                      compact
                      icon={<MessageCircle size={13} color={colors.textPrimary} />}
                      onPress={() => {
                        const digits = String(cust.phone).replace(/\D/g, "");
                        const msg = encodeURIComponent(
                          `Hi ${cust.name || "there"}, you still have ${cust.cart_items?.length || 1} item(s) saved in your cart at ${merchantData?.context.storeName || "our store"}. Complete your order here: ${merchantData?.context.liveUrl || ""}`
                        );
                        RNLinking.openURL(`https://wa.me/${digits}?text=${msg}`);
                      }}
                    />
                  ) : (
                    <StatusBadge label="No phone" tone="neutral" />
                  )
                }
                showBorder={idx < abandoned.length - 1}
              />
            ))}
          </SectionCard>
        )
      ) : (
        <SectionCard title="Automatic discounts" noPadding>
          {discounts.length === 0 ? (
            <DividerRow title="No automatic discounts configured." showBorder={false} />
          ) : (
            discounts.map((d: any, idx: number) => (
              <DividerRow
                key={d.id}
                title={d.title || d.name || d.code || "Discount"}
                subtitle={d.description || d.discount_type}
                rightSlot={<StatusBadge label={d.is_active ? "active" : "inactive"} />}
                showBorder={idx < discounts.length - 1}
              />
            ))
          )}
        </SectionCard>
      )}

      <Modal visible={modalOpen} transparent animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Create coupon</Text>
              <Pressable onPress={() => setModalOpen(false)} hitSlop={8}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <FormField
              label="Coupon Code"
              value={code}
              onChangeText={(t) => setCode(t.toUpperCase())}
              autoCapitalize="characters"
              monospace
              placeholder="SAVE15"
            />
            <FilterChipBar
              options={[
                { value: "percentage", label: "Percentage %" },
                { value: "fixed", label: "Fixed Amount" },
                { value: "free_shipping", label: "Free Shipping" },
              ]}
              value={discountType}
              onChange={(v) => setDiscountType(v as any)}
            />
            {discountType !== "free_shipping" ? (
              <FormField
                label={discountType === "percentage" ? "Discount %" : `Discount Amount (${currency})`}
                value={discountValue}
                onChangeText={setDiscountValue}
                keyboardType="numeric"
                monospace
              />
            ) : null}
            <FormField
              label="Minimum Order Amount"
              value={minOrder}
              onChangeText={setMinOrder}
              keyboardType="numeric"
              monospace
            />
            <ActionButton
              label="Create Coupon"
              loading={createMutation.isPending}
              onPress={() => createMutation.mutate()}
            />
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  rowActions: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: colors.bgSurface,
    padding: spacing.xl,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    gap: spacing.md,
  },
  modalHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalTitle: { fontFamily: typography.fontSansSemiBold, fontSize: 16, color: colors.textPrimary },
});
