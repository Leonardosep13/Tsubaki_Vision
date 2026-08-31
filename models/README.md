# Derma Classifier API

API REST para clasificación de imágenes dermatolágicas usando FastAPI.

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

**Parámetros:**
- `file`: Archivo de imagen (JPG, PNG, etc.)

**Respuesta:**
```json
{
  "opinion": "El modelo sugiere Melanoma con confianza alta. Aunque las probabilidades apoyan esta clase, este resultado no reemplaza la evaluacion medica profesional. Se recomienda consulta dermatologica para confirmacion y plan de manejo."
}
```

Nota: para generar la opinion con Gemini necesitas configurar `GEMINI_API_KEY` o `GOOGLE_API_KEY`.

**Clases disponibles:**
- 0: Acne
- 1: CarcinomasEpidermicos
- 2: Lunar
- 3: Melanoma
- 4: Sarna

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

