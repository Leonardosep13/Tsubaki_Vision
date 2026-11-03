## Introducción

Este documento describe el diseño interno del software con notación UML: **diagramas de clases** (estructura estática del backend, del servicio `models` y de los módulos del frontend), **diagramas de secuencia** de los flujos principales y **diagramas de estados** de las entidades con ciclo de vida.

Convenciones del código que se reflejan en los diagramas:

- Backend en C# con espacios de nombres `backend.Controllers`, `backend.Services`, `backend.Repository`, `backend.Models` y `backend.Data`.
- Las dependencias se inyectan por constructor y se registran en `Program.cs`: servicios y repositorios con vida *scoped*; catálogos y cachés como *singleton*; los clientes HTTP (`PredictionService`, `ChatService`, `AnalysisService`, `SupabaseStorageService`) con `AddHttpClient`.
- En `models` (Python) cada servicio se instancia una sola vez al cargar `main.py`.
- El frontend usa componentes de función de React y módulos TypeScript, por lo que se representa con un diagrama de módulos.

## Diagramas de clases

### Dominio y persistencia

Las entidades son clases simples con propiedades `required`. El contexto de EF Core expone los dos conjuntos de datos.

[[diagrama:04-01]]

### Repositorios

[[diagrama:04-02]]

`PredictionRepository.GetFilteredByUserProfileIdAsync` traduce el filtro `riskLevel` a rangos de `PercentDangerLevel`: `low` < 0.33, `medium` de 0.33 a < 0.66 y `high` >= 0.66, y ordena por fecha descendente. `UserProfileRepository.SearchAsync` busca con `ILIKE` en nombre, apellido y correo (escapando `%` y `_`) y ordena por nombre, apellido e identificador.

### Servicios de perfiles, predicciones y almacenamiento

[[diagrama:04-03]]

Reglas relevantes de estos servicios:

| Clase | Regla |
|---|---|
| `UserProfileService` | Los campos vacíos no sobrescriben datos; estado y ciudad solo se actualizan juntos. Las fotos se devuelven como URL firmadas. |
| `PredictionService` | Calcula el SHA-256 de la imagen al predecir y al guardar; si no coincide, rechaza. Propietario verificado antes de revisar o borrar (`UnauthorizedAccessException` › 403). |
| `SupabaseStorageService` | Solo acepta `image/jpeg`, `image/png` e `image/webp` de hasta 5 MB; genera el nombre del objeto en el servidor; el borrado de objetos es de mejor esfuerzo. |
| `PredictionDraftCache` | `MemoryCache` propia con `SizeLimit` 5 000 y expiración absoluta de 1 hora; `Get` exige que el borrador sea del mismo usuario. |

### Servicios de exportación, análisis y asistente

[[diagrama:04-04]]

`CsvFormat.Escape` aplica el escape RFC 4180 y antepone `'` a los valores que empiezan con `=`, `+`, `-` o `@` para neutralizar fórmulas en hojas de cálculo. `AnalysisSummaryValidator` admite como texto solo enfermedades, zonas, estados y ciudades del catálogo, síntomas del catálogo, fechas y etiquetas fijas (`FixedLabels`).

### Controladores

[[diagrama:04-05]]

### Objetos de transferencia

[[diagrama:04-06]]

### Servicio de inferencia `models`

[[diagrama:04-07]]

### Módulos del frontend

[[diagrama:04-08]]

## Diagramas de secuencia

Se documentan los ocho flujos principales. En todos, el navegador envía la cookie `auth_token` y el middleware JWT del backend la valida antes de llegar al controlador; para simplificar, ese paso no se repite.

### Registro e inicio de sesión

[[diagrama:04-09]]

### Generar una predicción

[[diagrama:04-10]]

### Guardar la predicción

[[diagrama:04-11]]

### Historial, revisión profesional y eliminación

[[diagrama:04-12]]

### Eliminación de un usuario (administración)

[[diagrama:04-13]]

### Exportar datos anonimizados

[[diagrama:04-14]]

### Explicar un análisis con IA

[[diagrama:04-15]]

### Asistente virtual

[[diagrama:04-16]]

## Diagramas de estados

Solo cinco elementos tienen un ciclo de vida con estados relevantes. Los demás datos (por ejemplo, las explicaciones en caché o las filas de exportación) se crean y caducan sin transiciones intermedias.

### Borrador de predicción

[[diagrama:04-17]]

> Observación (riesgo): `PredictionDraftCache` usa `MemoryCache` con `SizeLimit` de 5 000. Cuando el límite se alcanza, .NET deja de agregar entradas hasta compactar la caché, así que un borrador nuevo podría no conservarse y el usuario vería "La predicción expiró" al guardar. Los borradores descartados permanecen hasta una hora; con el límite de 10 predicciones por minuto, bastaría con que unas nueve cuentas generaran predicciones sin guardarlas durante una hora seguida para llenarla.

### Revisión profesional

[[diagrama:04-18]]

### Sesión en el navegador

[[diagrama:04-19]]

### Cuenta de usuario

[[diagrama:04-20]]

### Archivo en el Dashboard de Análisis

[[diagrama:04-21]]
