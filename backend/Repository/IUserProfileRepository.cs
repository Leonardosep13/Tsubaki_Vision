using backend.Models;

namespace backend.Repository
{
    public interface IUserProfileRepository
    {
        Task<User_Profile?> GetByAuthUserIdAsync(Guid authUserId);
        Task<User_Profile?> GetByIdAsync(int id);
        Task<User_Profile> CreateAsync(User_Profile profile);
        Task<User_Profile> UpdateAsync(User_Profile profile);
    }
}
