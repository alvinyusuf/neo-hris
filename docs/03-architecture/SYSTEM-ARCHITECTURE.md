---
id: ARCH-SYSTEM-001
type: system-architecture
status: proposed
owner: SA
created: 2026-12-15
updated: 2026-12-15
tags: [hris, architecture]
---

# System Architecture

## 1. Context
HRIS is a web + mobile application backed by a central API and PostgreSQL database. The product direction proposes hosted multi-tenant and self-hosted deployment models. See [[HRIS-basic-knowledge]].

## 2. Proposed stack
- API: NestJS
- Web: Next.js
- Mobile: Flutter
- Database: PostgreSQL
- ORM: Prisma
- Optional Redis/BullMQ only when background jobs/notifications are required.
- Object storage compatible with S3 is proposed, not yet mandatory.

## 3. Architecture style
Modular monolith: one backend deployable with explicit internal module boundaries. Do not introduce microservices without a documented decision.

## 4. Logical modules
- SYS: identity, users, roles, tenant/company configuration.
- ORG: departments, positions, work locations.
- EMP: employee records.
- ATT: attendance.
- LEV: leave.
- ESS: employee-facing experience across employee/attendance/leave capabilities.
- RPT: dashboard/reporting.

HRA and PAY are later product modules, not MVP scope.

## 5. Dependency direction
Follow module dependencies in [[HRIS-basic-knowledge]]. Cross-module interaction should use module services or explicit events/contracts, not direct writes into another module's tables.

## 6. Deployment views
- Hosted: provider-managed multi-tenant deployment.
- Self-hosted: client-managed or contractually agreed single-tenant deployment.
Detailed operations and support obligations remain open in [[HRIS-basic-knowledge]].

## 7. Cross-cutting requirements
- Tenant isolation.
- Server-side authorization.
- Audit logging for important changes.
- Synthetic demo data.
- OpenAPI as explicit API contract for web/mobile integration.

## 8. Open architecture decisions
- Confirm final tenant isolation strategy (application-level filtering, database constraints, or stronger isolation).
- Confirm auth/session/token approach.
- Confirm object storage requirement for MVP.
- Confirm deployment target and CI/CD.
- Confirm timezone and work schedule representation.

## Related documents
- [[HRIS-basic-knowledge]]
- [[HRIS-MVP-demo]]
- [[DATABASE-DESIGN]]
- [[API-CONTRACT]]
- [[SECURITY-DESIGN]]
- [[DECISION-REGISTER]]
