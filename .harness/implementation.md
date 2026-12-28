Use implement-extension-change for implementation and verify-worktrans for acceptance.
Run scripts/harness sync-agents --check and node --test tests/*.test.cjs.
For extension changes verify the affected Chrome flows in an isolated headless profile.
Inspect each capture. Record unavailable provider checks as pending.
Before any authorized push review the exact commit and run scripts/harness approve <report>
with the actual review report, then scripts/harness check HEAD. Never publish during setup.
Merging a version bump to main triggers automatic publication. Require explicit release authorization before merging. During setup do neither.
