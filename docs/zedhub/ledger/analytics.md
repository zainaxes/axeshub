# FUNCTION LEDGER: ANALYTICS & INSIGHTS (C6 Feature Module + C3 Data Display)
*Reference Screenshots: Screenshot 2026-10-07 083651.png, Screenshot (153).png*
*Reference Animation: analysis screen chart animation.json*

---

## 1. Screen Overview
- **Route**: `/dashboard/analytics`
- **Classification**: C6 (Feature Module) + C3 (Data Display) + C4 (Filters)

---

## 2. Element Inventory & Interaction Contracts

### E01 — Top Control Bar
- **Title**: `Analytics` with Bar Chart Icon + "Last refreshed: [Time]"
- **Actions**: "Try targets" dropdown, "New exploration" button, Context `...` menu
- **Filters**:
  - Date Range Dropdown: `Today`, `Yesterday`, `Last 7 days`, `Last 30 days`, `Last 90 days`
  - Comparison Date Dropdown: `Previous period`, `Previous year`, or explicit comparison date (e.g., `Oct 6, 2026`)
  - Currency Indicator: `PKR Rs` (scoped from store settings)

### E02 — Metric KPI Cards Row
1. **Gross sales**: Currency total + comparison delta indicator (%)
2. **Returning customer rate**: Percentage (%) + comparison delta
3. **Orders fulfilled**: Count of completed orders + sparkline
4. **Orders**: Total non-cancelled orders count + sparkline

### E03 — Total Sales Over Time Comparison Chart
- **Visual**: Two comparison series (Current period vs Previous period line)
- **Animation**: Embeds Lottie animation from `analysis screen chart animation.json` for live loading / chart rendering.
- **Hover/Tooltip**: Crosshair tooltip displaying exact hourly or daily breakdown for both dates.

### E04 — Total Sales Breakdown Card
- Gross sales
- Discounts (negative deduction)
- Sales reversals (refunds)
- Net sales (Gross - Discounts - Reversals)
- Shipping charges
- Return fees
- Taxes
- Total sales (Net sales + Shipping + Taxes)
All calculated deterministically from database `orders`, `order_items`, and `refunds`.

### E05 — Additional Dimension Breakdowns
- Total sales by sales channel (Online Store, Point of Sale, Mobile App, API)
- Average order value over time
- Total sales by product (Top revenue products)
