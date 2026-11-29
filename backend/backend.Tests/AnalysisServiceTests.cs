using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using backend.Models.Dtos.AnalysisDtos;
using backend.Services;
using FluentAssertions;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Logging.Abstractions;
using Moq;
using Moq.Protected;

namespace backend.Tests;

public class AnalysisServiceTests
{
    private readonly Mock<IMexicoLocationService> _locationsMock = new();
    private readonly Mock<HttpMessageHandler> _httpHandlerMock = new();
    private readonly IConfiguration _configuration;

    public AnalysisServiceTests()
    {
        _configuration = new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["FastApi:BaseUrl"] = "http://models.test:8000"
            })
            .Build();
    }

    private AnalysisService CreateService(AnalysisExplanationCache? cache = null)
    {
        var httpClient = new HttpClient(_httpHandlerMock.Object);
        var validator = new AnalysisSummaryValidator(_locationsMock.Object);
        return new AnalysisService(
            httpClient,
            _configuration,
            validator,
            cache ?? new AnalysisExplanationCache(),
            NullLogger<AnalysisService>.Instance);
    }

    private static JsonElement ParseJson(string json)
        => JsonDocument.Parse(json).RootElement.Clone();

    [Fact]
    public async Task ExplainAsync_NonObjectSummary_ThrowsArgumentException()
    {
        AnalysisService service = CreateService();
        JsonElement invalid = ParseJson("[1, 2, 3]");

        Func<Task> act = () => service.ExplainAsync(invalid);

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*objeto JSON*");
    }

    [Fact]
    public async Task ExplainAsync_UnsupportedTemplate_ThrowsArgumentException()
    {
        AnalysisService service = CreateService();
        JsonElement invalid = ParseJson("""{"template": "unknown_template", "rowCount": 5}""");

        Func<Task> act = () => service.ExplainAsync(invalid);

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*plantilla*");
    }

    [Fact]
    public async Task ExplainAsync_ValidSummary_CallsModelsCachesAndReturnsExplanation()
    {
        using var cache = new AnalysisExplanationCache();
        JsonElement summary = ParseJson("""{"template": "geographic", "rowCount": 120, "topDisease": "Acne"}""");

        _httpHandlerMock.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.Is<HttpRequestMessage>(req =>
                    req.Method == HttpMethod.Post &&
                    req.RequestUri!.ToString() == "http://models.test:8000/analysis/explain"),
                ItExpr.IsAny<CancellationToken>())
            .ReturnsAsync(new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = JsonContent.Create(new { explanation = "Predomina Acne.", model = "gemini-3.6-flash" })
            });

        AnalysisService service = CreateService(cache);

        ExplanationDto first = await service.ExplainAsync(summary);
        ExplanationDto second = await service.ExplainAsync(summary);

        first.Explanation.Should().Be("Predomina Acne.");
        first.Model.Should().Be("gemini-3.6-flash");
        first.Cached.Should().BeFalse();

        second.Explanation.Should().Be("Predomina Acne.");
        second.Cached.Should().BeTrue();

        _httpHandlerMock.Protected().Verify(
            "SendAsync",
            Times.Once(),
            ItExpr.IsAny<HttpRequestMessage>(),
            ItExpr.IsAny<CancellationToken>());
    }

    [Fact]
    public async Task ExplainAsync_ModelsReturnsErrorStatus_ThrowsInvalidOperationException()
    {
        JsonElement summary = ParseJson("""{"template": "timeseries", "rowCount": 10}""");

        _httpHandlerMock.Protected()
            .Setup<Task<HttpResponseMessage>>(
                "SendAsync",
                ItExpr.IsAny<HttpRequestMessage>(),
                ItExpr.IsAny<CancellationToken>())
            .ReturnsAsync(new HttpResponseMessage(HttpStatusCode.BadGateway)
            {
                Content = new StringContent("Upstream error")
            });

        AnalysisService service = CreateService();

        Func<Task> act = () => service.ExplainAsync(summary);

        await act.Should().ThrowAsync<InvalidOperationException>()
            .WithMessage("*502*");
    }

    [Fact]
    public async Task CompareAsync_MissingRequiredBlock_ThrowsArgumentException()
    {
        AnalysisService service = CreateService();
        JsonElement missingComparability = ParseJson("""{"template": "geographic", "a": {}, "b": {}}""");

        Func<Task> act = () => service.CompareAsync(missingComparability);

        await act.Should().ThrowAsync<ArgumentException>()
            .WithMessage("*comparability*");
    }
}
