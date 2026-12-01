# EMS frontend development

Copy `.env.example` to `.env`. `VITE_BACKEND_URL=http://127.0.0.1:8000` configures the Vite development proxy; `VITE_API_BASE_URL=/api/v1` keeps browser requests on the frontend origin. Restart `npm run dev` after changing the backend URL. For a LAN server change VITE_BACKEND_URL to its reachable address. This resolves the 5173/3000 CORS mismatch without widening backend grants or origins.

Production hosting must proxy /api/v1 and route browser deep links to index.html, or set an explicit VITE_API_BASE_URL and authorize that exact frontend origin on the backend. Vite variables are public build-time configuration: never include secrets. `.env` is ignored.

Browser and Tauri webview sessions mirror tokens to origin-scoped localStorage when available. Reloading verifies the restored session through /auth/me. The session provider fetches /auth/context after token issuance, clears stale context on token changes, and aborts obsolete bootstrap calls. Login, profile and account security screens are available. No challenge token enters this transport. Backend permissions remain authoritative.

Transport uses a 30-second timeout, one coordinated refresh and at most one replay after 401. No background money queue or network write retries exist. Retain the financialIntent object after uncertain responses: it freezes the exact serialized payload and key, deduplicates concurrent submission, retains successful receipts, and rejects reuse after session changes. Do not reconstruct it on every render. Changed form values require a new reviewed intent. Tenant/shop switching invalidates intents through the session lifecycle.

Schema types in src/api/generated.ts come from the running backend’s /openapi.json. The snapshot is src/api/openapi.json; regenerate with `python scripts/generate-contracts.py /path/to/openapi.json`. UUID formats are strings; integer references remain numbers. Backend Decimal schemas permit numeric inputs too: financial forms must use the shared string inputs and Decimal alias, preserving decimal strings without Number conversion. The untyped /auth/context response is reviewed directly against its router.

Run npm run build, npm run lint and npm test. Runtime fonts are bundled locally. Language changes in Configurator update translations, document direction, MUI theme and Emotion RTL cache without reload. Accounting and later feature acceptance remain open.

## Host the shop browser workspace

Build once with `VITE_API_BASE_URL=/api/v1 npm run build`. Serve the resulting `dist/` from a LAN hostname with TLS trusted by every operator workstation. The frontend, fonts, icons and charts are served locally. The following Caddy example assumes Caddy and the API share a host. Replace the hostname and deployment directory with the shop's values.

```caddyfile
ems.shop.example {
    tls internal
    handle /api/* {
        reverse_proxy 127.0.0.1:8000
    }
    handle /assets/* {
        root * /srv/ems/dist
        file_server
    }
    handle {
        root * /srv/ems/dist
        try_files {path} /index.html
        file_server
    }
}
```

Install the shop CA on clients when using an internal certificate. Same-origin browser hosting needs no additional CORS grants. A direct cross-origin deployment needs an exact origin allowance on the API or ingress. The current backend middleware hard-codes `http://localhost:3000`. Allow the intended origin's preflight requests and the `Authorization`, `Content-Type` and `Idempotency-Key` request headers. Expose `Content-Disposition` for file names. Keep credentials and deployment secrets on the server.

### Restart and recover

1. If a financial confirmation shows an uncertain result, keep the review dialog open. Restore connectivity and use its retry action so the backend sees the original payload and key.
2. On the LAN server verify the database and Redis are available, then restart the existing EMS API process through the shop's process manager. For a local manual deployment run `uv run uvicorn app:main --factory --host 127.0.0.1 --port 8000` from the backend directory. Keep the existing database and private upload directory.
3. Restart or reload the reverse proxy if its configuration changed. From a workstation open the shop URL and check the selected organization and working shop. A 401 at `/api/v1/health/` confirms a reachable protected endpoint. An authenticated request checks database health.
4. After a closed window or workstation restart, inspect the saved history and receipt before creating another posting. Reprint through the saved record. The application sends financial writes to the live backend and has no offline queue.

The connection notice checks the shop API on startup, on network changes, on retry and once a minute. Browser network status is only a hint. A shop that retains LAN access can keep operating during a WAN outage. Email and other external services can have separate dependencies.

## Package the desktop client

Use the Tauri prerequisites for the target OS. From the frontend directory, select the **public API base URL**, including its path. For example, on Linux:

```sh
VITE_API_BASE_URL=https://ems.shop.example/api/v1 npm run desktop:build -- --bundles deb
```

The desktop build embeds the web assets and an exact API origin in its content-security policy. Desktop assets are built under `src-tauri/target/desktop-dist`; browser assets are in `dist/`. If the API address changes, rebuild the desktop package. The default test address is `http://127.0.0.1:8000/api/v1`, for an API on the same workstation. Use TLS for a remote shop server. The compiled package is under `src-tauri/target/release/bundle/`.

Allow the webview origin at the backend or ingress. On Linux use `tauri://localhost`; check the actual webview origin on every additional target (WebView2 commonly uses `http://tauri.localhost`). The API origin allowed by the webview and the frontend origin allowed by the API are separate settings. Use an OS account for each operator or sign out of the app when changing users. Private file downloads go to the workstation's Downloads directory. Reprinting a saved receipt or statement uses the system print dialog.

## Operator acceptance

Use the reconciliation examples in [the plan](PLAN.md#phase-710-verification). Record the shop, cutoff, source book references, original-currency balances, AFN carrying values, profit, discrepancies and reviewer decision. Have the owner or accountant compare the report and CSV with the shop's books. Have an operator test the actual terminal, printer and private-download destination. Record names, dates and any exceptions before approving deployment.
