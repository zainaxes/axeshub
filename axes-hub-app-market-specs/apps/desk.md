# Desk — App Specification

**Slug:** `desk`  
**Category:** Customer support  
**App Market description:** Tickets, assignments and customer support history.  
**Target capability class:** Entry-level Gorgias and customer-support desk workflows

## 1. Purpose and boundary

A ticket-based support inbox connected to the canonical customer and order records. It is not the same thing as the real-time chat widget.

## 2. Required product capabilities

- Unified ticket inbox, status, priority, assignee, team, tags, SLA target and saved views.
- Customer/order context panel with secure links to relevant orders, returns and tracking records.
- Public replies, private internal notes, canned responses, collision detection and audit log.
- Email channel adapter with inbound parsing/webhook and outbound delivery through merchant-configured email infrastructure.
- Basic FAQ/help articles and searchable support content; avoid claiming a hosted knowledge-base search engine.
- CSAT request and reports, response-time metrics, reopen rules and spam controls.

## 3. Data model

support_ticket, ticket_message, ticket_assignment, ticket_event, ticket_tag, canned_reply, support_channel, support_sla, help_article. Message body and attachment access must be tenant- and role-checked.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Read Customers, Orders, Returns and Trace through service APIs. Ping may create a ticket from a chat conversation. Publish ticket.created, ticket.replied, ticket.closed and ticket.sla_breached.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Inbox with filters and keyboard-friendly triage, message composer, customer context, assignment control and ticket timeline. Preserve one canonical ticket thread regardless of channel.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Chatwoot core is MIT, but its enterprise directory is separately licensed; the complete project is Rails/Vue with separate deployment requirements. Use the MIT core only after reviewing exact files and dependencies. Do not assume the whole repository is a small Next.js component or deploy it inside Workers unchanged.

Do not copy a project until its exact files, nested licenses, dependencies and compatibility have been reviewed. See `OPEN_SOURCE_AND_LICENSE_REVIEW.md`.

## 7. Installation behavior

- App is listed in App Market but is not active for any store by default.
- Install is tenant-scoped, idempotent and permission-checked.
- Only after installation may the app register its route, navigation item, settings, events, jobs or storefront assets for that store.
- If the app is uninstalled, stop its work and remove its active UI/placements. Preserve app data by default; destructive data deletion is a separate confirmed action.
- The app must not make another Axes Hub module unusable when absent.

## 8. Security, reliability and performance

- Validate all inputs server-side and authorize every request against store, actor and record ownership.
- Apply rate limits, CSRF protection where applicable, safe output encoding, secure upload handling and secret redaction.
- Use idempotency and unique constraints for event-driven actions. Use bounded background jobs with retries and visible failure state.
- Store money in integer minor units and never trust browser-calculated pricing.
- Do not expose private app data in public storefront responses, caches, URLs or logs.
- Lazy-load app code and storefront assets only when installed and enabled. Do not affect core storefront LCP/CLS when disabled.

## 9. Definition of done

Ticket history is immutable except permitted edits; private notes never leave the admin; inbound duplicate webhooks do not duplicate messages; agents only access permitted stores; email status reflects provider delivery outcome.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
