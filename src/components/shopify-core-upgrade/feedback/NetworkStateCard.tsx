'use client';

import React from 'react';
import { WifiOff, RefreshCw, AlertTriangle, Clock } from 'lucide-react';

export type ErrorStateType = 'no-internet' | 'slow-connection' | 'server-error' | 'timeout';

interface NetworkStateCardProps {
  type: ErrorStateType;
  onRetry?: () => void;
  customMessage?: string;
}

export const NetworkStateCard: React.FC<NetworkStateCardProps> = ({
  type,
  onRetry,
  customMessage,
}) => {
  const configs = {
    'no-internet': {
      icon: <WifiOff className="w-10 h-10 text-[#d82c0d]" />,
      title: 'No Internet Connection',
      description:
        customMessage ||
        'Please check your network cables or Wi-Fi settings and try again.',
      buttonText: 'Check Connection & Retry',
    },
    'slow-connection': {
      icon: <Clock className="w-10 h-10 text-[#5c3b00]" />,
      title: 'Slow Network Connection',
      description:
        customMessage ||
        'It looks like your connection is taking longer than usual. Please wait or retry.',
      buttonText: 'Retry Request',
    },
    'server-error': {
      icon: <AlertTriangle className="w-10 h-10 text-[#d82c0d]" />,
      title: 'Unable to Reach Server',
      description:
        customMessage ||
        'Our authentication server is temporarily unresponsive. Please try again in a few moments.',
      buttonText: 'Try Again',
    },
    'timeout': {
      icon: <Clock className="w-10 h-10 text-[#5c3b00]" />,
      title: 'Verification Request Timed Out',
      description:
        customMessage ||
        'The verification code request timed out before completing. Please try again.',
      buttonText: 'Resend Verification Code',
    },
  };

  const current = configs[type];

  return (
    <div className="p-6 bg-white border border-[#e1e3e5] rounded-xl shadow-xs text-center space-y-4 max-w-md mx-auto animate-in fade-in duration-200">
      <div className="w-16 h-16 rounded-full bg-[#f6f6f7] flex items-center justify-center mx-auto">
        {current.icon}
      </div>
      <div>
        <h3 className="text-base font-bold text-[#202223]">{current.title}</h3>
        <p className="text-xs text-[#6d7175] mt-1 leading-relaxed">{current.description}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#008060] hover:bg-[#006e52] text-white text-xs font-semibold rounded-lg shadow-xs transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>{current.buttonText}</span>
        </button>
      )}
    </div>
  );
};
