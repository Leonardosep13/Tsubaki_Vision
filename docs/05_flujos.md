## Introducción

Este documento presenta los **procesos clave** como diagramas de flujo y la circulación de la información como **diagramas de flujo de datos (DFD)** en dos niveles. Los diagramas de flujo se dibujan en dos columnas para aprovechar la página: el círculo con la letra **A** indica dónde continúa el proceso.

| Proceso | Disparador | Resultado | Diagrama |
|---|---|---|---|
| Generar predicción | El usuario pulsa *Preparar análisis* en `/dashboard`. | Resultado mostrado y borrador en el servidor. | 05-01 |
| Guardar predicción | El usuario pulsa *Guardar en mi historial*. | Registro en `Predictions` e imagen en Storage. | 05-02 |
| Consultar y exportar datos | El administrador pulsa *Buscar* o una descarga en `/data`. | Tabla paginada, CSV o `.zip`. | 05-03 |
| Validar paquete | El administrador carga un archivo en `/analysis`. | Datos validados, resumen y gráficas. | 05-04 |
| Explicar o comparar | El administrador pulsa *Explicar con IA*. | Texto interpretativo. | 05-05 |
| Respuesta del asistente | Cualquier usuario envía una pregunta. | Respuesta basada en el manual. | 05-06 |

## Diagramas de flujo de los procesos clave

### Generar una predicción

[[diagrama:05-01]]

Detalle de la validación agrupada en *¿Datos válidos?*: (1) límite de 10 por minuto (429); (2) archivo presente y no vacío (400); (3) síntomas del catálogo (400); (4) zona del catálogo (400); (5) perfil existente (404). En `models`, además, el archivo debe declararse como imagen y tener extensión permitida (`.jpg`, `.jpeg`, `.png`, `.bmp`, `.tiff`, `.tif`); el modelo debe estar cargado (si no, 503). El backend traduce cualquier error de `models` a 502.

### Guardar la predicción

[[diagrama:05-02]]

### Consultar y exportar datos anonimizados

[[diagrama:05-03]]

### Cargar y validar un paquete en el Dashboard

[[diagrama:05-04]]

Validaciones de datos (*¿Datos válidos?*): columnas iguales a las de la plantilla, número de columnas por fila, enteros y números válidos, riesgo y confianza entre 0 y 1, rangos de edad conocidos, `is_correct` en `true`/`false`/vacío, fechas bien formadas y un máximo de 500 000 filas. Avisos no bloqueantes: CSV sin metadatos, `rowCount` distinto al número real de filas, datos de prueba y archivo sin filas.

### Explicar o comparar con IA

[[diagrama:05-05]]

### Construir la respuesta del asistente según el rol

[[diagrama:05-06]]

## Diagramas de flujo de datos

### Nivel 0: contexto

[[diagrama:05-07]]

### Nivel 1: procesos y almacenes

El nivel 1 se divide en dos partes para mantener la legibilidad. Los almacenes son compartidos entre ambas.

| Almacén | Tipo | Contenido |
|---|---|---|
| D1 `UserProfiles` | Tabla PostgreSQL | Perfil y rol. |
| D2 `Predictions` | Tabla PostgreSQL | Predicciones con resultado, contexto y revisión. |
| D3 Storage | Buckets de Supabase | Fotos de perfil e imágenes de predicciones. |
| D4 Borradores | Memoria del backend | Resultados de la IA pendientes de guardar (1 h). |
| D5 Caché de explicaciones | Memoria del backend | Explicaciones de análisis (6 h). |

[[diagrama:05-08]]

[[diagrama:05-09]]

### Datos que salen hacia terceros

| Destino | Proceso | Datos enviados | Datos que nunca se envían |
|---|---|---|---|
| Supabase Auth | 1.0 | Correo y contraseña (desde el navegador); JWT. | — |
| Gemini | 2.0 | Imagen, probabilidades de la CNN, zona, edad, síntomas y notas adicionales. | Nombre, correo, identificadores. |
| Gemini | 5.0 | Resumen agregado validado (números y etiquetas de catálogo). | Filas, archivos, datos personales. |
| Gemini | 6.0 | Pregunta, historial de la conversación, manual y rol. | Datos del perfil. |
