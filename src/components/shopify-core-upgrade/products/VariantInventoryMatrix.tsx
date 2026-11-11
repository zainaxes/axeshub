'use client';

import React, { useState, useMemo, useEffect } from 'react';
import { PlusIcon, DeleteIcon } from '../icons/PolarisIcons';
import type { ProductVariant } from '@/lib/types';

export interface OptionDimension {
  id: string;
  name: string; // e.g. "Size", "Color"
  values: string[]; // e.g. ["S", "M", "L"]
}

export interface GeneratedVariant {
  id: string;
  combination: Record<string, string>; // { "Size": "S", "Color": "Red" }
  title: string; // "S / Red"
  price: string;
  sku: string;
  inventoryQuantity: number;
}

interface VariantInventoryMatrixProps {
  basePrice?: string;
  baseSku?: string;
  initialVariants?: ProductVariant[];
  onChange?: (variants: GeneratedVariant[]) => void;
}

export const VariantInventoryMatrix: React.FC<VariantInventoryMatrixProps> = ({
  basePrice = '0',
  baseSku = 'PROD',
  initialVariants,
  onChange,
}) => {
  const hasExisting = Boolean(initialVariants && initialVariants.length > 0);
  const [options, setOptions] = useState<OptionDimension[]>(() => {
    if (hasExisting && initialVariants) {
      return [
        {
          id: 'existing-option',
          name: 'Option',
          values: initialVariants.map((v) => v.name),
        },
      ];
    }
    return [
      { id: '1', name: 'Size', values: ['Small', 'Medium', 'Large'] },
      { id: '2', name: 'Color', values: ['Black', 'White'] },
    ];
  });

  const [customValues, setCustomValues] = useState<Record<string, Partial<GeneratedVariant>>>(() => {
    if (!hasExisting || !initialVariants) return {};
    const initial: Record<string, Partial<GeneratedVariant>> = {};
    for (const v of initialVariants) {
      const id = v.name.toLowerCase().replace(/\s+/g, '_');
      initial[id] = {
        id: v.id,
        sku: v.sku || baseSku,
        inventoryQuantity: v.stock_quantity ?? 0,
        price: basePrice,
      };
    }
    return initial;
  });

  // Cartesian Product Generator (pure — never trigger parent setState inside useMemo)
  const variants = useMemo<GeneratedVariant[]>(() => {
    if (options.length === 0 || options.some((o) => o.values.length === 0)) {
      return [];
    }

    const cartesian = (arrays: string[][]): string[][] => {
      return arrays.reduce<string[][]>(
        (acc, curr) => acc.flatMap((a) => curr.map((c) => [...a, c])),
        [[]]
      );
    };

    const valueArrays = options.map((opt) => opt.values);
    const combinations = cartesian(valueArrays);

    return combinations.map((combo) => {
      const comboMap: Record<string, string> = {};
      options.forEach((opt, idx) => {
        comboMap[opt.name] = combo[idx];
      });

      const title = combo.join(' / ');
      const id = combo.join('-').toLowerCase().replace(/\s+/g, '_');
      const existingCustom =
        customValues[id] || customValues[title.toLowerCase().replace(/\s+/g, '_')] || {};

      const skuSuffix = combo.map((v) => v.slice(0, 3).toUpperCase()).join('-');
      const defaultSku = `${baseSku}-${skuSuffix}`;

      return {
        id: existingCustom.id || id,
        combination: comboMap,
        title,
        price: existingCustom.price ?? basePrice,
        sku: existingCustom.sku ?? defaultSku,
        inventoryQuantity: existingCustom.inventoryQuantity ?? 10,
      };
    });
  }, [options, customValues, basePrice, baseSku]);

  useEffect(() => {
    if (onChange) {
      onChange(variants);
    }
  }, [variants, onChange]);

  const updateVariant = (id: string, field: keyof GeneratedVariant, val: any) => {
    setCustomValues((prev) => ({
      ...prev,
      [id]: {
        ...prev[id],
        [field]: val,
      },
    }));
  };

  const addOptionDimension = () => {
    const newId = (options.length + 1).toString();
    setOptions([...options, { id: newId, name: `Option ${newId}`, values: ['Default'] }]);
  };

  const removeOptionDimension = (id: string) => {
    setOptions(options.filter((o) => o.id !== id));
  };

  const updateOptionName = (id: string, name: string) => {
    setOptions(options.map((o) => (o.id === id ? { ...o, name } : o)));
  };

  const addOptionValue = (id: string, val: string) => {
    if (!val.trim()) return;
    setOptions(
      options.map((o) => {
        if (o.id === id && !o.values.includes(val.trim())) {
          return { ...o, values: [...o.values, val.trim()] };
        }
        return o;
      })
    );
  };

  const removeOptionValue = (id: string, valToRemove: string) => {
    setOptions(
      options.map((o) => {
        if (o.id === id) {
          return { ...o, values: o.values.filter((v) => v !== valToRemove) };
        }
        return o;
      })
    );
  };

  return (
    <div className="bg-[#d6d1dc] border border-[#a59cb0] rounded-xl overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-[#a59cb0] flex justify-between items-center bg-[#d6d1dc]">
        <div>
          <h3 className="text-sm font-semibold text-[#000000]">Variants</h3>
          <p className="text-xs text-[#1f1c24] mt-0.5">
            Add variations of this product like size, color, or material.
          </p>
        </div>
        <button
          type="button"
          onClick={addOptionDimension}
          className="h-8 inline-flex items-center gap-1.5 px-3 text-xs font-medium text-[#000000] bg-[#bbb4c4] border border-[#968da3] hover:bg-[#bbb4c4] rounded-lg transition-colors"
        >
          <PlusIcon size={14} /> Add option
        </button>
      </div>

      {/* Options definition pane */}
      <div className="p-5 border-b border-[#a59cb0] bg-[#c8c2cf] space-y-4">
        {options.map((opt) => (
          <div key={opt.id} className="bg-[#d6d1dc] p-4 rounded-xl border border-[#a59cb0] space-y-3">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                value={opt.name}
                onChange={(e) => updateOptionName(opt.id, e.target.value)}
                className="h-8 font-medium text-xs text-[#000000] bg-[#d6d1dc] border border-[#968da3] rounded-lg px-2.5 focus:outline-none focus:border-[#000000]"
              />
              <button
                type="button"
                onClick={() => removeOptionDimension(opt.id)}
                className="text-[#3d3745] hover:text-[#7f1d1d] p-1.5 rounded-md hover:bg-[#dfc5cc] transition-colors"
                title="Remove option"
                aria-label="Remove option"
              >
                <DeleteIcon size={15} />
              </button>
            </div>

            {/* Tag pills */}
            <div className="flex flex-wrap items-center gap-2">
              {opt.values.map((v) => (
                <span
                  key={v}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#bbb4c4] border border-[#a59cb0] text-xs font-medium text-[#000000] rounded-md"
                >
                  {v}
                  <button
                    type="button"
                    onClick={() => removeOptionValue(opt.id, v)}
                    aria-label={`Remove ${v}`}
                    className="text-[#1f1c24] hover:text-[#7f1d1d] font-medium text-xs"
                  >
                    ×
                  </button>
                </span>
              ))}

              {/* Add value input */}
              <input
                type="text"
                placeholder="Add value + Enter"
                className="h-7 text-xs border border-dashed border-[#968da3] bg-[#d6d1dc] text-[#000000] placeholder:text-[#3d3745] rounded-md px-2.5 focus:outline-none focus:border-[#000000] w-36"
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addOptionValue(opt.id, (e.target as HTMLInputElement).value);
                    (e.target as HTMLInputElement).value = '';
                  }
                }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Matrix summary stats */}
      <div className="px-5 py-3 bg-[#d6d1dc] border-b border-[#a59cb0] flex justify-between items-center text-xs text-[#1f1c24]">
        <span className="tabular-nums">
          Showing <strong className="font-semibold text-[#000000]">{variants.length}</strong> combined variant lines
        </span>
        <span>Combination matrix</span>
      </div>

      {/* Generated variants table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#c8c2cf] border-b border-[#a59cb0] text-[#1f1c24] font-medium">
              <th className="py-2.5 px-4">Variant title</th>
              <th className="py-2.5 px-4 w-32">Price (PKR)</th>
              <th className="py-2.5 px-4 w-48">SKU</th>
              <th className="py-2.5 px-4 w-32">Available qty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#a59cb0]">
            {variants.map((variant) => (
              <tr key={variant.id} className="hover:bg-[#c8c2cf]/70 transition-colors">
                <td className="py-3 px-4 font-medium text-[#000000]">
                  {variant.title}
                </td>
                <td className="py-3 px-4">
                  <input
                    type="text"
                    value={variant.price}
                    onChange={(e) => updateVariant(variant.id, 'price', e.target.value)}
                    className="w-full h-7 bg-[#d6d1dc] border border-[#968da3] rounded-md px-2 text-xs font-mono tabular-nums text-[#000000] focus:border-[#000000] focus:outline-none"
                  />
                </td>
                <td className="py-3 px-4">
                  <input
                    type="text"
                    value={variant.sku}
                    onChange={(e) => updateVariant(variant.id, 'sku', e.target.value)}
                    className="w-full h-7 bg-[#d6d1dc] border border-[#968da3] rounded-md px-2 text-xs font-mono text-[#000000] focus:border-[#000000] focus:outline-none"
                  />
                </td>
                <td className="py-3 px-4">
                  <input
                    type="number"
                    value={variant.inventoryQuantity}
                    onChange={(e) =>
                      updateVariant(variant.id, 'inventoryQuantity', parseInt(e.target.value) || 0)
                    }
                    className="w-full h-7 bg-[#d6d1dc] border border-[#968da3] rounded-md px-2 text-xs font-mono tabular-nums text-[#000000] focus:border-[#000000] focus:outline-none"
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
