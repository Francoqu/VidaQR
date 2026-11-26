import { Loader2 } from 'lucide-react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';

export type ButtonVariant = 'primary' | 'secondary' | 'link' | 'danger-link';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  fullWidth?: boolean;
  forceFullWidthDesktop?: boolean;
  dangerLink?: boolean;
  loading?: boolean;
  children: ReactNode;
}

export function Button({
  variant = 'primary',
  fullWidth = true,
  forceFullWidthDesktop = false,
  dangerLink = false,
  loading = false,
  className = '',
  disabled,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  const widthClass = fullWidth
    ? forceFullWidthDesktop
      ? 'w-full'
      : 'w-full lg:w-auto'
    : '';

  if (variant === 'link' || variant === 'danger-link') {
    const isDanger = variant === 'danger-link' || dangerLink;
    return (
      <button
        type={type}
        disabled={isDisabled}
        aria-busy={loading || undefined}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 px-2 text-[14px] font-semibold transition-opacity duration-150 hover:opacity-80 disabled:cursor-not-allowed disabled:opacity-40 ${
          isDanger ? 'text-[#D92D20]' : 'text-[#1570EF] underline underline-offset-2'
        } ${widthClass} ${className}`}
        {...props}
      >
        {loading && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
        {children}
      </button>
    );
  }

  const baseStyles =
    'inline-flex h-[49px] min-h-[44px] items-center justify-center gap-2 rounded-[14px] px-[20px] py-[15px] text-[16px] leading-[19px] font-semibold transition-all duration-150 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50';

  const variantStyles =
    variant === 'primary'
      ? 'bg-[#D92D20] text-white hover:bg-[#B42318]'
      : 'bg-white border border-[#98A2B3] text-[#101828] hover:bg-[#F2F4F7]';

  return (
    <button
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      className={`${baseStyles} ${variantStyles} ${widthClass} ${className}`}
      {...props}
    >
      {loading && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}
