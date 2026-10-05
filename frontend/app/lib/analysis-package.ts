import { unzipSync } from "fflate";
import type {
  AgeProfileRow,
  DataTemplate,
  GeographicRow,
  QualityRow,
  SymptomRow,
  TimeSeriesRow,
} from "../api/prediction-data";

/**
 * Lectura y validación, 100 % en el navegador, de los archivos exportados desde "Consulta de predicciones":
 * un .zip (datos.csv + metadata.json) o un .csv suelto. El formato lo define el backend
 * (ExportMetadataDto, PredictionDataService): al cambiar columnas o metadata, actualizar ambos lados.
 */

export const SUPPORTED_SCHEMA_VERSION = 1;
export const METADATA_KIND = "tsubaki-prediction-data";
/** Tamaño máximo del archivo cargado. */
export const MAX_FILE_BYTES = 60 * 1024 * 1024;
/** Tamaño máximo descomprimido por entrada del .zip (protege la memoria del navegador). */
const MAX_ENTRY_BYTES = 120 * 1024 * 1024;
/** Igual que PredictionDataService.MaxExportRows. */
export const MAX_ROWS = 500_000;
const PREVIEW_ROWS = 10;

export const TEMPLATE_LABELS: Record<DataTemplate, string> = {
  geographic: "Geográfico",
  timeseries: "Series temporales",
  symptoms: "Síntomas × enfermedad",
  quality: "Calidad del modelo",
  ageprofile: "Perfil de edad",
};

const TEMPLATE_COLUMNS: Record<DataTemplate, readonly string[]> = {
  geographic: ["state", "city", "zone", "skin_disease", "cases", "reviewed", "confirmed", "avg_danger", "max_danger"],
  timeseries: ["period_start", "state", "skin_disease", "cases", "reviewed", "confirmed", "avg_danger", "max_danger", "p95_danger"],
  symptoms: ["symptom", "skin_disease", "cases", "symptom_cases", "disease_cases", "total_cases"],
  quality: ["period_start", "skin_disease", "confidence_bin", "cases", "with_cnn", "cnn_agrees", "reviewed", "confirmed"],
  ageprofile: ["age_group", "skin_disease", "cases", "avg_danger", "high_risk_cases", "reviewed", "confirmed"],
};

const AGE_GROUPS = new Set(["0-17", "18-29", "30-44", "45-59", "60+"]);
/** Igual que PredictionDataRepository.BuildQualitySql: rangos de confianza de la CNN en %. */
const CONFIDENCE_BINS = new Set(["0-49", "50-69", "70-89", "90-100", "N/D"]);

export type PackageFilters = {
  dateFrom: string | null;
  dateTo: string | null;
  state: string | null;
  city: string | null;
  zone: string | null;
  skinDisease: string | null;
  review: string | null;
  minCases: number | null;
  granularity: string | null;
};

export type PackageMetadata = {
  schemaVersion: number;
  template: DataTemplate;
  generatedAtUtc: string;
  rowCount: number;
  /** "testing" = datos sintéticos de las tablas TESTING_. */
  dataSource: "real" | "testing";
  csvFile: string;
  columns: string[];
  filters: PackageFilters;
};

type DatasetBase = {
  fileName: string;
  fileBytes: number;
  format: "zip" | "csv";
  /** null cuando se cargó un .csv suelto: se desconocen los filtros usados. */
  metadata: PackageMetadata | null;
  columns: string[];
  /** Primeras filas tal como vienen en el archivo, para mostrar una vista previa. */
  preview: string[][];
  rowCount: number;
  warnings: string[];
};

export type AnalysisDataset = DatasetBase &
  (
    | { template: "geographic"; rows: GeographicRow[] }
    | { template: "timeseries"; rows: TimeSeriesRow[] }
    | { template: "symptoms"; rows: SymptomRow[] }
    | { template: "quality"; rows: QualityRow[] }
    | { template: "ageprofile"; rows: AgeProfileRow[] }
  );

/** Error con un mensaje listo para mostrar al usuario. */
export class PackageError extends Error {}

// ── Utilidades de parseo ─────────────────────────────────────────────────────

/**
 * Lector CSV (RFC 4180) que entrega cada registro por callback, sin acumular todas las filas como
 * texto: con cientos de miles de filas evita duplicar la memoria.
 */
