const LANGS = [
  ['vi', 'Tiếng Việt'],
  ['en', 'English'],
  ['ja', '日本語'],
  ['zh-CN', '中文 (简体)'],
  ['ko', '한국어'],
  ['fr', 'Français'],
  ['th', 'ไทย'],
];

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

const currentLangs = () => resolveLangs(settings, chrome.i18n.getUILanguage());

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
  if (!endpoint || (!endpoint.protocol && !endpoint.cli && !settings[endpoint.keyField])) return 'Google Translate';
  return endpoint.name || hostOf(settings[endpoint.urlField]) ||
    { key: endpoint.id === 'compat' ? 'engineOpenaiCompat' : 'engineAnthropic' };
}

function showCapability(el, on, name) {
  el.toggleAttribute('data-off', !on);
  setUi(el, { text: [name + (on ? 'Yes' : 'No')] });
}

async function render() {
  document.documentElement.lang = uiLang;
  const endpoint = currentEndpoint();
  const engine = receiverName(endpoint);

  $('uiLang').value = UI_LANGS.includes(settings.uiLang) ? settings.uiLang : 'auto';
  const langs = currentLangs();
  for (const id of ['targetLang', 'replyLang']) $(id).value = langs[id];
  for (const id of ['engine', 'zaiProvider', 'cliProvider']) $(id).value = settings[id];
  for (const id of ['autoTranslate', 'suggestReplies']) $(id).checked = settings[id];
  const missing = await missingSetup(settings);
  if (currentEndpoint()?.id !== endpoint?.id) return; // đã đổi công cụ trong lúc chờ
  setUi($('suggestHint'), { text: [missing ? 'suggestNeedsAi' : 'suggestSent', { engine }] });
  const sent = settings.autoTranslate || (settings.suggestReplies && !missing)
    ? langs.replyLang ? 'sentAutoDraft' : 'sentAuto'
    : langs.replyLang ? 'sentDraft' : 'sentManual';
  setUi($('sentTo'), { text: [sent, { engine }] });

  const usesAi = !!endpoint && engine !== 'Google Translate';
  showCapability($('capSummary'), usesAi, 'capSummary');
  showCapability($('capContext'), usesAi, 'capContext');

  $('providerRow').hidden = settings.engine !== 'zai';
  $('cliRow').hidden = settings.engine !== 'cli';
  $('endpoint').hidden = !endpoint;
  if (!endpoint) return;
  $('baseUrlRow').hidden = !endpoint.urlField;
  $('actions').hidden = $('loadModels').hidden = !endpoint.protocol && !endpoint.cli;
  $('keyRow').hidden = !!endpoint.cli;
  $('cliHint').hidden = !endpoint.cli;
  if (endpoint.cli) {
    // Điều người dùng phải biết trước khi gửi tin thì hiện như cảnh báo, không phải chữ phụ.
    $('cliHint').className = endpoint.cli === 'opencode' ? 'notice' : 'hint';
    setUi($('cliHint'), { text: [endpoint.cli === 'opencode' ? 'cliHintOpencode' : 'cliHint'] });
  }
  if (endpoint.urlField) {
    $('baseUrl').value = settings[endpoint.urlField];
    $('baseUrl').placeholder = endpoint.urlExample;
    setUi($('baseUrlHint'), { text: [endpoint.id === 'compat' ? 'baseUrlHintOpenai' : 'baseUrlHintAnthropic'] });
  }
  $('apiKey').value = settings[endpoint.keyField] || '';
  $('keyLink').hidden = !endpoint.keyUrl;
  if (endpoint.keyUrl) {
    $('keyLink').href = endpoint.keyUrl;
    setUi($('keyLink'), { text: ['getKey'] });
    $('keyLink').title = new URL(endpoint.keyUrl).host;
  }
  $('model').value = settings[endpoint.modelField];
  $('model').placeholder = endpoint.defaultModel || '';
  const oldModelHint = {
    gemini: settings.geminiModel === RESTRICTED_GEMINI_MODEL && 'modelHintRestricted',
    openai: settings.openaiModel === RETIRING_OPENAI_MODEL && 'modelHintRetiring',
  }[endpoint.id];
  $('modelHint').hidden = !oldModelHint;
  if (oldModelHint) setUi($('modelHint'), { text: [oldModelHint, { model: endpoint.defaultModel }] });

  $('notice').hidden = !missing;
  if (missing) setUi($('notice'), { text: missing });
  if (endpoint.cli && checkedCli !== endpoint.cli) checkCli(endpoint.cli);
}

