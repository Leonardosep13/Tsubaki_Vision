## Alcance de este manual

Guía para instalar, configurar, ejecutar, probar, desplegar y operar Tsubaki Vision. Resume y verifica contra el código la información de `README.md` y `docs/setup-y-despliegue.md`; donde ambos difieren, prevalece lo que hace el código (ver TV-12).

## Requisitos

| Componente | Versión según el código | Uso |
|---|---|---|
| Git | Cualquiera reciente | Obtener el código. |
| .NET SDK | 10 (`net10.0`) | Backend local. |
| Node.js y Yarn | Node 22 (imagen Docker) y Yarn 1.22.22 (`packageManager`) | Frontend local. |
| Python | 3.12 | Servicio `models` local. |
| Docker Engine + Compose v2 | Reciente | Ejecución completa y producción. |
| Cuenta de Supabase | — | Auth, PostgreSQL y Storage (buckets `profile-pictures` y `predictions`). |
| Clave de Gemini | Google AI Studio | Opiniones, explicaciones y asistente. |
| Modelo `derma_classifier_best.keras` | Generado con el repositorio `CNN-BasedSkinDiseaseClassifier` (TV-13) | No está en Git; se coloca en `models/model/`. Conviene copiar también `model_metadata.json` y registrar su SHA-256 para saber qué versión está desplegada. |
| GPU NVIDIA (opcional) | Driver + `nvidia-container-toolkit` | Acelera la inferencia; sin ella funciona en CPU. |

### Dependencias principales

| Servicio | Paquetes (versión declarada) |
|---|---|
| frontend | `next` ^16.2.11, `react`/`react-dom` 19.2.4, `@supabase/supabase-js` ^2.110.7, `jspdf` ^4.2.1, `fflate` ^0.8.1, `react-easy-crop` ^6.2.3, `sweetalert2` ^11.26.25, Tailwind CSS 4, TypeScript 5, ESLint 9 |
| backend | `AutoMapper` 13.0.1, `Microsoft.AspNetCore.Authentication.JwtBearer` 10.0.10, `Npgsql.EntityFrameworkCore.PostgreSQL` 10.0.3, `Microsoft.EntityFrameworkCore.Design` 10.0.10, `Swashbuckle.AspNetCore` 10.2.3 |
| models | `fastapi` 0.115.2, `uvicorn` 0.32.0, `tensorflow[and-cuda]` 2.21.0, `numpy` 2.4.6, `pillow` 12.2.0, `python-multipart` 0.0.9, `google-genai` 1.31.0 |

## Estructura del repositorio

| Ruta | Contenido |
|---|---|
| `backend/` | API ASP.NET Core (`Program.cs`, `Controllers/`, `Services/`, `Repository/`, `Models/`, `Data/`, `Migrations/`), Dockerfiles. |
| `frontend/` | Aplicación Next.js (`app/`, `lib/`, `public/`), Dockerfiles. |
| `models/` | API FastAPI (`main.py`, `app/`), `docs/user-manual.md` (copia para el asistente), `dockerfile`, `docker-entrypoint.sh`. |
| `docs/` | Documentación original en Markdown. |
| `scripts/testing-data/` | Scripts SQL de datos de prueba (`01` a `04`). |
| `docker-compose.yml`, `docker-compose.dev.yml`, `docker-compose.gpu.yml` | Producción, desarrollo con recarga y superposición de GPU. |
| `docker-up.sh`, `docker-up.ps1` | Envoltorios de `docker compose` que detectan GPU y modo `--dev`. |
| `Caddyfile` | Proxy inverso, TLS y encabezados. |

## Configuración

### Archivos de entorno

[[diagrama:08-01]]

Todos los `.env` están excluidos de Git. Para crearlos a partir de las plantillas:

```
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
cp models/.env.example models/.env
```

### Variables de la raíz (`./.env`, las lee Docker Compose)

| Variable | Obligatoria | Descripción | Ejemplo / valor por defecto |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Sí | URL del proyecto Supabase (se incrusta en el build del frontend). | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Sí | Clave pública *anon* de Supabase. | — |
| `NEXT_PUBLIC_API_URL` | No | Dejar vacía: el navegador llama a `/api` en el mismo origen. | vacío |
| `MODELS_API_KEY` | Sí | Clave compartida backend › models (`openssl rand -base64 32`). Compose falla si falta. | — |
| `SITE_DOMAIN` | Sí | Dominio público; `localhost` usa la CA interna de Caddy. | `localhost` |
| `HSTS_MAX_AGE` | Sí | Segundos de HSTS: `0` en local, `31536000` en producción verificada. | `0` |

### Variables del backend (`backend/.env`)

