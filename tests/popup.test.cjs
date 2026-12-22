const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

const url = pathToFileURL(path.resolve(__dirname, '../popup.html')).href;
let browser;
before(async () => { browser = await chromium.launch({ channel: 'chrome' }); });
after(() => browser?.close());

const ZAI = { engine: 'zai', zaiApiKey: 'test-key', zaiModel: 'glm-4.5-flash', zaiDefaultsVersion: 3 };
const CUSTOM = { engine: 'zai', zaiProvider: 'custom', customApiKey: 'test-key', customModel: 'm', customBaseUrl: 'https://proxy.example', zaiDefaultsVersion: 3 };

// Mở popup thật trong trình duyệt, chỉ giả lập API của chrome.
async function open(t, { stored = {}, response = { ok: true, translated: 'Chào buổi sáng.' }, granted = true, browserLang = 'en-US', failSave = false, colorScheme } = {}) {
  const page = await browser.newPage({ viewport: { width: 360, height: 600 }, colorScheme });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
  page.setDefaultTimeout(3000);
  await page.addInitScript(({ stored, response, granted, browserLang, failSave }) => {
    window.app = { stored, sent: [], requested: [], allowed: ['https://api.z.ai/*'] };
    window.chrome = {
      i18n: { getUILanguage: () => browserLang },
      permissions: {
        request: async ({ origins }) => { app.requested.push(...origins); if (granted) app.allowed.push(...origins); return granted; },
        contains: async ({ origins }) => origins.every(o => app.allowed.includes(o)),
      },
      storage: { sync: {
        get: async defaults => ({ ...defaults, ...app.stored }),
        set: async patch => { if (failSave) throw new Error('QUOTA_BYTES'); Object.assign(app.stored, patch); },
        remove: async keys => keys.forEach(key => delete app.stored[key]),
      } },
      runtime: { sendMessage: msg => { app.sent.push(msg); return response === 'wait' ? new Promise(resolve => { app.release = resolve; }) : Promise.resolve(response); } },
    };
  }, { stored, response, granted, browserLang, failSave });
  await page.goto(url);
  await page.locator('[name="uiLang"]:checked').waitFor({ state: 'attached' });
  return { page, app: () => page.evaluate(() => ({ ...app })) };
}
const text = (page, id) => page.locator('#' + id).innerText();

test('the test button saves unsaved fields and shows the returned translation', async t => {
  const { page, app } = await open(t, { stored: CUSTOM });
  await page.fill('#apiKey', 'new-key');
  await page.fill('#baseUrl', 'https://proxy.example/v1/messages');
  await page.click('#testTranslate');
  await page.getByText('Chào buổi sáng').waitFor();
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
  assert.equal(await page.inputValue('#engine'), 'compat');
  assert.equal(await page.inputValue('#baseUrl'), 'https://proxy.example/v4');
  assert.equal(await page.inputValue('#model'), 'custom-model');
  assert.equal(await page.inputValue('#apiKey'), 'test-key');
  await page.selectOption('#engine', 'zai');
  await page.getByText('Not ready yet').waitFor();
  assert.equal(await page.inputValue('#apiKey'), '');
  assert.equal((await app()).stored.zaiApiKey, '');
});

test('switching provider shows its own key, and a new address drops the old key', async t => {
  const { page, app } = await open(t, { stored: { ...ZAI, claudeApiKey: 'claude-key', ...Object.fromEntries(Object.entries(CUSTOM).filter(([k]) => k.startsWith('custom'))) } });
  await page.selectOption('#zaiProvider', 'anthropic');
  await page.getByText('Press “Test translation” to allow access to api.anthropic.com.').waitFor();
  assert.equal(await page.inputValue('#apiKey'), 'claude-key');
  assert.equal(await page.inputValue('#model'), 'claude-haiku-5-5');
  assert.equal(await page.isVisible('#baseUrl'), false);
  await page.selectOption('#zaiProvider', 'custom');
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
  await page.getByRole('radio', { name: '日本語' }).click();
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
  await page.getByText('Translating a sample').waitFor();
  const ids = ['engine', 'zaiProvider', 'apiKey', 'baseUrl', 'model', 'testTranslate', 'loadModels'];
  for (const id of ids) assert.equal(await page.isDisabled('#' + id), true, id);
  await page.evaluate(() => app.release({ ok: true, translated: 'Xin chào' }));
  await page.getByText('Xin chào').waitFor();
  for (const id of ids) assert.equal(await page.isDisabled('#' + id), false, id);
});

