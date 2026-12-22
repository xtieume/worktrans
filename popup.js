const LANGS = [
  ['vi', 'Tiếng Việt'],
  ['en', 'English'],
  ['ja', '日本語'],
  ['zh-CN', '中文 (简体)'],
  ['ko', '한국어'],
  ['fr', 'Français'],
  ['th', 'ไทย'],
];

const DEFAULTS = {
  targetLang: 'vi',
  autoTranslate: true,
  replyLang: 'ja',
  engine: 'google',
  geminiApiKey: '',
  geminiModel: 'gemini-2.5-flash-lite',
  openaiApiKey: '',
  openaiModel: 'gpt-4o-mini',
  zaiApiKey: '',
  zaiModel: DEFAULT_ZAI_MODEL,
  zaiBaseUrl: DEFAULT_ZAI_BASE_URL,
};

const select = document.getElementById('lang');
const replySelect = document.getElementById('replyLang');
[select, replySelect].forEach(sel => LANGS.forEach(([code, name]) => {
  const opt = document.createElement('option');
  opt.value = code;
  opt.textContent = name;
  sel.appendChild(opt);
}));

const autoCheckbox = document.getElementById('autoTranslate');
const engineSelect = document.getElementById('engine');

const ENGINE_FIELDS_ID = { gemini: 'geminiFields', openai: 'openaiFields', zai: 'zaiFields' };

function toggleEngineFields() {
  document.querySelectorAll('.cwt-engine-fields').forEach(el => (el.style.display = 'none'));
  const id = ENGINE_FIELDS_ID[engineSelect.value];
  if (id) document.getElementById(id).style.display = '';
}

// mỗi field lưu trực tiếp vào storage khi đổi, key trùng tên input id
const TEXT_FIELD_IDS = ['geminiApiKey', 'geminiModel', 'openaiApiKey', 'openaiModel', 'zaiApiKey', 'zaiModel', 'zaiBaseUrl'];

chrome.storage.sync.get(DEFAULTS, items => {
  const migration = getZaiDefaultsMigration(items);
  if (Object.keys(migration).length) {
    Object.assign(items, migration);
    chrome.storage.sync.set(migration);
  }
  select.value = items.targetLang;
  replySelect.value = items.replyLang;
  autoCheckbox.checked = items.autoTranslate;
  engineSelect.value = items.engine;
  TEXT_FIELD_IDS.forEach(id => {
    document.getElementById(id).value = items[id];
  });
  toggleEngineFields();
});

select.addEventListener('change', () => {
  chrome.storage.sync.set({ targetLang: select.value });
});

replySelect.addEventListener('change', () => {
  chrome.storage.sync.set({ replyLang: replySelect.value });
});

autoCheckbox.addEventListener('change', () => {
  chrome.storage.sync.set({ autoTranslate: autoCheckbox.checked });
});

engineSelect.addEventListener('change', () => {
  chrome.storage.sync.set({ engine: engineSelect.value });
  toggleEngineFields();
});

TEXT_FIELD_IDS.forEach(id => {
  const input = document.getElementById(id);
  input.addEventListener('change', () => {
    const value = input.value.trim();
    chrome.storage.sync.set({ [id]: value || DEFAULTS[id] });
    if (id === 'zaiApiKey' || id === 'zaiBaseUrl') clearModelList();
  });
});

const modelsSelect = document.getElementById('zaiModels');
const loadModelsButton = document.getElementById('zaiLoadModels');
const testButton = document.getElementById('zaiTest');
const status = document.getElementById('zaiStatus');

function showStatus(text, state = '') {
  status.textContent = text;
  status.dataset.state = state;
}

function clearModelList() {
  const option = document.createElement('option');
  option.value = '';
  option.textContent = 'Bấm “Lấy danh sách model”';
  modelsSelect.replaceChildren(option);
  modelsSelect.disabled = true;
  showStatus('');
}

modelsSelect.addEventListener('change', () => {
  if (!modelsSelect.value) return;
  document.getElementById('zaiModel').value = modelsSelect.value;
  chrome.storage.sync.set({ zaiModel: modelsSelect.value });
  showStatus('Đã chọn model. Bấm Test dịch để kiểm tra.');
});

async function runZaiAction(type) {
  const configFields = ['zaiApiKey', 'zaiModel', 'zaiBaseUrl'].map(id => document.getElementById(id));
  configFields.forEach(field => { field.disabled = true; });
  modelsSelect.disabled = true;
  loadModelsButton.disabled = testButton.disabled = true;
  try {
    const config = {
      zaiApiKey: document.getElementById('zaiApiKey').value.trim(),
      zaiModel: document.getElementById('zaiModel').value.trim() || DEFAULT_ZAI_MODEL,
      zaiBaseUrl: normalizeApiBaseUrl(document.getElementById('zaiBaseUrl').value.trim() || DEFAULT_ZAI_BASE_URL),
      targetLang: select.value,
    };
    if (!config.zaiApiKey) throw new Error('Hãy nhập Z.AI API key.');
    // Gọi ngay trong click để Chrome nhận đúng thao tác người dùng.
    const granted = await chrome.permissions.request({ origins: [new URL(config.zaiBaseUrl).origin + '/*'] });
    if (!granted) throw new Error('Chưa có quyền truy cập URL API. Bấm lại và cho phép để tiếp tục.');
    await chrome.storage.sync.set(config);
    document.getElementById('zaiBaseUrl').value = config.zaiBaseUrl;
    document.getElementById('zaiModel').value = config.zaiModel;
    showStatus(type === 'zai-models' ? 'Đang lấy danh sách model…' : 'Đang dịch câu mẫu…');
    const res = await chrome.runtime.sendMessage({ type, config });
    if (!res?.ok) throw new Error(res?.error || 'Không nhận được phản hồi. Hãy tải lại extension.');
    if (type === 'zai-models') {
      clearModelList();
      modelsSelect.children[0].textContent = 'Chọn model từ danh sách';
      res.models.forEach(id => {
        const option = document.createElement('option');
        option.value = option.textContent = id;
        modelsSelect.appendChild(option);
      });
      modelsSelect.disabled = res.models.length === 0;
      showStatus(res.models.length
        ? `API trả về ${res.models.length} model. Chọn một model hoặc giữ model nhập thủ công.`
        : 'API trả về danh sách rỗng. Bạn vẫn có thể nhập model thủ công.', 'success');
    } else {
      showStatus(`Dịch thành công (${config.zaiModel})\nおはようございます。 → ${res.translated}`, 'success');
    }
  } catch (err) {
    showStatus(err.message || String(err), 'error');
  } finally {
    configFields.forEach(field => { field.disabled = false; });
    modelsSelect.disabled = modelsSelect.children.length <= 1;
    loadModelsButton.disabled = testButton.disabled = false;
  }
}

loadModelsButton.addEventListener('click', () => runZaiAction('zai-models'));
testButton.addEventListener('click', () => runZaiAction('zai-test'));
