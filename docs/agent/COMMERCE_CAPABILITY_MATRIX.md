# COMMERCE CAPABILITY MATRIX — AXES HUB ENGINE VS AGENT TOOLS

**Verified Database Inventory:** ~74+ tables across `supabase/migrations/001`..`032`  
**Current Registered Commands:** 36 in `src/lib/zed/registry.ts` + 17 in `src/lib/axes-agent/tools-extended.ts` = **53** canonical commands (+ `builder_apply_canvas_edit`, `mcp_*`).

---

## 1. Existing Ecommerce Tables & Services Inventory

| Domain | Verified Database Tables (`public.*`) | Existing App Services / Engines |
|---|---|---|
| **Store & Settings** | `stores`, `checkout_configurations`, `store_payment_gateways`, `store_manual_payment_methods`, `store_notification_settings`, `store_notification_templates`, `store_staff_notification_recipients`, `store_privacy_settings`, `store_policies`, `store_policy_rules`, `store_push_preferences`, `store_webhooks`, `store_webhook_deliveries` | `src/lib/current-store.ts`, `src/lib/events/domain-events.ts`, `src/lib/notifications/*` |
| **Catalog & Products** | `products`, `product_variants`, `product_images`, `categories`, `collections`, `collection_products`, `quantity_breaks`, `upsell_offers`, `metaobject_definitions`, `metaobject_entries`, `media_files` | `src/lib/slugify.ts`, `src/lib/images.ts`, `src/lib/storage/*` |
| **Inventory & Warehousing** | `inventory_locations`, `inventory_levels`, `inventory_transfers`, `inventory_transfer_items`, `inventory_reservations` | `src/lib/inventory.ts`, `CheckoutEngine.acquireHold()` |
| **Orders & Checkout** | `orders`, `owner_orders`, `order_items`, `order_events`, `order_returns`, `store_order_counters`, `carts`, `cart_lines`, `cart_attributes`, `checkouts`, `abandoned_checkouts`, `idempotency_keys`, `outbox_events` | `src/lib/commerce/checkout-engine.ts`, `src/lib/couriers/courier-service.ts` |
| **Customers & Loyalty** | `customer_profiles`, `customer_identities`, `customer_sessions`, `customer_addresses`, `customer_consents`, `customer_wishlists`, `customer_privacy_opt_outs`, `saved_items`, `loyalty_transactions`, `store_reviews`, `review_votes`, `support_tickets` | `src/lib/customer-accounts/service.ts` |
| **Promotions & Discounts** | `discounts`, `discount_redemptions`, `coupons` | Direct Supabase CRUD + storefront apply |
| **Storefront & Builder** | `builder_pages`, `pages`, `menus`, `themes`, `theme_files`, `theme_file_revisions`, `hero_banners` | `src/lib/axes-builder/*`, `src/lib/theme-engine/*` |
| **B2B, Markets & Finance** | `b2b_companies`, `b2b_company_locations`, `b2b_company_contacts`, `b2b_catalogs`, `markets`, `payouts` | Schema ready (`020`/`022`); partial dashboard UI |
| **POS & Register** | `pos_settings`, `pos_devices`, `pos_register_sessions`, `pos_cash_logs` | Schema ready (`019`) + POS permission keys |
| **Access & Audit** | `profiles`, `store_roles`, `store_role_permissions`, `store_staff`, `store_collaborator_requests`, `user_activity_logs`, `security_audit_logs`, `store_errors`, `store_sessions` | `src/lib/settings/rbac.ts`, `src/lib/settings/entitlements.ts` |
| **Agent & Automation** | `axes_agent_conversations`, `axes_agent_messages`, `axes_agent_customizations`, `axes_agent_automations`, `axes_agent_notifications`, `automation_rules` | `src/lib/axes-agent/*`, `src/lib/zed/*` |

---

## 2. Phase 4 Commerce Tool Groups — Current vs Target Parity Matrix

