## Glosario

| Término | Definición |
|---|---|
| **Administrador (admin)** | Cuenta con `Role = "admin"` en `UserProfiles`. Accede a `/users`, `/data` y `/analysis`. |
| **AUC-ROC** | Área bajo la curva ROC; mide qué tan bien separa el modelo una clase de las demás (1 = perfecto, 0.5 = azar). |
| **Agregado / plantilla agregada** | Tabla en la que cada fila resume varias predicciones (conteos, promedios); nunca representa a una sola persona. |
| **App Router** | Sistema de rutas de Next.js basado en la carpeta `app/`. |
| **Asistente virtual (chatbot)** | Componente que responde dudas de uso con Gemini, usando el manual de usuario como fuente. |
| **AutoMapper** | Librería de .NET que copia datos entre entidades y DTO. |
| **Borrador de predicción** | Resultado de la IA guardado temporalmente (1 h) en la memoria del backend hasta que el usuario lo guarda. Se identifica con `predictionDraftId`. |
| **Bucket** | Contenedor de archivos en Supabase Storage (`profile-pictures`, `predictions`). |
| **Caddy** | Servidor web y proxy inverso que obtiene certificados TLS automáticamente. |
| **Calibración** | Grado en que la confianza de la CNN coincide con la tasa real de aciertos (confirmaciones profesionales). |
| **Catálogo** | Lista cerrada de valores válidos (síntomas, zonas, estados y ciudades, enfermedades). |
| **CNN** | Red neuronal convolucional; aquí, el clasificador EfficientNetB3 que produce `predictedClass` y `confidence`. |
| **Cobertura** | En la plantilla de síntomas: proporción de casos de una enfermedad que reportan un síntoma (`cases / disease_cases`). |
| **CORS** | Mecanismo del navegador que limita qué orígenes pueden llamar a una API. |
| **CSV** | Archivo de texto con valores separados por comas. |
| **Dashboard de Análisis** | Pantalla `/analysis` donde el administrador carga paquetes exportados, ve gráficas y pide explicaciones. |
| **DFD** | Diagrama de flujo de datos. |
| **Duplicado entre subconjuntos (fuga de datos)** | Misma imagen presente en entrenamiento y en prueba; infla las métricas de prueba. |
| ***Early stopping*** | Detención del entrenamiento cuando la pérdida de validación deja de mejorar. |
| **ECE** | *Expected Calibration Error*: diferencia promedio entre la confianza del modelo y su tasa real de acierto. |
| **DTO** | *Data Transfer Object*: clase que define el contrato de entrada o salida de un endpoint. |
| **EF Core** | Entity Framework Core, ORM de .NET usado para PostgreSQL. |
| **EfficientNetB3** | Arquitectura de red neuronal convolucional usada por el clasificador (entrada 300×300). |
| **F1** | Media armónica de precisión y recall. |
| ***Fine-tuning* (ajuste fino)** | Segunda fase del entrenamiento en la que se reentrenan las capas superiores del backbone con una tasa de aprendizaje baja. |
| **Endpoint** | Combinación de método HTTP y ruta que expone una operación. |
| **FastAPI** | Framework web de Python usado por el servicio `models`. |
| **Fuera de alcance (`FueraDeAlcance`)** | Valor que indica que la condición no corresponde a ninguna de las cinco clases o que la imagen no es adecuada. |
| **Gemini** | Modelo de lenguaje de Google (`gemini-3.6-flash`) usado para opiniones, explicaciones y el asistente. |
| **Grad-CAM** | Técnica que resalta las zonas de la imagen que más influyeron en la predicción de la CNN. |
| **Granularidad** | Tamaño del periodo en series de tiempo: semana (`week`) o mes (`month`). |
| **Healthcheck** | Comprobación automática de que un contenedor responde. |
| **HSTS** | Encabezado que obliga al navegador a usar HTTPS. |
| **ISIC** | *International Skin Imaging Collaboration*. Según confirmó el equipo, todas las imágenes del conjunto de entrenamiento provienen del [ISIC Archive](https://www.isic-archive.com/), aunque algunas no lleven `ISIC_` en el nombre de archivo. |
| **INEGI** | Instituto Nacional de Estadística y Geografía; fuente del catálogo de estados y municipios. |
| **JWT** | *JSON Web Token*; token firmado por Supabase que identifica a la persona usuaria (claim `sub`). |
| ***Label smoothing*** | Técnica que suaviza las etiquetas de entrenamiento (aquí 0.05) para evitar sobreconfianza. |
| ***Lift*** | Cuántas veces es más frecuente un síntoma (o enfermedad) en un grupo que en el conjunto. |
| **Matriz de confusión** | Tabla que cruza la clase real con la predicha; la diagonal son los aciertos. |
| **Migración** | Script generado por EF Core que crea o modifica el esquema de la base. |
| **models** | Servicio de inferencia (FastAPI + TensorFlow + Gemini). |
| **Nivel de riesgo** | Clasificación de `PercentDangerLevel`: bajo (< 0.33), medio (0.33 a < 0.66), alto (>= 0.66). |
| **Paquete de análisis (.zip)** | Archivo exportado con `datos.csv` y `metadata.json` (plantilla, filtros y origen). |
| **pp (puntos porcentuales)** | Diferencia absoluta entre dos porcentajes (de 11 % a 13 % = +2 pp). |
| **Precisión (*precision*)** | De las veces que el modelo predijo una clase, proporción en que acertó. |
| **Predicción** | Resultado orientativo generado por la IA para una imagen; no es un diagnóstico. |
| ***Rate limiting*** | Límite de peticiones por usuario o IP en una ventana de tiempo. |
| **Recall (sensibilidad)** | De los casos reales de una clase, proporción que el modelo detectó. |
| **Revisión profesional** | Indicación del usuario de si un profesional confirmó (`true`) o refutó (`false`) la predicción. |
| **RLS** | *Row Level Security* de PostgreSQL. |
| ***Service role key*** | Clave de Supabase con permisos totales; solo la usa el backend. |
| **SHA-256** | Función de resumen criptográfico usada para comprobar que la imagen guardada es la misma que se analizó. |
| ***Streaming*** | Envío de datos conforme se leen, sin cargarlos completos en memoria. |
| **Supabase** | Plataforma gestionada que provee Auth, PostgreSQL y Storage. |
| ***Temperature scaling*** | Calibración que divide los logits entre una temperatura T (aquí 0.7) para que las probabilidades reflejen mejor la confianza real. |
| ***Transfer learning*** | Reutilizar una red preentrenada (EfficientNetB3 con ImageNet) como punto de partida. |
| **URL firmada** | Enlace temporal (1 h) para ver un archivo privado de Storage. |

## Anexo A. Catálogos y valores canónicos

### A.1 Enfermedades

| Valor canónico | Nombre en la interfaz | Clase de la CNN |
|---|---|---|
| `Acne` | Acné | 0 |
| `CarcinomasEpidermicos` | Carcinoma epidermoide | 1 |
| `Lunar` | Lunar | 2 |
| `Melanoma` | Melanoma | 3 |
| `Sarna` | Sarna | 4 |
| `FueraDeAlcance` | Fuera de alcance | — (solo opinión de Gemini) |

Fuentes: `models/app/config.py`, `frontend/lib/skin-disease.ts`. En el resumen del Dashboard, cualquier valor ajeno se agrupa como `Otro`.

### A.2 Zonas del cuerpo

`rostro`, `cuello`, `torso`, `brazos`, `piernas`, `otra` (`backend/Services/ZoneCatalog.cs` / `SKIN_ZONE_OPTIONS` en `analysis-form-card.tsx`).

### A.3 Síntomas (26)

| Grupo | Etiquetas |
|---|---|
| Acné (6) | Granos o espinillas · Puntos negros o blancos · Pústulas con pus · Nódulos o quistes dolorosos · Piel grasosa · Cicatrices o marcas de granos |
| Lesiones sospechosas (5) | Llaga que no cicatriza · Bulto rojo o firme · Lesión escamosa o con costra · Superficie áspera o verrugosa · Dolor o sensibilidad en la lesión |
| Lunares (3) | Mancha o lunar pigmentado · Lunar elevado o abultado · Lunar de aparición reciente |
| Cambios de un lunar o lesión (6) | Forma asimétrica · Bordes irregulares · Varios colores en la lesión · Diámetro mayor a 6 mm · Cambio de tamaño o color · Sangrado o ulceración |
| Sarna (6) | Picazón intensa · Picazón que empeora de noche · Erupción de pequeños granitos · Líneas o surcos en la piel · Lesiones entre dedos o muñecas · Contacto con personas con síntomas similares |

Fuentes: `backend/Services/SymptomCatalog.cs` / `frontend/lib/symptoms.ts`. Se guardan separadas por `", "`.

### A.4 Ubicaciones

Catálogo INEGI de 32 entidades federativas con sus municipios: `backend/Data/mexico-locations.json` / `frontend/lib/mexico-locations.json`. La comparación ignora mayúsculas, acentos y espacios repetidos, y se guarda el nombre canónico.

### A.5 Umbrales y rangos

| Concepto | Valores | Fuente |
|---|---|---|
| Nivel de riesgo | bajo < 0.33 <= medio < 0.66 <= alto | `frontend/lib/risk-level.ts`, `PredictionRepository` |
| Riesgo alto en plantillas | >= 0.66 | `PredictionDataRepository.Aggregates.cs` |
| Rangos de edad | `0-17`, `18-29`, `30-44`, `45-59`, `60+`, `N/D` (edad 0) | Backend y `analysis-package.ts` |
| Rangos de confianza de la CNN | `0-49`, `50-69`, `70-89`, `90-100`, `N/D` | Backend y `analysis-package.ts` |
| Foco geográfico (Dashboard) | *lift* >= 1.5, mín. 30 casos en la ciudad y 10 de la enfermedad | `analysis-summary.ts` |
| Asociación fuerte síntoma–enfermedad | >= 30 casos y *lift* >= 1.5 | `analysis-summary-extra.ts` |
| Diferencia resaltada en comparaciones | >= 2 pp (`NOTABLE = 0.02`) | `analysis-format.ts` |

## Anexo B. Límites y tiempos del sistema

| Límite | Valor | Dónde |
|---|---|---|
| Peticiones globales | 120 por minuto por usuario/IP | `Program.cs` |
| Predicciones | 10 por minuto | `Program.cs` (`predict`) |
| Exportaciones | 6 por minuto y 1 simultánea en el servidor | `Program.cs`, `AdminPredictionDataController` |
| Explicaciones IA | 5 por minuto (compartido entre `explain` y `compare`) | `Program.cs` (`explain`) |
| Mensajes al asistente | 20 por minuto; 2 000 caracteres; 50 turnos | `Program.cs`, `ChatController` |
| Subida de imagen (predicción) | 10 MB en el backend; 5 MB al guardarla en Storage | `PredictionsController`, `SupabaseStorageService` |
| Foto de perfil | 5 MB; JPG, PNG o WebP | `ProfileController`, `SupabaseStorageService` |
| Cuerpo máximo en el proxy | 12 MB | `Caddyfile` |
| Filas por exportación | 500 000 | `PredictionDataService.MaxExportRows` |
| Archivo en el Dashboard | 60 MB y 500 000 filas | `analysis-package.ts` |
| Resumen para la IA | 64 KB, profundidad 8, 5 000 nodos, 500 elementos, 80 caracteres por texto | `AnalysisSummaryValidator` |
| Vigencia de la sesión | 1 hora (cookie) | `AuthController` |
| Borrador de predicción | 1 hora, 5 000 entradas | `PredictionDraftCache` |
| Caché de explicaciones | 6 horas, 200 entradas | `AnalysisExplanationCache` |
| URL firmadas | 1 hora | `SupabaseStorageService` |
| Tiempo límite del proxy | 90 s | `Caddyfile` |
| Backend › `models` (análisis) | 75 s | `Program.cs` |
| `models` › Gemini (análisis) | 60 s | `analysis.py` |
| Navegador › backend | 8 s por defecto; 60 s predecir; 30 s guardar y chat; 90 s análisis; 120 s descargas | `app/api/*.ts` |

## Anexo C. Matriz de trazabilidad

| Requisito | Caso de uso | Endpoint(s) | Código principal | Diagramas |
|---|---|---|---|---|
| RF-01 | CU-01 | `POST /api/auth/login`, `/sync`, `/profile-picture` | `register-form.tsx`, `ProfileController`, `UserProfileService` | 04-09, 04-20 |
| RF-02 | CU-02, CU-03 | `POST /api/auth/login`, `/logout` | `AuthController`, `use-session-state.ts` | 04-09, 04-19 |
| RF-03 | CU-01, CU-02 | `POST /api/auth/sync` | `UserProfileService.GetOrCreateProfileAsync` | 04-09 |
| RF-04 | CU-04 | `GET`/`PUT /api/auth/me`, `/profile-picture` | `profile-page.tsx`, `ProfileController` | 04-03 |
| RF-05 | CU-05 | `POST /api/predictions/predict` | `dashboard-page.tsx`, `PredictionService.PredictAsync`, `classifier.py` | 04-10, 05-01 |
| RF-06 | CU-06 | `POST /api/predictions` | `PredictionService.SavePredictionAsync`, `PredictionDraftCache` | 04-11, 04-17, 05-02 |
| RF-07 | CU-07 | `GET /api/predictions` | `history-page.tsx`, `PredictionRepository` | 04-12 |
| RF-08 | CU-08 | — (navegador) | `prediction-pdf.ts` | 04-12 |
| RF-09 | CU-09 | `PATCH /api/predictions/{id}/review` | `PredictionService.UpdateReviewAsync` | 04-12, 04-18 |
| RF-10 | CU-10 | `DELETE /api/predictions/{id}` | `PredictionService.DeletePredictionAsync` | 04-12 |
| RF-11 | CU-11 | `POST /api/chat` | `ChatController`, `ChatService`, `chatbot.py` | 04-16, 05-06 |
| RF-12 | CU-12 | `GET /api/auth/all-users` | `users-page.tsx`, `UserProfileRepository.SearchAsync` | 06-02 |
| RF-13 | CU-12 | `PUT /api/auth/users/{id}` | `ProfileController.AdminUpdateUserAsync` | 04-20 |
| RF-14 | CU-12 | `DELETE /api/auth/users/{id}` | `UserProfileService.DeleteProfileAsync` | 04-13, 04-20 |
| RF-15 | CU-13 | `GET /api/admin/prediction-data/{template}` | `data-page.tsx`, `PredictionDataService`, `PredictionDataRepository` | 05-03 |
| RF-16 | CU-14 | `/csv`, `/export` | `AdminPredictionDataController.ExportAsync`, `CsvFormat` | 04-14, 05-03 |
| RF-17 | CU-15 | — (navegador) | `analysis-package.ts`, `analysis-summary*.ts`, `analysis-dashboard*.tsx` | 04-21, 05-04 |
| RF-18 | CU-16 | `POST /api/admin/analysis/explain` | `AnalysisService`, `AnalysisSummaryValidator`, `analysis.py` | 04-15, 05-05 |
| RF-19 | CU-17 | `POST /api/admin/analysis/compare` | `analysis-compare.ts`, `analysis-comparison*.tsx`, `analysis.py` | 05-05 |
| RF-20 | — | — (páginas estáticas) | `terms-page.tsx`, `privacy-page.tsx`, `cookies-page.tsx` | 07-01 |
| RF-21 | — | `GET /api/admin/prediction-data/*` | `PredictionDataOptions`, `scripts/testing-data/` | — |

## Anexo D. Códigos de estado HTTP usados

| Código | Significado en Tsubaki Vision |
|---|---|
| 200 | Operación correcta con contenido. |
| 201 | Predicción guardada. |
| 204 | Revisión, borrado de predicción o de usuario correctos (sin contenido). |
| 400 | Validación fallida (catálogo, ubicación, filtros, borrador expirado, resumen inválido, límites de exportación). |
| 401 | Sin sesión válida, token vencido o perfil inexistente en rutas de administración; en `models`, API key inválida. |
| 403 | Rol insuficiente o recurso de otro usuario. |
| 404 | Perfil, predicción, usuario o plantilla inexistente. |
| 413 | Resumen demasiado grande (en `models`). |
| 422 | Validación de Pydantic o plantilla no soportada (en `models`). |
| 429 | Límite de frecuencia o exportación en curso. |
| 500 | Error inesperado (mensaje genérico). |
| 502 | Error al comunicarse con `models`, Supabase Storage o Auth. |
| 503 | Servicio de análisis o chatbot no disponible; modelo no cargado. |

## Anexo E. Scripts de datos de prueba

| Archivo | Acción | Notas |
|---|---|---|
| `01_create_testing_tables.sql` | Crea `TESTING_UserProfiles` y `TESTING_Predictions` | Idempotente; RLS activado sin políticas. |
| `02_seed_testing_data.sql` | Vacía y llena las tablas de prueba | 300 usuarios, 200 000 predicciones, 24 meses, semilla 0.42, patrones plantados. |
| `04_testing_indexes.sql` | Índices opcionales en tablas de prueba | `CreatedAt`, `SkinDisease`, `State`+`City`. |
| `03_drop_testing_tables.sql` | Elimina las tablas de prueba | Ejecutar al terminar. |

## Anexo F. Documentación original del repositorio

| Archivo | Contenido | Observación |
|---|---|---|
| `README.md` | Visión, servicios, reglas de arquitectura, Docker y ejecución local | Contiene datos desactualizados (ver TV-12). |
| `docs/backend.md` | Arquitectura del backend, endpoints, flujo de predicción, modelo de datos | Mayormente consistente con el código. |
| `docs/frontend.md` | Rutas, estructura, formulario, consulta y dashboard | Indica Next.js 15 (el código usa 16). |
| `docs/models.md` / `models/README.md` | Servicio de inferencia y endpoints | Menciona `run.sh`, inexistente. |
| `docs/analisis-de-datos.md` | Plantillas, API de datos, dashboard, datos de prueba | Consistente con el código. |
| `docs/setup-y-despliegue.md` | Desarrollo, Docker, Azure, operación | Fuente más actualizada sobre puertos y versiones. |
| `docs/user-manual.md` (= `models/docs/user-manual.md`) | Manual de usuario y conocimiento del asistente | Copias idénticas; algunos textos de botones difieren de la interfaz (ver TV-12). |
| `frontend/README.md`, `frontend/AGENTS.md` | Copia del documento del frontend; reglas para agentes de IA | — |
| `CNN-BasedSkinDiseaseClassifier/README.md` (repositorio de entrenamiento) | Instalación, datos, configuración, evaluación e inferencia del clasificador | Indica recall objetivo 0.70 y rama `EfficientNet` (ver TV-13). |
| `CNN-BasedSkinDiseaseClassifier/docs/revision_main_py.md` | Revisión técnica previa de `main.py` | Base de varias correcciones ya incorporadas al código. |
