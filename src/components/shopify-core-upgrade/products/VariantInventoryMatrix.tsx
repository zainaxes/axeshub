'use client';

import React, { useState, useMemo } from 'react';
import { PlusIcon, DeleteIcon } from '../icons/PolarisIcons';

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
  onChange?: (variants: GeneratedVariant[]) => void;
}

export const VariantInventoryMatrix: React.FC<VariantInventoryMatrixProps> = ({
  basePrice = '29.00',
  baseSku = 'PROD',
  onChange,
}) => {
  const [options, setOptions] = useState<OptionDimension[]>([
    { id: '1', name: 'Size', values: ['Small', 'Medium', 'Large'] },
    { id: '2', name: 'Color', values: ['Black', 'White'] },
  ]);

  const [customValues, setCustomValues] = useState<Record<string, Partial<GeneratedVariant>>>({});

  // Cartesian Product Generator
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

    const generated = combinations.map((combo) => {
      const comboMap: Record<string, string> = {};
      options.forEach((opt, idx) => {
        comboMap[opt.name] = combo[idx];
      });

      const title = combo.join(' / ');
      const id = combo.join('-').toLowerCase().replace(/\s+/g, '_');
      const overrides = customValues[id] || {};

      const skuSuffix = combo.map((v) => v.slice(0, 3).toUpperCase()).join('-');
      const defaultSku = `${baseSku}-${skuSuffix}`;

      return {
        id,
        combination: comboMap,
        title,
        price: overrides.price ?? basePrice,
        sku: overrides.sku ?? defaultSku,
        inventoryQuantity: overrides.inventoryQuantity ?? 10,
      };
    });

    if (onChange) {
      onChange(generated);
    }

    return generated;
  }, [options, customValues, basePrice, baseSku, onChange]);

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
    <div className="bg-white border border-[#e1e3e5] rounded-lg shadow-sm overflow-hidden">
      {/* Header */}
      <div className="p-5 border-b border-[#e1e3e5] flex justify-between items-center bg-white">
        <div>
          <h3 className="text-base font-semibold text-[#202223]">Variants</h3>
          <p className="text-xs text-[#6d7175] mt-0.5">
            Add variations of this product like size, color, or material.
          </p>
        </div>
        <button
          type="button"
          onClick={addOptionDimension}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#008060] bg-[#f1f2f4] hover:bg-[#e4e5e7] rounded transition"
        >
          <PlusIcon size={14} /> Add option
        </button>
      </div>

      {/* Options Definition Pane */}
      <div className="p-5 border-b border-[#e1e3e5] bg-[#f6f6f7] space-y-4">
        {options.map((opt) => (
          <div key={opt.id} className="bg-white p-4 rounded-md border border-[#e1e3e5] space-y-3">
            <div className="flex items-center justify-between">
              <input
                type="text"
                value={opt.name}
                onChange={(e) => updateOptionName(opt.id, e.target.value)}
                className="font-medium text-sm text-[#202223] border border-[#c9cccf] rounded px-2.5 py-1 focus:outline-none focus:ring-2 focus:ring-[#458fff]"
              />
              <button
                type="button"
                onClick={() => removeOptionDimension(opt.id)}
                className="text-[#8c9196] hover:text-[#d82c0d] p-1 transition"
                title="Remove option"
              >
                <DeleteIcon size={16} />
              </button>
            </div>

            {/* Tag Pills */}
            <div className="flex flex-wrap items-center gap-2">
              {opt.values.map((v) => (
                <span
                  key={v}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-[#edeeef] text-xs font-medium text-[#202223] rounded-full"
                >
                  {v}
                  <button
                    type="button"
                    onClick={() => removeOptionValue(opt.id, v)}
                    className="hover:text-[#d82c0d] font-bold text-xs"
                  >
                    ×
                  </button>
                </span>
              ))}

              {/* Add value input */}
              <input
                type="text"
                placeholder="Add value + Enter"
                className="text-xs border border-dashed border-[#c9cccf] rounded-full px-3 py-1 focus:outline-none focus:border-[#458fff] w-32"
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

      {/* Matrix Summary Stats */}
      <div className="px-5 py-3 bg-[#ffffff] border-b border-[#e1e3e5] flex justify-between items-center text-xs text-[#6d7175]">
        <span>
          Showing <strong className="text-[#202223]">{variants.length}</strong> combined variant lines
        </span>
        <span>Automatic combination matrix engine</span>
      </div>

      {/* Generated Variants Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-[#f6f6f7] border-b border-[#e1e3e5] text-[#6d7175] font-medium">
              <th className="py-2.5 px-4">Variant Title</th>
              <th className="py-2.5 px-4 w-32">Price ($)</th>
              <th className="py-2.5 px-4 w-48">SKU</th>
              <th className="py-2.5 px-4 w-32">Available Qty</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#e1e3e5]">
            {variants.map((variant) => (
              <tr key={variant.id} className="hover:bg-[#f6f6f7]/50 transition">
                <td className="py-3 px-4 font-semibold text-[#202223]">
                  {variant.title}
                </td>
                <td className="py-3 px-4">
                  <input
                    type="text"
                    value={variant.price}
                    onChange={(e) => updateVariant(variant.id, 'price', e.target.value)}
                    className="w-full border border-[#c9cccf] rounded px-2 py-1 text-xs focus:ring-1 focus:ring-[#458fff] focus:outline-none"
                  />
                </td>
                <td className="py-3 px-4">
                  <input
                    type="text"
                    value={variant.sku}
                    onChange={(e) => updateVariant(variant.id, 'sku', e.target.value)}
                    className="w-full border border-[#c9cccf] rounded px-2 py-1 text-xs focus:ring-1 focus:ring-[#458fff] focus:outline-none"
                  />
                </td>
                <td className="py-3 px-4">
                  <input
                    type="number"
                    value={variant.inventoryQuantity}
                    onChange={(e) =>
                      updateVariant(variant.id, 'inventoryQuantity', parseInt(e.target.value) || 0)
                    }
                    className="w-full border border-[#c9cccf] rounded px-2 py-1 text-xs focus:ring-1 focus:ring-[#458fff] focus:outline-none"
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
