using backend.Models.Dtos.User_ProfileDtos;
using Microsoft.AspNetCore.Http;

namespace backend.Services
{
    public interface IUserProfileService
    {
        Task<UserProfileDto> GetOrCreateProfileAsync(Guid authUserId, string email, string? name, string? lastName, string? profilePicture, int age = 0);
        Task<UserProfileDto?> GetProfileByAuthUserIdAsync(Guid authUserId);
        Task<UserProfileDto?> UpdateProfilePictureAsync(Guid authUserId, IFormFile file);
        Task<UserProfileDto?> UpdateProfileAsync(Guid authUserId, string? name, string? lastName, int? age);
    }
}
