import main


def test_health_returns_200_when_model_loaded(client):
    response = client.get("/health")
    assert response.status_code == 200
    body = response.json()
    assert body["status"] == "ok"
    assert body["model_loaded"] is True


def test_health_returns_503_when_model_not_loaded(client, monkeypatch):
    monkeypatch.setattr(main.classifier, "model", None)
    response = client.get("/health")
    assert response.status_code == 503
    assert response.json()["model_loaded"] is False


def test_predict_without_api_key_returns_401(client):
    response = client.post("/predict")
    assert response.status_code == 401
    assert response.json()["detail"] == "API key inválida"


def test_predict_with_api_key_but_no_file_returns_422(client):
    response = client.post("/predict", headers={"X-API-Key": "test-secret-key"})
    assert response.status_code == 422


def test_api_key_middleware_rejects_invalid_and_allows_valid_key(client):
    missing = client.get("/")
    assert missing.status_code == 401

    wrong = client.get("/", headers={"X-API-Key": "wrong-key"})
    assert wrong.status_code == 401

    valid = client.get("/", headers={"X-API-Key": "test-secret-key"})
    assert valid.status_code == 200
    assert "message" in valid.json()


def test_missing_api_key_fails_closed_outside_development(client, monkeypatch):
    monkeypatch.setattr(main, "API_KEY", "")
    monkeypatch.delenv("ENVIRONMENT", raising=False)

    response = client.get("/")
    assert response.status_code == 503
    assert response.json()["detail"] == "MODELS_API_KEY no configurada"


def test_missing_api_key_allowed_in_development(client, monkeypatch):
    monkeypatch.setattr(main, "API_KEY", "")
    monkeypatch.setenv("ENVIRONMENT", "development")

    response = client.get("/")
    assert response.status_code == 200


def test_lifespan_raises_when_api_key_missing_outside_development(monkeypatch):
    import pytest
    from fastapi.testclient import TestClient

    monkeypatch.setattr(main, "API_KEY", "")
    monkeypatch.delenv("ENVIRONMENT", raising=False)

    with pytest.raises(RuntimeError, match="MODELS_API_KEY"):
        with TestClient(main.app):
            pass
