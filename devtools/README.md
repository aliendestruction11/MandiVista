# devtools — local verification harness

**Not part of the app.** Nothing here is imported by `frontend/` or `backend/`; it exists so
screens can be rendered and screenshotted without a MongoDB server or the Emergent preview.

## Why
This container has no MongoDB (the official download host is blocked by the egress proxy), so the
backend cannot boot normally. `run_api_inmemory.py` swaps in `mongomock-motor` and runs the **real**
FastAPI app, real seeds, real auth — only the storage engine is faked.

## Setup (once per container)
```bash
pip install mongomock-motor motor pymongo pydantic fastapi uvicorn PyJWT bcrypt httpx \
            cryptography email-validator python-multipart python-dotenv requests openpyxl pandas
cd frontend && yarn install
```

## Run
```bash
# 1. API on :8010 (seeds run on boot; OTP is echoed back as dev_code)
python3 devtools/run_api_inmemory.py &

# 2. Expo web on :8081, pointed at that API
cd frontend && EXPO_PUBLIC_BACKEND_URL=http://127.0.0.1:8010 npx expo start --web --port 8081 &

# 3. Screenshots — logs in through the real UI, then captures each route
NODE_PATH=$(npm root -g) node devtools/screenshot.js /tmp/shots /home /market /commodities /profile
```
Screenshots are full-page at 390x844, deviceScaleFactor 2, and the script reports any horizontal
overflow. Pass any route list.

## Limits
- `mongomock` has no text-index support, so `ensure_indexes()` is skipped. Index-dependent
  behaviour (the `$text` search in Connect) is NOT exercised here — verify that on the preview.
- Aggregation coverage in mongomock is partial; an endpoint that works here can still differ on
  real MongoDB.
- This is a rendering and smoke harness, not a substitute for the pytest suite, which runs against
  the Emergent preview.
