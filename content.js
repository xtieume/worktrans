(function () {
  // Xác nhận từ 1 trang chatwork export thật:
  // mỗi tin nhắn là <div class="_message" data-mid="..."> chứa 1 thẻ <pre> là nội dung.
  // (Toolbar hover Trả lời/Trích dẫn... đổi tên/cấu trúc thường xuyên nên bỏ,
  // gắn nút cố định ở cuối message cho chắc thay vì phụ thuộc hover.)
  const MESSAGE_SELECTOR = '._message[data-mid]';
  const TEXT_SELECTOR = 'pre';
  const BTN_ATTR = 'data-cwt-btn-done';
  const AUTO_ATTR = 'data-cwt-auto-done';

  // Logo một màu: phần gập nhạt hơn, vẫn đọc được ở 12px.
  const TRANSLATE_ICON_SVG =
    '<svg viewBox="0 0 128 128" fill="currentColor" aria-hidden="true"><path d="M22 8H72V56H120V92A14 14 0 0 1 106 106H62L36 126V106H22A14 14 0 0 1 8 92V22A14 14 0 0 1 22 8Z"/><path opacity=".5" d="M72 8L120 56H72Z"/></svg>';

  const DEFAULTS = { uiLang: 'auto', targetLang: 'auto', autoConsent: '', autoTranslate: true, engine: 'google', replyLang: 'auto', suggestReplies: false, showSummary: true, popupTheme: 'auto', zaiDefaultsVersion: 0, langDefaults: false };
  let stored = { ...DEFAULTS }; // đúng như trong bộ nhớ, ngôn ngữ có thể là 'auto'
  let settings = { ...DEFAULTS };
  let settingsVersion = 0;

  // dịch xong lưu vào đây theo từng message, để toggle qua lại không phải gọi API lại
  const translateCache = new WeakMap(); // messageEl -> { node, lang }

  // Đồng bộ sáng/tối với cài đặt Worktrans (theme.css) cho Toast và khung Dịch tự do.
  const darkMedia = window.matchMedia?.('(prefers-color-scheme: dark)');
  function resolveWorktransTheme() {
    if (settings.popupTheme === 'light' || settings.popupTheme === 'dark') return settings.popupTheme;
    return darkMedia?.matches ? 'dark' : 'light';
  }
  function applyWorktransTheme() {
    const theme = resolveWorktransTheme();
    if (toastStack) toastStack.dataset.cwtTheme = theme;
    if (freePopover) freePopover.dataset.cwtTheme = theme;
  }
  darkMedia?.addEventListener?.('change', applyWorktransTheme);

  // Chưa đồng ý thì không tự gửi gì. Background cũng chặn, ở đây chỉ để không gửi yêu cầu vô ích.
  const autoAllowed = () => settings.autoConsent === 'auto';

  // Tắt tóm tắt thì content.css ẩn mọi nút Tóm tắt.
  function renderSummaryOption() {
    document.documentElement.toggleAttribute('data-cwt-no-summary', settings.showSummary === false);
  }

  function loadSettings() {
    return new Promise(resolve => {
      chrome.storage.sync.get(DEFAULTS, items => {
        stored = items;
        uiLang = resolveUiLang(stored.uiLang, chrome.i18n.getUILanguage());
        settings = { ...stored, ...resolveLangs(stored, chrome.i18n.getUILanguage()) };
        renderSummaryOption();
        applyWorktransTheme();
        resolve();
      });
    });
  }

  // Toast nổi chuẩn design system Worktrans: không chặn thao tác, không cướp focus, tự ẩn sau ~3.8s.
  const TOAST_DURATION_MS = 3800;
  const TOAST_MAX = 3;
  const TOAST_INFO_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><circle cx="12" cy="16.5" r=".7" fill="currentColor" stroke="none"/></svg>';
  const TOAST_ERROR_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<circle cx="12" cy="12" r="9"/><path d="M15 9l-6 6M9 9l6 6"/></svg>';
  const CLOSE_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M18 6 6 18M6 6l12 12"/></svg>';
  const COPY_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  let toastStack = null;

  function getToastStack() {
    if (toastStack && toastStack.isConnected) return toastStack;
    toastStack = document.createElement('div');
    toastStack.className = 'cwt-toast-stack';
    toastStack.dataset.cwtTheme = resolveWorktransTheme();
    document.body.appendChild(toastStack);
    return toastStack;
  }

  function showToast(messageSpec, tone = 'notice') {
    const stack = getToastStack();
    stack.dataset.cwtTheme = resolveWorktransTheme();
    const key = `${tone}:${JSON.stringify(messageSpec)}`;
    const existing = [...stack.children].find(el => el.dataset.cwtToastKey === key && !el.classList.contains('cwt-toast-leaving'));
    if (existing) {
      existing._cwtResetTimer?.();
      return existing;
    }
    const shown = stack.getElementsByClassName('cwt-toast'); // không tính khung hỏi đồng ý
    while (shown.length >= TOAST_MAX) shown[0].remove();

    const toast = document.createElement('div');
    toast.className = 'cwt-toast';
    toast.dataset.tone = tone;
    toast.dataset.cwtToastKey = key;
    toast.setAttribute('role', tone === 'error' ? 'alert' : 'status');
    toast.setAttribute('aria-live', tone === 'error' ? 'assertive' : 'polite');
    toast.innerHTML =
      `<span class="cwt-toast-icon">${tone === 'error' ? TOAST_ERROR_ICON_SVG : TOAST_INFO_ICON_SVG}</span>` +
      '<span class="cwt-toast-msg"></span>' +
      `<button type="button" class="cwt-toast-close">${CLOSE_ICON_SVG}</button>`;
    const msgEl = toast.querySelector('.cwt-toast-msg');
    const closeBtn = toast.querySelector('.cwt-toast-close');
    setUi(msgEl, { text: messageSpec });
    setUi(closeBtn, { title: ['close'], label: ['close'] });

    let timer = 0;
    let dismissed = false;
    let focusBefore = null;
    const dismiss = () => {
      if (dismissed) return;
      dismissed = true;
      clearTimeout(timer);
      if (toast.contains(document.activeElement)) focusBefore?.focus();
      toast.classList.add('cwt-toast-leaving');
      setTimeout(() => toast.remove(), 180);
    };
    // Lỗi có thể kèm lệnh cần chép, nên ở lại đến khi bấm đóng và cho bôi đen chữ.
    const sticky = tone === 'error';
    const resetTimer = () => {
      clearTimeout(timer);
      if (!sticky && !dismissed && !toast.matches(':hover, :focus-within')) timer = setTimeout(dismiss, TOAST_DURATION_MS);
    };
    toast._cwtResetTimer = resetTimer;
    // Giữ nguyên focus ở ô soạn tin khi người dùng bấm đóng Toast.
    toast.addEventListener('mousedown', e => { if (!sticky || closeBtn.contains(e.target)) e.preventDefault(); });
    toast.addEventListener('click', e => { if (!sticky || closeBtn.contains(e.target)) dismiss(); });
    toast.addEventListener('mouseenter', () => clearTimeout(timer));
    toast.addEventListener('mouseleave', resetTimer);
    // Đang dùng bàn phím ở nút đóng thì Toast không tự biến mất; đóng xong trả focus về chỗ cũ.
    toast.addEventListener('focusin', e => {
      clearTimeout(timer);
      if (!toast.contains(e.relatedTarget)) focusBefore = e.relatedTarget;
    });
    toast.addEventListener('focusout', () => setTimeout(resetTimer));

    stack.appendChild(toast);
    resetTimer();
    return toast;
  }

  // Hỏi trước khi tự gửi nội dung. Nằm cùng cột với Toast nên không che nhau, không chặn trang và không cướp focus.
  let consentCard = null;
  let consentSeq = 0;
  async function updateConsentCard() {
    const seq = ++consentSeq;
    if (settings.autoConsent) {
      consentCard?.remove();
      consentCard = null;
      return;
    }
    const info = await sendRequest({ type: 'consent-info' });
    if (seq !== consentSeq || !info?.ok) return;
    if (!consentCard) {
      consentCard = document.createElement('section');
      consentCard.className = 'cwt-consent';
      consentCard.innerHTML =
        `<div class="cwt-consent-head"><span class="cwt-free-logo">${TRANSLATE_ICON_SVG}</span><strong></strong>` +
        `<button type="button" class="cwt-toast-close">${CLOSE_ICON_SVG}</button></div>` +
        '<dl><dt></dt><dd class="consent-what"></dd><dt></dt><dd class="consent-who"></dd><dt></dt><dd class="consent-why"></dd></dl>' +
        '<p></p><a class="consent-privacy" target="_blank" rel="noopener noreferrer"></a>' +
        '<div class="cwt-consent-choices"><button type="button"></button><button type="button"></button></div>';
      const [auto, manual] = consentCard.querySelectorAll('.cwt-consent-choices button');
      const close = consentCard.querySelector('.cwt-toast-close');
      const answer = async patch => {
        try {
          await chrome.storage.sync.set(patch);
        } catch (err) {
          showToast(['saveFailed', { error: uiErrorParam(err) }], 'error');
        }
      };
      setUi(consentCard, { label: ['consentTitle'] });
      setUi(consentCard.querySelector('strong'), { text: ['consentTitle'] });
      setUi(close, { title: ['close'], label: ['close'] });
      ['consentWhat', 'consentWho', 'consentWhy'].forEach((key, i) => setUi(consentCard.querySelectorAll('dt')[i], { text: [key] }));
      setUi(consentCard.querySelector('p'), { text: ['consentNote'] });
      setUi(consentCard.querySelector('a'), { text: ['consentPrivacy'] });
      setUi(auto, { text: ['consentAuto'] });
      setUi(manual, { text: ['consentManual'] });
      auto.addEventListener('click', () => answer(CONSENT_ON));
      // Đóng là không đồng ý, giống chỉ dịch khi bấm.
      const decline = () => answer({ autoConsent: 'manual' });
      manual.addEventListener('click', decline);
      close.addEventListener('click', decline);
      consentCard.addEventListener('keydown', e => {
        if (e.key !== 'Escape') return;
        e.stopPropagation();
        decline();
      });
      getToastStack().prepend(consentCard);
    }
    renderConsent(consentCard, info.engine, info.sends);
  }

  let contextInvalidated = false;
  let pageObserver;

  function sendRequest(message) {
    if (contextInvalidated) return Promise.resolve(undefined);
    return new Promise(resolve => {
      function fail(error) {
        if (!contextInvalidated && (!chrome.runtime || /extension context invalidated/i.test(error?.message || ''))) {
          contextInvalidated = true;
          pageObserver?.disconnect();
          composerResizeObserver?.disconnect();
          settingsVersion++;
          consentCard?.remove(); // nút không còn lưu được lựa chọn
          clearSuggestions();
          clearTimeout(composeTimer);
          lastComposed = null;
          hideCompose();
        }
        resolve(undefined);
      }
      try {
        chrome.runtime.sendMessage(message, response => {
          const error = chrome.runtime?.lastError;
          if (error || !chrome.runtime) fail(error);
          else resolve(response);
        });
      } catch (error) {
        fail(error);
      }
    });
  }

  // options: { manual: true } người dùng vừa bấm, thiếu cờ này thì background coi là tự động; { fresh: true } dịch lại thay vì lấy kết quả đã lưu; { draft: true } chữ đang soạn, không đọc cũng không lưu.
  function sendTranslateRequest(text, target, context, options) {
    return sendRequest({ type: 'translate', text, target, context, ...options });
  }

  // Auto-translate quét cả phòng cùng lúc dễ bắn hàng chục request song song
  // và bị provider chặn (Google trả trang HTML 429, Z.AI báo rate-limit), nên
  // request tự động xếp hàng chạy tuần tự. Bấm tay thì chạy ngay, không chờ hàng.
  // Hàng đợi là stack (LIFO): scan duyệt DOM từ trên xuống nên tin mới nhất
  // (dưới cùng) được dịch trước, tin cũ hơn dịch sau.
  const ENDPOINT_REQUEST_GAP_MS = 500; // ponytail: chỉnh theo RPM thật của tài khoản bạn tại bigmodel.cn/usercenter/proj-mgmt/rate-limits
  const GOOGLE_REQUEST_GAP_MS = 300; // ponytail: endpoint gtx miễn phí không công bố limit, tăng nếu vẫn hay 429
  const pending = [];
  let draining = false;
  function enqueue(fn) {
    return new Promise((resolve, reject) => {
      pending.push({ fn, resolve, reject });
      drain();
    });
  }
  async function drain() {
    if (draining) return;
    draining = true;
    await null; // đợi scan đẩy hết cả lượt vào stack rồi mới bắt đầu lấy từ cuối
    while (pending.length) {
      const { fn, resolve, reject } = pending.pop();
      let fromCache = false;
      try {
        const result = await fn();
        fromCache = Boolean(result?.fromCache);
        resolve(result);
      } catch (err) {
        reject(err);
      }
      // Kết quả lấy từ cache không gọi API nên bỏ qua độ trễ chống rate-limit để hiện tức thì khi reload.
      const gap = fromCache ? 0 : (['zai', 'compat'].includes(settings.engine) ? ENDPOINT_REQUEST_GAP_MS : settings.engine === 'google' ? GOOGLE_REQUEST_GAP_MS : 0);
      if (gap) await new Promise(r => setTimeout(r, gap));
    }
    draining = false;
  }

  // Tệp do Chatwork quản lý. Giữ nguyên các node và handler React, kể cả khi chưa tải thumbnail.
  const FILE_SELECTOR = '[data-cwopen^="[download"], [data-cwtag^="[preview"], ._filePreviewButton, img._filePreview, img[data-file-id]';

  function showFilesOnly(pre) {
    const files = pre.querySelectorAll(FILE_SELECTOR);
    pre.classList.toggle('cwt-source-hidden', !files.length);
    if (!files.length) return;
    if (!pre.classList.contains('cwt-files-only')) {
      const style = getComputedStyle(pre);
      pre.style.setProperty('--cwt-file-size', style.fontSize);
      pre.style.setProperty('--cwt-file-height', style.lineHeight);
    }
    for (const file of files) {
      if (file.closest('.cwt-file-root')) continue;
      const anchor = file.closest('a[href]');
      const root = anchor && pre.contains(anchor) ? anchor : file;
      root.classList.add('cwt-file-root');
      for (let parent = root.parentElement; parent !== pre; parent = parent.parentElement) {
        parent.classList.add('cwt-file-path');
      }
    }
    pre.classList.add('cwt-files-only');
  }

  // Chỉ tách dấu câu ở URL văn bản thuần. Với thẻ a, href và nhãn gốc là hai giá trị độc lập.
  const SOURCE_LINK = /\uFFFC(\d+)\uFFFC|(?:https?:\/\/|www\.)[^\s\uFFFC<>"“”‘’「」『』【】（）、。！？：，；⟦⟧]+/giu;
  function trimUrl(raw) {
    const pairs = { ')': '(', ']': '[', '}': '{' };
    const depth = { '(': 0, '[': 0, '{': 0 };
    let end = 0;
    for (; end < raw.length; end++) {
      const c = raw[end];
      if (c in depth) depth[c]++;
      if (pairs[c] && --depth[pairs[c]] < 0) break;
    }
    return raw.slice(0, end).replace(/[.,!?;:']+$/, '');
  }

  // Dịch một lần cho cả tin. URL và nhãn không đi qua engine, kể cả Google.
  const LINK_TOKEN = /⟦\s*C\s*W\s*T\s*_\s*(\d+)\s*(?:⟧|$)/gi;
  function prepareTranslation(messageEl) {
    const anchors = [];
    const links = new Map();
    function saveAnchor(item, before = '') {
      const last = anchors.length - 1;
      // Nút Preview đi cùng link ngay trước nó, không cần thêm dấu giữ chỗ cho model.
      if (item.preview && !item.href && anchors[last]?.href && before.endsWith(`\uFFFC${last}\uFFFC`)) {
        anchors[last].preview = item.preview;
        return '';
      }
      anchors.push(item);
      return `\uFFFC${last + 1}\uFFFC`;
    }
    const message = readMessage(messageEl, true, saveAnchor);
    const { context } = message;
    let source = message.text;
    // Các dòng RE/TO/CC ở đầu tin giữ nguyên tại chỗ, không gửi qua engine.
    const header = [];
    for (let m; (m = source.match(/^(\s*(?:cc[ \t]*[:：]\s*)?)\uFFFC(\d+)\uFFFC[ \t]*(\n*)/i)) && anchors[m[2]].recipient;) {
      header.push(m[1], anchors[m[2]], m[3]);
      source = source.slice(m[0].length);
    }
    // Gán số theo thứ tự xuất hiện, kể cả khi thẻ a xen kẽ URL dạng chữ.
    const text = source.trim().replace(SOURCE_LINK, (raw, index) => {
      let link = anchors[index];
      let suffix = '';
      if (!link) {
        const label = trimUrl(raw);
        const href = /^www\./i.test(label) ? 'https://' + label : label;
        if (!URL.canParse(href)) return raw;
        link = { href, label };
        suffix = raw.slice(label.length);
      }
      const id = String(links.size + 1);
      links.set(id, link);
      return `⟦CWT_${id}⟧` + suffix;
    });
    return { text, links, context, header };
  }

  // Một số model trả nguyên ký tự escape trong JSON xen lẫn xuống dòng thật.
  // Chỉ sửa trong văn xuôi. Giữ nguyên code, đường dẫn và escape có trong nguồn.
  function restoreLineBreaks(output, source, summary = false) {
    if (!output.includes('\\n')) return output;
    if (!summary && !source.includes('\n') && !output.includes('\\n\\n')) return output;
    // Chỉ bóc chuỗi JSON khi model bọc cả kết quả, không giải mã nội dung nguồn dạng code.
    if (/^"[^\n]*"$/.test(output) && !source.includes('\\n') && !source.startsWith('"')) {
      try {
        const decoded = JSON.parse(output);
        if (typeof decoded === 'string' && decoded.includes('\n')) return decoded;
      } catch {
        // Văn xuôi được đặt trong ngoặc kép có thể không phải JSON.
      }
    }
    // Không nhầm hai dấu gạch chéo của xuống dòng bị escape lần hai với đường dẫn UNC.
    const protectedOrBreak = /```[\s\S]*?```|`[^`\n]*`|(?:https?:\/\/|www\.|(?<![\p{L}\p{N}])[a-z]:\\|\\\\[^\s\\]+\\(?!\\))\S+|(?:\\{1,2}r)?\\{1,2}n/giu;
    const literals = source.split(/\s+/).filter(token => token.includes('\\n'));
    return output.replace(protectedOrBreak, (part, offset) => {
      if (!/^(?:\\{1,2}r)?\\{1,2}n$/.test(part)) return part;
      if (output[offset - 1] === '\\') return part;
      for (const token of literals) {
        for (let i = token.indexOf(part); i >= 0; i = token.indexOf(part, i + part.length)) {
          if (offset >= i && output.startsWith(token, offset - i)) return part;
        }
      }
      return '\n';
    });
  }

  // Model hay nối link vào cuối câu trước hoặc đầu câu sau. Link đứng đầu/cuối dòng trong nguồn thì giữ đúng như vậy.
  function restoreLinkLines(output, source) {
    const starts = new Set();
    const ends = new Set();
    for (const m of source.matchAll(LINK_TOKEN)) {
      if (/\n[ \t]*$/.test(source.slice(0, m.index))) starts.add(m[1]);
      if (/^[ \t]*\r?\n/.test(source.slice(m.index + m[0].length))) ends.add(m[1]);
    }
    return output.replace(LINK_TOKEN, (m, id, offset) => {
      const before = starts.has(id) && /[\p{L}\p{N}][^\n]*$/u.test(output.slice(0, offset)) ? '\n' : '';
      const after = ends.has(id) && /^[ \t]*[\p{L}\p{N}]/u.test(output.slice(offset + m.length)) ? '\n\0' : '';
      return before + m + after;
    }).replace(/\0[ \t]*/g, '');
  }

  function buildTranslatedNode(pre, text, links, header) {
    const node = document.createElement('div');
    // giữ nguyên class gốc của <pre> để thừa hưởng font-size/white-space/màu chữ
    node.className = pre.className + ' cwt-translated-text';
    node.classList.remove('cwt-files-only', 'cwt-source-hidden');
    // Chatwork bắt click theo class ở cấp document nên bản sao của nút vẫn hoạt động.
    function appendLink({ href, label, preview, recipient, name }) {
      if (recipient) {
        node.append(recipient.cloneNode(true), name || '');
        return;
      }
      if (!href) {
        node.append(preview.cloneNode(true));
        return;
      }
      const a = document.createElement('a');
      a.setAttribute('href', href);
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = label;
      node.append(a);
      if (preview) node.append(' ', preview.cloneNode(true));
    }
    for (const part of header) typeof part === 'string' ? node.append(part) : appendLink(part);
    if (!links.size) {
      node.append(text);
      return node;
    }
    text = text.replace(/⟦\s*C\s*W\s*T\s*_?\s*$/i, '');
    let cursor = 0;
    for (const match of text.matchAll(LINK_TOKEN)) {
      node.append(text.slice(cursor, match.index));
      const link = links.get(match[1]);
      if (link) appendLink(link);
      links.delete(match[1]);
      cursor = match.index + match[0].length;
    }
    node.append(text.slice(cursor));
    // Engine có thể xóa hoặc làm hỏng dấu giữ chỗ. Không suy đoán href từ bản dịch.
    for (const link of links.values()) {
      node.append('\n');
      appendLink(link);
    }
    return node;
  }

  function setBtnState(btn, state) {
    const key = state === 'translated' ? 'showOriginal' : 'translate';
    setUi(btn.querySelector('.cwt-translate-label'), { text: [key] });
    setUi(btn, { title: [key + 'Title'] });
  }

  function setBtnLoading(btn, loading) {
    btn.classList.toggle('cwt-loading', loading);
    btn.disabled = loading;
  }

  function updateButtonsFor(messageEl, state) {
    const btn = messageEl.querySelector('.cwt-translate-btn');
    if (btn) setBtnState(btn, state);
  }

  // Chữ và link gốc của chính tin này, để biết tin đã bị sửa. Bỏ nút Preview và khối tệp vì Chatwork có thể thêm chúng sau.
  function rawContent(messageEl) {
    const pre = messageEl.querySelector(TEXT_SELECTOR)?.cloneNode(true);
    pre?.querySelectorAll(`button, a[data-url]:not([href]), ${FILE_SELECTOR}`).forEach(el => el.remove());
    return pre && JSON.stringify([pre.textContent, [...pre.querySelectorAll('a[href]')].map(a => a.getAttribute('href'))]);
  }

  // Gọi API (nếu chưa có cache đúng ngôn ngữ). Kiểm tra cache lúc thực sự chạy,
  // vì task trong hàng đợi có thể đã bị bản dịch bấm tay làm trước.
  async function fetchTranslation(messageEl, pre, target, manual, fresh) {
    if (target !== settings.targetLang || (!manual && !autoAllowed())) return null;
    const cached = translateCache.get(messageEl);

    // Chỉ có ảnh thì không dịch nhãn tải file và không ẩn preview gốc.
    const { text, links, context, header } = prepareTranslation(messageEl);
    const raw = rawContent(messageEl);
    const version = settingsVersion;
    if (!text) return null;
    const items = [...header, ...links.values()].map(item => typeof item === 'string' ? item : [item.href, item.label, item.name, !!item.preview]);
    const sourceKey = JSON.stringify([text, context, items]);
    if (!fresh && cached?.lang === target && cached.sourceKey === sourceKey && cached.node.isConnected) return { ...cached, fromCache: true };

    // chỉ disable/xoay khi request đang chạy, để lúc còn xếp hàng vẫn bấm tay được
    const btn = messageEl.querySelector('.cwt-translate-btn');
    if (btn) setBtnLoading(btn, true);
    let res;
    try {
      res = links.size && !text.replace(LINK_TOKEN, '').trim()
        ? { ok: true, translated: text }
        : await sendTranslateRequest(text, target, context || undefined, { ...(manual && { manual }), ...(fresh && { fresh }) });
    } finally {
      if (btn) setBtnLoading(btn, false);
    }

    if (version !== settingsVersion || target !== settings.targetLang) return null;
    if (!res?.ok) throw Object.assign(new Error(res?.error), { key: res?.errorKey, params: res?.errorParams });
    translateCache.get(messageEl)?.node.remove();
    const node = buildTranslatedNode(pre, restoreLinkLines(restoreLineBreaks(res.translated, text), text), links, header);
    node.style.display = 'none';
    pre.insertAdjacentElement('beforebegin', node);
    const entry = { node, lang: target, sourceKey, raw, fromCache: Boolean(res.cached) };
    translateCache.set(messageEl, entry);
    return entry;
  }

  async function translateMessage(messageEl, pre, manual = false, fresh = false) {
    const target = settings.targetLang;
    const run = () => fetchTranslation(messageEl, pre, target, manual, fresh);
    const cached = await (manual ? run() : enqueue(run));
    if (!cached) return null;
    // người dùng đã bấm "Xem bản gốc" trong lúc task tự động còn chờ thì đừng lật lại
    if (!manual && messageEl.dataset.cwtState === 'original') return cached;

    showFilesOnly(pre);
    cached.node.style.display = '';
    messageEl.dataset.cwtState = 'translated';
    updateButtonsFor(messageEl, 'translated');
    return cached;
  }

  function showOriginal(messageEl, pre) {
    const cached = translateCache.get(messageEl);
    if (cached) cached.node.style.display = 'none';
    pre.classList.remove('cwt-files-only', 'cwt-source-hidden');
    pre.style.removeProperty('--cwt-file-size');
    pre.style.removeProperty('--cwt-file-height');
    pre.querySelectorAll('.cwt-file-root, .cwt-file-path').forEach(el => el.classList.remove('cwt-file-root', 'cwt-file-path'));
    messageEl.dataset.cwtState = 'original';
    updateButtonsFor(messageEl, 'original');
  }

  function attachButton(messageEl) {
    if (messageEl.hasAttribute(BTN_ATTR)) return;
    const pre = messageEl.querySelector(TEXT_SELECTOR);
    if (!pre && !messageEl.querySelector(IMAGE_SELECTOR)) return;
    messageEl.setAttribute(BTN_ATTR, '1');
    // Bọc các nút để gợi ý trả lời nằm ngay dưới. Khi không có gợi ý, lớp bọc không ảnh hưởng bố cục.
    const actions = document.createElement('div');
    actions.className = 'cwt-actions';
    messageEl.appendChild(actions);
    // Shift+bấm là dịch/tóm tắt lại, không phải bôi đen chữ trên trang.
    actions.addEventListener('mousedown', e => { if (e.shiftKey) e.preventDefault(); });
    if (!pre) {
      actions.appendChild(createSummaryButton(messageEl));
      return;
    }

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cwt-translate-btn';
    btn.innerHTML =
      `<span class="cwt-translate-icon">${TRANSLATE_ICON_SVG}</span>` +
      `<span class="cwt-translate-label"></span>`;
    setBtnState(btn, messageEl.dataset.cwtState || 'original');

    btn.addEventListener('click', async e => {
      e.preventDefault();
      e.stopPropagation();

      const state = messageEl.dataset.cwtState || 'original';
      if (state === 'translated' && !e.shiftKey) {
        showOriginal(messageEl, pre);
        return;
      }

      try {
        await translateMessage(messageEl, pre, true, e.shiftKey);
      } catch (err) {
        showToast(['translateFailedWith', { error: uiErrorParam(err) }], 'error');
        // Tin đã bị sửa mà dịch lại hỏng: đừng để bản dịch của nội dung cũ nằm lại.
        const shown = translateCache.get(messageEl);
        if (shown && messageEl.dataset.cwtState === 'translated' && shown.raw !== rawContent(messageEl)) showOriginal(messageEl, pre);
      }
    });

    // gắn cố định ở cuối message, không phụ thuộc hover
    actions.append(btn, createSummaryButton(messageEl));
  }

  const QUOTE_SELECTOR = '.chatQuote, .dev_quote, blockquote, [data-cwopen^="[qt"], [data-cwtag^="[qt"]';
  const REPLY_SELECTOR = '._replyMessage, .chatTimeLineReply, [data-cwtag^="[rp" i]';
  const IMAGE_SELECTOR = 'img._filePreview, img[data-file-id], [data-cwtag^="[preview"] img';
  const DOWNLOAD_SELECTOR = '[data-cwopen^="[download"]';

  function isKnownName(name) {
    return [...document.querySelectorAll('[data-testid="timeline_user-name"], li[data-rid][aria-label]')]
      .some(el => (el.getAttribute('aria-label') || el.textContent).trim() === name);
  }

  // Đọc cả khi bản gốc đang bị ẩn. Không lấy HTML, URL ảnh, tên file hay nhãn nút làm lời tác giả.
  function readMessage(messageEl, withContext = true, saveLink = null) {
    const pre = messageEl.querySelector(TEXT_SELECTOR);
    const contexts = new Set();
    const replies = new Set();
    const previews = [];
    // Dấu giữ chỗ để cả thẻ [qt] dạng văn bản cũng loại đúng ảnh bên trong.
    const previewToken = /\uFFFC(\d+)\uFFFC/g;
    function addContext(body) {
      const value = body.replace(previewToken, '').trim();
      if (value) contexts.add(value);
    }
    const images = new Map();
    function addImage(img) {
      const src = img.currentSrc || img.getAttribute('src');
      if (src) images.set(img.dataset.fileId || src, img);
    }

    // recipient: mục giữ chỗ để bản dịch dựng lại nhãn kèm tên. Tóm tắt thì không cần.
    function removeRecipient(part, recipient) {
      const line = part.split('\n', 1)[0];
      // Tên có thể không kèm さん. Chỉ bỏ khi khớp tên đang hiện trên trang, để không mất lời tác giả.
      const isName = /さん[ \t]*$/.test(line) || (line.trim() && isKnownName(line.trim()));
      if (!isName) return part;
      const rest = part.slice(line.length + 1);
      if (!recipient.recipient) return rest;
      recipient.name = line;
      return part.length > line.length ? '\n' + rest : rest;
    }

    function readText(root, quoted) {
      let text = '';
      let skipRecipient = null;
      for (const child of root.childNodes) {
        const recipient = skipRecipient;
        skipRecipient = null;
        if (child.nodeType === Node.TEXT_NODE) {
          const part = child.data.replaceAll('\uFFFC', '');
          text += recipient ? removeRecipient(part, recipient) : part;
          continue;
        }
        if (child.nodeType !== Node.ELEMENT_NODE) continue;
        if (saveLink && child.matches(FILE_SELECTOR)) continue;
        if (child.matches(QUOTE_SELECTOR) || (!quoted && child.matches('.quoteText'))) {
          if (withContext && !quoted) addContext(readText(child, true));
          text += '\n';
          continue;
        }
        if (child.matches(REPLY_SELECTOR + ', [data-cwtag^="[To:" i], .chatTimeLineTo')) {
          const reply = child.matches('._replyMessage, .chatTimeLineReply') ? child : child.querySelector('._replyMessage, .chatTimeLineReply');
          if (!quoted && reply?.dataset.mid) replies.add(reply.dataset.mid);
          // Chatwork đặt tên người nhận và dòng đầu tiên của lời nhắn trong cùng một span.
          skipRecipient = {};
          if (saveLink && !quoted) {
            skipRecipient.recipient = child;
            text += saveLink(skipRecipient);
          }
          continue;
        }
        if (child.matches('a[data-url]:not([href])')) {
          if (saveLink && !quoted) text += saveLink({ preview: child }, text);
          continue;
        }
        if (child.matches('.chatQuote__title, .chatQuote__quoteLeftArea, ._profileUserIcon, button, svg')) continue;
        if (child.matches(DOWNLOAD_SELECTOR + ', ._filePreviewButton')) {
          if (!quoted && !saveLink) {
            for (const img of child.querySelectorAll(IMAGE_SELECTOR)) {
              text += `\uFFFC${previews.length}\uFFFC`;
              previews.push(img);
            }
          }
          continue;
        }
        if (saveLink && !quoted && child.matches('a[href]') && ['https:', 'http:', 'mailto:'].includes(child.protocol)) {
          if (!child.querySelector(FILE_SELECTOR)) {
            text += saveLink({ href: child.getAttribute('href'), label: child.textContent || child.href });
          }
          continue;
        }
        if (child.matches('img')) {
          if (!quoted && child.matches(IMAGE_SELECTOR)) {
            text += `\uFFFC${previews.length}\uFFFC`;
            previews.push(child);
          }
          continue;
        }
        if (child.matches('br, hr')) {
          text += '\n';
          continue;
        }
        let part = readText(child, quoted);
        if (recipient && child.matches('span')) part = removeRecipient(part, recipient);
        text += child.matches('div, p, li') ? '\n' + part + '\n' : part;
      }
      return text;
    }

    const raw = pre ? readText(pre, false) : '';
    const text = stripQuotes(raw, (_tag, body) => { if (withContext) addContext(body); })
      .replace(previewToken, (token, index) => {
        if (saveLink) return token;
        addImage(previews[index]);
        return '';
      })
      .replace(REPLY_RE, (_tag, mid) => { replies.add(mid); return ''; })
      .replace(TO_RE, '').trim();
    // Một số bản Chatwork đặt preview bên ngoài pre.
    for (const img of saveLink ? [] : messageEl.querySelectorAll(IMAGE_SELECTOR)) {
      if (!pre?.contains(img) && !img.closest(QUOTE_SELECTOR + ', .quoteText, .cwt-summary-text') &&
          img.closest(MESSAGE_SELECTOR) === messageEl) addImage(img);
    }
    if (withContext && text) {
      for (const mid of replies) {
        if (!/^\d+$/.test(mid)) continue;
        const original = document.querySelector(`._message[data-mid="${mid}"]`);
        if (original && original !== messageEl) addContext(readMessage(original, false).text);
      }
    }
    contexts.delete(text.replace(previewToken, '').trim());
    const context = [...contexts].join('\n---\n').slice(0, 1500);
    return { text, context, images: [...images.values()] };
  }

  function appendSummaryImage(node, source) {
    const img = document.createElement('img');
    img.className = 'cwt-summary-image';
    setUi(img, { alt: ['summaryImageAlt'] });
    if (source.hasAttribute('crossorigin')) img.crossOrigin = source.crossOrigin;
    img.referrerPolicy = source.referrerPolicy;
    img.src = source.currentSrc || source.src;
    node.appendChild(img);
  }

  // Nút "Tóm tắt": tóm tắt tin nhắn sang ngôn ngữ đọc (targetLang), hiện ngay dưới nội dung; bấm lại để ẩn/hiện.
  function createSummaryButton(messageEl) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cwt-translate-btn cwt-summary-btn';
    btn.innerHTML = '<span class="cwt-translate-label"></span>';
    setUi(btn.firstElementChild, { text: ['summarize'] });
    setUi(btn, { title: ['summarizeTitle'] });
    let node = null; // ponytail: cache theo ngôn ngữ lúc tóm tắt, đổi targetLang thì bấm ẩn rồi cache vẫn cũ
    let cached;
    btn.addEventListener('click', async e => {
      e.preventDefault();
      e.stopPropagation();
      if (node?.isConnected && !node.hidden && !e.shiftKey) {
        node.hidden = true;
        return;
      }
      const { text, images } = readMessage(messageEl, false);
      const target = settings.targetLang;
      const version = settingsVersion;
      let summary = '';
      let notice = null; // chữ của giao diện, khác với nội dung tóm tắt
      const again = e.shiftKey && node?.isConnected && cached?.text === text; // tóm tắt lại mà lỗi thì giữ bản đang có, trừ khi tin đã bị sửa
      if (text) {
        if (!e.shiftKey && cached?.text === text && cached.version === version) {
          summary = cached.summary;
        } else {
          setBtnLoading(btn, true);
          const res = await sendRequest({ type: 'summarize', text, target, ...(e.shiftKey && { fresh: true }) }).finally(() => setBtnLoading(btn, false));
          if (version !== settingsVersion || readMessage(messageEl, false).text !== text) return;
          if (res?.ok) {
            summary = restoreLineBreaks(res.translated, text, true);
            cached = { text, version, summary };
          } else if (again) {
            showToast(['summaryFailedWith', { error: uiErrorParam(res) }], 'error');
            return;
          } else {
            notice = ['summaryFailedWith', { error: uiErrorParam(res) }];
          }
        }
      } else if (!images.length) {
        notice = ['summaryEmpty'];
      }
      node?.remove();
      node = document.createElement('div');
      node.className = 'cwt-summary-text';
      if (notice) {
        const line = document.createElement('span');
        setUi(line, { text: notice });
        node.append(line);
      } else {
        node.textContent = summary;
      }
      for (const image of images) appendSummaryImage(node, image);
      // đặt sau khối bản dịch (nếu có) để thứ tự: gốc/bản dịch rồi tới tóm tắt
      const after = messageEl.querySelector(TEXT_SELECTOR) || messageEl.querySelector('.cwt-translated-text');
      (after || btn.parentElement).insertAdjacentElement(after ? 'afterend' : 'beforebegin', node);
    });
    return btn;
  }

  function autoTranslateMessage(messageEl) {
    if (messageEl.hasAttribute(AUTO_ATTR)) return;
    const pre = messageEl.querySelector(TEXT_SELECTOR);
    if (!pre) return;
    messageEl.setAttribute(AUTO_ATTR, '1');
    translateMessage(messageEl, pre).catch(() => {
      // ponytail: lỗi mạng lẻ tẻ thì bỏ qua, người dùng vẫn có thể dịch tay qua nút
    }).finally(() => {
      if (!autoAllowed()) messageEl.removeAttribute(AUTO_ATTR); // vừa rút đồng ý: bật lại sau này vẫn dịch được tin này
    });
  }

  function refreshAllTranslations() {
    document.querySelectorAll(MESSAGE_SELECTOR).forEach(messageEl => {
      if (messageEl.dataset.cwtState === 'translated') {
        const pre = messageEl.querySelector(TEXT_SELECTOR);
        if (!pre) return;
        if (autoAllowed()) translateMessage(messageEl, pre).catch(() => {});
        else {
          showOriginal(messageEl, pre); // dịch lại là tự gửi, nên trả về bản gốc để người dùng tự bấm
          delete messageEl.dataset.cwtState; // không phải người dùng tự chọn xem bản gốc
          messageEl.removeAttribute(AUTO_ATTR); // bật tự động lại thì tin này được dịch theo cấu hình mới
        }
      }
    });
  }

  // đổi engine/API key thì cache dịch cũ (theo Google) không còn đúng nữa, xoá để dịch lại
  function invalidateAllCache() {
    document.querySelectorAll(MESSAGE_SELECTOR).forEach(messageEl => {
      const cached = translateCache.get(messageEl);
      if (cached) cached.lang = null;
    });
  }

  function processMessage(messageEl) {
    attachButton(messageEl);
    if (canSuggest) addSuggestRow(messageEl);
    if (autoAllowed() && settings.autoTranslate) autoTranslateMessage(messageEl);
    if (!settings.autoConsent && !consentSeq) updateConsentCard(); // chỉ hỏi ở trang có tin nhắn
  }

  function scan(root) {
    root.querySelectorAll(MESSAGE_SELECTOR).forEach(processMessage);
  }

  // ===== Gợi ý trả lời: tự hiện cạnh nút Tóm tắt, chỉ cho tin của người khác đang nằm trong màn hình =====
  const SUGGEST_DWELL_MS = 800; // cuộn lướt qua nhanh hơn mức này thì không gọi
  const SUGGEST_PARALLEL = 2;
  const SUGGEST_PAUSE_MINUTES = 5; // sau khi hết hạn mức hoặc bị giới hạn tốc độ
  const SUGGEST_CACHE_MAX = 500;
  const SYSTEM_NOTICE_SELECTOR = '[data-cwtag^="[dtext:"]';
  let canSuggest = false; // công tắc bật và engine đang chọn dùng được
  let suggestVersion = 0;
  let suggestRetryTimer;
  let suggestPause = null; // { until, error }
  const suggestCache = new Map(); // nội dung tin -> { suggestions } hoặc { error, until }
  const suggestVisible = new Map(); // khung đang hiện trên màn hình -> hẹn giờ
  const suggestShown = new WeakMap(); // khung -> { key, result } đang vẽ
  const suggestRunning = new Set();
  let suggestQueue = [];

  // Trang ghi id của người đang đăng nhập trong một script. Không đọc được thì coi như chưa biết và không gợi ý.
  let ownId;
  function getOwnId() {
    for (const script of ownId ? [] : document.scripts) {
      ownId = script.textContent.match(/\bMYID\s*=\s*['"]?(\d+)/)?.[1];
      if (ownId) break;
    }
    return ownId;
  }

  // Các tin liền nhau của cùng một người chỉ có avatar ở tin đầu.
  function isFromOthers(messageEl) {
    const getAuthor = el => el.querySelector('._speaker [data-aid]')?.dataset.aid;
    let author = getAuthor(messageEl);
    if (!author) {
      const messages = [...document.querySelectorAll(MESSAGE_SELECTOR)];
      let i = messages.indexOf(messageEl);
      // Tin đã xóa không còn tên người gửi, nên không đoán xuyên qua nó.
      while (--i >= 0 && !author && messages[i].dataset.deleted !== '1') author = getAuthor(messages[i]);
    }
    return !!author && !!getOwnId() && author !== ownId;
  }

  function isSystemMessage(messageEl) {
    if (messageEl.dataset.testid !== 'timeline_message') return true;
    const notices = [...messageEl.querySelectorAll(`${TEXT_SELECTOR} ${SYSTEM_NOTICE_SELECTOR}`)].filter(el => !el.closest(QUOTE_SELECTOR));
    return notices.some(el => el.dataset.cwtag.startsWith('[dtext:chatroom_'));
  }

  function readSuggestSource(messageEl) {
    const { text, context } = readMessage(messageEl);
    // Tin chỉ có tệp thì phần chữ còn lại là nhãn do Chatwork thêm.
    const labels = [...messageEl.querySelectorAll(`${TEXT_SELECTOR} ${SYSTEM_NOTICE_SELECTOR}`)].map(el => el.textContent);
    const own = labels.reduce((rest, label) => rest.replace(label, ''), text);
    return /[\p{L}\p{N}]/u.test(own) ? { text, context, key: JSON.stringify([text, context]) } : null;
  }

  // Khung có chiều cao cố định ngay từ đầu, nên gợi ý hiện ra sau không đẩy các tin khác.
  function addSuggestRow(messageEl) {
    const actions = messageEl.querySelector('.cwt-actions');
    if (!actions || actions.querySelector('.cwt-replies')) return;
    if (isSystemMessage(messageEl) || !isFromOthers(messageEl) || !readSuggestSource(messageEl)) return;
    const row = document.createElement('div');
    row.className = 'cwt-replies';
    row.setAttribute('role', 'group');
    setUi(row, { label: ['suggestLabel'] });
    actions.append(row);
    suggestObserver.observe(row);
  }

  const suggestObserver = new IntersectionObserver(entries => {
    for (const { target: row, intersectionRatio } of entries) {
      clearTimeout(suggestVisible.get(row));
      suggestVisible.delete(row);
      if (intersectionRatio >= 0.5) suggestVisible.set(row, setTimeout(requestSuggestions, SUGGEST_DWELL_MS, row));
      else suggestQueue = suggestQueue.filter(item => item !== row);
    }
  }, { threshold: 0.5 });

  function requestSuggestions(row) {
    const source = row.isConnected && readSuggestSource(row.closest(MESSAGE_SELECTOR));
    if (!source) return;
    const cached = suggestCache.get(source.key);
    if (cached && !(cached.until <= Date.now())) return showSuggestions(row, source.key, cached);
    if (suggestPause?.until > Date.now()) return showSuggestions(row, source.key, suggestPause);
    showSuggestions(row, source.key, null);
    suggestQueue = [...suggestQueue.filter(item => item !== row), row];
    runSuggestions();
  }

  async function runSuggestions() {
    while (suggestQueue.length && suggestRunning.size < SUGGEST_PARALLEL && !document.hidden) {
      const row = suggestQueue.pop(); // tin mới nhất ở dưới cùng được làm trước
      const source = row.isConnected && readSuggestSource(row.closest(MESSAGE_SELECTOR));
      if (source && !suggestRunning.has(source.key)) fetchSuggestions(source, suggestVersion);
    }
  }

  async function fetchSuggestions({ key, text, context }, version) {
    suggestRunning.add(key);
    const res = await sendRequest({ type: 'suggest', text, context: context || undefined });
    if (version !== suggestVersion) return;
    suggestRunning.delete(key);
    const until = Date.now() + SUGGEST_PAUSE_MINUTES * 60000;
    if (res?.ok) {
      suggestCache.set(key, { suggestions: res.suggestions });
      if (suggestCache.size > SUGGEST_CACHE_MAX) suggestCache.delete(suggestCache.keys().next().value);
    } else if (res?.stop) {
      if (!(suggestPause?.until > Date.now())) {
        suggestPause = { until, error: ['suggestPaused', { minutes: SUGGEST_PAUSE_MINUTES, error: uiErrorParam(res) }] };
        suggestRetryTimer = setTimeout(retryVisible, until - Date.now(), version);
      }
      suggestQueue = [];
    } else {
      suggestCache.set(key, { until, error: ['suggestFailed', { error: uiErrorParam(res) }] });
    }
    retryVisible(version, res?.stop ? null : key);
    runSuggestions();
  }

  // Vẽ lại các khung đang hiện: những tin trùng nội dung vừa có kết quả, hoặc tất cả khi tạm dừng hay chạy lại.
  function retryVisible(version, key = null) {
    if (version !== suggestVersion) return;
    if (suggestPause && suggestPause.until <= Date.now()) suggestPause = null;
    for (const row of suggestVisible.keys()) {
      if (key === null ? suggestShown.has(row) : suggestShown.get(row)?.key === key) requestSuggestions(row);
    }
  }

  // result: { suggestions }, { error } hoặc null khi đang chờ
  function showSuggestions(row, key, result) {
    const shown = suggestShown.get(row);
    if (shown?.key === key && shown.result === result) return; // vẽ lại sẽ làm mất focus và vị trí cuộn ngang
    suggestShown.set(row, { key, result });
    const nodes = (result?.suggestions || []).map(({ reply, meaning }) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cwt-reply';
      setUi(btn, { title: ['suggestInsertTitle'] });
      for (const [name, text, lang] of [['text', reply, settings.replyLang || otherLang(settings.targetLang)], ['meaning', meaning, settings.targetLang]]) {
        if (!text) continue;
        const line = document.createElement('span');
        line.className = 'cwt-reply-' + name;
        line.lang = lang;
        line.textContent = text;
        btn.append(line);
      }
      btn.addEventListener('click', e => {
        e.preventDefault();
        e.stopPropagation();
        insertReply(reply);
      });
      return btn;
    });
    if (!nodes.length) {
      const note = document.createElement('span');
      note.className = 'cwt-replies-note';
      setUi(note, { text: result?.error || ['suggestPending'] });
      if (result?.error) setUi(note, { title: result.error });
      nodes.push(note);
    }
    row.replaceChildren(...nodes);
    row.scrollLeft = 0;
  }

  // Chỉ thêm vào cuối ô soạn, không bấm gửi và không đụng chữ đang có.
  function insertReply(text) {
    const ta = document.getElementById(COMPOSER_ID);
    if (!ta || ta.disabled || ta.readOnly) {
      showToast(['composerMissing'], 'notice');
      return;
    }
    clearTimeout(composeTimer);
    hideCompose();
    setComposerValue(ta, ta.value + (ta.value && !ta.value.endsWith('\n') ? '\n' : '') + text);
    ta.focus();
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }

  // Nội dung tin đã đổi thì bỏ gợi ý cũ ngay, rồi chờ như tin mới.
  function recheckSuggestions(messageEl) {
    const row = messageEl.querySelector('.cwt-replies');
    if (!row) return;
    const shown = suggestShown.get(row);
    if (!shown || readSuggestSource(messageEl)?.key === shown.key) return;
    suggestShown.delete(row);
    row.replaceChildren();
    suggestObserver.unobserve(row);
    suggestObserver.observe(row);
  }

  // Đang ở cuối phòng thì vẫn ở cuối sau khi thêm khung gợi ý.
  function keepAtBottom(change) {
    let scroller = document.querySelector(MESSAGE_SELECTOR)?.parentElement;
    while (scroller && !(scroller.scrollHeight > scroller.clientHeight && /auto|scroll/.test(getComputedStyle(scroller).overflowY))) {
      scroller = scroller.parentElement;
    }
    const atBottom = scroller && scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 4;
    change();
    if (atBottom) scroller.scrollTop = scroller.scrollHeight;
  }

  // Gọi lúc mở trang và mỗi khi cấu hình đổi: bỏ hết việc đang chờ rồi dựng lại nếu công tắc bật.
  function clearSuggestions() {
    suggestVersion++;
    clearTimeout(suggestRetryTimer);
    canSuggest = false;
    suggestObserver.disconnect();
    suggestVisible.forEach(clearTimeout);
    suggestVisible.clear();
    suggestRunning.clear();
    suggestCache.clear();
    suggestQueue = [];
    suggestPause = null;
    document.querySelectorAll('.cwt-replies').forEach(row => row.remove());
  }

  async function resetSuggestions() {
    clearSuggestions();
    if (contextInvalidated || !autoAllowed() || !settings.suggestReplies) return;
    const version = suggestVersion;
    const res = await sendRequest({ type: 'can-suggest' });
    if (version !== suggestVersion || !res?.ok) return;
    canSuggest = true;
    keepAtBottom(() => document.querySelectorAll(MESSAGE_SELECTOR).forEach(addSuggestRow));
  }
  document.addEventListener('visibilitychange', runSuggestions);

  // ===== Dịch ô soạn tin: gõ tới đâu dịch tới đó vào panel phía trên ô chat để copy =====
  const COMPOSER_ID = '_chatText';
  const COMPOSE_DEBOUNCE_MS = 700;
  // Chatwork bản địa hoá tên thẻ trong ô soạn theo ngôn ngữ UI ([返信 ...]/[Trả lời ...],
  // [引用 ...]/[Trích dẫn ...]) nên chỉ bắt theo thuộc tính aid/to/time, không theo tên thẻ.
  const REPLY_RE = /\[[^\[\]\n]*\bto=\d+-(\d+)\][^\n]*\n?/g; // [Trả lời aid=.. to=RID-MID]Tên
  // Thẻ [qt][qtmeta ...] và thẻ bản địa hóa có thể lồng nhau.
  function stripQuotes(raw, onQuote) {
    const token = /\[(?:(qt)|([^/\[\]\n]+?) aid=\d+(?: time=\d+)?|\/([^\[\]\n]+))\]/gi;
    const stack = [];
    let start = 0;
    let cursor = 0;
    let text = '';
    let body = '';
    for (const m of raw.matchAll(token)) {
      const tag = (m[1] || m[2])?.toLowerCase();
      if (tag === 'qtmeta' || (!tag && m[3].toLowerCase() !== stack.at(-1))) continue;
      if (!stack.length) {
        text += raw.slice(cursor, m.index);
        start = m.index;
        body = '';
      } else if (stack.length === 1) {
        body += raw.slice(cursor, m.index);
      }
      cursor = m.index + m[0].length;
      if (tag) stack.push(tag);
      else {
        stack.pop();
        if (!stack.length) onQuote(raw.slice(start, cursor), body.replace(ANY_TAG_RE, ' ').trim());
      }
    }
    return text + raw.slice(stack.length ? start : cursor);
  }
  const TO_RE = /\[(?:To:\d+|toall)\][^\n]*\n?/gi;
  const ANY_TAG_RE = /\[\/?[^\[\]\n]{1,40}\]/g;

  // Tách nội dung người dùng gõ khỏi thẻ reply/quote/To, và lấy phần được reply/quote làm bối cảnh.
  function parseComposer(raw) {
    const contexts = [];
    const tags = []; // giữ lại thẻ reply/quote/To để "Gửi bản dịch" vẫn là reply
    let text = stripQuotes(raw, (m, body) => {
      contexts.push(body);
      tags.push(m.endsWith('\n') ? m : m + '\n');
    });
    text = text.replace(REPLY_RE, (m, mid) => {
      const original = document.querySelector(`._message[data-mid="${mid}"]`);
      if (original) contexts.push(readMessage(original, false).text);
      tags.push(m.endsWith('\n') ? m : m + '\n');
      return '';
    });
    text = text.replace(TO_RE, m => {
      tags.push(m.endsWith('\n') ? m : m + '\n');
      return '';
    }).trim();
    if (!contexts.length) {
      // không reply ai cụ thể thì lấy vài tin cuối phòng làm bối cảnh
      // ponytail: 3 tin, cắt 500 ký tự/tin; tăng nếu bản dịch vẫn lệch ngữ cảnh
      [...document.querySelectorAll(`${MESSAGE_SELECTOR} ${TEXT_SELECTOR}`)].slice(-3)
        .forEach(pre => contexts.push(pre.innerText.trim().slice(0, 500)));
    }
    return { text, tags: tags.join(''), context: contexts.filter(Boolean).join('\n---\n') };
  }

  let composePanel = null;
  let composeTimer = 0;
  let composeSeq = 0;
  let lastComposed = null; // { source: value ô chat lúc dịch, translated, tags }

  function getComposePanel(textarea) {
    if (composePanel && composePanel.isConnected) return composePanel;
    composePanel = document.createElement('div');
    composePanel.className = 'cwt-compose-panel';
    composePanel.innerHTML =
      '<div class="cwt-compose-head"><span class="cwt-compose-label"><span class="cwt-compose-label-text"></span><span class="cwt-lang-badge" hidden></span></span>' +
      '<button type="button" class="cwt-compose-copy"></button></div>' +
      '<div class="cwt-compose-text"></div>' +
      '<div class="cwt-compose-back" hidden><span class="cwt-compose-back-label"></span> <span class="cwt-compose-back-text"></span></div>';
    const copyBtn = composePanel.querySelector('.cwt-compose-copy');
    setUi(copyBtn, { text: ['copy'] });
    setUi(composePanel.querySelector('.cwt-compose-back-label'), { text: ['backTranslation'] });
    copyBtn.addEventListener('click', async () => {
      await navigator.clipboard.writeText(composePanel.querySelector('.cwt-compose-text').textContent);
      setUi(copyBtn, { text: ['copied'] });
      setTimeout(() => setUi(copyBtn, { text: ['copy'] }), 1200);
    });
    const sendArea = document.getElementById('_chatSendArea') || textarea.parentElement;
    sendArea.insertAdjacentElement('beforebegin', composePanel);
    return composePanel;
  }

  function setComposeHeader(container, label, lang = null) {
    const textEl = container.querySelector('.cwt-compose-label-text');
    const badgeEl = container.querySelector('.cwt-lang-badge');
    if (label) setUi(textEl, { text: label });
    else setPlainText(textEl, '');
    const key = lang && langLabelKey(lang);
    badgeEl.hidden = !lang;
    if (key) setUi(badgeEl, { text: [key] });
    else setPlainText(badgeEl, lang || '');
  }

  // label: [khóa, tham số] trong bảng chữ. error: tham số lỗi, thay cho text khi dịch hỏng.
  function showCompose(textarea, label, text, state, error, lang = null) {
    const panel = getComposePanel(textarea);
    panel.hidden = false;
    panel.dataset.state = state;
    setComposeHeader(panel.querySelector('.cwt-compose-label'), label, lang);
    showResult(panel.querySelector('.cwt-compose-text'), text, error);
    panel.querySelector('.cwt-compose-copy').disabled = state !== 'done';
  }

  function showResult(el, text, error) {
    if (error) setUi(el, { text: ['errPlain', { error }] });
    else setPlainText(el, text);
  }

  // dòng dưới: dùng chính engine đang chọn dịch ngược bản dịch về ngôn ngữ đọc của bạn để kiểm tra đúng ý chưa
  function showBackTranslation(text, error) {
    const back = composePanel.querySelector('.cwt-compose-back');
    const el = back.querySelector('.cwt-compose-back-text');
    back.hidden = !text && !error;
    if (error) setUi(el, { text: ['backTranslationError', { error }] });
    else setPlainText(el, text);
  }

  function hideCompose() {
    composeSeq++; // bỏ kết quả của request đang bay
    if (composePanel) composePanel.hidden = true;
  }

  function onComposerInput(textarea) {
    if (contextInvalidated) return;
    clearTimeout(composeTimer);
    if (!autoAllowed() || !settings.replyLang || !parseComposer(textarea.value).text) return hideCompose();
    composeTimer = setTimeout(translateDraft, COMPOSE_DEBOUNCE_MS, textarea);
  }

  // manual: người dùng bấm "Gửi bản dịch" khi chưa bật tự động, nên bản nháp chỉ được gửi đi dịch ở lần bấm này.
  async function translateDraft(textarea, manual = false) {
    const lang = settings.replyLang;
    const { text, tags, context } = parseComposer(textarea.value);
    const source = textarea.value;
    const options = { draft: true, ...(manual && { manual }) };
    const seq = ++composeSeq;
    showCompose(textarea, ['translating'], composePanel && !composePanel.hidden ? composePanel.querySelector('.cwt-compose-text').textContent : '', 'loading');
    const res = await sendTranslateRequest(text, lang, context, options);
    if (seq !== composeSeq) return; // người dùng đã gõ tiếp
    if (!res || !res.ok) {
      showCompose(textarea, ['translateFailed'], '', 'error', uiErrorParam(res));
      showBackTranslation('');
      return;
    }
    lastComposed = { source, translated: res.translated, tags };
    showCompose(textarea, ['translation'], res.translated, 'done', null, lang);
    showBackTranslation('…');
    if (manual) showToast(['previewReady'], 'notice');
    const back = await sendTranslateRequest(res.translated, settings.targetLang, undefined, options);
    if (seq !== composeSeq) return;
    showBackTranslation(back?.ok ? back.translated : '', back?.ok ? null : uiErrorParam(back));
  }

  // Nút "Gửi bản dịch" cạnh nút Gửi thật: thay phần mình gõ bằng bản dịch (giữ thẻ reply/To) rồi bấm Gửi thật.
  const SEND_BTN_SELECTOR = '[data-testid="timeline_send-message-button"]';
  const COMPOSER_COMPACT_WIDTH = 480;
  const QUICK_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 6h9M8.5 4v2m2.5 0c-.8 3.5-3.2 6.5-6.5 8"/><path d="M6.5 9.5c1.1 1.7 2.8 3.3 4.8 4.4"/><path d="M13.5 20l3.2-8.5L20 20m-5.3-2.5h4.1"/></svg>';
  const SEND_TRANS_ICON_SVG =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 3 10 14"/><path d="M21 3l-6.5 18-3.5-7-7-3.5L21 3Z"/></svg>';

  let composerResizeObserver = null;
  let observedComposerRow = null;

  function buildComposerActionButton(className, iconSvg, textKey, titleKey) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = className;
    const icon = document.createElement('span');
    icon.className = 'cwt-btn-icon';
    icon.innerHTML = iconSvg;
    const label = document.createElement('span');
    label.className = 'cwt-btn-label';
    setUi(label, { text: [textKey] });
    setUi(btn, { title: [titleKey], label: [textKey] });
    btn.append(icon, label);
    return btn;
  }

  function updateComposerButtonCompactness(row) {
    if (!row || !row.isConnected) return;
    const width = row.getBoundingClientRect().width;
    const narrow = width > 0 && width < COMPOSER_COMPACT_WIDTH;
    const sendBtn = row.querySelector(SEND_BTN_SELECTOR);
    const sendHeight = sendBtn ? Math.round(sendBtn.getBoundingClientRect().height) : 0;
    const matchedHeight = sendHeight >= 24 && sendHeight <= 40 ? sendHeight : 0;
    // Chỉ nút Dịch nhanh thu gọn thành icon khi khung hẹp; nút "Gửi bản dịch" luôn giữ nguyên chữ rõ ràng.
    row.querySelectorAll('.cwt-free-btn').forEach(btn => {
      btn.classList.toggle('cwt-compact', narrow);
      if (matchedHeight) {
        btn.style.height = `${matchedHeight}px`;
        btn.style.minHeight = `${matchedHeight}px`;
        btn.style.width = narrow ? `${matchedHeight}px` : '';
      } else if (!narrow) {
        btn.style.width = '';
      }
    });
    row.querySelectorAll('.cwt-send-btn').forEach(btn => {
      btn.classList.remove('cwt-compact');
      btn.classList.toggle('cwt-tight', narrow);
      if (matchedHeight) {
        btn.style.height = `${matchedHeight}px`;
        btn.style.minHeight = `${matchedHeight}px`;
      }
    });
  }

  function observeComposerRow(row) {
    if (!row) return;
    updateComposerButtonCompactness(row); // nút có thể vừa được tạo lại trong cùng một hàng
    if (observedComposerRow === row) return;
    observedComposerRow = row;
    composerResizeObserver?.disconnect();
    if (typeof ResizeObserver === 'function') {
      composerResizeObserver = new ResizeObserver(() => updateComposerButtonCompactness(row));
      composerResizeObserver.observe(row);
    }
  }

  function ensureSendTranslatedButton() {
    const sendBtn = document.querySelector(SEND_BTN_SELECTOR);
    if (!sendBtn || document.querySelector('.cwt-send-translated')) return;
    const btn = buildComposerActionButton('cwt-send-translated cwt-send-btn', SEND_TRANS_ICON_SVG, 'sendTranslation', 'sendTranslationTitle');
    btn.addEventListener('click', sendTranslated);
    // flex row > [checkbox Enter, <div> > wrapper(nút Gửi + dropdown)]: chèn cạnh <div> ngoài cùng để nằm cùng hàng
    const group = sendBtn.parentElement.parentElement || sendBtn.parentElement;
    group.insertAdjacentElement('beforebegin', btn);
    btn.insertAdjacentElement('beforebegin', createFreeTranslateButton());
    observeComposerRow(group.parentElement);
  }

  // Nút "Dịch nhanh": popover chuẩn design system Worktrans để gõ dịch tự do, không đụng tới ô chat.
  // Dùng popover native: tự đóng khi bấm ra ngoài / Esc, bấm lại nút thì toggle.
  let freePopover = null;
  let freeBtn = null;
  let freeTargetOverride = ''; // '' = tự động chọn chiều dịch; mã ngôn ngữ = người dùng chọn tay trong dropdown

  // Đang để Tự động thì ô chọn vẫn là Tự động và ghi kèm ngôn ngữ vừa dùng, để chọn đúng ngôn ngữ đó vẫn là một thay đổi.
  function showFreeTarget(autoLang) {
    if (!freePopover) return;
    const select = freePopover.querySelector('.cwt-free-lang-select');
    const key = !freeTargetOverride && langLabelKey(autoLang);
    setUi(select.options[0], { text: key ? ['quickAutoLang', { lang: { key } }] : ['uiLangAuto'] });
    select.value = freeTargetOverride;
  }

  function getFreePopover() {
    if (freePopover) return freePopover;
    freePopover = document.createElement('div');
    freePopover.className = 'cwt-free-popover';
    freePopover.popover = 'auto';
    freePopover.dataset.cwtTheme = resolveWorktransTheme();
    freePopover.innerHTML =
      '<div class="cwt-free-header">' +
        `<span class="cwt-free-title-wrap"><span class="cwt-free-logo">${TRANSLATE_ICON_SVG}</span><span class="cwt-free-title"></span></span>` +
        '<span class="cwt-free-dir"><span class="cwt-free-dir-arrow" aria-hidden="true">→</span><select class="wt-select cwt-free-lang-select"></select></span>' +
        `<button type="button" class="cwt-free-close">${CLOSE_ICON_SVG}</button>` +
      '</div>' +
      '<div class="cwt-free-body">' +
        '<div class="cwt-free-pane cwt-free-source">' +
          '<div class="cwt-free-pane-head"><span class="cwt-free-source-label"></span></div>' +
          '<textarea class="cwt-free-input"></textarea>' +
        '</div>' +
        '<div class="cwt-free-pane cwt-free-right">' +
          '<div class="cwt-free-pane-head">' +
            '<span class="cwt-free-label"><span class="cwt-compose-label-text"></span></span>' +
            `<button type="button" class="cwt-compose-copy" disabled><span class="cwt-copy-icon">${COPY_ICON_SVG}</span><span class="cwt-copy-label"></span></button>` +
          '</div>' +
          '<div class="cwt-free-result-box" data-state="empty">' +
            '<div class="cwt-free-empty"></div>' +
            '<div class="cwt-free-output" hidden></div>' +
          '</div>' +
        '</div>' +
      '</div>';
    const titleEl = freePopover.querySelector('.cwt-free-title');
    const langSelect = freePopover.querySelector('.cwt-free-lang-select');
    const closeBtn = freePopover.querySelector('.cwt-free-close');
    const sourceLabel = freePopover.querySelector('.cwt-free-source-label');
    const input = freePopover.querySelector('.cwt-free-input');
    const labelText = freePopover.querySelector('.cwt-free-label .cwt-compose-label-text');
    const resultBox = freePopover.querySelector('.cwt-free-result-box');
    const emptyEl = freePopover.querySelector('.cwt-free-empty');
    const output = freePopover.querySelector('.cwt-free-output');
    const copyBtn = freePopover.querySelector('.cwt-compose-copy');
    const copyLabel = freePopover.querySelector('.cwt-copy-label');

    // Điền danh sách ngôn ngữ đích (Tự động + toàn bộ ngôn ngữ Worktrans hỗ trợ).
    const autoOpt = document.createElement('option');
    autoOpt.value = '';
    setUi(autoOpt, { text: ['uiLangAuto'] });
    langSelect.appendChild(autoOpt);
    for (const [code, key] of Object.entries(LANG_LABEL_KEYS)) {
      const opt = document.createElement('option');
      opt.value = code;
      setUi(opt, { text: [key] });
      langSelect.appendChild(opt);
    }
    setUi(langSelect, { label: ['quickTargetLang'], title: ['quickTargetLang'] });
    setUi(titleEl, { text: ['quickTranslate'] });
    setUi(closeBtn, { title: ['close'], label: ['close'] });
    setUi(sourceLabel, { text: ['quickSource'] });
    setUi(input, { placeholder: ['quickPlaceholder'], label: ['quickPlaceholder'] });
    setUi(emptyEl, { text: ['quickOutputPlaceholder'] });
    setUi(copyLabel, { text: ['copy'] });
    setUi(labelText, { text: ['translation'] });
    showFreeTarget();
    closeBtn.addEventListener('click', () => freePopover.hidePopover?.());

    let timer = 0;
    let seq = 0;
    let copyTimer = 0;
    const resetCopyLabel = () => {
      clearTimeout(copyTimer);
      delete copyBtn.dataset.copied;
      setUi(copyLabel, { text: ['copy'] });
    };
    const runQuickTranslate = async (text, mySeq) => {
      resultBox.dataset.state = 'loading';
      emptyEl.hidden = true;
      output.hidden = false;
      setUi(output, { text: ['translating'] });
      setUi(labelText, { text: ['translating'] });
      // Nếu người dùng chọn tay ngôn ngữ đích thì gửi kèm target; ngược lại để background tự chọn chiều dịch.
      const payload = freeTargetOverride ? { type: 'quick-translate', text, target: freeTargetOverride } : { type: 'quick-translate', text };
      const res = await sendRequest(payload);
      if (mySeq !== seq) return;
      resultBox.dataset.state = res?.ok ? 'done' : 'error';
      setUi(labelText, { text: res?.ok ? ['translation'] : ['translateFailed'] });
      showFreeTarget(res?.ok ? res.target : null);
      showResult(output, res?.translated, res?.ok ? null : uiErrorParam(res));
      copyBtn.disabled = !res?.ok;
    };
    langSelect.addEventListener('change', () => {
      freeTargetOverride = langSelect.value;
      clearTimeout(timer);
      const text = input.value.trim();
      showFreeTarget();
      if (!text) return;
      const mySeq = ++seq;
      copyBtn.disabled = true;
      resetCopyLabel();
      runQuickTranslate(text, mySeq);
    });
    input.addEventListener('input', () => {
      // tự cao theo nội dung; trần max-height (40vh) do CSS chặn, quá thì cuộn
      input.style.height = 'auto';
      input.style.height = `${input.scrollHeight + 2}px`;
      clearTimeout(timer);
      const text = input.value.trim();
      const mySeq = ++seq;
      copyBtn.disabled = true;
      resetCopyLabel();
      if (!text) {
        resultBox.dataset.state = 'empty';
        emptyEl.hidden = false;
        output.hidden = true;
        setUi(labelText, { text: ['translation'] });
        showFreeTarget();
        setPlainText(output, '');
        return;
      }
      timer = setTimeout(() => runQuickTranslate(text, mySeq), COMPOSE_DEBOUNCE_MS);
    });
    copyBtn.addEventListener('click', async () => {
      if (copyBtn.disabled) return;
      await navigator.clipboard.writeText(output.textContent);
      copyBtn.dataset.copied = 'true';
      setUi(copyLabel, { text: ['copied'] });
      clearTimeout(copyTimer);
      copyTimer = setTimeout(resetCopyLabel, 1200);
    });
    // mở ngay phía trên nút (hoặc phía dưới nếu gần mép trên), luôn giữ gọn trong viewport
    freePopover.addEventListener('beforetoggle', e => {
      if (e.newState !== 'open' || !freeBtn?.isConnected) return;
      applyWorktransTheme();
      const r = freeBtn.getBoundingClientRect();
      const popWidth = Math.min(680, window.innerWidth - 24);
      const clampedLeft = Math.max(12, Math.min(r.right - popWidth, window.innerWidth - popWidth - 12));
      const right = Math.max(12, Math.round(window.innerWidth - (clampedLeft + popWidth)));
      freePopover.style.right = `${right}px`;
      if (r.top >= 280 || r.top >= window.innerHeight - r.bottom) {
        freePopover.style.top = 'auto';
        const bottom = Math.max(12, Math.round(window.innerHeight - r.top + 8));
        freePopover.style.bottom = `${bottom}px`;
        freePopover.style.maxHeight = `${window.innerHeight - bottom - 12}px`;
      } else {
        freePopover.style.bottom = 'auto';
        const top = Math.max(12, Math.round(r.bottom + 8));
        freePopover.style.top = `${top}px`;
        freePopover.style.maxHeight = `${window.innerHeight - top - 12}px`;
      }
    });
    freePopover.addEventListener('toggle', e => {
      if (e.newState === 'open') input.focus();
    });
    document.body.appendChild(freePopover);
    return freePopover;
  }

  function createFreeTranslateButton() {
    const btn = buildComposerActionButton('cwt-send-translated cwt-free-btn', QUICK_ICON_SVG, 'quickTranslate', 'quickTranslateTitle');
    freeBtn = btn;
    btn.popoverTargetElement = getFreePopover();
    return btn;
  }

  function sendTranslated() {
    if (contextInvalidated) return;
    const ta = document.getElementById(COMPOSER_ID);
    // chỉ gửi khi bản dịch khớp đúng nội dung hiện tại, tránh gửi bản dịch cũ lúc vừa gõ thêm
    if (!ta || !lastComposed || lastComposed.source !== ta.value) {
      const waiting = composePanel && !composePanel.hidden && composePanel.dataset.state === 'loading';
      if (ta && !autoAllowed() && !waiting && settings.replyLang && parseComposer(ta.value).text) return void translateDraft(ta, true);
      showToast(['staleTranslation'], 'notice');
      return;
    }
    setComposerValue(ta, lastComposed.tags + lastComposed.translated);
    lastComposed = null;
    // đợi React bật lại nút Gửi theo value mới rồi mới bấm
    setTimeout(() => {
      const sendBtn = document.querySelector(SEND_BTN_SELECTOR);
      if (!contextInvalidated && sendBtn && !sendBtn.disabled) sendBtn.click();
      hideCompose();
    }, 100);
  }

  let skipNextInput = false;

  // textarea do React quản lý: phải set qua native setter + bắn input thì state React mới đổi
  function setComposerValue(ta, value) {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(ta, value);
    skipNextInput = true; // không dịch lại phần vừa chèn
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  }

  // delegate trên document vì React có thể thay thế textarea khi đổi phòng
  document.addEventListener('input', e => {
    if (e.target.id !== COMPOSER_ID) return;
    if (skipNextInput) { skipNextInput = false; return; }
    onComposerInput(e.target);
  }, true);
  // gửi tin / đổi phòng thì React xoá value mà không bắn sự kiện input
  ['keyup', 'click'].forEach(type => document.addEventListener(type, () => {
    setTimeout(() => {
      const ta = document.getElementById(COMPOSER_ID);
      if (!ta || !ta.value.trim()) hideCompose();
    }, 300);
  }, true));
  window.addEventListener('hashchange', hideCompose);

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'sync') return;
    // Chỉ đổi chữ của nút và thông báo đang hiện. Bản dịch và cache chỉ đổi khi ngôn ngữ đọc đổi theo (bên dưới).
    if (changes.uiLang) {
      uiLang = resolveUiLang(changes.uiLang.newValue, chrome.i18n.getUILanguage());
      refreshUi();
    }
    // Ngôn ngữ chưa từng chọn thì đổi theo giao diện.
    for (const key of ['uiLang', 'targetLang', 'replyLang', 'zaiDefaultsVersion', 'langDefaults']) {
      if (changes[key]) stored[key] = changes[key].newValue ?? DEFAULTS[key];
    }
    const langs = resolveLangs(stored, chrome.i18n.getUILanguage());
    const targetChanged = langs.targetLang !== settings.targetLang;
    const replyChanged = langs.replyLang !== settings.replyLang;
    Object.assign(settings, langs);
    if (changes.autoConsent) {
      settings.autoConsent = changes.autoConsent.newValue ?? '';
      if (!autoAllowed()) {
        clearTimeout(composeTimer);
        hideCompose();
        lastComposed = null; // khung xem trước đã đóng, lần bấm gửi tới phải cho xem lại
      }
    }
    if (changes.autoTranslate) settings.autoTranslate = changes.autoTranslate.newValue;
    if ((changes.autoConsent || changes.autoTranslate) && autoAllowed() && settings.autoTranslate) scan(document);
    if (consentSeq) updateConsentCard(); // đã trả lời ở nơi khác, hoặc vừa đổi công cụ, ngôn ngữ
    if (changes.engine) {
      settings.engine = changes.engine.newValue;
    }
    if (changes.showSummary) {
      settings.showSummary = changes.showSummary.newValue;
      renderSummaryOption();
    }
    if (changes.popupTheme) {
      settings.popupTheme = changes.popupTheme.newValue || 'auto';
      applyWorktransTheme();
    }
    if (changes.suggestReplies) {
      settings.suggestReplies = changes.suggestReplies.newValue;
    }
    const engineRelatedKeys = [
      'engine',
      'cliProvider',
      'cliFailover',
      'cliFallbacks',
      'cliClaudeEffort',
      'cliCodexEffort',
      'openaiEffort',
      'claudeApiEffort',
      'cliClaudeModel',
      'cliCodexModel',
      'cliCursorModel',
      'opencodeGoApiKey',
      'opencodeGoModel',
      'geminiApiKey',
      'geminiModel',
      'openaiApiKey',
      'openaiModel',
      'zaiApiKey',
      'zaiModel',
      'zaiBaseUrl',
      'zaiProvider',
      'claudeApiKey',
      'claudeModel',
      'customApiKey',
      'customModel',
      'customBaseUrl',
      'compatApiKey',
      'compatModel',
      'compatBaseUrl',
    ];
    if (targetChanged || engineRelatedKeys.some(key => changes[key])) {
      settingsVersion++;
      document.querySelectorAll('.cwt-summary-text').forEach(node => node.remove());
      invalidateAllCache();
      refreshAllTranslations();
    }
    if (targetChanged || replyChanged || ['autoConsent', 'suggestReplies', ...engineRelatedKeys].some(key => changes[key])) resetSuggestions();
  });

  loadSettings().then(() => {
    scan(document);
    ensureSendTranslatedButton();
    resetSuggestions();
    pageObserver = new MutationObserver(mutations => {
      ensureSendTranslatedButton();
      if (canSuggest) keepAtBottom(() => handleMutations(mutations));
      else handleMutations(mutations);
    });
    function handleMutations(mutations) {
      const edited = new Set();
      for (const m of mutations) {
        m.addedNodes.forEach(node => {
          if (node.nodeType !== 1) return;
          const owner = node.closest(MESSAGE_SELECTOR);
          if (owner && !owner.hasAttribute(BTN_ATTR)) processMessage(owner);
          // Preview có thể xuất hiện sau khi dịch hoặc được React tạo lại.
          if (owner?.dataset.cwtState === 'translated' && node.closest(TEXT_SELECTOR) &&
              (node.matches(FILE_SELECTOR) || node.querySelector(FILE_SELECTOR))) {
            showFilesOnly(owner.querySelector(TEXT_SELECTOR));
          }
          scan(node);
        });
        const target = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        if (canSuggest && target?.closest(TEXT_SELECTOR)) edited.add(target.closest(MESSAGE_SELECTOR));
      }
      edited.forEach(messageEl => messageEl && recheckSuggestions(messageEl));
    }
    pageObserver.observe(document.body, { childList: true, characterData: true, subtree: true });
  });
})();
