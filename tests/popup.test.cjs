const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadPopup({ response = { ok: true, translated: 'Chào buổi sáng.' }, granted = true, config = {} } = {}) {
  const elements = new Map();
  const stored = { engine: 'zai', zaiApiKey: 'test-key', zaiModel: 'glm-4.5-flash', ...config };
  const sent = [], requested = [];
  function element() {
    return { value: '', textContent: '', style: {}, dataset: {}, disabled: false, children: [], listeners: {},
      appendChild(child) { this.children.push(child); },
      replaceChildren(...children) { this.children = children; },
      addEventListener(name, callback) { this.listeners[name] = callback; },
    };
  }
  const context = vm.createContext({ URL, console,
    document: {
      getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
      createElement: element,
      querySelectorAll: () => ['zaiFields', 'openaiFields', 'geminiFields'].map(id => context.document.getElementById(id)),
    },
    chrome: {
      permissions: { request: async opts => { requested.push(opts); return granted; } },
      storage: { sync: { get: (defaults, cb) => cb({ ...defaults, ...stored }), set: async cfg => Object.assign(stored, cfg) } },
      runtime: { sendMessage: async msg => { sent.push(msg); return response; } },
    },
  });
  const root = path.resolve(__dirname, '..');
  if (fs.existsSync(path.join(root, 'api.js'))) vm.runInContext(fs.readFileSync(path.join(root, 'api.js'), 'utf8'), context);
  vm.runInContext(fs.readFileSync(path.join(root, 'popup.js'), 'utf8'), context);
  return { elements, stored, sent, requested, click: id => elements.get(id)?.listeners.click?.() };
}

test('test button saves unsaved fields and shows the returned translation', async () => {
  const app = loadPopup();
  app.elements.get('zaiApiKey').value = 'new-key';
  if (app.elements.has('zaiBaseUrl')) app.elements.get('zaiBaseUrl').value = 'https://proxy.example/v4/';
  await app.click('zaiTest');
  assert.equal(app.sent.length, 1);
  assert.equal(app.sent[0].config.zaiApiKey, 'new-key');
  assert.equal(app.sent[0].config.zaiBaseUrl, 'https://proxy.example/v4');
  assert.equal(app.stored.zaiBaseUrl, 'https://proxy.example/v4');
  assert.match(app.elements.get('zaiStatus').textContent, /Chào buổi sáng/);
  assert.equal(app.elements.get('zaiTest').disabled, false);
});

test('model discovery populates all results without replacing a manual model', async () => {
  const app = loadPopup({ config: { zaiDefaultsVersion: 2 }, response: { ok: true, models: ['glm-4.5', 'glm-5.3'] } });
  await app.click('zaiLoadModels');
  assert.equal(app.sent.length, 1);
  assert.deepEqual(app.elements.get('zaiModels').children.slice(1).map(o => o.value), ['glm-4.5', 'glm-5.3']);
  assert.equal(app.elements.get('zaiModel').value, 'glm-4.5-flash');
  app.elements.get('zaiModels').value = 'glm-5.3';
  await app.elements.get('zaiModels').listeners.change();
  assert.equal(app.stored.zaiModel, 'glm-5.3');
});

test('opening popup upgrades old Z.AI settings and preserves the saved key', () => {
  const app = loadPopup({ config: { zaiBaseUrl: 'https://api.z.ai/api/paas/v4' } });
  assert.equal(app.elements.get('zaiBaseUrl').value, 'https://api.z.ai/api/anthropic');
  assert.equal(app.elements.get('zaiModel').value, 'glm-4.5-air');
  assert.equal(app.stored.zaiBaseUrl, 'https://api.z.ai/api/anthropic');
  assert.equal(app.stored.zaiModel, 'glm-4.5-air');
  assert.equal(app.stored.zaiApiKey, 'test-key');
});

test('opening popup preserves a custom Z.AI URL and model', () => {
  const app = loadPopup({ config: { zaiBaseUrl: 'https://proxy.example/v4', zaiModel: 'custom-model' } });
  assert.equal(app.elements.get('zaiBaseUrl').value, 'https://proxy.example/v4');
  assert.equal(app.elements.get('zaiModel').value, 'custom-model');
});

test('opening popup after migration preserves later manual selections', () => {
  const app = loadPopup({ config: { zaiDefaultsVersion: 2, zaiBaseUrl: 'https://api.z.ai/api/paas/v4', zaiModel: 'glm-5.3' } });
  assert.equal(app.elements.get('zaiBaseUrl').value, 'https://api.z.ai/api/paas/v4');
  assert.equal(app.elements.get('zaiModel').value, 'glm-5.3');
});

test('denying access to a custom URL prevents sending its API key', async () => {
  const app = loadPopup({ granted: false });
  await app.click('zaiTest');
  assert.equal(app.sent.length, 0);
  assert.match(app.elements.get('zaiStatus').textContent, /quyền/);
});

test('API test errors are visible and buttons become usable again', async () => {
  const app = loadPopup({ response: { ok: false, error: 'HTTP 429 (1113): Insufficient balance' } });
  await app.click('zaiTest');
  assert.match(app.elements.get('zaiStatus').textContent, /1113/);
  assert.equal(app.elements.get('zaiTest').disabled, false);
  assert.equal(app.elements.get('zaiLoadModels').disabled, false);
});

test('missing key is shown before any permission or network request', async () => {
  const app = loadPopup();
  app.elements.get('zaiApiKey').value = '';
  await app.click('zaiTest');
  assert.equal(app.requested.length, 0);
  assert.equal(app.sent.length, 0);
  assert.match(app.elements.get('zaiStatus').textContent, /API key/);
});

test('URL and model cannot be changed while a request is in flight', async () => {
  let release;
  const app = loadPopup({ response: new Promise(resolve => { release = resolve; }) });
  const action = app.click('zaiTest');
  for (const id of ['zaiApiKey', 'zaiBaseUrl', 'zaiModel', 'zaiModels']) {
    assert.equal(app.elements.get(id).disabled, true);
  }
  release({ ok: true, translated: 'Chào buổi sáng.' });
  await action;
  for (const id of ['zaiApiKey', 'zaiBaseUrl', 'zaiModel']) assert.equal(app.elements.get(id).disabled, false);
});
