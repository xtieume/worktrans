const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const script = name => path.join(root, '.github/scripts', name);
const nextVersion = (manifest, ...tags) =>
  execFileSync(script('next-version.sh'), [manifest], { input: tags.join('\n') + '\n', encoding: 'utf8' }).trim();

test('release version comes from the manifest or bumps the latest tag', () => {
  assert.equal(nextVersion('1.0.0'), '1.0.0');
  assert.equal(nextVersion('1.0.0', 'v1.0.0'), '1.0.1');
  assert.equal(nextVersion('1.0.0', 'v1.0.10', 'v1.0.9', 'v9-beta', 'other'), '1.0.11');
  assert.equal(nextVersion('1.10.0', 'v1.9.3'), '1.10.0');
  assert.equal(nextVersion('1.9.0', 'v1.10.2'), '1.10.3');
});

test('the package holds only the extension files and the license', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worktrans-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const zip = execFileSync(script('package.sh'), ['7.8.9', dir], { encoding: 'utf8' }).trim();
  assert.equal(path.basename(zip), 'worktrans-v7.8.9.zip');
  assert.deepEqual(execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n').sort(), [
    'LICENSE',
    '_locales/en/messages.json', '_locales/ja/messages.json', '_locales/vi/messages.json',
    'api.js', 'background.js', 'content.css', 'content.js', 'i18n.js',
    'icons/icon128.png', 'icons/icon16.png', 'icons/icon32.png', 'icons/icon48.png',
    'manifest.json', 'popup.css', 'popup.html', 'popup.js',
  ]);
  const manifest = JSON.parse(execFileSync('unzip', ['-p', zip, 'manifest.json'], { encoding: 'utf8' }));
  assert.equal(manifest.name, 'worktrans');
  assert.equal(manifest.version, '7.8.9');
});
