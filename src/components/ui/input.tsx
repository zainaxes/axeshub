import React from "react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className = "", label, hint, error, id, ...props }, ref) => {
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={id} className="block text-[13px] font-medium text-[#000000]">
            {label}
          </label>
        )}
        {hint && <p className="text-xs text-[#737373]">{hint}</p>}
        <input
          ref={ref}
          id={id}
          className={`block w-full h-9 rounded-lg border border-[#E5E5E5] bg-white px-3 text-sm text-[#000000] placeholder:text-[#A3A3A3] focus:border-black focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
          {...props}
        />
        {error && <p className="text-xs text-[#b91c1c]">{error}</p>}
      </div>
    );
  }
);

Input.displayName = "Input";
