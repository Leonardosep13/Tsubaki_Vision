## Introducción

Este documento describe cómo se construyó, entrenó y evaluó la red neuronal convolucional (CNN) que usa el servicio `models` de Tsubaki Vision. La información proviene del repositorio de entrenamiento **`Leonardosep13/CNN-BasedSkinDiseaseClassifier`** (rama `master`, commit `397ec8a`), revisado en modo de solo lectura:

- `main.py`: pipeline completo de datos, modelo, entrenamiento, calibración, evaluación y Grad-CAM.
- `calibration.py`: *temperature scaling*, ECE, umbrales por recall objetivo e intervalos bootstrap.
- `scripts/prepare_patient_split.py`: división por paciente (no se usó en la corrida documentada; ver la sección de datos).
- Resultados de la corrida del **2 de noviembre de 2026** (`outputs/`): `training_log_phase1.csv`, `training_log_phase2.csv`, `evaluation_results.json` y `model_metadata.json`.

Las gráficas de este documento se **regeneraron a partir de esos archivos CSV y JSON**, con los mismos datos que `training_history.png` y `confusion_matrices.png`, para conservar el estilo y la tipografía del paquete.

> El clasificador es una herramienta experimental de apoyo. Las métricas se obtuvieron sobre un conjunto de prueba de la misma procedencia que el de entrenamiento y **no constituyen una validación clínica**.

## Datos

### Composición del conjunto

| Clase | Entrenamiento | Validación | Prueba | Total |
|---|---|---|---|---|
| `Acne` | 711 | 143 | 146 | 1 000 |
| `CarcinomasEpidermicos` | 695 | 153 | 151 | 999 |
| `Lunar` | 706 | 143 | 150 | 999 |
| `Melanoma` | 686 | 159 | 155 | 1 000 |
| `Sarna` | 704 | 150 | 145 | 999 |
| **Total** | **3 502 (70,1 %)** | **748 (15,0 %)** | **747 (14,9 %)** | **4 997** |

Formatos: 4 724 `.jpg`, 234 `.jpeg` y 39 `.png`. El conjunto está prácticamente balanceado (unas 1 000 imágenes por clase); aun así, el entrenamiento aplica pesos por clase `w = n_total / (5 × n_clase)`.

### Procedencia observada

