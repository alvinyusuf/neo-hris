---
id: KNOWLEDGE-INDEX
type: knowledge-index
status: approved
owner: orchestrator
created: 2026-12-17
updated: 2027-01-02
tags: [hris, knowledge-base, obsidian]
---

# HRIS Knowledge Index

Entry point for project knowledge. Read this first, then follow only relevant links.

## Start here
- [[PROJECT-CONTEXT]] — stable project facts and constraints.
- [[CURRENT-STATE]] — verified implementation/documentation snapshot.
- [[ACTIVE-WORK]] — active tasks, owners, blockers, next actions.
- [[AGENT-HANDOFF]] — latest cross-session handoff.
- [[MEMORY-PROTOCOL]] — rules for loading/updating persistent memory.

## Product
- [[NEORA-PRODUCT-IDENTITY]] — official identity, branding proposals and gated design roadmap.
- [[TASK-PRODUCT-001]] — reconciliation inventory and verification.
- [[TASK-PRODUCT-002]] — founder-approved brand direction, asset acceptance, and closure evidence.
- [[NEORA-DESIGN-REFERENCE]] — working visual references and evidence limits.
- [[NEORA-COLOR-PALETTE]] — Neora Color Palette V0.2 asset-verified working baseline.
- [[NEORA-UX-PARITY-PLAN]] — Web-first UX-01 and UX-02 preparation.
- [[TASK-UX-001]] — UX-01A founder acceptance and closure evidence.
- [[NEORA-WEB-FUNCTIONAL-PARITY-AUDIT]] — Web routes, priority journeys, discrepancies, and evidence scope.
- [[NEORA-WEB-FUNCTIONAL-PARITY-MATRIX]] — auditable action, permission, API, state, and QA mappings.
- [[NEORA-WEB-REDESIGN-CONSTRAINTS]] — functional constraints and presentation observations.
- [[TASK-UX-002]] — UX-01B founder acceptance and closure evidence.
- [[NEORA-MOBILE-FUNCTIONAL-PARITY-AUDIT]] — Mobile route inventory, cross-platform parity, gaps and evidence.
- [[NEORA-MOBILE-FUNCTIONAL-PARITY-MATRIX]] — Mobile action, permission, API, platform state and QA mappings.
- [[NEORA-MOBILE-REDESIGN-CONSTRAINTS]] — Android ESS V3 alignment, native constraints, and candidate NDS inputs.
- [[TASK-UX-003]] — integrated NDS V0.1 Web foundation.
- [[TASK-UX-004]] — Full Web Experience Redesign and final verification.
- [[NEORA-DESIGN-SYSTEM-FOUNDATION]] — active code-first foundation and approved architecture.
- [[NEORA-DESIGN-TOKENS]] — approved token catalog and contrast calculations.
- [[NEORA-COMPONENT-CATALOG]] — approved component families and state specifications.
- [[NEORA-PLATFORM-ADAPTATION]] — Web-first and Android design adaptations.
- [[NEORA-DESIGN-VALIDATION]] — parity traceability and accessibility evaluation plan.
- [[assets/brand/neora/README|Neora brand asset directory]] — master asset policy and ten accepted exports.
- [[HRIS-basic-knowledge]] — product vision, modules, packages, stack, deployment, Indonesian context, proposals.
- [[HRIS-MVP-demo]] — approved MVP scope with Annex A, demo journey, in/out scope, screens, tables, delivery sequence.

### Historical design records

- [[NEORA-NDS-FOUNDER-REVIEW]] — archived approval evidence for NDS V0.1 and the superseded D-069 workflow.
- [[NEORA-NDS-FIGMA-AUTHORING-GUIDE]] — superseded preflight and authoring guidance retained for history.

## Business analysis
- [[BRD-ATTENDANCE]] — attendance requirements and approved business rules.
- [[BRD-LEAVE]] — leave requirements and approved business rules.
- [[SRS-ATTENDANCE]] — attendance functional specification and acceptance criteria (proposed).
- [[SRS-LEAVE]] — leave functional specification and acceptance criteria (proposed).
- [[SRS-EMPLOYEE]] — employee identity functional specification and acceptance criteria (proposed).
- [[PERMISSION-MATRIX]] — MVP roles, permissions, object-level rules, negative tests (proposed).

