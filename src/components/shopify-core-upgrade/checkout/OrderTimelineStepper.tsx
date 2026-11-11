import React from 'react';
import { CheckIcon } from '../icons/PolarisIcons';

export type DeliveryStage = 'placed' | 'payment_verified' | 'processing' | 'fulfilled';

interface OrderTimelineStepperProps {
  currentStage: DeliveryStage;
}

const STAGES: { key: DeliveryStage; label: string; desc: string }[] = [
  { key: 'placed', label: 'Order placed', desc: 'Received & queued' },
  { key: 'payment_verified', label: 'Payment verified', desc: 'Confirmed on ledger' },
  { key: 'processing', label: 'Processing', desc: 'Picked & packed' },
  { key: 'fulfilled', label: 'Fulfilled', desc: 'Out for delivery' },
];

export const OrderTimelineStepper: React.FC<OrderTimelineStepperProps> = ({ currentStage }) => {
  const currentIdx = STAGES.findIndex((s) => s.key === currentStage);

  return (
    <div className="bg-[#fdfcf9] border border-[#e4e2da] rounded-xl p-6">
      <h3 className="text-sm font-semibold text-[#1a1917] mb-6">Delivery status tracker</h3>
      <div className="relative flex justify-between items-start">
        {/* Progress connecting line */}
        <div className="absolute top-4 left-6 right-6 h-0.5 bg-[#e4e2da] z-0">
          <div
            className="h-full bg-[#15803d] transition-[width] duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ width: `${(Math.max(0, currentIdx) / (STAGES.length - 1)) * 100}%` }}
          />
        </div>

        {STAGES.map((stage, idx) => {
          const isCompleted = idx < currentIdx;
          const isCurrent = idx === currentIdx;

          return (
            <div key={stage.key} className="flex flex-col items-center relative z-10 text-center w-28">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${
                  isCompleted
                    ? 'bg-[#15803d] text-[#fdfcf9]'
                    : isCurrent
                    ? 'bg-[#fdfcf9] border-2 border-[#15803d] text-[#15803d] ring-4 ring-[#f0f7f2]'
                    : 'bg-[#efeee8] border border-[#dcd9cf] text-[#68645b]'
                }`}
              >
                {isCompleted ? (
                  <CheckIcon size={16} />
                ) : (
                  <span className="text-xs font-mono font-semibold tabular-nums">{idx + 1}</span>
                )}
              </div>
              <div className="mt-3">
                <div
                  className={`text-xs font-medium ${
                    isCurrent || isCompleted ? 'text-[#1a1917]' : 'text-[#68645b]'
                  }`}
                >
                  {stage.label}
                </div>
                <div className="text-[11px] text-[#5c5952] mt-0.5">{stage.desc}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
