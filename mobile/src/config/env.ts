export type AppEnvironment = "development" | "preview" | "production";

const appEnv = (process.env.EXPO_PUBLIC_APP_ENV as AppEnvironment) || (__DEV__ ? "development" : "production");

const PRODUCTION_API_URL = "https://axeshub.zainaxes.com";

export const ENV = {
  appEnv,
  apiUrl: (
    process.env.EXPO_PUBLIC_API_URL ||
    (appEnv === "development" && process.env.EXPO_PUBLIC_DEV_API_URL
      ? process.env.EXPO_PUBLIC_DEV_API_URL
      : PRODUCTION_API_URL)
  ).replace(/\/$/, ""),
  supabaseUrl:
    process.env.EXPO_PUBLIC_SUPABASE_URL || "https://qdfresnjlausbeqsjyez.supabase.co",
  supabaseAnonKey:
    process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || "sb_publishable_X4wMZ-S1Tq8Z4A9tM6FZTQ_-eXGXoJD",
  storeBaseDomain: process.env.EXPO_PUBLIC_STORE_BASE_DOMAIN || "zainaxes.com",
  appVersion: "2.0.0",
  androidVersionCode: 12,
  packageId: "com.zainaxes.axeshub",
} as const;
