## Bienvenida

**Tsubaki Vision** es una aplicación web que, a partir de una fotografía de una lesión de la piel y algunos datos, ofrece una **predicción orientativa** sobre cinco posibles condiciones (acné, carcinoma epidermoide, lunar, melanoma y sarna). También guarda un historial de sus consultas.

> **Importante:** el resultado **no es un diagnóstico médico**. Úselo solo como orientación y consulte siempre a un médico o dermatólogo.

Este manual está escrito para personas sin conocimientos técnicos. Los nombres de botones y opciones aparecen en **negritas**, tal como se ven en la pantalla.

## Antes de empezar

Necesita:

- Una computadora, tableta o teléfono con conexión a Internet.
- Un navegador actualizado (Chrome, Edge, Firefox o Safari).
- Un correo electrónico propio.
- Para tomar fotos desde el teléfono: permitir el acceso a la cámara cuando el navegador lo pida.

**Consejos para la fotografía:** use buena luz natural, enfoque la lesión de cerca y sin sombras, evite filtros y procure que la lesión ocupe la mayor parte de la imagen. Formatos aceptados: JPG, PNG y WebP.

## Mapa de la aplicación

[[diagrama:07-01]]

## Crear una cuenta

1. Abra la dirección de Tsubaki Vision que le proporcionaron. Verá la pantalla de acceso.
2. Elija **Crear cuenta**.
3. Escriba su correo, una contraseña y repítala en **Confirmar contraseña**.
4. Escriba su nombre, apellido y edad.
5. Elija su **estado** y después su **ciudad** (solo aparecen ciudades del estado elegido).
6. Si lo desea, agregue una foto de perfil y ajústela con el recorte.
7. Pulse **Crear cuenta**.

Si todo es correcto, entrará directamente a la pantalla de **Predicción**; no es necesario confirmar el correo.

## Iniciar y cerrar sesión

**Para entrar:** en la pantalla de acceso escriba su correo y contraseña y pulse **Iniciar sesión**.

**Para salir:** pulse **Salir** en la barra superior.

Por seguridad, la sesión dura **una hora**. Si aparece el mensaje *"Tu sesión expiró. Vuelve a iniciar sesión."*, solo vuelva a entrar.

## La barra de navegación

En la parte superior verá:

| Opción | Para qué sirve |
|---|---|
| **Predicción** | Realizar un nuevo análisis de una foto. |
| **Historial** | Ver, filtrar, descargar o borrar sus análisis guardados. |
| **Perfil** | Ver y cambiar sus datos y su foto. |
| **Salir** | Cerrar la sesión. |

En la esquina inferior encontrará el botón del **Asistente virtual**, disponible en todas las pantallas.

Si su cuenta es de administrador, verá además **Usuarios**, **Consulta de predicciones** y **Dashboard** (ver la sección *Funciones para administradores*).

## Realizar una predicción

1. Pulse **Predicción** en la barra superior.
2. Agregue la foto de una de estas formas:
   - haga clic en el área de carga y elija una imagen;
   - arrastre la imagen y suéltela en el área;
   - copie una imagen y péguela con **Ctrl+V**;
   - en el teléfono, pulse **Tomar foto** para usar la cámara trasera.
3. Se abrirá una ventana de recorte. Mueva y acerque la imagen para centrar la lesión y pulse **Aplicar recorte**.
4. Elija la **Zona de la piel**: rostro, cuello, torso, brazos, piernas u otra.
5. (Opcional) Abra el selector de **síntomas** y marque los que tenga. Puede escribir en el buscador para encontrarlos. Para quitar uno, pulse la «x» de su etiqueta.
6. Revise su **estado** y **ciudad** (se llenan con los de su perfil).
7. (Opcional) Escriba **Notas adicionales** con información que no esté en la lista.
8. Pulse **Preparar análisis** y espere unos segundos (verá *Analizando...*).

> Puede hacer hasta **10 predicciones por minuto**. Si aparece *"Demasiadas solicitudes…"*, espere un momento.

## Entender el resultado

Al terminar aparece la ventana **Resultado del análisis** con:

