# Project workflow

Use the current feature revision and matching path rules. Check profile commands in their declared module before running them. Fixes return to verification and review. Release requires separate authorization. Run maintenance whenever project inputs change.

Provider: github. See [profile](profile.json).

## Modules

- javascript in `.` via `manifest.json`

## Check plan

Preview a configured stage with `python3 -I .harness/tools/gates.py STAGE --plan`. Run each applicable check from its declared working directory. A plan alone is not evidence.

- `affected` — `native-bridge`, `packaging`
- `package` — `package`
- `pre-push` — `profile-lint`, `agent-rules`
- `release-check` — `./manifest.json:1`
- `test` — `./manifest.json:1`
- `version` — `version`
- `windows` — `native-bridge`
- `verify` — `.harness/verify.sh`

## Rules

- 00-project-overview · [00-project-overview](../.claude/rules/00-project-overview.md)
- 01-architecture · [01-architecture](../.claude/rules/01-architecture.md)
- 02-coding · [02-coding](../.claude/rules/02-coding.md)
- 03-testing · [03-testing](../.claude/rules/03-testing.md)
- 04-security · [04-security](../.claude/rules/04-security.md)
- 05-feature-management · [05-feature-management](../.claude/rules/05-feature-management.md)
- 06-code-review · [06-code-review](../.claude/rules/06-code-review.md)
- 07-git-workflow · [07-git-workflow](../.claude/rules/07-git-workflow.md)
- 08-release · [08-release](../.claude/rules/08-release.md)

Additional project instructions (apply by scope)

- [01-extension-ui](../.claude/rules/01-extension-ui.md)
- [02-i18n-and-prompts](../.claude/rules/02-i18n-and-prompts.md)
- [03-native-and-ci](../.claude/rules/03-native-and-ci.md)

## Skills

- define-feature · [define-feature](../.claude/skills/define-feature/SKILL.md)
- plan-feature · [plan-feature](../.claude/skills/plan-feature/SKILL.md)
- implement-feature · [implement-extension-change](../.claude/skills/implement-extension-change/SKILL.md)
- write-tests · [write-tests](../.claude/skills/write-tests/SKILL.md)
- verify-feature · [verify-worktrans](../.claude/skills/verify-worktrans/SKILL.md)
- review-code · [review-code](../.claude/skills/review-code/SKILL.md)
- fix-review · [fix-review](../.claude/skills/fix-review/SKILL.md)
- open-pr · [open-pr](../.claude/skills/open-pr/SKILL.md)
- monitor-ci · [monitor-ci](../.claude/skills/monitor-ci/SKILL.md)
- release · [release](../.claude/skills/release/SKILL.md)
- maintain-harness · [maintain-harness](../.claude/skills/maintain-harness/SKILL.md)

Additional project instructions (apply by scope)

- [polish-copy-and-ui](../.claude/skills/polish-copy-and-ui/SKILL.md)

## Stage contracts

For feature requests start with implement-feature. Follow the bound sources above.
Project approval and publication rules take precedence.

- define-feature: define-feature
- plan-feature: plan-feature
- implement-feature: implement-extension-change
- write-tests: write-tests
- verify-feature: verify-worktrans
- review-code: review-code
- fix-review: fix-review
- open-pr: open-pr
- monitor-ci: monitor-ci
- release: release
- maintain-harness: maintain-harness

Own the request end to end without waiting for separate prompts. Resolve each role through the Skills links in .harness/workflow.md. Read the actual bound SKILL.md before executing each stage. Follow stricter local rules and narrower requests such as planning only.

1. Inspect git status, base branch, existing task, related features, callers and tests. Read applicable path rules. Preserve unrelated edits. Use the project's topic branch convention and configured base. Never push directly to a protected branch.
2. Use define-feature to create or reuse the feature. Record atomic requirements, rejection paths, observable outcomes, exclusions and actual allowed paths. Increment revision for changed requirements. Run scripts/harness sync and scripts/harness lint. Resolve product ambiguities before coding.
3. Run plan-feature. Record modules, contracts, migration, checks and rollback in plan.md. Enumerate boundaries, histories and dependencies. Read profile commands and working directories. Confirm the verifier session from define-feature matches this revision.
4. Run write-tests BEFORE changing behavior. Map each requirement to a case and command. Observe and record failure for the intended reason on the old behavior. For existing behavior use an isolated fault and restore it. Missing tools, zero matches and broken fixtures do not count.
5. Implement the smallest compatible change within scope. Run focused tests after each edit. Check API schemas and callers. For UI follow design rules and exercise keyboard, error and mobile states. For persistence test rollback, concurrency and retries where applicable. Run write-tests again for gaps.
6. Update required tracked records. Prepare the scoped commit with one Feature trailer per ID and revision. Confirm a clean index and worktree and record HEAD outside the checkout. Run verify-feature. Execute required checks, affected suites and the configured verifier. Keep final evidence per requirement outside the tracked tree. Stop on stale proof, missing evidence or a changed SHA. Repeat verification after every new commit.
7. Inspect the full diff against the merge base. Run review-code on exact HEAD using code-review-expert when available. Obtain required independent approval. Route findings to fix-review, then repeat tests, verification and review on the new HEAD.
8. Run open-pr. Fill all 15 sections with evidence and validate using the current target branch SHA. When authorized, push through the hook and open or update one PR/MR. Otherwise retain a local draft and state the missing approval. Setup alone grants no publication rights.
9. Run monitor-ci on the submitted SHA. Read checks and review threads. Fix failures on the same branch via fix-review and repeat steps 4–9. Report URL, SHA, evidence, pending checks and blockers. Never merge or release without separate authorization.

