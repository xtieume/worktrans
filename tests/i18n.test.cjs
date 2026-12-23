const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const context = vm.createContext({});
vm.runInContext(read('i18n.js') + ';Object.assign(globalThis, { UI_STRINGS, UI_LANGS, UiError });', context);
const { UI_STRINGS, UI_LANGS, UiError, uiText, uiErrorParam, resolveUiLang } = context;
const SCRIPTS = ['api.js', 'background.js', 'content.js', 'popup.js', 'sidepanel.js'];

test('every string exists in all three languages with the same placeholders', () => {
  const placeholders = text => (text.match(/\{\w+\}/g) || []).sort().join();
  for (const [key, values] of Object.entries(UI_STRINGS)) {
    assert.equal(values.length, UI_LANGS.length, key);
    for (const value of values) {
      assert.ok(value.trim(), key);
      assert.equal(placeholders(value), placeholders(values[0]), key);
    }
    assert.doesNotMatch(values[0] + values[2], /[ăđơưạ-ỹ]/i, key);
  }
  const locales = UI_LANGS.map(lang => JSON.parse(read(`_locales/${lang}/messages.json`)));
  for (const messages of locales) {
    assert.deepEqual(Object.keys(messages), ['description']);
    assert.ok(messages.description.message.length <= 132); // giới hạn của Chrome
  }
});

test('the browser language decides by default and unknown languages fall back to English', () => {
  assert.equal(resolveUiLang('auto', 'ja'), 'ja');
  assert.equal(resolveUiLang(undefined, 'vi-VN'), 'vi');
  assert.equal(resolveUiLang('auto', 'en-GB'), 'en');
  assert.equal(resolveUiLang('auto', 'fr'), 'en');
  assert.equal(resolveUiLang('auto', undefined), 'en');
  assert.equal(resolveUiLang('ja', 'vi'), 'ja');
  assert.equal(resolveUiLang('xx', 'vi'), 'vi');
});

test('nested errors are shown in the chosen language', () => {
  const error = uiErrorParam(new UiError('errApi', { provider: 'X', status: 500, message: { key: 'errApiNoMessage' } }));
  assert.equal(uiText('summaryFailedWith', { error }, 'ja'), '要約できませんでした：X：HTTP 500：リクエストに失敗しました');
  assert.equal(uiText('summaryFailedWith', { error: uiErrorParam(undefined) }, 'vi'), 'Tóm tắt thất bại: Lỗi không xác định');
  assert.equal(uiText('summaryFailedWith', { error: uiErrorParam({ error: 'raw $& {x}' }) }, 'en'), 'Summary failed: raw $& {x}');
});

