---
id: NEORA-PRODUCT-IDENTITY
type: product-brief
status: proposed
owner: PM
created: 2026-12-30
updated: 2026-12-30
tags: [hris, product, identity]
---

# Neora Product Identity

## Problem and evidence

D-059 in [[DECISION-REGISTER]] records the founder-approved rename. Neora is NEOPRISM's Human Resource Information System (HRIS), formerly referred to as Neoprism HRIS or Neo HRIS. This brief summarizes the approved identity and presents separate proposals.

## Target users / customers

The existing vision addresses prospective client companies in the Indonesian HR context and the HR teams, managers and employees who use the system. Approximately 50 employees describes the synthetic demo tenant (D-010). A formal market segment and mission statement remain undefined. See [[HRIS-basic-knowledge]].

## Desired outcome

Use a consistent identity while preserving the vision of a modular HRIS with a demo foundation that can evolve into the commercial product. The product connects employee and organization records with attendance and leave workflows. The delivery roadmap and commercial proposals remain in [[HRIS-basic-knowledge]].

## Proposed solution

| Topic | Status | Direction |
|---|---|---|
| Company and product name | Approved, D-059 | NEOPRISM is the company, Neora is the product and HRIS is its category. |
| Attribution and wordmark | PROPOSED | Introduce “Neora by NEOPRISM” on ownership or introductory surfaces, then use Neora. Use mixed-case Neora for the wordmark. Consider NEORA only as a tested visual treatment for separate approval. |
| Positioning | PROPOSED | Connect everyday Indonesian HR workflows for HR teams, managers and employees, using employee records, attendance and leave as examples. |
| Tagline | PROPOSED | “Absensi dan cuti, lebih mudah.” |
| Personality and visual direction | PROPOSED | Clear, dependable and approachable. Use legible typography, calm surfaces, accessible contrast, and distinct action and status hierarchy. |
| Design system name | PROPOSED | Neora Design System as a human-facing name. |
| Assets and specifications | PROPOSED | Obtain editable NEOPRISM logo and usage rules. Specify Neora wordmark, primary and monochrome exports, adaptive Android icon, favicon, licensed typography, semantic colors and states, spacing, motion, accessibility and localized voice. |

## MVP scope

[[HRIS-MVP-demo]] and Annex A continue to control scope and demo acceptance. Existing requirements, business rules, permissions, architecture and deferred scope, including HR Administration and Payroll, retain their authority.

## Explicit exclusions

This batch covers documentation and ideation. Preserve repository, package, application, database, API, OpenAPI, environment and storage identifiers. Retain former references in historical evidence and unchanged runtime artifacts.

## Success measures

Active documentation identifies Neora and NEOPRISM consistently. The accepted demo baseline, evidence and requirement traceability stay intact. Proposed choices remain subject to founder review.

## Dependencies

Android ESS V3 is the founder-designated latest visual reference. No V3 design artifact was located in the repository. Exact Figma tokens remain unverified due to MCP access limitations. Fidelity-dependent work needs verified Figma access or founder-supplied versioned exports with relevant states and token references.

## Risks and trade-offs

The current Web-first design objective prioritizes Dashboard, Karyawan/provisioning and leave approval. The Android-first proposal tests shared foundations against V3 before high-fidelity Web design and defers work on those priority Web screens until after the pilot. Web-first governs pending explicit approval. See [[ui-ux-designer]].

### Proposed UI/UX roadmap

| Step | Work | Dependency or gate |
|---|---|---|
| 1 | Brand guidelines and visual identity | Founder approves brand direction, assets and sequencing. |
| 2 | Design System Foundation | Approved brand direction and verified token, component and accessibility inputs. |
| 3 | Android ESS V3 refinement | Explicit approval of Android-first sequencing and usable V3 evidence. |
| 4 | Web information architecture | Validate priority Web flows against approved requirements. |
| 5 | Web high-fidelity design | Validated information architecture and verified foundation. |
| 6 | Founder design approval | Review Android and Web designs, states and handoff specifications. |
| 7 | Android and Web implementation | Separate authorization and approved designs. |
| 8 | Regression testing and acceptance | Verify affected Controlled Demo RC flows and obtain founder acceptance. |

## Open questions

Confirm asset owners, typography licensing and how to obtain versioned V3 evidence. Trademark, domain and legal clearance have not been verified.

## Founder decision required

Review attribution, wordmark, positioning, tagline, personality, visual direction, design system name, asset plan and sequencing separately from D-059.

## Related documents

[[DECISION-REGISTER]] · [[HRIS-basic-knowledge]] · [[HRIS-MVP-demo]] · [[GLOSSARY]] · [[TASK-PRODUCT-001]]

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Documented the approved identity and proposed branding and sequence. | orchestrator |
