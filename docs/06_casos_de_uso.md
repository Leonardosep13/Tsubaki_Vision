## Introducción

Los casos de uso describen lo que cada actor puede hacer con Tsubaki Vision. Se organizan en dos diagramas: funciones de la persona usuaria (CU-01 a CU-11) y funciones de administración (CU-12 a CU-17). El administrador hereda todos los casos de la persona usuaria.

| Actor | Descripción |
|---|---|
| Usuario | Persona con cuenta y perfil sincronizado (rol `user`). |
| Administrador | Usuario con rol `admin` en la base de datos. |
| Supabase Auth | Sistema externo de autenticación. |
| Servicio de IA (Gemini) | Sistema externo que genera opiniones, explicaciones y respuestas (a través de `models`). |

## Diagramas de casos de uso

[[diagrama:06-01]]

[[diagrama:06-02]]

## Resumen

| ID | Caso de uso | Actor principal | Endpoint o módulo principal |
|---|---|---|---|
| CU-01 | Registrarse | Visitante | Supabase `signUp`, `POST /api/auth/login`, `POST /api/auth/sync` |
| CU-02 | Iniciar sesión | Visitante | Supabase `signInWithPassword`, `POST /api/auth/login`, `/sync` |
| CU-03 | Cerrar sesión | Usuario | `POST /api/auth/logout` |
| CU-04 | Gestionar perfil | Usuario | `GET`/`PUT /api/auth/me`, `POST /api/auth/profile-picture` |
| CU-05 | Generar predicción | Usuario | `POST /api/predictions/predict` |
| CU-06 | Guardar predicción | Usuario | `POST /api/predictions` |
| CU-07 | Consultar historial | Usuario | `GET /api/predictions` |
| CU-08 | Descargar PDF | Usuario | `prediction-pdf.ts` (navegador) |
| CU-09 | Registrar revisión profesional | Usuario | `PATCH /api/predictions/{id}/review` |
| CU-10 | Eliminar predicción | Usuario | `DELETE /api/predictions/{id}` |
| CU-11 | Consultar asistente virtual | Usuario | `POST /api/chat` |
| CU-12 | Administrar usuarios | Administrador | `GET /api/auth/all-users`, `PUT`/`DELETE /api/auth/users/{id}` |
| CU-13 | Consultar datos de predicciones | Administrador | `GET /api/admin/prediction-data/{template}` |
| CU-14 | Exportar CSV o paquete .zip | Administrador | `/csv`, `/export` |
| CU-15 | Analizar paquete en el Dashboard | Administrador | `analysis-package.ts`, `analysis-summary*.ts` |
| CU-16 | Explicar análisis con IA | Administrador | `POST /api/admin/analysis/explain` |
| CU-17 | Comparar dos análisis | Administrador | `analysis-compare.ts`, `POST /api/admin/analysis/compare` |

## Descripción de los casos de uso de la persona usuaria

### CU-01 Registrarse

**Actores:** Visitante (principal), Supabase Auth.
**Precondiciones:** No hay sesión activa; el visitante está en `/auth`.

**Flujo principal**

1. El visitante elige *Crear cuenta*.
2. Captura correo, contraseña y su confirmación, nombre, apellido, edad, estado y ciudad, y opcionalmente una foto.
3. El sistema valida que el par estado–ciudad exista en el catálogo de México.
4. El sistema crea la cuenta en Supabase Auth.
5. Con la sesión obtenida, el backend guarda el token en una cookie y crea el perfil con rol `user`.
6. Si se eligió foto, se sube al bucket `profile-pictures`.
7. El sistema lleva al visitante a `/dashboard`.

**Flujos alternos**

- 3a. Ubicación inválida: se muestra "Selecciona un estado y una ciudad de México" y no se crea la cuenta.
- 4a. Supabase rechaza el registro (correo existente, contraseña débil): se muestra el mensaje de error.
- 5a. Supabase está configurado **sin confirmación de correo**, por lo que siempre hay sesión inmediata. El código conserva un camino alterno: si Supabase no devolviera sesión, el visitante regresaría a `/auth` y el perfil se crearía en su primer inicio de sesión.
- 6a. Falla la subida de la foto: la cuenta queda creada sin foto.

**Postcondiciones:** Existe la cuenta en Supabase y, si hubo sesión, el perfil en `UserProfiles`.

