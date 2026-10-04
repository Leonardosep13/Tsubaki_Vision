using backend.Models.Dtos;
using backend.Models.Dtos.User_ProfileDtos;
using Microsoft.AspNetCore.Http;

namespace backend.Services
{
    public interface IUserProfileService
    {
        Task<UserProfileDto> GetOrCreateProfileAsync(Guid authUserId, string email, string? name, string? lastName, string? profilePicture, int age = 0, string? state = null, string? city = null);
        Task<UserProfileDto?> GetProfileByAuthUserIdAsync(Guid authUserId);
        Task<UserProfileDto?> UpdateProfilePictureAsync(Guid authUserId, IFormFile file);
        Task<UserProfileDto?> UpdateProfileAsync(Guid authUserId, string? name, string? lastName, int? age, string? state = null, string? city = null);
        Task<IEnumerable<UserProfileDto>> GetAllProfilesAsync();
        Task<PagedResultDto<UserProfileDto>> SearchProfilesAsync(UserProfileFilterDto filter);
        Task<UserProfileDto?> AdminUpdateProfileAsync(int userProfileId, AdminUpdateUserDto update);
        Task<bool> DeleteProfileAsync(int userProfileId);

    }
}
