---
id: F-0001
title: "Project verification setup"
revision: 8
issue: null
allowed_paths: [".gitignore", ".goalrunignore", ".harness/**", "scripts/harness", "scripts/sync-agents.mjs", ".githooks/**", ".github/**", "docs/specs/**", "CLAUDE.md", ".claude/rules/**", ".claude/skills/**", ".cursor/rules/**", "manifest.json", "tests/release.test.cjs", "tests/ui-evidence.cjs"]
required_checks: [agent-rules, packaging, "./manifest.json:1"]
risk: low
---

## Overview

Keep the existing commit approval workflow and add repeatable project discovery.

## Requirements

| REQ | Requirement | Dimension | Source | Quote |
| --- | --- | --- | --- | --- |
| REQ-0001-01 | Discover extension tests and detect drift | State | CLAUDE.md | Refresh detected commands |
| REQ-0001-02 | Retain approval per commit | Permission | AGENTS.md | the pre-push hook blocks anything else |
| REQ-0001-03 | Run CI and release commands from the same profile as local checks | State | CLAUDE.md | use the suite declared in |
| REQ-0001-04 | Route the development lifecycle through project instructions, preserving existing skills, authored plans and generated mirrors | Integration | CLAUDE.md | Follow the project workflow |
| REQ-0001-05 | Bind popup and panel screenshots to the tested commit and detect tampering | Display | verify-worktrans | Visual inspection |

## Test cases

| ID | REQ | Type | Case | Preconditions | Steps | Expected | Distinguishes | Priority | Automation | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TC-CFG-001 | REQ-0001-01 | Boundary | Added test | Clean copy | Add tests/demo.test.cjs then lint and sync | Lint fails until sync | Missing discovery | P1 | Y | Exit status |
| TC-CFG-002 | REQ-0001-02 | Negative | Unreviewed commit | New commit | Run scripts/harness check | Rejected until approved | Missing review | P1 | Y | Exit status |
| TC-CFG-003 | REQ-0001-03 | Regression | Workflow parity | Profile present | Run tests/release.test.cjs | All stages resolve and include each suite | Hardcoded workflow list | P1 | Y | Node results |
| TC-CFG-004 | REQ-0001-04 | Negative | Deleted skill | Isolated checkout | Remove verify-worktrans and run lint, restore and retry | Reject missing binding then pass | Silent generic fallback | P1 | Y | Exit status |
| TC-CFG-005 | REQ-0001-04 | Regression | Bound implementation | Existing project skill | Apply setup twice and compare the skill | Preserve local steps and include the configured verification procedure exactly once | Link-only handoff | P1 | Y | Skill diff |
| TC-CFG-006 | REQ-0001-05 | Negative | Screenshot integrity | Clean checkout | Capture both views and alter one image then run --check | Reject changed evidence | Stale screenshots | P1 | Y | UI manifest |

## Case review

Check drift and approval independently. A clean configuration cannot approve a commit.

## Out of scope

Changing extension behavior or publishing a release.
