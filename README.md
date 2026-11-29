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
- Reunir datos de calidad (catálogos cerrados, resultado de la IA controlado por el servidor y revisión profesional)
  que permitan análisis, detección de patrones y minería de datos de forma anónima.
- Separar claramente responsabilidades entre presentación (`frontend`),
  reglas de negocio/persistencia (`backend`) e inferencia de ML (`models`),
  de forma que cada servicio se pueda desarrollar, testear y desplegar de
  forma independiente.

## Funcionalidades principales

- **Predicción**: el usuario sube una foto y datos básicos (zona del cuerpo, ubicación en México y **síntomas
  elegidos de un catálogo cerrado**) y recibe una opinión; puede guardarla en su historial.
- **Historial**: filtros, detalle, descarga en PDF y **revisión profesional** (el usuario indica si la predicción
  fue correcta según un profesional, lo que da una referencia real para medir la precisión del modelo).
- **Administración** (rol `admin`): gestión de usuarios y la vista **Consulta de predicciones** con cinco
  plantillas anónimas y agregadas (geográfica, series temporales, síntomas × enfermedad, calidad del modelo y perfil por
  edad), con filtros,
  paginación y **descarga en CSV** o en **paquete .zip** (CSV + filtros usados).
- **Dashboard de Análisis** (admin): carga y valida en el navegador los paquetes descargados y muestra gráficas
  (geográfico, series temporales, síntomas, calidad del modelo y perfil por edad) con un botón para que **la IA (Gemini) explique los patrones** a partir de un resumen
  agregado (nunca filas). También permite **comparar dos análisis** de la misma plantilla (las diferencias las calcula el
  código y Gemini explica las discrepancias, empezando por qué tan comparables son).
- **Asistente virtual**: un chatbot (Gemini) que responde dudas de uso de la app a partir del **manual de usuario**
  (`docs/user-manual.md`, con copia en `models/docs/`).
- **Calidad de datos en la entrada**: síntomas, zona, ubicación y enfermedad se restringen a valores canónicos, y
  el backend guarda el resultado de la IA que él mismo recibió (no el que reenvía el navegador).
- **Datos de prueba**: scripts SQL para llenar tablas `TESTING_*` con 200 000 predicciones sintéticas y medir
  latencias sin tocar los datos reales.

## Servicios

Aplicación compuesta por tres servicios independientes:

| Servicio | Tecnología | Puerto | Responsabilidad |
|---|---|---|---|
| [`backend`](docs/backend.md) | .NET 10 / ASP.NET Core | 8080 | Auth, perfiles, historial de predicciones, revisión profesional, plantillas de análisis y CSV (admin), orquestación hacia `models` y Supabase Storage |
| [`frontend`](docs/frontend.md) | Next.js 15 / npm | 3000 | UI, sesión de usuario, consumo del `backend`, vista Consulta de predicciones (admin) |
| [`models`](docs/models.md) | Python 3.12 / FastAPI + TensorFlow | 8000 | Inferencia del clasificador de imágenes + generación de opinión con Gemini |

Cada servicio tiene su propio documento en [`docs/`](docs/) con su estructura
de carpetas, reglas de arquitectura y prohibiciones específicas. Este README
cubre solo lo común al repositorio completo.

## Documentación

| Documento | Contenido |
|---|---|
| [`docs/backend.md`](docs/backend.md) | Arquitectura, endpoints, flujo de predicción, modelo de datos, catálogos, rate limiting |
| [`docs/frontend.md`](docs/frontend.md) | Rutas, formulario de predicción, revisión profesional, vista de análisis |
| [`docs/models.md`](docs/models.md) | Servicio de inferencia: endpoints `/predict`, `/analysis/explain` y `/analysis/compare`, normalización de la enfermedad, configuración |
| [`docs/analisis-de-datos.md`](docs/analisis-de-datos.md) | Plantillas de análisis, patrones que permite encontrar cada una, API, CSV y paquete .zip, Dashboard de Análisis, datos de prueba |
| [`docs/user-manual.md`](docs/user-manual.md) | Manual de usuario; **también es la fuente de conocimiento del chatbot** (mantener idéntica la copia `models/docs/user-manual.md`) |
| [`docs/setup-y-despliegue.md`](docs/setup-y-despliegue.md) | Desarrollo local, Docker, despliegue en Azure, operación, troubleshooting y datos de prueba |
| [`scripts/testing-data/`](scripts/testing-data) | Scripts SQL para crear y llenar las tablas `TESTING_*` |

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
- **Catálogos sincronizados**: los catálogos de síntomas, zonas, ubicación y clases de enfermedad existen en el
  frontend y en el backend (`frontend/lib/symptoms.ts` ↔ `backend/Services/SymptomCatalog.cs`,
  `SKIN_ZONE_OPTIONS` ↔ `ZoneCatalog.cs`, `mexico-locations.json` en ambos, `CLASS_NAMES` de `models` ↔
  `frontend/lib/skin-disease.ts`). Un cambio se hace en todos a la vez; el backend siempre valida.
- **Manual de usuario = conocimiento del chatbot**: al agregar o cambiar una función visible para el usuario, actualiza
  `docs/user-manual.md` y su copia `models/docs/user-manual.md` (deben ser idénticas). El contenido solo para
  administradores se envuelve entre `<!-- ADMIN:START -->` y `<!-- ADMIN:END -->`: el chatbot lo omite del prompt para
  usuarios normales (ver [`docs/models.md`](docs/models.md#post-chat)).
- **Datos anónimos para análisis**: las plantillas de análisis solo leen la tabla `Predictions` y nunca incluyen
  datos personales, imágenes ni texto libre.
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
- ❌ Dejar `PREDICTION_DATA_TABLE_PREFIX` definido en producción (solo para pruebas de volumen).
- ❌ Ejecutar los scripts de `scripts/testing-data/` esperando que modifiquen datos reales: solo tocan tablas
  `TESTING_*` (y el script `02` borra su contenido).
- ❌ Mezclar lógica de negocio en controladores/endpoints (ver reglas
  específicas de cada servicio).

---

## Análisis de datos y datos de prueba

La vista **Consulta de predicciones** (`/data`, solo admin) consulta y descarga en CSV datos anonimizados de las
predicciones. Plantillas, filtros, formato del CSV, qué patrones permite encontrar cada análisis y sus
precauciones están en [`docs/analisis-de-datos.md`](docs/analisis-de-datos.md).

Para probarla con volumen sin tocar datos reales:

1. Ejecuta en Supabase, en orden, `scripts/testing-data/01_create_testing_tables.sql` y
   `02_seed_testing_data.sql` (crea y llena `TESTING_UserProfiles` y `TESTING_Predictions` con 200 000 predicciones
   sintéticas con patrones plantados).
2. En `backend/.env` define `PREDICTION_DATA_TABLE_PREFIX=TESTING_` y reinicia el backend.
3. Cuando termines, deja la variable vacía y, si quieres, ejecuta `03_drop_testing_tables.sql`.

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

Las migraciones de EF Core se ejecutan en un contenedor separado (`migrations` / `MigrationRunner`) que corre antes de que arranque el backend, evitando colisiones al escalar a múltiples réplicas. `ASPNETCORE_ENVIRONMENT` está fijado a `Production`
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
