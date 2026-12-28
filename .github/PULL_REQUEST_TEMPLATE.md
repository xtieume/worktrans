<!-- Keep all 15 headings in order. Fill every section with visible content. For an inapplicable section, write N/A and a reason.
Use synthetic data. Redact credentials, personal information and private paths. -->

## Scope

- [ ] Chatwork page (`content.*`)
- [ ] Popup or Side Panel
- [ ] Background, APIs and prompts
- [ ] Local accounts (`native/`)
- [ ] Copy and docs (`i18n.js`, READMEs, `docs/`)
- [ ] Harness and CI (`.claude/`, `scripts/`, `.githooks/`, `.github/`)

## Summary

<!-- Who sees a change? Describe the behavior before and after in two sentences. -->

## Background and purpose

<!-- Describe the original failure, how to reproduce it and the intended outcome. -->

## Changes by component

| Component or path | Change | Affected consumers |
| --- | --- | --- |
| | | |

## Related issues

<!-- Refs #123. Link decisions, dependencies and follow-up work. -->

## Feature and revision

<!-- Required line: F-0001 r3 (replace with the registered ID and revision). Link docs/specs/F-NNNN/spec.md or the existing flat spec. Include prior and new
revisions, affected requirements and dependent features. Explain any unchanged spec. -->

## Verification


- [ ] `node --test tests/*.test.cjs`: <!-- passed / failed / skipped -->
- [ ] Tests added or updated for the change
- [ ] Checked in real Chrome (headless), screenshots inspected
- [ ] `code-review` or `code-review-expert` run on the final commit, verdict APPROVE (`scripts/harness check`)


| Environment | Command or steps | Passed | Failed | Skipped | Not run and why |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

## Acceptance criteria

<!-- One row per affected requirement. Mark passed, failed, blocked or untested.
A successful build alone cannot establish a behavioral requirement. -->

| Requirement | Case ID | Expected | Observed | Status | Evidence link |
| --- | --- | --- | --- | --- | --- |
| | | | | | |

## Verification evidence

- Verified revision, environment and report link:
- Scope checked, result and how the evidence was matched to this revision:
- Reproduction before the fix and result after the fix:
- Lost coverage, changed checks, waivers or remaining gaps:

## Human review required

<!-- For protected-file changes, include Protected changes review: https://…
with the review evidence URL. The commit approval gate remains separate. -->

<!-- List unresolved decisions, who can decide, steps to reproduce and which
criteria remain blocked. Link current manual signoffs where applicable. -->

## Screenshots and Evidence

<!-- Attach before/after images for changed views, including viewport and state.
For other changes link sanitized logs, request/response examples or data checks. -->

## Implementation decisions

<!-- Explain the main trade-off, alternatives considered and compatibility impact. -->

## Review focus

<!-- Point reviewers to the highest-risk paths, edge cases and relevant owners. -->

## Rollout and recovery

<!-- State deployment order, migration and data risks, signals to monitor,
rollback steps and how to confirm recovery. Flag irreversible operations. -->

## Checklist

- [ ] Title follows repository conventions and related work is linked.
- [ ] Specification, revision and affected documentation are current.
- [ ] Regression tests cover the changed behavior and relevant failure paths.
- [ ] Dependent features and shared contracts have been checked.
- [ ] Project checks passed for the proposed revision.
- [ ] Evidence matches the submitted code and lists skipped or unverified work.
- [ ] No credentials or private data appear in changes, logs or attachments.
- [ ] Required owners and manual reviewers have been identified.
- [ ] Rollout and recovery steps have been reviewed.


- [ ] `manifest.json` version is new (merging publishes a release)
- [ ] UI strings exist in English, Vietnamese and Japanese, and the three READMEs match
- [ ] No keys, private messages or personal data in code, logs, screenshots or commits
- [ ] `scripts/harness sync-agents` run after editing `.claude/rules/`