| Elemento | Significado |
|---|---|
| **Enfermedad detectada** | La condición más probable: Acné, Carcinoma epidermoide, Lunar, Melanoma, Sarna o *Fuera de alcance* (la foto o la condición no corresponde a ninguna de las cinco). |
| **Nivel de riesgo** | Porcentaje estimado y nivel: **Riesgo bajo** (verde, menos de 33 %), **Riesgo medio** (ámbar, de 33 % a menos de 66 %) o **Riesgo alto** (rojo, 66 % o más). |
| **Feedback del modelo** | Explicación y recomendaciones generales generadas por la IA. |

Después elija:

- **Guardar en mi historial**: conserva el análisis para consultarlo después.
- **Descartar**: cierra el resultado sin guardar.

> Tiene **una hora** para guardar un resultado. Pasado ese tiempo verá *"La predicción expiró o no existe"* y deberá repetir el análisis.

### Síntomas disponibles

| Grupo | Síntomas |
|---|---|
| Acné | Granos o espinillas · Puntos negros o blancos · Pústulas con pus · Nódulos o quistes dolorosos · Piel grasosa · Cicatrices o marcas de granos |
| Lesiones sospechosas | Llaga que no cicatriza · Bulto rojo o firme · Lesión escamosa o con costra · Superficie áspera o verrugosa · Dolor o sensibilidad en la lesión |
| Lunares | Mancha o lunar pigmentado · Lunar elevado o abultado · Lunar de aparición reciente |
| Cambios de un lunar o lesión | Forma asimétrica · Bordes irregulares · Varios colores en la lesión · Diámetro mayor a 6 mm · Cambio de tamaño o color · Sangrado o ulceración |
| Sarna | Picazón intensa · Picazón que empeora de noche · Erupción de pequeños granitos · Líneas o surcos en la piel · Lesiones entre dedos o muñecas · Contacto con personas con síntomas similares |

Elegir un síntoma solo da contexto; no significa que tenga esa enfermedad.

## Consultar su historial

1. Pulse **Historial**.
2. Para filtrar, use **zona**, **nivel de riesgo** y el rango de **fechas**. Pulse **Limpiar filtros** para ver todo.
3. Pulse una tarjeta para ver la foto y el detalle completo (enfermedad, riesgo, feedback del modelo, zona, síntomas y ubicación).

En cada análisis puede:

| Acción | Cómo |
|---|---|
| Descargar un PDF | Pulse **Descargar PDF**. El documento incluye la foto, el resultado y sus datos. |
| Registrar la opinión de un profesional | En **Revisión profesional** elija **Fue correcta** o **Fue incorrecta**. Para deshacerlo pulse **Quitar revisión**. |
| Eliminar el análisis | Pulse **Eliminar** y confirme. Se borran el análisis y su foto de forma permanente. |

Cada tarjeta muestra el estado de la revisión: **Sin revisión**, **Confirmada por profesional** o **Refutada por profesional**. Registrar la revisión ayuda a medir qué tan acertada es la herramienta.

## Su perfil

1. Pulse **Perfil**.
2. Cambie su nombre, apellido, edad, estado o ciudad y pulse **Guardar cambios**.
3. Para cambiar su foto, pulse **Cambiar foto**, elija una imagen (JPG, PNG o WebP de hasta 5 MB) y recórtela.

Su edad se usa como dato de contexto en cada predicción.

## Asistente virtual

1. Pulse el botón del asistente en la esquina de la pantalla.
2. Escriba su duda en **Escribe tu pregunta...** y envíela.
3. El asistente responde con base en este manual.

El asistente solo resuelve dudas sobre el uso de la aplicación: no da diagnósticos ni analiza fotos. La conversación se pierde al recargar la página.

## Funciones para administradores

Esta sección aplica solo a cuentas con rol de administrador.

### Usuarios

1. Pulse **Usuarios**.
2. Escriba en **Buscar por nombre, apellido o correo**, elija rol o estado y pulse **Buscar**. Use la paginación para avanzar.
3. Para modificar a alguien, pulse **Editar**, cambie nombre, apellido, edad, estado, ciudad o rol y pulse **Guardar cambios**.
4. Para borrar a alguien, pulse **Eliminar** y confirme. Se eliminan su cuenta, sus análisis y sus fotos.

No puede quitarse su propio rol de administrador ni eliminar su propia cuenta.

### Consulta de predicciones

