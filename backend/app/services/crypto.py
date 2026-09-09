"""Encryption for credentials an admin types into the panel.

Secrets live encrypted in MongoDB and are decrypted only inside the process that
calls the provider. The master key comes from `APP_ENCRYPTION_KEY` in the backend
environment — never from the database, so a database dump alone is useless.
"""

import os

from cryptography.fernet import Fernet, InvalidToken

_key = os.environ.get("APP_ENCRYPTION_KEY")
_fernet = Fernet(_key.encode()) if _key else None


class EncryptionUnavailable(RuntimeError):
    """APP_ENCRYPTION_KEY is missing, so secrets cannot be stored safely."""


def encrypt_secret(value: str) -> str:
    if _fernet is None:
        raise EncryptionUnavailable("APP_ENCRYPTION_KEY is not configured")
    return _fernet.encrypt(value.encode()).decode()


def decrypt_secret(value: str) -> str:
    if _fernet is None:
        raise EncryptionUnavailable("APP_ENCRYPTION_KEY is not configured")
    try:
        return _fernet.decrypt(value.encode()).decode()
    except InvalidToken:
        raise EncryptionUnavailable("Stored secret could not be decrypted")


def mask(value: str) -> str:
    """What the admin panel is allowed to see: the shape, not the secret."""
    if not value:
        return ""
    if len(value) <= 4:
        return "•" * len(value)
    return f"{'•' * 6}{value[-4:]}"
