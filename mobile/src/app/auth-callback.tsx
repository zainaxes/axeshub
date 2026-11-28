import React, { useEffect } from "react";
import { ActivityIndicator, View } from "react-native";
import { useRouter } from "expo-router";
import { useAuthStore } from "@/context/AuthStoreContext";
import { colors } from "@/design/tokens";

export default function AuthCallbackFallback() {
  const { session, booting } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (booting) return;
    router.replace(session ? "/(tabs)" : "/(auth)/login");
  }, [booting, session, router]);

  return (
    <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.bgCanvas }}>
      <ActivityIndicator size="large" color={colors.textPrimary} />
    </View>
  );
}
