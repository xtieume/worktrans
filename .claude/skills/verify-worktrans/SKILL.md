---
name: verify-worktrans
description: Use before declaring any Worktrans task done — runs the automated suite, isolated real Chrome checks, visual screenshot review, and git/allowlist sanity checks.
---

# Verify Worktrans (Done Gate)

Do not report work as finished until every applicable gate below passes with evidence:

```
- [ ] 1. Automated suite green: node --test tests/*.test.cjs (0 failures)
- [ ] 2. Packaging check green: tests/release.test.cjs confirms only extension files + LICENSE ship in zip
- [ ] 3. Real Chrome test (isolated profile loading unpacked extension, always `--headless=new`, never a visible window):
         - Toolbar popup captures (light, dark, tool groups expanded)
         - Side Panel flow (open from popup, language switcher sync, Settings drawer, attach/remove context chips, live AI reply + provider/failover label, New chat reset)
         - Chatwork flow (translate, summarize, suggest replies, narrow composer buttons without wrap/overlap, chrome://extensions Reload with 0 uncaught errors)
- [ ] 4. Visual inspection: read EVERY captured PNG screenshot and check borders, icons, dropdowns, alignment, contrast, and zero clipping
- [ ] 5. Git & bridge hygiene: main and origin/main untouched, no unrequested push/publish, native allowlist preserves both extension IDs
- [ ] 6. Review gate: the exact commit being pushed has an approved code-review / code-review-expert report (`scripts/harness check`)
```

If any visual defect appears in step 4, fix it, re-run tests, re-capture, and re-inspect before reporting done.


<!-- harness:begin -->
### Project workflow

Role: verify-feature. Use the linked feature revision and record the outcome before handoff.

Provider: github. Languages: javascript. Configured gates: affected, package, pre-push, release-check, test, version, windows.
Read `.harness/workflow.md` for sequencing and `.harness/profile.json` for commands. Preserve project-specific requirements.
<!-- harness:end -->
