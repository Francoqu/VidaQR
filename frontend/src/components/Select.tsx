import type { SelectHTMLAttributes } from 'react';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  options: SelectOption[];
  error?: string;
}

export function Select({
  label,
  options,
  error,
  id,
  className = '',
  ...props
}: SelectProps) {
  const selectId = id ?? `select-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={selectId}
        className="block text-[13px] leading-[18px] font-semibold text-[#101828]"
      >
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        className={`h-[46px] w-full rounded-[14px] border bg-white px-3.5 text-[15px] text-[#101828] focus:outline-none ${
          error
            ? 'border-[#D92D20] focus:border-[#D92D20]'
            : 'border-[#98A2B3] focus:border-[#1570EF]'
        } ${className}`}
        {...props}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      {error && (
        <p role="alert" className="text-[12px] leading-[16px] text-[#D92D20]">
          {error}
        </p>
      )}
    </div>
  );
}
