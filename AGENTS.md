# Agent instructions (Codex, Cursor, Antigravity and other agents)

`CLAUDE.md` is the single source of project instructions; read it first. This file only notes what non-Claude agents must do manually.

- Path-scoped rules in `.claude/rules/` are not auto-loaded for you. Before editing files, read `00-project-overview.md` and every rule matching the files you touch:
  - `popup.*`, `sidepanel.*`, `content.*` -> `.claude/rules/01-extension-ui.md`
  - `i18n.js`, `background.js`, `README*.md`, `_locales/**` -> `.claude/rules/02-i18n-and-prompts.md`
  - `native/**`, `.github/**`, `tests/**` -> `.claude/rules/03-native-and-ci.md`
- Skills live in `.claude/skills/<name>/SKILL.md` and are reachable via `.agents/skills/<name>/SKILL.md`.
- Never push, publish, or touch `main`/`origin/main` unless the owner explicitly asks.
- "Done" follows `.claude/skills/verify-worktrans/SKILL.md`: automated tests green, isolated real Chrome checks passing, and every captured screenshot visually inspected.
