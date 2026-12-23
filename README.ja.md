<div align="center">

<img src="icons/icon128.png" width="96" height="96" alt="worktrans のアイコン">

# worktrans

Chatwork のメッセージを、会話画面のまま翻訳・要約する Chrome 拡張機能です。

[![Release](https://img.shields.io/github/v/release/xtieume/worktrans)](https://github.com/xtieume/worktrans/releases/latest)
[![Test and release](https://github.com/xtieume/worktrans/actions/workflows/release.yml/badge.svg?branch=main)](https://github.com/xtieume/worktrans/actions/workflows/release.yml)
[![Manifest V3](https://img.shields.io/badge/Manifest-V3-4285F4?logo=googlechrome&logoColor=white)](https://developer.chrome.com/docs/extensions/develop/migrate/what-is-mv3)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[Tiếng Việt](README.md) · [English](README.en.md) · **日本語**

<img src="docs/demo-ja.png" width="640" alt="サンプルページで動作する拡張機能。メッセージは架空のもので、結果はあらかじめ用意したものです。">

<sub>サンプルページでの動作例です。メッセージは架空のもので、結果はあらかじめ用意したものです。</sub>

</div>

> [!IMPORTANT]
> 自動翻訳は初期設定で**オン**になっており、Google 翻訳を使います。インストール後に Chatwork のチャットを開くと、読み込まれたメッセージが Google に送信されます。使い始める前に[プライバシー](#プライバシー)をお読みください。

## 機能

- **メッセージの翻訳：** ボタンで 1 件ずつ翻訳することも、すべてのメッセージを自動で翻訳することもできます。リンク、画像、添付ファイルはそのまま残ります。
- **要約：** メッセージのすぐ下に、短い要約をメッセージ内の画像とともに表示します。
- **返信の候補（初期設定はオフ、AI エンジンが必要）：** 他の人のメッセージの下に短い返信文を表示します。返信文は「**下書きの翻訳先**」で選んだ言語で書かれ、自分の言語での意味も付きます。
- **自分の言語で下書き：** 入力中に訳文を確認できます。逆翻訳も表示されるので、意味が合っているか確かめられます。
- **クイック翻訳：** チャットの入力欄とは別のパネルで、好きな文章を翻訳できます。
- **選べるエンジン：** Google 翻訳、Gemini、OpenAI のほか、Anthropic または OpenAI の API 形式に対応したサービスを使えます。
- **7 言語の翻訳に対応：** ベトナム語、英語、日本語、中国語（簡体字）、韓国語、フランス語、タイ語です。画面の表示は日本語、英語、ベトナム語から選べます。

## インストール

1. [最新リリース](https://github.com/xtieume/worktrans/releases/latest)から `worktrans-vX.Y.Z.zip` をダウンロードします。
2. 今後も移動しないフォルダーに展開します。Chrome はこのフォルダーから拡張機能を読み込むため、移動や削除はしないでください。
3. `chrome://extensions` を開き、**デベロッパー モード**をオンにします。
4. **パッケージ化されていない拡張機能を読み込む**をクリックし、`manifest.json` があるフォルダーを選びます。
5. 自動翻訳を使わない場合は、worktrans のアイコンをクリックし、この時点でオフにします。その後、開いている Chatwork のタブを再読み込みします。

**更新するときは、** 新しいリリースのファイルをすべて**同じフォルダー**に上書きし、`chrome://extensions` にある worktrans のカードで再読み込みボタンを押してから、Chatwork を再読み込みします。**削除**をクリックしたり、別のフォルダーから読み込んだりすると、設定が失われます。

## 設定

Chrome のツールバーにある worktrans のアイコンをクリックします。変更はすぐに保存されます。

<img src="docs/popup-ja.png" width="520" alt="初期設定の状態の worktrans 設定ポップアップ">

言語を選ぶまでは、表示言語に合わせて翻訳先が決まります。日本語表示ではメッセージが日本語に、下書きがベトナム語に翻訳されます。英語表示では英語と日本語、ベトナム語表示ではベトナム語と日本語です。ほかの言語を使う場合は、「**翻訳・要約先の言語**」と「**下書きの翻訳先**」を変更してください。1.0.8 より前のバージョンから使っている場合、翻訳先の言語は変わりません。

| エンジン | API キー | 既定のモデル | 要約と文脈の利用 |
| --- | --- | --- | :---: |
| Google 翻訳 | 不要 | – | 不可 |
| Gemini | [キーを取得](https://aistudio.google.com/apikey) | `gemini-3.5-flash-lite` | 可 |
| OpenAI | [キーを取得](https://platform.openai.com/api-keys) | `gpt-6-luna` | 可 |
| Anthropic 互換：Z.AI (GLM) | [キーを取得](https://z.ai/manage-apikey/apikey-list) | `glm-4.5-air` | 可 |
| Anthropic 互換：Anthropic (Claude) | [キーを取得](https://platform.claude.com/settings/keys) | `claude-haiku-5-5` | 可 |
| Anthropic 互換または OpenAI 互換：任意の Base URL | プロバイダーから取得 | – | 可 |

- API の利用には、プロバイダーの料金がかかる場合があります。
- Gemini と OpenAI は、キーが未設定の間は Google 翻訳で翻訳します。
- 組み込みの一覧にないアドレス（Anthropic を含む）に接続する前に、Chrome が許可を求めます。
- AI エンジンのうち、実際のサービスで試したのは Z.AI だけで、それも以前のバージョンでの確認です。ほかのエンジンは模擬応答でのみテストしています。**翻訳をテスト**ボタンがある場合は、使う前に動作を確認してください。

## 使い方

| ボタン | 動作 |
| --- | --- |
| **翻訳** | 本文を訳文に置き換えます。**原文を表示**を押すと元に戻ります。 |
| **要約** | メッセージの下に要約を表示します。もう一度押すと隠れます。 |
| **返信の候補の各文** | 入力欄の下書きの後ろに追加します。自動で送信されることはありません。＿＿ の部分は自分で入力してください。 |
| **訳文を送信** | 下書きを訳文に置き換えて、**すぐに送信します**。 |
| **クイック翻訳** | 翻訳専用のパネルを開きます。 |

- クイック翻訳は、入力した文章を「**翻訳・要約先の言語**」に翻訳します。すでにその言語で書かれている文章は「**下書きの翻訳先**」に翻訳します。
- メッセージ内の引用部分は、翻訳も要約もされません。

## プライバシー

worktrans は独自のサーバーを持ちません。文章はブラウザーから選択中のエンジンに直接送信され、そのプロバイダーの規約が適用されます。

- **自動翻訳は初期設定でオンです。** 開いたチャットに読み込まれたすべてのメッセージの本文が、ボタンを押さなくても送信されます。
- **下書きは入力中に送信されます。** メッセージを実際に送信しなくても同じです。チャットの入力欄とクイック翻訳のパネルの両方が対象です。
- **返信の候補をオンにすると、他の人のメッセージが自動で送信されます。** 画面に表示され続けているメッセージが対象で、ボタンを押す必要はありません。
- **AI エンジンには文脈も送信されます。** 引用部分と返信元のメッセージが含まれます。下書きにどちらもない場合は、そのチャットの直近のメッセージを最大 3 件使います。
- **画像とファイルは送信されません。**
- **API キーと設定は `chrome.storage.sync` に保存されます。** Chrome が Google アカウントを通じて同期する場合があります。各キーの送信先は、そのキーを入力したプロバイダーだけです。
- **自動送信を止めるには、** **自動で翻訳**と**返信の候補**をオフにし、「**下書きの翻訳先**」を**オフ**にします。

## 開発

ビルド不要のプレーンな JavaScript です。リポジトリをクローンし、**パッケージ化されていない拡張機能を読み込む**でルートフォルダーを選びます。テストには Node.js、Google Chrome、`zip`、`unzip` が必要です。

```sh
npm install --no-save --no-package-lock playwright@1.65.2
node --test tests/*.test.cjs
```

## ライセンス

[MIT ライセンス](LICENSE)で公開しています。

---

<sub>worktrans は独立したプロジェクトであり、Chatwork の公式製品ではありません。</sub>
