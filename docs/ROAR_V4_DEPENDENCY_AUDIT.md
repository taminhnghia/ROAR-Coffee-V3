# ROAR DOS 4.0 RC1 — Dependency Security Audit (`4.0.0-rc.1-vercel`)

> Tool: `bun audit v1.4.5` · Run date: `2026-12-22` · Direct vulnerable dependency `xlsx@0.18.5` remains **removed**.

Summary: **13 transitive vulnerabilities** (**1 Critical**, **7 High**, **4 Moderate**, **1 Low**). No advisories have been hidden or suppressed.

| Package | Version | Severity | Dependency Chain | Runtime Exposure & Exploitability | Mitigation / Fix Path | Residual Risk |
| --- | --- | --- | --- | --- | --- | --- |
| `cross-spawn` | `7.0.6` | Critical (1), High (2) | `eslint > cross-spawn`, `vite-plugin-pwa > workbox-build > glob > foreground-child > cross-spawn`, `exceljs > archiver > glob > foreground-child > cross-spawn` | **Windows-only** batch/argument injection (`GHSA-ghv9-86vm-4v8m`, `GHSA-m6qr-m48x-3xhh`, `GHSA-w3gc-668g-rf8f`). Not reachable on Linux Vercel / Node container. | Upgrade transitive tree to `>=7.1.1` on next coordinated tooling bump. | Low on Linux; Medium on Windows dev machines. |
| `@grpc/grpc-js` | `1.9.16` | High (1), Low (1) | `firebase > @firebase/firestore-compat > @firebase/firestore > @grpc/grpc-js` | Server-side gRPC TLS/error advisories (`GHSA-m9gg-hp2v-232j`, `GHSA-f596-whhp-79r4`). Browser SPA uses Fetch/WebChannel, not Node gRPC server. | Upgrade `firebase` SDK when a compatible major/minor pins `>=1.13.6`. | Low (client SPA only). |
| `websocket-driver` | `0.8.1` | High (3) | `firebase > @firebase/database-compat > @firebase/database > faye-websocket > websocket-driver` | Memory exhaustion / malformed close frame on WebSocket server (`GHSA-j7r2-xppq-m353`, `GHSA-mxfr-rg9v-vp3c`, `GHSA-pgmr-8h6h-x8vv`). App does not expose a public RTDB WebSocket server. | Track upstream `firebase` upgrade pulling `>=0.8.3`. | Low (unused RTDB server path). |
| `unzipper` | `0.10.14` | High (1) | `exceljs > unzipper` | Zip Slip arbitrary file write (`GHSA-2756-j7rr-9464`). App guards Excel imports with size/sheet/cell limits (`src/lib/excelSecurity.ts`) and does not unzip untrusted archive paths to disk. | Keep Excel parsing strictly in-memory via `exceljs` buffers; never extract zips to filesystem. | Low–Moderate (monitor `exceljs` upstream). |
| `glob` | `11.1.0`, `7.2.3` | Moderate (1) | `vite-plugin-pwa`, `exceljs` | AbortSignal post-timeout traversal (`GHSA-3g3m-2fjr-6pw4`). Build/dev tooling only. | Refresh parent tooling in next scheduled upgrade. | Low. |
| `minimatch` | `11.0.13`, `10.2.6`, `5.1.9`, `3.1.5` | Moderate (2) | `eslint`, `@firebase/eslint-plugin-security-rules`, `vite-plugin-pwa`, `exceljs` | ReDoS / escape edge cases (`GHSA-g3hv-75wg-m249`, `GHSA-c859-jr93-m5j4`). Never called with untrusted user regex/glob patterns. | Refresh parent devDependencies. | Low. |
| `uuid` | `8.3.2` | Moderate (1) | `exceljs > uuid` | Missing bounds check when caller provides custom `buf` (`GHSA-w5hq-g745-h8pq`). App uses `crypto.randomBytes`/`randomUUID` directly. | Upgrade `exceljs` when upstream bumps `uuid >=11.1.1`. | Low. |

**Recommendation**: Do **not** run blind `bun audit fix --latest` across major versions right before RC1 deployment (would break Vite/React/Firebase/ESLint compatibility). Schedule a dedicated non-breaking lockfile refresh branch post-RC1.
