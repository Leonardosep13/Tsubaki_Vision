## Introducción

La información persistente de Tsubaki Vision se reparte en tres lugares:

1. **PostgreSQL (Supabase)**: dos tablas de negocio, `UserProfiles` y `Predictions`, creadas por EF Core.
2. **Supabase Storage**: las imágenes (fotos de perfil y fotos de lesiones), referenciadas por ruta desde las tablas.
3. **Memoria del backend**: cachés temporales que no sobreviven a un reinicio.

Además, el sistema produce archivos de intercambio (CSV y paquete `.zip`) con un contrato versionado. Las cuentas de acceso viven en Supabase Auth (`auth.users`), que el proyecto no administra directamente.

## Diagrama entidad-relación

[[diagrama:03-01]]

### Relaciones e índices

| Elemento | Definición | Origen |
|---|---|---|
| PK `UserProfiles` | `UserProfileId` (identity) | Migración `Deploy` |
| PK `Predictions` | `PredictionId` (identity) | Migración `Deploy` |
| FK `FK_Predictions_UserProfiles_UserProfileId` | `Predictions.UserProfileId` › `UserProfiles.UserProfileId`, `ON DELETE CASCADE` | Migración `Deploy` |
| Índice `IX_Predictions_UserProfileId` | Sobre la llave foránea | Convención de EF Core |
| Índice único `IX_UserProfiles_AuthUserId` | Un perfil por cuenta de Supabase | `ApplicationDbContext.OnModelCreating` |
| Relación lógica con `auth.users` | `UserProfiles.AuthUserId` = `sub` del JWT; sin FK física | `ProfileController`, `SupabaseStorageService.DeleteAuthUserAsync` |

Cardinalidad: un perfil tiene cero o muchas predicciones; cada predicción pertenece exactamente a un perfil. Una cuenta de Supabase tiene como máximo un perfil.

## Diccionario de datos

### Tabla `UserProfiles`

Entidad C#: `User_Profile` (`backend/Models/User_Profile.cs`). Todas las columnas son obligatorias (`NOT NULL`).

| Columna | Tipo PostgreSQL | Restricciones | Descripción | Valores y reglas |
|---|---|---|---|---|
| `UserProfileId` | `integer` | PK, identity | Identificador interno del perfil. | Autogenerado. |
| `Email` | `text` | NOT NULL | Correo de la cuenta. | Se toma del claim `email` del JWT al sincronizar. |
| `Name` | `text` | NOT NULL | Nombre. | Puede quedar vacío si no se envía. |
| `LastName` | `text` | NOT NULL | Apellido. | Puede quedar vacío. |
| `Age` | `integer` | NOT NULL | Edad. | `0` si no se indica; el admin solo puede asignar 0–120. |
| `ProfilePicture` | `text` | NOT NULL | Ruta del objeto en el bucket `profile-pictures` (`{authUserId}/{guid}.{ext}`). | Vacío si no hay foto. La API devuelve una URL firmada de 1 h. |
| `Role` | `text` | NOT NULL | Rol de autorización. | `user` (por defecto) o `admin`. |
| `State` | `text` | NOT NULL | Estado de México. | Nombre canónico del catálogo INEGI o vacío. |
| `City` | `text` | NOT NULL | Municipio o ciudad. | Debe pertenecer al estado; vacío si no se indica. |
| `AuthUserId` | `uuid` | NOT NULL, UNIQUE | Identificador de la cuenta en Supabase Auth. | Claim `sub` del JWT. |
| `CreatedAt` | `timestamp with time zone` | NOT NULL | Fecha de creación (UTC). | Asignada por el servicio. |
| `UpdatedAt` | `timestamp with time zone` | NOT NULL | Última modificación (UTC). | Actualizada por `GenericRepository.UpdateAsync`. |

### Tabla `Predictions`

Entidad C#: `Prediction` (`backend/Models/Prediction.cs`).

