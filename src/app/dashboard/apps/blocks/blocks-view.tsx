'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { ExternalLink, Trash2 } from 'lucide-react';
import type { BlocksAppState } from './actions';
import {
  insertSectionAction,
  createPageFromTemplateAction,
  deleteCustomBlockAction,
  importBlocksAction,
  exportBlocksAction,
} from './actions';

interface Props {
  initialState: BlocksAppState;
}

export function BlocksView({ initialState }: Props) {
  const [state, setState] = useState<BlocksAppState>(initialState);
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<'sections' | 'templates' | 'custom' | 'transfer'>('sections');
  const [sectionCategory, setSectionCategory] = useState<string>('all');

  // Insert Dialog
  const [insertModalOpen, setInsertModalOpen] = useState(false);
  const [selectedSection, setSelectedSection] = useState<any>(null);
  const [targetPageId, setTargetPageId] = useState<string>(
    initialState.availablePages[0]?.id || ''
  );

  // Template Dialog
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState<any>(null);
  const [newPageName, setNewPageName] = useState('');
  const [newPageSlug, setNewPageSlug] = useState('');

  // Transfer State
  const [importJson, setImportJson] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const notify = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleOpenInsertModal = (section: any) => {
    setSelectedSection(section);
    setInsertModalOpen(true);
  };

  const handleConfirmInsert = () => {
    if (!targetPageId || !selectedSection) return;
    startTransition(async () => {
      const res = await insertSectionAction(
        targetPageId,
        selectedSection.puckComponent || selectedSection.content
      );
      if (res.success) {
        notify('success', res.message);
        setInsertModalOpen(false);
      } else {
        notify('error', res.message);
      }
    });
  };

  const handleOpenTemplateModal = (template: any) => {
    setSelectedTemplate(template);
    setNewPageName(template.name);
    setNewPageSlug(template.slug);
    setTemplateModalOpen(true);
  };

  const handleConfirmTemplate = () => {
    if (!selectedTemplate || !newPageName.trim() || !newPageSlug.trim()) return;
    startTransition(async () => {
      const res = await createPageFromTemplateAction({
        templateId: selectedTemplate.id,
        pageName: newPageName.trim(),
        pageSlug: newPageSlug.trim(),
      });
      if (res.success) {
        notify('success', res.message);
        setTemplateModalOpen(false);
        window.location.reload();
      } else {
        notify('error', res.message);
      }
    });
  };

  const handleDeleteCustomBlock = (blockId: string) => {
    if (!confirm('Delete this custom block?')) return;
    startTransition(async () => {
      const res = await deleteCustomBlockAction(blockId);
      if (res.success) {
        notify('success', res.message);
        window.location.reload();
      } else {
        notify('error', res.message);
      }
    });
  };

  const handleExport = () => {
    startTransition(async () => {
      const res = await exportBlocksAction();
      if (res.success && res.json) {
        const blob = new Blob([res.json], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `blocks-export-${Date.now()}.json`;
        a.click();
        URL.revokeObjectURL(url);
        notify('success', 'Blocks archive downloaded.');
      } else {
        notify('error', res.message || 'Export failed.');
      }
    });
  };

  const handleImport = () => {
    if (!importJson.trim()) return;
    startTransition(async () => {
      const res = await importBlocksAction(importJson);
      if (res.success) {
        notify('success', res.message);
        setImportJson('');
        window.location.reload();
      } else {
        notify('error', res.message);
      }
    });
  };

  const filteredCurated = state.curated.filter(
    (s) => sectionCategory === 'all' || s.category === sectionCategory
  );

  return (
    <div className="space-y-6">
      {/* Status Notice */}
      {notice && (
        <div
          role="status"
          className={`py-2 px-3 border text-xs flex items-center justify-between ${
            notice.type === 'success'
              ? 'bg-[#FFFEFA] border-[#292923] text-[#292923]'
              : 'bg-[#FFFEFA] border-red-700 text-red-900'
          }`}
        >
          <span>{notice.message}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[11px] underline ml-4 hover:opacity-70"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Action Bar & Specimen Header */}
      <div className="border-b border-[#E7E3D8] pb-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold text-[#292923] tracking-tight">Blocks</h1>
            <p className="text-xs text-[#68665D] mt-0.5">Component catalogue and layouts for storefront pages.</p>
          </div>
          <Link
            href="/dashboard/builder"
            className="text-xs text-[#292923] underline hover:text-black inline-flex items-center gap-1 self-start sm:self-auto"
          >
            <span>Open Canvas</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>

        {/* Tab Navigation: Pure Typographic Strip */}
        <nav aria-label="Blocks navigation" className="mt-4 flex items-center gap-6 text-xs border-t border-[#E7E3D8] pt-3">
          {[
            { id: 'sections', label: 'Curated Sections', count: state.curated.length },
            { id: 'templates', label: 'Full Pages', count: state.templates.length },
            { id: 'custom', label: 'Custom Blocks', count: state.custom.length },
            { id: 'transfer', label: 'Import / Export' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`pb-1 transition-colors relative ${
                activeTab === tab.id
                  ? 'text-[#292923] font-semibold border-b-2 border-[#292923]'
                  : 'text-[#68665D] hover:text-[#292923]'
              }`}
            >
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span className="ml-1.5 text-[11px] font-mono text-[#68665D]">({tab.count})</span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* View 1: Curated Sections Catalogue */}
      {activeTab === 'sections' && (
        <div className="space-y-4">
          {/* Category Filter Pills */}
          <div className="flex items-center gap-2 text-xs overflow-x-auto pb-1">
            <span className="text-[#68665D] text-[11px] mr-1">Filter:</span>
            {['all', 'hero', 'features', 'faq', 'trust', 'cta'].map((cat) => (
              <button
                key={cat}
                onClick={() => setSectionCategory(cat)}
                className={`px-2.5 py-0.5 rounded-sm capitalize text-xs transition-colors ${
                  sectionCategory === cat
                    ? 'bg-[#292923] text-[#FFFEFA]'
                    : 'bg-[#FFFEFA] border border-[#E7E3D8] text-[#68665D] hover:text-[#292923]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Ledger Table */}
          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Name</th>
                  <th className="py-2.5 px-4 font-medium">Category</th>
                  <th className="py-2.5 px-4 font-medium">Component</th>
                  <th className="py-2.5 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {filteredCurated.map((sec) => (
                  <tr key={sec.id} className="hover:bg-[#FAF9F5] transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium text-[#292923]">{sec.name}</div>
                      <div className="text-[11px] text-[#68665D] mt-0.5">{sec.tagline}</div>
                    </td>
                    <td className="py-3 px-4 capitalize text-[#68665D]">{sec.category}</td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">
                      {sec.puckComponent?.type || 'section'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleOpenInsertModal(sec)}
                        disabled={isPending || state.availablePages.length === 0}
                        className="px-2.5 py-1 text-xs border border-[#292923] text-[#292923] hover:bg-[#292923] hover:text-[#FFFEFA] transition-colors disabled:opacity-40"
                      >
                        Insert
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View 2: Full Page Templates */}
      {activeTab === 'templates' && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                <th className="py-2.5 px-4 font-medium">Template</th>
                <th className="py-2.5 px-4 font-medium">Layout Scope</th>
                <th className="py-2.5 px-4 font-medium">Sections</th>
                <th className="py-2.5 px-4 font-medium text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3D8]">
              {state.templates.map((tpl) => (
                <tr key={tpl.id} className="hover:bg-[#FAF9F5] transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-medium text-[#292923]">{tpl.name}</div>
                    <div className="text-[11px] text-[#68665D] mt-0.5">{tpl.description}</div>
                  </td>
                  <td className="py-3 px-4 capitalize text-[#68665D]">{tpl.category}</td>
                  <td className="py-3 px-4 text-[#68665D] font-mono">{tpl.sectionsCount}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => handleOpenTemplateModal(tpl)}
                      disabled={isPending}
                      className="px-2.5 py-1 text-xs border border-[#292923] text-[#292923] hover:bg-[#292923] hover:text-[#FFFEFA] transition-colors disabled:opacity-40"
                    >
                      Use Template
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* View 3: Custom Blocks */}
      {activeTab === 'custom' && (
        <div className="space-y-4">
          {state.custom.length === 0 ? (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-8 text-center text-xs text-[#68665D]">
              No custom blocks saved yet. You can export sections from the Page Builder or paste JSON definitions into Transfer.
            </div>
          ) : (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Block Name</th>
                    <th className="py-2.5 px-4 font-medium">Category</th>
                    <th className="py-2.5 px-4 font-medium">Saved Date</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {state.custom.map((b) => (
                    <tr key={b.id} className="hover:bg-[#FAF9F5] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#292923]">{b.name}</div>
                        {b.description && (
                          <div className="text-[11px] text-[#68665D] mt-0.5">{b.description}</div>
                        )}
                      </td>
                      <td className="py-3 px-4 capitalize text-[#68665D]">{b.category}</td>
                      <td className="py-3 px-4 text-[#68665D] text-[11px]">
                        {new Date(b.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right space-x-2">
                        <button
                          onClick={() => handleOpenInsertModal(b)}
                          disabled={isPending || state.availablePages.length === 0}
                          className="px-2.5 py-1 text-xs border border-[#292923] text-[#292923] hover:bg-[#292923] hover:text-[#FFFEFA] transition-colors disabled:opacity-40"
                        >
                          Insert
                        </button>
                        <button
                          onClick={() => handleDeleteCustomBlock(b.id)}
                          disabled={isPending}
                          className="p-1 text-[#68665D] hover:text-red-700 transition-colors"
                          title="Delete block"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* View 4: Import / Export Transfer */}
      {activeTab === 'transfer' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-3">
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Export Library</h2>
            <p className="text-xs text-[#68665D] leading-relaxed">
              Download all saved merchant blocks as a structured JSON archive.
            </p>
            <button
              onClick={handleExport}
              disabled={isPending || state.custom.length === 0}
              className="px-3 py-1.5 text-xs border border-[#292923] text-[#292923] hover:bg-[#292923] hover:text-[#FFFEFA] transition-colors disabled:opacity-40"
            >
              Export JSON ({state.custom.length} blocks)
            </button>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-3">
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Import Blocks</h2>
            <p className="text-xs text-[#68665D] leading-relaxed">
              Paste JSON block definitions to add them to your store's custom repository.
            </p>
            <textarea
              placeholder="Paste blocks JSON content..."
              rows={4}
              value={importJson}
              onChange={(e) => setImportJson(e.target.value)}
              className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs font-mono text-[#292923] focus:outline-none focus:border-[#292923]"
            />
            <button
              onClick={handleImport}
              disabled={isPending || !importJson.trim()}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-40"
            >
              Import Blocks
            </button>
          </div>
        </div>
      )}

      {/* Insert Modal (Clean Architectural Dialog, Solid Neutral Overlay, No Glassmorphism) */}
      {insertModalOpen && selectedSection && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-[#FFFEFA] border border-[#E7E3D8] max-w-sm w-full p-5 space-y-4">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-sm font-semibold text-[#292923]">Insert Section</h2>
              <p className="text-xs text-[#68665D]">{selectedSection.name}</p>
            </div>

            <div className="space-y-1">
              <label className="block text-xs text-[#68665D]">Target Page Draft</label>
              <select
                value={targetPageId}
                onChange={(e) => setTargetPageId(e.target.value)}
                className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
              >
                {state.availablePages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.page_name} (/{p.page_slug})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E7E3D8]">
              <button
                type="button"
                onClick={() => setInsertModalOpen(false)}
                className="px-3 py-1.5 text-xs text-[#68665D] hover:text-[#292923]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmInsert}
                disabled={isPending}
                className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
              >
                {isPending ? 'Appending...' : 'Append Section'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Template Modal (Clean Architectural Dialog) */}
      {templateModalOpen && selectedTemplate && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-[#FFFEFA] border border-[#E7E3D8] max-w-sm w-full p-5 space-y-4">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-sm font-semibold text-[#292923]">Create Page Draft</h2>
              <p className="text-xs text-[#68665D]">{selectedTemplate.name}</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#68665D] mb-1">Page Name</label>
                <input
                  type="text"
                  required
                  value={newPageName}
                  onChange={(e) => setNewPageName(e.target.value)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">URL Path Slug</label>
                <input
                  type="text"
                  required
                  value={newPageSlug}
                  onChange={(e) => setNewPageSlug(e.target.value)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923] font-mono"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E7E3D8]">
              <button
                type="button"
                onClick={() => setTemplateModalOpen(false)}
                className="px-3 py-1.5 text-xs text-[#68665D] hover:text-[#292923]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmTemplate}
                disabled={isPending}
                className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
              >
                {isPending ? 'Creating...' : 'Create Draft'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
