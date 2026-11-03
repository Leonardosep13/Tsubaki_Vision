## Generalidades

Tsubaki Vision expone dos API HTTP:

1. **API pública del backend** (ASP.NET Core), bajo `/api/*`, que consume el navegador a través de Caddy.
2. **API interna de `models`** (FastAPI), accesible solo desde el backend por la red Docker `backend-models`.

El proyecto **no expone herramientas MCP** ni otros protocolos (gRPC, WebSocket, etc.).

### Convenciones del backend

| Aspecto | Regla |
|---|---|
| URL base | Mismo origen que el frontend (`https://<SITE_DOMAIN>/api/...`). En desarrollo, `http://localhost:5217`. |
| Autenticación | JWT de Supabase en la cookie `auth_token` (`HttpOnly`), emitida por `POST /api/auth/login`. También se acepta `Authorization: Bearer <jwt>` (esquema JwtBearer). Se valida emisor `{SUPABASE_URL}/auth/v1`, audiencia `authenticated` y vigencia. |
| Autorización de administrador | `UserProfiles.Role = "admin"` consultado en la base en cada petición. Sin perfil › 401; rol distinto › 403. |
| Formato | JSON en `camelCase`; subidas en `multipart/form-data`. |
| Errores controlados | Cuerpo `{ "message": "texto" }` con código 4xx/5xx. Las respuestas 401, 403 y 429 generadas por el *framework* no tienen cuerpo. |
| Errores no controlados | 500 con `{ "message": "Ocurrió un error inesperado. Intenta de nuevo más tarde." }`; el detalle solo va al log. |
| Límites de frecuencia (por usuario o IP, ventana de 1 min) | Global 120 · `predict` 10 · `export` 6 · `explain` 5 · `chat` 20. `/health` sin límite. Respuesta: 429. |
| Documentación interactiva | Swagger en `/swagger`, solo con `ASPNETCORE_ENVIRONMENT=Development`. |

## Autenticación y perfil

Controladores `AuthController` (ruta `api/auth`) y `ProfileController` (también `api/auth`).

| Método y ruta | Acceso | Cuerpo / parámetros | Respuesta correcta | Errores |
|---|---|---|---|---|
| `POST /api/auth/login` | Público | JSON `{ "accessToken": "<jwt de Supabase>" }` | 200 y `Set-Cookie: auth_token` (`HttpOnly`, `SameSite=Lax`, `Secure` en producción, 1 h) | 400 token vacío |
| `POST /api/auth/logout` | Público | — | 200; elimina la cookie | — |
| `POST /api/auth/sync` | Usuario | JSON opcional `{ name, lastName, profilePicture, age, state, city }` | 200 `UserProfileDto` (crea el perfil con rol `user` si no existe) | 400 ubicación inválida · 401 sin `sub` o sin `email` |
| `GET /api/auth/me` | Usuario | — | 200 `UserProfileDto` | 401 · 404 perfil no encontrado |
| `PUT /api/auth/me` | Usuario | JSON `{ name, lastName, age, state, city }` (campos opcionales; estado y ciudad juntos) | 200 `UserProfileDto` | 400 ubicación · 401 · 404 |
| `POST /api/auth/profile-picture` | Usuario | `multipart`: `file` (JPG, PNG o WebP, <= 5 MB) | 200 `UserProfileDto` con URL firmada | 400 formato o tamaño · 404 · 502 Storage |
| `GET /api/auth/all-users` | Admin | Query: `search`, `role`, `state`, `page` (>= 1), `pageSize` (1–50, por defecto 10) | 200 `PagedResultDto<UserProfileDto>` | 401 · 403 |
| `PUT /api/auth/users/{userProfileId}` | Admin | JSON `{ name, lastName, age, state, city, role }` | 200 `UserProfileDto` | 400 edad fuera de 0–120, rol inválido, quitarse el rol propio, ubicación · 404 |
| `DELETE /api/auth/users/{userProfileId}` | Admin | — | 204 | 400 eliminarse a sí mismo · 404 · 502 Supabase Auth |

`UserProfileDto`: `userProfileId`, `email`, `name`, `lastName`, `profilePicture` (URL firmada de 1 h o vacío), `age`, `state`, `city`, `role`, `createdAt`, `updatedAt`.

`PagedResultDto<T>`: `items`, `page`, `pageSize`, `totalCount`, `totalPages`.

## Predicciones

Controlador `PredictionsController` (ruta `api/predictions`). Todas las acciones requieren usuario con perfil sincronizado (si no existe: 404 *"Perfil no encontrado. Llama a POST /api/auth/sync primero."*).

### `POST /api/predictions/predict`

Genera una predicción. Límite `predict` (10/min) y cuerpo máximo de 10 MB.

