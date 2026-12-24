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
let failoverStatus;
let activeTab = null;
const effortCatalogs = new Map();

if (new URLSearchParams(location.search).has('embedded')) document.body.classList.add('embedded');
chrome.tabs?.query({ active: true, currentWindow: true }).then(([tab]) => { activeTab = tab || null; }).catch(() => {});

for (const select of [$('targetLang'), $('replyLang')]) {
  for (const [code, name] of LANGS) select.add(new Option(name, code));
}
document.querySelectorAll('[data-i18n]').forEach(el => setUi(el, { text: [el.dataset.i18n] }));

const colorPreference = matchMedia('(prefers-color-scheme: dark)');
const darkTheme = () => settings.popupTheme === 'dark' || (settings.popupTheme === 'auto' && colorPreference.matches);

function renderTheme() {
  const dark = darkTheme();
  document.documentElement.dataset.theme = settings.popupTheme;
  $('themeToggle').dataset.dark = dark;
  const label = dark ? 'themeLight' : 'themeDark';
  setUi($('themeToggle'), { title: [label], label: [label] });
}

// Hai màn: màn chính và màn chọn công cụ. Màn đang mở nằm ở hash để Side Panel mở thẳng được từng màn.
let shownView = '';
let loaded = false;
let reviewing = false; // đang mở lại câu hỏi từ màn chính
let askedFor = {}; // công tắc vừa bật khi chưa đồng ý, chỉ có hiệu lực nếu người dùng đồng ý
const embedded = document.body.classList.contains('embedded');
function renderView() {
  // Chưa chọn thì hỏi trước khi vào màn chính. Màn công cụ vẫn mở được để đổi nơi nhận trước khi quyết định.
  const view = location.hash === '#tools' ? 'tools' : reviewing || (loaded && !settings.autoConsent) ? 'consent' : 'home';
  $('consentView').hidden = view !== 'consent';
  $('homeView').hidden = view !== 'home';
  $('toolsView').hidden = view !== 'tools';
  if (embedded && view !== shownView) parent.postMessage({ type: 'settings-view', view }, '*'); // chỉ chứa tên màn, không có dữ liệu riêng
  shownView = view;
}
function showView(view) {
  history.replaceState(null, '', `#${view}`);
  renderView();
}
addEventListener('hashchange', renderView);
$('openTools').addEventListener('click', () => {
  showView('tools');
  document.querySelector('[name="tool"]:checked')?.focus();
});
$('backHome').addEventListener('click', () => {
  showView('home');
  $($('consentView').hidden ? 'openTools' : 'consentEngine').focus();
});

function askConsent(patch = {}) {
  askedFor = patch;
  reviewing = true;
  render();
  renderView();
  $('consentAuto').focus();
}
async function answerConsent(patch) {
  if (patch) await save(patch);
  if (patch && settings.autoConsent !== patch.autoConsent) return; // không lưu được thì vẫn đang hỏi, lỗi đã hiện bên dưới
  askedFor = {};
  reviewing = false;
  renderView();
  $('changeConsent').focus();
}
$('changeConsent').addEventListener('click', () => askConsent());
$('consentEngine').addEventListener('click', () => $('openTools').click());
$('consentAuto').addEventListener('click', () => answerConsent({ ...askedFor, ...CONSENT_ON }));
$('consentManual').addEventListener('click', () => answerConsent({ autoConsent: 'manual' }));
// Đóng khi chưa từng chọn nghĩa là không đồng ý. Đóng lúc xem lại thì giữ lựa chọn cũ.
$('consentClose').addEventListener('click', () => answerConsent(settings.autoConsent ? null : { autoConsent: 'manual' }));
renderView();

$('themeToggle').addEventListener('click', () => save({ popupTheme: darkTheme() ? 'light' : 'dark' }));
colorPreference.addEventListener('change', renderTheme);

