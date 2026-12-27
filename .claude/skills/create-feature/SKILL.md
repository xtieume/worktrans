---
name: create-feature
description: Turn a request into a versioned feature.
---
# Turn a request into a versioned feature

## Inputs

Read .harness/workflow.md, applicable project rules and the current request. For existing features read feature.json and its linked spec. Use .harness/profile.json for module checks and provider policy.

## Procedure

1. Search docs/specs and .harness/features for prior behavior.
2. Reuse the matching ID or run scripts/harness feature --title "Short title".
3. Edit the linked spec.
4. Define requirement IDs, acceptance, risk, allowed paths and required checks.
5. Use * within a path segment and ** across directories.
6. Include spec and feature records in scope.
7. Increment the revision on edits and run scripts/harness sync.

## Handoff

A linked spec and feature.json with stable ID and revision.

## On failure

Resolve conflicting requirements or duplicate IDs before planning.
