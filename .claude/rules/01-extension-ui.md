---
description: Extension UI standards for Popup, Side Panel, and Chatwork content scripts — theming, contrast, layout budgets, and screenshot checks.
paths:
  - "popup.*"
  - "sidepanel.*"
  - "content.*"
---

# 01 — Extension UI

- Follow the Worktrans navy product palette with `light-dark(...)` tokens and `:root[data-theme="light"|"dark"]`; never use pure `#000`/`#fff` or thick `border-left` accent stripes on Side Panel/Popup cards.
- Every visible text/control pair must keep WCAG AA contrast (`>= 4.5:1`), font size `>= 12px`, visible `:focus-visible` outlines, and zero horizontal overflow across `vi`, `en`, and `ja` in both light and dark themes.
- **Popup budget:** width `520px`, height `<= 600px` without scrolling for all standard configurations (`tests/popup.test.cjs`). Every provider pill in the tool picker shows its own crisp SVG icon and single-line label; the collapsed `Công cụ` summary mirrors the active provider icon.
- **Side Panel budget:** header stays on 1 balanced row at `360px–420px` width (logo + active engine, language switcher, Settings gear, New chat). Keep empty-state and composer copy ultra-short and end-user focused. Render model output safely via DOM nodes only (never `innerHTML`).
- **Chatwork composer buttons (`Dịch nhanh`, `Gửi bản dịch`):** always single-line (`white-space: nowrap`), height matched to Chatwork's Send button (`28px`), `flex: 0 0 auto`, and automatically compact to icon-only with tooltip/aria-label when the composer toolbar narrows (e.g., when Chrome Side Panel is open beside Chatwork).
- Always capture and visually inspect real Chrome screenshots (light, dark, expanded controls, Side Panel, narrow Chatwork composer) before finishing any UI change.
