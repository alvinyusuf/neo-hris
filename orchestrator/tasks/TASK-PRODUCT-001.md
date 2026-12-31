---
id: TASK-PRODUCT-001
type: task
status: done
owner: orchestrator
created: 2026-12-30
updated: 2026-12-31
priority: medium
tags: [hris, task, product]
---

# TASK-PRODUCT-001 — Neora Product Identity and Ideation Reconciliation

## Objective

Record the founder-approved rename and reconcile active product and agent documentation.

## Context and source documents

[[DECISION-REGISTER]] D-059, [[HRIS-basic-knowledge]], [[HRIS-MVP-demo]], [[TASK-QA-001]] and [[QA-SCENARIO-TRACEABILITY]]. The entry main SHA was `e7e3007ed0a8de5648951c355239da97fa5cd4a6` with successful exact-SHA Actions run 52719441856.

## Scope

Product ideation, terminology, agent instructions, memory, active technical prose and proposals. See [[NEORA-PRODUCT-IDENTITY]].

### Reference inventory

| Class | Inventory and treatment |
|---|---|
| Active product identity | Neoprism HRIS and Neo HRIS appeared in root, development and app READMEs, operating rules, active architecture prose, agent instructions and memory. Use Neora in those contexts and the product documents. |
| Company identity | Preserve NEOPRISM as company attribution and HRIS as the category. |
| Technical identifiers and runtime artifacts | Keep `alvinyusuf/neo-hris`, `@neo-hris/*`, Android application ID, Flutter identifier, database names, OpenAPI metadata, environment variables, storage keys and visible runtime labels. Keep filenames, tags, requirement IDs and links. |
| Historical records and evidence | Retain previous names and exact evidence in ADR-001, DECISION-CLOSURE-PLAN, historical initialization and release records, QA tasks, CI links and scenario dispositions. |

## Exclusions

Source, API and schema changes, data access, Figma edits, redesign execution and publication.

## Dependencies

Verified main and CI, branch isolation, independent review and separate founder approval for brand and design decisions.

## Delegation

| Agent | Responsibility | Output |
|---|---|---|
| PM | Product ideation and scope | Product and agent descriptions, vision and MVP audit |
| BA | Business terminology and traceability | Glossary, agent guidance and requirement preservation audit |
| UI/UX Designer | Brand, evidence and sequencing | Agent guidance and founder review proposals |
| Reviewer | Independent documentation review | Findings and dispositions |

## Acceptance criteria

- [x] Official rename and scope continuity recorded in D-059.
- [x] Product, glossary and agent context reconciled.
- [x] Brand and redesign proposals separately marked.
- [x] Final documentation, source and branch checks recorded.
- [x] Independent findings reconciled.

## Files expected to change

Markdown only. Product, agent, governance, selected engineering guidance and persistent memory. The original reconciliation is recorded in the founder-pushed commit. TASK-PRODUCT-001b was a documentation correction included in the verified feature HEAD.

## Verification plan

Compare initial and final local and remote refs, verify exact-SHA CI, inspect tracked and untracked files, check added links, compare approved decisions and protected paths with the baseline, and run `git diff --check`. Application regression is outside this documentation-only verification.

## Decisions / assumptions

D-059 approves the product rename. Web-first governs pending a founder decision on the proposed sequence. V3 tokens and visual details await verifiable evidence.

## Progress log

- 2026-12-30 — Verified clean local main, matching remote main, passing exact-SHA main baseline CI and absence of the intended branch. Created local `feat/neora-rebranding` directly from that baseline before delegation.
- 2026-12-30 — Reconciled documentation. PM, BA and UI/UX Designer reports received.

## Founder closure (2026-12-31)

**DONE.** The founder approved closure of TASK-PRODUCT-001 and TASK-PRODUCT-001b. Local HEAD and the remote `feat/neora-rebranding` ref matched `50044d49ddb2387ce6bcf118a775df944ae836b4`. The verified remote main baseline remains `e7e3007ed0a8de5648951c355239da97fa5cd4a6`.

Feature CI at `50044d49ddb2387ce6bcf118a775df944ae836b4` is **NO WORKFLOW FOUND**. Exact-SHA push, pull request and manual dispatch lookups returned zero runs. Actions run 52719441856 applies to the main baseline.

D-059 remains the approved product rename. The brand and UI/UX proposals in [[NEORA-PRODUCT-IDENTITY]] still require separate founder approval. The founder will publish the closure documentation and handle PR integration separately.

## Post-push founder review (TASK-PRODUCT-001b)

**Status at that checkpoint: REVIEW.** The founder manually pushed `82234410847c92c78986b33b17dbaad2e9118fba` on `feat/neora-rebranding` and approved the reconciliation with minor documentation corrections. Final founder closure was pending at that checkpoint.

Actions run [52719441856](https://github.com/alvinyusuf/neo-hris/actions/runs/52719441856) passed for main baseline `e7e3007ed0a8de5648951c355239da97fa5cd4a6`. Feature SHA `82234410847c92c78986b33b17dbaad2e9118fba`: **NOT RUN / NO WORKFLOW FOUND**. Exact-SHA GitHub Actions lookups for push, pull request and manual dispatch returned no runs. The CI push trigger is scoped to main.

The correction batch removes duplicate metadata keys and clarifies historical scaffold guidance. Final publication and closure belong to the founder.

## Original reconciliation report

**Ready for founder review.** Independent review returned approval conditional on documentation conformance and final verification. Findings: 0 Critical, 0 High, 1 Medium and 0 Low. The Medium finding covered missing frontmatter or change history in maintained files. Added the required metadata and history while preserving operational agent fields. The independent reviewer confirmed resolution and approved the delta for founder review.

Git and documentation checks confirmed a Markdown-only, unstaged delta on the verified feature branch, no protected file or decision changes, and resolution of added document links. Application tests were not run. Founder controls commit, push and integration.

## Related documents

[[NEORA-PRODUCT-IDENTITY]] · [[INDEX]] · [[DECISION-REGISTER]] · [[AGENT-HANDOFF]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Recorded identity reconciliation, inventory and verification plan. | orchestrator |
| 2026-12-30 | Recorded the founder push, review status and distinct CI evidence in TASK-PRODUCT-001b. | orchestrator |
| 2026-12-31 | Recorded founder closure for both batches and exact-SHA feature CI evidence. | orchestrator |
