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
  const page = await browser.newPage({ viewport: { width: 520, height: 600 }, colorScheme });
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
  await page.locator('#sentTo:not(:empty)').waitFor();
  return { page, app: () => page.evaluate(() => ({ ...app })) };
}
async function chooseEngine(page, value) {
  if (!await page.locator('#toolPicker').evaluate(node => node.open)) await page.locator('#toolPicker summary').click();
  await page.locator(`[name="tool"][value="${value}"]`).check();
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
  assert.equal(await page.inputValue('[name="tool"]:checked'), 'compat');
  assert.equal(await page.inputValue('#baseUrl'), 'https://proxy.example/v4');
  assert.equal(await page.inputValue('#model'), 'custom-model');
  assert.equal(await page.inputValue('#apiKey'), 'test-key');
  await chooseEngine(page, 'zai');
  await page.getByText('Not ready yet').waitFor();
  assert.equal(await page.inputValue('#apiKey'), '');
  assert.equal((await app()).stored.zaiApiKey, '');
});

test('switching provider shows its own key, and a new address drops the old key', async t => {
  const { page, app } = await open(t, { stored: { ...ZAI, claudeApiKey: 'claude-key', ...Object.fromEntries(Object.entries(CUSTOM).filter(([k]) => k.startsWith('custom'))) } });
  await page.locator('[name="zaiProvider"][value="anthropic"]').check();
  await page.getByText('Press “Test translation” to allow access to api.anthropic.com.').waitFor();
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
  await page.selectOption('#uiLang', 'ja');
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
  const ids = ['apiKey', 'baseUrl', 'model', 'testTranslate', 'loadModels'];
  assert.equal(await page.locator('[name="tool"]:checked').isDisabled(), true);
  assert.equal(await page.locator('[name="zaiProvider"]:checked').isDisabled(), true);
  for (const id of ids) assert.equal(await page.isDisabled('#' + id), true, id);
  await page.evaluate(() => app.release({ ok: true, translated: 'Xin chào' }));
  await page.getByText('Xin chào').waitFor();
  for (const id of ids) assert.equal(await page.isDisabled('#' + id), false, id);
});

test('the interface language is separate, applies at once and is remembered', async t => {
  const { page, app } = await open(t, { browserLang: 'ja', stored: { targetLang: 'en', geminiApiKey: 'keep' } });
  assert.equal(await page.inputValue('#uiLang'), 'auto');
  assert.equal(await page.locator('#toolLabel').innerText(), 'エンジン');
  await page.getByRole('combobox', { name: 'Ngôn ngữ giao diện / Interface language / 表示言語' }).selectOption('vi');
  assert.equal(await page.locator('#toolLabel').innerText(), 'Công cụ');
  await page.getByText('Đã lưu').waitFor();
  assert.equal(await page.getAttribute('html', 'lang'), 'vi');
  const { stored } = await app();
  assert.deepEqual([stored.uiLang, stored.targetLang, stored.geminiApiKey], ['vi', 'en', 'keep']);
});

test('the popup always says what is sent and to which engine', async t => {
  const { page } = await open(t);
  assert.equal(await text(page, 'sentTo'), 'Sent to Google Translate: every message shown, and your draft as you type.');
  assert.deepEqual(await page.locator('#capabilities li').allInnerTexts(), ['No summaries', 'No conversation context']);
  await chooseEngine(page, 'gemini');
  await page.getByText('Messages are translated with Google Translate').waitFor();
  assert.match(await text(page, 'sentTo'), /^Sent to Google Translate:/);
  await page.fill('#apiKey', 'k');
  await page.locator('#apiKey').blur();
  await page.getByText('Sent to Gemini: every message').waitFor();
  assert.deepEqual(await page.locator('#capabilities li').allInnerTexts(), ['Summaries', 'Uses conversation context']);
  await page.selectOption('#replyLang', '');
  await page.getByText('Your draft is not sent').waitFor();
  await page.uncheck('#autoTranslate');
  await page.getByText('Sent to Gemini: only messages you translate').waitFor();
  await page.selectOption('#replyLang', 'ja');
  await page.getByText('messages you translate or summarize, and your draft').waitFor();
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
  await chooseEngine(page, 'compat');
  assert.equal(await page.getAttribute('#apiKey', 'type'), 'password');
});

