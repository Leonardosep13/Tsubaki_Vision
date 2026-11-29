using backend.Data;
using Microsoft.EntityFrameworkCore;

Console.WriteLine("[MigrationRunner] Iniciando ejecución de migraciones EF Core...");

var dbHost = Environment.GetEnvironmentVariable("DB_HOST") ?? "localhost";
var dbPort = Environment.GetEnvironmentVariable("DB_PORT") ?? "5432";
var dbName = Environment.GetEnvironmentVariable("DB_NAME") ?? "postgres";
var dbUser = Environment.GetEnvironmentVariable("DB_USER") ?? "postgres";
var dbPassword = Environment.GetEnvironmentVariable("DB_PASSWORD") ?? "";

var postgresConnection =
    $"Host={dbHost};Port={dbPort};Database={dbName};Username={dbUser};Password={dbPassword};SSL Mode=Require;Trust Server Certificate=true;";

Console.WriteLine($"[MigrationRunner] Conectando a PostgreSQL en {dbHost}:{dbPort}/{dbName}...");

try
{
    var optionsBuilder = new DbContextOptionsBuilder<ApplicationDbContext>();
    optionsBuilder.UseNpgsql(postgresConnection);

    using var context = new ApplicationDbContext(optionsBuilder.Options);
    context.Database.Migrate();

    Console.WriteLine("[MigrationRunner] Migraciones aplicadas correctamente.");
    return 0;
}
catch (Exception ex)
{
    Console.Error.WriteLine($"[MigrationRunner] Error al aplicar migraciones: {ex}");
    return 1;
}