| Columna | Tipo PostgreSQL | Nulo | Descripción | Valores y reglas |
|---|---|---|---|---|
| `PredictionId` | `integer` | No | Identificador (PK, identity). | Autogenerado. |
| `SkinDisease` | `text` | No | Condición final (opinión de Gemini normalizada). | `Acne`, `CarcinomasEpidermicos`, `Lunar`, `Melanoma`, `Sarna` o `FueraDeAlcance`. |
| `ImageUrl` | `text` | No | Ruta del objeto en el bucket `predictions` (`{userProfileId}/{guid}.{ext}`). | Nunca sale en las plantillas de análisis. |
| `AiFeedback` | `text` | No | Texto de la opinión con recomendaciones. | Generado por la IA. |
| `PercentDangerLevel` | `numeric(5,4)` | No | Nivel de riesgo estimado por Gemini. | 0 a 1. Bajo < 0.33 <= medio < 0.66 <= alto. |
| `PredictedClass` | `text` | Sí | Clase con mayor probabilidad según la CNN. | Una de las cinco clases; `null` en registros antiguos. |
| `Confidence` | `numeric(5,4)` | Sí | Probabilidad de la clase de la CNN. | 0 a 1; `null` en registros antiguos. |
| `Zone` | `text` | No | Zona del cuerpo. | `rostro`, `cuello`, `torso`, `brazos`, `piernas`, `otra` o vacío. |
| `State` | `text` | No | Estado (INEGI). | Si no se envía, se usa el del perfil. |
| `City` | `text` | No | Ciudad o municipio (INEGI). | Debe pertenecer al estado. |
| `Symptoms` | `text` | No | Síntomas seleccionados. | Etiquetas del catálogo de 26, sin duplicados, separadas por `", "`; vacío es válido. |
| `AdditionalInfo` | `text` | No | Notas adicionales del usuario. | Texto libre; nunca sale en las plantillas de análisis. |
| `Age` | `integer` | No | Edad al momento de la predicción. | La envía el navegador desde el perfil; `0` = no especificada. |
| `IsCorrect` | `boolean` | Sí | Revisión profesional. | `null` sin revisión, `true` confirmada, `false` refutada. |
| `CreatedAt` | `timestamp with time zone` | No | Fecha de creación (UTC). | |
| `UpdatedAt` | `timestamp with time zone` | No | Última modificación (UTC). | |
| `UserProfileId` | `integer` | No | Propietario (FK). | Borrado en cascada con el perfil. |

### Tablas de prueba `TESTING_UserProfiles` y `TESTING_Predictions`

Se crean con `scripts/testing-data/01_create_testing_tables.sql` mediante `CREATE TABLE … (LIKE … INCLUDING ALL)`, por lo que copian la estructura, los valores por defecto y los índices de las tablas reales; tienen llave foránea en cascada y **RLS activado sin políticas** (la API de datos de Supabase no las expone). `02_seed_testing_data.sql` borra su contenido y genera 300 usuarios y 200 000 predicciones de 24 meses con semilla fija. `04_testing_indexes.sql` agrega índices opcionales (`CreatedAt`, `SkinDisease`, `State` + `City`) solo sobre las tablas de prueba. El backend las usa únicamente en `/api/admin/prediction-data` cuando `PREDICTION_DATA_TABLE_PREFIX=TESTING_`.

## Datos fuera de la base relacional

[[diagrama:03-02]]

| Estructura | Ubicación | Vigencia | Contenido |
|---|---|---|---|
| Foto de perfil | Bucket `profile-pictures` | Hasta reemplazo o borrado del usuario | JPG, PNG o WebP de hasta 5 MB; nombre generado por el servidor. |
| Imagen de predicción | Bucket `predictions` | Hasta que se elimina la predicción o el usuario | JPG, PNG o WebP de hasta 5 MB. |
| URL firmada | Respuesta de la API | 3 600 s | Enlace temporal generado con la *service role key*. |
| `StoredPredictionDraft` | `PredictionDraftCache` (memoria) | 1 h, máximo 5 000 entradas, un solo uso | Resultado completo de la IA, usuario y SHA-256 de la imagen. |
| Explicación de análisis | `AnalysisExplanationCache` (memoria) | 6 h, máximo 200 entradas | Texto y modelo, con llave SHA-256 de `tipo + JSON`. |
| Cookie `auth_token` | Navegador | 1 h | JWT de Supabase (`HttpOnly`, `SameSite=Lax`, `Secure` en producción). |
| Historial del chatbot | Memoria del navegador | Mientras dure la página | Turnos `user` / `model`; se reenvía en cada mensaje. |

