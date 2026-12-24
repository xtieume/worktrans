#!/usr/bin/env node
// Cài: node native/install.mjs          Gỡ: node native/install.mjs --uninstall
// Cấp sẵn quyền cho bản Worktrans trên Chrome Web Store và extension chứa script. Có thể chỉ định thêm một bản cài với --allow-folder.
// Bản có ID khác: node native/install.mjs --extension-id <ID 32 chữ a-p> (popup hiện sẵn lệnh này).
// ID đã cấp ở lần cài trước luôn được giữ lại. Muốn bỏ hết thì --uninstall rồi cài lại.
// Host được chép ra ngoài vì macOS/Windows có thể chặn Chrome chạy file trong Desktop/Documents.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const NAME = 'com.worktrans.cli';
export const STORE_ORIGIN = 'chrome-extension://egfpkfldapecomjnkjjfjhklmdfgmlmn/';
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';

// Chromium crx_file::id_util::GenerateIdForPath: trên Windows chuẩn hóa ổ đĩa thành chữ HOA,
// bỏ "\" thừa ở cuối (trừ root kiểu C:\) và băm SHA-256 trên byte UTF-16LE.
export function normalizeExtensionPath(folderPath, win = isWin) {
  if (!win) return folderPath;
  let normalized = String(folderPath).replace(/\//g, '\\');
  if (/^[a-z]:/.test(normalized)) normalized = normalized[0].toUpperCase() + normalized.slice(1);
  normalized = normalized.replace(/\\+$/, '');
  if (/^[A-Z]:$/.test(normalized)) normalized += '\\';
  return normalized;
}

export function originForPath(folderPath, win = isWin) {
  const normalized = normalizeExtensionPath(folderPath, win);
  const input = win ? Buffer.from(normalized, 'utf16le') : Buffer.from(normalized, 'utf8');
  const hex = createHash('sha256').update(input).digest('hex').slice(0, 32);
  const id = [...hex].map(c => String.fromCharCode(97 + parseInt(c, 16))).join('');
  return `chrome-extension://${id}/`;
}

export function formatWinLauncher(execPath, hostPath, allowedOrigins) {
  const esc = text => String(text).replaceAll('%', '%%');
  return `@echo off\r\n"${esc(execPath)}" "${esc(hostPath)}" "${esc(allowedOrigins.join(','))}" %*\r\n`;
}

// Lấy mọi giá trị của --extension-id, cả dạng "--extension-id=...", để không giá trị nào bị bỏ qua lặng lẽ.
export function extensionIdOrigins(args) {
  const ids = args.flatMap((arg, i) => arg === '--extension-id' ? [args[i + 1] ?? ''] : arg.startsWith('--extension-id=') ? [arg.slice(15)] : []);
  const bad = ids.find(id => !/^[a-p]{32}$/.test(id));
  if (bad !== undefined) throw new Error(`ID extension không hợp lệ: "${bad}". ID gồm đúng 32 chữ cái từ a đến p, xem ở chrome://extensions.`);
  return ids.map(id => `chrome-extension://${id}/`);
}

// Các ID đã cấp ở lần cài trước. Mục sai dạng (kể cả ký tự đại diện) không bao giờ được giữ, và luôn được báo ra.
function previousOrigins(registration) {
  let saved;
  try {
    saved = JSON.parse(readFileSync(registration, 'utf8')).allowed_origins;
  } catch (err) {
    if (err.code !== 'ENOENT') console.error(`Không đọc được danh sách ID đã cấp trong ${registration}. Hãy chạy lại lệnh cài cho từng extension đang dùng.`);
    return [];
  }
  const origins = Array.isArray(saved) ? saved : [];
  const valid = origins.filter(origin => typeof origin === 'string' && /^chrome-extension:\/\/[a-p]{32}\/$/.test(origin));
  if (valid.length < origins.length) console.error('Đã bỏ các mục không hợp lệ trong danh sách ID đã cấp.');
  return valid;
}

function main() {
  if (!isMac && !isWin) {
    console.error('Cầu nối tài khoản trên máy hiện hỗ trợ macOS và Windows.');
    process.exit(1);
  }

  const defaultBase = isWin
    ? path.join(process.env.LOCALAPPDATA || path.join(homedir(), 'AppData', 'Local'), 'worktrans-cli')
    : path.join(homedir(), 'Library/Application Support/worktrans-cli');
  const defaultHosts = isWin
    ? defaultBase
    : path.join(homedir(), 'Library/Application Support/Google/Chrome/NativeMessagingHosts');

  const base = path.resolve(option('--base') || defaultBase);
  const hosts = path.resolve(option('--hosts') || defaultHosts);
  const registration = path.join(hosts, `${NAME}.json`);
  const regKey = option('--reg-key') || `HKCU\\Software\\Google\\Chrome\\NativeMessagingHosts\\${NAME}`;

  if (process.argv.includes('--uninstall')) {
    if (isWin) {
      try { execFileSync('reg', ['delete', regKey, '/f'], { stdio: 'ignore' }); } catch { /* đã gỡ */ }
    }
    rmSync(registration, { force: true });
    rmSync(base, { recursive: true, force: true });
    console.log(`Đã gỡ:\n  ${registration}\n  ${base}${isWin ? `\n  ${regKey}` : ''}`);
    process.exit(0);
  }

  // Extension nạp từ thư mục: ID = 32 chữ số hex đầu của SHA-256 đường dẫn thật, viết bằng a-p.
  const folder = realpathSync(path.join(import.meta.dirname, '..'));
  const originFor = folderPath => originForPath(realpathSync(folderPath), isWin);
  const extraFolder = option('--allow-folder');
  let requested;
  try {
    requested = extensionIdOrigins(process.argv.slice(2));
  } catch (err) {
    console.error(err.message);
    process.exit(1);
  }
  // Đã chỉ rõ ID thì thư mục này chỉ là nơi giải nén, không cần cấp quyền cho nó.
  if (!requested.length) requested.push(originFor(folder));
  if (extraFolder) requested.push(originFor(extraFolder));
  const allowedOrigins = [...new Set([...previousOrigins(registration), STORE_ORIGIN, ...requested])];

  mkdirSync(base, { recursive: true, mode: 0o700 });
  mkdirSync(hosts, { recursive: true });
  const host = path.join(base, 'host.mjs');
  copyFileSync(path.join(import.meta.dirname, 'host.mjs'), host);

  let launcher;
  if (isWin) {
    launcher = path.join(base, 'host.cmd');
    writeFileSync(launcher, formatWinLauncher(process.execPath, host, allowedOrigins));
  } else {
    launcher = path.join(base, 'host.sh');
    const quote = text => `'${text.replaceAll("'", `'\\''`)}'`;
    writeFileSync(launcher, `#!/bin/sh\nexec ${quote(process.execPath)} ${quote(host)} ${quote(allowedOrigins.join(','))} "$@"\n`);
    chmodSync(launcher, 0o700);
  }

  writeFileSync(registration, JSON.stringify({
    name: NAME, description: 'worktrans CLI', path: launcher, type: 'stdio', allowed_origins: allowedOrigins,
  }, null, 2) + '\n');

  if (isWin) {
    execFileSync('reg', ['add', regKey, '/ve', '/t', 'REG_SZ', '/d', registration, '/f'], { stdio: 'ignore' });
  }

  console.log(`Đã cài cho extension ${allowedOrigins.join(', ')}\n  ${registration}\n  ${base}${isWin ? `\n  ${regKey}` : ''}\nGỡ: node "${path.join(folder, 'native/install.mjs')}" --uninstall`);
}

const isMain = Boolean(process.argv[1]) && (() => {
  try { return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url)); }
  catch { return false; }
})();
if (isMain) main();
