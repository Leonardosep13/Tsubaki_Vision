## Propósito del sistema

Tsubaki Vision es una aplicación web que ofrece una **primera orientación, no vinculante,** sobre posibles enfermedades de la piel. La persona usuaria sube o toma una fotografía de una lesión, indica la zona del cuerpo, sus síntomas (de una lista cerrada) y su ubicación en México, y recibe:

- la condición más probable entre cinco clases (Acné, Carcinomas Epidérmicos, Lunar, Melanoma, Sarna) o *Fuera de alcance*;
- un nivel de riesgo estimado (porcentaje y nivel bajo, medio o alto);
- una explicación en lenguaje natural con recomendaciones.

La predicción combina una red neuronal convolucional (EfficientNetB3, archivo `.keras`) con una opinión generada por el modelo de lenguaje Gemini. El sistema insiste en que el resultado **no es un diagnóstico** y recomienda acudir a un especialista.

Además, la plataforma reúne datos de calidad y anónimos para que el personal administrador detecte patrones geográficos, temporales, de síntomas, de edad y de desempeño del modelo.

## Objetivos

| Objetivo | Cómo se aborda en el código |
|---|---|
| Orientar de forma temprana y responsable | Predicción con CNN + Gemini, avisos de "no es diagnóstico" en interfaz, prompt y manual. |
| Mantener un historial personal | Tabla `Predictions` asociada a `UserProfiles`, con filtros, PDF y revisión profesional. |
| Reunir datos analizables y anónimos | Catálogos cerrados (síntomas, zonas, INEGI), resultado de IA controlado por el servidor y cinco plantillas agregadas sin datos personales. |
| Separar responsabilidades | Tres servicios independientes (`frontend`, `backend`, `models`) que solo se comunican por HTTP. |

## Alcance

### Dentro del alcance

- Registro, inicio y cierre de sesión con Supabase Auth; perfil con foto.
- Generación de predicciones a partir de imagen y datos clínicos básicos; guardado opcional.
- Historial con filtros, detalle, descarga en PDF, revisión profesional y borrado.
- Asistente virtual que responde dudas de uso a partir del manual de usuario.
- Administración: gestión de usuarios, consulta y exportación de datos anonimizados (CSV y `.zip`), Dashboard de Análisis con gráficas, explicación con IA y comparación de dos análisis.
- Datos sintéticos (`TESTING_*`) para pruebas de volumen.
- Despliegue con Docker Compose y Caddy (HTTPS automático).

### Fuera del alcance

- Diagnóstico médico, prescripción o seguimiento clínico.
- Clasificación de enfermedades distintas de las cinco clases del modelo.
- Ubicaciones fuera de México (el catálogo es de estados y municipios del INEGI).
- Entrenamiento del modelo dentro de esta aplicación: el repositorio solo contiene la inferencia; el modelo se entrena en el repositorio `CNN-BasedSkinDiseaseClassifier` (documentado en TV-13) y el archivo `.keras` se distribuye fuera de Git.
- Recuperación de contraseña desde la aplicación: no existe en el código y el equipo indica que no está prevista a corto plazo.
- Pruebas automatizadas (no existen en el repositorio; ver TV-08).

## Partes interesadas y actores

| Actor | Tipo | Descripción |
|---|---|---|
| Usuario | Primario | Persona con cuenta que realiza predicciones y consulta su historial. Rol `user`. |
| Administrador | Primario | Usuario con rol `admin` en `UserProfiles.Role`; además administra usuarios y analiza datos. |
| Supabase Auth | Secundario (sistema) | Autentica cuentas, emite JWT y permite eliminar cuentas mediante la API de administración. |
| Servicio de IA (Gemini) | Secundario (sistema) | Genera la opinión de la predicción, las explicaciones de análisis y las respuestas del asistente. |
| Profesional de la salud | Indirecto | No usa el sistema; su opinión se registra como "revisión profesional" por la persona usuaria. |
| Equipo de desarrollo y operación | Interno | Jaime Leonardo Ríos Magaña, Diego Saúl Muñoz Arciniega y Alexa Michel Torres García; mantienen el código, el modelo, las claves y el despliegue. |
| Profesor del Proyecto Modular | Interno (académico) | Ramiro Lupercio Coronel, CUCEI. |

## Requisitos funcionales

Los requisitos se derivaron del código. La columna *Evidencia* indica dónde se implementan; la trazabilidad completa está en TV-10.

