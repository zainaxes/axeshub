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
          <label htmlFor={id} className="block text-[13px] font-medium text-[#1a1917]">
            {label}
          </label>
        )}
        {hint && <p className="text-xs text-[#68645b]">{hint}</p>}
        <input
          ref={ref}
          id={id}
          className={`block w-full h-9 rounded-lg border border-[#dcd9cf] bg-[#fdfcf9] px-3 text-sm text-[#1a1917] placeholder:text-[#68645b] focus:border-[#1a1917] focus:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${className}`}
          {...props}
        />
        {error && <p className="text-xs text-[#b91c1c]">{error}</p>}
      </div>
    );
  }
);

Input.displayName = "Input";
