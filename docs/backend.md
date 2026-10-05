# Backend — Tsubaki Vision API

ASP.NET Core (.NET 10) API responsable de autenticación, perfiles de usuario,
historial de predicciones, consulta/exportación de datos anonimizados para
análisis (solo admin) y orquestación hacia el servicio de `models` y
Supabase (Auth/Storage/DB).

## Objetivo

Ser la única puerta de entrada con permisos de escritura sobre los datos de
usuario y predicciones. El `frontend` nunca habla directamente con `models`
ni con la base de datos: siempre pasa por esta API.

## Estructura del proyecto

```text
backend/
├── Program.cs                     # Composition root: DI, middleware, rate limiting, pipeline
├── Controllers/                   # Capa HTTP: valida input, delega, mapea códigos de estado
│   ├── AuthController.cs          # login / logout
│   ├── ProfileController.cs       # perfil propio + administración de usuarios (admin)
│   ├── PredictionsController.cs   # predecir, guardar, historial, revisión profesional, borrar
│   ├── AdminPredictionDataController.cs  # plantillas de análisis + CSV / paquete .zip (admin)
│   ├── AdminAnalysisController.cs        # explicación con Gemini de un resumen agregado (admin)
│   └── ChatController.cs                 # asistente virtual
├── Services/                      # Reglas de negocio y orquestación (incluye llamadas HTTP a `models`/Supabase)
│   ├── I*.cs                      # Interfaces (para poder mockear en tests y desacoplar de Controllers)
│   ├── *.cs                       # Implementaciones
│   ├── SymptomCatalog.cs, ZoneCatalog.cs     # Catálogos cerrados validados al recibir datos
│   ├── PredictionDraftCache.cs    # Resultado de la IA pendiente de guardar (ver "Flujo de predicción")
│   ├── CsvFormat.cs               # Escape CSV y neutralización de fórmulas
│   ├── AnalysisService.cs         # Proxy hacia models /analysis/explain (valida, cachea, reenvía)
│   ├── AnalysisSummaryValidator.cs  # Valida que el resumen solo lleve números y etiquetas de catálogo
│   └── AnalysisExplanationCache.cs  # Caché de explicaciones por hash del resumen
├── Repository/                    # Acceso a datos vía EF Core
│   ├── GenericRepository.cs       # CRUD genérico reutilizable
│   ├── I*.cs                      # Interfaces
│   ├── *.cs                       # Repos concretos (solo lógica de consulta que no sea CRUD puro)
│   ├── PredictionDataRepository.cs  # Consultas de solo lectura para análisis (solo tabla Predictions)
│   └── PredictionDataOptions.cs   # Prefijo opcional de tabla para pruebas de volumen
├── Models/                        # Entidades EF Core + DTOs
│   ├── *.cs                       # Entidades (mapeadas a tablas)
│   └── Dtos/<Feature>Dtos/        # DTOs de request/response por feature (PredictionDtos, PredictionDataDtos, User_ProfileDtos)
├── Mapping/                       # Perfiles de AutoMapper (Entidad <-> DTO)
├── Data/DbContext.cs              # ApplicationDbContext (EF Core)
├── Data/mexico-locations.json     # Catálogo INEGI de estados y municipios
└── Migrations/                    # Migraciones EF Core
```

## Arquitectura y flujo de una request

```
Controller → Service → Repository → DbContext
   (HTTP)     (negocio)   (datos)      (EF Core)
```

- **Controllers**: solo validan el request, invocan al `Service` correspondiente
  y traducen el resultado/excepción a un código HTTP. Sin lógica de negocio.
- **Services**: contienen las reglas de negocio, orquestan uno o más
  repositorios y, cuando aplica, llaman a servicios externos (`models` vía
  `HttpClient`, Supabase Storage). Siempre se consumen a través de su
  interfaz (`IPredictionService`, `IUserProfileService`, etc.), inyectada por
  DI.
- **Repository**: encapsula el acceso a datos con EF Core. `GenericRepository`
  cubre el CRUD estándar; los repos concretos solo agregan queries específicas.
- **DTOs + Mapping**: los Controllers/Services nunca exponen entidades EF Core
  directamente al exterior; se mapean a DTOs con AutoMapper (`Mapping/`).

## Endpoints

Todos requieren sesión (JWT de Supabase en cookie HTTP-only), salvo login/logout.

