---
name: review-code
description: Review the exact change before pushing.
---
# Review the exact change before pushing

## Inputs

Read .harness/workflow.md, applicable project rules and the current request. For existing features read feature.json and its linked spec. Use .harness/profile.json for module checks and provider policy.

## Procedure

1. Review the diff from the merge base and every affected consumer.
2. Check feature paths, error handling, permissions, migrations and test sensitivity.
3. Use the repository's required independent reviewer.
4. Bind the review record to the full commit ID.

## Handoff

Findings with severity, location and reproduction, or a supported approval.

## On failure

Route findings to fix-review. Invalidate approval on a new commit.
