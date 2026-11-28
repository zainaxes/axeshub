import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { mobileApi, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  AlertBanner,
  DividerRow,
  FilterChipBar,
  MetricCard,
  ScreenShell,
  SectionCard,
  SkeletonBlock,
} from "@/design/components";
import { formatMoney } from "@/utils/format";

const PERIODS = [
  { value: "7", label: "7 Days" },
  { value: "14", label: "14 Days" },
  { value: "30", label: "30 Days" },
  { value: "90", label: "90 Days" },
];

export default function AnalyticsScreen() {
  const router = useRouter();
  const { activeStoreId, isOffline } = useAuthStore();
  const [days, setDays] = useState(14);

  const query = useQuery({
    queryKey: queryKeys.analytics(activeStoreId, days),
    queryFn: ({ signal }) => mobileApi.getAnalytics(days, signal),
    enabled: Boolean(activeStoreId),
  });

  const data = query.data;
  const maxRevenue = Math.max(1, ...(data?.series.map((s) => s.revenue) || [1]));
  const visibleBars = (data?.series || []).slice(-14);

  return (
    <ScreenShell
      title="Analytics"
      subtitle={`Last ${days} days`}
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      isOffline={isOffline}
    >
      <FilterChipBar
        options={PERIODS}
        value={String(days)}
        onChange={(v) => setDays(Number(v))}
      />

      {query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <SkeletonBlock height={92} />
          <SkeletonBlock height={180} />
        </View>
      ) : query.isError || !data ? (
        <AlertBanner
          tone="critical"
          title="Could not load analytics"
          message={(query.error as Error)?.message}
          actionLabel="Retry"
          onAction={() => query.refetch()}
        />
      ) : (
        <>
          <View style={styles.kpiGrid}>
            <MetricCard
              label="Net Sales"
              value={formatMoney(data.summary.netSales, data.currency)}
              hint={`${data.summary.orderCount} order(s)`}
            />
            <MetricCard
              label="Average Order"
              value={formatMoney(data.summary.averageOrderValue, data.currency)}
              hint={`Gross: ${formatMoney(data.summary.grossSales, data.currency)}`}
            />
          </View>

          <SectionCard title="Daily revenue trend" subtitle={`Showing recent ${visibleBars.length} days`}>
            <View style={styles.chartWrap}>
              {visibleBars.map((pt) => {
                const heightPct = Math.max(4, Math.round((pt.revenue / maxRevenue) * 100));
                return (
                  <View key={pt.date} style={styles.barCol}>
                    <View style={styles.barTrack}>
                      <View style={[styles.barFill, { height: `${heightPct}%` }]} />
                    </View>
                    <Text style={styles.barDate}>{pt.date.slice(8)}</Text>
                  </View>
                );
              })}
            </View>
          </SectionCard>

          <SectionCard title="Financial breakdown" noPadding>
            <DividerRow title="Gross sales" rightText={formatMoney(data.summary.grossSales, data.currency)} />
            <DividerRow title="Discounts" rightText={`-${formatMoney(data.summary.discounts, data.currency)}`} />
            <DividerRow title="Shipping collected" rightText={formatMoney(data.summary.shipping, data.currency)} />
            <DividerRow title="Estimated taxes" rightText={formatMoney(data.summary.taxes, data.currency)} />
            <DividerRow title="Refunds" rightText={formatMoney(data.summary.refunds, data.currency)} />
            <DividerRow
              title="Net sales"
              rightText={formatMoney(data.summary.netSales, data.currency)}
              showBorder={false}
            />
          </SectionCard>

          <SectionCard title="Top products" noPadding>
            {data.topProducts.length === 0 ? (
              <DividerRow title="No product sales recorded in this period." showBorder={false} />
            ) : (
              data.topProducts.map((tp, idx) => (
                <DividerRow
                  key={`${tp.name}-${idx}`}
                  title={tp.name}
                  subtitle={`${tp.quantity} units sold`}
                  rightText={formatMoney(tp.revenue, data.currency)}
                  showBorder={idx < data.topProducts.length - 1}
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
  kpiGrid: { flexDirection: "row", gap: spacing.md },
  chartWrap: {
    flexDirection: "row",
    alignItems: "flex-end",
    height: 140,
    gap: 6,
    paddingTop: spacing.sm,
  },
  barCol: { flex: 1, alignItems: "center", height: "100%" },
  barTrack: {
    flex: 1,
    width: "100%",
    backgroundColor: colors.bgSubtle,
    borderRadius: radii.sm,
    justifyContent: "flex-end",
    overflow: "hidden",
  },
  barFill: {
    width: "100%",
    backgroundColor: colors.actionPrimary,
    borderRadius: radii.sm,
  },
  barDate: {
    fontFamily: typography.fontMonoRegular,
    fontSize: 9,
    color: colors.textMuted,
    marginTop: 4,
  },
});
