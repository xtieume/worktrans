<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="Worktrans のアイコン">

# Worktrans

Chatwork のメッセージを会話画面のまま翻訳・要約し、Chrome サイドパネルで AI チャットも使える拡張機能です。

[![Release](https://img.shields.io/github/v/release/xtieume/worktrans)](https://github.com/xtieume/worktrans/releases/latest)
[![Test and release](https://github.com/xtieume/worktrans/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/xtieume/worktrans/actions/workflows/release.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Tiếng Việt](README.md) · [English](README.en.md) · **日本語**

<a href="https://cdn.jsdelivr.net/gh/xtieume/worktrans@5fc5a59d7078ae9c77ac488f2d959a7a5baf3662/docs/worktrans-demo-ja.mp4"><img src="docs/worktrans-demo-ja.gif" width="800" alt="Worktrans の紹介動画：Chatwork の翻訳と要約、クイック翻訳、ライトとダークのポップアップ、9 つのエンジン、サイドパネルの AI チャット"></a>

[音声付きの動画を見る（32 秒）](https://cdn.jsdelivr.net/gh/xtieume/worktrans@5fc5a59d7078ae9c77ac488f2d959a7a5baf3662/docs/worktrans-demo-ja.mp4)

</div>

> [!IMPORTANT]
> Worktrans は、内容を自動で送信する前に必ず確認します。自動翻訳をオンにするまでは、ボタンを押したときだけ送信されます。使い始める前に[プライバシー](#プライバシー)をご確認ください。

## 機能

- **Chatwork メッセージ翻訳：** ボタンで 1 件ずつ、または自動で全件翻訳します。リンク・画像・添付ファイルはそのまま残ります。
- **要約：** メッセージの下に短い要約を添付画像と一緒に表示します。
- **返信の候補（初期設定はオフ、AI エンジンが必要）：** 他の人のメッセージの下に、下書き言語での返信案と自分の言語での意味を表示します。
- **自分の言語で下書き：** 入力中に（自動翻訳がオフのときはボタンを押すと）訳文と逆翻訳を確認できます。
- **クイック翻訳：** チャット入力欄とは別のパネルで、好きな文章をすぐに翻訳できます。翻訳先の言語もその場で選べます。
- **再読み込みしてもすぐ表示：** 一度作成した訳文・要約・返信の候補はパソコンに最長 7 日間保存されるため、チャットを開き直しても待ち時間や追加のリクエストはかかりません。やり直すときは、Shift キーを押しながら**原文を表示**または**要約**をクリックします。
- **小さな通知：** お知らせは画面の隅に小さく表示され、操作の妨げになりません。
- **Chrome サイドパネルチャット：** どの Web ページからでも設定済みの AI とチャット可能。必要なときだけ**選択テキスト**や**このページ**を添付でき、初期設定は `Enter` で改行・`Shift+Enter` で送信（入力欄の上にある **Enter で送信** チェックで切替可能）、履歴は Chrome セッション内だけに保持されます。
- **選べる AI エンジン：** **オンライン / API**（Google 翻訳、Gemini、OpenAI、Anthropic 互換、OpenCode Go、OpenAI 互換）と**ローカルアカウント**（Claude Code、Codex、Cursor）に対応。**利用上限で自動切替**や**推論レベル**も設定できます。
- **ライト/ダーク切替と 7 言語対応：** ベトナム語・英語・日本語・中国語（簡体字）・韓国語・フランス語・タイ語の翻訳に対応。表示言語は日本語・英語・ベトナム語から選べます。

<p align="center">
  <img src="docs/demo-ja.png" width="640" alt="Chatwork でメッセージを翻訳・要約する Worktrans">
</p>

<p align="center">
  <img src="docs/quick-ja.png" width="640" alt="翻訳先の言語を選べるクイック翻訳パネル">
</p>

## インストール

1. [最新リリース](https://github.com/xtieume/worktrans/releases/latest)から `worktrans-vX.Y.Z.zip` をダウンロードします。
2. 移動しないフォルダーに展開します。Chrome はこのフォルダーから読み込むため、移動や削除はしないでください。
3. `chrome://extensions` を開き、**デベロッパー モード**をオンにします。
4. **パッケージ化されていない拡張機能を読み込む**をクリックし、`manifest.json` があるフォルダーを選びます。
5. Chatwork のタブを再読み込みします。自動で翻訳するか、押したときだけ翻訳するかを Worktrans が確認します。あとからポップアップで変更できます。

**更新するときは：** 新しいファイルをすべて**同じフォルダー**に上書きし、`chrome://extensions` の Worktrans カードで再読み込みボタンを押してから、Chatwork を再読み込みします。ローカルアカウントを使っている場合は、そのフォルダーで `node native/install.mjs` をもう一度実行してください。**削除**を押したり別のフォルダーから読み込んだりすると設定が失われます。

## 設定

Chrome ツールバーの Worktrans アイコン（またはサイドパネル内の**設定**ボタン）を開きます。変更は即時保存されます。

<p align="center">
  <img src="docs/popup-ja.png" width="32%" alt="ライトテーマのポップアップ">
  <img src="docs/popup-dark-ja.png" width="32%" alt="ダークテーマのポップアップ">
  <img src="docs/tools-ja.png" width="32%" alt="ローカルアカウントと API を選べるエンジン画面">
</p>

手動で選ぶまでは表示言語に合わせて翻訳先が決まります（日本語は日→越、英語は英→日、ベトナム語は越→日）。

### オンライン / API

| エンジン | API キー | 既定モデル | 要約・返信候補・チャット |
| --- | --- | --- | :---: |
| Google 翻訳 | 不要 | – | 不可 |
| Gemini | [キーを取得](https://aistudio.google.com/apikey) | `gemini-3.5-flash-lite` | 可 |
| OpenAI | [キーを取得](https://platform.openai.com/api-keys) | `gpt-6-luna` | 可 |
| Anthropic 互換：Z.AI (GLM) | [キーを取得](https://z.ai/manage-apikey/apikey-list) | `glm-4.5-air` | 可 |
| Anthropic 互換：Anthropic (Claude) | [キーを取得](https://platform.claude.com/settings/keys) | `claude-haiku-5-5` | 可 |
| OpenCode Go | [キーを取得](https://opencode.ai/console) | `glm-5.3-flash` | 可 |
| OpenAI 互換 / 任意の Base URL | プロバイダーから取得 | – | 可 |

- API 利用には各プロバイダーの料金が発生する場合があります。
- Gemini と OpenAI はキー未設定の間、Google 翻訳で翻訳します。
- 既定以外のホストへ接続する際は Chrome が許可を求めます。
- 設定後は**翻訳をテスト**で接続を確認できます。

### ローカルアカウント

このパソコンでログイン済みのアカウント（**Claude Code**、**Codex**、**Cursor**）を API キーなしで利用できます。**利用上限で自動切替**を有効にすると、許可した別のアカウントへ自動で切り替えられます。

1. [Node.js](https://nodejs.org) 22 以降をインストールします。
2. ツールを 1 つ以上インストールし、ターミナル（macOS）または PowerShell / コマンド プロンプト（Windows）でログインします。

   | ツール | インストール | ログイン |
   |---|---|---|
   | Claude Code | `npm install -g @anthropic-ai/claude-code` | `claude auth login` |
   | Codex | `npm install -g @openai/codex` | `codex login` |
   | Cursor (Cursor CLI) | macOS: `curl https://cursor.com/install -fsS \| bash`<br>Windows (PowerShell): `irm 'https://cursor.com/install?win32=true' \| iex` | `agent login` |

3. `native` フォルダーを用意します。[最新リリース](https://github.com/xtieume/worktrans/releases/latest)の ZIP に含まれています。Chrome ウェブストアからインストールした場合は、この ZIP をダウンロードして、移動しないフォルダーに展開してください。
4. 展開したフォルダーをターミナルで開き、ポップアップの**ローカルアカウント**に表示されるコマンドを実行します。お使いの拡張機能の ID が入った状態で表示されます。

   ```sh
   node native/install.mjs --extension-id <ID>
   ```

5. Worktrans のポップアップで使用中のエンジンをクリックし、**ローカルアカウント**から選んで**翻訳をテスト**を押します。

許可されるのは、入力した ID と Chrome ウェブストア版の Worktrans だけです。以前に追加した ID はそのまま残ります。フォルダーを移動した場合は、手順 4 をもう一度実行してください。

> [!WARNING]
> **Cursor：** Cursor アカウントでプラグイン、フック、MCP を有効にしている場合、送信内容がそれらに読み取られる可能性があります。機密性のある内容を扱う前に、無効にするか別のアカウントを選んでください。

> [!NOTE]
> **ローカルアカウント**機能は現在 **macOS**（実機で動作確認済み）および **Windows**（自動 CI で検証済み、実機では未検証）に対応しています。**Linux** には未対応です。

## 使い方

| 操作 | 動作 |
| --- | --- |
| **翻訳** | 本文を訳文に置き換えます。**原文を表示**で元に戻せます。 |
| **要約** | メッセージの下に要約を表示・非表示にします。 |
| **返信候補** | 入力欄の下書きの後ろへ追加します（自動送信しません）。`＿＿` は自分で埋めます。 |
| **翻訳して送信** | 下書きを訳文に置き換えて**すぐに送信**します。自動翻訳がオフのときは、1 回目で訳文を表示し、2 回目で送信します。 |
| **クイック翻訳** | 翻訳専用の入力パネルを開きます。パネル上の言語名を押すと、翻訳先の言語を変更できます。 |
| **チャット** | Chrome サイドパネルを開き、質問・ページ要約・選択箇所の解説を行えます。 |

<p align="center">
  <img src="docs/sidepanel-ja.png" width="40%" alt="ページを要約して質問に答えるサイドパネル">
  <img src="docs/sidepanel-dark-ja.png" width="40%" alt="言語メニューを開いたダークテーマのサイドパネル">
</p>

- ポップアップで**要約を使う**を外すと**要約**ボタンを隠し、**会話の文脈を利用**を外すと翻訳や返信候補に関連メッセージを添付しません。
- Chatwork メッセージ内の引用部分は翻訳・要約されません。
- 人名・会社名・チーム名などの固有名詞やコードは原文のまま保持されます。

## プライバシー

Worktrans に独自サーバーはありません。文章はブラウザーから選択中のエンジンへ直接送信され、各プロバイダーの規約が適用されます。

- **同意するまで自動送信はしません。** Chatwork またはポップアップを初めて開いたときに、送信する内容と送信先を表示し、どちらにするかを確認します。確認画面を閉じても同意したことにはなりません。
- **自動翻訳をオンにした場合：** 開いている Chatwork ルームの読み込み済みメッセージが自動送信されます。
- **下書きも入力中に送信：** その場合、「**下書きの翻訳先**」がオンの間は、送信前でも下書きが送信されます。
- **返信の候補：** 自動送信を許可し、この設定もオンにした場合のみ、画面上の他の人のメッセージを送信します。
- **「押したときだけ翻訳」を選んだ場合：** **翻訳**・**要約**・**翻訳して送信**を押したとき、またはクイック翻訳やサイドパネルに入力したときだけ送信されます。
- **サイドパネルチャット：** 入力した内容のみ送信します。ページ本文や選択テキストは添付したときだけ送信され、送信前にいつでも外せます。会話履歴は現在の Chrome セッション内（`chrome.storage.session`）のみに保存されます。
- **画像や添付ファイルは送信されません。**
- **訳文・要約・返信の候補**はお使いのパソコン（`chrome.storage.local`）に最大 500 件、7 日間保存されます。チャット欄やクイック翻訳に入力した文章と、シークレットウィンドウでの結果は保存されません。
- **Cursor CLI** は実行内容を一時フォルダーに書き込みます。Worktrans は処理のたびにそのフォルダーを削除します。
- **API キーと設定**は `chrome.storage.sync` に保存され、各キーは対応するプロバイダー以外には送信されません。
- Chatwork の自動送信をすべて止めるには、ポップアップの自動送信の行にある**変更**を押し、**押したときだけ翻訳**を選んでください。

## 開発

ビルド不要のプレーンな JavaScript です。リポジトリをクローンし、ルートフォルダーを**パッケージ化されていない拡張機能を読み込む**で追加してください。テスト実行：

```sh
npm install --no-save --no-package-lock playwright@1.65.2
node --test tests/*.test.cjs
```

## ライセンス

[MIT ライセンス](LICENSE)で公開しています。

---

<sub>Worktrans は独立したプロジェクトであり、Chatwork の公式製品ではありません。</sub>
