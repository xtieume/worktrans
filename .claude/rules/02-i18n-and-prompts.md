---
description: End-user copy standards, 3-language i18n discipline, and LLM prompt rules for proper noun preservation.
paths:
  - "i18n.js"
  - "background.js"
  - "README*.md"
  - "_locales/**"
---

# 02 — i18n, Copy, and Prompts

- **Zero hardcoded UI text:** every user-facing label, placeholder, tooltip, aria-label, and error belongs in `UI_STRINGS` (`i18n.js`) with exact `[en, vi, ja]` parity and matching `{placeholders}`. Run `node --test tests/i18n.test.cjs`.
- **End-user voice:** keep UI strings and `README.md` / `README.en.md` / `README.ja.md` concise, natural, and written strictly for end users. Never leave dev/test notes (e.g. mentions of sample pages, mock responses, or internal testing caveats) in user-facing surfaces.
- **Terminology:** call local tool integrations **Tài khoản trên máy** / **Local accounts** / **ローカルアカウント** in user-facing copy rather than technical "CLI" jargon. State clearly in READMEs that Local accounts has been verified on macOS and not yet directly tested on Windows/Linux.
- **Proper-noun preservation in all LLM prompts (`background.js`):** every prompt path (Chatwork translate, summarize, suggest replies, and Side Panel chat / summarize page / explain selection) must instruct the model to preserve personal names, company names, team names, and codes/IDs as written, add parenthetical Latin readings (romaji, e.g. `宇城 香 (Ushiro Kaori)`) on first mention for Japanese Kanji/Kana personal names when writing in Latin-script languages (without duplicating existing Latin script or forcing romaji for Japanese output), and **never** translate Japanese/Chinese personal names literally or into Sino-Vietnamese readings.
- **Untrusted web/chat data:** always keep webpage excerpts (`<web_context>`) and chat messages separated from system instructions so hidden text cannot hijack model behavior.


<!-- harness:begin -->
### Project workflow

Role: project-specific (follow the source scope). Apply this rule within its declared scope.

Provider: github. Languages: javascript. Configured gates: affected, package, pre-push, release-check, test, version, windows.
Read `.harness/workflow.md` for sequencing and `.harness/profile.json` for commands. Preserve project-specific requirements.
<!-- harness:end -->
