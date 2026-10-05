using System.Net.Http.Json;
using backend.Models.Dtos.ChatDtos;

namespace backend.Services
{
    /// <summary>
    /// Proxy que reenvía la solicitud de chat al servicio FastAPI (models)
    /// y devuelve la respuesta generada por Gemini.
    /// </summary>
    public class ChatService : IChatService
    {
        private readonly HttpClient _httpClient;
        private readonly string _fastApiBaseUrl;
        private readonly ILogger<ChatService> _logger;

        public ChatService(HttpClient httpClient, IConfiguration configuration, ILogger<ChatService> logger)
        {
            _httpClient = httpClient;
            _logger = logger;
            _fastApiBaseUrl = configuration["FastApi:BaseUrl"]
                              ?? Environment.GetEnvironmentVariable("FASTAPI_BASE_URL")
                              ?? "http://localhost:8000";
        }

        public async Task<ChatResponseDto> ChatAsync(
            ChatRequestDto request,
            string userRole,
            CancellationToken cancellationToken = default)
        {
            // Construye el payload que espera el endpoint POST /chat de FastAPI.
            var payload = new
            {
                message = request.Message,
                history = request.History.Select(t => new { role = t.Role, text = t.Text }),
                user_role = userRole,
            };

            HttpResponseMessage response;
            try
            {
                response = await _httpClient.PostAsJsonAsync(
                    $"{_fastApiBaseUrl}/chat",
                    payload,
                    cancellationToken);
            }
            catch (Exception ex)
            {
                _logger.LogError(ex, "Error al conectar con el servicio de chatbot (FastAPI).");
                throw new InvalidOperationException("No se pudo conectar con el servicio de chatbot.", ex);
            }

            if (!response.IsSuccessStatusCode)
            {
                var errorBody = await response.Content.ReadAsStringAsync(cancellationToken);
                _logger.LogWarning(
                    "FastAPI /chat devolvió {Status}: {Body}",
                    (int)response.StatusCode,
                    errorBody);
                throw new InvalidOperationException(
                    $"El servicio de chatbot devolvió un error ({(int)response.StatusCode}).");
            }

            var result = await response.Content.ReadFromJsonAsync<FastApiChatResponse>(
                cancellationToken: cancellationToken);

            if (result is null || string.IsNullOrWhiteSpace(result.Reply))
            {
                throw new InvalidOperationException("El servicio de chatbot devolvió una respuesta vacía.");
            }

            return new ChatResponseDto { Reply = result.Reply };
        }

        // Representa la respuesta JSON de FastAPI: { "reply": "..." }
        private sealed record FastApiChatResponse(string Reply);
    }
}
