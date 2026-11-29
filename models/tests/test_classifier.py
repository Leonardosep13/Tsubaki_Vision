from unittest.mock import MagicMock

import pytest

from app.config import DEFAULT_CLASS_NAMES, Settings
from app.services.classifier import (
    KerasImageClassifier,
    OUT_OF_SCOPE_LABEL,
    _canonical_skin_disease,
    _normalize_opinion,
    _parse_percent_danger_level,
)


def test_canonical_skin_disease_normalizes_accents_and_case():
    assert _canonical_skin_disease("acné", DEFAULT_CLASS_NAMES) == "Acne"
    assert _canonical_skin_disease("carcinomas epidermicos", DEFAULT_CLASS_NAMES) == "CarcinomasEpidermicos"
    assert _canonical_skin_disease("MELANOMA", DEFAULT_CLASS_NAMES) == "Melanoma"
    assert _canonical_skin_disease("enfermedad desconocida", DEFAULT_CLASS_NAMES) == OUT_OF_SCOPE_LABEL


def test_parse_percent_danger_level_handles_formats_and_invalid_values():
    assert _parse_percent_danger_level(0.75) == 0.75
    assert _parse_percent_danger_level("85%") == 0.85
    assert _parse_percent_danger_level(50) == 0.5
    assert _parse_percent_danger_level(None) == 0.0
    assert _parse_percent_danger_level("invalid") == 0.0
    assert _parse_percent_danger_level(-0.2) == 0.0


def test_normalize_opinion_returns_expected_schema():
    normalized = _normalize_opinion(
        {"skindisease": "lunar", "aifeedback": "  Revisar con especialista. ", "percentdangerlevel": "25%"},
        allowed_classes=DEFAULT_CLASS_NAMES,
    )
    assert normalized == {
        "SkinDisease": "Lunar",
        "AiFeedback": "Revisar con especialista.",
        "PercentDangerLevel": 0.25,
    }


def test_classifier_rejects_invalid_image_bytes_and_extension():
    settings = Settings.from_env()
    classifier = KerasImageClassifier(settings)
    classifier.model = MagicMock()

    with pytest.raises(ValueError, match="Extension no soportada"):
        classifier.predict(b"not-an-image", age=30, zone="rostro", symptoms="", additionalInfo="", filename="doc.pdf")

    with pytest.raises(Exception):
        classifier.predict(b"corrupted-image-bytes", age=30, zone="rostro", symptoms="", additionalInfo="", filename="photo.jpg")