test('the interface language is separate, applies at once and is remembered', async t => {
  const { page, app } = await open(t, { browserLang: 'ja', stored: { targetLang: 'en', geminiApiKey: 'keep' } });
  assert.equal(await page.isChecked('[name="uiLang"][value="auto"]'), true);
  assert.equal(await text(page, 'readTitle'), 'メッセージを読む');
  await page.getByRole('radio', { name: 'Tiếng Việt' }).click();
  assert.equal(await text(page, 'readTitle'), 'Đọc tin nhắn');
  await page.getByText('Đã lưu').waitFor();
  assert.equal(await page.getAttribute('html', 'lang'), 'vi');
  assert.match(await page.locator('.ui-lang legend').innerText(), /Ngôn ngữ giao diện \/ Interface language \/ 表示言語/);
  const { stored } = await app();
  assert.deepEqual([stored.uiLang, stored.targetLang, stored.geminiApiKey], ['vi', 'en', 'keep']);
  await page.locator('[name="uiLang"][value="vi"]').press('ArrowRight');
  assert.equal((await app()).stored.uiLang, 'en');
});

test('hints name the engine that really receives messages', async t => {
  const { page } = await open(t);
  assert.match(await text(page, 'autoHint'), /sent to Google Translate/);
  assert.deepEqual(await page.locator('#capabilities li').allInnerTexts(), ['No summaries', 'No conversation context']);
  await page.selectOption('#engine', 'gemini');
  await page.getByText('Messages are translated with Google Translate').waitFor();
  assert.match(await text(page, 'autoHint'), /sent to Google Translate/);
  await page.fill('#apiKey', 'k');
  await page.locator('#apiKey').blur();
  await page.getByText('sent to Gemini').first().waitFor();
  assert.deepEqual(await page.locator('#capabilities li').allInnerTexts(), ['Summaries', 'Uses conversation context']);
  await page.uncheck('#autoTranslate');
  await page.getByText('only when you press Translate').waitFor();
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
  const { page } = await open(t, { stored: { zaiDefaultsVersion: 3 }, failSave: true });
  await page.selectOption('#targetLang', 'ja');
  await page.getByText('Could not save: QUOTA_BYTES').waitFor();
});

test('the key is hidden until asked for', async t => {
  const { page } = await open(t, { stored: ZAI });
  assert.equal(await page.getAttribute('#apiKey', 'type'), 'password');
  await page.getByRole('button', { name: 'Show API key' }).click();
  assert.equal(await page.getAttribute('#apiKey', 'type'), 'text');
  await page.selectOption('#engine', 'compat');
  assert.equal(await page.getAttribute('#apiKey', 'type'), 'password');
});

test('every control has a name and nothing overflows in any language or theme', async t => {
  for (const colorScheme of ['light', 'dark']) {
    const { page } = await open(t, { colorScheme });
    for (const lang of ['auto', 'vi', 'en', 'ja']) {
      await page.locator(`[name="uiLang"][value="${lang}"]`).check({ force: true });
      for (const engine of ['google', 'gemini', 'openai', 'zai', 'compat']) {
        await page.selectOption('#engine', engine);
        const problems = await page.evaluate(() => {
          const bad = document.documentElement.scrollWidth > innerWidth ? ['page'] : [];
          for (const el of document.querySelectorAll('button, .segments span, li, p, label, h2')) if (el.offsetParent && el.scrollWidth > el.clientWidth + 1) bad.push(el.id || el.textContent);
          for (const el of document.querySelectorAll('input, select')) if (el.offsetParent && ![...el.labels].some(l => l.textContent.trim())) bad.push(el.id);
          // Tương phản chữ tối thiểu 4.5:1
          const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const rgb = s => s.match(/[\d.]+/g).map(Number);
          for (const el of document.querySelectorAll('h1, h2, legend, label, p, a, button, select, input:not([type="checkbox"], [type="radio"]), li, .segments span')) {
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
