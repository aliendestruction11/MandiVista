# The web app on the live address

`backend/web` is the Expo web build, served by the API at `/api/app/` (the host keeps `/`
for its own phone-preview page, so the app has to live under `/api`). It has the live
address and the `/api/app` base baked in, so rebuild it whenever the screens change:

```
cd frontend
# temporarily set expo.experiments.baseUrl to "/api/app" in app.json, then:
EXPO_PUBLIC_BACKEND_URL=https://<live address> npx expo export --platform web --clear --output-dir ../backend/web
# then restore app.json (git checkout app.json)
```

`--clear` matters: without it Expo reuses a cached build and keeps the previous address.
