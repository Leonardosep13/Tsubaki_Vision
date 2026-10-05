"use client";

import type { ChatTurn } from "../../api/chat";

type ChatMessageProps = {
  turn: ChatTurn;
};

export function ChatMessage({ turn }: ChatMessageProps) {
  const isUser = turn.role === "user";

  return (
    <div className={`flex gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
      {/* Avatar */}
      {!isUser && (
        <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#E36B52] text-xs text-white">
          🌸
        </div>
      )}

      {/* Burbuja de mensaje */}
      <div
        className={[
          "max-w-[85%] rounded-2xl px-3 py-2 text-sm leading-relaxed",
          isUser
            ? "rounded-tr-sm bg-[#E36B52] text-white"
            : "rounded-tl-sm bg-white text-zinc-800 shadow-sm",
        ].join(" ")}
      >
        {/* Renderizar saltos de línea del texto de Gemini */}
        {turn.text.split("\n").map((line, i) => (
          <span key={i}>
            {line}
            {i < turn.text.split("\n").length - 1 && <br />}
          </span>
        ))}
      </div>
    </div>
  );
}
