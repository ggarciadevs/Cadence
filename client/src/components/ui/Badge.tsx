import type { HTMLAttributes } from "react";

type BadgeTone = "neutral" | "accent" | "success";

interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  tone?: BadgeTone;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[#f5f5f7] text-[#6e6e73] border-[#e5e5ea]",
  accent: "bg-[#0071e3]/10 text-[#0071e3] border-[#0071e3]/20",
  success: "bg-[#34c759]/10 text-[#248a3d] border-[#34c759]/25",
};

export function Badge({ tone = "neutral", className = "", children, ...props }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide uppercase ${TONE_CLASSES[tone]} ${className}`}
      {...props}
    >
      {children}
    </span>
  );
}
