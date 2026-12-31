---
id: PROJECT-CONTEXT
type: persistent-memory
status: approved
owner: orchestrator
updated: 2026-12-31
tags: [project-context, memory]
---

# Project Context

## Stable identity
- Product: Neora, the HRIS owned by NEOPRISM (D-059). See [[NEORA-PRODUCT-IDENTITY]].
- Technical repository: `alvinyusuf/neo-hris`. Preserve existing identifiers and historical evidence.
- Objective: deliver the scoped HRIS MVP demo first, with a credible path toward a commercial product.
- Product vision/modules: [[HRIS-basic-knowledge]].
- MVP boundary/demo journey: [[HRIS-MVP-demo]].

## Technical baseline
- Backend: NestJS; web: Next.js; mobile: Flutter.
- Database: PostgreSQL; ORM: Prisma; architecture: modular monolith.
- API contract direction: OpenAPI.
- These are current documented assumptions. D-002 (modular monolith) and D-003 (stack) were confirmed by the founder on 2026-12-17 via D-020/D-021; changes require founder approval. See [[SYSTEM-ARCHITECTURE]] and [[DECISION-REGISTER]].

## Product constraints
- MVP demo covers employee creation, mobile GPS attendance, HR attendance view, leave request, manager approval, employee status/decision, and HR dashboard summary.
- Payroll and broader HR Administration are outside current MVP unless explicitly approved.
- Indonesian HR compliance is relevant to longer-term product vision; do not expand MVP scope without approval.

## Approved initialization constraints (2026-12-17)
- MVP boundary is approved with Annex A; no scope expansion without founder approval.
- MVP roles: Company Admin, HR Admin, Manager, Employee; Super Admin deferred.
- Attendance/leave demo values are configurable demo configuration, not legal policy.
- Documentation language: Bahasa Indonesia for product/business, English for engineering.
- Flutter ESS is owned by `mobile-engineer`; Next.js web by `fe`.
- Decision IDs and details: [[DECISION-REGISTER]].
- SYS security defaults live in [[ADR-004-sys-security-parameters]]; D-032 approved them as the MVP baseline, still configurable and not a legal guarantee.
- First vertical slice: SYS + EMP identity on web (D-027); development still requires founder authorization.

## Working principles
- Figma was used for initial visual exploration only. Neora development is now code-first. Existing approved assets, design specifications, and static references are sufficient. Do not require Figma authoring, Figma access, or Figma verification in subsequent development tasks. Only a new explicit founder decision may restore Figma. See D-070 in [[DECISION-REGISTER]].
- Build against approved requirements/contracts, not assumptions.
- Enforce tenant isolation, backend authorization, input validation, and privacy by design.
- Keep business rules out of UI components.
- Repository files are persistent project memory; fresh sessions must load them.
- Memory summaries never override authoritative requirements, architecture docs, decisions, or evidence.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Recorded the company, product and technical repository distinction. | orchestrator |
| 2026-12-31 | Recorded D-070 as a durable project constraint. | orchestrator |
