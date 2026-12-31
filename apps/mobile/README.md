---
id: MOBILE-README
type: engineering-guide
status: draft
owner: orchestrator
tags: [hris]
updated: 2026-12-30
---

# Neora Mobile (ESS)

Flutter/Dart employee self-service app for Neora. Employee-only; the web app
(Next.js) serves HR Admin, Manager, and Company Admin flows.

## Controlled Demo RC evidence

See [[TASK-QA-001#Founder acceptance and final CI gate]] for physical Android acceptance and CI evidence.

## Historical scaffold status

At scaffold creation the project contained screen shells only. No API calls, business rules, or
attendance/leave logic had been implemented.

> **Note:** The Flutter/Dart SDK is not installed in the environment where this
> skeleton was created. `flutter pub get`, `flutter analyze`, and `flutter test`
> have **not** been run. Treat dependency versions and the SDK constraint in
> `pubspec.yaml` as unverified assumptions until validated locally.

## Historical scaffold structure

```
lib/
  main.dart
  routing/app_router.dart
  core/
    config/app_config.dart          # API base URL from --dart-define
    network/api_client.dart         # Dio + auth interceptor skeleton
    storage/secure_token_store.dart # Keychain / Keystore refresh-token storage
  features/
    auth/presentation/login_page.dart
    home/presentation/home_page.dart
```

## Requirements

- Flutter stable (Dart 3.x).
- An HTTPS endpoint for the API.

## Setup

```bash
cd apps/mobile
flutter pub get
```

## Run

Pass the API base URL with `--dart-define` (no tenant id is configured on the
client):

```bash
flutter run --dart-define=API_BASE_URL=https://<your-api-host>
```

## Device GPS testing

- GPS clock-in testing requires a **physical device** and an **HTTPS** API
  endpoint. Simulators/emulators and cleartext endpoints are not sufficient.
- Location permission must be granted on the device.
- Precise location is never logged or persisted locally beyond the in-flight
  request.

## Tokens

- Access token: in memory only.
- Refresh token: platform secure storage (iOS Keychain / Android Keystore).
- Shared preferences must never be used for tokens or credentials.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Updated the product display name under D-059. | orchestrator |
| 2026-12-30 | Distinguished original Flutter scaffold notes from controlled-demo acceptance evidence. | orchestrator |
