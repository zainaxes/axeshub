export const colors = {
  bgCanvas: "#F1F1F1",
  bgSurface: "#FFFFFF",
  bgSubtle: "#FAFAFA",
  bgSurfaceHover: "#F5F5F5",
  bgSurfaceActive: "#EEEEEE",

  borderDefault: "#E5E5E5",
  borderSubdued: "#F0F0F0",
  borderStrong: "#1A1A1A",

  textPrimary: "#1A1A1A",
  textSecondary: "#616161",
  textMuted: "#737373",
  textDisabled: "#A3A3A3",
  textOnPrimary: "#FFFFFF",

  actionPrimary: "#1A1A1A",
  actionPrimaryPressed: "#000000",
  actionSecondary: "#FFFFFF",
  actionDestructive: "#B91C1C",
  actionDestructiveBg: "#FEE2E2",

  statusSuccessBg: "#DCFCE7",
  statusSuccessText: "#166534",
  statusWarningBg: "#FEF3C7",
  statusWarningText: "#92400E",
  statusCriticalBg: "#FEE2E2",
  statusCriticalText: "#991B1B",
  statusInfoBg: "#F3F4F6",
  statusInfoText: "#1F2937",
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
} as const;

export const radii = {
  sm: 6,
  md: 8,
  lg: 10,
  pill: 999,
} as const;

export const typography = {
  fontSansRegular: "Inter_400Regular",
  fontSansMedium: "Inter_500Medium",
  fontSansSemiBold: "Inter_600SemiBold",
  fontSansBold: "Inter_700Bold",
  fontMonoRegular: "JetBrainsMono_400Regular",
  fontMonoMedium: "JetBrainsMono_500Medium",
} as const;
