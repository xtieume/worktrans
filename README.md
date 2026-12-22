<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="worktrans icon">

# worktrans

Translate and summarize Chatwork messages without leaving the conversation.

[![Release](https://img.shields.io/github/v/release/xtieume/worktrans)](https://github.com/xtieume/worktrans/releases/latest)
[![Test and release](https://github.com/xtieume/worktrans/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/xtieume/worktrans/actions/workflows/release.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

**English** · [Tiếng Việt](README.vi.md)

<img src="docs/demo-en.png" width="640" alt="The extension running on a sample page with fictional messages and canned responses.">

<sub>The extension running on a sample page with fictional messages and canned responses.</sub>

</div>

> [!IMPORTANT]
> Automatic translation is **on** by default and uses Google Translate. After installation, opening a Chatwork room sends its loaded messages to Google. Read [Privacy](#privacy) before you start.

## Contents

- [Features](#features)
- [Installation](#installation)
- [Updating](#updating)
- [Configuration](#configuration)
- [Usage](#usage)
- [Privacy](#privacy)
- [Development](#development)
- [Releasing](#releasing)
- [Contributing](#contributing)
- [License](#license)

## Features

- **Message translation.** Translate one message with a button, or every message automatically. Links, images and attachments stay in place.
- **Summaries.** Get a short summary below a message, together with its images.
- **Compose in your language.** See a translation while you type, plus a back-translation to check the meaning.
- **Quick translation.** Translate any text in a separate panel without touching the chat box.
- **Your choice of engine.** Google Translate, Gemini, OpenAI or Z.AI.
- **Seven languages.** Vietnamese, English, Japanese, Simplified Chinese, Korean, French and Thai.

The extension's interface is in Vietnamese. This guide gives each label with its English meaning.

## Installation

1. Download `worktrans-vX.Y.Z.zip` from the [latest release](https://github.com/xtieume/worktrans/releases/latest).
2. Extract it to a permanent folder, for example `worktrans`. Chrome loads the extension from this folder, so do not move or delete it.
3. Open `chrome://extensions` and turn on **Developer mode**.
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. Reload any open Chatwork tab.

To turn off automatic translation first, click the worktrans icon and clear **Tự động dịch tất cả tin nhắn** (Translate all messages automatically) before you open Chatwork.

## Updating

1. Download the new release and replace all files in the **same folder**.
2. Open `chrome://extensions`, click the reload button on the worktrans card, then reload Chatwork.

> [!WARNING]
> Do not click **Remove**, and do not load the new version from another folder. Chrome would treat it as a new extension and your settings would be lost.

## Configuration

Click the worktrans icon in the Chrome toolbar. Changes are saved immediately.

<img src="docs/popup.png" width="344" alt="worktrans settings popup with default values">

| Setting | Meaning | Default |
| --- | --- | --- |
| **Ngôn ngữ dịch mặc định** | Language you read | Vietnamese |
| **Tự động dịch tất cả tin nhắn** | Translate all messages automatically | On |
| **Dịch ô soạn tin sang** | Language to translate your drafts into, or **Tắt** (Off) | Japanese |
| **Công cụ dịch** | Translation engine | Google Translate |

### Engines and API keys

| Engine | API key | Default model | Translate | Summarize |
| --- | --- | --- | :---: | :---: |
| Google Translate | Not needed | – | Yes | No |
| Gemini | [Get a key](https://aistudio.google.com/apikey) | `gemini-2.5-flash-lite` | Yes | Yes |
| OpenAI | [Get a key](https://platform.openai.com/api-keys) | `gpt-4o-mini` | Yes | Yes |
| Z.AI (GLM) | [Get a key](https://z.ai/manage-apikey/apikey-list) | `glm-4.5-air` | Yes | Yes |

- Your provider may charge for API use.
- If you select Gemini or OpenAI without a key, translation falls back to Google Translate.
- For Z.AI you can change the API URL, load the model list and run a test translation. Chrome asks for permission when the URL uses a new domain.

## Usage

| Button | What it does |
| --- | --- |
| **Dịch** (Translate) | Shows the translation in place of the text. Click **Xem bản gốc** (Show original) to switch back. |
| **Tóm tắt** (Summarize) | Shows a summary below the message. Click again to hide it. |
| **Gửi bản dịch** (Send translation) | Replaces your draft with its translation and **sends it immediately**. Reply, quote and To tags are kept. |
| **Dịch nhanh** (Quick translate) | Opens a separate translation panel. |

When you type in the chat box, the translation appears above it with a **Copy** button. The line **Dịch ngược** (Back-translation) translates the result back into your reading language.

Quoted text inside a message is not translated or summarized.

## Privacy

worktrans has no server of its own. It sends text directly from your browser to the engine you select, and that provider's terms apply. It sends:

- **With automatic translation on:** the text of messages loaded in the rooms you open, and of new messages as they arrive. You do not need to click anything.
- **When you click Dịch or Tóm tắt:** the text of that message.
- **While you type in the chat box or the quick translation panel:** your draft, even if you never send it. For the chat box, the translation is also sent back for the back-translation.
- **As context, with Gemini, OpenAI and Z.AI only:** quoted text and the message being replied to, if it is on the page. If a draft has no reply or quote, up to three of the latest messages in the room are used.

Images and attached files are not sent to the engine.

API keys and settings are stored in `chrome.storage.sync`. Chrome may sync them through your Google account if sync is on.

For confidential rooms, turn off automatic translation and set **Dịch ô soạn tin sang** to **Tắt** (Off).

## Development

The extension is plain JavaScript with no build step. To work on it, clone the repository and use **Load unpacked** on its root folder.

| Path | Purpose |
| --- | --- |
| `manifest.json` | Extension manifest |
| `content.js`, `content.css` | Buttons, message reading and compose tools on Chatwork pages |
| `background.js` | Requests to the translation engines |
| `api.js` | Shared Z.AI defaults and URL checks |
| `popup.html`, `popup.js` | Settings popup |
| `tests/` | Automated tests |
| `.github/` | Test and release workflow, packaging scripts |

Running the tests requires Node.js, Google Chrome, `zip` and `unzip`:

```sh
npm install --no-save --no-package-lock playwright@1.65.2
node --test tests/*.test.cjs
```

## Releasing

Every push to `main`, including a merged pull request, runs the tests. If they pass, GitHub Actions creates a tag and a GitHub Release with the packaged extension.

- By default, the patch number of the latest tag goes up by one, for example from `v1.0.0` to `v1.0.1`.
- To choose a version, set `version` in `manifest.json` to a number higher than the latest tag.
- The version is written only to the packaged manifest. Nothing is committed back to `main`.

## Contributing

Bug reports and ideas are welcome in [Issues](https://github.com/xtieume/worktrans/issues). For code changes:

1. Create a branch and keep the change focused.
2. Add or update tests, then run the full suite.
3. Open a pull request against `main`.

Never include API keys, real names or real Chatwork messages in issues, tests or screenshots.

## License

Released under the [MIT License](LICENSE).

---

<sub>worktrans is an independent project and is not an official Chatwork product.</sub>