## Architecture and engineering
- [[SYSTEM-ARCHITECTURE]] — modular monolith and system boundaries.
- [[AUTHENTICATION-ARCHITECTURE]] — authentication, sessions, tokens, revocation.
- [[TENANT-ISOLATION-ARCHITECTURE]] — tenant context, Prisma enforcement, isolation tests.
- [[DATABASE-DESIGN]] — ERD, entities, constraints, indexes, audit, transactions.
- [[API-CONTRACT]] — API conventions, endpoint index, error envelope.
- `docs/03-architecture/openapi.yaml` — machine-readable OpenAPI 3.1 contract.
- [[SECURITY-DESIGN]] — security/privacy baseline and controls.
- [[FRONTEND-ARCHITECTURE]] — Next.js web architecture.
- [[BACKEND-ARCHITECTURE]] — NestJS backend architecture.
- [[MOBILE-ARCHITECTURE]] — Flutter mobile ESS architecture.
- [[ADR-001-authentication-and-session]] — authentication/session decision.
- [[ADR-002-tenant-isolation]] — tenant isolation decision.
- [[ADR-003-api-contract-conventions]] — API contract conventions.
- [[ADR-004-sys-security-parameters]] — SYS auth/tenant/audit parameter defaults.
- [[SYS001-OPTION-B-CONTRACT-CLOSURE]] — Option B identity contract analysis, contradiction register, security acceptance matrix.
- [[SYS001-D019-AMENDMENT-PROPOSAL-V2]] — proposed D-019 amendment (NOT YET FOUNDER-APPROVED).
- [[SYS001-D019-AMENDMENT-PROPOSAL-V3]] — revised D-019 amendment text with error mapping, transition policy, ledger contract, and retention (NOT YET FOUNDER-APPROVED).
- [[SYS001-D019-AMENDMENT-PROPOSAL-V4]] — V4 incorporating conditional approval: error codes, T0/T2 ownership, lock order, platform security tables (CONDITIONAL APPROVAL, NOT YET OFFICIAL).
- [[SYS001-D019-AMENDMENT-V4-AUDIT]] — independent audit of V4 (PASS WITH FINDINGS; 0 High, 5 Medium, 5 Low).
- [[SYS001-SESSION-SELFREL-VERIFICATION]] — runtime evidence for the session composite self-FK and SET NULL behavior on a disposable database.
- [[SYS001-C5-ALTERNATIVE-DISPOSITION]] — C5 analysis summary and founder rejection (superseded by Option B).
- [[SYS001-FOUNDER-DECISION-MATRIX]] — consolidated SYS-001 founder decision preparation.
- [[SYS001-OPTION-B-INDEPENDENT-REVIEW]] — independent contract/security review of the Option B documents.
- [[SYS001-SECURITY-GAP-CLOSURE]] — H-1/H-2/H-3 security contract addendum (lockout identity, timing, IP throttling).
- [[SYS001-FOUNDER-DECISION-MATRIX-V2]] — revised SYS-001 founder decision preparation.
- [[SYS001-FOUNDER-REVIEW-PACKAGE]] — consolidated Option B founder review with decisions FF-01…FF-14.
- [[SYS001-FOUNDER-DECISION-RECONCILIATION]] — explicit FF dispositions; only founder-explicit options recorded as approved.
- [[DECISION-CLOSURE-PLAN]] — founder decisions, review triage, and reconciliation plan.
- [[SLICE-001-SYS-EMP-WEB]] — first vertical slice (SYS + EMP identity on web) specification and task plan.
- [[DOCUMENTATION-STANDARDS]] — metadata, templates, linking, lifecycle.
- [[DECISION-REGISTER]] — founder decisions and unresolved questions.

## Persistent agent memory
- [[ACTIVE-WORK]] — current task state.
- [[KNOWN-ISSUES]] — verified open defects/risks.
- [[LESSONS-LEARNED]] — validated reusable lessons.
- [[AGENT-KNOWLEDGE]] — stable role-specific discoveries.
- [[MEMORY-CHANGELOG]] — material memory updates.

## Quality
- [[TEST-STRATEGY]] — testing approach and MVP demo coverage.
- [[QA-SCENARIO-TRACEABILITY]] — scenario-level dispositions and execution evidence for the MVP QA catalogue.

## Templates
All new Markdown docs must start from an appropriate template in `docs/99-templates/`.
- [[TEMPLATE-BRD]] · [[TEMPLATE-SRS]] · [[TEMPLATE-USER-STORY]] · [[TEMPLATE-ADR]]
- [[TEMPLATE-SYSTEM-DESIGN]] · [[TEMPLATE-DATABASE-DESIGN]] · [[TEMPLATE-API-CONTRACT]]
- [[TEMPLATE-IMPLEMENTATION-PLAN]] · [[TEMPLATE-TEST-CASE]] · [[TEMPLATE-TEST-REPORT]]
- [[TEMPLATE-BUG-REPORT]] · [[TEMPLATE-TASK]] · [[TEMPLATE-PRODUCT-BRIEF]] · [[TEMPLATE-ROADMAP-ITEM]]
- [[TEMPLATE-MEMORY-UPDATE]] · [[TEMPLATE-AGENT-HANDOFF]] · [[TEMPLATE-PERMISSION-MATRIX]]

## Shared terminology
- [[GLOSSARY]]

## Tooling
- [[OBSIDIAN-SETUP]]
- [[ui-ux-designer|UI/UX Designer]] for usability work, prototypes and design handoff. See [[ORCHESTRATOR#5. Workflows by task]].

A link marked TODO/planned is a forward reference, not proof the document exists. Create it from its template before using it as an implementation contract.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-28 | Indexed the Batch 3C scenario-level QA traceability report. | qa |
| 2026-12-30 | Indexed the UI/UX designer agent. | orchestrator |
| 2026-12-30 | Indexed the identity specification and task record. | orchestrator |
| 2026-12-31 | Indexed the brand foundation, asset directory, and UX preparation. | orchestrator |
| 2026-12-31 | Updated the index for the approved V0.2 baseline and brand foundation closure. | orchestrator |
| 2026-12-31 | Indexed UX-01A and its route audit, matrix, and redesign constraints. | orchestrator |
| 2026-12-31 | Updated the UX-01A entry for founder acceptance and closure. | orchestrator |
| 2026-12-31 | Indexed UX-01B audit, matrix, Android ESS V3 mapping, and constraints. | orchestrator |
| 2026-12-31 | Updated the UX-01B entry for founder acceptance and closure. | orchestrator |
| 2026-12-31 | Indexed UX-02 specifications and the separate Figma authoring gate. | orchestrator |
| 2026-12-31 | Indexed the UX-02.1 founder review package. | orchestrator |
| 2026-12-31 | Indexed approved NDS specifications and the pending manual Figma preflight. | orchestrator |
| 2026-12-31 | Distinguished active NDS specifications from retired Figma records. | orchestrator |
| 2027-01-01 | Indexed the Web Dashboard redesign and integrated foundation. | orchestrator |
| 2027-01-02 | Updated the UX-04 index entry to the full Web scope. | orchestrator |
