const DEFAULT_ZAI_BASE_URL = 'https://api.z.ai/api/anthropic';
// Dịch không cần model lớn: glm-4.5-air nhẹ, rẻ và tắt được thinking (~2s/tin khi đo thực tế).
const DEFAULT_ZAI_MODEL = 'glm-4.5-air';
const RESTRICTED_GEMINI_MODEL = 'gemini-2.5-flash-lite';
// OpenAI ngừng model này ngày 14/1/2027.
const RETIRING_OPENAI_MODEL = 'gpt-4o-mini';

// Mỗi nơi nhận key có ô lưu key riêng, nên đổi nhà cung cấp không bao giờ gửi key sang host khác.
// protocol quy định rõ kiểu API, không suy từ đuôi URL. Mục không có protocol thì background gọi riêng.
// Các khóa zai* là tên cũ, giữ nguyên để người đang dùng không mất cấu hình.
const ENDPOINTS = {
  gemini: {
    name: 'Gemini', keyField: 'geminiApiKey', modelField: 'geminiModel', defaultModel: 'gemini-3.5-flash-lite',
    keyUrl: 'https://aistudio.google.com/apikey',
  },
  openai: {
    name: 'OpenAI', effortField: 'openaiEffort', keyField: 'openaiApiKey', modelField: 'openaiModel', defaultModel: 'gpt-6-luna',
    keyUrl: 'https://platform.openai.com/api-keys',
  },
  zai: {
    name: 'Z.AI', keyField: 'zaiApiKey', modelField: 'zaiModel', defaultModel: DEFAULT_ZAI_MODEL,
    protocol: 'anthropic', baseUrl: DEFAULT_ZAI_BASE_URL, keyUrl: 'https://z.ai/manage-apikey/apikey-list',
  },
  anthropic: {
    name: 'Anthropic', effortField: 'claudeApiEffort', keyField: 'claudeApiKey', modelField: 'claudeModel', defaultModel: 'claude-haiku-5-5',
    protocol: 'anthropic', baseUrl: 'https://api.anthropic.com', keyUrl: 'https://platform.claude.com/settings/keys',
  },
  custom: {
    keyField: 'customApiKey', modelField: 'customModel', urlField: 'customBaseUrl',
    protocol: 'anthropic', urlExample: 'https://example.com/anthropic',
  },
  'opencode-go': {
    name: 'OpenCode Go', keyField: 'opencodeGoApiKey', modelField: 'opencodeGoModel', defaultModel: 'glm-5.3-flash',
    protocol: 'openai', baseUrl: 'https://opencode.ai/inference/go/openai/v1',
    modelsUrl: 'https://opencode.ai/inference/go/v1/models', keyUrl: 'https://opencode.ai/console',
  },
  compat: {
    keyField: 'compatApiKey', modelField: 'compatModel', urlField: 'compatBaseUrl',
    protocol: 'openai', urlExample: 'https://example.com/v1',
  },
};
// CLI chính chủ trên máy, dùng đăng nhập sẵn có của nó qua native/host.mjs. Không có key, không có địa chỉ.
// Model mặc định là loại nhanh, rẻ.
const CLI_PROVIDERS = ['claude', 'codex', 'cursor'];
Object.assign(ENDPOINTS, {
  'cli-claude': { name: 'Claude Code', effortField: 'cliClaudeEffort', modelField: 'cliClaudeModel', defaultModel: 'haiku', cli: 'claude' },
  'cli-codex': { name: 'Codex', effortField: 'cliCodexEffort', modelField: 'cliCodexModel', defaultModel: 'gpt-6-luna', cli: 'codex' },
  'cli-cursor': { name: 'Cursor', modelField: 'cliCursorModel', defaultModel: 'auto', cli: 'cursor' },
});
const ANTHROPIC_PROVIDERS = ['zai', 'anthropic', 'custom'];

const DEFAULT_SETTINGS = {
  uiLang: 'auto',
  popupTheme: 'auto',
  targetLang: 'auto', // xem resolveLangs
  autoConsent: '', // '' chưa chọn, 'auto' cho phép tự gửi, 'manual' chỉ gửi khi bấm
  autoTranslate: true,
  replyLang: 'auto',
  suggestReplies: false,
  showSummary: true,
  useContext: true,
  engine: 'google',
  zaiProvider: 'zai',
  cliProvider: 'claude',
  cliFailover: false,
  cliFallbacks: [],
  chatEnterToSend: false,
  zaiBaseUrl: DEFAULT_ZAI_BASE_URL,
  zaiDefaultsVersion: 0,
  langDefaults: false,
};
for (const { keyField, modelField, urlField, effortField, defaultModel = '' } of Object.values(ENDPOINTS)) {
  if (keyField) DEFAULT_SETTINGS[keyField] = '';
  if (effortField) DEFAULT_SETTINGS[effortField] = '';
  DEFAULT_SETTINGS[modelField] = defaultModel;
  if (urlField) DEFAULT_SETTINGS[urlField] = '';
}

