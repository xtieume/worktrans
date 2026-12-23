// Mọi chữ hiển thị cho người dùng nằm trong bảng này, theo thứ tự [en, vi, ja].
// Popup, content script và background đều dùng chung. tests/i18n.test.cjs chặn chữ viết cứng ngoài bảng.
const UI_LANGS = ['en', 'vi', 'ja'];

const UI_STRINGS = {
  // Nút và khung trong Chatwork
  translate: ['Translate', 'Dịch', '翻訳'],
  translateTitle: ['Translate this message', 'Dịch tin nhắn này', 'このメッセージを翻訳'],
  showOriginal: ['Show original', 'Xem bản gốc', '原文を表示'],
  showOriginalTitle: ['Show the original message', 'Xem tin nhắn gốc', '元のメッセージを表示'],
  summarize: ['Summarize', 'Tóm tắt', '要約'],
  summarizeTitle: ['Summarize this message', 'Tóm tắt tin nhắn này', 'このメッセージを要約'],
  summaryEmpty: ['There is nothing new to summarize.', 'Không có nội dung mới để tóm tắt.', '要約する新しい内容がありません。'],
  summaryImageAlt: ['Image attached to the original message', 'Ảnh đính kèm trong tin nhắn gốc', '元のメッセージの添付画像'],
  quickTranslate: ['Quick translate', 'Dịch nhanh', 'クイック翻訳'],
  quickTranslateTitle: ['Open a box to translate any text', 'Mở khung dịch tự do', '自由に翻訳できる入力欄を開く'],
  quickPlaceholder: ['Type something to translate…', 'Gõ gì đó để dịch…', '翻訳したい文章を入力…'],
  sendTranslation: ['Send translation', 'Gửi bản dịch', '訳文を送信'],
  sendTranslationTitle: ['Send the translation now instead of your draft', 'Gửi ngay bản dịch thay cho nội dung đang gõ', '下書きの代わりに訳文をすぐに送信'],
  copy: ['Copy', 'Sao chép', 'コピー'],
  copied: ['Copied', 'Đã sao chép', 'コピーしました'],
  translating: ['Translating…', 'Đang dịch…', '翻訳中…'],
  translationIn: ['Translation ({lang})', 'Bản dịch ({lang})', '訳文（{lang}）'],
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
    'The helper program is not installed for this copy of the extension. In Terminal, open the extension folder and run: node native/install.mjs',
    'Chưa cài chương trình nhỏ cho bản extension này. Mở Terminal tại thư mục extension và chạy: node native/install.mjs',
    'この拡張機能用の補助プログラムが未インストールです。ターミナルで拡張機能のフォルダーを開き、node native/install.mjs を実行してください。',
  ],
  errCliStopped: [
    'The helper program stopped. Try again. If it keeps stopping, run again: node native/install.mjs',
    'Chương trình nhỏ đã dừng. Hãy thử lại. Nếu vẫn dừng, chạy lại: node native/install.mjs',
    '補助プログラムが停止しました。もう一度お試しください。続く場合は node native/install.mjs を再実行してください。',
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

  // Popup
  uiLangAuto: ['Automatic', 'Tự động', '自動'],
  targetLang: ['Translate, summarize into', 'Dịch và tóm tắt sang', '翻訳・要約先の言語'],
  autoTranslate: ['Auto-translate', 'Tự động dịch', '自動で翻訳'],
  replyLang: ['Translate my draft into', 'Dịch bản nháp sang', '下書きの翻訳先'],
  replyOff: ['Off', 'Tắt', 'オフ'],
  // Luôn hiện rõ nội dung nào được gửi tới đâu, theo công tắc tự động dịch và ô dịch bản nháp.
  sentAutoDraft: [
    'Sent to {engine}: every message shown, and your draft as you type.',
    'Gửi tới {engine}: mọi tin nhắn đang hiện, và bản nháp khi bạn gõ.',
    '{engine} への送信：表示中の全メッセージと、入力中の下書き。',
  ],
  sentAuto: [
    'Sent to {engine}: every message shown. Your draft is not sent.',
    'Gửi tới {engine}: mọi tin nhắn đang hiện. Bản nháp không được gửi.',
    '{engine} への送信：表示中の全メッセージ。下書きは送信されません。',
  ],
  sentDraft: [
    'Sent to {engine}: messages you translate or summarize, and your draft as you type.',
    'Gửi tới {engine}: tin nhắn bạn bấm dịch hoặc tóm tắt, và bản nháp khi bạn gõ.',
    '{engine} への送信：翻訳・要約を押したメッセージと、入力中の下書き。',
  ],
  sentManual: [
    'Sent to {engine}: only messages you translate or summarize.',
    'Gửi tới {engine}: chỉ tin nhắn bạn bấm dịch hoặc tóm tắt.',
    '{engine} への送信：翻訳・要約を押したメッセージだけ。',
  ],
  suggestSent: [
    'While on, other people’s messages on screen are sent to {engine}.',
    'Khi bật, tin của người khác trên màn hình tự được gửi tới {engine}.',
    'オンの間、画面に出た他の人のメッセージを {engine} に自動送信します。',
  ],
  suggestNeedsAi: [
    'Needs an AI engine that is ready to use. Nothing is sent for it now.',
    'Cần một công cụ AI đã dùng được. Chưa gửi tin nào để gợi ý.',
    '設定済みの AI エンジンが必要です。この機能ではまだ何も送信しません。',
  ],
  engine: ['Engine', 'Công cụ', 'エンジン'],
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
  engineOnline: ['Online services and APIs', 'Dịch vụ trực tuyến và API', 'オンラインサービスと API'],
  engineGemini: ['Gemini', 'Gemini', 'Gemini'],
  engineOpenai: ['OpenAI', 'OpenAI', 'OpenAI'],
  providerZai: ['Z.AI (GLM)', 'Z.AI (GLM)', 'Z.AI (GLM)'],
  providerClaude: ['Anthropic (Claude)', 'Anthropic (Claude)', 'Anthropic (Claude)'],
  failoverLabel: ['Switch on usage limit', 'Tự chuyển khi hết hạn mức', '利用上限で自動切替'],
  failoverAllow: ['Allow these CLIs to receive messages', 'Cho phép các CLI sau nhận tin', 'メッセージの送信を許可する CLI'],
  failoverHint: [
    'After the selected CLI hits a limit, try checked CLIs in order: Claude, Codex, OpenCode Free. Some Free models use messages to improve their models.',
    'Khi CLI đã chọn hết hạn mức, thử các mục đã tích theo thứ tự Claude, Codex, OpenCode Free. Một số model Free dùng tin để cải thiện model.',
    '選択中の CLI が上限に達したら、許可済みの Claude、Codex、OpenCode Free の順で試します。一部の Free モデルはメッセージをモデル改善に使用します。',
  ],
  failoverSwitched: ['Usage limit reached. Sending via {provider}.', 'Đã hết hạn mức. Đang gửi qua {provider}.', '利用上限に達しました。{provider} で送信します。'],
  errCliFallbackExhausted: [
    'Usage limit reached. No permitted CLI is ready.',
    'Đã hết hạn mức. Không có CLI được phép nào sẵn sàng.',
    '利用上限に達しました。利用できる許可済み CLI がありません。',
  ],
  copyInstallFailed: ['Could not copy. Select the command and copy it.', 'Không sao chép được. Hãy bôi đen lệnh rồi sao chép.', 'コピーできませんでした。コマンドを選択してコピーしてください。'],
  engineCli: ['CLI on this computer', 'CLI trên máy', 'このパソコンの CLI'],
  cliClaude: ['Claude Code', 'Claude Code', 'Claude Code'],
  cliCodex: ['Codex', 'Codex', 'Codex'],
  cliOpencode: ['OpenCode Free', 'OpenCode Free', 'OpenCode Free'],
  engineOpencodeGo: ['OpenCode Go', 'OpenCode Go', 'OpenCode Go'],
  cliHint: [
    'Uses your existing CLI sign-in and plan.',
    'Dùng đăng nhập và hạn mức sẵn có trên CLI.',
    'CLI の既存ログインとプランを使います。',
  ],
  cliHintOpencode: [
    'Free models may keep messages or train on them. The default DeepSeek model is documented as zero-retention with no training.',
    'Một số model miễn phí lưu tin hoặc dùng tin để huấn luyện. Theo tài liệu, DeepSeek mặc định không lưu và không huấn luyện.',
    '無料モデルによってはメッセージを保存・学習に使用します。既定の DeepSeek は保存・学習利用なしと記載されています。',
  ],
  engineAnthropic: ['Anthropic-compatible', 'Tương thích Anthropic', 'Anthropic 互換'],
  engineOpenaiCompat: ['OpenAI-compatible', 'Tương thích OpenAI', 'OpenAI 互換'],
  capSummaryYes: ['Summaries', 'Có tóm tắt', '要約あり'],
  capSummaryNo: ['No summaries', 'Không tóm tắt', '要約なし'],
  capContextYes: ['Uses conversation context', 'Dùng bối cảnh hội thoại', '会話の文脈を利用'],
  capContextNo: ['No conversation context', 'Không dùng bối cảnh', '会話の文脈なし'],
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
  testOk: ['Translation works ({model})\n{sample} → {result}', 'Dịch được ({model})\n{sample} → {result}', '翻訳できました（{model}）\n{sample} → {result}'],

  // Side Panel chat
  openChat: ['Open chat', 'Mở chat', 'チャット'],
  openChatTitle: ['Open Worktrans chat side panel', 'Mở khung chat Worktrans ở thanh bên', 'Worktrans チャットをサイドパネルで開く'],
  openChatFailed: ['Could not open chat: {error}', 'Không mở được khung chat: {error}', 'チャットを開けませんでした：{error}'],
  chatNew: ['New chat', 'Cuộc chat mới', '新しいチャット'],
  chatEmptyTitle: ['Ask Worktrans anything', 'Hỏi Worktrans bất cứ điều gì', 'Worktrans に何でも質問'],
  chatEmptyHint: [
    'History stays only in this Chrome session. Attach a page or selection when you want context included.',
    'Lịch sử chỉ lưu trong phiên Chrome này. Chỉ đính kèm trang hoặc đoạn chọn khi bạn muốn gửi ngữ cảnh.',
    '履歴はこの Chrome セッション内だけに保持されます。必要なときだけページや選択範囲を添付できます。',
  ],
  chatShortcutSummarize: ['Summarize this page', 'Tóm tắt trang này', 'このページを要約'],
  chatShortcutSummarizeDesc: [
    'Attach the active page and summarize its key points',
    'Đính kèm nội dung trang hiện tại và tóm tắt ý chính',
    '表示中のページを添付して要点をまとめます',
  ],
  chatShortcutExplain: ['Explain selected text', 'Giải thích đoạn đã chọn', '選択した箇所を説明'],
  chatShortcutExplainDesc: [
    'Attach the highlighted passage and explain it clearly',
    'Đính kèm đoạn văn bản đang bôi đen và giải thích rõ',
    '選択中のテキストを添付して分かりやすく説明します',
  ],
  chatPromptSummarize: [
    'Summarize the key points of this page clearly and concisely.',
    'Hãy tóm tắt ngắn gọn và rõ ràng các ý chính của trang này.',
    'このページの要点を簡潔かつ分かりやすく要約してください。',
  ],
  chatPromptExplain: [
    'Explain this selected text clearly.',
    'Hãy giải thích rõ ràng đoạn văn bản đã chọn này.',
    'この選択テキストを分かりやすく説明してください。',
  ],
  chatAttachSelection: ['Selected text', 'Đoạn đã chọn', '選択テキスト'],
  chatAttachPage: ['Current page', 'Trang hiện tại', 'このページ'],
  chatRemoveAttachment: ['Remove attached context', 'Gỡ ngữ cảnh đính kèm', '添付コンテキストを外す'],
  chatInputPlaceholder: ['Ask a question…', 'Nhập câu hỏi…', '質問を入力…'],
  chatInputLabel: ['Chat message', 'Tin nhắn chat', 'チャットメッセージ'],
  chatSend: ['Send message', 'Gửi tin nhắn', 'メッセージを送信'],
  chatHintManual: [
    'Only sends what you type. Enter to send, Shift+Enter for a new line.',
    'Chỉ gửi nội dung bạn nhập. Enter để gửi, Shift+Enter xuống dòng.',
    '入力した内容のみ送信します。Enter で送信、Shift+Enter で改行。',
  ],
  chatHintAttached: [
    'Will include: {context}. Enter to send, Shift+Enter for a new line.',
    'Sẽ gửi kèm: {context}. Enter để gửi, Shift+Enter xuống dòng.',
    '添付して送信：{context}。Enter で送信、Shift+Enter で改行。',
  ],
  chatThinking: ['Asking {engine}…', 'Đang hỏi {engine}…', '{engine} に問い合わせ中…'],
  chatFallbackFrom: ['Switched from {provider}', 'Tự chuyển từ {provider}', '{provider} から自動切替'],
  chatNeedsAi: [
    'Chat needs an AI engine. Choose an API or local CLI in the Worktrans popup.',
    'Chat cần một công cụ AI. Hãy chọn API hoặc CLI trên máy trong popup Worktrans.',
    'チャットには AI エンジンが必要です。Worktrans のポップアップで API または CLI を選んでください。',
  ],
  chatRestrictedPage: [
    'This page does not allow reading content. You can still type or paste text to chat.',
    'Trang này không cho phép đọc nội dung. Bạn vẫn có thể nhập hoặc dán văn bản để chat.',
    'このページの内容は読み取れません。テキストを入力または貼り付けてチャットできます。',
  ],
  chatNoSelection: [
    'No text is selected on this page. Highlight text first, then try again.',
    'Chưa có đoạn văn bản nào được bôi đen trên trang này. Hãy chọn văn bản rồi thử lại.',
    'ページ上でテキストが選択されていません。文章を選択してからもう一度お試しください。',
  ],
  chatEmptyPage: [
    'No readable text was found on this page.',
    'Không tìm thấy nội dung văn bản đọc được trên trang này.',
    'このページから読み取れるテキストが見つかりませんでした。',
  ],
  chatDismiss: ['Dismiss notice', 'Đóng thông báo', '通知を閉じる'],
};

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
