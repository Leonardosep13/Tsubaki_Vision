"use client";

import { useMemo, type ReactNode } from "react";
import { analysisApi } from "../api/analysis";
import { ExplainPanel } from "./analysis-explain-panel";
import { AgeProfileDashboard, QualityDashboard, SymptomsDashboard } from "./analysis-dashboard-extra";
import type { AnalysisDataset } from "../lib/analysis-package";
import {
  buildSummary,
  type GeographicSummary,
  type TimeSeriesSummary,
} from "../lib/analysis-summary";
import { formatSkinDisease } from "../../lib/skin-disease";
import {
  ChartCard,
  colorOfDisease,
  Heatmap,
  HBarChart,
  Legend,
  LineChart,
  StackedBars,
  type HeatCell,
} from "./analysis-charts";

const pct = (value: number, digits = 1) => `${(value * 100).toFixed(digits)} %`;
const int = (value: number) => value.toLocaleString("es-MX");
const diseaseName = (disease: string) => (disease === "Otro" ? "Otro (no estándar)" : formatSkinDisease(disease));
const stateName = (state: string) => state || "Sin ubicación";
const zoneName = (zone: string) => (zone ? zone.charAt(0).toUpperCase() + zone.slice(1) : "Sin dato");

const MONTHS = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-3xl bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-[#A24D4D]">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums text-zinc-900">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-zinc-500">{hint}</p>}
    </div>
  );
}