// v1: chuyển URL PaaS cũ sang endpoint Anthropic. v2: đổi default cũ glm-5.3-flash sang glm-4.5-air.
// v3: mục Z.AI cố định URL, nên URL tự nhập (kèm key và model) chuyển sang đúng nhà cung cấp của nó.
function getZaiDefaultsMigration(config) {
  const version = config.zaiDefaultsVersion || 0;
  if (version >= 3) return {};
  const patch = { zaiDefaultsVersion: 3 };
  const storedUrl = config.zaiBaseUrl || DEFAULT_ZAI_BASE_URL;
  let baseUrl;
  try {
    baseUrl = normalizeApiBaseUrl(storedUrl);
  } catch {
    baseUrl = null;
  }
  if (version < 1 && baseUrl === 'https://api.z.ai/api/paas/v4') {
    return { ...patch, zaiBaseUrl: DEFAULT_ZAI_BASE_URL, zaiModel: DEFAULT_ZAI_MODEL };
  }
  if (baseUrl && anthropicApiBaseUrl(baseUrl) === DEFAULT_ZAI_BASE_URL + '/v1') {
    if (version < 2 && (config.zaiModel === 'glm-5.3-flash' || (version < 1 && config.zaiModel === 'glm-4.5-flash'))) {
      patch.zaiModel = DEFAULT_ZAI_MODEL;
    }
    return patch;
  }

  const url = baseUrl && new URL(baseUrl);
  const isAnthropicPath = !url || /\/anthropic(?:\/v1)?$/.test(url.pathname); // cách phân loại của bản cũ
  const id = url?.origin === ENDPOINTS.anthropic.baseUrl ? 'anthropic' : isAnthropicPath ? 'custom' : 'compat';
  const { keyField, modelField, urlField } = ENDPOINTS[id];
  patch[keyField] = config.zaiApiKey || '';
  patch[modelField] = config.zaiModel || DEFAULT_ZAI_MODEL;
  if (urlField) patch[urlField] = baseUrl || storedUrl;
  if (id === 'compat') {
    if (config.engine === 'zai') patch.engine = 'compat';
  } else {
    patch.zaiProvider = id;
  }
  // Key của host khác không được nằm lại ở mục Z.AI.
  if (url?.origin !== new URL(DEFAULT_ZAI_BASE_URL).origin) patch.zaiApiKey = '';
  patch.zaiModel = DEFAULT_ZAI_MODEL;
  patch.zaiBaseUrl = DEFAULT_ZAI_BASE_URL;
  return patch;
}

// Bản trước 1.0.8 mặc định dịch sang tiếng Việt, nháp sang tiếng Nhật. Ghi hẳn ra để người đang dùng không bị đổi.
function getLangDefaultsMigration(config, fromOldVersion) {
  if (config.langDefaults && !fromOldVersion) return {};
  const patch = { langDefaults: true };
  if (fromOldVersion || config.zaiDefaultsVersion) {
    if (config.targetLang === 'auto') patch.targetLang = 'vi';
    if (config.replyLang === 'auto') patch.replyLang = 'ja';
  }
  return patch;
}

// Câu mẫu của nút "Dịch thử" không được cùng ngôn ngữ với đích.
const testSample = target => target === 'ja' ? 'Good morning.' : 'おはようございます。';

// Nếu người dùng cũ từng lưu CLI đã gỡ (vd. opencode), tự lùi về provider hợp lệ.
function getCliCleanup(config) {
  const patch = {};
  if (!CLI_PROVIDERS.includes(config.cliProvider)) patch.cliProvider = 'claude';
  if (Array.isArray(config.cliFallbacks) && config.cliFallbacks.some(cli => !CLI_PROVIDERS.includes(cli))) {
    patch.cliFallbacks = config.cliFallbacks.filter(cli => CLI_PROVIDERS.includes(cli));
  }
  return patch;
}

// targetLang và replyLang trả về còn có thể là 'auto', dùng resolveLangs để lấy ngôn ngữ thật.
async function loadSettings(fromOldVersion = false) {
  const settings = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const migration = { ...getLangDefaultsMigration(settings, fromOldVersion), ...getZaiDefaultsMigration(settings), ...getCliCleanup(settings) };
  if (Object.keys(migration).length) {
    await chrome.storage.sync.set(migration).catch(() => {}); // không ghi được thì lần đọc sau chuyển lại
    Object.assign(settings, migration);
  }
  return settings;
}

// Mục trong ENDPOINTS mà cấu hình đang chọn, hoặc null với Google Translate.
function getEndpointId(settings) {
  if (settings.engine === 'zai') return ANTHROPIC_PROVIDERS.includes(settings.zaiProvider) ? settings.zaiProvider : 'zai';
  if (settings.engine === 'cli') return `cli-${CLI_PROVIDERS.includes(settings.cliProvider) ? settings.cliProvider : 'claude'}`;
  return Object.hasOwn(ENDPOINTS, settings.engine) ? settings.engine : null;
}

