---
description: Native messaging host security, macOS/Windows portability, and CI/testing standards.
paths:
  - "native/**"
  - ".github/**"
  - "tests/**"
---

# 03 — Native Bridge and CI

- **Security boundary (`native/host.mjs`):**
  - Validate `allowedOrigins` strictly against `chrome-extension://[a-p]{32}/` and exit non-zero on foreign origins.
  - Pass untrusted prompt text via `stdin` only; disable all CLI tools/MCPs/hooks/session persistence and abort immediately if a CLI emits any tool-use event.
  - Never persist user messages, credentials, or API keys to disk or logs.
  - Cursor exception (the owner chose to keep Cursor with a warning): its CLI cannot turn off account plugins/hooks or its session files. Keep the warning in the popup and READMEs, keep the deny list, and delete the per-run folder after every run, including after the host is killed.
- **Local allowlist invariant:** never drop either registered unpacked extension ID (`iemgnccpgjdhpkbdjmkmbaalommbhokm` and `okdeeacflgbkklebnpnhgohkmdifhecf`) when reinstalling the local bridge.
- **Cross-platform support:** `native/install.mjs` and `native/host.mjs` support macOS (`host.sh` + `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/`) and Windows (`host.cmd` + `HKCU\Software\Google\Chrome\NativeMessagingHosts\com.worktrans.cli`). Keep `tests/native.test.cjs` passing on macOS, Linux, and Windows (`windows-latest` verifies `.cmd` launcher, Registry registration, manifest JSON, and length-prefixed Native Messaging handshake with a mock CLI).
- **Headless Chrome only:** Run every Chrome test and screenshot script headless (`--headless=new`; in Playwright `headless: true`). Never open a browser window on the owner's desktop.
- **CI workflows:** `.github/workflows/ci.yml` runs tests on `ubuntu-latest`, `macos-latest`, and `windows-latest`; `.github/workflows/release.yml` validates package contents via `.github/scripts/package.sh` (only extension runtime files, `native/host.mjs`, `native/install.mjs`, and `LICENSE`).


<!-- harness:begin -->
### Project workflow

Role: project-specific (follow the source scope). Apply this rule within its declared scope.

Provider: github. Languages: javascript. Configured gates: affected, package, pre-push, release-check, test, version, windows.
Read `.harness/workflow.md` for sequencing and `.harness/profile.json` for commands. Preserve project-specific requirements.
<!-- harness:end -->
