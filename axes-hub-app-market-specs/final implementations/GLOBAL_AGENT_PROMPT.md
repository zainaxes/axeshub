# Axes Hub — Final Global Engineering, Product and UI Directives

**Status:** Final shared instructions for the App Market and its 23 optional apps. Read this file with `APP_MARKET_SPEC.md`, `APP_BOUNDARIES_AND_CONTRACTS.md`, and exactly one app specification before implementation.

These rules are shared once. Individual app files define only app-specific ownership, behavior, data, screens, integrations and acceptance tests. Do not copy another app's responsibilities into a new module.

## 1. Product truth and execution discipline

- Build real production functionality. A screen, mock response, static chart, disabled button, local-only state or fake success is not an implementation.
- Before coding, inspect the actual Axes Hub repository, package scripts, framework/runtime versions, database schema, authentication, tenancy, UI components, design tokens, event system, storage, background-job mechanism and deployment constraints. Record actual findings in the implementation plan.
- Do not assume an architecture from this specification. Adapt it to the existing codebase. Never replace the project stack, rewrite working modules, create a second commerce core or run broad refactors without approval.
- If a required primitive does not exist, identify the smallest shared implementation needed, explain its effect on existing modules, then implement it once in the correct shared layer. Do not create a duplicate primitive inside an app.
- Implement one app at a time. Complete migrations, functional tests, tenant checks, storefront checks and deployment/build verification before beginning the next app.
- Do not fabricate credentials, external integrations, carrier data, email delivery, payment states, reviews, metrics, users or successful test outcomes. An unavailable provider must show an unconfigured or unavailable state.

## 2. Modular architecture and tenant isolation

- Axes Hub remains one multi-tenant product. The 23 apps are optional capabilities inside the existing codebase, not 23 separately deployed SaaS products.
- The code may ship with Axes Hub, but each app is operational only for a store with an active installation record. No app is active for every store by default.
- Every app-owned table, query, mutation, cache key, object path, event, webhook, job, export and audit record must be scoped to the authenticated `store_id` and authorised actor.
- Enforce tenant boundaries in server code and database constraints/RLS where the existing database supports them. Hiding UI is not authorisation.
- Use canonical Axes Hub services for products, variants, inventory, customers, authentication, carts, discounts, orders, payments, fulfilments, pages, themes, assets, consent and staff permissions. An app must not duplicate or directly mutate another module's tables when a service contract exists.
- Use the exact ownership boundaries in `APP_BOUNDARIES_AND_CONTRACTS.md`. If a feature appears to belong to another module, integrate through its contract; do not implement a second version.
- Optional-app dependencies are explicit. If a dependent app is not installed, the feature must degrade cleanly or be unavailable with a concise explanation. No circular hard dependencies.
- Uninstalled apps must not register navigation, dashboard widgets, storefront assets, widgets, APIs that return app data, event consumers, schedules, cron work, push campaigns or background scans for that store.

## 3. Required data and API quality

- Use strict TypeScript and the existing code style. Validate all external input at the server boundary using the project's established validation library/pattern.
- Define migrations with safe forward and rollback strategy. Migrations are deployment-level schema changes, not ad-hoc DDL on every store install.
- Add foreign keys, unique/check constraints and indexes for actual query patterns. Include `store_id` in relevant unique constraints and indexes.
- Use integer minor units plus ISO currency code for money. Never use floating-point arithmetic for prices, discounts, credit or financial reports.
- Use UTC timestamps in storage and apply the store timezone only at display/scheduling boundaries. Define inclusive/exclusive date semantics.
- Use cursor pagination for large lists. Apply maximum page sizes, query timeouts, search limits, date-range limits and export limits.
- API responses must have stable typed shapes, clear error codes, no internal stack traces and no secret/private fields. Validate and authorise each record, not only the route.
- Use idempotency keys and unique constraints for order-related actions, event handling, webhook intake, points/credit ledger entries, notifications and background tasks.
- Use optimistic concurrency or database locking for balances, inventory, counters, assignments and other contested resources.
- Never allow the browser to decide authoritative prices, taxes, discounts, inventory, entitlements, consent, roles or app-install state.

## 4. Background work and free-tier constraints

- Durable jobs must be persisted, bounded, observable, retryable and safe after deployment/restart. A page request must not perform a long-running campaign, rebuild, import or aggregate calculation.
- Use the existing scheduler/queue. Do not create one Cron Trigger, Worker, database or scheduler per app. Prefer a shared scheduler that claims a small indexed batch of due jobs.
- Every job carries `store_id`, app slug, job type/version, idempotency key, deadline, attempt limit and trace/correlation ID.
- Apply per-store concurrency, rate, retention and storage limits. Add backoff for transient failures and dead-letter/manual recovery for terminal failures.
- Design for the deployed plan and measured quotas. Recheck provider limits at implementation and launch. A free plan has finite quotas; do not promise unlimited traffic or zero operating cost.
- Do not add paid email, SMS, search, analytics, realtime, carrier or AI services by default. Where delivery requires a merchant/provider account, expose the setup requirement and test-connection state. Source code alone does not supply an external network service.
- Keep batch work small enough for actual runtime CPU/request limits. Large imports and rebuilds must be chunked and resumable.

## 5. Open-source reuse and licensing

