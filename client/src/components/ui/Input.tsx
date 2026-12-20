import { useId, type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string;
}

export function Input({
  label,
  hint,
  error,
  id,
  className = "",
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const feedbackId = `${inputId}-feedback`;

  return (
    <div className="flex flex-col gap-1.5">
      <label
        htmlFor={inputId}
        className="text-[13px] font-medium text-[#1d1d1f] tracking-[-0.01em]"
      >
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? feedbackId : undefined}
        className={`h-11 w-full rounded-xl border bg-white px-3.5 text-[15px] text-[#1d1d1f] placeholder:text-[#86868b] transition-colors focus:outline-none focus:ring-2 ${
          error
            ? "border-[#ff3b30] focus:border-[#ff3b30] focus:ring-[#ff3b30]/20"
            : "border-[#e5e5ea] focus:border-[#0071e3] focus:ring-[#0071e3]/20"
        } ${className}`}
        {...props}
      />
      {(error || hint) && (
        <p
          id={feedbackId}
          className={`text-[12px] leading-snug ${error ? "text-[#ff3b30]" : "text-[#6e6e73]"}`}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
