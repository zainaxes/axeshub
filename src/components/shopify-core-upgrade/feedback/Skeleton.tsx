import React from 'react';

interface SkeletonProps {
  className?: string;
  width?: string | number;
  height?: string | number;
  rounded?: 'sm' | 'md' | 'full';
}

export const Skeleton: React.FC<SkeletonProps> = ({
  className = '',
  width = '100%',
  height = '16px',
  rounded = 'sm',
}) => {
  const roundedClass =
    rounded === 'full' ? 'rounded-full' : rounded === 'md' ? 'rounded-lg' : 'rounded';

  return (
    <div
      className={`polaris-skeleton-pulse ${roundedClass} ${className}`}
      style={{
        width: typeof width === 'number' ? `${width}px` : width,
        height: typeof height === 'number' ? `${height}px` : height,
      }}
    />
  );
};

export const TableSkeleton: React.FC<{ rows?: number; columns?: number }> = ({
  rows = 5,
  columns = 4,
}) => {
  return (
    <div className="w-full bg-white border border-[#e1e3e5] rounded-lg overflow-hidden">
      {/* Header */}
      <div className="flex border-b border-[#e1e3e5] bg-[#f6f6f7] p-4 gap-4">
        {Array.from({ length: columns }).map((_, i) => (
          <div key={`th-${i}`} className="flex-1">
            <Skeleton height={14} width="60%" />
          </div>
        ))}
      </div>
      {/* Rows */}
      <div className="divide-y divide-[#e1e3e5]">
        {Array.from({ length: rows }).map((_, r) => (
          <div key={`tr-${r}`} className="flex p-4 gap-4 items-center">
            {Array.from({ length: columns }).map((_, c) => (
              <div key={`td-${r}-${c}`} className="flex-1">
                <Skeleton height={16} width={c === 0 ? '80%' : c === 1 ? '40%' : '60%'} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
};

export const CardSkeleton: React.FC = () => {
  return (
    <div className="p-5 bg-white border border-[#e1e3e5] rounded-lg shadow-sm space-y-4">
      <Skeleton height={20} width="40%" />
      <Skeleton height={14} width="100%" />
      <Skeleton height={14} width="85%" />
      <div className="pt-2 flex gap-3">
        <Skeleton height={32} width={80} rounded="sm" />
        <Skeleton height={32} width={100} rounded="sm" />
      </div>
    </div>
  );
};
