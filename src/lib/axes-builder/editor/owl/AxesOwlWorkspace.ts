/* eslint-disable react-hooks/rules-of-hooks, react/no-direct-mutation-state */
import {
  Component,
  markup,
  onMounted,
  onWillUnmount,
  useExternalListener,
  useState,
  xml,
} from "@odoo/owl";
import type { PublicProduct } from "@/lib/types";
import type { AxesBlockNode, AxesBreakpoint, AxesPageDocument } from "../../types/document";
import type { AxesEditorState } from "../../types/editor";
import type { AxesRuntimeContext } from "../../runtime/runtime-context";
import {
  canAcceptChild,
  getBlockDefinition,
  getPaletteBlockDefinitions,
} from "../../blocks/registry";
import type { AxesOptionField } from "../../blocks/options/option-schemas";
import { blockStylesToCssDeclarations } from "../../serialization/sanitize-css";
import { renderAxesDocument } from "../../serialization/render-document";
import { createEmptyAxesDocument } from "../../schema/migrations";
import { normalizeEmbedUrl, sanitizeRichTextHtml, sanitizeUrl } from "../../serialization/sanitize-html";
import { findNodeLocation } from "../application/document-ops";
import { promptDialog } from "@/components/ui/feedback";

interface WorkspaceProps {
  runtimeContext: AxesRuntimeContext;
  hostElement: HTMLElement;
}

