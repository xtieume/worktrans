#!/usr/bin/env node
// Cài: node native/install.mjs          Gỡ: node native/install.mjs --uninstall
// Mặc định chỉ cấp quyền cho extension chứa script. Có thể chỉ định thêm một bản cài với --allow-folder.
// Host được chép ra ngoài vì macOS có thể chặn chương trình do Chrome mở đọc file trong Desktop, Documents.
import { createHash } from 'node:crypto';
import { chmodSync, copyFileSync, mkdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';

const NAME = 'com.worktrans.cli';
const option = name => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : undefined; };
const support = path.join(homedir(), 'Library/Application Support');
const base = path.resolve(option('--base') || path.join(support, 'worktrans-cli'));
const hosts = path.resolve(option('--hosts') || path.join(support, 'Google/Chrome/NativeMessagingHosts'));
const registration = path.join(hosts, `${NAME}.json`);

if (process.platform !== 'darwin') {
  console.error('Bản thử này chỉ cài được trên macOS.');
  process.exit(1);
}
if (process.argv.includes('--uninstall')) {
  rmSync(registration, { force: true });
  rmSync(base, { recursive: true, force: true });
  console.log(`Đã gỡ:\n  ${registration}\n  ${base}`);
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
const quote = text => `'${text.replaceAll("'", `'\\''`)}'`;

mkdirSync(base, { recursive: true, mode: 0o700 });
mkdirSync(hosts, { recursive: true });
const host = path.join(base, 'host.mjs');
const launcher = path.join(base, 'host.sh');
copyFileSync(path.join(import.meta.dirname, 'host.mjs'), host);
writeFileSync(launcher, `#!/bin/sh\nexec ${quote(process.execPath)} ${quote(host)} ${quote(allowedOrigins.join(","))} "$@"\n`);
chmodSync(launcher, 0o700);
writeFileSync(registration, JSON.stringify({
  name: NAME, description: 'worktrans CLI (thử)', path: launcher, type: 'stdio', allowed_origins: allowedOrigins,
}, null, 2) + '\n');
console.log(`Đã cài cho extension ${allowedOrigins.join(", ")}\n  ${registration}\n  ${base}\nGỡ: node ${quote(path.join(folder, 'native/install.mjs'))} --uninstall`);
