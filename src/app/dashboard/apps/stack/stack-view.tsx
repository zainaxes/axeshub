'use client';

import React, { useState } from 'react';
import {
  StackOffer,
  StackAnalytics,
  OfferType,
  CartDiscountResult,
} from '@/lib/apps/stack/service';
import {
  createOfferAction,
  updateOfferAction,
  deleteOfferAction,
  calculateCartDiscountsAction,
} from './actions';

interface StackViewProps {
  storeId: string;
  initialOffers: StackOffer[];
  initialAnalytics: StackAnalytics;
}

export function StackView({
  storeId,
  initialOffers,
  initialAnalytics,
}: StackViewProps) {
  const [offers, setOffers] = useState<StackOffer[]>(initialOffers);
  const [analytics, setAnalytics] = useState<StackAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<'offers' | 'create' | 'simulator'>('offers');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  // Form state
  const [title, setTitle] = useState('');
  const [offerType, setOfferType] = useState<OfferType>('quantity_breaks');
  const [priority, setPriority] = useState(0);
  const [minQty, setMinQty] = useState(3);
  const [discountValue, setDiscountValue] = useState(15);
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed_amount'>('percentage');

  // Simulator state
  const [simProductTitle] = useState('Premium Oxford Shirt');
  const [simProductId] = useState('prod-shirt-1');
  const [simQty, setSimQty] = useState(3);
  const [simUnitPriceCents] = useState(5000); // $50.00
  const [simResult, setSimResult] = useState<CartDiscountResult | null>(null);

  const notify = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleCreateOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const ruleType =
      offerType === 'quantity_breaks'
        ? 'tier_discount'
        : offerType === 'bogo'
        ? 'buy_x_get_y'
        : 'bundle_price';

    const res = await createOfferAction(storeId, {
      title,
      offer_type: offerType,
      status: 'active',
      priority,
      combinable: false,
      rules: [
        {
          rule_type: ruleType as any,
          discount_type: discountType,
          discount_value: discountValue,
          min_quantity: minQty,
        },
      ],
      items: [],
    });

    setSaving(false);
    if (res.success && res.offer) {
      setOffers([res.offer, ...offers]);
      setAnalytics((prev) => ({
        ...prev,
        totalOffers: prev.totalOffers + 1,
        activeOffers: prev.activeOffers + 1,
      }));
      setTitle('');
      notify('success', 'Offer created.');
      setActiveTab('offers');
    } else {
      notify('error', res.error || 'Failed to create offer.');
    }
  };

  const handleToggleStatus = async (offer: StackOffer) => {
    const nextStatus = offer.status === 'active' ? 'paused' : 'active';
    const res = await updateOfferAction(storeId, offer.id, { status: nextStatus });
    if (res.success && res.offer) {
      setOffers(offers.map((o) => (o.id === offer.id ? res.offer : o)));
    }
  };

  const handleDeleteOffer = async (offerId: string) => {
    if (!confirm('Delete this promotional offer?')) return;
    const res = await deleteOfferAction(storeId, offerId);
    if (res.success) {
      setOffers(offers.filter((o) => o.id !== offerId));
      notify('success', 'Offer deleted.');
    }
  };

  const handleRunSimulation = async () => {
    setSaving(true);
    const res = await calculateCartDiscountsAction(storeId, [
      {
        productId: simProductId,
        quantity: simQty,
        unitPriceCents: simUnitPriceCents,
      },
    ]);
    setSaving(false);
    if (res.success && res.calculation) {
      setSimResult(res.calculation);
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
            <h1 className="text-base font-semibold text-[#292923] tracking-tight">Stack</h1>
            <p className="text-xs text-[#68665D] mt-0.5">Quantity breaks, fixed bundles, and buy-one-get-one checkout incentives.</p>
          </div>
          <div className="text-xs text-[#68665D] font-mono">
            {offers.length} configured rules
          </div>
        </div>

        {/* Typographic Navigation Strip */}
        <nav aria-label="Stack navigation" className="mt-4 flex items-center gap-6 text-xs border-t border-[#E7E3D8] pt-3">
          {[
            { id: 'offers', label: 'Promotional Offers', count: offers.length },
            { id: 'create', label: 'Create Offer' },
            { id: 'simulator', label: 'Discount Calculator' },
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

      {/* Tab 1: Offers */}
      {activeTab === 'offers' && (
        <div className="space-y-6">
          {/* Summary Strip (Flat Rule, No Bento Cards) */}
          <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
            <span className="text-[#292923]">
              Active Campaigns: <strong className="font-semibold">{analytics.activeOffers}</strong>
            </span>
            <span className="text-[#68665D]">
              Total Redemptions: <strong className="text-[#292923] font-semibold">{analytics.totalRedemptions}</strong>
            </span>
            <span className="text-[#68665D]">
              Total Granted: <strong className="text-[#292923] font-semibold">${(analytics.totalDiscountsGrantedCents / 100).toFixed(2)}</strong>
            </span>
            <span className="text-[#68665D]">
              Authority: <strong className="text-[#292923] font-semibold">Server-Side Integer Math</strong>
            </span>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {offers.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No promotional offers configured yet.
              </div>
            ) : (
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Offer Title</th>
                    <th className="py-2.5 px-4 font-medium">Type</th>
                    <th className="py-2.5 px-4 font-medium">Rule Summary</th>
                    <th className="py-2.5 px-4 font-medium text-center">Priority</th>
                    <th className="py-2.5 px-4 font-medium text-center">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {offers.map((offer) => {
                    const firstRule = offer.rules?.[0];
                    const summary = firstRule
                      ? firstRule.discount_type === 'percentage'
                        ? `${firstRule.discount_value}% off (Min ${firstRule.min_quantity})`
                        : `$${(firstRule.discount_value / 100).toFixed(2)} off (Min ${firstRule.min_quantity})`
                      : 'Standard Rule';

                    return (
                      <tr key={offer.id} className="hover:bg-[#FAF9F5] transition-colors">
                        <td className="py-3 px-4 font-medium text-[#292923]">{offer.title}</td>
                        <td className="py-3 px-4 font-mono text-[11px] capitalize text-[#68665D]">
                          {offer.offer_type.replace('_', ' ')}
                        </td>
                        <td className="py-3 px-4 text-[#292923]">{summary}</td>
                        <td className="py-3 px-4 text-center font-mono text-[#68665D]">{offer.priority}</td>
                        <td className="py-3 px-4 text-center">
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(offer)}
                            className="font-mono text-[11px] uppercase underline text-[#292923]"
                          >
                            {offer.status}
                          </button>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteOffer(offer.id)}
                            className="text-xs text-[#68665D] hover:text-red-700 underline"
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* Tab 2: Create Offer */}
      {activeTab === 'create' && (
        <form onSubmit={handleCreateOffer} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div>
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">New Promotion Definition</h2>
            <p className="text-xs text-[#68665D] mt-0.5">Rules are evaluated atomically during cart and checkout recalculation.</p>
          </div>

          <div className="space-y-3 pt-2 border-t border-[#E7E3D8]">
            <div>
              <label className="block text-xs text-[#68665D] mb-1">Offer Title</label>
              <input
                type="text"
                required
                placeholder="e.g. Buy 3 Shirts, Get 15% Off"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#68665D] mb-1">Offer Type</label>
                <select
                  value={offerType}
                  onChange={(e) => setOfferType(e.target.value as any)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                >
                  <option value="quantity_breaks">Quantity Breaks</option>
                  <option value="fixed_bundle">Fixed Bundle</option>
                  <option value="bogo">BOGO (Buy X, Get Y)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">Evaluation Priority</label>
                <input
                  type="number"
                  value={priority}
                  onChange={(e) => setPriority(Number(e.target.value))}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-[#68665D] mb-1">Min. Quantity</label>
                <input
                  type="number"
                  min={1}
                  value={minQty}
                  onChange={(e) => setMinQty(Number(e.target.value))}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">Discount Type</label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as any)}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed_amount">Fixed Amount (Cents)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs text-[#68665D] mb-1">Discount Value</label>
                <input
                  type="number"
                  min={1}
                  value={discountValue}
                  onChange={(e) => setDiscountValue(Number(e.target.value))}
                  className="w-full bg-[#F7F5EE] border border-[#E7E3D8] p-2 text-xs text-[#292923] focus:outline-none focus:border-[#292923]"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#E7E3D8] flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Promotion'}
            </button>
          </div>
        </form>
      )}

      {/* Tab 3: Simulator */}
      {activeTab === 'simulator' && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div>
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Checkout Calculation Simulator</h2>
            <p className="text-xs text-[#68665D] mt-0.5">Test real-time stack evaluation against sample line items.</p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E7E3D8]">
            <div>
              <span className="block text-xs text-[#68665D] mb-1">Item</span>
              <span className="font-medium text-[#292923] block">{simProductTitle}</span>
            </div>
            <div>
              <span className="block text-xs text-[#68665D] mb-1">Quantity in Cart</span>
              <input
                type="number"
                min={1}
                value={simQty}
                onChange={(e) => setSimQty(Number(e.target.value))}
                className="w-20 bg-[#F7F5EE] border border-[#E7E3D8] p-1.5 text-xs text-[#292923]"
              />
            </div>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={handleRunSimulation}
              disabled={saving}
              className="px-3 py-1.5 text-xs bg-[#292923] text-[#FFFEFA] hover:bg-black transition-colors"
            >
              {saving ? 'Calculating...' : 'Run Discount Engine'}
            </button>
          </div>

          {simResult && (
            <div className="p-3 bg-[#F7F5EE] border border-[#E7E3D8] space-y-1 font-mono text-[11px] text-[#292923]">
              <div>Gross Subtotal: ${(simResult.originalSubtotalCents / 100).toFixed(2)}</div>
              <div>Discount Conceded: -${(simResult.totalDiscountCents / 100).toFixed(2)}</div>
              <div className="font-bold pt-1 border-t border-[#E7E3D8]">
                Final Net Total: ${(simResult.finalSubtotalCents / 100).toFixed(2)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
