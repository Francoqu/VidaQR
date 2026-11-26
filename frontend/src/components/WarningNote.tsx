import { AlertTriangle } from 'lucide-react';
import type { ReactNode } from 'react';

interface WarningNoteProps {
  children: ReactNode;
  className?: string;
}

export function WarningNote({ children, className = '' }: WarningNoteProps) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-[14px] bg-[#FFFAEB] px-3.5 py-3 text-[13px] leading-[19px] text-[#B54708] ${className}`}
    >
      <AlertTriangle
        size={18}
        className="mt-0.5 shrink-0 text-[#B54708]"
        aria-hidden="true"
      />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
