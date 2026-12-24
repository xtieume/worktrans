const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(path.resolve(__dirname, '../sidepanel.html')).href;
let browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome', headless: true }); });
after(() => browser?.close());

async function openPanel(t, {
  stored = { engine: 'cli', cliProvider: 'claude', uiLang: 'vi', popupTheme: 'light' },
  session = {},
  activeTab = { id: 10, url: 'https://example.com/article', title: 'Example Article' },
  extracted = { selection: 'Selected paragraph text', page: 'Full page article content about Worktrans.' },
  response = { ok: true, reply: 'Xin chào! Tôi có thể giúp gì?', provider: 'Claude Code', model: 'haiku', fallbackFrom: null },
  colorScheme = 'light',
  browserLang = 'vi',
  viewport = { width: 360, height: 700 },
} = {}) {
  const page = await browser.newPage({ viewport, colorScheme });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(30000); // máy CI chậm lúc Chrome vừa khởi động
  await page.addInitScript(({ stored, session, activeTab, extracted, response, browserLang }) => {
    const listeners = [];
    window.sp = { stored: { ...stored }, session: { ...session }, sent: [], activeTab, extracted, response };
    window.sp.emitChange = (changes, area) => listeners.forEach(fn => fn(changes, area));
    window.chrome = {
      i18n: { getUILanguage: () => browserLang },
      permissions: {
        contains: async () => true,
        request: async () => true,
      },
      tabs: {
        query: async () => (window.sp.activeTab ? [window.sp.activeTab] : []),
      },
      scripting: {
        executeScript: async ({ func }) => {
          const isPage = func.name === 'readPageContent';
          const text = isPage ? window.sp.extracted.page : window.sp.extracted.selection;
          return [{ result: { text, title: window.sp.activeTab?.title || '', url: window.sp.activeTab?.url || '' } }];
        },
      },
      storage: {
        sync: {
          get: async defaults => ({ ...defaults, autoConsent: 'auto', ...window.sp.stored }),
          set: async patch => Object.assign(window.sp.stored, patch),
        },
        session: {
          get: async keys => {
            if (typeof keys === 'string') return { [keys]: window.sp.session[keys] };
            const list = Array.isArray(keys) ? keys : Object.keys(keys || {});
            return Object.fromEntries(list.map(k => [k, window.sp.session[k]]));
          },
          set: async patch => Object.assign(window.sp.session, patch),
          remove: async key => {
            for (const k of Array.isArray(key) ? key : [key]) delete window.sp.session[k];
          },
        },
        onChanged: { addListener: fn => listeners.push(fn) },
      },
      runtime: {
        sendMessage: async msg => {
          window.sp.sent.push(msg);
          return typeof window.sp.response === 'function' ? window.sp.response(msg) : window.sp.response;
        },
      },
    };
  }, { stored, session, activeTab, extracted, response, browserLang });
  await page.goto(url);
  await page.locator('#engineName:not(:empty)').waitFor();
  return { page, state: () => page.evaluate(() => ({ stored: sp.stored, session: sp.session, sent: sp.sent })) };
}

test('empty state shows concise title, two shortcuts, and 1-row header controls', async t => {
  const { page } = await openPanel(t);
  assert.deepEqual([await page.locator('#engineName').innerText(), await page.locator('#engineModel').innerText()], ['Claude Code', 'haiku']);
  assert.equal(await page.locator('#engineIcon').evaluate(img => img.src.endsWith('icons/tools/claude.svg') && img.naturalWidth > 0), true);
  assert.equal(await page.locator('#emptyState').isVisible(), true);
  assert.equal(await page.locator('#emptyState h1').innerText(), 'Hỏi Worktrans');
  await page.getByRole('button', { name: /Tóm tắt trang này/ }).waitFor();
  await page.getByRole('button', { name: /Giải thích đoạn đã chọn/ }).waitFor();
  assert.equal(await page.locator('#enterToSend').isChecked(), false);
  assert.equal(await page.locator('#composerHint').innerText(), 'Shift+Enter gửi · Enter xuống dòng');
  const headerRect = await page.locator('#chatView .sp-header').boundingBox();
  assert.ok(headerRect.height <= 48, `header stayed compact (${headerRect.height}px)`);
});

