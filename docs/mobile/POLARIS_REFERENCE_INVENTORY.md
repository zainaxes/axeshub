# Polaris Reference Inventory & React Native Mapping

## Design Sources Inspected
- Axes Hub existing `POLARIS_STANDARD.md` and `src/components/shopify-core-upgrade/tokens.css`
- Shopify Polaris 2.0 public documentation & licensing checks (`Inter` SIL OFL 1.1; `@shopify/polaris-icons` restricted to Shopify apps -> replaced cleanly with `lucide-react-native` ISC license)

## Design Tokens Adopted for Axes Hub Mobile
- **Surfaces:** Canvas `#F1F1F1` / `#FAFAFA`, Primary Card `#FFFFFF`, Subdued `#F5F5F5`, Active `#EEEEEE`
- **Text:** Primary `#1A1A1A` / `#000000`, Secondary `#737373`, Disabled `#A3A3A3`, On-Primary `#FFFFFF`
- **Borders:** Default `#E5E5E5`, Subdued `#F0F0F0`, Focus `#000000` (1px crisp hairlines, zero nested cards, zero drop-shadow bloat)
- **Status Badges (only color permitted):**
  - Success: bg `#DCFCE7`, text `#166534`
  - Attention/Warning: bg `#FEF3C7`, text `#92400E`
  - Critical: bg `#FEE2E2`, text `#991B1B`
  - Info/Neutral: bg `#F3F4F6`, text `#1F2937`
- **Typography:** `Inter` (`@expo-google-fonts/inter`, SIL OFL 1.1) + `JetBrains Mono` (`@expo-google-fonts/jetbrains-mono`, SIL OFL 1.1) for SKUs, order codes, and tabular financial figures (`fontVariant: ['tabular-nums']`).
- **Spacing & Radii:** Base 4px scale (`4, 8, 12, 16, 20, 24, 32`), Card padding `16–20px`, Button height `44px` (min `44dp` touch target), Radius `8px` buttons/inputs, `10px` cards, `6px` badges.

## Polaris -> React Native Component Translation
| Polaris Concept | Axes Hub Mobile Component (`mobile/src/design/`) |
|---|---|
| `Page` + `Header` | `ScreenShell` (SafeAreaView + crisp header + back/actions + offline banner) |
| `Card` + `Section` | `SectionCard` + `DividerRow` (flat 1px `#E5E5E5` bordered white surface, no nested cards) |
| `Button` (Primary / Secondary / Destructive) | `ActionButton` (44dp+ min height, loading spinner, haptic/opacity feedback) |
| `TextField` / `Select` | `FormField` (label, input, helper/error message, accessible `accessibilityLabel`) |
| `Badge` | `StatusBadge` (semantic status pills with text + tone) |
| `Banner` | `AlertBanner` (info / warning / critical inline notices with retry action) |
| `ResourceList` / `IndexTable` | `ResourceRow` + `FlashList`/`FlatList` virtualized rows with pull-to-refresh |
| `IndexFilters` | `FilterChipBar` + `FilterSheet` modal |
| `EmptyState` / `Skeleton` / `Modal` / `Toast` | `EmptyState`, `LoadingSkeleton`, `ConfirmModal`, `ToastHost` |
