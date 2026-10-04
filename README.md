# Tsubaki Vision

Aplicación full-stack de apoyo a la predicción de enfermedades dermatológicas. El usuario sube una
foto de una lesión de piel junto con datos clínicos básicos (zona, edad,
síntomas) y recibe una opinión generada por un modelo de clasificación de
imágenes (EfficientNetB3) enriquecida con una explicación en lenguaje natural
(Gemini). **No sustituye una consulta médica profesional.**

## Objetivos del proyecto

- Ofrecer una primera orientación no vinculante sobre posibles condiciones
  dermatológicas (Acné, Carcinomas Epidérmicos, Lunar, Melanoma, Sarna) a
  partir de una imagen.
- Mantener un historial de predicciones por usuario autenticado, asociado a su
  perfil.
- Separar claramente responsabilidades entre presentación (`frontend`),
  reglas de negocio/persistencia (`backend`) e inferencia de ML (`models`),
  de forma que cada servicio se pueda desarrollar, testear y desplegar de
  forma independiente.

## Servicios

Aplicación compuesta por tres servicios independientes:

| Servicio | Tecnología | Puerto | Responsabilidad |
|---|---|---|---|
| [`backend`](docs/backend.md) | .NET 10 / ASP.NET Core | 8080 | Auth, perfiles, historial de predicciones, orquestación hacia `models` y Supabase Storage |
| [`frontend`](docs/frontend.md) | Next.js 15 / npm | 3000 | UI, sesión de usuario, consumo del `backend` |
| [`models`](docs/models.md) | Python 3.12 / FastAPI + TensorFlow | 8000 | Inferencia del clasificador de imágenes + generación de opinión con Gemini |

Cada servicio tiene su propio documento en [`docs/`](docs/) con su estructura
de carpetas, reglas de arquitectura y prohibiciones específicas. Este README
cubre solo lo común al repositorio completo.

## Arquitectura general

```mermaid
flowchart LR
    U[Usuario] --> FE[frontend - Next.js]
    FE -->|REST /api| BE[backend - ASP.NET Core]
    BE -->|REST /predict| ML[models - FastAPI + TensorFlow]
    BE -->|Auth + Storage| SB[(Supabase)]
    FE -->|Auth directa| SB
```

- `frontend` nunca llama directamente a `models`; todo pasa por `backend`.
- `backend` es el único servicio con permisos de escritura sobre la base de
  datos (Postgres/Supabase) y sobre el bucket de Storage.
- `models` es un servicio sin estado (stateless): no conoce usuarios, no
  persiste nada, solo recibe una imagen y devuelve una predicción/opinión.

## Reglas de arquitectura (repo-wide)

- **Independencia de servicios**: ningún servicio importa código de otro
  (no compartir carpetas `Models`/`Dtos`/`types` entre `backend`, `frontend`
  y `models`). La única forma de comunicación es HTTP.
- **Contratos explícitos**: cualquier cambio en un endpoint (request/response)
  debe reflejarse a la vez en el servicio que lo expone y en quien lo consume
  (p. ej. `PredictionRequestDto` en `backend` ↔ `predictions.ts` en
  `frontend`; el body de `/predict` en `models` ↔ lo que arma
  `PredictionService.cs` en `backend`).
- **Secretos fuera del repo**: credenciales, API keys y connection strings
  van en `.env` / `appsettings.*.json` no versionados. Nunca hardcodear
  claves de Supabase, Gemini, etc.
- **Documentar decisiones no obvias**: si algo no es evidente leyendo el
  código (p. ej. por qué se necesita `LD_LIBRARY_PATH` para GPU), se anota en
  el README del servicio correspondiente, no solo en un commit message.

## Prohibido (repo-wide)

- ❌ Commitear archivos `.env`, claves privadas, tokens o el modelo `.keras`.
- ❌ Añadir dependencias cruzadas entre servicios (p. ej. que `frontend`
  importe tipos de `backend`, o que `models` dependa de EF Core).