test('header language switcher syncs to storage and Settings button toggles the inline settings pane', async t => {
  const { page, state } = await openPanel(t);
  await page.selectOption('#spUiLang', 'en');
  assert.equal(await page.locator('#emptyState h1').innerText(), 'Ask Worktrans');
  assert.equal((await state()).stored.uiLang, 'en');

  await page.locator('#settingsToggle').click();
  await page.locator('#settingsPane').waitFor();
  assert.equal(await page.locator('#chatView').isHidden(), true);
  assert.equal(await page.locator('#settingsFrame').getAttribute('src'), 'popup.html?embedded=1#home');
  assert.equal(await page.locator('#settingsTitle').innerText(), 'Settings');

  await page.locator('#settingsPane .sp-theme-toggle').click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  assert.equal((await state()).stored.popupTheme, 'dark');

  await page.locator('#closeSettingsBtn').click();
  await page.locator('#chatView').waitFor();
  assert.equal(await page.locator('#settingsPane').isHidden(), true);
});

test('the engine button opens the tool screen, and Back returns one level at a time', async t => {
  const { page } = await openPanel(t);
  await page.getByRole('button', { name: 'Đổi công cụ, đang dùng Claude Code haiku' }).click();
  assert.equal(await page.locator('#settingsFrame').getAttribute('src'), 'popup.html?embedded=1#tools');
  assert.equal(await page.locator('#settingsTitle').innerText(), 'Công cụ');
  await page.locator('#closeSettingsBtn').click();
  await page.locator('#chatView').waitFor();

  await page.locator('#settingsToggle').click();
  assert.equal(await page.locator('#settingsTitle').innerText(), 'Cài đặt');
  const frame = page.frames().find(item => item !== page.mainFrame());
  await frame.waitForFunction(() => typeof showView === 'function' && document.readyState === 'complete');
  await frame.locator('#homeView').waitFor(); // khung chuyển màn không đồng bộ
  await frame.evaluate(() => showView('tools'));
  await page.locator('#settingsTitle', { hasText: 'Công cụ' }).waitFor();
  await page.locator('#closeSettingsBtn').click();
  await page.locator('#settingsTitle', { hasText: 'Cài đặt' }).waitFor();
  assert.equal(await page.locator('#settingsPane').isVisible(), true);
  await page.locator('#closeSettingsBtn').click();
  await page.locator('#chatView').waitFor();
});

test('plain chat sends no web context, displays provider label, persists to session, and resets on New chat', async t => {
  const { page, state } = await openPanel(t);
  await page.fill('#chatInput', 'Xin chào');
  await page.locator('#chatInput').press('Enter');
  assert.equal((await state()).sent.length, 0, 'Enter inserts a newline by default');
  assert.equal(await page.locator('#chatInput').inputValue(), 'Xin chào\n');
  await page.fill('#chatInput', 'Xin chào Worktrans');
  await page.locator('#chatInput').press('Shift+Enter');
  await page.getByText('Xin chào! Tôi có thể giúp gì?').waitFor();
  const s1 = await state();
  assert.equal(s1.sent.length, 1);
  assert.equal(s1.sent[0].type, 'chat');
  assert.equal(s1.sent[0].message, 'Xin chào Worktrans');
  assert.equal(s1.sent[0].context, null);
  assert.equal(await page.locator('.sp-meta-model').innerText(), 'Claude Code · haiku');
  assert.equal(s1.session.sidePanelChat.length, 2);

  // Tick "Enter để gửi": đảo ngược sang Enter gửi, Shift+Enter xuống dòng và lưu lại
  await page.locator('#enterToSend').check();
  assert.equal((await state()).stored.chatEnterToSend, true);
  assert.equal(await page.locator('#composerHint').innerText(), 'Enter gửi · Shift+Enter xuống dòng');
  await page.fill('#chatInput', 'Dòng 1');
  await page.locator('#chatInput').press('Shift+Enter');
  assert.equal((await state()).sent.length, 1, 'Shift+Enter inserts a newline when Enter to send is checked');
  await page.locator('#chatInput').press('Enter');
  await page.waitForFunction(() => sp.sent.length === 2);

  const reopened = await openPanel(t, { session: s1.session });
  await reopened.page.getByText('Xin chào! Tôi có thể giúp gì?').waitFor();
  assert.equal(await reopened.page.locator('#emptyState').isHidden(), true);

  await reopened.page.locator('#newChatBtn').click();
  await reopened.page.locator('#emptyState').waitFor();
  assert.equal('sidePanelChat' in (await reopened.state()).session, false);
});

