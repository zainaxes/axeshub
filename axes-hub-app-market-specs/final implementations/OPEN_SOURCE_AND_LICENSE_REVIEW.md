# Open-source reuse and license review

**Review date:** 15 November 2026. This is an engineering screening, not legal advice or a substitute for reviewing the exact source files before use. Upstream branches and licenses can change; the coding agent must re-check the pinned commit and every nested license at implementation time.

## Decision rule

Reuse focused libraries, components or algorithms when they fit the existing Axes Hub stack and meaningfully reduce engineering risk. Do not transplant a whole application merely because it is open source. A project can be legally reusable yet operationally unsuitable for Next.js on Cloudflare Workers, too expensive to self-host, or architecturally duplicative.

## Candidates worth evaluating

| Project | Current licensing signal | Possible Axes Hub use | Engineering decision |
|---|---|---|---|
| [Puck](https://github.com/puckeditor/puck) | MIT; official docs describe a modular React editor that works with Next.js. | Blocks integration inside AxesBuilder. | Best candidate for a proof-of-concept. Preserve Puck notices and test its document schema against AxesBuilder before adoption. It must not become a second page editor. |
| [GrowthBook](https://github.com/growthbook/growthbook) | Repository is mixed: content outside listed enterprise directories is MIT; listed enterprise directories use the GrowthBook Enterprise License. | Split assignment/statistical patterns or a verified MIT-only package. | Consider only exact MIT paths or separately licensed SDKs after inspection. Exclude enterprise paths. Validate statistical outputs independently. |
| [Umami](https://github.com/umami-software/umami) | Upstream LICENSE states MIT. | Pulse event collection and aggregation patterns. | Study selectively. Do not add a second analytics database/server by default; preserve notices for copied code. |
| [Chatwoot](https://github.com/chatwoot/chatwoot) | Upstream LICENSE says files outside `enterprise/` and third-party exceptions are MIT; `enterprise/` has a separate license. | Desk inbox or Ping conversation patterns. | Candidate for selective MIT-only review, not a drop-in Next.js/Workers app. Its full runtime is operationally heavy for the current stack. |
| [Meilisearch](https://github.com/meilisearch/meilisearch) | Mixed license: Community Edition is MIT; Enterprise Edition is under BUSL/commercial terms. | Find search engine, only if PostgreSQL search is inadequate. | Not a default dependency. A separate self-hosted engine has compute, RAM, persistence and backup costs. Begin with existing PostgreSQL full-text/trigram search. |
| [web-push](https://github.com/web-push-libs/web-push) | MPL-2.0. | Signal Web Push implementation reference/library. | Do not assume Node packages run unchanged in Cloudflare Workers. Check runtime compatibility and MPL file-level obligations before use or modification. |
| [Medusa](https://github.com/medusajs/medusa) | Do not rely on a single repo badge; inspect the pinned version, packages and any enterprise exceptions. | Commerce domain concepts for Stack and Return. | Reference behavior only unless a small library is proven compatible. Do not introduce another commerce core or copy code without a file-level license review. |

## Do not copy by default

| Project | Licensing / architecture risk | Decision |
|---|---|---|
| [Formbricks](https://github.com/formbricks/formbricks) | Its repository is mixed: core portions are AGPLv3 and specified packages have separate MIT licenses; enterprise paths have further terms. | Build Capture natively unless a specific package is proven MIT-compatible and independently useful. Do not copy the app/editor as a whole. |
| [listmonk](https://github.com/knadh/listmonk) | AGPLv3; standalone Go app with PostgreSQL and separate deployment model. | Do not transplant into Flow. A separate service would need explicit AGPL analysis, hosting and mail-delivery operations. |
| [Mautic](https://github.com/mautic/mautic) | Confirm the exact pinned repository license and plugin dependencies before any reuse; the full platform is a separate PHP application. | Use as a product-behavior reference only for now. Do not merge its source into Axes Hub without a specific legal and architecture review. |
| WooCommerce plugin ecosystem | Plugin licenses and code dependencies vary; most plugins target PHP/WordPress and may impose copyleft obligations. | Do not copy PHP source into TypeScript and assume the license no longer applies. Reimplement from requirements or review each source component. |

## Mandatory review before copying or adding a dependency

1. Pin the exact tag/commit and record repository URL, file paths and upstream author.
2. Inspect the root license, nested `LICENSE` files, enterprise directories, headers, generated assets and all relevant dependencies.
3. Confirm whether the intended use is an installed dependency, copied source, modified source, snippet, design reference or behavioral reference.
4. Check copyleft/source-disclosure obligations for distribution and network use with qualified legal advice where needed. Do not treat this document as legal clearance.
5. Preserve copyright and license notices. Record source, commit, path, license, modifications and notices in `THIRD_PARTY_NOTICES.md`.
6. Review maintenance activity, known vulnerabilities, dependency weight, runtime APIs, build output and resource footprint.
7. Add a test proving the reused component works with Axes Hub's tenant model, permissions, accessibility and deployment target.

## Runtime and cost reality

The user's current Cloudflare Workers Free plan is not unlimited. Cloudflare's published limits page currently lists 100,000 requests/day, 10 ms CPU per HTTP request, 128 MB memory, 50 subrequests/request and five Cron Triggers per account. Re-check before deployment because limits and plan terms can change. See [Cloudflare Workers limits](https://developers.cloudflare.com/workers/platform/limits/).

“Open source” does not provide carrier tracking data, SMTP delivery, SMS, browser-push delivery guarantees, realtime network capacity, unlimited database storage or unlimited compute. Every provider-facing app must expose configuration, connection tests, quotas, retry state and a graceful unavailable state. Use one central scheduler and queue rather than one scheduled resource per app.
