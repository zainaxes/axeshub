'use client';

import { useState, useTransition } from 'react';
import { Trash2 } from 'lucide-react';
import type { FindDashboardState } from './actions';
import {
  testSearchAction,
  saveSynonymGroupAction,
  deleteSynonymGroupAction,
  saveRuleAction,
  deleteRuleAction,
} from './actions';

interface Props {
  initialState: FindDashboardState;
}

export function FindView({ initialState }: Props) {
  const [state, setState] = useState<FindDashboardState>(initialState);
  const [isPending, startTransition] = useTransition();

  const [activeTab, setActiveTab] = useState<'inspector' | 'synonyms' | 'rules' | 'analytics'>('inspector');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Inspector state
  const [testQuery, setTestQuery] = useState('');
  const [testResults, setTestResults] = useState<any>(null);

  // Synonym form
  const [synonymModalOpen, setSynonymModalOpen] = useState(false);
  const [synonymInput, setSynonymInput] = useState('');

  // Rule form
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [ruleForm, setRuleForm] = useState({
    queryTerm: '',
    ruleType: 'pin' as 'pin' | 'hide' | 'redirect',
    targetId: state.products[0]?.id || '',
    redirectPath: '',
  });

  const notify = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleRunSearch = () => {
    if (!testQuery.trim()) return;
    startTransition(async () => {
      const res = await testSearchAction(testQuery);
      setTestResults(res);
    });
  };

  const handleSaveSynonym = (e: React.FormEvent) => {
    e.preventDefault();
    const terms = synonymInput.split(',').map((t) => t.trim()).filter(Boolean);
    if (terms.length < 2) {
      notify('error', 'Enter at least 2 comma-separated terms.');
      return;
    }

    startTransition(async () => {
      const res = await saveSynonymGroupAction(terms);
      if (res.success) {
        notify('success', res.message);
        setSynonymModalOpen(false);
        setSynonymInput('');
        window.location.reload();
      } else {
        notify('error', res.message);
      }
    });
  };

  const handleDeleteSynonym = (id: string) => {
    if (!confirm('Delete this synonym group?')) return;
    startTransition(async () => {
      const res = await deleteSynonymGroupAction(id);
      if (res.success) {
        notify('success', res.message);
        window.location.reload();
      } else {
        notify('error', res.message);
      }
    });
  };

  const handleSaveRule = (e: React.FormEvent) => {
    e.preventDefault();
    const target = ruleForm.ruleType === 'redirect' ? ruleForm.redirectPath.trim() : ruleForm.targetId;
    if (!ruleForm.queryTerm.trim() || !target) {
      notify('error', 'Provide query term and target.');
      return;
    }

    startTransition(async () => {
      const res = await saveRuleAction({
        queryTerm: ruleForm.queryTerm.trim(),
        ruleType: ruleForm.ruleType,
        targetId: target,
      });

      if (res.success) {
        notify('success', res.message);
        setRuleModalOpen(false);
        setRuleForm({ queryTerm: '', ruleType: 'pin', targetId: state.products[0]?.id || '', redirectPath: '' });
        window.location.reload();
      } else {
        notify('error', res.message);
      }
    });
  };

  const handleDeleteRule = (id: string) => {
    if (!confirm('Delete this merchandising rule?')) return;
    startTransition(async () => {
      const res = await deleteRuleAction(id);
      if (res.success) {
        notify('success', res.message);
        window.location.reload();
      } else {
        notify('error', res.message);
      }
    });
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
            <h1 className="text-base font-semibold text-[#292923] tracking-tight">Find</h1>
            <p className="text-xs text-[#68665D] mt-0.5">Storefront search index, synonym dictionaries, and rank rules.</p>
          </div>
          <div className="text-xs text-[#68665D] font-mono">
            {state.analytics.totalSearches} queries logged
          </div>
        </div>

        {/* Typographic Navigation Strip */}
        <nav aria-label="Find navigation" className="mt-4 flex items-center gap-6 text-xs border-t border-[#E7E3D8] pt-3">
          {[
            { id: 'inspector', label: 'Query Inspector' },
            { id: 'synonyms', label: 'Synonym Dictionary', count: state.synonyms.length },
            { id: 'rules', label: 'Merchandising Rules', count: state.rules.length },
            { id: 'analytics', label: 'Search Logs' },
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

      {/* Tab 1: Live Query Inspector */}
      {activeTab === 'inspector' && (
        <div className="space-y-4">
          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-3">
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Query Resolution Inspector</h2>
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="Enter search term (e.g. watch, shoes, bag)..."
                value={testQuery}
                onChange={(e) => setTestQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleRunSearch()}
                className="flex-1 bg-[#F7F5EE] border border-[#E7E3D8] px-3 py-1.5 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
              />
              <button
                type="button"
                onClick={handleRunSearch}
                disabled={isPending || !testQuery.trim()}
                className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-40"
              >
                {isPending ? 'Executing...' : 'Execute'}
              </button>
            </div>
          </div>

          {testResults && (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-[#E7E3D8] pb-3 text-xs">
                <div>
                  Query: <span className="font-mono font-semibold text-[#292923]">"{testResults.query}"</span> ·{' '}
                  <span className="text-[#68665D]">{testResults.totalCount} matches</span>
                </div>
                {testResults.redirectUrl && (
                  <span className="font-mono text-[11px] text-[#292923] border border-[#E7E3D8] px-2 py-0.5">
                    Redirect &rarr; {testResults.redirectUrl}
                  </span>
                )}
              </div>

              {testResults.products.length === 0 ? (
                <div className="py-6 text-center text-xs text-[#68665D]">
                  Zero products matched this query.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                        <th className="py-2.5 px-4 font-medium">Product</th>
                        <th className="py-2.5 px-4 font-medium">Description</th>
                        <th className="py-2.5 px-4 font-medium text-right">Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E7E3D8]">
                      {testResults.products.map((p: any) => (
                        <tr key={p.id} className="hover:bg-[#FAF9F5] transition-colors">
                          <td className="py-2.5 px-4 font-medium text-[#292923]">{p.name}</td>
                          <td className="py-2.5 px-4 text-[#68665D] truncate max-w-xs">{p.description}</td>
                          <td className="py-2.5 px-4 text-right font-mono text-[#292923]">
                            ${((p.sale_price || 0) / 100).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Synonyms Dictionary */}
      {activeTab === 'synonyms' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#68665D]">Terms mapped within a group match symmetrically.</span>
            <button
              type="button"
              onClick={() => setSynonymModalOpen(true)}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors"
            >
              Add Synonym Group
            </button>
          </div>

          {state.synonyms.length === 0 ? (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-8 text-center text-xs text-[#68665D]">
              No synonyms configured. Add equivalent terms (e.g. sneakers, trainers, running shoes).
            </div>
          ) : (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Equivalent Terms</th>
                    <th className="py-2.5 px-4 font-medium">Count</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {state.synonyms.map((s) => (
                    <tr key={s.id} className="hover:bg-[#FAF9F5] transition-colors">
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5">
                          {s.terms.map((t) => (
                            <span
                              key={t}
                              className="px-2 py-0.5 text-xs font-mono bg-[#F7F5EE] border border-[#E7E3D8] text-[#292923]"
                            >
                              {t}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[#68665D]">{s.terms.length}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteSynonym(s.id)}
                          disabled={isPending}
                          className="p-1 text-[#68665D] hover:text-red-700 transition-colors"
                          title="Delete group"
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

      {/* Tab 3: Merchandising Rules */}
      {activeTab === 'rules' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#68665D]">Override default relevancy ranking per search query.</span>
            <button
              type="button"
              onClick={() => setRuleModalOpen(true)}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors"
            >
              Add Rule
            </button>
          </div>

          {state.rules.length === 0 ? (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-8 text-center text-xs text-[#68665D]">
              No merchandising rules created. Pin priority items or redirect queries to specific pages.
            </div>
          ) : (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Query Term</th>
                    <th className="py-2.5 px-4 font-medium">Directive</th>
                    <th className="py-2.5 px-4 font-medium">Target Item or URL</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {state.rules.map((r) => (
                    <tr key={r.id} className="hover:bg-[#FAF9F5] transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-[#292923]">"{r.query_term}"</td>
                      <td className="py-3 px-4 font-mono text-[11px] uppercase text-[#292923]">
                        {r.rule_type}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">
                        {r.rule_type === 'redirect'
                          ? r.target_id
                          : state.products.find((p) => p.id === r.target_id)?.name || r.target_id}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteRule(r.id)}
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

      {/* Tab 4: Search Logs & Zero-Result Analytics */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-3">
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Top Queries</h2>
            {state.analytics.topTerms.length === 0 ? (
              <p className="text-xs text-[#68665D] py-6 text-center">No search activity logged yet.</p>
            ) : (
              <div className="divide-y divide-[#E7E3D8] text-xs">
                {state.analytics.topTerms.map((t) => (
                  <div key={t.query} className="py-2.5 flex items-center justify-between">
                    <span className="font-mono text-[#292923]">"{t.query}"</span>
                    <span className="font-mono text-[#68665D]">{t.count}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-3">
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Zero-Result Queries</h2>
            {state.analytics.zeroResultTerms.length === 0 ? (
              <p className="text-xs text-[#68665D] py-6 text-center">No zero-result searches recorded.</p>
            ) : (
              <div className="divide-y divide-[#E7E3D8] text-xs">
                {state.analytics.zeroResultTerms.map((z) => (
                  <div key={z.query} className="py-2.5 flex items-center justify-between">
                    <span className="font-mono text-[#292923]">"{z.query}"</span>
                    <span className="font-mono text-[#68665D]">{z.count} missed</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Synonym Modal (Solid Flat Neutral Dialog) */}
      {synonymModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleSaveSynonym} className="bg-[#FFFEFA] border border-[#E7E3D8] max-w-sm w-full p-5 space-y-4">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-sm font-semibold text-[#292923]">New Synonym Group</h2>
              <p className="text-xs text-[#68665D]">Comma-separated interchangeable terms.</p>
            </div>

            <div>
              <label className="block text-xs text-[#68665D] mb-1">Keywords</label>
              <input
                type="text"
                required
                placeholder="sneakers, trainers, kicks"
                value={synonymInput}
                onChange={(e) => setSynonymInput(e.target.value)}
                className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E7E3D8]">
              <button
                type="button"
                onClick={() => setSynonymModalOpen(false)}
                className="px-3 py-1.5 text-xs text-[#68665D] hover:text-[#292923]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isPending}
                className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
              >
                {isPending ? 'Saving...' : 'Save Group'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Merchandising Rule Modal (Solid Flat Neutral Dialog) */}
      {ruleModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <form onSubmit={handleSaveRule} className="bg-[#FFFEFA] border border-[#E7E3D8] max-w-sm w-full p-5 space-y-4">
            <div className="border-b border-[#E7E3D8] pb-2">
              <h2 className="text-sm font-semibold text-[#292923]">New Merchandising Rule</h2>
              <p className="text-xs text-[#68665D]">Pin, hide, or redirect a specific query.</p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#68665D] mb-1">Search Query</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. leather watch"
                  value={ruleForm.queryTerm}
                  onChange={(e) => setRuleForm({ ...ruleForm, queryTerm: e.target.value })}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">Directive</label>
                <select
                  value={ruleForm.ruleType}
                  onChange={(e) => setRuleForm({ ...ruleForm, ruleType: e.target.value as any })}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                >
                  <option value="pin">Pin product to top of results</option>
                  <option value="hide">Hide product from results</option>
                  <option value="redirect">Redirect query to URL</option>
                </select>
              </div>

              {ruleForm.ruleType === 'redirect' ? (
                <div>
                  <label className="block text-xs text-[#68665D] mb-1">Redirect Path</label>
                  <input
                    type="text"
                    required
                    placeholder="/collections/sale"
                    value={ruleForm.redirectPath}
                    onChange={(e) => setRuleForm({ ...ruleForm, redirectPath: e.target.value })}
                    className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs font-mono text-[#292923] focus:outline-none focus:border-[#292923]"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs text-[#68665D] mb-1">Target Product</label>
                  <select
                    value={ruleForm.targetId}
                    onChange={(e) => setRuleForm({ ...ruleForm, targetId: e.target.value })}
                    className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                  >
                    {state.products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-[#E7E3D8]">
              <button
                type="button"
                onClick={() => setRuleModalOpen(false)}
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
