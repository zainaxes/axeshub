import React from "react";
import { View, Text, StyleSheet, Pressable, Linking } from "react-native";
import { router } from "expo-router";
import { useAuthStore } from "../context/AuthStoreContext";
import { ScreenShell, SectionCard } from "../design/components";
import { colors, spacing } from "../design/tokens";

export default function StoreOperationsScreen() {
  const { merchantData } = useAuthStore();
  const ctx = merchantData?.context;
  const storeSlug = ctx?.storeSlug || "";
  const storeUrl = storeSlug ? `https://${storeSlug}.axeshub.com` : "";

  return (
    <ScreenShell
      title="Store Operations"
      subtitle={ctx?.storeName || "Manage your live store"}
    >
      <View style={styles.grid}>
        {storeUrl ? (
          <Pressable
            style={styles.cardBtn}
            onPress={() => Linking.openURL(storeUrl)}
          >
            <SectionCard title="Visit Live Store">
              <Text style={styles.cardSub}>{storeUrl}</Text>
            </SectionCard>
          </Pressable>
        ) : null}

        <Pressable
          style={styles.cardBtn}
          onPress={() => router.push("/(tabs)/products" as any)}
        >
          <SectionCard title="Product Management">
            <Text style={styles.cardSub}>Add, edit, and track inventory</Text>
          </SectionCard>
        </Pressable>

        <Pressable
          style={styles.cardBtn}
          onPress={() => router.push("/(tabs)/orders" as any)}
        >
          <SectionCard title="Orders & Fulfillment">
            <Text style={styles.cardSub}>Process orders and returns</Text>
          </SectionCard>
        </Pressable>

        <Pressable
          style={styles.cardBtn}
          onPress={() => router.push("/analytics" as any)}
        >
          <SectionCard title="Store Analytics">
            <Text style={styles.cardSub}>Revenue, traffic, and conversion</Text>
          </SectionCard>
        </Pressable>

        <Pressable
          style={styles.cardBtn}
          onPress={() => router.push("/settings" as any)}
        >
          <SectionCard title="Store Settings">
            <Text style={styles.cardSub}>
              Domain verification &amp; preferences
            </Text>
          </SectionCard>
        </Pressable>
      </View>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  grid: {
    gap: spacing.md,
  },
  cardBtn: {
    width: "100%",
  },
  cardSub: {
    fontSize: 13,
    color: colors.textMuted,
  },
});
