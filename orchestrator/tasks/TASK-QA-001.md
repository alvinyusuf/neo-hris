---
id: TASK-QA-001
type: task
status: done
owner: qa
created: 2026-12-18
updated: 2026-12-30
priority: high
tags: [hris, task, qa]
---

# TASK-QA-001 — Integration and Security Testing

## Current checkpoint (2026-12-23)

**Phase:** Independent QA and MVP Stabilization. Baseline is merged main commit `8ffe2d410acfc1b9c2737403a1b50f3fc2b2fdd9` on `qa/mvp-stabilization`. [[TASK-UAT-001]] remains complete, with 13/13 historical acceptance steps. Preserve its database. Run regression on an explicitly designated disposable PostgreSQL instance, preferably `neo_hris_test`.

- Execute and record fresh migration replay, Prisma validation, backend typecheck/build/E2E, Web typecheck/production build/Playwright and Flutter analyze/unit tests. Use physical Android where necessary to resolve coverage gaps.
- Map requirements and the existing 303 designed scenarios in [[TEST-STRATEGY]] to observed PASS, FAIL, BLOCKED, NOT RUN or justified NOT APPLICABLE. Keep suite counts, scenario counts and historical acceptance evidence separate.
- Focus on authentication/session lifecycle, tenant/RBAC boundaries, GPS validation and idempotency, and leave permission and balance behavior. Reproduce F-11 through F-13, consider remaining F-14/F-15/F-18 limitations, and assess attendance identity display using existing authorized employee references.
- Have an independent reviewer assess evidence and gaps. Stop at the evidence and prioritized-backlog checkpoint. Keep M2/M3 closed and M5 accepted unless new evidence warrants reconsideration under the approved decisions.

## Post-merge CI evidence

