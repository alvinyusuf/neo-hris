---
id: DEVELOPMENT
type: engineering-guide
status: draft
owner: orchestrator
created: 2026-12-18
updated: 2026-12-30
tags: [hris, development]
---

# Development Guide

Engineering documentation is written in English (D-013). This guide covers local
setup for the Neora monorepo (`neo-hris`). Product and business documentation lives in
`docs/`.

## 1. Prerequisites

| Tool | Version | Notes |
|---|---|---|
| Node.js | >= 22 | CI uses Node 22. The current environment has Node v24. |
| pnpm | 12.9.1 | Declared in the root `package.json` (`packageManager`). |
| Docker + Docker Compose | current | Required for PostgreSQL. The Docker CLI is present here, but the daemon is not running. |
| Flutter / Dart | stable | Only for `apps/mobile`. Not installed in this environment. |
| Git | current | |

## 2. Install

From the repository root:

```bash
pnpm install
```

Do not run installs concurrently with another session. The orchestrator performs
the first install once; afterwards use the lockfile. CI runs
`pnpm install --frozen-lockfile`, so `pnpm-lock.yaml` must be committed.

## 3. Environment setup

1. Copy the example file:

   ```bash
   cp .env.example .env
   ```

2. Replace every placeholder in `.env`. Generate secrets locally, for example:

   ```bash
   openssl rand -base64 32
   ```

   `JWT_SECRET`, `JWT_REFRESH_SECRET`, and `IP_HASH_SECRET` must be random and
   distinct. `IP_HASH_SECRET` keys the HMAC-SHA-256 used for `ip_hash`; no raw IP
   is stored (D-033).

3. `.env` is ignored by Git. Never commit real credentials or secrets, and never
   put production personal data in fixtures.

The demo numeric values in `.env.example` (GPS radius, accuracy threshold, grace
period, leave entitlement, retention) are configuration, not legal policy.

## 4. Database

PostgreSQL is provided by `docker-compose.yml`.

```bash
# Requires a running Docker daemon
docker compose up -d postgres
docker compose ps
docker compose down
```

The compose file can be validated without starting the daemon:

```bash
docker compose config
```

`DATABASE_URL` in `.env` must point at the compose database
(`postgresql://...@localhost:5432/neo_hris?schema=public`). Prisma commands belong
to the API app; `apps/api` is scaffolded and exposes Prisma scripts in its package.json.

## 5. Build, typecheck, test

```bash
pnpm build       # recursive build of workspace packages
pnpm typecheck   # recursive typecheck
pnpm lint        # recursive lint (where a package defines it)
pnpm test        # recursive tests (where a package defines them)
```

Shared package only:

```bash
pnpm --filter @neo-hris/shared build
pnpm --filter @neo-hris/shared typecheck
```

## 6. Workspace layout

```
apps/                  # api (NestJS), web (Next.js), mobile (Flutter) - scaffolded separately
packages/shared/       # @neo-hris/shared: Zod schemas + inferred TS types
docs/                  # product, business, architecture, quality documentation
orchestrator/          # agent orchestration and persistent memory
docker-compose.yml     # local PostgreSQL
.github/workflows/     # CI definitions
```

`packages/shared` is consumed by TypeScript apps only. Flutter generates its
types from `openapi.yaml`, not from this package (D-010).

## 7. CI

`.github/workflows/ci.yml` defines two jobs:

- **node** - checkout, pnpm setup, Node 22, `pnpm install --frozen-lockfile`,
  lint, typecheck, build.
- **flutter** - `subosito/flutter-action`, then `flutter analyze` and
  conditional `flutter test` in `apps/mobile`. The steps are skipped until
  `apps/mobile/pubspec.yaml` exists.

CI is **not executed locally** in this environment. The workflow file is a
definition; it is not evidence that the pipeline passes.

## 8. Environment limitations (blocked, not passed)

| Item | Status | Consequence |
|---|---|---|
| Docker daemon | Not running | Database-backed checks, migrations, and integration tests are **blocked**. `docker compose config` syntax validation is possible. |
| Flutter / Dart SDK | Not installed | `flutter analyze` and `flutter test` are **blocked**; no mobile acceptance claim can be made. |
| pnpm install | Completed (pnpm 12.9.1) | Build/typecheck pass for `packages/shared`, `apps/api`, and `apps/web`; Flutter and database checks remain blocked by the SDK/daemon. |
| OpenAPI validator | Not installed | `openapi.yaml` is checked by parsing + `$ref` resolution, not a full validator. |

