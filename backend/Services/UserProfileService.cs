using AutoMapper;
using backend.Models;
using backend.Models.Dtos.User_ProfileDtos;
using backend.Repository;
using Microsoft.AspNetCore.Http;

namespace backend.Services
{
    public class UserProfileService : IUserProfileService
    {
        private readonly IUserProfileRepository _repository;
        private readonly IMapper _mapper;
        private readonly ISupabaseStorageService _storageService;

        public UserProfileService(IUserProfileRepository repository, IMapper mapper, ISupabaseStorageService storageService)
        {
            _repository = repository;
            _mapper = mapper;
            _storageService = storageService;
        }

        public async Task<UserProfileDto> GetOrCreateProfileAsync(Guid authUserId, string email, string? name, string? lastName, string? profilePicture, int age = 0)
        {
            User_Profile? existing = await _repository.GetByAuthUserIdAsync(authUserId);
            if (existing != null)
                return await MapToDtoAsync(existing);

            User_Profile profile = new User_Profile
            {
                UserProfileId = 0,
                Email = email,
                Name = name ?? string.Empty,
                LastName = lastName ?? string.Empty,
                ProfilePicture = profilePicture ?? string.Empty,
                Age = age,
                Role = "user",
                AuthUserId = authUserId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            User_Profile created = await _repository.CreateAsync(profile);
            return await MapToDtoAsync(created);
        }

        public async Task<UserProfileDto?> GetProfileByAuthUserIdAsync(Guid authUserId)
        {
            User_Profile? profile = await _repository.GetByAuthUserIdAsync(authUserId);
            return profile is null ? null : await MapToDtoAsync(profile);
        }

        public async Task<UserProfileDto?> UpdateProfilePictureAsync(Guid authUserId, IFormFile file)
        {
            User_Profile? profile = await _repository.GetByAuthUserIdAsync(authUserId);
            if (profile is null)
                return null;

            string objectPath = await _storageService.UploadProfilePictureAsync(authUserId, file);
            profile.ProfilePicture = objectPath;

            User_Profile updated = await _repository.UpdateAsync(profile);
            return await MapToDtoAsync(updated);
        }

        public async Task<UserProfileDto?> UpdateProfileAsync(Guid authUserId, string? name, string? lastName, int? age)
        {
            User_Profile? profile = await _repository.GetByAuthUserIdAsync(authUserId);
            if (profile is null)
                return null;

            if (!string.IsNullOrWhiteSpace(name))
                profile.Name = name;
            if (!string.IsNullOrWhiteSpace(lastName))
                profile.LastName = lastName;
            if (age.HasValue)
                profile.Age = age.Value;

            User_Profile updated = await _repository.UpdateAsync(profile);
            return await MapToDtoAsync(updated);
        }

        private async Task<UserProfileDto> MapToDtoAsync(User_Profile profile)
        {
            UserProfileDto dto = _mapper.Map<UserProfileDto>(profile);

            if (!string.IsNullOrWhiteSpace(profile.ProfilePicture))
            {
                dto.ProfilePicture = await _storageService.GetProfilePictureSignedUrlAsync(profile.ProfilePicture)
                                      ?? string.Empty;
            }

            return dto;
        }
    }
}
