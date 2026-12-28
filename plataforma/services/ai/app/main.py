"""Ponto de entrada ASGI para execução local e em produção."""

from app.factory import create_app

app = create_app()
