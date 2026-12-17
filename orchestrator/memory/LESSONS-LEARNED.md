---
id: LESSONS-LEARNED
type: persistent-memory
status: draft
owner: orchestrator
updated: 2026-12-17
tags: [lessons, memory]
---

# Lessons Learned

Only record reusable lessons supported by evidence. This is not a speculative troubleshooting scratchpad.

### LL-2026-001 — Agent discovery needs a permission entry
- **Status:** verified
- **Date:** 2026-12-17
- **Context:** A `mobile-engineer` agent definition was created, but the first subagent invocation was rejected with `permission.rejected: subagent`.
- **Lesson:** When adding an agent, update both `.opencode/agents/<name>.md` and the orchestrator's subagent permission allow list. Creating the definition alone is not sufficient.
- **Evidence:** Initialization session 2026-12-17: rejected call, then successful invocation after the orchestrator permission edit. Orchestrator session log (tool events); standalone task record pending.
- **Applies to:** Orchestrator.

## Entry format
### LL-YYYY-NNN — Short title
- **Status:** proposed / verified / superseded
- **Date:** YYYY-MM-DD
- **Context:** Problem or decision that prompted the lesson.
- **Lesson:** What future agents should do or avoid.
- **Evidence:** Task, PR/commit, test report, or source document.
- **Applies to:** FE / BE / PM / BA / SA / QA / all agents.
