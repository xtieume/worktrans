const SESSION_CHAT_KEY = 'sidePanelChat';
const MAX_STORED_MESSAGES = 40;
const MAX_STORED_CONTEXT_CHARS = 6000;
const MAX_EXTRACTED_CHARS = 24000;

const $ = id => document.getElementById(id);
let settings = { ...DEFAULT_SETTINGS };
let messages = [];
let attachedContext = null;
let attachSeq = 0;
let busy = false;
let failoverStatus = null;

document.querySelectorAll('[data-i18n]').forEach(el => setUi(el, { text: [el.dataset.i18n] }));

const colorPreference = matchMedia('(prefers-color-scheme: dark)');
const darkTheme = () => settings.popupTheme === 'dark' || (settings.popupTheme === 'auto' && colorPreference.matches);
function renderTheme() {
  const dark = darkTheme();
  document.documentElement.dataset.theme = settings.popupTheme || 'auto';
  const label = dark ? 'themeLight' : 'themeDark';
  for (const button of document.querySelectorAll('.sp-theme-toggle')) {
    button.dataset.dark = dark;
    setUi(button, { title: [label], label: [label] });
  }
}
colorPreference.addEventListener('change', renderTheme);

// Cài đặt là popup.html nhúng trong khung, gồm màn chính (home) và màn chọn công cụ (tools).
let settingsEntry = 'home';
let settingsView = 'home';
function showSettingsView(view) {
  settingsView = view;
  $('settingsFrame').src = `popup.html?embedded=1#${view}`; // chỉ đổi hash thì khung không tải lại
  renderSettingsTitle();
}
function renderSettingsTitle() {
  const title = [settingsView === 'tools' ? 'engine' : 'chatSettings'];
  setUi($('settingsTitle'), { text: title });
  $('settingsFrame').title = uiText(title[0]);
}
function openSettings(view) {
  settingsEntry = view;
  $('settingsPane').hidden = false;
  $('chatView').hidden = true;
  showSettingsView(view);
  $('closeSettingsBtn').focus();
}
function closeSettings() {
  $('settingsPane').hidden = true;
  $('chatView').hidden = false;
}
addEventListener('message', event => {
  if (event.source !== $('settingsFrame').contentWindow || event.data?.type !== 'settings-view') return;
  settingsView = event.data.view === 'tools' ? 'tools' : 'home';
  renderSettingsTitle();
});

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

function activeProviderInfo() {
  const endpoint = currentEndpoint();
  if (!endpoint) return { name: 'Google Translate', model: '', icon: 'google' };
  if (endpoint.cli && settings.cliFailover && endpoint.cli === failoverStatus?.primary && failoverStatus?.fallback && failoverStatus.expiresAt > Date.now()) {
    const fb = ENDPOINTS[`cli-${failoverStatus.fallback}`];
    if (fb) return { name: fb.name, model: (settings[fb.modelField] || fb.defaultModel || '').trim(), icon: fb.cli };
  }
  if (!endpoint.protocol && !endpoint.cli && !settings[endpoint.keyField]) {
    return { name: 'Google Translate', model: '', icon: 'google' };
  }
  const name = endpoint.name || hostOf(settings[endpoint.urlField]) ||
    uiText(endpoint.id === 'compat' ? 'engineOpenaiCompat' : 'engineAnthropic');
  const model = (settings[endpoint.modelField] || endpoint.defaultModel || '').trim();
  return { name, model, icon: endpoint.cli || settings.engine };
}

function renderEngine() {
  const { name, model, icon } = activeProviderInfo();
  setPlainText($('engineName'), name);
  setPlainText($('engineModel'), model);
  $('engineIcon').src = `icons/tools/${icon}.svg`;
  const label = ['chatChangeEngine', { engine: model ? `${name} ${model}` : name }];
  setUi($('engineBtn'), { title: label, label });
}

