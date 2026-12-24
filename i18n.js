// Mọi chữ hiển thị cho người dùng nằm trong bảng này, theo thứ tự [en, vi, ja].
// Popup, content script và background đều dùng chung. tests/i18n.test.cjs chặn chữ viết cứng ngoài bảng.
const UI_LANGS = ['en', 'vi', 'ja'];

const UI_STRINGS = {
  // Nút và khung trong Chatwork
  translate: ['Translate', 'Dịch', '翻訳'],
  translateTitle: ['Translate this message', 'Dịch tin nhắn này', 'このメッセージを翻訳'],
  showOriginal: ['Show original', 'Xem bản gốc', '原文を表示'],
  showOriginalTitle: ['Show the original message. Shift+click to translate again', 'Xem tin nhắn gốc. Shift+bấm để dịch lại', '元のメッセージを表示。Shift+クリックで翻訳し直す'],
  summarize: ['Summarize', 'Tóm tắt', '要約'],
  summarizeTitle: ['Summarize this message. Shift+click to summarize again', 'Tóm tắt tin nhắn này. Shift+bấm để tóm tắt lại', 'このメッセージを要約。Shift+クリックで要約し直す'],
  summaryEmpty: ['There is nothing new to summarize.', 'Không có nội dung mới để tóm tắt.', '要約する新しい内容がありません。'],
  summaryImageAlt: ['Image attached to the original message', 'Ảnh đính kèm trong tin nhắn gốc', '元のメッセージの添付画像'],
  quickTranslate: ['Quick translate', 'Dịch nhanh', 'クイック翻訳'],
  quickTranslateTitle: ['Open a box to translate any text', 'Mở khung dịch tự do', '自由に翻訳できる入力欄を開く'],
  quickSource: ['Source text', 'Văn bản gốc', '原文'],
  quickTargetLang: ['Target language', 'Ngôn ngữ đích', '翻訳先の言語'],
  quickAutoLang: ['Automatic · {lang}', 'Tự động · {lang}', '自動 · {lang}'],
  quickPlaceholder: ['Type something to translate…', 'Gõ gì đó để dịch…', '翻訳したい文章を入力…'],
  quickOutputPlaceholder: ['Translation will appear here…', 'Bản dịch sẽ hiện ở đây…', '訳文がここに表示されます…'],
  close: ['Close', 'Đóng', '閉じる'],
  sendTranslation: ['Send translation', 'Gửi bản dịch', '翻訳して送信'],
  sendTranslationTitle: ['Send the translation now instead of your draft', 'Gửi ngay bản dịch thay cho nội dung đang gõ', '下書きの代わりに訳文をすぐに送信'],
  copy: ['Copy', 'Sao chép', 'コピー'],
  copied: ['Copied', 'Đã sao chép', 'コピーしました'],
  translating: ['Translating…', 'Đang dịch…', '翻訳中…'],
  translation: ['Translation', 'Bản dịch', '訳文'],
  lang_vi: ['Vietnamese', 'Tiếng Việt', 'ベトナム語'],
  lang_en: ['English', 'Tiếng Anh', '英語'],
  lang_ja: ['Japanese', 'Tiếng Nhật', '日本語'],
  lang_zh_CN: ['Chinese (Simplified)', 'Tiếng Trung (Giản thể)', '中国語（簡体字）'],
  lang_ko: ['Korean', 'Tiếng Hàn', '韓国語'],
  lang_fr: ['French', 'Tiếng Pháp', 'フランス語'],
  lang_th: ['Thai', 'Tiếng Thái', 'タイ語'],
  backTranslation: ['Back translation:', 'Dịch ngược:', '逆翻訳：'],
  backTranslationError: ['(error: {error})', '(lỗi: {error})', '（エラー：{error}）'],
  translateFailed: ['Translation failed', 'Dịch thất bại', '翻訳できませんでした'],
  translateFailedWith: ['Translation failed: {error}', 'Dịch thất bại: {error}', '翻訳できませんでした：{error}'],
  summaryFailedWith: ['Summary failed: {error}', 'Tóm tắt thất bại: {error}', '要約できませんでした：{error}'],
  suggestLabel: ['Suggested replies', 'Gợi ý trả lời', '返信の候補'],
  suggestPending: ['Suggesting replies…', 'Đang gợi ý trả lời…', '返信の候補を作成中…'],
  suggestInsertTitle: ['Add to the message box without sending', 'Chèn vào ô soạn tin, không gửi', '送信せずに入力欄へ追加'],
  suggestFailed: ['No suggestions: {error}', 'Chưa gợi ý được: {error}', '候補を作成できませんでした：{error}'],
  suggestPaused: [
    'Suggestions paused for {minutes} minutes: {error}',
    'Tạm dừng gợi ý {minutes} phút: {error}',
    '候補の作成を {minutes} 分間停止しています：{error}',
  ],
  composerMissing: [
    'The message box is not available in this room.',
    'Phòng này chưa có ô soạn tin để chèn.',
    'このチャットでは入力欄を利用できません。',
  ],
  staleTranslation: [
    'The translation does not match your latest text yet. Wait for it to update, then try again.',
    'Bản dịch chưa cập nhật theo nội dung mới. Đợi bản dịch hiện xong rồi bấm lại.',
    '訳文がまだ最新の内容になっていません。更新されてからもう一度押してください。',
  ],

  // Lỗi
  errPlain: ['{error}', '{error}', '{error}'],
  errUnknown: ['Unknown error', 'Lỗi không xác định', '不明なエラー'],
  errNetwork: [
    '{provider}: could not connect. Check your network and try again.',
    '{provider}: không kết nối được. Kiểm tra mạng rồi thử lại.',
    '{provider}：接続できませんでした。ネットワークを確認して、もう一度お試しください。',
  ],
  errPermission: [
    'The extension may not access {host} yet. Open the extension popup and press “Test translation” to allow it.',
    'Extension chưa được phép truy cập {host}. Mở popup của extension và bấm “Dịch thử” để cho phép.',
    '{host} へのアクセスがまだ許可されていません。拡張機能のポップアップで「翻訳をテスト」を押して許可してください。',
  ],
  errPermissionDenied: [
    'Access to {host} was not allowed. Press the button again and choose Allow.',
    'Chưa có quyền truy cập {host}. Bấm lại nút và chọn cho phép.',
    '{host} へのアクセスが許可されませんでした。もう一度押して許可してください。',
  ],
  errRateLimit: [
    '{provider}: too many requests (HTTP 429). Wait a moment and try again.',
    '{provider}: bị giới hạn tốc độ (HTTP 429). Đợi một lát rồi thử lại.',
    '{provider}：リクエストが多すぎます（HTTP 429）。少し待ってからもう一度お試しください。',
  ],
  errNotJson: [
    '{provider}: HTTP {status}, the response is not JSON. Check the API URL.',
    '{provider}: HTTP {status}, phản hồi không phải JSON. Kiểm tra URL API.',
    '{provider}：HTTP {status}。応答が JSON ではありません。API の URL を確認してください。',
  ],
  errApi: ['{provider}: HTTP {status}: {message}', '{provider}: HTTP {status}: {message}', '{provider}：HTTP {status}：{message}'],
  errApiNoMessage: ['the request failed', 'yêu cầu thất bại', 'リクエストに失敗しました'],
  errTimeout: [
    '{provider}: no response after {seconds} seconds. Try again or choose another model.',
    '{provider}: quá thời gian chờ {seconds} giây. Hãy thử lại hoặc chọn model khác.',
    '{provider}：{seconds} 秒以内に応答がありませんでした。もう一度試すか、別のモデルを選んでください。',
  ],
  errEmpty: [
    '{provider} returned no text. Try again with a shorter message.',
    '{provider} không trả về nội dung. Hãy thử lại với tin nhắn ngắn hơn.',
    '{provider} から文章が返されませんでした。短いメッセージでもう一度お試しください。',
  ],
  errTruncated: [
    '{provider}: the result was cut off by the output limit. Split the message into smaller parts.',
    '{provider}: kết quả bị cắt do giới hạn đầu ra. Hãy chia nhỏ tin nhắn.',
    '{provider}：出力の上限で結果が途中で切れました。メッセージを分けてください。',
  ],
  errMissingKey: ['Enter the API key for {provider}.', 'Hãy nhập API key của {provider}.', '{provider} の API キーを入力してください。'],
  errMissingUrl: ['Enter the Base URL of the API.', 'Hãy nhập Base URL của API.', 'API の Base URL を入力してください。'],
  errMissingModel: ['Enter a model name for {provider}.', 'Hãy nhập tên model của {provider}.', '{provider} のモデル名を入力してください。'],
  errInvalidUrl: [
    'The API URL is not valid. Example: {example}',
    'URL API không hợp lệ. Ví dụ: {example}',
    'API の URL が正しくありません。例：{example}',
  ],
  errUnsafeUrl: [
    'The API URL must use HTTPS and must not contain a username, password or query.',
    'URL API phải dùng HTTPS, không chứa tài khoản, mật khẩu hoặc tham số.',
    'API の URL は HTTPS で、ユーザー名、パスワード、パラメーターを含めないでください。',
  ],
  errModelList: [
    'The API did not return a valid model list. You can still type a model name.',
    'API không trả về danh sách model hợp lệ. Bạn vẫn có thể tự nhập tên model.',
    'API から有効なモデル一覧が返されませんでした。モデル名は直接入力できます。',
  ],
  errSummaryNeedsAi: [
    'Summaries need an AI engine with an API key. Choose one in the extension popup.',
    'Tóm tắt cần một công cụ AI có API key. Chọn trong popup của extension.',
    '要約には API キーを設定した AI エンジンが必要です。拡張機能のポップアップで選んでください。',
  ],
  errWrongLanguage: [
    'The model answered in the wrong language (expected {lang}). Try again or choose another model.',
    'Model trả sai ngôn ngữ (cần {lang}). Hãy thử lại hoặc đổi model.',
    'モデルが別の言語で回答しました（指定：{lang}）。もう一度試すか、別のモデルを選んでください。',
  ],
  errSuggestFormat: [
    'The model did not return usable replies.',
    'Model không trả về câu trả lời dùng được.',
    'モデルから使える返信が返されませんでした。',
  ],
  errCliNoHost: [
    'Local accounts are not set up yet. Open the Worktrans popup, choose this account and follow the steps.',
    'Chưa thiết lập tài khoản trên máy. Mở popup Worktrans, chọn tài khoản này rồi làm theo các bước.',
    'ローカルアカウントが未設定です。Worktrans のポップアップでこのアカウントを選び、手順に従ってください。',
  ],
  errCliStopped: [
    'The local bridge stopped. Try again. If it keeps failing, follow the steps in the Worktrans popup.',
    'Cầu nối trên máy đã dừng. Hãy thử lại. Nếu vẫn lỗi, làm theo các bước trong popup Worktrans.',
    'ローカルブリッジが停止しました。もう一度お試しください。続く場合は、Worktrans のポップアップの手順に従ってください。',
  ],
  errCliOutdated: [
    'The local bridge is from an older version. Follow the steps in the Worktrans popup to update it.',
    'Cầu nối trên máy là bản cũ. Làm theo các bước trong popup Worktrans để cập nhật.',
    'ローカルブリッジが古いバージョンです。Worktrans のポップアップの手順に従って更新してください。',
  ],
  errCliMissing: [
    'Install {provider} on this computer.',
    'Máy này chưa cài {provider}.',
    'このパソコンに {provider} がありません。',
  ],
  errCliLogin: [
    '{provider} is not signed in. In Terminal, run: {login}',
    '{provider} chưa đăng nhập. Mở Terminal và chạy: {login}',
    '{provider} にログインしていません。ターミナルで {login} を実行してください。',
  ],
  errCliLimit: [
    '{provider}: your plan’s usage limit was reached. Wait or choose another engine. ({detail})',
    '{provider}: đã chạm giới hạn của gói đang dùng. Hãy đợi hoặc đổi công cụ. ({detail})',
    '{provider}：プランの利用上限に達しました。時間をおくか、別のエンジンを選んでください。（{detail}）',
  ],
  errCliTool: [
    '{provider} tried to use a tool, so this message was stopped. The message may contain hidden instructions.',
    '{provider} định dùng công cụ nên lượt này đã bị chặn. Tin nhắn có thể cài lệnh ẩn.',
    '{provider} がツールを使おうとしたため停止しました。メッセージに隠れた指示が含まれている可能性があります。',
  ],
  errCliBusy: [
    'Too many messages are waiting for {provider}. Try again in a moment.',
    'Đang có quá nhiều tin chờ {provider}. Đợi một lát rồi thử lại.',
    '{provider} の待ちメッセージが多すぎます。少し待ってからお試しください。',
  ],
  errCliTooLong: ['This message is too long for {provider}.', 'Tin nhắn quá dài với {provider}.', 'メッセージが長すぎて {provider} で処理できません。'],
  errCliModel: ['The model name for {provider} is not valid.', 'Tên model của {provider} không hợp lệ.', '{provider} のモデル名が正しくありません。'],
  errCliFailed: ['{provider} failed: {detail}', '{provider} bị lỗi: {detail}', '{provider} でエラー：{detail}'],
  errNoResponse: [
    'The extension did not respond. Reload it and try again.',
    'Không nhận được phản hồi. Hãy tải lại extension rồi thử lại.',
    '拡張機能から応答がありません。再読み込みしてからもう一度お試しください。',
  ],

  errNeedsConsent: [
    'Automatic sending is off. Turn it on in the Worktrans popup.',
    'Chưa bật tự động gửi. Bật trong popup Worktrans.',
    '自動送信はオフです。Worktrans のポップアップでオンにできます。',
  ],

  // Hỏi trước khi tự gửi nội dung, hiện ở Chatwork và popup
  consentTitle: ['Translate automatically?', 'Bật tự động dịch?', '自動で翻訳しますか？'],
  consentWhat: ['What is sent', 'Nội dung gửi', '送信する内容'],
  consentWho: ['Sent to', 'Gửi tới', '送信先'],
  consentWhy: ['Purpose', 'Mục đích', '目的'],
  consentWhyTranslate: ['To translate them for you.', 'Để dịch cho bạn.', '翻訳のため。'],
  consentWhySuggest: ['To translate them and suggest replies.', 'Để dịch và gợi ý câu trả lời.', '翻訳と返信候補の作成のため。'],
  consentNote: [
    'Images and files are not sent. You can change this in the Worktrans popup.',
    'Ảnh và tệp không được gửi. Bạn có thể đổi lại trong popup Worktrans.',
    '画像とファイルは送信しません。Worktrans のポップアップでいつでも変更できます。',
  ],
  consentAuto: ['Turn on auto-translate', 'Bật tự động dịch', '自動翻訳をオンにする'],
  consentManual: ['Only when I click', 'Chỉ dịch khi tôi bấm', '押したときだけ翻訳'],
  consentPrivacy: ['Privacy details', 'Quyền riêng tư', 'プライバシー'],
  consentEngine: ['Choose another engine', 'Chọn công cụ khác', '別のエンジンを選ぶ'],
  consentChange: ['Change', 'Đổi', '変更'],
  consentChangeTitle: ['Change automatic sending', 'Đổi cách tự động gửi', '自動送信の設定を変更'],
  previewReady: [
    'Check the translation, then press “Send translation” again to send it.',
    'Xem lại bản dịch, rồi bấm “Gửi bản dịch” lần nữa để gửi.',
    '訳文を確認し、もう一度「翻訳して送信」を押すと送信されます。',
  ],

  // Popup
  uiLangAuto: ['Automatic', 'Tự động', '自動'],
  targetLang: ['Translate, summarize into', 'Dịch và tóm tắt sang', '翻訳・要約先の言語'],
  autoTranslate: ['Auto-translate', 'Tự động dịch', '自動で翻訳'],
  autoTranslateDesc: ['Translate every message on screen', 'Dịch mọi tin nhắn đang hiện', '表示中のメッセージをすべて翻訳'],
  replyLang: ['Translate my draft into', 'Dịch bản nháp sang', '下書きの翻訳先'],
  replyOff: ['Off', 'Tắt', 'オフ'],
  // Luôn hiện rõ nội dung nào tự được gửi tới đâu.
  sentLead: ['Sent automatically to {engine}:', 'Tự gửi tới {engine}:', '{engine} へ自動送信：'],
  sentNothing: ['Nothing is sent automatically.', 'Không tự gửi nội dung nào.', '自動送信はありません。'],
  sentList1: ['{a}.', '{a}.', '{a}。'],
  sentList2: ['{a}, {b}.', '{a}, {b}.', '{a}、{b}。'],
  sentList3: ['{a}, {b}; {c}.', '{a}, {b}; {c}.', '{a}、{b}、{c}。'],
  sendsMessages: [
    'messages loaded in open rooms',
    'tin đã tải trong phòng bạn mở',
    '開いたチャットの読み込み済みメッセージ',
  ],
  sendsDraft: ['your draft as you type', 'bản nháp khi bạn gõ', '入力中の下書き'],
  sendsOthers: ['other people’s messages on screen', 'tin của người khác trên màn hình', '画面上の他の人のメッセージ'],
  suggestDesc: ['Prepares replies to other people’s messages', 'Soạn sẵn câu trả lời cho tin của người khác', '他の人のメッセージへの返信を用意'],
  suggestNeedsAi: [
    'Needs an AI engine that is ready to use. Nothing is sent for it now.',
    'Cần một công cụ AI đã dùng được. Chưa gửi tin nào để gợi ý.',
    '設定済みの AI エンジンが必要です。この機能ではまだ何も送信しません。',
  ],
  engine: ['Engine', 'Công cụ', 'エンジン'],
  engineCliNote: ['Already signed in, no API key', 'Đã đăng nhập, không cần API key', 'ログイン済み・API キー不要'],
  toolLineGoogle: ['Machine translation', 'Dịch máy trực tuyến', 'オンライン機械翻訳'],
  toolLineSetup: ['Needs setup', 'Cần thiết lập thêm', '設定が必要です'],
  toolLineNoModel: ['No model chosen', 'Chưa chọn model', 'モデル未選択'],
  toolLineEffort: ['{model} · Reasoning: {effort}', '{model} · Suy luận: {effort}', '{model}・推論：{effort}'],
  engineGoogle: ['Google Translate', 'Google Translate', 'Google 翻訳'],
  footerVersion: ['v{version}', 'v{version}', 'v{version}'],
  footerCopyright: ['© 2026 xtieume · MIT', '© 2026 xtieume · MIT', '© 2026 xtieume · MIT'],
  footerGitHub: ['Worktrans on GitHub', 'Worktrans trên GitHub', 'GitHub の Worktrans'],
  themeLight: ['Switch to light theme', 'Chuyển sang giao diện sáng', 'ライトテーマに切り替え'],
  themeDark: ['Switch to dark theme', 'Chuyển sang giao diện tối', 'ダークテーマに切り替え'],
  reasoningEffort: ['Reasoning effort', 'Mức suy luận', '推論レベル'],
  effort_default: ['Default', 'Mặc định', '既定'],
  effort_none: ['Off', 'Tắt', 'オフ'],
  effort_minimal: ['Minimal', 'Tối thiểu', '最小'],
  effort_low: ['Low', 'Thấp', '低'],
  effort_medium: ['Medium', 'Vừa', '中'],
  effort_high: ['High', 'Cao', '高'],
  effort_xhigh: ['Very high', 'Rất cao', '非常に高'],
  effort_max: ['Maximum', 'Tối đa', '最大'],
  engineOnline: ['Online & APIs', 'Trực tuyến & API', 'オンライン / API'],
  engineGemini: ['Gemini', 'Gemini', 'Gemini'],
  engineOpenai: ['OpenAI', 'OpenAI', 'OpenAI'],
  providerZai: ['Z.AI (GLM)', 'Z.AI (GLM)', 'Z.AI (GLM)'],
  providerClaude: ['Anthropic (Claude)', 'Anthropic (Claude)', 'Anthropic (Claude)'],
  bridgeTitle: ['Set up local accounts', 'Thiết lập tài khoản trên máy', 'ローカルアカウントの設定'],
  bridgeStep1: [
    'Install Node.js 22 or later from nodejs.org.',
    'Cài Node.js 22 trở lên từ nodejs.org.',
    'nodejs.org から Node.js 22 以降をインストールします。',
  ],
  bridgeStep2: [
    'Download the Worktrans ZIP and extract it. Already loaded Worktrans from a folder? Use that folder.',
    'Tải ZIP của Worktrans rồi giải nén. Nếu đã nạp Worktrans từ một thư mục thì dùng luôn thư mục đó.',
    'Worktrans の ZIP をダウンロードして展開します。フォルダーから読み込んでいる場合は、そのフォルダーを使います。',
  ],
  bridgeDownload: ['Download ZIP from GitHub', 'Tải ZIP từ GitHub', 'GitHub から ZIP を入手'],
  bridgeStep3: [
    'Open Terminal (macOS) or PowerShell (Windows) in the folder that contains manifest.json and run:',
    'Mở Terminal (macOS) hoặc PowerShell (Windows) tại thư mục có file manifest.json rồi chạy:',
    'manifest.json があるフォルダーをターミナル（macOS）または PowerShell（Windows）で開き、実行します：',
  ],
  failoverLabel: ['Switch on usage limit', 'Tự chuyển khi hết hạn mức', '利用上限で自動切替'],
  failoverAllow: ['Allow these local accounts to receive messages', 'Cho phép các tài khoản sau nhận tin', '送信を許可するローカルアカウント'],
  failoverHint: [
    'When the selected account hits a limit, switch to another checked account (Claude Code, Codex or Cursor).',
    'Khi tài khoản đang dùng hết hạn mức, tự chuyển sang tài khoản khác nếu đã tích chọn (Claude Code, Codex hoặc Cursor).',
    '使用中のアカウントが上限に達したら、選択済みの別アカウント（Claude Code、Codex、Cursor）へ切り替えます。',
  ],
  failoverSwitched: ['Usage limit reached. Sending via {provider}.', 'Đã hết hạn mức. Đang gửi qua {provider}.', '利用上限に達しました。{provider} で送信します。'],
  errCliFallbackExhausted: [
    'Usage limit reached. No allowed local account is ready.',
    'Đã hết hạn mức. Không có tài khoản được phép nào sẵn sàng.',
    '利用上限に達しました。利用できる許可済みアカウントがありません。',
  ],
  copyInstallFailed: ['Could not copy. Select the command and copy it.', 'Không sao chép được. Hãy bôi đen lệnh rồi sao chép.', 'コピーできませんでした。コマンドを選択してコピーしてください。'],
  engineCli: ['Local accounts', 'Tài khoản trên máy', 'ローカルアカウント'],
  cliClaude: ['Claude Code', 'Claude Code', 'Claude Code'],
  cliCodex: ['Codex', 'Codex', 'Codex'],
  cliCursor: ['Cursor', 'Cursor', 'Cursor'],
  cursorWarning: [
    'Plugins, hooks or MCP servers turned on in your Cursor account may be able to read what you send.',
    'Nếu tài khoản Cursor có bật plugin, hook hoặc MCP, chúng có thể đọc được nội dung bạn gửi.',
    'Cursor でプラグイン・フック・MCP を有効にしていると、送信内容が読み取られる可能性があります。',
  ],
  engineOpencodeGo: ['OpenCode Go', 'OpenCode Go', 'OpenCode Go'],
  engineAnthropic: ['Anthropic API', 'Anthropic API', 'Anthropic 互換'],
  engineOpenaiCompat: ['OpenAI Custom', 'OpenAI tùy chỉnh', 'OpenAI 互換'],
  optSummary: ['Summaries', 'Có tóm tắt', '要約を使う'],
  optContext: ['Use conversation context', 'Dùng bối cảnh hội thoại', '会話の文脈を利用'],
  provider: ['Provider', 'Nhà cung cấp', 'プロバイダー'],
  providerCustom: ['Custom', 'Tùy chỉnh', 'カスタム'],
  baseUrl: ['Base URL', 'Base URL', 'Base URL'],
  baseUrlHintAnthropic: [
    'Must support the Anthropic Messages API. Your key is sent only here.',
    'Máy chủ hỗ trợ Anthropic Messages API. Key chỉ được gửi tới địa chỉ này.',
    'Anthropic Messages API 対応のサーバー。キーの送信先はここだけです。',
  ],
  baseUrlHintOpenai: [
    'Must support the Chat Completions API. Your key is sent only here.',
    'Máy chủ hỗ trợ Chat Completions API. Key chỉ được gửi tới địa chỉ này.',
    'Chat Completions API 対応のサーバー。キーの送信先はここだけです。',
  ],
  apiKey: ['API key', 'API key', 'API キー'],
  showKeyLabel: ['Show API key', 'Hiện API key', 'API キーを表示'],
  hideKeyLabel: ['Hide API key', 'Ẩn API key', 'API キーを隠す'],
  getKey: ['Get a key', 'Lấy key', 'キーを取得'],
  model: ['Model', 'Model', 'モデル'],
  modelHintRestricted: [
    'Google serves this model only to accounts that already used Gemini 2.5. If it fails, use {model}.',
    'Google chỉ cấp model này cho tài khoản từng dùng Gemini 2.5. Nếu lỗi, hãy dùng {model}.',
    'このモデルは Gemini 2.5 の利用実績があるアカウント専用です。エラーになる場合は {model} を使ってください。',
  ],
  modelHintRetiring: [
    'OpenAI retires this model on January 14, 2027. Switch to {model}.',
    'OpenAI ngừng model này từ ngày 14/1/2027. Hãy đổi sang {model}.',
    'OpenAI はこのモデルを 2027 年 1 月 14 日に終了します。{model} に変更してください。',
  ],
  modelList: ['Models from the API', 'Model từ API', 'API のモデル一覧'],
  modelPick: ['Choose a model', 'Chọn model', 'モデルを選択'],
  loadModels: ['Get list', 'Danh sách', '一覧'],
  testTranslate: ['Test translation', 'Dịch thử', '翻訳をテスト'],
  noKeyFallback: [
    'No API key yet. Messages are translated with Google Translate and summaries are unavailable.',
    'Chưa có API key. Tin nhắn đang được dịch bằng Google Translate và chưa tóm tắt được.',
    'API キーが未設定です。翻訳には Google 翻訳を使い、要約は利用できません。',
  ],
  noKeyBlocked: [
    'Not ready yet. Fill in the fields below to translate.',
    'Chưa dùng được. Hãy điền đủ các ô bên dưới để dịch.',
    'まだ使えません。下の項目をすべて入力してください。',
  ],
  needPermission: [
    'Press “Test translation” to allow access to {host}.',
    'Bấm “Dịch thử” để cho phép truy cập {host}.',
    '「翻訳をテスト」で {host} へのアクセスを許可してください。',
  ],
  keyCleared: [
    'The address changed, so the old key was removed. Enter the key for {host}.',
    'Địa chỉ đã đổi nên key cũ được xóa. Hãy nhập key của {host}.',
    'アドレスが変わったため、以前のキーを削除しました。{host} のキーを入力してください。',
  ],
  saved: ['Saved', 'Đã lưu', '保存しました'],
  saveFailed: ['Could not save: {error}', 'Không lưu được: {error}', '保存できませんでした：{error}'],
  loadingModels: ['Getting the model list…', 'Đang lấy danh sách model…', 'モデル一覧を取得中…'],
  testing: ['Translating a sample sentence…', 'Đang dịch câu mẫu…', '例文を翻訳中…'],
  modelsLoaded: [
    '{count} models found. Choose one or type a name.',
    'Có {count} model. Chọn một model hoặc tự nhập tên.',
    '{count} 件のモデルが見つかりました。選択するか、名前を入力してください。',
  ],
  modelsEmpty: [
    'The API returned an empty list. You can still type a model name.',
    'API trả về danh sách rỗng. Bạn vẫn có thể tự nhập tên model.',
    'API のモデル一覧は空でした。モデル名は直接入力できます。',
  ],
  modelChosen: ['Model selected. Press “Test translation” to check it.', 'Đã chọn model. Bấm “Dịch thử” để kiểm tra.', 'モデルを選択しました。「翻訳をテスト」で確認してください。'],
  testOk: ['{sample} → {result}', '{sample} → {result}', '{sample} → {result}'],

  // Side Panel chat
  openChat: ['Open chat', 'Mở chat', 'チャット'],
  openChatTitle: ['Open Worktrans chat side panel', 'Mở khung chat Worktrans ở thanh bên', 'Worktrans チャットをサイドパネルで開く'],
  openChatFailed: ['Could not open chat: {error}', 'Không mở được khung chat: {error}', 'チャットを開けませんでした：{error}'],
  chatNew: ['New chat', 'Cuộc chat mới', '新しいチャット'],
  chatSettings: ['Settings', 'Cài đặt', '設定'],
  chatBack: ['Back', 'Quay lại', '戻る'],
  chatEmptyTitle: ['Ask Worktrans', 'Hỏi Worktrans', 'Worktrans に質問'],
  chatShortcutSummarize: ['Summarize this page', 'Tóm tắt trang này', 'このページを要約'],
  chatShortcutSummarizeDesc: ['Key points from this page', 'Ý chính của trang hiện tại', '表示中ページの要点を抽出'],
  chatShortcutExplain: ['Explain selected text', 'Giải thích đoạn đã chọn', '選択箇所を説明'],
  chatShortcutExplainDesc: ['Explain the highlighted text', 'Giải thích đoạn đang bôi đen', '選択中の文章を分かりやすく説明'],
  chatPromptSummarize: [
    'Summarize the key points of this page concisely.',
    'Tóm tắt ngắn gọn các ý chính của trang này.',
    'このページの要点を簡潔に要約してください。',
  ],
  chatPromptExplain: [
    'Explain this selected text clearly.',
    'Giải thích rõ đoạn văn bản đã chọn này.',
    'この選択テキストを分かりやすく説明してください。',
  ],
  chatAttachSelection: ['Selected text', 'Đoạn đã chọn', '選択テキスト'],
  chatAttachPage: ['Current page', 'Trang hiện tại', 'このページ'],
  chatContextSelection: ['selected text', 'đoạn đã chọn', '選択テキスト'],
  chatContextPage: ['current page', 'trang hiện tại', 'このページ'],
  chatChangeEngine: ['Change engine, now using {engine}', 'Đổi công cụ, đang dùng {engine}', 'エンジンを変更（現在：{engine}）'],
  chatInputPlaceholder: ['Ask anything…', 'Nhập câu hỏi…', '質問を入力…'],
  chatInputLabel: ['Chat message', 'Tin nhắn chat', 'チャットメッセージ'],
  chatSend: ['Send message', 'Gửi tin nhắn', 'メッセージを送信'],
  chatEnterToSend: ['Enter to send', 'Enter để gửi', 'Enter で送信'],
  chatHintShiftEnter: ['Shift+Enter to send · Enter for new line', 'Shift+Enter gửi · Enter xuống dòng', 'Shift+Enter で送信・Enter で改行'],
  chatHintManual: ['Enter to send · Shift+Enter for new line', 'Enter gửi · Shift+Enter xuống dòng', 'Enter で送信・Shift+Enter で改行'],
  chatHintAttached: ['With {context}: {preview}', 'Kèm {context}: {preview}', '{context}を添付：{preview}'],
  chatTurnContext: ['With {context}', 'Kèm {context}', '{context}を添付'],
  chatThinking: ['Asking {engine}…', 'Đang hỏi {engine}…', '{engine} に問い合わせ中…'],
  chatFallbackFrom: ['Switched from {provider}', 'Tự chuyển từ {provider}', '{provider} から自動切替'],
  chatNeedsAi: [
    'Select an AI engine in Settings to chat.',
    'Chọn công cụ AI trong Cài đặt để chat.',
    '設定で AI エンジンを選ぶとチャットできます。',
  ],
  chatRestrictedPage: [
    'Cannot read this page. Paste text directly to chat.',
    'Không đọc được trang này. Hãy dán văn bản để chat.',
    'このページは読み取れません。文章を貼り付けて質問してください。',
  ],
  chatNoSelection: [
    'Highlight text on the page first.',
    'Hãy bôi đen văn bản trên trang trước.',
    'ページ上の文章を選択してからお試しください。',
  ],
  chatEmptyPage: [
    'No readable text on this page.',
    'Không có nội dung đọc được trên trang này.',
    '読み取れる文章が見つかりませんでした。',
  ],
  chatDismiss: ['Dismiss notice', 'Đóng thông báo', '通知を閉じる'],
};

