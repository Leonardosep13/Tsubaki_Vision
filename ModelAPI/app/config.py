import os
from dataclasses import dataclass


DEFAULT_CLASS_NAMES = [
    "Acne",
    "CarcinomasEpidermicos",
    "Lunar",
    "Melanoma",
    "Sarna",
]


def _parse_bool(value: str, default: bool = False) -> bool:
    if value is None:
        return default
    return value.strip().lower() in {"1", "true", "yes", "on"}


@dataclass(frozen=True)
class Settings:
    model_path: str
    image_width: int
    image_height: int
    normalize_input: bool
    class_names: list[str]
    api_title: str
    api_version: str

    @classmethod
    def from_env(cls) -> "Settings":
        class_names_env = os.getenv("CLASS_NAMES", "")
        class_names = [item.strip() for item in class_names_env.split(",") if item.strip()]

        return cls(
            model_path=os.getenv("MODEL_PATH", "model/derma_classifier_best.keras"),
            image_width=int(os.getenv("IMAGE_WIDTH", "300")),
            image_height=int(os.getenv("IMAGE_HEIGHT", "300")),
            normalize_input=_parse_bool(os.getenv("NORMALIZE_INPUT"), default=False),
            class_names=class_names or DEFAULT_CLASS_NAMES,
            api_title=os.getenv("API_TITLE", "Derma Classifier API"),
            api_version=os.getenv("API_VERSION", "1.0.0"),
        )