### CU-02 Iniciar sesión

**Actores:** Visitante, Supabase Auth.
**Precondiciones:** El visitante tiene una cuenta.

**Flujo principal**

1. El visitante ingresa correo y contraseña y pulsa *Iniciar sesión*.
2. El navegador se autentica con Supabase y obtiene el `access_token`.
3. El backend guarda el token en la cookie `auth_token` (1 hora) y sincroniza el perfil (lo crea si no existe).
4. El sistema muestra `/dashboard`.

**Flujos alternos**

- 2a. Credenciales incorrectas: "El correo o la contraseña son incorrectos."
- 3a. El backend no responde: "No fue posible conectar con el servidor."

**Postcondiciones:** Sesión activa en el navegador.

### CU-03 Cerrar sesión

**Actores:** Usuario. **Precondiciones:** Sesión activa.

**Flujo principal:** 1. El usuario pulsa *Salir*. 2. El backend elimina la cookie. 3. El navegador cierra la sesión de Supabase y vuelve a `/auth`.

**Flujos alternos:** Si la cookie ya expiró (1 hora), cualquier petición responde 401 y la interfaz pide volver a iniciar sesión.

### CU-04 Gestionar perfil

**Actores:** Usuario. **Precondiciones:** Sesión activa y perfil sincronizado.

**Flujo principal**

1. El usuario abre `/profile` y ve nombre, apellido, correo, edad, estado y ciudad.
2. Modifica los datos y guarda (`PUT /api/auth/me`).
3. El sistema valida la ubicación y actualiza solo los campos enviados.

**Flujos alternos**

- 2a. Cambia la foto: elige una imagen JPG, PNG o WebP de hasta 5 MB, la recorta y el sistema la sube (`POST /api/auth/profile-picture`).
- 3a. Ubicación inválida: 400 con mensaje.
- 3b. Foto con formato o tamaño no permitido: 400 con el motivo.

**Postcondiciones:** Perfil actualizado; `UpdatedAt` renovado.

### CU-05 Generar predicción

**Actores:** Usuario, Servicio de IA. **Precondiciones:** Sesión activa y perfil sincronizado.

**Flujo principal**

1. En `/dashboard`, el usuario sube, arrastra, pega (Ctrl+V) o toma con la cámara una foto de la lesión.
2. Recorta la imagen y pulsa *Aplicar recorte*.
3. Elige la zona del cuerpo, los síntomas de la lista y su estado y ciudad, y escribe notas opcionales.
4. Pulsa *Preparar análisis*.
5. El backend valida los datos y envía la imagen al servicio `models`.
6. La CNN clasifica la imagen y Gemini emite la opinión con nivel de riesgo.
7. El backend conserva el resultado como borrador (1 hora) y lo devuelve.
8. El sistema muestra un diálogo con la enfermedad, el porcentaje y nivel de riesgo y el texto de la IA.

**Flujos alternos**

- 4a. Más de 10 solicitudes en un minuto: 429 "Demasiadas solicitudes".
- 5a. Síntoma o zona fuera de catálogo: 400.
- 5b. Perfil inexistente: 404.
- 6a. El servicio de IA falla o tarda: 502 "Error al comunicarse con el servicio de predicción".
- 6b. La condición no corresponde a las cinco clases: el resultado es *Fuera de alcance*.

**Postcondiciones:** Existe un borrador vinculado al usuario y al hash de la imagen.

### CU-06 Guardar predicción (extiende CU-05)

**Actores:** Usuario. **Precondiciones:** CU-05 terminado con éxito hace menos de una hora.

**Flujo principal**

1. En el diálogo de resultado, el usuario pulsa *Guardar en mi historial*.
2. El navegador envía la misma imagen, los datos y el `predictionDraftId`.
3. El backend comprueba el borrador y el hash de la imagen, sube la imagen a Storage y crea el registro.
4. El sistema confirma el guardado.

**Flujos alternos**

- 1a. El usuario pulsa *Descartar*: no se guarda nada y el borrador expira solo.
- 3a. Borrador expirado o backend reiniciado: 400 "La predicción expiró o no existe. Vuelve a analizar la imagen."
- 3b. La imagen no coincide: 400 "La imagen no corresponde a la predicción."

**Postcondiciones:** Nueva fila en `Predictions` con `IsCorrect = null` e imagen en el bucket `predictions`.

