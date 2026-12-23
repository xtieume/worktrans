#!/usr/bin/env node
// Cài: node native/install.mjs          Gỡ: node native/install.mjs --uninstall
// Mặc định chỉ cấp quyền cho extension chứa script. Có thể chỉ định thêm một bản cài với --allow-folder.
// Host được chép ra ngoài vì macOS/Windows có thể chặn Chrome chạy file trong Desktop/Documents.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const NAME = 'com.worktrans.cli';
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const isWin = process.platform === 'win32';
const isMac = process.platform === 'darwin';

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
function originFor(folderPath) {
  const hex = createHash('sha256').update(realpathSync(folderPath)).digest('hex').slice(0, 32);
  const id = [...hex].map(c => String.fromCharCode(97 + parseInt(c, 16))).join('');
  return `chrome-extension://${id}/`;
}
const extraFolder = option('--allow-folder');
const allowedOrigins = [...new Set([originFor(folder), ...(extraFolder ? [originFor(extraFolder)] : [])])];

mkdirSync(base, { recursive: true, mode: 0o700 });
mkdirSync(hosts, { recursive: true });
const host = path.join(base, 'host.mjs');
copyFileSync(path.join(import.meta.dirname, 'host.mjs'), host);

let launcher;
if (isWin) {
  launcher = path.join(base, 'host.cmd');
  const originsArg = allowedOrigins.join(',');
  writeFileSync(launcher, `@echo off\r\n"${process.execPath}" "${host}" "${originsArg}" %*\r\n`);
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
