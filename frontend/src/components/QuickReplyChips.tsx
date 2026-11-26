import type { QuickReplyChipOption } from '../types/ficha';

interface QuickReplyChipsProps {
  chips: QuickReplyChipOption[];
  onSelect: (chip: QuickReplyChipOption) => void;
  disabled?: boolean;
}

export function QuickReplyChips({
  chips,
  onSelect,
  disabled = false,
}: QuickReplyChipsProps) {
  if (chips.length === 0) return null;

  return (
    <div
      className="flex flex-wrap gap-2"
      role="group"
      aria-label="Opciones de respuesta rápida"
    >
      {chips.map((chip) => {
        let style =
          'border border-[#98A2B3] bg-white text-[#101828] hover:bg-[#F9FAFB]';
        if (chip.variant === 'danger') {
          style =
            'border border-[#D92D20] bg-[#FEF3F2] text-[#D92D20] hover:bg-[#FEE4E2]';
        } else if (chip.variant === 'grave') {
          style =
            'border border-[#D92D20] bg-[#D92D20] text-white hover:bg-[#B42318]';
        }

        return (
          <button
            key={chip.id}
            type="button"
            disabled={disabled}
            onClick={() => onSelect(chip)}
            className={`inline-flex min-h-[44px] items-center justify-center rounded-[20px] px-4 py-2 text-[14px] font-medium transition-colors duration-150 disabled:opacity-50 ${style}`}
          >
            {chip.label}
          </button>
        );
      })}
    </div>
  );
}