test('context chips attach selection or page, can be removed before sending, and show fallback provider label', async t => {
  const { page, state } = await openPanel(t, {
    stored: { engine: 'cli', cliProvider: 'codex', cliFailover: true, cliFallbacks: ['claude'], uiLang: 'vi', popupTheme: 'light' },
    response: { ok: true, reply: 'Giải thích **rõ ràng** với `code` và <img src=x onerror=1>.', provider: 'Claude Code', model: 'haiku', fallbackFrom: 'Codex' },
  });

  const pressed = id => page.locator(id).getAttribute('aria-pressed');
  await page.locator('#attachSelection').click();
  await page.locator('#attachSelection[aria-pressed="true"]').waitFor();
  assert.equal(await page.locator('#composerHint').innerText(), 'Kèm đoạn đã chọn: Selected paragraph text');

  await page.locator('#attachSelection').click();
  assert.equal(await pressed('#attachSelection'), 'false');
  assert.equal(await page.locator('#composerHint').innerText(), 'Shift+Enter gửi · Enter xuống dòng');

  await page.locator('#attachSelection').click();
  await page.locator('#attachPage').click();
  await page.locator('#attachPage[aria-pressed="true"]').waitFor();
  assert.equal(await pressed('#attachSelection'), 'false');
  await page.fill('#chatInput', 'Tóm tắt giúp tôi');
  await page.locator('#sendBtn').click();

  await page.locator('.sp-fallback-tag').waitFor();
  assert.equal(await page.locator('.sp-meta-model').innerText(), 'Claude Code · haiku');
  assert.equal(await page.locator('.sp-turn-context').innerText(), 'Kèm trang hiện tại');
  assert.equal(await page.locator('.sp-fallback-tag').innerText(), 'Tự chuyển từ Codex');
  assert.equal(await page.locator('.sp-body img').count(), 0);
  assert.match(await page.locator('.sp-body').innerText(), /<img src=x onerror=1>/);
  const s = await state();
  assert.equal(s.sent[0].context.kind, 'page');
  assert.match(s.sent[0].context.text, /Full page article content/);
});

test('restricted pages and empty selection show concise notices without sending', async t => {
  const restricted = await openPanel(t, { activeTab: { id: 1, url: 'chrome://extensions/', title: 'Extensions' } });
  await restricted.page.locator('#attachPage').click();
  await restricted.page.locator('#noticeBanner').waitFor();
  assert.match(await restricted.page.locator('#noticeBannerText').innerText(), /Không đọc được trang này/);
  assert.equal((await restricted.state()).sent.length, 0);

  const noSel = await openPanel(t, { extracted: { selection: '', page: 'Content' } });
  await noSel.page.locator('#shortcutExplain').click();
  await noSel.page.locator('#noticeBanner').waitFor();
  assert.match(await noSel.page.locator('#noticeBannerText').innerText(), /Hãy bôi đen văn bản trên trang trước/);
  assert.equal((await noSel.state()).sent.length, 0);
});

