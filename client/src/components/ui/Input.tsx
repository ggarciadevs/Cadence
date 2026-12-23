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
        className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#2E4036]"
      >
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={Boolean(error)}
        aria-describedby={error || hint ? feedbackId : undefined}
        className={`h-11 w-full rounded-2xl border bg-[#F2F0E9]/60 px-4 text-[14px] text-[#1A1A1A] placeholder:text-[#1A1A1A]/35 transition-colors focus:bg-white focus:outline-none focus:ring-2 ${
          error
            ? "border-[#CC5833] focus:border-[#CC5833] focus:ring-[#CC5833]/20"
            : "border-[#1A1A1A]/12 focus:border-[#2E4036] focus:ring-[#2E4036]/15"
        } ${className}`}
        {...props}
      />
      {(error || hint) && (
        <p
          id={feedbackId}
          className={`text-[12px] leading-snug ${error ? "text-[#CC5833]" : "text-[#1A1A1A]/60"}`}
        >
          {error ?? hint}
        </p>
      )}
    </div>
  );
}