| Método y ruta | Rol | Descripción |
|---|---|---|
| `POST /api/auth/login`, `POST /api/auth/logout` | — | Inicio y cierre de sesión |
| `POST /api/auth/sync` | usuario | Crea u obtiene el perfil del usuario autenticado |
| `GET` / `PUT /api/auth/me` | usuario | Consulta o edita el perfil propio |
| `POST /api/auth/profile-picture` | usuario | Sube la foto de perfil |
| `GET /api/auth/all-users` | admin | Lista paginada de usuarios con filtros |
| `PUT` / `DELETE /api/auth/users/{id}` | admin | Edita o elimina a otro usuario |
| `POST /api/predictions/predict` | usuario | Genera una predicción (imagen + datos). Límite 10/min |
| `POST /api/predictions` | usuario | Guarda una predicción generada (recibe `predictionDraftId`) |
| `GET /api/predictions` | usuario | Historial propio con filtros (`zone`, `skinDisease`, `riskLevel`, `dateFrom`, `dateTo`) |
| `PATCH /api/predictions/{id}/review` | usuario | Registra la revisión profesional (`{ "isCorrect": true \| false \| null }`) |
| `DELETE /api/predictions/{id}` | usuario | Elimina una predicción propia (y su imagen) |
| `POST /api/chat` | usuario | Asistente virtual: reenvía el mensaje y el historial a `models` (`/chat`) y devuelve la respuesta. Límite 20/min |
| `GET /api/admin/prediction-data/{template}` | admin | Datos anonimizados paginados (ver [análisis de datos](analisis-de-datos.md)) |
| `GET /api/admin/prediction-data/{template}/csv` | admin | Descarga CSV de la misma consulta. Límite 6/min |
| `GET /api/admin/prediction-data/{template}/export` | admin | Paquete `.zip` con `datos.csv` + `metadata.json` (plantilla y filtros usados). Mismos límites |
| `POST /api/admin/analysis/explain` | admin | Explica con Gemini un **resumen agregado** (`{ "summary": {...} }`) del Dashboard de Análisis. Límite 5/min |
| `POST /api/admin/analysis/compare` | admin | Explica con Gemini las discrepancias de una **comparación** de dos análisis (`{ "comparison": {...} }`, ya calculada en el navegador). Mismo límite |

El rol `admin` se verifica **contra la base de datos** (`UserProfiles.Role`), nunca por un dato enviado por el cliente.

## Flujo de predicción (predecir → guardar)

El resultado de la IA nunca depende de lo que reenvíe el navegador:

1. `POST /api/predictions/predict` (multipart: `file`, `zone`, `symptoms`, `age`, `additionalInfo`). El backend
   valida `symptoms` (`SymptomCatalog`) y `zone` (`ZoneCatalog`), llama a `models` y guarda el resultado (clase y
   confianza de la CNN incluidas) en `PredictionDraftCache` junto con el usuario y el SHA-256 de la imagen.
   Responde `{ predictionDraftId, skinDisease, aiFeedback, percentDangerLevel }`.
2. `POST /api/predictions` (multipart: `file`, `zone`, `symptoms`, `age`, `state`, `city`, `additionalInfo`,
   `predictionDraftId`). Valida ubicación (INEGI), síntomas y zona, comprueba que el borrador existe, pertenece al
   usuario y que la imagen coincide, y guarda tomando `SkinDisease`, `AiFeedback`, `PercentDangerLevel`,
   `PredictedClass` y `Confidence` **del servidor**. Responde `400` si el borrador expiró o la imagen no coincide.

`PredictionDraftCache` es una `MemoryCache` con vigencia de 1 hora, tope de 5 000 entradas y un solo uso.
Consecuencias: un reinicio del backend invalida los borradores pendientes (el usuario debe repetir la
predicción) y, con varias réplicas, habría que moverlo a una caché compartida.

## Modelo de datos

**`UserProfiles`**: `UserProfileId`, `Email`, `Name`, `LastName`, `Age`, `ProfilePicture`, `Role` (`user`/`admin`),
`State`, `City`, `AuthUserId` (único), `CreatedAt`, `UpdatedAt`.

**`Predictions`** (1:N con `UserProfiles`, borrado en cascada):

| Campo | Descripción |
|---|---|
| `PredictionId` | Clave |
| `SkinDisease` | Una de las 5 clases o `FueraDeAlcance` |
| `PercentDangerLevel` | `decimal(5,4)` entre 0 y 1 (estimación de Gemini) |
| `AiFeedback`, `AdditionalInfo` | Texto de la IA / notas del usuario |
| `PredictedClass`, `Confidence` | Clase y confianza de la CNN (`null` en registros anteriores) |
| `Zone`, `State`, `City` | Zona del cuerpo y ubicación validadas contra catálogos |
| `Symptoms` | Etiquetas del catálogo separadas por `, ` |
| `Age` | Edad (0 = no especificada) |
| `IsCorrect` | `bool?`: revisión profesional (`null` = sin revisión) |
| `ImageUrl` | Ruta del objeto en Supabase Storage |
| `UserProfileId`, `CreatedAt`, `UpdatedAt` | Propietario y marcas de tiempo |

