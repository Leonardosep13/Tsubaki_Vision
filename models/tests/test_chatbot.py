from types import SimpleNamespace
from unittest.mock import MagicMock

import pytest

from app.services.chatbot import TsubakiChatbot, _manual_for_role


def test_chatbot_returns_reply_with_mocked_gemini(monkeypatch):
    bot = TsubakiChatbot()
    mock_client = MagicMock()
    mock_client.models.generate_content.return_value = SimpleNamespace(
        text="  Puedes subir una imagen desde el Dashboard.  "
    )
    monkeypatch.setattr(bot, "_get_client", lambda: mock_client)

    reply = bot.chat(
        message="¿Cómo analizo una imagen?",
        history=[{"role": "user", "text": "Hola"}, {"role": "model", "text": "¡Hola!"}],
        user_role="user",
    )

    assert reply == "Puedes subir una imagen desde el Dashboard."
    mock_client.models.generate_content.assert_called_once()


def test_chatbot_raises_when_gemini_returns_empty_text(monkeypatch):
    bot = TsubakiChatbot()
    mock_client = MagicMock()
    mock_client.models.generate_content.return_value = SimpleNamespace(text="")
    monkeypatch.setattr(bot, "_get_client", lambda: mock_client)

    with pytest.raises(RuntimeError, match="no devolvió texto"):
        bot.chat(message="Hola", user_role="user")


def test_manual_for_role_hides_admin_sections_from_regular_user():
    sample_manual = (
        "Sección general\n"
        "<!-- ADMIN:START -->\n"
        "Solo admin: /users\n"
        "<!-- ADMIN:END -->\n"
        "Fin"
    )

    user_manual = _manual_for_role(sample_manual, is_admin=False)
    admin_manual = _manual_for_role(sample_manual, is_admin=True)

    assert "Solo admin" not in user_manual
    assert "Sección general" in user_manual
    assert "Solo admin: /users" in admin_manual
    assert "ADMIN:START" not in admin_manual
