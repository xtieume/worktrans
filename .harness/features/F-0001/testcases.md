# F-0001 · Test cases · r9

Generated from [spec.md](../../../docs/specs/F-0001/spec.md). Edit the source and sync.

| ID | REQ | Type | Case | Preconditions | Steps | Expected | Distinguishes | Priority | Automation | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TC-CFG-001 | REQ-0001-01 | Boundary | Added test | Clean copy | Add tests/demo.test.cjs then lint and sync | Lint fails until sync | Missing discovery | P1 | Y | Exit status |
| TC-CFG-002 | REQ-0001-02 | Negative | Unreviewed commit | New commit | Run scripts/harness check | Rejected until approved | Missing review | P1 | Y | Exit status |
| TC-CFG-003 | REQ-0001-03 | Regression | Workflow parity | Profile present | Run tests/release.test.cjs | All stages resolve and include each suite | Hardcoded workflow list | P1 | Y | Node results |
| TC-CFG-004 | REQ-0001-04 | Negative | Deleted skill | Isolated checkout | Remove verify-worktrans and run lint, restore and retry | Reject missing binding then pass | Silent generic fallback | P1 | Y | Exit status |
| TC-CFG-005 | REQ-0001-04 | Regression | Bound implementation | Existing project skill | Apply setup twice and compare the skill | Preserve local steps and include the configured verification procedure exactly once | Link-only handoff | P1 | Y | Skill diff |
| TC-CFG-006 | REQ-0001-05 | Negative | Screenshot integrity | Clean checkout | Capture both views and alter one image then run --check | Reject changed evidence | Stale screenshots | P1 | Y | UI manifest |
| TC-CFG-007 | REQ-0001-06 | Negative | Invalid project policy | Isolated copy | Exceed the entry limit, break a skill link, remove protected-path evidence, or leave configuration out of sync | Each relevant local or provider check rejects the change | Policy stored but not enforced | P1 | Y | Exit status |
