"use client";

import { useMemo, type ReactNode } from "react";
import { analysisApi } from "../api/analysis";
import {
  compareDatasets,
  describeComparability,
  type GeographicComparison,
  type TimeSeriesComparison,
} from "../lib/analysis-compare";
import type { AnalysisDataset } from "../lib/analysis-package";
import type { TimeSeriesSummary } from "../lib/analysis-summary";
import { formatSkinDisease } from "../../lib/skin-disease";
import { AgeProfileComparisonView, QualityComparisonView, SymptomsComparisonView } from "./analysis-comparison-extra";
import { ExplainPanel } from "./analysis-explain-panel";
import { ChartCard, COMPARE_COLORS, GroupedHBar, LineChart, Legend, type GroupedBarItem } from "./analysis-charts";

const pct = (value: number, digits = 1) => `${(value * 100).toFixed(digits)} %`;
const int = (value: number) => value.toLocaleString("es-MX");
const diseaseName = (disease: string) => (disease === "Otro" ? "Otro (no estándar)" : formatSkinDisease(disease));
const stateName = (state: string) => state || "Sin ubicación";
const zoneName = (zone: string) => (zone ? zone.charAt(0).toUpperCase() + zone.slice(1) : "Sin dato");
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Diferencias menores a 2 puntos porcentuales se consideran ruido y no se resaltan. */
const NOTABLE = 0.02;

const pp = (delta: number) => `${delta >= 0 ? "+" : ""}${(delta * 100).toFixed(1)} pp`;
const tone = (delta: number): "up" | "down" | "flat" => (Math.abs(delta) < NOTABLE ? "flat" : delta > 0 ? "up" : "down");
const toneClass = (delta: number | null) =>
  delta === null || Math.abs(delta) < NOTABLE ? "text-zinc-500" : delta > 0 ? "font-semibold text-[#C8503A]" : "font-semibold text-blue-600";

