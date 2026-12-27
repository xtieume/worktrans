const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const script = name => path.join(root, '.github/scripts', name);
const manifestVersion = JSON.parse(fs.readFileSync(path.join(root, 'manifest.json'), 'utf8')).version;

test('a release uses the manifest version only when it is newer than the latest tag', { skip: process.platform === 'win32' }, t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worktrans-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const git = (...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', ...args], { cwd: dir, encoding: 'utf8' });
  const commit = version => {
    fs.writeFileSync(path.join(dir, 'manifest.json'), JSON.stringify({ version }));
    git('add', '.');
    git('commit', '-q', '--allow-empty', '-m', version);
  };
  const run = () => {
    const { status, stdout, stderr } = spawnSync(script('release-version.sh'), { cwd: dir, encoding: 'utf8' });
    return { status, version: stdout.trim(), stderr };
  };
  const accepts = version => { commit(version); assert.deepEqual(run(), { status: 0, version, stderr: '' }); };
  const rejects = (version, message) => {
    commit(version);
    const result = run();
    assert.equal(result.status, 1, version);
    assert.equal(result.version, '');
    assert.match(result.stderr, message);
  };

  git('init', '-q');
  accepts('1.0.0'); // chưa có tag nào
  for (const tag of ['v1.0.8', 'v9-beta', 'other', 'v1.0.9']) git('tag', tag);

  // Chạy lại đúng commit đã phát hành: không lỗi, không phát hành lại.
  const rerun = run();
  assert.equal(rerun.status, 0);
  assert.equal(rerun.version, '');
  assert.match(rerun.stderr, /already in v1\.0\.9/);

  rejects('1.0.9', /::error file=manifest\.json::.*1\.0\.9.*to 1\.0\.10 or higher/); // commit khác, trùng số
  rejects('1.0.8', /to 1\.0\.10 or higher/);
  accepts('1.0.10');
  accepts('1.1.0');

  git('tag', 'v1.0.10');
  rejects('1.0.9', /to 1\.0\.11 or higher/);
  rejects('1.0.10', /to 1\.0\.11 or higher/);
  accepts('1.0.11');
  for (const bad of ['1.0', '1.0.x', '1.0.011', 'v1.0.11']) rejects(bad, /X\.Y\.Z/);

  // Lượt chạy cũ tới sau bản mới hơn: commit đã nằm trong bản đó.
  accepts('1.0.12');
  const older = git('rev-parse', 'HEAD').trim();
  accepts('1.0.13');
  git('tag', 'v1.0.13');
  git('checkout', '-q', older);
  assert.equal(run().status, 0);
  assert.equal(run().version, '');
});

test('the package holds only the extension files, the local account bridge and the license', { skip: process.platform === 'win32' }, t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'worktrans-'));
  t.after(() => fs.rmSync(dir, { recursive: true }));
  const zip = execFileSync(script('package.sh'), [dir], { encoding: 'utf8' }).trim();
  assert.equal(path.basename(zip), `worktrans-v${manifestVersion}.zip`);
  assert.deepEqual(execFileSync('unzip', ['-Z1', zip], { encoding: 'utf8' }).trim().split('\n').sort(), [
    'LICENSE',
    '_locales/en/messages.json', '_locales/ja/messages.json', '_locales/vi/messages.json',
    'api.js', 'background.js', 'content.css', 'content.js', 'dropdown.css',
    'fonts/OFL.txt',
    ...['400', '500', '600', '700'].flatMap(w => ['latin', 'vietnamese'].map(s => `fonts/be-vietnam-pro-${w}-${s}.woff2`)),
    'i18n.js',
    'icons/icon128.png', 'icons/icon16.png', 'icons/icon32.png', 'icons/icon48.png',
    ...['claude', 'codex', 'compat', 'cursor', 'gemini', 'google', 'openai', 'opencode-go', 'zai'].map(name => `icons/tools/${name}.svg`),
    'manifest.json', 'native/host.mjs', 'native/install.mjs', 'popup.css', 'popup.html', 'popup.js',
    'sidepanel.css', 'sidepanel.html', 'sidepanel.js', 'theme.css',
  ].sort());
  const manifest = JSON.parse(execFileSync('unzip', ['-p', zip, 'manifest.json'], { encoding: 'utf8' }));
  assert.equal(manifest.name, 'Worktrans');
  assert.equal(manifest.version, manifestVersion);
  assert.ok(manifest.permissions.includes('sidePanel'));
  assert.equal(manifest.side_panel?.default_path, 'sidepanel.html');

  // Người tải bản phát hành phải cài được cầu nối ngay từ thư mục đã giải nén.
  if (process.platform !== 'darwin') return;
  const [app, base, hosts] = ['app', 'base', 'hosts'].map(name => path.join(dir, name));
  execFileSync('unzip', ['-q', zip, '-d', app]);
  execFileSync(process.execPath, ['native/install.mjs', '--base', base, '--hosts', hosts], { cwd: app });
  const bridge = JSON.parse(fs.readFileSync(path.join(hosts, 'com.worktrans.cli.json'), 'utf8'));
  assert.ok(fs.existsSync(bridge.path));
  assert.equal(bridge.allowed_origins[0], 'chrome-extension://egfpkfldapecomjnkjjfjhklmdfgmlmn/'); // bản trên Chrome Web Store
  assert.equal(bridge.allowed_origins.length, 2);
  for (const origin of bridge.allowed_origins) assert.match(origin, /^chrome-extension:\/\/[a-p]{32}\/$/);
});

test('the extension suite, Windows bridge, and release steps delegate to profile gates', () => {
  const read = file => fs.readFileSync(path.join(root, file), 'utf8');
  const ci = read('.github/workflows/ci.yml');
  const release = read('.github/workflows/release.yml');
  const profile = JSON.parse(read('.harness/profile.json'));
  for (const [source, stages] of [[ci, ['test', 'windows']], [release, ['version', 'release-check', 'package']]]) {
    for (const stage of stages) {
      assert.ok(source.includes('gates.py ' + stage), 'missing workflow stage ' + stage);
      assert.ok(profile.gates[stage].length > 0, 'unconfigured stage ' + stage);
      for (const id of profile.gates[stage]) assert.ok(profile.checks[id], 'unknown check ' + id);
    }
    assert.doesNotMatch(source, /node --test|\.github\/scripts\/(package|release-version)\.sh/);
  }
  const files = fs.readdirSync(path.join(root, 'tests')).filter(f => /\.test\.(?:cjs|mjs|js)$/.test(f));
  for (const stage of ['test', 'release-check']) {
    const args = profile.gates[stage].flatMap(id => profile.checks[id].argv);
    for (const file of files) assert.ok(args.includes('tests/' + file), stage + ' omits ' + file);
  }
});
