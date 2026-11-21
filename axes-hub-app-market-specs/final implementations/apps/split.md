# Split — App Specification

**Slug:** `split`  
**Category:** Optimization  
**App Market description:** Controlled storefront A/B experiments.  
**Target capability class:** Intelligems and basic page-builder A/B testing

## 1. Purpose and boundary

Run controlled experiments on page content and storefront components, with reproducible assignment and statistically responsible reporting.

## 2. Required product capabilities

- Experiments for headline, hero, banner, product layout, section order, CTA text and offer presentation.
- Variant assignment that is stable per visitor and can be linked to a customer only after consent/authentication rules permit.
- Experiment allocation, traffic split, eligibility, exclusions, start/end schedule and kill switch.
- Primary metric and guardrail metrics, conversion definitions, sample-ratio-mismatch checks and confidence/credible interval reporting.
- Preview links, QA mode, experiment versioning and collision warnings when two tests target the same page/component.
- Performance safeguards: assignment before first meaningful render where possible; prevent layout flicker and cache contamination.

## 3. Data model

experiment, experiment_version, experiment_variant, experiment_assignment, experiment_exposure, experiment_conversion, experiment_metric_definition, experiment_event. Assignment is immutable for the experiment/version.

Every app-owned table must have an enforceable store boundary, appropriate indexes, constraints, created/updated timestamps, and retention rules. Use database transactions for balance, inventory, assignment and workflow state changes. Add audit rows for privileged actions.

## 4. Core integrations and events

Integrate with AxesBuilder/Blocks component IDs and Pulse event/metric contracts. Publish experiment.started, experiment.exposed and experiment.completed.

Use the shared Axes Hub service layer. Do not bypass authorization by querying another module's tables directly. All event consumers must be idempotent, version-aware and safe on duplicate or out-of-order delivery.

## 5. Interface and experience

Experiment list, setup wizard, variant preview, QA toolbar, live sample stats and final report. Clearly mark tests that lack enough sample size; never declare a winner based solely on a tiny conversion difference.

Apply `GLOBAL_AGENT_PROMPT.md`: warm off-white surfaces, dull-black text, short labels, no emojis, no fabricated data, no gradients and accessible controls. Build the full merchant interface plus any customer-facing/storefront surface described above.

## 6. Open-source and implementation direction

GrowthBook is open-core: most code is MIT, but enterprise directories are separately licensed. Its SDK and MIT-only statistics/assignment code may be considered after exact-path review; never copy its enterprise directories. A full GrowthBook deployment is not required.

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

Assignment remains stable; only eligible visitors are counted; exposures are recorded once per defined rule; sample-ratio mismatch is flagged; tests cannot publish invalid variants; experiment scripts do not delay LCP or cause layout shift.

The app is not complete until install/uninstall, data migrations, permissions, tenant-isolation tests, real persistence, error states, accessibility and production build behavior are verified.

## 10. Experiment creation and results UI

- **Experiment list:** name, placement, status, version, actual eligible traffic and date range. Do not present a winner badge when the minimum sample/stop criteria are not met.
- **Builder:** choose one supported placement, control and variant content, allocation percentages, route/audience constraints, goal metrics, attribution window and duration. Allocation must total exactly 100% in basis points.
- **Preview:** render each variant using the real AxesBuilder/theme document and supported device breakpoints. Verify page content and controls remain functional.
- **Results:** display assignment count, true exposure count, conversion counts, effect estimate, uncertainty interval, sample-ratio check, guardrail status and data freshness.
- **Promote:** confirm selected variant, then create a normal AxesBuilder page update. Preserve the experiment's frozen results and archive assignment state.

## 11. Assignment, exposure and statistics

Experiment states: `draft`, `scheduled`, `running`, `paused`, `stopped`, `archived`. Assignment is deterministic by experiment/version/visitor key and remains stable for the version. Assignment is not an exposure: exposure fires only after the assigned variant is actually rendered and meets the configured visibility rule. Goal events are attributed to the frozen exposure window. Each experiment version freezes eligibility, allocation, metrics, attribution window and statistical method. Implement a predeclared stopping policy; expose uncertainty and sample-ratio mismatch. Do not use repeated uncorrected peeking to declare a winner. If a statistical engine is reused, document exact package/file license and validate outputs against fixtures.

