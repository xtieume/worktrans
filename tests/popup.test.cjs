const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(path.resolve(__dirname, '../popup.html')).href;
let browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome', headless: true }); });
after(() => browser?.close());

const ZAI = { engine: 'zai', zaiApiKey: 'test-key', zaiModel: 'glm-4.5-flash', zaiDefaultsVersion: 3 };
const CUSTOM = { engine: 'zai', zaiProvider: 'custom', customApiKey: 'test-key', customModel: 'm', customBaseUrl: 'https://proxy.example', zaiDefaultsVersion: 3 };

// Mở popup thật trong trình duyệt, chỉ giả lập API của chrome.
async function open(t, { stored = {}, response = { ok: true, translated: 'Chào buổi sáng.' }, granted = true, browserLang = 'en-US', failSave = false, colorScheme, view = 'tools' } = {}) {
  const page = await browser.newPage({ viewport: { width: 390, height: 460 }, colorScheme });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(30000); // máy CI chậm lúc Chrome vừa khởi động
  await page.addInitScript(({ stored, response, granted, browserLang, failSave }) => {
    window.app = { stored, sent: [], requested: [], allowed: ['https://api.z.ai/*'] };
    window.chrome = {
      i18n: { getUILanguage: () => browserLang },
      permissions: {
        request: async ({ origins }) => { app.requested.push(...origins); if (granted) app.allowed.push(...origins); return granted; },
        contains: async ({ origins }) => origins.every(o => app.allowed.includes(o)),
      },
      storage: { sync: {
        get: async defaults => ({ ...defaults, autoConsent: 'auto', ...app.stored }),
        set: async patch => { if (failSave) throw new Error('QUOTA_BYTES'); Object.assign(app.stored, patch); },
        remove: async keys => keys.forEach(key => delete app.stored[key]),
      } },
      runtime: { sendMessage: msg => { app.sent.push(msg); return response === 'wait' ? new Promise(resolve => { app.release = resolve; }) : Promise.resolve(response); } },
    };
  }, { stored, response, granted, browserLang, failSave });
  await page.goto(`${url}#${view}`);
  await page.locator('#sentLead:not(:empty)').waitFor({ state: 'attached' });
  return { page, app: () => page.evaluate(() => ({ ...app })) };
}
const go = (page, view) => page.evaluate(name => showView(name), view);
async function chooseEngine(page, value) {
  await go(page, 'tools');
  await page.locator(`[name="tool"][value="${value}"]`).check();
}

const text = (page, id) => page.locator('#' + id).innerText();

test('a missing background is asked once more, then explained in the interface language', async t => {
  const { page } = await open(t, { stored: { ...CUSTOM, uiLang: 'vi' } });
  const run = failures => page.evaluate(async failures => {
    let calls = 0;
    chrome.runtime.sendMessage = async () => {
      if (++calls <= failures) throw new Error('Could not establish connection. Receiving end does not exist.');
      return { ok: true, translated: 'Chào buổi sáng' };
    };
    await runApiAction('api-test');
    return { calls, status: document.getElementById('apiStatus').textContent };
  }, failures);
  const recovered = await run(1);
  assert.equal(recovered.calls, 2);
  assert.match(recovered.status, /Chào buổi sáng/);
  assert.deepEqual(await run(9), { calls: 2, status: 'Không nhận được phản hồi. Hãy tải lại extension rồi thử lại.' });
});

test('the test button saves unsaved fields and shows the returned translation', async t => {
  const { page, app } = await open(t, { stored: CUSTOM });
  await page.fill('#apiKey', 'new-key');
  await page.fill('#baseUrl', 'https://proxy.example/v1/messages');
  await page.click('#testTranslate');
  await page.locator('#toolsView').getByText('Chào buổi sáng').waitFor();
  const { sent, stored, requested } = await app();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].type, 'api-test');
  assert.equal(sent[0].config.customApiKey, 'new-key');
  assert.equal(stored.customApiKey, 'new-key');
  assert.equal(stored.customBaseUrl, 'https://proxy.example/v1');
  assert.deepEqual(requested, ['https://proxy.example/*']);
  assert.equal(await page.isEnabled('#testTranslate'), true);
});

test('model discovery keeps a typed model until one is chosen', async t => {
  const { page, app } = await open(t, { stored: ZAI, response: { ok: true, models: ['glm-4.5', 'glm-5.3'] } });
  assert.equal(await page.isVisible('#modelList'), false);
  await page.click('#loadModels');
  await page.locator('#modelList').waitFor();
  assert.deepEqual(await page.locator('#modelList option').evaluateAll(all => all.slice(1).map(o => o.value)), ['glm-4.5', 'glm-5.3']);
  assert.equal(await page.inputValue('#model'), 'glm-4.5-flash');
  await page.selectOption('#modelList', 'glm-5.3');
  await page.getByText('Model selected').waitFor();
  assert.equal(await page.inputValue('#model'), 'glm-5.3');
  assert.equal((await app()).stored.zaiModel, 'glm-5.3');
});

test('models can be listed before a model name is known', async t => {
  const { page, app } = await open(t, { stored: { ...CUSTOM, customModel: '' }, response: { ok: true, models: ['a'] } });
  await page.click('#testTranslate');
  await page.getByText('Enter a model name').waitFor();
  await page.click('#loadModels');
  await page.locator('#modelList').waitFor();
  assert.equal('customModel' in (await app()).stored, false);
});

test('opening the popup upgrades old Z.AI settings and keeps the saved key', async t => {
  const { page, app } = await open(t, { stored: { engine: 'zai', zaiApiKey: 'test-key', zaiModel: 'glm-4.5-flash', zaiBaseUrl: 'https://api.z.ai/api/paas/v4' } });
  assert.equal(await page.inputValue('#model'), 'glm-4.5-air');
  assert.equal(await page.inputValue('#apiKey'), 'test-key');
  assert.equal((await app()).stored.zaiBaseUrl, 'https://api.z.ai/api/anthropic');
});

