# FUNCTION LEDGER: MOBILE APP (ANDROID / CAPACITOR) (C6 Feature Module)
*Reference Screenshots: Screenshot_2026-10-07-10-55-43-16 to Screenshot_2026-10-07-10-59-40-74 (14 Mobile App Screenshots)*
*Reference Animations: cart order.json, products listing screen opening animation.json, loading success.json*

---

## 1. Overview
- **App Target**: `e:\Projects\Apps\zainaxes-android-app` (Capacitor Android wrapper with Supabase realtime & modern responsive UI)
- **Classification**: Complete Mobile Management Companion

---

## 2. Core Screen Inventory & Architecture

### M01 — Floating Capsule Dock Navigation
- **Dock Layout**:
  - Independent circular Search button (left)
  - Center rounded pill container:
    - Home (`home` icon)
    - Orders (`inbox` icon)
    - Products / Discounts (`tag` icon)
    - Menu drawer (`hamburger` icon)
  - Independent circular Sidekick AI Assistant button (right) with conversational drawer
  - Floating subscription notice banner: "Subscribe for $1 | 3 days left"

### M02 — Mobile Home Dashboard (Screenshot 10-55-43-16)
- Top bar: Profile avatar (magenta), Store badge (`[MS] My Store`), Notification bell with audio alert
- "Get ready to sell / Use this guide to get your store up and running / 0 / 7 completed" checklist:
  1. Start a Quick Sale (triggers Quick Sale modal)
  2. Add your first product (triggers Product Editor)
  3. Design your online store (opens theme customizer)
  4. Customize your domain (opens domain settings)
  5. Add store name (opens store profile)
  6. Set up a payment provider (opens payment gateways)
  7. Review your shipping rates (opens shipping configuration)

### M03 — Quick Sale & NFC Point of Sale (Screenshot 10-55-50-40)
- "Get your first order / Use Quick Sale to sell from anywhere to anyone with just your phone"
- "Set up Quick Sale" button:
  - Opens direct keypad amount / item cart
  - Plays Lottie animation `cart order.json`
  - Records cash or card order directly into Supabase `orders`

### M04 — Mobile Products Screen (Screenshot 10-55-56-48)
- Header: "Products v" dropdown + "+" button
- When empty: "Add your first product / Start by stocking your store with products your customers will love"
- When populated: List of products with image thumbnail, title, inventory badge, price
- Opening animation: Embeds `products listing screen opening animation.json`

### M05 — Mobile Menu Drawer (Screenshot 10-56-22-83)
- Expandable deep navigation:
  - Products (Collections, Inventory, Purchase orders, Transfers, Gift cards, Scan inventory)
  - Customers, Growth, Discounts, Content, Markets, Balance, Analytics, Sales channels
  - Bottom controls: Settings gear, "Quick Sale" NFC button, "X" close button

### M06 — Mobile Product Editor (Screenshots 10-57-15-14 to 10-59-40-74)
- **Media Manager Sheet**: Photos app, Camera, Files app
- **Rich Text Description Editor**: Formatting toolbar (Bold, Italic, Underline, Align, Lists, Link, AI prompt)
- **Category Taxonomy Picker**: Hierarchical standard categories (Animals, Apparel, Electronics, etc.)
- **Shipping & Customs**: Physical product toggle, Package size (L x W x H cm), Weight (kg), Ships to (country), Origin, HS code
- **SEO SERP Preview**: Live Google search snippet with Title (70 char limit), Meta description (160 char limit), URL handle
- **Storefront Live Simulator**: Live product preview card with quantity stepper, "Sold out" / "Add to Cart" button, email newsletter signup
