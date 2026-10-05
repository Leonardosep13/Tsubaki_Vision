# Análisis de datos de predicciones

Guía de la vista **Análisis por Predicción** (solo administradores): qué datos se guardan, cómo se
garantiza su calidad, qué plantillas se pueden consultar y descargar en CSV, qué patrones permite
encontrar cada análisis y cómo probarlo con datos de volumen.

- Frontend: ruta `/data` ([data-page.tsx](../frontend/app/pages/data-page.tsx)).
- Backend: `GET /api/admin/prediction-data/{template}` y `GET /api/admin/prediction-data/{template}/csv`
  ([AdminPredictionDataController.cs](../backend/Controllers/AdminPredictionDataController.cs)).
- Datos de prueba: [`scripts/testing-data/`](../scripts/testing-data).

## 1. Principios

- **Solo lectura de `Predictions`.** Las consultas nunca se unen con `UserProfiles`: no pueden exponer
  nombre, correo, foto ni identificador de usuario. Tampoco salen `ImageUrl`, `AiFeedback` ni
  `AdditionalInfo` (texto libre).
- **La limpieza se hace en la entrada**, no al exportar (ver §2). Así las consultas son `GROUP BY` simples y
  no gastan recursos filtrando ni normalizando.
- **Pensado para un servidor limitado**: agregaciones en la base de datos, paginación, CSV en streaming,
  límite de filas, una exportación a la vez.
- **Solo administradores.** El rol se verifica en el backend contra la base de datos (no basta con ocultar el
  botón en el frontend).

## 2. Calidad de datos garantizada en la entrada

| Campo | Cómo se garantiza |
|---|---|
| `SkinDisease` | El servicio `models` normaliza la opinión de Gemini a una de las 5 clases del clasificador o `FueraDeAlcance` (`_canonical_skin_disease` en `classifier.py`, ignora acentos y mayúsculas). El backend guarda el valor que **él mismo** recibió de `models`, no el que reenvíe el navegador. |
| `Symptoms` | Catálogo cerrado de 26 etiquetas: [`frontend/lib/symptoms.ts`](../frontend/lib/symptoms.ts) ↔ [`SymptomCatalog.cs`](../backend/Services/SymptomCatalog.cs). El backend valida, quita duplicados y guarda con el separador `, ` (las etiquetas no contienen comas). Vacío es válido. |
| `Zone` | `rostro`, `cuello`, `torso`, `brazos`, `piernas`, `otra`: `SKIN_ZONE_OPTIONS` (frontend) ↔ [`ZoneCatalog.cs`](../backend/Services/ZoneCatalog.cs). |
| `State` / `City` | Catálogo INEGI (`backend/Data/mexico-locations.json` ↔ `frontend/lib/mexico-locations.json`), validado con `IMexicoLocationService.TryNormalize`. |
| `PredictedClass` / `Confidence` | Salida de la CNN (independiente de la opinión de Gemini). `null` en registros anteriores a que se guardaran. |
| `PercentDangerLevel` | Estimación de Gemini entre 0 y 1 (no es una medición clínica; puede variar entre llamadas). |
| `IsCorrect` | Revisión profesional hecha por el usuario en el historial: `null` = sin revisión, `true` = correcta, `false` = incorrecta. |
| `Age` | La envía el cliente (edad del perfil). `0` significa "no especificada". |

Los registros anteriores a estos catálogos pueden traer síntomas en texto libre; aparecen tal cual en las
plantillas.

## 3. Plantillas

Todas aceptan los mismos filtros (§5). Los nombres de columna del CSV están en `snake_case`.

| Plantilla (`{template}`) | Una fila es… | Columnas (CSV) |
|---|---|---|
| `geographic` | Estado + ciudad + zona + enfermedad (agregado) | `state, city, zone, skin_disease, cases, reviewed, confirmed, avg_danger, max_danger` |
| `timeseries` | Periodo (semana o mes) + estado + enfermedad (agregado) | `period_start, state, skin_disease, cases, reviewed, confirmed, avg_danger, max_danger, p95_danger` |
| `associations` | Un caso **con síntomas** | `case_id, age_group, zone, skin_disease, symptoms` |
| `clustering` | Un caso | `case_id, age, state, city, zone, skin_disease, percent_danger_level, confidence, is_correct` |

Notas por plantilla:

- `reviewed` = predicciones con revisión profesional; `confirmed` = las marcadas como correctas.
- `timeseries`: las semanas inician en lunes y el periodo se calcula en UTC. La granularidad por defecto es
  `month`. El p95 del riesgo se calcula con `percentile_cont`.
- `associations`: `age_group` es uno de `0-17`, `18-29`, `30-44`, `45-59`, `60+` (vacío si la edad es 0). En el
  CSV los síntomas van **unidos por `|`** en una sola columna (en pandas: `str.split('|')`).
- `clustering`: `age` sale vacía si es 0; `confidence` y `is_correct` salen vacíos si son `null`.
- Enfermedades en CSV y API usan el valor original (`CarcinomasEpidermicos`); la pantalla las muestra con un
  nombre legible (`formatSkinDisease` en `frontend/lib/skin-disease.ts`).

