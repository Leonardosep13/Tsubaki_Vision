using backend.Models;
using backend.Data;
using Microsoft.EntityFrameworkCore;

namespace backend.Repository
{
    public class UserProfileRepository : GenericRepository<User_Profile, int>, IUserProfileRepository
    {
        public UserProfileRepository(ApplicationDbContext context) : base(context)
        {
        }

        public async Task<User_Profile?> GetByAuthUserIdAsync(Guid authUserId)
            => await this.dbSet.FirstOrDefaultAsync(u => u.AuthUserId == authUserId);
    }
}
