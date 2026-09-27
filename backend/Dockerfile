# syntax=docker/dockerfile:1

# ─── Stage 1: build ───────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src

# Copiar sólo el csproj primero para aprovechar la caché de capas
COPY backend.csproj ./
RUN dotnet restore backend.csproj

# Copiar el resto del código y publicar
COPY . .
RUN dotnet publish backend.csproj \
      --configuration Release \
      --no-restore \
      --output /app/publish

# ─── Stage 2: runtime ─────────────────────────────────────────────────────────
FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runner
WORKDIR /app

# Instalar wget/curl para los healthchecks antes de cambiar de usuario
USER root
RUN apt-get update && apt-get install -y --no-install-recommends wget curl && rm -rf /var/lib/apt/lists/*

# Las imágenes oficiales de .NET ya incluyen un usuario sin privilegios llamado "app" (UID 1654)
COPY --from=build --chown=app:app /app/publish ./

USER app

# Puerto HTTP de Kestrel (sin HTTPS dentro de Docker; el reverse-proxy lo maneja)
EXPOSE 5217

ENV ASPNETCORE_URLS=http://+:5217 \
    ASPNETCORE_ENVIRONMENT=Production \
    DOTNET_RUNNING_IN_CONTAINER=true

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD wget -qO- http://localhost:5217/health || exit 1

ENTRYPOINT ["dotnet", "backend.dll"]
