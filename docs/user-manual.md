# Manual de usuario — Tsubaki Vision

Tsubaki Vision es una plataforma de apoyo al análisis dermatológico. Permite subir una fotografía de una lesión de piel junto con datos clínicos básicos y recibir una predicción generada por inteligencia artificial. **No sustituye una consulta médica profesional.**

---

## Navegación general

La barra de navegación superior contiene los accesos principales:

- **Predicción** (`/dashboard`): pantalla principal para realizar una nueva predicción.
- **Historial** (`/history`): consultar, filtrar y gestionar las predicciones anteriores.
- **Perfil** (`/profile`): ver y editar los datos del perfil personal.
- **Salir**: cerrar sesión.

<!-- ADMIN:START -->
Los administradores también ven:
- **Usuarios** (`/users`): gestión de todos los usuarios de la plataforma.
- **Consulta de predicciones** (`/data`): vista de datos anonimizados para análisis estadístico, con descarga de archivos.
- **Dashboard** (`/analysis`): carga de los archivos descargados para ver gráficas, pedir a la IA que explique los patrones y comparar dos análisis.
<!-- ADMIN:END -->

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
3. **Zona del cuerpo**: selecciona en el menú desplegable la zona afectada (rostro, cuello, torso, brazos, piernas u otra).
4. **Síntomas** (opcional): abre el selector de síntomas y elige los que apliquen. Solo se pueden elegir de una lista predefinida (no se escribe texto libre); puedes buscar escribiendo en el buscador integrado. Los seleccionados aparecen como etiquetas y se quitan con la ✕ de cada una.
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

### Lista de síntomas disponibles
- Relacionados con acné: granos o espinillas; puntos negros o blancos; pústulas con pus; nódulos o quistes dolorosos; piel grasosa; cicatrices o marcas de granos.
- Lesiones sospechosas: llaga que no cicatriza; bulto rojo o firme; lesión escamosa o con costra; superficie áspera o verrugosa; dolor o sensibilidad en la lesión.
- Lunares: mancha o lunar pigmentado; lunar elevado o abultado; lunar de aparición reciente.
- Cambios de un lunar o lesión: forma asimétrica; bordes irregulares; varios colores en la lesión; diámetro mayor a 6 mm; cambio de tamaño o color; sangrado o ulceración.
- Relacionados con sarna: picazón intensa; picazón que empeora de noche; erupción de pequeños granitos; líneas o surcos en la piel; lesiones entre dedos o muñecas; contacto con personas con síntomas similares.

Estos síntomas son solo información de contexto para la predicción: elegir uno no significa que tengas esa enfermedad.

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

<!-- ADMIN:START -->
---

## Funciones de administrador

Solo los usuarios con rol de administrador tienen acceso a las siguientes secciones:

### Gestión de usuarios (`/users`)
- Ver la lista de todos los usuarios registrados.
- Filtrar por nombre, correo, rol, estado o ciudad.
- Editar datos de un usuario (nombre, apellido, rol, estado, ciudad).
- Eliminar usuarios de la plataforma.

### Consulta de predicciones (`/data`)
Vista de datos anonimizados de las predicciones para análisis estadístico. **No incluye datos personales**: no hay nombres, correos, fotografías, identificadores de usuario ni texto libre. Está pensada para detectar patrones geográficos, temporales, de síntomas, de calidad del modelo y de edad sin exponer a las personas.

#### Plantillas disponibles
1. **Geográfico**: casos por estado, ciudad, zona del cuerpo y enfermedad (sirve para detectar focos o brotes).
2. **Series temporales**: casos y nivel de riesgo por semana o mes, estado y enfermedad (tendencias, estacionalidad, picos).
3. **Síntomas × enfermedad**: cuántas predicciones de cada enfermedad reportaron cada síntoma (qué síntomas distinguen a cada enfermedad).
4. **Calidad del modelo**: por periodo, enfermedad y rango de confianza de la red neuronal: casos, coincidencia con la enfermedad final, revisadas y confirmadas por un profesional (qué tan confiable es la predicción).
5. **Perfil por edad**: por rango de edad y enfermedad: casos, riesgo promedio y casos de riesgo alto (a qué edades afecta cada enfermedad).

Todas son tablas ya resumidas: pesan poco y no contienen casos individuales.

#### Filtros
- Fechas (desde y hasta), estado, ciudad, zona del cuerpo, enfermedad detectada y revisión profesional (con revisión, sin revisión, confirmadas o refutadas).
- Mínimo de casos por fila: excluye combinaciones con muy pocos casos.
- Granularidad (solo series temporales y calidad del modelo): por semana o por mes.

#### Acciones
- **Buscar**: ejecuta la consulta con los filtros seleccionados (los resultados se muestran paginados).
- **Descargar CSV**: descarga todos los resultados de la última búsqueda (no solo la página actual) en un archivo CSV.
- **Descargar paquete (.zip)**: igual que el CSV, pero el archivo incluye además los filtros usados, la fecha de generación y si los datos son reales o de prueba. **Es el formato que acepta el Dashboard**, por eso es el recomendado si vas a cargarlo después.

