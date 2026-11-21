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

## 10. Inbox and ticket-detail behavior

- **Inbox:** saved views for unassigned, mine, team, pending, breached and recently updated. Filters include status, priority, tag, source, assignee and date. Counts must reflect permission-scoped records.
- **Ticket detail:** immutable message thread with clear customer/public versus internal-note styling; assignment/team, priority, tags, SLA timer and linked order/customer references. Internal notes must never enter customer-facing projections.
- **Composer:** explicit mode selector for reply or internal note, attachment handling, macro insertion and send state. Disable send while a submission is pending; a timeout must show uncertain/failed state and support safe retry using the same idempotency key.
- **Settings:** teams, business hours, SLA policies, tags, macros and configured channel connections. Only show an email channel as enabled after successful provider verification.
- **Search:** ticket number, subject, customer reference and message content where permitted. Use cursor pagination and tenant-scoped search.

## 11. Ticket lifecycle and concurrency

Ticket states: `open`, `pending`, `resolved`, `closed`. A customer reply can reopen a resolved ticket according to policy. An internal note never counts as first response. SLA clocks use the store timezone/business-hours calendar, pause only for configured states and preserve accumulated elapsed time across policy edits. Assignment, status and priority updates use optimistic version checks. Ticket merge is a separate audited operation with a canonical surviving ticket and a permanent source-to-target reference.

## 12. Permission and operation contract

Register `desk.inbox.view`, `desk.ticket.view`, `desk.ticket.create`, `desk.ticket.assign`, `desk.ticket.reply`, `desk.ticket.note`, `desk.ticket.resolve`, `desk.ticket.merge`, `desk.settings.manage`, `desk.export` and `desk.audit.view`. Public inbound endpoints accept only verified provider webhooks or validated form/chat conversion events. Customer-facing APIs may expose only public replies and allowed status fields.

## 13. Failure and acceptance cases

Test inbound email webhook replay, thread matching collision, duplicate external message ID, provider send timeout, internal-note leakage, concurrent agent assignment, simultaneous replies, SLA pause/resume across daylight/timezone boundaries, attachment scan failure, ticket merge and revoked staff access. A provider send is not marked delivered merely because the local request was accepted; preserve provider message IDs and delivery status where supplied.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `ticket`: store, human-readable number, subject, status, priority, channel, requester customer/contact reference, assigned staff/team, SLA timestamps and last activity.
- `ticket_message`: ticket, author kind/reference, public/internal visibility, body, attachment references, source message ID and timestamps.
- `ticket_event`: immutable status/assignment/priority/merge/close transitions with actor and reason.
- `ticket_link`: canonical order/customer references and optional Ping conversation reference. `ticket_tag` and `ticket_sla_policy` contain scoped controlled values. Enforce tenant-scoped unique ticket numbers and provider-message deduplication.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Inbox APIs: list by status/assignee/team/channel/priority; retrieve detail and timeline; assign/reassign; change status/priority; add public reply or internal note; attach authorised order/customer projections; merge/close/reopen; create ticket from allowed inbound adapter; export under permission.
- Message send API must distinguish public reply from internal note at the type level. The server verifies channel adapter, requester address, attachment access and staff permission before dispatch.
- Desk owns ticket lifecycle and transcript history; sending email uses the shared configured mail adapter. Chat conversion imports a Ping transcript reference, not a copied live-chat implementation.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Inbound message adapters deduplicate by provider ID, resolve a customer/contact where safe and create or append to an open ticket according to merchant rules.
2. Assignment applies team/round-robin/manual policy and records the actor or automation. SLA clock respects configured business hours and pauses only for explicitly defined states.
3. Public reply is persisted as pending-send, sent via the shared adapter and updated with provider outcome. Internal notes never enter the delivery adapter or customer transcript.
4. Closing records resolution metadata; reopening preserves the prior timeline. Merge is reversible/audited where possible and retains source ticket references.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test public/internal note leakage, cross-store tickets, staff role escalation, duplicate inbound messages, email delivery failure, reply retry, attachment access and customer deletion.
- Race-test simultaneous assignment/reply/close and verify optimistic concurrency prevents lost updates.
- Test SLA timezone/daylight boundaries, business-hour pauses, merge history and Ping conversion with Ping absent. No inbound/outbound email should be claimed working until a real adapter is configured.
