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

# Implement a feature from request to delivery

## Inputs

Read AGENTS.md, .harness/workflow.md and .harness/profile.json. Use the bound skill for each role below. Preserve stricter approvals and narrower user requests. Carry the same request through all applicable steps without waiting for another prompt.

## Project settings

Base branch: main. Provider: github.
- javascript in . (manifest.json)
- ./manifest.json:1 in .: node --test tests/background.test.cjs tests/content.test.cjs tests/i18n.test.cjs tests/native.test.cjs tests/popup.test.cjs tests/release.test.cjs tests/sidepanel.test.cjs
- agent-rules in .: node scripts/sync-agents.mjs --check
- native-bridge in .: node --test tests/native.test.cjs
- package in .: bash .github/scripts/package.sh
- packaging in .: node --test tests/release.test.cjs
- profile-lint in .: python3 -I .harness/tools/harness.py sync --check
- version in .: bash .github/scripts/release-version.sh

Use implement-extension-change for implementation and verify-worktrans for acceptance.
Run scripts/harness sync-agents --check and node --test tests/*.test.cjs.
For extension changes verify the affected Chrome flows in an isolated headless profile.
Inspect each capture. Record unavailable provider checks as pending.
Before any authorized push review the exact commit and run scripts/harness approve <report>
with the actual review report, then scripts/harness check HEAD. Never publish during setup.
Merging a version bump to main triggers automatic publication. Require explicit release authorization before merging. During setup do neither.

## Procedure

### 1. Branch, rules and feature

- [ ] Inspect git status and git branch --show-current. Preserve unrelated edits. Use the project branch convention and configured base. Never push to protected branches.
- [ ] Read the rules matching each affected path. Identify callers, storage, UI, contracts and tests.
- [ ] Use define-feature. Search docs/specs and .harness/features first. For an existing feature reuse its ID and revise its spec. Only without a matching ID run ./scripts/harness feature --title "Short title".
- [ ] Write atomic requirements, failures, exclusions and acceptance in docs/specs/<ID>/spec.md. Increment revision for changed requirements. Check allowed_paths and required_checks against actual files and commands. Run ./scripts/harness sync and ./scripts/harness lint. Read the generated feature.json.

### 2. Own the verification run

Reuse the run if define-feature already acquired ownership. Read packages.goalrun in .harness/profile.json. Use its repo at the exact commit in a separate clean checkout. Run python3 -I .harness/tools/policy.py goalrun CHECKOUT. Stop on mismatch. Use the returned directory as the installed skill. For the default adapter locate the installed Goalrun skill's scripts/goalrun.py with named-run support. Use an absolute path. Read its references/run-context.md. Run from the repository root in a POSIX shell (WSL on Windows). Substitute the real ID and revision from feature.json. Never invent a run by selecting the newest directory.

```sh
export GOALRUN="/absolute/path/to/goalrun/scripts/goalrun.py"
FEATURE=F-0001  # example, use the selected ID
REV=2           # use its current revision
SPEC="docs/specs/$FEATURE/spec.md"
export GOALRUN_RUN="$FEATURE-r$REV"
python3 "$GOALRUN" list
```

For a new run only, after the baseline spec exists and before tests or implementation:

```sh
python3 "$GOALRUN" init "$GOALRUN_RUN" --goal "Implement $FEATURE r$REV per $SPEC" --spec "$SPEC"
```

For an existing run skip init. Inspect goal, source, revision, generation and owner. If another controller holds it, follow the handoff policy. Never steal ownership or overwrite existing requirements. For an available run capture the top-level token privately in the same shell. Use the actual controller identity. Reuse an active session instead of resuming twice.

```sh
set +x
python3 "$GOALRUN" inspect "$GOALRUN_RUN"
GOALRUN_TOKEN=$(python3 "$GOALRUN" resume "$GOALRUN_RUN" --owner feature-controller | python3 -c 'import json,sys; print(json.load(sys.stdin)["token"])') || exit 1
export GOALRUN_TOKEN
```

Keep the token out of chat, Git, logs and evidence. Use the run's paths.goalrun_dir/reqs.txt for one line per requirement, for example:

```text
REQ-0001-01: Return one session for every authenticated ID including zero
REQ-0001-02: Reject without creating a session
```

Reconcile existing lines against the spec. Follow the project's document and case reviews. Keep permanent IDs. Confirm coverage before writing tests.


### 3. Plan and write failing tests

- [ ] Use plan-feature to record impact, dependencies, boundaries, state histories and rollback in plan.md. Resolve ambiguous behavior before editing product code.
- [ ] Use write-tests. Map each REQ to a runnable case. Record each failing assertion before implementation. For existing behavior inject a controlled fault in isolation and restore. Missing tools or zero tests never count as a failing example.

### 4. Implement the smallest compatible change

- [ ] Work inside approved paths. Run focused checks after each edit, then ./scripts/harness gate test and every affected module check.
- [ ] Check API consumers, UI errors and keyboard navigation, transactional rollback, retries and concurrent requests where relevant.
- [ ] Example: for login assert one session for a valid user ID (including zero), no session on denial and no credentials in logs. Use the actual project policy.

### 5. Prove the complete feature

- [ ] Update required task records and reports. Record sanitized evidence per revision. Commit the final tracked files and sanitized records with a trailer per feature such as Feature: F-0001 r2 using actual values. Confirm a clean index and worktree. Record git rev-parse HEAD outside the checkout before final verification.

Run ./scripts/harness lint and ./scripts/harness gate test. Run all additional required checks in their declared directories. Reject zero matches, unexpected skips and failed checks. Use the adapter selected by the profile. For a custom adapter follow its proof contract.

For Goalrun reuse the owned session from define-feature. For a new shell inspect the named run and follow its ownership protocol. Map every requirement in reqs.txt to reviewed checks and isolated reversible faults. Use a private JSON array outside the checkout. Example for the Login implementation only:

```json
[
  {"req":"REQ-0001-01","what":"Return the created session including ID zero","check":"python3 -B -m unittest test_auth.LoginTests.test_valid test_auth.LoginTests.test_zero","break":"auth.py :: if user_id is None: :: if not user_id:"},
  {"req":"REQ-0001-02","what":"No session for rejected login","check":"python3 -B -m unittest test_auth.LoginTests.test_denied","break":"auth.py :: return None :: return sessions.create(user_id)"}
]
```

Confirm each replacement matches one location. Use the actual project commands and current source. Set ROWS to that private file. Validate the complete ledger, then run the project adapter:

```sh
python3 "$GOALRUN" write-ledger "$GOALRUN_RUN" --token "$GOALRUN_TOKEN" < "$ROWS"
python3 "$GOALRUN" --run "$GOALRUN_RUN" --token "$GOALRUN_TOKEN" --lint-ledger
./scripts/harness verify
python3 "$GOALRUN" inspect "$GOALRUN_RUN"
```

Stop on any failed command. If the adapter succeeded but inspect reports a runtime mismatch, check interpreter, PATH and environment changes. For the default adapter only, re-run the complete proof and inspect together in the intended controller environment. Never clear stale flags by hand.

```sh
python3 "$GOALRUN" --run "$GOALRUN_RUN" --token "$GOALRUN_TOKEN" --verify
python3 "$GOALRUN" inspect "$GOALRUN_RUN"
```

Require whole-run exit 0, last_proof.whole_ledger_verified true and proof_stale false. A subset or an earlier revision cannot authorize delivery. Keep final results outside the tracked tree. If any tracked evidence needs updating, commit it and repeat this stage before release. Route failures to write-tests or implementation.
Before handing off to another controller, release ownership with the actual next step:

```sh
python3 "$GOALRUN" release "$GOALRUN_RUN" --token "$GOALRUN_TOKEN" --note "Review current evidence and resume at review-code"
unset GOALRUN_TOKEN
```


### 6. Review the exact revision

- [ ] Run review-code on the complete diff from the merge base. Use code-review-expert when installed. Obtain any required independent approval for the exact HEAD. Use fix-review for findings and repeat testing, verification and review after changes.

### 7. Open and follow the request

- [ ] Compare HEAD with the verified commit and confirm the index and worktree remain clean. After any change, including an empty commit, resume verification at stage 5 and renew approval before pushing.
- [ ] Use open-pr. Fill all 15 sections in order with evidence or a reason for N/A. Validate with python3 .harness/tools/description.py BODY.md --base BASE_SHA using the current target branch SHA.
- [ ] With authorization and current approval, push using git push -u origin BRANCH through the hook. Update an existing request instead of creating a duplicate. Without authorization keep a local draft.
- GitHub: gh pr list --head BRANCH, gh pr create --base BASE --head BRANCH --title TITLE --body-file BODY.md, gh pr checks --watch.

- [ ] Use monitor-ci to read checks and review threads at the submitted SHA. Fix actionable failures on the same branch. Recheck before updating the request. Never merge or release without separate authorization.

## Handoff

Report feature revision, tested SHA, requirement outcomes, evidence, review decision, PR/MR link or draft and pending checks.

## On failure

Stop at the first invalid prerequisite. Repair it and rerun affected stages. Never claim completion from passing unit tests alone.
<!-- harness:end -->