### CU-07 Consultar historial

**Actores:** Usuario. **Precondiciones:** Sesión activa.

**Flujo principal**

1. El usuario abre `/history`.
2. Opcionalmente filtra por zona, nivel de riesgo y rango de fechas, o pulsa *Limpiar filtros*.
3. El sistema muestra las predicciones propias, de la más reciente a la más antigua, con su estado de revisión.
4. El usuario expande una tarjeta para ver la imagen y el detalle.

**Flujos alternos:** 3a. Sin resultados: se muestra la lista vacía.

**Postcondiciones:** Ninguna (solo lectura).

### CU-08 Descargar PDF (extiende CU-07)

**Actores:** Usuario. **Precondiciones:** CU-07 con una predicción expandida.

**Flujo principal:** 1. El usuario pulsa *Descargar PDF*. 2. El navegador genera un PDF A4 con jsPDF (imagen, resultado, riesgo, texto de la IA y datos de contexto). 3. Se descarga el archivo.

**Flujos alternos:** 2a. Error al generar: se muestra un aviso.

### CU-09 Registrar revisión profesional (extiende CU-07)

**Actores:** Usuario. **Precondiciones:** Predicción propia visible en el historial.

**Flujo principal:** 1. Tras consultar a un profesional, el usuario marca la predicción como *Correcta* o *Incorrecta*. 2. El backend verifica que sea suya y guarda `IsCorrect`. 3. La tarjeta muestra *Confirmada* o *Refutada*.

**Flujos alternos:** 1a. *Quitar revisión*: `IsCorrect` vuelve a `null` (*Sin revisión*). 2a. La predicción no existe (404) o es de otra persona (403).

**Postcondiciones:** `IsCorrect` y `UpdatedAt` actualizados.

### CU-10 Eliminar predicción (extiende CU-07)

**Actores:** Usuario. **Precondiciones:** Predicción propia.

**Flujo principal:** 1. El usuario pulsa *Eliminar* y confirma. 2. El backend borra la imagen de Storage y el registro. 3. La tarjeta desaparece.

**Flujos alternos:** 2a. No existe (404) o no es suya (403). 2b. Falla el borrado de la imagen en Storage: el registro se elimina igualmente (borrado de mejor esfuerzo).

**Postcondiciones:** Predicción eliminada de forma permanente.

### CU-11 Consultar asistente virtual

**Actores:** Usuario, Servicio de IA. **Precondiciones:** Sesión activa (el chatbot aparece en todas las pantallas con sesión).

**Flujo principal**

1. El usuario abre el asistente y escribe una pregunta (hasta 2 000 caracteres).
2. El navegador envía la pregunta y el historial de la conversación.
3. El backend obtiene el rol desde la base de datos y reenvía a `models`.
4. `models` arma el prompt con el manual (sin las secciones de administración si el rol es `user`) y consulta a Gemini.
5. El sistema muestra la respuesta y la agrega al historial local.

**Flujos alternos**

- 2a. Mensaje vacío, de más de 2 000 caracteres o historial de más de 50 turnos: 400.
- 2b. Más de 20 mensajes por minuto: 429.
- 4a. Servicio no disponible o sin clave de Gemini: 503.
- 4b. Pregunta ajena a la aplicación o sobre funciones de administración (usuario normal): el asistente responde que solo ayuda con el uso de la aplicación o que la función no está disponible para su cuenta.

## Descripción de los casos de uso de administración

### CU-12 Administrar usuarios

**Actores:** Administrador, Supabase Auth. **Precondiciones:** Sesión activa con rol `admin`.

**Flujo principal**

1. El administrador abre `/users`.
2. Filtra por texto (nombre, apellido o correo), rol y estado, y pulsa *Buscar*; navega por páginas.
3. Edita un usuario (nombre, apellido, edad, estado y ciudad, rol) y guarda.
4. O elimina un usuario y confirma.

**Flujos alternos**

- 1a. El usuario no es administrador: la interfaz lo redirige a `/dashboard` y la API responde 403.
- 3a. Edad fuera de 0–120, rol distinto de `user`/`admin` o ubicación inválida: 400.
- 3b. Intenta quitarse su propio rol de administrador: 400.
- 4a. Intenta eliminarse a sí mismo: 400.
- 4b. Supabase Auth falla al borrar la cuenta: 502 y no se borra nada más.