## Estructuras de salida para análisis

Las plantillas de `/api/admin/prediction-data/{template}` devuelven filas agregadas. Las columnas del CSV usan `snake_case`; en JSON se usan los nombres de los DTO en `camelCase`.

| Plantilla | DTO | Columnas CSV |
|---|---|---|
| `geographic` | `GeographicRowDto` | `state, city, zone, skin_disease, cases, reviewed, confirmed, avg_danger, max_danger` |
| `timeseries` | `TimeSeriesRowDto` | `period_start, state, skin_disease, cases, reviewed, confirmed, avg_danger, max_danger, p95_danger` |
| `symptoms` | `SymptomRowDto` | `symptom, skin_disease, cases, symptom_cases, disease_cases, total_cases` |
| `quality` | `QualityRowDto` | `period_start, skin_disease, confidence_bin, cases, with_cnn, cnn_agrees, reviewed, confirmed` |
| `ageprofile` | `AgeProfileRowDto` | `age_group, skin_disease, cases, avg_danger, high_risk_cases, reviewed, confirmed` |

### Significado de las columnas agregadas

| Columna | Significado |
|---|---|
| `cases` | Número de predicciones del grupo. |
| `reviewed` / `confirmed` | Predicciones con revisión profesional / marcadas como correctas. |
| `avg_danger`, `max_danger`, `p95_danger` | Promedio, máximo y percentil 95 de `PercentDangerLevel`. |
| `period_start` | Inicio de semana (lunes) o de mes, en UTC (`yyyy-MM-dd`). |
| `symptom_cases`, `disease_cases`, `total_cases` | Casos con el síntoma, con la enfermedad y totales del alcance; permiten calcular cobertura y *lift*. |
| `confidence_bin` | Rango de confianza de la CNN: `0-49`, `50-69`, `70-89`, `90-100` o `N/D`. |
| `with_cnn`, `cnn_agrees` | Casos con clase de CNN guardada / casos en que coincide con la enfermedad final. |
| `age_group` | `0-17`, `18-29`, `30-44`, `45-59`, `60+` o `N/D` (edad 0). |
| `high_risk_cases` | Casos con riesgo >= 0.66. |

### Contrato `metadata.json` del paquete `.zip`

[[diagrama:03-03]]

Clase `ExportMetadataDto`, `schemaVersion` = 1. El frontend rechaza versiones mayores a la soportada.

| Campo | Tipo | Descripción |
|---|---|---|
| `kind` | texto | Siempre `tsubaki-prediction-data`. |
| `schemaVersion` | entero | Versión del contrato (1). |
| `template` | texto | Plantilla exportada. |
| `generatedAtUtc` | fecha y hora | Momento de generación. |
| `rowCount` | entero | Filas escritas en el CSV. |
| `dataSource` | texto | `real` o `testing`. |
| `csvFile` | texto | `datos.csv`. |
| `columns` | lista | Encabezados del CSV en orden. |
| `filters` | objeto | `dateFrom`, `dateTo`, `state`, `city`, `zone`, `skinDisease`, `review`, `minCases`, `granularity` (o `null`). |

## Reglas de integridad y calidad

- Los catálogos (síntomas, zonas, INEGI) se validan en el backend aunque el frontend ya restrinja las opciones.
- El resultado de la IA se copia del borrador del servidor; el navegador nunca lo reenvía.
- La enfermedad se normaliza en `models` ignorando acentos y mayúsculas; cualquier otro valor pasa a `FueraDeAlcance`.
- Los registros anteriores a los catálogos pueden contener síntomas en texto libre; las consultas los muestran tal cual y el resumen del dashboard agrupa los valores fuera de catálogo como `Otro`.
- Los cambios de esquema requieren una migración de EF Core (`dotnet ef migrations add …`).
