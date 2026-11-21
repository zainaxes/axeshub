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

listmonk is AGPLv3 and Mautic 7.x declares GPL-3.0; they are separate Go/PHP applications, not drop-in Next.js workflow engines. Do not transplant their code into Axes Hub without specific legal review. Use them as behavior references only; implement a narrow event/job engine natively.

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

## 10. Workflow editor and execution screens

- **Workflow list:** name, trigger, status, published version, active executions and recent failure count. Actions: edit draft, publish, pause and duplicate.
- **Canvas:** trigger, condition, branch, delay, wait-until, action and exit nodes. Connections are validated; show one clear error at the invalid node. No decorative assistant/chat interface.
- **Node settings:** typed fields from registered event/action schemas. Unknown fields and arbitrary code are not accepted.
- **Simulation:** select a sample event or enter a validated payload; show node path and condition results without sending messages, issuing credit or calling external webhooks.
- **Execution monitor:** state, customer/order reference, current step, next due time, attempts, error and safe retry/cancel controls.

## 11. Graph and execution rules

Workflow states: `draft`, `published`, `paused`, `archived`. Execution states: `queued`, `running`, `waiting`, `completed`, `failed`, `cancelled`, `suppressed`. Validate that every graph has one trigger, reachable nodes, no unbounded cycles, valid branch outputs, a reachable exit and configured adapters for all external actions. Published workflow versions are immutable. Delay nodes persist `due_at`; they never sleep in memory. Every action checks current installation, provider state, permission, consent, quiet hours, re-entry policy and idempotency before side effect.

## 12. Permission and operation contract

Register `flow.workflow.view`, `flow.workflow.edit`, `flow.workflow.publish`, `flow.workflow.pause`, `flow.execution.view`, `flow.execution.retry`, `flow.execution.cancel` and `flow.settings.manage`. Internal operations include event intake, graph validation, simulation, version publish, scheduler claim, step execution and execution status. External webhooks require HTTPS allowlist, secret signing, timeout, response-size cap and SSRF protection.

## 13. Failure and acceptance cases

Test duplicate triggers, replayed event, infinite branch loop, invalid graph, delayed job after deployment, worker timeout mid-action, provider outage, consent withdrawal while waiting, quiet-hours timezone boundary, paused workflow with pending steps, version update while executions run, webhook SSRF attempts and double credit issuance. Ensure exactly-once side effects are achieved through idempotency/transactional outbox where possible; where providers cannot guarantee exactly-once, expose at-least-once semantics and dedupe keys honestly.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `workflow`: store, name, status, trigger type, graph version, entry policy, concurrency policy and creator.
- `workflow_version`: immutable node/edge graph, schema version, published timestamp and activation window.
- `workflow_node`: typed node config stored in validated versioned payload; `workflow_edge`: source/target/branch condition and order.
- `workflow_run`: workflow/version, event/subject references, state, current node, correlation/idempotency key, started/finished times and error code.
- `workflow_job`: run/node, due time, lock/lease, attempt count, next retry and completion state. Unique event-entry key prevents duplicate enrolment. No provider credentials or full audience copy here.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: CRUD draft graph; validate; simulate with synthetic labelled data; publish immutable version; activate/pause; inspect run timeline; retry a safe failed node; cancel pending run; view volume/error limits.
- Runtime operations: accept a typed versioned event, decide entry eligibility, evaluate typed conditions, schedule delay, call a registered action adapter and persist output references. Adapters are allowlisted: Consent, Marketing, Signal, Purse/Perk reward request and supported customer operations.
- Node definitions must have typed inputs/outputs, timeout, retry policy and idempotency. No arbitrary code execution, unrestricted HTTP node, untrusted template evaluation or direct database action.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant builds graph with trigger, filters, delay, branches and actions; validator checks graph reachability, cycles, required consent checks, unsupported dependencies and estimated workload.
2. Publish freezes a version. New events enter only the active version and obey frequency caps, re-entry rules and per-customer concurrency limits.
3. Each node execution is persisted before side effects. Delay nodes create durable due jobs. Action adapters receive an idempotency key; retries cannot send or credit twice.
4. Consent/suppression, app installation, channel configuration and customer eligibility are rechecked immediately before any outbound action. Pause blocks new entries and handles in-flight runs according to selected policy.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test cycles, unreachable branches, invalid node types, schema-version upgrade, duplicate events, out-of-order events, scheduler restart, delayed job replay, provider timeouts and repeated retries.
- Test customer deletion, consent withdrawn while waiting, app uninstalled mid-run, max frequency, re-entry rules and manual run cancellation.
- Verify a failed action exposes a safe error and retry path, a successful irreversible action is never duplicated, and no workflow runs for an uninstalled store.
