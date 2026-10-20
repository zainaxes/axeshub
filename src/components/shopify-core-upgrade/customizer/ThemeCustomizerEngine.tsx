'use client';

import React, { useState } from 'react';
import { ChevronRightIcon, ChevronDownIcon, DragHandleIcon } from '../icons/PolarisIcons';
import { publishThemeAction, saveThemeDraftAction } from '@/app/dashboard/theme/actions';
import type { StoreThemeDocument } from '@/lib/theme-engine/types';
import type { CommerceContext } from '@/lib/theme-engine/bindings';

export interface ThemeSection {
  id: string;
  type: 'announcement_bar' | 'header' | 'hero_banner' | 'featured_collection' | 'rich_text' | 'footer';
  name: string;
  enabled: boolean;
  settings: Record<string, any>;
}

interface ThemeCustomizerEngineProps {
  initialDoc?: StoreThemeDocument;
  commerce?: CommerceContext;
  storeName?: string;
  storeSlug?: string;
}

export const ThemeCustomizerEngine: React.FC<ThemeCustomizerEngineProps> = ({
  initialDoc,
  commerce,
  storeName = 'My Store',
  storeSlug = '',
}) => {
  const [deviceMode, setDeviceMode] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
  const [expandedSectionId, setExpandedSectionId] = useState<string | null>('hero_banner');
  const [isPublishing, setIsPublishing] = useState(false);
  const [notification, setNotification] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const [sections, setSections] = useState<ThemeSection[]>([
    {
      id: 'announcement',
      type: 'announcement_bar',
      name: 'Announcement Bar',
      enabled: true,
      settings: {
        text: '🔥 Free express delivery on orders over $100',
        backgroundColor: '#008060',
        textColor: '#ffffff',
      },
    },
    {
      id: 'header',
      type: 'header',
      name: 'Header & Navigation',
      enabled: true,
      settings: {
        logoText: storeName.toUpperCase() || 'APEX ATHLETICS',
        sticky: true,
      },
    },
    {
      id: 'hero_banner',
      type: 'hero_banner',
      name: 'Hero Image Banner',
      enabled: true,
      settings: {
        heading: 'Engineered for Performance',
        subheading: 'Discover the latest additions to the store collection.',
        buttonLabel: 'Explore Drops',
        alignment: 'center',
      },
    },
    {
      id: 'featured_collection',
      type: 'featured_collection',
      name: 'Featured Collection Grid',
      enabled: true,
      settings: {
        collectionTitle: 'Best Selling Drops',
        productsPerRow: 3,
      },
    },
    {
      id: 'footer',
      type: 'footer',
      name: 'Store Footer',
      enabled: true,
      settings: {
        copyright: `© ${new Date().getFullYear()} ${storeName}. Powered by ZEDOT Polaris Engine.`,
      },
    },
  ]);

  const updateSectionSetting = (id: string, key: string, value: any) => {
    setSections((prev) =>
      prev.map((sec) =>
        sec.id === id
          ? { ...sec, settings: { ...sec.settings, [key]: value } }
          : sec
      )
    );
  };

  const handlePublishTheme = async () => {
    setIsPublishing(true);
    setNotification(null);
    try {
      if (initialDoc?.published) {
        // Construct updated published state
        const updatedState = {
          ...initialDoc.published,
          globalSettings: {
            ...initialDoc.published.globalSettings,
          },
        };
        const res = await publishThemeAction(updatedState, 'Published via Polaris Customizer');
        if (!res.success) {
          throw new Error(res.error || 'Failed to publish theme.');
        }
      }
      setNotification({ msg: 'Theme published live to storefront successfully!', type: 'success' });
      setTimeout(() => setNotification(null), 4000);
    } catch (err: any) {
      setNotification({ msg: err.message || 'Error publishing theme.', type: 'error' });
    } finally {
      setIsPublishing(false);
    }
  };

  const getViewportWidth = () => {
    switch (deviceMode) {
      case 'mobile':
        return '375px';
      case 'tablet':
        return '768px';
      case 'desktop':
      default:
        return '100%';
    }
  };

  const liveProducts = commerce?.products ?? [];

  return (
    <div className="flex h-[calc(100vh-60px)] w-full bg-[#f6f6f7] overflow-hidden font-sans">
      {/* Left Management Sidebar (Customizer Controls) */}
      <div className="w-80 md:w-96 bg-white border-r border-[#e1e3e5] flex flex-col shrink-0 z-10 shadow-sm">
        {/* Sidebar Header */}
        <div className="p-4 border-b border-[#e1e3e5] flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#202223]">Polaris Theme Customizer</h2>
            <p className="text-xs text-[#6d7175]">Active Storefront • {storeName}</p>
          </div>
          <button
            type="button"
            disabled={isPublishing}
            onClick={handlePublishTheme}
            className="px-3.5 py-1.5 bg-[#008060] hover:bg-[#006e52] text-white text-xs font-semibold rounded shadow-sm transition disabled:opacity-50"
          >
            {isPublishing ? 'Publishing...' : 'Save & Publish'}
          </button>
        </div>

        {notification && (
          <div
            className={`p-3 text-xs font-semibold ${
              notification.type === 'success'
                ? 'bg-[#aee9d1] text-[#005e46]'
                : 'bg-[#fed3d3] text-[#8a1f11]'
            }`}
          >
            {notification.msg}
          </div>
        )}

        {/* Section Hierarchy Tree */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          <div className="text-xs font-bold text-[#6d7175] uppercase tracking-wider px-1">
            Template Sections
          </div>

          <div className="space-y-2">
            {sections.map((sec) => {
              const isExpanded = expandedSectionId === sec.id;
              return (
                <div
                  key={sec.id}
                  className="border border-[#e1e3e5] rounded-md overflow-hidden bg-white shadow-xs"
                >
                  {/* Section Title Bar */}
                  <div
                    onClick={() => setExpandedSectionId(isExpanded ? null : sec.id)}
                    className="p-3 flex items-center justify-between cursor-pointer hover:bg-[#f6f6f7] transition select-none"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-[#8c9196] cursor-grab">
                        <DragHandleIcon size={16} />
                      </span>
                      <span className="text-xs font-semibold text-[#202223]">{sec.name}</span>
                    </div>
                    <span className="text-[#6d7175]">
                      {isExpanded ? <ChevronDownIcon size={16} /> : <ChevronRightIcon size={16} />}
                    </span>
                  </div>

                  {/* Section Config Controls (Form Array) */}
                  {isExpanded && (
                    <div className="p-4 border-t border-[#e1e3e5] bg-[#fcfcfd] space-y-3 text-xs">
                      {sec.type === 'announcement_bar' && (
                        <div>
                          <label className="block text-[#6d7175] font-medium mb-1">
                            Announcement Text
                          </label>
                          <input
                            type="text"
                            value={sec.settings.text}
                            onChange={(e) =>
                              updateSectionSetting(sec.id, 'text', e.target.value)
                            }
                            className="w-full border border-[#c9cccf] rounded p-2 focus:ring-1 focus:ring-[#458fff] focus:outline-none"
                          />
                        </div>
                      )}

                      {sec.type === 'hero_banner' && (
                        <>
                          <div>
                            <label className="block text-[#6d7175] font-medium mb-1">
                              Hero Headline
                            </label>
                            <input
                              type="text"
                              value={sec.settings.heading}
                              onChange={(e) =>
                                updateSectionSetting(sec.id, 'heading', e.target.value)
                              }
                              className="w-full border border-[#c9cccf] rounded p-2 focus:ring-1 focus:ring-[#458fff] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[#6d7175] font-medium mb-1">
                              Subheading
                            </label>
                            <input
                              type="text"
                              value={sec.settings.subheading}
                              onChange={(e) =>
                                updateSectionSetting(sec.id, 'subheading', e.target.value)
                              }
                              className="w-full border border-[#c9cccf] rounded p-2 focus:ring-1 focus:ring-[#458fff] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[#6d7175] font-medium mb-1">
                              Button Label
                            </label>
                            <input
                              type="text"
                              value={sec.settings.buttonLabel}
                              onChange={(e) =>
                                updateSectionSetting(sec.id, 'buttonLabel', e.target.value)
                              }
                              className="w-full border border-[#c9cccf] rounded p-2 focus:ring-1 focus:ring-[#458fff] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-[#6d7175] font-medium mb-1">
                              Text Alignment
                            </label>
                            <select
                              value={sec.settings.alignment}
                              onChange={(e) =>
                                updateSectionSetting(sec.id, 'alignment', e.target.value)
                              }
                              className="w-full border border-[#c9cccf] rounded p-2 focus:ring-1 focus:ring-[#458fff] focus:outline-none"
                            >
                              <option value="left">Left</option>
                              <option value="center">Center</option>
                              <option value="right">Right</option>
                            </select>
                          </div>
                        </>
                      )}

                      {sec.type === 'featured_collection' && (
                        <div>
                          <label className="block text-[#6d7175] font-medium mb-1">
                            Collection Heading
                          </label>
                          <input
                            type="text"
                            value={sec.settings.collectionTitle}
                            onChange={(e) =>
                              updateSectionSetting(sec.id, 'collectionTitle', e.target.value)
                            }
                            className="w-full border border-[#c9cccf] rounded p-2 focus:ring-1 focus:ring-[#458fff] focus:outline-none"
                          />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Right Canvas / Responsive Preview Frame */}
      <div className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Device Mode Switcher Top Bar */}
        <div className="h-12 bg-white border-b border-[#e1e3e5] px-6 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-1 bg-[#f1f2f4] p-1 rounded-lg">
            {(['desktop', 'tablet', 'mobile'] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setDeviceMode(mode)}
                className={`px-3 py-1 text-xs font-semibold rounded capitalize transition ${
                  deviceMode === mode
                    ? 'bg-white text-[#202223] shadow-xs'
                    : 'text-[#6d7175] hover:text-[#202223]'
                }`}
              >
                {mode === 'mobile' ? 'Mobile (375px)' : mode === 'tablet' ? 'Tablet (768px)' : 'Desktop'}
              </button>
            ))}
          </div>

          {storeSlug && (
            <a
              href={`/s/${storeSlug}`}
              target="_blank"
              rel="noreferrer"
              className="text-xs text-[#008060] font-semibold hover:underline"
            >
              Open Live Storefront ↗
            </a>
          )}
        </div>

        {/* Viewport Frame Container */}
        <div className="flex-1 overflow-auto p-6 flex justify-center items-start bg-[#e4e5e7]">
          <div
            className="bg-white shadow-2xl rounded-sm transition-all duration-300 ease-out overflow-hidden border border-[#c9cccf]"
            style={{ width: getViewportWidth(), minHeight: '800px' }}
          >
            {/* Live Rendered Storefront Modules */}
            {sections.map((sec) => {
              if (!sec.enabled) return null;

              if (sec.type === 'announcement_bar') {
                return (
                  <div
                    key={sec.id}
                    style={{
                      backgroundColor: sec.settings.backgroundColor,
                      color: sec.settings.textColor,
                    }}
                    className="py-2.5 px-4 text-center text-xs font-medium tracking-wide transition-colors"
                  >
                    {sec.settings.text}
                  </div>
                );
              }

              if (sec.type === 'header') {
                return (
                  <header
                    key={sec.id}
                    className="border-b border-[#e1e3e5] px-6 py-4 flex items-center justify-between"
                  >
                    <div className="font-black text-sm tracking-widest text-[#202223]">
                      {sec.settings.logoText}
                    </div>
                    <nav className="flex gap-6 text-xs font-medium text-[#202223]">
                      <span>Shop All</span>
                      <span>Catalog</span>
                      <span>New Drops</span>
                    </nav>
                  </header>
                );
              }

              if (sec.type === 'hero_banner') {
                const alignClass =
                  sec.settings.alignment === 'center'
                    ? 'text-center items-center'
                    : sec.settings.alignment === 'right'
                    ? 'text-right items-end'
                    : 'text-left items-start';

                return (
                  <div
                    key={sec.id}
                    className={`relative bg-neutral-900 text-white py-24 px-8 flex flex-col justify-center ${alignClass}`}
                    style={{
                      backgroundImage:
                        'linear-gradient(rgba(0,0,0,0.4), rgba(0,0,0,0.4)), url(https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&auto=format&fit=crop&q=80)',
                      backgroundSize: 'cover',
                      backgroundPosition: 'center',
                    }}
                  >
                    <h1 className="text-2xl md:text-4xl font-extrabold max-w-xl leading-tight">
                      {sec.settings.heading}
                    </h1>
                    <p className="mt-3 text-sm text-neutral-200 max-w-md">
                      {sec.settings.subheading}
                    </p>
                    <button
                      type="button"
                      className="mt-6 px-6 py-2.5 bg-white text-neutral-900 text-xs font-bold uppercase tracking-wider rounded hover:bg-neutral-100 transition shadow-lg"
                    >
                      {sec.settings.buttonLabel}
                    </button>
                  </div>
                );
              }

              if (sec.type === 'featured_collection') {
                return (
                  <div key={sec.id} className="p-8">
                    <h2 className="text-lg font-bold text-[#202223] mb-6">
                      {sec.settings.collectionTitle}
                    </h2>
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
                      {liveProducts.length > 0
                        ? liveProducts.slice(0, 3).map((prod) => {
                            const imgUrl =
                              typeof prod.images?.[0] === 'string'
                                ? prod.images[0]
                                : (prod.images?.[0] as any)?.url ||
                                  'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=400&auto=format&fit=crop&q=60';
                            const prodName = prod.name || (prod as any).title || 'Product';
                            return (
                              <div key={prod.id} className="group cursor-pointer">
                                <div className="aspect-3/4 bg-[#f6f6f7] rounded overflow-hidden mb-2">
                                  <img
                                    src={imgUrl}
                                    alt={prodName}
                                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                  />
                                </div>
                                <div className="text-xs font-semibold text-[#202223]">{prodName}</div>
                                <div className="text-xs text-[#6d7175]">${prod.price}</div>
                              </div>
                            );
                          })
                        : [1, 2, 3].map((item) => (
                            <div key={item} className="group cursor-pointer">
                              <div className="aspect-3/4 bg-[#f6f6f7] rounded overflow-hidden mb-2">
                                <img
                                  src={`https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=400&auto=format&fit=crop&q=60`}
                                  alt="Product"
                                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                                />
                              </div>
                              <div className="text-xs font-semibold text-[#202223]">Featured Product #{item}</div>
                              <div className="text-xs text-[#6d7175]">$45.00 USD</div>
                            </div>
                          ))}
                    </div>
                  </div>
                );
              }

              if (sec.type === 'footer') {
                return (
                  <footer key={sec.id} className="border-t border-[#e1e3e5] bg-[#f6f6f7] p-8 text-center text-xs text-[#6d7175]">
                    {sec.settings.copyright}
                  </footer>
                );
              }

              return null;
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
