import React, { useEffect } from "react";
import { ActivityIndicator, Linking as RNLinking, Modal, StyleSheet, Text, View } from "react-native";
import { Stack, useRouter, useSegments } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from "@expo-google-fonts/inter";
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
} from "@expo-google-fonts/jetbrains-mono";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "@/api/client";
import { AuthStoreProvider, useAuthStore } from "@/context/AuthStoreContext";
import { attachNotificationResponseListener } from "@/notifications/push";
import { colors, radii, spacing, typography } from "@/design/tokens";
import { ActionButton } from "@/design/components";

SplashScreen.preventAutoHideAsync().catch(() => {});

function AppNavigatorGate() {
  const { booting, session, remoteConfig, updateState, refreshRemoteConfig } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    const detach = attachNotificationResponseListener();
    return detach;
  }, []);

  useEffect(() => {
    if (booting) return;
    const segList = segments as string[];
    const inAuthGroup = segList[0] === "(auth)";
    const onCreateStore = inAuthGroup && segList[1] === "create-store";
    if (!session && !inAuthGroup) {
      router.replace("/(auth)/login");
    } else if (session && inAuthGroup && !onCreateStore) {
      router.replace("/(tabs)");
    }
  }, [booting, session, segments, router]);

  if (booting) {
    return (
      <View style={styles.splashLoading}>
        <ActivityIndicator size="large" color={colors.textPrimary} />
      </View>
    );
  }

  const maintenanceActive = Boolean(remoteConfig?.maintenanceMode?.enabled);

  return (
    <>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgCanvas } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="orders/[id]" />
        <Stack.Screen name="products/new" />
        <Stack.Screen name="products/[id]" />
        <Stack.Screen name="customers/[id]" />
        <Stack.Screen name="analytics" />
        <Stack.Screen name="categories" />
        <Stack.Screen name="marketing" />
        <Stack.Screen name="operations" />
        <Stack.Screen name="apps" />
        <Stack.Screen name="agent" />
        <Stack.Screen name="storefront" />
        <Stack.Screen name="settings" />
      </Stack>

      <Modal visible={maintenanceActive || updateState.isMandatory} transparent animationType="fade">
        <View style={styles.gateOverlay}>
          <View style={styles.gateCard}>
            <Text style={styles.gateTitle}>
              {maintenanceActive ? "Scheduled Maintenance" : "Update Required"}
            </Text>
            <Text style={styles.gateMessage}>
              {maintenanceActive
                ? remoteConfig?.maintenanceMode?.message ||
                  "Axes Hub is undergoing scheduled maintenance. Please check back shortly."
                : `A mandatory update (${remoteConfig?.latestVersionName}) is required to continue using Axes Hub.`}
            </Text>
            {remoteConfig?.releaseNotes ? (
              <Text style={styles.gateNotes}>{remoteConfig.releaseNotes}</Text>
            ) : null}
            <View style={{ marginTop: spacing.lg, gap: spacing.sm }}>
              {updateState.isMandatory && remoteConfig?.apkUrl ? (
                <ActionButton
                  label="Download Latest APK"
                  onPress={() => RNLinking.openURL(remoteConfig.apkUrl)}
                />
              ) : null}
              <ActionButton
                label="Retry"
                variant="secondary"
                onPress={() => {
                  refreshRemoteConfig();
                }}
              />
            </View>
          </View>
        </View>
      </Modal>
    </>
  );
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <SafeAreaProvider>
      <QueryClientProvider client={queryClient}>
        <AuthStoreProvider>
          <StatusBar style="dark" />
          <AppNavigatorGate />
        </AuthStoreProvider>
      </QueryClientProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashLoading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bgCanvas,
  },
  gateOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  gateCard: {
    width: "100%",
    maxWidth: 400,
    backgroundColor: colors.bgSurface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    padding: spacing.xl,
  },
  gateTitle: {
    fontFamily: typography.fontSansBold,
    fontSize: 18,
    color: colors.textPrimary,
    marginBottom: spacing.sm,
  },
  gateMessage: {
    fontFamily: typography.fontSansRegular,
    fontSize: 14,
    color: colors.textSecondary,
    lineHeight: 20,
  },
  gateNotes: {
    fontFamily: typography.fontMonoRegular,
    fontSize: 12,
    color: colors.textPrimary,
    backgroundColor: colors.bgSubtle,
    padding: spacing.md,
    borderRadius: radii.md,
    marginTop: spacing.md,
  },
});
