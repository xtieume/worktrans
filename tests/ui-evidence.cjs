// Render shipped pages in Chrome. Stub extension APIs and provider replies, never user data.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require('playwright');

async function capture(page) {
  await page.evaluate(() => document.fonts.ready);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'horizontal overflow');
  return page.screenshot({ animations: 'disabled', caret: 'hide', fullPage: true });
}

async function main(dir) {
  assert.ok(dir, 'usage: node tests/ui-evidence.cjs OUTPUT_DIRECTORY');
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 540 }, colorScheme: 'light', locale: 'vi' });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route(/^https?:/, route => route.abort());
    await page.addInitScript(() => {
      const stored = { autoConsent: 'auto', engine: 'cli', cliProvider: 'claude', uiLang: 'vi', popupTheme: 'light' };
      const session = {};
      window.fixture = { session, sent: [], opened: [] };
      window.close = () => { fixture.closed = true; };
      window.chrome = {
        i18n: { getUILanguage: () => 'vi' },
        tabs: { query: async () => [{ id: 7, windowId: 42, title: 'Example', url: 'https://example.org/' }] },
        sidePanel: { open: async target => { fixture.opened.push(target); } },
        permissions: { contains: async () => true },
        storage: {
          onChanged: { addListener() {} },
          sync: { get: async defaults => ({ ...defaults, ...stored }), set: async patch => Object.assign(stored, patch) },
          session: {
            get: async () => ({ ...session }),
            set: async patch => Object.assign(session, patch),
            remove: async keys => { for (const key of [].concat(keys)) delete session[key]; },
          },
        },
        runtime: { sendMessage: async message => {
          fixture.sent.push(message);
          return { ok: true, reply: 'Xin chào! Tôi có thể giúp gì?', provider: 'Claude Code', model: 'haiku' };
        } },
      };
    });
    const url = name => pathToFileURL(path.resolve(__dirname, '..', name)).href;
    await page.goto(url('popup.html') + '#home');
    const open = page.getByRole('button', { name: 'Mở chat' });
    await open.waitFor();
    const popup = await capture(page);
    await open.click();
    await page.waitForFunction(() => fixture.closed);
    assert.deepEqual(await page.evaluate(() => fixture.opened), [{ windowId: 42 }]);

    await page.setViewportSize({ width: 360, height: 700 });
    await page.goto(url('sidepanel.html'));
    await page.locator('#engineName:not(:empty)').waitFor();
    await page.fill('#chatInput', 'Xin chào Worktrans');
    await page.press('#chatInput', 'Shift+Enter');
    await page.getByText('Xin chào! Tôi có thể giúp gì?').waitFor();
    const state = await page.evaluate(() => fixture);
    assert.equal(state.sent.length, 1);
    assert.equal(state.sent[0].context, null);
    assert.equal(state.session.sidePanelChat.length, 2);
    assert.equal(await page.locator('.sp-meta-model').innerText(), 'Claude Code · haiku');
    const panel = await capture(page);
    await page.click('#newChatBtn');
    await page.locator('#emptyState').waitFor();
    assert.equal(await page.evaluate(() => 'sidePanelChat' in fixture.session), false);
    assert.deepEqual(errors, []);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'popup.png'), popup);
    await fs.writeFile(path.join(dir, 'sidepanel.png'), panel);
  } finally {
    await browser.close();
  }
}
main(process.argv[2]).catch(error => { console.error(error); process.exitCode = 1; });
