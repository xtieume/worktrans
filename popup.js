const LANGS = [
  ['vi', 'Tiếng Việt'],
  ['en', 'English'],
  ['ja', '日本語'],
  ['zh-CN', '中文 (简体)'],
  ['ko', '한국어'],
  ['fr', 'Français'],
  ['th', 'ไทย'],
];
const SAMPLE = 'おはようございます。';

const $ = id => document.getElementById(id);
let settings = { ...DEFAULT_SETTINGS };

for (const select of [$('targetLang'), $('replyLang')]) {
  for (const [code, name] of LANGS) select.add(new Option(name, code));
}
document.querySelectorAll('[data-i18n]').forEach(el => setUi(el, { text: [el.dataset.i18n] }));

let savedTimer = 0;
function showSaveStatus(strings) {
  clearTimeout(savedTimer);
  setUi($('saveStatus'), { text: strings });
  savedTimer = setTimeout(() => setPlainText($('saveStatus'), ''), strings[0] === 'saved' ? 2000 : 8000);
}

// Giá trị undefined nghĩa là xóa khỏi bộ nhớ, để mục đó đi theo mặc định của bản mới sau này.
async function save(patch) {
  try {
    const removed = Object.keys(patch).filter(key => patch[key] === undefined);
    const changed = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
    if (removed.length) await chrome.storage.sync.remove(removed);
    if (Object.keys(changed).length) await chrome.storage.sync.set(changed);
    Object.assign(settings, changed);
    for (const key of removed) settings[key] = DEFAULT_SETTINGS[key];
    showSaveStatus(['saved']);
  } catch (err) {
    showSaveStatus(['saveFailed', { error: uiErrorParam(err) }]);
  }
  await render();
}

function currentEndpoint() {
  const id = getEndpointId(settings);
  return id && { id, ...ENDPOINTS[id] };
}

function hostOf(url) {
  try {
    return new URL(normalizeApiBaseUrl(url)).host;
  } catch {
    return '';
  }
}

// Tên nơi thật sự nhận tin nhắn. Gemini và OpenAI chưa có key thì vẫn dịch bằng Google.
function receiverName(endpoint) {
  if (!endpoint || (!endpoint.protocol && !settings[endpoint.keyField])) return 'Google Translate';
  return endpoint.name || hostOf(settings[endpoint.urlField]) ||
    { key: endpoint.id === 'compat' ? 'engineOpenaiCompat' : 'engineAnthropic' };
}

// Điều còn thiếu để dịch được, hoặc null.
async function missingSetup(endpoint) {
  if (!endpoint.protocol) return settings[endpoint.keyField] ? null : ['noKeyFallback'];
  try {
    const { origin, host } = new URL(getEndpoint(settings).baseUrl);
    return await chrome.permissions.contains({ origins: [origin + '/*'] }) ? null : ['needPermission', { host }];
  } catch {
    return ['noKeyBlocked'];
  }
}

function showCapability(el, on, name) {
  el.toggleAttribute('data-off', !on);
  setUi(el, { text: [name + (on ? 'Yes' : 'No')] });
}

async function render() {
  document.documentElement.lang = uiLang;
  const endpoint = currentEndpoint();
  const engine = receiverName(endpoint);

  document.querySelector(`[name="uiLang"][value="${UI_LANGS.includes(settings.uiLang) ? settings.uiLang : 'auto'}"]`).checked = true;
  setUi($('uiLangHint'), { text: ['uiLangHint', { lang: UI_LANG_NAMES[resolveUiLang('auto', chrome.i18n.getUILanguage())] }] });
  for (const id of ['targetLang', 'replyLang', 'engine', 'zaiProvider']) $(id).value = settings[id];
  $('autoTranslate').checked = settings.autoTranslate;
  setUi($('autoHint'), { text: [settings.autoTranslate ? 'autoOnHint' : 'autoOffHint', { engine }] });
  setUi($('replyHint'), { text: settings.replyLang ? ['replyOnHint', { engine }] : ['replyOffHint'] });

  const usesAi = !!endpoint && engine !== 'Google Translate';
  showCapability($('capSummary'), usesAi, 'capSummary');
  showCapability($('capContext'), usesAi, 'capContext');

  $('endpoint').hidden = !endpoint;
  if (!endpoint) return;
  $('providerRow').hidden = settings.engine !== 'zai';
  $('baseUrlRow').hidden = !endpoint.urlField;
  $('actions').hidden = !endpoint.protocol;
  if (endpoint.urlField) {
    $('baseUrl').value = settings[endpoint.urlField];
    $('baseUrl').placeholder = endpoint.urlExample;
    setUi($('baseUrlHint'), { text: [endpoint.id === 'compat' ? 'baseUrlHintOpenai' : 'baseUrlHintAnthropic'] });
  }
  $('apiKey').value = settings[endpoint.keyField];
  $('keyHint').hidden = !endpoint.keyUrl;
  if (endpoint.keyUrl) {
    $('keyLink').href = endpoint.keyUrl;
    setUi($('keyLink'), { text: ['getKey', { host: new URL(endpoint.keyUrl).host }] });
  }
  $('model').value = settings[endpoint.modelField];
  $('model').placeholder = endpoint.defaultModel || '';
  const restricted = endpoint.id === 'gemini' && settings.geminiModel === RESTRICTED_GEMINI_MODEL;
  $('modelHint').hidden = !restricted;
  if (restricted) setUi($('modelHint'), { text: ['modelHintRestricted', { model: endpoint.defaultModel }] });

  const missing = await missingSetup(endpoint);
  if (currentEndpoint()?.id !== endpoint.id) return; // đã đổi công cụ trong lúc chờ
  $('notice').hidden = !missing;
  if (missing) setUi($('notice'), { text: missing });
}