| Tool Group | Currently Implemented Tools | Verified Gaps to Build in Phase 4 |
|---|---|---|
| **1. Store Management** | `store.overview_snapshot`, `settings.get`, `settings.update_general`, `checkout.get`, `checkout.update`, `payments.toggle_method`, `shipping.get`, `shipping.update`, `policies.list`, `policies.publish`, `staff.list`, `roles.list` | Missing: `store.profile_get_or_detect` (business models/locales), languages & currencies management (`markets`), shipping zones CRUD, tax configuration rules, webhook & notification template tools, staff/role inspection mapped to real RBAC keys. |
| **2. Product Operations** | `products.search`, `products.get`, `products.create`, `products.update`, `products.delete`, `products.toggle_status`, `bulk.status_update`, `bulk.price_update`, `categories.list`, `categories.create`, `categories.delete`, `bundles.create`, `upsells.create` | Missing: `products.duplicate`, `products.import_csv_json`, `products.export`, full `product_variants` & SKU CRUD, `product_images` management, `collections` & `collection_products` CRUD, custom attributes / `metaobject_*` management, product availability scheduling, digital download metadata (feature-gated). Note: `products.create` accepts `sku` & `cogs` params today without writing them—must fix! |
| **3. Inventory** | `inventory.status`, `products.update_stock` | Missing: `inventory.adjust` (delta with audit reason), `inventory.transfer` (`inventory_transfers` + `inventory_transfer_items`), `warehouses.manage` (`inventory_locations` CRUD), `inventory.movements_list`, `inventory.detect_dead_stock`, `inventory.report`, `inventory.create_po_draft` (structured draft purchase order). |
| **4. Orders & Fulfillment** | `orders.search`, `orders.get`, `orders.fulfill`, `orders.cancel`, `orders.mark_paid`, `orders.refund`, `returns.search`, `returns.approve` | Missing: `orders.create_draft_or_order` (using `CheckoutEngine` / draft validation), `orders.update` (shipping address/notes/items), `orders.track_shipment` (`courier-service.ts`), `returns.decline_or_process` (restock handling), `orders.report`. Ensure fulfillment/cancellation dispatch real `dispatchDomainEvent()`. |
| **5. Customers & Support** | `customers.search`, `customers.get`, `customers.list_profiles`, `loyalty.adjust_points`, `reviews.moderate`, `support.manage` | Missing: `customers.create`, `customers.update_profile`, `customers.manage_groups_or_tags`, `customers.add_note`, `customers.review_history` (orders + consents + saved items), `customers.prepare_support_reply`, `customers.handle_privacy_request` (`customer_privacy_opt_outs` / `customer_consents` export/erasure workflow with High-Risk approval). |
| **6. Marketing & SEO** | `discounts.search`, `discounts.create`, `discounts.create_advanced` (incl. BOGO), `discounts.toggle`, `coupons.list` | Missing: `promotions.configure` (`automation_rules` / upsell activation), `marketing.prepare_campaign` / email campaign draft, `seo.generate_product_and_page_meta`, `marketing.analyze_campaign_performance` (`discount_redemptions`), `customers.analyze_segments`, plus Phase 5 Web Research integration for competitor & market research. |
| **7. Storefront & Builder** | `builder.list_pages`, `builder.get_page`, `builder.save_or_publish_page`, `builder_apply_canvas_edit` | Missing: Structured safe `AxesPageDocument` editing tools (`builder.update_blocks`, `builder.optimize_mobile`, `builder.preview_page`, `builder.publish_page`), `storefront.manage_pages` (`pages` table), `storefront.manage_menus` (`menus` table), `storefront.manage_themes` (`themes` / `theme_files` VFS with revision snapshots before edit), `storefront.manage_banners` (`hero_banners`). Must enforce sanitization & CSP! |
| **8. Finance & Analytics** | `analytics.summary`, `analytics.top_products` | Missing: Dedicated `finance.sales_report`, `finance.revenue_breakdown` (gross, discounts, refunds, net), `finance.margin_and_cogs_analysis` (using `products` COGS where populated, explicitly flagging missing COGS rather than fabricating!), `finance.analyze_refunds`, `finance.reconcile_transactions` (`orders` + `payouts`), `finance.prepare_accounting_export` (CSV/JSON). |
| **9. Advanced Commerce (Feature-Gated)** | None | Implement feature-gated tools backed by existing schemas: **B2B** (`b2b_companies`, `b2b_catalogs`, contacts), **Markets / International & Multi-Currency** (`markets`), **POS Operations** (`pos_settings`, `pos_devices`, `pos_register_sessions`, `pos_cash_logs`). For business models without dedicated tables yet (e.g. subscriptions, multi-vendor payouts, bookings, digital licensing, dropshipping), **never fake execution**: either operate on verified schema fields/metaobjects where supported or explicitly report missing integration/table capability per Phase 4 rule. |

---

## 3. Mandatory Tool Contract Enforcement (Phase 4)

Every tool registered in `src/lib/agent/tools/` MUST declare:
1. `name` (canonical `domain.action` + safe model alias `domain_action`) and `namespace` (for deferred loading).
2. `description` (concise, non-redundant — target <= 40 tokens in summary index).
3. `inputSchema` (Zod schema compiled cleanly to JSON Schema) and `outputSchema`.
4. `requiredPermissions` using **verified keys** from `src/lib/settings/permissions-catalog.ts` (plus clean mapping/extension for catalog/builder keys).
5. `requiredFeatures` (e.g. `["b2b"]`, `["pos"]`, `["markets"]`) checked against `StoreBusinessProfile`.
6. `riskLevel` (`low` | `medium` | `high`) and dynamic `requiresApproval(args, policy)`.
7. `idempotent` boolean + `timeoutMs` + structured `AgentToolError` codes + audit log policy.
