import hmac
import logging
import os
from contextlib import asynccontextmanager
from typing import List, Optional

from fastapi import Form
from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.responses import JSONResponse
from pydantic import BaseModel, Field

from app.config import Settings
from app.services.classifier import KerasImageClassifier
from app.services.chatbot import TsubakiChatbot


settings = Settings.from_env()
classifier = KerasImageClassifier(settings)
chatbot = TsubakiChatbot()

logger = logging.getLogger("uvicorn.error")

# Clave compartida con el backend. Si no se define, la autenticación queda desactivada (sólo desarrollo).
API_KEY = os.getenv("MODELS_API_KEY", "")
PUBLIC_PATHS = {"/health"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    if not API_KEY:
        logger.warning("MODELS_API_KEY no definida: el servicio acepta peticiones sin autenticar.")
    try:
        classifier.load()
        logger.info("Modelo cargado exitosamente")
    except Exception as exc:
        logger.error("Error al cargar el modelo: %s", exc)
    yield


app = FastAPI(title=settings.api_title, version=settings.api_version, lifespan=lifespan)


@app.middleware("http")
async def require_api_key(request: Request, call_next):
    if API_KEY and request.url.path not in PUBLIC_PATHS:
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


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
