from __future__ import annotations
import json
import os
import io
import unicodedata
from typing import Any
from google import genai
from google.genai import types
from pathlib import Path

import numpy as np
import tensorflow as tf
from PIL import Image

from app.config import Settings


ALLOWED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".bmp", ".tiff", ".tif"}
GEMINI_MODEL = "gemini-3.6-flash"


def _parse_percent_danger_level(raw_value: Any) -> float:
    """Normaliza PercentDangerLevel a un float en el rango [0, 1].

    Acepta números (0-1 o 0-100), strings con '%', notación científica,
    o valores ausentes/invalidos (retorna 0.0 en ese caso).
    """
    if raw_value is None:
        return 0.0

    if isinstance(raw_value, bool):
        return 0.0

    if isinstance(raw_value, (int, float)):
        value = float(raw_value)
    else:
        text = str(raw_value).strip()
        if not text:
            return 0.0

        has_percent_sign = text.endswith("%")
        text = text.rstrip("%").strip()

        try:
            value = float(text)
        except ValueError:
            return 0.0

        if has_percent_sign:
            value /= 100.0

    if value != value or value in (float("inf"), float("-inf")):  # NaN/inf check
        return 0.0

    if value < 0.0:
        return 0.0

    if value > 1.0 and value <= 100.0:
        value /= 100.0

    if value > 1.0:
        return 1.0

    return round(value, 4)


OUT_OF_SCOPE_LABEL = "FueraDeAlcance"


def _canonical_label(value: str) -> str:
    """Minúsculas, sin acentos ni separadores, para comparar nombres de clase."""
    decomposed = unicodedata.normalize("NFD", value)
    stripped = "".join(ch for ch in decomposed if not unicodedata.combining(ch))
    return "".join(ch for ch in stripped.lower() if ch.isalnum())


def _canonical_skin_disease(value: Any, allowed_classes: list[str]) -> str:
    """Devuelve el nombre exacto de una clase conocida o FueraDeAlcance.

    La opinión de Gemini es texto libre; para que los datos sean agrupables se
    restringe al conjunto cerrado de clases del clasificador.
    """
    candidate = _canonical_label(str(value)) if value else ""
    for class_name in allowed_classes:
        if candidate == _canonical_label(class_name):
            return class_name
    return OUT_OF_SCOPE_LABEL


