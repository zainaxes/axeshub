import React from "react";
import { Stack } from "expo-router";
import { colors } from "@/design/tokens";

export default function AuthLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bgCanvas } }}>
      <Stack.Screen name="login" />
      <Stack.Screen name="create-store" />
    </Stack>
  );
}