function parseCsv(text: string, onRecord: (cells: string[], line: number) => void) {
  const length = text.length;
  let i = 0;
  let line = 1;
  let cells: string[] = [];

  while (i < length) {
    let cell = "";

    if (text[i] === '"') {
      i++;
      for (;;) {
        if (i >= length) throw new PackageError(`Comillas sin cerrar cerca de la línea ${line}.`);
        const ch = text[i];
        if (ch === '"') {
          if (text[i + 1] === '"') {
            cell += '"';
            i += 2;
            continue;
          }
          i++;
          break;
        }
        if (ch === "\n") line++;
        cell += ch;
        i++;
      }
    } else {
      const start = i;
      while (i < length && text[i] !== "," && text[i] !== "\n" && text[i] !== "\r") i++;
      cell = text.slice(start, i);
    }

    cells.push(cell);

    const next = text[i];
    if (next === ",") {
      i++;
      if (i >= length) cells.push("");
    } else if (next === "\r" || next === "\n" || next === undefined) {
      if (next === "\r") i++;
      if (text[i] === "\n") i++;
      // Una línea vacía no es un registro.
      if (!(cells.length === 1 && cells[0] === "")) onRecord(cells, line);
      cells = [];
      line++;
    } else {
      throw new PackageError(`Formato CSV inválido en la línea ${line}.`);
    }
  }

  // Coma final al terminar el archivo sin salto de línea.
  if (cells.length > 0) onRecord(cells, line);
}

function fail(line: number, column: string, problem: string): never {
  throw new PackageError(`Línea ${line}, columna "${column}": ${problem}.`);
}

function toInt(value: string, line: number, column: string): number {
  if (!/^-?\d+$/.test(value)) fail(line, column, `se esperaba un entero y llegó "${value.slice(0, 30)}"`);
  return Number(value);
}

function toNumber(value: string, line: number, column: string): number {
  const parsed = Number(value);
  if (value === "" || !Number.isFinite(parsed)) fail(line, column, `se esperaba un número y llegó "${value.slice(0, 30)}"`);
  return parsed;
}

function toFraction(value: string, line: number, column: string): number {
  const parsed = toNumber(value, line, column);
  if (parsed < 0 || parsed > 1) fail(line, column, `debe estar entre 0 y 1 y llegó ${parsed}`);
  return parsed;
}

function toCount(value: string, line: number, column: string): number {
  const parsed = toInt(value, line, column);
  if (parsed < 0) fail(line, column, "no puede ser negativo");
  return parsed;
}

function required(value: string, line: number, column: string): string {
  if (value === "") fail(line, column, "no puede estar vacío");
  return value;
}

// ── Conversión por plantilla ─────────────────────────────────────────────────

function geographicRow(c: string[], line: number): GeographicRow {
  return {
    state: c[0],
    city: c[1],
    zone: c[2],
    skinDisease: required(c[3], line, "skin_disease"),
    cases: toCount(c[4], line, "cases"),
    reviewed: toCount(c[5], line, "reviewed"),
    confirmed: toCount(c[6], line, "confirmed"),
    avgDanger: toFraction(c[7], line, "avg_danger"),
    maxDanger: toFraction(c[8], line, "max_danger"),
  };
}

function timeSeriesRow(c: string[], line: number): TimeSeriesRow {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c[0])) fail(line, "period_start", `se esperaba una fecha AAAA-MM-DD y llegó "${c[0].slice(0, 30)}"`);
  return {
    periodStart: c[0],
    state: c[1],
    skinDisease: required(c[2], line, "skin_disease"),
    cases: toCount(c[3], line, "cases"),
    reviewed: toCount(c[4], line, "reviewed"),
    confirmed: toCount(c[5], line, "confirmed"),
    avgDanger: toFraction(c[6], line, "avg_danger"),
    maxDanger: toFraction(c[7], line, "max_danger"),
    p95Danger: toFraction(c[8], line, "p95_danger"),
  };
}

/** Un conteo no puede superar a otro que lo contiene (p. ej. confirmados <= revisados): detecta archivos editados. */
function atMost(value: number, limit: number, line: number, column: string, limitName: string) {
  if (value > limit) fail(line, column, `no puede ser mayor que ${limitName} (${value} > ${limit})`);
}

function symptomRow(c: string[], line: number): SymptomRow {
  const cases = toCount(c[2], line, "cases");
  const symptomCases = toCount(c[3], line, "symptom_cases");
  const diseaseCases = toCount(c[4], line, "disease_cases");
  const totalCases = toCount(c[5], line, "total_cases");
  atMost(cases, symptomCases, line, "cases", "symptom_cases");
  atMost(cases, diseaseCases, line, "cases", "disease_cases");
  atMost(diseaseCases, totalCases, line, "disease_cases", "total_cases");
  atMost(symptomCases, totalCases, line, "symptom_cases", "total_cases");
  return { symptom: required(c[0], line, "symptom"), skinDisease: required(c[1], line, "skin_disease"), cases, symptomCases, diseaseCases, totalCases };
}

