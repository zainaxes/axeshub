import React from 'react';
import { CheckIcon } from '../icons/PolarisIcons';

export type DeliveryStage = 'placed' | 'payment_verified' | 'processing' | 'fulfilled';

interface OrderTimelineStepperProps {
  currentStage: DeliveryStage;
}

const STAGES: { key: DeliveryStage; label: string; desc: string }[] = [
  { key: 'placed', label: 'Order Placed', desc: 'Received & queued' },
  { key: 'payment_verified', label: 'Payment Verified', desc: 'Authorized via Stripe' },
  { key: 'processing', label: 'Processing', desc: 'Picked & packed in hub' },
  { key: 'fulfilled', label: 'Fulfilled', desc: 'Out for delivery' },
];

export const OrderTimelineStepper: React.FC<OrderTimelineStepperProps> = ({ currentStage }) => {
  const currentIdx = STAGES.findIndex((s) => s.key === currentStage);

  return (
    <div className="bg-white border border-[#e1e3e5] rounded-lg p-6 shadow-sm">
      <h3 className="text-sm font-bold text-[#202223] mb-6">Delivery Status Tracker</h3>
      <div className="relative flex justify-between items-start">
        {/* Progress connecting line */}
        <div className="absolute top-4 left-6 right-6 h-0.5 bg-[#e1e3e5] -z-0">
          <div
            className="h-full bg-[#008060] transition-all duration-500"
            style={{ width: `${(currentIdx / (STAGES.length - 1)) * 100}%` }}
          />
        </div>

        {STAGES.map((stage, idx) => {
          const isCompleted = idx < currentIdx;
          const isCurrent = idx === currentIdx;

          return (
            <div key={stage.key} className="flex flex-col items-center relative z-10 text-center w-28">
              <div
                className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                  isCompleted
                    ? 'bg-[#008060] text-white shadow-sm'
                    : isCurrent
                    ? 'bg-white border-2 border-[#008060] text-[#008060] ring-4 ring-[#aee9d1]/40'
                    : 'bg-[#f6f6f7] border border-[#c9cccf] text-[#8c9196]'
                }`}
              >
                {isCompleted ? (
                  <CheckIcon size={16} />
                ) : (
                  <span className="text-xs font-bold">{idx + 1}</span>
                )}
              </div>
              <div className="mt-3">
                <div
                  className={`text-xs font-semibold ${
                    isCurrent || isCompleted ? 'text-[#202223]' : 'text-[#8c9196]'
                  }`}
                >
                  {stage.label}
                </div>
                <div className="text-[10px] text-[#6d7175] mt-0.5">{stage.desc}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
