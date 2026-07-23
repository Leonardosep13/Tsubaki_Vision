from __future__ import annotations
import os
import io
from google import genai
from google.genai import types
from pathlib import Path

import numpy as np
import tensorflow as tf
from PIL import Image

from app.config import Settings


ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".tiff", ".tif"}
GEMINI_MODEL = "gemini-2.5-flash"


def load_api_key() -> str | None:
    # Prefer environment variables, then fallback to a local .env file.
    api_key = os.getenv("GEMINI_API_KEY") or os.getenv("GOOGLE_API_KEY")
    if api_key:
        return api_key

    if not os.path.exists(".env"):
        return None

    with open(".env", "r", encoding="utf-8") as f:
        for raw_line in f:
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, value = line.split("=", 1)
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key in {"GEMINI_API_KEY", "GOOGLE_API_KEY"} and value:
                return value

    return None


class KerasImageClassifier:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.model = None

    @property
    def is_loaded(self) -> bool:
        return self.model is not None

    def load(self) -> None:
        self.model = tf.keras.models.load_model(self.settings.model_path)

    def _validate_filename(self, filename: str | None) -> None:
        if not filename:
            return

        suffix = Path(filename).suffix.lower()
        if suffix and suffix not in ALLOWED_EXTENSIONS:
            allowed = ", ".join(sorted(ALLOWED_EXTENSIONS))
            raise ValueError(f"Extension no soportada: {suffix}. Usa: {allowed}")

    def _preprocess(self, image_bytes: bytes) -> np.ndarray:
        image = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        image = image.resize((self.settings.image_width, self.settings.image_height))

        array = np.array(image, dtype=np.float32)
        if self.settings.normalize_input:
            array = array / 255.0

        return np.expand_dims(array, axis=0)

    def _infer_mime_type(self, image_bytes: bytes) -> str:
        try:
            with Image.open(io.BytesIO(image_bytes)) as image:
                image_format = (image.format or "").upper()
        except Exception:
            return "image/jpeg"

        format_to_mime = {
            "JPEG": "image/jpeg",
            "JPG": "image/jpeg",
            "PNG": "image/png",
            "BMP": "image/bmp",
            "TIFF": "image/tiff",
            "TIF": "image/tiff",
            "WEBP": "image/webp",
            "GIF": "image/gif",
        }
        return format_to_mime.get(image_format, "image/jpeg")

    def predict(self, image_bytes: bytes, filename: str | None = None) -> dict:
        if not self.is_loaded:
            raise RuntimeError("Modelo no cargado")

        model = self.model
        if model is None:
            raise RuntimeError("Modelo no cargado")

        self._validate_filename(filename)
        batch = self._preprocess(image_bytes)

        raw_predictions = model.predict(batch, verbose=0)
        scores = raw_predictions[0]

        class_idx = int(np.argmax(scores))
        probabilities = {
            self.settings.class_names[idx] if idx < len(self.settings.class_names) else f"class_{idx}": round(float(prob), 4)
            for idx, prob in enumerate(scores)
        }

        predicted_class = (
            self.settings.class_names[class_idx]
            if class_idx < len(self.settings.class_names)
            else f"class_{class_idx}"
        )

        confidence = round(float(scores[class_idx]), 4)
        opinion = self.feedback_by_gemini(
            image_bytes=image_bytes,
            probabilities=probabilities,
            predicted_class=predicted_class,
            confidence=confidence,
        )

        return {"opinion": opinion}

    def feedback_by_gemini(
        self,
        image_bytes: bytes,
        probabilities: dict[str, float],
        predicted_class: str,
        confidence: float,
    ) -> str:
        api_key = load_api_key()
        if not api_key:
            raise RuntimeError("No se encontró la clave de API para Gemini o Google")

        client = genai.Client(api_key=api_key)

        prompt = (
            "Eres un asistente medico de apoyo (no diagnostico final). "
            "Analiza la imagen, la clase predicha y las probabilidades del clasificador dermatologico. Especifica si estas de acuerdo o no con la prediccion y justifica tu respuesta. "
            "Responde en español"
            "Incluye: nivel de confianza (alto/medio/bajo), dale las recomendaciones al especialista sobre la prediccion y si es necesario realizar pruebas adicionales. "
            "Aclara que no sustituye evaluacion profesional. Finalmente deberas responder en formato json con los siguientes campos: opinion, nivel_confianza, recomendaciones\n\n"
            f"Clase predicha: {predicted_class}\n"
            f"Confianza de clase predicha: {confidence}\n"
            f"Probabilidades por clase: {probabilities}"
        )

        mime_type = self._infer_mime_type(image_bytes)
        image_part = types.Part.from_bytes(data=image_bytes, mime_type=mime_type)

        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=[prompt, image_part],
        )

        if not response.text:
            raise RuntimeError("Gemini no devolvio texto en la respuesta")

        return response.text.strip()