import React, { useState } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  type ViewStyle,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ChevronRight,
  Eye,
  EyeOff,
  Info,
  WifiOff,
  X,
} from "lucide-react-native";
import { colors, radii, spacing, typography } from "./tokens";

export interface ScreenShellProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  rightSlot?: React.ReactNode;
  children: React.ReactNode;
  scrollable?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  isOffline?: boolean;
  offlineLabel?: string;
  footer?: React.ReactNode;
  contentStyle?: ViewStyle;
}

export function ScreenShell({
  title,
  subtitle,
  onBack,
  rightSlot,
  children,
  scrollable = true,
  refreshing = false,
  onRefresh,
  isOffline = false,
  offlineLabel,
  footer,
  contentStyle,
}: ScreenShellProps) {
  const inner = scrollable ? (
    <ScrollView
      style={styles.flex}
      contentContainerStyle={[styles.scrollContent, contentStyle]}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.textPrimary}
            colors={[colors.textPrimary]}
          />
        ) : undefined
      }
    >
      {children}
    </ScrollView>
  ) : (
    <View style={[styles.flex, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "left", "right"]}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {onBack ? (
            <Pressable
              onPress={onBack}
              accessibilityRole="button"
              accessibilityLabel="Back"
              style={({ pressed }) => [styles.iconBtn, pressed && styles.pressedSubtle]}
              hitSlop={8}
            >
              <ArrowLeft size={20} color={colors.textPrimary} strokeWidth={2} />
            </Pressable>
          ) : null}
          <View style={styles.headerTitles}>
            <Text numberOfLines={1} style={styles.headerTitle}>
              {title}
            </Text>
            {subtitle ? (
              <Text numberOfLines={1} style={styles.headerSubtitle}>
                {subtitle}
              </Text>
            ) : null}
          </View>
        </View>
        {rightSlot ? <View style={styles.headerRight}>{rightSlot}</View> : null}
      </View>

      {isOffline ? (
        <View style={styles.offlineBar}>
          <WifiOff size={14} color={colors.statusWarningText} />
          <Text style={styles.offlineText}>
            {offlineLabel || "Offline mode · Showing last synced data"}
          </Text>
        </View>
      ) : null}

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {inner}
        {footer ? <View style={styles.footerBar}>{footer}</View> : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

export interface SectionCardProps {
  title?: string;
  subtitle?: string;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
  noPadding?: boolean;
  style?: ViewStyle;
}

export function SectionCard({
  title,
  subtitle,
  rightAction,
  children,
  noPadding = false,
  style,
}: SectionCardProps) {
  return (
    <View style={[styles.card, noPadding && styles.cardNoPad, style]}>
      {title || rightAction ? (
        <View style={[styles.cardHeader, noPadding && styles.cardHeaderPadded]}>
          <View style={styles.flex}>
            {title ? <Text style={styles.cardTitle}>{title}</Text> : null}
            {subtitle ? <Text style={styles.cardSubtitle}>{subtitle}</Text> : null}
          </View>
          {rightAction}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function MetricCard({
  label,
  value,
  hint,
  onPress,
}: {
  label: string;
  value: string;
  hint?: string;
  onPress?: () => void;
}) {
  const Wrapper: React.ComponentType<any> = onPress ? Pressable : View;
  return (
    <Wrapper
      onPress={onPress}
      style={({ pressed }: { pressed?: boolean }) => [
        styles.metricCard,
        pressed && styles.pressedSubtle,
      ]}
    >
      <Text numberOfLines={1} style={styles.metricLabel}>
        {label}
      </Text>
      <Text numberOfLines={1} style={styles.metricValue}>
        {value}
      </Text>
      {hint ? (
        <Text numberOfLines={1} style={styles.metricHint}>
          {hint}
        </Text>
      ) : null}
    </Wrapper>
  );
}

export function DividerRow({
  title,
  subtitle,
  rightText,
  leftSlot,
  rightSlot,
  onPress,
  showBorder = true,
  destructive = false,
}: {
  title: string;
  subtitle?: string;
  rightText?: string;
  leftSlot?: React.ReactNode;
  rightSlot?: React.ReactNode;
  onPress?: () => void;
  showBorder?: boolean;
  destructive?: boolean;
}) {
  const content = (
    <>
      {leftSlot ? <View style={styles.rowLeft}>{leftSlot}</View> : null}
      <View style={styles.rowMain}>
        <Text
          numberOfLines={1}
          style={[styles.rowTitle, destructive && { color: colors.actionDestructive }]}
        >
          {title}
        </Text>
        {subtitle ? (
          <Text numberOfLines={2} style={styles.rowSubtitle}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      {rightText ? (
        <Text numberOfLines={1} style={styles.rowRightText}>
          {rightText}
        </Text>
      ) : null}
      {rightSlot}
      {onPress && !rightSlot ? (
        <ChevronRight size={18} color={colors.textMuted} strokeWidth={1.75} />
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.dividerRow,
          showBorder && styles.rowBorder,
          pressed && styles.pressedSubtle,
        ]}
      >
        {content}
      </Pressable>
    );
  }

  return <View style={[styles.dividerRow, showBorder && styles.rowBorder]}>{content}</View>;
}

export type ButtonVariant = "primary" | "secondary" | "destructive" | "ghost";

export function ActionButton({
  label,
  onPress,
  variant = "primary",
  loading = false,
  disabled = false,
  icon,
  compact = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  compact?: boolean;
  style?: ViewStyle;
}) {
  const isDisabled = disabled || loading;
  const textColor =
    variant === "primary" || variant === "destructive"
      ? colors.textOnPrimary
      : colors.textPrimary;

  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btnBase,
        compact && styles.btnCompact,
        variant === "primary" && styles.btnPrimary,
        variant === "secondary" && styles.btnSecondary,
        variant === "destructive" && styles.btnDestructive,
        variant === "ghost" && styles.btnGhost,
        pressed && !isDisabled && { opacity: 0.85 },
        isDisabled && styles.btnDisabled,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={textColor} />
      ) : (
        <>
          {icon ? <View style={styles.btnIcon}>{icon}</View> : null}
          <Text numberOfLines={1} style={[styles.btnText, { color: textColor }]}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

export interface FormFieldProps extends TextInputProps {
  label: string;
  error?: string;
  helper?: string;
  suffix?: string;
  monospace?: boolean;
  isPassword?: boolean;
}

export function FormField({
  label,
  error,
  helper,
  suffix,
  monospace = false,
  isPassword = false,
  style,
  ...inputProps
}: FormFieldProps) {
  const [hidden, setHidden] = useState(isPassword);
  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View
        style={[
          styles.inputContainer,
          Boolean(error) && styles.inputErrorBorder,
          inputProps.editable === false && styles.inputDisabledBg,
        ]}
      >
        <TextInput
          placeholderTextColor={colors.textMuted}
          secureTextEntry={isPassword ? hidden : inputProps.secureTextEntry}
          style={[
            styles.input,
            monospace && { fontFamily: typography.fontMonoRegular },
            inputProps.multiline && styles.inputMultiline,
            style,
          ]}
          {...inputProps}
        />
        {suffix ? (
          <View style={styles.suffixBox}>
            <Text style={styles.suffixText}>{suffix}</Text>
          </View>
        ) : null}
        {isPassword ? (
          <Pressable
            onPress={() => setHidden((v) => !v)}
            style={styles.eyeBtn}
            hitSlop={8}
            accessibilityLabel={hidden ? "Show password" : "Hide password"}
          >
            {hidden ? (
              <Eye size={18} color={colors.textMuted} />
            ) : (
              <EyeOff size={18} color={colors.textMuted} />
            )}
          </Pressable>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
      {!error && helper ? <Text style={styles.helperText}>{helper}</Text> : null}
    </View>
  );
}

export type BadgeTone = "success" | "warning" | "critical" | "neutral";

const TONE_STYLES: Record<BadgeTone, { bg: string; fg: string }> = {
  success: { bg: colors.statusSuccessBg, fg: colors.statusSuccessText },
  warning: { bg: colors.statusWarningBg, fg: colors.statusWarningText },
  critical: { bg: colors.statusCriticalBg, fg: colors.statusCriticalText },
  neutral: { bg: colors.statusInfoBg, fg: colors.statusInfoText },
};

export function toneForOrderStatus(status?: string | null): BadgeTone {
  const s = (status || "").toLowerCase();
  if (["delivered", "paid", "fulfilled", "published", "approved", "active", "open", "resolved"].includes(s)) {
    return "success";
  }
  if (["shipped", "processing", "pending", "unfulfilled", "requested", "draft"].includes(s)) {
    return "warning";
  }
  if (["cancelled", "refunded", "failed", "rejected", "out_of_stock", "closed"].includes(s)) {
    return "critical";
  }
  return "neutral";
}

export function StatusBadge({ label, tone }: { label: string; tone?: BadgeTone }) {
  const palette = TONE_STYLES[tone || toneForOrderStatus(label)];
  return (
    <View style={[styles.badge, { backgroundColor: palette.bg }]}>
      <Text numberOfLines={1} style={[styles.badgeText, { color: palette.fg }]}>
        {label.replace(/_/g, " ")}
      </Text>
    </View>
  );
}

export function AlertBanner({
  tone = "neutral",
  title,
  message,
  actionLabel,
  onAction,
}: {
  tone?: BadgeTone;
  title: string;
  message?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const palette = TONE_STYLES[tone];
  const IconComp =
    tone === "success"
      ? CheckCircle2
      : tone === "warning"
        ? AlertTriangle
        : tone === "critical"
          ? AlertCircle
          : Info;

  return (
    <View style={[styles.banner, { backgroundColor: palette.bg }]}>
      <IconComp size={18} color={palette.fg} style={{ marginTop: 1 }} />
      <View style={styles.flex}>
        <Text style={[styles.bannerTitle, { color: palette.fg }]}>{title}</Text>
        {message ? <Text style={[styles.bannerMsg, { color: palette.fg }]}>{message}</Text> : null}
        {actionLabel && onAction ? (
          <Pressable onPress={onAction} style={{ marginTop: 6 }}>
            <Text style={[styles.bannerAction, { color: palette.fg }]}>{actionLabel}</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

export function FilterChipBar({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[];
  value: string;
  onChange: (val: string) => void;
}) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.chipRow}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            style={[styles.chip, active && styles.chipActive]}
          >
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function EmptyState({
  icon,
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  icon?: React.ReactNode;
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.emptyWrap}>
      {icon ? <View style={styles.emptyIcon}>{icon}</View> : null}
      <Text style={styles.emptyTitle}>{title}</Text>
      {subtitle ? <Text style={styles.emptySubtitle}>{subtitle}</Text> : null}
      {actionLabel && onAction ? (
        <ActionButton label={actionLabel} onPress={onAction} variant="secondary" compact style={{ marginTop: 14 }} />
      ) : null}
    </View>
  );
}

export function SkeletonBlock({ height = 64 }: { height?: number }) {
  return <View style={[styles.skeleton, { height }]} />;
}

export function ConfirmModal({
  visible,
  title,
  message,
  confirmLabel = "Confirm",
  destructive = false,
  loading = false,
  requiredPhrase,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  requiredPhrase?: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const [typed, setTyped] = useState("");
  const canSubmit = requiredPhrase ? typed.trim().toUpperCase() === requiredPhrase.toUpperCase() : true;

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <View style={styles.modalTop}>
            <Text style={styles.modalTitle}>{title}</Text>
            <Pressable onPress={onCancel} hitSlop={8}>
              <X size={20} color={colors.textSecondary} />
            </Pressable>
          </View>
          <Text style={styles.modalMessage}>{message}</Text>
          {requiredPhrase ? (
            <View style={{ marginTop: 12 }}>
              <FormField
                label={`Type "${requiredPhrase}" to confirm`}
                value={typed}
                onChangeText={setTyped}
                autoCapitalize="characters"
                placeholder={requiredPhrase}
              />
            </View>
          ) : null}
          <View style={styles.modalActions}>
            <ActionButton label="Cancel" variant="secondary" onPress={onCancel} style={styles.flex} />
            <ActionButton
              label={confirmLabel}
              variant={destructive ? "destructive" : "primary"}
              disabled={!canSubmit}
              loading={loading}
              onPress={onConfirm}
              style={styles.flex}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: colors.bgCanvas },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.bgSurface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
    gap: spacing.md,
  },
  headerLeft: { flex: 1, flexDirection: "row", alignItems: "center", gap: spacing.sm },
  headerTitles: { flex: 1 },
  headerTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 18,
    color: colors.textPrimary,
    letterSpacing: -0.2,
  },
  headerSubtitle: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 1,
  },
  headerRight: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.md,
    alignItems: "center",
    justifyContent: "center",
  },
  offlineBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: colors.statusWarningBg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderDefault,
  },
  offlineText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 12,
    color: colors.statusWarningText,
  },
  scrollContent: {
    padding: spacing.lg,
    gap: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  footerBar: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.bgSurface,
    borderTopWidth: 1,
    borderTopColor: colors.borderDefault,
  },
  card: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  cardNoPad: { padding: 0, gap: 0 },
  cardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: spacing.md,
  },
  cardHeaderPadded: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
  },
  cardTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 15,
    color: colors.textPrimary,
  },
  cardSubtitle: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textSecondary,
    marginTop: 2,
  },
  metricCard: {
    flex: 1,
    minWidth: "46%",
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 4,
  },
  metricLabel: {
    fontFamily: typography.fontSansMedium,
    fontSize: 11,
    color: colors.textSecondary,
    textTransform: "uppercase",
    letterSpacing: 0.4,
  },
  metricValue: {
    fontFamily: typography.fontMonoMedium,
    fontSize: 18,
    color: colors.textPrimary,
  },
  metricHint: {
    fontFamily: typography.fontSansRegular,
    fontSize: 11,
    color: colors.textMuted,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
    paddingVertical: 13,
    minHeight: 52,
    gap: spacing.md,
  },
  rowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubdued,
  },
  rowLeft: { alignItems: "center", justifyContent: "center" },
  rowMain: { flex: 1, gap: 2 },
  rowTitle: {
    fontFamily: typography.fontSansMedium,
    fontSize: 14,
    color: colors.textPrimary,
  },
  rowSubtitle: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  rowRightText: {
    fontFamily: typography.fontMonoMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },
  pressedSubtle: { backgroundColor: colors.bgSurfaceHover },
  btnBase: {
    height: 46,
    borderRadius: radii.md,
    paddingHorizontal: spacing.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: spacing.sm,
  },
  btnCompact: { height: 36, paddingHorizontal: spacing.md },
  btnPrimary: { backgroundColor: colors.actionPrimary },
  btnSecondary: {
    backgroundColor: colors.actionSecondary,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  btnDestructive: { backgroundColor: colors.actionDestructive },
  btnGhost: { backgroundColor: "transparent" },
  btnDisabled: { opacity: 0.45 },
  btnIcon: { alignItems: "center", justifyContent: "center" },
  btnText: { fontFamily: typography.fontSansSemiBold, fontSize: 14 },
  fieldWrap: { gap: 6 },
  fieldLabel: {
    fontFamily: typography.fontSansMedium,
    fontSize: 13,
    color: colors.textPrimary,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.md,
    minHeight: 46,
    overflow: "hidden",
  },
  inputErrorBorder: { borderColor: colors.actionDestructive },
  inputDisabledBg: { backgroundColor: colors.bgSubtle },
  input: {
    flex: 1,
    fontFamily: typography.fontSansRegular,
    fontSize: 14,
    color: colors.textPrimary,
    paddingHorizontal: spacing.md,
    paddingVertical: 11,
  },
  inputMultiline: { minHeight: 88, textAlignVertical: "top" },
  suffixBox: {
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    backgroundColor: colors.bgSubtle,
    borderLeftWidth: 1,
    borderLeftColor: colors.borderDefault,
  },
  suffixText: {
    fontFamily: typography.fontMonoRegular,
    fontSize: 12,
    color: colors.textSecondary,
  },
  eyeBtn: { paddingHorizontal: spacing.md, paddingVertical: 12 },
  errorText: {
    fontFamily: typography.fontSansMedium,
    fontSize: 12,
    color: colors.statusCriticalText,
  },
  helperText: {
    fontFamily: typography.fontSansRegular,
    fontSize: 12,
    color: colors.textMuted,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.sm,
    alignSelf: "flex-start",
  },
  badgeText: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 11,
    textTransform: "capitalize",
  },
  banner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: spacing.md,
    borderRadius: radii.md,
  },
  bannerTitle: { fontFamily: typography.fontSansSemiBold, fontSize: 13 },
  bannerMsg: { fontFamily: typography.fontSansRegular, fontSize: 12, marginTop: 2 },
  bannerAction: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 12,
    textDecorationLine: "underline",
  },
  chipRow: { gap: spacing.sm, paddingVertical: 2 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.pill,
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  chipActive: {
    backgroundColor: colors.actionPrimary,
    borderColor: colors.actionPrimary,
  },
  chipText: { fontFamily: typography.fontSansMedium, fontSize: 13, color: colors.textSecondary },
  chipTextActive: { color: colors.textOnPrimary },
  emptyWrap: {
    backgroundColor: colors.bgSurface,
    borderWidth: 1,
    borderColor: colors.borderDefault,
    borderRadius: radii.lg,
    padding: spacing.xxl,
    alignItems: "center",
    justifyContent: "center",
  },
  emptyIcon: { marginBottom: spacing.md },
  emptyTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 15,
    color: colors.textPrimary,
    textAlign: "center",
  },
  emptySubtitle: {
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textSecondary,
    textAlign: "center",
    marginTop: 4,
  },
  skeleton: {
    backgroundColor: colors.borderSubdued,
    borderRadius: radii.lg,
    width: "100%",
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
    padding: spacing.xl,
    borderWidth: 1,
    borderColor: colors.borderDefault,
  },
  modalTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: spacing.sm,
  },
  modalTitle: {
    fontFamily: typography.fontSansSemiBold,
    fontSize: 16,
    color: colors.textPrimary,
    flex: 1,
  },
  modalMessage: {
    fontFamily: typography.fontSansRegular,
    fontSize: 13,
    color: colors.textSecondary,
    lineHeight: 19,
  },
  modalActions: { flexDirection: "row", gap: spacing.md, marginTop: spacing.lg },
});
