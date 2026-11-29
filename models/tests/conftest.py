import sys
from pathlib import Path
from unittest.mock import MagicMock

import pytest

# Asegurar que el directorio models/ este en sys.path al ejecutar pytest.
MODELS_ROOT = Path(__file__).resolve().parent.parent
if str(MODELS_ROOT) not in sys.path:
    sys.path.insert(0, str(MODELS_ROOT))

# Evitar requerir TensorFlow completo en entorno de pruebas unitarias.
if "tensorflow" not in sys.modules:
    sys.modules["tensorflow"] = MagicMock()

from fastapi.testclient import TestClient  # noqa: E402
import main  # noqa: E402


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setattr(main, "API_KEY", "test-secret-key")
    monkeypatch.setattr(main.classifier, "model", MagicMock())
    return TestClient(main.app)