function showApiStatus(strings, state = '') {
  if (strings) setUi($('apiStatus'), { text: strings });
  else setPlainText($('apiStatus'), '');
  $('apiStatus').dataset.state = state;
}

function setKeyVisible(visible) {
  $('apiKey').type = visible ? 'text' : 'password';
  setUi($('toggleKey'), { text: [visible ? 'hideKey' : 'showKey'], label: [visible ? 'hideKeyLabel' : 'showKeyLabel'] });
}

function resetApiPanel() {
  $('modelListRow').hidden = true;
  showApiStatus(null);
  setKeyVisible(false);
}

document.querySelectorAll('[name="uiLang"]').forEach(radio => radio.addEventListener('change', () => {
  uiLang = resolveUiLang(radio.value, chrome.i18n.getUILanguage());
  refreshUi();
  save({ uiLang: radio.value });
}));
for (const id of ['targetLang', 'replyLang']) $(id).addEventListener('change', () => save({ [id]: $(id).value }));
$('autoTranslate').addEventListener('change', () => save({ autoTranslate: $('autoTranslate').checked }));
for (const id of ['engine', 'zaiProvider']) {
  $(id).addEventListener('change', () => {
    resetApiPanel();
    save({ [id]: $(id).value });
  });
}
$('toggleKey').addEventListener('click', () => setKeyVisible($('apiKey').type === 'password'));

$('apiKey').addEventListener('change', () => {
  $('modelListRow').hidden = true;
  showApiStatus(null);
  save({ [currentEndpoint().keyField]: $('apiKey').value.trim() });
});
$('model').addEventListener('change', () => save({ [currentEndpoint().modelField]: $('model').value.trim() || undefined }));
$('baseUrl').addEventListener('change', () => {
  const { urlField, keyField } = currentEndpoint();
  const value = $('baseUrl').value.trim();
  const patch = { [urlField]: value };
  resetApiPanel();
  // Key thuộc về địa chỉ cũ thì không được gửi sang địa chỉ mới.
  if (settings[keyField] && settings[urlField] && hostOf(settings[urlField]) !== hostOf(value)) {
    patch[keyField] = '';
    showApiStatus(['keyCleared', { host: hostOf(value) || value || { key: 'providerCustom' } }]);
  }
  save(patch);
});
$('modelList').addEventListener('change', () => {
  if (!$('modelList').value) return;
  save({ [currentEndpoint().modelField]: $('modelList').value });
  showApiStatus(['modelChosen']);
});

async function runApiAction(type) {
  const controls = document.querySelectorAll('#engine, #endpoint select, #endpoint input, #endpoint button');
  controls.forEach(el => { el.disabled = true; });
  try {
    const { keyField, modelField, urlField } = currentEndpoint();
    // Đọc thẳng từ ô nhập, phòng khi ô chưa kịp lưu.
    const config = { ...settings, [keyField]: $('apiKey').value.trim(), [modelField]: $('model').value.trim() };
    if (urlField) config[urlField] = $('baseUrl').value.trim();
    const needsModel = type === 'api-test';
    const endpoint = getEndpoint(needsModel ? config : { ...config, [modelField]: config[modelField] || '-' });
    if (urlField) config[urlField] = endpoint.baseUrl;
    const { origin, host } = new URL(endpoint.baseUrl);
    // Gọi ngay trong click để Chrome nhận đúng thao tác người dùng.
    const granted = await chrome.permissions.request({ origins: [origin + '/*'] });
    if (!granted) throw new UiError('errPermissionDenied', { host });
    await save({
      [keyField]: config[keyField],
      [modelField]: config[modelField] || undefined,
      ...(urlField && { [urlField]: config[urlField] }),
    });
    showApiStatus([needsModel ? 'testing' : 'loadingModels']);
    const res = await chrome.runtime.sendMessage({ type, config });
    if (!res) throw new UiError('errNoResponse');
    if (!res.ok) throw res;
    if (needsModel) {
      showApiStatus(['testOk', { model: endpoint.model, sample: SAMPLE, result: res.translated }], 'success');
      return;
    }
    const placeholder = new Option('', '');
    setUi(placeholder, { text: ['modelPick'] });
    $('modelList').replaceChildren(placeholder, ...res.models.map(id => new Option(id, id)));
    $('modelListRow').hidden = !res.models.length;
    showApiStatus(res.models.length ? ['modelsLoaded', { count: res.models.length }] : ['modelsEmpty'], 'success');
  } catch (err) {
    showApiStatus(['errPlain', { error: uiErrorParam(err) }], 'error');
  } finally {
    controls.forEach(el => { el.disabled = false; });
  }
}
$('testTranslate').addEventListener('click', () => runApiAction('api-test'));
$('loadModels').addEventListener('click', () => runApiAction('api-models'));

loadSettings().then(items => {
  settings = items;
  uiLang = resolveUiLang(settings.uiLang, chrome.i18n.getUILanguage());
  setKeyVisible(false);
  refreshUi();
  return render();
});
