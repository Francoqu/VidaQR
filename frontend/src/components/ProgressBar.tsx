interface ProgressBarProps {
  currentStep: number;
  totalSteps?: number;
  label?: string;
}

export function ProgressBar({
  currentStep,
  totalSteps = 8,
  label,
}: ProgressBarProps) {
  const clamped = Math.max(1, Math.min(currentStep, totalSteps));
  const percent = Math.round((clamped / totalSteps) * 100);

  return (
    <div className="w-full px-4 pt-3 pb-2 bg-white shrink-0">
      <div className="mb-1.5 flex items-center justify-between text-[12px] leading-[15px] font-medium text-[#475467]">
        <span>
          Paso {clamped} de {totalSteps}
          {label ? ` · ${label}` : ''}
        </span>
        <span>{percent}%</span>
      </div>
      <div
        role="progressbar"
        aria-label={`Progreso: paso ${clamped} de ${totalSteps}`}
        aria-valuenow={clamped}
        aria-valuemin={1}
        aria-valuemax={totalSteps}
        className="h-[6px] w-full overflow-hidden rounded-full bg-[#EAECF0]"
      >
        <div
          className="h-full rounded-full bg-[#D92D20] transition-all duration-200"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
