import type { ChatMessage } from '../types/ficha';

interface ChatBubbleProps {
  message: ChatMessage;
}

export function ChatBubble({ message }: ChatBubbleProps) {
  const isUser = message.sender === 'user';

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[80%] rounded-[16px] rounded-br-[4px] bg-[#D92D20] px-3.5 py-2.5 text-[15px] leading-[21px] text-white">
          {message.text}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-end gap-2">
      <div
        aria-hidden="true"
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D92D20] text-[12px] font-bold text-white"
      >
        V
      </div>
      <div className="max-w-[82%] rounded-[16px] rounded-bl-[4px] bg-[#F2F4F7] px-3.5 py-2.5 text-[15px] leading-[21px] text-[#101828]">
        {message.text}
      </div>
    </div>
  );
}
