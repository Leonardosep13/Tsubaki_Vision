"use client";

import { useState } from "react";
import type { AnalysisDataset } from "../lib/analysis-package";
import { DatasetInfo } from "./analysis-dataset-info";
import { ComparisonView } from "./analysis-comparison";
import { AnalysisUpload } from "./analysis-upload";

/** Dos zonas de carga (A = base, B = comparación) y, cuando ambas están listas, la comparación. */
export function AnalysisComparisonSection({ initialA }: { initialA: AnalysisDataset | null }) {
  const [a, setA] = useState<AnalysisDataset | null>(initialA);
  const [b, setB] = useState<AnalysisDataset | null>(null);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        {a ? (
          <DatasetInfo dataset={a} tag="A" resetLabel="Cambiar A" onReset={() => setA(null)} />
        ) : (
          <AnalysisUpload inputId="analysis-file-a" title="Análisis A (base): selecciona o arrastra un .zip" onLoaded={setA} />
        )}
        {b ? (
          <DatasetInfo dataset={b} tag="B" resetLabel="Cambiar B" onReset={() => setB(null)} />
        ) : (
          <AnalysisUpload inputId="analysis-file-b" title="Análisis B (comparación): selecciona o arrastra un .zip" onLoaded={setB} />
        )}
      </div>

      {a && b ? (
        <ComparisonView a={a} b={b} />
      ) : (
        <p className="px-1 text-xs text-zinc-500">
          Carga dos paquetes de la misma plantilla (geográfico con geográfico, o series temporales con series temporales). Para comparar
          bien, conviene que difieran en una sola cosa (por ejemplo, el periodo o el estado).
        </p>
      )}
    </div>
  );
}