test('opening the popup shows an old custom address under the matching engine', async t => {
  const { page, app } = await open(t, { stored: { engine: 'zai', zaiApiKey: 'test-key', zaiBaseUrl: 'https://proxy.example/v4', zaiModel: 'custom-model', zaiDefaultsVersion: 2 } });
  assert.equal(await page.inputValue('[name="tool"]:checked'), 'compat');
  assert.equal(await page.inputValue('#baseUrl'), 'https://proxy.example/v4');
  assert.equal(await page.inputValue('#model'), 'custom-model');
  assert.equal(await page.inputValue('#apiKey'), 'test-key');
  await chooseEngine(page, 'zai');
  await page.locator('#toolsView').getByText('Not ready yet').waitFor();
  assert.equal(await page.inputValue('#apiKey'), '');
  assert.equal((await app()).stored.zaiApiKey, '');
});

test('switching provider shows its own key, and a new address drops the old key', async t => {
  const { page, app } = await open(t, { stored: { ...ZAI, claudeApiKey: 'claude-key', ...Object.fromEntries(Object.entries(CUSTOM).filter(([k]) => k.startsWith('custom'))) } });
  await page.locator('[name="zaiProvider"][value="anthropic"]').check();
  await page.locator('#toolsView').getByText('Press “Test translation” to allow access to api.anthropic.com.').waitFor();
  assert.equal(await page.inputValue('#apiKey'), 'claude-key');
  assert.equal(await page.inputValue('#model'), 'claude-haiku-5-5');
  assert.equal(await page.isVisible('#baseUrl'), false);
  await page.locator('[name="zaiProvider"][value="custom"]').check();
  await page.locator('#baseUrl').waitFor();
  await page.fill('#baseUrl', 'https://other.example/v1');
  await page.locator('#baseUrl').blur();
  await page.getByText('Enter the key for other.example').waitFor();
  assert.equal(await page.inputValue('#apiKey'), '');
  const { stored, sent } = await app();
  assert.deepEqual([stored.customApiKey, stored.zaiApiKey, stored.claudeApiKey, sent.length], ['', 'test-key', 'claude-key', 0]);
});

test('denying access to an address prevents sending its key', async t => {
  const { page, app } = await open(t, { stored: CUSTOM, granted: false });
  await page.click('#testTranslate');
  await page.getByText('Access to proxy.example was not allowed').waitFor();
  assert.equal(await page.getAttribute('#apiStatus', 'data-state'), 'error');
  assert.equal((await app()).sent.length, 0);
});

test('API errors are visible in the chosen language and buttons become usable again', async t => {
  const { page } = await open(t, { stored: ZAI, response: { ok: false, error: 'x', errorKey: 'errRateLimit', errorParams: { provider: 'Z.AI' } } });
  await page.click('#testTranslate');
  await page.getByText('Z.AI: too many requests').waitFor();
  assert.equal(await page.isEnabled('#testTranslate') && await page.isEnabled('#loadModels'), true);
  await go(page, 'home');
  await page.selectOption('#uiLang', 'ja');
  await go(page, 'tools');
  assert.match(await text(page, 'apiStatus'), /^Z\.AI：リクエストが多すぎます/);
});

test('a missing key is reported before any permission or network request', async t => {
  const { page, app } = await open(t, { stored: { ...ZAI, zaiApiKey: '' } });
  await page.click('#testTranslate');
  await page.getByText('Enter the API key for Z.AI.').waitFor();
  const { requested, sent } = await app();
  assert.deepEqual([requested, sent], [[], []]);
});

test('fields cannot be changed while a request is in flight', async t => {
  const { page } = await open(t, { stored: CUSTOM, response: 'wait' });
  await page.click('#testTranslate');
  await page.locator('#toolsView').getByText('Translating a sample').waitFor();
  const ids = ['apiKey', 'baseUrl', 'model', 'testTranslate', 'loadModels'];
  assert.equal(await page.locator('[name="tool"]:checked').isDisabled(), true);
  assert.equal(await page.locator('[name="zaiProvider"]:checked').isDisabled(), true);
  for (const id of ids) assert.equal(await page.isDisabled('#' + id), true, id);
  await page.evaluate(() => app.release({ ok: true, translated: 'Xin chào' }));
  await page.locator('#toolsView').getByText('Xin chào').waitFor();
  for (const id of ids) assert.equal(await page.isDisabled('#' + id), false, id);
});

test('the interface language is separate, applies at once and is remembered', async t => {
  const { page, app } = await open(t, { browserLang: 'ja', stored: { targetLang: 'en', geminiApiKey: 'keep' }, view: 'home' });
  assert.equal(await page.inputValue('#uiLang'), 'auto');
  assert.equal(await page.locator('#autoLabel').innerText(), '自動で翻訳');
  await page.getByRole('combobox', { name: 'Ngôn ngữ giao diện / Interface language / 表示言語' }).selectOption('vi');
  assert.equal(await page.locator('#autoLabel').innerText(), 'Tự động dịch');
  await page.getByText('Đã lưu').waitFor();
  assert.equal(await page.getAttribute('html', 'lang'), 'vi');
  const { stored } = await app();
  assert.deepEqual([stored.uiLang, stored.targetLang, stored.geminiApiKey], ['vi', 'en', 'keep']);
});

