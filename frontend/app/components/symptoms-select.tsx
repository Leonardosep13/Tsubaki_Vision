"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SYMPTOM_OPTIONS } from "../../lib/symptoms";

type DropdownPosition = { top: number; left: number; width: number };

function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

/**
 * Dropdown de selección múltiple de síntomas predefinidos. Los elegidos se
 * muestran como etiquetas dentro del campo y se envían como inputs ocultos
 * `symptoms` (recogidos con `FormData.getAll`).
 */
export function SymptomsSelect() {
  const [selected, setSelected] = useState<string[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [position, setPosition] = useState<DropdownPosition | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        !containerRef.current?.contains(target) &&
        !dropdownRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setIsOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // El estado es de React, así que `form.reset()` no lo limpia por sí solo.
  useEffect(() => {
    const form = containerRef.current?.closest("form");
    if (!form) return;
    const handleReset = () => {
      setSelected([]);
      setIsOpen(false);
    };
    form.addEventListener("reset", handleReset);
    return () => form.removeEventListener("reset", handleReset);
  }, []);

  // El menú va en un portal, por lo que sigue manualmente la posición del campo.
  useLayoutEffect(() => {
    if (!isOpen) return;

    function updatePosition() {
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      setPosition({ top: rect.bottom + 8, left: rect.left, width: rect.width });
    }

    updatePosition();
    window.addEventListener("scroll", updatePosition, true);
    window.addEventListener("resize", updatePosition);
    return () => {
      window.removeEventListener("scroll", updatePosition, true);
      window.removeEventListener("resize", updatePosition);
    };
  }, [isOpen, selected]);

  function toggle(symptom: string) {
    setSelected((current) =>
      current.includes(symptom)
        ? current.filter((item) => item !== symptom)
        : [...current, symptom],
    );
  }

  const normalizedQuery = normalizeText(query);
  const visibleOptions = normalizedQuery
    ? SYMPTOM_OPTIONS.filter((option) =>
        normalizeText(option).includes(normalizedQuery),
      )
    : SYMPTOM_OPTIONS;

  return (
    <div>
      <span
        id="symptoms-label"
        className="mb-2 block text-sm font-medium text-zinc-700"
      >
        Síntomas observados{" "}
        <span className="font-normal text-zinc-400">(opcional)</span>
      </span>

      {selected.map((symptom) => (
        <input key={symptom} type="hidden" name="symptoms" value={symptom} />
      ))}

      <div ref={containerRef} className="relative">
        <div
          role="combobox"
          tabIndex={0}
          aria-labelledby="symptoms-label"
          aria-haspopup="listbox"
          aria-controls="symptoms-listbox"
          aria-expanded={isOpen}
          onClick={() => {
            setQuery("");
            setIsOpen((open) => !open);
          }}
          onKeyDown={(event) => {
            if (event.target !== event.currentTarget) return;
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              setQuery("");
              setIsOpen((open) => !open);
            }
          }}
          className={[
            "flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 rounded-2xl border bg-white px-3 py-2 text-left text-sm transition outline-none",
            isOpen
              ? "border-[#E36B52] ring-3 ring-[#E36B52]/15"
              : "border-[#EED1D1] hover:border-[#E7B1B1]",
          ].join(" ")}
        >
          <div className="flex flex-wrap gap-1.5">
            {selected.length === 0 && (
              <span className="px-1 text-zinc-400">Selecciona los síntomas</span>
            )}
            {selected.map((symptom) => (
              <span
                key={symptom}
                className="flex items-center gap-1 rounded-full bg-[#FBE6EA] py-1 pr-1 pl-3 text-xs font-medium text-[#C8503A]"
              >
                {symptom}
                <button
                  type="button"
                  aria-label={`Quitar ${symptom}`}
                  onClick={(event) => {
                    event.stopPropagation();
                    toggle(symptom);
                  }}
                  className="grid size-4 place-items-center rounded-full text-[#C8503A] transition hover:bg-[#E36B52] hover:text-white"
                >
                  <svg width="8" height="8" viewBox="0 0 10 10" fill="none">
                    <path
                      d="M1 1L9 9M9 1L1 9"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </span>
            ))}
          </div>
          <svg
            width="16"
            height="16"
            viewBox="0 0 20 20"
            fill="none"
            className={`shrink-0 text-[#A24D4D] transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
          >
            <path
              d="M5 7.5L10 12.5L15 7.5"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </div>

      {isOpen &&
        position &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{ top: position.top, left: position.left, width: position.width }}
            className="fixed z-50 max-h-72 overflow-y-auto rounded-2xl border border-[#EED1D1] bg-white p-1.5 shadow-[0_16px_36px_rgba(124,69,69,0.16)]"
          >
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar..."
              className="mb-1.5 w-full rounded-xl border border-[#EED1D1] bg-[#FFF9F9] px-3 py-2 text-sm outline-none focus:border-[#E36B52]"
            />
            <div id="symptoms-listbox" role="listbox" aria-multiselectable="true">
              {visibleOptions.length === 0 && (
                <p className="px-3.5 py-2.5 text-sm text-zinc-400">
                  Sin resultados
                </p>
              )}
              {visibleOptions.map((option) => {
                const isSelected = selected.includes(option);
                return (
                  <button
                    key={option}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => toggle(option)}
                    className={[
                      "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition",
                      isSelected
                        ? "bg-[#FBE6EA] font-medium text-[#C8503A]"
                        : "text-zinc-700 hover:bg-[#FDF3F0]",
                    ].join(" ")}
                  >
                    {option}
                    {isSelected && (
                      <svg width="14" height="14" viewBox="0 0 20 20" fill="none">
                        <path
                          d="M4 10.5L8 14.5L16 6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
