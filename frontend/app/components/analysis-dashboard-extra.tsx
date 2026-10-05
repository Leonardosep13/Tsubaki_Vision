"use client";

import type { AgeProfileSummary, QualitySummary, SymptomsSummary } from "../lib/analysis-summary";
import { ageName, confidenceName, divergingColor, diseaseName, int, pct, pctOrDash } from "../lib/analysis-format";
import {
  ChartCard,
  colorOfAge,
  colorOfDisease,
  Heatmap,
  HBarChart,
  Legend,
  LineChart,
  StackedBars,
  GroupedHBar,
  type HeatCell,
} from "./analysis-charts";
import { Kpi, Notice, SimpleTable } from "./analysis-widgets";

/** Menos revisiones que esto: la tasa de confirmación es poco confiable. */
const FEW_REVIEWS = 30;

// ── Síntomas × enfermedad ────────────────────────────────────────────────────

export function SymptomsDashboard({ summary }: { summary: SymptomsSummary }) {
  const diseases = summary.byDisease.map((d) => d.disease);

  const rows = summary.matrix.map((m) => ({
    label: m.symptom,
    cells: diseases.map<HeatCell>((disease) => {
      const coverage = m.shareByDisease[disease] ?? 0;
      // lift = P(síntoma | enfermedad) / P(síntoma): cuánto más lo reporta esa enfermedad que el conjunto.
      const lift = m.share > 0 ? coverage / m.share : 0;
      return {
        text: coverage > 0 ? `${(coverage * 100).toFixed(0)}%` : "—",
        background: divergingColor(lift),
        title: `${diseaseName(disease)}: ${pct(coverage)} de sus predicciones reportó «${m.symptom}» (lift ×${lift.toFixed(2)}; general ${pct(m.share)})`,
      };
    }),
  }));

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Predicciones" value={int(summary.totals.predictions)} hint="Con o sin síntomas" />
        <Kpi label="Síntomas distintos" value={String(summary.totals.symptoms)} />
        <Kpi label="Enfermedades" value={String(summary.totals.diseases)} />
        <Kpi label="Asociaciones fuertes" value={String(summary.associations.length)} hint="lift ≥ 1.5 y ≥ 30 casos" />
      </div>

      <Notice>
        Los síntomas los elige quien usa la app: reflejan lo que reporta, no un dato clínico verificado. La asociación entre un síntoma y una
        enfermedad no implica causalidad.
      </Notice>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Síntomas más reportados" subtitle="Predicciones que reportaron cada síntoma (proporción sobre todas). El color es la enfermedad que más lo reporta.">
          <HBarChart
            items={summary.matrix.slice(0, 12).map((m) => ({
              label: m.symptom,
              value: m.cases,
              valueLabel: `${int(m.cases)} · ${pct(m.share)}`,
              color: colorOfDisease(m.topDisease),
            }))}
          />
        </ChartCard>

        <ChartCard title="Enfermedades analizadas" subtitle="Predicciones de cada enfermedad (denominador de la matriz).">
          <HBarChart
            items={summary.byDisease.map((d) => ({
              label: diseaseName(d.disease),
              value: d.cases,
              valueLabel: `${int(d.cases)} · ${pct(d.share)}`,
              color: colorOfDisease(d.disease),
            }))}
          />
        </ChartCard>
      </div>

      <ChartCard
        title="Qué síntomas reporta cada enfermedad"
        subtitle="Cada celda es el % de las predicciones de esa enfermedad que reportó el síntoma. El color compara con el conjunto (rojo = lo reporta más de lo habitual, azul = menos)."
      >
        <Heatmap rowHeader="Síntoma" columns={diseases.map(diseaseName)} rows={rows} />
      </ChartCard>

      <ChartCard
        title="Asociaciones más fuertes"
        subtitle="Pares síntoma-enfermedad con lift ≥ 1.5 y al menos 30 casos (máx. 3 por enfermedad). Confianza = % de las predicciones con ese síntoma que son de esa enfermedad; base = % de la enfermedad sin condicionar; lift = confianza / base."
      >
        {summary.associations.length === 0 ? (
          <p className="text-sm text-zinc-500">No se detectaron asociaciones con esos criterios.</p>
        ) : (
          <SimpleTable
            minWidth="min-w-160"
            headers={[
              { label: "Síntoma" },
              { label: "Enfermedad" },
              { label: "Casos", right: true },
              { label: "Confianza", right: true },
              { label: "Base", right: true },
              { label: "Lift", right: true },
            ]}
            rows={summary.associations.map((a) => [
              a.symptom,
              diseaseName(a.disease),
              int(a.cases),
              pct(a.confidence),
              pct(a.baseline),
              <span key="l" className="font-semibold text-[#C8503A]">×{a.lift.toFixed(2)}</span>,
            ])}
          />
        )}
      </ChartCard>
    </>
  );
}

// ── Calidad del modelo ───────────────────────────────────────────────────────

