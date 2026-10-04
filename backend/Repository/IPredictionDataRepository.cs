using backend.Models.Dtos.PredictionDataDtos;

namespace backend.Repository
{
    /// <summary>
    /// Consultas de solo lectura para analisis de datos. Solo lee la tabla Predictions
    /// (nunca UserProfiles), por lo que no puede exponer datos de las personas.
    /// </summary>
    public interface IPredictionDataRepository
    {
        Task<(List<GeographicRowDto> Items, int TotalCount)> GetGeographicAsync(PredictionDataFilterDto filter, int page, int pageSize);

        /// <param name="granularity">"week" o "month" (ya validado).</param>
        Task<(List<TimeSeriesRowDto> Items, int TotalCount)> GetTimeSeriesAsync(PredictionDataFilterDto filter, string granularity, int page, int pageSize);

        Task<(List<AssociationSourceRow> Items, int TotalCount)> GetAssociationSourceAsync(PredictionDataFilterDto filter, int page, int pageSize);

        Task<(List<ClusteringSourceRow> Items, int TotalCount)> GetClusteringSourceAsync(PredictionDataFilterDto filter, int page, int pageSize);

        // Variantes en streaming (sin paginar) para exportar: las filas se leen conforme se escriben,
        // por lo que la memoria no crece con el tamano del resultado.
        IAsyncEnumerable<GeographicRowDto> StreamGeographicAsync(PredictionDataFilterDto filter);

        IAsyncEnumerable<TimeSeriesRowDto> StreamTimeSeriesAsync(PredictionDataFilterDto filter, string granularity, CancellationToken cancellationToken = default);

        IAsyncEnumerable<AssociationSourceRow> StreamAssociationSourceAsync(PredictionDataFilterDto filter);

        IAsyncEnumerable<ClusteringSourceRow> StreamClusteringSourceAsync(PredictionDataFilterDto filter);
    }

    public record AssociationSourceRow(int CaseId, int Age, string Zone, string SkinDisease, string Symptoms);

    public record ClusteringSourceRow(int CaseId, int Age, string State, string City, string Zone, string SkinDisease, decimal PercentDangerLevel, decimal? Confidence, bool? IsCorrect);
}