test('every control has a name and nothing overflows in any language or theme', async t => {
  for (const colorScheme of ['light', 'dark']) {
    const { page } = await open(t, { colorScheme });
    for (const lang of ['auto', 'vi', 'en', 'ja']) {
      await page.selectOption('#uiLang', lang);
      for (const engine of ['google', 'gemini', 'openai', 'zai', 'compat']) {
        await chooseEngine(page, engine);
        const problems = await page.evaluate(() => {
          const bad = document.documentElement.scrollWidth > innerWidth ? ['page'] : [];
          for (const el of document.querySelectorAll('h1, button, li, p, label, a')) if (el.offsetParent && el.scrollWidth > el.clientWidth + 1) bad.push(el.id || el.textContent);
          for (const el of document.querySelectorAll('input, select')) if (el.offsetParent && !el.ariaLabel && ![...el.labels].some(l => l.textContent.trim())) bad.push(el.id);
          // Lựa chọn dài nhất phải vừa ô, và mọi ô chọn cùng lề với ô nhập, chừa chỗ cho mũi tên.
          const pen = document.createElement('canvas').getContext('2d');
          for (const el of document.querySelectorAll('select, #model')) {
            if (!el.offsetParent) continue;
            const css = getComputedStyle(el);
            pen.font = css.font;
            const room = el.clientWidth - parseFloat(css.paddingLeft) - parseFloat(css.paddingRight);
            const texts = el.tagName === 'SELECT' ? [...el.options].map(o => o.text) : [el.value];
            const width = Math.max(...texts.map(x => pen.measureText(x).width));
            if (width > room + 1) bad.push(`${el.id} cut ${Math.round(width)}/${room}`);
            if (css.paddingLeft !== '8px') bad.push(`${el.id} left ${css.paddingLeft}`);
            if (el.tagName === 'SELECT' && (css.appearance !== 'none' || css.paddingRight !== '30px')) bad.push(`${el.id} arrow`);
            if (!el.closest('header') && el.offsetHeight !== 34) bad.push(`${el.id} height ${el.offsetHeight}`);
          }
          for (const el of document.querySelectorAll('body *')) {
            if (el.offsetParent && !el.closest('svg') && el.textContent.trim() && parseFloat(getComputedStyle(el).fontSize) < 12) bad.push('small ' + el.tagName);
          }
          // Tương phản chữ tối thiểu 4.5:1
          const lum = c => { const [r, g, b] = c.map(v => (v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
          const rgb = s => s.match(/[\d.]+/g).map(Number);
          for (const el of document.querySelectorAll('h1, label, p, a, button, select, input:not([type="checkbox"], [type="radio"]), li')) {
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

// Chrome giới hạn popup cao 600px. Quá mức này người dùng phải cuộn.
const HEIGHTS = {
  google: [580, { zaiDefaultsVersion: 3 }],
  gemini: [580, { engine: 'gemini', geminiApiKey: 'k', zaiDefaultsVersion: 3 }],
  openai: [580, { engine: 'openai', openaiApiKey: 'k', zaiDefaultsVersion: 3 }],
  zai: [580, ZAI],
  'missing key': [600, { engine: 'zai', zaiDefaultsVersion: 3 }],
  'old Gemini model without key': [600, { engine: 'gemini', geminiModel: 'gemini-2.5-flash-lite', zaiDefaultsVersion: 3 }],
  'old OpenAI model without key': [600, { engine: 'openai', openaiModel: 'gpt-4o-mini', zaiDefaultsVersion: 3 }],
  'custom host': [600, CUSTOM],
  'custom host with model list': [600, CUSTOM, 'models'],
  'custom host with error': [600, CUSTOM, 'error'],
  'OpenAI-compatible host': [600, { engine: 'compat', compatApiKey: 'k', compatModel: 'm', compatBaseUrl: 'https://proxy.example/v1', zaiDefaultsVersion: 3 }],
};
for (const [name, [limit, stored, action]] of Object.entries(HEIGHTS)) {
  test(`the popup fits without scrolling: ${name}`, async t => {
    const heights = {};
    for (const colorScheme of ['light', 'dark']) {
      for (const lang of ['vi', 'en', 'ja']) {
        const response = action === 'models' ? { ok: true, models: ['a', 'provider/some-very-long-model-name-2026-12-22-preview'] }
          : { ok: false, error: 'x', errorKey: 'errTimeout', errorParams: { provider: 'proxy.example', seconds: 60 } };
        const { page } = await open(t, { stored: { ...stored, uiLang: lang }, response, colorScheme });
        if (action) {
          await page.click(action === 'models' ? '#loadModels' : '#testTranslate');
          await page.locator(`#apiStatus[data-state="${action === 'models' ? 'success' : 'error'}"]`).waitFor();
        }
        heights[`${lang} ${colorScheme}`] = await page.evaluate(() => Math.ceil(document.body.getBoundingClientRect().height));
      }
    }
    t.diagnostic(`${name}: ${JSON.stringify(heights)}`);
    for (const [state, height] of Object.entries(heights)) assert.ok(height <= limit, `${state}: ${height}px > ${limit}px`);
  });
}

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
        ['--ink', '--surface', 4.5], ['--ink', '--field', 4.5], ['--ink', '--notice', 4.5],
        ['--muted', '--surface', 4.5], ['--muted', '--field', 4.5],
        ['--accent', '--surface', 4.5], ['--accent', '--field', 4.5], ['--on-accent', '--accent', 4.5],
        ['--error', '--surface', 4.5], ['--field-rule', '--surface', 3], ['--field-rule', '--field', 3],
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
  const { page, app } = await open(t, { browserLang: 'vi' });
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
  const { page, app } = await open(t, { stored: { engine: 'opencode-go', cliProvider: 'opencode' } });
  await page.locator('#apiKey').fill('go-fixture-key');
  await page.locator('#testTranslate').click();
  await page.getByText('Chào buổi sáng.').waitFor();
  const state = await app();
  assert.deepEqual(state.requested, ['https://opencode.ai/*']);
  assert.equal(state.sent.at(-1).type, 'api-test');
  assert.equal(state.sent.at(-1).config.opencodeGoApiKey, 'go-fixture-key');
  assert.equal(await page.locator('#cliOptions').isHidden(), true);
  assert.equal(await page.locator('#baseUrlRow').isHidden(), true);
});

test('tool chooser supports keyboard, and fallbacks require separate opt-in', async t => {
  const { page, app } = await open(t);
  await page.locator('#toolPicker summary').focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  assert.equal(await page.locator('[name="tool"][value="google"]').evaluate(el => el === document.activeElement), true);
  await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => app.stored.engine === 'gemini');
  await chooseEngine(page, 'codex');
  await page.locator('#cliFailover').waitFor();
  assert.equal(await page.locator('#cliFailover').isChecked(), false);
  await page.locator('#cliFailover').check();
  await page.locator('#failoverTargets').waitFor();
  assert.equal(await page.locator('[name="fallback"]:checked').count(), 0);
  await page.locator('[name="fallback"][value="opencode"]').check();
  assert.deepEqual((await app()).stored.cliFallbacks, ['opencode']);
  assert.equal((await app()).stored.cliProvider, 'codex');
});

test('missing CLI displays a separate command and copies it without sending another request', async t => {
  const command = 'curl -fsSL https://opencode.ai/v2/install | bash';
  const { page, app } = await open(t, {
    stored: {engine:'cli',cliProvider:'opencode'},
    response: {ok:false,errorKey:'errCliMissing',errorParams:{provider:'OpenCode Free',install:command}},
  });
  await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', {
    value: {writeText: async value => {window.copiedCommand = value;}},
  }));
  await page.locator('#copyInstall').click();
  await page.getByRole('button',{name:'Copied'}).waitFor();
  assert.equal(await page.locator('#installCode').innerText(), command);
  assert.equal(await page.evaluate(() => window.copiedCommand), command);
  assert.deepEqual((await app()).sent.map(item => item.type), ['cli-status']);
});

test('theme follows the system until click or keyboard chooses a persistent override', async t => {
  const { page, app } = await open(t, { colorScheme: 'dark', stored: {uiLang:'vi'} });
  const button = page.getByRole('button', { name: 'Chuyển sang giao diện sáng' });
  assert.equal(await button.getAttribute('data-dark'), 'true');
  await button.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Chuyển sang giao diện tối' }).waitFor();
  assert.equal((await app()).stored.popupTheme, 'light');
  assert.equal(await page.locator('html').getAttribute('data-theme'), 'light');
  await page.getByRole('button', { name: 'Chuyển sang giao diện tối' }).click();
  assert.equal((await app()).stored.popupTheme, 'dark');
  const reopened = await open(t, { colorScheme: 'light', stored: (await app()).stored });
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
  const { page } = await open(t, { stored: { uiLang: 'vi' } });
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

test('every provider has a multi-color brand SVG logo, sits in an elevated dropdown card, fits on one line, and updates the summary icon', async t => {
  for (const lang of ['vi', 'en', 'ja']) {
    const { page } = await open(t, { stored: { uiLang: lang } });
    await page.locator('#toolPicker summary').click();
    const check = await page.evaluate(() => {
      const items = [...document.querySelectorAll('#engine label')];
      const issues = [];
      for (const label of items) {
        const pill = label.querySelector('.choice-pill');
        const svg = pill?.querySelector('svg.tool-icon');
        if (!svg) issues.push('missing-icon:' + label.textContent.trim());
        else if (/currentColor/i.test(svg.outerHTML)) issues.push('monochrome:' + label.textContent.trim());
        if (pill && pill.scrollWidth > pill.clientWidth + 1) issues.push('overflow:' + label.textContent.trim());
        if (pill && pill.getBoundingClientRect().height > 34) issues.push('wrapped:' + label.textContent.trim());
      }
      const cardStyle = getComputedStyle(document.querySelector('#toolPicker #engine'));
      return {
        count: items.length,
        issues,
        summaryHasIcon: !!document.querySelector('#selectedToolIcon svg.tool-icon'),
        cardRadius: parseFloat(cardStyle.borderRadius),
        cardBorderWidth: parseFloat(cardStyle.borderTopWidth),
        cardShadow: cardStyle.boxShadow,
      };
    });
    assert.equal(check.count, 9, lang);
    assert.equal(check.summaryHasIcon, true, lang);
    assert.ok(check.cardRadius >= 8, `card rounded (${check.cardRadius})`);
    assert.ok(check.cardBorderWidth >= 1, 'card bordered');
    assert.notEqual(check.cardShadow, 'none', 'card elevated shadow');
    assert.deepEqual(check.issues, [], lang);
  }
});