export function QualityDashboard({ summary }: { summary: QualitySummary }) {
  const { totals, periods, trend } = summary;
  const unit = summary.granularity === "week" ? "semana" : "mes";
  const labels = summary.series.map((p) => p.period);
  const partial = summary.series.map((p) => p.partial === true);
  const lowReviews = totals.reviewed < 100 || totals.reviewedShare < 0.03;

  const rateLabel = (rate: number | null, reviewed: number) =>
    rate === null ? "N/D" : `${pct(rate)} · n=${int(reviewed)}${reviewed < FEW_REVIEWS ? " *" : ""}`;

  const calibrationText =
    summary.calibrationMonotonic === null ? "N/D" : summary.calibrationMonotonic ? "Sí sube" : "No sube";

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi
          label="Confirmadas por profesional"
          value={pctOrDash(totals.confirmedRate)}
          hint={`${int(totals.reviewed)} revisadas (${pct(totals.reviewedShare)} de ${int(totals.cases)})`}
        />
        <Kpi
          label="Concordancia CNN – IA"
          value={pctOrDash(totals.cnnAgreement)}
          hint="La clase de la CNN coincide con la enfermedad final (sin Fuera de alcance)"
        />
        <Kpi
          label="La IA descarta la CNN"
          value={pctOrDash(totals.outOfScopeShare)}
          hint="Casos finalizados como Fuera de alcance"
        />
        <Kpi label="¿La confirmación sube con la confianza?" value={calibrationText} hint="Si sube, la confianza de la CNN es informativa" />
      </div>

      {lowReviews && (
        <Notice>
          Hay pocas revisiones profesionales ({int(totals.reviewed)}): las tasas de confirmación son poco confiables. Además las revisiones son
          una minoría sesgada hacia casos graves: la tasa de confirmación <strong>no estima la precisión real</strong> del modelo.
        </Notice>
      )}
      {(periods.firstPeriodPartial || periods.lastPeriodPartial) && (
        <Notice>
          {periods.firstPeriodPartial && periods.lastPeriodPartial ? "El primer y el último periodo están incompletos" : periods.firstPeriodPartial ? "El primer periodo está incompleto" : "El último periodo está incompleto"} (se
          dibujan punteados y se excluyen de la tendencia). Los periodos con menos de 20 revisiones no muestran tasa.
        </Notice>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Confirmación por enfermedad" subtitle="% de predicciones revisadas que el profesional marcó como correctas. n = revisadas; * = menos de 30 (poco confiable).">
          <HBarChart
            max={1}
            items={summary.byDisease.map((d) => ({
              label: diseaseName(d.disease),
              value: d.confirmedRate ?? 0,
              valueLabel: rateLabel(d.confirmedRate, d.reviewed),
              color: colorOfDisease(d.disease),
            }))}
          />
        </ChartCard>

        <ChartCard
          title="Calibración: según la confianza de la CNN"
          subtitle="Por rango de confianza de la CNN: % confirmado por el profesional (coral) y % de concordancia CNN–IA (gris)."
        >
          <GroupedHBar
            max={1}
            items={summary.byConfidence.map((b) => ({
              label: confidenceName(b.bin),
              a: b.cnnAgreement ?? 0,
              b: b.confirmedRate ?? 0,
              aText: pctOrDash(b.cnnAgreement, 0),
              bText: `${pctOrDash(b.confirmedRate, 0)}${b.reviewed < FEW_REVIEWS ? "*" : ""}`,
            }))}
          />
          <Legend
            items={[
              { label: "Concordancia CNN–IA", color: "#C9B3B3" },
              { label: "Confirmada por profesional", color: "#E36B52" },
            ]}
          />
        </ChartCard>
      </div>

      <ChartCard
        title={`Confirmación y concordancia por ${unit}`}
        subtitle={
          trend
            ? `Confirmación: ${pctOrDash(trend.confirmedRateFirstHalf)} (1.ª mitad) → ${pctOrDash(trend.confirmedRateSecondHalf)} (2.ª mitad). Concordancia: ${pctOrDash(trend.cnnAgreementFirstHalf)} → ${pctOrDash(trend.cnnAgreementSecondHalf)}.`
            : "Se necesitan al menos 4 periodos completos para la tendencia."
        }
      >
        <LineChart
          ariaLabel={`Confirmación y concordancia por ${unit}`}
          labels={labels}
          partial={partial}
          yMax={1}
          formatY={(value) => `${Math.round(value * 100)}%`}
          series={[
            { name: "Confirmada por profesional", color: "#E36B52", values: summary.series.map((p) => p.confirmedRate) },
            { name: "Concordancia CNN–IA", color: "#8B5CF6", values: summary.series.map((p) => p.cnnAgreement) },
          ]}
        />
        <Legend
          items={[
            { label: "Confirmada por profesional", color: "#E36B52" },
            { label: "Concordancia CNN–IA", color: "#8B5CF6" },
          ]}
        />
      </ChartCard>

      <ChartCard title="Detalle por enfermedad">
        <SimpleTable
          minWidth="min-w-160"
          headers={[
            { label: "Enfermedad" },
            { label: "Casos", right: true },
            { label: "Revisadas", right: true },
            { label: "Confirmación", right: true },
            { label: "Concordancia", right: true },
          ]}
          rows={summary.byDisease.map((d) => [
            diseaseName(d.disease),
            int(d.cases),
            int(d.reviewed),
            pctOrDash(d.confirmedRate),
            d.cnnAgreement === null ? "—" : pct(d.cnnAgreement),
          ])}
        />
      </ChartCard>
    </>
  );
}

// ── Perfil de edad ───────────────────────────────────────────────────────────

export function AgeProfileDashboard({ summary }: { summary: AgeProfileSummary }) {
  const diseases = summary.byDisease.map((d) => d.disease);
  const overall = new Map(summary.byDisease.map((d) => [d.disease, d.share]));

  const heatRows = summary.byAgeGroup.map((g) => ({
    label: g.ageGroup,
    cells: diseases.map<HeatCell>((disease) => {
      const share = g.diseaseShares[disease] ?? 0;
      const base = overall.get(disease) ?? 0;
      return {
        text: share > 0 ? `${(share * 100).toFixed(0)}%` : "—",
        background: divergingColor(base > 0 ? share / base : 0),
        title: `${diseaseName(disease)} en ${g.ageGroup} años: ${pct(share)} (general: ${pct(base)})`,
      };
    }),
  }));

  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Casos" value={int(summary.totals.cases)} />
        <Kpi label="Riesgo promedio" value={pct(summary.totals.avgDanger)} />
        <Kpi label="Riesgo alto" value={pct(summary.totals.highRiskShare)} hint="Riesgo ≥ 66 %" />
        <Kpi label="Sin edad" value={pct(summary.unknownAge.share)} hint={`${int(summary.unknownAge.cases)} casos fuera de los rangos`} />
      </div>

      {summary.unknownAge.share >= 0.1 && <Notice>{pct(summary.unknownAge.share)} de los casos no tiene edad y no aparece en los rangos.</Notice>}
      <Notice>La edad es la del perfil del usuario al predecir, no necesariamente la del paciente.</Notice>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Riesgo promedio por rango de edad" subtitle="Nivel de riesgo estimado (0–100 %). No es una medición clínica.">
          <HBarChart max={1} items={summary.byAgeGroup.map((g) => ({ label: `${g.ageGroup} años`, value: g.avgDanger, valueLabel: pct(g.avgDanger), color: colorOfAge(g.ageGroup) }))} />
        </ChartCard>

        <ChartCard title="Casos de riesgo alto por rango de edad" subtitle="% de los casos de cada rango con riesgo ≥ 66 %.">
          <HBarChart
            max={1}
            items={summary.byAgeGroup.map((g) => ({ label: `${g.ageGroup} años`, value: g.highRiskShare, valueLabel: pct(g.highRiskShare), color: colorOfAge(g.ageGroup) }))}
          />
        </ChartCard>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCard title="Mezcla de enfermedades por edad" subtitle="La longitud indica los casos de cada rango; los colores, la mezcla de enfermedades.">
          <StackedBars
            rows={summary.byAgeGroup.map((g) => ({
              label: `${g.ageGroup} años`,
              total: g.cases,
              totalLabel: `${int(g.cases)} · ${pct(g.share)}`,
              segments: Object.entries(g.diseaseShares).map(([key, share]) => ({ key, share })),
            }))}
          />
          <Legend items={diseases.map((d) => ({ label: diseaseName(d), color: colorOfDisease(d) }))} />
        </ChartCard>

        <ChartCard title="Proporción de cada enfermedad por edad" subtitle="Cada celda es el % de los casos del rango que son de esa enfermedad. El color compara con la proporción general (rojo = más de lo habitual, azul = menos).">
          <Heatmap rowHeader="Edad" columns={diseases.map(diseaseName)} rows={heatRows} />
        </ChartCard>
      </div>

      <ChartCard title="Distribución de edad por enfermedad" subtitle="La longitud indica los casos de cada enfermedad (con edad); los colores, los rangos de edad.">
        <StackedBars
          colorFor={colorOfAge}
          rows={summary.byDisease.map((d) => ({
            label: diseaseName(d.disease),
            total: d.cases,
            totalLabel: `${int(d.cases)} · rango ${ageName(d.modalAgeGroup)}`,
            segments: d.ageShares.map((a) => ({ key: a.ageGroup, share: a.share })),
          }))}
        />
        <Legend items={summary.byAgeGroup.map((g) => ({ label: `${g.ageGroup} años`, color: colorOfAge(g.ageGroup) }))} />
      </ChartCard>
    </>
  );
}
