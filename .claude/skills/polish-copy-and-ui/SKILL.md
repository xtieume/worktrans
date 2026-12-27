---
name: polish-copy-and-ui
description: Use when auditing or refining Worktrans end-user copy (vi/en/ja + READMEs), prompt quality, or Popup/Side Panel/Chatwork UI polish.
---

# Polish Copy and UI

1. **Audit end-user copy (`i18n.js`, `README.md`, `README.en.md`, `README.ja.md`):**
   - Strip dev/test disclaimers, verbose explanations, and internal jargon.
   - Use **Tài khoản trên máy** / **Local accounts** / **ローカルアカウント** instead of technical "CLI" wording in user-facing UI/docs.
   - Verify all 3 languages have natural phrasing and matching placeholders (`node --test tests/i18n.test.cjs`).
2. **Audit LLM prompts (`background.js`):**
   - Confirm personal, company, and team names and codes are explicitly preserved across translate, summarize, suggest, and Side Panel chat prompts (no literal or Sino-Vietnamese name translations).
3. **Audit UI craft:**
   - Check WCAG AA contrast (`>= 4.5:1`), `>= 12px` font size, zero horizontal overflow, clean provider SVG icons, 1-row Side Panel header at `360px`, and single-line/compact Chatwork composer buttons when narrow.
   - Verify with real Chrome screenshots via skill `verify-worktrans`.


<!-- harness:begin -->
### Project workflow

Role: project-specific (follow the source scope). Use the linked feature revision and record the outcome before handoff.

Provider: github. Languages: javascript. Configured gates: affected, package, pre-push, release-check, test, version, windows.
Read `.harness/workflow.md` for sequencing and `.harness/profile.json` for commands. Preserve project-specific requirements.
<!-- harness:end -->
