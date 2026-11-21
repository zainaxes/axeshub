'use client';

import { useState, useTransition } from 'react';
import { Trash2 } from 'lucide-react';
import type { RankAppState } from './actions';
import { saveRedirectAction, deleteRedirectAction, saveSeoSettingsAction } from './actions';

interface Props {
  initialState: RankAppState;
}

export function RankView({ initialState }: Props) {
  const [state, setState] = useState<RankAppState>(initialState);
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<'audit' | 'redirects' | 'sitemap' | 'settings'>('audit');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Redirect form state
  const [redirectModalOpen, setRedirectModalOpen] = useState(false);
  const [redirectForm, setRedirectForm] = useState({
    sourcePath: '',
    targetPath: '',
    statusCode: 301,
  });

  // Settings form state
  const [settingsForm, setSettingsForm] = useState({
    enableSitemap: state.settings?.enable_sitemap ?? true,
    enableJsonLd: state.settings?.enable_json_ld ?? true,
    organizationLegalName: state.settings?.organization_legal_name || '',
    robotsTxtCustom: state.settings?.robots_txt_custom || '',
  });

  const notify = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleSaveRedirect = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveRedirectAction({
        sourcePath: redirectForm.sourcePath.trim(),
        targetPath: redirectForm.targetPath.trim(),
        statusCode: Number(redirectForm.statusCode),
      });

      if (res.success) {
        notify('success', res.message);
        setRedirectModalOpen(false);
        setRedirectForm({ sourcePath: '', targetPath: '', statusCode: 301 });
        window.location.reload();
      } else {
        notify('error', res.message);
      }
    });
  };

  const handleDeleteRedirect = (redirectId: string) => {
    if (!confirm('Delete this redirect rule?')) return;
    startTransition(async () => {
      const res = await deleteRedirectAction(redirectId);
      if (res.success) {
        notify('success', res.message);
        window.location.reload();
      } else {
        notify('error', res.message);
      }
    });
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    startTransition(async () => {
      const res = await saveSeoSettingsAction({
        enableSitemap: settingsForm.enableSitemap,
        enableJsonLd: settingsForm.enableJsonLd,
        organizationLegalName: settingsForm.organizationLegalName.trim(),
        robotsTxtCustom: settingsForm.robotsTxtCustom.trim(),
      });

      if (res.success) {
        notify('success', res.message);
      } else {
        notify('error', res.message);
      }
    });
  };

  const handleCopySitemap = () => {
    navigator.clipboard.writeText(state.sitemapXmlPreview);
    notify('success', 'Sitemap XML copied to clipboard.');
  };

  return (
    <div className="space-y-6">
      {/* Notice Banner */}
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

      {/* Header and Specimen Bar */}
      <div className="border-b border-[#E7E3D8] pb-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold text-[#292923] tracking-tight">Rank</h1>
            <p className="text-xs text-[#68665D] mt-0.5">Technical indexing, schema markup, and URL routing rules.</p>
          </div>
          <div className="text-xs text-[#68665D] font-mono">
            {state.audit.scannedItems} documents scanned
          </div>
        </div>

        {/* Typographic Navigation Strip */}
        <nav aria-label="Rank navigation" className="mt-4 flex items-center gap-6 text-xs border-t border-[#E7E3D8] pt-3">
          {[
            { id: 'audit', label: 'Technical Audit', count: state.audit.issues.length },
            { id: 'redirects', label: 'Redirect Rules', count: state.redirects.length },
            { id: 'sitemap', label: 'Sitemap & Robots' },
            { id: 'settings', label: 'Schema Settings' },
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

      {/* Tab 1: Technical Audit */}
      {activeTab === 'audit' && (
        <div className="space-y-4">
          {/* Summary Strip (Flat Rule, No Bento Cards, No Green/Red Glow) */}
          <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
            <span className="text-[#292923]">
              Critical: <strong className="font-semibold">{state.audit.summary.criticalCount}</strong>
            </span>
            <span className="text-[#68665D]">
              Recommendations: <strong className="text-[#292923] font-semibold">{state.audit.summary.warningCount}</strong>
            </span>
            <span className="text-[#68665D]">
              Compliant Checks: <strong className="text-[#292923] font-semibold">{state.audit.summary.passedCount}</strong>
            </span>
          </div>

          {state.audit.issues.length === 0 ? (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-8 text-center text-xs text-[#68665D]">
              No technical SEO defects detected across catalog items and builder pages.
            </div>
          ) : (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Issue</th>
                    <th className="py-2.5 px-4 font-medium">Severity</th>
                    <th className="py-2.5 px-4 font-medium">Scope</th>
                    <th className="py-2.5 px-4 font-medium">Remediation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {state.audit.issues.map((issue) => (
                    <tr key={issue.id} className="hover:bg-[#FAF9F5] transition-colors">
                      <td className="py-3 px-4">
                        <div className="font-medium text-[#292923]">{issue.title}</div>
                        <div className="text-[11px] text-[#68665D] mt-0.5">{issue.description}</div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] uppercase">
                        <span
                          className={
                            issue.severity === 'critical' ? 'text-red-900 font-semibold' : 'text-[#68665D]'
                          }
                        >
                          {issue.severity}
                        </span>
                      </td>
                      <td className="py-3 px-4 capitalize text-[#68665D] text-[11px]">{issue.resourceType}</td>
                      <td className="py-3 px-4 text-[#292923] text-[11px]">{issue.fixAction}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: 301 Redirect Rules */}
      {activeTab === 'redirects' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#68665D]">HTTP status 301 (permanent) and 302 (temporary) routes.</span>
            <button
              onClick={() => setRedirectModalOpen(true)}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors"
            >
              Add Redirect
            </button>
          </div>

          {state.redirects.length === 0 ? (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-8 text-center text-xs text-[#68665D]">
              No redirect rules configured. Create a rule to route old URLs or broken backlinks.
            </div>
          ) : (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Source Path</th>
                    <th className="py-2.5 px-4 font-medium">Target Destination</th>
                    <th className="py-2.5 px-4 font-medium">Code</th>
                    <th className="py-2.5 px-4 font-medium">Hits</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {state.redirects.map((r) => (
                    <tr key={r.id} className="hover:bg-[#FAF9F5] transition-colors">
                      <td className="py-3 px-4 font-mono text-[11px] text-[#292923]">{r.source_path}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">{r.target_path}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#292923]">{r.status_code}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">{r.hits_count}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          onClick={() => handleDeleteRedirect(r.id)}
                          disabled={isPending}
                          className="p-1 text-[#68665D] hover:text-red-700 transition-colors"
                          title="Delete rule"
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

      {/* Tab 3: XML Sitemap & Robots */}
      {activeTab === 'sitemap' && (
        <div className="space-y-6">
          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">XML Sitemap</h2>
                <p className="text-xs text-[#68665D] mt-0.5">Automated index delivered at /sitemap.xml</p>
              </div>
              <button
                type="button"
                onClick={handleCopySitemap}
                className="px-2.5 py-1 text-xs border border-[#292923] text-[#292923] hover:bg-[#292923] hover:text-[#FFFEFA] transition-colors"
              >
                Copy XML
              </button>
            </div>
            <pre className="p-3 bg-[#F7F5EE] border border-[#E7E3D8] text-[11px] font-mono text-[#292923] overflow-x-auto max-h-56 leading-relaxed">
              {state.sitemapXmlPreview}
            </pre>
          </div>

          <form onSubmit={handleSaveSettings} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-3">
            <div>
              <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Robots.txt Directives</h2>
              <p className="text-xs text-[#68665D] mt-0.5">Default crawler exclusions protect checkout and customer accounts.</p>
            </div>
            <textarea
              rows={4}
              placeholder="e.g. Disallow: /private-preview"
              value={settingsForm.robotsTxtCustom}
              onChange={(e) => setSettingsForm({ ...settingsForm, robotsTxtCustom: e.target.value })}
              className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs font-mono text-[#292923] focus:outline-none focus:border-[#292923]"
            />
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isPending}
                className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
              >
                {isPending ? 'Saving...' : 'Save Directives'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 4: Schema Settings */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl">
          <div>
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Schema.org Structured Data</h2>
            <p className="text-xs text-[#68665D] mt-0.5">Automated JSON-LD metadata for search engine crawlers.</p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#E7E3D8]">
            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.enableJsonLd}
                onChange={(e) => setSettingsForm({ ...settingsForm, enableJsonLd: e.target.checked })}
                className="mt-0.5 accent-[#292923]"
              />
              <span className="text-xs text-[#292923]">Generate Product and Organization JSON-LD on storefront</span>
            </label>

            <label className="flex items-start gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={settingsForm.enableSitemap}
                onChange={(e) => setSettingsForm({ ...settingsForm, enableSitemap: e.target.checked })}
                className="mt-0.5 accent-[#292923]"
              />
              <span className="text-xs text-[#292923]">Serve public XML sitemap route</span>
            </label>

            <div className="pt-2">
              <label className="block text-xs text-[#68665D] mb-1">Organization Legal Entity</label>
              <input
                type="text"
                placeholder="e.g. Axes Studio Ltd."
                value={settingsForm.organizationLegalName}
                onChange={(e) => setSettingsForm({ ...settingsForm, organizationLegalName: e.target.value })}
                className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7E3D8] flex justify-end">
            <button
              type="submit"
              disabled={isPending}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
            >
              {isPending ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Add Redirect Dialog (No Glassmorphism, Solid Flat Overlay) */}
      {redirectModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleSaveRedirect} className="bg-[#FFFEFA] border border-[#E7E3D8] max-w-sm w-full p-5 space-y-4">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-sm font-semibold text-[#292923]">Add Redirect Rule</h2>
              <p className="text-xs text-[#68665D]">Route incoming requests with circular loop detection.</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#68665D] mb-1">Source URL Path</label>
                <input
                  type="text"
                  required
                  placeholder="/old-path"
                  value={redirectForm.sourcePath}
                  onChange={(e) => setRedirectForm({ ...redirectForm, sourcePath: e.target.value })}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs font-mono text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">Target Destination</label>
                <input
                  type="text"
                  required
                  placeholder="/products/new-path"
                  value={redirectForm.targetPath}
                  onChange={(e) => setRedirectForm({ ...redirectForm, targetPath: e.target.value })}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs font-mono text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">HTTP Status</label>
                <select
                  value={redirectForm.statusCode}
                  onChange={(e) => setRedirectForm({ ...redirectForm, statusCode: Number(e.target.value) })}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                >
                  <option value="301">301 — Permanent</option>
                  <option value="302">302 — Temporary</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E7E3D8]">
              <button
                type="button"
                onClick={() => setRedirectModalOpen(false)}
                className="px-3 py-1.5 text-xs text-[#68665D] hover:text-[#292923]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
              >
                {isPending ? 'Saving...' : 'Save Rule'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