// Thay đổi khi người dùng chọn bật tự động dịch. Các cài đặt khác giữ nguyên.
const CONSENT_ON = { autoConsent: 'auto', autoTranslate: true };

let uiLang = 'en';

// setting: 'auto' hoặc một mã trong UI_LANGS. Không hỗ trợ ngôn ngữ của trình duyệt thì dùng tiếng Anh.
function resolveUiLang(setting, browserLang) {
  if (UI_LANGS.includes(setting)) return setting;
  const base = String(browserLang || '').toLowerCase().split(/[-_]/)[0];
  return UI_LANGS.includes(base) ? base : 'en';
}

// Ngôn ngữ đọc và ngôn ngữ bản nháp. 'auto' là chưa từng chọn: đi theo ngôn ngữ giao diện và không bao giờ trùng ô kia.
// Người dùng từ trước 1.0.8 (đã có zaiDefaultsVersion, chưa có langDefaults) giữ mặc định cũ là Việt/Nhật.
function resolveLangs(settings, browserLang) {
  const ui = settings.zaiDefaultsVersion && !settings.langDefaults ? 'vi' : resolveUiLang(settings.uiLang, browserLang);
  const { targetLang: read, replyLang: draft } = settings;
  const targetLang = read !== 'auto' ? read : ui !== draft ? ui : otherLang(draft);
  return { targetLang, replyLang: draft !== 'auto' ? draft : otherLang(targetLang) };
}

