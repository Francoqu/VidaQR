import { Check } from 'lucide-react';
import type { ReactNode } from 'react';

interface SuccessNoteProps {
  children: ReactNode;
  className?: string;
}

export function SuccessNote({ children, className = '' }: SuccessNoteProps) {
  return (
    <div
      role="status"
      className={`flex items-start gap-2.5 rounded-[14px] bg-[#ECFDF3] px-3.5 py-3 text-[13px] leading-[19px] text-[#067647] ${className}`}
    >
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#12B76A] text-white"
      >
        <Check size={12} strokeWidth={3} />
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
