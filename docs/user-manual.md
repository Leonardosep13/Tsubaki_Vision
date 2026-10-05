# Manual de usuario — Tsubaki Vision

Tsubaki Vision es una plataforma de apoyo al análisis dermatológico. Permite subir una fotografía de una lesión de piel junto con datos clínicos básicos y recibir una predicción generada por inteligencia artificial. **No sustituye una consulta médica profesional.**

---

## Navegación general

La barra de navegación superior contiene los accesos principales:

- **Análisis** (`/dashboard`): pantalla principal para realizar una nueva predicción.
- **Historial** (`/history`): consultar, filtrar y gestionar las predicciones anteriores.
- **Perfil** (`/profile`): ver y editar los datos del perfil personal.
- **Salir**: cerrar sesión.

Los administradores también ven:
- **Usuarios** (`/users`): gestión de todos los usuarios de la plataforma.
- **Análisis por Predicción** (`/data`): vista de datos anonimizados para análisis estadístico.

---

## Registro e inicio de sesión

### Registrarse
1. En la pantalla de inicio (`/auth`), selecciona **Registrarse**.
2. Completa el formulario: correo electrónico, contraseña, nombre, apellido, edad, estado y ciudad.
3. Confirma el correo electrónico si se te solicita.
4. Al completar el registro, entrarás directamente al dashboard.

### Iniciar sesión
1. En la pantalla de inicio (`/auth`), selecciona **Iniciar sesión**.
2. Ingresa tu correo electrónico y contraseña.
3. Pulsa **Entrar**.

---

## Realizar un análisis (Dashboard)

El dashboard (`/dashboard`) es donde se realizan las predicciones dermatológicas.

### Pasos
1. **Subir una imagen**: haz clic en el área de carga o arrastra y suelta una fotografía. También puedes pegar una imagen con Ctrl+V.
2. **Recortar la imagen**: se abrirá una herramienta de recorte para que ajustes el encuadre. Pulsa **Confirmar** cuando estés listo.
3. **Zona del cuerpo**: selecciona en el menú desplegable la zona afectada (cara, cuello, torso, brazos, manos, piernas, pies, cuero cabelludo, espalda, genitales).
4. **Síntomas**: abre el selector de síntomas y elige los que apliquen. Puedes buscar escribiendo en el buscador integrado. Los seleccionados aparecen como etiquetas.
5. **Ubicación**: selecciona el estado y la ciudad de México donde se encuentra el paciente.
6. **Notas adicionales** (opcional): agrega cualquier información relevante que no esté cubierta por los campos anteriores.
7. Pulsa **Analizar**.

### Resultado
Una vez procesada la solicitud, aparecerá un cuadro de diálogo con:
- **Enfermedad detectada**: la condición identificada por el modelo.
- **Nivel de riesgo**: porcentaje y nivel (bajo, medio, alto).
- **Feedback del modelo**: opinión generada por la IA con recomendaciones.

Puedes elegir:
- **Guardar en mi historial**: almacena la predicción para consultarla después.
- **Descartar**: cierra el resultado sin guardar.

### Enfermedades que puede detectar
- **Acné**: afección cutánea caracterizada por la presencia de granos, espinillas y quistes.
- **Carcinomas Epidérmicos**: tumores malignos que se originan en las células de la epidermis.
- **Lunar**: mancha cutánea benigna (nevus).
- **Melanoma**: tipo de cáncer de piel que se origina en los melanocitos.
- **Sarna**: infestación por el ácaro Sarcoptes scabiei.
- **Fuera de alcance**: cuando la imagen o condición no corresponde a ninguna de las clases anteriores.

### Niveles de riesgo
- **Bajo** (verde): condición de bajo riesgo, se recomienda seguimiento.
- **Medio** (amarillo/naranja): se recomienda consultar a un especialista pronto.
- **Alto** (rojo): condición de alto riesgo, se recomienda atención médica urgente.

---

## Historial de análisis

En la pantalla de historial (`/history`) puedes ver todas las predicciones guardadas.

### Filtros disponibles
- **Zona del cuerpo**: filtra por la zona anatómica analizada.
- **Nivel de riesgo**: filtra por bajo, medio o alto.
- **Fecha desde / Fecha hasta**: define un rango de fechas.
- **Limpiar filtros**: restablece todos los filtros.

