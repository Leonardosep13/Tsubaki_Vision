using Microsoft.Extensions.Caching.Memory;

namespace backend.Services
{
    public sealed class DiagnosisCache : IDiagnosisCache, IDisposable
    {
        private static readonly TimeSpan Lifetime = TimeSpan.FromHours(1);

        // Cache propio con tope de entradas para no depender de la memoria del servidor.
        private readonly MemoryCache _cache = new(new MemoryCacheOptions { SizeLimit = 5000 });

        public Guid Store(StoredDiagnosis diagnosis)
        {
            Guid id = Guid.NewGuid();
            _cache.Set(id, diagnosis, new MemoryCacheEntryOptions
            {
                Size = 1,
                AbsoluteExpirationRelativeToNow = Lifetime
            });
            return id;
        }

        public StoredDiagnosis? Get(int userProfileId, Guid diagnosisId)
        {
            return _cache.TryGetValue(diagnosisId, out StoredDiagnosis? diagnosis) && diagnosis!.UserProfileId == userProfileId
                ? diagnosis
                : null;
        }

        public void Remove(Guid diagnosisId) => _cache.Remove(diagnosisId);

        public void Dispose() => _cache.Dispose();
    }
}
