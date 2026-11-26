import { ShieldAlert } from 'lucide-react';
import { Button } from './Button';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
}

export function ErrorState({
  title = 'Ocurrió un problema',
  message,
  onRetry,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className="rounded-[14px] border border-[#D92D20]/30 bg-[#FEF3F2] p-5 text-center"
    >
      <ShieldAlert className="mx-auto text-[#D92D20]" size={28} aria-hidden="true" />
      <p className="mt-2.5 text-[16px] leading-[22px] font-semibold text-[#101828]">
        {title}
      </p>
      <p className="mt-1 text-[13px] leading-[19px] text-[#475467]">{message}</p>
      {onRetry && (
        <div className="mt-4">
          <Button variant="secondary" onClick={onRetry}>
            Reintentar
          </Button>
        </div>
      )}
    </div>
  );
}
