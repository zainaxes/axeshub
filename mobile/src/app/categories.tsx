import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import { FolderOpen, Trash2 } from "lucide-react-native";
import { mobileApi, queryClient, queryKeys } from "@/api/client";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors, spacing } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  ConfirmModal,
  DividerRow,
  EmptyState,
  FormField,
  ScreenShell,
  SectionCard,
  SkeletonBlock,
} from "@/design/components";

export default function CategoriesScreen() {
  const router = useRouter();
  const { activeStoreId, isOffline } = useAuthStore();
  const [name, setName] = useState("");
  const [banner, setBanner] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string } | null>(null);

  const query = useQuery({
    queryKey: queryKeys.categories(activeStoreId),
    queryFn: ({ signal }) => mobileApi.getCategories(signal),
    enabled: Boolean(activeStoreId),
  });

  const createMutation = useMutation({
    mutationFn: (catName: string) => mobileApi.createCategory(catName),
    onSuccess: () => {
      setName("");
      setBanner(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.categories(activeStoreId) });
      queryClient.invalidateQueries({ queryKey: ["context"] });
    },
    onError: (err: Error) => setBanner(err.message),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => mobileApi.deleteCategory(id),
    onSuccess: () => {
      setDeleteTarget(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.categories(activeStoreId) });
      queryClient.invalidateQueries({ queryKey: ["context"] });
    },
    onError: (err: Error) => {
      setDeleteTarget(null);
      setBanner(err.message);
    },
  });

  const categories = query.data?.categories || [];

  return (
    <ScreenShell
      title="Collections"
      subtitle={`${categories.length} collections`}
      onBack={() => router.back()}
      refreshing={query.isRefetching}
      onRefresh={() => query.refetch()}
      isOffline={isOffline}
    >
      {banner ? <AlertBanner tone="critical" title="Collection error" message={banner} /> : null}

      <SectionCard title="Create collection">
        <FormField
          label="Collection Name"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Winter Knitwear"
        />
        <ActionButton
          label="Create Collection"
          loading={createMutation.isPending}
          disabled={!name.trim()}
          onPress={() => createMutation.mutate(name.trim())}
        />
      </SectionCard>

      {query.isLoading ? (
        <SkeletonBlock height={140} />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<FolderOpen size={28} color={colors.textMuted} />}
          title="No collections yet"
          subtitle="Create collections to organize your storefront catalog."
        />
      ) : (
        <SectionCard title="Store collections" noPadding>
          {categories.map((cat, idx) => (
            <DividerRow
              key={cat.id}
              title={cat.name}
              subtitle={`/${cat.slug} · ${cat.productCount} products`}
              rightSlot={
                <Pressable
                  onPress={() => setDeleteTarget({ id: cat.id, name: cat.name })}
                  hitSlop={8}
                  style={styles.trashBtn}
                >
                  <Trash2 size={16} color={colors.actionDestructive} />
                </Pressable>
              }
              showBorder={idx < categories.length - 1}
            />
          ))}
        </SectionCard>
      )}

      <ConfirmModal
        visible={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name || ""}"?`}
        message="Products in this collection will remain in your catalog as Uncategorized."
        confirmLabel="Delete Collection"
        destructive
        loading={deleteMutation.isPending}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) deleteMutation.mutate(deleteTarget.id);
        }}
      />
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  trashBtn: { padding: 6 },
});
