'use client';

import React, { useState } from 'react';
import {
  PortalSettings,
  AccountAnalytics,
  PrivacyRequest,
  PortalNavigationItem,
} from '@/lib/apps/account/service';
import { updatePortalSettingsAction } from './actions';

interface AccountViewProps {
  storeId: string;
  initialSettings: PortalSettings;
  initialAnalytics: AccountAnalytics;
  initialPrivacyRequests: PrivacyRequest[];
  initialPortalNav: PortalNavigationItem[];
}

export function AccountView({
  storeId,
  initialSettings,
  initialAnalytics,
  initialPrivacyRequests,
  initialPortalNav,
}: AccountViewProps) {
  const [settings, setSettings] = useState<PortalSettings>(initialSettings);
  const [analytics] = useState<AccountAnalytics>(initialAnalytics);
  const [privacyRequests] = useState<PrivacyRequest[]>(initialPrivacyRequests);
  const [portalNav] = useState<PortalNavigationItem[]>(initialPortalNav);
  const [activeTab, setActiveTab] = useState<'overview' | 'settings' | 'privacy' | 'preview'>('overview');
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const notify = (type: 'success' | 'error', message: string) => {
    setNotice({ type, message });
    setTimeout(() => setNotice(null), 4000);
  };

  const handleToggle = async (key: keyof PortalSettings) => {
    setSaving(true);
    const updatedValue = !settings[key];
    const newSettings = { ...settings, [key]: updatedValue };
    setSettings(newSettings);

    const res = await updatePortalSettingsAction(storeId, { [key]: updatedValue });
    setSaving(false);
    if (res.success) {
      notify('success', 'Policy updated.');
    } else {
      notify('error', res.error || 'Update failed.');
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
            <h1 className="text-base font-semibold text-[#292923] tracking-tight">Account</h1>
            <p className="text-xs text-[#68665D] mt-0.5">Customer self-service portal, address book constraints, and privacy requests.</p>
          </div>
          <div className="text-xs text-[#68665D] font-mono">
            {analytics.registeredCustomers} accounts
          </div>
        </div>

        {/* Typographic Navigation Strip */}
        <nav aria-label="Account navigation" className="mt-4 flex items-center gap-6 text-xs border-t border-[#E7E3D8] pt-3">
          {[
            { id: 'overview', label: 'Overview & Metrics' },
            { id: 'settings', label: 'Portal Policies' },
            { id: 'privacy', label: 'Privacy Queue', count: privacyRequests.length },
            { id: 'preview', label: 'Navigation Links', count: portalNav.length },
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

      {/* Tab 1: Overview & Metrics */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          {/* Summary Strip (Flat Rule, No Bento Cards) */}
          <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
            <span className="text-[#292923]">
              Registered Customers: <strong className="font-semibold">{analytics.registeredCustomers}</strong>
            </span>
            <span className="text-[#68665D]">
              Saved Shipping Addresses: <strong className="text-[#292923] font-semibold">{analytics.totalSavedAddresses}</strong>
            </span>
            <span className="text-[#68665D]">
              Privacy Inquiries Pending: <strong className="text-[#292923] font-semibold">{analytics.pendingPrivacyRequests}</strong>
            </span>
            <span className="text-[#68665D]">
              Order Isolation: <strong className="text-[#292923] font-semibold">Strict IDOR Enforcement</strong>
            </span>
          </div>

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-2 text-xs">
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Multi-Tenant Order Security</h2>
            <p className="text-[#68665D] leading-relaxed">
              Every customer profile, order history query, and address record is strictly authorized against the active store ID and authenticated customer session token at the database level.
            </p>
          </div>
        </div>
      )}

      {/* Tab 2: Portal Policies */}
      {activeTab === 'settings' && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div>
            <h2 className="text-xs font-semibold text-[#292923] uppercase tracking-wide">Customer Account Configuration</h2>
            <p className="text-xs text-[#68665D] mt-0.5">Toggle customer registration, guest lookups, and compliance rights.</p>
          </div>

          <div className="divide-y divide-[#E7E3D8] pt-2 border-t border-[#E7E3D8]">
            <div className="flex items-center justify-between py-3">
              <div>
                <span className="font-medium text-[#292923] block">Public Customer Registration</span>
                <span className="text-[#68665D]">Allow visitors to create an account directly on storefront.</span>
              </div>
              <input
                type="checkbox"
                checked={settings.allow_registration}
                disabled={saving}
                onChange={() => handleToggle('allow_registration')}
                className="accent-[#292923]"
              />
            </div>

            <div className="flex items-center justify-between py-3">
              <div>
                <span className="font-medium text-[#292923] block">Guest Order Status Lookup</span>
                <span className="text-[#68665D]">Allow non-registered shoppers to look up orders via email and order number.</span>
              </div>
              <input
                type="checkbox"
                checked={settings.allow_guest_order_lookup}
                disabled={saving}
                onChange={() => handleToggle('allow_guest_order_lookup')}
                className="accent-[#292923]"
              />
            </div>

            <div className="flex items-center justify-between py-3">
              <div>
                <span className="font-medium text-[#292923] block">Self-Service Data Export</span>
                <span className="text-[#68665D]">Provide machine-readable personal data export downloads.</span>
              </div>
              <input
                type="checkbox"
                checked={settings.allow_data_export_requests}
                disabled={saving}
                onChange={() => handleToggle('allow_data_export_requests')}
                className="accent-[#292923]"
              />
            </div>

            <div className="flex items-center justify-between py-3">
              <div>
                <span className="font-medium text-[#292923] block">Self-Service Account Deletion</span>
                <span className="text-[#68665D]">Allow shoppers to queue account erasure requests.</span>
              </div>
              <input
                type="checkbox"
                checked={settings.allow_account_deletion_requests}
                disabled={saving}
                onChange={() => handleToggle('allow_account_deletion_requests')}
                className="accent-[#292923]"
              />
            </div>
          </div>
        </div>
      )}

      {/* Tab 3: Privacy Queue */}
      {activeTab === 'privacy' && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          {privacyRequests.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#68665D]">
              No privacy or compliance requests currently pending.
            </div>
          ) : (
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Customer</th>
                  <th className="py-2.5 px-4 font-medium">Request Type</th>
                  <th className="py-2.5 px-4 font-medium">Status</th>
                  <th className="py-2.5 px-4 font-medium text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {privacyRequests.map((req) => (
                  <tr key={req.id} className="hover:bg-[#FAF9F5] transition-colors">
                    <td className="py-3 px-4 font-medium text-[#292923]">
                      {req.customer?.name || 'Customer'} ({req.customer?.email || 'N/A'})
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] capitalize text-[#292923]">
                      {req.request_type.replace('_', ' ')}
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">{req.status}</td>
                    <td className="py-3 px-4 text-right text-[11px] text-[#68665D]">
                      {new Date(req.created_at).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab 4: Connected Navigation */}
      {activeTab === 'preview' && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          <div className="p-3 border-b border-[#E7E3D8] bg-[#F7F5EE] text-xs font-medium text-[#292923]">
            Active Customer Portal Navigation Routes
          </div>
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E7E3D8] text-[#68665D]">
                <th className="py-2.5 px-4 font-medium">Menu Item</th>
                <th className="py-2.5 px-4 font-medium">Path</th>
                <th className="py-2.5 px-4 font-medium text-right">Origin</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7E3D8]">
              {portalNav.map((item) => (
                <tr key={item.id} className="hover:bg-[#FAF9F5] transition-colors">
                  <td className="py-3 px-4 font-medium text-[#292923]">{item.label}</td>
                  <td className="py-3 px-4 font-mono text-[11px] text-[#68665D]">{item.href}</td>
                  <td className="py-3 px-4 text-right font-mono text-[11px] text-[#292923]">
                    {item.isAppIntegrated ? `App: ${item.appSlug}` : 'Core'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
