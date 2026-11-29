using System.Text.Json;
using Microsoft.Extensions.Caching.Distributed;

namespace backend.Services
{
    public sealed class RedisPredictionDraftCache : IPredictionDraftCache
    {
        private static readonly TimeSpan Lifetime = TimeSpan.FromMinutes(15);

        private readonly IDistributedCache _cache;

        public RedisPredictionDraftCache(IDistributedCache cache)
        {
            _cache = cache;
        }

        private static string KeyFor(Guid draftId) => $"draft:{draftId}";

        public Guid Store(StoredPredictionDraft draft)
        {
            Guid id = Guid.NewGuid();
            string json = JsonSerializer.Serialize(draft);
            _cache.SetString(
                KeyFor(id),
                json,
                new DistributedCacheEntryOptions { AbsoluteExpirationRelativeToNow = Lifetime });
            return id;
        }

        public StoredPredictionDraft? Get(int userProfileId, Guid draftId)
        {
            string? json = _cache.GetString(KeyFor(draftId));
            if (string.IsNullOrEmpty(json))
            {
                return null;
            }

            StoredPredictionDraft? draft = JsonSerializer.Deserialize<StoredPredictionDraft>(json);
            return draft is not null && draft.UserProfileId == userProfileId
                ? draft
                : null;
        }

        public void Remove(Guid draftId) => _cache.Remove(KeyFor(draftId));
    }
}
