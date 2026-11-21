# Ping — App Specification

**Slug:** `ping`  
**Category:** Customer support  
**App Market description:** Storefront live chat and visitor conversations.  
**Target capability class:** Tidio and basic Gorgias live-chat functionality

## 1. Purpose and boundary

Provide a first-party storefront chat widget and merchant conversation screen. It shares identity and ticketing with Desk but remains a distinct optional channel.

## 2. Required product capabilities

- Embeddable, theme-aware chat widget with launcher, welcome message, contact capture and clear online/offline state.
- Visitor session, conversation history, unread count, typing state and assignment to an agent/team.
- Authenticated customer linking after sign-in, but anonymous visitors must remain possible.
- Attachments with file type/size validation, malware-scanning extension point and short-lived private URLs.
- Offline message capture that creates or updates a Desk ticket; rate limiting, spam controls and visitor block list.
- Merchant availability schedule, response templates and basic conversation metrics.

## 3. Data model

chat_conversation, chat_participant, chat_message, chat_presence, chat_visitor_session, chat_attachment, chat_event. Messages are append-only; redact by a controlled moderation action with audit record.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Link to Desk tickets, Customers and Orders through secure service calls. Publish chat.started, chat.message_received and chat.closed. Use the existing realtime provider if already available; otherwise build a transport adapter.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Small accessible storefront widget and a focused agent inbox. Do not place the entire chat UI in the global dashboard when Ping is not installed.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

Chatwoot core MIT may provide useful conversation patterns or a separable widget reference, but it is a large Rails/Vue application and enterprise code is separately licensed. Verify the exact component path, dependencies and notices before copying. A native module is likely simpler for Axes Hub.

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

Visitor tokens cannot be used to access another conversation; message order is stable; reconnect recovers missed messages; offline messages route to Desk; widget does not block storefront rendering; transport limitations are disclosed rather than calling interval polling instant realtime.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Live chat screens and widget interactions

- **Live inbox:** list active conversations, queue state, last message, wait duration and assignee. Filters include unassigned, mine, active, offline-captured and closed.
- **Conversation view:** ordered transcript, composer, visitor presence, assignment/handoff and permitted customer/order context. Show connection state and last acknowledged message sequence.
- **Widget settings:** compact launcher position, approved colors/theme tokens, greeting, pre-chat fields, allowed domains, offline behavior and availability schedule. Preview at mobile and desktop sizes.
- **Visitor widget:** open/close, unread count, message retry, reconnect and offline request capture. It must not block navigation, obscure checkout controls or trap keyboard focus.
- **Agent presence:** Available/Away/Offline with expiring heartbeat lease. The system must not rely on a tab's stale local state to keep an agent online.

## 11. Conversation lifecycle and transport

Conversation states: `queued`, `active`, `waiting_for_visitor`, `waiting_for_agent`, `closed`, `blocked`. Message states: `persisted`, `delivered`, `failed`. A message is acknowledged only after durable persistence. Each conversation has a monotonically increasing sequence; reconnect retrieves messages after the last acknowledged sequence. Use a supported realtime mechanism only after measuring its cost and deployment compatibility. If the current platform cannot support durable realtime within the target cost, implement a bounded polling fallback and clearly document its latency/resource trade-off rather than claiming instant chat.

## 12. Permission and operation contract

Register `ping.inbox.view`, `ping.conversation.view`, `ping.reply`, `ping.assign`, `ping.close`, `ping.block_visitor`, `ping.settings.manage`, `ping.export` and `ping.convert_to_desk`. Public widget endpoints require signed visitor session and allowed origin. Agent actions require store staff permission. Customer context is loaded only after authenticated identity is proven.

## 13. Failure and acceptance cases

Test reconnect after network loss, tab refresh, duplicate send click, worker restart, out-of-order network frames, expired session token, spoofed origin, visitor flood, agent presence expiry, two-agent assignment race, offline form validation, customer identity linking and chat-to-ticket conversion. Never acknowledge an unpersisted message. On uninstall, the widget disappears and new connections are denied while retained transcripts remain subject to policy.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `chat_session`: store, opaque visitor token hash, optional customer reference, page context, consent state, status, assigned staff and opened/closed timestamps.
- `chat_message`: session, monotonically increasing sequence, sender kind/reference, body, safe attachment reference, created/delivered/read timestamps and client idempotency key.
- `chat_presence`: staff/session presence with short TTL/heartbeat; `chat_widget_config`: availability, appearance, greeting, hours and privacy text.
- `chat_handoff`: session, Desk ticket reference, transcript boundary and actor. Index message sequence by session; never keep presence as an unbounded permanent history.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Public widget APIs: create/restore session using opaque signed token; send message; fetch messages after sequence cursor; update typing/presence with strict rate limit; request close; expose availability config.
- Staff APIs: list assigned/unassigned active sessions; claim/transfer; send reply; mark read; close; block abusive session; convert to Desk ticket if Desk installed.
- Realtime transport may use the existing supported service; otherwise use bounded polling with backoff. Do not add a paid realtime vendor as mandatory. Message body and visitor metadata must be access-controlled and not cached publicly.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Widget loads only when Ping is installed, enabled, and available under the configured hours. It creates a random visitor session and displays a concise status.
2. Message send persists first with client idempotency key; delivery to staff and visitor uses ordered sequence IDs. Reconnect fetches missing sequence ranges; duplicate messages are ignored.
3. Staff claims/transfers a session under a lease or atomic assignment. Presence expires automatically. A disconnect does not erase conversation history.
4. Handoff to Desk creates a ticket referencing the chat session and immutable transcript boundary. If Desk is absent, hide the handoff action; chat remains functional.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test message ordering, duplicate client send, reconnect/replay, simultaneous staff claim, expired visitor token, session hijack, abusive traffic, large payloads, XSS and attachment permissions.
- Test widget offline state, after-hours behavior, polling fallback load, presence TTL, staff logout and store uninstall.
- Verify no message is exposed between stores, private content is excluded from analytics logs, and chat remains usable without Desk.