test('theme, language, WCAG AA contrast, and zero overflow hold across all languages and themes at 360px', async t => {
  for (const popupTheme of ['light', 'dark']) {
    for (const lang of ['vi', 'en', 'ja']) {
      const { page } = await openPanel(t, {
        stored: { engine: 'cli', cliProvider: 'claude', uiLang: lang, popupTheme },
        colorScheme: popupTheme,
        session: {
          sidePanelChat: [
            { id: '1', role: 'user', text: 'Question with context', context: { kind: 'selection', preview: 'Excerpt' } },
            { id: '2', role: 'assistant', text: 'Answer line\n- Bullet item', provider: 'Claude Code', model: 'haiku', fallbackFrom: 'Codex' },
          ],
        },
      });
      const issues = await page.evaluate(() => {
        const bad = [];
        if (document.documentElement.scrollWidth > innerWidth) bad.push('horizontal-overflow');
        for (const box of document.querySelectorAll('#chatView .sp-header, .sp-input-actions')) {
          if (box.scrollWidth > box.clientWidth + 1) bad.push('overflow:' + box.className);
        }
        for (const el of document.querySelectorAll('body *')) {
          if (el.offsetParent && !el.closest('svg') && el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 12) {
            bad.push('small:' + el.tagName + '.' + el.className);
          }
        }
        const lum = c => {
          const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const rgb = s => s.match(/[\d.]+/g).map(Number);
        for (const el of document.querySelectorAll('h1, h2, p, button, select, textarea, .sp-meta-model, .sp-fallback-tag, .sp-turn-context, #engineModel')) {
          if (!el.offsetParent || !el.textContent.trim()) continue;
          let bg = el;
          while (bg && (rgb(getComputedStyle(bg).backgroundColor)[3] ?? 1) === 0) bg = bg.parentElement;
          const [a, b] = [rgb(getComputedStyle(el).color), rgb(getComputedStyle(bg || document.body).backgroundColor)].map(c => lum(c.slice(0, 3)));
          const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
          if (ratio < 4.5) bad.push(`contrast:${el.id || el.className}=${ratio.toFixed(2)}`);
        }
        return bad;
      });
      assert.deepEqual(issues, [], `${popupTheme} ${lang}`);
    }
  }
});

test('sync storage changes update theme and language live inside the side panel', async t => {
  const { page } = await openPanel(t, { stored: { engine: 'cli', cliProvider: 'claude', uiLang: 'vi', popupTheme: 'light' } });
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  assert.equal(await page.locator('#newChatBtn').getAttribute('aria-label'), 'Cuộc chat mới');

  await page.evaluate(() => {
    window.sp.stored.popupTheme = 'dark';
    window.sp.stored.uiLang = 'en';
    window.sp.emitChange({ popupTheme: { newValue: 'dark' }, uiLang: { newValue: 'en' } }, 'sync');
  });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'dark');
  assert.equal(await page.locator('#newChatBtn').getAttribute('aria-label'), 'New chat');
  assert.equal(await page.locator('#spUiLang').inputValue(), 'en');
});

test('the chat header switches the theme in place, saves it, and stays on one row with the longest tool names', async t => {
  const { page, state } = await openPanel(t, { stored: { engine: 'google', uiLang: 'vi', popupTheme: 'light' } });
  await page.locator('#chatView').getByRole('button', { name: 'Chuyển sang giao diện tối' }).click();
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'dark');
  assert.equal((await state()).stored.popupTheme, 'dark');
  assert.equal(await page.locator('#chatView').isVisible(), true);
  assert.ok(await page.locator('#engineName').evaluate(el => el.scrollWidth <= el.clientWidth), 'the tool name must not be cut off');
  assert.ok((await page.locator('#chatView .sp-header').boundingBox()).height <= 48);
});

