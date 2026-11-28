import React, { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { ExternalLink, Globe, Layout } from "lucide-react-native";
import { useAuthStore } from "@/context/AuthStoreContext";
import { ENV } from "@/config/env";
import { colors, spacing, typography } from "@/design/tokens";
import {
  ActionButton,
  AlertBanner,
  ScreenShell,
  SectionCard,
  StatusBadge,
} from "@/design/components";

export default function StorefrontScreen() {
  const router = useRouter();
  const { merchantData, isOffline } = useAuthStore();
  const [notice, setNotice] = useState<string | null>(null);

  const ctx = merchantData?.context;
  const liveUrl = ctx?.liveUrl || `https://${ENV.storeBaseDomain}`;

  return (
    <ScreenShell
      title="Online store"
      subtitle={ctx?.storeSlug || "Storefront"}
      onBack={() => router.back()}
      isOffline={isOffline}
    >
      {notice ? <AlertBanner tone="neutral" title={notice} /> : null}

      <SectionCard
        title={ctx?.storeName || "Storefront"}
        subtitle={liveUrl}
        rightAction={
          <StatusBadge
            label={ctx?.isPublished ? "Published" : "Draft"}
            tone={ctx?.isPublished ? "success" : "warning"}
          />
        }
      >
        <Text style={styles.desc}>
          Your storefront domain and mobile theme render automatically from your active Axes Hub catalog.
        </Text>
        <ActionButton
          label="Open Live Storefront"
          icon={<Globe size={15} color={colors.textOnPrimary} />}
          onPress={async () => {
            try {
              await WebBrowser.openBrowserAsync(liveUrl);
            } catch {
              setNotice("Unable to open storefront browser on this device.");
            }
          }}
        />
      </SectionCard>

      <SectionCard
        title="Visual Page Builder (AxesBuilder)"
        subtitle="Desktop-oriented layout & drag-and-drop block editor"
      >
        <AlertBanner
          tone="warning"
          title="Recommended on wide screens"
          message="Full drag-and-drop storefront page assembly in AxesBuilder requires a desktop or tablet viewport. You can still launch the web builder session below if needed."
        />
        <View style={styles.btnPair}>
          <ActionButton
            label="Launch Web Builder"
            variant="secondary"
            icon={<Layout size={15} color={colors.textPrimary} />}
            onPress={() => WebBrowser.openBrowserAsync(`${ENV.apiUrl}/dashboard/builder`)}
            style={styles.flex}
          />
          <ActionButton
            label="Theme Dashboard"
            variant="secondary"
            icon={<ExternalLink size={15} color={colors.textPrimary} />}
            onPress={() => WebBrowser.openBrowserAsync(`${ENV.apiUrl}/dashboard`)}
            style={styles.flex}
          />
        </View>
      </SectionCard>
    </ScreenShell>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  desc: {
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  btnPair: { flexDirection: "row", gap: spacing.sm },
});
