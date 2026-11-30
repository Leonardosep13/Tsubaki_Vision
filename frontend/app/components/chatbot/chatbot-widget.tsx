"use client";

import {
  FormEvent,
  KeyboardEvent,
  useEffect,
  useRef,
  useState,
} from "react";
import { chatApi, type ChatTurn } from "../../api/chat";
import { ChatMessage } from "./chat-message";
import { getApiErrorMessage, getClientErrorMessage } from "../../api/errors";

const SUGGESTIONS = [
  "¿Cómo hago un análisis?",
  "¿Qué enfermedades detecta?",
  "¿Cómo uso el historial?",
  "¿Qué es la revisión profesional?",
  "¿Qué significa el nivel de riesgo?",
  "¿Puedo usar la app sin registrarme?",
  "¿Dónde puedo ver mis resultados?",
  "¿Cómo puedo mejorar la calidad de mis fotos?",
  "¿Qué es Tsubaki Vision?",
  "¿Cómo funciona la inteligencia artificial de la app?",
];

const WELCOME_MESSAGE: ChatTurn = {
  role: "model",
  text: "¡Hola! 👋 Soy el asistente de Tsubaki Vision. Puedo ayudarte con cualquier duda sobre cómo usar la aplicación. ¿En qué te puedo ayudar?",
};

