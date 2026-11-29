using backend.Repository;
using backend.Services;
using backend.Data;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using System.Security.Claims;
using System.Threading.RateLimiting;

var isDevelopment = string.Equals(
    Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT"),
    "Development",
    StringComparison.OrdinalIgnoreCase);

// El archivo .env sólo se usa en desarrollo; en producción mandan las variables del entorno.
var envPath = Path.Combine(Directory.GetCurrentDirectory(), ".env");

if (isDevelopment && File.Exists(envPath))
{
    foreach (var line in File.ReadAllLines(envPath))
    {
        if (string.IsNullOrWhiteSpace(line) || line.StartsWith('#'))
        {
            continue;
        }

        var parts = line.Split('=', 2);
        if (parts.Length == 2)
        {
            Environment.SetEnvironmentVariable(parts[0].Trim(), parts[1].Trim());
        }
    }
}

var builder = WebApplication.CreateBuilder(args);

var dbHost = Environment.GetEnvironmentVariable("DB_HOST") ?? "localhost";
var dbPort = Environment.GetEnvironmentVariable("DB_PORT") ?? "5432";
var dbName = Environment.GetEnvironmentVariable("DB_NAME") ?? "postgres";
var dbUser = Environment.GetEnvironmentVariable("DB_USER") ?? "postgres";
var dbPassword = Environment.GetEnvironmentVariable("DB_PASSWORD") ?? "";
var supabaseUrl = Environment.GetEnvironmentVariable("SUPABASE_URL");
var supabaseServiceRoleKey = Environment.GetEnvironmentVariable("SUPABASE_SERVICE_ROLE_KEY");
var frontendOriginsRaw = Environment.GetEnvironmentVariable("FRONTEND_ORIGINS")
                         ?? (isDevelopment ? "http://localhost:3000" : string.Empty);
var frontendOrigins = frontendOriginsRaw
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

if (frontendOrigins.Length == 0)
{
    throw new InvalidOperationException("FRONTEND_ORIGINS es obligatoria fuera de Development.");
}
var postgresConnection =
    $"Host={dbHost};Port={dbPort};Database={dbName};Username={dbUser};Password={dbPassword};SSL Mode=Require;Trust Server Certificate=true;";

builder.Services.AddDbContext<ApplicationDbContext>(options =>
    options.UseNpgsql(postgresConnection)
);

builder.Services
    .AddAuthentication()
    .AddJwtBearer(JwtBearerDefaults.AuthenticationScheme, options =>
    {
        if (!string.IsNullOrWhiteSpace(supabaseUrl))
        {
            options.Authority = $"{supabaseUrl}/auth/v1";
        }

        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = !string.IsNullOrWhiteSpace(supabaseUrl),
            ValidIssuer = $"{supabaseUrl}/auth/v1",
            ValidateAudience = true,
            ValidAudience = "authenticated",
            ValidateLifetime = true,
            ClockSkew = TimeSpan.Zero
        };

        options.Events = new JwtBearerEvents
        {
            OnMessageReceived = context =>
            {
                if (context.Request.Cookies.TryGetValue("auth_token", out var token))
                {
                    context.Token = token;
                }
                return Task.CompletedTask;
            }
        };
    });

builder.Services.AddAuthorization();
builder.Services.AddControllers(options =>
    options.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true);
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddAutoMapper(typeof(Program).Assembly);
builder.Services.AddStackExchangeRedisCache(options =>
{
    options.Configuration = Environment.GetEnvironmentVariable("REDIS_CONNECTION") ?? "localhost:6379";
});
builder.Services.AddSingleton<IMexicoLocationService, MexicoLocationService>();
builder.Services.AddSingleton<IPredictionDraftCache, RedisPredictionDraftCache>();
builder.Services.AddSingleton<AnalysisSummaryValidator>();
builder.Services.AddSingleton<IAnalysisExplanationCache, RedisAnalysisExplanationCache>();
builder.Services.AddScoped<IUserProfileRepository, UserProfileRepository>();
builder.Services.AddScoped<IUserProfileService, UserProfileService>();
builder.Services.AddScoped<IPredictionRepository, PredictionRepository>();
builder.Services.AddSingleton(new PredictionDataOptions(Environment.GetEnvironmentVariable("PREDICTION_DATA_TABLE_PREFIX")));
builder.Services.AddScoped<IPredictionDataRepository, PredictionDataRepository>();
builder.Services.AddScoped<IPredictionDataService, PredictionDataService>();
builder.Services.AddSingleton(new SupabaseStorageOptions
{
    Url = supabaseUrl ?? string.Empty,
    ServiceRoleKey = supabaseServiceRoleKey ?? string.Empty
});
builder.Services.AddHttpClient<ISupabaseStorageService, SupabaseStorageService>();
var modelsApiKey = Environment.GetEnvironmentVariable("MODELS_API_KEY");
builder.Services.AddHttpClient<IPredictionService, PredictionService>(client =>
{
    if (!string.IsNullOrWhiteSpace(modelsApiKey))
    {
        client.DefaultRequestHeaders.Add("X-API-Key", modelsApiKey);
    }
});