| Campo (`multipart`) | Tipo | Obligatorio | Regla |
|---|---|---|---|
| `file` | archivo | Sí | Imagen no vacía. |
| `zone` | texto | No | `rostro`, `cuello`, `torso`, `brazos`, `piernas`, `otra` (sin distinguir mayúsculas). |
| `symptoms` | texto | No | Etiquetas del catálogo separadas por coma. |
| `age` | entero | No | Se reenvía a `models`. |
| `additionalInfo` | texto | No | Notas libres; se reenvían a `models`. |

Respuesta 200 (`PredictionResultDto`):

```
{
  "predictionDraftId": "3f0c…-uuid",
  "skinDisease": "Melanoma",
  "aiFeedback": "Texto con la opinión y recomendaciones…",
  "percentDangerLevel": 0.82
}
```

Errores: 400 imagen inválida, síntomas o zona fuera de catálogo · 404 sin perfil · 429 · 500 respuesta de `models` no interpretable · 502 error de comunicación con `models`.

### `POST /api/predictions`

Guarda una predicción generada. Mismos campos que `predict` más:

| Campo | Regla |
|---|---|
| `state`, `city` | Par válido del catálogo INEGI; si ambos se omiten se usan los del perfil. |
| `predictionDraftId` | UUID devuelto por `predict`, vigente (1 h) y del mismo usuario. |

La imagen debe ser idéntica (SHA-256) a la usada en `predict`. Respuesta **201** con `PredictionHistoryItemDto`. Errores: 400 validación, *"La prediccion expiro o no existe…"* o *"La imagen no corresponde a la prediccion…"* · 404.

### `GET /api/predictions`

Historial del usuario, más reciente primero.

| Parámetro | Valores |
|---|---|
| `zone` | Zona exacta. |
| `skinDisease` | Valor canónico de la enfermedad. |
| `riskLevel` | `low` (< 0.33), `medium` (0.33–< 0.66), `high` (>= 0.66). |
| `dateFrom`, `dateTo` | Fechas ISO; comparan con `CreatedAt`. |

Respuesta 200: arreglo de `PredictionHistoryItemDto`: `predictionId`, `skinDisease`, `aiFeedback`, `percentDangerLevel`, `imageUrl` (URL firmada de 1 h), `zone`, `symptoms`, `state`, `city`, `additionalInfo`, `age`, `isCorrect`, `createdAt`.

### `PATCH /api/predictions/{id}/review`

Cuerpo `{ "isCorrect": true | false | null }`. Respuesta 204. Errores: 403 la predicción es de otro usuario · 404 no existe.

### `DELETE /api/predictions/{id}`

Borra la imagen (mejor esfuerzo) y el registro. Respuesta 204. Errores: 403 · 404.

## Asistente virtual

### `POST /api/chat`

Controlador `ChatController`. Límite `chat` (20/min).

```
{
  "message": "¿Cómo descargo el PDF?",
  "history": [ { "role": "user", "text": "Hola" }, { "role": "model", "text": "¡Hola! …" } ]
}
```

| Regla | Valor |
|---|---|
| `message` | No vacío, máximo 2 000 caracteres. |
| `history` | Máximo 50 turnos; `role` = `user` o `model`. |
| Rol enviado a `models` | `admin` solo si `UserProfiles.Role = "admin"`; en cualquier otro caso `user`. |

Respuesta 200 `{ "reply": "texto" }`. Errores: 400 validación · 429 · 503 servicio de chatbot no disponible.

## Datos de predicciones (administración)

Controlador `AdminPredictionDataController` (ruta `api/admin/prediction-data`). Solo administradores.

| Método y ruta | Descripción | Límite |
|---|---|---|
| `GET /api/admin/prediction-data/{template}` | Página de resultados agregados (`PagedResultDto<…RowDto>`). | Global |
| `GET /api/admin/prediction-data/{template}/csv` | CSV completo de la consulta (`text/csv; charset=utf-8`, con BOM). | `export` (6/min) |
| `GET /api/admin/prediction-data/{template}/export` | Paquete `application/zip` con `datos.csv` y `metadata.json`. | `export` (6/min) |

`{template}`: `geographic`, `timeseries`, `symptoms`, `quality`, `ageprofile`.

| Parámetro | Descripción |
|---|---|
| `dateFrom`, `dateTo` | Días completos en UTC (`dateTo` incluido); `dateFrom` <= `dateTo`. |
| `state`, `city`, `zone`, `skinDisease` | Coincidencia exacta; máximo 100 caracteres. |
| `review` | `reviewed`, `unreviewed`, `confirmed`, `refuted`. |
| `minCases` | Mínimo de predicciones por fila (por defecto 1). |
| `granularity` | `week` o `month` (solo `timeseries` y `quality`; por defecto `month`). |
| `page`, `pageSize` | Solo la consulta paginada; `pageSize` de 1 a 100 (por defecto 20). |

