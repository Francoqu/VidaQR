import { ArrowUp, Mic, MicOff } from 'lucide-react';
import type { FormEvent } from 'react';

interface ChatInputBarProps {
  value: string;
  onChange: (value: string) => void;
  onSend: () => void;
  onMicClick: () => void;
  isListening?: boolean;
  placeholder?: string;
  speechNotice?: string | null;
}

export function ChatInputBar({
  value,
  onChange,
  onSend,
  onMicClick,
  isListening = false,
  placeholder = 'Escribe o dicta tu respuesta...',
  speechNotice,
}: ChatInputBarProps) {
  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    onSend();
  };

  return (
    <div className="safe-bottom shrink-0 border-t border-[#EAECF0] bg-white px-4 py-3">
      {speechNotice && (
        <p
          role="status"
          className="mb-2 rounded-[10px] bg-[#FFFAEB] px-3 py-1.5 text-[12px] leading-[16px] text-[#B54708]"
        >
          {speechNotice}
        </p>
      )}
      <form onSubmit={handleSubmit} className="flex items-center gap-2">
        <button
          type="button"
          onClick={onMicClick}
          aria-label={isListening ? 'Detener dictado por voz' : 'Dictar por voz'}
          aria-pressed={isListening}
          className={`inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full border transition-colors duration-150 ${
            isListening
              ? 'border-[#D92D20] bg-[#FEF3F2] text-[#D92D20]'
              : 'border-[#EAECF0] bg-[#F9FAFB] text-[#475467] hover:bg-[#F2F4F7]'
          }`}
        >
          {isListening ? <MicOff size={20} /> : <Mic size={20} />}
        </button>

        <label htmlFor="chat-input" className="sr-only">
          Respuesta para el asistente
        </label>
        <input
          id="chat-input"
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={isListening ? 'Escuchando...' : placeholder}
          className="h-[44px] min-w-0 flex-1 rounded-[22px] border border-[#EAECF0] bg-[#F9FAFB] px-4 text-[15px] text-[#101828] placeholder:text-[#98A2B3] focus:border-[#1570EF] focus:bg-white focus:outline-none"
        />

        <button
          type="submit"
          disabled={!value.trim()}
          aria-label="Enviar respuesta"
          className="inline-flex h-[44px] w-[44px] shrink-0 items-center justify-center rounded-full bg-[#D92D20] text-white transition-opacity duration-150 hover:bg-[#B42318] disabled:bg-[#EAECF0] disabled:text-[#98A2B3]"
        >
          <ArrowUp size={20} strokeWidth={2.4} />
        </button>
      </form>
    </div>
  );
}
