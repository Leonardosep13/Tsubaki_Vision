using backend.Models;
using backend.Models.Dtos.PredictionDtos;
using backend.Data;
using Microsoft.EntityFrameworkCore;
using System.Collections.Generic;
using System.Threading.Tasks;
using System.Linq;

namespace backend.Repository
{
    public class PredictionRepository : GenericRepository<Prediction, int>, IPredictionRepository
    {
        public PredictionRepository(ApplicationDbContext context) : base(context)
        {
        }

        public async Task<IEnumerable<Prediction>> GetAllByUserProfileIdAsync(int userProfileId)
            => await this.dbSet.Where(p => p.UserProfileId == userProfileId).ToListAsync();

        public async Task<IEnumerable<Prediction>> GetFilteredByUserProfileIdAsync(int userProfileId, PredictionFilterDto filter)
        {
            IQueryable<Prediction> query = this.dbSet.Where(p => p.UserProfileId == userProfileId);

            if (!string.IsNullOrWhiteSpace(filter.Zone))
                query = query.Where(p => p.Zone == filter.Zone);

            if (!string.IsNullOrWhiteSpace(filter.SkinDisease))
                query = query.Where(p => p.SkinDisease == filter.SkinDisease);

            if (!string.IsNullOrWhiteSpace(filter.RiskLevel))
            {
                query = filter.RiskLevel.ToLower() switch
                {
                    "low" => query.Where(p => p.PercentDangerLevel < 0.33m),
                    "medium" => query.Where(p => p.PercentDangerLevel >= 0.33m && p.PercentDangerLevel < 0.66m),
                    "high" => query.Where(p => p.PercentDangerLevel >= 0.66m),
                    _ => query,
                };
            }

            if (filter.DateFrom.HasValue)
                query = query.Where(p => p.CreatedAt >= filter.DateFrom.Value);

            if (filter.DateTo.HasValue)
                query = query.Where(p => p.CreatedAt <= filter.DateTo.Value);

            return await query.OrderByDescending(p => p.CreatedAt).ToListAsync();
        }
    }
}