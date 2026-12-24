<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Worktrans icon">

# Worktrans

Translate and summarize Chatwork messages, and chat with AI right in the Chrome Side Panel.

[![Release](https://img.shields.io/github/v/release/xtieume/worktrans)](https://github.com/xtieume/worktrans/releases/latest)
[![Test and release](https://github.com/xtieume/worktrans/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/xtieume/worktrans/actions/workflows/release.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Tiếng Việt](README.md) · **English** · [日本語](README.ja.md)

<a href="https://cdn.jsdelivr.net/gh/xtieume/worktrans@5fc5a59d7078ae9c77ac488f2d959a7a5baf3662/docs/worktrans-demo-en.mp4"><img src="docs/worktrans-demo-en.gif" width="800" alt="Worktrans demo: Chatwork translation and summaries, Quick translate, light and dark popup, 9 engines and Side Panel AI chat"></a>

[Watch the video with sound (32 seconds)](https://cdn.jsdelivr.net/gh/xtieume/worktrans@5fc5a59d7078ae9c77ac488f2d959a7a5baf3662/docs/worktrans-demo-en.mp4)

</div>

> [!IMPORTANT]
> Worktrans asks before it sends anything automatically. Until you turn on automatic translation, text is sent only when you click. Read [Privacy](#privacy) before you start.

## Features

- **Chatwork message translation.** Translate one message with a click, or every message automatically. Links, images and attachments stay intact.
- **Summaries.** Show a concise summary right below a message, along with its images.
- **Suggested replies (off by default, needs an AI engine).** Short reply suggestions in your **Translate my draft into** language, with their meaning in your reading language.
- **Compose in your language.** Preview the translation as you type (or on a click when automatic translation is off), plus a back translation to verify meaning.
- **Quick translation.** Translate any text in a separate popover, pick the target language right there, and leave the chat box untouched.
- **Instant after a reload.** Finished translations, summaries and suggested replies are kept on your computer for up to 7 days, so reopening a room needs no second wait or extra requests. To redo one, hold Shift and click **Show original** or **Summarize**.
- **Small notices.** When something needs your attention, Worktrans shows a small notice in the corner that never blocks the page.
- **Chrome Side Panel chat.** Ask AI on any website using your configured engine; attach **Selected text** or **Current page** only when needed, press `Enter` for a new line and `Shift+Enter` to send by default (with an **Enter to send** toggle above the input box), with session-only chat history.
- **Flexible AI engines.** Choose **Online & APIs** (Google Translate, Gemini, OpenAI, Anthropic API, OpenCode Go, OpenAI Custom) or **Local accounts** (Claude Code, Codex, Cursor) with optional **Switch on usage limit** and **Reasoning effort**.
- **Light/dark theme & 7 languages.** Translate across Vietnamese, English, Japanese, Simplified Chinese, Korean, French and Thai. Interface available in English, Vietnamese and Japanese.

<p align="center">
  <img src="docs/demo-en.png" width="640" alt="Worktrans translating and summarizing messages in Chatwork">
</p>

<p align="center">
  <img src="docs/quick-en.png" width="640" alt="Quick translate box with the target language menu">
</p>

## Installation

1. Download `worktrans-vX.Y.Z.zip` from the [latest release](https://github.com/xtieume/worktrans/releases/latest).
2. Extract it to a permanent folder. Chrome loads the extension from this folder, so do not move or delete it.
3. Open `chrome://extensions` and turn on **Developer mode**.
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. Reload your Chatwork tab. Worktrans asks whether to translate automatically or only when you click. You can change this later in the popup.

**To update:** overwrite all files in the **same folder** with the new release, click Reload on the Worktrans card in `chrome://extensions`, then reload Chatwork. If you use Local accounts, run `node native/install.mjs` in that folder again. Do not click **Remove** or load another folder, or your settings will be lost.

## Configuration

Click the Worktrans icon in the Chrome toolbar (or the **Settings** button inside the Side Panel). Changes save immediately.

<p align="center">
  <img src="docs/popup-en.png" width="32%" alt="Popup in the light theme">
  <img src="docs/popup-dark-en.png" width="32%" alt="Popup in the dark theme">
  <img src="docs/tools-en.png" width="32%" alt="Engine page with local accounts and APIs">
</p>

Until you choose manually, the two languages follow the interface language: English translates into English and drafts into Japanese; Vietnamese into Vietnamese and Japanese; Japanese into Japanese and Vietnamese.

### Online & APIs

| Engine | API key | Default model | Summaries, replies & Chat |
| --- | --- | --- | :---: |
| Google Translate | Not needed | – | No |
| Gemini | [Get a key](https://aistudio.google.com/apikey) | `gemini-3.5-flash-lite` | Yes |
| OpenAI | [Get a key](https://platform.openai.com/api-keys) | `gpt-6-luna` | Yes |
| Anthropic API: Z.AI (GLM) | [Get a key](https://z.ai/manage-apikey/apikey-list) | `glm-4.5-air` | Yes |
| Anthropic API: Anthropic (Claude) | [Get a key](https://platform.claude.com/settings/keys) | `claude-haiku-5-5` | Yes |
| OpenCode Go | [Get a key](https://opencode.ai/console) | `glm-5.3-flash` | Yes |
| OpenAI Custom / own Base URL | From your provider | – | Yes |

- Your API provider may charge based on usage.
- Gemini and OpenAI without a key fall back to Google Translate.
- Chrome asks for host permission before connecting to domains outside the built-in list.
- Click **Test translation** after setup to verify your connection.

### Local accounts

Use accounts already signed in on your computer (**Claude Code**, **Codex**, **Cursor**) without an API key. You can also enable **Switch on usage limit** and explicitly choose which other local accounts are allowed as fallbacks.

1. Install [Node.js](https://nodejs.org) 22 or later.
2. Install at least one tool, then sign in from Terminal (macOS) or PowerShell / Command Prompt (Windows):

   | Tool | Install | Sign in |
   |---|---|---|
   | Claude Code | `npm install -g @anthropic-ai/claude-code` | `claude auth login` |
   | Codex | `npm install -g @openai/codex` | `codex login` |
   | Cursor (Cursor CLI) | macOS: `curl https://cursor.com/install -fsS \| bash`<br>Windows (PowerShell): `irm 'https://cursor.com/install?win32=true' \| iex` | `agent login` |

3. Get the `native` folder. It comes with the ZIP from the [latest release](https://github.com/xtieume/worktrans/releases/latest), so if you installed Worktrans from the Chrome Web Store, download that ZIP and extract it to a permanent folder.
4. Open a terminal in that folder and run the command shown in the popup under **Local accounts**. It already contains the ID of your extension:

   ```sh
   node native/install.mjs --extension-id <ID>
   ```

5. Open the Worktrans popup, click the current engine, pick an account under **Local accounts**, then click **Test translation**.

The command gives access only to the ID you enter and the Chrome Web Store version of Worktrans, and keeps the IDs you added before. If you move the folder, run step 4 again.

> [!WARNING]
> **Cursor:** if your Cursor account has plugins, hooks or MCP servers turned on, they may be able to read what you send. Turn them off, or choose another account, before you use Worktrans with private content.

> [!NOTE]
> **Local accounts** currently supports **macOS** (tested directly) and **Windows** (verified in automated CI, not yet tested directly on a physical machine); **Linux** is not supported yet.

## Usage

| Action | What it does |
| --- | --- |
| **Translate** | Replaces the message with its translation. Click **Show original** to switch back. |
| **Summarize** | Shows or hides a summary below the message. |
| **A suggested reply** | Appends the reply to your draft in the chat box without sending. Fill in any `＿＿` yourself. |
| **Send translation** | Replaces your draft with its translation and **sends it immediately**. When automatic translation is off, the first click shows the translation and the second click sends it. |
| **Quick translate** | Opens a separate free-translation box. Click the language name in it to change the target language. |
| **Open chat** | Opens the Chrome Side Panel to ask questions, summarize the current page, or explain highlighted text. |

<p align="center">
  <img src="docs/sidepanel-en.png" width="40%" alt="Side Panel summarizing a page and answering a question">
  <img src="docs/sidepanel-dark-en.png" width="40%" alt="Side Panel in the dark theme with the language menu open">
</p>

- In the popup, clear **Summaries** to hide the **Summarize** button, or clear **Use conversation context** to stop sending related messages with translations and suggestions.
- Quoted text inside Chatwork messages is not translated or summarized.
- Proper nouns (personal, company, and team names) and codes are preserved as written.

## Privacy

Worktrans has no server of its own. Your browser sends text directly to the engine you select under that provider's terms.

- **Nothing is sent automatically until you agree.** The first time you open Chatwork or the popup, Worktrans shows what would be sent and to which engine, and asks you to choose. Closing the question is not consent.
- **If you turn on automatic translation:** messages loaded in open Chatwork rooms are sent automatically.
- **Drafts are then sent while you type** (even if never sent) when **Translate my draft into** is enabled.
- **Suggested replies** also send other people's messages on screen, only while automatic sending and this switch are both on.
- **If you choose "Only when I click":** text is sent only when you click **Translate**, **Summarize** or **Send translation**, or type in Quick translate or the Side Panel.
- **Side Panel chat:** only sends what you type; webpage text or selections are only included when you explicitly attach them (shown as removable chips). Chat history stays in the current Chrome session (`chrome.storage.session`) only.
- **Images and files are not sent.**
- **Finished translations, summaries and suggestions** are stored on your computer (`chrome.storage.local`), up to 500 items for 7 days. Text you type in the chat box or Quick translate, and anything in an Incognito window, is not saved.
- **Cursor CLI** writes its session to a temporary folder; Worktrans deletes that folder after every request.
- **API keys and settings** are stored in `chrome.storage.sync`; each key is sent only to its matching provider.
- To stop all automatic sending in Chatwork, open the popup, click **Change** next to the automatic sending line, then choose **Only when I click**.

## Development

Plain JavaScript with no build step: clone the repository and use **Load unpacked** on its root folder. Run tests:

```sh
npm install --no-save --no-package-lock playwright@1.65.2
node --test tests/*.test.cjs
```

## License

Released under the [MIT License](LICENSE).

---

<sub>Worktrans is an independent project and is not an official Chatwork product.</sub>
