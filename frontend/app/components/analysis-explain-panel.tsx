"use client";

import { useMemo, useState } from "react";
import type { Explanation } from "../api/analysis";

/**
 * Botón y resultado de una explicación con Gemini. Sirve para un análisis y para una comparación: recibe el
 * contenido que se envía (`payload`, solo agregados) y la función que hace la petición.
 */
export function ExplainPanel({
  title,
  description,
  payload,
  onExplain,
}: {
  title: string;
  description: string;
  payload: unknown;
  onExplain: () => Promise<Response>;
}) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [result, setResult] = useState<Explanation | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const json = useMemo(() => JSON.stringify(payload, null, 2), [payload]);

  async function handleExplain() {
    setState("loading");
    setErrorMessage("");
    try {
      const res = await onExplain();
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { message?: string }).message ?? `Error ${res.status}`);
      }
      setResult((await res.json()) as Explanation);
      setState("done");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "No se pudo conectar con el servidor.");
      setState("error");
    }
  }

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h3 className="text-base font-semibold text-zinc-900">{title}</h3>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-zinc-500">{description}</p>
        </div>
        <button
          type="button"
          onClick={handleExplain}
          disabled={state === "loading"}
          className="shrink-0 rounded-2xl bg-[#E36B52] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#C8503A] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {state === "loading" ? "Analizando..." : state === "done" ? "Explicar de nuevo" : "Explicar con IA"}
        </button>
      </div>

      {state === "loading" && (
        <div className="mt-4 flex items-center gap-3 text-sm text-zinc-600">
          <span className="size-4 animate-spin rounded-full border-2 border-[#E36B52] border-t-transparent" />
          La IA está interpretando los datos (puede tardar unos segundos)...
        </div>
      )}

      {state === "error" && (
        <p role="alert" className="mt-4 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-600">
          {errorMessage}
        </p>
      )}

      {state === "done" && result && (
        <div className="mt-4 space-y-3">
          {/* Texto plano (no HTML): lo que devuelve la IA nunca se interpreta como marcado. */}
          <div className="whitespace-pre-wrap rounded-2xl bg-[#FFF9F9] p-4 text-sm leading-6 text-zinc-800">{result.explanation}</div>
          <p className="text-xs leading-5 text-zinc-500">
            Interpretación automática generada con IA
            {result.cached ? " (respuesta reutilizada de una consulta idéntica)" : ""}. Es orientativa, no concluyente ni un consejo
            médico: contrástala con las gráficas y valídala con un profesional.
          </p>
        </div>
      )}

      <details className="mt-4 text-xs text-zinc-500">
        <summary className="cursor-pointer select-none font-medium text-[#A24D4D]">
          Ver los datos que se envían ({(json.length / 1024).toFixed(1)} KB)
        </summary>
        <pre className="mt-2 max-h-64 overflow-auto rounded-2xl bg-zinc-50 p-3 text-[11px] leading-4 text-zinc-700">{json}</pre>
      </details>
    </section>
  );
}