## 4. Qué patrones permite encontrar cada análisis

| Análisis | Patrones e información | Preguntas que responde | Técnicas típicas |
|---|---|---|---|
| **Geográfico** | **Focos y brotes** (ciudades con más casos de una enfermedad de lo esperado); perfil regional (p. ej. más cáncer de piel en estados soleados); zonas con riesgo promedio alto; calidad del modelo por región (`confirmed` frente a `reviewed`) | ¿Dónde se concentra cada enfermedad? ¿Hay regiones anormalmente altas? ¿Dónde acierta o falla más la predicción? | Mapas de calor, tasas por ciudad, comparación contra el promedio nacional, valores atípicos |
| **Series temporales** | Tendencia de uso; **estacionalidad** (p. ej. Acné de mayo a septiembre, mayor riesgo de Melanoma en verano); picos y brotes en el tiempo; cambios de gravedad (p95) aunque los casos no cambien | ¿Cuándo aumentan los casos? ¿Un pico es real o solo más uso de la app? ¿Empeora el riesgo? | Descomposición (tendencia/estacionalidad/residuo), medias móviles, detección de anomalías, pronóstico |
| **Reglas de asociación** | Síntomas que van juntos; combinaciones características de una enfermedad ("Bordes irregulares" + "Varios colores" → Melanoma); reglas con contexto (síntomas + zona + edad → enfermedad); capturas incoherentes | ¿Qué síntomas coinciden? ¿Qué combinación sugiere una enfermedad? ¿Los síntomas son coherentes con la predicción? | Apriori / FP-Growth con soporte, confianza y *lift* |
| **Clustering** | Grupos de casos con perfil parecido (jóvenes con riesgo bajo, mayores con riesgo alto); casos atípicos; segmentos a priorizar; dónde duda el modelo (confianza baja, predicciones refutadas) | ¿Qué tipos de casos existen realmente? ¿Qué grupo concentra los casos graves? | K-means, DBSCAN, jerárquico; PCA/UMAP para visualizar |

Usos en el producto: alertas de salud pública (geográfico), campañas por temporada (temporal), validar el
catálogo de síntomas y el prompt de Gemini (asociación), segmentar usuarios (clustering) y, de forma
transversal, ver **dónde falla la predicción** para decidir qué datos reunir al reentrenar.

### Cuidados al interpretar

- **Más casos no es más enfermedad**: una ciudad con más predicciones puede tener solo más usuarios. Compara
  proporciones (p. ej. % de Sarna sobre el total de la ciudad), no conteos.
- **No es una muestra aleatoria**: solo entran quienes usan la app y suben una foto. Sirve para comparar
  grupos, no para estimar la prevalencia real.
- **Pocas revisiones y sesgadas**: `reviewed`/`confirmed` son una minoría y tienden a ser casos graves; reporta
  siempre el tamaño de muestra y no trates `null` como "incorrecto".
- **Celdas con pocos casos**: usa `minCases` para no concluir con 1 o 2 registros.
- **El riesgo lo estima Gemini**; la confianza de la CNN (`confidence`) es más estable para comparar.
- **Correlación no es causa**: genera hipótesis y valídalas con un profesional.
- **Anonimato**: sin id de usuario no se pueden seguir varias predicciones de una misma persona. Con filtros
  muy estrechos, una fila de un solo caso podría ser identificable (por eso existe `minCases`).

## 5. API

### Consulta paginada

`GET /api/admin/prediction-data/{template}` con `{template}` ∈ `geographic | timeseries | associations | clustering`.

| Parámetro | Descripción |
|---|---|
| `dateFrom`, `dateTo` | Rango de fechas de creación (días completos en UTC; `dateTo` incluido). `dateFrom` no puede ser posterior a `dateTo`. |
| `state`, `city`, `zone`, `skinDisease` | Coincidencia exacta con el valor canónico (máx. 100 caracteres). |
| `review` | `reviewed`, `unreviewed`, `confirmed` o `refuted`. |
| `minCases` | Solo plantillas agregadas: mínimo de predicciones por fila (por defecto 1). |
| `granularity` | Solo `timeseries`: `week` o `month` (por defecto `month`). |
| `page`, `pageSize` | Paginación (página ≥ 1; `pageSize` entre 1 y 100, por defecto 20). |

Respuesta: `{ items, page, pageSize, totalCount, totalPages }` (mismo formato que el listado de usuarios).

Errores: `401` sin sesión, `403` si no es admin, `404` plantilla inexistente, `400` filtros inválidos.

### Descarga CSV

`GET /api/admin/prediction-data/{template}/csv` con los mismos filtros (ignora `page`/`pageSize`) y devuelve
**todas** las filas que los cumplen.

- **Streaming**: se lee de la base y se escribe fila por fila; la memoria no crece con el tamaño del resultado.
- **Máximo 500 000 filas** por descarga (`PredictionDataService.MaxExportRows`). Si se supera, responde `400` con
  un mensaje pidiendo más filtros, antes de enviar el archivo.
- **Una exportación a la vez** en todo el servidor (`429` si hay otra en curso) y **6 por minuto por usuario**
  (política `export`).
