'use client';

import React, { useEffect } from 'react';
import { CloseIcon } from '../icons/PolarisIcons';

interface DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: string;
}

export const Drawer: React.FC<DrawerProps> = ({
  isOpen,
  onClose,
  title,
  children,
  footer,
  width = '480px',
}) => {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.body.style.overflow = 'unset';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop overlay */}
      <div
        className="absolute inset-0 bg-[#000000]/50 transition-opacity duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
        onClick={onClose}
      />

      {/* Slide-out drawer panel */}
      <div
        className="fixed inset-y-0 right-0 flex max-w-full pl-10"
        style={{ width }}
      >
        <div className="w-full bg-[#d6d1dc] shadow-2xl flex flex-col border-l border-[#a59cb0]">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#a59cb0]">
            <h2 className="text-base font-semibold text-[#000000]">{title}</h2>
            <button
              onClick={onClose}
              aria-label="Close drawer"
              className="p-1.5 text-[#1f1c24] hover:text-[#000000] hover:bg-[#bbb4c4] rounded-lg transition-colors"
            >
              <CloseIcon size={18} />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {children}
          </div>

          {/* Optional Footer */}
          {footer && (
            <div className="px-6 py-4 border-t border-[#a59cb0] bg-[#c8c2cf] flex justify-end gap-3">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
