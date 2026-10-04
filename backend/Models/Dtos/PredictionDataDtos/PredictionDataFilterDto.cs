namespace backend.Models.Dtos.PredictionDataDtos
{
    /// <summary>
    /// Filtros y paginación para GET /api/admin/prediction-data/{template}.
    /// Todos los filtros de texto son coincidencias exactas contra valores canónicos.
    /// </summary>
    public class PredictionDataFilterDto
    {
        public const int MaxPageSize = 100;
        public const int MaxTextLength = 100;

        public DateTime? DateFrom { get; set; }
        public DateTime? DateTo { get; set; }
        public string? State { get; set; }
        public string? City { get; set; }
        public string? Zone { get; set; }
        public string? SkinDisease { get; set; }
        /// <summary>reviewed | unreviewed | confirmed | refuted</summary>
        public string? Review { get; set; }
        /// <summary>Solo plantillas agregadas: minimo de predicciones por fila (evita celdas con un solo caso).</summary>
        public int MinCases { get; set; } = 1;
        /// <summary>Solo timeseries: week | month.</summary>
        public string? Granularity { get; set; }
        public int Page { get; set; } = 1;
        public int PageSize { get; set; } = 20;

        public PredictionDataFilterDto WithPaging(int page, int pageSize)
        {
            PredictionDataFilterDto copy = (PredictionDataFilterDto)MemberwiseClone();
            copy.Page = page;
            copy.PageSize = pageSize;
            return copy;
        }
    }
}
