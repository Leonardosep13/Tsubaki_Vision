using AutoMapper;
using backend.Models;
using backend.Models.Dtos.User_ProfileDtos;
using backend.Repository;

namespace backend.Services
{
    public class UserProfileService : IUserProfileService
    {
        private readonly IUserProfileRepository _repository;
        private readonly IMapper _mapper;

        public UserProfileService(IUserProfileRepository repository, IMapper mapper)
        {
            _repository = repository;
            _mapper = mapper;
        }

        public async Task<UserProfileDto> GetOrCreateProfileAsync(Guid authUserId, string email, string? name, string? lastName, string? profilePicture)
        {
            User_Profile? existing = await _repository.GetByAuthUserIdAsync(authUserId);
            if (existing != null)
                return _mapper.Map<UserProfileDto>(existing);

            User_Profile profile = new User_Profile
            {
                UserProfileId = 0,
                Email = email,
                Name = name ?? string.Empty,
                LastName = lastName ?? string.Empty,
                ProfilePicture = profilePicture ?? string.Empty,
                Role = "user",
                AuthUserId = authUserId,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow
            };

            User_Profile created = await _repository.CreateAsync(profile);
            return _mapper.Map<UserProfileDto>(created);
        }

        public async Task<UserProfileDto?> GetProfileByAuthUserIdAsync(Guid authUserId)
        {
            User_Profile? profile = await _repository.GetByAuthUserIdAsync(authUserId);
            return profile is null ? null : _mapper.Map<UserProfileDto>(profile);
        }
    }
}
