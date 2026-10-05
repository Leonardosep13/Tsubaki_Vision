"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import Swal from "sweetalert2";
import { useAuth } from "../hooks/use-auth";
import { useSession } from "../context/session-context";
import { UserLayout } from "../layouts/user-layout";
import { CustomSelect } from "../components/custom-select";
import { Pagination } from "../components/pagination";
import { SKIN_ZONE_OPTIONS } from "../components/analysis-form-card";
import {
  predictionDataApi,
  type DataTemplate,
  type GeographicRow,
  type PredictionDataFilters,
  type ReviewFilter,
  type TimeSeriesRow,
  type AgeProfileRow,
  type QualityRow,
  type SymptomRow,
} from "../api/prediction-data";
import type { PagedResult } from "../api/users";
import { getCityOptions, MEXICO_STATE_OPTIONS } from "../../lib/mexico-locations";
import { formatSkinDisease, SKIN_DISEASE_OPTIONS } from "../../lib/skin-disease";

const PAGE_SIZE = 20;

const TEMPLATE_OPTIONS: { value: DataTemplate; label: string }[] = [
  { value: "geographic", label: "Geográfico (enfermedad × ubicación)" },
  { value: "timeseries", label: "Series temporales" },
  { value: "symptoms", label: "Síntomas × enfermedad" },
  { value: "quality", label: "Calidad del modelo" },
  { value: "ageprofile", label: "Perfil de edad" },
];

const TEMPLATE_DESCRIPTION: Record<DataTemplate, string> = {
  geographic: "Casos agrupados por estado, ciudad, zona y enfermedad para detectar focos o brotes.",
  timeseries: "Casos y nivel de riesgo por semana o mes, estado y enfermedad.",
  symptoms: "Qué síntomas reportaron las predicciones de cada enfermedad (para ver asociaciones y su lift).",
  quality: "Acierto de la CNN frente a la opinión de la IA y tasa de confirmación profesional por periodo, enfermedad y confianza.",
  ageprofile: "Casos y riesgo por rango de edad y enfermedad.",
};

const REVIEW_OPTIONS = [
  { value: "", label: "Todas las revisiones" },
  { value: "reviewed", label: "Con revisión profesional" },
  { value: "unreviewed", label: "Sin revisión" },
  { value: "confirmed", label: "Confirmadas" },
  { value: "refuted", label: "Refutadas" },
];

const GRANULARITY_OPTIONS = [
  { value: "month", label: "Por mes" },
  { value: "week", label: "Por semana" },
];

const STATE_OPTIONS = [{ value: "", label: "Todos los estados" }, ...MEXICO_STATE_OPTIONS];
const ZONE_OPTIONS = [{ value: "", label: "Todas las zonas" }, ...SKIN_ZONE_OPTIONS];
const DISEASE_OPTIONS = [{ value: "", label: "Todas las enfermedades" }, ...SKIN_DISEASE_OPTIONS];

type DataFilters = {
  template: DataTemplate;
  dateFrom: string;
  dateTo: string;
  state: string;
  city: string;
  zone: string;
  skinDisease: string;
  review: string;
  granularity: string;
  minCases: string;
};

const EMPTY_FILTERS: DataFilters = {
  template: "geographic",
  dateFrom: "",
  dateTo: "",
  state: "",
  city: "",
  zone: "",
  skinDisease: "",
  review: "",
  granularity: "month",
  minCases: "",
};

type ResultState =
  | { template: "geographic"; data: PagedResult<GeographicRow> }
  | { template: "timeseries"; data: PagedResult<TimeSeriesRow> }
  | { template: "symptoms"; data: PagedResult<SymptomRow> }
  | { template: "quality"; data: PagedResult<QualityRow> }
  | { template: "ageprofile"; data: PagedResult<AgeProfileRow> };

const INPUT_CLASS =
  "rounded-2xl border border-[#EED1D1] bg-white px-4 py-3 text-sm text-zinc-700 outline-none transition focus:border-[#E36B52] focus:ring-3 focus:ring-[#E36B52]/15";

function toQueryFilters(query: DataFilters): PredictionDataFilters {
  return {
    template: query.template,
    dateFrom: query.dateFrom || undefined,
    dateTo: query.dateTo || undefined,
    state: query.state || undefined,
    city: query.city || undefined,
    zone: query.zone || undefined,
    skinDisease: query.skinDisease || undefined,
    review: (query.review || undefined) as ReviewFilter | undefined,
    granularity: query.template === "timeseries" || query.template === "quality" ? (query.granularity as "week" | "month") : undefined,
    minCases: Number(query.minCases) || undefined,
  };
}

