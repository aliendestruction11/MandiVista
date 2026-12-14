# The web app on the live address

`backend/web` is the Expo web build, served by the API at `/`. It has the live address
baked in, so it must be rebuilt whenever the screens change:

```
cd frontend
EXPO_PUBLIC_BACKEND_URL=https://<live address> npx expo export --platform web --clear --output-dir ../backend/web
```

`--clear` matters: without it Expo reuses a cached build and keeps the previous address.