// Cấu hình đầy đủ để gọi API. Thiếu gì thì báo đúng ô đó.
function effortOptions(id, model) {
  if (id === 'openai' && model === 'gpt-6-luna') return ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
  if (id === 'anthropic' && model === 'claude-haiku-5-5') return ['low', 'medium', 'high', 'xhigh', 'max'];
  return [];
}

function getEndpoint(settings) {
  const id = getEndpointId(settings);
  const { name, keyField, modelField, urlField, defaultModel, protocol, baseUrl: fixedUrl, urlExample } = ENDPOINTS[id];
  let baseUrl = fixedUrl;
  if (urlField) {
    if (!settings[urlField]?.trim()) throw new UiError('errMissingUrl');
    baseUrl = normalizeApiBaseUrl(settings[urlField], urlExample);
  }
  const provider = name || new URL(baseUrl).host;
  const apiKey = (settings[keyField] || '').trim();
  if (!apiKey) throw new UiError('errMissingKey', { provider });
  const model = (settings[modelField] || defaultModel || '').trim();
  if (!model) throw new UiError('errMissingModel', { provider });
  const selectedEffort = settings[ENDPOINTS[id].effortField];
  const effort = effortOptions(id, model).includes(selectedEffort) ? selectedEffort : undefined;
  return { id, provider, protocol, baseUrl, apiKey, model, effort };
}

// Điều còn thiếu để engine AI đang chọn chạy được, hoặc null. Google Translate không phải engine AI.
async function missingSetup(settings) {
  const id = getEndpointId(settings);
  if (!id) return ['suggestNeedsAi'];
  if (ENDPOINTS[id].cli) return null; // popup hỏi trạng thái CLI riêng; lúc chạy thiếu gì thì lỗi báo rõ
  if (!ENDPOINTS[id].protocol) return settings[ENDPOINTS[id].keyField] ? null : ['noKeyFallback'];
  try {
    const { origin, host } = new URL(getEndpoint(settings).baseUrl);
    return await chrome.permissions.contains({ origins: [origin + '/*'] }) ? null : ['needPermission', { host }];
  } catch {
    return ['noKeyBlocked'];
  }
}

function hostOf(url) {
  try {
    return new URL(normalizeApiBaseUrl(url)).host;
  } catch {
    return '';
  }
}

// Tên nơi thật sự nhận tin nhắn, kể cả tài khoản được phép nhận thay khi hết hạn mức. Gemini và OpenAI chưa có key thì vẫn dịch bằng Google.
function receiverName(settings) {
  const id = getEndpointId(settings);
  const endpoint = id && ENDPOINTS[id];
  if (!endpoint || (!endpoint.protocol && !endpoint.cli && !settings[endpoint.keyField])) return 'Google Translate';
  if (endpoint.cli && settings.cliFailover && Array.isArray(settings.cliFallbacks)) {
    const others = CLI_PROVIDERS.filter(cli => cli !== endpoint.cli && settings.cliFallbacks.includes(cli));
    return [endpoint.cli, ...others].map(cli => ENDPOINTS[`cli-${cli}`].name).join(', ');
  }
  return endpoint.name || hostOf(settings[endpoint.urlField]) ||
    { key: id === 'compat' ? 'engineOpenaiCompat' : 'engineAnthropic' };
}

// Những nội dung Chatwork tự được gửi đi với cấu hình này. missing: kết quả của missingSetup.
function autoSends(settings, missing, browserLang) {
  if (settings.autoConsent !== 'auto') return [];
  return [
    settings.autoTranslate && 'sendsMessages',
    resolveLangs(settings, browserLang).replyLang && 'sendsDraft',
    settings.suggestReplies && !missing && 'sendsOthers',
  ].filter(Boolean);
}

function anthropicApiBaseUrl(baseUrl) {
  return baseUrl.endsWith('/v1') ? baseUrl : `${baseUrl}/v1`;
}

function normalizeApiBaseUrl(value, example = ENDPOINTS.custom.urlExample) {
  let url;
  try {
    url = new URL(value.trim());
  } catch {
    throw new UiError('errInvalidUrl', { example });
  }
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) {
    throw new UiError('errUnsafeUrl');
  }
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/chat\/completions$/, '').replace(/\/v1\/messages$/, '/v1');
  return url.href.replace(/\/+$/, '');
}

// Popup và Side Panel hỏi background. Chrome báo "Receiving end does not exist" khi background chưa chạy:
// tin chưa tới nơi nên gửi lại một lần là an toàn, vẫn không được thì nhắc tải lại extension.
async function askBackground(message, retry = true) {
  try {
    const res = await chrome.runtime.sendMessage(message);
    if (res) return res;
  } catch (err) {
    if (!/receiving end does not exist/i.test(err?.message)) throw err;
    if (retry) {
      await new Promise(resolve => setTimeout(resolve, 500));
      return askBackground(message, false);
    }
  }
  throw new UiError('errNoResponse');
}