function isRestrictedUrl(url) {
  if (!url || typeof url !== 'string') return true;
  if (!/^https?:\/\//i.test(url)) return true;
  return /^https:\/\/(chrome\.google\.com\/webstore|chromewebstore\.google\.com)(\/|$)/i.test(url);
}

function showNotice(strings, tone = 'notice') {
  $('noticeBanner').dataset.tone = tone;
  setUi($('noticeBannerText'), { text: strings });
  $('noticeBanner').hidden = false;
}

function hideNotice() {
  $('noticeBanner').hidden = true;
  setPlainText($('noticeBannerText'), '');
}

async function renderSetupBanner() {
  const endpoint = currentEndpoint();
  const missing = await missingSetup(settings);
  if (!endpoint || missing?.[0] === 'noKeyFallback' || missing?.[0] === 'suggestNeedsAi') {
    setUi($('setupBannerText'), { text: ['chatNeedsAi'] });
    $('setupBanner').hidden = false;
    return false;
  }
  if (missing) {
    setUi($('setupBannerText'), { text: missing });
    $('setupBanner').hidden = false;
    return false;
  }
  $('setupBanner').hidden = true;
  return true;
}

const contextName = kind => ({ key: kind === 'page' ? 'chatContextPage' : 'chatContextSelection' });

function renderContextChips() {
  $('attachSelection').setAttribute('aria-pressed', String(attachedContext?.kind === 'selection'));
  $('attachPage').setAttribute('aria-pressed', String(attachedContext?.kind === 'page'));
  $('enterToSend').checked = Boolean(settings.chatEnterToSend);
  setUi($('composerHint'), { text: attachedContext
    ? ['chatHintAttached', { context: contextName(attachedContext.kind), preview: attachedContext.preview }]
    : [settings.chatEnterToSend ? 'chatHintManual' : 'chatHintShiftEnter'] });
}

function renderControls() {
  const textReady = $('chatInput').value.trim().length > 0;
  $('sendBtn').disabled = busy || !textReady;
  $('attachSelection').disabled = busy;
  $('attachPage').disabled = busy;
  $('shortcutSummarize').disabled = busy;
  $('shortcutExplain').disabled = busy;
  $('newChatBtn').disabled = busy;
}

function appendInline(parent, text) {
  const pattern = /(`[^`\n]+`|\*\*[^*\n]+\*\*)/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    if (match.index > last) parent.append(document.createTextNode(text.slice(last, match.index)));
    const token = match[0];
    if (token.startsWith('`')) {
      const code = document.createElement('code');
      code.textContent = token.slice(1, -1);
      parent.append(code);
    } else {
      const strong = document.createElement('strong');
      strong.textContent = token.slice(2, -2);
      parent.append(strong);
    }
    last = match.index + token.length;
  }
  if (last < text.length) parent.append(document.createTextNode(text.slice(last)));
}

