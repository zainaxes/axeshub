import React from "react";

interface SectionCardProps {
  children: React.ReactNode;
  title?: string;
  action?: React.ReactNode;
  className?: string;
}

export function SectionCard({
  children,
  title,
  action,
  className = "",
}: SectionCardProps) {
  return (
    <section
      className={`bg-white border border-[#E5E5E5] ${className}`}
    >
      {title && (
        <div className="px-4 py-3 border-b border-[#E5E5E5] flex items-center justify-between">
          <h2 className="text-[13px] font-semibold text-black">
            {title}
          </h2>
          {action && <div>{action}</div>}
        </div>
      )}
      <div className="p-4 sm:p-5">{children}</div>
    </section>
  );
}
