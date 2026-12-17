# Initial Repository and Memory Audit Prompt

Read `AGENTS.md`, `orchestrator/ORCHESTRATOR.md`, `docs/00-knowledge/INDEX.md`, `orchestrator/workflows/MEMORY-PROTOCOL.md`, all required continuity files in `orchestrator/memory/`, and relevant specialist agent definitions.

Inspect the repository without changing application source code:
1. Report detected OpenCode agents and configuration.
2. Inspect Git branch, status, and recent commits.
3. Map application folders, modules, migrations, environment templates, tests, and available scripts.
4. Compare actual implementation with `HRIS-MVP-demo.md`.
5. Verify every current-state claim against repository evidence.
6. Identify stale, conflicting, missing, or unverified docs and memory.
7. Check Obsidian links and index coverage for inspected documents.
8. Update only docs/memory needed to make the baseline accurate. Do not edit application source, run destructive commands, or change schemas.
9. Do not claim tests pass unless actually run and observed.

Return agent/config detection, repository map, implemented/partial/missing MVP capabilities with evidence, test/build commands and results, documentation/memory discrepancies, changed files, justified updates to CURRENT-STATE/ACTIVE-WORK/KNOWN-ISSUES/AGENT-HANDOFF, and the exact recommended next task. If repository access is unavailable, stop and report what is missing; do not fabricate a baseline.