function qualityRow(c: string[], line: number): QualityRow {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c[0])) fail(line, "period_start", `se esperaba una fecha AAAA-MM-DD y llegó "${c[0].slice(0, 30)}"`);
  if (!CONFIDENCE_BINS.has(c[2])) fail(line, "confidence_bin", `rango de confianza desconocido "${c[2].slice(0, 30)}"`);
  const cases = toCount(c[3], line, "cases");
  const withCnn = toCount(c[4], line, "with_cnn");
  const cnnAgrees = toCount(c[5], line, "cnn_agrees");
  const reviewed = toCount(c[6], line, "reviewed");
  const confirmed = toCount(c[7], line, "confirmed");
  atMost(withCnn, cases, line, "with_cnn", "cases");
  atMost(cnnAgrees, withCnn, line, "cnn_agrees", "with_cnn");
  atMost(reviewed, cases, line, "reviewed", "cases");
  atMost(confirmed, reviewed, line, "confirmed", "reviewed");
  return { periodStart: c[0], skinDisease: required(c[1], line, "skin_disease"), confidenceBin: c[2], cases, withCnn, cnnAgrees, reviewed, confirmed };
}

function ageProfileRow(c: string[], line: number): AgeProfileRow {
  if (c[0] !== "N/D" && !AGE_GROUPS.has(c[0])) fail(line, "age_group", `rango de edad desconocido "${c[0].slice(0, 30)}"`);
  const cases = toCount(c[2], line, "cases");
  const highRiskCases = toCount(c[4], line, "high_risk_cases");
  const reviewed = toCount(c[5], line, "reviewed");
  const confirmed = toCount(c[6], line, "confirmed");
  atMost(highRiskCases, cases, line, "high_risk_cases", "cases");
  atMost(reviewed, cases, line, "reviewed", "cases");
  atMost(confirmed, reviewed, line, "confirmed", "reviewed");
  return { ageGroup: c[0], skinDisease: required(c[1], line, "skin_disease"), cases, avgDanger: toFraction(c[3], line, "avg_danger"), highRiskCases, reviewed, confirmed };
}

// ── Metadata ─────────────────────────────────────────────────────────────────

const TEMPLATES = Object.keys(TEMPLATE_COLUMNS) as DataTemplate[];

function isTemplate(value: unknown): value is DataTemplate {
  return typeof value === "string" && (TEMPLATES as string[]).includes(value);
}

function optionalString(value: unknown): string | null {
  return typeof value === "string" && value !== "" ? value : null;
}

function parseMetadata(raw: unknown): PackageMetadata {
  if (typeof raw !== "object" || raw === null) throw new PackageError("metadata.json no es un objeto JSON válido.");
  const m = raw as Record<string, unknown>;

  if (m.kind !== METADATA_KIND) throw new PackageError("metadata.json no corresponde a un paquete de Tsubaki Vision.");
  if (typeof m.schemaVersion !== "number" || m.schemaVersion > SUPPORTED_SCHEMA_VERSION) {
    throw new PackageError("El paquete se generó con una versión más nueva del sistema; actualiza la aplicación.");
  }
  if (!isTemplate(m.template)) throw new PackageError("metadata.json indica una plantilla desconocida.");
  if (typeof m.rowCount !== "number" || !Number.isInteger(m.rowCount) || m.rowCount < 0) {
    throw new PackageError("metadata.json tiene un número de filas inválido.");
  }
  if (typeof m.csvFile !== "string" || !/^[\w.-]+\.csv$/.test(m.csvFile)) {
    throw new PackageError("metadata.json indica un nombre de CSV inválido.");
  }
  if (typeof m.generatedAtUtc !== "string" || Number.isNaN(Date.parse(m.generatedAtUtc))) {
    throw new PackageError("metadata.json tiene una fecha de generación inválida.");
  }

  const filters = (typeof m.filters === "object" && m.filters !== null ? m.filters : {}) as Record<string, unknown>;

  return {
    schemaVersion: m.schemaVersion,
    template: m.template,
    generatedAtUtc: m.generatedAtUtc,
    rowCount: m.rowCount,
    dataSource: m.dataSource === "testing" ? "testing" : "real",
    csvFile: m.csvFile,
    columns: Array.isArray(m.columns) ? m.columns.map(String) : [],
    filters: {
      dateFrom: optionalString(filters.dateFrom),
      dateTo: optionalString(filters.dateTo),
      state: optionalString(filters.state),
      city: optionalString(filters.city),
      zone: optionalString(filters.zone),
      skinDisease: optionalString(filters.skinDisease),
      review: optionalString(filters.review),
      minCases: typeof filters.minCases === "number" ? filters.minCases : null,
      granularity: optionalString(filters.granularity),
    },
  };
}

// ── CSV → dataset ────────────────────────────────────────────────────────────

function detectTemplate(header: string[]): DataTemplate | null {
  return TEMPLATES.find((t) => TEMPLATE_COLUMNS[t].join(",") === header.join(",")) ?? null;
}