test('the popup always says what is sent automatically and to which engine', async t => {
  const { page, app } = await open(t, { view: 'home' });
  const sent = expected => page.waitForFunction(value => document.getElementById('sentTo').innerText.trim() === value, expected);
  await sent('Sent automatically to Google Translate: messages loaded in open rooms, your draft as you type.');
  assert.equal(await text(page, 'toolLine'), 'Machine translation');
  for (const id of ['showSummary', 'useContext']) {
    assert.deepEqual([await page.isDisabled('#' + id), await page.isChecked('#' + id)], [true, false], id);
  }
  await chooseEngine(page, 'gemini');
  await page.locator('#toolsView').getByText('Messages are translated with Google Translate').waitFor();
  assert.match(await page.locator('#sentLead').textContent(), /Google Translate/);
  await page.fill('#apiKey', 'k');
  await page.locator('#apiKey').blur();
  await go(page, 'home');
  await sent('Sent automatically to Gemini: messages loaded in open rooms, your draft as you type.');
  await page.check('#suggestReplies');
  await sent('Sent automatically to Gemini: messages loaded in open rooms, your draft as you type; other people’s messages on screen.');
  await page.uncheck('#suggestReplies');
  await page.selectOption('#replyLang', '');
  await sent('Sent automatically to Gemini: messages loaded in open rooms.');
  await page.uncheck('#autoTranslate');
  await sent('Nothing is sent automatically.');
  await page.selectOption('#replyLang', 'ja');
  await sent('Sent automatically to Gemini: your draft as you type.');
  // Hai ô này là cài đặt thật và chỉ dùng được với công cụ AI.
  assert.equal(await page.isChecked('#showSummary') && await page.isChecked('#useContext'), true);
  await page.uncheck('#showSummary');
  await page.uncheck('#useContext');
  const { stored } = await app();
  assert.deepEqual([stored.showSummary, stored.useContext], [false, false]);
});

test('the home test button shows the result in place, and opens the tool screen when it fails', async t => {
  for (const stored of [{ zaiDefaultsVersion: 3 }, { engine: 'gemini', geminiApiKey: 'k', zaiDefaultsVersion: 3 }]) {
    const { page, app } = await open(t, { stored, view: 'home' });
    await page.click('#testHome');
    await page.locator('#toolLine', { hasText: 'おはようございます。 → Chào buổi sáng.' }).waitFor();
    assert.deepEqual((await app()).sent.map(item => item.type), ['api-test']);
    assert.deepEqual((await app()).requested, []);
    await page.selectOption('#targetLang', 'en');
    await page.locator('#toolLine', { hasText: '→' }).waitFor({ state: 'detached' });
  }
  const { page } = await open(t, { stored: ZAI, response: { ok: false, error: 'x', errorKey: 'errRateLimit', errorParams: { provider: 'Z.AI' } }, view: 'home' });
  await page.click('#testHome');
  await page.locator('#toolsView').getByText('Z.AI: too many requests').waitFor();
  assert.equal(await page.isVisible('#homeView'), false);
});

test('clearing a model returns to the default instead of storing it', async t => {
  const { page, app } = await open(t, { stored: { engine: 'gemini', geminiApiKey: 'k', geminiModel: 'gemini-2.5-flash-lite' } });
  assert.match(await text(page, 'modelHint'), /use gemini-3\.5-flash-lite/);
  await page.fill('#model', '');
  await page.locator('#model').blur();
  await page.getByText('Saved').waitFor();
  assert.equal(await page.inputValue('#model'), 'gemini-3.5-flash-lite');
  assert.equal('geminiModel' in (await app()).stored, false);
});

test('a failed save is reported', async t => {
  const { page } = await open(t, { stored: { zaiDefaultsVersion: 3 }, failSave: true, view: 'home' });
  await page.selectOption('#targetLang', 'ja');
  await page.getByText('Could not save: QUOTA_BYTES').waitFor();
});

test('the key is hidden until asked for', async t => {
  const { page } = await open(t, { stored: ZAI });
  assert.equal(await page.getAttribute('#apiKey', 'type'), 'password');
  await page.getByRole('button', { name: 'Show API key' }).click();
  assert.equal(await page.getAttribute('#apiKey', 'type'), 'text');
  await chooseEngine(page, 'compat');
  assert.equal(await page.getAttribute('#apiKey', 'type'), 'password');
});

