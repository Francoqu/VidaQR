import { RefreshCw, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';

interface OfflineBannerProps {
  onReconnect?: () => void;
}

export function OfflineBanner({ onReconnect }: OfflineBannerProps) {
  const [isOffline, setIsOffline] = useState(
    typeof navigator !== 'undefined' ? !navigator.onLine : false
  );

  useEffect(() => {
    const handleOffline = () => setIsOffline(true);
    const handleOnline = () => {
      setIsOffline(false);
      onReconnect?.();
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, [onReconnect]);

  if (!isOffline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-between gap-2 rounded-[12px] border border-[#FECDCA] bg-[#FEF3F2] px-3.5 py-2.5 text-[13px] text-[#912018]"
    >
      <span className="flex items-center gap-2 font-medium">
        <WifiOff size={16} aria-hidden="true" />
        Estás sin conexión · Mostrando datos guardados en este dispositivo.
      </span>
      {onReconnect && (
        <button
          type="button"
          onClick={onReconnect}
          className="inline-flex items-center gap-1 font-semibold text-[#B42318] underline"
        >
          <RefreshCw size={14} aria-hidden="true" />
          Reintentar
        </button>
      )}
    </div>
  );
}
