using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Caching.Memory;

namespace backend.Services
{
    /// <summary>
    /// Reutiliza la explicacion de un resumen ya consultado (mismo contenido = misma llave) para no
    /// repetir llamadas a Gemini: ahorra costo y latencia. Cache propia con tope de entradas.
    /// </summary>
    public sealed class AnalysisExplanationCache : IAnalysisExplanationCache, IDisposable
    {
        private static readonly TimeSpan Lifetime = TimeSpan.FromHours(6);

        private readonly MemoryCache _cache = new(new MemoryCacheOptions { SizeLimit = 200 });

        /// <summary>La llave incluye el tipo de consulta (explain/compare) para que no se mezclen.</summary>
        public static string KeyFor(string kind, string rawJson)
            => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes($"{kind}\n{rawJson}")));

        public bool TryGet(string key, out (string Explanation, string Model) value)
        {
            if (_cache.TryGetValue(key, out (string Explanation, string Model) cached))
            {
                value = cached;
                return true;
            }

            value = default;
            return false;
        }

        public void Set(string key, string explanation, string model)
            => _cache.Set(key, (explanation, model), new MemoryCacheEntryOptions { Size = 1, AbsoluteExpirationRelativeToNow = Lifetime });

        public void Dispose() => _cache.Dispose();
    }
}
