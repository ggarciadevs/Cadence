"use client";

interface SegmentOption<T extends string> {
  value: T;
  label: string;
  description?: string;
}

interface SegmentedControlProps<T extends string> {
  label?: string;
  value: T;
  onChange: (value: T) => void;
  options: SegmentOption<T>[];
}

export function SegmentedControl<T extends string>({
  label,
  value,
  onChange,
  options,
}: SegmentedControlProps<T>) {
  return (
    <div className="flex flex-col gap-1.5">
      {label && (
        <span className="text-[13px] font-medium text-[#1d1d1f] tracking-[-0.01em]">
          {label}
        </span>
      )}
      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-2 gap-1 rounded-xl bg-[#f5f5f7] p-1 border border-[#e5e5ea]"
      >
        {options.map((option) => {
          const selected = option.value === value;
          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(option.value)}
              className={`rounded-lg px-3 py-2 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0071e3]/40 ${
                selected
                  ? "bg-white text-[#1d1d1f] shadow-[0_1px_2px_rgba(0,0,0,0.06)] border border-[#e5e5ea]/80"
                  : "text-[#6e6e73] hover:text-[#1d1d1f] border border-transparent"
              }`}
            >
              <div className="text-[13px] font-semibold tracking-[-0.01em]">
                {option.label}
              </div>
              {option.description && (
                <div className="text-[11px] text-[#6e6e73] leading-tight mt-0.5">
                  {option.description}
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
