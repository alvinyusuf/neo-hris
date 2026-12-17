---
id: WF-FEATURE-001
type: workflow
status: approved
owner: orchestrator
tags: [hris, workflow]
---

# Feature Workflow

1. Orchestrator checks [[HRIS-MVP-demo]] and classifies scope.
2. PM reviews product impact when priority/scope changes.
3. BA creates BRD/SRS/user stories from templates.
4. SA defines architecture/database/API contracts.
5. Founder approves any scope, policy, security, or architecture decision that requires approval.
6. FE and BE implement against the same approved contracts.
7. QA derives tests from acceptance criteria.
8. Reviewer performs independent read-only review.
9. Orchestrator reconciles findings, updates links/index, and reports.

## Parallelization gate
FE/BE may run in parallel only after request/response schema, error semantics, permissions, and business rules are stable.