def _normalize_opinion(
    raw: dict[str, Any],
    allowed_classes: list[str],
    fallback_skin_disease: str = "",
) -> dict[str, Any]:
    """Garantiza que el dict de opinion tenga exactamente las claves y tipos
    que espera el backend .NET: SkinDisease (str), AiFeedback (str),
    PercentDangerLevel (float entre 0 y 1).
    """
    lower_keyed = {str(key).lower(): value for key, value in raw.items()}

    skin_disease = lower_keyed.get("skindisease")
    ai_feedback = lower_keyed.get("aifeedback")
    percent_danger_level = lower_keyed.get("percentdangerlevel")

    return {
        "SkinDisease": _canonical_skin_disease(skin_disease or fallback_skin_disease, allowed_classes),
        "AiFeedback": str(ai_feedback).strip() if ai_feedback else "",
        "PercentDangerLevel": _parse_percent_danger_level(percent_danger_level),
    }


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
        self._genai_client = None

    @property
    def is_loaded(self) -> bool:
        return self.model is not None

    def load(self) -> None:
        self.model = tf.keras.models.load_model(self.settings.model_path)

    def _get_genai_client(self):
        if self._genai_client is None:
            api_key = load_api_key()
            if not api_key:
                raise RuntimeError(
                    "No se encontró la clave de API para Gemini o Google"
                )
            self._genai_client = genai.Client(api_key=api_key)
        return self._genai_client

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

    def predict(self, image_bytes: bytes, age:int, zone: str, symptoms:str, additionalInfo: str,  filename: str | None = None) -> dict:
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
            age=age,
            zone=zone,
            symptoms=symptoms,
            additionalInfo=additionalInfo
        )

        return {
            "opinion": opinion,
            "predictedClass": predicted_class,
            "confidence": confidence,
        }

    def feedback_by_gemini(
        self,
        image_bytes: bytes,
        probabilities: dict[str, float],
        predicted_class: str,
        confidence: float,
        age: int,
        zone: str,
        symptoms: str,
        additionalInfo: str,
    ) -> dict[str, Any]:

        client = self._get_genai_client()

        prompt = (
            "Eres un asistente médico de apoyo (tu opinión no es una evaluación médica definitiva). "
            "Analiza la imagen, la clase predicha y las probabilidades "
            "del clasificador dermatológico. "
            "Tu opinión tiene más peso que la del clasificador, aunque debes "
            "considerar la predicción y las probabilidades. "

            "Dependiendo de si estás de acuerdo o no con el clasificador, "
            "darás una opinión final y recomendaciones al paciente. No menciones al clasificador directamente."

            "Responde en español. "

            "Dale recomendaciones al paciente sobre la predicción y sobre "
            "si es necesario realizar pruebas adicionales. "

            "Aclara que esta predicción no es una evaluación médica definitiva y que el paciente debe "
            "acudir a un especialista para una evaluación profesional. "

            "Tus fuentes de información adicional a los datos ingresados "
            "por el usuario son: Mayo Clinic, MedlinePlus, WebMD, "
            "American Academy of Dermatology, DermNet NZ, "
            "National Eczema Association, Skin Cancer Foundation, "
            "American Cancer Society, Healthline y Cleveland Clinic. "

            "Cualquier otra fuente de información no certificada, externa "
            "o pseudocientífica no será considerada. "

            "No inventes información ni hagas recomendaciones que no estén "
            "respaldadas por fuentes confiables. "

            "Las unicas clases que se podran clasificar son: "
            "Acne, "
            "CarcinomasEpidermicos, "
            "Lunar, "
            "Melanoma, "
            "Sarna. "
            "Si la condición del paciente pudiera ser diferente a las clases mencionadas omite la clasificación, di que esta fuera de tu alcance y enfócate en dar recomendaciones generales."
            "A veces el modelo CNN puede predecir una imagen totalmente fuera de contexto. Si esto ocurre, omite la clasificación y enfócate en dar recomendaciones generales."

            "Responde únicamente con un objeto JSON válido que contenga "
            "los siguientes campos: SkinDisease, AiFeedback y "
            "PercentDangerLevel. "
            "SkinDisease debe ser exactamente uno de estos valores: "
            f"{', '.join(self.settings.class_names)} o {OUT_OF_SCOPE_LABEL} "
            "(este último cuando omitas la clasificación). "

            "No utilices bloques Markdown. "
            "No incluyas ```json ni ```.\n\n"

            f"Clase predicha: {predicted_class}\n"
            f"Confianza de clase predicha: {confidence}\n"
            f"Probabilidades por clase: {probabilities}\n"
            f"Zona del cuerpo: {zone}\n"
            f"Edad del paciente: {age}\n"
            f"Síntomas del paciente: {symptoms}\n"
            f"Información adicional: {additionalInfo}\n"
        )

        mime_type = self._infer_mime_type(image_bytes)

        image_part = types.Part.from_bytes(
            data=image_bytes,
            mime_type=mime_type
        )

        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=[prompt, image_part],
            config=types.GenerateContentConfig(
                response_mime_type="application/json"
            ),
        )

        if not response.text:
            raise RuntimeError(
                "Gemini no devolvió texto en la respuesta"
            )

        try:
            raw_opinion = json.loads(response.text)

        except json.JSONDecodeError as exc:
            raise RuntimeError(
                f"Gemini devolvió un JSON inválido: {response.text}"
            ) from exc

        return _normalize_opinion(
            raw_opinion,
            allowed_classes=self.settings.class_names,
            fallback_skin_disease=predicted_class,
        )