function renderMarkdown(container, text) {
  const parts = String(text || '').replace(/\r\n/g, '\n').split(/```/);
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 1) {
      const codeText = parts[i].replace(/^[^\n]*\n/, '');
      const pre = document.createElement('pre');
      const code = document.createElement('code');
      code.textContent = codeText.replace(/\n$/, '');
      pre.append(code);
      container.append(pre);
      continue;
    }
    const lines = parts[i].split('\n');
    let list = null;
    let listTag = null;
    let paragraph = [];
    const flushParagraph = () => {
      if (!paragraph.length) return;
      const p = document.createElement('p');
      paragraph.forEach((line, idx) => {
        if (idx) p.append(document.createElement('br'));
        appendInline(p, line);
      });
      container.append(p);
      paragraph = [];
    };
    const flushList = () => {
      if (list) container.append(list);
      list = null;
      listTag = null;
    };
    for (const line of lines) {
      const trimmed = line.trim();
      const bullet = /^[-*•]\s+(.+)/.exec(trimmed);
      const ordered = /^\d+[.)]\s+(.+)/.exec(trimmed);
      if (!trimmed) {
        flushParagraph();
        flushList();
      } else if (bullet || ordered) {
        flushParagraph();
        const tag = bullet ? 'ul' : 'ol';
        if (listTag !== tag) {
          flushList();
          list = document.createElement(tag);
          listTag = tag;
        }
        const li = document.createElement('li');
        appendInline(li, (bullet || ordered)[1]);
        list.append(li);
      } else {
        flushList();
        paragraph.push(line);
      }
    }
    flushParagraph();
    flushList();
  }
}

function buildMessageElement(item) {
  const wrap = document.createElement('article');
  wrap.className = `sp-turn sp-turn-${item.role}`;

  if (item.role === 'user') {
    const bubble = document.createElement('div');
    bubble.className = 'sp-bubble';
    const p = document.createElement('p');
    p.className = 'sp-user-text';
    p.textContent = item.text;
    bubble.append(p);
    wrap.append(bubble);
    if (item.context) {
      const context = document.createElement('span');
      context.className = 'sp-turn-context';
      setUi(context, { text: ['chatTurnContext', { context: contextName(item.context.kind) }] });
      context.title = item.context.preview || '';
      wrap.append(context);
    }
    return wrap;
  }

  if (item.role === 'error') {
    const bubble = document.createElement('div');
    bubble.className = 'sp-bubble';
    const p = document.createElement('p');
    setUi(p, { text: ['errPlain', { error: item.error }] });
    bubble.append(p);
    wrap.append(bubble);
    return wrap;
  }

  const bubble = document.createElement('div');
  bubble.className = 'sp-bubble';
  const body = document.createElement('div');
  body.className = 'sp-body';
  renderMarkdown(body, item.text);
  bubble.append(body);
  wrap.append(bubble);

  const meta = document.createElement('div');
  meta.className = 'sp-meta';
  const info = document.createElement('div');
  info.className = 'sp-meta-info';
  const label = document.createElement('span');
  label.className = 'sp-meta-model';
  label.textContent = item.model ? `${item.provider} · ${item.model}` : (item.provider || '');
  info.append(label);

  if (item.fallbackFrom) {
    const fb = document.createElement('span');
    fb.className = 'sp-fallback-tag';
    setUi(fb, { text: ['chatFallbackFrom', { provider: item.fallbackFrom }] });
    info.append(fb);
  }
  meta.append(info);

  const copyBtn = document.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'sp-copy-btn';
  const copyLabel = document.createElement('span');
  setUi(copyLabel, { text: ['copy'] });
  copyBtn.append(copyLabel);
  copyBtn.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(item.text);
      setUi(copyLabel, { text: ['copied'] });
      setTimeout(() => setUi(copyLabel, { text: ['copy'] }), 1600);
    } catch { /* bỏ qua nếu trình duyệt chặn clipboard */ }
  });
  meta.prepend(copyBtn);
  wrap.append(meta);
  return wrap;
}

function buildLoadingElement() {
  const wrap = document.createElement('div');
  wrap.className = 'sp-turn sp-turn-loading';
  wrap.id = 'loadingTurn';
  const bubble = document.createElement('div');
  bubble.className = 'sp-skeleton-bubble';
  bubble.setAttribute('aria-hidden', 'true');
  for (const cls of ['', '', 'short']) {
    const line = document.createElement('div');
    line.className = cls ? `sp-skeleton-line ${cls}` : 'sp-skeleton-line';
    bubble.append(line);
  }
  const meta = document.createElement('div');
  meta.className = 'sp-meta';
  setUi(meta, { text: ['chatThinking', { engine: activeProviderInfo().name }] });
  wrap.append(bubble, meta);
  return wrap;
}

function scrollToBottom() {
  const scroller = $('chatScroll');
  scroller.scrollTop = scroller.scrollHeight;
}

function renderMessages() {
  const hasMessages = messages.length > 0 || busy;
  $('emptyState').hidden = hasMessages;
  $('messages').hidden = !hasMessages;
  const nodes = messages.map(buildMessageElement);
  if (busy) nodes.push(buildLoadingElement());
  $('messages').replaceChildren(...nodes);
  scrollToBottom();
}

async function saveSessionMessages() {
  const trimmed = messages.slice(-MAX_STORED_MESSAGES).map(item => (
    item.context
      ? { ...item, context: { ...item.context, text: String(item.context.text || '').slice(0, MAX_STORED_CONTEXT_CHARS) } }
      : item
  ));
  await chrome.storage.session?.set({ [SESSION_CHAT_KEY]: trimmed }).catch(() => {});
}

async function renderAll() {
  document.documentElement.lang = uiLang;
  renderTheme();
  $('spUiLang').value = UI_LANGS.includes(settings.uiLang) ? settings.uiLang : 'auto';
  renderEngine();
  setUi($('settingsToggle'), { title: ['chatSettings'], label: ['chatSettings'] });
  setUi($('newChatBtn'), { title: ['chatNew'], label: ['chatNew'] });
  setUi($('chatInput'), { placeholder: ['chatInputPlaceholder'], label: ['chatInputLabel'] });
  setUi($('sendBtn'), { title: ['chatSend'], label: ['chatSend'] });
  setUi($('closeSettingsBtn'), { title: ['chatBack'], label: ['chatBack'] });
  renderSettingsTitle();
  setUi($('dismissNotice'), { title: ['chatDismiss'], label: ['chatDismiss'] });
  renderContextChips();
  renderControls();
  renderMessages();
  await renderSetupBanner();
}

function autoResizeInput() {
  const el = $('chatInput');
  el.style.height = 'auto';
  el.style.height = `${Math.min(Math.max(el.scrollHeight, 64), 160)}px`;
}

function summarizePreview(kind, text, title) {
  if (kind === 'page') {
    const cleanTitle = String(title || '').replace(/\s+/g, ' ').trim();
    if (cleanTitle) return cleanTitle.slice(0, 60);
  }
  return String(text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
}

// Chạy trong trang đang mở qua chrome.scripting.executeScript (phải tự khép kín, không dùng biến ngoài).
function readPageSelection() {
  let selected = (window.getSelection?.()?.toString() || '').trim();
  if (!selected) {
    const el = document.activeElement;
    if (el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && /^(text|search|url|email|tel)$/i.test(el.type)))) {
      const start = el.selectionStart ?? 0;
      const end = el.selectionEnd ?? 0;
      if (end > start) selected = el.value.slice(start, end).trim();
    }
  }
  return { text: selected, title: document.title || '', url: location.href || '' };
}

function readPageContent() {
  const root = document.querySelector('main, article, [role="main"]') || document.body;
  const raw = (root?.innerText || document.body?.innerText || '').trim();
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  return { text: normalized, title: document.title || '', url: location.href || '' };
}

async function runTabExtractor(tab, kind) {
  const func = kind === 'page' ? readPageContent : readPageSelection;
  const execute = async () => {
    const results = await chrome.scripting.executeScript({ target: { tabId: tab.id }, func });
    return results?.[0]?.result || { text: '', title: tab.title || '', url: tab.url || '' };
  };
  try {
    return await execute();
  } catch (err) {
    const msg = String(err?.message || err);
    if (/permission|host|access contents/i.test(msg) && tab.url && /^https?:\/\//i.test(tab.url) && chrome.permissions?.request) {
      const { origin, host } = new URL(tab.url);
      let granted = false;
      try {
        granted = await chrome.permissions.request({ origins: [`${origin}/*`] });
      } catch {
        throw new UiError('chatRestrictedPage');
      }
      if (!granted) throw new UiError('errPermissionDenied', { host });
      try {
        return await execute();
      } catch {
        throw new UiError('chatRestrictedPage');
      }
    }
    throw new UiError('chatRestrictedPage');
  }
}

async function attachFromActiveTab(kind) {
  if (busy) return null;
  const seq = ++attachSeq;
  hideNotice();
  if (!chrome.tabs?.query || !chrome.scripting?.executeScript) {
    showNotice(['chatRestrictedPage']);
    return null;
  }
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true }).catch(() => []);
  if (seq !== attachSeq || busy) return null;
  if (!tab?.id || isRestrictedUrl(tab.url)) {
    showNotice(['chatRestrictedPage']);
    return null;
  }
  let result;
  try {
    result = await runTabExtractor(tab, kind);
  } catch (err) {
    if (seq !== attachSeq || busy) return null;
    showNotice(['errPlain', { error: uiErrorParam(err) }]);
    return null;
  }
  if (seq !== attachSeq || busy) return null;
  const text = String(result?.text || '').trim().slice(0, MAX_EXTRACTED_CHARS);
  if (!text) {
    showNotice([kind === 'page' ? 'chatEmptyPage' : 'chatNoSelection']);
    return null;
  }
  const context = {
    kind,
    text,
    title: result.title || tab.title || '',
    url: result.url || tab.url || '',
    preview: summarizePreview(kind, text, result.title || tab.title),
  };
  attachedContext = context;
  renderContextChips();
  return context;
}

async function sendChat(explicitText = null, explicitContext = undefined) {
  if (busy) return;
  const text = (explicitText ?? $('chatInput').value).trim();
  if (!text) return;
  hideNotice();
  const context = explicitContext !== undefined ? explicitContext : attachedContext;
  const history = messages
    .filter(item => item.role === 'user' || item.role === 'assistant')
    .map(item => ({ role: item.role, text: item.text, context: item.context || null }));

  const userTurn = {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    role: 'user',
    text,
    context: context ? { kind: context.kind, title: context.title, preview: context.preview, text: context.text.slice(0, MAX_STORED_CONTEXT_CHARS) } : null,
  };
  messages.push(userTurn);
  if (explicitText === null) {
    $('chatInput').value = '';
    autoResizeInput();
  }
  attachedContext = null;
  attachSeq++;
  busy = true;
  renderContextChips();
  renderControls();
  renderMessages();
  await saveSessionMessages();

  try {
    const res = await askBackground({ type: 'chat', message: text, history, context });
    if (!res.ok) throw res;
    messages.push({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + 1),
      role: 'assistant',
      text: res.reply,
      provider: res.provider,
      model: res.model || '',
      fallbackFrom: res.fallbackFrom || null,
    });
  } catch (err) {
    messages.push({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + 1),
      role: 'error',
      error: uiErrorParam(err),
    });
  } finally {
    busy = false;
    renderEngine();
    renderControls();
    renderMessages();
    await saveSessionMessages();
    $('chatInput').focus();
  }
}

for (const [id, kind] of [['attachSelection', 'selection'], ['attachPage', 'page']]) {
  $(id).addEventListener('click', () => {
    if (attachedContext?.kind !== kind) return attachFromActiveTab(kind);
    attachSeq++;
    attachedContext = null;
    renderContextChips();
  });
}
$('dismissNotice').addEventListener('click', hideNotice);

$('shortcutSummarize').addEventListener('click', async () => {
  const ctx = await attachFromActiveTab('page');
  if (ctx && !busy) await sendChat(uiText('chatPromptSummarize'), ctx);
});
$('shortcutExplain').addEventListener('click', async () => {
  const ctx = await attachFromActiveTab('selection');
  if (ctx && !busy) await sendChat(uiText('chatPromptExplain'), ctx);
});

$('spUiLang').addEventListener('change', async () => {
  const nextLang = $('spUiLang').value;
  settings.uiLang = nextLang;
  uiLang = resolveUiLang(nextLang, chrome.i18n.getUILanguage());
  refreshUi();
  await renderAll();
  await chrome.storage.sync.set({ uiLang: nextLang }).catch(() => {});
});

$('settingsToggle').addEventListener('click', () => openSettings('home'));
$('engineBtn').addEventListener('click', () => openSettings('tools'));
$('closeSettingsBtn').addEventListener('click', () => {
  if (settingsView !== settingsEntry && settingsView === 'tools') return showSettingsView('home');
  closeSettings();
  $('chatInput').focus();
});
for (const button of document.querySelectorAll('.sp-theme-toggle')) button.addEventListener('click', async () => {
  const popupTheme = darkTheme() ? 'light' : 'dark';
  settings.popupTheme = popupTheme;
  renderTheme();
  await chrome.storage.sync.set({ popupTheme }).catch(() => {});
});

$('newChatBtn').addEventListener('click', async () => {
  if (busy) return;
  attachSeq++;
  messages = [];
  attachedContext = null;
  hideNotice();
  await chrome.storage.session?.remove(SESSION_CHAT_KEY).catch(() => {});
  renderContextChips();
  renderMessages();
  renderControls();
  $('chatInput').focus();
});

$('chatInput').addEventListener('input', () => {
  autoResizeInput();
  renderControls();
});

$('enterToSend').addEventListener('change', async () => {
  const chatEnterToSend = $('enterToSend').checked;
  settings.chatEnterToSend = chatEnterToSend;
  renderContextChips();
  await chrome.storage.sync.set({ chatEnterToSend }).catch(() => {});
});

$('chatInput').addEventListener('keydown', event => {
  if (event.key !== 'Enter' || event.isComposing) return;
  const shouldSend = settings.chatEnterToSend ? !event.shiftKey : event.shiftKey;
  if (shouldSend) {
    event.preventDefault();
    sendChat();
  }
});

$('sendBtn').addEventListener('click', () => sendChat());

chrome.storage.onChanged?.addListener(async (changes, area) => {
  if (area === 'sync') {
    settings = await loadSettings();
    uiLang = resolveUiLang(settings.uiLang, chrome.i18n.getUILanguage());
    refreshUi();
    await renderAll();
  } else if (area === 'session') {
    if (changes.cliFailoverStatus) {
      failoverStatus = changes.cliFailoverStatus.newValue;
      renderEngine();
    }
    if (changes[SESSION_CHAT_KEY] && !busy) {
      const next = changes[SESSION_CHAT_KEY].newValue;
      messages = Array.isArray(next) ? next : [];
      renderMessages();
    }
  }
});

loadSettings().then(async items => {
  settings = items;
  uiLang = resolveUiLang(settings.uiLang, chrome.i18n.getUILanguage());
  const sessionData = await chrome.storage.session?.get([SESSION_CHAT_KEY, 'cliFailoverStatus']).catch(() => ({}));
  failoverStatus = sessionData?.cliFailoverStatus || null;
  messages = Array.isArray(sessionData?.[SESSION_CHAT_KEY]) ? sessionData[SESSION_CHAT_KEY] : [];
  refreshUi();
  await renderAll();
});