function Notice({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl bg-amber-50 px-4 py-3 text-xs leading-5 text-amber-800 ring-1 ring-amber-200">{children}</p>;
}

// ── Geográfico ───────────────────────────────────────────────────────────────

function GeographicDashboard({ summary }: { summary: GeographicSummary }) {
  const { totals, byDisease, byState, coverage } = summary;

  const diseasesInStates = byDisease.map((d) => d.disease);

  // El color indica cuánto se aparta la proporción del estado de la proporción general de esa enfermedad.
  const heatRows = byState.map((s) => ({
    label: stateName(s.state),
    cells: diseasesInStates.map<HeatCell>((disease) => {
      const share = s.diseaseShares[disease] ?? 0;
      const overall = byDisease.find((d) => d.disease === disease)?.share ?? 0;
      const delta = overall > 0 ? Math.max(-1, Math.min(1, (share / overall - 1) / 0.5)) : 0;
      return {
        text: share > 0 ? `${(share * 100).toFixed(0)}%` : "—",
        background:
          delta >= 0 ? `rgba(227, 107, 82, ${(0.05 + 0.75 * delta).toFixed(2)})` : `rgba(59, 130, 246, ${(0.05 + 0.6 * -delta).toFixed(2)})`,
        title: `${diseaseName(disease)} en ${stateName(s.state)}: ${pct(share)} (general: ${pct(overall)})`,
      };
    }),
  }));

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Casos" value={int(totals.cases)} hint={`${int(totals.rows)} combinaciones ubicación-enfermedad`} />
        <Kpi label="Cobertura" value={`${coverage.states} estados`} hint={`${coverage.cities} ciudades`} />
        <Kpi label="Riesgo promedio" value={pct(totals.avgDanger)} hint={`Máximo ${pct(totals.maxDanger)}`} />
        <Kpi
          label="Revisión profesional"
          value={totals.confirmedRate === null ? "Sin revisiones" : pct(totals.confirmedRate)}
          hint={`${int(totals.reviewed)} revisadas · ${int(totals.confirmed)} confirmadas`}
        />
      </div>

      {coverage.smallCellsShare >= 0.2 && (
        <Notice>
          {pct(coverage.smallCellsShare, 0)} de las filas tienen menos de 5 casos: conclusiones sobre esas combinaciones son poco confiables.
          Usa «Mín. casos por fila» al exportar para excluirlas.
        </Notice>
      )}
      {summary.unlocated.cases > 0 && (
        <Notice>{int(summary.unlocated.cases)} casos ({pct(summary.unlocated.share)}) no tienen una ubicación válida y no aparecen en las gráficas por estado.</Notice>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Casos por enfermedad" subtitle="Número de casos y proporción sobre el total.">
          <HBarChart
            items={byDisease.map((d) => ({
              label: diseaseName(d.disease),
              value: d.cases,
              valueLabel: `${int(d.cases)} · ${pct(d.share)}`,
              color: colorOfDisease(d.disease),
            }))}
          />
        </ChartCard>

        <ChartCard title="Riesgo promedio por enfermedad" subtitle="Nivel de riesgo estimado (0–100 %), ponderado por casos. No es una medición clínica.">
          <HBarChart
            max={1}
            items={[...byDisease]
              .sort((a, b) => b.avgDanger - a.avgDanger)
              .map((d) => ({ label: diseaseName(d.disease), value: d.avgDanger, valueLabel: pct(d.avgDanger), color: colorOfDisease(d.disease) }))}
          />
        </ChartCard>
      </div>

      {byState.length > 0 && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ChartCard
            title="Estados con más casos"
            subtitle={`Los ${byState.length} primeros. La longitud indica los casos; los colores, la mezcla de enfermedades.${
              summary.otherStates.count > 0 ? ` Otros ${summary.otherStates.count} estados suman ${pct(summary.otherStates.share)}.` : ""
            }`}
          >
            <StackedBars
              rows={byState.map((s) => ({
                label: stateName(s.state),
                total: s.cases,
                totalLabel: `${int(s.cases)} · ${pct(s.share)}`,
                segments: Object.entries(s.diseaseShares).map(([key, share]) => ({ key, share })),
              }))}
            />
            <Legend items={diseasesInStates.map((disease) => ({ label: diseaseName(disease), color: colorOfDisease(disease) }))} />
          </ChartCard>

          <ChartCard title="Mezcla de enfermedades por estado" subtitle="Proporción de cada enfermedad dentro de cada estado. El color compara con la proporción general: rojo = más de lo habitual, azul = menos.">
            <Heatmap rowHeader="Estado" columns={diseasesInStates.map(diseaseName)} rows={heatRows} />
          </ChartCard>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Posibles focos por ciudad"
          subtitle="Enfermedades que pesan al menos 1.5 veces más en una ciudad que en el conjunto (mín. 30 casos en la ciudad y 10 de la enfermedad)."
        >
          {summary.hotspots.length === 0 ? (
            <p className="text-sm text-zinc-500">No se detectaron focos con esos criterios.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-96 text-left text-xs">
                <thead>
                  <tr className="border-b border-[#EED1D1] uppercase tracking-wide text-[#A24D4D]">
                    <th className="py-2 pr-3 font-semibold">Ciudad</th>
                    <th className="py-2 pr-3 font-semibold">Enfermedad</th>
                    <th className="py-2 pr-3 text-right font-semibold">Casos</th>
                    <th className="py-2 pr-3 text-right font-semibold">En la ciudad</th>
                    <th className="py-2 text-right font-semibold">General</th>
                    <th className="py-2 pl-3 text-right font-semibold">Veces</th>
                  </tr>
                </thead>
                <tbody>
                  {summary.hotspots.map((h) => (
                    <tr key={`${h.state}-${h.city}-${h.disease}`} className="border-b border-[#F6E3E3] last:border-0">
                      <td className="py-2 pr-3 text-zinc-800">
                        {h.city} <span className="text-zinc-400">· {h.state}</span>
                      </td>
                      <td className="py-2 pr-3 text-zinc-700">{diseaseName(h.disease)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{int(h.cases)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{pct(h.shareInCity)}</td>
                      <td className="py-2 text-right tabular-nums">{pct(h.overallShare)}</td>
                      <td className="py-2 pl-3 text-right font-semibold tabular-nums text-[#C8503A]">×{h.lift.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </ChartCard>

        <ChartCard title="Casos por zona del cuerpo">
          <HBarChart items={summary.byZone.map((z) => ({ label: zoneName(z.zone), value: z.cases, valueLabel: `${int(z.cases)} · ${pct(z.share)}` }))} />
        </ChartCard>
      </div>
    </>
  );
}

// ── Series temporales ────────────────────────────────────────────────────────

function TimeSeriesDashboard({ summary }: { summary: TimeSeriesSummary }) {
  const { series, periods, trend, totals } = summary;
  const unit = summary.granularity === "week" ? "semana" : "mes";

  const labels = series.map((point) => point.period);
  const partial = series.map((point) => point.partial === true);
  const hasPartial = partial.some(Boolean);

  const topDiseases = summary.diseaseSeries;

  const seasonalityRows = summary.seasonality?.byDisease.map((entry) => ({
    label: diseaseName(entry.disease),
    cells: entry.shareIndexByMonth.map<HeatCell>((index) => {
      if (index === null) return { text: "—", background: "#F5F5F5" };
      const delta = Math.min(Math.abs(index - 1) / 0.4, 1);
      return {
        text: index.toFixed(2),
        background: index >= 1 ? `rgba(227, 107, 82, ${(0.08 + 0.75 * delta).toFixed(2)})` : `rgba(59, 130, 246, ${(0.08 + 0.6 * delta).toFixed(2)})`,
        title: `${diseaseName(entry.disease)}: ${index.toFixed(2)} veces su proporción media`,
      };
    }),
  }));

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Casos" value={int(totals.cases)} hint={`${periods.count} ${unit === "mes" ? "meses" : "semanas"} (${periods.first} → ${periods.last})`} />
        <Kpi
          label={`2.ª mitad vs 1.ª mitad`}
          value={trend?.changePct == null ? "N/D" : `${trend.changePct >= 0 ? "+" : ""}${(trend.changePct * 100).toFixed(0)} %`}
          hint={trend ? `${trend.firstHalfAvgCases} → ${trend.secondHalfAvgCases} casos por ${unit}` : "Se necesitan al menos 4 periodos completos"}
        />
        <Kpi label="Pico" value={trend ? int(trend.peak.cases) : "N/D"} hint={trend ? trend.peak.period : undefined} />
        <Kpi label="Riesgo promedio" value={pct(totals.avgDanger)} hint={`Máximo ${pct(totals.maxDanger)}`} />
      </div>

      {(periods.firstPeriodPartial || periods.lastPeriodPartial) && (
        <Notice>
          {periods.firstPeriodPartial && periods.lastPeriodPartial
            ? "El primer y el último periodo están incompletos"
            : periods.firstPeriodPartial
              ? "El primer periodo está incompleto"
              : "El último periodo está incompleto"}{" "}
          (recortados por los filtros de fecha o por la fecha de generación). Se dibujan punteados y se excluyen de tendencias, picos y
          anomalías: su valor bajo no es una caída real.
        </Notice>
      )}
      {periods.truncated && <Notice>La serie es larga: solo se muestran y envían los últimos 120 periodos.</Notice>}

      <ChartCard title={`Casos por ${unit}`} subtitle={hasPartial ? "Los tramos punteados corresponden a periodos incompletos." : undefined}>
        <LineChart
          ariaLabel={`Casos por ${unit}`}
          labels={labels}
          partial={partial}
          series={[{ name: "Casos", color: "#E36B52", values: series.map((point) => point.cases) }]}
          formatY={(value) => int(Math.round(value))}
        />
      </ChartCard>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title={`Casos por ${unit} y enfermedad`} subtitle={`Las ${topDiseases.length} enfermedades con más casos.`}>
          <LineChart
            ariaLabel={`Casos por ${unit} y enfermedad`}
            labels={labels}
            partial={partial}
            series={topDiseases.map((entry) => ({ name: diseaseName(entry.disease), color: colorOfDisease(entry.disease), values: entry.cases }))}
            formatY={(value) => int(Math.round(value))}
          />
          <Legend items={topDiseases.map((entry) => ({ label: diseaseName(entry.disease), color: colorOfDisease(entry.disease) }))} />
        </ChartCard>

        <ChartCard title="Nivel de riesgo" subtitle="Promedio ponderado y máximo por periodo (0–100 %). Estimación, no medición clínica.">
          <LineChart
            ariaLabel="Nivel de riesgo por periodo"
            labels={labels}
            partial={partial}
            yMax={1}
            formatY={(value) => `${Math.round(value * 100)}%`}
            series={[
              { name: "Promedio", color: "#E36B52", values: series.map((point) => point.avgDanger) },
              { name: "Máximo", color: "#8B5CF6", values: series.map((point) => point.maxDanger) },
            ]}
          />
          <Legend
            items={[
              { label: "Promedio", color: "#E36B52" },
              { label: "Máximo", color: "#8B5CF6" },
            ]}
          />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard
          title="Estacionalidad de la proporción"
          subtitle="Proporción de cada enfermedad por mes del calendario respecto a su proporción media (1.00 = promedio; rojo = más, azul = menos). Se calcula sobre proporciones para no confundirla con el crecimiento del uso."
        >
          {seasonalityRows ? (
            <Heatmap rowHeader="Enfermedad" columns={MONTHS} rows={seasonalityRows} />
          ) : (
            <p className="text-sm text-zinc-500">
              Se necesitan periodos completos que cubran los 12 meses del calendario y más de una enfermedad.
            </p>
          )}
        </ChartCard>

        <ChartCard title="Composición y anomalías">
          <div className="overflow-x-auto">
            <table className="w-full min-w-80 text-left text-xs">
              <thead>
                <tr className="border-b border-[#EED1D1] uppercase tracking-wide text-[#A24D4D]">
                  <th className="py-2 pr-3 font-semibold">Enfermedad</th>
                  <th className="py-2 pr-3 text-right font-semibold">Proporción</th>
                  <th className="py-2 pr-3 text-right font-semibold">1.ª mitad</th>
                  <th className="py-2 pr-3 text-right font-semibold">2.ª mitad</th>
                  <th className="py-2 text-right font-semibold">Pico</th>
                </tr>
              </thead>
              <tbody>
                {summary.byDisease.map((d) => (
                  <tr key={d.disease} className="border-b border-[#F6E3E3] last:border-0">
                    <td className="py-2 pr-3 text-zinc-800">
                      <span className="mr-2 inline-block size-2 rounded-full" style={{ backgroundColor: colorOfDisease(d.disease) }} />
                      {diseaseName(d.disease)}
                    </td>
                    <td className="py-2 pr-3 text-right tabular-nums">{pct(d.share)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{d.firstHalfShare === null ? "—" : pct(d.firstHalfShare)}</td>
                    <td className="py-2 pr-3 text-right tabular-nums">{d.secondHalfShare === null ? "—" : pct(d.secondHalfShare)}</td>
                    <td className="py-2 text-right tabular-nums text-zinc-600">{d.peakPeriod ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs text-zinc-600">
            {trend && trend.anomalies.length > 0
              ? `Periodos atípicos (≥ 2 desviaciones estándar): ${trend.anomalies
                  .map((a) => `${a.period} (${int(a.cases)} casos, ${a.zScore > 0 ? "+" : ""}${a.zScore})`)
                  .join(", ")}.`
              : "No se detectaron periodos atípicos."}
          </p>
        </ChartCard>
      </div>
    </>
  );
}

// ── Contenedor ───────────────────────────────────────────────────────────────

export function AnalysisDashboard({ dataset }: { dataset: AnalysisDataset }) {
  const summary = useMemo(() => buildSummary(dataset), [dataset]);

  if (dataset.rowCount === 0) return null;

  return (
    <div className="space-y-4">
      <ExplainPanel
        title="Interpretación con IA"
        description="La IA explica los patrones de estas gráficas a partir de un resumen con las mismas cifras. No recibe filas ni el archivo, solo estos agregados."
        payload={summary}
        onExplain={() => analysisApi.explain(summary)}
      />
      {summary.template === "geographic" && <GeographicDashboard summary={summary} />}
      {summary.template === "timeseries" && <TimeSeriesDashboard summary={summary} />}
      {summary.template === "symptoms" && <SymptomsDashboard summary={summary} />}
      {summary.template === "quality" && <QualityDashboard summary={summary} />}
      {summary.template === "ageprofile" && <AgeProfileDashboard summary={summary} />}
    </div>
  );
}
