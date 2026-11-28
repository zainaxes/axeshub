import React from "react";
import { Redirect } from "expo-router";
import { useAuthStore } from "@/context/AuthStoreContext";

export default function IndexRedirect() {
  const { session, booting } = useAuthStore();
  if (booting) return null;
  return <Redirect href={session ? "/(tabs)" : "/(auth)/login"} />;
}
