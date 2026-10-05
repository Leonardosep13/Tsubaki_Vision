using System.Text.Json;
using backend.Models.Dtos.AnalysisDtos;

namespace backend.Services
{
    public interface IAnalysisService
    {
        /// <summary>
        /// Valida el resumen agregado y pide a Gemini (servicio models) que explique sus patrones.
        /// </summary>
        /// <exception cref="ArgumentException">El resumen no es valido.</exception>
        /// <exception cref="InvalidOperationException">El servicio de analisis no esta disponible o fallo.</exception>
        Task<ExplanationDto> ExplainAsync(JsonElement summary, CancellationToken cancellationToken = default);

        /// <summary>
        /// Valida la comparacion (ya calculada en el navegador) de dos analisis y pide a Gemini que explique
        /// las discrepancias.
        /// </summary>
        /// <exception cref="ArgumentException">La comparacion no es valida.</exception>
        /// <exception cref="InvalidOperationException">El servicio de analisis no esta disponible o fallo.</exception>
        Task<ExplanationDto> CompareAsync(JsonElement comparison, CancellationToken cancellationToken = default);
    }
}