export function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [history, setHistory] = useState<ChatTurn[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Hacer scroll al último mensaje cada vez que cambie el historial.
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history, isLoading]);

  // Enfocar el input al abrir el panel.
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [isOpen]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || isLoading) return;

    const userTurn: ChatTurn = { role: "user", text: trimmed };

    // El historial que se envía al backend excluye el mensaje de bienvenida
    // (es un mensaje local, no parte del contexto de Gemini).
    const historyToSend = history.filter((t) => t !== WELCOME_MESSAGE);

    setHistory((prev) => [...prev, userTurn]);
    setInput("");
    setIsLoading(true);
    setError(null);

    try {
      const res = await chatApi.sendMessage(trimmed, historyToSend);

      if (!res.ok) {
        setError(await getApiErrorMessage(res, "El asistente no está disponible en este momento."));
        return;
      }

      const data: { reply: string } = await res.json();
      const modelTurn: ChatTurn = { role: "model", text: data.reply };
      setHistory((prev) => [...prev, modelTurn]);
    } catch (err) {
      setError(getClientErrorMessage(err, "No se pudo conectar con el asistente."));
    } finally {
      setIsLoading(false);
    }
  }

  function handleSubmit(e: FormEvent) {
    e.preventDefault();
    sendMessage(input);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Enviar con Enter (sin Shift).
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendMessage(input);
    }
  }

  function handleSuggestion(text: string) {
    sendMessage(text);
  }

  return (
    <>
      {/* Panel del chat */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Asistente virtual de Tsubaki Vision"
          aria-modal="true"
          className="fixed bottom-20 right-4 z-50 flex w-[340px] flex-col rounded-3xl border border-white/70 bg-[#faf6f3] shadow-[0_24px_60px_rgba(124,69,69,0.18)] sm:right-6 sm:w-[380px]"
          style={{ maxHeight: "calc(100vh - 120px)" }}
        >
          {/* Header */}
          <div className="flex items-center justify-between rounded-t-3xl bg-gradient-to-r from-[#f6d6d6] to-[#fbe3d9] px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-lg">🌸</span>
              <div>
                <p className="text-sm font-semibold text-zinc-900">Asistente Tsubaki</p>
                <p className="text-xs text-zinc-500">Ayuda sobre la aplicación</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Cerrar asistente"
              className="grid size-7 place-items-center rounded-full text-zinc-500 transition hover:bg-white/60 hover:text-zinc-900"
            >
              ✕
            </button>
          </div>

          {/* Área de mensajes */}
          <div className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-3" style={{ minHeight: 0 }}>
            {history.map((turn, i) => (
              <ChatMessage key={i} turn={turn} />
            ))}

            {/* Indicador de "escribiendo..." */}
            {isLoading && (
              <div className="flex gap-2">
                <div className="flex size-7 shrink-0 items-center justify-center rounded-full bg-[#E36B52] text-xs text-white">
                  🌸
                </div>
                <div className="flex items-center gap-1 rounded-2xl rounded-tl-sm bg-white px-3 py-2 shadow-sm">
                  <span className="size-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:0ms]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:150ms]" />
                  <span className="size-1.5 animate-bounce rounded-full bg-zinc-400 [animation-delay:300ms]" />
                </div>
              </div>
            )}

            {/* Error */}
            {error && !isLoading && (
              <p className="rounded-2xl bg-red-50 px-3 py-2 text-xs text-red-600">
                {error}
              </p>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Sugerencias rápidas (solo al inicio) */}
          {history.length <= 1 && (
            <div className="flex flex-wrap gap-1.5 border-t border-[#EED1D1]/60 px-4 py-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleSuggestion(s)}
                  className="rounded-full border border-[#EED1D1] bg-white px-2.5 py-1 text-xs text-zinc-600 transition hover:border-[#E36B52] hover:text-[#E36B52]"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="flex items-end gap-2 border-t border-[#EED1D1]/60 px-3 py-3"
          >
            <textarea
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Escribe tu pregunta..."
              rows={1}
              maxLength={2000}
              disabled={isLoading}
              className="flex-1 resize-none rounded-2xl border border-[#EED1D1] bg-white px-3 py-2 text-sm text-zinc-800 outline-none transition focus:border-[#E36B52] focus:ring-2 focus:ring-[#E36B52]/20 disabled:opacity-50"
              style={{ maxHeight: "120px", overflowY: "auto" }}
              onInput={(e) => {
                const el = e.currentTarget;
                el.style.height = "auto";
                el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
              }}
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              aria-label="Enviar mensaje"
              className="grid size-9 shrink-0 place-items-center rounded-full bg-[#E36B52] text-white transition hover:bg-[#c8503a] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <svg viewBox="0 0 20 20" fill="currentColor" className="size-4">
                <path d="M3.105 2.289a.75.75 0 00-.826.95l1.903 6.557H13.5a.75.75 0 010 1.5H4.182l-1.903 6.557a.75.75 0 00.826.95 28.896 28.896 0 0015.293-7.154.75.75 0 000-1.115A28.897 28.897 0 003.105 2.289z" />
              </svg>
            </button>
          </form>
        </div>
      )}

      {/* Burbuja flotante */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Cerrar asistente" : "Abrir asistente virtual"}
        className={[
          "fixed bottom-4 right-4 z-50 flex size-14 items-center justify-center rounded-full shadow-[0_8px_24px_rgba(227,107,82,0.4)] transition-all sm:right-6",
          isOpen
            ? "bg-white text-[#E36B52] hover:bg-zinc-50"
            : "bg-[#E36B52] text-white hover:bg-[#c8503a]",
        ].join(" ")}
      >
        {isOpen ? (
          <svg viewBox="0 0 20 20" fill="currentColor" className="size-5">
            <path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
          </svg>
        ) : (
          <svg viewBox="0 0 20 20" fill="currentColor" className="size-6">
            <path
              fillRule="evenodd"
              d="M10 2c-2.236 0-4.43.18-6.57.524C1.993 2.755 1 4.014 1 5.426v5.148c0 1.413.993 2.67 2.43 2.902.848.137 1.705.248 2.57.331v3.443a.75.75 0 001.28.53l3.658-3.658A19.857 19.857 0 0010 14c2.236 0 4.43-.18 6.57-.524C17.993 13.245 19 11.986 19 10.574V5.426c0-1.413-.993-2.67-2.43-2.902A41.402 41.402 0 0010 2zm0 5a.75.75 0 100 1.5.75.75 0 000-1.5zM6.75 7.75a.75.75 0 111.5 0 .75.75 0 01-1.5 0zm5.5 0a.75.75 0 111.5 0 .75.75 0 01-1.5 0z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </button>
    </>
  );
}
