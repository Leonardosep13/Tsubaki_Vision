using System.Text.Json.Serialization;

namespace backend.Models.Dtos.PredictionDataDtos
{
    /// <summary>
    /// Contenido de metadata.json dentro del paquete .zip de exportacion. Es un contrato con el
    /// frontend (frontend/lib/analysis-package.ts): al cambiarlo, sube SchemaVersion.
    /// </summary>
    public class ExportMetadataDto
    {
        public const int CurrentSchemaVersion = 1;
        public const string Kind = "tsubaki-prediction-data";

        [JsonPropertyName("kind")]
        public string KindName { get; set; } = Kind;
        public int SchemaVersion { get; set; } = CurrentSchemaVersion;
        public string Template { get; set; } = string.Empty;
        public DateTime GeneratedAtUtc { get; set; }
        public int RowCount { get; set; }
        /// <summary>"real" o "testing" (datos de las tablas TESTING_).</summary>
        public string DataSource { get; set; } = "real";
        public string CsvFile { get; set; } = string.Empty;
        public IReadOnlyList<string> Columns { get; set; } = Array.Empty<string>();
        public ExportFiltersDto Filters { get; set; } = new();
    }

    public class ExportFiltersDto
    {
        public string? DateFrom { get; set; }
        public string? DateTo { get; set; }
        public string? State { get; set; }
        public string? City { get; set; }
        public string? Zone { get; set; }
        public string? SkinDisease { get; set; }
        public string? Review { get; set; }
        public int? MinCases { get; set; }
        public string? Granularity { get; set; }
    }
}
