using AutoMapper;
using backend.Models;
using backend.Models.Dtos.User_ProfileDtos;
using backend.Repository;
using backend.Services;
using FluentAssertions;
using Moq;

namespace backend.Tests;

public class UserProfileServiceTests
{
    private readonly Mock<IUserProfileRepository> _userRepoMock = new();
    private readonly Mock<IPredictionRepository> _predictionRepoMock = new();
    private readonly Mock<IMapper> _mapperMock = new();
    private readonly Mock<ISupabaseStorageService> _storageMock = new();

    private UserProfileService CreateService()
        => new(_userRepoMock.Object, _predictionRepoMock.Object, _mapperMock.Object, _storageMock.Object);

    private static User_Profile MakeProfile(int id = 1, Guid? authId = null, string picture = "")
        => new()
        {
            UserProfileId = id,
            Email = "user@example.com",
            Name = "Ana",
            LastName = "Lopez",
            Age = 29,
            ProfilePicture = picture,
            Role = "user",
            State = "Jalisco",
            City = "Guadalajara",
            AuthUserId = authId ?? Guid.NewGuid(),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

    private void SetupMapper()
    {
        _mapperMock.Setup(m => m.Map<UserProfileDto>(It.IsAny<User_Profile>()))
            .Returns((User_Profile p) => new UserProfileDto
            {
                UserProfileId = p.UserProfileId,
                Email = p.Email,
                Name = p.Name,
                LastName = p.LastName,
                ProfilePicture = p.ProfilePicture,
                Age = p.Age,
                State = p.State,
                City = p.City,
                Role = p.Role,
                CreatedAt = p.CreatedAt,
                UpdatedAt = p.UpdatedAt
            });
    }

    [Fact]
    public async Task GetProfileByAuthUserIdAsync_NotFound_ReturnsNull()
    {
        Guid authId = Guid.NewGuid();
        _userRepoMock.Setup(r => r.GetByAuthUserIdAsync(authId)).ReturnsAsync((User_Profile?)null);

        UserProfileService service = CreateService();

        UserProfileDto? result = await service.GetProfileByAuthUserIdAsync(authId);

        result.Should().BeNull();
    }

    [Fact]
    public async Task GetProfileByAuthUserIdAsync_FoundWithPicture_ReturnsDtoWithSignedUrl()
    {
        SetupMapper();
        Guid authId = Guid.NewGuid();
        User_Profile entity = MakeProfile(id: 7, authId: authId, picture: "avatars/7.png");

        _userRepoMock.Setup(r => r.GetByAuthUserIdAsync(authId)).ReturnsAsync(entity);
        _storageMock.Setup(s => s.GetProfilePictureSignedUrlAsync("avatars/7.png", It.IsAny<int>()))
            .ReturnsAsync("https://signed.example/avatars/7.png");

        UserProfileService service = CreateService();

        UserProfileDto? result = await service.GetProfileByAuthUserIdAsync(authId);

        result.Should().NotBeNull();
        result!.UserProfileId.Should().Be(7);
        result.ProfilePicture.Should().Be("https://signed.example/avatars/7.png");
    }

    [Fact]
    public async Task GetOrCreateProfileAsync_NewUser_CreatesProfileWithUserRole()
    {
        SetupMapper();
        Guid authId = Guid.NewGuid();
        _userRepoMock.Setup(r => r.GetByAuthUserIdAsync(authId)).ReturnsAsync((User_Profile?)null);
        _userRepoMock.Setup(r => r.CreateAsync(It.IsAny<User_Profile>()))
            .ReturnsAsync((User_Profile p) =>
            {
                p.UserProfileId = 15;
                return p;
            });

        UserProfileService service = CreateService();

        UserProfileDto result = await service.GetOrCreateProfileAsync(
            authId, "nuevo@example.com", "Carlos", null, null, 24, "CDMX", "Coyoacan");

        result.UserProfileId.Should().Be(15);
        result.Email.Should().Be("nuevo@example.com");
        result.Name.Should().Be("Carlos");
        result.LastName.Should().BeEmpty();
        result.Role.Should().Be("user");
        _userRepoMock.Verify(r => r.CreateAsync(It.IsAny<User_Profile>()), Times.Once);
    }

    [Fact]
    public async Task AdminUpdateProfileAsync_NotFound_ReturnsNull()
    {
        _userRepoMock.Setup(r => r.GetByIdAsync(404)).ReturnsAsync((User_Profile?)null);

        UserProfileService service = CreateService();
        var update = new AdminUpdateUserDto("Nombre", null, null, null, null, null);

        UserProfileDto? result = await service.AdminUpdateProfileAsync(404, update);

        result.Should().BeNull();
    }

    [Fact]
    public async Task AdminUpdateProfileAsync_ValidUpdate_TrimsNamesAndUpdatesFields()
    {
        SetupMapper();
        User_Profile existing = MakeProfile(id: 3);
        _userRepoMock.Setup(r => r.GetByIdAsync(3)).ReturnsAsync(existing);
        _userRepoMock.Setup(r => r.UpdateAsync(It.IsAny<User_Profile>()))
            .ReturnsAsync((User_Profile p) => p);

        UserProfileService service = CreateService();
        var update = new AdminUpdateUserDto("  Maria  ", "  Perez ", 31, "Nuevo Leon", "Monterrey", "admin");

        UserProfileDto? result = await service.AdminUpdateProfileAsync(3, update);

        result.Should().NotBeNull();
        result!.Name.Should().Be("Maria");
        result.LastName.Should().Be("Perez");
        result.Age.Should().Be(31);
        result.State.Should().Be("Nuevo Leon");
        result.City.Should().Be("Monterrey");
        result.Role.Should().Be("admin");
    }

    [Fact]
    public async Task DeleteProfileAsync_NotFound_ReturnsFalse()
    {
        _userRepoMock.Setup(r => r.GetByIdAsync(999)).ReturnsAsync((User_Profile?)null);

        UserProfileService service = CreateService();

        bool deleted = await service.DeleteProfileAsync(999);

        deleted.Should().BeFalse();
        _storageMock.Verify(s => s.DeleteAuthUserAsync(It.IsAny<Guid>()), Times.Never);
    }

    [Fact]
    public async Task DeleteProfileAsync_ExistingUser_DeletesAuthImagesAndProfile()
    {
        Guid authId = Guid.NewGuid();
        User_Profile existing = MakeProfile(id: 8, authId: authId, picture: "avatars/8.jpg");
        var predictions = new List<Prediction>
        {
            new()
            {
                PredictionId = 101,
                SkinDisease = "Acne",
                ImageUrl = "8/p1.jpg",
                AiFeedback = "Ok",
                PercentDangerLevel = 0.2m,
                Zone = "rostro",
                State = "Jalisco",
                City = "Guadalajara",
                Symptoms = "",
                AdditionalInfo = "",
                Age = 29,
                CreatedAt = DateTime.UtcNow,
                UpdatedAt = DateTime.UtcNow,
                UserProfileId = 8,
                UserProfile = existing
            }
        };

        _userRepoMock.Setup(r => r.GetByIdAsync(8)).ReturnsAsync(existing);
        _predictionRepoMock.Setup(r => r.GetAllByUserProfileIdAsync(8)).ReturnsAsync(predictions);

        UserProfileService service = CreateService();

        bool deleted = await service.DeleteProfileAsync(8);

        deleted.Should().BeTrue();
        _storageMock.Verify(s => s.DeleteAuthUserAsync(authId), Times.Once);
        _storageMock.Verify(s => s.DeletePredictionImageAsync("8/p1.jpg"), Times.Once);
        _storageMock.Verify(s => s.DeleteProfilePictureAsync("avatars/8.jpg"), Times.Once);
        _userRepoMock.Verify(r => r.DeleteAsync(8), Times.Once);
    }
}
