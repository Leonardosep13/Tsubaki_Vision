using Microsoft.Extensions.Caching.Memory;

namespace backend.Services
{
    public sealed class PredictionDraftCache : IPredictionDraftCache, IDisposable
    {
        private static readonly TimeSpan Lifetime = TimeSpan.FromHours(1);

        // Cache propio con tope de entradas para no depender de la memoria del servidor.
        private readonly MemoryCache _cache = new(new MemoryCacheOptions { SizeLimit = 5000 });

        public Guid Store(StoredPredictionDraft draft)
        {
            Guid id = Guid.NewGuid();
            _cache.Set(id, draft, new MemoryCacheEntryOptions
            {
                Size = 1,
                AbsoluteExpirationRelativeToNow = Lifetime
            });
            return id;
        }

        public StoredPredictionDraft? Get(int userProfileId, Guid draftId)
        {
            return _cache.TryGetValue(draftId, out StoredPredictionDraft? draft) && draft!.UserProfileId == userProfileId
                ? draft
                : null;
        }

        public void Remove(Guid draftId) => _cache.Remove(draftId);

        public void Dispose() => _cache.Dispose();
    }
}
