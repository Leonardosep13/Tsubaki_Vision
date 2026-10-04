"use client";

type PaginationProps = {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  disabled?: boolean;
};

/** Páginas visibles: primera, última y una ventana alrededor de la actual. */
function getVisiblePages(page: number, totalPages: number): (number | "gap")[] {
  const pages: (number | "gap")[] = [];
  let previous = 0;
  for (let p = 1; p <= totalPages; p++) {
    if (p === 1 || p === totalPages || Math.abs(p - page) <= 1) {
      if (p - previous > 1) pages.push("gap");
      pages.push(p);
      previous = p;
    }
  }
  return pages;
}

const BUTTON_BASE =
  "min-w-10 rounded-full px-3 py-2 text-sm font-medium transition disabled:cursor-not-allowed disabled:opacity-50";

export function Pagination({ page, totalPages, onPageChange, disabled = false }: PaginationProps) {
  if (totalPages <= 1) return null;

  return (
    <nav aria-label="Paginación" className="flex flex-wrap items-center justify-center gap-1">
      <button
        type="button"
        onClick={() => onPageChange(page - 1)}
        disabled={disabled || page <= 1}
        className={`${BUTTON_BASE} bg-[#FBE6EA] text-[#C8503A] hover:bg-[#F6D3D3]`}
      >
        Anterior
      </button>

      {getVisiblePages(page, totalPages).map((item, index) =>
        item === "gap" ? (
          <span key={`gap-${index}`} className="px-1 text-zinc-400">
            …
          </span>
        ) : (
          <button
            key={item}
            type="button"
            onClick={() => onPageChange(item)}
            disabled={disabled}
            aria-current={item === page ? "page" : undefined}
            className={[
              BUTTON_BASE,
              item === page
                ? "bg-[#E36B52] text-white shadow-sm"
                : "bg-white text-zinc-700 hover:bg-[#FBE6EA]",
            ].join(" ")}
          >
            {item}
          </button>
        ),
      )}

      <button
        type="button"
        onClick={() => onPageChange(page + 1)}
        disabled={disabled || page >= totalPages}
        className={`${BUTTON_BASE} bg-[#FBE6EA] text-[#C8503A] hover:bg-[#F6D3D3]`}
      >
        Siguiente
      </button>
    </nav>
  );
}