### Acciones en cada predicción
Al expandir una predicción del historial puedes:
- **Ver la imagen** subida.
- **Ver el resultado completo** (enfermedad, nivel de riesgo, feedback de la IA, zona, síntomas, ubicación).
- **Descargar PDF**: genera un documento PDF con el resumen del análisis.
- **Registrar revisión profesional**: indica si la predicción fue confirmada o refutada por un profesional de la salud (ver sección siguiente).
- **Eliminar**: borra permanentemente la predicción y su imagen.

### Revisión profesional
Después de consultar a un médico o dermatólogo, puedes registrar si la predicción fue:
- **Correcta**: el profesional confirmó la condición detectada.
- **Incorrecta**: el profesional determinó que la condición es diferente.
- **Quitar revisión**: elimina el registro de revisión anterior.

El estado de la revisión aparece en cada tarjeta del historial como:
- **Sin revisión** (gris): no se ha registrado revisión profesional.
- **Confirmada** (verde): el profesional confirmó la predicción.
- **Refutada** (rojo): el profesional indicó que la predicción no fue correcta.

---

## Perfil de usuario

En la pantalla de perfil (`/profile`) puedes:
- **Ver tus datos**: nombre, apellido, correo, edad, estado, ciudad.
- **Editar tu información**: actualizar nombre, apellido, edad, estado y ciudad.
- **Cambiar foto de perfil**: sube una nueva fotografía que aparecerá en la barra de navegación.

---

## Funciones de administrador

Solo los usuarios con rol de administrador tienen acceso a las siguientes secciones:

### Gestión de usuarios (`/users`)
- Ver la lista de todos los usuarios registrados.
- Filtrar por nombre, correo, rol, estado o ciudad.
- Editar datos de un usuario (nombre, apellido, rol, estado, ciudad).
- Eliminar usuarios de la plataforma.

### Análisis por Predicción (`/data`)
Vista de datos anonimizados de las predicciones para análisis estadístico. **No incluye datos personales.**

#### Plantillas disponibles
1. **Geográfico**: distribución de predicciones por estado y ciudad.
2. **Series temporales**: evolución de predicciones a lo largo del tiempo.
3. **Reglas de asociación**: patrones entre síntomas, zonas y enfermedades.
4. **Clustering**: agrupaciones de predicciones similares.

#### Filtros
- Fechas, estado, ciudad, zona del cuerpo, enfermedad detectada, revisión profesional.
- Mínimo de casos (para plantillas agregadas).
- Granularidad (para series temporales: día, semana, mes).

#### Acciones
- **Buscar**: ejecuta la consulta con los filtros seleccionados.
- **Descargar CSV**: descarga todos los resultados (no solo la página actual) en formato CSV.

---

## Preguntas frecuentes

### ¿La predicción es un diagnóstico médico?
No. Las predicciones de Tsubaki Vision son una **orientación no vinculante** generada por inteligencia artificial. Siempre consulta a un médico o dermatólogo para un diagnóstico profesional.

### ¿Qué tipo de imágenes debo subir?
Fotografías claras y bien iluminadas de la lesión de piel. Los formatos aceptados son JPG, JPEG, PNG, BMP y TIFF. La imagen se recorta automáticamente al momento de subirla.

### ¿Mis datos están seguros?
Sí. Las imágenes se almacenan de forma segura en Supabase Storage. Los datos de análisis estadístico (sección de administrador) son completamente anónimos y no incluyen imágenes ni información personal.

### ¿Puedo eliminar mis predicciones?
Sí. Desde el historial puedes eliminar cualquier predicción. Esto también elimina la imagen asociada de forma permanente.

### ¿Qué hago si el resultado dice "Fuera de alcance"?
Significa que la imagen o la condición no corresponde a ninguna de las cinco enfermedades que el modelo puede detectar. Te recomendamos consultar directamente con un especialista.

### ¿Por qué el borrador de predicción expiró?
Al analizar una imagen, el sistema guarda el resultado temporalmente durante 1 hora. Si no guardas la predicción en ese lapso, el borrador expira y deberás repetir el análisis.

### ¿Cómo registro la revisión de un profesional?
En el historial, expande la predicción correspondiente y usa los botones de revisión profesional para indicar si el médico confirmó o refutó la predicción.

### ¿Cómo descargo el resultado en PDF?
En el historial, expande la predicción y pulsa el botón **Descargar PDF**.

### No puedo iniciar sesión, ¿qué hago?
Verifica que el correo y la contraseña sean correctos. Si olvidaste tu contraseña, usa la opción de recuperación en la pantalla de inicio de sesión.
