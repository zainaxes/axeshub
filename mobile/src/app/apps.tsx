import React, { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Check, Grid, Search, X } from "lucide-react-native";
import { mobileApi, queryClient, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, radii, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  EmptyState,
  FilterChipBar,
  ScreenShell,
  SectionCard,
  SkeletonBlock,
  StatusBadge,
} from "@/design/components";
import type { MarketAppRecord } from "@/api/types";

export default function AppsMarketScreen() {
  const router = useRouter();
  const { activeStoreId, isOffline } = useAuthStore();
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<MarketAppRecord | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  const query = useQuery({
    queryKey: queryKeys.apps(activeStoreId),
    queryFn: ({ signal }) => mobileApi.getApps(signal),
    enabled: Boolean(activeStoreId),
  });

  const mutateApp = useMutation({
    mutationFn: ({ slug, action }: { slug: string; action: "install" | "uninstall" }) =>
      mobileApi.mutateApp(slug, action),
    onSuccess: (_res, vars) => {
      setBanner(null);
      setSelected((prev) =>
        prev && prev.slug === vars.slug ? { ...prev, isInstalled: vars.action === "install" } : prev
      );
      queryClient.invalidateQueries({ queryKey: queryKeys.apps(activeStoreId) });
    },
    onError: (err: Error) => setBanner(err.message),
  });

  const apps = useMemo(() => {
    const all = query.data?.apps || [];
    return all.filter((a) => {
      if (filter === "installed" && !a.isInstalled) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          a.name.toLowerCase().includes(q) ||
          a.tagline.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [query.data?.apps, filter, search]);

  return (
    <ScreenShell
      title="App Market"
      subtitle={`${apps.length} extensions`}
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      isOffline={isOffline}
    >
      {banner ? <AlertBanner tone="critical" title="App Market action failed" message={banner} /> : null}

      <View style={styles.searchBox}>
        <Search size={16} color={colors.textMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search integrations & tools..."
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
        options={[
          { value: "all", label: "All Apps" },
          { value: "installed", label: "Installed" },
        ]}
        value={filter}
        onChange={setFilter}
      />

      {query.isLoading ? (
        <View style={{ gap: spacing.md }}>
          <SkeletonBlock height={90} />
          <SkeletonBlock height={90} />
        </View>
      ) : apps.length === 0 ? (
        <EmptyState
          icon={<Grid size={28} color={colors.textMuted} />}
          title="No matching apps"
          subtitle="Try clearing your search or view all available integrations."
        />
      ) : (
        apps.map((app) => (
          <SectionCard
            key={app.slug}
            title={app.name}
            subtitle={app.tagline}
            rightAction={
              app.isInstalled ? (
                <StatusBadge label="Installed" tone="success" />
              ) : (
                <StatusBadge label={app.category} tone="neutral" />
              )
            }
          >
            <View style={styles.btnPair}>
              <ActionButton
                label="Details"
                variant="secondary"
                compact
                onPress={() => setSelected(app)}
                style={styles.flex}
              />
              <ActionButton
                label={app.isInstalled ? "Uninstall" : "Install"}
                variant={app.isInstalled ? "secondary" : "primary"}
                compact
                loading={mutateApp.isPending}
                onPress={() =>
                  mutateApp.mutate({
                    slug: app.slug,
                    action: app.isInstalled ? "uninstall" : "install",
                  })
                }
                style={styles.flex}
              />
            </View>
          </SectionCard>
        ))
      )}

      <Modal visible={Boolean(selected)} transparent animationType="slide" onRequestClose={() => setSelected(null)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>{selected?.name}</Text>
              <Pressable onPress={() => setSelected(null)} hitSlop={8}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>{selected?.description}</Text>
            {(selected?.features || []).length > 0 ? (
              <View style={styles.featList}>
                {selected!.features.map((f, i) => (
                  <View key={i} style={styles.featRow}>
                    <Check size={14} color={colors.statusSuccessText} />
                    <Text style={styles.featText}>{f}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {selected ? (
              <ActionButton
                label={selected.isInstalled ? "Uninstall Extension" : "Install Extension"}
                variant={selected.isInstalled ? "destructive" : "primary"}
                loading={mutateApp.isPending}
                onPress={() =>
                  mutateApp.mutate({
                    slug: selected.slug,
                    action: selected.isInstalled ? "uninstall" : "install",
                  })
                }
              />
            ) : null}
          </View>
        </View>
      </Modal>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    height: 44,
    gap: spacing.sm,
  },
  searchInput: {
    flex: 1,
    fontFamily: typography.fontSansRegular,
    fontSize: 14,
    color: colors.textPrimary,
  },
  btnPair: { flexDirection: "row", gap: spacing.sm },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "flex-end" },
  modalCard: {
    backgroundColor: colors.bgSurface,
    padding: spacing.xl,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    gap: spacing.md,
  },
  modalHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  modalTitle: { fontFamily: typography.fontSansSemiBold, fontSize: 17, color: colors.textPrimary },
  modalSub: { fontFamily: typography.fontSansRegular, fontSize: 13, color: colors.textSecondary, lineHeight: 19 },
  featList: { gap: 6, backgroundColor: colors.bgSubtle, padding: spacing.md, borderRadius: radii.md },
  featRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  featText: { fontFamily: typography.fontSansRegular, fontSize: 13, color: colors.textPrimary, flex: 1 },
});