test('every control has a name and nothing overflows in any language or theme', async t => {
  for (const colorScheme of ['light', 'dark']) {
    const { page } = await open(t, { colorScheme });
    for (const lang of ['auto', 'vi', 'en', 'ja']) {
      await go(page, 'home');
      await page.selectOption('#uiLang', lang);
      for (const engine of ['home', 'google', 'gemini', 'openai', 'zai', 'compat', 'claude', 'codex', 'opencode-go']) {
        if (engine === 'home') await go(page, 'home');
        else await chooseEngine(page, engine);
        const problems = await page.evaluate(() => {
          const bad = document.documentElement.scrollWidth > innerWidth ? ['page'] : [];
          for (const el of document.querySelectorAll('h1, h2, button, strong, small, p, label, a, .tile span')) if (el.offsetParent && el.id !== 'toolLine' && el.scrollWidth > el.clientWidth + 1) bad.push(el.id || el.textContent);
          for (const el of document.querySelectorAll('input, select')) if (el.offsetParent && !el.ariaLabel && ![...el.labels].some(l => l.textContent.trim())) bad.push(el.id);
          // Lựa chọn dài nhất phải vừa ô, và mọi ô chọn cùng lề với ô nhập, chừa chỗ cho mũi tên.
          const pen = document.createElement('canvas').getContext('2d');
          for (const el of document.querySelectorAll('select, #model')) {
            if (!el.offsetParent) continue;
            const css = getComputedStyle(el);
            pen.font = css.font;
            if (el.tagName === 'SELECT' && !(css.appearance === 'base-select' && css.backgroundImage.includes('svg') && css.backgroundPosition === 'calc(100% - 12px) 50%' && parseFloat(css.paddingRight) >= 32)) bad.push(`${el.id} chevron`);
            const room = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
            const texts = el.id === 'uiLang' ? [el.selectedOptions[0].text] : el.tagName === 'SELECT' ? [...el.options].map(o => o.text) : [el.value];
            const width = Math.max(...texts.map(x => pen.measureText(x).width));
            if (width > room + 1) bad.push(`${el.id} cut ${Math.round(width)}/${room}`);
            if (el.offsetHeight < 34) bad.push(`${el.id} height ${el.offsetHeight}`);
          }
          for (const el of document.querySelectorAll('body *')) {
            if (el.offsetParent && !el.closest('svg') && el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 12) bad.push('small ' + el.tagName);
          }
          // Tương phản chữ tối thiểu 4.5:1
          const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const rgb = s => s.match(/[\d.]+/g).map(Number);
          for (const el of document.querySelectorAll('h1, h2, label, p, a, button, select, strong, small, #toolLine, input:not([type="checkbox"], [type="radio"])')) {
            if (!el.offsetParent) continue;
            let bg = el;
            while (bg && (rgb(getComputedStyle(bg).backgroundColor)[3] ?? 1) === 0) bg = bg.parentElement;
            const [a, b] = [rgb(getComputedStyle(el).color), rgb(getComputedStyle(bg || document.body).backgroundColor)].map(c => lum(c.slice(0, 3)));
            const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
            if (ratio < 4.5) bad.push(`${el.id || el.textContent.trim()} ${ratio.toFixed(2)}`);
          }
          return bad;
        });
        assert.deepEqual(problems, [], `${colorScheme} ${lang} ${engine}`);
      }
    }
  }
});

// Popup luôn 390×460. Màn chính không bao giờ phải cuộn; màn công cụ không cuộn với cấu hình đã đủ.
const LAYOUTS = {
  google: { zaiDefaultsVersion: 3 },
  gemini: { engine: 'gemini', geminiApiKey: 'k', zaiDefaultsVersion: 3 },
  openai: { engine: 'openai', openaiApiKey: 'k', zaiDefaultsVersion: 3 },
  'Claude Code': { engine: 'cli', cliProvider: 'claude', zaiDefaultsVersion: 3 },
  Cursor: { engine: 'cli', cliProvider: 'cursor', zaiDefaultsVersion: 3 },
  'missing key': { engine: 'zai', zaiDefaultsVersion: 3 },
  'everything automatic': { ...ZAI, suggestReplies: true },
  'every local account': { engine: 'cli', cliProvider: 'claude', cliFailover: true, cliFallbacks: ['codex', 'cursor'], suggestReplies: true, zaiDefaultsVersion: 3 },
};
for (const [name, stored] of Object.entries(LAYOUTS)) {
  test(`the popup keeps its size and fits without scrolling: ${name}`, async t => {
    for (const colorScheme of ['light', 'dark']) {
      for (const lang of ['vi', 'en', 'ja']) {
        const { page } = await open(t, { stored: { ...stored, uiLang: lang }, colorScheme, view: 'home', response: { ok: true, efforts: { haiku: ['low', 'high'] } } });
        const extra = view => page.evaluate(id => {
          const main = document.querySelector(`#${id} > main`);
          return [document.body.offsetWidth, document.body.offsetHeight, Math.max(0, main.scrollHeight - main.clientHeight)];
        }, view);
        assert.deepEqual(await extra('homeView'), [390, 460, 0], `home ${lang} ${colorScheme}`);
        if (stored.engine === 'zai' || stored.cliFailover) continue; // thêm hàng cài đặt nên được phép cuộn
        await go(page, 'tools');
        assert.deepEqual(await extra('toolsView'), [390, 460, 0], `tools ${lang} ${colorScheme}`);
      }
    }
  });
}

test('the Cursor warning shows only when messages can reach Cursor', async t => {
  const cli = { engine: 'cli', cliProvider: 'claude', zaiDefaultsVersion: 3 };
  for (const [stored, shown] of [
    [{ ...cli, cliProvider: 'cursor' }, true],
    [cli, false],
    [{ ...cli, cliFallbacks: ['cursor'] }, false],
    [{ ...cli, cliFailover: true, cliFallbacks: ['cursor'] }, true],
    [{ engine: 'google', cliProvider: 'cursor', zaiDefaultsVersion: 3 }, false],
  ]) {
    const { page } = await open(t, { stored });
    assert.equal(await page.locator('#cursorWarning').isVisible(), shown, JSON.stringify(stored));
    assert.equal(await page.locator('#cursorWarning').evaluate(el => el.hidden), !shown); // CSS thu khoảng cách dựa vào thuộc tính này
  }
});

test('a saved OpenAI model that is being retired is kept and explained', async t => {
  const { page, app } = await open(t, { stored: { engine: 'openai', openaiApiKey: 'k', openaiModel: 'gpt-4o-mini' } });
  assert.equal(await text(page, 'modelHint'), 'OpenAI retires this model on January 14, 2027. Switch to gpt-6-luna.');
  assert.equal(await page.inputValue('#model'), 'gpt-4o-mini');
  await page.fill('#model', '');
  await page.locator('#model').blur();
  await page.locator('#modelHint').waitFor({ state: 'hidden' });
  assert.equal(await page.inputValue('#model'), 'gpt-6-luna');
  assert.equal('openaiModel' in (await app()).stored, false);
});

