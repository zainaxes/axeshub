'use client';

import React, { useState } from 'react';
import {
  PwaConfig,
  PwaDiagnosticReport,
} from '@/lib/apps/pocket/service';
import { updatePwaConfigAction, bumpCacheVersionAction } from './actions';

interface PocketViewProps {
  storeId: string;
  initialConfig: PwaConfig;
  initialDiagnostics: PwaDiagnosticReport;
  initialAnalytics: { promptShownCount: number; installedCount: number };
  initialManifest: Record<string, any>;
}

export function PocketView({
  storeId,
  initialConfig,
  initialDiagnostics,
  initialAnalytics,
  initialManifest,
}: PocketViewProps) {
  const [config, setConfig] = useState<PwaConfig>(initialConfig);
  const [diagnostics, setDiagnostics] = useState<PwaDiagnosticReport>(initialDiagnostics);
  const [manifest, setManifest] = useState<Record<string, any>>(initialManifest);
  const [activeTab, setActiveTab] = useState<'overview' | 'manifest' | 'diagnostics' | 'preview'>('overview');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form state
  const [formName, setFormName] = useState(config.name);
  const [formShortName, setFormShortName] = useState(config.short_name);
  const [formDescription, setFormDescription] = useState(config.description || '');
  const [formThemeColor, setFormThemeColor] = useState(config.theme_color);
  const [formBackgroundColor, setFormBackgroundColor] = useState(config.background_color);
  const [formDisplay, setFormDisplay] = useState(config.display);
  const [formOffline, setFormOffline] = useState(config.offline_enabled);

  const notify = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const res = await updatePwaConfigAction(storeId, {
      name: formName,
      short_name: formShortName,
      description: formDescription,
      theme_color: formThemeColor,
      background_color: formBackgroundColor,
      display: formDisplay,
      offline_enabled: formOffline,
    });

    setSaving(false);
    if (res.success && res.config && res.diagnostics && res.manifest) {
      setConfig(res.config);
      setDiagnostics(res.diagnostics);
      setManifest(res.manifest);
      notify('success', 'PWA manifest updated.');
    } else {
      notify('error', res.error || 'Failed to save.');
    }
  };

  const handleBumpCache = async () => {
    setSaving(true);
    const res = await bumpCacheVersionAction(storeId);
    setSaving(false);
    if (res.success && res.cacheVersion) {
      setConfig((prev) => ({ ...prev, cache_version: res.cacheVersion }));
      notify('success', `Cache advanced to v${res.cacheVersion}.`);
    } else {
      notify('error', res.error || 'Failed to advance cache.');
    }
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

      {/* Specimen Header */}
      <div className="border-b border-[#E7E3D8] pb-4">
        <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold text-[#292923] tracking-tight">Pocket</h1>
            <p className="text-xs text-[#68665D] mt-0.5">Progressive web app manifest, install criteria, and service worker cache boundaries.</p>
          </div>
          <div className="text-xs text-[#68665D] font-mono">
            Cache scope v{config.cache_version}
          </div>
        </div>

        {/* Typographic Navigation Strip */}
        <nav aria-label="Pocket navigation" className="mt-4 flex items-center gap-6 text-xs border-t border-[#E7E3D8] pt-3">
          {[
            { id: 'overview', label: 'Overview & Scope' },
            { id: 'manifest', label: 'Manifest Directives' },
            { id: 'diagnostics', label: 'Standards Audit' },
            { id: 'preview', label: 'Cache & Raw JSON' },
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
            </button>
          ))}
        </nav>
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Summary Strip (Flat Rule, No Bento Cards) */}
          <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
            <span className="text-[#292923]">
              Conformance: <strong className="font-semibold">{diagnostics.isInstallable ? 'Installable' : 'Incomplete'}</strong>
            </span>
            <span className="text-[#68665D]">
              Active Cache: <strong className="text-[#292923] font-semibold">v{config.cache_version}</strong>
            </span>
            <span className="text-[#68665D]">
              Display: <strong className="text-[#292923] font-semibold capitalize">{config.display}</strong>
            </span>
            <span className="text-[#68665D]">
              Private Network Boundary: <strong className="text-[#292923] font-semibold">Network-Only Enforced</strong>
            </span>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-2 text-xs">
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Network-Only Security Boundary</h2>
            <p className="text-[#68665D] leading-relaxed">
              Pocket guarantees absolute customer data security: transactional routes (/checkout, /account, /cart, and /api/) are never cached offline. Only static storefront shells and assets are cached to prevent any possibility of cross-customer data leakage.
            </p>
          </div>
        </div>
      )}

      {/* Tab 2: Manifest Directives */}
      {activeTab === 'manifest' && (
        <form onSubmit={handleSave} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div>
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Web App Manifest Configuration</h2>
            <p className="text-xs text-[#68665D] mt-0.5">Parameters served to Chromium and Safari during home-screen installation.</p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#E7E3D8]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#68665D] mb-1">Application Full Name</label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">Short Name (Under Icon)</label>
                <input
                  type="text"
                  required
                  maxLength={15}
                  value={formShortName}
                  onChange={(e) => setFormShortName(e.target.value)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#68665D] mb-1">Description</label>
              <textarea
                rows={2}
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#68665D] mb-1">Theme Color</label>
                <input
                  type="text"
                  value={formThemeColor}
                  onChange={(e) => setFormThemeColor(e.target.value)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs font-mono text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">Background Color</label>
                <input
                  type="text"
                  value={formBackgroundColor}
                  onChange={(e) => setFormBackgroundColor(e.target.value)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs font-mono text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">Display Mode</label>
                <select
                  value={formDisplay}
                  onChange={(e) => setFormDisplay(e.target.value as any)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                >
                  <option value="standalone">Standalone</option>
                  <option value="minimal-ui">Minimal UI</option>
                  <option value="fullscreen">Fullscreen</option>
                  <option value="browser">Browser Tab</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between py-2 border-t border-[#E7E3D8]">
              <div>
                <span className="font-medium text-[#292923] block">Offline Fallback Page</span>
                <span className="text-[#68665D]">Serve static offline message when network connection drops.</span>
              </div>
              <input
                type="checkbox"
                checked={formOffline}
                onChange={(e) => setFormOffline(e.target.checked)}
                className="accent-[#292923]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7E3D8] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Manifest'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 3: Diagnostics */}
      {activeTab === 'diagnostics' && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          <div className="p-3 border-b border-[#E7E3D8] bg-[#F7F5EE] flex justify-between items-center text-xs">
            <span className="font-medium text-[#292923]">PWA Standards Checklist</span>
            <span className="font-mono text-[#68665D]">
              {diagnostics.isInstallable ? 'All Criteria Met' : 'Action Required'}
            </span>
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E7E3D8] text-[#68665D]">
                <th className="py-2.5 px-4 font-medium">Standard Check</th>
                <th className="py-2.5 px-4 font-medium">Diagnostic Detail</th>
                <th className="py-2.5 px-4 font-medium text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3D8]">
              {diagnostics.checks.map((item, idx) => (
                <tr key={idx} className="hover:bg-[#FAF9F5] transition-colors">
                  <td className="py-3 px-4 font-medium text-[#292923]">{item.check}</td>
                  <td className="py-3 px-4 text-[#68665D]">{item.message}</td>
                  <td className="py-3 px-4 text-right font-mono text-[11px] uppercase">
                    <span
                      className={
                        item.status === 'pass'
                          ? 'text-[#292923] font-semibold'
                          : 'text-red-900 font-semibold'
                      }
                    >
                      {item.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 4: Cache & Raw JSON */}
      {activeTab === 'preview' && (
        <div className="space-y-6">
          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Cache Lifecycle & Invalidation</h2>
                <p className="text-xs text-[#68665D] mt-0.5">
                  Currently running version v{config.cache_version}. Advancing this version causes client service workers to refresh cached shells.
                </p>
              </div>
              <button
                type="button"
                onClick={handleBumpCache}
                disabled={saving}
                className="px-3 py-1.5 text-xs border border-[#292923] text-[#292923] hover:bg-[#292923] hover:text-[#FFFEFA] transition-colors disabled:opacity-40"
              >
                Advance Cache Version
              </button>
            </div>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-2">
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Generated Manifest Document</h2>
            <pre className="p-3 bg-[#F7F5EE] border border-[#E7E3D8] text-[11px] font-mono text-[#292923] overflow-x-auto leading-relaxed">
              {JSON.stringify(manifest, null, 2)}
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
