'use client';

import React, { useState } from 'react';
import {
  RecommendationRule,
  MatchAnalytics,
  PlacementType,
  RecommendationStrategy,
} from '@/lib/apps/match/service';
import {
  createRuleAction,
  updateRuleAction,
  deleteRuleAction,
  rebuildCoPurchaseIndexAction,
} from './actions';

interface MatchViewProps {
  storeId: string;
  initialRules: RecommendationRule[];
  initialAnalytics: MatchAnalytics;
}

export function MatchView({
  storeId,
  initialRules,
  initialAnalytics,
}: MatchViewProps) {
  const [rules, setRules] = useState<RecommendationRule[]>(initialRules);
  const [analytics, setAnalytics] = useState<MatchAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<'rules' | 'create' | 'sync'>('rules');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [placementType, setPlacementType] = useState<PlacementType>('product_page_related');
  const [strategy, setStrategy] = useState<RecommendationStrategy>('co_purchase');
  const [limitCount, setLimitCount] = useState(4);

  const notify = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleCreateRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const res = await createRuleAction(storeId, {
      title,
      placement_type: placementType,
      strategy,
      limit_count: limitCount,
      is_active: true,
    });

    setSaving(false);
    if (res.success && res.rule) {
      setRules([res.rule, ...rules]);
      setAnalytics((prev) => ({
        ...prev,
        totalRules: prev.totalRules + 1,
        activePlacements: prev.activePlacements + 1,
      }));
      setTitle('');
      notify('success', 'Recommendation rule saved.');
      setActiveTab('rules');
    } else {
      notify('error', res.error || 'Failed to create rule.');
    }
  };

  const handleToggleActive = async (rule: RecommendationRule) => {
    const res = await updateRuleAction(storeId, rule.id, { is_active: !rule.is_active });
    if (res.success && res.rule) {
      setRules(rules.map((r) => (r.id === rule.id ? res.rule : r)));
    }
  };

  const handleDeleteRule = async (ruleId: string) => {
    if (!confirm('Delete this placement rule?')) return;
    const res = await deleteRuleAction(storeId, ruleId);
    if (res.success) {
      setRules(rules.filter((r) => r.id !== ruleId));
      notify('success', 'Placement deleted.');
    }
  };

  const handleRebuildIndex = async () => {
    setSaving(true);
    const res = await rebuildCoPurchaseIndexAction(storeId);
    setSaving(false);
    if (res.success) {
      notify('success', `Matrix synchronized: ${res.pairsIndexed} co-purchase pairs indexed.`);
    } else {
      notify('error', res.error || 'Sync failed.');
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
            <h1 className="text-base font-semibold text-[#292923] tracking-tight">Match</h1>
            <p className="text-xs text-[#68665D] mt-0.5">Order-derived co-purchase cross-sells and merchandise recommendations.</p>
          </div>
          <div className="text-xs text-[#68665D] font-mono">
            {rules.length} placements
          </div>
        </div>

        {/* Typographic Navigation Strip */}
        <nav aria-label="Match navigation" className="mt-4 flex items-center gap-6 text-xs border-t border-[#E7E3D8] pt-3">
          {[
            { id: 'rules', label: 'Recommendation Placements', count: rules.length },
            { id: 'create', label: 'Create Placement' },
            { id: 'sync', label: 'Co-Purchase Matrix' },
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

      {/* Tab 1: Rules */}
      {activeTab === 'rules' && (
        <div className="space-y-6">
          {/* Summary Strip (Flat Rule, No Bento Cards) */}
          <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
            <span className="text-[#292923]">
              Active Placements: <strong className="font-semibold">{analytics.activePlacements}</strong>
            </span>
            <span className="text-[#68665D]">
              Rendered Impressions: <strong className="text-[#292923] font-semibold">{analytics.impressions}</strong>
            </span>
            <span className="text-[#68665D]">
              Direct Clicks: <strong className="text-[#292923] font-semibold">{analytics.clicks}</strong>
            </span>
            <span className="text-[#68665D]">
              Engagement CTR: <strong className="text-[#292923] font-semibold">{analytics.ctr}%</strong>
            </span>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {rules.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No recommendation placements configured yet.
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Widget Title</th>
                    <th className="py-2.5 px-4 font-medium">Surface</th>
                    <th className="py-2.5 px-4 font-medium">Strategy</th>
                    <th className="py-2.5 px-4 font-medium text-center">Items</th>
                    <th className="py-2.5 px-4 font-medium text-center">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {rules.map((rule) => (
                    <tr key={rule.id} className="hover:bg-[#FAF9F5] transition-colors">
                      <td className="py-3 px-4 font-medium text-[#292923]">{rule.title}</td>
                      <td className="py-3 px-4 font-mono text-[11px] capitalize text-[#68665D]">
                        {rule.placement_type.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3 px-4 capitalize text-[#292923]">
                        {rule.strategy.replace(/_/g, ' ')}
                      </td>
                      <td className="py-3 px-4 text-center font-mono text-[#68665D]">{rule.limit_count}</td>
                      <td className="py-3 px-4 text-center">
                        <button
                          type="button"
                          onClick={() => handleToggleActive(rule)}
                          className="font-mono text-[11px] uppercase underline text-[#292923]"
                        >
                          {rule.is_active ? 'Active' : 'Disabled'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(rule.id)}
                          className="text-xs text-[#68665D] hover:text-red-700 underline"
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Create Placement */}
      {activeTab === 'create' && (
        <form onSubmit={handleCreateRule} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div>
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">New Recommendation Placement</h2>
            <p className="text-xs text-[#68665D] mt-0.5">Control where and how merchandise recommendations appear.</p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#E7E3D8]">
            <div>
              <label className="block text-xs text-[#68665D] mb-1">Placement Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Frequently Bought Together"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#68665D] mb-1">Target Surface</label>
                <select
                  value={placementType}
                  onChange={(e) => setPlacementType(e.target.value as any)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                >
                  <option value="product_page_related">Product Page Related</option>
                  <option value="cart_upsell">Cart Drawer Upsell</option>
                  <option value="post_purchase">Post-Purchase Order Confirmation</option>
                  <option value="home_featured">Home Page Selection</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">Algorithm Strategy</label>
                <select
                  value={strategy}
                  onChange={(e) => setStrategy(e.target.value as any)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                >
                  <option value="co_purchase">Co-Purchase (Frequently Bought Together)</option>
                  <option value="same_category">Same Category Bestsellers</option>
                  <option value="manual_pinned">Manual Pinned Products</option>
                  <option value="random_sample">Random Catalog Discovery</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#68665D] mb-1">Maximum Items Rendered</label>
              <input
                type="number"
                min={1}
                max={12}
                value={limitCount}
                onChange={(e) => setLimitCount(Number(e.target.value))}
                className="w-24 bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7E3D8] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Placement'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 3: Co-Purchase Matrix Sync */}
      {activeTab === 'sync' && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div>
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Historical Association Rebuild</h2>
            <p className="text-xs text-[#68665D] mt-0.5">
              Processes completed multi-item orders in your store and rebuilds pairwise co-occurrence frequencies without external AI dependencies.
            </p>
          </div>

          <div className="pt-2 border-t border-[#E7E3D8]">
            <button
              type="button"
              onClick={handleRebuildIndex}
              disabled={saving}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
            >
              {saving ? 'Rebuilding Index...' : 'Rebuild Co-Purchase Matrix'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
