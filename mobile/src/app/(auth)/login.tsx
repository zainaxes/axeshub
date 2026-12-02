import React, { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import { Store, X } from "lucide-react-native";
import { supabase } from "@/api/supabase";
import { mobileApi } from "@/api/client";
import { ENV } from "@/config/env";
import { colors, radii, spacing, typography } from "@/design/tokens";
import { ActionButton, AlertBanner, FormField, SectionCard } from "@/design/components";

WebBrowser.maybeCompleteAuthSession();

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [oauthProvider, setOauthProvider] = useState<"google" | "github" | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [resetOpen, setResetOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState("");
  const [resetMasked, setResetMasked] = useState("");
  const [resetOtp, setResetOtp] = useState("");
  const [resetNewPw, setResetNewPw] = useState("");
  const [resetStep, setResetStep] = useState<"email" | "otp">("email");
  const [resetLoading, setResetLoading] = useState(false);
  const [resetStatus, setResetStatus] = useState<{ type: "success" | "critical"; text: string } | null>(
    null
  );

  const handleSignIn = async () => {
    setErrorMsg(null);
    const trimmed = email.trim().toLowerCase();
    if (!trimmed || !password) {
      setErrorMsg("Enter both email and password.");
      return;
    }
    setLoading(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmed,
        password,
      });
      if (error) {
        setErrorMsg(error.message || "Invalid email or password.");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to connect to authentication service.");
    } finally {
      setLoading(false);
    }
  };

  const handleOAuth = async (provider: "google" | "github") => {
    setErrorMsg(null);
    setOauthProvider(provider);
    try {
      const redirectTo = Linking.createURL("auth-callback");
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo,
          skipBrowserRedirect: true,
        },
      });
      if (error || !data?.url) {
        setErrorMsg(error?.message || `Could not start ${provider} sign in.`);
        return;
      }

      const res = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
      if (res.type !== "success" || !res.url) {
        return;
      }

      const parsed = new URL(res.url);
      const code = parsed.searchParams.get("code");
      if (code) {
        const { error: exchErr } = await supabase.auth.exchangeCodeForSession(code);
        if (exchErr) setErrorMsg(exchErr.message);
        return;
      }

      const hash = parsed.hash.replace(/^#/, "");
      const frag = new URLSearchParams(hash);
      const accessToken = frag.get("access_token");
      const refreshToken = frag.get("refresh_token");
      if (accessToken && refreshToken) {
        const { error: sessErr } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken,
        });
        if (sessErr) setErrorMsg(sessErr.message);
      } else {
        setErrorMsg("Authentication completed without a valid session token.");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "OAuth sign-in failed.");
    } finally {
      setOauthProvider(null);
    }
  };

  const handlePasswordReset = async () => {
    setResetStatus(null);
    const target = resetEmail.trim().toLowerCase();
    if (!target || !target.includes("@")) {
      setResetStatus({ type: "critical", text: "Enter a valid account email." });
      return;
    }
    setResetLoading(true);
    try {
      if (resetStep === "email") {
        const res = await mobileApi.otpAction({
          action: "send",
          purpose: "password_reset",
          email: target,
        });
        setResetMasked(res.maskedEmail || target);
        setResetStep("otp");
        setResetStatus({
          type: "success",
          text: `6-digit OTP sent to ${res.maskedEmail || target}.`,
        });
      } else {
        const { error: otpErr } = await supabase.auth.verifyOtp({
          email: target,
          token: resetOtp.trim(),
          type: "email",
        });
        if (otpErr) {
          setResetStatus({ type: "critical", text: otpErr.message });
          return;
        }
        const { error: pwErr } = await supabase.auth.updateUser({
          password: resetNewPw,
        });
        if (pwErr) {
          setResetStatus({ type: "critical", text: pwErr.message });
          return;
        }
        setResetStatus({
          type: "success",
          text: "Password updated! You can now sign in.",
        });
        setResetStep("email");
        setResetOtp("");
        setResetNewPw("");
      }
    } catch (err: any) {
      setResetStatus({ type: "critical", text: err?.message || "Failed requesting OTP." });
    } finally {
      setResetLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.brandHeader}>
            <View style={styles.logoTile}>
              <Image
                source={require("../../../assets/icon.png")}
                style={styles.logoImg}
                resizeMode="cover"
              />
            </View>
            <Text style={styles.brandName}>Axes Hub</Text>
            <Text style={styles.brandTag}>Merchant workspace</Text>
          </View>

          <SectionCard>
            <View style={styles.titleBlock}>
              <Text style={styles.heading}>Sign in to your store</Text>
              <Text style={styles.subheading}>
                Manage orders, products, fulfillment, and storefront operations.
              </Text>
            </View>

            {errorMsg ? <AlertBanner tone="critical" title="Sign in failed" message={errorMsg} /> : null}

            <FormField
              label="Email"
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              placeholder="merchant@store.com"
            />

            <View style={{ gap: 6 }}>
              <FormField
                label="Password"
                value={password}
                onChangeText={setPassword}
                isPassword
                autoCapitalize="none"
                placeholder="Enter your password"
              />
              <Pressable
                onPress={() => {
                  setResetEmail(email);
                  setResetStatus(null);
                  setResetOpen(true);
                }}
                style={styles.forgotWrap}
              >
                <Text style={styles.forgotLink}>Forgot password?</Text>
              </Pressable>
            </View>

            <ActionButton label="Sign In" onPress={handleSignIn} loading={loading} />

            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>OR CONTINUE WITH</Text>
              <View style={styles.orLine} />
            </View>

            <View style={styles.oauthRow}>
              <ActionButton
                label="Google"
                variant="secondary"
                loading={oauthProvider === "google"}
                disabled={oauthProvider !== null || loading}
                onPress={() => handleOAuth("google")}
                style={styles.flex}
              />
              <ActionButton
                label="GitHub"
                variant="secondary"
                loading={oauthProvider === "github"}
                disabled={oauthProvider !== null || loading}
                onPress={() => handleOAuth("github")}
                style={styles.flex}
              />
            </View>
          </SectionCard>

          <SectionCard>
            <View style={styles.createPrompt}>
              <Store size={20} color={colors.textPrimary} />
              <View style={styles.flex}>
                <Text style={styles.createTitle}>New merchant?</Text>
                <Text style={styles.createSub}>
                  Launch a storefront directly from your phone without a computer.
                </Text>
              </View>
            </View>
            <ActionButton
              label="Create a New Store"
              variant="secondary"
              onPress={() => router.push("/(auth)/create-store")}
            />
          </SectionCard>

          <Text style={styles.versionNote}>Axes Hub Mobile v{ENV.appVersion}</Text>
        </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={resetOpen} transparent animationType="fade" onRequestClose={() => setResetOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Reset password</Text>
              <Pressable onPress={() => setResetOpen(false)} hitSlop={8}>
                <X size={20} color={colors.textSecondary} />
              </Pressable>
            </View>
            <Text style={styles.modalSub}>
              {resetStep === "email"
                ? "Enter the email linked to your store to receive a 6-digit OTP."
                : `Enter the 6-digit OTP sent to ${resetMasked} and set a new password.`}
            </Text>
            {resetStatus ? (
              <View style={{ marginBottom: spacing.md }}>
                <AlertBanner tone={resetStatus.type} title={resetStatus.text} />
              </View>
            ) : null}
            {resetStep === "email" ? (
              <FormField
                label="Account Email"
                value={resetEmail}
                onChangeText={setResetEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                placeholder="merchant@store.com"
              />
            ) : (
              <>
                <FormField
                  label="6-Digit OTP Code"
                  value={resetOtp}
                  onChangeText={(t) => setResetOtp(t.replace(/\D/g, ""))}
                  keyboardType="number-pad"
                  maxLength={6}
                  placeholder="123456"
                />
                <FormField
                  label="New Password"
                  value={resetNewPw}
                  onChangeText={setResetNewPw}
                  secureTextEntry
                  placeholder="Min 8 characters"
                />
              </>
            )}
            <View style={styles.modalBtns}>
              <ActionButton
                label="Close"
                variant="secondary"
                onPress={() => {
                  setResetOpen(false);
                  setResetStep("email");
                }}
                style={styles.flex}
              />
              <ActionButton
                label={resetStep === "email" ? "Send 6-Digit OTP" : "Verify & Reset"}
                loading={resetLoading}
                onPress={handlePasswordReset}
                style={styles.flex}
              />
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: colors.bgCanvas },
  scroll: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  brandHeader: {
    alignItems: "center",
    paddingVertical: spacing.lg,
    gap: 6,
  },
  logoTile: {
    width: 56,
    height: 56,
    borderRadius: radii.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.borderDefault,
    backgroundColor: colors.actionPrimary,
  },
  logoImg: { width: "100%", height: "100%" },
  brandName: {
    fontFamily: typography.fontSansBold,
    fontSize: 22,
    color: colors.textPrimary,
    letterSpacing: -0.4,
    marginTop: 4,
  },
  brandTag: {
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  titleBlock: { gap: 4 },
  heading: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 18,
    color: colors.textPrimary,
  },
  subheading: {
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 18,
  },
  forgotWrap: { alignSelf: "flex-end", paddingVertical: 2 },
  forgotLink: {
    fontFamily: typography.fontSansMedium,
    fontSize: 12,
    color: colors.textSecondary,
    textDecorationLine: "underline",
  },
  orRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    marginVertical: 4,
  },
  orLine: { flex: 1, height: 1, backgroundColor: colors.borderDefault },
  orText: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 10,
    color: colors.textMuted,
    letterSpacing: 0.6,
  },
  oauthRow: { flexDirection: "row", gap: spacing.md },
  createPrompt: { flexDirection: "row", alignItems: "center", gap: spacing.md },
  createTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 14,
    color: colors.textPrimary,
  },
  createSub: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  versionNote: {
    fontFamily: typography.fontMonoRegular,
    fontSize: 11,
    color: colors.textMuted,
    textAlign: "center",
    marginTop: spacing.xs,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.45)",
    alignItems: "center",
    justifyContent: "center",
    padding: spacing.xl,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: colors.bgSurface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    padding: spacing.xl,
    gap: spacing.md,
  },
  modalHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  modalTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 16,
    color: colors.textPrimary,
  },
  modalSub: {
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textSecondary,
  },
  modalBtns: { flexDirection: "row", gap: spacing.md, marginTop: spacing.sm },
});