| Variable | Obligatoria | Descripción | Valor por defecto en el código |
|---|---|---|---|
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | Sí | Conexión a PostgreSQL (con `SSL Mode=Require`). En Azure usar el *Session pooler* de Supabase. | `localhost`, `5432`, `postgres`, `postgres`, vacío |
| `SUPABASE_URL` | Sí | Base de Auth (`/auth/v1`, emisor del JWT) y de Storage. | — |
| `SUPABASE_SERVICE_ROLE_KEY` | Sí | Clave de servicio para Storage y borrado de cuentas. **Nunca** en el frontend. | — |
| `PREDICTION_DATA_TABLE_PREFIX` | No | Prefijo de tabla para pruebas de volumen (`TESTING_`). Solo letras, números y `_`, máx. 40. **Vacío en producción.** | vacío |
| `FRONTEND_ORIGINS` | Fuera de Development | Orígenes CORS separados por coma. En Docker la define Compose como `https://${SITE_DOMAIN}`. | `http://localhost:3000` en Development |
| `FASTAPI_BASE_URL` | No | URL de `models` (también se acepta la clave de configuración `FastApi:BaseUrl`). | `http://localhost:8000` |
| `MODELS_API_KEY` | En producción | Se envía como `X-API-Key`. | — |
| `APPLY_MIGRATIONS` | No | `true` aplica migraciones al arrancar (Compose lo fija en `true`). | desactivado |
| `ASPNETCORE_ENVIRONMENT` | — | `Development` lee `backend/.env` del disco y expone Swagger; Compose fija `Production`. | — |
| `AllowedHosts` | En Docker | Hosts aceptados; Compose: `${SITE_DOMAIN};localhost;tsubaki-backend`. | `*` (`appsettings.json`) |
| `SUPABASE_JWT_SECRET`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_STORAGE_BUCKET_PREDICTIONS` | — | Aparecen en `.env.example`, pero **el código no las lee** (ver TV-12). | — |

### Variables del frontend (`frontend/.env`)

| Variable | Descripción |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cliente de Supabase en el navegador. Si faltan, la consola muestra un aviso y se usan valores de relleno. |
| `NEXT_PUBLIC_API_URL` | Vacía para usar el mismo origen. |
| `DEV_BACKEND_URL` | Solo desarrollo: destino del reenvío `/api/*` de Next.js. Por defecto `http://localhost:5217`. |

### Variables de `models` (`models/.env`)

| Variable | Descripción | Valor por defecto |
|---|---|---|
| `GOOGLE_API_KEY` o `GEMINI_API_KEY` | Clave de Gemini. Sin ella, `/predict` falla y `/chat` y `/analysis/*` responden 503. | — |
| `MODELS_API_KEY` | Si está vacía, el servicio acepta peticiones sin autenticar (solo desarrollo). | vacío |
| `MODEL_PATH` | Ruta del modelo. | `model/derma_classifier_best.keras` |
| `IMAGE_WIDTH`, `IMAGE_HEIGHT` | Tamaño de entrada de la CNN. | `300`, `300` |
| `NORMALIZE_INPUT` | Divide los píxeles entre 255 (EfficientNetB3 no lo necesita). | `false` |
| `CLASS_NAMES` | Clases separadas por coma, en el orden de salida del modelo. | `Acne,CarcinomasEpidermicos,Lunar,Melanoma,Sarna` |
| `API_TITLE`, `API_VERSION` | Metadatos de FastAPI. | `Derma Classifier API`, `1.0.0` |

> Las variables `NEXT_PUBLIC_*` se fijan al **construir** el frontend. Si cambian: `docker compose up -d --build frontend`.

### Preparar Supabase

1. Crear el proyecto y habilitar Auth por correo y contraseña.
2. Crear los buckets `profile-pictures` y `predictions` (el código usa esos nombres fijos y accede con la *service role key*).
3. En *Authentication › URL Configuration*, configurar `Site URL` y `Redirect URLs` con el dominio de producción.
4. Obtener los datos de conexión (en Azure, usar el *Session pooler*, porque la conexión directa es solo IPv6).

## Instalación y ejecución local (sin Docker)

### 1. Servicio `models` (puerto 8000)

```
cd models
python3.12 -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Verificación: `curl http://localhost:8000/health` › `{"status":"ok","model_loaded":true}`. Un 503 indica que falta el `.keras`. Documentación interactiva en `http://localhost:8000/docs` (si `MODELS_API_KEY` está definida, `/docs` también exige la clave).

**GPU sin Docker:** TensorFlow necesita las librerías CUDA en `LD_LIBRARY_PATH` antes de iniciar el proceso. En Docker lo hace `docker-entrypoint.sh`; en local puede ejecutarse `./docker-entrypoint.sh uvicorn main:app --host 0.0.0.0 --port 8000` dentro del entorno virtual (*supuesto*: la documentación menciona un `run.sh` que no existe en el repositorio).

### 2. Backend (puerto 5217)

```
cd backend
dotnet restore
dotnet ef database update          # primera vez (requiere: dotnet tool install --global dotnet-ef)
dotnet run --launch-profile http
```

En `Development` se lee `backend/.env`, se usan los valores por defecto de `FRONTEND_ORIGINS` y `FASTAPI_BASE_URL` y se expone Swagger en `http://localhost:5217/swagger`. Verificación: `curl http://localhost:5217/health` › `Healthy`.

### 3. Frontend (puerto 3000)

```
cd frontend
yarn install
yarn dev
```

Abrir `http://localhost:3000`. Next.js reenvía `/api/*` al backend, de modo que la cookie funciona sin CORS. Para probar desde otro dispositivo de la red, agregar la IP a `FRONTEND_ORIGINS` y a `allowedDevOrigins` en `next.config.ts` (la cámara requiere HTTPS fuera de `localhost`).

## Ejecución con Docker

### Producción o réplica local de producción

```
./docker-up.sh up --build          # Windows: .\docker-up.ps1 up --build
```

Abrir `https://localhost` (en local Caddy usa una CA interna: aceptar la advertencia). El script agrega `docker-compose.gpu.yml` si detecta GPU NVIDIA usable.

[[diagrama:08-02]]

### Desarrollo con recarga en caliente

```
./docker-up.sh --dev up --build
```

Monta el código por volumen (`next dev`, `dotnet watch`, `uvicorn --reload`). Solo se reconstruye al cambiar dependencias (`package.json`, `.csproj`, `requirements.txt`).

### Comandos útiles

| Comando | Para qué |
|---|---|
| `docker compose ps` | Estado y salud de los contenedores. |
| `docker compose logs -f backend` | Registros en vivo (`backend`, `models`, `frontend`, `caddy`). |
| `docker compose config -q` | Validar el archivo Compose. |
| `docker compose restart backend` | Reiniciar un servicio. |
| `docker compose down` | Detener (no usar `-v`: borraría los certificados de Caddy). |
| `dotnet ef migrations add <Nombre>` | Nueva migración tras cambiar entidades (en `backend/`). |

## Base de datos y datos de prueba

- **Migraciones:** una sola (`20261007051031_Deploy`). En Docker se aplican al arrancar; en local con `dotnet ef database update`.
- **Datos de prueba:** ejecutar en el editor SQL de Supabase, en orden, `01_create_testing_tables.sql`, `02_seed_testing_data.sql` y opcionalmente `04_testing_indexes.sql`. Definir `PREDICTION_DATA_TABLE_PREFIX=TESTING_` y reiniciar el backend (registra un aviso). Al terminar, vaciar la variable y opcionalmente ejecutar `03_drop_testing_tables.sql`.

## Pruebas

### Estado actual

El repositorio **no contiene pruebas automatizadas** (no hay proyectos de prueba de .NET, ni archivos `*.test.*`, ni configuración de pytest) ni flujos de integración continua. El archivo `backend/backend.http` conserva la plantilla original (`GET /weatherforecast/`) y no corresponde a ningún endpoint actual.

### Verificaciones disponibles

| Verificación | Comando o procedimiento |
|---|---|
| Análisis estático del frontend | `cd frontend && yarn lint` |
| Compilación del frontend | `yarn build` |
| Compilación del backend | `cd backend && dotnet build` |
| Salud de servicios | `GET /health` en `models` (8000) y backend (5217); `docker compose ps` |
| Exploración manual de la API | Swagger (`/swagger` en Development) y `/docs` de FastAPI |
| Pruebas de volumen y latencia | Scripts `scripts/testing-data/` con 200 000 predicciones sintéticas y patrones plantados (ver `docs/analisis-de-datos.md`) |

### Lista de comprobación funcional (manual)

1. Registro e inicio de sesión; `GET /api/auth/me` devuelve el perfil.
2. Predicción con imagen válida; rechazo con síntoma inventado (400) y con más de 10 por minuto (429).
3. Guardado dentro de la hora; rechazo con otra imagen y el mismo `predictionDraftId` (400).
4. Historial con filtros, PDF, revisión (tres estados) y borrado.
5. Usuario normal: `/api/admin/*` responde 403.
6. Admin: consulta de cada plantilla, CSV, `.zip`, carga en `/analysis`, explicación y comparación.
7. Asistente: un usuario normal no obtiene información de administración.

## Despliegue en producción

La aplicación ya cuenta con un despliegue productivo; los datos concretos del servidor (dominio, proveedor y tamaño) no forman parte de este paquete. Procedimiento de referencia (Azure; aplicable a cualquier VM Linux):

1. Crear una VM Ubuntu 22.04/24.04 con al menos 4 vCPU y 16 GB de RAM (`Standard_D4s_v5`), disco de 64 GB e IP pública estática.
2. Abrir solo los puertos 80 y 443 en el grupo de seguridad de red; restringir SSH a una IP.
3. Instalar Docker Engine y Compose v2; habilitar `docker` al inicio.
4. Clonar el repositorio, crear los cuatro `.env` (con `chmod 600`) y copiar el `.keras` a `models/model/`.
5. Definir `SITE_DOMAIN` con un DNS que apunte a la VM y `HSTS_MAX_AGE=300` inicialmente.
6. Ejecutar `./docker-up.sh up -d --build` (el primer build tarda de 10 a 25 minutos).
7. Verificar: `docker compose ps` (todos *healthy*), certificado emitido en los logs de Caddy, `curl -I https://<dominio>` y `curl https://<dominio>/api/predictions` › 401.
8. Cuando HTTPS funcione, subir `HSTS_MAX_AGE=31536000` y ejecutar `./docker-up.sh up -d`.

**Lista previa a la puesta en marcha:** `ASPNETCORE_ENVIRONMENT` distinto de `Development`; `MODELS_API_KEY` aleatoria; `SUPABASE_SERVICE_ROLE_KEY` solo en el backend; `PREDICTION_DATA_TABLE_PREFIX` vacía; respaldos de la base activados en Supabase; actualizaciones automáticas del sistema operativo; una sola réplica del backend.

## Operación

| Tarea | Procedimiento |
|---|---|
| Actualizar versión | `git pull` y `./docker-up.sh up -d --build`; luego `docker image prune -f`. |
| Cambiar variables | `backend/.env`, `models/.env` o `SITE_DOMAIN`: `./docker-up.sh up -d`. `NEXT_PUBLIC_*`: reconstruir el frontend. |
| Rotar la clave de `models` | Cambiar `MODELS_API_KEY` en `./.env` y `./docker-up.sh up -d`. |
| Actualizar el modelo de IA | Entrenar con el repositorio de TV-13, copiar el `.keras` a `models/model/` y reconstruir `models` (`./docker-up.sh up -d --build models`); el modelo se copia dentro de la imagen. |
| Actualizar el manual del asistente | Editar `docs/user-manual.md`, copiarlo a `models/docs/` y reiniciar `models` (el prompt se guarda en memoria). |
| Respaldos | La VM no guarda datos de negocio; respaldar los `.env` y el `.keras`. La base y las imágenes viven en Supabase. |
| Registros | Rotación 10 MB × 3 por contenedor; el backend registra en JSON, incluidas las exportaciones y explicaciones (auditoría). |

## Solución de problemas

| Síntoma | Causa probable | Solución |
|---|---|---|
| Compose falla con `Define MODELS_API_KEY…` | Falta en `./.env`. | Agregarla. |
| `models` *unhealthy* o 503 en `/health` | Falta el `.keras` o la ruta es incorrecta. | Copiar el modelo y reconstruir `models`. |
| `models` se reinicia con `Killed` | Memoria insuficiente (límite 4 GB). | Subir el límite o usar una VM mayor. |
| Backend *unhealthy* por error de conexión | IPv6 o credenciales. | Usar el *Session pooler* y revisar `DB_*`. |
| `FRONTEND_ORIGINS es obligatoria fuera de Development` | Ejecución sin la variable. | Definirla (Compose la deriva de `SITE_DOMAIN`). |
| Login correcto pero 401 en peticiones | Cookie `Secure` sin HTTPS o dominio distinto. | Acceder siempre por `https://<SITE_DOMAIN>`. |
| 400 *Invalid Host* | Host fuera de `AllowedHosts`. | Usar el dominio configurado. |
| 429 | Límite de peticiones alcanzado. | Esperar un minuto o ajustar `Program.cs`. |
| 503 al explicar un análisis | `models` caído, sin clave de Gemini o más de 75 s. | Revisar `docker compose logs models`. |
| *La predicción expiró* | Pasó una hora o se reinició el backend. | Repetir la predicción. |
| La consulta de datos muestra datos de prueba | `PREDICTION_DATA_TABLE_PREFIX` definida. | Vaciarla y reiniciar. |

## Regenerar esta documentación

Las fuentes de este paquete están en `docs_output/fuentes/` (Markdown en `contenido/`, diagramas Mermaid en `diagramas/`, estilo en `estilo.css` y metadatos en `documentos.mjs`). Para regenerar los PDF se requiere Node.js 20 o superior y un Chromium local:

```
cd docs_output/fuentes
npm install
CHROME_PATH=/ruta/a/chrome node build.mjs
```

El generador produce `documentos/*.pdf` y `diagramas/*.pdf`, y advierte si algún diagrama queda con escala de texto baja.
