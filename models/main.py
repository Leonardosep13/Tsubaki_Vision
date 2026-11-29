import hmac
import json
import logging
import os
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Optional

from fastapi import Form
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.config import Settings
from app.services.classifier import KerasImageClassifier
from app.services.chatbot import TsubakiChatbot
from app.services.analysis import AnalysisExplainer, SUPPORTED_TEMPLATES


settings = Settings.from_env()
classifier = KerasImageClassifier(settings)
chatbot = TsubakiChatbot()
analysis_explainer = AnalysisExplainer()

logger = logging.getLogger("uvicorn.error")

# Clave compartida con el backend. Obligatoria fuera de desarrollo (ENVIRONMENT=development).
API_KEY = os.getenv("MODELS_API_KEY", "")
PUBLIC_PATHS = {"/health"}


def _is_development_env() -> bool:
    return os.getenv("ENVIRONMENT", "").strip().lower() in {"development", "dev", "local"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not API_KEY:
        if _is_development_env():
            logger.warning("MODELS_API_KEY no definida: autenticación desactivada en modo desarrollo.")
        else:
            raise RuntimeError("MODELS_API_KEY es obligatoria fuera del entorno de desarrollo.")
    try:
        classifier.load()
        logger.info("Modelo cargado exitosamente")
    except Exception as exc:
        logger.error("Error al cargar el modelo: %s", exc)
    yield


app = FastAPI(title=settings.api_title, version=settings.api_version, lifespan=lifespan)


@app.middleware("http")
async def require_api_key(request: Request, call_next):
    if request.url.path not in PUBLIC_PATHS:
        if not API_KEY:
            if not _is_development_env():
                return JSONResponse(status_code=503, content={"detail": "MODELS_API_KEY no configurada"})
        else:
            provided = request.headers.get("X-API-Key", "")
            if not hmac.compare_digest(provided.encode(), API_KEY.encode()):
                return JSONResponse(status_code=401, content={"detail": "API key inválida"})
    return await call_next(request)


@app.get("/")
async def root():
    return {
        "message": settings.api_title,
        "version": settings.api_version,
        "model_path": settings.model_path,
    }


@app.get("/health")
async def health():
    body = {
        "status": "ok" if classifier.is_loaded else "unavailable",
        "model_loaded": classifier.is_loaded,
    }
    return JSONResponse(status_code=200 if classifier.is_loaded else 503, content=body)


@app.post("/predict")
async def predict(file: UploadFile = File(...), zone: str = Form(""), age: Optional[int] = Form(None), symptoms: str = Form(""), additionalInfo: str = Form("")):
    if not classifier.is_loaded:
        raise HTTPException(status_code=503, detail="Modelo no cargado")

    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="Archivo debe ser una imagen")

    try:
        contents = await file.read()
        return classifier.predict(contents, age=age, zone=zone, symptoms=symptoms, additionalInfo=additionalInfo, filename=file.filename)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error en prediccion: {exc}") from exc


# ── Chatbot ──────────────────────────────────────────────────────────────────

class ChatTurn(BaseModel):
    role: str = Field(..., pattern="^(user|model)$")
    text: str


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: List[ChatTurn] = Field(default_factory=list, max_length=50)
    user_role: str = Field(default="user", pattern="^(user|admin)$")


class ChatResponse(BaseModel):
    reply: str


@app.post("/chat", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """Genera una respuesta del asistente virtual de Tsubaki Vision."""
    try:
        history = [{"role": t.role, "text": t.text} for t in request.history]
        reply = chatbot.chat(
            message=request.message,
            history=history,
            user_role=request.user_role,
        )
        return ChatResponse(reply=reply)
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Error en el chatbot: {exc}") from exc


# ── Análisis (explicaciones con Gemini) ──────────────────────────────────────

# Tope del resumen que acepta el servicio (el backend ya lo valida y limita a 64 KB).
MAX_SUMMARY_BYTES = 64 * 1024


class AnalysisExplainRequest(BaseModel):
    summary: Dict[str, Any]


class AnalysisCompareRequest(BaseModel):
    comparison: Dict[str, Any]


class AnalysisExplainResponse(BaseModel):
    explanation: str
    model: str


@app.post("/analysis/explain", response_model=AnalysisExplainResponse)
async def analysis_explain(request: AnalysisExplainRequest):
    """Explica con Gemini los patrones de un resumen agregado (nunca recibe filas ni archivos)."""
    if request.summary.get("template") not in SUPPORTED_TEMPLATES:
        raise HTTPException(status_code=422, detail="Plantilla no soportada para explicar.")

    if len(json.dumps(request.summary, ensure_ascii=False).encode("utf-8")) > MAX_SUMMARY_BYTES:
        raise HTTPException(status_code=413, detail="El resumen supera el tamaño máximo permitido.")

    try:
        return AnalysisExplainResponse(**await analysis_explainer.explain(request.summary))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.error("Error al explicar el análisis: %s", exc)
        raise HTTPException(status_code=502, detail="No se pudo generar la explicación.") from exc


@app.post("/analysis/compare", response_model=AnalysisExplainResponse)
async def analysis_compare(request: AnalysisCompareRequest):
    """Explica con Gemini las discrepancias de una comparación ya calculada de dos análisis (solo agregados)."""
    if request.comparison.get("template") not in SUPPORTED_TEMPLATES:
        raise HTTPException(status_code=422, detail="Plantilla no soportada para comparar.")

    if len(json.dumps(request.comparison, ensure_ascii=False).encode("utf-8")) > MAX_SUMMARY_BYTES:
        raise HTTPException(status_code=413, detail="La comparación supera el tamaño máximo permitido.")

    try:
        return AnalysisExplainResponse(**await analysis_explainer.compare(request.comparison))
    except RuntimeError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    except Exception as exc:
        logger.error("Error al explicar la comparación: %s", exc)
        raise HTTPException(status_code=502, detail="No se pudo generar la explicación.") from exc


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
