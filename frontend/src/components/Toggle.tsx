interface ToggleProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  ariaLabel: string;
  id?: string;
}

export function Toggle({ checked, onChange, ariaLabel, id }: ToggleProps) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={ariaLabel}
      onClick={() => onChange(!checked)}
      className="inline-flex min-h-[44px] min-w-[46px] items-center justify-center"
    >
      <span
        aria-hidden="true"
        className={`relative inline-flex h-[28px] w-[46px] shrink-0 items-center rounded-full transition-colors duration-150 ${
          checked ? 'bg-[#12B76A]' : 'bg-[#D0D5DD]'
        }`}
      >
        <span
          className={`inline-block h-[22px] w-[22px] transform rounded-full bg-white shadow transition-transform duration-150 ${
            checked ? 'translate-x-[21px]' : 'translate-x-[3px]'
          }`}
        />
      </span>
    </button>
  );
}
