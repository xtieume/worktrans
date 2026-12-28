# F-0001 · Implementation plan

## Scope and dependencies

Keep the extension runtime unchanged. Use the existing Node test suite, Python
helpers, review approval store and source rules. Preserve the Cursor mirrors.

## Implementation steps

| Requirement | Change | Check | Expected result |
| --- | --- | --- | --- |
| REQ-0001-01 | Refresh test discovery | Add a test in a copy | Lint fails until sync |
| REQ-0001-02 | Keep commit-specific approvals | Check a new commit | Push blocked before approval |
| REQ-0001-03 | Bind CI to the profile | Compare test plans and run the suite | Same test files selected |
| REQ-0001-04 | Link project skills | Remove verify-worktrans in a copy | Sync refuses missing source |

## Rollback

Revert the integration and generated mirrors together. Preserve historical
evidence. Rerun the previous rule checks, test suite and packaging checks.
