---
description: Extension UI standards for Popup, Side Panel, and Chatwork content scripts — theming, contrast, layout budgets, and screenshot checks.
paths:
  - "popup.*"
  - "sidepanel.*"
  - "content.*"
---

# 01 — Extension UI

- Colors, fonts, `.icon-btn`, and `.lang-select` live in `theme.css`, shared by Popup and Side Panel. Use its `light-dark(...)` tokens and `:root[data-theme="light"|"dark"]`; never add thick `border-left` accent stripes on Side Panel/Popup cards. The font is bundled in `fonts/`; load nothing from the network.
- **Shared custom dropdown (`dropdown.css` — `.wt-select`):** never ship unstyled default browser dropdowns or duplicate `::picker(select)` CSS across feature files. Every `<select>` across Popup, Side Panel, and Chatwork content scripts must load `dropdown.css` and carry class `wt-select` (real `<select>` with `appearance: base-select` themed card, shared chevron, checkmark, and host-page shadow reset; never build a custom JS dropdown). Set `background-color`, not shorthand `background`, on `.wt-select` overrides so the chevron stays.
- Every visible text/control pair must keep WCAG AA contrast (`>= 4.5:1`), font size `>= 12px`, visible `:focus-visible` outlines, and zero horizontal overflow across `vi`, `en`, and `ja` in both light and dark themes.
- **Popup budget:** fixed `390px` × `460px`, controls at least `34px` tall, with two screens, `#homeView` and `#toolsView` (chosen by `location.hash`). Home never scrolls; the tool screen scrolls only when extra fields are shown (`tests/popup.test.cjs`). Every tool tile shows its color logo from `icons/tools/*.svg` and a single-line name; the home tool row mirrors the active tool.
- **Side Panel budget:** header stays on 1 row at `360px–420px` width (active tool button, language switcher, Settings, New chat). Settings embeds `popup.html?embedded=1#home|#tools`; the panel owns the title bar and Back button. Keep empty-state and composer copy ultra-short and end-user focused. Render model output safely via DOM nodes only (never `innerHTML`).
- **Chatwork composer buttons (`Dịch nhanh`, `Gửi bản dịch`):** always single-line (`white-space: nowrap`), height matched to Chatwork's Send button (`32px`, synced dynamically to `Send`'s height), `flex: 0 0 auto`, with a consistent gap between buttons and `Send`. When the composer toolbar narrows (e.g., Chrome Side Panel open beside Chatwork), `Dịch nhanh` compacts to icon-only with tooltip/aria-label, while `Gửi bản dịch` (`Send translation` / `翻訳して送信`) **always keeps its full text label visible** with tighter horizontal padding so it stays readable and never overlaps Chatwork's `Send` or `Press Enter` controls.
- **No native browser dialogs:** never call `window.alert`, `alert()`, `confirm()`, or `prompt()` in extension UI/runtime code (`content.js`, `popup.js`, `sidepanel.js`). Every user notification must use the Worktrans Toast component or inline Worktrans design-system UI (synced to light/dark theme, non-blocking, never stealing focus).
- **Headless Chrome only:** Run every Chrome test and screenshot script headless (`--headless=new`; in Playwright `headless: true`). Never open a browser window on the owner's desktop.
- Always capture and visually inspect real Chrome screenshots (light, dark, expanded controls, Side Panel, narrow Chatwork composer) before finishing any UI change.


<!-- harness:begin -->
### Project workflow

Role: project-specific (follow the source scope). Apply this rule within its declared scope.

Provider: github. Languages: javascript. Configured gates: affected, package, pre-push, release-check, test, version, windows.
Read `.harness/workflow.md` for sequencing and `.harness/profile.json` for commands. Preserve project-specific requirements.
<!-- harness:end -->
