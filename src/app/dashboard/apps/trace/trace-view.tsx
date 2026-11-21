"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Shipment,
  TraceAnalytics,
  ShipmentStatus,
} from "@/lib/apps/trace/service";
import {
  createShipmentAction,
  addTrackingEventAction,
} from "./actions";

interface TraceViewProps {
  storeId: string;
  initialShipments: Shipment[];
  initialAnalytics: TraceAnalytics;
}

export function TraceView({
  storeId,
  initialShipments,
  initialAnalytics,
}: TraceViewProps) {
  const [shipments, setShipments] = useState<Shipment[]>(initialShipments);
  const [analytics, setAnalytics] = useState<TraceAnalytics>(initialAnalytics);
  const [activeTab, setActiveTab] = useState<"shipments" | "exceptions" | "create">("shipments");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // New shipment state
  const [trackingNumber, setTrackingNumber] = useState("");
  const [carrierName, setCarrierName] = useState("DHL Express");
  const [carrierCode, setCarrierCode] = useState("dhl");
  const [recipientCity, setRecipientCity] = useState("Tokyo");
  const [recipientCountry, setRecipientCountry] = useState("Japan");

  // Add event state
  const [selectedShipmentId, setSelectedShipmentId] = useState<string | null>(null);
  const [eventStatus, setEventStatus] = useState<ShipmentStatus>("in_transit");
  const [eventLocation, setEventLocation] = useState("");
  const [eventMessage, setEventMessage] = useState("");

  const handleCreateShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackingNumber.trim()) {
      alert("Please provide a tracking number.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const res = await createShipmentAction(storeId, {
      trackingNumber,
      carrierName,
      carrierCode,
      recipientCity: recipientCity.trim() || null,
      recipientCountry: recipientCountry.trim() || null,
    });
    setSaving(false);

    if (res.success && res.shipment) {
      setShipments([res.shipment, ...shipments]);
      setTrackingNumber("");
      setStatusMessage("Shipment record created successfully.");
      setActiveTab("shipments");
    } else {
      setStatusMessage("Failed to create shipment: " + (res.error || "Unknown error"));
    }
  };

  const handleAddMilestone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedShipmentId || !eventMessage.trim()) {
      alert("Please provide a milestone message.");
      return;
    }

    setSaving(true);
    setStatusMessage(null);
    const res = await addTrackingEventAction(storeId, selectedShipmentId, {
      status: eventStatus,
      location: eventLocation.trim() || null,
      message: eventMessage.trim(),
    });
    setSaving(false);

    if (res.success && res.shipment) {
      setShipments(shipments.map((s) => (s.id === selectedShipmentId ? res.shipment! : s)));
      setSelectedShipmentId(null);
      setEventMessage("");
      setEventLocation("");
      setStatusMessage("Tracking milestone added successfully.");
    } else {
      setStatusMessage("Failed to add milestone: " + (res.error || "Unknown error"));
    }
  };

  const exceptions = shipments.filter(
    (s) => s.status === "exception" || s.status === "failed_attempt"
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-4 pb-4 border-b border-[#E7E3D8]">
        <div>
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard/apps"
              className="text-xs text-[#68665D] hover:text-[#292923] transition-colors"
            >
              Apps
            </Link>
            <span className="text-xs text-[#E7E3D8]">/</span>
            <span className="text-xs text-[#292923] font-medium">Trace</span>
          </div>
          <h1 className="text-xl font-semibold text-[#292923] mt-1 tracking-tight">
            Trace
          </h1>
          <p className="text-xs text-[#68665D] mt-0.5">
            Shipment delivery milestones, multi-parcel tracking, and monotonic progression rules.
          </p>
        </div>

        <Link
          href="/dashboard/apps/trace"
          className="text-xs text-[#68665D] hover:text-[#292923] transition-colors self-start"
        >
          App details
        </Link>
      </div>

      {statusMessage && (
        <div className="py-2 px-3 text-xs border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]">
          {statusMessage}
        </div>
      )}

      {/* Horizontal Metric Ledger */}
      <div className="py-2.5 px-4 bg-[#FFFEFA] border border-[#E7E3D8] flex flex-wrap items-center gap-6 text-xs">
        <div>
          <span className="text-[#68665D]">Total shipments: </span>
          <span className="font-semibold text-[#292923]">{analytics.totalShipmentsCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">In transit: </span>
          <span className="font-semibold text-[#292923]">{analytics.inTransitCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Out for delivery: </span>
          <span className="font-semibold text-[#292923]">{analytics.outForDeliveryCount}</span>
        </div>
        <span className="text-[#E7E3D8]">·</span>
        <div>
          <span className="text-[#68665D]">Delivered: </span>
          <span className="font-medium text-[#292923]">
            {analytics.deliveredCount} (Carrier confirmed)
          </span>
        </div>
      </div>

      {/* Navigation tabs */}
      <div className="border-b border-[#E7E3D8] flex items-center gap-6 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab("shipments")}
          className={`pb-2.5 transition-colors ${
            activeTab === "shipments"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          All shipments ({shipments.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("exceptions")}
          className={`pb-2.5 transition-colors ${
            activeTab === "exceptions"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Exceptions queue ({exceptions.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("create")}
          className={`pb-2.5 transition-colors ${
            activeTab === "create"
              ? "border-b-2 border-[#292923] text-[#292923] font-medium"
              : "text-[#68665D] hover:text-[#292923]"
          }`}
        >
          Register shipment
        </button>
      </div>

      {/* Tab: Shipments */}
      {activeTab === "shipments" && (
        <div className="space-y-4">
          {/* Milestone update dialog/inline form */}
          {selectedShipmentId && (
            <div className="border border-[#E7E3D8] bg-[#FFFEFA] p-4 space-y-3">
              <div className="flex items-center justify-between border-b border-[#E7E3D8] pb-2">
                <h2 className="text-xs font-semibold text-[#292923]">Add tracking milestone</h2>
                <button
                  type="button"
                  onClick={() => setSelectedShipmentId(null)}
                  className="text-xs text-[#68665D] hover:text-[#292923] underline"
                >
                  Cancel
                </button>
              </div>
              <form onSubmit={handleAddMilestone} className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="block text-xs font-medium text-[#292923] mb-1">Status</label>
                  <select
                    value={eventStatus}
                    onChange={(e) => setEventStatus(e.target.value as any)}
                    className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  >
                    <option value="in_transit">In Transit</option>
                    <option value="out_for_delivery">Out for Delivery</option>
                    <option value="delivered">Delivered</option>
                    <option value="failed_attempt">Delivery Attempt Failed</option>
                    <option value="exception">Customs / Delivery Exception</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#292923] mb-1">Location</label>
                  <input
                    type="text"
                    placeholder="e.g. Frankfurt Distribution Center"
                    value={eventLocation}
                    onChange={(e) => setEventLocation(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#292923] mb-1">Milestone note</label>
                  <input
                    type="text"
                    placeholder="e.g. Package arrived at local sorting facility"
                    value={eventMessage}
                    onChange={(e) => setEventMessage(e.target.value)}
                    className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                    required
                  />
                </div>
                <div className="sm:col-span-3 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-3 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
                  >
                    Save milestone
                  </button>
                </div>
              </form>
            </div>
          )}

          <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
            {shipments.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#68665D]">
                No shipments registered yet. Register your first tracking number to start live tracking.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                    <th className="py-2.5 px-4 font-medium">Tracking number</th>
                    <th className="py-2.5 px-4 font-medium">Carrier</th>
                    <th className="py-2.5 px-4 font-medium">Destination</th>
                    <th className="py-2.5 px-4 font-medium">Status</th>
                    <th className="py-2.5 px-4 font-medium text-right">Registered</th>
                    <th className="py-2.5 px-4 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7E3D8]">
                  {shipments.map((ship) => (
                    <tr key={ship.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                      <td className="py-3 px-4 font-mono font-medium text-[#292923]">
                        {ship.tracking_number}
                      </td>
                      <td className="py-3 px-4 text-[#68665D]">
                        {ship.carrier_name}
                      </td>
                      <td className="py-3 px-4 text-[#292923]">
                        {ship.recipient_city || "—"}, {ship.recipient_country || "—"}
                      </td>
                      <td className="py-3 px-4 capitalize text-[#292923]">
                        {ship.status.replace(/_/g, " ")}
                      </td>
                      <td className="py-3 px-4 text-right text-[#68665D] whitespace-nowrap">
                        {new Date(ship.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => setSelectedShipmentId(ship.id)}
                          className="text-xs text-[#68665D] hover:text-[#292923] underline"
                        >
                          + Milestone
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

      {/* Tab: Exceptions */}
      {activeTab === "exceptions" && (
        <div className="border border-[#E7E3D8] bg-[#FFFEFA] overflow-x-auto">
          {exceptions.length === 0 ? (
            <div className="p-8 text-center text-xs text-[#68665D]">
              Zero delivery exceptions. All shipments moving smoothly.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E7E3D8] bg-[#F7F5EE] text-[#68665D]">
                  <th className="py-2.5 px-4 font-medium">Tracking number</th>
                  <th className="py-2.5 px-4 font-medium">Carrier</th>
                  <th className="py-2.5 px-4 font-medium">Destination</th>
                  <th className="py-2.5 px-4 font-medium">Current exception</th>
                  <th className="py-2.5 px-4 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E3D8]">
                {exceptions.map((ship) => (
                  <tr key={ship.id} className="hover:bg-[#F7F5EE]/40 transition-colors">
                    <td className="py-3 px-4 font-mono font-medium text-red-800">
                      {ship.tracking_number}
                    </td>
                    <td className="py-3 px-4 text-[#68665D]">{ship.carrier_name}</td>
                    <td className="py-3 px-4 text-[#292923]">
                      {ship.recipient_city}, {ship.recipient_country}
                    </td>
                    <td className="py-3 px-4 capitalize text-red-800">
                      {ship.status.replace(/_/g, " ")}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedShipmentId(ship.id);
                          setActiveTab("shipments");
                        }}
                        className="px-2.5 py-1 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors"
                      >
                        Resolve
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Tab: Register Shipment */}
      {activeTab === "create" && (
        <form onSubmit={handleCreateShipment} className="border border-[#E7E3D8] bg-[#FFFEFA] p-5 space-y-4 max-w-xl text-xs">
          <div className="border-b border-[#E7E3D8] pb-2">
            <h2 className="text-xs font-semibold text-[#292923]">Register parcel shipment</h2>
            <p className="text-xs text-[#68665D] mt-0.5">
              Add tracking number to customer fulfillment notifications and tracking page.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#292923] mb-1">Tracking number</label>
            <input
              type="text"
              placeholder="e.g. 1Z9999999999999999"
              value={trackingNumber}
              onChange={(e) => setTrackingNumber(e.target.value)}
              className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923] font-mono"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Carrier name</label>
              <input
                type="text"
                value={carrierName}
                onChange={(e) => setCarrierName(e.target.value)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Carrier code</label>
              <select
                value={carrierCode}
                onChange={(e) => setCarrierCode(e.target.value)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              >
                <option value="dhl">DHL Express</option>
                <option value="fedex">FedEx</option>
                <option value="ups">UPS</option>
                <option value="usps">USPS</option>
                <option value="royal_mail">Royal Mail</option>
                <option value="custom">Other / Custom Courier</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Destination city</label>
              <input
                type="text"
                value={recipientCity}
                onChange={(e) => setRecipientCity(e.target.value)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#292923] mb-1">Destination country</label>
              <input
                type="text"
                value={recipientCountry}
                onChange={(e) => setRecipientCountry(e.target.value)}
                className="w-full px-3 py-2 border border-[#E7E3D8] bg-[#FFFEFA] text-[#292923]"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E7E3D8]">
            <button
              type="button"
              onClick={() => setActiveTab("shipments")}
              className="px-3 py-1.5 border border-[#E7E3D8] text-xs text-[#292923] hover:bg-[#F7F5EE] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 bg-[#292923] text-[#FFFEFA] text-xs font-medium hover:bg-[#3D3C35] transition-colors disabled:opacity-50"
            >
              {saving ? "Registering..." : "Register shipment"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
