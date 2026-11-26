import { Plus } from 'lucide-react';

interface LogoProps {
  size?: number;
  className?: string;
}

export function Logo({ size = 72, className = '' }: LogoProps) {
  const iconSize = Math.round(size * 0.5);

  return (
    <div
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center rounded-[20px] bg-[#D92D20] text-white shadow-sm ${className}`}
      aria-hidden="true"
    >
      <Plus size={iconSize} strokeWidth={3} />
    </div>
  );
}