Según confirmó el equipo, **todas las imágenes del conjunto provienen del [ISIC Archive](https://www.isic-archive.com/)** (*International Skin Imaging Collaboration*). Que algunas imágenes no tengan el prefijo `ISIC_` (por ejemplo, nombres como `07Acne…` o `SC (n)_…`) no indica una fuente distinta: la nomenclatura varía dentro del conjunto. El repositorio de entrenamiento no registra identificadores del archivo, licencias, modalidad de captura ni identificadores de pacientes; esos detalles no se infieren aquí.

### Calidad y separación de los subconjuntos

Se calculó el SHA-256 de todos los archivos del conjunto para esta documentación:

| Verificación | Resultado |
|---|---|
| Archivos / contenidos distintos | 4 997 archivos, 4 919 contenidos distintos (78 copias exactas). |
| Contenidos repetidos entre subconjuntos | 36, **todos de `Acne`**: 18 entre prueba y entrenamiento, 16 entre entrenamiento y validación y 2 entre prueba y validación. |
| Imágenes de prueba de `Acne` con copia en otro subconjunto | 20 de 146 (13,7 %). |
| Archivos con sufijo `- Copy` | 43. |
| Misma imagen en dos clases distintas | Ninguna. |
| División por paciente | Los archivos no llevan el prefijo `paciente__` que genera `prepare_patient_split.py`, por lo que la corrida no usó esa división. No hay metadatos de paciente en el repositorio. |

Consecuencia: las métricas de prueba de `Acne` pueden estar ligeramente sobreestimadas, y no puede descartarse que imágenes de una misma persona estén en distintos subconjuntos.

## Preprocesamiento y aumento de datos

| Paso | Detalle | Función |
|---|---|---|
| Lectura | `tf.io.decode_image` a 3 canales (JPG, PNG, BMP; TIFF excluido). | `load_image_uint8` |
| Redimensionado | `tf.image.resize_with_pad` a 300 × 300 con *antialias*: conserva la proporción y rellena con negro. | `load_image_uint8` |
| Normalización | Ninguna manual; EfficientNetB3 incluye su propio preprocesamiento. | `build_model` |
| Aumento (solo entrenamiento) | Volteo horizontal y vertical, rotación ±180°, zoom ±15 %, traslación 5 %, brillo ±10 %, contraste ±5 % (relleno `nearest`). No se altera tono ni saturación, porque el color es un criterio diagnóstico. | `build_augmentation_layers` |
| Lotes | 32 imágenes, `shuffle` por época con semilla 42, `prefetch` automático. | `build_dataset` |

## Arquitectura

[[diagrama:13-01]]

| Elemento | Valor |
|---|---|
| Backbone | EfficientNetB3 con pesos de ImageNet, `include_top=False`. |
| Cabeza | GlobalAveragePooling2D (1 536) › BatchNormalization › Dropout 0.5 › Dense 5 softmax. |
| Precisión numérica | `mixed_float16` en todo el modelo; capa de salida en `float32`. |
| Salida | Probabilidades de 5 clases en el orden `Acne`, `CarcinomasEpidermicos`, `Lunar`, `Melanoma`, `Sarna` (el mismo orden de `CLASS_NAMES` en `models/app/config.py`). |

## Proceso de entrenamiento

[[diagrama:13-02]]

### Hiperparámetros

| Parámetro | Fase 1 (extracción de características) | Fase 2 (ajuste fino) |
|---|---|---|
| Capas entrenables | Solo la cabeza | Cabeza + bloques `block6d`, `block6e`, `block6f`, `block7` y `top_` |
| Optimizador y tasa inicial | Adam, 1e-3 | Adam, 1e-5 |
| Épocas máximas | 20 | 40 |
| Pérdida | Entropía cruzada categórica, *label smoothing* 0.05 | Igual |
| Pesos | Por clase en entrenamiento y en validación (`with_sample_weights`) | Igual |
| Callbacks | EarlyStopping (`val_loss`, paciencia 10, restaura mejores pesos), ReduceLROnPlateau (×0.2, paciencia 3, mín. 1e-7), ModelCheckpoint, TensorBoard, CSVLogger | Igual |
| Métricas | Exactitud, AUC multietiqueta, precisión y recall de `Melanoma` y `CarcinomasEpidermicos` | Igual |
| Semilla | 42 | 42 |

### Desarrollo de la corrida

| Fase | Épocas ejecutadas | Tasas de aprendizaje | Mejor `val_loss` | Exactitud de validación en ese punto |
|---|---|---|---|---|
| 1 | 20 (completó el máximo) | 1e-3 › 2e-4 (época 11) › 4e-5 (época 20) | 0.4146 (época 16) | 0.925 |
| 2 | 11 (detenida por *early stopping*) | 1e-5 › 2e-6 › 4e-7 › 1e-7 | 0.4508 (época 1 de la fase) | 0.924 |

El modelo final (`derma_classifier_best.keras`) se guarda al terminar la fase 2 con los mejores pesos de esa fase. Su pérdida de validación (0.4508) es mayor que la mejor de la fase 1 (0.4146); con exactitud de validación casi igual, el ajuste fino no aportó una mejora medible en esta corrida.

[[diagrama:13-03]]

[[diagrama:13-04]]

[[diagrama:13-05]]

[[diagrama:13-06]]

## Calibración y umbrales clínicos

Después del entrenamiento, y **solo con el conjunto de validación**:

1. **Temperature scaling**: se busca en la rejilla 0.5–3.0 la temperatura `T` que minimiza la log-verosimilitud negativa. Resultado: **T = 0.7** (al ser menor que 1, vuelve más marcadas las probabilidades, comprimidas por el *label smoothing* y los pesos de clase).
2. **Umbrales de alto riesgo**: para `Melanoma` y `CarcinomasEpidermicos` se elige el umbral **más alto** que todavía alcanza el recall objetivo en validación. En esta corrida el objetivo fue **0.70** (`target_recall` en `model_metadata.json`). Las demás clases usan 0.5.

| Clase | Umbral derivado | Recall en prueba (IC 95 %) | Precisión en prueba (IC 95 %) | Positivos en prueba |
|---|---|---|---|---|
| `Melanoma` | 0.921 | 0.781 (0.715–0.844) | 1.000 (1.000–1.000) | 155 |
| `CarcinomasEpidermicos` | 0.820 | 0.722 (0.656–0.792) | 0.916 (0.862–0.962) | 151 |

Los intervalos se obtuvieron por *bootstrap* con 1 000 remuestreos. Con un recall objetivo de 0.70, el procedimiento produce umbrales altos, por lo que el recall de la alerta (78 % y 72 %) es **menor** que el recall por `argmax` (93,5 % y 88,7 %). El código actual define `TARGET_RECALL = 0.95`, que daría umbrales más bajos y mayor sensibilidad, pero esa configuración no se ha ejecutado (ver la sección de inconsistencias).

## Resultados en el conjunto de prueba

Evaluación única sobre 747 imágenes, con la clase de mayor probabilidad (`argmax`). La temperatura no cambia la clase elegida, así que estos resultados corresponden al comportamiento de la inferencia de Tsubaki Vision.

### Métricas por clase

| Clase | Precisión | Recall | F1 | AUC-ROC | Imágenes |
|---|---|---|---|---|---|
| `Acne` | 0.993 | 0.966 | 0.979 | 0.999 | 146 |
| `CarcinomasEpidermicos` | 0.887 | 0.887 | 0.887 | 0.979 | 151 |
| `Lunar` | 0.807 | 0.893 | 0.848 | 0.970 | 150 |
| `Melanoma` | 0.980 | 0.935 | 0.957 | 0.997 | 155 |
| `Sarna` | 0.964 | 0.931 | 0.947 | 0.999 | 145 |
| **Promedio macro** | **0.926** | **0.923** | **0.924** | **0.989** | 747 |

**Exactitud global: 0.922** (689 de 747 aciertos).

### Matriz de confusión

Filas: clase real · columnas: clase predicha. Entre paréntesis, el porcentaje de la fila.

<table class="cm">
<thead><tr><th>Real \ Predicha</th><th>Acne</th><th>Carcinomas</th><th>Lunar</th><th>Melanoma</th><th>Sarna</th><th>Total</th></tr></thead>
<tbody>
<tr><th>Acne</th><td class="d">141 (96,6 %)</td><td>0</td><td>4 (2,7 %)</td><td>0</td><td>1 (0,7 %)</td><td>146</td></tr>
<tr><th>Carcinomas</th><td>0</td><td class="d">134 (88,7 %)</td><td class="e">13 (8,6 %)</td><td>1 (0,7 %)</td><td>3 (2,0 %)</td><td>151</td></tr>
<tr><th>Lunar</th><td>1 (0,7 %)</td><td class="e">12 (8,0 %)</td><td class="d">134 (89,3 %)</td><td>2 (1,3 %)</td><td>1 (0,7 %)</td><td>150</td></tr>
<tr><th>Melanoma</th><td>0</td><td>4 (2,6 %)</td><td class="e">6 (3,9 %)</td><td class="d">145 (93,5 %)</td><td>0</td><td>155</td></tr>
<tr><th>Sarna</th><td>0</td><td>1 (0,7 %)</td><td class="e">9 (6,2 %)</td><td>0</td><td class="d">135 (93,1 %)</td><td>145</td></tr>
</tbody>
</table>

<p class="muted small">Celdas en azul: aciertos. Celdas en gris: confusiones más frecuentes.</p>

### Interpretación

- **Confusión principal: `Lunar` y `CarcinomasEpidermicos`** (13 + 12 casos). Ambas clases provienen en su mayoría del archivo ISIC, con apariencia similar.
- **`Lunar` absorbe errores de las demás clases**: recibe 32 predicciones incorrectas, de ahí su precisión más baja (0.807).
- **Error clínicamente más relevante:** 10 melanomas (6,5 %) se clasificaron como otra clase, 6 de ellos como `Lunar` (lesión benigna).
- `Acne` y `Sarna` se separan casi perfectamente (AUC de 0.998 o más). Como todas las imágenes provienen del mismo archivo, no se atribuye este resultado a una fuente distinta por clase. Aún podrían influir diferencias en la modalidad o el estilo de captura dentro de ISIC; el repositorio no permite confirmarlo. Conviene verificarlo con análisis por modalidad y evaluación externa.

## Integración con Tsubaki Vision

[[diagrama:13-07]]

| Aspecto | Entrenamiento | Inferencia en `models/app/services/classifier.py` | Efecto |
|---|---|---|---|
| Redimensionado | `resize_with_pad` (conserva proporción) con *antialias* | `PIL.Image.resize((300, 300))` (estira la imagen) | El frontend recorta en 4:3 (`aspect={4 / 3}` en `dashboard-page.tsx`), así que la lesión llega comprimida horizontalmente un 25 % respecto a lo que vio el modelo. |
| Calibración | Temperatura T = 0.7 | No se aplica | `confidence` (guardada en `Predictions.Confidence` y usada en la plantilla `quality`) es la probabilidad sin calibrar. |
| Umbrales de alto riesgo | 0.921 (Melanoma) y 0.820 (Carcinomas) | No se aplican; se usa `argmax` | Las métricas de "punto de operación" no describen la producción; sí las de `argmax`. |
| Decisión final | Clase de la CNN | Gemini emite la opinión final con la imagen y las probabilidades de la CNN | `SkinDisease` puede diferir de `PredictedClass`; la plantilla `quality` mide esa concordancia. |
| Archivo del modelo | Corrida del 2 nov 2026 (SHA-256 `bd7a6506…`, 147 664 635 bytes) | Copia local en `models/model/` del 20 sep 2026 (SHA-256 `e34157d4…`) | Son archivos distintos: las métricas de este documento corresponden a la nueva corrida. |

### Recomendaciones

1. Replicar en `classifier.py` el mismo redimensionado (`resize_with_pad` con *antialias*) o recortar 1:1 en el frontend.
2. Leer `model_metadata.json` junto al modelo y aplicar la temperatura; decidir si se usan las alertas por umbral y con qué recall objetivo.
3. Volver a entrenar con `TARGET_RECALL` definido conscientemente y registrar la versión del modelo desplegado (hash o fecha).
4. Eliminar los duplicados de `Acne`, reconstruir la división por paciente y validar con imágenes externas tomadas con teléfono, el caso de uso real de la aplicación.

## Reproducibilidad

| Elemento | Valor |
|---|---|
| Repositorio | `Leonardosep13/CNN-BasedSkinDiseaseClassifier`, rama `master`, commit `397ec8a` (2 nov 2026, 19:17). La corrida documentada terminó a las 19:08 del mismo día. |
| Dependencias | `tensorflow` 2.21.0, `keras` 3.14.1, `scikit-learn` 1.9.0, `numpy` 2.4.6, `scipy` 1.17.1, `matplotlib` 3.10.9, entre otras fijadas en `requirements.txt`. |
| Hardware recomendado | GPU NVIDIA con CUDA 12 (el README sugiere una RTX 4070 de 12 GB). No se registra el equipo usado en la corrida. |
| Ejecución | `python main.py` con el conjunto en `dataset/train`, `dataset/val` y `dataset/test`. |
| Salidas | `derma_classifier_best.keras`, `best_model_phase1.keras`, `best_model_phase2.keras`, `model_metadata.json`, `evaluation_results.json`, `training_log_phase*.csv`, `training_history.png`, `confusion_matrices.png`, `roc_curves.png`, registros de TensorBoard y un ejemplo de Grad-CAM. |
| Determinismo | `keras.utils.set_random_seed(42)`; en GPU no hay reproducibilidad bit a bit sin `enable_op_determinism()`. |

## Inconsistencias del repositorio de entrenamiento

| # | Hallazgo | Evidencia |
|---|---|---|
| M-01 | `TARGET_RECALL = 0.95` en `main.py`, pero la corrida registró `target_recall: 0.7`, y el README también indica 0.70. El commit `397ec8a` es posterior a la corrida. | `main.py`, `model_metadata.json`, `README.md` |
| M-02 | El README describe la división por paciente como paso previo, pero el conjunto usado no proviene de ese script y contiene 36 imágenes idénticas entre subconjuntos. | `dataset/`, `scripts/prepare_patient_split.py` |
| M-03 | El README indica clonar y cambiar a la rama `EfficientNet`; el código revisado está en `master`. | `README.md` |
| M-04 | La ECE antes y después de calibrar se imprime en consola, pero no se guarda en `evaluation_results.json` ni en `model_metadata.json`. | `main.py` (paso 9) |