$('openChat').addEventListener('click', () => {
  if (!chrome.sidePanel?.open) return;
  const openPanel = tab => {
    const target = tab?.windowId != null ? { windowId: tab.windowId } : tab?.id != null ? { tabId: tab.id } : null;
    if (!target) return;
    chrome.sidePanel.open(target)
      .then(() => window.close())
      .catch(err => showSaveStatus(['openChatFailed', { error: uiErrorParam(err) }]));
  };
  if (activeTab) return openPanel(activeTab);
  chrome.tabs?.query({ active: true, currentWindow: true }).then(([tab]) => openPanel(tab)).catch(() => {});
});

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
  testLine = null; // kết quả dịch thử cũ không còn đúng với cấu hình mới
  await render();
}

const currentLangs = () => resolveLangs(settings, chrome.i18n.getUILanguage());

function currentEndpoint() {
  const id = getEndpointId(settings);
  return id && { id, ...ENDPOINTS[id] };
}

// Dòng nhỏ dưới tên công cụ ở màn chính: kết quả dịch thử, điều còn thiếu, hoặc model đang dùng.
let testLine = null;
function renderToolLine(endpoint, missing) {
  const line = $('toolLine');
  line.dataset.state = testLine?.state || '';
  if (testLine) return setUi(line, { text: testLine.text });
  if (!endpoint) return setUi(line, { text: ['toolLineGoogle'] });
  if (missing) return setUi(line, { text: missing[0] === 'needPermission' ? missing : ['toolLineSetup'] });
  const model = settings[endpoint.modelField] || endpoint.defaultModel || uiText('toolLineNoModel');
  const effort = !$('effortRow').hidden && $('effort').selectedOptions[0]?.text;
  setPlainText(line, effort ? uiText('toolLineEffort', { model, effort: effort.toLowerCase() }) : model);
}

async function render() {
  document.documentElement.lang = uiLang;
  renderTheme();
  const version = chrome.runtime.getManifest?.().version;
  if (version) setUi($('popupVersion'), { text: ['footerVersion', { version }] });
  setUi($('repoLink'), { title: ['footerGitHub'], label: ['footerGitHub'] });
  setUi($('openChat'), { title: ['openChatTitle'] });
  setUi($('backHome'), { title: ['chatBack'], label: ['chatBack'] });
  const endpoint = currentEndpoint();
  const engine = receiverName(settings);
  const auto = settings.autoConsent === 'auto';

  $('uiLang').value = UI_LANGS.includes(settings.uiLang) ? settings.uiLang : 'auto';
  const langs = currentLangs();
  for (const id of ['targetLang', 'replyLang']) $(id).value = langs[id];
  const tool = settings.engine === 'cli' ? endpoint.cli : settings.engine;
  for (const input of document.querySelectorAll('[name="tool"]')) {
    input.checked = input.value === tool;
    if (input.checked) {
      setPlainText($('selectedTool'), input.parentElement.textContent.trim());
      $('selectedToolIcon').src = `icons/tools/${tool}.svg`;
    }
  }
  for (const input of document.querySelectorAll('[name="zaiProvider"]')) input.checked = input.value === settings.zaiProvider;
  for (const input of document.querySelectorAll('[name="fallback"]')) {
    input.checked = Array.isArray(settings.cliFallbacks) && settings.cliFallbacks.includes(input.value);
  }
  $('cliOptions').hidden = settings.engine !== 'cli';
  $('cliFailover').checked = settings.cliFailover;
  $('failoverTargets').hidden = !settings.cliFailover;
  $('cursorWarning').hidden = settings.engine !== 'cli' ||
    (settings.cliProvider !== 'cursor' && !(settings.cliFailover && settings.cliFallbacks?.includes('cursor')));
  renderFailoverStatus();
  for (const id of ['autoTranslate', 'suggestReplies']) $(id).checked = auto && settings[id];
  const missing = await missingSetup(settings);
  if (currentEndpoint()?.id !== endpoint?.id) return; // đã đổi công cụ trong lúc chờ
  setUi($('suggestHint'), { text: [missing ? 'suggestNeedsAi' : 'suggestDesc'] });
  // Nói rõ nội dung nào tự được gửi tới đâu. Bấm dịch hay tóm tắt từng tin là người dùng tự gửi.
  const sends = autoSends(settings, missing, chrome.i18n.getUILanguage());
  setUi($('sentLead'), { text: sends.length ? ['sentLead', { engine }] : ['sentNothing'] });
  if (sends.length) setUi($('sentText'), { text: sendListText(sends) });
  else setPlainText($('sentText'), '');
  setUi($('changeConsent'), { title: ['consentChangeTitle'] });
  setUi($('consentClose'), { title: ['close'], label: ['close'] });
  renderConsent($('consentView'), engine, autoSends({ ...settings, ...askedFor, ...CONSENT_ON }, missing, chrome.i18n.getUILanguage()));

  // Google Translate không tóm tắt và không nhận bối cảnh.
  const usesAi = !!endpoint && engine !== 'Google Translate';
  for (const id of ['showSummary', 'useContext']) {
    $(id).disabled = !usesAi;
    $(id).checked = usesAi && settings[id];
  }

  $('providerRow').hidden = settings.engine !== 'zai';
  $('endpoint').hidden = !endpoint;
  $('effortRow').hidden = true;
  renderToolLine(endpoint, missing);
  if (!endpoint) return;
  $('baseUrlRow').hidden = !endpoint.urlField;
  $('loadModels').hidden = !endpoint.protocol && !endpoint.cli;
  $('keyRow').hidden = !!endpoint.cli;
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
  await renderEffort(endpoint);
  if (currentEndpoint()?.id === endpoint.id) renderToolLine(endpoint, missing);
}

