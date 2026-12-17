---
id: DOCUMENTATION-STANDARDS
type: documentation-standard
status: approved
owner: orchestrator
tags: [standards, markdown, obsidian]
---

# Documentation Standards

## 1. Required YAML frontmatter
Every maintained project Markdown file must begin with YAML frontmatter:

```yaml
---
id: UNIQUE-STABLE-ID
type: document-type
status: draft
owner: role-or-person
created: YYYY-MM-DD
updated: YYYY-MM-DD
tags: [hris]
---
```

Allowed statuses: `draft`, `proposed`, `approved`, `deprecated`, `superseded`, `todo`.

`id` is stable and unique. `type` identifies the template family. `owner` is a role (`PM`, `BA`, `SA`, `FE`, `BE`, `QA`, `orchestrator`) or named maintainer. Do not invent dates; use the actual creation/update date.

## 2. Obsidian links
- Link internal documents with `[[DOCUMENT-NAME]]`.
- Link to headings with `[[DOCUMENT-NAME#Heading]]`.
- Use aliases when they improve readability: `[[DATABASE-DESIGN|Database design]]`.
- Use links rather than duplicating another document's full content.
- Prefer links to stable filenames; do not include `.md`.
- Avoid absolute filesystem paths and external links for internal project documents.
- Add a `Related documents` section to every substantial document.
- Update [[INDEX]] when adding, renaming, or retiring a knowledge document.

## 3. Naming
Use uppercase kebab-case filenames for canonical documents, e.g. `BRD-ATTENDANCE.md`, `ADR-001-tenant-isolation.md`. Existing product filenames remain unchanged for continuity.

## 4. Requirement traceability
Use stable IDs:
- Business requirement: `BR-<DOMAIN>-NNN`
- Functional requirement: `FR-<DOMAIN>-NNN`
- User story: `US-<DOMAIN>-NNN`
- Acceptance criterion: `AC-<DOMAIN>-NNN`
- Test case: `TC-<DOMAIN>-NNN`
- Defect: `BUG-<DOMAIN>-NNN`
- Architecture decision: `ADR-NNN`

Trace requirements through BRD → SRS → User Story → Test Case. Link every requirement to its source and verification.

## 5. Document lifecycle
- `draft`: incomplete working material.
- `proposed`: complete enough for review, not approved.
- `approved`: explicitly approved by founder/authorized owner.
- `deprecated`: no longer recommended; retain for history.
- `superseded`: replaced by another document; link replacement.
- `todo`: placeholder only, not an implementation contract.

Do not treat an agent's own output as founder approval.

## 6. Change history
For significant changes, append:
| Date | Change | Author |
|---|---|---|

Update `updated` whenever content materially changes.

## 7. Document quality gate
Before delivery, verify:
- frontmatter complete;
- template sections retained or explicitly marked N/A;
- statements distinguish confirmed facts, proposals, assumptions, and open questions;
- links resolve or are marked TODO;
- IDs are unique;
- related documents and index are updated;
- no duplicated or conflicting source-of-truth statements.
