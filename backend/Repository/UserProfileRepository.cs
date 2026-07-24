using backend.Models;
using backend.Data;
using Microsoft.EntityFrameworkCore;

namespace backend.Repository
{
    public class UserProfileRepository : IUserProfileRepository
    {
        private readonly ApplicationDbContext db;

        public UserProfileRepository(ApplicationDbContext context)
        {
            this.db = context;
        }

        public async Task<User_Profile?> GetByAuthUserIdAsync(Guid authUserId)
            => await this.db.UserProfiles.FirstOrDefaultAsync(u => u.AuthUserId == authUserId);

        public async Task<User_Profile?> GetByIdAsync(int id)
            => await this.db.UserProfiles.FindAsync(id);

        public async Task<User_Profile> CreateAsync(User_Profile profile)
        {
            this.db.UserProfiles.Add(profile);
            await this.db.SaveChangesAsync();
            return profile;
        }

        public async Task<User_Profile> UpdateAsync(User_Profile profile)
        {
            profile.UpdatedAt = DateTime.UtcNow;
            this.db.UserProfiles.Update(profile);
            await this.db.SaveChangesAsync();
            return profile;
        }
    }
}
