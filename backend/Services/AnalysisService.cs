using System.Net.Http.Json;
using System.Text.Json;
using backend.Models.Dtos.AnalysisDtos;

namespace backend.Services
{
    /// <summary>
    /// Proxy hacia el servicio models (POST /analysis/explain). Solo reenvia el resumen ya validado.
    /// </summary>
    public class AnalysisService : IAnalysisService
    {
        private readonly HttpClient _httpClient;
        private readonly string _fastApiBaseUrl;
        private readonly AnalysisSummaryValidator _validator;
        private readonly IAnalysisExplanationCache _cache;
        private readonly ILogger<AnalysisService> _logger;

        public AnalysisService(
            HttpClient httpClient,
            IConfiguration configuration,
            AnalysisSummaryValidator validator,
            IAnalysisExplanationCache cache,
            ILogger<AnalysisService> logger)
        {
            _httpClient = httpClient;
            _validator = validator;
            _cache = cache;
            _logger = logger;
            _fastApiBaseUrl = configuration["FastApi:BaseUrl"]
                              ?? Environment.GetEnvironmentVariable("FASTAPI_BASE_URL")
                              ?? "http://localhost:8000";
        }

        public Task<ExplanationDto> ExplainAsync(JsonElement summary, CancellationToken cancellationToken = default)
            => RunAsync("explain", summary, _validator.Validate(summary), "analysis/explain", "summary", cancellationToken);

        public Task<ExplanationDto> CompareAsync(JsonElement comparison, CancellationToken cancellationToken = default)
            => RunAsync("compare", comparison, _validator.ValidateComparison(comparison), "analysis/compare", "comparison", cancellationToken);

        private async Task<ExplanationDto> RunAsync(
            string kind,
            JsonElement payload,
            string? validationError,
            string path,
            string propertyName,
            CancellationToken cancellationToken)
        {
            if (validationError is not null)
                throw new ArgumentException(validationError);

            string key = IAnalysisExplanationCache.KeyFor(kind, payload.GetRawText());
            if (_cache.TryGet(key, out (string Explanation, string Model) cached))
            {
                return new ExplanationDto { Explanation = cached.Explanation, Model = cached.Model, Cached = true };
            }

            HttpResponseMessage response;
            try
            {
                response = await _httpClient.PostAsJsonAsync(
                    $"{_fastApiBaseUrl.TrimEnd('/')}/{path}",
                    new Dictionary<string, JsonElement> { [propertyName] = payload },
                    cancellationToken);
            }
            catch (OperationCanceledException) when (!cancellationToken.IsCancellationRequested)
            {
                // Timeout del HttpClient (no cancelacion del usuario).
                throw new InvalidOperationException("El servicio de analisis tardo demasiado en responder. Intenta de nuevo.");
            }
            catch (HttpRequestException ex)
            {
                _logger.LogError(ex, "Error al conectar con el servicio de analisis (models).");
                throw new InvalidOperationException("No se pudo conectar con el servicio de analisis.", ex);
            }

            using (response)
            {
                if (!response.IsSuccessStatusCode)
                {
                    string body = await response.Content.ReadAsStringAsync(cancellationToken);
                    _logger.LogWarning("models /{Path} devolvio {Status}: {Body}", path, (int)response.StatusCode, body);
                    throw new InvalidOperationException($"El servicio de analisis devolvio un error ({(int)response.StatusCode}).");
                }

                FastApiExplainResponse? result = await response.Content.ReadFromJsonAsync<FastApiExplainResponse>(cancellationToken: cancellationToken);
                if (result is null || string.IsNullOrWhiteSpace(result.Explanation))
                    throw new InvalidOperationException("El servicio de analisis devolvio una respuesta vacia.");

                _cache.Set(key, result.Explanation, result.Model);
                return new ExplanationDto { Explanation = result.Explanation, Model = result.Model, Cached = false };
            }
        }

        // Respuesta JSON de models: { "explanation": "...", "model": "..." }
        private sealed record FastApiExplainResponse(string Explanation, string Model);
    }
}
