---
id: ARCH-API-001
type: api-contract-index
status: proposed
owner: SA
created: 2026-12-15
updated: 2026-12-15
tags: [hris, api, openapi]
---

# API Contract Index

## 1. Source of truth
The OpenAPI document generated/maintained with the backend is the machine-readable contract. This Markdown file explains contract ownership and links to domain requirements. Do not invent endpoints before the SRS and API design are ready.

## 2. Contract rules
- Define request, response, validation, error, authentication, and authorization semantics.
- Use stable, explicit status and enum values.
- Document pagination, filtering, sorting, and time formats.
- Ensure tenant identity is derived/validated server-side; do not trust arbitrary client tenant IDs.
- Coordinate breaking changes with all web/mobile consumers.
- Generate or synchronize Flutter client types from OpenAPI where practical.

## 3. MVP API domains
- Authentication/users: [[HRIS-MVP-demo]]
- Organization and employee: [[HRIS-MVP-demo]]
- Attendance: [[BRD-ATTENDANCE]] and future [[SRS-ATTENDANCE]]
- Leave: [[BRD-LEAVE]] and future [[SRS-LEAVE]]
- Dashboard: [[HRIS-MVP-demo]]

## 4. Contract change checklist
- [ ] BA requirement and acceptance criteria updated.
- [ ] SA API design updated.
- [ ] Backend DTO, validation, controller/service, and OpenAPI updated.
- [ ] Web/mobile consumers identified and updated.
- [ ] Contract and integration tests updated.
- [ ] [[INDEX]] and related links updated.

## Related documents
- [[SYSTEM-ARCHITECTURE]]
- [[DATABASE-DESIGN]]
- [[BRD-ATTENDANCE]]
- [[BRD-LEAVE]]
