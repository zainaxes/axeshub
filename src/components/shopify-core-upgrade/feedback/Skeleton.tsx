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
      className={`bg-[#bbb4c4] ${roundedClass} ${className}`}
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
    <div className="w-full bg-[#d6d1dc] border border-[#a59cb0] rounded-xl overflow-hidden">
      {/* Header */}
      <div className="flex border-b border-[#a59cb0] bg-[#c8c2cf] p-4 gap-4">
        {Array.from({ length: columns }).map((_, i) => (
          <div key={`th-${i}`} className="flex-1">
            <Skeleton height={14} width="60%" />
          </div>
        ))}
      </div>
      {/* Rows */}
      <div className="divide-y divide-[#a59cb0]">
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
    <div className="p-5 bg-[#d6d1dc] border border-[#a59cb0] rounded-xl space-y-4">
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