function otherLang(lang) {
  return lang === 'ja' ? 'vi' : 'ja';
}

const LANG_LABEL_KEYS = {
  vi: 'lang_vi',
  en: 'lang_en',
  ja: 'lang_ja',
  'zh-CN': 'lang_zh_CN',
  ko: 'lang_ko',
  fr: 'lang_fr',
  th: 'lang_th',
};

function langLabelKey(code) {
  return LANG_LABEL_KEYS[code] || null;
}

// params có thể lồng một chuỗi khác dạng { key, params } để cũng được dịch theo ngôn ngữ giao diện.
function uiText(key, params = {}, lang = uiLang) {
  const text = UI_STRINGS[key]?.[UI_LANGS.indexOf(lang)];
  if (text === undefined) return key;
  return text.replace(/\{(\w+)\}/g, (raw, name) => {
    const value = params[name];
    if (value && typeof value === 'object') return uiText(value.key, value.params, lang);
    return value ?? raw;
  });
}

// Lỗi mang theo khóa trong bảng, để nơi hiển thị dịch theo ngôn ngữ đang chọn.
class UiError extends Error {
  constructor(key, params = {}) {
    super(uiText(key, params, 'en'));
    this.key = key;
    this.params = params;
  }
}

// Chuyển lỗi hoặc phản hồi lỗi của background thành tham số lồng cho uiText.
function uiErrorParam(source) {
  const key = source?.key || source?.errorKey;
  if (key) return { key, params: source.params || source.errorParams };
  return source?.message || source?.error || { key: 'errUnknown' };
}

