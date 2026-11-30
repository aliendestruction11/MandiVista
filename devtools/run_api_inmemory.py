"""Boot the real MandiVista API against an in-memory Mongo.

Dev harness only — lives in the scratchpad, never in the repo. Lets the real
screens be rendered and screenshotted without a MongoDB server.
"""
import os, sys
os.environ.setdefault("MONGO_URL", "mongodb://localhost:27017")
os.environ.setdefault("DB_NAME", "mandivista_dev")
os.environ.update(
    JWT_SECRET="dev-secret", JWT_ALGORITHM="HS256",
    ACCESS_TOKEN_TTL_MINUTES="60", REFRESH_TOKEN_TTL_DAYS="30",
    OTP_LENGTH="6", OTP_TTL_SECONDS="300", OTP_MAX_ATTEMPTS="5",
    OTP_RESEND_COOLDOWN_SECONDS="0", OTP_MAX_SENDS_PER_HOUR="999",
    SMS_PROVIDER="console", AI_PROVIDER="none",
    FREE_DAILY_CONTACT_LIMIT="3", PRO_TRIAL_DAYS="7",
)
sys.path.insert(0, "/home/user/MandiVista/backend")

from mongomock_motor import AsyncMongoMockClient
import app.core.db as dbmod

_client = AsyncMongoMockClient()
dbmod._client = _client
dbmod.db = _client["mandivista_dev"]

# mongomock has no text-index support; indexes add nothing to a mock, so skip them.
async def _noop_indexes():
    return None
dbmod.ensure_indexes = _noop_indexes

import server
server.ensure_indexes = _noop_indexes

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(server.app, host="127.0.0.1", port=8010, log_level="warning")
