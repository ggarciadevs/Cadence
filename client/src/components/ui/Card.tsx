import type { HTMLAttributes } from "react";

interface CardProps extends HTMLAttributes<HTMLDivElement> {
  padded?: boolean;
}

export function Card({ padded = true, className = "", children, ...props }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-[#e5e5ea] bg-white ${padded ? "p-6 sm:p-8" : ""} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