// Gắn chữ cho phần tử và nhớ khóa ngay trên phần tử, để đổi ngôn ngữ là đổi được chữ đang hiện.
const UI_PROPS = { text: 'textContent', title: 'title', placeholder: 'placeholder', alt: 'alt', label: 'ariaLabel' };

function applyUi(el) {
  for (const [prop, [key, params]] of Object.entries(JSON.parse(el.dataset.cwtUi))) {
    el[UI_PROPS[prop]] = uiText(key, params);
  }
}

function setUi(el, strings) {
  el.dataset.cwtUi = JSON.stringify({ ...JSON.parse(el.dataset.cwtUi || '{}'), ...strings });
  applyUi(el);
}

// Nội dung không thuộc giao diện (bản dịch, chữ người dùng) thì bỏ khóa cũ để không bị ghi đè.
function setPlainText(el, text) {
  delete el.dataset.cwtUi;
  el.textContent = text;
}

function refreshUi(root = document) {
  root.querySelectorAll('[data-cwt-ui]').forEach(applyUi);
}

// ['sentList2', { a, b }] từ danh sách khóa của autoSends
function sendListText(sends) {
  return [`sentList${sends.length}`, { a: { key: sends[0] }, b: { key: sends[1] }, c: { key: sends[2] } }];
}

const PRIVACY_PAGES = { en: 'README.en.md#privacy', vi: 'README.md#quyền-riêng-tư', ja: 'README.ja.md#プライバシー' };

// Điền phần thay đổi theo cấu hình của thông báo xin đồng ý, dùng chung cho Chatwork và popup.
function renderConsent(root, engine, sends) {
  setUi(root.querySelector('.consent-what'), { text: sendListText(sends) });
  setUi(root.querySelector('.consent-who'), { text: ['errPlain', { error: engine }] });
  setUi(root.querySelector('.consent-why'), { text: [sends.includes('sendsOthers') ? 'consentWhySuggest' : 'consentWhyTranslate'] });
  root.querySelector('.consent-privacy').href = `https://github.com/xtieume/worktrans/blob/main/${PRIVACY_PAGES[uiLang]}`;
}
