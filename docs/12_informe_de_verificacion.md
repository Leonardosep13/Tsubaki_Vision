## Objetivo y método

Este informe documenta cómo se verificó que el paquete de documentación corresponde al código real, y registra las **inconsistencias** encontradas entre los archivos Markdown del repositorio y el código, los **supuestos** adoptados y las **dudas abiertas**.

Fuentes revisadas (solo lectura, sin modificar el repositorio):

- Código de `backend/` (C#), `frontend/` (TypeScript/React), `models/` (Python), archivos Docker, `Caddyfile` y scripts SQL.
- Documentación existente: `README.md`, `docs/*.md`, `models/README.md`, `models/docs/user-manual.md`, `frontend/README.md`, `frontend/AGENTS.md`.
- Rama `main`, commit `c49d9a9`. El árbol de trabajo tenía un cambio sin confirmar en `frontend/app/hooks/use-session-state.ts` (cierre de sesión ante 404); la documentación describe esa versión.
- Repositorio de entrenamiento `CNN-BasedSkinDiseaseClassifier` (rama `master`, commit `397ec8a`): `main.py`, `calibration.py`, `scripts/prepare_patient_split.py`, `README.md`, `requirements.txt`, el conjunto `dataset/` y los resultados de `outputs/` de la corrida del 2 de noviembre de 2026 (revisión en solo lectura).
- Respuestas del equipo del 2 de noviembre de 2026 (sección *Respuestas incorporadas*).

## Verificaciones realizadas

| Verificación | Método | Resultado |
|---|---|---|
| Nombres citados existen en el código | Script que extrae los identificadores entre comillas invertidas y los nombres de clases de documentos y diagramas, y los busca con `git grep` en los archivos versionados; los nombres compuestos `Clase.Miembro` se verificaron por separado. | 669 identificadores revisados: todos los nombres de clases, métodos, tablas, columnas, rutas y archivos existen. Los 37 restantes no son nombres de código, a propósito: estados de los diagramas de estados, estructuras conceptuales rotuladas en español, términos generales, cuentas de Git, recomendaciones (`run_in_threadpool`, `VerifyFull`) y `resetPasswordForEmail`, citado precisamente por estar ausente. |
| Endpoints | Comparación de rutas y atributos (`[Route]`, `[Http*]`, `[EnableRateLimiting]`, `[RequestSizeLimit]`) de los seis controladores con TV-09, y de `models/main.py`. | 20 endpoints `/api/*` y `/health` del backend, y 6 de `models`, documentados en TV-09. |
| Modelo de datos | Comparación de TV-03 con `Models/*.cs`, `DbContext.cs` y la migración `20261007051031_Deploy`. | Tipos, nulabilidad, llaves e índices coinciden. |
| Configuración | Comparación de TV-08 con `Program.cs`, `config.py`, `client.ts`, `next.config.ts`, `docker-compose*.yml` y `*.env.example`. | Variables y valores por defecto coinciden; se detectaron variables sin uso (ver I-07). |
| Textos de la interfaz | Búsqueda de etiquetas de botones y mensajes en `frontend/app/**` para el manual de usuario. | TV-07 usa los textos reales; el manual original difiere (ver I-09). |
| Legibilidad de los diagramas | El generador mide la escala final de cada diagrama y elige orientación vertical u horizontal. Se revisaron visualmente las páginas renderizadas a PNG. | Escala mínima 0,475 y mediana 0,61 sobre una fuente base de 16 px: el texto más pequeño mide unos 7,6 px (cerca de 6 pt impresos) y, al ser vectorial, puede ampliarse sin pérdida. 16 diagramas usan página horizontal. |
| Métricas del modelo | Lectura de `evaluation_results.json`, `model_metadata.json` y de los CSV de entrenamiento; suma de la matriz de confusión; SHA-256 de las 4 997 imágenes del conjunto y de los dos archivos `.keras`. | Las cifras de TV-13 coinciden con esos archivos (exactitud 689/747 = 0.922). Se detectaron duplicados entre subconjuntos y que el `.keras` de Tsubaki no es el de la corrida. |
| Formato de los PDF | `pdfinfo` y `pdffonts` sobre todos los archivos. | 262 páginas, todas en A4 (vertical u horizontal); una sola familia tipográfica (Noto Sans) incrustada en los 64 archivos. |

## Inconsistencias entre la documentación y el código

| # | Documento | Lo que dice | Lo que hace el código | Impacto |
|---|---|---|---|---|
| I-01 | `README.md` (tabla de servicios y ejecución local), `docs/frontend.md`, `frontend/README.md` | Frontend con **Next.js 15** y **npm** (`npm install`, `npm run dev`); Node.js 20+. | `package.json`: `next ^16.2.11`, `packageManager: yarn@1.22.22`, existe `yarn.lock`; las imágenes Docker usan Node 22. `docs/setup-y-despliegue.md` sí dice Next.js 16 y Yarn. | Medio: instrucciones de instalación incorrectas. |
| I-02 | `README.md` | Backend en el **puerto 8080** (`dotnet run` › `http://localhost:8080`). | `launchSettings.json`, `Dockerfile` (`ASPNETCORE_URLS=http://+:5217`), `Caddyfile` y `client.ts` usan **5217**. | Medio. |
| I-03 | `README.md` | Sección titulada "Docker (solo Models)". | La sección describe todo el stack (frontend, backend, models y Caddy). | Bajo. |
| I-04 | `docs/models.md`, `models/README.md` | Para GPU usar `./run.sh`. | No existe `run.sh`; la variable `LD_LIBRARY_PATH` la calcula `docker-entrypoint.sh`. | Medio para quien ejecute sin Docker con GPU. |
| I-05 | `docs/models.md` (estructura) | Solo lista `config.py` y `classifier.py`. | También existen `app/services/chatbot.py`, `app/services/analysis.py` y `models/docs/`. | Bajo. |
| I-06 | `docs/backend.md` (reglas) | Los secretos van en `appsettings.Development.json` **no versionado**. | El archivo **está versionado** y contiene una cadena de conexión con contraseña; además el código no la lee (usa `DB_*`). Ver S-01 en TV-11. | **Alto** (seguridad). |
| I-07 | `backend/.env.example`, `docs/setup-y-despliegue.md` | Variables `SUPABASE_JWT_SECRET`, `SUPABASE_STORAGE_BUCKET`, `SUPABASE_STORAGE_BUCKET_PREDICTIONS`. | El código no las lee: el JWT se valida con `Authority` y los buckets están fijos en `SupabaseStorageService` (`profile-pictures`, `predictions`). | Medio: configurar otros nombres de bucket no tiene efecto. |
| I-08 | `docs/setup-y-despliegue.md` §2.1 y §3.4 | El bucket de fotos de perfil es **público**. | Ambos buckets se tratan como **privados** (URL firmadas; comentario "buckets privados"). | Bajo (funciona en ambos casos, pero la recomendación difiere). |
| I-09 | `docs/user-manual.md` (y su copia, base del asistente virtual) | Botones **Registrarse**, **Entrar**, **Confirmar** (recorte), **Analizar**; revisión **Correcta/Incorrecta**; estados **Confirmada/Refutada**; enfermedad **Carcinomas Epidérmicos**. | La interfaz muestra **Crear cuenta**, **Iniciar sesión**, **Aplicar recorte**, **Preparar análisis**, **Fue correcta/Fue incorrecta**, **Confirmada por profesional/Refutada por profesional** y **Carcinoma epidermoide**. | Medio: el asistente virtual da instrucciones con nombres que no existen. |
| I-10 | `docs/user-manual.md` (preguntas frecuentes) | "Si olvidaste tu contraseña, usa la opción de recuperación en la pantalla de inicio de sesión." | No existe esa opción en el frontend (no hay llamadas a `resetPasswordForEmail` ni pantalla equivalente). | Medio: promesa funcional inexistente. |
| I-11 | `docs/user-manual.md` (administración) | Filtrar usuarios por "nombre, correo, rol, estado **o ciudad**". | `UserProfileFilterDto` y la interfaz solo filtran por texto (nombre, apellido o correo), rol y estado. | Bajo. |
| I-12 | `docs/user-manual.md` | No menciona el botón **Tomar foto** (cámara). | `analysis-form-card.tsx` lo ofrece (`capture="environment"`). | Bajo (omisión). |
| I-13 | `docs/frontend.md` | Cada grupo de páginas usa `auth-layout`, `user-layout` o `admin-layout`. | `admin-layout.tsx` existe pero ninguna página lo usa; las pantallas de administración usan `UserLayout`. | Bajo. |
| I-14 | `models/README.md` | Enlace a `../backend/README.md`. | Ese archivo no existe (la documentación del backend está en `docs/backend.md`). | Bajo. |
| I-15 | `backend/backend.http` | Petición de ejemplo `GET /weatherforecast/`. | Ese endpoint no existe (plantilla original de ASP.NET). | Bajo. |
| I-16 | `docs/models.md` | Ejemplo `curl -X POST -F "file=@imagen.jpg" http://localhost:8000/predict`. | Con `MODELS_API_KEY` definida (obligatoria en Docker) la petición devuelve 401 sin el encabezado `X-API-Key`. | Bajo. |
| I-17 | `docs/models.md` | Documenta 503 por falta de clave en `/chat` y `/analysis/*`. | En `/predict` la falta de clave de Gemini produce **500** (excepción genérica). | Bajo. |
| I-18 | `models/app/services/classifier.py` frente al entrenamiento | La red se entrenó con `resize_with_pad` (proporción conservada, *antialias*). | La inferencia usa `PIL.Image.resize((300, 300))`, que estira la imagen; el frontend la recorta en 4:3. | Medio: diferencia entre entrenamiento y producción que puede reducir la exactitud real. |
| I-19 | `model_metadata.json` frente a la inferencia | El modelo se acompaña de temperatura (0.7) y umbrales de alto riesgo. | La inferencia no los lee: usa `argmax` y guarda la confianza sin calibrar. | Medio. |
| I-20 | `docs/models.md` / `docs/setup-y-despliegue.md` | El modelo `derma_classifier_best.keras` es único y lo proporciona el equipo. | La copia de `models/model/` (20 sep 2026) y la salida de la corrida documentada (2 nov 2026) son archivos distintos (SHA-256 `e34157d4…` y `bd7a6506…`). | Medio: hay que confirmar qué versión está en producción. |
| I-21 | Repositorio de entrenamiento | Recall objetivo 0.70 (README y corrida). | `main.py` define `TARGET_RECALL = 0.95` (ver M-01 a M-04 en TV-13). | Bajo. |

Puntos verificados como **consistentes**: endpoints y límites de `docs/backend.md`; flujo predecir › guardar con `PredictionDraftCache`; modelo de datos; catálogos (26 síntomas, 6 zonas, 32 entidades); plantillas, columnas CSV, `metadata.json` y límites de `docs/analisis-de-datos.md`; copias idénticas del manual en `docs/` y `models/docs/`; arquitectura de redes y puertos de `docs/setup-y-despliegue.md`.

## Supuestos adoptados

| # | Supuesto | Motivo |
|---|---|---|
| A-01 | La versión de esta documentación es **1.0** con fecha 2 de noviembre de 2026; el producto no declara una versión (frontend `0.1.0`, API de `models` `1.0.0`). | No hay versión de producto ni etiquetas de Git. |
| A-02 | El proyecto de Supabase firma los JWT con claves asimétricas publicadas (JWKS). | El backend valida con `Authority` y no usa `SUPABASE_JWT_SECRET`. |
| A-03 | Los buckets `profile-pictures` y `predictions` existen y son privados. | Nombres fijos en el código y uso de URL firmadas. |
| A-04 | Las métricas de TV-13 describen el modelo que se desplegará; corresponden a la corrida del 2 nov 2026, no necesariamente al archivo que hoy está en producción. | El `.keras` local de Tsubaki es anterior y distinto (I-20). |
| A-05 | El despliegue productivo (confirmado por el equipo) sigue la configuración del repositorio: Docker Compose con Caddy. | No se inspeccionó el servidor. |
| A-06 | Los requisitos funcionales y no funcionales (RF-01…RF-21, RNF-01…RNF-19) y los casos de uso (CU-01…CU-17) se derivaron del código; el repositorio no contiene un documento de requisitos. | Necesario para la trazabilidad. |
| A-07 | Para ejecutar `models` con GPU fuera de Docker puede usarse `docker-entrypoint.sh` como envoltorio. | Sustituye al `run.sh` inexistente (I-04). |
| A-08 | La severidad de los riesgos de TV-11 es una estimación cualitativa. | No se realizaron pruebas de penetración. |
| A-09 | Se documenta el comportamiento con el cambio local sin confirmar de `use-session-state.ts`. | Era el estado del árbol de trabajo al revisar. |
| A-10 | Todas las imágenes del conjunto de entrenamiento provienen del [ISIC Archive](https://www.isic-archive.com/). | Confirmación del equipo; los nombres de archivo por sí solos no indicaban el origen de todas las clases. |
| A-11 | Los nombres de los integrantes se escriben con acentos (Ríos, Saúl, García) según la ortografía del español y el historial de Git. | Se recibieron sin acentos. |

## Respuestas incorporadas

| Duda original | Respuesta del equipo | Dónde se aplicó |
|---|---|---|
| Datos académicos | Jaime Leonardo Ríos Magaña, Diego Saúl Muñoz Arciniega y Alexa Michel Torres García; Proyecto Modular; CUCEI; profesor Ramiro Lupercio Coronel; ciclo 2026B. | Portadas, pie de página y TV-00. |
| Métricas del modelo | Se compartieron el script de entrenamiento, los registros y las gráficas. | Nuevo documento TV-13 y diagramas 13-01 a 13-07. |
| Política de retención | Los datos se conservan hasta que la persona usuaria decide borrarlos. | TV-01 (RNF-18), TV-07 y TV-11. |
| Confirmación de correo | Supabase no la exige. | TV-01, TV-06 (CU-01) y TV-07. |
| Recuperación de contraseña | No está prevista a corto plazo. | TV-01, TV-07 y TV-11 (S-10). |
| Entorno productivo | Existe un despliegue real. | TV-01, TV-02 y TV-08 (sin detalles del servidor). |
| Modelo de Gemini | `gemini-3.6-flash` es el definitivo. | TV-01. |
| Procedencia de imágenes | Todas provienen de ISIC Archive, incluso las que no tienen el prefijo `ISIC_` en el nombre de archivo. | TV-13, TV-10 y este informe. |

## Dudas abiertas

1. **Versión del modelo en producción**: ¿el servidor usa el `.keras` del 20 de septiembre o el de la corrida del 2 de noviembre? Conviene registrar su SHA-256.
2. **Datos de entrenamiento**: la procedencia común (ISIC Archive) quedó confirmada. ¿Qué licencias corresponden a las imágenes utilizadas y hay identificadores de paciente para rehacer la división por paciente?
3. **Preprocesamiento**: ¿se ajustará la inferencia para usar el mismo redimensionado que el entrenamiento (I-18) y la temperatura de `model_metadata.json` (I-19)?
4. **Credencial expuesta**: ¿se rotará la contraseña incluida en `appsettings.Development.json` y se dejará de versionar ese archivo?
5. **Buckets**: ¿la foto de perfil debe ser pública (como dice la guía) o privada (como hace el código)?
6. **Privacidad**: ¿el aviso de privacidad informa y obtiene consentimiento para enviar fotografías y datos clínicos a Google Gemini, y explica que los datos se conservan hasta que la persona los elimina?
7. **Baja de cuentas**: ¿cuál es el procedimiento para que una persona solicite la eliminación de su cuenta?
8. **Cambio sin confirmar**: ¿se incorporará al repositorio el ajuste local de `use-session-state.ts`?
9. **Pruebas**: ¿existen pruebas fuera del repositorio o un plan de pruebas para la entrega?
