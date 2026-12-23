import type { HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
}

export function Card({ padded = true, className = "", children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-[2rem] border border-[#1A1A1A]/10 bg-white/85 backdrop-blur-sm shadow-[0_12px_40px_rgba(26,26,26,0.04)] ${padded ? "p-6 sm:p-8" : ""} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