test('no interface text is written outside the string table', () => {
  // Câu nhắc cho model, câu mẫu và phép dò dấu tiếng Việt không phải chữ giao diện.
  const allowed = [/target === 'vi' && \/\[đ\]/, /prefer “kiểm tra”/, /' Write さん after a personal name/, /'In "meaning", say "tôi"/, /^const testSample = /, /^\s*\['(vi|ja|zh-CN|ko|fr|th)', '/];
  for (const name of SCRIPTS) {
    const found = read(name).split('\n').filter(line => {
      const code = line.replace(/(^|\s)\/\/.*$/, '');
      if (allowed.some(re => re.test(code))) return false;
      return /['"`>][^'"`]*[à-ỹđぁ-ヶ]/i.test(code) || // chữ Việt, Nhật
        /new Error\(['"`]|alert\(['"`]/.test(code) || // lỗi và hộp thoại viết thẳng
        /\.(textContent|innerText|title|placeholder|alt|ariaLabel)\s*=\s*['"`][^'"`]*\p{L}/u.test(code) ||
        /<[^>]*(title|placeholder|alt|aria-label)="[^"$]*\p{L}/u.test(code) ||
        /<(button|span|div)[^>]*>\s*\p{L}[^<]*<\//u.test(code);
    });
    assert.deepEqual(found, [], name);
  }
  const html = read('popup.html').replace(/<!--[\s\S]*?-->/g, '').replace(/<title>.*<\/title>/, '');
  const words = [...html.matchAll(/>([^<]*\p{L}[^<]*)</gu)].map(m => m[1].trim());
  assert.deepEqual(words, ['Worktrans', 'Tiếng Việt', 'English', '日本語', 'GitHub']);
  // Chỉ nhãn ba thứ tiếng của ô chọn ngôn ngữ giao diện được viết thẳng.
  const attributes = [...html.matchAll(/\s(?:title|placeholder|aria-label)="([^"]*)"/g)].map(m => m[1]);
  assert.deepEqual([...new Set(attributes)], ['Ngôn ngữ giao diện / Interface language / 表示言語']);

  const sideHtml = read('sidepanel.html').replace(/<!--[\s\S]*?-->/g, '').replace(/<title>.*<\/title>/, '');
  const sideWords = [...sideHtml.matchAll(/>([^<]*\p{L}[^<]*)</gu)].map(m => m[1].trim());
  assert.deepEqual(sideWords, ['Tiếng Việt', 'English', '日本語']);
  const sideAttrs = [...sideHtml.matchAll(/\s(?:title|placeholder|aria-label)="([^"]*)"/g)].map(m => m[1]);
  assert.deepEqual([...new Set(sideAttrs)], ['Ngôn ngữ giao diện / Interface language / 表示言語']);
});

test('every key used in the code exists in the table and every table entry is used', () => {
  const code = SCRIPTS.map(read).join('\n') + read('popup.html') + read('sidepanel.html') + read('i18n.js').replace(/const UI_STRINGS = \{[\s\S]*?\n\};/, '');
  const used = [
    ...code.matchAll(/(?:uiText\(|new UiError\(|key: |text: \[|title: \[|label: \[|alt: \[|placeholder: \[|show\w*Status\(\[)'(\w+)'/g),
    ...code.matchAll(/data-i18n="(\w+)"/g),
  ].map(m => m[1]);
  assert.deepEqual([...new Set(used)].filter(key => !Object.hasOwn(UI_STRINGS, key)), []);
  const composed = ['showOriginalTitle', 'translateTitle', 'sentList1', 'sentList2', 'sentList3'];
  assert.deepEqual(Object.keys(UI_STRINGS).filter(key => !composed.includes(key) && !code.includes(`'${key}'`) && !code.includes(`"${key}"`)), []);
});

test('extension UI runtime scripts never call native browser dialogs (alert/confirm/prompt)', () => {
  const uiScripts = ['content.js', 'popup.js', 'sidepanel.js'];
  const dialogCall = /(?:^|[^.\w$])(?:(?:window|globalThis|self)\s*\.\s*)?(?:alert|confirm|prompt)\s*\(/;
  for (const name of uiScripts) {
    // Bỏ comment khối và comment dòng trước khi kiểm tra lời gọi thật trong mã.
    const stripped = read(name)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/(^|\s)\/\/.*$/gm, '');
    const offenders = stripped.split('\n').filter(line => dialogCall.test(line));
    assert.deepEqual(offenders, [], `${name} must use Worktrans Toast/UI instead of alert/confirm/prompt`);
  }
});

test('every <select> across Popup, Side Panel, and Chatwork reuses shared .wt-select from dropdown.css', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.ok(manifest.content_scripts[0].css.includes('dropdown.css'), 'manifest content_scripts must load dropdown.css');
  assert.match(read('popup.html'), /href="dropdown\.css"/, 'popup.html must load dropdown.css');
  assert.match(read('sidepanel.html'), /href="dropdown\.css"/, 'sidepanel.html must load dropdown.css');
  for (const name of ['popup.html', 'sidepanel.html', 'content.js']) {
    const selects = [...read(name).matchAll(/<select\b([^>]*)>/g)];
    assert.ok(selects.length > 0, `${name} expected at least one <select>`);
    for (const [, attrs] of selects) {
      assert.match(attrs, /\bclass="[^"]*\bwt-select\b[^"]*"/, `${name}: <select${attrs}> must carry shared class wt-select`);
    }
  }
});
