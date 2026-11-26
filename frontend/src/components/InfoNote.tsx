import type { ReactNode } from 'react';

interface InfoNoteProps {
  children: ReactNode;
  className?: string;
}

export function InfoNote({ children, className = '' }: InfoNoteProps) {
  return (
    <div
      className={`flex items-start gap-2.5 rounded-[14px] bg-[#EFF8FF] px-3.5 py-3 text-[13px] leading-[19px] text-[#1570EF] ${className}`}
    >
      <span
        aria-hidden="true"
        className="mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#1570EF] text-[11px] font-bold text-white"
      >
        i
      </span>
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
