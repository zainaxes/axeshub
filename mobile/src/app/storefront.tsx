import React from "react";
import { View, Text, StyleSheet, Pressable, Linking } from "react-native";
import { router } from "expo-router";
import { useAuth } from "../context/AuthContext";
import { PageHeader, Card, palette, spacing } from "../design/components";

export default function StoreOperationsScreen() {
  const { activeStore } = useAuth();
  const storeSlug = activeStore?.slug || "";
  const storeUrl = storeSlug ? `https://${storeSlug}.axeshub.com` : "";

  return (
    <View style={styles.container}>
      <PageHeader
        title="Store Operations"
        subtitle={activeStore?.name || "Manage your live store"}
      />

      <View style={styles.grid}>
        {storeUrl ? (
          <Pressable
            style={styles.cardBtn}
            onPress={() => Linking.openURL(storeUrl)}
          >
            <Card>
              <Text style={styles.cardTitle}>Visit Live Store</Text>
              <Text style={styles.cardSub}>{storeUrl}</Text>
            </Card>
          </Pressable>
        ) : null}

        <Pressable
          style={styles.cardBtn}
          onPress={() => router.push("/(tabs)/products" as any)}
        >
          <Card>
            <Text style={styles.cardTitle}>Product Management</Text>
            <Text style={styles.cardSub}>Add, edit, and track inventory</Text>
          </Card>
        </Pressable>

        <Pressable
          style={styles.cardBtn}
          onPress={() => router.push("/(tabs)/orders" as any)}
        >
          <Card>
            <Text style={styles.cardTitle}>Orders &amp; Fulfillment</Text>
            <Text style={styles.cardSub}>Process orders and returns</Text>
          </Card>
        </Pressable>

        <Pressable
          style={styles.cardBtn}
          onPress={() => router.push("/analytics" as any)}
        >
          <Card>
            <Text style={styles.cardTitle}>Store Analytics</Text>
            <Text style={styles.cardSub}>Revenue, traffic, and conversion</Text>
          </Card>
        </Pressable>

        <Pressable
          style={styles.cardBtn}
          onPress={() => router.push("/settings" as any)}
        >
          <Card>
            <Text style={styles.cardTitle}>Store Settings</Text>
            <Text style={styles.cardSub}>Domain verification &amp; preferences</Text>
          </Card>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: palette.bg,
    padding: spacing.lg,
  },
  grid: {
    gap: spacing.md,
    marginTop: spacing.md,
  },
  cardBtn: {
    width: "100%",
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: palette.text,
  },
  cardSub: {
    fontSize: 13,
    color: palette.textMuted,
    marginTop: 4,
  },
});
