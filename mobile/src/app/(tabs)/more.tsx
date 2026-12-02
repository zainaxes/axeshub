import React from "react";
import { Linking as RNLinking } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
  BarChart3,
  ExternalLink,
  FolderOpen,
  Globe,
  Grid,
  Megaphone,
  Settings,
  ShieldCheck,
  Sparkles,
  Store,
} from "lucide-react-native";
import { useAuthStore } from "@/context/AuthStoreContext";
import { ENV } from "@/config/env";
import { colors } from "@/design/tokens";
import { DividerRow, ScreenShell, SectionCard } from "@/design/components";

export default function MoreScreen() {
  const router = useRouter();
  const { session, merchantData, isOffline, isFeatureDisabled, remoteConfig } = useAuthStore();
  const isClairOwner =
    session?.user?.email?.toLowerCase() === "info.zainaxes@gmail.com";

  const customNav = remoteConfig?.customNavItems || [];

  return (
    <ScreenShell
      title="More"
      subtitle={merchantData?.context.storeName || "Merchant workspace"}
      isOffline={isOffline}
    >
      <SectionCard title="Commerce & growth" noPadding>
        {!isFeatureDisabled("analytics") ? (
          <DividerRow
            title="Analytics & reports"
            subtitle="Gross/net sales, AOV, daily revenue, top products"
            leftSlot={<BarChart3 size={18} color={colors.textPrimary} />}
            onPress={() => router.push("/analytics")}
          />
        ) : null}
        {!isFeatureDisabled("categories") ? (
          <DividerRow
            title="Collections"
            subtitle="Organize catalog categories"
            leftSlot={<FolderOpen size={18} color={colors.textPrimary} />}
            onPress={() => router.push("/categories")}
          />
        ) : null}
        {!isFeatureDisabled("marketing") ? (
          <DividerRow
            title="Marketing & coupons"
            subtitle="Promo codes, discounts, abandoned checkouts"
            leftSlot={<Megaphone size={18} color={colors.textPrimary} />}
            onPress={() => router.push("/marketing")}
            showBorder={false}
          />
        ) : null}
      </SectionCard>

      <SectionCard title="Operations & channels" noPadding>
        {!isFeatureDisabled("operations") ? (
          <DividerRow
            title="Returns, reviews, support & POS"
            subtitle="Approve RMAs, moderate reviews, open/close cash register"
            leftSlot={<ShieldCheck size={18} color={colors.textPrimary} />}
            onPress={() => router.push("/operations")}
          />
        ) : null}
        {!isFeatureDisabled("storefront") ? (
          <DividerRow
            title="Online store & visual builder"
            subtitle="Live storefront preview and web theme editor"
            leftSlot={<Globe size={18} color={colors.textPrimary} />}
            onPress={() => router.push("/storefront")}
          />
        ) : null}
        {!isFeatureDisabled("apps") ? (
          <DividerRow
            title="App Market"
            subtitle="Browse and install merchant extensions"
            leftSlot={<Grid size={18} color={colors.textPrimary} />}
            onPress={() => router.push("/apps")}
          />
        ) : null}
        {!isFeatureDisabled("agent") ? (
          <DividerRow
            title={isClairOwner ? "Clair (Personal AI)" : "Axes Agent AI"}
            subtitle={
              isClairOwner
                ? "Private AI co-founder with voice & full access"
                : "Store intelligence & task assistant"
            }
            leftSlot={<Sparkles size={18} color={colors.textPrimary} />}
            onPress={() => router.push(isClairOwner ? "/clair" : "/agent")}
            showBorder={false}
          />
        ) : null}
      </SectionCard>

      {customNav.length > 0 ? (
        <SectionCard title="Custom workspace links" noPadding>
          {customNav.map((item, idx) => (
            <DividerRow
              key={`${item.href}-${idx}`}
              title={item.label}
              subtitle={item.section}
              leftSlot={<ExternalLink size={18} color={colors.textPrimary} />}
              onPress={() => {
                const target = item.href.startsWith("http")
                  ? item.href
                  : `${ENV.apiUrl}${item.href.startsWith("/") ? item.href : `/${item.href}`}`;
                if (item.external) RNLinking.openURL(target);
                else WebBrowser.openBrowserAsync(target);
              }}
              showBorder={idx < customNav.length - 1}
            />
          ))}
        </SectionCard>
      ) : null}

      <SectionCard title="Account & workspace" noPadding>
        <DividerRow
          title="Store settings & security"
          subtitle="Shipping rates, COD, staff roles, backups, updates"
          leftSlot={<Settings size={18} color={colors.textPrimary} />}
          onPress={() => router.push("/settings")}
        />
        <DividerRow
          title="Create new store"
          subtitle="Provision another storefront from mobile"
          leftSlot={<Store size={18} color={colors.textPrimary} />}
          onPress={() => router.push("/(auth)/create-store")}
          showBorder={false}
        />
      </SectionCard>
    </ScreenShell>
  );
}
