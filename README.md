---
id: REPOSITORY-README
type: operating-guide
status: draft
owner: orchestrator
tags: [hris]
updated: 2026-12-30
---

# Neora

Neora is the HRIS product owned by NEOPRISM. See [[NEORA-PRODUCT-IDENTITY]] for terminology, technical identifiers and historical references. The accepted Controlled Demo RC scope is recorded in [[HRIS-MVP-demo]].

This repository includes OpenCode specialist agents, Obsidian-compatible project docs/templates, and a repository-backed persistent memory lifecycle.

## Included
- OpenCode agents: orchestrator, PM, BA, SA, FE, BE, QA, Reviewer.
- Root `AGENTS.md` and orchestrator workflow.
- Product, business, architecture, quality, and Markdown template structure.
- `orchestrator/memory/` shared memory for cross-session and cross-agent continuity.
- Memory protocol, handoff template, and initial repository audit prompt.

## Historical OpenCode foundation installation

These steps describe the original foundation import. For current local setup, see [[DEVELOPMENT]].
1. Back up the current repository.
2. Merge this package into the HRIS repository root; do not overwrite application source code.
3. Keep original product docs at `docs/01-product/HRIS-basic-knowledge.md` and `docs/01-product/HRIS-MVP-demo.md`.
4. Open the repository in OpenCode and verify agent availability.
5. Run `orchestrator/prompts/INITIAL-AUDIT.md` before starting new feature work.

## Persistent memory
The repository is the shared durable store. New sessions and subagents must explicitly read relevant memory files; no hidden chat context is assumed to transfer. Specialists report proposed updates; the orchestrator verifies and consolidates snapshots. See `orchestrator/memory/README.md` and [[MEMORY-PROTOCOL]].

Memory summaries are not substitutes for approved requirements, architecture contracts, task records, Git history, or test evidence. Never store secrets or real employee personal data.

## Change history

| Date | Change | Author |
|---|---|---|
| 2026-12-30 | Introduced the official Neora identity and demo scope. | orchestrator |
| 2026-12-30 | Labelled the original foundation import instructions as historical. | orchestrator |