async function renderEffort(endpoint) {
  const model = ($('model').value || endpoint.defaultModel || '').trim();
  $('effortRow').hidden = true;
  if (!endpoint.effortField) return;
  let levels = effortOptions(endpoint.id, model);
  if (endpoint.cli) {
    if (!effortCatalogs.has(endpoint.cli)) {
      const lookup = askBackground({ type: 'cli-efforts', config: { cliProvider: endpoint.cli } })
        .then(response => {
          if (response?.ok && response.efforts) return response.efforts;
          if (effortCatalogs.get(endpoint.cli) === lookup) effortCatalogs.delete(endpoint.cli);
          return null;
        })
        .catch(() => {
          if (effortCatalogs.get(endpoint.cli) === lookup) effortCatalogs.delete(endpoint.cli);
          return null;
        });
      effortCatalogs.set(endpoint.cli, lookup);
    }
    const catalog = await effortCatalogs.get(endpoint.cli);
    if (currentEndpoint()?.id !== endpoint.id || (($('model').value || endpoint.defaultModel).trim() !== model)) return;
    levels = Object.hasOwn(catalog || {}, model) ? catalog[model] : [];
  }
  const labels = {
    none: 'effort_none', minimal: 'effort_minimal', low: 'effort_low', medium: 'effort_medium',
    high: 'effort_high', xhigh: 'effort_xhigh', max: 'effort_max', '': 'effort_default',
  };
  levels = Object.keys(labels).filter(level => levels?.includes(level));
  if (!levels.length) return;
  $('effort').replaceChildren(...['', ...levels].map(level => {
    const option = new Option('', level);
    setUi(option, { text: [labels[level]] });
    return option;
  }));
  $('effort').value = levels.includes(settings[endpoint.effortField]) ? settings[endpoint.effortField] : '';
  $('effortRow').hidden = false;
}

$('effort').addEventListener('change', () => {
  const field = currentEndpoint()?.effortField;
  if (field) save({ [field]: $('effort').value });
});

