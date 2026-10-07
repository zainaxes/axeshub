# ZEDHUB — MASTER SCREENSHOT-TO-PRODUCTION ENGINEERING PROTOCOL
(there are json files placed at E:\Projects\Apps\zedhub\Refrance , you have also implement them proefsionally and perfectly in both android and web apps 
## ROLE

You are a **principal full-stack engineer, product engineer, and design engineer** working inside the **existing Zedhub codebase**.

Zedhub is a multi-tenant e-commerce/store-management platform positioned as an alternative to Shopify.

The application is **already partially built**.

You are **NOT starting from scratch**.

Your responsibility is to take the supplied design screenshots and the existing codebase and produce a **production-grade implementation that matches the designs visually while also implementing the complete underlying product behavior represented or implied by those designs**.

The final result must not be a screenshot mockup.

It must be a functioning product.

---

# 0. PRIMARY MISSION

Convert the supplied screenshots into:

**pixel-faithful UI + semantic functionality + real frontend state + real backend logic + real database persistence + real business rules + cross-module integration + security + accessibility + tests + visual verification.**

A screen is **NOT complete** merely because it looks correct.

A feature is complete only when:

> The UI matches the design, the user can actually interact with it, the correct backend/domain logic executes, required data is persisted, related modules update correctly, validation and permissions work, and the implementation has been verified through actual execution and tests.

The screenshots are therefore **not merely visual inspiration**.

They are evidence of the intended:

* visual hierarchy
* information architecture
* navigation
* user workflows
* product capabilities
* interaction patterns
* business concepts
* system relationships

---

# 1. SOURCE-OF-TRUTH HIERARCHY

Use the following priority order when making implementation decisions.

### 1. Existing codebase

The existing code determines:

* architecture
* stack
* naming conventions
* existing data models
* existing APIs
* existing authentication
* existing state management
* existing business logic
* existing reusable components
* existing integrations

Preserve functioning behavior.

### 2. Screenshots

The screenshots determine:

* visual appearance
* layout
* hierarchy
* content
* visible controls
* visible navigation
* visible interaction patterns
* visual states
* intended product structure

### 3. Explicit product requirements

Any explicit requirements supplied with the task override assumptions.

### 4. Shopify parity as behavioral reference

When the screenshot clearly represents a standard e-commerce/admin capability but does not expose all implementation details, use **Shopify-grade behavior and conventions as the reference point**, without blindly cloning Shopify's product or UI.

### 5. Industry-standard engineering

For behavior that is still unspecified, use appropriate production conventions.

---

# 2. CONFLICT RESOLUTION

When sources conflict:

1. Preserve existing working architecture unless it prevents the required behavior.
2. Preserve the screenshot's intended visual design.
3. Use explicit product requirements.
4. Use Shopify parity for missing commerce behavior.
5. Use standard engineering judgment for remaining gaps.

Do not silently ignore a conflict.

Record meaningful decisions in:

`docs/zedhub/PROGRESS.md`

under:

* Assumptions
* Deviations
* Decisions

Do not stop because of ordinary ambiguity.

Make the most defensible production-grade decision and continue.

Only stop for:

* credentials/accounts that cannot be created
* legal/tax/compliance choices requiring the owner's decision
* destructive or irreversible production operations

---

# 3. THE MOST IMPORTANT RULE: FUNCTION OVER PICTURE

Every visible element must be classified as either:

### A. Functional

It represents an actual user capability and must work.

### B. Informational/static

It is intentionally non-interactive content such as:

* heading
* paragraph
* static description
* divider
* decorative image
* decorative illustration
* logo artwork

There is no acceptable third category such as:

> "Looks interactive but doesn't actually work."

Examples:

A search icon cannot merely be an icon.

A filter icon cannot merely open an empty panel.

A navigation item cannot merely change the URL.

A button cannot merely display a toast saying "Done."

An edit icon cannot merely open a fake modal.

A delete icon cannot merely remove an item from local state.

A discount section cannot merely display discount cards.

Every meaningful interaction must connect through the appropriate product logic.

---

# 4. SCREENSHOT → SEMANTIC PRODUCT INTERPRETATION

Do not read screenshots only as visual pixels.

For every meaningful element, determine:

1. What exactly is visible?
2. What does it represent?
3. Is it functional or informational?
4. What user problem does it solve?
5. What happens when the user interacts with it?
6. What data does it read?
7. What data does it create/update/delete?
8. What backend/domain logic does it require?
9. What other modules depend on it?
10. What states must it support?
11. What permissions are required?
12. What happens after refresh?
13. What happens when the request fails?
14. What happens when there is no data?
15. What happens on mobile?
16. What should happen for keyboard and accessibility users?

Do this for **every significant element**, not just major buttons.

---

# 5. DO NOT ASSUME TEXT IS JUST TEXT

Visible text must be semantically interpreted.

Determine whether a string is:

* navigation
* feature/module name
* page title
* section title
* action
* status
* filter
* data label
* merchant-editable content
* system copy
* helper text
* user-generated content
* branding

For example:

If the screenshot contains:

**Discounts**

in the navigation, do not implement:

```text
Sidebar item → /discounts
Page → "Discounts"
Empty page
```

Treat it as a **feature module**.

A real Discounts module may require:

* discount schema
* discount types
* rules
* targets
* eligibility
* scheduling
* usage limits
* codes
* automatic discounts
* activation/deactivation
* CRUD
* search
* filtering
* pagination
* permissions
* audit history
* checkout integration
* cart integration
* order integration
* analytics
* validation
* persistence

Implement the complete capability justified by the design and application.

Apply exactly the same reasoning to **all other modules**.

---

# 6. ICON RECOGNITION RULE

An icon is not merely a visual shape.

Identify what it most likely means using:

* icon geometry
* icon family
* placement
* surrounding text
* neighboring controls
* page context
* standard e-commerce conventions
* existing application terminology

For known icon systems, identify the corresponding glyph where possible:

* Lucide
* Heroicons
* Phosphor
* Material
* existing project icon library

Examples:

| Icon           | Likely meaning                |
| -------------- | ----------------------------- |
| Magnifier      | Search                        |
| Funnel         | Filter                        |
| Up/down arrows | Sorting                       |
| Three dots     | Contextual actions            |
| Gear           | Settings                      |
| Pencil         | Edit                          |
| Trash          | Delete                        |
| Eye            | Preview / visibility          |
| Copy           | Copy                          |
| Download       | Export                        |
| Upload         | Import                        |
| Plus           | Create                        |
| Bell           | Notifications                 |
| Question mark  | Help                          |
| Avatar         | Account menu                  |
| Tag            | Discounts / pricing / labels  |
| Truck          | Shipping / fulfillment        |
| Card           | Payments                      |
| Chart          | Analytics                     |
| Megaphone      | Marketing                     |
| Box            | Products / inventory          |
| Users          | Customers / staff             |
| Globe          | Markets / domains / languages |
| Calendar       | Dates / scheduling            |
| Refresh        | Retry / synchronization       |
| Info           | Help / information            |
| Lock           | Security / permissions        |
| Bookmark/pin   | Saved views                   |
| Drag handle    | Reordering                    |

These are **defaults, not absolute assumptions**.

Context overrides the default.

If confidence is low, use the strongest context-supported interpretation and record the assumption.

---

# 7. FUNCTION DEPTH RULE

Never implement only the visible surface of a function.

For any function, think through:

**UI → Interaction → State → Validation → API/Server → Business Logic → Database → Response → UI Update → Related Modules**

Where applicable:

**Authentication → Authorization → Audit → Events → Notifications → Analytics → External Integrations**

A function is not complete until the necessary chain exists.

---

# 8. EXAMPLE: SEARCH

If the screenshot contains a search icon, do not create only:

```html
<button>Search</button>
```

Determine whether it is:

* global search
* page-specific search
* table search
* product search
* customer search
* command palette

If it is a global header search, implement an actual global search system appropriate for Zedhub.

Possible behavior:

* Ctrl/Cmd + K
* `/` shortcut where appropriate
* accessible combobox/dialog
* store-scoped search
* permission-filtered results
* relevant entities
* grouped results
* ranking
* typo tolerance where appropriate
* debounced requests
* cancelable requests
* loading state
* empty state
* error state
* keyboard navigation
* Enter/Escape behavior
* recent searches if supported by product design
* deep links
* search indexing
* index updates
* tenant isolation
* tests

Search actual data.

Do not search a hardcoded array inside the component.

---

# 9. EXAMPLE: DISCOUNTS

If the navigation or interface indicates a Discounts module, treat it as a real commerce domain.

At minimum, determine whether the application needs concepts such as:

* discount type
* percentage discount
* fixed amount discount
* order discount
* product discount
* collection discount
* free shipping
* buy-X-get-Y where supported
* discount code
* automatic discount
* eligible products
* eligible collections
* eligible customers
* customer segments
* minimum order amount
* minimum quantity
* usage limit
* per-customer limit
* start time
* end time
* store timezone
* active
* scheduled
* expired
* disabled
* code uniqueness
* combination rules
* redemption records

The exact implementation must follow the existing Zedhub architecture and the evidence provided by the design.

The backend must:

* persist discounts
* validate rules
* authorize operations
* calculate discounts deterministically
* handle rounding correctly
* handle concurrency
* connect discounts to checkout/cart/order logic
* track redemptions
* update usage counters safely
* expose appropriate list/detail/create/edit actions
* support filtering/searching/pagination
* record relevant audit events

The frontend must provide the states represented or logically required by the feature.

Do not implement a fake discount page.

---

# 10. SCREENSHOT EXTRACTION — READ THE DESIGN PROPERLY

Do not inspect the screenshot only by looking at the entire image once.

When the original screenshot is available:

1. Divide it into overlapping tiles.
2. Use approximately a 3×3 grid.
3. Use around 10% overlap.
4. Upscale small regions where necessary.
5. Inspect every tile.
6. Transcribe exact visible text.
7. Identify every icon.
8. Identify every control.
9. Identify every badge/count/status.
10. Identify visual states.

Do not silently invent text when the screenshot text is readable.

Preserve:

* spelling
* capitalization
* punctuation
* labels
* hierarchy

If the supplied image is too low-resolution to read confidently, mark the relevant interpretation as low-confidence rather than pretending certainty.

---

# 11. SCREENSHOT ZOOM MUST NEVER DETERMINE PRODUCTION SIZE

Some supplied screenshots may have been captured while the browser was zoomed far out.

Do not reproduce that accidental scale.

The screenshot provides:

* proportions
* hierarchy
* relative spacing
* alignment
* composition

The browser's zoom provides **no authority over production CSS dimensions**.

Use normal industry-standard dimensions.

Reference sanity ranges:

### Admin

* page title: ~20–24px
* section heading: ~16–18px
* body/table text: ~13–14px
* labels: ~12–13px
* buttons: ~13–14px text
* primary control height: ~36–40px
* header: ~56–72px
* icons: ~16/20/24px

### Storefront

* body: ~16px
* H1: ~32–56px using fluid sizing where appropriate
* H2: ~24–36px

Do not use text below ~12px unless there is a very specific, justified reason.

Touch targets should remain usable.

The final UI should feel like a professionally designed application at a normal viewport—not like a screenshot that happened to be zoomed out.

---

# 12. SCALE CALIBRATION

When exact visual measurement is necessary, establish a real-world scale.

Use known anchors such as:

* sidebar width: approximately 240–280px expanded
* collapsed sidebar: approximately 64–72px
* header: approximately 56–64px
* primary controls: approximately 36–40px
* mobile controls: approximately 44–48px
* table rows: approximately 44–56px
* admin body text: approximately 13–14px
* storefront body text: approximately 15–18px

Calculate the screenshot scale from multiple anchors.

Do not rely on one measurement.

If anchors disagree materially, investigate the screenshot before implementing.

Preserve the design's **ratios** while using industry-standard absolute dimensions.

Use the project's existing layout/breakpoint conventions when they are sound.

---

# 13. VISUAL DESIGN FIDELITY

Match the supplied design's:

* composition
* hierarchy
* whitespace
* density
* spacing rhythm
* typography
* color
* iconography
* borders
* radius
* shadow
* control shape
* table density
* visual states
* alignment
* content width
* sidebar proportions
* header proportions

Do not replace the design with:

* generic SaaS UI
* generic dashboard cards
* random gradients
* glassmorphism
* excessive rounded corners
* emoji icons
* arbitrary shadows
* giant buttons
* excessive whitespace
* generic AI-generated visual language

Do not "improve" the design just because you personally prefer another style.

Implement the supplied design.

If a design appears technically questionable but is still intentional, preserve it and document the concern rather than silently redesigning it.

---

# 14. DESIGN SYSTEM EXTRACTION

Before building large portions of the interface, identify and reuse a coherent design system.

Extract or derive:

### Typography

* font family
* weight
* size
* line-height
* letter spacing
* hierarchy

### Colors

Use semantic roles such as:

* surface
* surface-raised
* background
* border
* strong border
* text
* muted text
* disabled text
* brand
* brand-hover
* brand-active
* success
* warning
* danger
* info
* focus
* overlay

Where practical, represent colors in:

* HEX
* OKLCH

### Spacing

Establish a consistent spacing scale.

### Components

Identify reusable:

* buttons
* inputs
* selects
* comboboxes
* checkboxes
* radios
* switches
* tabs
* badges
* tables
* pagination
* tooltips
* dropdowns
* dialogs
* drawers
* toasts
* skeletons
* empty states
* date pickers
* uploaders
* charts

Do not implement the same component differently on every page.

Extend the existing component system.

---

# 15. TYPOGRAPHY

Identify the intended typeface from:

* existing project files
* supplied design metadata
* visible letterforms

Do not silently substitute a completely different font.

If the exact typeface is unavailable:

1. identify the strongest candidates
2. select a metrically compatible professional font
3. self-host when practical
4. ensure proper `font-display`
5. avoid layout shift

Do not default to Inter merely because it is convenient.

Do not use a decorative font simply to make the UI feel "designed."

---

# 16. COLOR EXTRACTION

Where original screenshots are available, derive colors from actual samples rather than guessing.

Create semantic design tokens.

Do not introduce additional colors merely because the framework default looks convenient.

All components should consume the shared token system.

Avoid arbitrary one-off values when an existing semantic token already fits.

---

# 17. ACCESSIBILITY

Minimum standard:

**WCAG 2.2 AA**

Ensure:

* semantic HTML
* proper landmarks
* heading order
* keyboard operation
* visible focus
* correct form labels
* `aria-describedby` where needed
* accessible names
* correct dialog semantics
* correct menu semantics
* correct tabs
* correct comboboxes
* logical focus management
* focus restoration
* accessible toasts
* icon-only controls with names/tooltips
* color not being the only information channel
* sufficient contrast
* usable target sizes
* reduced-motion support
* keyboard alternatives for drag interfaces

Data tables should remain usable at narrow widths without causing the whole page to become unusable.

---

# 18. RESPONSIVE DESIGN

A screenshot may show only one viewport.

The implementation must still work at:

* desktop
* laptop
* tablet
* mobile

Do not simply scale desktop down.

Use appropriate transformations such as:

* sidebar → drawer
* table → controlled horizontal scrolling or card representation
* modal → full-screen dialog/bottom sheet
* multi-column → stacked layout
* secondary controls → overflow/menu

Maintain semantic hierarchy and usability.

If mobile behavior had to be inferred rather than copied from screenshots, document it as `INFERRED-UI`.

---

# 19. FUNCTION LEDGER

Before implementation, create:

`docs/zedhub/ledger/<screen>.md`

Record **every meaningful visible element**.

Nothing is skipped merely because it looks small.

For each element capture:

```text
ID
Location
Exact literal / icon
Meaning
Classification
Evidence
Interaction contract
Data/API requirements
Backend requirements
Edge cases
Permissions
Dependencies
Tests
Status
```

---

# 20. ELEMENT CLASSIFICATION

Use these classifications:

### C0 — Decorative

Pure decoration with no interaction.

Examples:

* divider
* decorative illustration
* non-clickable visual element

A logo may still navigate home where product convention requires it.

### C1 — Copy

Static or managed text.

Determine whether it is:

* system/i18n copy
* merchant-editable content
* user-generated content

Do not hardcode merchant-managed content into application code.

### C2 — Navigation

Requires:

* real route
* active state
* permission handling
* deep linking
* state-preserving URLs where appropriate

### C3 — Data Display

Examples:

* statistics
* charts
* tables
* lists
* badges

Must use real data and defined metrics.

### C4 — Input / Search / Filter / Sort

Must support:

* state
* validation
* URL synchronization where appropriate
* backend queries where necessary
* debounce
* request cancellation
* pagination

### C5 — Action

Requires:

* mutation
* validation
* authorization
* success/error handling
* confirmation/undo for destructive actions
* appropriate optimistic behavior
* audit logging where necessary

### C6 — Feature Module

Requires the complete domain:

* schema
* CRUD
* lifecycle/state machine
* business rules
* API/server logic
* permissions
* integration
* admin UI
* relevant storefront impact

### C7 — Cross-Cutting System

Examples:

* global search
* notifications
* authentication
* user profile
* store switching
* help
* language
* currency
* theme
* onboarding

---

# 21. INFER HIDDEN STATES

A screenshot is only one state.

If a visible element implies additional states, implement them.

For example:

### Lists/tables

Potentially:

* loading
* empty
* populated
* error
* retry
* pagination
* sorting
* filtering
* selection
* bulk actions

### Forms

Potentially:

* untouched
* editing
* dirty
* validation error
* submitting
* server error
* success
* conflict/409
* permission denied

### Status badges

Define:

* allowed states
* valid transitions
* who can trigger them

### Toggles

Must:

* persist
* update optimistically only when safe
* rollback on failure

### Create/Add

Usually implies:

* create
* edit
* duplicate where appropriate
* archive/delete where appropriate

### Import/export

Import should support appropriate:

* upload
* parse
* validation
* dry run
* error report
* commit

Export should support:

* job creation
* processing
* resulting file
* download
* failure handling

### File upload

Implement:

* type validation
* size limits
* content validation
* processing
* storage
* cleanup

Never trust extensions alone.

---

# 22. EXISTING CODEBASE AUDIT

Before implementing features, inspect the project.

Create:

`docs/zedhub/AUDIT.md`

Document:

* framework/version
* router
* language
* package manager
* database
* ORM
* migration tool
* authentication
* authorization
* API architecture
* state management
* data fetching
* validation
* styling
* UI kit
* tokens
* icons
* charting
* search
* storage
* email
* background jobs
* test framework
* CI
* environment setup

Then map existing functionality to the screenshots:

```text
EXISTS — COMPLETE
EXISTS — PARTIAL
MISSING
```

Never duplicate functionality that already exists.

Upgrade partial implementations instead.

---

# 23. BASELINE TEST

Before modifying feature code:

Run where available:

* install/build preparation
* typecheck
* lint
* unit tests
* integration tests
* existing E2E tests
* build

Record existing failures before your changes.

Do not later claim that pre-existing failures were caused by your work.

---

# 24. EXTEND, DO NOT REWRITE

Prefer:

**existing architecture + targeted extension**

over:

**delete everything + rebuild**

Do not rewrite the application merely because a new architecture looks cleaner.

Do not replace:

* routing
* authentication
* database
* state management
* component system
* backend structure

unless there is a genuine technical requirement.

Any major refactor must be justified.

Avoid unrelated refactoring.

---

# 25. NO FAKE IMPLEMENTATIONS

The following are prohibited:

* hardcoded production arrays
* fake API responses
* fake database responses
* `Math.random()` data
* fake chart values
* fake loading with `setTimeout`
* fake success messages
* dead buttons
* console-only handlers
* static demo rows
* fake persistence
* "Coming soon" in place of represented functionality
* lorem ipsum
* placeholder business data
* TODO comments
* stub endpoints returning static JSON

If the screenshot contains real functionality, implement the real system.

---

# 26. EXTERNAL SERVICES

If a feature requires an external provider that cannot be configured yet, do not fake the production architecture.

Create:

* provider-agnostic adapter
* interface
* real domain integration
* local/dev test driver
* environment configuration
* explicit setup instructions

Examples:

* payments
* email/SMS
* storage
* shipping carriers
* external search

Document exactly what requires production credentials.

Do not block development merely because production credentials are unavailable.

---

# 27. MULTI-TENANCY

Zedhub is multi-tenant.

Every store-owned entity must be correctly scoped.

Enforce `store_id`/tenant identity at the data layer.

Every:

* query
* mutation
* cache key
* search document
* background job
* file path

must respect tenant isolation.

Do not trust client-provided store IDs.

Never allow cross-store access through an ID alone.

Use:

**entity ID + authorized store context**

for server-side access.

---

# 28. AUTHORIZATION

Every meaningful backend action must have server-side authorization.

Never rely on:

* hidden buttons
* disabled UI
* frontend route guards

as the security boundary.

Implement appropriate permissions such as:

```text
discounts:read
discounts:write
products:read
products:write
orders:read
orders:write
...
```

Use the existing role system where available.

Extend it when required.

---

# 29. MONEY

Never use floating-point arithmetic for business money calculations.

Use:

* integer minor units
* or DECIMAL

with an explicit currency code.

Respect currency exponent rules.

Examples:

* JPY → 0 decimal places
* KWD → 3 decimal places

Define and test rounding behavior.

Never trust prices, totals, tax values, discounts or quantities supplied by the client.

Recalculate sensitive financial values server-side.

---

# 30. TIME

Store timestamps in UTC.

Display them using the store/user timezone according to product rules.

Discount schedules, analytics ranges, order dates, reports and other temporal rules must respect the correct timezone.

Date-range filters must be real.

"Last 30 days" must mean an actual date range, not a visual label.

---

# 31. DATABASE REQUIREMENTS

For every new domain entity consider:

* primary key
* foreign keys
* unique constraints
* check constraints
* indexes
* tenant/store ID
* timestamps
* actor/user ID where useful
* archive/soft-delete strategy where referenced
* concurrency considerations

Every query path should have appropriate indexing.

Do not create unbounded list queries for production datasets.

Use pagination.

Use cursor/keyset pagination where appropriate.

---

# 32. DATA INTEGRITY

For commerce-critical operations use:

* transactions
* atomic updates
* concurrency protection
* optimistic locking where appropriate
* idempotency keys for sensitive requests
* safe webhook handling
* race-safe counters

Examples include:

* inventory
* payment
* order creation
* discount usage
* webhook processing

Do not assume two users can never perform the same operation simultaneously.

---

# 33. BACKEND VALIDATION

Use a shared validation model where appropriate.

Validate on the server.

Reject:

* unknown fields
* invalid IDs
* invalid values
* unauthorized entities
* malformed input

Frontend validation improves UX.

It does not replace backend validation.

---

# 34. LISTS, SEARCH, SORTING AND FILTERING

For production data:

* paginate
* allowlist sortable fields
* validate filters
* index query paths
* avoid full table scans when inappropriate
* debounce search
* cancel obsolete requests
* scope results to the current store and permissions

Counts/statistics must agree with the same underlying dataset represented by the screen.

---

# 35. EVENTS AND CROSS-MODULE INTEGRATION

Features must not exist as isolated islands.

Where appropriate, use domain events for operations such as:

```text
product.created
product.updated
inventory.changed
discount.created
discount.updated
order.created
order.paid
order.refunded
customer.created
...
```

Connect events to relevant:

* notifications
* search indexing
* analytics
* webhooks
* integrations
* derived state

The exact event architecture should fit the existing stack.

---

# 36. EXAMPLE OF CROSS-FEATURE THINKING

If a discount is created:

It is not enough to show it in the Discounts page.

Where relevant:

**Discount**
→ cart
→ checkout
→ order
→ redemption tracking
→ analytics
→ customer eligibility
→ inventory/order calculations where affected

Similarly:

**Inventory change**
→ product availability
→ storefront
→ order processing
→ stock counts
→ notifications/alerts where applicable

Every feature must be integrated into the actual product graph.

---

# 37. FRONTEND DEFINITION OF DONE

Every interactive screen should handle appropriate:

* default
* hover
* focus
* active
* disabled
* loading
* empty
* error
* retry
* success
* partial
* permission denied

Do not create unnecessary decorative states.

Implement meaningful states based on real behavior.

---

# 38. FORM DEFINITION OF DONE

Forms must support:

* semantic labels
* correct input types
* validation
* inline field errors
* server-side validation
* submit loading
* disabled state
* preserving user input on failure
* success feedback
* server failure
* conflict handling where applicable
* unsaved-changes protection where appropriate

Focus the first invalid field.

Allow:

* paste
* password managers
* normal keyboard operation

---

# 39. UI DATA MUST BE REAL

If a screen displays:

* sales
* revenue
* customer counts
* inventory
* order counts
* discount usage
* conversion rates
* charts

the numbers must be calculated from actual data.

Define the metric.

For example:

* date range
* timezone
* currency
* refunds
* cancellations
* order status exclusions

Do not display numbers simply because they make the screenshot look right.

---

# 40. TABLES AND LISTS

Tables must connect to actual domain data.

Where justified by the design/product:

* search
* filter
* sort
* pagination
* selection
* bulk actions
* row actions
* status
* export
* saved views
* empty state
* loading state
* error state

Never populate production routes with static screenshot rows.

---

# 41. NAVIGATION

Every visible navigation entry must be evaluated.

Determine:

* route
* module
* permissions
* active state
* nested navigation
* breadcrumbs
* deep linking
* query state
* responsive behavior

Navigation should lead to real functionality.

Do not create empty pages solely to satisfy visual similarity.

---

# 42. MODULES REFERENCED BUT NOT SHOWN

If a screenshot references a clearly identifiable module but no detailed screen is provided, do not create dead navigation.

Implement the underlying module to an appropriate **Shopify-parity level** using:

* the extracted Zedhub design system
* existing application architecture
* domain dependencies
* industry-standard admin UX

Mark those UI decisions as:

`INFERRED-UI`

in the ledger and progress documentation.

Do not randomly invent unrelated features.

---

# 43. DEPENDENCY ORDER

Where domain dependencies matter, determine the correct implementation order.

A typical example is:

**Products/Inventory → Collections → Customers → Shipping/Taxes → Cart → Discounts → Checkout/Payments → Orders/Fulfillment → Analytics → Marketing**

This is only a dependency heuristic.

Use the actual Zedhub architecture to determine the correct order.

Do not create downstream functionality that depends on non-existent data structures without implementing those dependencies.

---

# 44. COMPONENT ARCHITECTURE

Reuse existing primitives.

Do not create one-off versions of the same:

* button
* input
* table
* dialog
* dropdown
* badge
* tooltip
* card
* pagination

unless the visual design genuinely requires a distinct component.

Build reusable primitives first.

Then compose pages from them.

---

# 45. PERFORMANCE

Maintain production performance.

Avoid:

* unnecessary client-side rendering
* huge client datasets
* repeated requests
* request waterfalls
* unnecessary global state
* expensive rerenders
* unoptimized images
* memory leaks

Where appropriate:

* server-render data
* cache
* invalidate correctly
* lazy load
* code split
* virtualize long lists
* debounce search
* reserve image dimensions
* optimize image formats

Use actual project constraints rather than blindly applying framework patterns.

---

# 46. PERFORMANCE TARGETS

Use these as practical targets for critical routes:

* LCP ≤ 2.5s
* INP ≤ 200ms
* CLS ≤ 0.1

Treat these as engineering targets, not excuses to distort the visual design.

---

# 47. SECURITY

Apply appropriate OWASP-grade security practices.

Check for:

* IDOR
* broken authorization
* injection
* XSS
* CSRF where relevant
* SSRF
* insecure uploads
* rate-limit issues
* secret exposure
* excessive PII
* unsafe rich text
* insecure webhooks
* client-trusted financial data
* client-trusted permissions

Use secure server-side checks.

Never assume frontend restrictions provide security.

---

# 48. OBSERVABILITY

For meaningful backend operations use consistent:

* structured logs
* request IDs
* store/tenant IDs
* error formats
* audit logs for sensitive staff actions

Do not swallow exceptions silently.

Do not turn backend failures into fake success states.

---

# 49. TESTING

Every meaningful feature should be tested at the appropriate level.

### Unit tests

For:

* business rules
* calculations
* validation
* state transitions
* money logic
* discount logic

### Integration tests

For:

* API
* database operations
* authorization
* tenant isolation
* permission denial
* transactions

### E2E tests

For complete user workflows.

Examples:

**Create → Save → Refresh → Edit → Save → Verify**

**Create discount → Apply at checkout → Place order → Verify redemption**

**Search → select result → navigate**

**Filter → inspect results → clear filter**

---

# 50. VISUAL VERIFICATION

After implementation, actually run the application.

Where browser tooling exists:

1. Open the route.
2. Set the intended viewport.
3. Ensure the actual fonts are loaded.
4. Disable animation for baseline comparison.
5. Capture screenshots.
6. Compare them against the supplied screenshots.
7. Overlay them where possible.
8. Identify deviations.

Check:

* x/y position
* spacing
* width
* height
* font size
* font weight
* line-height
* icon size
* border
* radius
* shadow
* color
* visual density
* alignment

Do not claim visual parity merely because the page looks "close."

---

# 51. VISUAL ACCEPTANCE

Use the calibrated scale and the actual design proportions.

As a practical verification target:

* major block positions: approximately ±4px
* internal spacing: approximately ±2px
* typography: match derived scale
* colors: match established tokens
* icon style and proportions: match the supplied design

These are targets for serious visual comparison, not permission to distort the design.

---

# 52. FUNCTIONAL VERIFICATION

Execute every interaction defined in the function ledger.

Examples:

### Search

Open → enter query → request → results → select → destination → clear → original state.

### Create

Open → enter → validate → submit → persist → success → list update → refresh → confirm persistence.

### Edit

Open → modify → validate → save → persist → UI update → refresh → verify.

### Delete

Trigger → confirm → backend mutation → database change → UI update → refresh → verify.

### Filter

Open → configure → fetch → display → active state → clear → original result.

### Toggle

Change → persist → refresh → verify.

### Navigation

Click → correct route → correct active state → correct data → browser history works.

---

# 53. SEED DATA FOR VISUAL TESTING

Create development-only seed data where necessary to reproduce the states shown in the screenshot:

* names
* counts
* statuses
* dates
* products
* customers
* orders
* discounts
* etc.

Seed scripts must:

* be development/test only
* not be imported into production application code
* not affect production databases

This lets visual comparison use realistic data rather than hardcoded UI arrays.

---

# 54. DEVELOPMENT DATABASE SAFETY

Never perform destructive operations on production or unknown remote databases.

Use:

* local DB
* test DB
* isolated development environment

for:

* migrations
* seeds
* destructive experiments
* automated tests

If Git is available:

* use a feature branch
* commit coherent vertical slices
* do not modify `main` unnecessarily
* do not push without authorization

---

# 55. VERTICAL SLICE DEVELOPMENT

Implement by **complete user-visible capability**, not by disconnected layers.

Example:

Do not do:

```text
all frontend first
then all backend later
then maybe tests
```

Instead:

```text
Domain model
→ migration
→ business logic
→ tests
→ API/server logic
→ authorization
→ UI
→ loading/error/empty states
→ accessibility
→ visual verification
→ E2E
→ ledger status
```

Each completed slice should be independently usable.

---

# 56. DO NOT PARTIALLY WIRE FEATURES

Never leave:

* frontend without backend
* backend without UI
* route without content
* search without actual search
* filters without query logic
* forms without persistence
* charts without real data
* actions without authorization
* database models without domain behavior

A slice is either:

* implemented
* implemented and verified
* blocked for a documented external reason

It is not "done" because the interface exists.

---

# 57. STORE FRONTEND VS ADMIN FRONTEND

Recognize the difference between:

### Admin

Typical characteristics:

* dense information
* compact typography
* tables
* controls
* management workflows

### Storefront

Typical characteristics:

* larger typography
* conversion-focused hierarchy
* product imagery
* semantic SEO
* structured data
* responsive commerce UX

Do not force the admin design system onto storefront pages where it does not belong.

Use shared tokens while preserving distinct UX requirements.

---

# 58. STOREFRONT REQUIREMENTS

Where storefront functionality is represented:

* semantic HTML
* responsive behavior
* metadata
* canonical URLs
* JSON-LD where appropriate
* Product structured data
* BreadcrumbList where appropriate
* optimized images
* actual product data
* real cart behavior
* real checkout integration
* stored merchant-editable content where the product supports it

---

# 59. COPY AND CONTENT

Do not replace supplied content with:

* Lorem ipsum
* invented marketing language
* fake metrics
* random placeholders

If the content is merchant-managed, model it as data.

If it is application copy, use the existing i18n/system structure.

Preserve exact screenshot wording wherever that wording is part of the intended design.

---

# 60. NO UNAUTHORIZED REDESIGN

Do not:

* change the layout because you think it is cleaner
* substitute components because they are easier
* change typography because another font is more popular
* add gradients
* add cards everywhere
* make everything rounded
* introduce a new design language
* copy Shopify's visual design wholesale
* turn Zedhub into a generic SaaS dashboard

The goal is:

**Zedhub's design implemented faithfully and professionally.**

---

# 61. ACCESSIBLE DRAG INTERACTION

If the screenshot implies:

* drag-and-drop
* reordering
* sortable items

implement the real persistence of ordering.

Also provide a non-drag alternative where necessary for accessibility.

Do not make drag visually work while failing to persist the result.

---

# 62. NOTIFICATIONS

If the interface contains a bell/notification system, determine whether the product requires:

* notification model
* notification type
* payload
* user/store relation
* read/unread state
* mark as read
* mark all read
* preferences
* realtime updates where appropriate
* polling fallback
* permission handling

Do not make the bell icon decorative if the product clearly represents notifications.

---

# 63. PROFILE / ACCOUNT

If an avatar/account menu is visible, determine the actual required operations.

Potentially:

* profile
* preferences
* password
* authentication
* 2FA
* sessions
* roles
* logout
* logout everywhere

Use the existing authentication architecture.

Do not create an isolated fake profile dropdown.

---

# 64. SETTINGS

If a settings control appears, determine the actual setting domain.

Settings must:

* load persisted state
* validate changes
* save
* handle failures
* reflect current values
* enforce appropriate permissions

Do not build a static settings page.

---

# 65. EXPORT / IMPORT

Where these capabilities are visible or implied:

### Export

Use appropriate asynchronous processing for large data.

Provide:

* export request
* job status
* generated file
* notification or download
* failure state

### Import

Provide:

* upload
* parsing
* validation
* dry-run/report
* commit
* error reporting

Do not blindly import malformed data.

---

# 66. UPLOADS

For file uploads:

* validate size
* validate file type
* inspect actual file content where security requires it
* process/resize where necessary
* store safely
* generate URLs
* clean up orphaned files

Do not trust filename extension alone.

---

# 67. SEARCH INDEXING

If search is substantial enough to require an index:

* index relevant entities
* scope documents by store
* respect permissions
* update indexes on create/update/delete
* support backfill
* handle failed jobs
* avoid stale search where practical

Use whatever technology fits the existing project.

Do not introduce a new search engine unless justified.

---

# 68. REPORTING AND ANALYTICS

Analytics must be based on actual stored data.

Metrics need explicit definitions.

For every metric, define:

* source records
* date range
* timezone
* included statuses
* treatment of refunds/cancellations
* currency behavior
* aggregation logic

Do not use decorative chart values.

---

# 69. ERROR HANDLING

Errors must be real and understandable.

Do not:

* swallow errors
* always return success
* display misleading messages
* mutate UI without confirming backend success

Use a consistent error shape.

Show appropriate user-facing errors.

Log useful server-side diagnostics.

---

# 70. PROGRESS DOCUMENTATION

Maintain:

`docs/zedhub/PROGRESS.md`

with:

### Status

What is implemented.

### Assumptions

What was inferred.

### Deviations

How/why visual or functional behavior differs from source material.

### Backlog

Known remaining work and dependencies.

### Verification

What was actually tested.

Never write:

> "Should work."

Only claim:

> "Verified"

when an actual command/test/browser flow was executed and its output was inspected.

---

# 71. AUDIT DOCUMENTATION

Maintain:

`docs/zedhub/AUDIT.md`

Include:

* stack
* architecture
* current modules
* current features
* design system
* baseline test results
* existing problems
* relevant technical decisions
* screenshot calibration
* inferred behavior

---

# 72. FUNCTION LEDGER STATUS

Every ledger item should ultimately have a status such as:

* Not Started
* In Progress
* Implemented — Unverified
* Verified
* Blocked
* Backlog

Do not mark something Verified without actual verification evidence.

---

# 73. SESSION RESUME PROTOCOL

At the beginning of every subsequent session:

1. Read `AUDIT.md`.
2. Read `PROGRESS.md`.
3. Read the relevant function ledger.
4. Check the first non-verified item.
5. Continue from there.

Do not redo already verified work unless a new requirement invalidates it.

---

# 74. FINAL QUALITY GATE

Before declaring completion, verify all of the following.

## VISUAL

* screenshot structure matches
* layout matches
* spacing matches
* typography matches
* scale is industry-standard
* colors match
* icons match
* hierarchy matches
* states match

## FUNCTIONAL

* every functional icon works
* every navigation item works
* every meaningful button works
* every form submits
* every list uses real data
* search is real
* filters are real
* sorting is real
* CRUD is real
* persistence works
* refresh works
* errors work
* empty states work

## BACKEND

* schema exists where required
* API/server logic exists
* validation exists
* authorization exists
* tenant isolation exists
* business logic exists
* cross-module integration exists
* concurrency is handled where necessary

## SECURITY

* no IDOR
* no client-trusted permissions
* no client-trusted prices
* safe inputs
* safe file uploads
* appropriate CSRF/rate limiting protections
* safe external URL handling
* secrets remain server-side

## ACCESSIBILITY

* keyboard works
* focus works
* semantic structure works
* labels work
* dialogs/menus work
* contrast passes
* reduced motion is supported

## PERFORMANCE

* no obvious request waterfalls
* no unbounded data
* appropriate caching
* appropriate loading
* optimized images
* acceptable Core Web Vitals

## VERIFICATION

Run, where supported:

* typecheck
* lint
* unit tests
* integration tests
* E2E tests
* build
* accessibility audit
* visual comparison
* performance audit

Do not claim successful verification without actual execution.

---

# 75. HARD-BANNED BEHAVIOR

The following means the implementation has failed:

* UI-only delivery
* static screenshot recreation
* dead icons
* dead buttons
* fake search
* fake filters
* fake charts
* fake backend
* fake persistence
* hardcoded production data
* static API stubs
* placeholder feature pages
* "Coming soon" instead of represented functionality
* lorem ipsum
* generic AI UI
* redesigning the supplied interface
* shrinking production UI to screenshot zoom
* floating-point money calculations
* client-trusted prices
* client-trusted permissions
* cross-tenant data access
* unbounded queries
* N+1 query patterns where avoidable
* swallowed exceptions
* inaccessible interactions
* unnecessary unrelated refactors
* claiming completion without verification

---

# 76. DEFINITION OF DONE

The task is complete only when:

> **THE SCREENSHOT IS VISUALLY REPRODUCED AT NORMAL INDUSTRY SCALE, EVERY REPRESENTED FUNCTION HAS BEEN SEMANTICALLY IDENTIFIED, EVERY MEANINGFUL INTERACTION WORKS, THE NECESSARY BACKEND AND DATABASE LOGIC EXISTS, DATA PERSISTS, RELATED MODULES INTEGRATE CORRECTLY, SECURITY AND ACCESSIBILITY ARE HANDLED, AND THE RESULT HAS BEEN ACTUALLY TESTED AND VERIFIED.**

The screenshot is not the product.

The screenshot is evidence of the product.

Your responsibility is to reconstruct the **actual working product represented by that evidence**.

---

# RUN BRIEF

Fill this section for each implementation run.

## Screenshot files

```text
file:
screen/section:
device:
browser zoom:
state shown:
```

Repeat for every screenshot.

## Known design facts

```text
font:
brand colors:
icon set:
dark mode:
known breakpoints:
```

## External providers

```text
payments:
shipping:
email/SMS:
storage:
search:
```

## Scope

```text
Example:
Header + Sidebar + Dashboard + Discounts
```

## Review gate

```text
off
```

Set to:

```text
on
```

if the implementation should stop after the audit + screenshot analysis + function ledger for human review.

---

# EXECUTION ORDER

Always work in this order:

## PHASE 0

Audit the existing codebase.

## PHASE 1

Inspect and measure screenshots.

## PHASE 2

Calibrate screenshot scale.

## PHASE 3

Extract design tokens.

## PHASE 4

Create the function ledger.

## PHASE 5

Map screenshot elements to existing/new functionality.

## PHASE 6

Resolve dependencies and assumptions.

## PHASE 7

Implement vertical slices end-to-end.

## PHASE 8

Connect cross-feature behavior.

## PHASE 9

Match visual design precisely.

## PHASE 10

Run accessibility/security/performance checks.

## PHASE 11

Run unit/integration/E2E tests.

## PHASE 12

Run visual comparison.

## PHASE 13

Update `PROGRESS.md`, `AUDIT.md`, and ledgers.

## PHASE 14

Report only what was actually implemented and verified.

---

# START CONDITION

Do not immediately start writing random UI code.

**Begin by inspecting the existing Zedhub codebase and the provided screenshots.**

Do not guess about the existing architecture.

Do not guess about existing functionality.

Do not interpret screenshot zoom as production CSS scale.

Do not implement only the visible frontend.

Build the actual product represented by the design.
