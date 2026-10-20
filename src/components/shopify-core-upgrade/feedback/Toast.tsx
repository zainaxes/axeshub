'use client';

import React, { createContext, useContext, useState, useCallback } from 'react';
import { CheckIcon, AlertCircleIcon, CloseIcon } from '../icons/PolarisIcons';

export type ToastType = 'success' | 'critical' | 'info';

export interface ToastMessage {
  id: string;
  content: string;
  type?: ToastType;
  duration?: number;
}

interface ToastContextType {
  showToast: (content: string, type?: ToastType, duration?: number) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (content: string, type: ToastType = 'info', duration = 3500) => {
      const id = Math.random().toString(36).substring(2, 9);
      setToasts((prev) => [...prev, { id, content, type, duration }]);

      setTimeout(() => {
        removeToast(id);
      }, duration);
    },
    [removeToast]
  );

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {/* Toast Stack Container */}
      <div className="fixed bottom-6 right-6 z-50 flex flex-col gap-2 pointer-events-none">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-lg shadow-xl text-sm font-medium transition-all animate-in slide-in-from-bottom-3 duration-200"
            style={{
              backgroundColor: '#202223',
              color: '#ffffff',
              boxShadow: '0 10px 25px rgba(0,0,0,0.2), 0 0 0 1px rgba(0,0,0,0.1)',
            }}
          >
            {toast.type === 'success' && (
              <span className="text-[#aee9d1]">
                <CheckIcon size={18} />
              </span>
            )}
            {toast.type === 'critical' && (
              <span className="text-[#fed3d3]">
                <AlertCircleIcon size={18} />
              </span>
            )}
            <span className="flex-1">{toast.content}</span>
            <button
              onClick={() => removeToast(toast.id)}
              className="text-white/60 hover:text-white transition ml-2 p-0.5 rounded"
            >
              <CloseIcon size={14} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
};
