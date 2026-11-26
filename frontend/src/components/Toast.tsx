import { CheckCircle2, Info, X } from 'lucide-react';

interface ToastProps {
  message: string;
  variant?: 'info' | 'success' | 'error';
  onClose?: () => void;
}

export function Toast({ message, variant = 'info', onClose }: ToastProps) {
  const styles =
    variant === 'success'
      ? 'bg-[#ECFDF3] text-[#067647] border-[#12B76A]/30'
      : variant === 'error'
        ? 'bg-[#FEF3F2] text-[#D92D20] border-[#D92D20]/30'
        : 'bg-[#101828] text-white border-[#101828]';

  return (
    <div
      role="status"
      aria-live="polite"
      className={`flex items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-[13px] leading-[19px] shadow-md ${styles}`}
    >
      <div className="flex items-center gap-2">
        {variant === 'success' ? (
          <CheckCircle2 size={18} aria-hidden="true" />
        ) : (
          <Info size={18} aria-hidden="true" />
        )}
        <span>{message}</span>
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar notificación"
          className="inline-flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full opacity-80 hover:opacity-100"
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