## Catálogos validados

Los catálogos viven en el backend **y** en el frontend y deben mantenerse sincronizados:

| Catálogo | Backend | Frontend |
|---|---|---|
| Síntomas (26 etiquetas) | `Services/SymptomCatalog.cs` | `lib/symptoms.ts` |
| Zonas de la piel | `Services/ZoneCatalog.cs` | `SKIN_ZONE_OPTIONS` en `components/analysis-form-card.tsx` |
| Estados y ciudades (INEGI) | `Data/mexico-locations.json` + `IMexicoLocationService` | `lib/mexico-locations.json` |
| Clases de enfermedad | (valores que devuelve `models`) | `lib/skin-disease.ts` |

## Análisis de datos y exportación CSV

`AdminPredictionDataController → PredictionDataService → PredictionDataRepository` expone cinco plantillas agregadas
(`geographic`, `timeseries`, `symptoms`, `quality`, `ageprofile`) con filtros y paginación, y su descarga en CSV. Detalle
de columnas, filtros, formato y límites en [analisis-de-datos.md](analisis-de-datos.md). Puntos clave:

- El repositorio lee **solo** `Predictions` (nunca `UserProfiles`) y proyecta únicamente columnas no sensibles.
- La plantilla temporal usa SQL (`date_trunc`, `percentile_cont`); solo concatena fragmentos fijos y todos los
  valores de usuario van como parámetros. Las agregadas `symptoms` (`unnest` de los síntomas filtrado contra el
  catálogo), `quality` y `ageprofile` están en `PredictionDataRepository.Aggregates.cs` (clase `partial`, con
  `BuildWhere`/`AddArg` compartidos); los umbrales (riesgo alto 0.66, rangos de edad y de confianza) deben coincidir
  con los del frontend (`risk-level.ts`, `analysis-package.ts`).
- La exportación usa `IAsyncEnumerable` (streaming), máximo 500 000 filas y un semáforo global de una exportación
  a la vez.
- El paquete `.zip` incluye `metadata.json` (`ExportMetadataDto`, contrato versionado con `schemaVersion`) que el
  Dashboard de Análisis del frontend lee (`frontend/app/lib/analysis-package.ts`): al cambiar columnas o metadata,
  actualizar ambos lados. El zip se arma en memoria porque `ZipArchive` escribe de forma síncrona al cerrar cada
  entrada y Kestrel lo rechaza sobre `Response.Body`; los encabezados se envían antes de construirlo.

## Explicación de análisis con Gemini

`AdminAnalysisController → AnalysisService → models (POST /analysis/explain | /analysis/compare)`. Recibe **solo el resumen
agregado** (o la comparación de dos) que calcula el navegador, nunca filas ni el archivo cargado. Puntos clave:

- `AnalysisSummaryValidator` exige que todo texto del resumen pertenezca a catálogos del sistema (enfermedades, zonas,
  estados y ciudades vía `IMexicoLocationService.IsKnownState/IsKnownCity`, fechas y valores fijos), con nombres de
  campo alfanuméricos y límites de tamaño (64 KB, profundidad 8, 5 000 nodos). Como el resumen sale de un archivo que el
  usuario puede editar, esto impide inyectar texto arbitrario en el prompt. Si agregas un campo de texto al resumen,
  debe usar una etiqueta de catálogo (o agregarla a `FixedLabels`); un texto libre se rechaza con `400`.
- `AnalysisSummaryValidator.Templates` define las plantillas válidas (`geographic`, `timeseries`, `symptoms`, `quality`,
  `ageprofile`); el catálogo de síntomas sale de `SymptomCatalog.All` y las etiquetas de rangos de edad y de confianza
  están en `FixedLabels`.
- `AnalysisSummaryValidator.ValidateComparison` aplica las mismas reglas a una comparación y exige los bloques `a`, `b` y
  `comparability`; las banderas de comparabilidad viajan como booleanos y números, no como texto.
- `AnalysisExplanationCache` guarda la explicación 6 h por hash del contenido con el tipo de consulta (`explain` /
  `compare`) como prefijo, para que no se mezclen (máx. 200 entradas).
