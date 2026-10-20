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
        className="absolute inset-0 bg-black/50 backdrop-blur-[1px] transition-opacity duration-300 ease-out"
        onClick={onClose}
      />

      {/* Slide-out drawer panel */}
      <div
        className="fixed inset-y-0 right-0 flex max-w-full pl-10"
        style={{ width }}
      >
        <div className="w-full bg-white shadow-2xl flex flex-col border-l border-[#e1e3e5] animate-in slide-in-from-right duration-300">
          {/* Header */}
          <div className="flex items-center justify-between px-6 py-4 border-b border-[#e1e3e5]">
            <h2 className="text-base font-semibold text-[#202223]">{title}</h2>
            <button
              onClick={onClose}
              className="p-1.5 text-[#6d7175] hover:text-[#202223] hover:bg-[#f1f2f4] rounded-lg transition"
            >
              <CloseIcon size={20} />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {children}
          </div>

          {/* Optional Footer */}
          {footer && (
            <div className="px-6 py-4 border-t border-[#e1e3e5] bg-[#f6f6f7] flex justify-end gap-3">
              {footer}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
