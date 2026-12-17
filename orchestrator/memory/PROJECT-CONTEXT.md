---
id: PROJECT-CONTEXT
type: persistent-memory
status: approved
owner: orchestrator
updated: 2026-12-17
tags: [project-context, memory]
---

# Project Context

## Stable identity
- Project: Neoprism HRIS.
- Objective: deliver the scoped HRIS MVP demo first, with a credible path toward a commercial product.
- Product vision/modules: [[HRIS-basic-knowledge]].
- MVP boundary/demo journey: [[HRIS-MVP-demo]].

## Technical baseline
- Backend: NestJS; web: Next.js; mobile: Flutter.
- Database: PostgreSQL; ORM: Prisma; architecture: modular monolith.
- API contract direction: OpenAPI.
- These are current documented assumptions; changes require founder approval. See [[SYSTEM-ARCHITECTURE]] and [[DECISION-REGISTER]].

## Product constraints
- MVP demo covers employee creation, mobile GPS attendance, HR attendance view, leave request, manager approval, employee status/decision, and HR dashboard summary.
- Payroll and broader HR Administration are outside current MVP unless explicitly approved.
- Indonesian HR compliance is relevant to longer-term product vision; do not expand MVP scope without approval.

## Working principles
- Build against approved requirements/contracts, not assumptions.
- Enforce tenant isolation, backend authorization, input validation, and privacy by design.
- Keep business rules out of UI components.
- Repository files are persistent project memory; fresh sessions must load them.
- Memory summaries never override authoritative requirements, architecture docs, decisions, or evidence.