Límites de la descarga: máximo 500 000 filas (si la consulta devuelve más, agrega filtros), una descarga a la vez en todo el sistema y hasta 6 por minuto.

### Dashboard de Análisis (`/analysis`)
Aquí se **cargan** los archivos descargados desde *Consulta de predicciones* para verlos en gráficas, pedir una explicación a la IA y compararlos. Tiene dos pestañas: **Analizar un archivo** y **Comparar dos análisis**.

#### Cargar un archivo
1. Arrastra o selecciona un paquete **.zip** (también se acepta un **.csv** suelto, pero sin los filtros usados). Máximo 60 MB.
2. El archivo se lee y valida **en tu navegador**: no se sube a ningún servidor. Si algo está mal (archivo dañado, columnas distintas, valores fuera de rango), se indica la línea y la columna del problema.
3. Verás el nombre del archivo, la plantilla, la fecha de generación, el origen de los datos (real o de **prueba**), los **filtros utilizados** y una vista previa de las primeras filas.
4. Se muestran avisos si el CSV no trae metadatos, si el número de filas no coincide con lo declarado (el archivo pudo modificarse) o si los datos son de prueba.

#### Gráficas
- **Geográfico**: casos y riesgo promedio por enfermedad; estados con más casos (barras apiladas por enfermedad); mapa de calor con la mezcla de enfermedades por estado (rojo = más de lo habitual, azul = menos); posibles **focos por ciudad** (ciudades donde una enfermedad pesa al menos 1.5 veces más que en el conjunto, indicado como ×); casos por zona del cuerpo.
- **Series temporales**: casos por periodo; casos por enfermedad; nivel de riesgo (promedio y máximo); estacionalidad (proporción de cada enfermedad por mes del calendario; 1.00 = promedio); periodos atípicos.
- **Síntomas × enfermedad**: síntomas más reportados (el color indica la enfermedad que más lo reporta); matriz de síntomas por enfermedad (qué porcentaje de cada enfermedad reportó el síntoma); y **asociaciones fuertes** (síntoma que aparece al menos 1.5 veces más en una enfermedad que en general, con al menos 30 casos). Una asociación no implica causa: los síntomas los elige quien usa la app.
- **Calidad del modelo**: porcentaje de predicciones confirmadas por un profesional por periodo y por enfermedad, coincidencia entre la red neuronal y la IA, y cuánto se confirma según la confianza de la red (si sube con la confianza, la red está bien calibrada). Solo cuentan las predicciones **revisadas**, que son una minoría y suelen ser casos graves: no es la precisión real del modelo. Con pocas revisiones (menos de 20 por periodo o 30 por rango) no se interpretan las tasas.
- **Perfil por edad**: distribución por rango de edad (0-17, 18-29, 30-44, 45-59, 60+), mezcla de enfermedades y riesgo por edad, y rango de edad más frecuente de cada enfermedad. Los casos sin edad se muestran aparte (N/D).
- Los tramos **punteados** son periodos **incompletos** (recortados por los filtros de fecha o por el momento en que se generó el archivo): su valor bajo no es una caída real y se excluyen de tendencias y picos.

#### Explicar con IA
- El botón **Explicar con IA** genera un texto que describe los patrones de las gráficas: resumen, hallazgos con cifras, posibles explicaciones (siempre como hipótesis) y limitaciones.
- La IA **no recibe filas ni el archivo**: solo un resumen con las mismas cifras de las gráficas. Puedes ver exactamente lo que se envía en **Ver los datos que se envían**.
- Es una **interpretación automática, orientativa y no concluyente**, y no es un consejo médico: contrástala con las gráficas.
- Límite: 5 explicaciones por minuto por usuario. Una consulta idéntica reutiliza la respuesta anterior.

#### Comparar dos análisis
1. Abre la pestaña **Comparar dos análisis** (o pulsa **Comparar con otro archivo** en un análisis ya cargado, que se usa como A).
2. Carga dos paquetes de la **misma plantilla**: **A** es la base y **B** la comparación. Para comparar bien, conviene que difieran en una sola cosa (por ejemplo, el periodo o el estado).
3. La pantalla muestra, siempre en **proporciones** (no conteos): cambios por enfermedad en puntos porcentuales (pp), riesgo, estados o zonas que más cambian, focos de ciudad nuevos, que desaparecen o que continúan (geográfico), y casos por periodo superpuestos, tendencia y composición por enfermedad (series temporales); prevalencia de síntomas y asociaciones nuevas o que desaparecen (síntomas); confirmación y calibración (calidad del modelo, con «*» cuando hay menos de 30 revisadas); y distribución y riesgo por rango de edad (perfil por edad).
4. Arriba aparecen **avisos de comparabilidad**: filtros que difieren o desconocidos, datos reales frente a datos de prueba, volumen muy distinto, granularidades distintas o rangos de fechas que no se solapan (en ese caso las series se alinean por número de periodo: P1, P2...).
5. **Explicar con IA** describe las diferencias y similitudes, empezando por qué tan comparables son los dos análisis y separando lo que pueden explicar los filtros o el periodo de lo que sería un cambio real.
<!-- ADMIN:END -->