test('text and controls keep WCAG AA contrast in both themes', async t => {
  for (const colorScheme of ['light', 'dark']) {
    const { page } = await open(t, { colorScheme });
    const low = await page.evaluate(() => {
      const probe = document.createElement('span');
      document.body.appendChild(probe);
      const luminance = name => {
        probe.style.color = `var(${name})`;
        const [r, g, b] = getComputedStyle(probe).color.match(/[\d.]+/g).map(x => Number(x) / 255)
          .map(v => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const pairs = [
        ['--text', '--bg', 4.5], ['--text', '--surface', 4.5], ['--text', '--raised', 4.5], ['--text', '--bubble', 4.5], ['--text', '--notice', 4.5],
        ['--muted', '--bg', 4.5], ['--muted', '--surface', 4.5], ['--muted', '--raised', 4.5], ['--on-bubble', '--bubble', 4.5],
        ['--accent', '--bg', 4.5], ['--accent', '--surface', 4.5], ['--on-accent', '--accent', 4.5],
        ['--error', '--bg', 4.5], ['--error', '--surface', 4.5], ['--error', '--error-bg', 4.5], ['--off', '--bg', 3], ['--off', '--surface', 3],
      ];
      return pairs.map(([a, b, min]) => {
        const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
        return { pair: `${a} on ${b}`, ratio: (light + 0.05) / (dark + 0.05), min };
      }).filter(x => x.ratio < x.min);
    });
    assert.deepEqual(low, [], colorScheme);
  }
});

test('language defaults follow the interface until the user picks one', async t => {
  const langs = page => page.evaluate(() => [document.getElementById('targetLang').value, document.getElementById('replyLang').value].join('/'));
  for (const [browserLang, expected] of [['en-US', 'en/ja'], ['vi', 'vi/ja'], ['ja', 'ja/vi']]) {
    const { page, app } = await open(t, { browserLang });
    assert.equal(await langs(page), expected);
    const { stored } = await app();
    assert.equal('targetLang' in stored || 'replyLang' in stored, false);
  }
  const { page, app } = await open(t, { browserLang: 'vi', view: 'home' });
  await page.selectOption('#uiLang', 'ja');
  await page.getByText('保存しました').waitFor();
  assert.equal(await langs(page), 'ja/vi');
  await page.selectOption('#targetLang', 'vi');
  await page.waitForFunction(() => document.getElementById('replyLang').value === 'ja');
  assert.equal((await app()).stored.targetLang, 'vi');
  // Người dùng cũ chưa từng chọn vẫn là Việt/Nhật.
  const old = await open(t, { browserLang: 'ja', stored: { zaiDefaultsVersion: 3 } });
  assert.equal(await langs(old.page), 'vi/ja');
});

test('OpenCode Go requests access to its origin and sends the entered Go key', async t => {
  const { page, app } = await open(t, { stored: { engine: 'opencode-go', cliProvider: 'claude' } });
  await page.locator('#apiKey').fill('go-fixture-key');
  await page.locator('#testTranslate').click();
  await page.locator('#toolsView').getByText('Chào buổi sáng.').waitFor();
  const state = await app();
  assert.deepEqual(state.requested, ['https://opencode.ai/*']);
  assert.equal(state.sent.at(-1).type, 'api-test');
  assert.equal(state.sent.at(-1).config.opencodeGoApiKey, 'go-fixture-key');
  assert.equal(await page.locator('#cliOptions').isHidden(), true);
  assert.equal(await page.locator('#baseUrlRow').isHidden(), true);
});

test('tool chooser supports keyboard, and fallbacks require separate opt-in', async t => {
  const { page, app } = await open(t);
  await go(page, 'home');
  await page.locator('#openTools').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('[name="tool"][value="google"]').evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => app.stored.engine === 'gemini');
  await page.locator('#backHome').click();
  assert.equal(await page.locator('#openTools').evaluate(el => el === document.activeElement), true);
  await chooseEngine(page, 'codex');
  await page.locator('#cliFailover').waitFor();
  assert.equal(await page.locator('#cliFailover').isChecked(), false);
  await page.locator('#cliFailover').check();
  await page.locator('#failoverTargets').waitFor();
  assert.equal(await page.locator('[name="fallback"]:checked').count(), 0);
  await page.locator('[name="fallback"][value="claude"]').check();
  assert.deepEqual((await app()).stored.cliFallbacks, ['claude']);
  assert.equal((await app()).stored.cliProvider, 'codex');
});

test('missing CLI displays a separate command and copies it without sending another request', async t => {
  const command = 'npm install -g @anthropic-ai/claude-code';
  const { page, app } = await open(t, {
    stored: {engine:'cli',cliProvider:'claude'},
    response: {ok:false,errorKey:'errCliMissing',errorParams:{provider:'Claude Code',install:command}},
  });
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: {writeText: async value => {window.copiedCommand = value;}},
  }));
  await page.locator('#copyInstall').click();
  await page.getByRole('button',{name:'Copied'}).waitFor();
  assert.equal(await page.locator('#installCode').innerText(), command);
  assert.equal(await page.evaluate(() => window.copiedCommand), command);
  assert.deepEqual((await app()).sent.map(item => item.type), ['cli-status', 'cli-efforts']);
});

test('theme follows the system until click or keyboard chooses a persistent override', async t => {
  const { page, app } = await open(t, { colorScheme: 'dark', stored: {uiLang:'vi'}, view: 'home' });
  const button = page.getByRole('button', { name: 'Chuyển sang giao diện sáng' });
  assert.equal(await button.getAttribute('data-dark'), 'true');
  await button.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Chuyển sang giao diện tối' }).waitFor();
  assert.equal((await app()).stored.popupTheme, 'light');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await page.getByRole('button', { name: 'Chuyển sang giao diện tối' }).click();
  assert.equal((await app()).stored.popupTheme, 'dark');
  const reopened = await open(t, { colorScheme: 'light', stored: (await app()).stored, view: 'home' });
  await reopened.page.getByRole('button', { name: 'Chuyển sang giao diện sáng' }).waitFor();
  assert.equal(await reopened.page.locator('html').getAttribute('data-theme'), 'dark');
});