type Column<T> = { header: string; render: (row: T) => ReactNode; numeric?: boolean };

const percent = (value: number) => `${(value * 100).toFixed(1)}%`;
const dash = (value: ReactNode) => (value === null || value === undefined || value === "" ? "—" : value);
const capitalized = (value: string) => <span className="capitalize">{dash(value)}</span>;

const GEOGRAPHIC_COLUMNS: Column<GeographicRow>[] = [
  { header: "Estado", render: (r) => dash(r.state) },
  { header: "Ciudad", render: (r) => dash(r.city) },
  { header: "Zona", render: (r) => capitalized(r.zone) },
  { header: "Enfermedad", render: (r) => formatSkinDisease(r.skinDisease) },
  { header: "Casos", render: (r) => r.cases, numeric: true },
  { header: "Revisados", render: (r) => r.reviewed, numeric: true },
  { header: "Confirmados", render: (r) => r.confirmed, numeric: true },
  { header: "Riesgo prom.", render: (r) => percent(r.avgDanger), numeric: true },
  { header: "Riesgo máx.", render: (r) => percent(r.maxDanger), numeric: true },
];

const TIMESERIES_COLUMNS: Column<TimeSeriesRow>[] = [
  { header: "Periodo (inicio)", render: (r) => r.periodStart },
  { header: "Estado", render: (r) => dash(r.state) },
  { header: "Enfermedad", render: (r) => formatSkinDisease(r.skinDisease) },
  { header: "Casos", render: (r) => r.cases, numeric: true },
  { header: "Revisados", render: (r) => r.reviewed, numeric: true },
  { header: "Confirmados", render: (r) => r.confirmed, numeric: true },
  { header: "Riesgo prom.", render: (r) => percent(r.avgDanger), numeric: true },
  { header: "Riesgo p95", render: (r) => percent(r.p95Danger), numeric: true },
  { header: "Riesgo máx.", render: (r) => percent(r.maxDanger), numeric: true },
];

const SYMPTOM_COLUMNS: Column<SymptomRow>[] = [
  { header: "Síntoma", render: (r) => r.symptom },
  { header: "Enfermedad", render: (r) => formatSkinDisease(r.skinDisease) },
  { header: "Casos", render: (r) => r.cases, numeric: true },
  { header: "% de la enfermedad", render: (r) => percent(r.diseaseCases > 0 ? r.cases / r.diseaseCases : 0), numeric: true },
  { header: "Casos del síntoma", render: (r) => r.symptomCases, numeric: true },
  {
    header: "Lift",
    render: (r) => {
      const baseline = r.totalCases > 0 ? r.symptomCases / r.totalCases : 0;
      return baseline > 0 ? `×${(r.cases / r.diseaseCases / baseline).toFixed(2)}` : "—";
    },
    numeric: true,
  },
];

const QUALITY_COLUMNS: Column<QualityRow>[] = [
  { header: "Periodo (inicio)", render: (r) => r.periodStart },
  { header: "Enfermedad", render: (r) => formatSkinDisease(r.skinDisease) },
  { header: "Confianza CNN (%)", render: (r) => r.confidenceBin },
  { header: "Casos", render: (r) => r.cases, numeric: true },
  { header: "Con clase CNN", render: (r) => r.withCnn, numeric: true },
  { header: "CNN coincide", render: (r) => r.cnnAgrees, numeric: true },
  { header: "Revisados", render: (r) => r.reviewed, numeric: true },
  { header: "Confirmados", render: (r) => r.confirmed, numeric: true },
];

const AGE_PROFILE_COLUMNS: Column<AgeProfileRow>[] = [
  { header: "Edad", render: (r) => (r.ageGroup === "N/D" ? "Sin dato" : r.ageGroup) },
  { header: "Enfermedad", render: (r) => formatSkinDisease(r.skinDisease) },
  { header: "Casos", render: (r) => r.cases, numeric: true },
  { header: "Riesgo prom.", render: (r) => percent(r.avgDanger), numeric: true },
  { header: "Riesgo alto", render: (r) => r.highRiskCases, numeric: true },
  { header: "Revisados", render: (r) => r.reviewed, numeric: true },
  { header: "Confirmados", render: (r) => r.confirmed, numeric: true },
];

