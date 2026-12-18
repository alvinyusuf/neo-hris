---
id: ADR-003
type: architecture-decision
status: proposed
owner: SA
created: 2026-12-17
updated: 2026-12-17
tags: [hris, architecture, adr, api]
---

# ADR-003 — API contract conventions

## Status

Proposed. Technical decision by SA, pending reviewer/founder confirmation where it constrains web and mobile consumers. The authentication error vocabulary has been consolidated into the single registry in [[API-CONTRACT]] §7.

## Context

The MVP is a modular monolith consumed by a Next.js web app and a Flutter mobile app (D-003, D-010). Both clients need one stable, explicit contract. Earlier drafts left API conventions open; the SRS documents, the permission matrix, and the tenant-isolation decision (D-009) now require concrete rules for versioning, errors, pagination, and contract maintenance. Flutter cannot share TypeScript code, so OpenAPI is the integration boundary ([[HRIS-basic-knowledge]] §9).

## Decision drivers

- Two heterogeneous clients (TypeScript web, Dart mobile) must agree on one contract.
- Tenant isolation and authorization errors must be unambiguous and testable.
- Contracts must not drift from the implementation.
- MVP speed: conventions must be simple, not a framework of their own.
- Future compatibility without a redesign.

## Options considered

### Option A — Path versioning + RFC 9457 + cursor pagination + generated OpenAPI with drift gate (chosen)

- Version in the path: `/api/v1`.
- Errors as Problem Details (`application/problem+json`) with a `code` extension.
- Cursor pagination.
- OpenAPI generated from NestJS decorators, committed, and diff-checked in CI.

### Option B — Header/media-type versioning + custom error envelope + offset pagination + hand-written OpenAPI

- Version via `Accept: application/vnd.hris.v1+json`.
- Custom `{ success, error }` envelope.
- `page`/`pageSize` pagination.
- Hand-maintained spec.

### Option C — Hybrid: path versioning + custom envelope + offset pagination

## Decision

Adopt **Option A**:

1. **Path versioning** `/api/v1`. Breaking changes require a new path version or an approved deprecation window. Additive changes are non-breaking.
2. **Problem Details (RFC 9457)** for every error response, with extension members `code` (stable domain code), `trace_id`, and `errors[]` for field validation. No `{ success: false }` wrapper. The error registry in [[API-CONTRACT]] §7 is the single source of code values; other documents reference it and do not redefine codes.
3. **Cursor pagination** for collections: `limit`, `cursor`; response `{ data, pagination: { next_cursor, has_more } }`. Cursors are opaque and sorting is deterministic.
4. **Generated OpenAPI with a drift gate**: `openapi.yaml` is generated from NestJS DTO/controller decorators, committed to `docs/03-architecture/`, and CI fails if the regenerated spec differs from the committed one. Flutter types are generated from the same spec.
5. **Tenant is never client-supplied**: `tenant_id` in body/query/header is rejected with `TENANT_CONTEXT_FORBIDDEN` (D-009), rather than silently ignored, so tests are deterministic.
6. **Idempotency** via `Idempotency-Key` header on attendance clock endpoints, persisted under a tenant/employee unique constraint.

## Consequences

### Positive

- Familiar REST shape; path versioning is easy to route and document.
- RFC 9457 is standard, machine-readable, and avoids inventing an envelope.
- Cursor pagination is stable under inserts and avoids duplicate/skipped rows.
- Drift gate makes the contract trustworthy for Flutter code generation and contract tests.
- Explicit rejection of tenant context makes negative tests (NT-09) deterministic.

### Negative / trade-offs

- Path versioning duplicates routes if a v2 ever ships.
- Problem Details requires discipline to keep `code` values stable and documented.
- Cursor pagination is harder to jump to an arbitrary page; admin UIs must be designed for "next" navigation.
- Generated specs require decorator hygiene; the drift gate adds a CI step.
- Rejecting (rather than ignoring) tenant fields may break naive clients, but only ones violating D-009.

## Security and operational impact

- Error responses must not leak whether a cross-tenant resource exists: `404` for out-of-scope identifiers, `400` only for an explicitly supplied tenant field.
- `trace_id` supports incident correlation without logging personal data.
- The access token is a Bearer JWT; refresh-token transport differs by client (web httpOnly cookie, Flutter secure storage) per D-008.
- Precise location and personal data are never placed in error `detail` or logs.

## Migration / rollout plan

- No existing API, so no migration. The checked-in `openapi.yaml` is the design baseline; once the backend exists, the generated spec replaces it and the drift gate activates.
- Clients adopt the conventions from the first endpoint. Breaking deviations require revisiting this ADR.

## Related documents

- [[API-CONTRACT]]
- [[SYSTEM-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[SECURITY-DESIGN]]
- [[TENANT-ISOLATION-ARCHITECTURE]]
- [[PERMISSION-MATRIX]]
- [[DECISION-REGISTER]]
- [[TEST-STRATEGY]]
- [[TEMPLATE-ADR]]