---

## Preguntas frecuentes

### ¿La predicción es un diagnóstico médico?
No. Las predicciones de Tsubaki Vision son una **orientación no vinculante** generada por inteligencia artificial. Siempre consulta a un médico o dermatólogo para un diagnóstico profesional.

### ¿Qué tipo de imágenes debo subir?
Fotografías claras y bien iluminadas de la lesión de piel. Los formatos aceptados son JPG/JPEG, PNG y WebP. La imagen se recorta automáticamente al momento de subirla.

### ¿Mis datos están seguros?
Sí. Las imágenes se almacenan de forma segura en Supabase Storage.<!-- ADMIN:START --> Los datos de análisis estadístico (sección de administrador) son completamente anónimos y no incluyen imágenes ni información personal.<!-- ADMIN:END -->

### ¿Puedo eliminar mis predicciones?
Sí. Desde el historial puedes eliminar cualquier predicción. Esto también elimina la imagen asociada de forma permanente.

### ¿Qué hago si el resultado dice "Fuera de alcance"?
Significa que la imagen o la condición no corresponde a ninguna de las cinco enfermedades que el modelo puede detectar. Te recomendamos consultar directamente con un especialista.

### ¿Por qué el borrador de predicción expiró?
Al analizar una imagen, el sistema guarda el resultado temporalmente durante 1 hora. Si no guardas la predicción en ese lapso, el borrador expira y deberás repetir el análisis.

### ¿Cómo registro la revisión de un profesional?
En el historial, expande la predicción correspondiente y usa los botones de revisión profesional para indicar si el médico confirmó o refutó la predicción.

### ¿Por qué no puedo escribir mis síntomas con texto libre?
Para que los datos sean comparables y se puedan analizar, los síntomas se eligen de una lista predefinida. Si un síntoma no aparece, descríbelo en las **Notas adicionales** (opcional).

<!-- ADMIN:START -->
### ¿Qué diferencia hay entre el CSV y el paquete .zip? (administradores)
El CSV solo contiene los datos. El paquete .zip contiene el mismo CSV más un archivo con los filtros usados, la fecha de generación y el origen de los datos. El Dashboard de Análisis usa esa información para mostrar los filtros y para avisar si dos análisis no son comparables, así que se recomienda cargar el paquete .zip.

### ¿Los archivos que cargo en el Dashboard se suben al servidor? (administradores)
No. El archivo se lee y se valida en tu navegador. Solo cuando pulsas **Explicar con IA** se envía un resumen agregado (cifras, sin filas ni el archivo) para que la IA lo interprete.

### ¿La IA ve los datos de las personas? (administradores)
No. Los datos de la sección de administración ya son anónimos y, además, a la IA solo se le envía un resumen con totales, proporciones y etiquetas como enfermedades, estados y zonas. No recibe fotografías, nombres, correos ni filas del archivo.

### El Dashboard dice que el archivo no es válido, ¿qué hago? (administradores)
Descarga un paquete nuevo desde **Consulta de predicciones** y cárgalo sin modificarlo. El mensaje indica la línea y la columna del problema; los errores más comunes son archivos editados a mano, dañados, de otra plantilla o de una versión más nueva del sistema. Si al pedir una explicación aparece que el resumen contiene valores que no pertenecen a los catálogos del sistema, también suele deberse a un archivo editado.

### ¿Qué significa que un periodo está incompleto? (administradores)
Que el primer o el último periodo de una serie está recortado (por ejemplo, el archivo se generó a mitad de mes o el filtro de fecha empieza a mitad de semana). Se dibuja punteado y no cuenta para tendencias, picos ni anomalías, porque su valor bajo no refleja una caída real.

### ¿Qué significan "pp" y "×" en el Dashboard? (administradores)
**pp** son puntos porcentuales: pasar de 11 % a 13 % es +2 pp. **×** indica cuántas veces pesa una enfermedad más en una ciudad que en el conjunto (×1.8 = 80 % más). Solo se resaltan en color los cambios de 2 pp o más.

### ¿Qué son los datos de prueba? (administradores)
Son registros sintéticos que se usan para probar el sistema y medir su rendimiento; no representan predicciones reales. Los archivos generados con ellos lo indican (origen: Prueba) y el Dashboard muestra un aviso.

### ¿Por qué me aparece un mensaje de espera al explicar o descargar? (administradores)
Hay límites para proteger el servidor: hasta 5 explicaciones con IA por minuto, hasta 6 descargas por minuto y una descarga a la vez en todo el sistema. Espera un momento y vuelve a intentarlo.
<!-- ADMIN:END -->

### ¿Cómo descargo el resultado en PDF?
En el historial, expande la predicción y pulsa el botón **Descargar PDF**.

### No puedo iniciar sesión, ¿qué hago?
Verifica que el correo y la contraseña sean correctos. Si olvidaste tu contraseña, usa la opción de recuperación en la pantalla de inicio de sesión.
