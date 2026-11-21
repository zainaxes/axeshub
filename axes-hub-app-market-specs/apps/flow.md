# Flow — App Specification

**Slug:** `flow`  
**Category:** Marketing automation  
**App Market description:** Event-based customer workflows and scheduled actions.  
**Target capability class:** Klaviyo and Omnisend workflow automation

## 1. Purpose and boundary

Provide a durable, retryable workflow engine for merchant-defined customer journeys. It must run as a bounded job system, not as fragile timeouts inside web requests.

## 2. Required product capabilities

- Visual workflow editor: trigger, wait, condition, branch, action, delay and exit nodes.
- Triggers for signup, abandoned cart, order paid/fulfilled/refunded, review submitted, wishlist activity, restock and segment entry/exit.
- Conditions for customer/segment membership, order state, cart value, product/category and consent.
- Actions for internal tags, task creation, discount entitlement, webhook and configured email/push integrations.
- Execution history with current node, attempts, outcome, retry reason, pause/resume, cancel and replay with safeguards.
- Quiet hours, timezone-aware schedules, per-customer frequency caps, global kill switch, loop detection and idempotency keys.

## 3. Data model

workflow, workflow_version, workflow_node, workflow_edge, workflow_enrollment, workflow_execution, workflow_step_run, scheduled_job, job_attempt, workflow_suppression. Published workflow versions are immutable.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Consume the platform event bus and app events. Dispatch through one centralized scheduler/worker. Email and SMS require merchant-owned provider credentials or a separately priced Axes service; webhooks need signed outbound requests and retry policy.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Canvas editor with validation before publish, test mode, version diff, execution logs and global pause. A workflow must be publishable only when all action nodes have a valid configured adapter.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

listmonk is AGPLv3 and Mautic is GPLv3; both are separate Go/PHP applications and not drop-in Next.js workflow engines. Do not transplant their code into a proprietary monolith without a legal review. Use them as feature references only; implement a narrow event/job engine natively.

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

Events are deduplicated; one customer cannot receive the same action twice because of a retry; failures are visible and retryable; workflows can be paused globally; free-tier runtime is bounded; no email/SMS is sent without consent and a configured provider.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.
