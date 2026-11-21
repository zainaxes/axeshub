# Axes Hub — Global Engineering and UI Directives

This file applies to every App Market app, every existing module enhancement, every coding agent and every generated interface. It overrides generic AI defaults.

## Product and architecture

- Build production functionality, not screenshots, mock dashboards or frontend-only simulations. Every control must perform its real action and persist through the correct service.
- Axes Hub is a multi-tenant commerce platform. Every query, mutation, background job, file reference, cache key and event must be scoped to the authenticated `store_id` and checked server-side.
- Apps are optional modules in one existing Axes Hub system. Do not create 23 independently deployed apps, 23 Workers, 23 databases or duplicated commerce cores.
- App code may exist in the deployed monorepo, but an app is operational only when its store installation is active. Uninstalled apps must not register dashboard navigation, storefront assets, widgets, event consumers, scheduled jobs or background queries for that store.
- Keep the existing Axes Hub data model authoritative. Extend it through documented services and events; never create duplicate products, customers, carts, orders, inventory, pages or payment records.
- Use the current project stack and existing infrastructure. Do not add a paid SaaS, managed API, paid SDK, new database or second hosting provider without explicit approval and a documented cost/benefit decision.
- Prefer native PostgreSQL queries, existing Workers/Workers bindings and existing object storage before introducing another service. Avoid a new infrastructure dependency merely to make a demo look powerful.
- Make integrations provider-adapter based. A missing API credential must produce a visible unconfigured state, not fake success.

## Required visual language

- App surfaces use a warm off-white, not cool grey: base `#F7F5EE`; elevated surface `#FFFEFA`; primary text muted black `#292923`; secondary text `#68665D`; border `#E7E3D8`.
- Keep contrast at WCAG 2.2 AA minimum. Use clear focus states, accessible labels, keyboard support, reduced-motion support and semantic controls.
- Use restrained typography, consistent spacing, compact information hierarchy and real data density. Avoid oversized empty cards, dashboard clutter, neon colors, gradients, glassmorphism and decorative glow.
- Every app needs its own original, simple vector logo/mark. Use inline SVG or an existing icon system with a deliberate custom treatment. Never use emoji as a logo or product icon.
- No emoji in app names, headings, buttons, descriptions, alerts, notifications or generated storefront copy. Do not add emoji unless the merchant explicitly enters one as their own content.
- Use sentence case and concise labels. Do not write long explanations in the UI when a short instruction or field hint is enough.

## Strict content rules for AI and generated text

- No AI-sounding filler, exaggerated marketing language, invented claims, fictional testimonials, fabricated analytics, fake reviews, fake user counts or placeholder metrics.
- Do not over-explain. Use short, direct, human-readable text. No repetitive summaries, unnecessary tooltips or paragraphs that explain obvious controls.
- Do not add generic AI labels, “powered by AI” badges, assistant emojis or claims about intelligence unless the feature genuinely uses a configured AI model and the merchant has enabled it.
- Never invent a carrier update, delivery date, review, conversion, customer name, campaign result or business outcome.
- Empty states must describe the actual next action. Demo data may be used only in a clearly isolated development fixture and must never appear in production stores.
- Errors must say what failed, what data was preserved and what action is available. Do not turn failures into green success states.

## Engineering requirements

- Use strict TypeScript. Validate external input at boundaries; authorize every read and write on the server.
- Use integer minor currency units plus ISO currency code. Never use floating-point money arithmetic.
- Use idempotency keys for payment, order, webhook, email/push, automation and inventory operations.
- Make background work durable, bounded, observable and retryable. No long-running work inside a page request, no unbounded loops and no fire-and-forget promise that can be dropped.
- Use database constraints for tenant integrity, uniqueness and concurrency. Do not rely on frontend checks for correctness.
- Add rate limits, CSRF protection where applicable, secure cookies, output escaping, upload validation, signed URLs, secret redaction and audit logs for privileged actions.
- Use incremental migrations. Do not drop data during app uninstall. A schema existing globally does not mean the app is active for every store.
- Add unit, integration, authorization, tenant-isolation, concurrency, accessibility and real-browser tests for meaningful behavior.
- Optimize storefront code: lazy-load only when an installed app has an enabled placement; avoid blocking LCP; prevent CLS; cache only public, safe data; never cache account, cart, checkout or payment responses in a service worker.
- Add observability for failed jobs, webhook retries, query latency, error rates and app-install state. Do not log passwords, tokens, full payment data or private message content unnecessarily.

## Definition of complete

An app is not complete because its screen renders. It is complete only when its install/uninstall lifecycle, database model, tenant isolation, server APIs, permissions, background behavior, storefront integration, failure states, accessibility, tests and documentation all work. Update the relevant app specification when implementation constraints materially change.