Muestra datos **anónimos y resumidos** (sin nombres, correos, fotos ni textos libres) para análisis estadístico.

1. Pulse **Consulta de predicciones**.
2. Elija una **Plantilla**: Geográfico, Series temporales, Síntomas × enfermedad, Calidad del modelo o Perfil por edad.
3. Ajuste los filtros: fechas, estado, ciudad, zona, enfermedad, revisión, **Mínimo de casos por fila** y, en series temporales y calidad, **Granularidad** (semana o mes).
4. Pulse **Buscar**. Para reiniciar, **Limpiar filtros**.
5. Para descargar todos los resultados de la última búsqueda, pulse **Descargar CSV** o **Descargar paquete (.zip)**. El paquete incluye los filtros usados y es el formato recomendado para el Dashboard.

Límites: hasta 500 000 filas por descarga, 6 descargas por minuto y una descarga a la vez en todo el sistema.

### Dashboard de análisis

1. Pulse **Dashboard**. Tiene dos pestañas: **Analizar un archivo** y **Comparar dos análisis**.
2. En **Analizar un archivo**, arrastre o elija el paquete `.zip` descargado (máximo 60 MB). El archivo se revisa **en su navegador**; no se sube a ningún servidor.
3. Revise la información del archivo (plantilla, fecha, origen real o de prueba, filtros) y las gráficas.
4. Pulse **Explicar con IA** para obtener una interpretación escrita. Con **Ver los datos que se envían** puede comprobar que solo se envían cifras resumidas.
5. Para comparar, use la pestaña **Comparar dos análisis** o el botón **Comparar con otro archivo**: cargue A (base) y B (comparación) de la misma plantilla.

Los tramos **punteados** en las gráficas son periodos incompletos. La explicación de la IA es orientativa: contrástela con las gráficas. Límite: 5 explicaciones por minuto.

## Mensajes frecuentes y qué hacer

| Mensaje | Qué significa | Qué hacer |
|---|---|---|
| *Tu sesión expiró. Vuelve a iniciar sesión.* | Pasó más de una hora desde que entró. | Inicie sesión de nuevo. |
| *Demasiadas solicitudes. Espera un momento…* | Superó el límite por minuto. | Espere un minuto. |
| *Selecciona una imagen valida.* | No se adjuntó una foto. | Agregue la foto y recórtela. |
| *Selecciona un estado y una ciudad validos de Mexico.* | La ubicación no coincide. | Elija primero el estado y luego la ciudad. |
| *La imagen no puede superar 5 MB.* / *Formato de imagen no permitido.* | Foto demasiado grande o de otro formato. | Use JPG, PNG o WebP más ligero. |
| *La predicción expiró o no existe.* | Pasó más de una hora o el servidor se reinició. | Repita el análisis y guárdelo. |
| *Ocurrió un error en el servidor…* | Falla temporal del servicio. | Intente más tarde. |
| *Ya hay una descarga en curso* (administradores) | Otra persona está descargando. | Espere unos segundos. |

## Preguntas frecuentes

**¿La predicción es un diagnóstico?** No. Es una orientación generada por inteligencia artificial. Consulte siempre a un profesional.

**¿Quién ve mis fotos?** Solo usted, desde su historial. Las fotos se guardan en un almacenamiento privado y se muestran con enlaces temporales. Los administradores solo ven datos resumidos y anónimos.

**¿Cuánto tiempo se guardan mis datos?** Sus análisis y fotos se conservan hasta que usted los elimine. No se borran automáticamente.

**¿Puedo borrar mis datos?** Puede borrar cada análisis desde el historial. Para eliminar su cuenta completa, solicítelo a un administrador.

**¿Qué tan preciso es el modelo?** En pruebas internas con 747 imágenes acertó en el 92 % de los casos. Aun así, no está validado clínicamente y puede equivocarse, sobre todo con fotos de teléfono distintas a las usadas para entrenarlo.

**¿Por qué no puedo escribir mis síntomas libremente?** Para que los datos sean comparables. Si su síntoma no aparece, escríbalo en **Notas adicionales**.

**Olvidé mi contraseña.** Por ahora la aplicación no permite recuperarla y no está previsto agregarlo a corto plazo. Contacte al administrador del sistema.
