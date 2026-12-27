---
name: plan-feature
description: Plan a feature or maintenance change.
---
# Plan a feature or maintenance change

## Inputs

Read .harness/workflow.md, applicable project rules and the current request. For existing features read feature.json and its linked spec. Use .harness/profile.json for module checks and provider policy.

## Procedure

1. Read the feature, matching path rules and dependent features.
2. Trace the changed entry points to consumers.
3. Map each requirement to a concrete example, failure, affected module and check.
4. Record trade-offs and rollback in decisions.md.

## Handoff

A scoped plan with test expectations and dependencies.

## On failure

Reconcile missing owners, ambiguous outcomes or uncovered paths in the spec.
