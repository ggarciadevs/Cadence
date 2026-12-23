import type { HTMLAttributes } from "react";

type BadgeTone = "neutral" | "accent" | "success" | "signal";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[#1A1A1A]/5 text-[#1A1A1A]/75 border-[#1A1A1A]/10",
  accent: "bg-[#2E4036] text-[#F2F0E9] border-[#2E4036]",
  success: "bg-[#2E4036]/10 text-[#2E4036] border-[#2E4036]/20",
  signal: "bg-[#CC5833]/12 text-[#CC5833] border-[#CC5833]/25",
};

export function Badge({ tone = "neutral", className = "", children, ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-medium tracking-wider uppercase ${TONE_CLASSES[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
