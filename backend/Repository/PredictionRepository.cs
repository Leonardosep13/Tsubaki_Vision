using backend.Models;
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

    }
}