- **Auditoría**: cada descarga queda en el log (admin, plantilla, filas y filtros).
- **Formato**: UTF-8 **con BOM** (Excel respeta los acentos; con pandas usa `encoding="utf-8-sig"` si ves un
  carácter extraño en la primera columna), separador coma, saltos `\r\n`, punto decimal, fechas `yyyy-MM-dd`,
  valores nulos vacíos, `is_correct` como `true`/`false`.
- **Seguridad del CSV**: escape RFC 4180 y neutralización de fórmulas (`=`, `+`, `-`, `@` al inicio se
  anteponen con `'`) — ver [`CsvFormat.cs`](../backend/Services/CsvFormat.cs).
- Nombre del archivo: `prediccion_{plantilla}_{yyyyMMdd}.csv`.

En la pantalla, el botón **Descargar CSV** usa la **última búsqueda aplicada** (no los filtros en edición) y
espera hasta 2 minutos por el archivo.

## 6. Datos de prueba y medición de latencias

Los scripts de [`scripts/testing-data/`](../scripts/testing-data) crean copias de las tablas con el prefijo
`TESTING_` y las llenan con datos sintéticos, sin tocar las tablas reales.

| Archivo | Qué hace |
|---|---|
| `01_create_testing_tables.sql` | Crea `TESTING_UserProfiles` y `TESTING_Predictions` (copia exacta, con FK en cascada y RLS activado). Idempotente. |
| `02_seed_testing_data.sql` | **Borra** el contenido de las tablas `TESTING_` y las llena con 300 usuarios y 200 000 predicciones de 24 meses (semilla fija). Ajusta los volúmenes al inicio del script. |
| `04_testing_indexes.sql` | Opcional: índices solo sobre las tablas de prueba, para comparar latencias antes y después. |
| `03_drop_testing_tables.sql` | Elimina las tablas de prueba. |

Orden: `01` → `02` → (`04`) → … → `03`. Se ejecutan en el SQL Editor de Supabase (o con `psql`). En un Postgres
local, el `02` tarda unos 15 s para 200 000 filas; si el editor agota el tiempo, baja `v_predictions`.

### Que el backend lea las tablas de prueba

Define en `backend/.env`:

```dotenv
PREDICTION_DATA_TABLE_PREFIX=TESTING_
```

Solo afecta a `/api/admin/prediction-data` (el login, los usuarios y el historial siguen usando las tablas
reales, así que tu cuenta admin funciona igual). El backend lo avisa en el arranque. El prefijo solo admite
letras, números y guion bajo (máx. 40). **Déjalo vacío en producción.**

### Patrones plantados (para verificar cada plantilla)

- **Geográfico**: brote de Sarna en Iztapalapa y Ecatepec de Morelos (hace 70–100 días); Melanoma/Carcinoma ×2 en
  Sonora, Baja California, Baja California Sur y Chihuahua; 59 ciudades, varias con muy pocos casos.
- **Temporal**: volumen creciente; Acné ×1.6 de mayo a septiembre; riesgo de Melanoma/Carcinoma mayor de junio a
  agosto.
- **Asociación**: cada enfermedad con sus síntomas típicos (35 %) y ruido (3 %).
- **Clustering**: edad media por enfermedad (Acné 19, Carcinoma 62…) y riesgo correlacionado con la enfermedad.
- **Revisión**: ~10–15 % con `IsCorrect`; precisión entre 0.50 y 0.88 según la enfermedad.
- **Casos borde**: edad 0 (3 %), sin síntomas (8 %), síntomas antiguos en texto libre (2 %), `FueraDeAlcance`,
  `PredictedClass`/`Confidence` nulos (8 %).

### Tiempos de referencia

Medidos en un Postgres local (Docker) con 200 000 filas, primera página (valores orientativos; con el servidor de
Supabase serán mayores): `geographic` ≈ 110 ms, `timeseries` (mes) ≈ 240 ms, `associations` ≈ 17 ms,
`clustering` ≈ 13 ms (≈ 60 ms en la última página por el `OFFSET`). Exportar 200 000 filas a CSV tomó menos de 1 s
con memoria estable. `timeseries` es la plantilla más pesada: mídela con y sin los índices del script `04`; si
ayudan, agrégalos a las tablas reales con una migración de EF Core.

## 7. Agregar una plantilla nueva

1. Define el DTO de fila en `backend/Models/Dtos/PredictionDataDtos/PredictionDataRowDtos.cs` (sin datos
   personales).
2. Agrega a `IPredictionDataRepository` / `PredictionDataRepository` la consulta paginada y su variante en
   streaming (`Stream…Async`), reutilizando `Filter()`.
3. Agrega a `PredictionDataService` el método de consulta, el caso en `CountAsync`/`WriteCsvAsync`, los
   encabezados CSV y el nombre en `Templates`.
4. Agrega el caso en `AdminPredictionDataController.Get`.
5. Frontend: tipo de fila en `app/api/prediction-data.ts`, columnas y caso en `app/pages/data-page.tsx`.
6. Valídala con los datos de prueba (§6) y actualiza esta guía.