function DataTable<T>({
  columns,
  rows,
  rowKey,
}: {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T, index: number) => string | number;
}) {
  return (
    <div className="overflow-x-auto rounded-3xl bg-white shadow-sm">
      <table className="w-full min-w-208 text-left text-sm">
        <thead>
          <tr className="border-b border-[#EED1D1] text-xs uppercase tracking-wide text-[#A24D4D]">
            {columns.map((column) => (
              <th
                key={column.header}
                className={`px-5 py-4 font-semibold ${column.numeric ? "text-right" : ""}`}
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, index) => (
            <tr
              key={rowKey(row, index)}
              className="border-b border-[#F6E3E3] last:border-0 hover:bg-[#FFF8F6]"
            >
              {columns.map((column) => (
                <td
                  key={column.header}
                  className={`px-5 py-3 text-zinc-700 ${column.numeric ? "text-right tabular-nums" : ""}`}
                >
                  {column.render(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function ResultTable({ result }: { result: ResultState }) {
  switch (result.template) {
    case "geographic":
      return (
        <DataTable
          columns={GEOGRAPHIC_COLUMNS}
          rows={result.data.items}
          rowKey={(r) => `${r.state}|${r.city}|${r.zone}|${r.skinDisease}`}
        />
      );
    case "timeseries":
      return (
        <DataTable
          columns={TIMESERIES_COLUMNS}
          rows={result.data.items}
          rowKey={(r) => `${r.periodStart}|${r.state}|${r.skinDisease}`}
        />
      );
    case "symptoms":
      return <DataTable columns={SYMPTOM_COLUMNS} rows={result.data.items} rowKey={(r) => `${r.symptom}|${r.skinDisease}`} />;
    case "quality":
      return (
        <DataTable
          columns={QUALITY_COLUMNS}
          rows={result.data.items}
          rowKey={(r) => `${r.periodStart}|${r.skinDisease}|${r.confidenceBin}`}
        />
      );
    case "ageprofile":
      return <DataTable columns={AGE_PROFILE_COLUMNS} rows={result.data.items} rowKey={(r) => `${r.ageGroup}|${r.skinDisease}`} />;
  }
}

export function DataPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { logout } = useSession();

  const isAdmin = user?.role === "admin";

  // Filtros en edición: no disparan ninguna petición hasta pulsar "Buscar".
  const [filters, setFilters] = useState<DataFilters>(EMPTY_FILTERS);
  const [result, setResult] = useState<ResultState | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isDownloading, setIsDownloading] = useState<"csv" | "zip" | null>(null);

  // Consulta efectivamente aplicada (la que produjo `result`), usada al paginar.
  const appliedFilters = useRef<DataFilters>(EMPTY_FILTERS);
  const requestId = useRef(0);

  useEffect(() => {
    if (!loading && user && !isAdmin) {
      router.replace("/dashboard");
    }
  }, [loading, user, isAdmin, router]);

  function updateFilter<K extends keyof DataFilters>(key: K, value: DataFilters[K]) {
    setFilters((current) => ({ ...current, [key]: value }));
  }

  function handleTemplateChange(template: DataTemplate) {
    // Cada plantilla tiene columnas distintas: se descarta el resultado anterior.
    requestId.current++;
    setFilters((current) => ({ ...current, template }));
    setResult(null);
    setIsLoading(false);
    setErrorMessage("");
  }

  async function runSearch(query: DataFilters, page: number) {
    const currentRequest = ++requestId.current;
    setIsLoading(true);
    setErrorMessage("");

    try {
      const res = await predictionDataApi.search({ ...toQueryFilters(query), page, pageSize: PAGE_SIZE });
      if (currentRequest !== requestId.current) return;

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        setErrorMessage((body as { message?: string }).message ?? `Error ${res.status}`);
        return;
      }

      appliedFilters.current = query;
      setResult({ template: query.template, data: await res.json() } as ResultState);
    } catch (err) {
      if (currentRequest !== requestId.current) return;
      setErrorMessage(err instanceof Error ? err.message : "No se pudo conectar con el servidor.");
    } finally {
      if (currentRequest === requestId.current) setIsLoading(false);
    }
  }

  function handleSearch() {
    if (filters.dateFrom && filters.dateTo && filters.dateFrom > filters.dateTo) {
      setErrorMessage("La fecha inicial no puede ser posterior a la final.");
      return;
    }
    runSearch(filters, 1);
  }

  // Descarga la última búsqueda aplicada (no los filtros en edición) completa, sin paginar.
  async function handleDownload(kind: "csv" | "zip") {
    const query = appliedFilters.current;
    setIsDownloading(kind);
    try {
      const filters = toQueryFilters(query);
      const res = await (kind === "zip" ? predictionDataApi.exportPackage(filters) : predictionDataApi.exportCsv(filters));
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error((body as { message?: string }).message ?? `Error ${res.status}`);
      }

      const url = URL.createObjectURL(await res.blob());
      const link = document.createElement("a");
      link.href = url;
      link.download = `prediccion_${query.template}_${new Date().toISOString().slice(0, 10)}.${kind}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      await Swal.fire({
        icon: "error",
        title: kind === "zip" ? "No se pudo descargar el paquete" : "No se pudo descargar el CSV",
        text: err instanceof Error ? err.message : "No se pudo conectar con el servidor.",
        confirmButtonColor: "#E36B52",
      });
    } finally {
      setIsDownloading(null);
    }
  }

  function handleClear() {
    requestId.current++;
    setFilters({ ...EMPTY_FILTERS, template: filters.template });
    setResult(null);
    setIsLoading(false);
    setErrorMessage("");
  }

  async function handleLogout() {
    await logout();
    router.replace("/auth");
    router.refresh();
  }

  if (loading) {
    return (
      <main className="app-gradient-bg grid min-h-screen place-items-center">
        <div className="flex items-center gap-3 text-zinc-600">
          <span className="size-5 animate-spin rounded-full border-2 border-[#E36B52] border-t-transparent" />
          Cargando tu espacio...
        </div>
      </main>
    );
  }

  if (!user || !isAdmin) return null;

  const isAggregate = ["geographic", "timeseries", "symptoms", "quality", "ageprofile"].includes(filters.template);
  const hasActiveFilters =
    result !== null ||
    filters.dateFrom !== "" ||
    filters.dateTo !== "" ||
    filters.state !== "" ||
    filters.city !== "" ||
    filters.zone !== "" ||
    filters.skinDisease !== "" ||
    filters.review !== "" ||
    filters.minCases !== "" ||
    filters.granularity !== EMPTY_FILTERS.granularity;

  return (
    <UserLayout user={user} onLogout={handleLogout}>
      <section className="hero-gradient-card mt-5 rounded-3xl p-4 shadow-[0_18px_50px_rgba(124,69,69,0.08)] sm:p-6">
        <div className="mb-5">
          <p className="text-sm font-medium text-[#A24D4D]">Administración</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight sm:text-3xl">Consulta de predicciones</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-zinc-600">
            Elige una plantilla, aplica filtros y pulsa Buscar; después puedes descargar el resultado en CSV.
            Los datos están anonimizados: no incluyen nombres, correos, fotografías ni texto libre.
          </p>
        </div>

        <div className="mb-4 rounded-3xl bg-white p-4 shadow-sm">
          <div className="mb-3">
            <CustomSelect
              options={TEMPLATE_OPTIONS}
              value={filters.template}
              onChange={(value) => handleTemplateChange(value as DataTemplate)}
              placeholder="Plantilla"
            />
            <p className="mt-2 px-1 text-xs text-zinc-500">{TEMPLATE_DESCRIPTION[filters.template]}</p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <label className="flex flex-col gap-1 text-xs font-medium text-[#A24D4D]">
              Desde
              <input
                type="date"
                value={filters.dateFrom}
                max={filters.dateTo || undefined}
                onChange={(e) => updateFilter("dateFrom", e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <label className="flex flex-col gap-1 text-xs font-medium text-[#A24D4D]">
              Hasta
              <input
                type="date"
                value={filters.dateTo}
                min={filters.dateFrom || undefined}
                onChange={(e) => updateFilter("dateTo", e.target.value)}
                className={INPUT_CLASS}
              />
            </label>
            <div className="flex flex-col justify-end">
              <CustomSelect
                options={STATE_OPTIONS}
                value={filters.state}
                onChange={(state) => setFilters((current) => ({ ...current, state, city: "" }))}
                placeholder="Todos los estados"
                searchable
              />
            </div>
            <div className="flex flex-col justify-end">
              <CustomSelect
                options={[{ value: "", label: "Todas las ciudades" }, ...getCityOptions(filters.state)]}
                value={filters.city}
                onChange={(city) => updateFilter("city", city)}
                placeholder="Todas las ciudades"
                disabled={!filters.state}
                searchable
              />
            </div>
            <CustomSelect
              options={ZONE_OPTIONS}
              value={filters.zone}
              onChange={(zone) => updateFilter("zone", zone)}
              placeholder="Todas las zonas"
            />
            <CustomSelect
              options={DISEASE_OPTIONS}
              value={filters.skinDisease}
              onChange={(skinDisease) => updateFilter("skinDisease", skinDisease)}
              placeholder="Todas las enfermedades"
            />
            <CustomSelect
              options={REVIEW_OPTIONS}
              value={filters.review}
              onChange={(review) => updateFilter("review", review)}
              placeholder="Todas las revisiones"
            />
            {(filters.template === "timeseries" || filters.template === "quality") && (
              <CustomSelect
                options={GRANULARITY_OPTIONS}
                value={filters.granularity}
                onChange={(granularity) => updateFilter("granularity", granularity)}
                placeholder="Granularidad"
              />
            )}
            {isAggregate && (
              <input
                type="number"
                min={1}
                value={filters.minCases}
                onChange={(e) => updateFilter("minCases", e.target.value)}
                placeholder="Mínimo de casos por fila"
                aria-label="Mínimo de casos por fila"
                className={INPUT_CLASS}
              />
            )}
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={handleSearch}
              disabled={isLoading}
              className="rounded-2xl bg-[#E36B52] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#C8503A] disabled:cursor-not-allowed disabled:opacity-60"
            >
              Buscar
            </button>
            <button
              type="button"
              onClick={handleClear}
              disabled={!hasActiveFilters}
              className="rounded-2xl bg-[#FBE6EA] px-4 py-3 text-sm font-medium text-[#C8503A] transition hover:bg-[#F6D3D3] disabled:cursor-not-allowed disabled:opacity-50"
            >
              Limpiar filtros
            </button>
          </div>
        </div>

        {errorMessage ? (
          <div className="rounded-3xl bg-white p-6 text-sm text-red-600 shadow-sm">{errorMessage}</div>
        ) : isLoading && !result ? (
          <div className="flex items-center gap-3 rounded-3xl bg-white p-6 text-zinc-600 shadow-sm">
            <span className="size-5 animate-spin rounded-full border-2 border-[#E36B52] border-t-transparent" />
            Consultando datos...
          </div>
        ) : result ? (
          <div className={isLoading ? "opacity-60 transition" : "transition"}>
            <div className="mb-3 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownload("csv")}
                disabled={isDownloading !== null || isLoading || result.data.totalCount === 0}
                title="Descarga todas las filas de la última búsqueda, no solo la página actual"
                className="rounded-2xl bg-white px-5 py-2.5 text-sm font-medium text-[#C8503A] shadow-sm ring-1 ring-[#EED1D1] transition hover:bg-[#FBE6EA] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDownloading === "csv"
                  ? "Generando CSV..."
                  : `Descargar CSV (${result.data.totalCount} ${result.data.totalCount === 1 ? "fila" : "filas"})`}
              </button>
              <button
                type="button"
                onClick={() => handleDownload("zip")}
                disabled={isDownloading !== null || isLoading || result.data.totalCount === 0}
                title="Paquete .zip con el CSV y los filtros usados, para cargarlo en el Dashboard de Análisis"
                className="rounded-2xl bg-[#E36B52] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#C8503A] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isDownloading === "zip" ? "Generando paquete..." : "Descargar paquete (.zip)"}
              </button>
            </div>

            {result.data.items.length === 0 ? (
              <div className="rounded-3xl bg-white p-6 text-center text-sm text-zinc-600 shadow-sm">
                No se encontraron datos con esos criterios.
              </div>
            ) : (
              <ResultTable result={result} />
            )}

            <div className="mt-4 flex flex-col items-center gap-3">
              <p className="text-xs text-zinc-600">
                {result.data.totalCount} {result.data.totalCount === 1 ? "fila" : "filas"} · Página{" "}
                {result.data.page} de {Math.max(result.data.totalPages, 1)}
              </p>
              <Pagination
                page={result.data.page}
                totalPages={result.data.totalPages}
                disabled={isLoading}
                onPageChange={(page) => runSearch(appliedFilters.current, page)}
              />
            </div>
          </div>
        ) : null}
      </section>
    </UserLayout>
  );
}
