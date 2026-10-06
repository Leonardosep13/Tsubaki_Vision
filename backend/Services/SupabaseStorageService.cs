using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;

namespace backend.Services
{
    /// <summary>
    /// Configuración necesaria para hablar con la API REST de Supabase Storage.
    /// La service role key nunca debe exponerse al frontend.
    /// </summary>
    public class SupabaseStorageOptions
    {
        public string Url { get; init; } = string.Empty;
        public string ServiceRoleKey { get; init; } = string.Empty;
    }

    /// <summary>
    /// Sube y firma URLs de objetos contra los buckets privados "profile-pictures" y
    /// "predictions" usando la API REST de Supabase Storage.
    /// </summary>
    public class SupabaseStorageService : ISupabaseStorageService
    {
        private const string ProfilePicturesBucket = "profile-pictures";
        private const string PredictionsBucket = "predictions";
        private const long MaxFileSizeBytes = 5 * 1024 * 1024; // 5 MB

        private static readonly Dictionary<string, string> AllowedContentTypes = new(StringComparer.OrdinalIgnoreCase)
        {
            ["image/jpeg"] = "jpg",
            ["image/png"] = "png",
            ["image/webp"] = "webp",
        };

        private readonly HttpClient _httpClient;
        private readonly SupabaseStorageOptions _options;

        public SupabaseStorageService(HttpClient httpClient, SupabaseStorageOptions options)
        {
            _httpClient = httpClient;
            _options = options;

            if (!string.IsNullOrWhiteSpace(_options.Url))
            {
                _httpClient.BaseAddress = new Uri($"{_options.Url.TrimEnd('/')}/storage/v1/");
            }
        }

        public Task<string> UploadProfilePictureAsync(Guid authUserId, IFormFile file)
            => UploadAsync(ProfilePicturesBucket, authUserId.ToString(), file);

        public Task<string?> GetProfilePictureSignedUrlAsync(string objectPath, int expiresInSeconds = 3600)
            => GetSignedUrlAsync(ProfilePicturesBucket, objectPath, expiresInSeconds);

        public Task<string> UploadPredictionImageAsync(int userProfileId, IFormFile file)
            => UploadAsync(PredictionsBucket, userProfileId.ToString(), file);

        public Task<string?> GetPredictionImageSignedUrlAsync(string objectPath, int expiresInSeconds = 3600)
            => GetSignedUrlAsync(PredictionsBucket, objectPath, expiresInSeconds);

        public Task DeletePredictionImageAsync(string objectPath)
            => DeleteAsync(PredictionsBucket, objectPath);

        public Task DeleteProfilePictureAsync(string objectPath)
            => DeleteAsync(ProfilePicturesBucket, objectPath);

        public async Task DeleteAuthUserAsync(Guid authUserId)
        {
            if (string.IsNullOrWhiteSpace(_options.Url) || string.IsNullOrWhiteSpace(_options.ServiceRoleKey))
                throw new InvalidOperationException("Supabase no está configurado para eliminar usuarios.");

            // _httpClient apunta a storage/v1, por eso se usa una URL absoluta hacia Auth.
            using var request = new HttpRequestMessage(
                HttpMethod.Delete, $"{_options.Url.TrimEnd('/')}/auth/v1/admin/users/{authUserId}");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ServiceRoleKey);
            request.Headers.Add("apikey", _options.ServiceRoleKey);

            using HttpResponseMessage response = await _httpClient.SendAsync(request);
            if (response.StatusCode == System.Net.HttpStatusCode.NotFound)
                return;

            if (!response.IsSuccessStatusCode)
                throw new InvalidOperationException($"No fue posible eliminar la cuenta en Supabase Auth ({response.StatusCode}).");
        }

        private async Task<string> UploadAsync(string bucket, string ownerFolder, IFormFile file)
        {
            if (file is null || file.Length == 0)
                throw new ArgumentException("El archivo es requerido.");

            if (file.Length > MaxFileSizeBytes)
                throw new ArgumentException("La imagen no puede superar 5 MB.");

            if (!AllowedContentTypes.TryGetValue(file.ContentType, out string? extension))
                throw new ArgumentException("Formato de imagen no permitido. Usa JPG, PNG o WEBP.");

            if (string.IsNullOrWhiteSpace(_options.ServiceRoleKey))
                throw new InvalidOperationException("SUPABASE_SERVICE_ROLE_KEY no está configurada.");

            // El nombre del objeto se genera en el servidor (no se usa el nombre original
            // del archivo) para evitar path traversal e inyección de rutas.
            string objectPath = $"{ownerFolder}/{Guid.NewGuid()}.{extension}";

            using Stream stream = file.OpenReadStream();
            using var content = new StreamContent(stream);
            content.Headers.ContentType = new MediaTypeHeaderValue(file.ContentType);

            using var request = new HttpRequestMessage(HttpMethod.Post, $"object/{bucket}/{objectPath}")
            {
                Content = content
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ServiceRoleKey);
            request.Headers.Add("apikey", _options.ServiceRoleKey);
            request.Headers.Add("x-upsert", "true");

            using HttpResponseMessage response = await _httpClient.SendAsync(request);
            if (!response.IsSuccessStatusCode)
            {
                // No se incluye el cuerpo de la respuesta de Supabase en el mensaje para
                // evitar filtrar detalles internos si la excepción llegara al cliente.
                throw new InvalidOperationException($"No fue posible subir la imagen a Supabase Storage ({(int)response.StatusCode}).");
            }

            return objectPath;
        }

        private async Task<string?> GetSignedUrlAsync(string bucket, string objectPath, int expiresInSeconds)
        {
            if (string.IsNullOrWhiteSpace(objectPath) || string.IsNullOrWhiteSpace(_options.ServiceRoleKey))
                return null;

            using var request = new HttpRequestMessage(HttpMethod.Post, $"object/sign/{bucket}/{objectPath}")
            {
                Content = new StringContent(
                    JsonSerializer.Serialize(new { expiresIn = expiresInSeconds }),
                    Encoding.UTF8,
                    "application/json")
            };
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ServiceRoleKey);
            request.Headers.Add("apikey", _options.ServiceRoleKey);

            using HttpResponseMessage response = await _httpClient.SendAsync(request);
            if (!response.IsSuccessStatusCode)
                return null;

            using Stream responseStream = await response.Content.ReadAsStreamAsync();
            using JsonDocument json = await JsonDocument.ParseAsync(responseStream);
            if (!json.RootElement.TryGetProperty("signedURL", out JsonElement signedUrlElement))
                return null;

            string? signedPath = signedUrlElement.GetString();
            if (string.IsNullOrEmpty(signedPath))
                return null;

            return $"{_options.Url.TrimEnd('/')}/storage/v1{signedPath}";
        }

        private async Task DeleteAsync(string bucket, string objectPath)
        {
            if (string.IsNullOrWhiteSpace(objectPath) || string.IsNullOrWhiteSpace(_options.ServiceRoleKey))
                return;

            using var request = new HttpRequestMessage(HttpMethod.Delete, $"object/{bucket}/{objectPath}");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", _options.ServiceRoleKey);
            request.Headers.Add("apikey", _options.ServiceRoleKey);

            // Best-effort: si Supabase falla al borrar el objeto no bloqueamos el borrado del registro.
            using HttpResponseMessage response = await _httpClient.SendAsync(request);
        }
    }
}
