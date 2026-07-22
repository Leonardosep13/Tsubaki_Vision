using backend.Models.Dtos.User_ProfileDtos;

namespace backend.Services
{
    public interface IUserProfileService
    {
        Task<UserProfileDto> GetOrCreateProfileAsync(Guid authUserId, string email, string? name, string? lastName, string? profilePicture);
        Task<UserProfileDto?> GetProfileByAuthUserIdAsync(Guid authUserId);
    }
}
