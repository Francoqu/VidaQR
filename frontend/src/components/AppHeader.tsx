import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

interface AppHeaderProps {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  showBack?: boolean;
  rightSlot?: ReactNode;
}

export function AppHeader({
  title,
  subtitle,
  onBack,
  showBack = true,
  rightSlot,
}: AppHeaderProps) {
  const navigate = useNavigate();

  const handleBack = () => {
    if (onBack) {
      onBack();
    } else {
      navigate(-1);
    }
  };

  return (
    <header className="safe-top shrink-0 border-b border-[#EAECF0] bg-white py-3 pr-[136px] pl-4">
      <div className="flex items-center gap-2">
        {showBack && (
          <button
            type="button"
            onClick={handleBack}
            aria-label="Volver a la pantalla anterior"
            className="inline-flex h-[44px] w-[44px] -ml-2 shrink-0 items-center justify-center rounded-full text-[#101828] transition-colors duration-150 hover:bg-[#F2F4F7]"
          >
            <ArrowLeft size={20} strokeWidth={2.2} />
          </button>
        )}
        <div className="min-w-0 flex-1">
          <h1 className="truncate text-[18px] leading-[22px] font-bold text-[#101828]">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-0.5 truncate text-[13px] leading-[19px] text-[#475467]">
              {subtitle}
            </p>
          )}
        </div>
        {rightSlot && <div className="shrink-0">{rightSlot}</div>}
      </div>
    </header>
  );
}
