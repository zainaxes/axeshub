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
