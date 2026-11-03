## Propósito

Tsubaki Vision trata **datos personales** (correo, nombre, edad, ubicación, foto de perfil) y **datos de salud** (fotografías de lesiones, síntomas, notas y resultados), y envía parte de ellos a un servicio de IA de terceros. Este documento reúne los controles de seguridad y privacidad que existen en el código y los riesgos detectados durante la revisión. No es una auditoría de seguridad formal ni incluye pruebas de penetración.

## Zonas de confianza

[[diagrama:11-01]]

| Frontera | Riesgo principal | Control implementado |
|---|---|---|
| Internet › Caddy | Intercepción, *clickjacking*, MIME *sniffing* | TLS automático, HSTS configurable, `X-Frame-Options: DENY`, CSP `frame-ancestors 'none'; base-uri 'self'; object-src 'none'`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy` (cámara solo propia), sin encabezado `Server`, límite de 12 MB. |
| Caddy › backend | Peticiones no autenticadas o abusivas | JWT validado (emisor, audiencia, vigencia, sin tolerancia), CORS restringido, *rate limiting*, `AllowedHosts`. |
| Backend › models | Uso no autorizado del servicio de IA | Red Docker aislada, `X-API-Key` comparada con `hmac.compare_digest`. |
| Backend › Supabase | Fuga de credenciales | *Service role key* y contraseña de BD solo en variables de entorno del backend; conexión SSL. |
| Navegador › Supabase Auth | — | Solo la clave pública *anon*. |
| models › Gemini | Fuga de datos a terceros | Solo se envía lo necesario (ver tabla de privacidad). |

## Controles implementados

### Autenticación y sesión

- La autenticación la hace Supabase; el backend guarda el JWT en la cookie `auth_token` con `HttpOnly` (no accesible desde JavaScript), `SameSite=Lax` (mitiga CSRF entre sitios) y `Secure` en producción. Vence en 1 hora.
- El middleware JWT valida emisor (`{SUPABASE_URL}/auth/v1`), audiencia `authenticated`, vigencia y firma con las claves publicadas por Supabase (*Authority*).
- Cerrar sesión borra la cookie y la sesión local de Supabase.

### Autorización

- El rol `admin` se lee de `UserProfiles.Role` en **cada** petición de administración y del chat; no se confía en el claim `role` del JWT (que en Supabase vale `authenticated`).
- Las operaciones sobre predicciones verifican que pertenezcan al usuario (403 en caso contrario).
- Un administrador no puede quitarse el rol ni eliminarse a sí mismo.
- Las páginas de administración del frontend ocultan contenido a no administradores, pero la protección real está en el backend.

### Validación de entradas

| Entrada | Validación |
|---|---|
| Síntomas, zona, estado y ciudad | Catálogos cerrados en el backend (`SymptomCatalog`, `ZoneCatalog`, `MexicoLocationService`). |
| Imágenes | Límite de 10 MB (predicción) y 5 MB (Storage y foto de perfil); tipos `image/jpeg`, `image/png`, `image/webp`; nombre del objeto generado en el servidor (evita *path traversal*). En `models`, tipo `image/*` y extensión permitida. |
| Resultado de la IA al guardar | Se toma del borrador del servidor, ligado al usuario y al SHA-256 de la imagen. |
| Filtros de análisis | Valores permitidos para `review` y `granularity`, rango de fechas y 100 caracteres máximo; SQL parametrizado; prefijo de tabla restringido a `[A-Za-z0-9_]{0,40}`. |
| Resúmenes enviados a Gemini | `AnalysisSummaryValidator`: tamaño, profundidad, número de nodos y texto limitado a etiquetas de catálogo (protección contra inyección de instrucciones). |
| Mensajes al asistente | Longitud <= 2 000 y <= 50 turnos; el prompt prohíbe salir del tema y no revela funciones de administración a usuarios normales (se eliminan del prompt). |

### Salidas seguras

- Errores 5xx: mensaje genérico al usuario; detalle solo en el log (`UseExceptionHandler`, `api/errors.ts`).
- Textos generados por la IA se muestran como texto plano; en el diálogo de resultado se escapan con `escapeHtml`.
- CSV con escape RFC 4180 y neutralización de fórmulas (`=`, `+`, `-`, `@`).
- Imágenes privadas servidas con URL firmadas de 1 hora.

### Disponibilidad

- *Rate limiting* por usuario o IP (120/10/6/5/20 por minuto según la operación).
- Exportación con semáforo global, tope de 500 000 filas y *streaming*.
- Tiempos límite coordinados (90 s proxy, 75 s backend › `models`, 60 s `models` › Gemini en análisis).
- Límites de memoria y CPU por contenedor; reinicio automático y comprobaciones de salud.

### Contenedores y secretos

- Los tres servicios se ejecutan con usuarios sin privilegios (`app`, `nextjs` uid 1001, `appuser` uid 10001).
- Solo Caddy publica puertos; `models` no comparte red con el frontend.
- Los `.env` están en `.gitignore` y la documentación indica `chmod 600`.

## Privacidad de los datos

| Dato | Dónde se guarda | Quién lo ve | Sale a terceros |
|---|---|---|---|
| Correo y contraseña | Supabase Auth | Supabase | Supabase (proveedor) |
| Perfil (nombre, edad, ubicación, foto) | `UserProfiles` y bucket `profile-pictures` | El usuario y los administradores (en `/users`) | No |
| Foto de la lesión | Bucket `predictions` (privado) | Solo el usuario | **Sí, a Gemini**, junto con zona, edad, síntomas y notas, para generar la opinión |
| Resultado, síntomas, notas, revisión | `Predictions` | El usuario; los administradores solo en forma agregada y sin notas | Notas y síntomas: sí, a Gemini (en la predicción) |
| Datos agregados de análisis | Navegador del administrador | Administradores | **Sí, a Gemini**, solo números y etiquetas de catálogo |
| Preguntas al asistente | Memoria del navegador | El usuario | **Sí, a Gemini** |

Principios aplicados: minimización (las plantillas no incluyen identificadores, imágenes ni texto libre), agregación con `minCases` para evitar filas de una sola persona, borrado en cascada al eliminar una cuenta y páginas de términos, privacidad y cookies.

**Conservación:** por decisión del equipo, los datos se conservan hasta que la persona usuaria los elimina (cada predicción desde el historial) o hasta que un administrador elimina la cuenta. No hay borrado automático por antigüedad. Conviene que el aviso de privacidad lo indique.

## Riesgos y observaciones detectados

La severidad es una estimación cualitativa del revisor (alta, media, baja), considerando impacto y facilidad de explotación.

| # | Severidad | Hallazgo | Evidencia | Recomendación |
|---|---|---|---|---|
| S-01 | Alta | `backend/appsettings.Development.json` **está versionado en Git** y contiene una cadena de conexión a PostgreSQL con contraseña. La documentación afirma que ese archivo no se versiona. El código actual no la usa (construye la conexión con `DB_*`), pero la credencial queda expuesta en el historial. | `git ls-files`, `appsettings.Development.json` | Rotar la contraseña de la base, vaciar el valor y dejar de versionar el archivo. El repositorio es privado, pero la credencial permanece en el historial (desde el commit `57146fd`) y la ve cualquier colaborador. |
| S-02 | Media | La conexión a PostgreSQL usa `Trust Server Certificate=true`: cifra pero no valida el certificado del servidor (posible intermediario). | `Program.cs` | Validar el certificado de Supabase (`SSL Mode=VerifyFull` con la CA). |
| S-03 | Media | Las **notas adicionales** y síntomas se insertan tal cual en el prompt de `/predict`. Un texto malicioso podría influir en la opinión (la clase y el riesgo se normalizan, pero el texto `AiFeedback` no). Además, si la persona escribe datos personales, se envían a Gemini. | `classifier.py` (`feedback_by_gemini`) | Delimitar el bloque de datos del usuario en el prompt, limitar su longitud y advertir en la interfaz que no se escriban datos personales. |
| S-04 | Media | Las fotos de salud y el contexto clínico se envían a un proveedor externo (Google). | `classifier.py` | Verificar que el aviso de privacidad y el consentimiento lo cubran (Ley Federal de Protección de Datos Personales en Posesión de los Particulares). |
| S-05 | Media | En `models`, `/predict` y `/chat` son funciones `async` que llaman a TensorFlow y a Gemini de forma **síncrona**; bloquean el bucle de eventos y atienden una petición a la vez. | `main.py`, `classifier.py`, `chatbot.py` | Ejecutar esas llamadas en un *thread pool* (`run_in_threadpool`) o usar el cliente asíncrono. |
| S-06 | Baja | `ForwardedHeaders` confía en `X-Forwarded-For` de cualquier origen (se limpian las listas de proxies conocidos). En Docker solo Caddy llega al backend, pero en una exposición directa se podría falsear la IP usada por el *rate limiting* de peticiones anónimas. | `Program.cs` | Declarar la red de Caddy como `KnownNetworks`. |
| S-07 | Baja | La CSP no define `default-src` ni `script-src`; la protección contra XSS depende del escape de React y de no renderizar HTML. | `Caddyfile` | Agregar una CSP completa compatible con Next.js. |
| S-08 | Baja | `PredictionDraftCache` (5 000 entradas) puede llenarse con predicciones no guardadas, impidiendo guardar nuevas durante un tiempo. | `PredictionDraftCache.cs` | Reducir la vigencia o el límite por usuario, o usar una caché distribuida. |
| S-09 | Baja | El borrado de imágenes en Storage es de mejor esfuerzo: si falla, quedan archivos huérfanos. | `SupabaseStorageService.DeleteAsync` | Registrar fallos y limpiar periódicamente. |
| S-10 | Baja | La persona usuaria no puede eliminar su propia cuenta ni recuperar su contraseña desde la aplicación (la recuperación no está prevista a corto plazo). Como los datos se conservan indefinidamente, la cancelación depende de un administrador. | Frontend y controladores | Documentar el procedimiento para solicitar la baja y, más adelante, ofrecer autoservicio para derechos ARCO. |
| S-11 | Baja | No hay pruebas automatizadas ni análisis de dependencias en el repositorio. | Estructura del repositorio | Incorporar pruebas de autorización y validación y escaneo de dependencias en CI. |

Fortalezas destacables: separación de redes, verificación de rol en la base de datos, resultado de IA controlado por el servidor con hash de imagen, validación estricta de lo que se envía a Gemini en análisis, neutralización de fórmulas en CSV y mensajes de error genéricos.