- El `HttpClient` hacia `models` lleva `X-API-Key` y un timeout de 75 s (menor que los 90 s de Caddy).
- Detalle del flujo, el prompt y las decisiones de interpretación en [analisis-de-datos.md](analisis-de-datos.md#8-dashboard-de-análisis-analysis).

## Asistente virtual (chatbot)

`ChatController → ChatService → models (POST /chat)`. El backend solo hace de proxy: valida el mensaje (máx. 2 000
caracteres, máx. 50 turnos de historial; el historial vive en el cliente y se reenvía en cada petición) y lo reenvía con
`X-API-Key`. Las respuestas las genera Gemini en `models` a partir del **manual de usuario** (ver
[models.md](models.md#post-chat)).

El rol que se envía a `models` (`user_role`) sale de la base de datos (`UserProfiles.Role`), igual que en los demás
endpoints de administración, **no** del claim `role` del JWT (en Supabase vale `authenticated`, nunca `admin`, y no
debe usarse para decidir permisos). Sin perfil sincronizado o sin `sub` válido se trata como `user`. Con rol `admin`,
`models` antepone al mensaje una nota indicando que el usuario tiene acceso a `/users`, `/data` y `/analysis`.

## Rate limiting

Particionado por usuario (o IP si no hay sesión): global 120/min, `predict` 10/min, `export` 6/min, `explain` 5/min
(y `chat` 20/min). Se ajusta en `Program.cs`.

## Variables de entorno relevantes

Ver `backend/.env.example`. Además de las de BD, Supabase y buckets, existe
`PREDICTION_DATA_TABLE_PREFIX` (vacío por defecto): hace que las consultas de análisis lean `<prefijo>Predictions`
(p. ej. `TESTING_`) para pruebas de volumen y latencia. **Debe quedar vacío en producción.**

## Reglas de arquitectura

- Todo endpoint nuevo sigue el flujo `Controller → Service → Repository`; no
  saltarse capas (p. ej. un Controller no debe usar `DbContext` directamente).
- Las interfaces (`I*.cs`) son el contrato real: los Controllers y Services
  dependen de la interfaz, nunca de la clase concreta, y se registran en DI
  en `Program.cs`.
- Cualquier campo nuevo en un request/response se agrega primero al DTO
  correspondiente en `Models/Dtos/`, y se actualiza el `MappingProfile`
  asociado.
- Cambios de esquema van siempre acompañados de una migración EF Core
  (`dotnet ef migrations add ...`), nunca se edita el modelo de datos sin
  generar/actualizar su migración.
- Timestamps (`CreatedAt`/`UpdatedAt`) se gestionan implementando
  `ITimestampedEntity`, no manualmente en cada Service.
- Los catálogos (síntomas, zonas, ubicación) se validan en el backend aunque el frontend ya restrinja las opciones;
  el cliente no es confiable.
- El resultado de la IA se toma siempre del servidor (`PredictionDraftCache`), no del request de guardado.
- Todo texto que llegue a un prompt de Gemini desde datos editables por el usuario debe validarse contra catálogos.
- Los endpoints de administración verifican el rol contra la base de datos en cada petición.
- Las exportaciones CSV deben ser en streaming, con límite de filas y sin cargar el resultado completo en memoria.
- Secretos (Supabase service role key, connection strings) solo en
  `appsettings.Development.json` (no versionado) o variables de entorno;
  `appsettings.json` solo contiene configuración no sensible.

## Prohibido

- ❌ Lógica de negocio dentro de un Controller (validaciones de dominio,
  cálculos, llamadas a `HttpClient`, etc. van en un Service).
- ❌ Acceso a `DbContext`/EF Core fuera de la carpeta `Repository/`.
- ❌ Devolver entidades EF Core directamente desde un Controller (siempre
  DTO mapeado).
- ❌ Instanciar clases concretas de `Services`/`Repository` con `new` fuera de
  configuración de DI; todo se resuelve por constructor injection.
- ❌ Hardcodear URLs de otros servicios (`models`, Supabase) — deben venir de
  configuración (`appsettings.*.json` / variables de entorno).
- ❌ Unir `UserProfiles` (ni exponer `ImageUrl`, `AiFeedback` o `AdditionalInfo`) en las consultas de
  `PredictionData*`: las plantillas de análisis deben seguir siendo anónimas.
- ❌ Nombrar endpoints, DTOs o textos como resultados clínicos definitivos: el sistema ofrece **predicciones**
  (usa siempre ese término).
- ❌ Dejar `PREDICTION_DATA_TABLE_PREFIX` definido en producción.
- ❌ Commitear `appsettings.Development.json` con secretos reales o el
  directorio `bin/`/`obj/`.