export const AXES_OWL_SUBTEMPLATES = `<templates>
    <t t-name="axes_render_structure_node">
      <!-- HERO COVER -->
      <t t-if="block.type === 'hero-cover'">
        <section t-att-style="getHeroInlineStyle(block)">
          <p
            style="font-size:11px; letter-spacing:0.14em; text-transform:uppercase; font-weight:700; margin:0 0 8px;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineProp(block.id, 'eyebrow', ev.target.innerText)"
          ><t t-esc="block.props.eyebrow || ''"/></p>
          <h1
            style="font-size:2.4rem; font-weight:800; line-height:1.1; margin:0 0 12px;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineProp(block.id, 'heading', ev.target.innerText)"
          ><t t-esc="block.props.heading || ''"/></h1>
          <div
            style="max-width:620px; margin:0 auto 18px; opacity:0.9;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineRichProp(block.id, 'subheading', ev.target.innerHTML)"
          ><t t-out="safeMarkup(block.props.subheading)"/></div>
          <span
            t-if="block.props.ctaLabel"
            style="display:inline-block; padding:10px 20px; border-radius:7px; background:#ffffff; color:#111111; font-size:13px; font-weight:700;"
          ><t t-esc="block.props.ctaLabel"/></span>
          <t t-call="axes_render_inner_children"><t t-set="parentBlock" t-value="block"/></t>
        </section>
      </t>

      <!-- BANNER STRIP -->
      <t t-elif="block.type === 'banner-strip'">
        <section style="padding:28px 24px; display:flex; align-items:center; justify-content:space-between; gap:16px; flex-wrap:wrap;">
          <div>
            <h2
              style="font-size:1.35rem; font-weight:700; margin:0 0 4px;"
              contenteditable="true"
              t-on-blur="(ev) => this.commitInlineProp(block.id, 'heading', ev.target.innerText)"
            ><t t-esc="block.props.heading || ''"/></h2>
            <div
              style="font-size:14px;"
              contenteditable="true"
              t-on-blur="(ev) => this.commitInlineRichProp(block.id, 'body', ev.target.innerHTML)"
            ><t t-out="safeMarkup(block.props.body)"/></div>
          </div>
          <span
            t-if="block.props.ctaLabel"
            style="display:inline-block; padding:9px 18px; border-radius:6px; background:#111111; color:#ffffff; font-size:12px; font-weight:600;"
          ><t t-esc="block.props.ctaLabel"/></span>
        </section>
      </t>

      <!-- COLUMNS GRID -->
      <t t-elif="block.type === 'columns-grid'">
        <section style="padding:36px 24px;">
          <h2
            style="font-size:1.5rem; font-weight:700; margin:0 0 18px;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineProp(block.id, 'heading', ev.target.innerText)"
          ><t t-esc="block.props.heading || ''"/></h2>
          <div style="display:grid; grid-template-columns:repeat(12, minmax(0, 1fr)); gap:16px;">
            <t t-foreach="block.children || []" t-as="col" t-key="col.id">
              <div
                t-attf-class="axes-node-shell {{ state.editor.selection.selectedNodeId === col.id ? 'is-selected' : '' }}"
                t-att-style="getColumnWrapperStyle(col)"
                t-on-click.stop="() => this.selectNode(col.id)"
              >
                <div class="axes-node-toolbar" t-if="state.editor.selection.selectedNodeId === col.id">
                  <span>Col (<t t-esc="getColumnSpan(col)"/>/12)</span>
                  <button type="button" t-on-click.stop="() => this.adjustColumnSpan(col, -1)">-</button>
                  <button type="button" t-on-click.stop="() => this.adjustColumnSpan(col, 1)">+</button>
                  <button type="button" t-on-click.stop="() => this.duplicateBlock(col.id)">Copy</button>
                  <button type="button" class="is-danger" t-on-click.stop="() => this.deleteBlock(col.id)">Del</button>
                </div>

                <h3
                  style="font-size:1.1rem; font-weight:600; margin:0 0 6px;"
                  contenteditable="true"
                  t-on-blur="(ev) => this.commitInlineProp(col.id, 'title', ev.target.innerText)"
                ><t t-esc="col.props.title || ''"/></h3>
                <div
                  style="font-size:13px;"
                  contenteditable="true"
                  t-on-blur="(ev) => this.commitInlineRichProp(col.id, 'body', ev.target.innerHTML)"
                ><t t-out="safeMarkup(col.props.body)"/></div>

                <t t-call="axes_render_inner_children"><t t-set="parentBlock" t-value="col"/></t>

                <!-- Interactive Column Resize Grip -->
                <div
                  class="axes-col-resize-handle"
                  title="Drag horizontally to resize column span"
                  t-on-mousedown.stop="(ev) => this.startColumnResize(ev, col)"
                />
              </div>
            </t>
          </div>
        </section>
      </t>

      <!-- TEXT & IMAGE SPLIT -->
      <t t-elif="block.type === 'text-image'">
        <section style="padding:40px 24px; display:grid; grid-template-columns:repeat(auto-fit, minmax(260px, 1fr)); gap:24px; align-items:center;">
          <div t-attf-style="order: {{ block.props.imagePosition === 'left' ? 2 : 1 }}">
            <h2
              style="font-size:1.5rem; font-weight:700; margin:0 0 10px;"
              contenteditable="true"
              t-on-blur="(ev) => this.commitInlineProp(block.id, 'heading', ev.target.innerText)"
            ><t t-esc="block.props.heading || ''"/></h2>
            <div
              style="font-size:14px; line-height:1.6;"
              contenteditable="true"
              t-on-blur="(ev) => this.commitInlineRichProp(block.id, 'body', ev.target.innerHTML)"
            ><t t-out="safeMarkup(block.props.body)"/></div>
          </div>
          <div t-attf-style="order: {{ block.props.imagePosition === 'left' ? 1 : 2 }}">
            <img
              t-if="safeImageUrl(block.props.imageUrl)"
              t-att-src="safeImageUrl(block.props.imageUrl)"
              t-att-alt="block.props.imageAlt || 'Section image'"
              style="width:100%; border-radius:8px; display:block;"
            />
            <div t-else="" style="padding:48px 16px; border:1px dashed #a3a39a; border-radius:8px; text-align:center; font-size:12px; color:#6b6b63;">
              Select this block to upload or link an image
            </div>
          </div>
        </section>
      </t>

      <!-- RICH TEXT SECTION -->
      <t t-elif="block.type === 'text-section'">
        <section style="padding:36px 24px;">
          <h2
            style="font-size:1.5rem; font-weight:700; margin:0 0 10px;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineProp(block.id, 'heading', ev.target.innerText)"
          ><t t-esc="block.props.heading || ''"/></h2>
          <div
            style="font-size:14px; line-height:1.65;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineRichProp(block.id, 'body', ev.target.innerHTML)"
          ><t t-out="safeMarkup(block.props.body)"/></div>
          <t t-call="axes_render_inner_children"><t t-set="parentBlock" t-value="block"/></t>
        </section>
      </t>

      <!-- LIVE PRODUCT GRID -->
      <t t-elif="block.type === 'product-showcase'">
        <section style="padding:40px 24px;">
          <h2
            style="font-size:1.5rem; font-weight:700; margin:0 0 4px;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineProp(block.id, 'heading', ev.target.innerText)"
          ><t t-esc="block.props.heading || 'Featured Products'"/></h2>
          <p
            style="font-size:13px; color:#6b6b63; margin:0 0 18px;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineProp(block.id, 'subheading', ev.target.innerText)"
          ><t t-esc="block.props.subheading || ''"/></p>

          <t t-set="catalogProducts" t-value="getCatalogProducts(block)"/>
          <t t-if="catalogProducts.length === 0">
            <div style="padding:28px; border:1px dashed #d6d6cb; border-radius:8px; text-align:center; font-size:13px; color:#6b6b63;">
              No published products in this store yet. Products added under Dashboard -> Products appear here automatically.
            </div>
          </t>
          <t t-else="">
            <div t-attf-style="display:grid; grid-template-columns:repeat({{ getShowcaseCols(block) }}, minmax(0, 1fr)); gap:16px;">
              <t t-foreach="catalogProducts" t-as="prod" t-key="prod.id">
                <div style="border:1px solid #e2e2d9; border-radius:8px; overflow:hidden; background:#ffffff;">
                  <div style="aspect-ratio:4/5; background:#f7f7f4; display:flex; align-items:center; justify-content:center;">
                    <img
                      t-if="prod.images and prod.images[0] and prod.images[0].url"
                      t-att-src="prod.images[0].url"
                      t-att-alt="prod.name"
                      style="width:100%; height:100%; object-fit:cover;"
                    />
                    <span t-else="" style="font-size:11px; color:#6b6b63;">No image</span>
                  </div>
                  <div style="padding:10px;">
                    <div style="font-size:13px; font-weight:600;"><t t-esc="prod.name"/></div>
                    <div style="font-size:12px; font-weight:700; margin-top:2px;">Rs. <t t-esc="prod.salePrice ?? prod.price"/></div>
                  </div>
                </div>
              </t>
            </div>
          </t>
        </section>
      </t>

      <!-- FAQ ACCORDION -->
      <t t-elif="block.type === 'faq-accordion'">
        <section style="padding:36px 24px;">
          <h2
            style="font-size:1.45rem; font-weight:700; margin:0 0 14px;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineProp(block.id, 'heading', ev.target.innerText)"
          ><t t-esc="block.props.heading || 'FAQ'"/></h2>
          <div style="display:flex; flex-direction:column; gap:10px;">
            <t t-foreach="block.props.items || []" t-as="item" t-key="item_index">
              <div style="padding:12px 14px; background:#ffffff; border:1px solid #e2e2d9; border-radius:8px;">
                <div style="font-size:13px; font-weight:700;"><t t-esc="item.question"/></div>
                <div style="font-size:12px; color:#52524c; margin-top:4px;"><t t-esc="item.answer"/></div>
              </div>
            </t>
          </div>
        </section>
      </t>

      <!-- CONTACT CTA -->
      <t t-elif="block.type === 'contact-cta'">
        <section style="padding:40px 24px; text-align:center;">
          <h2
            style="font-size:1.5rem; font-weight:700; margin:0 0 8px;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineProp(block.id, 'heading', ev.target.innerText)"
          ><t t-esc="block.props.heading || ''"/></h2>
          <div
            style="font-size:14px; opacity:0.9; margin-bottom:14px;"
            contenteditable="true"
            t-on-blur="(ev) => this.commitInlineRichProp(block.id, 'body', ev.target.innerHTML)"
          ><t t-out="safeMarkup(block.props.body)"/></div>
          <span
            t-if="block.props.ctaLabel"
            style="display:inline-block; padding:10px 18px; border-radius:6px; background:#ffffff; color:#111111; font-size:12px; font-weight:700;"
          ><t t-esc="block.props.ctaLabel"/></span>
          <t t-call="axes_render_inner_children"><t t-set="parentBlock" t-value="block"/></t>
        </section>
      </t>

      <!-- UNKNOWN / LEGACY SAFE FALLBACK -->
      <t t-else="">
        <div style="padding:20px; background:#fffbeb; border:1px dashed #d97706; color:#92400e; font-size:12px;">
          <strong>Unsupported / Legacy Block (<t t-esc="block.type"/>)</strong> — Preserved safely without executing scripts. You may delete or keep it.
        </div>
      </t>
    </t>

    <!-- NESTED INNER CONTENT BLOCKS & DROPZONE -->
    <t t-name="axes_render_inner_children">
      <div style="margin-top:12px;">
        <t t-foreach="parentBlock.children || []" t-as="child" t-key="child.id">
          <div
            t-attf-class="axes-dropzone {{ ui.isDragging ? 'is-dragging' : '' }} {{ ui.overDropKey === parentBlock.id + ':' + child_index ? 'is-over' : '' }}"
            t-on-dragover.prevent="() => this.setDropOver(parentBlock.id + ':' + child_index)"
            t-on-drop.prevent="(ev) => this.onInnerDrop(ev, parentBlock.id, child_index)"
          >Drop inner block</div>

          <div
            t-attf-class="axes-node-shell {{ state.editor.selection.selectedNodeId === child.id ? 'is-selected' : '' }}"
            t-att-style="getNodeInlineCss(child)"
            draggable="true"
            t-on-dragstart.stop="(ev) => this.onCanvasNodeDragStart(ev, child.id)"
            t-on-dragend="onDragEnd"
            t-on-click.stop="() => this.selectNode(child.id)"
          >
            <div class="axes-node-toolbar" t-if="state.editor.selection.selectedNodeId === child.id">
              <span><t t-esc="getBlockTitle(child.type)"/></span>
              <button type="button" t-on-click.stop="() => this.moveSibling(child.id, 'up')">Up</button>
              <button type="button" t-on-click.stop="() => this.moveSibling(child.id, 'down')">Down</button>
              <button type="button" t-on-click.stop="() => this.duplicateBlock(child.id)">Copy</button>
              <button type="button" class="is-danger" t-on-click.stop="() => this.deleteBlock(child.id)">Del</button>
            </div>

            <t t-if="child.type === 'heading'">
              <h2
                style="margin:4px 0; font-size:1.4rem; font-weight:700;"
                contenteditable="true"
                t-on-blur="(ev) => this.commitInlineProp(child.id, 'text', ev.target.innerText)"
              ><t t-esc="child.props.text || ''"/></h2>
            </t>
            <t t-elif="child.type === 'paragraph'">
              <div
                style="font-size:14px; line-height:1.6;"
                contenteditable="true"
                t-on-blur="(ev) => this.commitInlineRichProp(child.id, 'html', ev.target.innerHTML)"
              ><t t-out="safeMarkup(child.props.html)"/></div>
            </t>
            <t t-elif="child.type === 'button'">
              <div style="padding:4px 0;">
                <span style="display:inline-block; padding:9px 18px; border-radius:6px; background:#111111; color:#ffffff; font-size:12px; font-weight:600;">
                  <t t-esc="child.props.label || 'Button'"/>
                </span>
              </div>
            </t>
            <t t-elif="child.type === 'image'">
              <img t-if="safeImageUrl(child.props.src)" t-att-src="safeImageUrl(child.props.src)" t-att-alt="child.props.alt || ''" style="max-width:100%; border-radius:8px; display:block;" />
              <div t-else="" style="padding:20px; border:1px dashed #a3a39a; border-radius:6px; font-size:12px; text-align:center; color:#6b6b63;">
                Image placeholder — upload or enter HTTPS URL in Inspector
              </div>
            </t>
            <t t-elif="child.type === 'video-embed'">
              <iframe
                t-if="safeEmbedUrl(child.props.embedUrl)"
                t-att-src="safeEmbedUrl(child.props.embedUrl)"
                t-att-title="child.props.title || 'Video'"
                style="width:100%; aspect-ratio:16/9; border:0; border-radius:8px;"
              />
              <div t-else="" style="padding:20px; border:1px dashed #a3a39a; border-radius:6px; font-size:12px; text-align:center; color:#6b6b63;">
                Video Embed — paste YouTube or Vimeo HTTPS URL in Inspector
              </div>
            </t>
            <t t-elif="child.type === 'badge'">
              <span style="display:inline-block; padding:4px 10px; border-radius:99px; font-size:11px; font-weight:700; background:#111111; color:#ffffff;">
                <t t-esc="child.props.text || 'Badge'"/>
              </span>
            </t>
            <t t-elif="child.type === 'alert-banner'">
              <div style="padding:12px 14px; border-radius:8px; border:1px solid #d6d6cb; background:#f0f0e8; color:#111111;">
                <strong style="font-size:13px;"><t t-esc="child.props.title || ''"/></strong>
                <p style="font-size:12px; margin:4px 0 0;"><t t-esc="child.props.message || ''"/></p>
              </div>
            </t>
            <t t-elif="child.type === 'divider'">
              <hr style="border:0; border-top:1px solid #e2e2d9; margin:8px 0;" />
            </t>
            <t t-elif="child.type === 'spacer'">
              <div t-attf-style="height:{{ child.props.height || 32 }}px; background:rgba(0,0,0,0.03); border:1px dashed #d6d6cb;" />
            </t>
          </div>
        </t>

        <!-- End dropzone inside container -->
        <div
          t-attf-class="axes-dropzone {{ ui.isDragging ? 'is-dragging' : '' }} {{ ui.overDropKey === parentBlock.id + ':end' ? 'is-over' : '' }}"
          t-on-dragover.prevent="() => this.setDropOver(parentBlock.id + ':end')"
          t-on-drop.prevent="(ev) => this.onInnerDrop(ev, parentBlock.id, (parentBlock.children || []).length)"
        >Drop inner block here</div>
      </div>
    </t>
</templates>`;