- Reuse a maintained open-source component when it materially reduces risk and is compatible with the existing stack. Prefer a focused library/component over transplanting a full, differently-stacked SaaS platform.
- Before adding or copying code, inspect the exact commit, repository license, nested directory exceptions, dependencies, assets, trademarks and compatibility. Do not rely only on a repository badge or old review.
- Record source URL, commit, exact paths, license, modifications and required notices in `THIRD_PARTY_NOTICES.md` (create it if absent). Preserve license/copyright texts.
- Do not copy AGPL/GPL, source-available or enterprise-only paths into a proprietary Axes Hub module without specific legal review and approval. Reimplement behavior from requirements when licensing is unsuitable.
- Open source is not automatically compatible with Cloudflare Workers, Next.js, the existing database or the free plan. Measure bundle size, runtime support, dependencies and operational costs first.

## 6. Visual system and minimalist product writing

- App surfaces use warm off-white, not cool grey: base `#F7F5EE`; elevated surface `#FFFEFA`; primary text `#292923`; secondary text `#68665D`; border `#E7E3D8`. Use existing Axes Hub design tokens if equivalent; do not create conflicting palettes.
- Use restrained typography, consistent spacing, clear hierarchy and dense-but-readable real data. Avoid oversized empty cards, decorative gradients, glow, glassmorphism, neon, excessive borders and dashboard clutter.
- Each app has its own simple, original vector mark. Use inline SVG or the existing icon system with a distinct, restrained treatment. No emoji logos, emoji app names or colourful generic app tiles.
- No emoji in application UI, app descriptions, buttons, headings, empty states, toasts, notifications, generated copy or help text. Preserve emoji only where a merchant/customer explicitly entered it as content.
- **Never over-explain inside the product.** Use short sentence-case labels, direct buttons and one-line hints. Do not put tutorials, lengthy onboarding paragraphs, repeated summaries, marketing claims, obvious tooltips or AI-generated filler inside screens.
- Prefer a concise label and clear layout over explanatory paragraphs. Put advanced detail in an optional help link or documentation outside the operational screen. Errors should state what failed and the next available action in one or two short sentences.
- Use precise statuses: Draft, Active, Paused, Failed, Completed, Unconfigured, etc. Never use vague “Almost there” or celebratory copy.
- No fabricated metrics, sample customers, fake reviews, fake activity, fictional testimonials or placeholder data in production. Development fixtures must be isolated and visibly labelled.
- Support responsive layouts and WCAG 2.2 AA: keyboard access, focus visibility, semantic controls, labels, reduced motion, contrast, accessible tables/dialogs and screen-reader status announcements.

## 7. Security and privacy baseline

- Use existing secure authentication and secure, same-site cookies. Do not store session tokens in localStorage.
- Apply CSRF protection where applicable, strict CORS/origin checks, rate limits, output encoding, safe URL handling, SSRF protections for webhooks/redirects, signed short-lived URLs and secure upload validation.
- Encrypt provider credentials and sensitive tokens at rest using the project's established secret mechanism. Never return secrets after initial save or log tokens, passwords, full push endpoints, private message bodies or payment data unnecessarily.
- Audit privileged actions such as installing/uninstalling apps, permission changes, exports, manual balance adjustments, refunds, moderation and data deletion.
- Minimise personal data. Apply consent, retention, export, deletion/anonymisation and access policies. Marketing eligibility must be rechecked immediately before sending.
- Use private object storage for customer uploads. Validate MIME by content, size, dimensions and extension; use safe transformations; do not serve active HTML/SVG uploads inline without sanitisation.

## 8. Storefront performance and resilience

- App storefront bundles and assets load only when the app is installed, enabled and its placement applies to the current page.
- Do not block LCP or introduce layout shift. Reserve dimensions for images/widgets and lazy-load below-the-fold content.
- Cache only public, safe, versioned output. Never cache account, cart, checkout, payment, admin, personalised or authenticated responses in shared caches or service workers.
- Provide graceful behavior when an optional app API is unavailable: core product/cart/checkout must continue to work. Fail closed for pricing/permission and fail soft for non-critical merchandising widgets.
- Add bounded client retries, request cancellation and cleanup for subscriptions/listeners. Do not leave realtime connections or timers running after component unmount/navigation.

## 9. Required implementation sequence for every app

1. Read this file, App Market specification, ownership/contracts file and the selected app specification.
2. Inspect the repository and write a concise mapping: existing components/services/schema to reuse; missing primitives; files to change; migration plan; risks; external credentials/costs.
3. Identify and resolve responsibility conflicts before implementation. Do not silently duplicate existing functionality.
4. Build the domain model and migrations; test tenant constraints and transactional rules.
5. Implement server services/APIs and authorisation before wiring the UI.
6. Implement merchant screens and storefront placements using the existing design system. Every visible control must have a working action or be clearly unavailable for a documented reason.
7. Implement event consumers, jobs, provider adapters and idempotency.
8. Implement install/update/uninstall gating and app-specific permissions.
9. Add tests and run the real build, typecheck, lint, migration checks and browser tests. Fix all introduced failures.
10. Provide a completion report with implemented features, tests actually run, known limitations, schema changes, provider requirements and cost/quota implications. Do not claim unrun tests passed.

## 10. Definition of production complete

An app is complete only when its install lifecycle, settings, permissions, server-side business logic, persistent data, tenant isolation, integrations, storefront behavior, error/recovery states, performance, accessibility, logging, tests and uninstall behavior work. A polished screen alone is not completion.