test('reasoning offers only reported CLI levels and hides for unknown models', async t => {
  const { page, app } = await open(t, {
    stored: {engine:'cli',cliProvider:'codex',cliClaudeEffort:'high'},
    response: {ok:true,efforts:{'gpt-6-luna':['low','medium']}},
  });
  await page.locator('#effort').waitFor();
  assert.deepEqual(await page.locator('#effort option').evaluateAll(options => options.map(option => option.value)), ['', 'low', 'medium']);
  await page.selectOption('#effort', 'medium');
  assert.equal((await app()).stored.cliCodexEffort, 'medium');
  assert.equal((await app()).stored.cliClaudeEffort, 'high');
  await page.fill('#model', 'unknown-fixture-model');
  await page.locator('#model').press('Tab');
  await page.locator('#effort').waitFor({state:'hidden'});
});

test('Open chat button opens the side panel for the current window and reports errors cleanly', async t => {
  const { page } = await open(t, { stored: { uiLang: 'vi' }, view: 'home' });
  await page.evaluate(() => {
    window.panelOpened = [];
    window.closedPopup = false;
    window.close = () => { window.closedPopup = true; };
    window.chrome.tabs = { query: async () => [{ id: 7, windowId: 42 }] };
    window.chrome.sidePanel = { open: async opts => { window.panelOpened.push(opts); } };
  });
  await page.getByRole('button', { name: 'Mở chat' }).click();
  await page.waitForFunction(() => window.panelOpened.length === 1);
  assert.deepEqual(await page.evaluate(() => ({ opened: window.panelOpened, closed: window.closedPopup })), {
    opened: [{ windowId: 42 }],
    closed: true,
  });

  await page.evaluate(() => {
    window.chrome.sidePanel.open = async () => { throw new Error('blocked'); };
  });
  await page.getByRole('button', { name: 'Mở chat' }).click();
  await page.getByText('Không mở được khung chat: blocked').waitFor();
});

test('every tool has a local color logo and a one-line name, local accounts first, and the home row mirrors the choice', async t => {
  for (const lang of ['vi', 'en', 'ja']) {
    const { page } = await open(t, { stored: { uiLang: lang } });
    const tiles = await page.evaluate(() => [...document.querySelectorAll('#engine .tile')].map(tile => {
      const img = tile.querySelector('img');
      const label = tile.querySelector('span');
      return { value: tile.querySelector('input').value, src: img.getAttribute('src'), loaded: img.complete && img.naturalWidth > 0, height: tile.offsetHeight, fits: label.scrollWidth <= tile.clientWidth - 14 };
    }));
    assert.deepEqual(tiles.map(tile => tile.value), ['claude', 'codex', 'cursor', 'google', 'gemini', 'openai', 'zai', 'opencode-go', 'compat']);
    for (const tile of tiles) assert.deepEqual(tile, { value: tile.value, src: `icons/tools/${tile.value}.svg`, loaded: true, height: 52, fits: true }, lang);
    // Ba thẻ Tài khoản trên máy chia đều chiều ngang thành 3 cột
    const localWidths = await page.locator('#engine .tool-group:first-child .tiles .tile').evaluateAll(els => els.map(el => Math.round(el.getBoundingClientRect().width)));
    assert.equal(localWidths.length, 3);
    assert.ok(Math.max(...localWidths) - Math.min(...localWidths) <= 1 && localWidths[0] > 100, `${lang} local tile widths: ${localWidths}`);
    await chooseEngine(page, 'cursor');
    await go(page, 'home');
    await page.locator('#selectedToolIcon[src="icons/tools/cursor.svg"]').waitFor();
    assert.equal(await text(page, 'selectedTool'), 'Cursor');
  }
});

test('embedded settings keep both screens usable at side panel width and tell the panel which one is open', async t => {
  const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
  t.after(() => page.close());
  await page.addInitScript(() => {
    window.views = [];
    addEventListener('message', event => window.views.push(event.data.view));
    window.chrome = {
      i18n: { getUILanguage: () => 'vi' }, permissions: { contains: async () => true },
      storage: { sync: { get: async defaults => ({ ...defaults, autoConsent: 'auto', engine: 'cli' }), set: async () => {} } },
      runtime: { sendMessage: async () => ({ ok: true, efforts: { haiku: ['low'] } }) },
    };
  });
  await page.goto(`${url}?embedded=1#home`);
  await page.locator('#openTools').click();
  await page.locator('#effort').waitFor();
  assert.equal(await page.isVisible('#backHome'), false);
  const wide = () => page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => el.offsetParent && el.getBoundingClientRect().right > innerWidth + 1).map(el => el.id || el.className));
  assert.deepEqual(await wide(), []);
  await page.evaluate(() => { location.hash = '#home'; });
  await page.locator('#openTools').waitFor();
  assert.deepEqual(await wide(), []);
  assert.equal(await page.locator('#toolLine').evaluate(el => el.scrollWidth <= el.clientWidth), true, 'the tool line must not be cut off');
  assert.deepEqual(await page.evaluate(() => window.views), ['home', 'tools', 'home']);
});