Blocked items are not passed. Re-run them when the missing tool or service is
available and record the evidence.

## 9. Runtime integration notes (2026-12-23)

- **CORS:** the API allows credentialed browser requests only from `WEB_ORIGIN`
  (comma-separated; development default `http://localhost:3000` when unset and
  `NODE_ENV` is not `production`). It is never `*`.
- **Web auth:** `X-Auth-Transport: web` uses the HttpOnly refresh cookie
  (`Path=/api/v1/auth`) plus the readable `csrf_token` cookie (`Path=/`) and the
  double-submit `X-CSRF-Token` header. Access tokens stay in memory.
- **Mobile auth:** `X-Auth-Transport: mobile` sends the refresh token in the JSON
  body and stores it in platform secure storage. Android emulator API base:
  `http://10.0.2.2:3001/api/v1`; iOS simulator: `http://localhost:3001/api/v1`.
- **Identity keys:** `AUTH_IDENTITY_KEYS` (JSON `version -> base64`, at least 256
  bits each) and `AUTH_IDENTITY_KEY_ACTIVE_VERSION`; never reuse `JWT_SECRET`.
  Missing or invalid configuration fails application startup.
- **Refresh successor keys (D-057):** set `AUTH_REFRESH_SUCCESSOR_KEYS` to a JSON
  array of `[version, base64Key]` pairs and set
  `AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION` to one configured positive
  integer version. Use independent, canonical base64 encodings of 32-byte keys
  and supply them through local environment configuration or a secret store.
  The API fails before listening if configuration is missing or invalid. Add
  a new key to every reader before activating its writer version. Drain
  incompatible writers within the grace window and keep the previous key
  through all referencing grace windows and deployment and clock-skew margins.
  See [[AUTHENTICATION-ARCHITECTURE#Successor derivation and recovery]].
- **Trusted proxy:** `TRUST_PROXY` is unset by default; forwarded headers are
  ignored until explicitly configured.
- **Attendance retention entrypoint:**
  `pnpm --filter @neo-hris/api retention:attendance` (SYSTEM, idempotent, counts
  only, no GPS in logs). No scheduler is configured; an external scheduler must
  invoke it.
- **Ports:** the API listens on `API_PORT` (default 3001). The Next.js web app
  reads `PORT` (not `WEB_PORT`), so start it with `PORT=3000`.
- **Browser E2E:** Playwright is a web dev dependency. Run it against the
  disposable E2E database and the API/web servers that use it:
  `DATABASE_URL=…/neo_hris_e2e E2E_SEED=1 ALLOW_DEMO_SEED=true pnpm --filter @neo-hris/web test:e2e`
  (Chromium). Seeding is skipped unless `E2E_SEED=1`; the seed itself refuses any
  database other than `neo_hris_test`/`neo_hris_e2e` on localhost. No production
  account is used.

## 10. Mobile and browser verification (2026-12-22)

- **Toolchain:** Flutter 3.50.4 / Dart 3.14.4 at `D:\flutter`; Android SDK at
  `D:\android-sdk` (platform 36, build-tools 36.0.0, NDK 28.2.13676358,
  platform-tools); JDK 17 at
  `C:\Program Files\Eclipse Adoptium\jdk-17.0.21.10002-hotspot`.
- **Process-local environment:** add `D:\flutter\bin` and
  `D:\android-sdk\platform-tools` to `PATH`; set `ANDROID_HOME` and
  `ANDROID_SDK_ROOT` to `D:\android-sdk`, and `JAVA_HOME` to the JDK path.
- **Mobile checks:** `cd apps/mobile; flutter pub get; flutter analyze; flutter test`.
  `flutter build apk --debug` succeeded on 2026-12-23: artifact
  `apps/mobile/build/app/outputs/flutter-apk/app-debug.apk` (~150 MB). It
  requires Android platform 36, build-tools 36.0.0, NDK 28.2.13676358, and
  sufficient free space on the Gradle-home drive.
- **Device networking:** the physical device `SM A266B` (Android 17) was detected
  and used. USB device: `adb reverse tcp:3001 tcp:3001` and
  `--dart-define=API_BASE_URL=http://127.0.0.1:3001/api/v1`. Emulator:
  `--dart-define=API_BASE_URL=http://10.0.2.2:3001/api/v1`.
- **Device integration test:**
  `flutter test integration_test/auth_flow_test.dart -d <device> --dart-define=API_BASE_URL=http://127.0.0.1:3001/api/v1`
  against the API on the disposable `neo_hris_e2e` database. The extended auth
  lifecycle test (invalid credentials, login, profile, logout) **PASSED** on
  2026-12-23. The earlier "Connection closed before test suite loaded" run was
  **not reproduced**; its cause was not determined (no evidence confirmed USB
  transport or an application crash). A subsequent, reproducible failure was an
  application defect (the UI showed `DioException` text instead of the backend
  problem detail), now fixed.
- **Demo fixture:** `pnpm --filter @neo-hris/api seed:demo` (requires
  `ALLOW_DEMO_SEED=true` and a `DATABASE_URL` naming `neo_hris_test` or
  `neo_hris_e2e` on localhost; refuses anything else). Playwright's `globalSetup`
  does **not** authorize seeding automatically: set `E2E_SEED=1` (plus the seed
  authorization above) when running browser tests.
- **Stable web runtime:** after `next build`, run `PORT=3000 pnpm --filter
  @neo-hris/web start`. Do not run `next build` while a `next dev` server is
  using the same `.next` directory.

## 11. Local acceptance launcher

`scripts/start-local-acceptance.ps1` prepares the reusable acceptance environment
from a normal founder terminal.

**Prerequisites:** Docker Desktop running, `.env` with `DATABASE_URL` pointing at
`neo_hris_test` or `neo_hris_e2e` on localhost, `AUTH_IDENTITY_KEYS` and
`AUTH_IDENTITY_KEY_ACTIVE_VERSION`, and both D-057 successor key variables
listed above. Connect an Android device with USB debugging for the device phase.
Confirm the Compose project and database belong to the intended disposable run
before invoking the launcher. An API startup failure should be diagnosed using
the named configuration error in the local API log without copying secret values.

```powershell
.\scripts\start-local-acceptance.ps1                 # start/reuse API 3001 + Web 3000, adb reverse
.\scripts\start-local-acceptance.ps1 -Rebuild         # force current-source API/Web builds (requires stopped services)
.\scripts\start-local-acceptance.ps1 -Migrate         # explicitly apply migrations
.\scripts\start-local-acceptance.ps1 -Reseed          # explicit demo reseed (deletes the active fixture)
.\scripts\start-local-acceptance.ps1 -InstallApk      # build+install the debug APK for a physical device
.\scripts\start-local-acceptance.ps1 -Stop            # stop only launcher-owned processes
```

- The default run never reseeds; existing acceptance data is preserved.
- Reused port occupants must prove repository service identity (command line);
  unknown occupants are rejected, never killed.
- `-Stop` verifies PID name and start time before terminating, and reports
  failures instead of claiming success.
- Logs: `.local-acceptance/logs/` (API, Web, launcher). State:
  `.local-acceptance/pids.json`.
- The debug APK targets `http://127.0.0.1:3001/api/v1` through `adb reverse`.
  For physical GPS acceptance under D-011, build the APK with
  `--dart-define=API_BASE_URL=https://<trusted-demo-host>/api/v1` and verify the
  device trusts the certificate. The launcher debug HTTP path is for USB
  development.
- Next.js build/start are run with a scoped `NODE_ENV=production` (root `.env`
  keeps `development` for the API); the launcher restores the previous value
  afterwards. Do not pre-set `NODE_ENV=production` globally for the API.

**Troubleshooting:** if the launcher reports a port occupant it cannot identify,
stop that process manually; if Docker is not running, start Docker Desktop and
rerun; if the DB is rejected, point `DATABASE_URL` at a designated disposable
database.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-29 | Documented successor key prerequisites, safe launcher target selection and the trusted HTTPS requirement for physical GPS acceptance. | orchestrator |
| 2026-12-30 | Updated product display name under D-059. | orchestrator |
