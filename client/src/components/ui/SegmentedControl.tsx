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
        <span className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#2E4036]">
          {label}
        </span>
      )}
      <div
        role="radiogroup"
        aria-label={label}
        className="grid grid-cols-2 gap-1.5 rounded-2xl border border-[#1A1A1A]/10 bg-[#E8E5DC] p-1.5"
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
              className={`rounded-xl px-3.5 py-2.5 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#CC5833]/40 ${
                selected
                  ? "bg-[#2E4036] text-[#F2F0E9] shadow-sm"
                  : "text-[#1A1A1A]/65 hover:text-[#1A1A1A]"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-semibold tracking-[-0.01em]">
                  {option.label}
                </span>
                <span
                  aria-hidden="true"
                  className={`h-1.5 w-1.5 rounded-full transition-colors ${
                    selected ? "bg-[#CC5833]" : "bg-transparent"
                  }`}
                />
              </div>
              {option.description && (
                <div
                  className={`mt-0.5 text-[11px] leading-tight ${
                    selected ? "text-[#F2F0E9]/75" : "text-[#1A1A1A]/55"
                  }`}
                >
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
