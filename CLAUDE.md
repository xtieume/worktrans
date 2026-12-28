# worktrans — map for agents

Chrome Manifest V3 extension (plain JavaScript, no build step): translates and summarizes Chatwork messages, suggests replies, and provides a Chrome Side Panel AI chat across any website using Online APIs or Local accounts (`native/host.mjs`).

## From request to verified change

Follow the project workflow in [.harness/workflow.md](.harness/workflow.md).
Use the stage links for planning, implementation, tests, review and delivery.
The project bindings select the existing extension and verification skills.
For UI or copy changes also use `polish-copy-and-ui`. Review using the
project approval procedure below before pushing. Run `open-pr` only for an
authorized request. Keep publishing separate from review.
After changing rules or skills, run `scripts/harness sync-agents` then
`scripts/harness sync-agents --check`. Keep local guidance outside harness markers.

- Feature or behavior change: skill `implement-extension-change`.
- End-user copy, i18n, or UI/UX polish: skill `polish-copy-and-ui`.
- "Done" gate (automated tests + real Chrome verification + visual screenshot review): skill `verify-worktrans`.
- Review gate before every push: skill `code-review` or `code-review-expert`, then `scripts/harness approve <report>` (see `00-project-overview`). Run `scripts/harness setup` once per clone.
- `.claude/` is the single source of truth for rules and skills; run `scripts/harness sync-agents` after editing `.claude/rules/` to update `.cursor/rules/`; `.agents/skills` symlinks to `.claude/skills` for non-Claude agents (see `AGENTS.md`).

## Path-scoped rules

| Rule | Scope |
|---|---|
| `00-project-overview` | always loaded |
| `01-extension-ui` | `popup.*`, `sidepanel.*`, `content.*` |
| `02-i18n-and-prompts` | `i18n.js`, `background.js`, `README*.md`, `_locales/**` |
| `03-native-and-ci` | `native/**`, `.github/**`, `tests/**` |

## Run tests locally

```bash
# Install Playwright once when missing:
npm install --no-save --no-package-lock playwright@1.65.2

# Run the full automated suite (Node 22 + Google Chrome):
scripts/harness gate test

# Run a single suite:
node --test tests/sidepanel.test.cjs
node --test tests/native.test.cjs
```

Run every Chrome test and screenshot script headless (`--headless=new`; in Playwright `headless: true`). Never open a browser window on the owner's desktop.

## Never

- Open a visible Chrome window for tests or screenshots; always use `--headless=new`.
- Push a commit without an approved review, or bypass the pre-push hook (`--no-verify`, changing `core.hooksPath`).
- Push to `origin`, modify `main`/`origin/main`, or publish a release without explicit owner approval.
- Drop either extension ID from the local native messaging allowlist (`iemgnccpgjdhpkbdjmkmbaalommbhokm`, `okdeeacflgbkklebnpnhgohkmdifhecf`).
- Write hardcoded user-facing strings outside `UI_STRINGS` in `i18n.js`, or leave dev/test notes in UI copy or `README*.md`.
- Call native browser dialogs (`window.alert`, `alert()`, `confirm()`, `prompt()`) in extension UI/runtime code (`content.js`, `popup.js`, `sidepanel.js`); always use a Worktrans-styled Toast or inline design-system UI instead.
- Use unstyled default browser dropdowns (`<select>` without `.wt-select` from `dropdown.css`) or duplicate dropdown picker CSS in feature stylesheets; every dropdown across Popup, Side Panel, and Chatwork content scripts must reuse the shared `.wt-select` styles in `dropdown.css`.
- Translate personal, company, or team names literally or into Sino-Vietnamese readings in translation, summary, reply, or chat prompts.
- Claim UI work is done without inspecting real Chrome screenshots (light, dark, expanded controls, narrow composer).

## Project checks

Run `scripts/harness lint` before work and delivery. Refresh detected commands with
`scripts/harness sync` and review the diff. Project checks live in `.harness/profile.json`.
Use `scripts/harness feature --title "Title"` for new feature folders and
`scripts/harness verify` for the prepared verification run. Keep the separate
review approval gate. Fill all 15 sections in the change template. Use N/A
with a reason where appropriate. Check the draft with
`python3 .harness/tools/description.py BODY.md --base "$(git rev-parse origin/main)"`.


## Profile-driven stages

Run `scripts/harness gate test` locally with Node 22 and Python 3.12. Both the
cross-platform test matrix and release validation use the suite declared in
`.harness/profile.json`. To preview checks without running them use
`scripts/harness gate test --plan`. Use the full suite for delivery.

The pre-push stage validates configuration and agent rules, then the hook
checks approval for each commit. A clean configuration alone cannot approve
a push. The release workflow requests the version and zip path from separate
profile gates. Only the protected release job may publish.
