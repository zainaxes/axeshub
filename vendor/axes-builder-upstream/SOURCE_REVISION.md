# Upstream Source Revision Record

- **Repository URL:** `https://github.com/odoo/odoo`
- **Branch:** `19.0` (Community Edition)
- **Exact Pinned Commit SHA:** `40e9be2b5ab8828bdab450fb6c8c40f2104a36a6`
- **Retrieval Date:** `2026-11-11`
- **Relevant Addon Directories:**
  - `addons/html_editor/static/src/`
  - `addons/html_builder/static/src/`
  - `addons/website/views/snippets/`
  - `addons/website/static/src/builder/`
- **OWL Package:** `@odoo/owl@2.8.3` (`npm`, integrity `sha512-DbVDXISsfBGV1siB0Em/eXo2P0n7ZwFEe3qoQM3gQ4rlZHCWCSxA2hH+MaHSN0RYBEjxtxAPtwJ227nkhhjqgQ==`, license `LGPL-3.0-only`)
- **License Audit Result:** Odoo Community `19.0` core addons (`html_editor`, `html_builder`, `website`) are licensed under **LGPL-3.0** (`LICENSES/LGPL-3.0.txt`). Proprietary Enterprise addons, paid themes, and Odoo-hosted media assets are strictly excluded.
- **Local Modifications:** None to the raw reference files in `vendor/axes-builder-upstream/upstream/`. Standalone TypeScript + OWL runtime adaptations live in `src/lib/axes-builder/` with all Odoo server/RPC/Python assumptions replaced by typed Axes platform adapters.
