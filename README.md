# EMS frontend

EMS is the exchange-management workspace for sarafi shops. It runs in a browser on the shop LAN and can be packaged with Tauri. The API and database run separately in the sibling `ems-backend` project.

## Start locally

With the backend running on port 8000, install dependencies and start Vite from this directory.

```sh
npm ci
cp -n .env.example .env
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` to the backend address in `.env`.

See [local operation and packaging](DEVELOPMENT.md) for production hosting, restart instructions and desktop builds. The [implementation plan](PLAN.md) tracks verification and outstanding release acceptance.
