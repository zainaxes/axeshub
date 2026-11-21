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
      icon: <WifiOff className="w-5 h-5 text-[#7f1d1d] stroke-[1.5]" />,
      title: 'No internet connection',
      description:
        customMessage || 'Check your network connection and try again.',
      buttonText: 'Retry',
    },
    'slow-connection': {
      icon: <Clock className="w-5 h-5 text-black stroke-[1.5]" />,
      title: 'Slow network connection',
      description:
        customMessage || 'Your request is taking longer than expected.',
      buttonText: 'Retry request',
    },
    'server-error': {
      icon: <AlertTriangle className="w-5 h-5 text-[#7f1d1d] stroke-[1.5]" />,
      title: 'Unable to reach server',
      description:
        customMessage || 'The server did not respond. Try again shortly.',
      buttonText: 'Try again',
    },
    timeout: {
      icon: <Clock className="w-5 h-5 text-black stroke-[1.5]" />,
      title: 'Verification request timed out',
      description:
        customMessage || 'The verification code request timed out. Try again.',
      buttonText: 'Resend code',
    },
  };

  const current = configs[type];

  return (
    <div className="p-6 bg-white border border-[#E5E5E5] rounded-xl text-center space-y-4 max-w-md mx-auto">
      <div className="w-11 h-11 rounded-lg bg-white border border-[#E5E5E5] flex items-center justify-center mx-auto">
        {current.icon}
      </div>
      <div className="space-y-1">
        <h3 className="text-sm font-medium text-[#000000]">{current.title}</h3>
        <p className="text-xs text-black leading-relaxed">{current.description}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-2 h-9 px-4 bg-black text-white hover:bg-neutral-800 text-white text-xs font-medium rounded-lg transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 stroke-[1.5]" />
          <span>{current.buttonText}</span>
        </button>
      )}
    </div>
  );
};