function CompareKpi({ label, a, b, hint }: { label: string; a: string; b: string; hint?: ReactNode }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-[#A24D4D]">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-zinc-900">
        <span style={{ color: "#A58F8F" }}>{a}</span> <span className="text-zinc-400">→</span> {b}
      </p>
      {hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

function AbLegend() {
  return (
    <Legend
      items={[
        { label: "A (base)", color: COMPARE_COLORS.a },
        { label: "B (comparación)", color: COMPARE_COLORS.b },
      ]}
    />
  );
}

// ── Geográfico ───────────────────────────────────────────────────────────────

function GeographicComparisonView({ c }: { c: GeographicComparison }) {
  const rate = (value: number | null) => (value === null ? "N/D" : pct(value));
  const rateDelta = c.a.totals.confirmedRate !== null && c.b.totals.confirmedRate !== null ? c.b.totals.confirmedRate - c.a.totals.confirmedRate : null;

  const diseaseBars: GroupedBarItem[] = c.byDisease.map((d) => ({
    label: diseaseName(d.disease),
    a: d.shareA,
    b: d.shareB,
    aText: pct(d.shareA),
    bText: pct(d.shareB),
    deltaText: pp(d.deltaShare),
    deltaTone: tone(d.deltaShare),
  }));

  const riskBars: GroupedBarItem[] = c.byDisease
    .filter((d) => d.riskA !== null && d.riskB !== null)
    .map((d) => ({
      label: diseaseName(d.disease),
      a: d.riskA!,
      b: d.riskB!,
      aText: pct(d.riskA!),
      bText: pct(d.riskB!),
      deltaText: d.deltaRisk === null ? undefined : pp(d.deltaRisk),
      deltaTone: d.deltaRisk === null ? "flat" : tone(d.deltaRisk),
    }));

  const zoneBars: GroupedBarItem[] = c.byZone.map((z) => ({
    label: zoneName(z.zone),
    a: z.shareA,
    b: z.shareB,
    aText: pct(z.shareA),
    bText: pct(z.shareB),
    deltaText: pp(z.deltaShare),
    deltaTone: tone(z.deltaShare),
  }));

  const hotspotLine = (h: { state: string; city: string; disease: string }, extra: string) => (
    <li key={`${h.state}-${h.city}-${h.disease}`} className="flex flex-wrap justify-between gap-x-3 text-xs text-zinc-700">
      <span>
        {h.city} <span className="text-zinc-400">· {h.state}</span> · {diseaseName(h.disease)}
      </span>
      <span className="tabular-nums text-zinc-500">{extra}</span>
    </li>
  );

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CompareKpi label="Casos" a={int(c.a.totals.cases)} b={int(c.b.totals.cases)} hint={c.comparability.volumeRatio !== null ? `B tiene ${c.comparability.volumeRatio}× los casos de A` : undefined} />
        <CompareKpi
          label="Riesgo promedio"
          a={pct(c.a.totals.avgDanger)}
          b={pct(c.b.totals.avgDanger)}
          hint={<span className={toneClass(c.b.totals.avgDanger - c.a.totals.avgDanger)}>{pp(c.b.totals.avgDanger - c.a.totals.avgDanger)}</span>}
        />
        <CompareKpi
          label="Confirmadas por profesional"
          a={rate(c.a.totals.confirmedRate)}
          b={rate(c.b.totals.confirmedRate)}
          hint={
            <>
              {int(c.a.totals.reviewed)} → {int(c.b.totals.reviewed)} revisadas
              {rateDelta !== null && <span className={`ml-1 ${toneClass(rateDelta)}`}>{pp(rateDelta)}</span>}
            </>
          }
        />
        <CompareKpi label="Estados" a={String(c.a.coverage.states)} b={String(c.b.coverage.states)} hint={`${c.a.coverage.cities} → ${c.b.coverage.cities} ciudades`} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Proporción por enfermedad" subtitle="Proporción de los casos de cada archivo (no conteos). pp = puntos porcentuales; en color solo cambios ≥ 2 pp.">
          <GroupedHBar items={diseaseBars} max={Math.max(...c.byDisease.flatMap((d) => [d.shareA, d.shareB]), 0.0001)} />
          <AbLegend />
        </ChartCard>

        <ChartCard title="Riesgo promedio por enfermedad" subtitle="Nivel de riesgo estimado (0–100 %), ponderado por casos. No es una medición clínica.">
          <GroupedHBar items={riskBars} max={1} />
          <AbLegend />
        </ChartCard>
      </div>

      <ChartCard
        title="Estados con mayor cambio"
        subtitle="Proporción de los casos de cada archivo. «—» significa que el estado no está entre los 10 principales de ese archivo (entrar o salir del top 10 también es un cambio)."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-120 text-left text-xs">
            <thead>
              <tr className="border-b border-[#EED1D1] uppercase tracking-wide text-[#A24D4D]">
                <th className="py-2 pr-3 font-semibold">Estado</th>
                <th className="py-2 pr-3 text-right font-semibold">A</th>
                <th className="py-2 pr-3 text-right font-semibold">B</th>
                <th className="py-2 pr-3 text-right font-semibold">Cambio</th>
                <th className="py-2 font-semibold">Enfermedad principal</th>
              </tr>
            </thead>
            <tbody>
              {c.byState.map((s) => (
                <tr key={s.state} className="border-b border-[#F6E3E3] last:border-0">
                  <td className="py-2 pr-3 text-zinc-800">{stateName(s.state)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{s.shareA === null ? "—" : pct(s.shareA)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{s.shareB === null ? "—" : pct(s.shareB)}</td>
                  <td className={`py-2 pr-3 text-right tabular-nums ${toneClass(s.deltaShare)}`}>{s.deltaShare === null ? "—" : pp(s.deltaShare)}</td>
                  <td className="py-2 text-zinc-700">
                    {s.topDiseaseA ? diseaseName(s.topDiseaseA) : "—"} → {s.topDiseaseB ? diseaseName(s.topDiseaseB) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Focos por ciudad" subtitle="Enfermedades que pesan ≥ 1.5× más en una ciudad que en el conjunto de cada archivo (solo los focos principales de cada uno).">
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold text-[#C8503A]">Nuevos en B ({c.hotspots.newInB.length})</p>
              <ul className="mt-1.5 space-y-1">{c.hotspots.newInB.length === 0 ? <li className="text-xs text-zinc-500">Ninguno.</li> : c.hotspots.newInB.map((h) => hotspotLine(h, `×${h.lift.toFixed(2)} · ${int(h.cases)} casos`))}</ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-blue-600">Ya no aparecen en B ({c.hotspots.goneFromB.length})</p>
              <ul className="mt-1.5 space-y-1">{c.hotspots.goneFromB.length === 0 ? <li className="text-xs text-zinc-500">Ninguno.</li> : c.hotspots.goneFromB.map((h) => hotspotLine(h, `eran ×${h.lift.toFixed(2)}`))}</ul>
            </div>
            <div>
              <p className="text-xs font-semibold text-zinc-600">En ambos ({c.hotspots.persistent.length})</p>
              <ul className="mt-1.5 space-y-1">{c.hotspots.persistent.length === 0 ? <li className="text-xs text-zinc-500">Ninguno.</li> : c.hotspots.persistent.map((h) => hotspotLine(h, `×${h.liftA.toFixed(2)} → ×${h.liftB.toFixed(2)}`))}</ul>
            </div>
          </div>
        </ChartCard>

        <ChartCard title="Zonas del cuerpo" subtitle="Proporción de los casos de cada archivo.">
          <GroupedHBar items={zoneBars} max={Math.max(...c.byZone.flatMap((z) => [z.shareA, z.shareB]), 0.0001)} />
          <AbLegend />
        </ChartCard>
      </div>
    </>
  );
}

// ── Series temporales ────────────────────────────────────────────────────────

type AlignedSeries = { labels: string[]; a: (number | null)[]; b: (number | null)[]; partialA: boolean[]; partialB: boolean[]; byDate: boolean };

/** Alinea por fecha si los rangos se solapan; si no, por número de periodo. */
function alignSeries(a: TimeSeriesSummary, b: TimeSeriesSummary, overlap: boolean): AlignedSeries {
  if (overlap) {
    const labels = [...new Set([...a.series, ...b.series].map((p) => p.period))].sort();
    const pa = new Map(a.series.map((p) => [p.period, p]));
    const pb = new Map(b.series.map((p) => [p.period, p]));
    return {
      labels,
      a: labels.map((l) => pa.get(l)?.cases ?? null),
      b: labels.map((l) => pb.get(l)?.cases ?? null),
      partialA: labels.map((l) => pa.get(l)?.partial === true),
      partialB: labels.map((l) => pb.get(l)?.partial === true),
      byDate: true,
    };
  }

  const n = Math.max(a.series.length, b.series.length);
  const pad = <T,>(values: T[], fill: T) => Array.from({ length: n }, (_, i) => (i < values.length ? values[i] : fill));
  return {
    labels: Array.from({ length: n }, (_, i) => `P${i + 1}`),
    a: pad(a.series.map((p) => p.cases) as (number | null)[], null),
    b: pad(b.series.map((p) => p.cases) as (number | null)[], null),
    partialA: pad(a.series.map((p) => p.partial === true), false),
    partialB: pad(b.series.map((p) => p.partial === true), false),
    byDate: false,
  };
}

function TimeSeriesComparisonView({ c, summaryA, summaryB }: { c: TimeSeriesComparison; summaryA: TimeSeriesSummary; summaryB: TimeSeriesSummary }) {
  const sameGranularity = c.comparability.sameGranularity !== false;
  const unit = c.a.granularity === "week" ? "semana" : "mes";
  const aligned = useMemo(
    () => (sameGranularity ? alignSeries(summaryA, summaryB, c.comparability.periodsOverlap === true) : null),
    [summaryA, summaryB, sameGranularity, c.comparability.periodsOverlap],
  );

  const trend = (value: number | null) => (value === null ? "N/D" : `${value >= 0 ? "+" : ""}${(value * 100).toFixed(0)} %`);
  const month = (value: number | null) => (value === null ? "—" : MONTHS[value - 1]);
  const shift = (value: number | null) => (value === null ? "—" : pp(value));

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <CompareKpi
          label={`Casos por ${unit}`}
          a={sameGranularity ? int(Math.round(c.a.avgCasesPerPeriod)) : "N/D"}
          b={sameGranularity ? int(Math.round(c.b.avgCasesPerPeriod)) : "N/D"}
          hint={sameGranularity ? "Promedio de periodos completos" : "Granularidades distintas"}
        />
        <CompareKpi
          label="Riesgo promedio"
          a={pct(c.a.totals.avgDanger)}
          b={pct(c.b.totals.avgDanger)}
          hint={<span className={toneClass(c.b.totals.avgDanger - c.a.totals.avgDanger)}>{pp(c.b.totals.avgDanger - c.a.totals.avgDanger)}</span>}
        />
        <CompareKpi label="Tendencia interna" a={trend(c.a.trendChangePct)} b={trend(c.b.trendChangePct)} hint="2.ª mitad vs 1.ª mitad de cada archivo" />
        <CompareKpi label="Casos totales" a={int(c.a.totals.cases)} b={int(c.b.totals.cases)} hint={c.comparability.volumeRatio !== null ? `B tiene ${c.comparability.volumeRatio}× los casos de A` : undefined} />
      </div>

      {aligned ? (
        <ChartCard
          title={`Casos por ${unit}: A vs B`}
          subtitle={
            aligned.byDate
              ? "Alineados por fecha. Los tramos punteados son periodos incompletos."
              : "Los rangos de fechas no se solapan: se alinean por número de periodo (P1 = primer periodo de cada archivo). Los tramos punteados son periodos incompletos."
          }
        >
          <LineChart
            ariaLabel={`Casos por ${unit}, A contra B`}
            labels={aligned.labels}
            series={[
              { name: "A", color: COMPARE_COLORS.a, values: aligned.a, partial: aligned.partialA },
              { name: "B", color: COMPARE_COLORS.b, values: aligned.b, partial: aligned.partialB },
            ]}
            formatY={(value) => int(Math.round(value))}
          />
          <AbLegend />
        </ChartCard>
      ) : (
        <p className="rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800 ring-1 ring-amber-200">
          Las series tienen granularidades distintas (semana y mes), por lo que no se superponen. Se comparan las proporciones y el riesgo.
        </p>
      )}

      <ChartCard
        title="Composición por enfermedad"
        subtitle="Proporción de cada enfermedad en cada archivo. «Cambio interno» es lo que varió su proporción de la 1.ª a la 2.ª mitad dentro de cada archivo; «Mes pico», el mes del calendario con mayor proporción (solo con 12 meses cubiertos)."
      >
        <div className="overflow-x-auto">
          <table className="w-full min-w-160 text-left text-xs">
            <thead>
              <tr className="border-b border-[#EED1D1] uppercase tracking-wide text-[#A24D4D]">
                <th className="py-2 pr-3 font-semibold">Enfermedad</th>
                <th className="py-2 pr-3 text-right font-semibold">A</th>
                <th className="py-2 pr-3 text-right font-semibold">B</th>
                <th className="py-2 pr-3 text-right font-semibold">Cambio</th>
                <th className="py-2 pr-3 text-right font-semibold">Riesgo A → B</th>
                <th className="py-2 pr-3 text-right font-semibold">Cambio interno A / B</th>
                <th className="py-2 text-right font-semibold">Mes pico A / B</th>
              </tr>
            </thead>
            <tbody>
              {c.byDisease.map((d) => (
                <tr key={d.disease} className="border-b border-[#F6E3E3] last:border-0">
                  <td className="py-2 pr-3 text-zinc-800">{diseaseName(d.disease)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{pct(d.shareA)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{pct(d.shareB)}</td>
                  <td className={`py-2 pr-3 text-right tabular-nums ${toneClass(d.deltaShare)}`}>{pp(d.deltaShare)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">
                    {d.riskA === null ? "—" : pct(d.riskA)} → {d.riskB === null ? "—" : pct(d.riskB)}
                  </td>
                  <td className="py-2 pr-3 text-right tabular-nums text-zinc-600">
                    {shift(d.shareShiftA)} / {shift(d.shareShiftB)}
                  </td>
                  <td className="py-2 text-right tabular-nums text-zinc-600">
                    {month(d.peakMonthA)} / {month(d.peakMonthB)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs text-zinc-600">
          Periodos atípicos — A:{" "}
          {c.anomaliesA.length > 0 ? c.anomaliesA.map((a) => `${a.period} (${a.zScore > 0 ? "+" : ""}${a.zScore})`).join(", ") : "ninguno"}; B:{" "}
          {c.anomaliesB.length > 0 ? c.anomaliesB.map((a) => `${a.period} (${a.zScore > 0 ? "+" : ""}${a.zScore})`).join(", ") : "ninguno"}.
        </p>
      </ChartCard>
    </>
  );
}

// ── Contenedor ───────────────────────────────────────────────────────────────

export function ComparisonView({ a, b }: { a: AnalysisDataset; b: AnalysisDataset }) {
  const result = useMemo(() => compareDatasets(a, b), [a, b]);

  if (!result.ok) {
    return (
      <div role="alert" className="rounded-3xl bg-white p-5 text-sm text-red-600 shadow-sm">
        {result.error}
      </div>
    );
  }

  const { comparison } = result;
  const notes = describeComparability(comparison);

  return (
    <div className="space-y-4">
      {notes.length > 0 && (
        <ul className="space-y-2 rounded-3xl bg-amber-50 p-5 text-sm text-amber-800 shadow-sm ring-1 ring-amber-200">
          {notes.map((note) => (
            <li key={note}>⚠️ {note}</li>
          ))}
        </ul>
      )}

      <ExplainPanel
        title="Interpretación de las diferencias con IA"
        description="La IA explica en qué se parecen y en qué difieren A y B a partir de las diferencias ya calculadas (no recibe filas ni los archivos) y separa lo que puede deberse a los filtros o al periodo de lo que sería un cambio real."
        payload={comparison}
        onExplain={() => analysisApi.compare(comparison)}
      />

      {comparison.template === "geographic" && <GeographicComparisonView c={comparison} />}
      {comparison.template === "timeseries" && (
        <TimeSeriesComparisonView c={comparison} summaryA={result.summaryA as TimeSeriesSummary} summaryB={result.summaryB as TimeSeriesSummary} />
      )}
      {comparison.template === "symptoms" && <SymptomsComparisonView c={comparison} />}
      {comparison.template === "quality" && <QualityComparisonView c={comparison} />}
      {comparison.template === "ageprofile" && <AgeProfileComparisonView c={comparison} />}
    </div>
  );
}