// Hỏi host xem CLI đã cài và đăng nhập chưa, một lần mỗi khi chọn CLI. Không tốn lượt gọi model.
let checkedCli = null;
async function checkCli(cli) {
  checkedCli = cli;
  const res = await askBackground({ type: 'cli-status', config: settings }).catch(err => err);
  if (currentEndpoint()?.cli !== cli || res.ok || $('apiStatus').textContent) return;
  showApiError(res);
  showTestLine(['errPlain', { error: uiErrorParam(res) }], 'error');
}

function showTestLine(text, state = '') {
  testLine = { text, state };
  renderToolLine();
}

function showApiStatus(strings, state = '') {
  if (strings) setUi($('apiStatus'), { text: strings });
  else setPlainText($('apiStatus'), '');
  $('apiStatus').dataset.state = state;
}

function showApiError(error) {
  showApiStatus(['errPlain', { error: uiErrorParam(error) }], 'error');
  const setup = error.errorParams?.setup; // lệnh cài cầu nối, có sẵn ID của chính bản đang chạy
  const command = setup || (error.errorKey === 'errCliMissing' && error.errorParams?.install);
  $('bridgeSteps').hidden = !setup;
  $('installCommand').hidden = !command;
  $('installCode').textContent = command || '';
  setUi($('copyInstall'), { text: ['copy'] });
}

$('copyInstall').addEventListener('click', async () => {
  const command = $('installCode').textContent;
  try {
    await navigator.clipboard.writeText(command);
    if ($('installCode').textContent === command) setUi($('copyInstall'), { text: ['copied'] });
  } catch {
    showApiStatus(['copyInstallFailed'], 'error');
  }
});

function renderFailoverStatus() {
  const primary = currentEndpoint()?.cli;
  const relevant = settings.cliFailover && primary && primary === failoverStatus?.primary && failoverStatus.expiresAt > Date.now();
  if (!relevant) return setPlainText($('failoverStatus'), '');
  const provider = ENDPOINTS[`cli-${failoverStatus.fallback}`]?.name;
  setUi($('failoverStatus'), { text: provider ? ['failoverSwitched', { provider }] : ['errCliFallbackExhausted'] });
}

chrome.storage.onChanged?.addListener(async (changes, area) => {
  if (area === 'session' && changes.cliFailoverStatus) {
    failoverStatus = changes.cliFailoverStatus.newValue;
    renderFailoverStatus();
  } else if (area === 'sync') {
    settings = await loadSettings();
    uiLang = resolveUiLang(settings.uiLang, chrome.i18n.getUILanguage());
    refreshUi();
    await render();
    renderView(); // có thể vừa trả lời ở tab Chatwork
  }
});

function setKeyVisible(visible) {
  $('apiKey').type = visible ? 'text' : 'password';
  const key = visible ? 'hideKeyLabel' : 'showKeyLabel';
  setUi($('toggleKey'), { label: [key], title: [key] });
}

function resetApiPanel() {
  $('modelListRow').hidden = true;
  $('installCommand').hidden = true;
  $('bridgeSteps').hidden = true;
  $('installCode').textContent = '';
  showApiStatus(null);
  setKeyVisible(false);
}

