using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text;
using AutoMapper;
using backend.Models;
using backend.Models.Dtos.PredictionDtos;
using backend.Repository;
using backend.Services;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Moq;
using Moq.Protected;

namespace backend.Tests;

public class PredictionServiceTests
{
    private readonly Mock<IPredictionRepository> _predictionRepoMock = new();
    private readonly Mock<ISupabaseStorageService> _storageMock = new();
    private readonly Mock<IMapper> _mapperMock = new();
    private readonly Mock<IPredictionDraftCache> _draftCacheMock = new();
    private readonly Mock<HttpMessageHandler> _httpHandlerMock = new();
    private readonly IConfiguration _configuration;

    public PredictionServiceTests()
    {
        _configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["FastApi:BaseUrl"] = "http://models.test:8000"
            })
            .Build();
    }

    private PredictionService CreateService()
    {
        var httpClient = new HttpClient(_httpHandlerMock.Object);
        return new PredictionService(
            httpClient,
            _configuration,
            _predictionRepoMock.Object,
            _storageMock.Object,
            _mapperMock.Object,
            _draftCacheMock.Object);
    }

    private static IFormFile CreateFormFile(byte[] content, string fileName = "lesion.jpg", string contentType = "image/jpeg")
    {
        var stream = new MemoryStream(content);
        return new FormFile(stream, 0, content.Length, "file", fileName)
        {
            Headers = new HeaderDictionary(),
            ContentType = contentType
        };
    }

    [Fact]
    public async Task PredictAsync_ValidRequest_CachesDraftAndReturnsResult()
    {
        byte[] imageBytes = Encoding.UTF8.GetBytes("fake-image-bytes");
        string expectedHash = Convert.ToHexString(SHA256.HashData(imageBytes));
        Guid draftId = Guid.NewGuid();

        var fastApiPayload = new FastApiPredictionResponseDto
        {
            PredictedClass = "Melanoma",
            Confidence = 0.91m,
            Opinion = new PredictionOpinionDto
            {
                SkinDisease = "Melanoma",
                AiFeedback = "Consulta a un dermatólogo.",
                PercentDangerLevel = 0.85m
            }
        };

        _httpHandlerMock.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.Is<HttpRequestMessage>(req =>
                    req.Method == HttpMethod.Post &&
                    req.RequestUri!.ToString() == "http://models.test:8000/predict"),
                ItExpr.IsAny<CancellationToken>())
            .ReturnsAsync(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(fastApiPayload)
            });

        _draftCacheMock
            .Setup(c => c.Store(It.Is<StoredPredictionDraft>(d =>
                d.UserProfileId == 42 &&
                d.ImageSha256 == expectedHash &&
                d.SkinDisease == "Melanoma" &&
                d.PercentDangerLevel == 0.85m)))
            .Returns(draftId);

        PredictionService service = CreateService();
        var request = new PredictionRequestDto
        {
            File = CreateFormFile(imageBytes),
            Zone = "rostro",
            Symptoms = "picazon",
            Age = 35
        };

        PredictionResultDto result = await service.PredictAsync(42, request);

        result.PredictionDraftId.Should().Be(draftId);
        result.SkinDisease.Should().Be("Melanoma");
        result.AiFeedback.Should().Be("Consulta a un dermatólogo.");
        result.PercentDangerLevel.Should().Be(0.85m);
        _draftCacheMock.Verify(c => c.Store(It.IsAny<StoredPredictionDraft>()), Times.Once);
    }

    [Fact]
    public async Task PredictAsync_FastApiReturnsError_ThrowsHttpRequestException()
    {
        _httpHandlerMock.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.IsAny<HttpRequestMessage>(),
                ItExpr.IsAny<CancellationToken>())
            .ReturnsAsync(new HttpResponseMessage(HttpStatusCode.BadRequest)
            {
                Content = new StringContent("Archivo debe ser una imagen")
            });

        PredictionService service = CreateService();
        var request = new PredictionRequestDto
        {
            File = CreateFormFile(Encoding.UTF8.GetBytes("bad"))
        };

        Func<Task> act = () => service.PredictAsync(1, request);

        await act.Should().ThrowAsync<HttpRequestException>()
            .WithMessage("*400*");
    }

    [Fact]
    public async Task SavePredictionAsync_MissingDraft_ThrowsPredictionDraftNotFoundException()
    {
        Guid draftId = Guid.NewGuid();
        _draftCacheMock.Setup(c => c.Get(10, draftId)).Returns((StoredPredictionDraft?)null);

        PredictionService service = CreateService();
        var request = new SavePredictionRequestDto
        {
            PredictionDraftId = draftId,
            File = CreateFormFile(Encoding.UTF8.GetBytes("img"))
        };

        Func<Task> act = () => service.SavePredictionAsync(10, request);

        await act.Should().ThrowAsync<PredictionDraftNotFoundException>();
    }

    [Fact]
    public async Task SavePredictionAsync_MismatchedImageHash_ThrowsPredictionDraftNotFoundException()
    {
        Guid draftId = Guid.NewGuid();
        var stored = new StoredPredictionDraft(10, "DIFFERENT_HASH", "Acne", "Ok", 0.2m, "Acne", 0.9m);
        _draftCacheMock.Setup(c => c.Get(10, draftId)).Returns(stored);

        PredictionService service = CreateService();
        var request = new SavePredictionRequestDto
        {
            PredictionDraftId = draftId,
            File = CreateFormFile(Encoding.UTF8.GetBytes("different-image"))
        };

        Func<Task> act = () => service.SavePredictionAsync(10, request);

        await act.Should().ThrowAsync<PredictionDraftNotFoundException>()
            .WithMessage("*imagen no corresponde*");
    }

    [Fact]
    public async Task SavePredictionAsync_ValidDraftAndImage_PersistsPredictionAndRemovesDraft()
    {
        byte[] imageBytes = Encoding.UTF8.GetBytes("matching-image");
        string imageHash = Convert.ToHexString(SHA256.HashData(imageBytes));
        Guid draftId = Guid.NewGuid();

        var stored = new StoredPredictionDraft(10, imageHash, "Lunar", "Sin riesgo aparente.", 0.15m, "Lunar", 0.95m);
        _draftCacheMock.Setup(c => c.Get(10, draftId)).Returns(stored);
        _storageMock.Setup(s => s.UploadPredictionImageAsync(10, It.IsAny<IFormFile>()))
            .ReturnsAsync("10/pred-1.jpg");
        _storageMock.Setup(s => s.GetPredictionImageSignedUrlAsync("10/pred-1.jpg", It.IsAny<int>()))
            .ReturnsAsync("https://signed.example/10/pred-1.jpg");
        _predictionRepoMock.Setup(r => r.CreateAsync(It.IsAny<Prediction>()))
            .ReturnsAsync((Prediction p) => p);
        _mapperMock.Setup(m => m.Map<PredictionHistoryItemDto>(It.IsAny<Prediction>()))
            .Returns((Prediction p) => new PredictionHistoryItemDto
            {
                PredictionId = 99,
                SkinDisease = p.SkinDisease,
                AiFeedback = p.AiFeedback,
                PercentDangerLevel = p.PercentDangerLevel,
                ImageUrl = p.ImageUrl
            });

        PredictionService service = CreateService();
        var request = new SavePredictionRequestDto
        {
            PredictionDraftId = draftId,
            File = CreateFormFile(imageBytes),
            Zone = "torso",
            State = "Jalisco",
            City = "Guadalajara",
            Age = 28
        };

        PredictionHistoryItemDto result = await service.SavePredictionAsync(10, request);

        result.SkinDisease.Should().Be("Lunar");
        result.ImageUrl.Should().Be("https://signed.example/10/pred-1.jpg");
        _predictionRepoMock.Verify(r => r.CreateAsync(It.Is<Prediction>(p =>
            p.UserProfileId == 10 &&
            p.SkinDisease == "Lunar" &&
            p.ImageUrl == "10/pred-1.jpg")), Times.Once);
        _draftCacheMock.Verify(c => c.Remove(draftId), Times.Once);
    }

    [Fact]
    public async Task UpdateReviewAsync_NotFound_ThrowsKeyNotFoundException()
    {
        _predictionRepoMock.Setup(r => r.GetByIdAsync(999)).ReturnsAsync((Prediction?)null);

        PredictionService service = CreateService();

        Func<Task> act = () => service.UpdateReviewAsync(1, 999, true);

        await act.Should().ThrowAsync<KeyNotFoundException>();
    }

    [Fact]
    public async Task UpdateReviewAsync_DifferentUser_ThrowsUnauthorizedAccessException()
    {
        var prediction = new Prediction
        {
            PredictionId = 5,
            SkinDisease = "Acne",
            ImageUrl = "img.jpg",
            AiFeedback = "Ok",
            PercentDangerLevel = 0.2m,
            Zone = "rostro",
            State = "Jalisco",
            City = "Guadalajara",
            Symptoms = "",
            AdditionalInfo = "",
            Age = 20,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            UserProfileId = 77,
            UserProfile = null!
        };
        _predictionRepoMock.Setup(r => r.GetByIdAsync(5)).ReturnsAsync(prediction);

        PredictionService service = CreateService();

        Func<Task> act = () => service.UpdateReviewAsync(1, 5, true);

        await act.Should().ThrowAsync<UnauthorizedAccessException>();
    }

    [Fact]
    public async Task DeletePredictionAsync_ValidOwner_DeletesStorageImageAndRepositoryEntity()
    {
        var prediction = new Prediction
        {
            PredictionId = 12,
            SkinDisease = "Sarna",
            ImageUrl = "5/sarna.jpg",
            AiFeedback = "Consultar",
            PercentDangerLevel = 0.6m,
            Zone = "brazos",
            State = "Jalisco",
            City = "Zapopan",
            Symptoms = "picazon",
            AdditionalInfo = "",
            Age = 30,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow,
            UserProfileId = 5,
            UserProfile = null!
        };
        _predictionRepoMock.Setup(r => r.GetByIdAsync(12)).ReturnsAsync(prediction);

        PredictionService service = CreateService();

        await service.DeletePredictionAsync(5, 12);

        _storageMock.Verify(s => s.DeletePredictionImageAsync("5/sarna.jpg"), Times.Once);
        _predictionRepoMock.Verify(r => r.DeleteAsync(12), Times.Once);
    }
}