| ID | Requisito | Rol | Evidencia principal |
|---|---|---|---|
| RF-01 | Registrar una cuenta con correo, contraseña, nombre, apellido, edad, estado, ciudad y foto opcional. | Público | `register-form.tsx`, `POST /api/auth/sync` |
| RF-02 | Iniciar y cerrar sesión; la sesión viaja en una cookie `HttpOnly` de 1 hora. | Público / usuario | `AuthController` |
| RF-03 | Crear el perfil en la primera sincronización con rol `user`. | Usuario | `UserProfileService.GetOrCreateProfileAsync` |
| RF-04 | Consultar y editar el perfil (nombre, apellido, edad, estado y ciudad) y cambiar la foto (JPG, PNG o WebP, máximo 5 MB). | Usuario | `ProfileController`, `profile-page.tsx` |
| RF-05 | Generar una predicción con imagen (subir, arrastrar, pegar o tomar foto), recorte, zona, síntomas del catálogo, ubicación y notas. | Usuario | `POST /api/predictions/predict`, `analysis-form-card.tsx` |
| RF-06 | Guardar la predicción en el historial usando el resultado conservado por el servidor (vigencia 1 hora). | Usuario | `POST /api/predictions`, `PredictionDraftCache` |
| RF-07 | Consultar el historial propio con filtros de zona, nivel de riesgo y rango de fechas. | Usuario | `GET /api/predictions`, `history-page.tsx` |
| RF-08 | Descargar en PDF el resumen de una predicción. | Usuario | `prediction-pdf.ts` (jsPDF, en el navegador) |
| RF-09 | Registrar, cambiar o quitar la revisión profesional (correcta / incorrecta). | Usuario | `PATCH /api/predictions/{id}/review` |
| RF-10 | Eliminar una predicción propia y su imagen. | Usuario | `DELETE /api/predictions/{id}` |
| RF-11 | Conversar con un asistente virtual que responde según el manual y el rol. | Usuario | `POST /api/chat`, `chatbot.py` |
| RF-12 | Listar y buscar usuarios (texto en nombre, apellido o correo; rol; estado) con paginación. | Admin | `GET /api/auth/all-users` |
| RF-13 | Editar datos y rol de otro usuario (edad 0–120; un admin no puede quitarse su propio rol). | Admin | `PUT /api/auth/users/{id}` |
| RF-14 | Eliminar a otro usuario con su cuenta, imágenes y predicciones (no a sí mismo). | Admin | `DELETE /api/auth/users/{id}` |
| RF-15 | Consultar cinco plantillas agregadas y anónimas con filtros y paginación. | Admin | `GET /api/admin/prediction-data/{template}` |
| RF-16 | Descargar la consulta completa como CSV o como paquete `.zip` con metadatos. | Admin | `/csv`, `/export` |
| RF-17 | Cargar y validar un paquete en el navegador y ver gráficas por plantilla. | Admin | `analysis-package.ts`, `analysis-dashboard*.tsx` |
| RF-18 | Pedir a la IA una explicación del resumen agregado. | Admin | `POST /api/admin/analysis/explain` |
| RF-19 | Comparar dos análisis de la misma plantilla y pedir a la IA que explique las diferencias. | Admin | `analysis-compare.ts`, `POST /api/admin/analysis/compare` |
| RF-20 | Consultar páginas legales (términos, privacidad y cookies). | Público | `/terms`, `/privacy`, `/cookies` |
| RF-21 | Ejecutar las consultas de análisis sobre tablas de prueba mediante un prefijo configurable. | Operación | `PREDICTION_DATA_TABLE_PREFIX`, `scripts/testing-data/` |

## Requisitos no funcionales

