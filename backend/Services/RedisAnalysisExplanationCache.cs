using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Caching.Distributed;

namespace backend.Services
{
    /// <summary>
    /// Reutiliza la explicacion de un resumen ya consultado (mismo contenido = misma llave) para no
    /// repetir llamadas a Gemini: ahorra costo y latencia. Almacenado en Redis via IDistributedCache.
    /// </summary>
    public sealed class RedisAnalysisExplanationCache : IAnalysisExplanationCache
    {
        private static readonly TimeSpan Lifetime = TimeSpan.FromHours(1);

        private readonly IDistributedCache _cache;

        public RedisAnalysisExplanationCache(IDistributedCache cache)
        {
            _cache = cache;
        }

        /// <summary>La llave incluye el tipo de consulta (explain/compare) para que no se mezclen.</summary>
        public static string KeyFor(string kind, string rawJson)
            => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{kind}\n{rawJson}")));

        private static string CacheKey(string key) => $"explanation:{key}";

        public bool TryGet(string key, out (string Explanation, string Model) value)
        {
            string? json = _cache.GetString(CacheKey(key));
            if (!string.IsNullOrEmpty(json))
            {
                CachedExplanation? cached = JsonSerializer.Deserialize<CachedExplanation>(json);
                if (cached is not null)
                {
                    value = (cached.Explanation, cached.Model);
                    return true;
                }
            }

            value = default;
            return false;
        }

        public void Set(string key, string explanation, string model)
        {
            string json = JsonSerializer.Serialize(new CachedExplanation(explanation, model));
            _cache.SetString(
                CacheKey(key),
                json,
                new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = Lifetime });
        }

        private sealed record CachedExplanation(string Explanation, string Model);
    }
}