## 12. Permission and operation contract

Register `split.view`, `split.experiment.create`, `split.experiment.edit`, `split.experiment.publish`, `split.experiment.pause`, `split.experiment.stop`, `split.experiment.promote` and `split.export`. Public endpoints return only signed assignment payload and accept minimal exposure/goal events. Only authorised staff may publish or promote a variant.

## 13. Failure and acceptance cases

Test allocation total, deterministic bucketing, cookie deletion, logged-in continuity, multiple overlapping experiments, no-exposure assignment, duplicate exposure, delayed conversion, currency differences, sample-ratio mismatch, insufficient sample, statistical fixture, page flicker, variant API outage, stopping mid-session and promotion rollback. Stopping an experiment must restore canonical page content on the next safe render and must not break checkout.

## 14. App-owned entity field contract

The following fields are the minimum logical contract, not a demand to create one table per bullet. Map them onto the repository's existing schema conventions. Use UUID/ULID primary keys according to the project standard, tenant-scoped foreign keys, explicit nullability, UTC timestamps, and database constraints. Add migration indexes only for demonstrated access paths.

- `experiment`: store, name, status, target surface, unit of randomisation, allocation version, start/end, primary metric key, guardrail metrics and creator.
- `experiment_variant`: immutable variant key, allocation weight, content/config reference and version.
- `experiment_assignment`: experiment/version, pseudonymous subject key, chosen variant, assignment timestamp and eligibility snapshot. Unique per subject/experiment/version.
- `experiment_exposure`: assignment, rendered variant, page/surface, timestamp and deduplication key.
- `experiment_result_snapshot`: metric definition/version, sample counts, conversion counts, interval/method and computation watermark. Keep raw identifiers minimal.

## 15. Required service and API operations

Implement these as typed operations in the existing server architecture. Exact route names may follow repository conventions, but the semantics, validation and authorization must remain. Public and merchant operations must be separate.

- Merchant APIs: create experiment; define mutually exclusive variants; choose target and primary/guardrail metric from an allowlist; preview sample traffic; validate allocation totals; start/pause/end; view sample health and results.
- Runtime API: assign deterministically using stable subject key plus experiment/version salt; return only the selected allowed variant; record exposure only when the variant is actually rendered.
- AxesBuilder owns page editing and publication. Split stores variant references/config deltas and does not fork the page editor or mutate the original page document. Discounts remain in Stack/core Checkout.

## 16. End-to-end operational workflows

Implement these workflows as persistent server-side state transitions. A visible success response is allowed only after the authoritative operation is committed or its accepted asynchronous job is durably recorded.

1. Merchant chooses a supported surface, eligible audience and one primary metric; confirms variants, allocation weights, exclusions and stop conditions.
2. At first eligible request, the server assigns one variant deterministically and stores the assignment. Repeat visits keep the assignment for the experiment version.
3. Exposure is recorded after successful rendering, not mere assignment. Goal events are linked to the assignment using a bounded, privacy-aware attribution window.
4. Results calculate only after minimum sample/data-quality checks. Pausing stops new assignment/exposure but preserves historic data; editing a running experiment requires ending it and publishing a new version.

## 17. App-specific verification matrix

Add automated tests for these scenarios in addition to the global security, tenancy, accessibility and build checks. Use isolated fixtures; do not seed demonstration data into production stores.

- Test allocation totals, stable assignment across sessions, subject key rotation, sample ratio mismatch, cross-experiment exclusion, cookie/session loss and concurrent first visit.
- Verify events from unrendered variants are not exposures, duplicate conversions are deduplicated, late events update results and metric definition changes do not rewrite prior experiment snapshots.
- Validate statistical method/calibration on synthetic labelled data and report insufficient sample clearly; never declare a winner from arbitrary thresholds or fabricated sample data.
