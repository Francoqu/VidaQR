import { Inbox } from 'lucide-react';
import type { ReactNode } from 'react';

interface EmptyStateProps {
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ title, description, action }: EmptyStateProps) {
  return (
    <div className="rounded-[14px] border border-[#EAECF0] bg-[#F9FAFB] p-6 text-center">
      <span
        aria-hidden="true"
        className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#475467] border border-[#EAECF0]"
      >
        <Inbox size={20} />
      </span>
      <p className="mt-3 text-[15px] leading-[18px] font-semibold text-[#101828]">
        {title}
      </p>
      <p className="mt-1 text-[13px] leading-[19px] text-[#475467]">
        {description}
      </p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