**Postcondiciones:** Perfil modificado, o cuenta, imágenes, perfil y predicciones eliminados.

### CU-13 Consultar datos de predicciones

**Actores:** Administrador. **Precondiciones:** Rol `admin`.

**Flujo principal**

1. En `/data`, el administrador elige una plantilla: Geográfico, Series temporales, Síntomas × enfermedad, Calidad del modelo o Perfil por edad.
2. Ajusta filtros (fechas, estado, ciudad, zona, enfermedad, revisión, mínimo de casos y, si aplica, granularidad semana/mes).
3. Pulsa *Buscar*.
4. El sistema muestra la tabla agregada paginada (20 filas por defecto, máximo 100).

**Flujos alternos:** 3a. Fecha inicial posterior a la final, revisión o granularidad inválidas o texto de más de 100 caracteres: 400. 3b. Plantilla inexistente: 404.

### CU-14 Exportar CSV o paquete .zip (extiende CU-13)

**Actores:** Administrador. **Precondiciones:** Haber realizado una búsqueda en CU-13.

**Flujo principal**

1. El administrador pulsa *Descargar CSV* o *Descargar paquete (.zip)*.
2. El sistema usa los filtros de la última búsqueda aplicada (no los que se estén editando).
3. El servidor verifica límites, genera el archivo en *streaming* y registra la descarga en el log.
4. El navegador guarda `prediccion_{plantilla}_{aaaammdd}.csv` o `.zip`.

**Flujos alternos:** 3a. Otra descarga en curso: 429 "Ya hay una descarga en curso". 3b. Más de 6 descargas por minuto: 429. 3c. Más de 500 000 filas: 400 "Agrega filtros". 3d. Tarda más de 2 minutos: el navegador cancela.

### CU-15 Analizar paquete en el Dashboard

**Actores:** Administrador. **Precondiciones:** Tener un paquete `.zip` (o un CSV) descargado en CU-14.

**Flujo principal**

1. En `/analysis`, pestaña *Analizar un archivo*, el administrador arrastra o elige el archivo.
2. El navegador lo valida sin subirlo (máximo 60 MB y 500 000 filas).
3. El sistema muestra archivo, plantilla, fecha, origen (real o prueba), filtros usados y una vista previa.
4. El sistema dibuja las gráficas de la plantilla a partir de un resumen agregado.

**Flujos alternos:** 2a. Archivo inválido: mensaje con línea y columna; se puede cargar otro. 2b. CSV sin metadatos, filas distintas a las declaradas o datos de prueba: avisos que no bloquean.

### CU-16 Explicar análisis con IA (extiende CU-15)

**Actores:** Administrador, Servicio de IA. **Precondiciones:** CU-15 con un archivo válido.

**Flujo principal**

1. El administrador pulsa *Explicar con IA* (puede revisar antes *Ver los datos que se envían*).
2. El sistema envía solo el resumen agregado.
3. El backend lo valida, busca en caché y, si no está, consulta a `models` y Gemini.
4. El sistema muestra el texto en cuatro bloques (resumen, hallazgos, posibles explicaciones, limitaciones) como texto plano, con el aviso de interpretación automática.

**Flujos alternos:** 3a. Resumen con etiquetas fuera de catálogo (archivo editado): 400. 3b. Más de 5 explicaciones por minuto: 429. 3c. Servicio no disponible o más de 75 s: 503. 3d. Resumen idéntico a uno reciente: se reutiliza la respuesta (`cached`).

### CU-17 Comparar dos análisis (incluye CU-15)

**Actores:** Administrador, Servicio de IA. **Precondiciones:** Dos paquetes de la misma plantilla.

**Flujo principal**

1. En la pestaña *Comparar dos análisis* (o con *Comparar con otro archivo*), carga A (base) y B (comparación).
2. El navegador calcula diferencias en proporciones y puntos porcentuales, y banderas de comparabilidad.
3. El sistema muestra gráficas A frente a B y avisos de comparabilidad.
4. Opcionalmente pulsa *Explicar con IA*; Gemini explica empezando por la comparabilidad.

**Flujos alternos:** 1a. Plantillas distintas, archivos sin filas o plantilla no soportada: se rechaza. 2a. Rangos de fechas sin solapamiento: las series se alinean por número de periodo (P1, P2…). 4a. Mismos errores que CU-16.