Descargas: nombre `prediccion_{template}_{yyyyMMdd}.csv|.zip`; separador coma, saltos `\r\n`, punto decimal, fechas `yyyy-MM-dd`, nulos vacíos; escape RFC 4180 y neutralización de fórmulas; máximo 500 000 filas; una exportación simultánea en el servidor; cada descarga se registra en el log con el administrador, la plantilla, las filas y los filtros.

Errores: 400 filtros inválidos o más de 500 000 filas · 401 · 403 · 404 plantilla inexistente · 429 *"Ya hay una descarga en curso"* o límite por minuto.

## Explicación de análisis (administración)

Controlador `AdminAnalysisController` (ruta `api/admin/analysis`). Límite `explain` (5/min, compartido) y cuerpo máximo de 65 KB.

| Método y ruta | Cuerpo |
|---|---|
| `POST /api/admin/analysis/explain` | `{ "summary": { "template": "geographic", … } }` |
| `POST /api/admin/analysis/compare` | `{ "comparison": { "template": "…", "a": {…}, "b": {…}, "comparability": {…} } }` |

Validación (`AnalysisSummaryValidator`): plantilla soportada; JSON de hasta 64 KB, profundidad 8, 5 000 nodos, 500 elementos por lista y 80 caracteres por texto; nombres de campo alfanuméricos; todo texto debe ser una etiqueta de catálogo (enfermedades, zonas, estados, ciudades, síntomas, fechas o etiquetas fijas). En `compare` son obligatorios `a`, `b` y `comparability`.

Respuesta 200 (`ExplanationDto`): `{ "explanation": "texto plano", "model": "gemini-3.6-flash", "cached": false }`.

Errores: 400 con la ruta del campo inválido · 401 · 403 · 429 · 503 *"El servicio de analisis…"* (sin conexión, error o más de 75 s).

## Salud

| Ruta | Respuesta |
|---|---|
| `GET /health` (backend) | 200 `Healthy`. Sin autenticación ni límite. Lo usa el *healthcheck* de Docker. |

## API interna del servicio `models`

Base: `http://tsubaki-models:8000` (Docker) o `http://localhost:8000`. Si `MODELS_API_KEY` está definida, toda ruta excepto `/health` exige el encabezado `X-API-Key` (si no coincide: 401 `{"detail": "API key inválida"}`). Errores de FastAPI con forma `{"detail": …}`; las validaciones de Pydantic devuelven 422.

| Método y ruta | Entrada | Salida | Errores |
|---|---|---|---|
| `GET /` | — | `{ message, version, model_path }` | 401 |
| `GET /health` | — | 200 `{ "status": "ok", "model_loaded": true }` o 503 `{ "status": "unavailable", "model_loaded": false }` | — |
| `POST /predict` | `multipart`: `file` (tipo `image/*`; extensión `.jpg`, `.jpeg`, `.png`, `.bmp`, `.tiff`, `.tif`), `zone`, `age`, `symptoms`, `additionalInfo` | `{ "opinion": { "SkinDisease", "AiFeedback", "PercentDangerLevel" }, "predictedClass", "confidence" }` | 400 no es imagen o extensión no soportada · 503 modelo no cargado · 500 otros (incluida la falta de clave de Gemini) |
| `POST /chat` | JSON `{ message (1–2000), history (<= 50, role user/model), user_role (user/admin) }` | `{ "reply": "…" }` | 422 · 503 sin clave de Gemini · 500 |
| `POST /analysis/explain` | JSON `{ "summary": {…} }` | `{ "explanation", "model" }` | 422 plantilla no soportada · 413 más de 64 KB · 503 sin clave · 502 error de Gemini |
| `POST /analysis/compare` | JSON `{ "comparison": {…} }` | `{ "explanation", "model" }` | Iguales a `/analysis/explain` |

Notas de comportamiento:

- `opinion.SkinDisease` siempre es una de las clases configuradas o `FueraDeAlcance`; `PercentDangerLevel` se normaliza a 0–1 (acepta 0–100 y porcentajes).
- `predictedClass` y `confidence` son la salida de la CNN, independiente de la opinión de Gemini.
- Gemini se invoca con `gemini-3.6-flash`: en `/predict` con respuesta JSON obligatoria; en `/chat` con temperatura 0.4 y 1 024 tokens; en `/analysis/*` con temperatura 0.3 y tiempo límite de 60 s.
- FastAPI publica `/docs` y `/redoc`; con `MODELS_API_KEY` definida también requieren la clave.

## Ejemplos

Iniciar sesión (después de obtener el token de Supabase) y consultar el perfil:

```
curl -i -X POST https://<dominio>/api/auth/login \
     -H "Content-Type: application/json" \
     -d '{"accessToken":"<jwt>"}' -c cookies.txt
curl -b cookies.txt https://<dominio>/api/auth/me
```

Exportar un paquete geográfico de 2026 (administrador):

```
curl -b cookies.txt -o geo.zip \
  "https://<dominio>/api/admin/prediction-data/geographic/export?dateFrom=2026-01-01&dateTo=2026-12-31&minCases=5"
```