builder.Services.AddHttpClient<IChatService, ChatService>(client =>
{
    if (!string.IsNullOrWhiteSpace(modelsApiKey))
    {
        client.DefaultRequestHeaders.Add("X-API-Key", modelsApiKey);
    }
});

builder.Services.AddHttpClient<IAnalysisService, AnalysisService>(client =>
{
    if (!string.IsNullOrWhiteSpace(modelsApiKey))
    {
        client.DefaultRequestHeaders.Add("X-API-Key", modelsApiKey);
    }

    // Menor que el response_header_timeout de Caddy (90 s) para responder con un error propio.
    client.Timeout = TimeSpan.FromSeconds(75);
});

builder.Services.AddSwaggerGen(options =>
{
    options.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
    {
        Description = "Token JWT generado por Supabase.",
        Name = "Authorization",
        In = ParameterLocation.Header,
        Type = SecuritySchemeType.Http,
        Scheme = "Bearer"
    });
    options.AddSecurityRequirement(document => new OpenApiSecurityRequirement
    {
        [new OpenApiSecuritySchemeReference("Bearer", document)] = []
    });
});

builder.Services.AddCors(options =>
{
    options.AddPolicy("Frontend", policy =>
    {
        policy
            .WithOrigins(frontendOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()
            .AllowCredentials();
    });
});

builder.Services.AddHealthChecks();

builder.Logging.AddJsonConsole();

// Detrás de Caddy, la IP real del cliente llega en X-Forwarded-For.
builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

static string RateLimitKey(HttpContext context) =>
    context.User.FindFirstValue(ClaimTypes.NameIdentifier)
    ?? context.User.FindFirstValue("sub")
    ?? context.Connection.RemoteIpAddress?.ToString()
    ?? "anonymous";

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
        context.Request.Path.StartsWithSegments("/health")
            ? RateLimitPartition.GetNoLimiter("health")
            : RateLimitPartition.GetFixedWindowLimiter(RateLimitKey(context), _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    // La exportacion CSV recorre muchas filas: limite estricto por usuario.
    options.AddPolicy("export", context =>
        RateLimitPartition.GetFixedWindowLimiter(RateLimitKey(context), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 6,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));

    // /predict dispara inferencia ML y una llamada a Gemini: límite más estricto.
    options.AddPolicy("predict", context =>
        RateLimitPartition.GetFixedWindowLimiter(RateLimitKey(context), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 10,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));

    // /api/admin/analysis/explain llama a Gemini: limite estricto por usuario.
    options.AddPolicy("explain", context =>
        RateLimitPartition.GetFixedWindowLimiter(RateLimitKey(context), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 5,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));

    // /chat llama a Gemini para responder preguntas del asistente virtual.
    options.AddPolicy("chat", context =>
        RateLimitPartition.GetFixedWindowLimiter(RateLimitKey(context), _ => new FixedWindowRateLimiterOptions
        {
            PermitLimit = 20,
            Window = TimeSpan.FromMinutes(1),
            QueueLimit = 0
        }));
});

var app = builder.Build();

var predictionDataOptions = app.Services.GetRequiredService<PredictionDataOptions>();
if (predictionDataOptions.IsOverridden)
{
    app.Logger.LogWarning("Las consultas de datos leen la tabla \"{Table}\" en lugar de \"Predictions\".", predictionDataOptions.PredictionsTable);
}

if (string.Equals(Environment.GetEnvironmentVariable("APPLY_MIGRATIONS"), "true", StringComparison.OrdinalIgnoreCase))
{
    using var scope = app.Services.CreateScope();
    scope.ServiceProvider.GetRequiredService<ApplicationDbContext>().Database.Migrate();
}

// Manejador global: cualquier excepción no controlada se registra en el log y el
// cliente sólo recibe un mensaje genérico (sin stack traces ni detalles internos).
// Se registra también en Development para que el comportamiento sea igual al de producción.
app.UseExceptionHandler(errorApp => errorApp.Run(async context =>
{
    var feature = context.Features.Get<IExceptionHandlerFeature>();
    if (feature?.Error is not null)
    {
        app.Logger.LogError(feature.Error, "Excepción no controlada en {Method} {Path}",
            context.Request.Method, context.Request.Path);
    }

    context.Response.StatusCode = StatusCodes.Status500InternalServerError;
    context.Response.ContentType = "application/json";
    await context.Response.WriteAsJsonAsync(new
    {
        message = "Ocurrió un error inesperado. Intenta de nuevo más tarde."
    });
}));

app.UseForwardedHeaders();

if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    app.UseSwaggerUI();
}

app.UseCors("Frontend");
app.UseAuthentication();
app.UseAuthorization();
app.UseRateLimiter();

app.MapControllers();
app.MapHealthChecks("/health");
app.Run();
       