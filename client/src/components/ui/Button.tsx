import type { ButtonHTMLAttributes } from "react";

type ButtonVariant = "primary" | "clay" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
}

const VARIANT_CLASSES: Record<ButtonVariant, { base: string; sweep: string }> = {
  primary: {
    base: "bg-[#2E4036] text-[#F2F0E9] border border-[#2E4036] hover:text-white",
    sweep: "bg-[#1A1A1A]",
  },
  clay: {
    base: "bg-[#CC5833] text-[#F2F0E9] border border-[#CC5833] hover:text-white",
    sweep: "bg-[#2E4036]",
  },
  secondary: {
    base: "bg-white/80 text-[#1A1A1A] border border-[#1A1A1A]/15 hover:border-[#2E4036]/40 hover:text-[#F2F0E9]",
    sweep: "bg-[#2E4036]",
  },
  ghost: {
    base: "bg-transparent text-current border border-transparent hover:bg-black/5",
    sweep: "bg-transparent",
  },
  danger: {
    base: "bg-[#CC5833]/10 text-[#CC5833] border border-[#CC5833]/30 hover:text-white",
    sweep: "bg-[#CC5833]",
  },
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: "h-8 px-3.5 text-[12px] rounded-full",
  md: "h-10 px-5 text-[13px] rounded-full",
  lg: "h-12 px-6 text-[14px] rounded-full",
};

export function Button({
  variant = "primary",
  size = "md",
  isLoading = false,
  disabled,
  className = "",
  children,
  type = "button",
  ...props
}: ButtonProps) {
  const style = VARIANT_CLASSES[variant];
  return (
    <button
      type={type}
      disabled={disabled || isLoading}
      className={`group relative inline-flex items-center justify-center gap-2 overflow-hidden font-medium tracking-[-0.01em] transition-all duration-300 ease-out hover:scale-[1.02] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CC5833]/50 disabled:opacity-50 disabled:pointer-events-none cursor-pointer ${style.base} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 translate-y-full transition-transform duration-300 ease-out group-hover:translate-y-0 ${style.sweep}`}
      />
      <span className="relative z-10 inline-flex items-center gap-2">
        {isLoading && (
          <span
            aria-hidden="true"
            className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        )}
        {children}
      </span>
    </button>
  );
}
