## Scope

- [ ] Chatwork page (`content.*`)
- [ ] Popup or Side Panel
- [ ] Background, APIs and prompts
- [ ] Local accounts (`native/`)
- [ ] Copy and docs (`i18n.js`, READMEs, `docs/`)
- [ ] Harness and CI (`.claude/`, `scripts/`, `.githooks/`, `.github/`)

## Summary

<!-- One short paragraph: what changes for the user. -->

## Why

<!-- The problem, request or issue behind this change. -->

## Changes

<!-- Group by area: `file`: what changed. -->

## Verification

- [ ] `node --test tests/*.test.cjs`: <!-- passed / failed / skipped -->
- [ ] Tests added or updated for the change
- [ ] Checked in real Chrome (headless), screenshots inspected
- [ ] `code-review` or `code-review-expert` run on the final commit, verdict APPROVE (`scripts/harness check`)

## Screenshots

<!-- Drag images here, or write "None". -->

## Decisions and known limits

<!-- Choices a reviewer should know about, findings accepted by the owner, or "None". -->

## Checklist

- [ ] `manifest.json` version is new (merging publishes a release)
- [ ] UI strings exist in English, Vietnamese and Japanese, and the three READMEs match
- [ ] No keys, private messages or personal data in code, logs, screenshots or commits
- [ ] `scripts/harness sync-agents` run after editing `.claude/rules/`
