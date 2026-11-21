# Open-source reuse and license review

**Review date:** 15 November 2026. This is an engineering screening, not legal advice. Verify the exact commit, repository-level license, per-directory exceptions, dependencies and trademarks before copying code into a commercial SaaS.

## Best-fit candidates

| Project | License information found | Potential use in Axes Hub | Decision |
|---|---|---|---|
| [Puck](https://github.com/puckeditor/puck) | MIT | React visual editor primitives for Blocks/AxesBuilder extension | Strong candidate. Integrate only if it complements the existing AxesBuilder model; preserve MIT notice. |
| [GrowthBook](https://github.com/growthbook/growthbook) | Core mostly MIT; enterprise directories separately licensed | Experiment assignment/SDK/statistics for Split | Candidate after reviewing exact files. Exclude enterprise directories and verify SDK fit. |
| [Umami](https://github.com/umami-software/umami) | MIT | Analytics collection and reporting patterns for Pulse | Use selectively; full app introduces its own runtime/data model. Preserve notice. |
| [Chatwoot](https://github.com/chatwoot/chatwoot) | Core outside `enterprise/` is MIT; enterprise directory separately licensed | Desk/Ping conversation patterns or a bounded widget component | Candidate for selective reuse only. Full product is a separate Rails/Vue application with operational dependencies. |
| [Meilisearch](https://github.com/meilisearch/meilisearch) | Mixed: Community Edition MIT; Enterprise Edition BUSL/commercial | Optional advanced search engine for Find | Not a default dependency. The Community Edition is self-hostable, but it requires separate compute/deployment and Enterprise code is restricted. PostgreSQL FTS is the default. |
| [Medusa](https://github.com/medusajs/medusa) | Core MIT; Enterprise materials separately licensed | Commerce concepts/modules for Stack/Return | Reference selectively. Do not add a second commerce framework or copy Enterprise code. |
| [web-push](https://github.com/web-push-libs/web-push) | MPL-2.0 | Web Push sender for Signal | Check Cloudflare Workers compatibility and comply with MPL terms. Do not mislabel as MIT. |

## Projects not approved for copy-and-paste into proprietary Axes Hub modules

| Project | License / concern | Recommendation |
|---|---|---|
| [Formbricks](https://github.com/formbricks/formbricks) | AGPLv3 core with separately licensed enterprise paths; its own licensing documentation says it does not offer white-labeling and does not permit simply taking parts such as its survey editor into another product | Do not copy/white-label into Capture. Build a focused native form engine unless a suitable commercial license is obtained. |
| [listmonk](https://github.com/knadh/listmonk) | AGPLv3; standalone Go app with PostgreSQL dependency | Do not transplant into Flow. Treat as a separate product only if Axes Hub is prepared for AGPL compliance and separate deployment. Email delivery still needs SMTP/provider infrastructure. |
| [Mautic](https://github.com/mautic/mautic) | GPLv3; full PHP marketing automation application | Reference workflow features only. Do not merge code into a proprietary Node/Next.js module without legal review. |
| WooCommerce plugin ecosystem | Many plugins are GPL/GPL-compatible and written for PHP/WordPress | Do not copy PHP plugin source into TypeScript and assume the license disappears. Reimplement behavior from requirements or review source-specific obligations. |

## Reuse procedure required before any code is copied

1. Record the exact repository URL, commit hash, file paths and author/copyright notices.
2. Inspect the root license and every nested license/enterprise directory covering the chosen paths.
3. Inspect transitive dependencies and bundled assets. A repository's top-level badge does not prove every file has the same license.
4. Classify the reuse: dependency, unmodified component, modified source file, copied snippet, design reference or behavioral reference.
5. Preserve notices and license text. For copyleft licenses, determine whether distribution or network-access obligations affect Axes Hub's delivery model.
6. Record modifications, source origin and upgrade strategy in a third-party notices file.
7. Run security review and maintenance review. An open-source project still has vulnerabilities, upgrades and operational costs.

## Important technical distinction

“Open source” does not mean “drop-in”, “free to host”, “compatible with Cloudflare Workers”, “free to send emails”, or “safe to rebrand”. A full Rails, PHP, Go or self-hosted analytics project can cost more in compute and maintenance than implementing the narrow feature natively. Prefer small reusable libraries and isolated components over adopting a second platform.