| ID | Categoría | Requisito | Evidencia |
|---|---|---|---|
| RNF-01 | Seguridad | Toda la API, salvo login/logout y `/health`, exige JWT de Supabase válido (emisor, audiencia `authenticated`, vigencia, sin tolerancia de reloj). | `Program.cs` |
| RNF-02 | Seguridad | El rol de administrador se verifica contra la base de datos en cada petición, nunca con datos del cliente. | Controladores admin, `ChatController` |
| RNF-03 | Seguridad | Límites de peticiones por usuario o IP: global 120/min, predicción 10/min, exportación 6/min, explicación 5/min, chat 20/min. | `Program.cs` (`AddRateLimiter`) |
| RNF-04 | Seguridad | `models` no se expone a Internet y exige `X-API-Key` (comparación en tiempo constante). | `docker-compose.yml`, `models/main.py` |
| RNF-05 | Seguridad | Encabezados HTTP de seguridad (HSTS, CSP `frame-ancestors 'none'`, `X-Frame-Options DENY`, `nosniff`, permisos de cámara solo para el propio sitio). | `Caddyfile` |
| RNF-06 | Privacidad | Las plantillas de análisis solo leen `Predictions` y nunca exponen nombre, correo, foto, imagen ni texto libre; a la IA solo se envían agregados. | `PredictionDataRepository`, `AnalysisSummaryValidator` |
| RNF-07 | Integridad | El resultado de la IA se toma del servidor y se liga al usuario y al hash SHA-256 de la imagen. | `PredictionService` |
| RNF-08 | Calidad de datos | Síntomas, zonas, estado/ciudad y enfermedad se restringen a catálogos y valores canónicos. | `SymptomCatalog`, `ZoneCatalog`, `MexicoLocationService`, `_canonical_skin_disease` |
| RNF-09 | Rendimiento | Exportaciones en *streaming*, máximo 500 000 filas y una exportación simultánea. | `AdminPredictionDataController`, `PredictionDataService` |
| RNF-10 | Rendimiento | Tiempos límite coordinados: Caddy 90 s; backend › `models` (análisis) 75 s; navegador 8 s por defecto, 60 s en predicción, 90 s en análisis y 120 s en descargas. | `Caddyfile`, `Program.cs`, `app/api/*.ts` |
| RNF-11 | Disponibilidad | Comprobaciones de salud, reinicio automático y orden de arranque `models` › `backend` › `frontend` › `caddy`. | `docker-compose.yml`, Dockerfiles |
| RNF-12 | Operación | Registros en JSON (backend) con rotación de 10 MB × 3 por contenedor; auditoría de exportaciones y explicaciones. | `Program.cs`, `docker-compose.yml` |
| RNF-13 | Mantenibilidad | Arquitectura por capas con interfaces e inyección de dependencias; DTO + AutoMapper; configuración por variables de entorno. | `backend/`, `models/app/config.py` |
| RNF-14 | Portabilidad | Ejecución local sin Docker o con Docker Compose; GPU NVIDIA opcional detectada por `docker-up.sh` / `docker-up.ps1`. | Scripts y archivos compose |
| RNF-15 | Usabilidad | Interfaz en español, adaptable a móvil (captura con cámara trasera), colores consistentes por nivel de riesgo. | `analysis-form-card.tsx`, `risk-level.ts` |
| RNF-16 | Recursos | Límites de memoria y CPU por contenedor (p. ej. `models` 4 GB / 2 CPU; backend 512 MB / 1 CPU). | `docker-compose.yml` |
| RNF-17 | Restricción de despliegue | Una sola réplica del backend (cachés en memoria y migraciones al arrancar). | `docs/backend.md`, `Program.cs` |
| RNF-18 | Conservación de datos | Perfiles, predicciones e imágenes se conservan hasta que la persona usuaria los elimina (o un administrador elimina la cuenta); no hay borrado automático por antigüedad. | Decisión del equipo; `DeletePredictionAsync`, `DeleteProfileAsync` |
| RNF-19 | Desempeño del modelo | La CNN alcanza 92,2 % de exactitud y macro F1 0,924 en el conjunto de prueba interno (747 imágenes); no está validada clínicamente. | TV-13, `evaluation_results.json` |

## Restricciones y supuestos de diseño

- **Tecnologías fijadas por el código**: Next.js 16 y React 19 (frontend), .NET 10 con EF Core y PostgreSQL (backend), Python 3.12 con FastAPI y TensorFlow 2.21 (models), Supabase (Auth, PostgreSQL y Storage), Google Gemini (`gemini-3.6-flash`, modelo definitivo según el equipo), Caddy 2.
- **Despliegue**: existe un despliegue productivo real; Supabase está configurado sin confirmación de correo.
- **Modelo de IA externo al repositorio**: `models/model/derma_classifier_best.keras` se genera con el repositorio de entrenamiento (TV-13) y debe obtenerse del equipo; sin él, `/health` responde 503.
- **Dependencia de terceros**: sin Supabase o sin clave de Gemini, la autenticación o la predicción no funcionan.
- **Supuesto**: el sistema se usa principalmente en México y en español (catálogo INEGI y textos fijos).
- **Supuesto**: la versión funcional del producto no está declarada; `frontend/package.json` indica `0.1.0` y la API de `models` `1.0.0`.

## Resumen de la solución

El detalle de la arquitectura está en TV-02 y el de cada funcionalidad en los casos de uso de TV-06.

[[diagrama:02-01]]
