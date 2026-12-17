---
id: OBSIDIAN-SETUP
type: tool-guide
status: approved
owner: orchestrator
tags: [obsidian, knowledge-base]
---

# Obsidian Setup

1. Open the repository root as an Obsidian vault.
2. In Obsidian settings, enable Wikilinks.
3. Enable automatic update of internal links on file rename.
4. Use `docs/00-knowledge/INDEX.md` as the project home note.
5. Use Graph View to inspect relationships; use backlinks to find dependent docs.

The `.obsidian/` folder is user-specific workspace configuration. Do not commit personal appearance/plugin settings unless the team explicitly wants shared vault configuration.

## Link conventions
Use canonical filename without extension:
- `[[HRIS-MVP-demo]]`
- `[[BRD-ATTENDANCE#Business requirements]]`
- `[[DATABASE-DESIGN|Database design]]`