export class AxesOwlWorkspace extends Component<WorkspaceProps> {
  static props = {
    runtimeContext: { type: Object },
    hostElement: { type: Object },
  };

  static template = xml`
    <div class="axes-builder-root" role="application" aria-label="Axes Builder Visual Page Editor">
      <!-- Top Bar -->
      <header class="axes-topbar">
        <div class="axes-brand">
          <span class="axes-brand-badge" aria-hidden="true">AX</span>
          <span class="axes-brand-title">Axes Builder</span>
          <select
            class="axes-page-select"
            aria-label="Select page to edit"
            t-att-value="ui.activeSlug"
            t-on-change="onSelectPageChange"
          >
            <t t-foreach="ui.pages" t-as="p" t-key="p.pageSlug">
              <option t-att-value="p.pageSlug" t-att-selected="p.pageSlug === ui.activeSlug">
                <t t-esc="p.pageName"/> (/<t t-esc="p.pageSlug"/>)
              </option>
            </t>
          </select>
          <button type="button" class="axes-tool-btn" t-on-click="onCreateNewPage" title="Create new store page">
            + New Page
          </button>
        </div>

        <!-- Viewport Breakpoints -->
        <div class="axes-toolbar-group" role="group" aria-label="Responsive preview viewport">
          <button
            type="button"
            t-attf-class="axes-tool-btn {{ state.editor.viewport === 'desktop' ? 'is-active' : '' }}"
            t-on-click="() => this.setViewport('desktop')"
          >Desktop</button>
          <button
            type="button"
            t-attf-class="axes-tool-btn {{ state.editor.viewport === 'tablet' ? 'is-active' : '' }}"
            t-on-click="() => this.setViewport('tablet')"
          >Tablet</button>
          <button
            type="button"
            t-attf-class="axes-tool-btn {{ state.editor.viewport === 'mobile' ? 'is-active' : '' }}"
            t-on-click="() => this.setViewport('mobile')"
          >Mobile</button>
        </div>

        <!-- History, Preview, Save & Publish -->
        <div class="axes-toolbar-group">
          <button
            type="button"
            class="axes-tool-btn"
            t-att-disabled="!state.editor.canUndo"
            t-on-click="onUndo"
            aria-label="Undo"
            title="Undo (Ctrl+Z)"
          >Undo</button>
          <button
            type="button"
            class="axes-tool-btn"
            t-att-disabled="!state.editor.canRedo"
            t-on-click="onRedo"
            aria-label="Redo"
            title="Redo (Ctrl+Y)"
          >Redo</button>
          <button
            type="button"
            t-attf-class="axes-tool-btn {{ ui.previewMode ? 'is-active' : '' }}"
            t-on-click="togglePreviewMode"
          >
            <t t-if="ui.previewMode">Exit Preview</t>
            <t t-else="">Preview</t>
          </button>

          <span t-attf-class="axes-status-pill is-{{ state.editor.saveStatus }}" role="status" aria-live="polite">
            <t t-esc="getSaveStatusLabel()"/>
          </span>

          <button
            type="button"
            class="axes-tool-btn axes-btn-save"
            t-att-disabled="state.editor.saveStatus === 'saving'"
            t-on-click="() => this.saveDraft(false)"
          >Save Draft</button>

          <button
            type="button"
            class="axes-tool-btn axes-btn-publish"
            t-att-disabled="!canPublish() || state.editor.saveStatus === 'saving'"
            t-on-click="onPublishClick"
          >
            <t t-if="state.editor.isPublished">Update Live</t>
            <t t-else="">Publish</t>
          </button>
        </div>
      </header>

      <!-- Error / Conflict Alerts -->
      <div t-if="state.editor.saveStatus === 'conflict'" class="axes-alert-bar is-conflict" role="alert">
        <span>
          <strong>Revision conflict detected:</strong> Another session updated this page (server rev <t t-esc="ui.conflictLatestRevision"/>). Your unsaved edits are preserved locally.
        </span>
        <div class="axes-toolbar-group">
          <button type="button" class="axes-tool-btn" t-on-click="onResolveConflictReload">Reload Latest</button>
          <button type="button" class="axes-tool-btn axes-btn-publish" t-on-click="onResolveConflictOverwrite">Keep Mine &amp; Save</button>
        </div>
      </div>

      <div t-if="state.editor.lastError" class="axes-alert-bar is-error" role="alert">
        <span><t t-esc="state.editor.lastError"/></span>
        <button type="button" class="axes-tool-btn" t-on-click="dismissError">Dismiss</button>
      </div>

      <!-- Main Workspace -->
      <div class="axes-workspace">
        <!-- Left Sidebar -->
        <aside class="axes-sidebar" t-if="!ui.previewMode" aria-label="Editor Tools">
          <div class="axes-sidebar-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              t-att-aria-selected="ui.activeTab === 'blocks'"
              t-attf-class="axes-sidebar-tab {{ ui.activeTab === 'blocks' ? 'is-active' : '' }}"
              t-on-click="() => this.setSidebarTab('blocks')"
            >Blocks</button>
            <button
              type="button"
              role="tab"
              t-att-aria-selected="ui.activeTab === 'inspector'"
              t-attf-class="axes-sidebar-tab {{ ui.activeTab === 'inspector' ? 'is-active' : '' }}"
              t-on-click="() => this.setSidebarTab('inspector')"
            >Inspector</button>
            <button
              type="button"
              role="tab"
              t-att-aria-selected="ui.activeTab === 'page'"
              t-attf-class="axes-sidebar-tab {{ ui.activeTab === 'page' ? 'is-active' : '' }}"
              t-on-click="() => this.setSidebarTab('page')"
            >Page</button>
          </div>

          <div class="axes-sidebar-scroll">
            <!-- TAB 1: BLOCK PALETTE -->
            <t t-if="ui.activeTab === 'blocks'">
              <input
                type="search"
                class="axes-search-input"
                placeholder="Search blocks..."
                aria-label="Search blocks"
                t-att-value="ui.blockSearch"
                t-on-input="onBlockSearchInput"
              />
              <t t-foreach="getGroupedPaletteBlocks()" t-as="group" t-key="group.category">
                <div class="axes-category-label"><t t-esc="group.label"/></div>
                <div class="axes-block-palette">
                  <t t-foreach="group.items" t-as="def" t-key="def.type">
                    <div
                      class="axes-palette-card"
                      draggable="true"
                      t-on-dragstart="(ev) => this.onPaletteDragStart(ev, def.type)"
                      t-on-dragend="onDragEnd"
                    >
                      <div class="axes-palette-info">
                        <div class="axes-palette-name"><t t-esc="def.name"/></div>
                        <div class="axes-palette-desc"><t t-esc="def.description"/></div>
                      </div>
                      <button
                        type="button"
                        class="axes-palette-insert-btn"
                        t-att-aria-label="'Insert ' + def.name"
                        t-on-click="() => this.onInsertBlockClick(def.type)"
                      >+ Add</button>
                    </div>
                  </t>
                </div>
              </t>
            </t>

            <!-- TAB 2: CONTEXTUAL INSPECTOR -->
            <t t-if="ui.activeTab === 'inspector'">
              <t t-set="selectedNode" t-value="getSelectedNode()"/>
              <t t-if="!selectedNode">
                <p style="font-size:12px; color:#6b6b63; line-height:1.5;">
                  Select any block on the canvas to configure its content, layout, colors, and responsive behavior.
                </p>
              </t>
              <t t-else="">
                <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:12px; padding-bottom:10px; border-bottom:1px solid #e2e2d9;">
                  <div>
                    <div style="font-size:13px; font-weight:700;"><t t-esc="getBlockTitle(selectedNode.type)"/></div>
                    <div style="font-size:10px; color:#6b6b63;">ID: <t t-esc="selectedNode.id"/></div>
                  </div>
                  <div class="axes-toolbar-group">
                    <button type="button" class="axes-palette-insert-btn" t-on-click="() => this.duplicateBlock(selectedNode.id)" title="Duplicate">Copy</button>
                    <button type="button" class="axes-palette-insert-btn" t-on-click="() => this.deleteBlock(selectedNode.id)" title="Delete">Del</button>
                  </div>
                </div>

                <!-- Column quick width selector for column-item -->
                <t t-if="selectedNode.type === 'column-item'">
                  <div class="axes-field-group">
                    <span class="axes-field-label">Column Span (12-Grid)</span>
                    <div class="axes-field-row">
                      <button type="button" class="axes-palette-insert-btn" t-on-click="() => this.adjustColumnSpan(selectedNode, -1)">- Narrower</button>
                      <strong style="font-size:12px;"><t t-esc="getColumnSpan(selectedNode)"/> / 12 cols</strong>
                      <button type="button" class="axes-palette-insert-btn" t-on-click="() => this.adjustColumnSpan(selectedNode, 1)">+ Wider</button>
                    </div>
                  </div>
                </t>

                <t t-foreach="getSelectedBlockOptions(selectedNode.type)" t-as="opt" t-key="opt.key">
                  <div class="axes-field-group">
                    <label class="axes-field-label" t-att-for="'field_' + opt.key"><t t-esc="opt.label"/></label>

                    <t t-if="opt.type === 'select'">
                      <select
                        class="axes-field-select"
                        t-att-id="'field_' + opt.key"
                        t-att-value="getOptionValue(selectedNode, opt)"
                        t-on-change="(ev) => this.onOptionChange(selectedNode, opt, ev.target.value)"
                      >
                        <t t-foreach="opt.options || []" t-as="choice" t-key="choice.value">
                          <option t-att-value="choice.value" t-att-selected="this.asString(getOptionValue(selectedNode, opt)) === this.asString(choice.value)">
                            <t t-esc="choice.label"/>
                          </option>
                        </t>
                      </select>
                    </t>

                    <t t-elif="opt.type === 'toggle'">
                      <input
                        type="checkbox"
                        t-att-id="'field_' + opt.key"
                        t-att-checked="this.asBool(getOptionValue(selectedNode, opt))"
                        t-on-change="(ev) => this.onOptionChange(selectedNode, opt, ev.target.checked)"
                      />
                    </t>

                    <t t-elif="opt.type === 'color'">
                      <div class="axes-field-row">
                        <input
                          type="color"
                          t-att-value="getColorOrDefault(getOptionValue(selectedNode, opt))"
                          t-on-input="(ev) => this.onOptionChange(selectedNode, opt, ev.target.value)"
                        />
                        <input
                          type="text"
                          class="axes-field-input"
                          t-att-id="'field_' + opt.key"
                          t-att-value="getOptionValue(selectedNode, opt) || ''"
                          t-on-change="(ev) => this.onOptionChange(selectedNode, opt, ev.target.value)"
                        />
                      </div>
                    </t>

                    <t t-elif="opt.type === 'range'">
                      <div class="axes-field-row">
                        <input
                          type="range"
                          style="flex:1;"
                          t-att-id="'field_' + opt.key"
                          t-att-min="opt.min ?? 0"
                          t-att-max="opt.max ?? 100"
                          t-att-step="opt.step ?? 1"
                          t-att-value="this.getRangeValue(selectedNode, opt)"
                          t-on-input="(ev) => this.onRangeOptionInput(selectedNode, opt, ev)"
                        />
                        <span style="font-size:11px; min-width:34px; text-align:right;"><t t-esc="this.getRangeValue(selectedNode, opt)"/></span>
                      </div>
                    </t>

                    <t t-elif="opt.type === 'textarea' or opt.type === 'richtext'">
                      <textarea
                        class="axes-field-textarea"
                        t-att-id="'field_' + opt.key"
                        t-att-value="getOptionValue(selectedNode, opt) || ''"
                        t-on-change="(ev) => this.onOptionChange(selectedNode, opt, ev.target.value)"
                      />
                    </t>

                    <t t-elif="opt.type === 'image'">
                      <div style="display:flex; flex-direction:column; gap:6px;">
                        <input
                          type="url"
                          class="axes-field-input"
                          placeholder="https://... or upload below"
                          t-att-id="'field_' + opt.key"
                          t-att-value="getOptionValue(selectedNode, opt) || ''"
                          t-on-change="(ev) => this.onOptionChange(selectedNode, opt, ev.target.value)"
                        />
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          style="font-size:11px;"
                          t-on-change="(ev) => this.onImageUpload(ev, selectedNode, opt)"
                        />
                        <span t-if="ui.uploadingField === opt.key" style="font-size:11px; color:#52524c;">Uploading asset...</span>
                      </div>
                    </t>

                    <t t-else="">
                      <input
                        type="text"
                        class="axes-field-input"
                        t-att-id="'field_' + opt.key"
                        t-att-placeholder="opt.placeholder || ''"
                        t-att-value="getOptionValue(selectedNode, opt) || ''"
                        t-on-change="(ev) => this.onOptionChange(selectedNode, opt, ev.target.value)"
                      />
                    </t>
                  </div>
                </t>
              </t>
            </t>

            <!-- TAB 3: PAGE SETTINGS -->
            <t t-if="ui.activeTab === 'page'">
              <div class="axes-field-group">
                <label class="axes-field-label" for="axes_page_title">Page Title</label>
                <input
                  id="axes_page_title"
                  type="text"
                  class="axes-field-input"
                  t-att-value="state.editor.document.title"
                  t-on-change="(ev) => this.updatePageField({ title: ev.target.value })"
                />
              </div>
              <div class="axes-field-group">
                <label class="axes-field-label" for="axes_page_slug">Page Slug</label>
                <input
                  id="axes_page_slug"
                  type="text"
                  class="axes-field-input"
                  t-att-value="state.editor.document.slug"
                  t-on-change="(ev) => this.updatePageField({ slug: this.normalizeSlug(ev.target.value) })"
                />
              </div>
              <div class="axes-field-group">
                <label class="axes-field-label" for="axes_page_width">Container Width</label>
                <select
                  id="axes_page_width"
                  class="axes-field-select"
                  t-att-value="state.editor.document.settings.widthMode"
                  t-on-change="(ev) => this.updatePageField({ widthMode: ev.target.value })"
                >
                  <option value="standard" t-att-selected="state.editor.document.settings.widthMode === 'standard'">Standard (1200px)</option>
                  <option value="wide" t-att-selected="state.editor.document.settings.widthMode === 'wide'">Wide (1440px)</option>
                  <option value="full" t-att-selected="state.editor.document.settings.widthMode === 'full'">Full Bleed (100%)</option>
                </select>
              </div>
              <div class="axes-field-group">
                <label class="axes-field-label" for="axes_page_bg">Page Background</label>
                <input
                  id="axes_page_bg"
                  type="color"
                  t-att-value="state.editor.document.settings.background"
                  t-on-input="(ev) => this.updatePageField({ background: ev.target.value })"
                />
              </div>
              <div class="axes-field-group">
                <label class="axes-field-label" for="axes_page_accent">Primary Accent</label>
                <input
                  id="axes_page_accent"
                  type="color"
                  t-att-value="state.editor.document.settings.accentColor"
                  t-on-input="(ev) => this.updatePageField({ accentColor: ev.target.value })"
                />
              </div>
            </t>
          </div>
        </aside>

        <!-- Center Editing / Preview Canvas -->
        <main class="axes-canvas-stage" aria-label="Page Canvas">
          <div t-attf-class="axes-canvas-frame viewport-{{ state.editor.viewport }}" t-on-click="onCanvasBackgroundClick">
            <!-- PREVIEW MODE: exact deterministic storefront output -->
            <t t-if="ui.previewMode">
              <t t-out="getPreviewMarkup()"/>
            </t>

            <!-- EDIT MODE -->
            <t t-else="">
              <t t-if="state.editor.document.root.length === 0">
                <div
                  class="axes-dropzone is-dragging"
                  style="height:180px; margin:24px;"
                  t-on-dragover.prevent="(ev) => this.onRootDropOver(ev, 0)"
                  t-on-drop.prevent="(ev) => this.onRootDrop(ev, 0)"
                >
                  Drop a structure block here or click "+ Add" in the Blocks panel
                </div>
              </t>

              <t t-foreach="state.editor.document.root" t-as="node" t-key="node.id">
                <div
                  t-attf-class="axes-dropzone {{ ui.isDragging ? 'is-dragging' : '' }} {{ ui.overDropKey === 'root:' + node_index ? 'is-over' : '' }}"
                  t-on-dragover.prevent="() => this.setDropOver('root:' + node_index)"
                  t-on-drop.prevent="(ev) => this.onRootDrop(ev, node_index)"
                >Drop section here</div>

                <div
                  t-attf-class="axes-node-shell {{ state.editor.selection.selectedNodeId === node.id ? 'is-selected' : '' }}"
                  t-att-style="getNodeInlineCss(node)"
                  draggable="true"
                  t-on-dragstart.stop="(ev) => this.onCanvasNodeDragStart(ev, node.id)"
                  t-on-dragend="onDragEnd"
                  t-on-click.stop="() => this.selectNode(node.id)"
                >
                  <!-- Contextual Selection Overlay Toolbar -->
                  <div class="axes-node-toolbar" t-if="state.editor.selection.selectedNodeId === node.id">
                    <span><t t-esc="getBlockTitle(node.type)"/></span>
                    <button type="button" t-on-click.stop="() => this.moveSibling(node.id, 'up')" aria-label="Move section up">Up</button>
                    <button type="button" t-on-click.stop="() => this.moveSibling(node.id, 'down')" aria-label="Move section down">Down</button>
                    <button type="button" t-on-click.stop="() => this.duplicateBlock(node.id)" aria-label="Duplicate section">Duplicate</button>
                    <button type="button" class="is-danger" t-on-click.stop="() => this.deleteBlock(node.id)" aria-label="Delete section">Delete</button>
                  </div>

                  <!-- Render Structure Block Body -->
                  <t t-call="axes_render_structure_node">
                    <t t-set="block" t-value="node"/>
                  </t>
                </div>
              </t>

              <!-- Trailing root dropzone -->
              <div
                t-if="state.editor.document.root.length"
                t-attf-class="axes-dropzone {{ ui.isDragging ? 'is-dragging' : '' }} {{ ui.overDropKey === 'root:' + state.editor.document.root.length ? 'is-over' : '' }}"
                t-on-dragover.prevent="() => this.setDropOver('root:' + state.editor.document.root.length)"
                t-on-drop.prevent="(ev) => this.onRootDrop(ev, state.editor.document.root.length)"
              >Drop section at bottom</div>
            </t>
          </div>
        </main>
      </div>
    </div>
  `;