[GitHub Actions run 51284682431](https://github.com/alvinyusuf/neo-hris/actions/runs/51284682431) for the merge commit finished with failure. Flutter analyze and test passed. Node install and lint passed, typecheck failed with missing generated Prisma Client exports, and build was skipped. The workflow has no PostgreSQL service, migration replay, backend E2E or Playwright gate. Verify Prisma generation before typecheck on a clean runner before adding broader checks. These results are remote CI evidence.

## Local baseline and focused findings (2026-12-24)

Windows, Node 24.24.0, pnpm 12.9.1, Prisma 6.19.3, Docker 29.10.1, PostgreSQL 16, Flutter 3.50.4 and Dart 3.14.4 at merge commit `8ffe2d4`. Backend used a fresh loopback-only container `neo-hris-qa-checkpoint` and `neo_hris_test`. The completed UAT database was not used.

| Command | Result |
|---|---|
| `pnpm --filter @neo-hris/api prisma:validate` and `prisma:generate` | PASS |
| `pnpm --filter @neo-hris/api exec prisma migrate deploy --schema prisma/schema.prisma` | PASS, 13/13 migrations |
| `pnpm --filter @neo-hris/api typecheck` and `build` | PASS |
| `pnpm --filter @neo-hris/api test:e2e` | PASS, 13 suites and 96 tests with fixture configuration. Initial attempt without `IP_HASH_SECRET` produced 39 passes and 57 failures. The passing rerun supplied the local fixture secret. |
| `pnpm --filter @neo-hris/web build` and `typecheck` | PASS, production Web build with local QA API URL |
| `pnpm --filter @neo-hris/web test:e2e` | PASS, 6/6 (four Chromium flows and two date-helper cases). Seeded only `neo_hris_test` with `pnpm --filter @neo-hris/api seed:demo`, then ran against Web 3300 and API 3301 with Playwright reseed disabled. |
| `flutter analyze` and `flutter test --reporter expanded` | PASS, 14 tests including forced-change login |
| `flutter test test/qa_checkpoint_auth_session_test.dart --reporter expanded` | FAIL, 3/3 deterministic defect reproductions, separate from the baseline suite |

| Finding | Reproduction and observed behavior | Expected behavior and bounded correction |
|---|---|---|
| F-11 | Suspend gateway logout, complete a newer login, release logout. `auth_controller.dart` clears the new state, runtime token and stored token in its logout completion. | Preserve the newer session. Guard logout completion by the session epoch. |
| F-12 | Hold an old secure-storage write, dispose its controller, use a new controller to complete a newer login, then release the old write. Old refresh token replaces the new stored token. Controller-local serialization does not span controller instances. | Preserve the latest token across disposal and recreation. Serialize and scope token mutations across controllers that share storage. |
| F-13 | Return tokens from regular login, then fail `/auth/me`. Login returns false but leaves runtime and stored tokens installed. | Failed profile initialization should leave no usable partial session. Clean up the same attempt without affecting a newer login. |
| Attendance employee identity | As HR Admin, open Kehadiran after multiple employees have records. Both tables omit employee identity although their inputs contain `employee_id`. See UAT step 9 and Web `attendance/page.tsx`. | Show name/NIP from authorized, tenant-scoped employee references in both tables. Verify with multiple employees and preserve backend permission checks. |

F-14/F-15/F-18 residual launcher checks and physical Android follow-up are NOT RUN in this checkpoint. The 303 designed cases are a separate catalogue. Automated suite totals do not establish a one-to-one scenario count. Scenario IDs without direct traceability remain NOT RUN for catalogue reporting, with policy-blocked cases retained in TEST-STRATEGY. No production operation was performed.

Observed coverage includes tenant-scoped credentials, lockout thresholds and duplicate active attempts, refresh rotation/replay and revocation, forced change, attendance ownership, GPS bounds/accuracy/idempotency/server time/projection, and leave overlap/balance/manager scope/self-approval/concurrent approval/cancellation/calendar. Focused gaps include physical Android restart, GPS denial/unavailability, and a direct missing/invalid permission-metadata case. No contradictory evidence reopened M2/M3 or changed M5.

Independent review rated F-11, F-12 and F-13 Medium based on their observed session integrity impact. No Critical/High product issue was established. Next batch: make Prisma generation and fixture setup explicit in CI, then fix F-13 and coordinate F-11/F-12 token ownership with all three probes as regression tests. Attendance identity is a separate Medium Web follow-up. The local repro source is retained as an ignored QA artifact outside the default Flutter suite.

## Stabilization batch 1 (2026-12-24)

- Branch `qa/mvp-stabilization` began clean at `8b5fa5a9dd5253bfd87de117db980f7984d25a7c`, identical to the GitHub branch. Main remains `8ffe2d4`.
- CI now runs `pnpm --filter @neo-hris/api prisma:generate` after lint and before typecheck/build. On the local checkout, `pnpm lint`, Prisma generation from `apps/api/prisma/schema.prisma`, `pnpm typecheck` and `pnpm build` all passed in that order. Generation required no `DATABASE_URL` or database startup. There is no remote workflow evidence for the uncommitted change.
- The three original Flutter probes were rerun before the fix. All failed in the expected ways: logout discarded a newer session, a stale write replaced the newer refresh token, and failed profile initialization left access and refresh tokens installed.
- The original reproductions are permanent in `apps/mobile/test/qa_checkpoint_auth_session_test.dart`. Flutter analyze passed, the full suite passed 25/25, and the focused session/controller/API-client run passed 22/22, including four API client tests.
- F-11: logout clears its local session before waiting on the network and uses the original bearer. The 401 expiry fallback can revoke only the captured old family without installing its tokens.
- F-12: ownership and writes are serialized for a canonical secure store. Stale in-flight writes roll back before the replacement can use the store, and takeover invalidates the prior runtime token.
- F-13: completion checks and rollback clean up the failing login's own session without clearing a newer login. Tests cover credential rejection, a storage failure after mutation, a profile failure and a late profile failure after replacement.
- Review found no unresolved Critical, High or Medium issue. Residual Low risks are platform deletion failures, custom backend instances targeting the same native key, and best-effort remote revocation if the old family is unreachable. Physical Android and remote CI were not rerun. Attendance identity remains the separate Web follow-up.

## Mobile delayed-401 verification (2026-12-24)

The checkout started clean on `qa/mvp-stabilization` at `a1cfc0a0ecc7e4b2c2d51acdece5518e0c864c80`, matching the origin tracking ref and GitHub branch for `alvinyusuf/neo-hris`. GitHub returned no push or pull request workflow runs for that SHA.

- Red: the gated delayed-expiry test in `apps/mobile/test/api_client_test.dart` failed 0/1 on the baseline. After request A refreshed T1 to T2 and returned 200, request B's released 401 was propagated. Bearer inequality had been treated as session replacement.
- Correction: distinguish opaque lifecycle generation from token rotation. A still-owned expiry may retry once using the current bearer, with refresh single-flight scoped to its generation. Superseded requests cannot retry or clear a replacement session. Explicit protected calls capture generation before dispatch. Batch 1 storage ownership and logout snapshots continue to apply.
- Green: `flutter analyze` passed with no issues. `flutter test --reporter expanded` passed 28/28. The focused run of `api_client_test.dart`, `auth_controller_test.dart` and `qa_checkpoint_auth_session_test.dart` passed 25/25 (7 API client, 9 controller, 9 checkpoint). The gated delayed request recovered after exactly one refresh and four dispatches. Cross-session tests covered delayed unauthorized, matching bearer text across generations, and independent refresh of the replacement session.
- Independent source review of the supplied diff excerpts found no unresolved Critical, High or Medium issue. A stale request may still return its original error by design. No device retest, UAT data operation or remote workflow was needed for local verification.

## Web attendance identity (2026-12-24)

Started clean at `793e5340be66bc70a0b37cb9b38d166e5ae0cd4d` on `qa/mvp-stabilization`, matching the origin tracking reference. The GitHub connector returned no push or pull request workflow runs for this SHA.

Both attendance tables previously received only `employee_id` and displayed no employee identity. Existing employee APIs had no bounded batch-by-ID lookup. The additive `include_employee=true` option on the event and daily list endpoints returns only name and NIP, keyed to each row, when the principal already has both tenant attendance read and employee management. The lookup is batched by unique employee IDs on the returned page and constrained to the principal's tenant. The existing page metadata, filters, GPS visibility and attendance behavior remain intact. The Web uses a matching own principal identity where applicable and displays a fallback when there is no authorized reference.

Permanent tests: `apps/api/test/attendance.e2e-spec.ts` covers both endpoints, multiple employees, pagination, self permission, and distinct populated tenants. `apps/web/e2e/mvp.spec.ts` verifies row correlation and existing columns in both tables and uses deterministic response fixtures for null and omitted identity after a live authorized API call. Independent review of supplied source evidence found no unresolved Critical, High or Medium issue.

Verification completed locally on 2026-12-28 using PostgreSQL 16 in loopback-only `neo-hris-qa-attendance`, database `neo_hris_test`, and QA API/Web ports 3301/3300. Migration replay applied 13 existing migrations. Browser fixture initialization used insert-only data and disabled Playwright reseeding. The UAT database was not used.

| Check | Result |
|---|---|
| `pnpm --filter @neo-hris/api typecheck` and `build` | PASS |
| `pnpm --filter @neo-hris/api test:e2e --runTestsByPath test/attendance.e2e-spec.ts` | PASS, 12/12 |
| `pnpm --filter @neo-hris/web build` in production and `typecheck` | PASS |
| `pnpm --filter @neo-hris/web test:e2e -g 'HR sees the matching employee name and NIP'` | PASS, 1/1 |
| `pnpm --filter @neo-hris/web test:e2e` | PASS, 7/7 |

The missing-reference state was exercised using browser fixtures; live database records retain their foreign-key integrity. This closes the attendance identity defect locally. Remote CI remains unverified.

## Backend integration CI gate (2026-12-28)

Started clean on `qa/mvp-stabilization` at `481d21808bc0fc001bbec8283ea9f16e72664db5`, matching the origin tracking ref and remote branch. Draft PR #2 targets `main`. [GitHub Actions run 52208890415](https://github.com/alvinyusuf/neo-hris/actions/runs/52208890415) completed successfully for that baseline. Node passed frozen install, lint, Prisma generation, typecheck and build. Flutter passed analyze and tests.

The new job is separate from those two jobs and uses Node 22, pnpm 12.9.1 and an ephemeral `postgres:16-alpine` service. It checks service readiness, then verifies `current_database() = neo_hris_test` against the exact service container before exporting a loopback URL using its published port. It generates and validates Prisma Client against the committed schema, runs `migrate deploy`, and executes the unfiltered `test:e2e` script. Public synthetic job fixtures set `NODE_ENV=test`, `JWT_SECRET`, `IP_HASH_SECRET`, a 32-byte `AUTH_IDENTITY_KEYS` entry and `AUTH_IDENTITY_KEY_ACTIVE_VERSION`. Demo reseeding is disabled. No developer .env, UAT or production credentials are used.

Independent static review found no unresolved Critical, High or Medium issue. A remote run of the added job is still required to verify service port mapping, clean install and execution on GitHub's Ubuntu runner with Node 22.

Local verification used the already installed workspace dependencies on Windows with Node 24.22.2, pnpm 12.9.1, Docker 29.10.1, and a fresh `neo-hris-qa-ci-gate` container published only on loopback. After verifying `neo_hris_test`, API `prisma:generate`, `prisma:validate`, `exec prisma migrate deploy --schema prisma/schema.prisma` (13/13), `typecheck`, `build`, and `test:e2e` all passed in order. The complete E2E run passed 13 suites and 97 tests with no skipped tests. Workflow YAML checks confirmed that triggers and existing Node/Flutter jobs are unchanged, the fixture key is 32 bytes, and the integration steps are ordered correctly. No UAT database was accessed.

## Web integration CI gate (2026-12-28)

Started clean on `qa/mvp-stabilization` at `a5e352f819f5cee8221f7bdc97aa99654732d23c`, matching origin and the head of open draft PR #2. [Actions run 52209774356](https://github.com/alvinyusuf/neo-hris/actions/runs/52209774356) passed all three existing jobs. Backend integration replayed 13/13 migrations and passed 97/97 tests across 13 suites. The accepted Flutter suite passed 28/28. Batch 3A is closed.

The new Web job uses Node 22, pnpm 12.9.1, frozen install and a distinct ephemeral PostgreSQL 16 service. Before exporting its loopback URL, it checks service health and verifies `current_database() = neo_hris_test`. It generates the Prisma client, validates the schema, and replays migrations. The existing synthetic demo definition is initialized with `seed:demo --insert-only`, which preserves the existing seed guard, checks that the test database has no tenants, and never calls cleanup. The explicit seed authorization is limited to that step. Playwright runs with `E2E_SEED=0`.

The Web job installs Chromium and its Linux dependencies, builds the API and production Next.js Web with the explicit public API URL, then starts separate Node processes at QA ports 3300/3301. Origins use the same loopback host. Bounded HTTP 200 checks gate Playwright. Readiness failures report process exit and HTTP status without publishing raw application logs. Exit and cancellation cleanup is scoped to the started process IDs.

Independent source review found no unresolved Critical, High or Medium issue. The new job still requires verification on Ubuntu/Node 22 after founder push, including the GitHub service-port mapping and Chromium system dependency installation.

Local verification used Windows, Node 24.22.2, pnpm 12.9.1, Docker 29.10.1, and installed Chromium. A fresh loopback-only `neo-hris-qa-web-gate` PostgreSQL 16 container was verified as `neo_hris_test`. Prisma generate/validate and migration replay (13/13) passed. API and Web typecheck/build passed. The insert-only fixture succeeded once and refused a repeat on the populated database. The original F-06 guard suite passed 5/5. API health and Web login both returned HTTP 200, then the full Playwright suite passed 7/7 in 8.9 seconds with reseeding disabled. Workflow YAML assertions and Bash syntax checks passed. No UAT database operation was performed.

## Prioritized traceability and negative coverage (2026-12-28)

Clean baseline `qa/mvp-stabilization` at `e6fdfc07570618f7cb8218e854f962bf5cf13d4a` matched origin and open draft PR #2. [GitHub Actions run 52211201323](https://github.com/alvinyusuf/neo-hris/actions/runs/52211201323) passed all four jobs: backend 97 tests across 13 suites, Flutter 28 tests, Playwright 7 tests, and migration replay 13/13. Batches 3A and 3B were accepted and closed. The workflow was not changed in this increment.

[[QA-SCENARIO-TRACEABILITY]] maps all 303 unique catalogue IDs. Its dispositions are 52 PASS, 3 FAIL, 5 BLOCKED, 241 NOT RUN, and 2 NOT APPLICABLE. These are scenario counts, separate from automated assertions and [[TASK-UAT-001]] physical acceptance. Scope exclusions and governing decisions are recorded per row.

| Finding | Evidence and disposition |
|---|---|
| Invalid permission metadata | Medium defensive defect. Baseline reflective guard test passed 6/11: four malformed combinations were admitted and one produced a TypeError instead of 403. No active route with a malformed declaration was identified. The server guard now rejects present declarations unless they are nonempty arrays of registered permissions. Missing both still denies, and valid role and all/any semantics are unchanged. Focused green run passed 13/13. |
| Insert-only fixture safety | Permanent test invokes the actual CLI in a unique migrated schema within verified loopback `neo_hris_test`. The first invocation inserts the fixture, the second is rejected, the complete fixture snapshot is equal, and statement triggers guard against DELETE and TRUNCATE. Focused run including the existing F-06 cases passed 6/6 across two suites. |
| Tenant status test isolation | The first full run passed 110/111. The old enum query picked up duplicate types from the new fixture schemas. The query now scopes to the current schema and retains the existing enum and invalid-value assertions. This is a test harness correction. |
| D-031 Manager visibility | Catalogue TC-SYS-042 expects the approved detail-only rule. The existing suite asserts HTTP 200 with only the manager's own row. No cross-employee disclosure was observed. Hold the affected release assertion for founder adjudication of the manager self-list behavior. |
| AUTH-P-10 refresh grace | TC-AUTH-024 and TC-SYS-007 expect exactly one successor and reuse inside grace. The existing suite asserts three family rows with one active tip. No revocation bypass was observed. Hold the affected release assertion for founder adjudication of the grace recovery behavior. |

Prioritize remaining CSRF denial cases, session/principal invariants, cross-tenant mutation no-change, sensitive log assertions, and attendance/leave atomic rollback. Legal/production security review requirements remain separate from this MVP verification. Batch 3D, deferred half-day and transition rules, and other non-MVP work remain outside this increment. M2/M3 stay closed and M5 remains accepted.

Local verification: replayed 13/13 migrations in each of two isolated loopback PostgreSQL 16 databases named `neo_hris_test`. API typecheck/build passed. After the schema-scope correction, `pnpm --filter @neo-hris/api test:e2e` passed 15 suites and 111/111 tests. The Web production build passed, both QA endpoints returned HTTP 200, and `pnpm --filter @neo-hris/web test:e2e` passed 7/7 with reseeding disabled. The UAT database was not accessed. The accepted remote Flutter result remains baseline evidence. The new changes have not run remotely.

The independent source review found no unresolved Critical, High or Medium finding in the bounded guard and fixture work. Fixture tests require schema creation privileges, and repeated local runs leave their schemas in the disposable database. The two contract discrepancies remain open for adjudication.

## Batch 3C.1 session security and contract adjudication

The clean `qa/mvp-stabilization` checkout, origin tracking ref, GitHub branch and draft PR #2 all matched `9859c7b1b8a894d4841ed721e54e245cbea0327e`. [Actions run 52246315030](https://github.com/alvinyusuf/neo-hris/actions/runs/52246315030) succeeded on all four jobs. Baseline accepted counts: backend 111/111 across 15 suites, Flutter 28/28, Playwright 7/7, and PostgreSQL migrations 13/13. The new working-tree changes are separate from that run.

**Confirmed High access-authorization defect.** The signature-only guard accepted unexpired tokens after logout, other-family revocation after self-service password change (D-034), and refresh reuse revocation. It also accepted stale administrator permissions and missed newly required password changes. All twelve baseline tests in `session-authorization.e2e-spec.ts` failed, returning HTTP 200 where the approved gate denies. Missing/expired families, disabled users, suspended tenants and signed identity mismatch cases were covered. Identity mismatch probes used trusted synthetic signatures and do not establish token forgery.

The guard now requires a live unrotated family tip with valid sliding and absolute lifetimes, matches `sid`, `sub`, and `tid` with stored identity, and uses current user/tenant status and authoritative role/password state. A signed claim mismatch revokes only the verified stored family and writes a sanitized SYSTEM audit record in the same transaction. Normal rotation and D-034 current-family access remain usable. Focused auth/session regression passed 39/39 across two suites. The independent static review found no unresolved Critical/High/Medium finding in this correction. Requests that already passed authorization may finish during concurrent revocation. Database errors fail closed, with 503 mapping and existing JWT issuer/audience configuration outside this correction.

### AUTH-P-10 release adjudication

The approved 30-second grace, one successor, hash-only refresh storage, and immutable 30-day cap remain authoritative. In addition to the existing concurrent E2E assertion for three rows and one active tip, five isolated diagnostic expectations failed. A sequential retry returned a different refresh credential and created a third row. The API also returned 200 for an elapsed sliding lifetime on an unrotated token and a rotated predecessor, and for replay inside grace after disabling the user or suspending the tenant. These are release-relevant refresh issuance findings. The protected-route guard now checks live account and session state, while the confirmed refresh issuance paths remain open.

Proposed follow-up:

1. Enforce presented and successor sliding expiry and current account status before issuing credentials, including on the grace path and under the transaction's concurrency controls. Preserve the absolute family anchor and outside-grace revocation.
2. For exact successor reuse with hash-only storage, assess a reviewed versioned server-keyed reconstruction design using an established primitive and committed successor context. Store the refresh hash only and verify reconstruction against that hash before returning it. One atomic predecessor transition creates one successor. An eligible retry returns the existing successor without extending either lifetime or moving the family tip.
3. Obtain founder approval for key lifecycle, domain separation, migration metadata if needed, and rollout rules for already-random successors that cannot be recovered from hashes. An unavailable key or inconsistent row must fail closed. Durable recoverable refresh storage would require a separate change to the accepted policy. No new cryptographic design, migration or refresh change was implemented.
4. Before closure require deterministic sequential and concurrent identity equality, exactly two family rows with one live tip, grace/expiry boundary tests, revoked and disabled/suspended cases, previous-key and missing-key rollout cases, outside-grace reuse, unchanged timestamps and Web-cookie/mobile-JSON transport parity.

### D-031 founder clarification pending

Recommendation: allow a Manager's employee listing to contain only their own employee record. Keep direct-report detail access and keep direct-report listing outside MVP. The current list intersects the authenticated tenant and own employee ID with status, department, search and cursor filters. A missing employee link returns an empty page. Detail checks tenant scope and the actual direct-report relationship. No permission or D-031 change was made. TC-SYS-042 remains FAIL against the current approved wording until the founder decides.

### Local verification

- Prisma Client generation and schema validation passed. Fresh PostgreSQL 16 migration replay applied 13/13 in separate loopback-only `neo_hris_test` instances for API and browser verification.
- API typecheck/build and full backend E2E passed: 16 suites, 123/123 tests. The five deliberate AUTH-P-10 diagnostics remain separate from the passing regression suite.
- Flutter analyze passed and the full unit suite passed 28/28. The Web production build passed, both HTTP readiness endpoints returned 200, and full Playwright passed 7/7 with reseeding disabled.
- `git diff --check` passed. No UAT database operation or Git write was performed. The new changes have not run in GitHub Actions.

## Batch 3C.1b refresh issuance hardening

The clean `qa/mvp-stabilization` checkout matched origin, the GitHub branch, and draft PR #2 at `54c4140faaf5d67cc9c7ea63d46f644fe921da64`. [Actions run 52274709484](https://github.com/alvinyusuf/neo-hris/actions/runs/52274709484) passed all four jobs. The accepted baseline had 123/123 backend tests across 16 suites, Flutter 28/28, Playwright 7/7, and 13/13 migrations. The Batch 3C.1 access guard remains accepted.

The permanent `refresh-eligibility.e2e-spec.ts` suite reproduced seven failures in 11 baseline cases. Requests incorrectly returned 200 for sliding expiry on ordinary and rotated predecessors, a sliding-expired successor, disabled user and suspended tenant inside grace, and deterministic user/tenant changes committed after the initial lookup. Revoked successor, absolute expiry and logout-before-rotation cases supplied passing baseline controls.

Refresh now locks tenant, then owner, before rereading the presented credential, family, and current account. The transaction checks revocation and both expiries, requires an eligible same-family successor and tip during grace, rechecks the time-sensitive boundaries before writing, and caps the successor lifetime at the original absolute anchor. Access signing uses the locked user state. Credentials are returned only after commit. Logout and mismatch revocation take the owner lock before session writes, matching existing user-update-before-session-write order for password changes and reset. Outside-grace reuse still commits family revocation before responding with the canonical error. A denied or lost rotation cannot return access-only success. Existing extra rotation on an otherwise eligible grace retry remains explicit AUTH-P-10 debt.

The final focused run passed 51/51 across three suites, including 12 refresh eligibility cases. A second run on the same database accumulated IP throttling state from the focused run and passed 134/135, with one test observing 429 instead of the expected session error. The full rerun was moved to a fresh verified QA database without resetting or deleting data. Independent static review found no unresolved Critical, High or Medium issue in the bounded patch. It reviewed the proposal and identified historical HttpOnly cookie ordering plus legacy, key lifecycle, migration, and error semantics as release sign-off requirements.

The fresh `neo_hris_test` rerun passed `pnpm --filter @neo-hris/api test:e2e` with 17 suites and 135/135 tests. API typecheck/build, Prisma generation/validation and 13/13 migration replay passed. Flutter analyze and 28/28 unit tests passed. Production Web build, HTTP readiness and full Playwright 7/7 passed against a separate loopback `neo_hris_test` with reseeding disabled. `git diff --check` passed and all 303 scenario IDs and dispositions were revalidated. No UAT data was accessed. The working-tree changes have not been run in GitHub Actions.

### AUTH-P-10 successor proposal pending founder approval

**Status: proposed.** This design addresses same-successor recovery for the approved 30-second grace period. Neither reconstruction nor its migration is part of Batch 3C.1b. The existing divergence remains a failed release assertion.

1. **Dedicated key and domain.** Define an independently generated 256-bit key ring (proposed configuration `AUTH_REFRESH_SUCCESSOR_KEYS` and `AUTH_REFRESH_SUCCESSOR_KEY_ACTIVE_VERSION`). Reject invalid key lengths, duplicate versions, missing active versions and known reuse of other authentication keys. Provision the same ring to all replicas using the deployment secret store. Do not reuse JWT, identity, or IP-hash keys. Use the standard library HMAC-SHA-256 implementation with a fixed purpose label `neoprism.hr.refresh.successor.v1` and an unambiguous, versioned binary context. NIST's key-derivation guidance provides the reference for purpose labels and context separation. [NIST SP 800-108 Rev. 1 Update 1](https://csrc.nist.gov/pubs/sp/800/108/r1/upd1/final)
2. **Canonical derivation input.** Use the dedicated versioned key, with the fixed ASCII label followed by a NUL separator, then a big-endian 32-bit key version, then the canonical 16-byte UUID values for tenant, user, family, predecessor row and immediate successor row in that order, then the 32 canonical bytes of the supplied predecessor credential. The presented credential must first match the predecessor hash and decode canonically from unpadded base64url. Encode the 32-byte result as unpadded base64url, matching the existing opaque token format. Root login tokens remain random. Including the presented secret prevents recovery from database identifiers and the key alone. Define compatibility test vectors over synthetic input only.
3. **Atomic transition and retries.** Under the same tenant/user/session lock order as eligibility enforcement, authenticate the predecessor and check live account, tenant, revocation, sliding expiry and absolute expiry. For the first rotation, allocate the immediate successor UUID before derivation. Commit the predecessor rotation time, successor pointer, successor row, successor hash and version together. Only the winner returns the credential. A competing request rereads committed rows, verifies the same predecessor and immediate successor ownership and eligibility, derives the same credential under its recorded key version, and checks its hash against the stored hash with a fixed-length constant-time comparison before returning. The grace request neither creates another row nor updates expiry or the family tip. Outside grace, preserve reuse detection and family revocation.
4. **Metadata and hash-only storage.** Add nullable positive integer `sessions.refresh_derivation_key_version` on successor rows only. Existing IDs, successor pointer and timestamps provide the other committed context. No bearer, encrypted bearer, or recoverable predecessor value in the database, logs, audit, CI artifacts or cache. The additive schema field has no credential backfill. Require scoped migration and rollout approval before implementation.
5. **Rotation, unavailability, and legacy.** Distribute a new key to all readers before marking it active for writes. Keep old material available until all retry windows referencing it have closed, with deployment and clock-skew margin. A missing key, mismatch, or inconsistent row fails closed without a new access token, rotation or cookie update. Prefer a retryable service error for unavailable key material, with exact error mapping reserved for approval. Previously unrotated random tokens may rotate once into the new format. Already-rotated random successors cannot be reconstructed. Prefer a controlled rollout that drains old writers and their grace windows. If a legacy retry still arrives inside grace, fail closed with reauthentication required and no extra rotation. Approve that rollout behavior and its error mapping explicitly. Avoid mixed-version writes and do not roll back to a writer that can create additional successor rows.
6. **Immediate successor already rotated.** Within the predecessor's grace and eligibility checks, return the same immediate successor credential, rather than deriving or issuing the current tip. Require the successor to remain unrevoked and unexpired, and a live eligible tip in the same family. The immediate successor may itself recover its own successor within its separate grace window without another rotation. An older Web response can overwrite the cookie with this historical credential. Test this with gated out-of-order responses and cross-instance requests. A policy to suppress such responses or change client behavior requires explicit approval before altering the same-successor result. Reject invalid historical links without silently falling back to access-only success.
7. **Transport and verification.** Keep Web's HttpOnly cookie and CSRF/Origin checks, and return the same value via the existing mobile/API JSON field on those transports. Use only independently distinct synthetic CI fixture keys and never print them or derived values. Gate release on exact credential equality, exactly one successor and one active tip under concurrency, two instances and restart, window/expiry boundaries, revocation and account-state transitions, already-rotated successor and out-of-order delivery, legacy and missing/retired keys, hash-only persistence, and immutable absolute expiry. A security review and founder approval are required for the design, rollout/error behavior and metadata migration before production implementation.

### Post-push Actions evidence (2026-12-29)

The clean local checkout, origin tracking ref, GitHub branch and open draft PR #2 targeting `main` matched `d3386c5723b261a462207a4bf40b3aaf90201a50`. [Actions run 52434784398](https://github.com/alvinyusuf/neo-hris/actions/runs/52434784398), attempt 1, completed successfully for that PR head.

| Job | Verified Actions result |
|---|---|
| Node | Lint, Prisma generation, typecheck and build succeeded. |
| Backend integration | PostgreSQL 16, isolated `neo_hris_test`, 13/13 migrations applied and 135/135 E2E tests passed across 17 suites, including refresh eligibility. |
| Web integration | PostgreSQL 16, isolated `neo_hris_test`, 13/13 migrations applied, insert-only fixtures initialized, `E2E_SEED=0` and Chromium Playwright 7/7 passed. |
| Flutter | Analyze reported no issues and tests passed 28/28. |

These are remote CI results. The local Batch 3C.1b verification and the historical 13/13 [[TASK-UAT-001]] evidence retain their original scope. At this checkpoint the catalogue retained three FAIL dispositions. Batch 3C.1c records the subsequent decisions and verification below.

## Batch 3C.1c AUTH-P-10 and Manager scope

The local and origin-tracking HEAD, GitHub branch and open draft PR #2 to `main` matched `d3386c5723b261a462207a4bf40b3aaf90201a50` at entry. The working tree contained six pre-existing documentation changes for the previous Actions checkpoint. The four jobs of run 52434784398 were rechecked as successful. The counts in that checkpoint are baseline CI evidence only.

### Decisions and implementation

- D-057 approves deterministic immediate-successor recovery and `503 AUTH_REFRESH_UNAVAILABLE`. D-058 amends the list restriction in D-031 and retains direct-report detail access. See [[DECISION-REGISTER]] and [[AUTHENTICATION-ARCHITECTURE#Successor derivation and recovery]].
- Refresh binds the versioned derivation context to the tenant, user, family and both session rows under the existing transaction lock order. It verifies the stored hash against the reconstructed credential and only returns after commit. An eligible retry preserves the persisted session state. The new migration adds nullable positive `sessions.refresh_derivation_key_version`. Login credentials remain random and persistence remains hash-only.
- The dedicated key ring is configured at startup. Readers receive keys before writers activate a new version. Temporary key unavailability preserves the family and cookies. Legacy recovery failures and integrity failures require reauthentication for the affected family. Integrity diagnostics record only a scoped reason.
- Web applies the committed successor cookie expiry and retains HttpOnly and CSRF. Web and mobile preserve session state on canonical 503. Bootstrap offers manual retry. Web logout allows one expiry recovery and retry, and reports a failed logout without claiming success.
- Manager list scope uses the existing own-record permission. Search, status, department and cursor restrictions intersect that scope. Direct-report detail continues to use the existing permission. Direct-report listing remains outside MVP.

### Local verification and review

- The earlier reproducible divergence was three family rows after a grace retry. The corrected concurrent test returns two successful responses with the same credential and family ID, two family rows and one active tip. Independent API readers and a restarted reader recover the same committed credential. The focused run passed 70/70 in four suites on a fresh isolated database. It also covered preserved session timestamps, key lifecycle, missing-key 503 on API and Web, malformed chain and hash state, legacy, account state, revocation, and Manager list and detail scope. Startup and derivation unit tests passed 23/23.
- Prisma generate and validate passed. The fresh focused, backend and Web databases each replayed 14/14 migrations. The compatibility check compared two populated legacy rows before and after upgrade from the 13-migration baseline. Existing row values matched, both key versions remained null, and the new constraint rejected zero.
- Full backend E2E passed 142/142 across 17 suites on a fresh database separate from the focused run. API typecheck and build, Web production build, and Flutter analyze passed. Full Flutter tests passed 31/31.
- Full Chromium Playwright passed 9/9 against the built API and Web, with insert-only fixtures and `E2E_SEED=0`. One browser test held a committed response while a later response advanced the cookie, then recovered the newer successor after release. It also verified expiry retry on logout and denied access tokens from the response held across logout. The second test verified canonical 503 with the cookie preserved and a single user-initiated restore. The first full browser run exposed a shared demo login identity collision across workers and an ambiguous alert locator. A single worker and a locator scoped to the page content fixed the harness. The final run used a fresh database.
- Independent security review covered derivation, key lifecycle, transaction atomicity, migration, legacy behavior and the transport. It identified one Medium Web logout issue when the bearer had expired and one cookie contract wording mismatch. Both were corrected. The reviewer found no unresolved Critical, High or Medium finding on re-review.

The three affected catalogue scenarios pass on local evidence. [[QA-SCENARIO-TRACEABILITY]] holds the scenario-level dispositions. Historical UAT remains 13/13 on its own environment. No UAT database access occurred in this batch.

TASK-QA-001 stays IN_PROGRESS. The next Actions run for the exact founder-pushed SHA is verified below. A delayed HttpOnly response can restore a historical cookie. Recovery works while the relevant predecessor remains eligible inside grace. Beyond that window, existing reuse detection can revoke the family and require sign-in again. Batch 3D remains pending.

### Post-push Actions evidence (Batch 3C.1c, 2026-12-29)

The clean checkout, origin tracking ref, GitHub branch and open draft PR #2 to `main` matched `7741322e2424c305fb5ea1e52885f65e4a8e9cdc` (founder commit of Batch 3C.1c). [Actions run 52439959373](https://github.com/alvinyusuf/neo-hris/actions/runs/52439959373), attempt 1, completed successfully for that PR head. Independent QA re-verification (read-only; local Git identity plus public GitHub REST API) returned PASS for the exact SHA: local HEAD, origin tracking ref and PR head all equal, working tree clean, PR #2 still draft with clean mergeable state.

| Job | Verified Actions result |
|---|---|
| Node (lint, typecheck, build) | Lint, Prisma generation, typecheck, API unit tests and build steps succeeded. |
| Backend integration | PostgreSQL 16 isolated `neo_hris_test`; Prisma validation, 14/14 migration replay and the full E2E step succeeded (local identical-tree count: 142/142 across 17 suites). |
| Web integration | PostgreSQL 16 isolated `neo_hris_test`; 14/14 migrations, insert-only fixtures initialized, production build and the Playwright step succeeded (local identical-tree count: 9/9 with `E2E_SEED=0`). |
| Flutter (analyze, test) | Analyze and test steps succeeded (local identical-tree count: analyze clean, 31/31). |

Remote conclusions and per-step results were observed via the GitHub API. Raw job logs require repository admin rights (HTTP 403 without credentials in the verification session), so remote numeric suite counts are carried from the local runs on the identical clean tree listed above; a succeeded test step proves exit 0 on the exact SHA. Suite counts, catalogue dispositions (55 PASS, 0 FAIL, 5 BLOCKED, 241 NOT RUN, 2 NOT APPLICABLE) and historical [[TASK-UAT-001]] 13/13 remain separate evidence classes. The only check annotation was a non-blocking Node.js 20 deprecation warning (actions forced to Node 24). Batch 3C.1c is accepted as the Batch 3C.2 baseline. D-057 rollout prerequisites remain release-candidate gates: distribute the successor key ring to all readers before activating a new writer version, and drain old writers within their grace windows. See [[KNOWN-ISSUES]].

### Changed files

- Configuration: `.env.example`, `.github/workflows/ci.yml`, `apps/api/jest-e2e.config.js`, `apps/api/test/refresh-successor-fixture-env.js`.
- Backend: Prisma schema and `20261229090000_refresh_successor_key_version/migration.sql`. The auth module updates `auth.controller.ts`, `auth.errors.ts`, `auth.module.ts`, `auth.repository.ts`, `auth.service.ts`, `auth.transport.ts` and adds `refresh-successor-key.service.ts` plus its spec. E2E changes are in `auth.e2e-spec.ts`, `emp.e2e-spec.ts` and `refresh-eligibility.e2e-spec.ts`.
- Web: `app/(app)/layout.tsx`, `lib/api.ts`, `playwright.config.ts`, `e2e/refresh.spec.ts`. Mobile: `api_client.dart`, `auth_controller.dart`, `login_page.dart`, `api_client_test.dart`, `auth_controller_test.dart`.
- Contracts: [[DECISION-REGISTER]], [[HRIS-MVP-demo]], [[PERMISSION-MATRIX]], [[SRS-EMPLOYEE]], [[ADR-004-sys-security-parameters]], [[API-CONTRACT]], [[AUTHENTICATION-ARCHITECTURE]], [[BACKEND-ARCHITECTURE]], [[DATABASE-DESIGN]], [[FRONTEND-ARCHITECTURE]], [[MOBILE-ARCHITECTURE]], [[SECURITY-DESIGN]], [[SLICE-001-SYS-EMP-WEB]], `docs/03-architecture/openapi.yaml` and [[TEST-STRATEGY]].
- Evidence: this task, [[QA-SCENARIO-TRACEABILITY]], [[CURRENT-STATE]], [[ACTIVE-WORK]], [[KNOWN-ISSUES]], [[AGENT-HANDOFF]] and [[MEMORY-CHANGELOG]].

## Batch 3C.2 security, tenant isolation and transaction integrity

Baseline gate (§1) accepted: HEAD / origin / draft PR #2 head = `7741322e2424c305fb5ea1e52885f65e4a8e9cdc`; [Actions run 52439959373](https://github.com/alvinyusuf/neo-hris/actions/runs/52439959373) PASS 4/4 jobs (see Batch 3C.1c post-push evidence). Catalogue at entry: 55 PASS, 0 FAIL, 5 BLOCKED, 241 NOT RUN, 2 NOT APPLICABLE (303). §6 BLOCKED classification (BA, read-only) recorded in [[QA-SCENARIO-TRACEABILITY]] and [[KNOWN-ISSUES]] KI-014/KI-015: all five remain BLOCKED, M2/M3/M5 untouched. TC-AUD-002 semantics SA-confirmed aligned (SYSTEM = `actor_type=SYSTEM` + null `actor_user_id` + descriptive action, D-032 baseline); catalogue wording/citation corrected; disposition stays BLOCKED until QA records SYSTEM-writer test evidence (writers exist: attendance location purge, auth integrity revocation paths; `AuditService.purge()` itself emits no row).

### Probe execution (§§2–5, 2026-12-29)

QA probes in `apps/api/test/batch3c2-security.e2e-spec.ts` (15 tests, synthetic tenants A/B, disposable loopback `neo_hris_test`, 14/14 migrations): focused run **9 passed / 6 failed** — the 6 failures are the intended reds. Fresh-database full backend E2E (CI-equivalent env): **151 passed / 6 failed across 18 suites** (only new reds; all 17 pre-existing suites green). API unit **23/23**. Harness note: the coarse IP limit counts login/refresh requests, so reused databases starve co-resident suites (429 cascades observed and explained); full runs use fresh databases with per-user token caching (test-only mitigations in the new suite).

### Wave-1 fix implementation (2026-12-29, orchestrator-executed after subagent usage limits)

BE/QA subagents hit provider usage limits during wave 1; code changes were partially present in the working tree and were completed/verified by the orchestrator (no subagent result claimed for the failed runs). Local verification (disposable loopback `neo_hris_test`, 14/14 migrations applied, `DEMO_SEED=false`):

- `pnpm --filter @neo-hris/api typecheck` PASS; `pnpm --filter @neo-hris/api build` PASS.
- `pnpm --filter @neo-hris/api test` (unit) PASS **23/23**.
- Focused E2E `test/batch3c2-security.e2e-spec.ts` PASS **16/16**.
- Affected E2E (`auth`, `session-authorization`, `audit`, `emp`, `refresh-eligibility`) PASS **74/74** total across two fresh-DB runs.
- Full backend E2E `jest --config jest-e2e.config.js --runInBand` PASS **158/158, 18 suites** on a fresh disposable DB.
- `pnpm --filter @neo-hris/web typecheck` PASS. Playwright/browser E2E and Flutter were NOT rerun in this turn.

Implemented fixes (smallest, contract-aligned): **F1** — `auth.transport.ts` adds `webCsrfCookie` (same-value, not rotated) and `auth.controller.ts` re-issues it on successful Web refresh with `Expires = refreshExpiresAt` (committed successor expiry); no cookie mutation on 403/401/503. **F2** — logout clears Web cookies only after `await auth.logout()` succeeds. **KI-018 / login+logout audit (founder-approved wave-2 scope applied minimally)** — `changePassword` now records `auth.password.changed` + per-revoked-family `auth.session.revoked` (reason `password_changed`, revokedFamilyCount) inside the same transaction, actor/tenant scoped, no secrets (`auth.repository.ts` / `auth.service.ts`). Logout records `auth.logout` in the revocation transaction when rows are revoked. Login success records `auth.login.succeeded` in `createLoginSession` tx; login failure records `auth.login.failed` (reason category only, no secrets) while preserving D-051 attempt ordering (`auth.service.ts`). Token-refresh audit remains **DEFERRED** per founder decision (KI-019).

Test adjustments (disclosed): `batch3c2-security.e2e-spec.ts` grace-recovery assertion compares to the immediate successor (S1) per D-057 (not the later tip S2); TC-AUTH-052 metadata assertion checks `revokedFamilyCount`/`password_changed` (matches recorded shape); TC-AUD-009 attendance commit-side aligned to SA ruling (no attendance audit row required; atomicity proven by rollback case). `refresh.spec.ts` moved CSRF-clear assertion before held-response release (F1 same-value resurrection is legitimate; server revocation remains the evidence). 6 existing e2e suites gained mechanical `auditLog.deleteMany` cleanup before `tenant.deleteMany` because new required auth audit rows block tenant deletion (cleanup-only, no behavior assertion change). Not yet executed: Playwright full gate, Flutter gate, and a dedicated TC-AUD-004/TC-AUD-009 auth-subscope login/logout audit-row assertion suite (code path exists; evidence still to be recorded).

Confirmed defects (reproduce-first; BE fix wave in flight, see [[KNOWN-ISSUES]] KI-016/KI-017/KI-018):

- **F1 (Medium):** Web refresh never re-issues the CSRF cookie (`webRefreshCookie` re-issues only `refresh_token`). Day-8 omission simulation on an eligible, untouched family → `403 AUTH_FORBIDDEN`; near-cap response carries refresh cookie at/below cap with no CSRF cookie. SA-approved fix: same-value CSRF re-issue on each successful Web refresh, `Expires` = committed successor expiry (never recomputed `now+7d`, never beyond the absolute cap). The `503`-sets-no-cookie invariant already holds and must be preserved.
- **F2 (Medium, fault-triggered):** Web logout sets clearing cookies before revocation completes. Fault-injected revocation failure observed: HTTP 500 (generic, no code) **with** both clearing `Set-Cookie` headers on the error response, family untouched and recoverable (`/me` 200), retry with same cookies 204. SA-approved fix: send clearing headers only after successful revocation; no new error code in this wave.
- **KI-018 (Medium, new):** self password change performs D-034 revocation correctly (current family kept, others revoked, `204` empty) but writes **zero** audit rows — change, revocation count/reason, actor and tenant unrecorded vs TC-AUTH-052 / AC-SYS-AUTH-18 / SECURITY §8. Fix: audit inside the change transaction mirroring the password-reset pattern, secrets-free.

Green probes with state-equality proofs (PASS registration after post-fix re-run): TC-AUTH-029/030 + TC-SYS-020 refresh matrix (negatives 403 with full session-snapshot equality; Referer fallback accepted); TC-TEN-021/022 cross-tenant mutations (employee update/status, contact delete, leave approve/reject/cancel, holiday/work-location/policy mutations, cross-tenant reset — all canonical 404, tenant-B records/balance/ledger/audit unchanged); TC-LEV-015 + TC-AUD-009 leave rollback/commit (fault after balance change → PENDING/balances/ledger/audit unchanged; success commits together); TC-AUTH-011 reset secrecy (in-harness log channels emitted essentially no application logs — deployed log pipeline not observed); TC-AUD-004/005/006 scoped secrecy (no secrets, precise GPS, or unnecessary-PII markers in inspected audit rows).

Open candidates: TC-WEB-006 NOT RUN (Secure-over-TLS code-verified only on plain-HTTP localhost; F2 blocks a complete PASS); TC-AUD-009 attendance commit-side (successful clock writes zero audit rows — SA ruling pending on whether §8 requires attendance audit, including the broader login/refresh/logout audit-absence scope question). §7 full gates (complete backend/Flutter/Playwright + builds + fresh migration replay) run after the fix wave; scenario dispositions are registered once, after green re-runs. D-057 rollout prerequisites (key ring on all readers before writer activation; drain old writers) and the new successor-key configuration requirement remain release-candidate gates.

FE verify-only (Batch 3C.2): production web client needs **no change** for F1/F2 (per-request `document.cookie` reads; logout clears in-memory session only after success; failure alert truthful with retry preserved; typecheck PASS). One test-only expectation adjustment assigned to QA: `apps/web/e2e/refresh.spec.ts:162` (post-release csrf-absence) must move inside the try block before the held response is released, since post-F1 the held 200 legitimately re-applies the same-value CSRF cookie alongside the already-accepted revoked-refresh resurrection (server-side revocation assertions remain the security evidence).

SA audit-scope ruling (Batch 3C.2 §5): successful attendance clock audit rows are **NOT required** — SECURITY §8 / BACKEND §5.4 / DATABASE §9 classes (auth/employee/leave/config) never name clock events, and `attendance_events` is itself the append-only record (D-006); only location purge is audited (counts-only SYSTEM row, implemented). TC-AUD-009 attendance side is therefore PASS-scoped-to-atomicity; candidate D-AUD009-att closed as not-a-defect. By contrast login success/failure, token refresh, and logout audit rows **are required** by SECURITY §8:104 / AUTH §9:443-448 / AUTH §4.5:257-259 — and absent in code (login writes only the `auth_attempts` ledger, which is lockout mechanics, not an equivalent audit trail: no user/session/request attribution, 30-day cleanup vs 365-day audit retention; refresh/logout have no equivalent at all). Status caveat recorded: requiring texts are proposed-status documents and the D-032 baseline mandates audit fields/integrity/retention without enumerating an event list, so SA sequences logout+login as fix-now wave-2 candidates and refresh (volume + D-057 grace-recovery no-write interaction) as deferred pending founder decision ([[KNOWN-ISSUES]] KI-019). TC-AUD-004 becomes PARTIAL (reset verified secret-free; login NOT RUN — vacuous truth rejected; change governed by D-034). Founder decision recorded (via founder question flow): login success/failure + logout audit rows REQUIRED → fix-now wave-2 (logout audit inside the revocation transaction; login audit success/failure with D-051 attempt ordering preserved; fields/actor per AUTH §9; never secrets). Token-refresh audit DEFERRED pending founder decision (volume/365d retention vs D-057 grace-recovery no-write invariant). Attendance clock audit NOT required (PASS-scoped-to-atomicity). Founder decision recorded via question flow; no new decision registered. TC-AUD-004 becomes PARTIAL (reset verified secret-free; login NOT RUN — vacuous truth rejected; change governed by D-034). Founder decision requested via orchestrator before wave-2 scope is committed.

### Wave-1 checkpoint on 506de8b

On 2026-12-29, local HEAD, the remote-tracking ref and draft PR #2 matched `506de8b918cce590d1f996c758f70a7beea6b294`. The initial worktree was clean. This supersedes the earlier uncommitted snapshot. [Actions run 52467200886](https://github.com/alvinyusuf/neo-hris/actions/runs/52467200886) passed all four jobs on that exact SHA. The backend log reports 158/158 tests across 18 suites. Chromium passed 9/9, including both refresh.spec.ts cases.

Local browser verification on the same application code passed Prisma generation/validation and a 14/14 migration replay on a fresh loopback-only PostgreSQL 16 container verified as `neo_hris_test`. Insert-only fixtures, API build and production Web build passed. API 3301 and Web 3300 reached HTTP 200 for health and login. `pnpm --filter @neo-hris/web test:e2e` with `E2E_SEED=0` passed 9/9 (12.7 seconds), including both refresh cases.

Independent reviewer completed a read-only review of `7741322..506de8b` and reported no Critical or High findings. The open findings are:

| Severity | Finding | Follow-up evidence |
|---|---|---|
| Medium | An audit-only write failure can skip per-IP failure bookkeeping on invalid credentials (auth.service.ts:96-103; D-054). | Fault-inject the audit write and verify IP bookkeeping and the approved response semantics. |
| Medium | Password change selects families separately from the bulk revocation. A concurrent login can add a family to the update after selection (auth.repository.ts:153-189). | Verify audit family IDs and count against the actual modified rows under concurrency. |
| Medium | Login success/failure omit request ID, unknown login lacks a pseudonymous identity reference, and logout stores family ID where AUTH section 9 lists session ID. | Validate attribution against the founder-approved audit scope and assert persisted actor, tenant, request and session fields without secrets. |
| Low | Password-change comments/test/task records cite D-052. [[DECISION-REGISTER]] D-034 governs password-change audit and family revocation; D-052 governs M2/M5. | Reconcile the cited code and task labels with the approved register before closing KI-018. M2/M3/M5 retain their accepted dispositions. |
| Low | TC-AUTH-052 lacks exact audit assertions. TC-AUD-004 and TC-AUD-009 lack direct login/logout audit-row evidence and an audit-write failure rollback test. | Assert row count and reasons, correct attribution and absence of secrets. Inject audit failure after session creation/revocation and verify rollback. |

[[QA-SCENARIO-TRACEABILITY]] records six new PASS dispositions and the executed SYSTEM portion of TC-AUD-002. USER attribution is exercised for leave approval and reset. The client-supplied actor criterion still needs direct evidence, so the scenario moves from BLOCKED to NOT RUN. TC-AUD-004/009 remain NOT RUN with partial evidence. HTTPS Secure-cookie behavior still needs a browser assertion. Refresh audit stays deferred under KI-019, and D-057 key distribution and writer drainage remain release gates.

TASK-QA-001 remains IN_PROGRESS. Batch 3D planning is pending until the Wave-1 audit findings and remaining scenario criteria have been triaged. Use the table above as the carry-forward list for planning. No production behavior or release authorization changed in this checkpoint.

### Batch 3C.2 closure verification

On 2026-12-29, local HEAD, the remote-tracking branch and draft PR #2 matched `506de8b918cce590d1f996c758f70a7beea6b294`. [Actions run 52467200886](https://github.com/alvinyusuf/neo-hris/actions/runs/52467200886) passed all four jobs. Job logs confirm API unit 23/23, backend E2E 158/158 in 18 suites, Chromium 9/9, Flutter 31/31 with analyze clean, and Prisma replay 14/14. This is remote evidence for the baseline. The corrections below were verified locally.

**Independent review.** The read-only baseline review found 0 Critical, 0 High, 4 Medium and 2 Low. It verified F1 same-value renewal against committed expiry, F2 revoke-before-clear, tenant mutation denials and unchanged state, rollback coverage, and secret-free audited fields. The six existing-suite cleanups delete audit rows only for fixture tenants, before deleting the tenants. The reviewer independently rechecked the closure code and found no open Critical, High or Medium implementation defect in scope. The anonymous audit representation is a contract gap.

**Targeted corrections and evidence.**

- Login-failure audit fault injection reproduced the IP counter staying at 19 while D-051 finalized the invalid-credential attempt and released its lease. Now the account finalization and IP count precede the audit write. With the injected fault the request still fails closed with a generic 500, the IP counter reaches 20, and the next request gets 429 with Retry-After and no new account attempt. Ordinary known and unknown invalid logins return the same 401. The IP thresholds and D-051 attempt semantics retain their approved values.
- D-034 governs KI-018. D-052 is the authoritative M2/M5 decision. Password change now derives its audit family set from the revocation statement's returned rows. The test checks two distinct affected families including a rotated predecessor, preserves the current and previously revoked families, and verifies that failures roll back the password, session and audit writes. Password change and family records share a server-generated request ID.
- Login success and known/unknown failure audit records use the server-generated D-051 attempt ID as request correlation. Logout uses the guarded live session ID and retains family attribution. Faults injected after the audit write roll back both the audit and the business state for login success and logout. A rolled-back session creation retains the earlier account attempt outcome for the credential evaluation. A failed Web logout emits no cookie clears.
- The Batch 3C.2 suite checks loopback PostgreSQL and the exact URL database with the existing guard, confirms `current_database()` before fixture writes, skips cleanup if verification fails, and clears only its synthetic IP buckets. The real SYSTEM retention writer acts database-wide, so execution requires a fresh isolated database.

**Verification.** Fresh isolated PostgreSQL cases replayed 14/14 migrations. Focused Batch 3C.2 E2E passed 20/20, full backend E2E passed 162/162 in 18 suites, and Chromium passed 9/9 against the rebuilt API and Web with insert-only fixtures and `E2E_SEED=0`. Repository lint/typecheck, API unit 23/23, API and production Web builds, and `git diff --check` passed. The first full run failed to compile the existing refresh/logout race mock because it omitted the new session ID parameter. Forwarding that parameter preserved the race test and the fresh full rerun passed. Flutter evidence is from exact-SHA CI. The local capture checks in-process log channels only, with production pipeline verification still open.

**Disposition and release.** [[QA-SCENARIO-TRACEABILITY]] records 65 PASS, 0 FAIL, 4 BLOCKED, 232 NOT RUN and 2 NOT APPLICABLE across 303 scenarios. This adds TC-AUD-002, TC-AUD-004, TC-AUD-009 and TC-AUTH-052 to the six Wave-1 PASS additions. TC-AUD-002 combines the real SYSTEM record with USER attribution against a forged client actor. The four founder-dependent blocks remain TC-ATT-013, TC-ATT-018, TC-LEV-033 and TC-EMP-037.

AUTH §9 calls for an anonymous email pseudonym for unknown identities. AUD-P-02 and the current schema offer USER/SYSTEM with a nullable actor ID and define no anonymous actor representation or audit pseudonym derivation/retention. The current unknown row has a null actor reference, a safe reason and request correlation. Founder/SA must settle the representation and derivation within the existing privacy rules before claiming full attribution compliance. TC-WEB-006 still needs HTTPS Secure-cookie evidence. Token-refresh audit remains deferred per founder decision, and D-057 key distribution and writer drainage remain release gates.

TASK-QA-001 stays IN_PROGRESS. Recommend founder review of this local delta and exact-SHA CI verification after an authorized push before starting Batch 3D. Review the anonymous audit gap and the remaining founder decisions for the intended release milestone. This session performed no Git publishing or UAT operations.

## Batch 3D release candidate verification

**Verdict: NOT READY.** The required HR dashboard is absent, and current-build physical Android acceptance over trusted HTTPS is unexecuted. The dashboard is an explicit MVP requirement in [[HRIS-MVP-demo]] sections 2, 3 and 8. A logged-in HR Admin received HTTP 404 on `/dashboard`. The Web build and navigation have no dashboard entry and the API reporting module is an empty scaffold. The independent reviewer classifies the scope defect High. Review found no Critical defect, no demo-blocking Medium defect, and no new tenant isolation or session security regression in the bounded scope. The dashboard implementation is outside this verification batch. Independent re-review confirmed the verdict, the 303-row reconciliation, and the scope of the logging and TLS evidence. The launcher relies on API startup validation for successor keys. The missing dedicated launcher preflight is a non-blocking usability limitation.

### Verified baseline and environment

On 2026-12-29, the working tree started clean. Local HEAD, `origin/qa/mvp-stabilization`, and the GitHub branch attached to open draft PR #2 matched `3efbe25157336dce530c8444d91b610b3decb480`. [Actions run 52478744067](https://github.com/alvinyusuf/neo-hris/actions/runs/52478744067) passed all four jobs on the exact SHA. Job logs confirm 162/162 backend E2E across 18 suites, 23/23 API unit tests, Flutter analyze clean and 31/31 tests, 9/9 Chromium, and 14/14 migrations. Batch 3C.2 is accepted on this SHA. Its established tenant/session, D-057 recovery and D-058 Manager behavior evidence carries forward.

| Verification | Result and scope |
|---|---|
| Production API and Web | Prisma validation, all 14 migrations and insert-only fixtures passed in a fresh loopback PostgreSQL 16 database verified as `neo_hris_test`. API and Web production builds passed. Compiled Nest in production mode and production Next returned HTTP 200 on health and login. |
| Local acceptance launcher | The launcher body ran in a new named Compose project with a Docker-assigned loopback port and a verified `neo_hris_test`. A local copy changed only repository and state-directory path resolution to protect existing acceptance logs and PID state. Migrations, API readiness, verified DB connection, and Web readiness passed. It reached Android discovery and exited 5 because the ADB device list was empty. Its own service processes and Compose project were stopped. |
| D-057 startup and recovery | Valid synthetic keys started the production API. Missing key ring, missing active version, malformed key ring and active version absent from the ring each exited 1 before listening and identified the relevant configuration variable. Existing exact-SHA E2E evidence covers cross-reader/restart recovery, no-write retries, and 503 without cookie or family mutation when a previous key is unavailable. No rollout was performed. |
| TC-WEB-006 | Chromium negotiated TLS 1.3 through a loopback reverse proxy with a temporary self-signed certificate accepted only by the test context. Verified Secure/HttpOnly refresh and Secure readable CSRF cookies, missing and wrong tokens rejected in the browser, and foreign Origin rejected over the same TLS endpoint using the Chromium context cookie jar. Valid refresh rotated the credential, reissued the same CSRF value with matching expiry on the wire, and logout cleared both cookies. Browser expiry comparison allows subsecond storage rounding. |
| TC-AUTH-011 | A synthetic admin reset against the built production-mode API returned empty 204 without credential cookies. The replacement hash and forced flag were verified in the disposable DB and one attributed reset audit row was present. A Nest startup message proved stdout/stderr collection was active, and the local TLS proxy emitted a status-only reset receipt. The captured channels, response and audit row excluded tested credentials and hashes. Hosted log routing, storage and processing remain unverified. |
| Physical Android | NOT RUN. Authorized ADB discovery returned an empty device list. No device was available to install the current APK, check GPS/permissions and secure storage behavior, or observe Android UI. Flutter CI and the fresh mobile HTTP transport checks have separate scope. |

### Correlated demo journey

A real Chromium HR session created one synthetic employee, assigned the seeded Manager and location, and provisioned a login. The mobile HTTP transport exercised initial login, mandatory-change enforcement and completion, the linked profile, and synthetic GPS clock IN/OUT. Chromium HR displayed both event rows and the daily summary for that employee. The same employee submitted a one-day request over mobile transport. Chromium Manager approved the exact request, the employee read APPROVED and 1 used / 0 pending / 11 available, and logout denied the prior access token. These are fresh steps 1 through 6 across the production-mode Web/API. Step 7 failed as recorded above. [[TASK-UAT-001]] remains the historical 13/13 device and Web record with its original environment and scope.

### Physical Android verification checklist

1. Connect an authorized physical Android device with USB debugging. Confirm one `device` entry in `adb devices -l`. Record model, OS, app commit and build mode. Use a fresh, isolated, verified disposable database and a synthetic tenant and employee. Apply migrations and insert-only fixtures.
2. Serve the disposable API at a device-reachable HTTPS URL with a certificate the device trusts. Build the current app from `apps/mobile` with `flutter build apk --debug --dart-define=API_BASE_URL=https://<trusted-demo-host>/api/v1` and install the resulting APK on the selected device. Verify the health URL from the device before using the app.
3. In Chromium HR, create and provision a synthetic employee and assign a manager and a work location for the test venue. Sign in on Android with the temporary credential, verify the forced-change screen, change the password, then verify the linked profile and attendance screen.
4. Grant location permission and clock in/out at the approved test venue. Verify Android confirmation, both event types and the daily summary for the same employee in Chromium HR. Record acceptance and reported accuracy without retaining precise coordinates.
5. Submit one valid working day of leave in Android. Confirm PENDING and the available balance. Approve the exact request in Chromium as the assigned Manager. Reopen the Android leave screen and verify APPROVED and the used, pending and available balances. Complete logout and confirm the prior protected view is no longer accessible.
6. When the required dashboard is available, verify the same tenant's employee count, present count, lateness and pending leave indicators in the HR browser. Record results without credentials or raw GPS. Preserve the historical UAT record separately.

### Disposition and release gates

[[QA-SCENARIO-TRACEABILITY]] now records 67 PASS, 1 FAIL, 4 BLOCKED, 229 NOT RUN and 2 NOT APPLICABLE across 303 scenarios. TC-WEB-006 and TC-AUTH-011 moved to PASS at the verified local scope. TC-WEB-005 moved to FAIL. TC-WEB-001/003/004 retain PASS with fresh correlated evidence. Physical-device evidence remains outstanding.

For the controlled demo only, TC-ATT-013 remains blocked on clock-out without clock-in behavior and repeated-event handling, TC-ATT-018 on exact radius equality, TC-LEV-033 on the approved-cancellation effective date, and TC-EMP-037 on optimistic concurrency. These limitations keep their existing founder-dependent dispositions. Preserve anonymous login audit attribution as implemented. The anonymous actor representation and pseudonym policy remains open for production, and token-refresh audit remains deferred. D-058 remains accepted.

Before any D-057 rollout, provision the versioned successor key on every reader before enabling a new writer version. Drain incompatible writers within their grace window and retain old keys through all referencing grace windows and deployment and clock-skew margins. Confirm deployment-specific HTTPS and log collection with synthetic control markers before treating local evidence as hosted production coverage. [[DEVELOPMENT]] documents the successor variables and launcher prerequisites.

TASK-QA-001 remains IN_PROGRESS pending founder acceptance and exact-SHA CI for the eventually accepted release candidate. No application code changed in Batch 3D. No staging, commit, push, merge, deployment, or access to UAT or production databases occurred.

## Batch 3D dashboard and device closure

On 2026-12-29, the working tree started clean and local HEAD, the remote-tracking branch, and the GitHub branch on open draft PR #2 matched `b01ecd1b867559cb015887d3c225aef398cf2140`. [Actions run 52482460732](https://github.com/alvinyusuf/neo-hris/actions/runs/52482460732) passed all four jobs for that SHA. The dashboard changes are local verification evidence. Batch 3D's earlier findings remain the accepted starting point.

### Dashboard scope and review

RPT now composes EMP, ATT and LEV read contracts behind `GET /api/v1/dashboard/summary`. The Web dashboard and navigation show four indicators for Company Admin and HR Admin. Manager and Employee cannot read the API or see dashboard values. The read uses the verified principal's tenant exclusively and returns `400 TENANT_CONTEXT_FORBIDDEN` for a client-supplied tenant selector in the query, header or body. The independent reviewer identified this response-contract issue and verified its correction in the final code. No remaining implementation findings were reported in the bounded dashboard scope.

Headcount includes ACTIVE, PROBATION and CONTRACT employees. Present is the distinct employee count of persisted daily rows with a first clock-in for the server's calendar date in the tenant default IANA timezone, with UTC fallback. Late is the subset flagged late in those rows. Pending is all of the tenant's requests currently in PENDING status. The dashboard matches that date against stored work dates and preserves ATT's work-location time policy under D-055. A location work date may differ from the dashboard date at a timezone boundary. See [[API-CONTRACT#Dashboard summary]].

### Verification

- On fresh verified loopback `neo_hris_test` instances, Prisma validation and replay of all 14 migrations passed. Full backend E2E passed **167/167 across 19 suites**, including five new dashboard cases for exact counts, empty data, two-tenant isolation, spoof rejection, permissions, deduplication, date boundaries and pending status through actual submission and approval.
- Repository lint and typecheck, API unit **23/23**, API/Web production builds, Flutter analyze and Flutter **31/31** passed.
- Authorized ADB discovery initially listed a physical SM-A266B. The device disconnected during the closure run and was detected again on the 2026-12-30 retry as SM-A266B running Android 17, with ADB state `device`. No device-trusted HTTPS endpoint verified against a disposable database was available. Current APK installation and the physical smoke remain **NOT RUN**. No certificate trust settings were changed. The existing [[TASK-QA-001#Physical Android verification checklist]] still governs the smoke; historical [[TASK-UAT-001]] 13/13 remains separate.

- Chromium passed **13/13** against production API/Web builds on a fresh, separately seeded disposable database with E2E_SEED=0. The initial browser run had two test-only locator failures because the Next route announcer also has an alert role. Scoping the authorization assertions to the main region resolved both on the fresh rerun.
- All seven correlated synthetic demo steps passed on a separate fresh database using Chromium HR/Manager UI and mobile HTTP transport with synthetic GPS, including mandatory password change, profile, clock IN/OUT, attendance display, leave submission, exact approval, balance reconciliation and logout. In headcount/present/late/pending order, dashboard API and visible values moved from `[2,0,0,0]` to `[3,1,1,0]` after provisioning and attendance, `[3,1,1,1]` after submission, and `[3,1,1,0]` after approval. The journey checked the persisted lateness flag and ended with 1 used, 0 pending and 11 available leave days. The Android UI and real GPS remain outside this evidence.
- The existing guarded reseed command ran only on the journey disposable target. A fresh HR session returned dashboard values to `[2,0,0,0]`; the scenario employee, account, attendance projection and leave request were absent after reset.

TC-WEB-005 moved from FAIL to PASS. KI-020 is verified locally. The catalogue has 68 PASS, 0 FAIL, 4 BLOCKED, 229 NOT RUN and 2 NOT APPLICABLE. The four founder-dependent dispositions and the existing production-readiness limitations remain recorded. Anonymous audit attribution stays open for production, refresh audit stays deferred, and D-057 rollout prerequisites still apply.

**Verdict: NOT READY FOR CONTROLLED DEMO RC.** Current-build physical Android acceptance over trusted HTTPS remains outstanding. Founder acceptance and exact-SHA remote CI for the dashboard delta are pending. TASK-QA-001 stays IN_PROGRESS. No staging, commit, push, merge, deployment, or UAT or production database operations occurred.

## Final physical Android acceptance

**Verdict: READY FOR CONTROLLED DEMO RC.** On 2026-12-30 the working tree started clean, and local HEAD, the remote-tracking branch and GitHub draft PR #2 head matched `51393592eba962f5586f9871f712d08c7ce57e72`. [Actions run 52662179580](https://github.com/alvinyusuf/neo-hris/actions/runs/52662179580) passed all four jobs for this SHA, including backend 167/167, Chromium 13/13 and Flutter 31/31. KI-020 and the separately verified synthetic 7/7 journey remain accepted.

### Environment and TLS evidence

- Authorized physical Samsung SM-A266B, Android 17, ADB state `device`. Built the current Flutter checkout as a separate debug QA application, `com.neoprism.neo_hris_mobile.acceptance`, with a temporary test harness. APK SHA-256 `736b95a66a524ed1cf53bc72461d5ae9e8b6fe6c641998bc2dc372a42a4f1dc8`. Normal application TLS behavior and the existing device app and data were preserved.
- Verified PostgreSQL `current_database() = neo_hris_test` on a new loopback-only disposable instance. Replayed 14/14 migrations and inserted synthetic fixtures. Production API and Web builds passed, health and login returned 200, and all API, browser and proxy listeners were verified loopback-only.
- Used temporary ADB reverse mappings and a 24-hour QA CA and server certificate with IP SAN `127.0.0.1`. The debug-only Dart SecurityContext trusted only that QA CA and retained chain and hostname verification. The device reported `valid=PASS unknown_ca=PASS hostname_mismatch=PASS`: valid health returned 200, an untrusted CA was rejected, and a QA-CA-signed certificate with a mismatched SAN was rejected. Both negative probes required HandshakeException before login became available. No system trust modification, public listener, or certificate-validation bypass was used. This verifies temporary local QA TLS. Hosted production TLS and log infrastructure remain separate release checks.

### Correlated physical demo journey

| MVP step | Observed result |
|---|---|
| 1. HR creates employee and account | Real Chromium HR created and assigned a synthetic employee and provisioned a temporary credential with mandatory password change. |
| 2. Android authenticates and records GPS attendance | Real UI showed forced password change, then opened Beranda after the API returned 204. Profil showed the matching synthetic name, NIP and EMPLOYEE role. Founder granted Precise location. Initial clock-in was correctly rejected outside seeded Demo HQ. The center of that disposable location was aligned to the observed physical fix, keeping the approved radius and accuracy limits. Android then displayed IN and OUT confirmations, each HTTP 201, with persisted GPS accuracy 12.7 m each. No precise coordinates were retained in this record. |
| 3. HR sees attendance | Real HR browser showed the same employee's two event rows and daily projection with IN/OUT. Dashboard was 3 employee / 1 present / 1 late / 0 pending. |
| 4. Employee requests leave | Real Android submitted one working day, 2026-12-30. Android showed PENDING and 11 days available. HR dashboard pending increased to 1. |
| 5. Manager approves | Assigned Manager used Chromium to approve the exact submitted request. Committed balance was 12 entitlement, 1 used, 0 pending and 11 available. |
| 6. Employee sees decision and balance | After refresh, actual Android showed APPROVED, one working day and 11 available. Pending had already reserved that day under D-007. |
| 7. HR sees dashboard | Final real HR dashboard showed 3 employee / 1 present / 1 late / 0 pending. Android logout returned 204 and showed Masuk; all three associated session rows were revoked. |

Physical journey **7/7 PASS**. No new Critical or High blocker observed. Historical [[TASK-UAT-001]] 13/13 and the earlier synthetic 7/7 remain separate. The QA package, its USB mappings, QA processes, disposable database, certificates and keys, synthetic credentials, logs and temporary build artifacts were removed. Verified the original app remained installed. Production and UAT databases were not accessed.

[[QA-SCENARIO-TRACEABILITY]] now counts 70 PASS, 0 FAIL, 4 BLOCKED, 227 NOT RUN and 2 NOT APPLICABLE. TC-MOB-001 and TC-MOB-005 moved to PASS and TC-MOB-002/004 gained fresh evidence. The four founder-dependent blocks, deferred refresh audit, production anonymous attribution policy gap and D-057 rollout requirements retain their dispositions.

TASK-QA-001 stays IN_PROGRESS pending founder final acceptance and exact-SHA verification of the eventual committed record. This technical readiness verdict covers the controlled demo. This session performed no staging, commit, push, merge, or deployment.

## Founder acceptance and final CI gate

**DONE for the controlled MVP demo only.** On 2026-12-30 the founder accepted KI-020 closure, the 7/7 physical Android and synthetic journeys, both positive and negative local QA TLS checks, and the absence of open Critical/High findings in demo scope. The catalogue remains 70 PASS, 0 FAIL, 4 BLOCKED, 227 NOT RUN and 2 NOT APPLICABLE. TC-ATT-013, TC-ATT-018, TC-LEV-033 and TC-EMP-037 retain their BLOCKED dispositions. See [[DECISION-REGISTER#Controlled demo release approval]].

Local HEAD, origin/qa/mvp-stabilization and draft PR #2 head matched `f903d93f8d6d9d3178717bf8ac6eb8c5af27610e` on a clean starting tree. [Actions run 52705393261](https://github.com/alvinyusuf/neo-hris/actions/runs/52705393261) completed successfully on that SHA with 4/4 jobs. Node lint/typecheck/build, backend integration, Chromium integration and Flutter analyze/test all succeeded. The merge-readiness verdict applies to the verified SHA for the controlled demo. PR #2 remains open and draft for manual handling.

Production TLS, hosted logging, refresh audit policy, anonymous audit attribution and D-057 rollout prerequisites are outside this approval. This closure changed documentation only. No application QA expansion, staging, merge, deployment, production database access or UAT database access occurred.

## Historical Slice 1 task definition (2026-12-18)

The following original task definition and progress log record the pre-merge scope.

## Objective
Execute the Slice 1 test suite against real PostgreSQL and report reproducible evidence.

## Context and source documents
[[TEST-STRATEGY]], [[SRS-EMPLOYEE]], [[SRS-ATTENDANCE]], [[SRS-LEAVE]], [[PERMISSION-MATRIX]], [[API-CONTRACT]].

## Scope
Integration harness with PostgreSQL; SYS auth/tenant/RBAC/audit cases; EMP CRUD; cross-tenant and role negatives; web E2E; contract drift. Record command, environment, date, result. Do not mark scenarios passed without execution.

## Exclusions
Attendance/Leave feature execution (not in Slice 1), Flutter device tests (blocked).

## Dependencies
TASK-EMP-001, TASK-WEB-002, Docker/PostgreSQL available.

## Delegation
| Agent | Responsibility | Expected output |
|---|---|---|
| qa | Harness + execution | Test report |
| reviewer | Independent verification | Findings |

## Acceptance criteria
- [ ] All Slice 1 happy-path and negative tests executed with recorded evidence.
- [ ] No Critical/High defect unresolved.
- [ ] Traceability SRS → AC → TC maintained.

## Files expected to change
`apps/api/test/**`, `apps/web/e2e/**`, `docs/05-quality` evidence records.

## Verification plan
Repeatable command documented; results attached.

## Decisions / assumptions
No claim of passing without observed output.

## Progress log
- 2026-12-18: Task record created; blocked until scaffold acceptance and Docker availability.

## Final report
See [[TASK-QA-001#Founder acceptance and final CI gate]].

## Related documents
[[SLICE-001-SYS-EMP-WEB]], [[TEST-STRATEGY]].
