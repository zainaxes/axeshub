"use client";

import React, { useState } from "react";
import { Plus, MapPin, Trash2, CheckCircle, Edit3, X } from "lucide-react";
import { CustomerAddress } from "@/lib/customer-accounts/types";
import { GlobalThemeSettings } from "@/lib/theme-engine/types";
import { confirmDialog, showFeedback } from "@/components/ui/feedback";

interface AddressesClientProps {
  storeId: string;
  storeSlug: string;
  initialAddresses: CustomerAddress[];
  globalSettings: GlobalThemeSettings;
}

export function AddressesClient({
  storeSlug,
  initialAddresses,
  globalSettings,
}: AddressesClientProps) {
  const [addresses, setAddresses] = useState<CustomerAddress[]>(initialAddresses);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [formData, setFormData] = useState({
    first_name: "",
    last_name: "",
    company: "",
    phone: "",
    address1: "",
    address2: "",
    city: "Lahore",
    province: "Punjab",
    postal_code: "",
    country: "Pakistan",
    is_default: false,
  });

  const [loading, setLoading] = useState(false);

  const handleOpenAdd = () => {
    setEditingId(null);
    setFormData({
      first_name: "",
      last_name: "",
      company: "",
      phone: "",
      address1: "",
      address2: "",
      city: "Lahore",
      province: "Punjab",
      postal_code: "",
      country: "Pakistan",
      is_default: addresses.length === 0,
    });
    setShowModal(true);
  };

  const handleOpenEdit = (addr: CustomerAddress) => {
    setEditingId(addr.id);
    setFormData({
      first_name: addr.first_name,
      last_name: addr.last_name,
      company: addr.company || "",
      phone: addr.phone || "",
      address1: addr.address1,
      address2: addr.address2 || "",
      city: addr.city,
      province: addr.province || "Punjab",
      postal_code: addr.postal_code || "",
      country: addr.country,
      is_default: addr.is_default,
    });
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await fetch(`/api/storefront/account/addresses?storeSlug=${storeSlug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingId || undefined,
          ...formData,
        }),
      });

      const data = await res.json();
      if (res.ok && data.addresses) {
        setAddresses(data.addresses);
        setShowModal(false);
      } else {
        showFeedback(data.error || "Failed to save address.", "error");
      }
    } catch {
      showFeedback("Network error while saving address.", "error");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    const ok = await confirmDialog({
      title: "Remove address",
      message: "Are you sure you want to remove this saved address?",
      confirmLabel: "Remove",
      destructive: true,
    });
    if (!ok) return;

    try {
      const res = await fetch(`/api/storefront/account/addresses/${id}?storeSlug=${storeSlug}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (res.ok && data.addresses) {
        setAddresses(data.addresses);
      }
    } catch {
      showFeedback("Failed to delete address.", "error");
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      const res = await fetch(`/api/storefront/account/addresses/${id}?storeSlug=${storeSlug}`, {
        method: "POST",
      });
      const data = await res.json();
      if (res.ok && data.addresses) {
        setAddresses(data.addresses);
      }
    } catch {
      showFeedback("Failed to set default address.", "error");
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Bar */}
      <div className="bg-[#d6d1dc] rounded-xl border border-neutral-200 p-6 shadow-xs flex items-center justify-between">
        <div>
          <h2
            className="text-lg font-bold text-neutral-900"
            style={{ fontFamily: globalSettings.typography.headingFont }}
          >
            Saved Delivery Addresses
          </h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Manage your shipping destinations for instant 1-click checkout.
          </p>
        </div>

        <button
          onClick={handleOpenAdd}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium text-[#e1dde7] rounded-lg transition-colors hover:opacity-90 cursor-pointer"
          style={{ backgroundColor: globalSettings.colors.primary }}
        >
          <Plus className="w-4 h-4" />
          Add Address
        </button>
      </div>

      {/* Address Cards Grid */}
      {addresses.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className={`bg-[#d6d1dc] rounded-xl border p-6 shadow-xs relative flex flex-col justify-between ${
                addr.is_default
                  ? "border-neutral-900 ring-1 ring-neutral-900"
                  : "border-neutral-200"
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="font-bold text-sm text-neutral-900">
                    {addr.first_name} {addr.last_name}
                  </span>
                  {addr.is_default && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-neutral-100 text-neutral-800 border border-neutral-300">
                      <CheckCircle className="w-3 h-3" /> Default Address
                    </span>
                  )}
                </div>

                <div className="text-xs text-neutral-600 space-y-1">
                  {addr.company && <p className="text-neutral-500 font-medium">{addr.company}</p>}
                  <p>{addr.address1}</p>
                  {addr.address2 && <p>{addr.address2}</p>}
                  <p>
                    {addr.city}, {addr.province || ""} {addr.postal_code || ""}
                  </p>
                  <p>{addr.country}</p>
                  {addr.phone && <p className="text-neutral-500 mt-2">Phone: {addr.phone}</p>}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 pt-4 border-t border-neutral-100 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleOpenEdit(addr)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#000000] hover:text-[#1f1c24] cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" strokeWidth={1.5} /> Edit
                  </button>
                  <button
                    onClick={() => handleDelete(addr.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#991b1b] hover:opacity-80 ml-3 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} /> Delete
                  </button>
                </div>

                {!addr.is_default && (
                  <button
                    onClick={() => handleSetDefault(addr.id)}
                    className="text-xs font-medium text-[#1f1c24] hover:text-[#000000] underline underline-offset-4 cursor-pointer"
                  >
                    Set as default
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-12 text-center">
          <MapPin className="w-8 h-8 text-[#3d3745] mx-auto mb-3" strokeWidth={1.5} />
          <h3 className="text-sm font-semibold text-[#000000]">No addresses saved yet</h3>
          <p className="text-xs text-[#1f1c24] mt-1 max-w-sm mx-auto leading-relaxed">
            Add your primary shipping address for faster checkout across your devices.
          </p>
          <button
            onClick={handleOpenAdd}
            className="mt-5 inline-flex items-center gap-2 px-4 py-2.5 text-[13px] font-medium text-[#e1dde7] rounded-lg transition-colors hover:opacity-90 cursor-pointer"
            style={{ backgroundColor: globalSettings.colors.primary || "#1a1917" }}
          >
            <Plus className="w-4 h-4" strokeWidth={1.5} /> Add delivery address
          </button>
        </div>
      )}

      {/* Add / Edit Address Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-[#000000]/60 flex items-center justify-center p-4">
          <div className="bg-[#d6d1dc] border border-[#a59cb0] rounded-xl max-w-md w-full p-6">
            <div className="flex items-center justify-between pb-4 border-b border-[#a59cb0] mb-4">
              <h3 className="text-base font-semibold text-[#000000]">
                {editingId ? "Edit address" : "Add delivery address"}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="p-1 text-[#1f1c24] hover:text-[#000000] cursor-pointer"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1f1c24] mb-1">
                    First name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    className="w-full px-3 py-2 text-[13px] bg-[#bbb4c4] text-[#000000] border border-[#968da3] rounded-lg focus:outline-none focus:border-[#000000]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f1c24] mb-1">
                    Last name
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    className="w-full px-3 py-2 text-[13px] bg-[#bbb4c4] text-[#000000] border border-[#968da3] rounded-lg focus:outline-none focus:border-[#000000]"
                  />
                </div>
              </div>

              <div>
                  <label className="block text-xs font-medium text-[#1f1c24] mb-1">
                  Street address
                </label>
                <input
                  type="text"
                  required
                  placeholder="House, street, and area"
                  value={formData.address1}
                  onChange={(e) => setFormData({ ...formData, address1: e.target.value })}
                    className="w-full px-3 py-2 text-[13px] bg-[#bbb4c4] text-[#000000] border border-[#968da3] rounded-lg focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div>
                  <label className="block text-xs font-medium text-[#1f1c24] mb-1">
                  Apartment or suite (optional)
                </label>
                <input
                  type="text"
                  value={formData.address2}
                  onChange={(e) => setFormData({ ...formData, address2: e.target.value })}
                    className="w-full px-3 py-2 text-[13px] bg-[#bbb4c4] text-[#000000] border border-[#968da3] rounded-lg focus:outline-none focus:border-[#000000]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1f1c24] mb-1">
                    City
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.city}
                    onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                    className="w-full px-3 py-2 text-[13px] bg-[#bbb4c4] text-[#000000] border border-[#968da3] rounded-lg focus:outline-none focus:border-[#000000]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f1c24] mb-1">
                    Province
                  </label>
                  <input
                    type="text"
                    value={formData.province}
                    onChange={(e) => setFormData({ ...formData, province: e.target.value })}
                    className="w-full px-3 py-2 text-[13px] bg-[#bbb4c4] text-[#000000] border border-[#968da3] rounded-lg focus:outline-none focus:border-[#000000]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#1f1c24] mb-1">
                    Postal code
                  </label>
                  <input
                    type="text"
                    value={formData.postal_code}
                    onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
                    className="w-full px-3 py-2 text-[13px] bg-[#bbb4c4] text-[#000000] border border-[#968da3] rounded-lg focus:outline-none focus:border-[#000000]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#1f1c24] mb-1">
                    Phone
                  </label>
                  <input
                    type="tel"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="w-full px-3 py-2 text-[13px] bg-[#bbb4c4] text-[#000000] border border-[#968da3] rounded-lg focus:outline-none focus:border-[#000000]"
                  />
                </div>
              </div>

              <div className="pt-2 flex items-center gap-2">
                <input
                  type="checkbox"
                  id="chkDefault"
                  checked={formData.is_default}
                  onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                  className="rounded border-[#968da3] accent-[#000000] focus:ring-0"
                />
                <label htmlFor="chkDefault" className="text-xs text-[#1f1c24] cursor-pointer">
                  Set as default delivery address
                </label>
              </div>

              <div className="pt-4 flex gap-3">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 py-2 text-[13px] font-medium text-[#000000] bg-[#bbb4c4] hover:bg-[#bbb4c4] border border-[#968da3] rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={loading}
                  className="flex-1 py-2 text-[13px] font-medium text-[#e1dde7] rounded-lg transition-colors hover:opacity-90 cursor-pointer disabled:opacity-50"
                  style={{ backgroundColor: globalSettings.colors.primary || "#1a1917" }}
                >
                  {loading ? "Saving..." : "Save address"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
