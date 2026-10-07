# FUNCTION LEDGER: POINT OF SALE (POS) CHANNEL (C6 Feature Module)
*Reference Screenshots: Screenshot (156).png, (157).png, (158).png, (159).png, (160).png*

---

## 1. Screen Overview
- **Routes**:
  - `/dashboard/pos` (Channel Overview)
  - `/dashboard/pos/register-sessions` (Cash Tracking & Sessions)
  - `/dashboard/pos/devices` (Hardware & Terminal Pairing)
  - `/dashboard/pos/settings` (POS Configuration)
  - `/dashboard/pos/settings/cash-management` (Cash Drawer Controls)
- **Classification**: C6 (Feature Module) + C3 (Data Display) + C5 (Action)

---

## 2. Element Inventory & Interaction Contracts

### E01 — POS Channel Overview (`/dashboard/pos`)
- **Banner**: "Sign in and start selling with POS / Scan QR code to download app" with interactive QR generator linking to mobile APK / web POS.
- **Top Actions**: "Manage locations", "Manage staff", "..." menu.
- **POS Analytics Card**: Last 30 days date picker filter, Gross sales (PKR), Orders count, Discounts total, Returns total.
- **Quick Navigation**: Links to Register sessions, Devices, Settings.

### E02 — Register Sessions (`/dashboard/pos/register-sessions`)
- **Filters**: Date filter (Today, Last 7 days, Custom), Location dropdown ("All locations").
- **Metric Cards Row**:
  - Sessions opened count
  - Sessions closed count
  - Cash at open (Rs)
  - Cash activity (Rs)
  - Cash at close (Rs)
  - Discrepancies (Rs)
- **Status Tabs**: All, Open, Closed.
- **Table / List**: Session ID, Register name, Opened by staff, Opened at, Cash at open, Current cash, Status, Action ("Close session" or "View ledger").
- **Empty State**: Search illustration with "No sessions found / Try changing the filters or date range".

### E03 — Devices Management (`/dashboard/pos/devices`)
- **Header**: "Devices"
- **Empty State**: Graphic of POS terminal & tablet, copy: "Manage POS devices / Devices appear here when they're registered to your store and running Shopify POS 11.9 or later."
- **Action**: "Add device" or "Pair via One-Time Passcode (OTP)".

### E04 — POS Settings & Cash Management (`/dashboard/pos/settings`)
- **General**: Retail staff (Manage), Locations (Manage), Language, POS Pro subscription.
- **Customization**: POS app layout, Customer display, Printed receipts.
- **Register**: Cash management -> links to `/dashboard/pos/settings/cash-management`.
- **Cash Management Page**: "Reason codes" toggle switch: "Require reasons for cash additions, removals, and drawer openings. Applies to all locations". Persists setting to store POS config.
