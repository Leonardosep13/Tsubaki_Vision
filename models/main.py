import os
from typing import Optional

from fastapi import Form
from fastapi import FastAPI, File, HTTPException, UploadFile

from app.config import Settings
from app.services.classifier import KerasImageClassifier


settings = Settings.from_env()
classifier = KerasImageClassifier(settings)

app = FastAPI(title=settings.api_title, version=settings.api_version)


@app.on_event("startup")
async def load_model():
    try:
        classifier.load()
        print("Modelo cargado exitosamente")
    except Exception as exc:
        print(f"Error al cargar el modelo: {exc}")

@app.get("/")
async def root():
    return {
        "message": settings.api_title,
        "version": settings.api_version,
        "model_path": settings.model_path,
    }


@app.get("/health")
async def health():
    return {
        "status": "ok",
        "model_loaded": classifier.is_loaded,
        "model_path": settings.model_path,
    }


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

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)
