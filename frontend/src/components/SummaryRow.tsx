import type { ReactNode } from 'react';

interface SummaryRowProps {
  label: string;
  value: ReactNode;
  mutedValue?: boolean;
  badge?: ReactNode;
  onEdit?: () => void;
}

export function SummaryRow({
  label,
  value,
  mutedValue = false,
  badge,
  onEdit,
}: SummaryRowProps) {
  return (
    <div className="flex items-start justify-between gap-3 py-3 border-b border-[#EAECF0] last:border-b-0">
      <div className="min-w-0 flex-1">
        <p className="text-[12px] leading-[15px] text-[#475467]">{label}</p>
        <p
          className={`mt-1 text-[15px] leading-[18px] font-semibold ${
            mutedValue ? 'text-[#667085] font-normal' : 'text-[#101828]'
          }`}
        >
          {value}
        </p>
        {badge && <div className="mt-1.5">{badge}</div>}
      </div>
      {onEdit && (
        <button
          type="button"
          onClick={onEdit}
          aria-label={`Editar ${label}`}
          className="inline-flex min-h-[44px] shrink-0 items-center px-2 text-[14px] font-semibold text-[#1570EF] hover:underline"
        >
          Editar
        </button>
      )}
    </div>
  );
}
