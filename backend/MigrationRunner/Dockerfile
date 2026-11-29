# syntax=docker/dockerfile:1

# ─── Stage 1: build ───────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copiar los csproj primero para aprovechar la caché de capas
COPY backend.csproj ./
COPY MigrationRunner/MigrationRunner.csproj ./MigrationRunner/
RUN dotnet restore MigrationRunner/MigrationRunner.csproj

# Copiar el resto del código y publicar
COPY . .
RUN dotnet publish MigrationRunner/MigrationRunner.csproj \
      --configuration Release \
      --no-restore \
      --output /app/publish

# ─── Stage 2: runtime ─────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runner
WORKDIR /app

COPY --from=build --chown=app:app /app/publish ./

USER app

ENV DOTNET_RUNNING_IN_CONTAINER=true

ENTRYPOINT ["dotnet", "MigrationRunner.dll"]
