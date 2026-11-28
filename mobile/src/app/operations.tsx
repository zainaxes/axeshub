import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { X } from "lucide-react-native";
import { mobileApi, queryClient, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  EmptyState,
  FilterChipBar,
  FormField,
  ScreenShell,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
} from "@/design/components";
import { formatDateTime, formatMoney } from "@/utils/format";

const OP_TABS = [
  { value: "returns", label: "Returns" },
  { value: "reviews", label: "Reviews" },
  { value: "tickets", label: "Support" },
  { value: "pos", label: "POS Register" },
];

export default function OperationsScreen() {
  const router = useRouter();
  const { activeStoreId, merchantData, isOffline } = useAuthStore();
  const currency = merchantData?.context.currency || "PKR";

  const [tab, setTab] = useState("returns");
  const [banner, setBanner] = useState<string | null>(null);
  const [replyModal, setReplyModal] = useState<{ id: string; reply: string } | null>(null);
  const [cashFloat, setCashFloat] = useState("0");
  const [registerName, setRegisterName] = useState("Main Counter");
  const [closeCash, setCloseCash] = useState("0");

  const query = useQuery({
    queryKey: queryKeys.operations(activeStoreId),
    queryFn: ({ signal }) => mobileApi.getOperations(signal),
    enabled: Boolean(activeStoreId),
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.operations(activeStoreId) });
  };

  const opMutation = useMutation({
    mutationFn: (payload: Record<string, any>) => mobileApi.updateOperation(payload),
    onSuccess: () => {
      setBanner(null);
      setReplyModal(null);
      invalidate();
    },
    onError: (err: Error) => setBanner(err.message),
  });

  const returns = query.data?.returns || [];
  const reviews = query.data?.reviews || [];
  const tickets = query.data?.tickets || [];
  const posSessions = query.data?.posSessions || [];
  const activePos = posSessions.find((s: any) => s.status === "open");

  return (
    <ScreenShell
      title="Store operations"
      subtitle="RMAs, reviews, support & POS"
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      isOffline={isOffline}
    >
      {banner ? <AlertBanner tone="critical" title="Operation failed" message={banner} /> : null}
      <FilterChipBar options={OP_TABS} value={tab} onChange={setTab} />

      {query.isLoading ? (
        <SkeletonBlock height={150} />
      ) : tab === "returns" ? (
        returns.length === 0 ? (
          <EmptyState title="No return requests" subtitle="Customer RMA and exchange requests appear here." />
        ) : (
          returns.map((r: any) => (
            <SectionCard
              key={r.id}
              title={`RMA #${String(r.id).slice(0, 8)}`}
              subtitle={r.reason || r.customer_name || formatDateTime(r.created_at)}
              rightAction={<StatusBadge label={r.status || "pending"} />}
            >
              {r.status === "requested" || r.status === "pending" ? (
                <View style={styles.btnPair}>
                  <ActionButton
                    label="Approve"
                    compact
                    loading={opMutation.isPending}
                    onPress={() => opMutation.mutate({ domain: "return", id: r.id, status: "approved" })}
                    style={styles.flex}
                  />
                  <ActionButton
                    label="Reject"
                    variant="destructive"
                    compact
                    loading={opMutation.isPending}
                    onPress={() => opMutation.mutate({ domain: "return", id: r.id, status: "rejected" })}
                    style={styles.flex}
                  />
                </View>
              ) : null}
            </SectionCard>
          ))
        )
      ) : tab === "reviews" ? (
        reviews.length === 0 ? (
          <EmptyState title="No product reviews" subtitle="Storefront customer reviews appear here for moderation." />
        ) : (
          reviews.map((rev: any) => (
            <SectionCard
              key={rev.id}
              title={`${rev.reviewer_name || "Customer"} · ${rev.rating || 5}★`}
              subtitle={formatDateTime(rev.created_at)}
              rightAction={<StatusBadge label={rev.status || "pending"} />}
            >
              <Text style={styles.bodyText}>{rev.comment || rev.body || "No review text."}</Text>
              {rev.merchant_reply ? (
                <Text style={styles.replyText}>Reply: {rev.merchant_reply}</Text>
              ) : null}
              <View style={styles.btnPair}>
                <ActionButton
                  label="Approve"
                  variant="secondary"
                  compact
                  onPress={() => opMutation.mutate({ domain: "review", id: rev.id, status: "approved" })}
                  style={styles.flex}
                />
                <ActionButton
                  label="Reply"
                  variant="secondary"
                  compact
                  onPress={() => setReplyModal({ id: rev.id, reply: rev.merchant_reply || "" })}
                  style={styles.flex}
                />
              </View>
            </SectionCard>
          ))
        )
      ) : tab === "tickets" ? (
        tickets.length === 0 ? (
          <EmptyState title="No support tickets" subtitle="Customer support inquiries will appear here." />
        ) : (
          tickets.map((t: any) => (
            <SectionCard
              key={t.id}
              title={t.subject || "Support inquiry"}
              subtitle={t.customer_email || formatDateTime(t.created_at)}
              rightAction={<StatusBadge label={t.status || "open"} />}
            >
              <Text style={styles.bodyText}>{t.message || t.description || ""}</Text>
              {t.status !== "resolved" && t.status !== "closed" ? (
                <ActionButton
                  label="Mark Resolved"
                  variant="secondary"
                  compact
                  loading={opMutation.isPending}
                  onPress={() => opMutation.mutate({ domain: "ticket", id: t.id, status: "resolved" })}
                />
              ) : null}
            </SectionCard>
          ))
        )
      ) : (
        <>
          {activePos ? (
            <SectionCard
              title={`Active register: ${activePos.register_name}`}
              subtitle={`Opened ${formatDateTime(activePos.opened_at)} · Float ${formatMoney(activePos.cash_at_open, currency)}`}
              rightAction={<StatusBadge label="open" tone="success" />}
            >
              <FormField
                label={`Closing Cash Count (${currency})`}
                value={closeCash}
                onChangeText={setCloseCash}
                keyboardType="numeric"
                monospace
              />
              <ActionButton
                label="Close Register Shift"
                variant="destructive"
                loading={opMutation.isPending}
                onPress={() =>
                  opMutation.mutate({
                    domain: "pos_close",
                    id: activePos.id,
                    cashAtClose: Number(closeCash || 0),
                  })
                }
              />
            </SectionCard>
          ) : (
            <SectionCard title="Open POS register shift" subtitle="Start tracking walk-in cash drawer activity.">
              <FormField label="Register Name" value={registerName} onChangeText={setRegisterName} />
              <FormField
                label={`Opening Cash Float (${currency})`}
                value={cashFloat}
                onChangeText={setCashFloat}
                keyboardType="numeric"
                monospace
              />
              <ActionButton
                label="Open Register"
                loading={opMutation.isPending}
                onPress={() =>
                  opMutation.mutate({
                    domain: "pos_open",
                    registerName: registerName.trim() || "Mobile Register",
                    cashAtOpen: Number(cashFloat || 0),
                  })
                }
              />
            </SectionCard>
          )}
          <SectionCard title="Recent POS sessions" noPadding>
            {posSessions.length === 0 ? (
              <Text style={[styles.bodyText, { padding: spacing.lg }]}>No POS sessions recorded yet.</Text>
            ) : (
              posSessions.map((s: any) => (
                <View key={s.id} style={styles.posRow}>
                  <View style={styles.flex}>
                    <Text style={styles.posName}>{s.register_name}</Text>
                    <Text style={styles.posMeta}>{formatDateTime(s.opened_at)}</Text>
                  </View>
                  <StatusBadge label={s.status} />
                </View>
              ))
            )}
          </SectionCard>
        </>
      )}

      <Modal visible={Boolean(replyModal)} transparent animationType="slide" onRequestClose={() => setReplyModal(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Reply to review</Text>
              <Pressable onPress={() => setReplyModal(null)} hitSlop={8}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <FormField
              label="Merchant Reply"
              value={replyModal?.reply || ""}
              onChangeText={(txt) => setReplyModal((prev) => (prev ? { ...prev, reply: txt } : prev))}
              multiline
            />
            <ActionButton
              label="Save Reply"
              loading={opMutation.isPending}
              onPress={() => {
                if (replyModal) {
                  opMutation.mutate({
                    domain: "review",
                    id: replyModal.id,
                    reply: replyModal.reply,
                  });
                }
              }}
            />
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  btnPair: { flexDirection: "row", gap: spacing.sm },
  bodyText: { fontFamily: typography.fontSansRegular, fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  replyText: { fontFamily: typography.fontSansMedium, fontSize: 12, color: colors.textPrimary },
  posRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubdued,
  },
  posName: { fontFamily: typography.fontSansMedium, fontSize: 14, color: colors.textPrimary },
  posMeta: { fontFamily: typography.fontSansRegular, fontSize: 12, color: colors.textSecondary },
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
