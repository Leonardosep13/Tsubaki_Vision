from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from google import genai
from google.genai import types

from app.services.classifier import load_api_key

GEMINI_MODEL = "gemini-3.6-flash"

# Rutas candidatas al manual de usuario (dentro del contenedor models/ o en el repo raíz).
_CANDIDATE_PATHS = [
    Path(__file__).parent.parent.parent / "docs" / "user-manual.md",
    Path(__file__).parent.parent.parent.parent / "docs" / "user-manual.md",
    Path("/app/docs/user-manual.md"),
]


def _load_manual() -> str:
    """Carga el manual de usuario desde el archivo .md.

    Si el archivo no existe (p.ej. en entornos aislados),
    devuelve un resumen embebido de respaldo.
    """
    for path in _CANDIDATE_PATHS:
        if path.exists():
            return path.read_text(encoding="utf-8")

    # Respaldo en caso de que el archivo no esté disponible en el contenedor.
    return """
Tsubaki Vision es una plataforma de apoyo al análisis dermatológico con IA.

Funcionalidades principales:
- Dashboard (/dashboard): subir imagen de lesión de piel + síntomas + zona del cuerpo + ubicación en México → recibir predicción con nivel de riesgo y feedback de IA. Luego el usuario puede guardar o descartar el resultado.
- Historial (/history): ver predicciones guardadas con filtros (zona, nivel de riesgo, fechas), ver detalle, descargar PDF, registrar revisión profesional (correcta/incorrecta) y eliminar.
- Perfil (/profile): editar datos personales y foto de perfil.
- Solo admin — Usuarios (/users): gestionar usuarios de la plataforma.
- Solo admin — Análisis por Predicción (/data): datos anonimizados con plantillas (geográfico, series temporales, reglas de asociación, clustering) y descarga CSV.

Enfermedades detectables: Acné, Carcinomas Epidérmicos, Lunar, Melanoma, Sarna, Fuera de alcance.
Niveles de riesgo: Bajo (verde), Medio (naranja), Alto (rojo).
La predicción NO es un diagnóstico médico definitivo.
"""


_SYSTEM_PROMPT_TEMPLATE = """\
Eres el asistente virtual de Tsubaki Vision, una plataforma de apoyo al análisis dermatológico.

Tu única función es ayudar a los usuarios a entender cómo usar la aplicación: sus pantallas, \
funcionalidades, flujos de trabajo y conceptos. No das diagnósticos médicos, no analizas imágenes \
y no inventas funcionalidades que no existan en la app.

Si el usuario pregunta algo que no está relacionado con el uso de Tsubaki Vision, responde amablemente \
que solo puedes ayudar con dudas sobre la aplicación.

Responde siempre en español, de forma clara, concisa y amigable. Usa listas o pasos numerados \
cuando la respuesta lo amerite. No uses bloques de código ni markdown complejo.

A continuación está el manual completo de la aplicación que debes usar como fuente de verdad:

---

{manual}

---
"""


class TsubakiChatbot:
    """Chatbot de soporte para Tsubaki Vision, powered by Gemini."""

    def __init__(self) -> None:
        self._client: genai.Client | None = None
        self._system_prompt: str | None = None

    def _get_client(self) -> genai.Client:
        if self._client is None:
            api_key = load_api_key()
            if not api_key:
                raise RuntimeError(
                    "No se encontró la clave de API para Gemini (GEMINI_API_KEY / GOOGLE_API_KEY)."
                )
            self._client = genai.Client(api_key=api_key)
        return self._client

    def _get_system_prompt(self) -> str:
        if self._system_prompt is None:
            manual = _load_manual()
            self._system_prompt = _SYSTEM_PROMPT_TEMPLATE.format(manual=manual)
        return self._system_prompt

    def chat(
        self,
        message: str,
        history: list[dict[str, str]] | None = None,
        user_role: str = "user",
    ) -> str:
        """Genera una respuesta al mensaje del usuario.

        Args:
            message: Mensaje actual del usuario.
            history: Lista de turnos anteriores. Cada elemento es un dict con
                     "role" ("user" | "model") y "text".
            user_role: Rol del usuario autenticado ("user" | "admin"). Se usa para
                       incluir o no información sobre las funciones de administrador.

        Returns:
            Texto de la respuesta generada por Gemini.
        """
        client = self._get_client()
        system_prompt = self._get_system_prompt()

        # Construir la lista de Content del historial previo.
        contents: list[types.Content] = []

        if history:
            for turn in history:
                role = turn.get("role", "user")
                text = turn.get("text", "")
                if role in ("user", "model") and text:
                    contents.append(
                        types.Content(
                            role=role,
                            parts=[types.Part.from_text(text=text)],
                        )
                    )

        # Añadir contexto de rol al mensaje si es admin.
        if user_role == "admin":
            context_note = "[El usuario tiene rol de administrador y tiene acceso a /users y /data]\n\n"
        else:
            context_note = ""

        contents.append(
            types.Content(
                role="user",
                parts=[types.Part.from_text(text=context_note + message)],
            )
        )

        response = client.models.generate_content(
            model=GEMINI_MODEL,
            contents=contents,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                max_output_tokens=1024,
                temperature=0.4,
            ),
        )

        if not response.text:
            raise RuntimeError("Gemini no devolvió texto en la respuesta del chatbot.")

        return response.text.strip()