// Hỏi host xem CLI đã cài và đăng nhập chưa, một lần mỗi khi chọn CLI. Không tốn lượt gọi model.
let checkedCli = null;
async function checkCli(cli) {
  checkedCli = cli;
  const res = await chrome.runtime.sendMessage({ type: 'cli-status', config: settings });
  if (currentEndpoint()?.cli !== cli || res?.ok || $('apiStatus').textContent) return;
  showApiStatus(['errPlain', { error: uiErrorParam(res || new UiError('errNoResponse')) }], 'error');
}

function showApiStatus(strings, state = '') {
  if (strings) setUi($('apiStatus'), { text: strings });
  else setPlainText($('apiStatus'), '');
  $('apiStatus').dataset.state = state;
}

function setKeyVisible(visible) {
  $('apiKey').type = visible ? 'text' : 'password';
  const key = visible ? 'hideKeyLabel' : 'showKeyLabel';
  setUi($('toggleKey'), { label: [key], title: [key] });
}

function resetApiPanel() {
  $('modelListRow').hidden = true;
  showApiStatus(null);
  setKeyVisible(false);
}

$('uiLang').addEventListener('change', () => {
  uiLang = resolveUiLang($('uiLang').value, chrome.i18n.getUILanguage());
  refreshUi();
  save({ uiLang: $('uiLang').value });
});
for (const id of ['targetLang', 'replyLang']) $(id).addEventListener('change', () => save({ [id]: $(id).value }));
for (const id of ['autoTranslate', 'suggestReplies']) $(id).addEventListener('change', () => save({ [id]: $(id).checked }));
for (const id of ['engine', 'zaiProvider', 'cliProvider']) {
  $(id).addEventListener('change', () => {
    checkedCli = null;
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
  const controls = document.querySelectorAll('#engine, #zaiProvider, #cliProvider, #endpoint select, #endpoint input, #endpoint button');
  controls.forEach(el => { el.disabled = true; });
  try {
    const { keyField, modelField, urlField, cli, defaultModel } = currentEndpoint();
    // Đọc thẳng từ ô nhập, phòng khi ô chưa kịp lưu.
    const config = { ...settings, ...currentLangs(), [modelField]: $('model').value.trim() };
    if (keyField) config[keyField] = $('apiKey').value.trim();
    if (urlField) config[urlField] = $('baseUrl').value.trim();
    const needsModel = type === 'api-test';
    const endpoint = cli ? { model: config[modelField] || defaultModel } : getEndpoint(needsModel ? config : { ...config, [modelField]: config[modelField] || '-' });
    if (urlField) config[urlField] = endpoint.baseUrl;
    if (!cli) {
      const { origin, host } = new URL(endpoint.baseUrl);
      // Gọi ngay trong click để Chrome nhận đúng thao tác người dùng.
      const granted = await chrome.permissions.request({ origins: [origin + '/*'] });
      if (!granted) throw new UiError('errPermissionDenied', { host });
    }
    await save({
      ...(keyField && { [keyField]: config[keyField] }),
      [modelField]: config[modelField] || undefined,
      ...(urlField && { [urlField]: config[urlField] }),
    });
    showApiStatus([needsModel ? 'testing' : 'loadingModels']);
    const res = await chrome.runtime.sendMessage({ type, config });
    if (!res) throw new UiError('errNoResponse');
    if (!res.ok) throw res;
    if (needsModel) {
      showApiStatus(['testOk', { model: endpoint.model, sample: testSample(config.targetLang), result: res.translated }], 'success');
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