function parseDataset(
  csvText: string,
  expected: DataTemplate | null,
): { template: DataTemplate; rows: unknown[]; columns: string[]; preview: string[][] } {
  let template = expected;
  let columns: string[] = [];
  let width = 0;
  let convert: ((cells: string[], line: number) => unknown) | null = null;
  const rows: unknown[] = [];
  const preview: string[][] = [];

  parseCsv(csvText, (cells, line) => {
    if (convert === null) {
      // Primer registro: encabezado.
      const detected = detectTemplate(cells);
      if (expected !== null && detected !== expected) {
        throw new PackageError(
          `El CSV no tiene las columnas esperadas para "${TEMPLATE_LABELS[expected]}": ${TEMPLATE_COLUMNS[expected].join(", ")}.`,
        );
      }
      if (detected === null) {
        throw new PackageError(
          "El archivo no tiene el formato de ninguna plantilla de Tsubaki Vision. Usa un archivo exportado desde Consulta de predicciones.",
        );
      }
      template = detected;
      columns = cells;
      width = cells.length;
      convert = {
        geographic: geographicRow,
        timeseries: timeSeriesRow,
        symptoms: symptomRow,
        quality: qualityRow,
        ageprofile: ageProfileRow,
      }[detected];
      return;
    }

    if (cells.length !== width) {
      throw new PackageError(`Línea ${line}: se esperaban ${width} columnas y hay ${cells.length}.`);
    }
    if (rows.length >= MAX_ROWS) {
      throw new PackageError(`El archivo supera el máximo de ${MAX_ROWS.toLocaleString("es-MX")} filas.`);
    }

    rows.push(convert(cells, line));
    if (preview.length < PREVIEW_ROWS) preview.push(cells);
  });

  if (template === null || convert === null) throw new PackageError("El archivo CSV está vacío.");
  return { template, rows, columns, preview };
}

// ── API pública ──────────────────────────────────────────────────────────────

const decoder = new TextDecoder("utf-8");

export function describeBytes(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

/** Lee un archivo exportado (.zip con metadata o .csv suelto) y devuelve los datos ya validados. */
export async function loadAnalysisFile(file: File): Promise<AnalysisDataset> {
  if (file.size === 0) throw new PackageError("El archivo está vacío.");
  if (file.size > MAX_FILE_BYTES) {
    throw new PackageError(`El archivo pesa ${describeBytes(file.size)} y el máximo es ${describeBytes(MAX_FILE_BYTES)}.`);
  }

  const bytes = new Uint8Array(await file.arrayBuffer());
  const isZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK"

  let metadata: PackageMetadata | null = null;
  let csvBytes: Uint8Array;

  if (isZip) {
    let entries: Record<string, Uint8Array>;
    try {
      entries = unzipSync(bytes, {
        filter: (entry) => entry.originalSize <= MAX_ENTRY_BYTES && (entry.name === "metadata.json" || entry.name.endsWith(".csv")),
      });
    } catch {
      throw new PackageError("No se pudo leer el .zip: está dañado o no es un paquete válido.");
    }

    const metadataBytes = entries["metadata.json"];
    if (!metadataBytes) throw new PackageError("El .zip no contiene metadata.json.");

    let rawMetadata: unknown;
    try {
      rawMetadata = JSON.parse(decoder.decode(metadataBytes));
    } catch {
      throw new PackageError("metadata.json no es un JSON válido.");
    }
    metadata = parseMetadata(rawMetadata);

    const csvEntry = entries[metadata.csvFile];
    if (!csvEntry) throw new PackageError(`El .zip no contiene el archivo ${metadata.csvFile}.`);
    csvBytes = csvEntry;
  } else {
    csvBytes = bytes;
  }

  const parsed = parseDataset(decoder.decode(csvBytes), metadata?.template ?? null);

  const warnings: string[] = [];
  if (metadata === null) {
    warnings.push("Es un CSV sin metadatos: no se conocen los filtros usados. Para compararlo con otros análisis conviene descargar el paquete .zip.");
  } else if (metadata.rowCount !== parsed.rows.length) {
    warnings.push(
      `El paquete indica ${metadata.rowCount.toLocaleString("es-MX")} filas pero el CSV trae ${parsed.rows.length.toLocaleString("es-MX")}: el archivo pudo haberse modificado.`,
    );
  }
  if (metadata?.dataSource === "testing") {
    warnings.push("Estos datos son de PRUEBA (tablas TESTING_): no representan predicciones reales.");
  }
  if (parsed.rows.length === 0) warnings.push("El archivo no contiene filas de datos.");

  return {
    fileName: file.name,
    fileBytes: file.size,
    format: isZip ? "zip" : "csv",
    metadata,
    columns: parsed.columns,
    preview: parsed.preview,
    rowCount: parsed.rows.length,
    warnings,
    template: parsed.template,
    rows: parsed.rows,
  } as AnalysisDataset;
}