test('dropdown menus are themed cards that stay inside the popup and work with keyboard, Esc and outside clicks', async t => {
  const { page, app } = await open(t, { stored: { uiLang: 'vi', targetLang: 'vi', engine: 'cli', cliProvider: 'claude' }, response: { ok: true, efforts: { haiku: ['low', 'medium', 'high', 'xhigh', 'max'] } }, view: 'home' });
  const isOpen = id => page.locator(`#${id}`).evaluate(el => el.matches(':open'));
  const outside = id => page.locator(`#${id}`).evaluate(el => [...el.options].filter(o => {
    const box = o.getBoundingClientRect();
    return box.left < 0 || box.top < 0 || box.right > innerWidth || box.bottom > innerHeight || !box.height;
  }).map(o => o.text));
  for (const id of ['uiLang', 'targetLang', 'replyLang']) {
    await page.locator(`#${id}`).click();
    assert.equal(await isOpen(id), true, id);
    assert.deepEqual(await outside(id), [], id);
    await page.keyboard.press('Escape');
    assert.equal(await isOpen(id), false, id);
  }
  await page.locator('#targetLang').click();
  await page.mouse.click(5, 455);
  assert.equal(await isOpen('targetLang'), false);

  await page.locator('#targetLang').focus();
  await page.keyboard.press('ArrowDown');
  assert.equal(await isOpen('targetLang'), true);
  const before = await page.inputValue('#targetLang');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  assert.equal(await isOpen('targetLang'), false);
  const after = await page.inputValue('#targetLang');
  assert.notEqual(after, before);
  assert.equal((await app()).stored.targetLang, after);

  await go(page, 'tools');
  await page.locator('#effort').click();
  assert.deepEqual(await outside('effort'), []);
});

test('renderEffort retries sleeping background and evicts failed cache so reasoning recovers', async t => {
  const { page } = await open(t, { stored: { engine: 'cli', cliProvider: 'claude', uiLang: 'vi' }, response: { ok: false, errorKey: 'errCliNoHost' } });
  // Lần đầu trả lỗi -> #effortRow vẫn ẩn và không cache chết null
  assert.equal(await page.locator('#effortRow').isHidden(), true);
  // Lần sau SW ngủ 1 nhịp rồi hồi phục (askBackground retry) -> #effort hiện lại bình thường
  const calls = await page.evaluate(async () => {
    let effortCalls = 0;
    chrome.runtime.sendMessage = async msg => {
      if (msg.type === 'cli-efforts') {
        effortCalls++;
        if (effortCalls === 1) throw new Error('Could not establish connection. Receiving end does not exist.');
        return { ok: true, efforts: { haiku: ['low', 'medium', 'high'] } };
      }
      return { ok: true };
    };
    await render();
    return effortCalls;
  });
  assert.equal(calls, 2);
  await page.locator('#effort').waitFor();
  assert.deepEqual(await page.locator('#effort option').evaluateAll(o => o.map(x => x.value)), ['', 'low', 'medium', 'high']);
});

test('popup gracefully migrates legacy opencode local account settings to Claude Code', async t => {
  const { page, app } = await open(t, { stored: { engine: 'cli', cliProvider: 'opencode', cliFailover: true, cliFallbacks: ['opencode', 'codex'] }, view: 'home' });
  assert.equal(await text(page, 'selectedTool'), 'Claude Code');
  assert.equal((await app()).stored.cliProvider, 'claude');
  assert.deepEqual((await app()).stored.cliFallbacks, ['codex']);
});


// ===== Xin đồng ý trước khi tự gửi =====
const visibleView = page => page.evaluate(() => ['homeView', 'toolsView', 'consentView'].find(id => !document.getElementById(id).hidden));

test('the popup asks first, sends nothing by itself, and gives both choices the same weight', async t => {
  const { page, app } = await open(t, { stored: { autoConsent: '', uiLang: 'en', suggestReplies: false }, view: 'home' });
  await page.locator('#consentView').waitFor();
  assert.equal(await visibleView(page), 'consentView');
  assert.equal(await page.locator('.consent-what').textContent(), 'messages loaded in open rooms, your draft as you type.');
  assert.equal(await page.locator('.consent-who').textContent(), 'Google Translate');
  assert.equal(await page.locator('.consent-why').textContent(), 'To translate them for you.');
  assert.equal(await page.locator('.consent-privacy').getAttribute('href'), 'https://github.com/xtieume/worktrans/blob/main/README.en.md#privacy');
  const look = id => page.locator(id).evaluate(el => {
    const css = getComputedStyle(el);
    return [el.offsetWidth, el.offsetHeight, css.color, css.backgroundColor, css.borderColor, css.fontWeight, css.fontSize];
  });
  assert.deepEqual(await look('#consentAuto'), await look('#consentManual'));
  // Đổi nơi nhận ngay từ câu hỏi, quay lại thì câu hỏi ghi đúng nơi nhận mới và vẫn chưa coi là đồng ý.
  await page.click('#consentEngine');
  await page.locator('[name="tool"][value="codex"]').check();
  await page.click('#backHome');
  assert.equal(await visibleView(page), 'consentView');
  await page.locator('.consent-who', { hasText: 'Codex' }).waitFor();
  assert.equal((await app()).stored.autoConsent, '');
  assert.equal((await app()).sent.some(msg => ['translate', 'suggest'].includes(msg.type)), false);
});

test('each answer in the popup is saved, keeps other settings, and can be changed later with the keyboard', async t => {
  const old = { autoConsent: '', uiLang: 'en', autoTranslate: false, suggestReplies: true, engine: 'gemini', geminiApiKey: 'k', targetLang: 'vi', replyLang: 'ja', zaiDefaultsVersion: 3, langDefaults: true };
  const { page, app } = await open(t, { stored: old, view: 'home' });
  await page.locator('#consentManual').focus();
  await page.keyboard.press('Enter');
  await page.locator('#homeView').waitFor();
  assert.deepEqual((await app()).stored, { ...old, autoConsent: 'manual' });
  assert.equal(await text(page, 'sentTo'), 'Nothing is sent automatically.');
  assert.deepEqual([await page.isChecked('#autoTranslate'), await page.isChecked('#suggestReplies')], [false, false]);

  await page.locator('#changeConsent').focus();
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('.consent-what').textContent(), 'messages loaded in open rooms, your draft as you type; other people’s messages on screen.');
  assert.equal(await page.locator('.consent-why').textContent(), 'To translate them and suggest replies.');
  await page.click('#consentClose'); // đóng lúc xem lại thì giữ lựa chọn cũ
  assert.equal(await visibleView(page), 'homeView');
  assert.equal((await app()).stored.autoConsent, 'manual');

  await page.click('#changeConsent');
  await page.keyboard.press('Enter');
  await page.locator('#homeView').waitFor();
  assert.deepEqual((await app()).stored, { ...old, autoConsent: 'auto', autoTranslate: true });
  assert.match(await text(page, 'sentTo'), /^Sent automatically to Gemini/);
  assert.equal(await page.isChecked('#suggestReplies'), true);
});