- ❌ Que `frontend` llame directamente al servicio `models` saltándose el
  `backend`.
- ❌ Subir cambios que rompan `docker-up.sh` / `docker-up.ps1` sin probarlos
  con `./docker-up.sh up --build`.
- ❌ Mezclar lógica de negocio en controladores/endpoints (ver reglas
  específicas de cada servicio).

---

## Docker (solo Models)

Todo el stack (frontend, backend, models y Caddy como reverse proxy con HTTPS) corre con Docker Compose.

### Requisitos
- [Docker](https://docs.docker.com/get-docker/) con Compose v2

### Configuración previa

1. Copia y completa los `.env` de cada servicio y el de la raíz:
   `cp .env.example .env && cp backend/.env.example backend/.env && cp frontend/.env.example frontend/.env && cp models/.env.example models/.env`
2. Define `MODELS_API_KEY` en el `.env` de la raíz (`openssl rand -base64 32`).
3. Coloca el modelo `.keras` en `models/model/` (se copia a la imagen en el build).
4. En producción: `SITE_DOMAIN=tudominio.com` y `HSTS_MAX_AGE=31536000`
   (DNS apuntando al servidor, puertos 80/443 abiertos).

El backend aplica las migraciones de EF Core al arrancar (`APPLY_MIGRATIONS=true`,
pensado para una única réplica) y `ASPNETCORE_ENVIRONMENT` está fijado a `Production`
en `docker-compose.yml`: nunca lo cambies a `Development` en un servidor.

### Levantar el stack

```bash
./docker-up.sh up --build
```

En Windows (PowerShell), usa el equivalente:

```powershell
.\docker-up.ps1 up --build
```

Ambos scripts detectan si hay una GPU NVIDIA usable (driver + `nvidia-container-toolkit`
configurado en Docker, o soporte GPU de Docker Desktop en Windows) y en ese caso
agregan automáticamente `docker-compose.gpu.yml` para exponerla al contenedor.
Si no hay GPU o no está configurado el runtime, corren normalmente en CPU.
También puedes usar `docker compose up --build` directamente para forzar CPU, o
`docker compose -f docker-compose.yml -f docker-compose.gpu.yml up --build`
para forzar GPU.

### Modo desarrollo (hot reload)

`docker-compose.dev.yml` monta el código por volumen para que los cambios se reflejen sin reconstruir:
frontend con `next dev`, backend con `dotnet watch` y models con `uvicorn --reload`.

```bash
./docker-up.sh --dev up --build       # Windows: .\docker-up.ps1 --dev up --build
```

Sólo hace falta `--build` al cambiar dependencias (`package.json`, `.csproj`, `requirements.txt`);
en el frontend recrea además los volúmenes con `docker compose -f docker-compose.yml -f docker-compose.dev.yml down -v`.

### Comandos útiles

```bash
# Levantar en segundo plano
./docker-up.sh up -d --build          # Windows: .\docker-up.ps1 up -d --build

# Ver logs
docker compose logs -f models   # o backend / frontend / caddy

# Parar
docker compose down
```

### URLs

- App completa (Caddy): https://localhost (o `https://$SITE_DOMAIN`)
- Backend y models no se exponen al host; sólo son accesibles a través de Caddy / la red interna.

---

## Ejecución local

### Requisitos

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js 20+](https://nodejs.org) y [npm](https://www.npmjs.com/)
- [Python 3.12](https://www.python.org/downloads/)

### 1 · Backend

```bash
cd backend
dotnet restore
dotnet run
# → http://localhost:8080
```

### 2 · Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

### 3 · Models

```bash
cd models

# Crear y activar entorno virtual
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate

# Instalar dependencias
pip install -r requirements.txt

# Copiar y configurar variables de entorno
cp .env.example .env             # edita los valores si es necesario

# Arrancar el servidor
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
# → http://localhost:8000
```

> **Nota:** El modelo `.keras` no está incluido en el repositorio (`.gitignore`).
> Colócalo en `models/model/` antes de arrancar el servicio.
