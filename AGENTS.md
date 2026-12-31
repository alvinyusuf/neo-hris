---
id: PROJECT-OPERATING-RULES
type: operating-guide
status: approved
owner: orchestrator
tags: [hris]
updated: 2026-12-31
---

# Neora — Project Operating Rules

## Project goal
Neora is the HRIS product owned by NEOPRISM. See [[NEORA-PRODUCT-IDENTITY]] for terminology, technical identifiers and historical references.
Build the Neora MVP demo first, on a foundation that can evolve into the commercial product. The complete product vision and current MVP boundary are documented in [[HRIS-basic-knowledge]] and [[HRIS-MVP-demo]].

## Mandatory context protocol
At the start of every task:
1. Read this `AGENTS.md`, [[ORCHESTRATOR]], and [[INDEX]].
2. Read `orchestrator/memory/README.md` and the continuity files: [[PROJECT-CONTEXT]], [[CURRENT-STATE]], [[ACTIVE-WORK]], [[KNOWN-ISSUES]], and [[AGENT-HANDOFF]].
3. Read relevant sections of [[LESSONS-LEARNED]] and [[AGENT-KNOWLEDGE]].
4. Read the controlling requirement and linked dependencies.
5. Read the assigned agent definition in `.opencode/agents/`.
6. Inspect repository, Git status, and conventions before editing.
7. Load only relevant detailed docs; do not read everything by default.

## Source of truth and precedence
1. Approved product decisions and founder-confirmed requirements.
2. `docs/01-product/HRIS-MVP-demo.md` controls current MVP scope.
3. `docs/01-product/HRIS-basic-knowledge.md` controls product vision and future scope.
4. Approved BRD/SRS documents define business and functional behavior.
5. Approved architecture/API/database documents define technical contracts.
6. Code represents implementation, not authority for undocumented requirements.

If two sources conflict, stop the affected work, report exact locations, impact, and options. Do not silently reconcile. Draft/proposed documents are not approved decisions.

## Product boundaries
The MVP demo journey is:
1. HR Admin creates an employee and account.
2. Employee signs in on mobile and clocks in/out using GPS.
3. HR Admin sees attendance.
4. Employee submits a leave request.
5. Manager approves the request.
6. Employee sees decision and updated leave balance.
7. HR Admin sees dashboard summary.

HR Administration and Payroll are outside the MVP. Other deferred items remain deferred unless the founder approves scope expansion. See [[HRIS-MVP-demo]].

## Agent model
Use the specialist subagents in `.opencode/agents/`:
- `pm`: product direction, scope, roadmap, prioritization.
- `ba`: business process, BRD, SRS, user stories, acceptance criteria.
- `sa`: architecture, data model, API contracts, ADRs, security design.
- `ui-ux-designer`: usability audits, user flows, wireframes, prototypes, and design handoff.
- `fe`: web frontend implementation.
- `mobile-engineer`: Flutter/Dart mobile ESS implementation.
- `be`: backend implementation.
- `qa`: test design and execution evidence.
- `reviewer`: independent read-only review.
- `orchestrator`: primary coordinator and decision gate.

The orchestrator delegates bounded work. It must reconcile reports, resolve dependencies, and present product/architecture decisions to the founder. Do not claim that a subagent ran unless it was actually invoked and its report received.

## Persistent knowledge and memory
The repository is the shared persistent memory for all sessions and agents. Do not rely on hidden model memory, chat history, or assumed parent-to-subagent context transfer. Follow [[MEMORY-PROTOCOL]] for session start, updates, and handoffs. Store decisions in DECISION-REGISTER/ADRs, requirements in BRD/SRS, architecture in architecture docs, and execution progress in task records. Memory files summarize and link to these sources; they do not replace them. Specialists propose updates; orchestrator verifies and consolidates. Never store secrets, credentials, tokens, production personal data, or raw private chat dumps.

## Documentation contract
- Every new Markdown document must use a template from `docs/99-templates/`.
- Every maintained document must have YAML frontmatter following [[DOCUMENTATION-STANDARDS]].
- Use Obsidian wikilinks for internal links: `[[DOCUMENT-NAME]]`, `[[DOCUMENT-NAME#Heading]]`, or `[[DOCUMENT-NAME|Alias]]`.
- Do not use machine-specific absolute paths in links.
- Use stable filenames and IDs. Do not rename documents casually.
- Add reciprocal links where useful; update `[[INDEX]]` when creating, renaming, or retiring a knowledge document.
- Do not duplicate source-of-truth content. Link to it.
- Mark uncertainty explicitly: `draft`, `proposed`, `approved`, `deprecated`, or `superseded`.
- A missing linked document must be marked `TODO` in the source document and added to the index as planned; never pretend it exists.
- Update `updated` date and change history when materially changing a document.

## Design workflow
Figma was used for initial visual exploration only. Neora development is now code-first. Existing approved assets, design specifications, and static references are sufficient. Do not require Figma authoring, Figma access, or Figma verification in subsequent development tasks. Only a new explicit founder decision may restore Figma to the active workflow. See D-070 in [[DECISION-REGISTER]].

## Engineering guardrails
- Backend: NestJS. Web: Next.js. Mobile: Flutter. Database: PostgreSQL. ORM: Prisma.
- Architecture: modular monolith; no microservices without explicit approval.
- TypeScript shared code is only for TypeScript consumers. Flutter uses Dart.
- Keep API contracts explicit through OpenAPI.
- Enforce authentication, authorization, and tenant isolation on the backend.
- Company-owned data must be tenant-scoped.
- Validate untrusted input at boundaries.
- Keep business rules out of UI components.
- Use transactions for multi-write business operations that must be atomic.
- Never use real employee data in demo fixtures, tests, or screenshots.
- Do not log passwords, tokens, unnecessary personal data, or precise location data.
- Do not introduce a new framework, database, paid service, or infrastructure dependency without approval when it changes project assumptions.

## Change control
Founder approval is required before:
- expanding MVP scope;
- changing a confirmed business rule;
- changing tenant isolation, authentication, authorization, or privacy boundaries;
- introducing a breaking API or data migration;
- changing the agreed stack or architecture;
- adding paid infrastructure or recurring service costs;
- destructive Git/database operations.

## Definition of Done
- [ ] Matches approved requirement and MVP scope.
- [ ] Acceptance criteria pass.
- [ ] Authorization and tenant isolation are enforced where relevant.
- [ ] Validation and error handling are implemented.
- [ ] Tests/checks are run and results reported honestly.
- [ ] Relevant docs and wikilinks are updated.
- [ ] Reviewer has no unresolved critical/high finding.
- [ ] Known limitations and decisions are recorded.

- [ ] Relevant persistent memory and handoff are updated, or no durable change is explicitly recorded.

## Git safety
Inspect `git status` and diffs before broad edits. Never reset hard, drop databases, delete branches, force-push, overwrite user changes, commit, or push without the required explicit authorization.

## Final reporting
Report summary, changed files, decisions/assumptions, tests actually run, review findings, remaining risks, and task status.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Applied the approved Neora identity to project operating context. | orchestrator |
| 2026-12-31 | Recorded the permanent code-first workflow from D-070. | orchestrator |