$('uiLang').addEventListener('change', () => {
  uiLang = resolveUiLang($('uiLang').value, chrome.i18n.getUILanguage());
  refreshUi();
  save({ uiLang: $('uiLang').value });
});
for (const id of ['targetLang', 'replyLang']) $(id).addEventListener('change', () => save({ [id]: $(id).value }));
for (const id of ['showSummary', 'useContext']) $(id).addEventListener('change', () => save({ [id]: $(id).checked }));
for (const id of ['autoTranslate', 'suggestReplies']) {
  $(id).addEventListener('change', () => {
    if (settings.autoConsent === 'auto') return save({ [id]: $(id).checked });
    $(id).checked = false;
    askConsent({ [id]: true });
  });
}
for (const input of document.querySelectorAll('[name="tool"], [name="zaiProvider"]')) {
  input.addEventListener('change', () => {
    checkedCli = null;
    effortCatalogs.clear();
    resetApiPanel();
    if (input.name === 'zaiProvider') return save({ zaiProvider: input.value });
    return save(CLI_PROVIDERS.includes(input.value)
      ? { engine: 'cli', cliProvider: input.value }
      : { engine: input.value });
  });
}
$('cliFailover').addEventListener('change', () => save({ cliFailover: $('cliFailover').checked }));
$('failoverTargets').addEventListener('change', () => {
  save({ cliFallbacks: [...document.querySelectorAll('[name="fallback"]:checked')].map(input => input.value) });
});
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
  const controls = document.querySelectorAll('[name="tool"], [name="zaiProvider"], #endpoint select, #endpoint input, #endpoint button, #testTranslate, #testHome');
  controls.forEach(el => { el.disabled = true; });
  try {
    $('installCommand').hidden = true;
    $('bridgeSteps').hidden = true;
    // Google Translate không có mục nào trong ENDPOINTS và không cần cấu hình.
    const { keyField, modelField, urlField, effortField, cli, defaultModel } = currentEndpoint() || {};
    // Đọc thẳng từ ô nhập, phòng khi ô chưa kịp lưu.
    const config = { ...settings, ...currentLangs(), ...(modelField && { [modelField]: $('model').value.trim() }) };
    if (effortField && !$('effortRow').hidden) config[effortField] = $('effort').value;
    if (keyField) config[keyField] = $('apiKey').value.trim();
    if (urlField) config[urlField] = $('baseUrl').value.trim();
    const needsModel = type === 'api-test';
    const endpoint = cli || !modelField ? {} : getEndpoint(needsModel ? config : { ...config, [modelField]: config[modelField] || '-' });
    if (urlField) config[urlField] = endpoint.baseUrl;
    if (endpoint.baseUrl) {
      const { origin, host } = new URL(endpoint.baseUrl);
      // Gọi ngay trong click để Chrome nhận đúng thao tác người dùng.
      const granted = await chrome.permissions.request({ origins: [origin + '/*'] });
      if (!granted) throw new UiError('errPermissionDenied', { host });
    }
    await save({
      ...(keyField && { [keyField]: config[keyField] }),
      ...(modelField && { [modelField]: config[modelField] || undefined }),
      ...(urlField && { [urlField]: config[urlField] }),
    });
    showApiStatus([needsModel ? 'testing' : 'loadingModels']);
    if (needsModel) showTestLine(['testing']);
    const res = await askBackground({ type, config });
    if (!res.ok) throw res;
    if (needsModel) {
      const result = ['testOk', { sample: testSample(config.targetLang), result: res.translated }];
      showApiStatus(result, 'success');
      showTestLine(result);
      return;
    }
    const placeholder = new Option('', '');
    setUi(placeholder, { text: ['modelPick'] });
    $('modelList').replaceChildren(placeholder, ...res.models.map(id => new Option(id, id)));
    $('modelListRow').hidden = !res.models.length;
    showApiStatus(res.models.length ? ['modelsLoaded', { count: res.models.length }] : ['modelsEmpty'], 'success');
  } catch (err) {
    showApiError(err);
    if (type === 'api-test') {
      if (testLine) {
        testLine = null;
        await render();
      }
      showView('tools'); // chỗ sửa lỗi và câu báo lỗi đầy đủ đều ở màn này
    }
  } finally {
    controls.forEach(el => { el.disabled = false; });
  }
}
for (const id of ['testTranslate', 'testHome']) $(id).addEventListener('click', () => runApiAction('api-test'));
$('loadModels').addEventListener('click', () => runApiAction('api-models'));

loadSettings().then(async items => {
  failoverStatus = (await chrome.storage.session?.get('cliFailoverStatus'))?.cliFailoverStatus;
  settings = items;
  loaded = true;
  uiLang = resolveUiLang(settings.uiLang, chrome.i18n.getUILanguage());
  setKeyVisible(false);
  refreshUi();
  renderView();
  return render();
});
