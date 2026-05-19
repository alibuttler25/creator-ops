"""Backend application package.

Exposes the `create_app` factory so callers don't need to know the
internal module layout.
"""
from app.application import create_app

__all__ = ["create_app"]
