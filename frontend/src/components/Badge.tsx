import type { ReactNode } from 'react';

export type BadgeVariant = 'danger' | 'warning';

interface BadgeProps {
  variant?: BadgeVariant;
  children: ReactNode;
  className?: string;
}

export function Badge({
  variant = 'danger',
  children,
  className = '',
}: BadgeProps) {
  const styles =
    variant === 'danger'
      ? 'bg-[#FEF3F2] text-[#D92D20]'
      : 'bg-[#FFFAEB] text-[#B54708]';

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] leading-[13px] font-semibold ${styles} ${className}`}
    >
      {children}
    </span>
  );
}