test('closing the question or turning on a switch is never consent by itself', async t => {
  const { page, app } = await open(t, { stored: { autoConsent: '', uiLang: 'en', engine: 'gemini', geminiApiKey: 'k' }, view: 'home' });
  await page.click('#consentClose');
  await page.locator('#homeView').waitFor();
  assert.equal((await app()).stored.autoConsent, 'manual');
  await page.locator('#suggestReplies').click();
  assert.equal(await visibleView(page), 'consentView');
  assert.equal('suggestReplies' in (await app()).stored, false);
  await page.locator('.consent-why', { hasText: 'suggest replies' }).waitFor();
  await page.click('#consentManual');
  await page.locator('#homeView').waitFor();
  assert.equal('suggestReplies' in (await app()).stored, false);
  await page.locator('#suggestReplies').click();
  await page.click('#consentAuto');
  await page.locator('#homeView').waitFor();
  const { stored } = await app();
  assert.deepEqual([stored.autoConsent, stored.autoTranslate, stored.suggestReplies], ['auto', true, true]);
});

test('a failed save of a changed answer keeps the question open', async t => {
  const { page } = await open(t, { stored: { autoConsent: 'auto', autoTranslate: false, zaiDefaultsVersion: 3, langDefaults: true, uiLang: 'en' }, failSave: true, view: 'home' });
  await page.click('#changeConsent');
  for (const id of ['#consentManual', '#consentAuto']) { // chọn lại "Bật" cũng có thể đổi cài đặt khác
    await page.click(id);
    await page.getByText('Could not save: QUOTA_BYTES').waitFor();
    await page.waitForTimeout(100);
    assert.equal(await visibleView(page), 'consentView');
  }
  await page.click('#consentClose');
  assert.equal(await visibleView(page), 'homeView');
});

test('a failed save keeps asking instead of assuming an answer', async t => {
  const { page } = await open(t, { stored: { autoConsent: '', zaiDefaultsVersion: 3, langDefaults: true, uiLang: 'en' }, failSave: true, view: 'home' });
  await page.click('#consentAuto');
  await page.getByText('Could not save: QUOTA_BYTES').waitFor();
  assert.equal(await visibleView(page), 'consentView');
});

test('the question and the local account steps fit in every language and theme, also inside the Side Panel', async t => {
  const id = 'egfpkfldapecomjnkjjfjhklmdfgmlmn';
  const setup = `node native/install.mjs --extension-id ${id}`;
  for (const colorScheme of ['light', 'dark']) {
    for (const lang of ['vi', 'en', 'ja']) {
      for (const width of [390, 320]) {
        const { page } = await open(t, {
          stored: { autoConsent: '', uiLang: lang, engine: 'cli', suggestReplies: true }, colorScheme, view: 'home',
          response: { ok: false, errorKey: 'errCliNoHost', errorParams: { provider: 'Claude Code', setup } },
        });
        if (width === 320) {
          await page.setViewportSize({ width, height: 560 });
          await page.evaluate(() => document.body.classList.add('embedded'));
        }
        const problems = () => page.evaluate(() => {
          const bad = document.documentElement.scrollWidth > innerWidth ? ['page'] : [];
          const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const rgb = s => s.match(/[\d.]+/g).map(Number);
          for (const el of document.querySelectorAll('#consentView :is(h1, dt, dd, p, a, button), #bridgeSteps :is(h2, li, a), #installCommand *')) {
            if (!el.offsetParent) continue;
            const name = el.id || el.className || el.textContent;
            if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') bad.push('cut ' + name);
            if (el.getBoundingClientRect().right > innerWidth) bad.push('outside ' + name);
            if (parseFloat(getComputedStyle(el).fontSize) < 12) bad.push('small ' + name);
            if (el.closest('.consent-choices, #consentClose, .consent-links') && el.offsetHeight < 34) bad.push('short ' + name);
            let bg = el;
            while (bg && (rgb(getComputedStyle(bg).backgroundColor)[3] ?? 1) === 0) bg = bg.parentElement;
            const [a, b] = [rgb(getComputedStyle(el).color), rgb(getComputedStyle(bg || document.body).backgroundColor)].map(c => lum(c.slice(0, 3)));
            if ((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) < 4.5) bad.push('contrast ' + name);
          }
          const main = document.querySelector('#consentView > main');
          if (main.scrollHeight > main.clientHeight) bad.push('scroll');
          return bad;
        });
        assert.deepEqual(await problems(), [], `consent ${lang} ${colorScheme} ${width}`);
        await go(page, 'tools');
        await page.locator('#bridgeSteps').waitFor();
        assert.equal(await page.locator('#installCode').innerText(), setup);
        assert.equal(await page.locator('#bridgeSteps a').getAttribute('href'), 'https://github.com/xtieume/worktrans/releases/latest');
        assert.deepEqual(await problems(), [], `bridge ${lang} ${colorScheme} ${width}`);
        await chooseEngine(page, 'google');
        assert.equal(await page.locator('#bridgeSteps').isVisible(), false);
      }
    }
  }
});
