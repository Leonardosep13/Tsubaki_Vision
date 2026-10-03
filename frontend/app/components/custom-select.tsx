"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

export type CustomSelectOption = {
  value: string;
  label: string;
};

type CustomSelectProps = {
  options: CustomSelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
};

type DropdownPosition = { top: number; left: number; width: number };

/** Dropdown propio (reemplaza el `<select>` nativo del navegador). */
export function CustomSelect({
  options,
  value,
  onChange,
  placeholder = "Selecciona una opción",
  className,
}: CustomSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<DropdownPosition | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      const target = event.target as Node;
      if (
        containerRef.current &&
        !containerRef.current.contains(target) &&
        !dropdownRef.current?.contains(target)
      ) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Rendered in a portal (not `absolute`), so it must track the trigger's viewport position manually.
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
  }, [isOpen]);

  const selectedLabel = options.find((option) => option.value === value)?.label;

  return (
    <div ref={containerRef} className={`relative ${className ?? ""}`}>
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        className={[
          "flex w-full items-center justify-between rounded-2xl border bg-white px-4 py-3 text-left text-sm transition outline-none",
          isOpen
            ? "border-[#E36B52] ring-3 ring-[#E36B52]/15"
            : "border-[#EED1D1] hover:border-[#E7B1B1]",
        ].join(" ")}
      >
        <span className={selectedLabel ? "text-zinc-900" : "text-zinc-400"}>
          {selectedLabel ?? placeholder}
        </span>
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
      </button>

      {isOpen &&
        position &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{ top: position.top, left: position.left, width: position.width }}
            className="fixed z-50 overflow-hidden rounded-2xl border border-[#EED1D1] bg-white p-1.5 shadow-[0_16px_36px_rgba(124,69,69,0.16)]"
          >
            {options.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => {
                  onChange(option.value);
                  setIsOpen(false);
                }}
                className={[
                  "flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm transition",
                  value === option.value
                    ? "bg-[#FBE6EA] font-medium text-[#C8503A]"
                    : "text-zinc-700 hover:bg-[#FDF3F0]",
                ].join(" ")}
              >
                {option.label}
                {value === option.value && (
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
            ))}
          </div>,
          document.body,
        )}
    </div>
  );
}