Example: for login find the existing provider and session policy. If valid credentials must create a session and invalid credentials must be rejected, assert both the response and session state. Confirm rejection creates no session. Exercise the form through the real endpoint where available. Never log passwords or tokens. Derive lockout and expiry from the spec.


## Review policy

Use `code-review-expert` when available, alongside any required project reviewer. If unavailable, use the checklist below and identify the actual review method. Never substitute a local checklist for mandatory independent approval.

1. For code-review-expert read packages.code_review_expert in .harness/profile.json. Use its repo and exact commit in an isolated checkout. Run python3 -I .harness/tools/policy.py code_review_expert CHECKOUT and use the returned SKILL.md and checklists. Record the commit. If unavailable, use step 3 only when permitted.
2. Keep any required project reviewer and independence rules.
3. If unavailable, perform the following local review and label it as such.
4. Record the merge base, full HEAD SHA, feature revisions and diff statistics.
5. Trace changed behavior through callers and tests.
6. Assess responsibility boundaries, coupling and interface compatibility.
7. Separate safe removals from migrations that need a rollback plan.
8. Check authorization, untrusted inputs, secrets, concurrency and data loss.
9. Examine swallowed errors, resource costs, empty inputs and numeric boundaries.
10. Try a counterexample for each changed invariant.
11. Report P0 critical, P1 high, P2 medium and P3 low findings with file, line, impact, reproduction and a minimal fix.
12. State untested areas and choose APPROVE, REQUEST_CHANGES or COMMENT.
13. Keep the report outside the repository when required.
14. Never claim a missing tool ran or bypass a required approval.

### define-feature · Use when asked to write or revise a feature spec, requirements or acceptance criteria before implementation

Follow [define-feature](../.claude/skills/define-feature/SKILL.md).

Deliver: A linked spec and feature.json with stable ID and revision.

Resolve conflicting requirements or duplicate IDs before planning.

### plan-feature · Use when asked to plan a feature, refactor or maintenance change, or to break a spec into implementation steps

Follow [plan-feature](../.claude/skills/plan-feature/SKILL.md).

Deliver: A scoped plan with test expectations and dependencies.

Reconcile missing owners, ambiguous outcomes or uncovered paths in the spec.

### implement-feature · Use when asked to implement, add or change a feature, screen, endpoint or behavior through review and authorized PR or MR delivery

Follow [implement-extension-change](../.claude/skills/implement-extension-change/SKILL.md).

### write-tests · Use when asked to add or update tests for a requirement, bug fix or changed behavior

Follow [write-tests](../.claude/skills/write-tests/SKILL.md).

Deliver: Runnable cases, distinct obligations covered versus planned, omissions, faults caught versus injected, failure evidence and a restored passing run.

Investigate zero matches, unexpected skips or a fault the test fails to detect.

### verify-feature · Use when asked to verify a feature, check that it is done, or collect test evidence before review or delivery

Follow [verify-worktrans](../.claude/skills/verify-worktrans/SKILL.md).

### review-code · Use when asked to review a diff, branch or commit, or before pushing a change

Follow [review-code](../.claude/skills/review-code/SKILL.md).

Deliver: Findings with severity, location and reproduction, or a supported approval.

Route findings to fix-review. Invalidate approval on a new commit.

### fix-review · Use when asked to fix review comments, address PR or MR feedback, resolve review threads, or repair failing CI checks

Follow [fix-review](../.claude/skills/fix-review/SKILL.md).

Deliver: A corrected revision, regression evidence and disposition for each finding.

Keep unresolved risks open. Repeat verification and review before another push.

### open-pr · Use when asked to push a branch, or to open or update a GitHub pull request or GitLab merge request

Follow [open-pr](../.claude/skills/open-pr/SKILL.md).

Deliver: One request per change set with URL, head SHA, evidence and pending checks.

On scope, approval or description failure, correct the source and rerun the gate. Without authorization, keep a local draft.

### monitor-ci · Use when asked to check CI status, pending checks, review threads or merge readiness of an open PR or MR

Follow [monitor-ci](../.claude/skills/monitor-ci/SKILL.md).

Deliver: Current SHA, required check results, unresolved threads and release readiness.

Send code failures to fix-review. Retry infrastructure faults only when justified. Keep skipped or pending work visible.

### release · Use when the user explicitly asks to prepare, publish or roll back a release

Follow [release](../.claude/skills/release/SKILL.md).

Deliver: Release reference, artifact identity, health results and recovery instructions.

Stop on missing approval or failed health checks. Follow the project's authorized recovery procedure.

### maintain-harness · Use when build tools, manifests, project rules, skills or hooks change, or when harness sync reports drift

Follow [maintain-harness](../.claude/skills/maintain-harness/SKILL.md).

Deliver: An idempotent sync, current instruction links and refreshed evidence.

Preserve manual edits and prior evidence. Resolve drift at the source instead of editing generated hashes.
