using backend.Models;
using Microsoft.EntityFrameworkCore;

namespace backend.Repository
{
    public class UserProfileRepository : IUserProfileRepository
    {
        private readonly AplicationDbContext _context;

        public UserProfileRepository(AplicationDbContext context)
        {
            _context = context;
        }

        public async Task<User_Profile?> GetByAuthUserIdAsync(Guid authUserId)
            => await _context.UserProfiles.FirstOrDefaultAsync(u => u.AuthUserId == authUserId);

        public async Task<User_Profile?> GetByIdAsync(int id)
            => await _context.UserProfiles.FindAsync(id);

        public async Task<User_Profile> CreateAsync(User_Profile profile)
        {
            _context.UserProfiles.Add(profile);
            await _context.SaveChangesAsync();
            return profile;
        }

        public async Task<User_Profile> UpdateAsync(User_Profile profile)
        {
            profile.UpdatedAt = DateTime.UtcNow;
            _context.UserProfiles.Update(profile);
            await _context.SaveChangesAsync();
            return profile;
        }
    }
}