  state!: { editor: AxesEditorState };
  ui!: {
    activeTab: "blocks" | "inspector" | "page";
    blockSearch: string;
    previewMode: boolean;
    isDragging: boolean;
    overDropKey: string | null;
    uploadingField: string | null;
    activeSlug: string;
    pages: AxesRuntimeContext["editorContext"]["pages"];
    conflictLatestRevision: number;
    conflictLatestDocument: AxesPageDocument | null;
  };

  private unsubState: (() => void) | null = null;
  private resizeCleanup: (() => void) | null = null;

  setup(): void {
    const ctx = this.props.runtimeContext;
    this.state = useState({
      editor: ctx.runtime.getState(),
    });
    this.ui = useState({
      activeTab: "blocks",
      blockSearch: "",
      previewMode: false,
      isDragging: false,
      overDropKey: null,
      uploadingField: null,
      activeSlug: ctx.runtime.getState().document.slug,
      pages: [...ctx.editorContext.pages],
      conflictLatestRevision: ctx.runtime.getState().revision,
      conflictLatestDocument: null,
    });

    onMounted(() => {
      this.unsubState = ctx.runtime.subscribeState((nextState) => {
        this.state.editor = nextState;
        this.ui.activeSlug = nextState.document.slug;
      });
    });

    onWillUnmount(() => {
      this.unsubState?.();
      this.unsubState = null;
      this.resizeCleanup?.();
      this.resizeCleanup = null;
    });

    useExternalListener(window, "beforeunload", (e: Event) => {
      const ev = e as BeforeUnloadEvent;
      if (this.state.editor.saveStatus === "dirty") {
        ev.preventDefault();
        ev.returnValue = "";
      }
    });

    useExternalListener(window, "keydown", (e: Event) => {
      const ev = e as KeyboardEvent;
      const target = ev.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable);

      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") {
        ev.preventDefault();
        void this.saveDraft(false);
        return;
      }
      if (!isEditingText && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") {
        ev.preventDefault();
        if (ev.shiftKey) {
          void this.onRedo();
        } else {
          void this.onUndo();
        }
      }
      if (!isEditingText && (ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y") {
        ev.preventDefault();
        void this.onRedo();
      }
    });
  }

  get runtime() {
    return this.props.runtimeContext.runtime;
  }

  get adapter() {
    return this.props.runtimeContext.adapter;
  }

  canPublish(): boolean {
    return this.props.runtimeContext.editorContext.canPublish;
  }

  setSidebarTab(tab: "blocks" | "inspector" | "page"): void {
    this.ui.activeTab = tab;
  }

  setViewport(viewport: AxesBreakpoint): void {
    this.runtime.setViewport(viewport);
  }

  togglePreviewMode(): void {
    this.ui.previewMode = !this.ui.previewMode;
  }

  getPreviewMarkup(): ReturnType<typeof markup> {
    const { html, css } = renderAxesDocument(this.state.editor.document, {
      products: this.props.runtimeContext.catalog.products,
      storeSlug: this.props.runtimeContext.editorContext.storeSlug,
    });
    return markup(`<style>${css}</style>${html}`);
  }

  safeMarkup(rawHtml: unknown): ReturnType<typeof markup> {
    return markup(sanitizeRichTextHtml(rawHtml ?? ""));
  }

  safeImageUrl(raw: unknown): string {
    return sanitizeUrl(raw, "", { allowHash: false });
  }

  safeEmbedUrl(raw: unknown): string {
    return normalizeEmbedUrl(raw) || "";
  }

  getSaveStatusLabel(): string {
    switch (this.state.editor.saveStatus) {
      case "dirty":
        return "Unsaved Changes";
      case "saving":
        return "Saving...";
      case "saved":
        return `Saved (v${this.state.editor.revision})`;
      case "conflict":
        return "Conflict";
      case "error":
        return "Save Failed";
      default:
        return `v${this.state.editor.revision}`;
    }
  }

  onBlockSearchInput(ev: Event): void {
    this.ui.blockSearch = (ev.target as HTMLInputElement).value;
  }

  getGroupedPaletteBlocks() {
    const q = this.ui.blockSearch.trim().toLowerCase();
    const defs = getPaletteBlockDefinitions().filter(
      (d) =>
        !q ||
        d.name.toLowerCase().includes(q) ||
        d.description.toLowerCase().includes(q) ||
        d.category.toLowerCase().includes(q)
    );

    const categoryLabels: Record<string, string> = {
      intro: "Intro & Heroes",
      columns: "Columns & Grid",
      content: "Content & Editorial",
      commerce: "Store Commerce",
      forms: "Forms & CTAs",
      media: "Media (Inner)",
      inner: "Inner Content Blocks",
    };

    const grouped = new Map<string, typeof defs>();
    for (const def of defs) {
      const list = grouped.get(def.category) || [];
      list.push(def);
      grouped.set(def.category, list);
    }

    return Array.from(grouped.entries()).map(([category, items]) => ({
      category,
      label: categoryLabels[category] || category,
      items,
    }));
  }

  selectNode(nodeId: string): void {
    this.runtime.selectNode(nodeId);
    this.ui.activeTab = "inspector";
  }

  onCanvasBackgroundClick(): void {
    this.runtime.selectNode(null);
  }

  getSelectedNode(): AxesBlockNode | null {
    return this.runtime.getSelectedNode();
  }

  getBlockTitle(type: string): string {
    return getBlockDefinition(type)?.name || `Unsupported (${type})`;
  }

  getSelectedBlockOptions(type: string): AxesOptionField[] {
    return getBlockDefinition(type)?.options || [];
  }

  getOptionValue(node: AxesBlockNode, opt: AxesOptionField): unknown {
    if (opt.target === "styles") return node.styles?.[opt.key as keyof typeof node.styles];
    if (opt.target === "responsive") return node.responsive?.[opt.key as keyof typeof node.responsive];
    return node.props[opt.key];
  }

  getColorOrDefault(val: unknown): string {
    return typeof val === "string" && /^#[0-9a-fA-F]{6}$/.test(val) ? val : "#111111";
  }

  asString(val: unknown): string {
    return val === undefined || val === null ? "" : String(val);
  }

  asBool(val: unknown): boolean {
    return Boolean(val);
  }

  getRangeValue(node: AxesBlockNode, opt: AxesOptionField): number {
    const raw = this.getOptionValue(node, opt);
    if (raw === undefined || raw === null || raw === "") {
      return Number(opt.min ?? 0);
    }
    const num = Number(raw);
    return Number.isFinite(num) ? num : Number(opt.min ?? 0);
  }

  onRangeOptionInput(node: AxesBlockNode, opt: AxesOptionField, ev: Event): void {
    const num = Number((ev.target as HTMLInputElement).value);
    this.onOptionChange(node, opt, Number.isFinite(num) ? num : 0);
  }

  onOptionChange(node: AxesBlockNode, opt: AxesOptionField, val: unknown): void {
    void this.runtime.updateBlockField(node.id, opt.target || "props", opt.key, val);
  }

  async onImageUpload(ev: Event, node: AxesBlockNode, opt: AxesOptionField): Promise<void> {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.ui.uploadingField = opt.key;
    try {
      const res = await this.adapter.uploadAsset({
        file,
        pageId: this.state.editor.document.pageId,
      });
      if (!res.success || !res.url) {
        this.runtime.reportError(res.error || "Image upload failed.");
      } else {
        await this.runtime.updateBlockField(node.id, opt.target || "props", opt.key, res.url);
      }
    } catch (err) {
      this.runtime.reportError(err instanceof Error ? err.message : "Image upload failed.");
    } finally {
      this.ui.uploadingField = null;
      input.value = "";
    }
  }

  onPaletteDragStart(ev: DragEvent, blockType: string): void {
    this.ui.isDragging = true;
    this.runtime.dragPayload = { source: "palette", blockType };
    ev.dataTransfer?.setData("text/plain", blockType);
  }

  onCanvasNodeDragStart(ev: DragEvent, nodeId: string): void {
    this.ui.isDragging = true;
    this.runtime.dragPayload = { source: "canvas", nodeId };
    ev.dataTransfer?.setData("text/plain", nodeId);
  }

  setDropOver(key: string): void {
    this.ui.overDropKey = key;
  }

  onDragEnd(): void {
    this.ui.isDragging = false;
    this.ui.overDropKey = null;
    this.runtime.dragPayload = null;
  }

  async onRootDrop(ev: DragEvent, index: number): Promise<void> {
    ev.stopPropagation();
    const payload = this.runtime.dragPayload;
    this.onDragEnd();
    if (!payload) return;

    if (payload.source === "palette" && payload.blockType) {
      await this.runtime.insertBlock(payload.blockType, null, index);
    } else if (payload.source === "canvas" && payload.nodeId) {
      await this.runtime.moveBlock(payload.nodeId, null, index);
    }
  }

  async onInnerDrop(ev: DragEvent, parentId: string, index: number): Promise<void> {
    ev.stopPropagation();
    const payload = this.runtime.dragPayload;
    this.onDragEnd();
    if (!payload) return;

    if (payload.source === "palette" && payload.blockType) {
      await this.runtime.insertBlock(payload.blockType, parentId, index);
    } else if (payload.source === "canvas" && payload.nodeId) {
      await this.runtime.moveBlock(payload.nodeId, parentId, index);
    }
  }

  onRootDropOver(_ev: DragEvent, index: number): void {
    this.ui.overDropKey = `root:${index}`;
  }

  async onInsertBlockClick(blockType: string): Promise<void> {
    const def = getBlockDefinition(blockType);
    if (!def) return;

    if (def.kind === "structure" && def.allowedParents.includes("root")) {
      await this.runtime.insertBlock(blockType, null);
      return;
    }

    const selected = this.getSelectedNode();
    if (selected) {
      const check = canAcceptChild(selected.type, blockType, selected.children?.length || 0);
      if (check.allowed) {
        await this.runtime.insertBlock(blockType, selected.id);
        return;
      }
      // If selected block is an inner block, try inserting into its parent container
      const loc = findNodeLocation(this.state.editor.document.root, selected.id);
      if (loc?.parent) {
        const parentCheck = canAcceptChild(loc.parent.type, blockType, loc.siblings.length);
        if (parentCheck.allowed) {
          await this.runtime.insertBlock(blockType, loc.parent.id, loc.index + 1);
          return;
        }
      }
    }

    this.runtime.reportError(
      `Select a valid container section or column before adding "${def.name}".`
    );
  }

  moveSibling(nodeId: string, dir: "up" | "down"): void {
    void this.runtime.moveSibling(nodeId, dir);
  }

  duplicateBlock(nodeId: string): void {
    void this.runtime.duplicateBlock(nodeId);
  }

  deleteBlock(nodeId: string): void {
    void this.runtime.deleteBlock(nodeId);
  }

  commitInlineProp(nodeId: string, key: string, value: string): void {
    void this.runtime.updateBlockField(nodeId, "props", key, value.trim());
  }

  commitInlineRichProp(nodeId: string, key: string, html: string): void {
    void this.runtime.updateBlockField(nodeId, "props", key, sanitizeRichTextHtml(html));
  }

  getNodeInlineCss(node: AxesBlockNode): string {
    return blockStylesToCssDeclarations(node.styles);
  }

  getHeroInlineStyle(block: AxesBlockNode): string {
    const base = "padding: 56px 24px; text-align: center;";
    const bg = sanitizeUrl(block.props.backgroundImage, "", { allowHash: false });
    if (!bg) return base;
    const overlay = Math.min(90, Math.max(0, Number(block.props.overlayOpacity ?? 40))) / 100;
    const encoded = encodeURI(bg).replace(/["'()]/g, "");
    return `${base} background-image: linear-gradient(rgba(0,0,0,${overlay}), rgba(0,0,0,${overlay})), url("${encoded}"); background-size: cover; background-position: center;`;
  }

  getColumnSpan(col: AxesBlockNode): number {
    const vp = this.state.editor.viewport;
    if (vp === "mobile") return Number(col.responsive?.colSpanMobile ?? 12);
    if (vp === "tablet") return Number(col.responsive?.colSpanTablet ?? 6);
    return Number(col.responsive?.colSpanDesktop ?? 4);
  }

  getColumnWrapperStyle(col: AxesBlockNode): string {
    const span = Math.min(12, Math.max(2, this.getColumnSpan(col)));
    const base = blockStylesToCssDeclarations(col.styles);
    return `grid-column: span ${span}; position: relative; ${base}`;
  }

  adjustColumnSpan(col: AxesBlockNode, delta: number): void {
    const vp = this.state.editor.viewport;
    const key =
      vp === "mobile"
        ? "colSpanMobile"
        : vp === "tablet"
          ? "colSpanTablet"
          : "colSpanDesktop";
    const current = this.getColumnSpan(col);
    const next = Math.min(12, Math.max(2, current + delta));
    void this.runtime.updateBlockField(col.id, "responsive", key, next);
  }

  startColumnResize(ev: MouseEvent, col: AxesBlockNode): void {
    ev.preventDefault();
    const startX = ev.clientX;
    const startSpan = this.getColumnSpan(col);
    const vp = this.state.editor.viewport;
    const key =
      vp === "mobile"
        ? "colSpanMobile"
        : vp === "tablet"
          ? "colSpanTablet"
          : "colSpanDesktop";

    const onMove = (moveEv: MouseEvent) => {
      const deltaPx = moveEv.clientX - startX;
      const stepCols = Math.round(deltaPx / 56);
      const nextSpan = Math.min(12, Math.max(2, startSpan + stepCols));
      if (nextSpan !== this.getColumnSpan(col)) {
        void this.runtime.updateBlockField(col.id, "responsive", key, nextSpan);
      }
    };

    const onUp = () => {
      this.resizeCleanup?.();
      this.resizeCleanup = null;
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    this.resizeCleanup = () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }

  getCatalogProducts(block: AxesBlockNode): PublicProduct[] {
    const limit = Math.min(12, Math.max(1, Number(block.props.limit ?? 4)));
    return this.props.runtimeContext.catalog.products.slice(0, limit);
  }

  getShowcaseCols(block: AxesBlockNode): number {
    if (this.state.editor.viewport === "mobile") return 1;
    if (this.state.editor.viewport === "tablet") return 2;
    return Math.min(4, Math.max(2, Number(block.props.columnsDesktop ?? 4)));
  }

  updatePageField(patch: Record<string, unknown>): void {
    void this.runtime.updatePageSettings(patch as Partial<AxesPageDocument["settings"]>);
  }

  normalizeSlug(raw: string): string {
    return (
      raw
        .toLowerCase()
        .replace(/[^a-z0-9-]+/g, "-")
        .replace(/^-|-$/g, "") || "home"
    );
  }

  onUndo(): void {
    void this.runtime.undo();
  }

  onRedo(): void {
    void this.runtime.redo();
  }

  dismissError(): void {
    this.runtime.setSaveState(this.state.editor.saveStatus, { error: null });
  }

  async saveDraft(forceOverwrite = false): Promise<void> {
    const current = this.state.editor;
    this.runtime.setSaveState("saving", { error: null });
    try {
      const res = await this.adapter.saveDraft({
        pageId: current.document.pageId,
        slug: current.document.slug,
        title: current.document.title,
        expectedRevision: forceOverwrite ? this.ui.conflictLatestRevision : current.revision,
        document: current.document,
      });

      if (res.conflict) {
        this.ui.conflictLatestRevision = res.latestRevision || current.revision + 1;
        this.ui.conflictLatestDocument = res.latestDocument || null;
        this.runtime.setSaveState("conflict", {
          error: null,
        });
        return;
      }

      if (!res.success || !res.revision) {
        this.runtime.setSaveState("error", {
          error: res.error || "Failed to save draft.",
        });
        return;
      }

      this.runtime.setSaveState("saved", {
        revision: res.revision,
        error: null,
      });
      this.syncPageSummary(res.pageId || current.document.pageId, current.document.slug, current.document.title, current.isPublished, res.revision);
    } catch (err) {
      this.runtime.setSaveState("error", {
        error: err instanceof Error ? err.message : "Network error while saving draft.",
      });
    }
  }

  async onPublishClick(): Promise<void> {
    if (!this.canPublish()) {
      this.runtime.reportError("You do not have permission to publish store pages.");
      return;
    }

    const current = this.state.editor;
    this.runtime.setSaveState("saving", { error: null });
    try {
      const res = await this.adapter.publishPage({
        pageId: current.document.pageId,
        slug: current.document.slug,
        title: current.document.title,
        expectedRevision: current.revision,
        document: current.document,
      });

      if (res.conflict) {
        this.ui.conflictLatestRevision = current.revision + 1;
        this.runtime.setSaveState("conflict", { error: null });
        return;
      }

      if (!res.success || !res.revision) {
        this.runtime.setSaveState("error", { error: res.error || "Failed to publish page." });
        return;
      }

      this.runtime.setSaveState("saved", {
        revision: res.revision,
        isPublished: true,
        error: null,
      });
      this.syncPageSummary(res.pageId || current.document.pageId, current.document.slug, current.document.title, true, res.revision);
    } catch (err) {
      this.runtime.setSaveState("error", {
        error: err instanceof Error ? err.message : "Network error while publishing page.",
      });
    }
  }

  onResolveConflictReload(): void {
    if (this.ui.conflictLatestDocument) {
      this.runtime.setSaveState("saved", {
        revision: this.ui.conflictLatestRevision,
        reloadedDoc: this.ui.conflictLatestDocument,
        error: null,
      });
    } else {
      void this.loadPageBySlug(this.state.editor.document.slug);
    }
  }

  onResolveConflictOverwrite(): void {
    void this.saveDraft(true);
  }

  async onSelectPageChange(ev: Event): Promise<void> {
    const slug = (ev.target as HTMLSelectElement).value;
    await this.loadPageBySlug(slug);
  }

  async loadPageBySlug(slug: string): Promise<void> {
    const res = await this.adapter.loadPage({ slug });
    if (res.success && res.document) {
      this.runtime.setSaveState("saved", {
        revision: res.revision ?? 1,
        isPublished: Boolean(res.isPublished),
        reloadedDoc: res.document,
        error: null,
      });
    } else {
      this.runtime.reportError(res.error || `Failed to load page "${slug}".`);
    }
  }

  async onCreateNewPage(): Promise<void> {
    const rawName = await promptDialog({
      title: "Create new page",
      message: "Enter a new storefront page title (for example: Lookbook, About Us).",
      placeholder: "Lookbook",
      confirmLabel: "Create page",
    });
    if (!rawName || !rawName.trim()) return;
    const title = rawName.trim();
    const slug = this.normalizeSlug(title);
    const fresh = createEmptyAxesDocument({
      pageId: `new_${slug}`,
      storeId: this.props.runtimeContext.editorContext.storeId,
      title,
      slug,
    });
    this.runtime.setSaveState("dirty", {
      revision: 1,
      isPublished: false,
      reloadedDoc: fresh,
      error: null,
    });
    this.syncPageSummary(fresh.pageId, slug, title, false, 1);
  }

  private syncPageSummary(
    id: string,
    pageSlug: string,
    pageName: string,
    isPublished: boolean,
    revision: number
  ): void {
    const idx = this.ui.pages.findIndex((p) => p.pageSlug === pageSlug);
    const summary = {
      id,
      pageSlug,
      pageName,
      isPublished,
      revision,
      updatedAt: new Date().toISOString(),
    };
    if (idx >= 0) {
      this.ui.pages[idx] = summary;
    } else {
      this.ui.pages.push(summary);
    }
  }
}
