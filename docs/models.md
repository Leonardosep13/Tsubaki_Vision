# Derma Classifier API

API REST para clasificación de imágenes dermatolágicas usando FastAPI.

## Objetivo

Servicio de inferencia **sin estado**: recibe una imagen (+ datos clínicos
opcionales) y devuelve una predicción del clasificador (EfficientNetB3) junto
con una opinión en lenguaje natural generada con Gemini. No conoce usuarios,
no persiste nada y no debe ser llamado directamente por el `frontend`
([backend](backend.md) es el único consumidor esperado).

## Instalación

```bash
pip install -r requirements.txt
```

## Ejecutar la API

```bash
python main.py
```

O con uvicorn directamente:

```bash
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

### Con soporte de GPU (NVIDIA/CUDA)

`tensorflow[and-cuda]` instala las librerías CUDA/cuDNN vía pip, pero TensorFlow
no las encuentra si no están en `LD_LIBRARY_PATH`. Usa `run.sh`, que calcula esa
variable automáticamente antes de levantar uvicorn:

```bash
./run.sh
```

Sin esto, TensorFlow cae a CPU en silencio (verás "Cannot dlopen some GPU
libraries" / "Skipping registering GPU devices" en los logs).

## Docker

Construir la imagen desde la carpeta `Models`:

```bash
docker build -t derma-classifier -f dockerfile .
```

Ejecutar el contenedor usando variables del archivo `.env` solo en runtime:

```bash
docker run --rm -p 8000:8000 --env-file .env derma-classifier
```

Nota: `.env` no se copia a la imagen (está ignorado por `.dockerignore`).

## Estructura del Proyecto

```text
.
├── app/
│   ├── config.py                 # Configuracion por variables de entorno
│   └── services/
│       └── classifier.py         # Carga de modelo, preproceso y prediccion
├── model/
├── main.py                       # Endpoints FastAPI (capa delgada)
└── requirements.txt
```

## Cambiar de Modelo Sin Reescribir la API

Configura estas variables de entorno antes de iniciar el servicio:

```bash
export MODEL_PATH="model/tu_nuevo_modelo.keras"
export IMAGE_WIDTH="300"
export IMAGE_HEIGHT="300"
export NORMALIZE_INPUT="false"
export CLASS_NAMES="Acne,CarcinomasEpidermicos,Lunar,Melanoma,Sarna"
```

Con eso, no necesitas tocar los endpoints en `main.py`.

## Endpoints

### GET /
Información básica de la API.

### GET /health
Verifica el estado de la API y si el modelo está cargado.

Respuesta:
```json
{
  "status": "ok",
  "model_loaded": true
}
```

### POST /predict
Clasifica una imagen dermatolágica.

**Parámetros (multipart):** `file` (JPG, PNG, etc.), `zone`, `age`, `symptoms`, `additionalInfo`.

**Respuesta:**
```json
{
  "opinion": {
    "SkinDisease": "Melanoma",
    "AiFeedback": "Texto con la opinión y recomendaciones...",
    "PercentDangerLevel": 0.82
  },
  "predictedClass": "Melanoma",
  "confidence": 0.9132
}
```

- `opinion.SkinDisease` es siempre una de las clases del clasificador o `FueraDeAlcance`
  (cuando Gemini omite la clasificación). El prompt se lo exige a Gemini y además el código lo **normaliza**
  (`_canonical_skin_disease` en `classifier.py`: ignora acentos y mayúsculas; cualquier otro valor pasa a
  `FueraDeAlcance`), de modo que los datos guardados por el backend sean agrupables para análisis.
- `predictedClass` y `confidence` son la salida de la CNN, independiente de la opinión de Gemini. El backend los
  guarda como `PredictedClass` y `Confidence` (ver [análisis de datos](analisis-de-datos.md)).
- Los textos de la respuesta no deben presentarse como un resultado clínico definitivo: el prompt pide aclarar que
  es una predicción y que el paciente debe acudir a un especialista.

Nota: para generar la opinion con Gemini necesitas configurar `GEMINI_API_KEY` o `GOOGLE_API_KEY`.

**Clases disponibles:**
- 0: Acne
- 1: CarcinomasEpidermicos
- 2: Lunar
- 3: Melanoma
- 4: Sarna

Valor adicional solo en `opinion.SkinDisease`: `FueraDeAlcance` (no es una clase del modelo; indica que la
condición queda fuera del alcance del clasificador o que la imagen no corresponde).

## Ejemplo de uso

```bash
# Con curl
curl -X POST -F "file=@imagen.jpg" http://localhost:8000/predict

# Con Python
import requests

with open("imagen.jpg", "rb") as img:
    files = {"file": img}
    response = requests.post("http://localhost:8000/predict", files=files)
    result = response.json()

print(f"Opinion: {result['opinion']}")
```

## Interfaz Web

Una vez ejecutando, accede a:
- API docs (Swagger): http://localhost:8000/docs
- ReDoc: http://localhost:8000/redoc

## Requisitos de Entrada

- **Tamaño**: 300×300 píxeles (se redimensiona automáticamente si es diferente)
- **Canales**: 3 canales RGB (color)
- **Extensiones**: .jpg, .jpeg, .png, .bmp, .tiff, .tif
- **Valores**: Rango 0-255 (píxeles estándar)
- **Normalización**: EfficientNetB3 aplica su propia normalización

## Notas

- El modelo se basa en EfficientNetB3
- Ajusta la ruta del modelo si es necesario: `model/derma_classifier_best.keras`

## Arquitectura y convenciones

- **`main.py`** es una capa delgada: solo define endpoints FastAPI, valida el
  request (content-type, campos `Form`) y llama a `app/services/classifier.py`.
  No debe contener lógica de preprocesamiento de imagen ni de carga del modelo.
- **`app/services/classifier.py`** concentra toda la lógica de carga del
  modelo, preprocesamiento y predicción (`KerasImageClassifier`).
- **`app/config.py`** centraliza la configuración vía variables de entorno
  (`Settings.from_env()`). No leer `os.environ` directamente desde otros
  módulos: agregar el campo a `Settings` primero.
- Cambiar de modelo (`.keras`) o de tamaño de imagen/clases se hace solo vía
  variables de entorno (`MODEL_PATH`, `IMAGE_WIDTH`, `CLASS_NAMES`, etc.), sin
  tocar `main.py` ni `classifier.py`.
- El GPU se activa vía `LD_LIBRARY_PATH` calculado antes de arrancar el
  proceso (`run.sh` en local, `docker-entrypoint.sh` en Docker) — no se puede
  fijar desde dentro del proceso Python ya iniciado.

## Prohibido

- ❌ Que este servicio dependa de una base de datos, sesiones de usuario o
  cualquier estado entre requests — debe seguir siendo stateless.
- ❌ Mover lógica de preprocesamiento/predicción a `main.py`; vive en
  `app/services/`.
- ❌ Hardcodear rutas de modelo, dimensiones de imagen o nombres de clase en
  el código; siempre a través de `app/config.py` / variables de entorno.
- ❌ Commitear el archivo `.keras` del modelo o el `.env` con
  `GEMINI_API_KEY`/`GOOGLE_API_KEY`.
- ❌ Setear `LD_LIBRARY_PATH` desde dentro del proceso Python en ejecución
  (no funciona); debe fijarse antes de iniciar el proceso.


