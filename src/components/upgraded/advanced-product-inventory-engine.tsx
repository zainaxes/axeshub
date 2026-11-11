"use client";

import React, { useState } from "react";
import { 
  UploadCloud, 
  Trash2, 
  Plus, 
  Check, 
  AlertTriangle, 
  Layers, 
  Image as ImageIcon,
  ArrowRight,
  GripVertical
} from "lucide-react";
import { PolarisBadge } from "./polaris-core-elements";

export interface VariantOption {
  name: string; // e.g. "Size", "Color"
  values: string[]; // e.g. ["S", "M", "L"] or ["Black", "White"]
}

export interface ProductVariantItem {
  id: string;
  combination: Record<string, string>; // { Size: "S", Color: "Black" }
  price: string;
  sku: string;
  inventory: number;
}

export interface MediaUploadItem {
  id: string;
  url: string;
  name: string;
  isPrimary?: boolean;
}

export function AdvancedProductInventoryEngine() {
  // Option Types & Values
  const [options, setOptions] = useState<VariantOption[]>([
    { name: "Size", values: ["S", "M", "L"] },
    { name: "Color", values: ["Midnight Navy", "Bone White"] },
  ]);

  const [newOptionName, setNewOptionName] = useState("");
  const [newOptionValueInput, setNewOptionValueInput] = useState<Record<number, string>>({});

  // Media Management
  const [mediaList, setMediaList] = useState<MediaUploadItem[]>([
    {
      id: "m-1",
      url: "https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&auto=format&fit=crop&q=60",
      name: "front-crewneck.jpg",
      isPrimary: true,
    },
    {
      id: "m-2",
      url: "https://images.unsplash.com/photo-1503342217505-b0a15ec3261c?w=500&auto=format&fit=crop&q=60",
      name: "back-details.jpg",
      isPrimary: false,
    },
  ]);

  // Generate Matrix
  const generateVariants = (opts: VariantOption[]): ProductVariantItem[] => {
    if (opts.length === 0 || opts.every((o) => o.values.length === 0)) {
      return [];
    }

    const cartesian = (arrays: string[][]): string[][] => {
      return arrays.reduce(
        (a, b) => a.flatMap((x) => b.map((y) => [...x, y])),
        [[]] as string[][]
      );
    };

    const validOpts = opts.filter((o) => o.values.length > 0);
    const combinations = cartesian(validOpts.map((o) => o.values));

    return combinations.map((combo, idx) => {
      const combinationRecord: Record<string, string> = {};
      validOpts.forEach((opt, oIdx) => {
        combinationRecord[opt.name] = combo[oIdx];
      });

      return {
        id: `var-${idx}-${combo.join("-")}`,
        combination: combinationRecord,
        price: "48.00",
        sku: `ZED-${combo.map((c) => c.substring(0, 3).toUpperCase()).join("-")}`,
        inventory: 15,
      };
    });
  };

  const [variants, setVariants] = useState<ProductVariantItem[]>(() =>
    generateVariants(options)
  );

  // Sync variants when options change
  const handleAddValueToOption = (index: number) => {
    const val = newOptionValueInput[index]?.trim();
    if (!val) return;
    const updated = [...options];
    if (!updated[index].values.includes(val)) {
      updated[index].values.push(val);
      setOptions(updated);
      setVariants(generateVariants(updated));
    }
    setNewOptionValueInput((prev) => ({ ...prev, [index]: "" }));
  };

  const handleRemoveOptionValue = (optIndex: number, valIndex: number) => {
    const updated = [...options];
    updated[optIndex].values.splice(valIndex, 1);
    setOptions(updated);
    setVariants(generateVariants(updated));
  };

  const handleAddOptionCategory = () => {
    if (!newOptionName.trim()) return;
    const updated = [...options, { name: newOptionName.trim(), values: [] }];
    setOptions(updated);
    setNewOptionName("");
  };

  const handleInventoryChange = (id: string, delta: number) => {
    setVariants((prev) =>
      prev.map((v) => (v.id === id ? { ...v, inventory: Math.max(0, v.inventory + delta) } : v))
    );
  };

  const handleDirectInventoryInput = (id: string, val: string) => {
    const num = parseInt(val) || 0;
    setVariants((prev) =>
      prev.map((v) => (v.id === id ? { ...v, inventory: Math.max(0, num) } : v))
    );
  };

  const handlePriceChange = (id: string, val: string) => {
    setVariants((prev) =>
      prev.map((v) => (v.id === id ? { ...v, price: val } : v))
    );
  };

  const handleSetPrimaryMedia = (id: string) => {
    setMediaList((prev) =>
      prev.map((m) => ({ ...m, isPrimary: m.id === id }))
    );
  };

  const handleRemoveMedia = (id: string) => {
    setMediaList((prev) => prev.filter((m) => m.id !== id));
  };

  return (
    <div className="space-y-6">
      {/* 1. MEDIA ASSETS GRID & DROPZONE */}
      <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#000000]">Media gallery</h3>
            <p className="text-xs text-[#1f1c24] mt-0.5">
              Upload high-resolution photography, 3D models, or lookbook assets.
            </p>
          </div>
          <PolarisBadge status="info" size="small">
            {mediaList.length} files attached
          </PolarisBadge>
        </div>

        {/* Media Preview Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 mb-4">
          {mediaList.map((media) => (
            <div
              key={media.id}
              className={`group relative rounded-lg border overflow-hidden bg-[#c8c2cf] transition-colors aspect-square flex flex-col justify-between ${
                media.isPrimary
                  ? "border-[#15803d] ring-2 ring-[#15803d]/20"
                  : "border-[#a59cb0] hover:border-[#968da3]"
              }`}
            >
              <img
                src={media.url}
                alt={media.name}
                className="w-full h-full object-cover"
              />
              {media.isPrimary && (
                <div className="absolute top-1.5 left-1.5 bg-[#1e3f20] text-[#e1dde7] text-[10px] font-medium px-1.5 py-0.5 rounded">
                  Primary
                </div>
              )}
              {/* Overlay Actions */}
              <div className="absolute inset-0 bg-[#000000]/55 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-1.5">
                {!media.isPrimary && (
                  <button
                    onClick={() => handleSetPrimaryMedia(media.id)}
                    className="p-1.5 bg-[#d6d1dc] text-[#000000] rounded-md hover:bg-[#bbb4c4] text-xs font-medium"
                    title="Set as Primary"
                    aria-label="Set as Primary"
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </button>
                )}
                <button
                  onClick={() => handleRemoveMedia(media.id)}
                  className="p-1.5 bg-[#d6d1dc] text-[#7f1d1d] rounded-md hover:bg-[#dfc5cc] text-xs"
                  title="Remove"
                  aria-label="Remove image"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                </button>
              </div>
            </div>
          ))}

          {/* Upload Drop Target Card */}
          <label className="border border-dashed border-[#968da3] hover:border-[#000000] rounded-lg aspect-square flex flex-col items-center justify-center p-3 text-center cursor-pointer bg-[#c8c2cf] hover:bg-[#bbb4c4] transition-colors">
            <UploadCloud className="w-5 h-5 text-[#1f1c24] mb-1" strokeWidth={1.5} />
            <span className="text-[11px] font-medium text-[#000000]">Add media</span>
            <span className="text-[10px] text-[#3d3745]">or drop here</span>
            <input
              type="file"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  const newItems: MediaUploadItem[] = Array.from(e.target.files).map(
                    (f, i) => ({
                      id: `upload-${Date.now()}-${i}`,
                      url: URL.createObjectURL(f),
                      name: f.name,
                      isPrimary: mediaList.length === 0 && i === 0,
                    })
                  );
                  setMediaList((prev) => [...prev, ...newItems]);
                }
              }}
            />
          </label>
        </div>
      </div>

      {/* 2. DYNAMIC VARIANT OPTION MATRIX */}
      <div className="bg-[#d6d1dc] rounded-xl border border-[#a59cb0] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h3 className="text-sm font-semibold text-[#000000]">Variant options matrix</h3>
            <p className="text-xs text-[#1f1c24] mt-0.5">
              Define options such as size, color, or material to construct SKU permutations.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="e.g. Material"
              value={newOptionName}
              onChange={(e) => setNewOptionName(e.target.value)}
              className="h-8 px-2.5 text-xs bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] border border-[#968da3] rounded-lg focus:border-[#000000] focus:outline-none"
            />
            <button
              onClick={handleAddOptionCategory}
              className="h-8 px-3 bg-[#bbb4c4] hover:bg-[#bbb4c4] border border-[#968da3] text-[#000000] rounded-lg text-xs font-medium flex items-center gap-1 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={1.5} />
              Add option
            </button>
          </div>
        </div>

        {/* Options Row Stack */}
        <div className="space-y-3 mb-6">
          {options.map((opt, oIdx) => (
            <div key={oIdx} className="bg-[#c8c2cf] border border-[#a59cb0] rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[#000000]">
                  Option: {opt.name}
                </span>
                <span className="text-[11px] text-[#1f1c24] tabular-nums">
                  {opt.values.length} values
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {opt.values.map((v, vIdx) => (
                  <span
                    key={vIdx}
                    className="inline-flex items-center gap-1.5 bg-[#d6d1dc] border border-[#968da3] px-2.5 py-1 rounded-md text-xs text-[#000000]"
                  >
                    {v}
                    <button
                      onClick={() => handleRemoveOptionValue(oIdx, vIdx)}
                      aria-label={`Remove ${v}`}
                      className="text-[#3d3745] hover:text-[#7f1d1d]"
                    >
                      ×
                    </button>
                  </span>
                ))}
                {/* Inline adder */}
                <div className="inline-flex items-center gap-1">
                  <input
                    type="text"
                    placeholder={`Add ${opt.name}...`}
                    value={newOptionValueInput[oIdx] || ""}
                    onChange={(e) =>
                      setNewOptionValueInput((prev) => ({
                        ...prev,
                        [oIdx]: e.target.value,
                      }))
                    }
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAddValueToOption(oIdx);
                      }
                    }}
                    className="w-28 h-7 px-2 text-xs border border-dashed border-[#968da3] rounded-md focus:border-[#000000] focus:outline-none bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745]"
                  />
                  <button
                    onClick={() => handleAddValueToOption(oIdx)}
                    aria-label="Add option value"
                    className="h-7 w-7 flex items-center justify-center bg-[#d6d1dc] border border-[#968da3] rounded-md hover:bg-[#bbb4c4] text-[#000000]"
                  >
                    <Plus className="w-3 h-3" strokeWidth={1.5} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* INLINE INVENTORY ADJUSTMENT TABLE */}
        <div className="border border-[#a59cb0] rounded-xl overflow-x-auto">
          <table className="w-full text-left text-xs text-[#000000]">
            <thead className="bg-[#c8c2cf] border-b border-[#a59cb0] font-medium text-[#1f1c24]">
              <tr>
                <th className="py-2.5 px-3">Permutation variant</th>
                <th className="py-2.5 px-3">Price (PKR)</th>
                <th className="py-2.5 px-3">SKU identifier</th>
                <th className="py-2.5 px-3">Available stock</th>
                <th className="py-2.5 px-3 text-right">Fulfillment status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#a59cb0]">
              {variants.map((v) => (
                <tr key={v.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                  <td className="py-3 px-3 font-medium flex items-center gap-2 text-[#000000]">
                    <Layers className="w-3.5 h-3.5 text-[#3d3745]" strokeWidth={1.5} />
                    {Object.entries(v.combination)
                      .map(([, val]) => `${val}`)
                      .join(" / ")}
                  </td>
                  <td className="py-3 px-3">
                    <input
                      type="text"
                      value={v.price}
                      onChange={(e) => handlePriceChange(v.id, e.target.value)}
                      className="w-24 h-7 px-2 bg-[#d6d1dc] border border-[#968da3] rounded-md text-xs font-mono tabular-nums text-[#000000] focus:border-[#000000] focus:outline-none"
                    />
                  </td>
                  <td className="py-3 px-3 text-[#1f1c24] font-mono text-[11px]">
                    {v.sku}
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleInventoryChange(v.id, -1)}
                        aria-label="Decrease stock"
                        className="w-6 h-6 flex items-center justify-center border border-[#968da3] rounded-md bg-[#d6d1dc] hover:bg-[#bbb4c4] font-medium text-[#000000]"
                      >
                        -
                      </button>
                      <input
                        type="number"
                        value={v.inventory}
                        onChange={(e) => handleDirectInventoryInput(v.id, e.target.value)}
                        className="w-14 h-6 text-center px-1 border border-[#968da3] bg-[#d6d1dc] rounded-md font-mono font-medium tabular-nums text-[#000000]"
                      />
                      <button
                        onClick={() => handleInventoryChange(v.id, 1)}
                        aria-label="Increase stock"
                        className="w-6 h-6 flex items-center justify-center border border-[#968da3] rounded-md bg-[#d6d1dc] hover:bg-[#bbb4c4] font-medium text-[#000000]"
                      >
                        +
                      </button>
                    </div>
                  </td>
                  <td className="py-3 px-3 text-right">
                    {v.inventory > 5 ? (
                      <PolarisBadge status="success" size="small">
                        {v.inventory} in stock
                      </PolarisBadge>
                    ) : v.inventory > 0 ? (
                      <PolarisBadge status="attention" size="small">
                        Low ({v.inventory})
                      </PolarisBadge>
                    ) : (
                      <PolarisBadge status="critical" size="small">
                        Out of stock
                      </PolarisBadge>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
