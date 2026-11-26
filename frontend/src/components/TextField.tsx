import type { InputHTMLAttributes } from 'react';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  hint?: string;
}

export function TextField({
  label,
  error,
  hint,
  id,
  className = '',
  ...props
}: TextFieldProps) {
  const inputId = id ?? `field-${label.toLowerCase().replace(/\s+/g, '-')}`;

  return (
    <div className="space-y-1.5">
      <label
        htmlFor={inputId}
        className="block text-[13px] leading-[18px] font-semibold text-[#101828]"
      >
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        className={`h-[46px] w-full rounded-[14px] border bg-white px-3.5 text-[15px] text-[#101828] placeholder:text-[#98A2B3] focus:outline-none ${
          error
            ? 'border-[#D92D20] focus:border-[#D92D20]'
            : 'border-[#98A2B3] focus:border-[#1570EF]'
        } ${className}`}
        {...props}
      />
      {error && (
        <p role="alert" className="text-[12px] leading-[16px] text-[#D92D20]">
          {error}
        </p>
      )}
      {!error && hint && (
        <p className="text-[12px] leading-[16px] text-[#475467]">{hint}</p>
      )}
    </div>
  );
}