test('runTabExtractor handles host permission allow, deny, and second-execute failure cleanly', async t => {
  // 1. Allow -> execute lần 2 thành công
  const allowed = await openPanel(t);
  await allowed.page.evaluate(() => {
    let attempts = 0;
    chrome.scripting.executeScript = async () => {
      if (++attempts === 1) throw new Error('Cannot access contents of the page. Extension manifest must request permission');
      return [{ result: { text: 'Allowed page text', title: 'Allowed', url: 'https://example.com/article' } }];
    };
    chrome.permissions.request = async () => true;
  });
  await allowed.page.locator('#attachPage').click();
  await allowed.page.locator('#attachPage[aria-pressed="true"]').waitFor();
  assert.match(await allowed.page.locator('#composerHint').innerText(), /Allowed/);

  // 2. Deny -> báo errPermissionDenied
  const denied = await openPanel(t);
  await denied.page.evaluate(() => {
    chrome.scripting.executeScript = async () => { throw new Error('Missing host permission for the tab'); };
    chrome.permissions.request = async () => false;
  });
  await denied.page.locator('#attachPage').click();
  await denied.page.locator('#noticeBanner').waitFor();
  assert.match(await denied.page.locator('#noticeBannerText').innerText(), /example\.com/);

  // 3. Allow nhưng lần execute thứ 2 lỗi (vd. tab chuyển trang hạn chế) -> báo chatRestrictedPage gọn, không lộ lỗi thô
  const secondFail = await openPanel(t);
  await secondFail.page.evaluate(() => {
    let attempts = 0;
    chrome.scripting.executeScript = async () => {
      if (++attempts === 1) throw new Error('Missing host permission for the tab');
      throw new Error('RAW_CHROME_INTERNAL_FRAME_GONE');
    };
    chrome.permissions.request = async () => true;
  });
  await secondFail.page.locator('#attachPage').click();
  await secondFail.page.locator('#noticeBanner').waitFor();
  const notice = await secondFail.page.locator('#noticeBannerText').innerText();
  assert.match(notice, /Không đọc được trang này/);
  assert.doesNotMatch(notice, /RAW_CHROME_INTERNAL/);
});

test('attachFromActiveTab ignores stale async attach results when superseded or chat is busy', async t => {
  const { page } = await openPanel(t);
  // Trường hợp 1: attachSelection chậm bị attachPage mới hơn ghi đè, sau đó attachSelection hoàn tất không được đè ngược
  await page.evaluate(() => {
    window.resolvers = {};
    chrome.scripting.executeScript = ({ func }) => new Promise(resolve => {
      window.resolvers[func.name] = resolve;
    });
  });
  await page.locator('#attachSelection').click();
  await page.locator('#attachPage').click();
  await page.evaluate(() => {
    window.resolvers.readPageContent([{ result: { text: 'Fresh page body', title: 'Fresh Page', url: 'https://example.com/p' } }]);
  });
  await page.locator('#attachPage[aria-pressed="true"]').waitFor();
  await page.evaluate(() => {
    window.resolvers.readPageSelection([{ result: { text: 'Stale selection', title: 'Old', url: 'https://example.com/s' } }]);
  });
  await page.waitForTimeout(50);
  assert.equal(await page.locator('#attachPage').getAttribute('aria-pressed'), 'true');
  assert.equal(await page.locator('#attachSelection').getAttribute('aria-pressed'), 'false');
  assert.match(await page.locator('#composerHint').innerText(), /Fresh Page/);

  // Trường hợp 2: attach chậm đang bay khi người dùng gửi tin (busy = true) không được bật lại chip sau đó
  await page.locator('#attachPage').click(); // gỡ chip
  await page.evaluate(() => {
    window.holdChat = null;
    window.sp.response = () => new Promise(resolve => { window.holdChat = resolve; });
  });
  await page.locator('#attachSelection').click();
  await page.fill('#chatInput', 'Send now');
  await page.locator('#sendBtn').click();
  await page.evaluate(() => {
    window.resolvers.readPageSelection([{ result: { text: 'Late selection', title: 'Late', url: 'https://example.com/l' } }]);
  });
  await page.waitForTimeout(50);
  assert.equal(await page.locator('#attachSelection').getAttribute('aria-pressed'), 'false');
  await page.evaluate(() => window.holdChat({ ok: true, reply: 'Done', provider: 'Claude Code', model: 'haiku', fallbackFrom: null }));
  await page.getByText('Done').waitFor();
  assert.equal(await page.locator('#attachSelection').getAttribute('aria-pressed'), 'false');
});
