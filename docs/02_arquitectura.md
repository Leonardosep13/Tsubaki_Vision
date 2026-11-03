## Introducción

Tsubaki Vision sigue una arquitectura de **servicios independientes** desplegados como contenedores: una interfaz web (`frontend`), una API de negocio (`backend`) y un servicio de inferencia (`models`). Un proxy inverso (`caddy`) es el único punto de entrada desde Internet. La persistencia, la autenticación y el almacenamiento de archivos se delegan en Supabase, y la generación de texto en Google Gemini.

Este documento presenta tres vistas: la arquitectura general (contexto), los componentes internos y el despliegue, además de las decisiones de diseño que explican la estructura.

## Arquitectura general

[[diagrama:02-01]]

### Responsabilidades por servicio

| Servicio | Tecnología | Puerto interno | Responsabilidad |
|---|---|---|---|
| `caddy` | Caddy 2 (alpine) | 80 / 443 publicados | TLS automático (Let's Encrypt o CA interna en `localhost`), encabezados de seguridad, compresión, límite de 12 MB y tiempo de espera de 90 s hacia el backend. |
| `frontend` | Next.js 16, React 19, TypeScript, Tailwind CSS 4 | 3000 | Interfaz de usuario, sesión en el navegador, recorte de imagen, lectura y validación de paquetes de análisis, gráficas, PDF de resultados. |
| `backend` | ASP.NET Core (.NET 10), EF Core + Npgsql, AutoMapper | 5217 | Validación de JWT, perfiles, predicciones, historial, revisión, administración, consultas anónimas y exportación, proxy hacia `models`, Supabase Storage y Auth Admin. Único con permisos de escritura sobre datos. |
| `models` | Python 3.12, FastAPI, TensorFlow/Keras, google-genai | 8000 | Inferencia de la CNN, opinión con Gemini, asistente virtual y explicación de análisis. Sin estado y sin acceso a la base de datos. |
| Supabase | Servicio gestionado | — | Auth (cuentas y JWT), PostgreSQL (tablas `UserProfiles` y `Predictions`) y Storage (buckets `profile-pictures` y `predictions`). |
| Gemini | API de Google | — | Modelo `gemini-3.6-flash` para opiniones, explicaciones y respuestas. |

### Principios de arquitectura verificados en el código

1. **El frontend nunca llama a `models`**: no comparte red Docker con él y la capa `app/api` solo apunta a `/api/*`.
2. **Un único escritor de datos**: solo el backend usa la conexión a PostgreSQL y la *service role key* de Storage.
3. **`models` sin estado**: no conoce usuarios ni persiste nada; recibe datos y devuelve resultados.
4. **Contratos explícitos por HTTP**: ningún servicio importa código de otro; los DTO se duplican a propósito en cada lado (por ejemplo, `PredictionRequestDto` en C# y `PredictionRequest` en TypeScript).
5. **Catálogos sincronizados**: síntomas, zonas, ubicaciones y clases existen en frontend y backend; el backend siempre valida.

## Componentes

[[diagrama:02-02]]

### Frontend

| Carpeta | Contenido |
|---|---|
| `app/<ruta>/page.tsx` | Archivos de ruta del App Router; solo re-exportan la página real. |
| `app/pages/` | Implementación de cada pantalla (`dashboard-page.tsx`, `history-page.tsx`, `data-page.tsx`, etc.). |
| `app/components/` | Formularios, selectores de catálogo, recorte de imagen, historial, paginación, chatbot y componentes del Dashboard de Análisis (gráficas SVG propias, sin librería). |
| `app/layouts/` | `UserLayout` (barra de navegación y chatbot) y `AuthLayout`. |
| `app/providers/`, `app/context/`, `app/hooks/` | Estado de sesión (`AuthProvider`, `useSessionState`, `useAuth`, `useGuest`). |
| `app/api/` | Único punto de acceso HTTP al backend (`apiFetch` envía la cookie con `credentials: "include"` y aplica tiempo límite). |
| `app/lib/` | Lógica pura: lectura de paquetes (`analysis-package.ts`), resúmenes (`analysis-summary*.ts`), comparación (`analysis-compare.ts`) y PDF (`prediction-pdf.ts`). |
| `lib/` | Catálogos (`symptoms.ts`, `mexico-locations.json`, `skin-disease.ts`, `risk-level.ts`) y cliente de Supabase. |

### Backend

El backend aplica una arquitectura en capas con dependencias solo hacia abajo y siempre a través de interfaces registradas en el contenedor de inyección de dependencias.

[[diagrama:02-04]]

| Carpeta | Contenido |
|---|---|
| `Program.cs` | Raíz de composición: lectura de variables, JWT, CORS, *rate limiting*, inyección de dependencias, migraciones y manejador global de errores. |
| `Controllers/` | `AuthController`, `ProfileController`, `PredictionsController`, `ChatController`, `AdminPredictionDataController`, `AdminAnalysisController`. |
| `Services/` | Interfaces `I*` e implementaciones, catálogos (`SymptomCatalog`, `ZoneCatalog`), validador de resúmenes, cachés y formato CSV. |
| `Repository/` | `GenericRepository` y repositorios concretos; `PredictionDataRepository` para consultas de análisis. |
| `Models/`, `Models/Dtos/`, `Mapping/` | Entidades EF Core, DTO por funcionalidad y perfiles de AutoMapper. |
| `Data/` | `ApplicationDbContext` y catálogo INEGI `mexico-locations.json`. |
| `Migrations/` | Migración única `20261007051031_Deploy`. |

### Models

| Archivo | Contenido |
|---|---|
| `main.py` | Aplicación FastAPI, middleware de `X-API-Key`, endpoints `/`, `/health`, `/predict`, `/chat`, `/analysis/explain`, `/analysis/compare`. |
| `app/config.py` | `Settings.from_env()`: ruta del modelo, tamaño de imagen, normalización y nombres de clase. |
| `app/services/classifier.py` | `KerasImageClassifier`: carga, preprocesamiento, CNN, opinión con Gemini y normalización. |
| `app/services/chatbot.py` | `TsubakiChatbot`: prompt por rol a partir del manual de usuario. |
| `app/services/analysis.py` | `AnalysisExplainer`: prompts de explicación y comparación (cinco plantillas). |
| `docker-entrypoint.sh` | Calcula `LD_LIBRARY_PATH` para las librerías CUDA instaladas por pip. |

## Despliegue

El despliegue de referencia es una sola máquina virtual Linux con Docker Compose. La guía `docs/setup-y-despliegue.md` describe el caso de Azure. La aplicación tiene un despliegue productivo real; este documento describe la configuración del repositorio, no la del servidor en uso (no se inspeccionó).

[[diagrama:02-03]]

### Redes y exposición

| Red Docker | Miembros | Propósito |
|---|---|---|
| `frontend-backend` | `caddy`, `frontend`, `backend` | Tráfico web interno. |
| `backend-models` | `backend`, `models` | Llamadas de inferencia; aísla `models` del frontend. |

Solo `caddy` publica puertos (80 y 443). El backend y `models` son inaccesibles desde el host. Ambas redes tienen salida a Internet (`internal: false`) porque el backend necesita Supabase y `models` necesita Gemini.

### Entornos

| Entorno | Cómo se ejecuta | Diferencias clave |
|---|---|---|
| Desarrollo local sin Docker | `uvicorn`, `dotnet run --launch-profile http`, `yarn dev` | El backend lee `backend/.env`, expone Swagger y no aplica migraciones; Next.js reenvía `/api/*` a `localhost:5217`. |
| Desarrollo con Docker | `./docker-up.sh --dev up --build` | Código montado por volumen con recarga en caliente (`next dev`, `dotnet watch`, `uvicorn --reload`). |
| Producción | `./docker-up.sh up -d --build` en una VM | `ASPNETCORE_ENVIRONMENT=Production`, migraciones automáticas, cookie `Secure`, certificados de Let's Encrypt. |

## Decisiones de diseño

| # | Decisión | Motivo | Consecuencia |
|---|---|---|---|
| D0 | Entrenar el modelo en un repositorio aparte | El entrenamiento requiere GPU, el conjunto de imágenes y dependencias propias. | La aplicación solo consume el archivo `.keras`; hay que mantener sincronizado el preprocesamiento (ver TV-13). |
| D1 | Separar la inferencia en un servicio Python | TensorFlow y Gemini tienen mejor soporte en Python; la imagen con el modelo pesa varios GB. | Se despliega aparte; requiere `X-API-Key`. |
| D2 | Guardar el JWT en una cookie `HttpOnly` emitida por el backend | El token no queda accesible desde JavaScript. | El frontend llama al mismo origen; CORS restringido a `FRONTEND_ORIGINS`. |
| D3 | Borrador de predicción en memoria del servidor | El resultado de la IA no debe depender de lo que reenvíe el navegador. | Un reinicio invalida borradores; impide varias réplicas sin caché compartida. |
| D4 | Plantillas de análisis solo agregadas | Privacidad (no identificar personas) y bajo costo de procesamiento. | No hay análisis por caso; *clustering* o reglas de asociación por fila no se ofrecen. |
| D5 | Procesar los paquetes de análisis en el navegador | El proxy limita las subidas a 12 MB y un CSV de 500 000 filas lo supera. | El servidor solo recibe resúmenes; el validador debe ser estricto con el texto. |
| D6 | Validar todo texto del resumen contra catálogos antes de enviarlo a Gemini | Evitar inyección de instrucciones desde un archivo editable. | Agregar un campo de texto al resumen exige actualizar `AnalysisSummaryValidator`. |
| D7 | El manual de usuario es la base de conocimiento del asistente | Una sola fuente de verdad; las marcas `ADMIN` ocultan funciones a usuarios normales. | Toda función nueva debe documentarse en las dos copias del manual. |
| D8 | Migraciones EF Core al arrancar el backend | Despliegue simple en una sola VM. | Debe haber una única réplica del backend. |
