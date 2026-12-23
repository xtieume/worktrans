# Agent instructions (Codex, Cursor, Antigravity and other agents)

`CLAUDE.md` is the single source of project instructions; read it first. This file only notes what non-Claude agents must do manually.

- Rules in `.claude/rules/` are the single source. Cursor reads the generated copies in `.cursor/rules/`; never edit those by hand. Other agents: before editing files, read `00-project-overview.md` and every rule whose `paths` list matches the files you touch.
- After editing `.claude/rules/`, run `scripts/harness sync-agents` and commit both. Run `scripts/harness setup` once per clone to enable the pre-push hook.
- Skills live in `.claude/skills/<name>/SKILL.md` and are reachable via `.agents/skills/<name>/SKILL.md`.
- Never push, publish, or touch `main`/`origin/main` unless the owner explicitly asks.
- Before any push, review the commit with the `code-review` or `code-review-expert` skill and record it with `scripts/harness approve <report>`; the pre-push hook blocks anything else.
- "Done" follows `.claude/skills/verify-worktrans/SKILL.md`: automated tests green, isolated real Chrome checks passing, and every captured screenshot visually inspected.
