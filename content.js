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
    '<svg viewBox="0 0 128 128" fill="currentColor" aria-hidden="true"><path d="M24 8H56V52A20 20 0 0 0 76 72H120V88A16 16 0 0 1 104 104H64L32 128V104H24A16 16 0 0 1 8 88V24A16 16 0 0 1 24 8Z"/><path opacity=".55" d="M64 8L120 64H76A12 12 0 0 1 64 52Z"/></svg>';

  const DEFAULTS = { uiLang: 'auto', targetLang: 'vi', autoTranslate: true, engine: 'google', replyLang: 'ja' };
  let settings = { ...DEFAULTS };
  let settingsVersion = 0;

  // dịch xong lưu vào đây theo từng message, để toggle qua lại không phải gọi API lại
  const translateCache = new WeakMap(); // messageEl -> { node, lang }

  function loadSettings() {
    return new Promise(resolve => {
      chrome.storage.sync.get(DEFAULTS, items => {
        settings = items;
        uiLang = resolveUiLang(settings.uiLang, chrome.i18n.getUILanguage());
        resolve();
      });
    });
  }

  function sendTranslateRequest(text, target, context) {
    return new Promise(resolve => {
      chrome.runtime.sendMessage({ type: 'translate', text, target, context }, resolve);
    });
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
      try {
        resolve(await fn());
      } catch (err) {
        reject(err);
      }
      const gap = ['zai', 'compat'].includes(settings.engine) ? ENDPOINT_REQUEST_GAP_MS : settings.engine === 'google' ? GOOGLE_REQUEST_GAP_MS : 0;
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

  // Gọi API (nếu chưa có cache đúng ngôn ngữ). Kiểm tra cache lúc thực sự chạy,
  // vì task trong hàng đợi có thể đã bị bản dịch bấm tay làm trước.
  async function fetchTranslation(messageEl, pre, target) {
    if (target !== settings.targetLang) return null;
    const cached = translateCache.get(messageEl);

    // Chỉ có ảnh thì không dịch nhãn tải file và không ẩn preview gốc.
    const { text, links, context, header } = prepareTranslation(messageEl);
    const version = settingsVersion;
    if (!text) return null;
    const items = [...header, ...links.values()].map(item => typeof item === 'string' ? item : [item.href, item.label, item.name, !!item.preview]);
    const sourceKey = JSON.stringify([text, context, items]);
    if (cached?.lang === target && cached.sourceKey === sourceKey && cached.node.isConnected) return cached;

    // chỉ disable/xoay khi request đang chạy, để lúc còn xếp hàng vẫn bấm tay được
    const btn = messageEl.querySelector('.cwt-translate-btn');
    if (btn) setBtnLoading(btn, true);
    let res;
    try {
      res = links.size && !text.replace(LINK_TOKEN, '').trim()
        ? { ok: true, translated: text }
        : await sendTranslateRequest(text, target, context || undefined);
    } finally {
      if (btn) setBtnLoading(btn, false);
    }

    if (version !== settingsVersion || target !== settings.targetLang) return null;
    if (!res?.ok) throw Object.assign(new Error(res?.error), { key: res?.errorKey, params: res?.errorParams });
    translateCache.get(messageEl)?.node.remove();
    const node = buildTranslatedNode(pre, restoreLinkLines(restoreLineBreaks(res.translated, text), text), links, header);
    node.style.display = 'none';
    pre.insertAdjacentElement('beforebegin', node);
    const entry = { node, lang: target, sourceKey };
    translateCache.set(messageEl, entry);
    return entry;
  }

  async function translateMessage(messageEl, pre, manual = false) {
    const target = settings.targetLang;
    const run = () => fetchTranslation(messageEl, pre, target);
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
    if (!pre) {
      messageEl.appendChild(createSummaryButton(messageEl));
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
      if (state === 'translated') {
        showOriginal(messageEl, pre);
        return;
      }

      try {
        await translateMessage(messageEl, pre, true);
      } catch (err) {
        alert(uiText('translateFailedWith', { error: uiErrorParam(err) }));
      }
    });

    // gắn cố định ở cuối message, không phụ thuộc hover
    messageEl.appendChild(btn);
    messageEl.appendChild(createSummaryButton(messageEl));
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
        if (saveLink && !quoted && child.matches('a[href]') && ['https:', 'http:'].includes(child.protocol)) {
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
      if (node?.isConnected && !node.hidden) {
        node.hidden = true;
        return;
      }
      const { text, images } = readMessage(messageEl, false);
      const target = settings.targetLang;
      const version = settingsVersion;
      let summary = '';
      let notice = null; // chữ của giao diện, khác với nội dung tóm tắt
      if (text) {
        if (cached?.text === text && cached.version === version) {
          summary = cached.summary;
        } else {
          setBtnLoading(btn, true);
          const res = await new Promise(resolve =>
            chrome.runtime.sendMessage({ type: 'summarize', text, target }, resolve)
          ).finally(() => setBtnLoading(btn, false));
          if (version !== settingsVersion || readMessage(messageEl, false).text !== text) return;
          if (res?.ok) {
            summary = restoreLineBreaks(res.translated, text, true);
            cached = { text, version, summary };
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
      (after || btn).insertAdjacentElement(after ? 'afterend' : 'beforebegin', node);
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
    });
  }

  function refreshAllTranslations() {
    document.querySelectorAll(MESSAGE_SELECTOR).forEach(messageEl => {
      if (messageEl.dataset.cwtState === 'translated') {
        const pre = messageEl.querySelector(TEXT_SELECTOR);
        if (pre) translateMessage(messageEl, pre).catch(() => {});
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
    if (settings.autoTranslate) autoTranslateMessage(messageEl);
  }

  function scan(root) {
    root.querySelectorAll(MESSAGE_SELECTOR).forEach(processMessage);
  }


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
      '<div class="cwt-compose-head"><span class="cwt-compose-label"></span>' +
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

  // label: [khóa, tham số] trong bảng chữ. error: tham số lỗi, thay cho text khi dịch hỏng.
  function showCompose(textarea, label, text, state, error) {
    const panel = getComposePanel(textarea);
    panel.hidden = false;
    panel.dataset.state = state;
    setUi(panel.querySelector('.cwt-compose-label'), { text: label });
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
    clearTimeout(composeTimer);
    const lang = settings.replyLang;
    const { text, tags, context } = parseComposer(textarea.value);
    const source = textarea.value;
    if (!lang || !text) return hideCompose();
    composeTimer = setTimeout(async () => {
      const seq = ++composeSeq;
      showCompose(textarea, ['translating'], composePanel && !composePanel.hidden ? composePanel.querySelector('.cwt-compose-text').textContent : '', 'loading');
      const res = await sendTranslateRequest(text, lang, context);
      if (seq !== composeSeq) return; // người dùng đã gõ tiếp
      if (!res || !res.ok) {
        showCompose(textarea, ['translateFailed'], '', 'error', uiErrorParam(res));
        showBackTranslation('');
        return;
      }
      lastComposed = { source, translated: res.translated, tags };
      showCompose(textarea, ['translationIn', { lang }], res.translated, 'done');
      showBackTranslation('…');
      const back = await sendTranslateRequest(res.translated, settings.targetLang);
      if (seq !== composeSeq) return;
      showBackTranslation(back?.ok ? back.translated : '', back?.ok ? null : uiErrorParam(back));
    }, COMPOSE_DEBOUNCE_MS);
  }

  // Nút "Gửi bản dịch" cạnh nút Gửi thật: thay phần mình gõ bằng bản dịch (giữ thẻ reply/To) rồi bấm Gửi thật.
  const SEND_BTN_SELECTOR = '[data-testid="timeline_send-message-button"]';

  function ensureSendTranslatedButton() {
    const sendBtn = document.querySelector(SEND_BTN_SELECTOR);
    if (!sendBtn || document.querySelector('.cwt-send-translated')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cwt-send-translated';
    setUi(btn, { text: ['sendTranslation'], title: ['sendTranslationTitle'] });
    btn.addEventListener('click', sendTranslated);
    // flex row > [checkbox Enter, <div> > wrapper(nút Gửi + dropdown)]: chèn cạnh <div> ngoài cùng để nằm cùng hàng
    const group = sendBtn.parentElement.parentElement || sendBtn.parentElement;
    group.insertAdjacentElement('beforebegin', btn);
    btn.insertAdjacentElement('beforebegin', createFreeTranslateButton());
  }

  // Nút "Dịch nhanh": popover nhỏ để gõ dịch tự do, không đụng tới ô chat.
  // Dùng popover native: tự đóng khi bấm ra ngoài / Esc, bấm lại nút thì toggle.
  const JA_RE = /[\u3040-\u30ff\u4e00-\u9faf]/;
  let freePopover = null;

  function getFreePopover() {
    if (freePopover) return freePopover;
    freePopover = document.createElement('div');
    freePopover.className = 'cwt-free-popover';
    freePopover.popover = 'auto';
    freePopover.innerHTML =
      '<textarea class="cwt-free-input"></textarea>' +
      '<div class="cwt-free-right"><div class="cwt-compose-head"><span class="cwt-free-label"></span>' +
      '<button type="button" class="cwt-compose-copy" disabled></button></div>' +
      '<div class="cwt-free-output"></div></div>';
    const input = freePopover.querySelector('.cwt-free-input');
    const label = freePopover.querySelector('.cwt-free-label');
    const output = freePopover.querySelector('.cwt-free-output');
    const copyBtn = freePopover.querySelector('.cwt-compose-copy');
    setUi(input, { placeholder: ['quickPlaceholder'], label: ['quickPlaceholder'] });
    setUi(copyBtn, { text: ['copy'] });
    let timer = 0;
    let seq = 0;
    input.addEventListener('input', () => {
      // tự cao theo nội dung; trần max-height (40vh) do CSS chặn, quá thì cuộn
      input.style.height = 'auto';
      input.style.height = `${input.scrollHeight + 2}px`;
      clearTimeout(timer);
      const text = input.value.trim();
      const mySeq = ++seq;
      copyBtn.disabled = true;
      if (!text) {
        setPlainText(label, '');
        setPlainText(output, '');
        return;
      }
      // ponytail: tự chọn chiều dịch theo chữ Nhật/Hán; cần dịch sang ngôn ngữ khác thì thêm select
      const target = JA_RE.test(text) ? settings.targetLang : settings.replyLang || 'ja';
      timer = setTimeout(async () => {
        setUi(label, { text: ['translatingTo', { lang: target }] });
        const res = await sendTranslateRequest(text, target);
        if (mySeq !== seq) return;
        setUi(label, { text: res?.ok ? ['translationIn', { lang: target }] : ['translateFailed'] });
        showResult(output, res?.translated, res?.ok ? null : uiErrorParam(res));
        copyBtn.disabled = !res?.ok;
      }, COMPOSE_DEBOUNCE_MS);
    });
    copyBtn.addEventListener('click', async () => {
      await navigator.clipboard.writeText(output.textContent);
      setUi(copyBtn, { text: ['copied'] });
      setTimeout(() => setUi(copyBtn, { text: ['copy'] }), 1200);
    });
    freePopover.addEventListener('toggle', e => {
      if (e.newState === 'open') input.focus();
    });
    document.body.appendChild(freePopover);
    return freePopover;
  }

  function createFreeTranslateButton() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'cwt-send-translated cwt-free-btn';
    setUi(btn, { text: ['quickTranslate'], title: ['quickTranslateTitle'] });
    const pop = getFreePopover();
    btn.popoverTargetElement = pop;
    // mở ngay phía trên nút, căn mép phải theo nút
    pop.addEventListener('beforetoggle', e => {
      if (e.newState !== 'open' || !btn.isConnected) return;
      const r = btn.getBoundingClientRect();
      pop.style.bottom = `${window.innerHeight - r.top + 8}px`;
      pop.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
    });
    return btn;
  }

  function sendTranslated() {
    const ta = document.getElementById(COMPOSER_ID);
    // chỉ gửi khi bản dịch khớp đúng nội dung hiện tại, tránh gửi bản dịch cũ lúc vừa gõ thêm
    if (!ta || !lastComposed || lastComposed.source !== ta.value) {
      alert(uiText('staleTranslation'));
      return;
    }
    // textarea do React quản lý: phải set qua native setter + bắn input thì state React mới đổi
    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set;
    setValue.call(ta, lastComposed.tags + lastComposed.translated);
    skipNextInput = true;
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    lastComposed = null;
    // đợi React bật lại nút Gửi theo value mới rồi mới bấm
    setTimeout(() => {
      const sendBtn = document.querySelector(SEND_BTN_SELECTOR);
      if (sendBtn && !sendBtn.disabled) sendBtn.click();
      hideCompose();
    }, 100);
  }

  let skipNextInput = false;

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
    // Chỉ đổi chữ của nút và thông báo đang hiện. Bản dịch, tóm tắt và cache giữ nguyên, không gọi API.
    if (changes.uiLang) {
      uiLang = resolveUiLang(changes.uiLang.newValue, chrome.i18n.getUILanguage());
      refreshUi();
    }
    if (changes.targetLang) {
      settings.targetLang = changes.targetLang.newValue || DEFAULTS.targetLang;
    }
    if (changes.autoTranslate) {
      settings.autoTranslate = changes.autoTranslate.newValue;
      if (settings.autoTranslate) scan(document);
    }
    if (changes.engine) {
      settings.engine = changes.engine.newValue;
    }
    if (changes.replyLang) {
      settings.replyLang = changes.replyLang.newValue;
    }
    const engineRelatedKeys = [
      'engine',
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
    if (changes.targetLang || engineRelatedKeys.some(key => changes[key])) {
      settingsVersion++;
      document.querySelectorAll('.cwt-summary-text').forEach(node => node.remove());
      invalidateAllCache();
      refreshAllTranslations();
    }
  });

  loadSettings().then(() => {
    scan(document);
    ensureSendTranslatedButton();
    const observer = new MutationObserver(mutations => {
      ensureSendTranslatedButton();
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
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
  });
})();
