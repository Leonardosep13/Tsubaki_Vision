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

        public async Task<(List<User_Profile> Items, int TotalCount)> SearchAsync(string? search, string? role, string? state, int page, int pageSize)
        {
            IQueryable<User_Profile> query = this.dbSet.AsNoTracking();

            if (!string.IsNullOrWhiteSpace(role))
                query = query.Where(u => u.Role == role);

            if (!string.IsNullOrWhiteSpace(state))
                query = query.Where(u => u.State == state);

            if (!string.IsNullOrWhiteSpace(search))
            {
                string pattern = $"%{EscapeLike(search.Trim())}%";
                query = query.Where(u =>
                    EF.Functions.ILike(u.Name, pattern) ||
                    EF.Functions.ILike(u.LastName, pattern) ||
                    EF.Functions.ILike(u.Email, pattern));
            }

            int total = await query.CountAsync();
            List<User_Profile> items = await query
                .OrderBy(u => u.Name).ThenBy(u => u.LastName).ThenBy(u => u.UserProfileId)
                .Skip((page - 1) * pageSize)
                .Take(pageSize)
                .ToListAsync();

            return (items, total);
        }

        private static string EscapeLike(string value)
            => value.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_");
    }
}
