---
name: implement-extension-change
description: Use when adding or modifying features in Worktrans (Popup, Side Panel, Chatwork content script, background service worker, or native bridge).
---

# Implement an Extension Change

Follow this sequence for every code change:

1. **Read relevant rules** in `.claude/rules/` (`00-project-overview`, plus `01-extension-ui`, `02-i18n-and-prompts`, or `03-native-and-ci` for touched paths).
2. **Design & scope:**
   - Keep zero-build plain JS and existing design tokens (`light-dark`).
   - Add all new user-facing copy to `UI_STRINGS` (`i18n.js`) in all 3 languages (`en`, `vi`, `ja`) with concise end-user wording.
   - Keep proper-noun preservation and untrusted-context isolation intact in `background.js`.
   - If adding new shipped files, confirm `.github/scripts/package.sh` and `tests/release.test.cjs` stay in sync.
3. **Write/update automated tests** in `tests/` (`background`, `content`, `popup`, `sidepanel`, `i18n`, `native`, `release`) covering happy paths, error/restricted states, contrast/overflow, and regressions.
4. **Verify end-to-end** using skill `verify-worktrans` before reporting done.


<!-- harness:begin -->
### Project workflow

Role: implement-feature. Use the linked feature revision and record the outcome before handoff.

Provider: github. Languages: javascript. Configured gates: affected, package, pre-push, release-check, test, version, windows.
Read `.harness/workflow.md` for sequencing and `.harness/profile.json` for commands. Preserve project-specific requirements.
<!-- harness:end -->
