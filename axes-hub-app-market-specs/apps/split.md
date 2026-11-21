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
