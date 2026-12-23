---
description: Worktrans architecture map, core invariants, privacy boundaries, and local release discipline.
---

# 00 — Project overview

Worktrans is a zero-build Chrome MV3 extension (`manifest.json`) supporting Chatwork translation/summary/reply-suggestions and a universal Chrome Side Panel AI chat.

| File / Folder | Responsibility |
|---|---|
| `manifest.json` | MV3 permissions (`storage`, `nativeMessaging`, `sidePanel`, `activeTab`, `scripting`, `tabs`), host permissions, side panel entry |
| `api.js` | Provider registry (`ENDPOINTS`, `DEFAULT_SETTINGS`), URL normalization, settings migration, effort options |
| `background.js` | Service worker: Chatwork translate/summarize/suggest/quick-translate, Side Panel `chat`, HTTP API transports, local account native messaging + quota failover |
| `content.js`, `content.css` | Chatwork DOM integration: per-message Translate/Summarize, Suggested Replies, composer draft preview, Quick Translate popover, Send Translation button |
| `popup.html`, `popup.css`, `popup.js` | Toolbar settings popup (also embeddable inside Side Panel via `?embedded=1`) |
| `theme.css`, `dropdown.css`, `fonts/`, `icons/tools/` | Shared color tokens, shared `.wt-select` custom dropdown styles (Popup, Side Panel, Chatwork), bundled Be Vietnam Pro font (OFL), local color tool logos |
| `sidepanel.html`, `sidepanel.css`, `sidepanel.js` | Universal Chrome Side Panel chat: session-only history (`chrome.storage.session`), explicit web context chips, inline settings drawer, live language/theme sync |
| `i18n.js`, `_locales/` | Single 3-language UI dictionary (`en`, `vi`, `ja`) enforced by `tests/i18n.test.cjs` |
| `native/` | Chrome Native Messaging host (`host.mjs`) and installer (`install.mjs`) for local accounts (Claude Code, Codex, OpenCode Free) |
| `tests/` | Automated Node + Playwright tests covering background, content, popup, sidepanel, i18n, native host, and release packaging |

## General rules

- Plain JavaScript only; no bundler or runtime dependencies inside extension files.
- Privacy first: Side Panel plain chat sends only user-typed text unless the user explicitly attaches `Selected text` or `Current page`. Side Panel history stays only in `chrome.storage.session`.
- **Headless Chrome only:** Run every Chrome test and screenshot script headless (`--headless=new`; in Playwright `headless: true`). Never open a browser window on the owner's desktop.
- Never commit secrets, personal tokens, or absolute machine paths into tracked product files.
- Keep `main` and `origin/main` untouched during local development; work on feature/local branches and never push or publish unless explicitly requested by the owner.
