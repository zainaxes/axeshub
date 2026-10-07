# FUNCTION LEDGER: DISCOUNTS MODULE (C6 Feature Module)
*Reference Screenshots: Screenshot (148).png, (149).png, (150).png, (151).png, (152).png*

---

## 1. Screen Overview
- **Route**: `/dashboard/discounts`
- **Subroutes**:
  - `/dashboard/discounts/new/amount-off-product`
  - `/dashboard/discounts/new/buy-x-get-y`
  - `/dashboard/discounts/new/amount-off-order`
  - `/dashboard/discounts/new/free-shipping`
- **Classification**: C6 (Feature Module) + C5 (Action) + C4 (Input/Filter/Search)
- **Primary Purpose**: Complete promotion & discount engine supporting automated and code-based discounts, cross-product eligibility, customer limits, scheduling, and checkout redemption.

---

## 2. Element Inventory & Interaction Contracts

### E01 — Top Action Bar & Create Discount Modal
- **Location**: Top right of `/dashboard/discounts`
- **Literal**: "Create discount" button, "Export" dropdown
- **Classification**: C5 (Action)
- **Behavior**: Clicking "Create discount" displays modal "Select discount type" with 4 options:
  1. Amount off products -> links to `/dashboard/discounts/new/amount-off-product`
  2. Buy X get Y -> links to `/dashboard/discounts/new/buy-x-get-y`
  3. Amount off order -> links to `/dashboard/discounts/new/amount-off-order`
  4. Free shipping -> links to `/dashboard/discounts/new/free-shipping`
- **Empty State**: Centered illustration of scissors cutting coupon with title "Manage discounts and promotions", CTA button "Create discount".

### E02 — Method Selector
- **Location**: Main card top of each discount form
- **Options**: `Discount code` (default) vs `Automatic discount`
- **Classification**: C4 (Input)
- **Behavior**:
  - `Discount code`: Displays code text input + "Generate random code" link. Code auto-capitalizes and strips whitespace.
  - `Automatic discount`: Displays title/name input (e.g., "Summer Sale 20% Off") that automatically applies at checkout when criteria are met.

### E03 — Discount Value & Target Rule
- **Location**: Second card
- **Inputs**:
  - Type: Percentage (`%`) or Fixed amount (`Rs` / minor units)
  - Applies to: Specific collections or Specific products (with search + browse picker dialog)
- **Buy X get Y specifics**:
  - Customer buys: Min quantity or Min purchase amount, Any items from (Products / Collections)
  - Customer gets: Quantity, Any items from (Products / Collections), Discount value (Percentage %, Amount off each, or Free), Max uses per order limit.

### E04 — Customer Eligibility
- **Location**: Third card
- **Options**: `All customers` (default), `Specific customer segments`, `Specific customers`

### E05 — Minimum Purchase Requirements
- **Location**: Fourth card
- **Options**:
  - (•) No minimum requirements
  - ( ) Minimum purchase amount (Rs)
  - ( ) Minimum quantity of items

### E06 — Maximum Discount Uses
- **Location**: Fifth card
- **Checkboxes**:
  - [ ] Limit number of times this discount can be used in total (input count)
  - [ ] Limit to one use per customer

### E07 — Combinations
- **Location**: Sixth card
- **Options**: Combine with:
  - Product discounts
  - Order discounts
  - Shipping discounts

### E08 — Active Dates / Schedule
- **Location**: Bottom card
- **Inputs**: Start date, Start time, Timezone (store context), optional End date and End time.

### E09 — Live Summary Sidebar Card
- **Location**: Right column
- **Displays**: Live calculated summary card reflecting:
  - Discount code / title
  - Type & target badge
  - Summary bullet points (Target audience, channels, purchase requirements, usage limits, combination status, active date)
  - Performance stats (when editing existing discount: Total redemptions, total sales generated)
