import type { InputHTMLAttributes, ReactNode } from 'react';

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: ReactNode;
}

export function Checkbox({ label, id, className = '', ...props }: CheckboxProps) {
  const checkboxId = id ?? 'vidaqr-checkbox';

  return (
    <label
      htmlFor={checkboxId}
      className={`flex min-h-[44px] cursor-pointer items-start gap-3 ${className}`}
    >
      <input
        id={checkboxId}
        type="checkbox"
        className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer rounded border-[#98A2B3] accent-[#D92D20]"
        {...props}
      />
      <span className="text-[13px] leading-[19px] text-[#101828]">{label}</span>
    </label>
  );
}
