## Presentación

Este paquete documenta **Tsubaki Vision**, una aplicación web de apoyo a la predicción de enfermedades de la piel a partir de una fotografía, desarrollada como **Proyecto Modular** en el Centro Universitario de Ciencias Exactas e Ingenierías (CUCEI) de la Universidad de Guadalajara. Está dirigido a la comunidad universitaria como entrega académica y se elaboró **a partir del código fuente** del repositorio `Leonardosep13/Tsubaki_Vision` (rama `main`, commit `c49d9a9`), de sus archivos Markdown (`README.md` y carpeta `docs/`) y del repositorio de entrenamiento del modelo `Leonardosep13/CNN-BasedSkinDiseaseClassifier` (rama `master`, commit `397ec8a`).

> Tsubaki Vision ofrece **predicciones orientativas**. No sustituye una consulta ni un diagnóstico médico profesional.

Cada documento y cada diagrama se entrega como PDF A4 independiente. Los diagramas aparecen también dentro de su documento, numerados como figuras.

## Cómo leer el paquete

| Si usted es… | Empiece por | Después consulte |
|---|---|---|
| Persona usuaria de la aplicación | TV-07 Manual de usuario | TV-10 Glosario |
| Docente o evaluador | TV-01 Visión general | TV-02 Arquitectura, TV-06 Casos de uso, TV-13 Modelo de clasificación, TV-12 Informe de verificación |
| Interesado en el modelo de IA | TV-13 Modelo de clasificación | TV-05 Flujos (predicción), TV-11 Seguridad y privacidad |
| Persona desarrolladora | TV-08 Manual técnico | TV-02, TV-03, TV-04, TV-09 |
| Responsable de operación o seguridad | TV-08 Manual técnico | TV-11 Seguridad y privacidad |

## Documentos

[[tabla:documentos]]

## Diagramas individuales

Cada diagrama tiene un identificador `NN-MM`: `NN` es el documento al que pertenece y `MM` su orden. Todos incluyen título, leyenda y una explicación breve.

[[tabla:diagramas]]

## Documentos y diagramas omitidos

| Entregable solicitado | Decisión | Justificación |
|---|---|---|
| Referencia de herramientas MCP | Omitido | El repositorio no expone herramientas MCP ni otro protocolo distinto de HTTP/REST. La referencia de API (TV-09) cubre los endpoints REST del backend y la API interna de `models`. |
| Diagramas de estados de otras entidades | Solo se incluyen cinco | Únicamente tienen ciclo de vida relevante el borrador de predicción, la revisión profesional, la sesión, la cuenta de usuario y el archivo del Dashboard de Análisis. El resto de los datos son registros sin estados. |
| Capturas de pantalla en el manual de usuario | Omitidas | Generarlas exigiría ejecutar la aplicación contra la instancia real de Supabase y crear cuentas y datos, lo que contradice el modo de solo lectura. El manual describe los pasos con los textos exactos de la interfaz. |

## Documentos adicionales incluidos

| Documento | Motivo |
|---|---|
| TV-00 Índice y guía del paquete | Facilita la navegación entre 14 documentos y 50 diagramas. |
| TV-13 Modelo de clasificación | El modelo de IA es el núcleo de la predicción; documenta sus datos, entrenamiento, métricas y diferencias con la inferencia en producción. |
| TV-11 Seguridad y privacidad | La aplicación procesa imágenes de salud y datos personales y usa un servicio de IA de terceros; conviene reunir en un solo lugar los controles existentes y los riesgos detectados. |
| TV-12 Informe de verificación | Registra cómo se contrastó la documentación con el código, las inconsistencias encontradas entre los `.md` y el código, los supuestos y las dudas abiertas. |
| Matriz de trazabilidad (en TV-10) | Relaciona cada requisito funcional con casos de uso, endpoints y archivos de código. |

## Convenciones

- **Nombres reales del código**: clases, tablas, columnas, rutas y variables aparecen `así`, tal como están en el repositorio.
- **Supuesto**: cuando un dato no pudo determinarse con el código ni con los `.md`, se marca explícitamente como *supuesto* y se lista en TV-12.
- **Versión y fecha**: todos los entregables corresponden a la versión 1.0 de la documentación, del 2 de noviembre de 2026.
- **Fuentes**: cada diagrama indica los archivos de código que lo respaldan.
- **Reproducibilidad**: las fuentes (Markdown, Mermaid, estilos y el generador) están en `docs_output/fuentes/`; el procedimiento para regenerar los PDF se describe en TV-08.

## Datos académicos

| Concepto | Dato |
|---|---|
| Integrantes | Jaime Leonardo Ríos Magaña · Diego Saúl Muñoz Arciniega · Alexa Michel Torres García |
| Unidad de aprendizaje | Proyecto Modular |
| Profesor | Ramiro Lupercio Coronel |
| Centro universitario | Centro Universitario de Ciencias Exactas e Ingenierías (CUCEI), Universidad de Guadalajara |
| Ciclo escolar | 2026B |
| Cuentas de Git del repositorio | `Leonardosep13`, `Pawis`, `alemichh`, `yvess7` |
