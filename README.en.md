<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="worktrans icon">

# worktrans

Translate and summarize Chatwork messages without leaving the conversation.

[![Release](https://img.shields.io/github/v/release/xtieume/worktrans)](https://github.com/xtieume/worktrans/releases/latest)
[![Test and release](https://github.com/xtieume/worktrans/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/xtieume/worktrans/actions/workflows/release.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Tiếng Việt](README.md) · **English** · [日本語](README.ja.md)

<img src="docs/demo-en.png" width="640" alt="The extension running on a sample page with fictional messages and canned results.">

<sub>The extension running on a sample page with fictional messages and canned results.</sub>

</div>

> [!IMPORTANT]
> Automatic translation is **on** by default and uses Google Translate. After installation, opening a Chatwork room sends its loaded messages to Google. Read [Privacy](#privacy) before you start.

## Features

- **Message translation.** Translate one message with a button, or every message automatically. Links, images and attachments stay in place.
- **Summaries.** Get a short summary below a message, together with its images.
- **Suggested replies (off by default, needs an AI engine).** Short replies in the language set in **Translate my draft into**, with their meaning in yours, appear below messages from other people.
- **Compose in your language.** See a translation while you type, plus a back translation to check the meaning.
- **Quick translation.** Translate any text in a separate panel without touching the chat box.
- **Your choice of engine.** Google Translate, Gemini, OpenAI, or a service that supports the Anthropic or OpenAI API format.
- **Seven translation languages.** Vietnamese, English, Japanese, Simplified Chinese, Korean, French and Thai. The interface is in English, Vietnamese or Japanese.

## Installation

1. Download `worktrans-vX.Y.Z.zip` from the [latest release](https://github.com/xtieume/worktrans/releases/latest).
2. Extract it to a permanent folder. Chrome loads the extension from this folder, so do not move or delete it.
3. Open `chrome://extensions` and turn on **Developer mode**.
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. To keep automatic translation off, click the worktrans icon and turn it off now. Then reload any open Chatwork tab.

**To update,** replace all files in the **same folder** with the new release, click the reload button on the worktrans card in `chrome://extensions`, then reload Chatwork. Do not click **Remove** or load another folder, or your settings will be lost.

## Configuration

Click the worktrans icon in the Chrome toolbar. Changes are saved immediately.

<img src="docs/popup-en.png" width="520" alt="worktrans settings popup with default values">

Until you choose, the two languages follow the interface language. In English, messages are translated into English and drafts into Japanese. In Vietnamese, it is Vietnamese and Japanese. In Japanese, it is Japanese and Vietnamese. For other languages, change **Translate, summarize into** and **Translate my draft into**. If you used a version before 1.0.8, your languages stay the same.

| Engine | API key | Default model | Summaries and context |
| --- | --- | --- | :---: |
| Google Translate | Not needed | – | No |
| Gemini | [Get a key](https://aistudio.google.com/apikey) | `gemini-3.5-flash-lite` | Yes |
| OpenAI | [Get a key](https://platform.openai.com/api-keys) | `gpt-6-luna` | Yes |
| Anthropic-compatible: Z.AI (GLM) | [Get a key](https://z.ai/manage-apikey/apikey-list) | `glm-4.5-air` | Yes |
| Anthropic-compatible: Anthropic (Claude) | [Get a key](https://platform.claude.com/settings/keys) | `claude-haiku-5-5` | Yes |
| Anthropic-compatible or OpenAI-compatible: your own Base URL | From your provider | – | Yes |

- Your provider may charge for API use.
- Gemini and OpenAI without a key fall back to Google Translate.
- Chrome asks for permission before the extension contacts an address outside the built-in list, including Anthropic.
- Among the AI engines, only Z.AI has been tried with the live service, in an earlier version. The others have been tested with simulated responses, so use **Test translation** where it is available.

## Usage

| Button | What it does |
| --- | --- |
| **Translate** | Replaces the text with its translation. Click **Show original** to switch back. |
| **Summarize** | Shows or hides a summary below the message. |
| **A suggested reply** | Adds it after your draft in the chat box. It never sends. Fill in any ＿＿ yourself. |
| **Send translation** | Replaces your draft with its translation and **sends it immediately**. |
| **Quick translate** | Opens a separate translation panel. |

- Quick translation translates into the **Translate, summarize into** language. Text already in that language is translated into the **Translate my draft into** language.
- Quoted text inside a message is not translated or summarized.

## Privacy

worktrans has no server of its own. Your browser sends text directly to the engine you select, and that provider's terms apply.

- **Automatic translation is on by default.** It sends the text of every message loaded in the rooms you open, without a click.
- **Drafts are sent while you type,** even if you never send them. This applies to the chat box and the quick translation panel.
- **Suggested replies send messages from other people without a click** while they stay on screen, once you turn them on.
- **AI engines also receive context:** quoted text and the message being replied to. A draft without either uses up to three recent messages in the room.
- **Images and files are not sent.**
- **API keys and settings are stored in `chrome.storage.sync`,** which Chrome may sync through your Google account. Each key is sent only to the provider it was entered for.
- **To stop automatic sending,** turn off **Auto-translate** and **Suggested replies**, and set **Translate my draft into** to **Off**.

## Development

Plain JavaScript with no build step: clone the repository and use **Load unpacked** on its root folder. The tests need Node.js, Google Chrome, `zip` and `unzip`:

```sh
npm install --no-save --no-package-lock playwright@1.65.2
node --test tests/*.test.cjs
```

## License

Released under the [MIT License](LICENSE).

---

<sub>worktrans is an independent project and is not an official Chatwork product.</sub>
