using AutoMapper;
using backend.Models;
using backend.Models.Dtos;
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
        private readonly IPredictionRepository _predictionRepository;

        public UserProfileService(IUserProfileRepository repository, IPredictionRepository predictionRepository, IMapper mapper, ISupabaseStorageService storageService)
        {
            _repository = repository;
            _predictionRepository = predictionRepository;
            _mapper = mapper;
            _storageService = storageService;
        }

        public async Task<IEnumerable<UserProfileDto>> GetAllProfilesAsync()
        {
            IEnumerable<User_Profile> profiles = await _repository.GetAllAsync();
            List<UserProfileDto> dtos = new List<UserProfileDto>();
            foreach (var profile in profiles)
            {
                dtos.Add(await MapToDtoAsync(profile));
            }
            return dtos;
        }

        public async Task<PagedResultDto<UserProfileDto>> SearchProfilesAsync(UserProfileFilterDto filter)
        {
            int pageSize = Math.Clamp(filter.PageSize, 1, UserProfileFilterDto.MaxPageSize);
            int page = Math.Max(filter.Page, 1);

            (List<User_Profile> profiles, int total) = await _repository.SearchAsync(filter.Search, filter.Role, filter.State, page, pageSize);

            List<UserProfileDto> items = new List<UserProfileDto>();
            foreach (User_Profile profile in profiles)
                items.Add(await MapToDtoAsync(profile));

            return new PagedResultDto<UserProfileDto>
            {
                Items = items,
                Page = page,
                PageSize = pageSize,
                TotalCount = total,
                TotalPages = (int)Math.Ceiling(total / (double)pageSize),
            };
        }

        public async Task<UserProfileDto?> AdminUpdateProfileAsync(int userProfileId, AdminUpdateUserDto update)
        {
            User_Profile? profile = await _repository.GetByIdAsync(userProfileId);
            if (profile is null)
                return null;

            if (!string.IsNullOrWhiteSpace(update.Name))
                profile.Name = update.Name.Trim();
            if (!string.IsNullOrWhiteSpace(update.LastName))
                profile.LastName = update.LastName.Trim();
            if (update.Age.HasValue)
                profile.Age = update.Age.Value;
            if (!string.IsNullOrWhiteSpace(update.State) && !string.IsNullOrWhiteSpace(update.City))
            {
                profile.State = update.State;
                profile.City = update.City;
            }
            if (!string.IsNullOrWhiteSpace(update.Role))
                profile.Role = update.Role;

            User_Profile updated = await _repository.UpdateAsync(profile);
            return await MapToDtoAsync(updated);
        }

        public async Task<bool> DeleteProfileAsync(int userProfileId)
        {
            User_Profile? profile = await _repository.GetByIdAsync(userProfileId);
            if (profile is null)
                return false;

            // Primero la cuenta de Auth: si falla no se toca nada y el admin puede reintentar.
            await _storageService.DeleteAuthUserAsync(profile.AuthUserId);

            IEnumerable<Prediction> predictions = await _predictionRepository.GetAllByUserProfileIdAsync(userProfileId);
            foreach (Prediction prediction in predictions)
                await _storageService.DeletePredictionImageAsync(prediction.ImageUrl);

            await _storageService.DeleteProfilePictureAsync(profile.ProfilePicture);

            // Las predicciones se eliminan en cascada por la FK.
            await _repository.DeleteAsync(userProfileId);
            return true;
        }

        public async Task<UserProfileDto> GetOrCreateProfileAsync(Guid authUserId, string email, string? name, string? lastName, string? profilePicture, int age = 0, string? state = null, string? city = null)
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
                State = state ?? string.Empty,
                City = city ?? string.Empty,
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

        public async Task<UserProfileDto?> UpdateProfileAsync(Guid authUserId, string? name, string? lastName, int? age, string? state = null, string? city = null)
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
            if (!string.IsNullOrWhiteSpace(state) && !string.IsNullOrWhiteSpace(city))
            {
                profile.State = state;
                profile.City = city;
            }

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
