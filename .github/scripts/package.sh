#!/usr/bin/env bash
# Đóng gói extension theo version trong manifest.json: package.sh [thư mục đích]. In đường dẫn file zip.
set -euo pipefail
out=$(cd "${1:-.}" && pwd)
cd "$(dirname "$0")/../.."
version=$(node -p 'JSON.parse(fs.readFileSync("manifest.json", "utf8")).version')
stage=$(mktemp -d)
trap 'rm -rf "$stage"' EXIT

mkdir -p "$stage/icons/tools" "$stage/fonts" "$stage/native"
cp ./*.js ./*.css ./*.html manifest.json LICENSE "$stage"
cp icons/*.png "$stage/icons"
cp icons/tools/*.svg "$stage/icons/tools"
cp fonts/* "$stage/fonts"
cp native/host.mjs native/install.mjs "$stage/native"
(cd _locales && find . -name messages.json) | while read -r file; do
  mkdir -p "$stage/_locales/$(dirname "$file")"
  cp "_locales/$file" "$stage/_locales/$file"
done

zip="$out/worktrans-v$version.zip"
rm -f "$zip"
(cd "$stage" && zip -qr -X -D "$zip" .)

# Mọi file mà manifest, HTML và service worker tham chiếu phải có trong zip.
unzip -Z1 "$zip" | node -e '
  const files = new Set(fs.readFileSync(0, "utf8").trim().split("\n"));
  const read = name => fs.readFileSync(name, "utf8");
  const manifest = JSON.parse(read("manifest.json"));
  const refs = new Set(["manifest.json"]);
  (function walk(value) {
    if (typeof value === "string") { if (/^[^:*]+\.(js|css|html|png|svg|json)$/.test(value)) refs.add(value); }
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  })(manifest);
  for (const page of [...refs].filter(name => name.endsWith(".html"))) {
    for (const m of read(page).matchAll(/(?:src|href)="([^":#]+)"/g)) refs.add(m[1]);
  }
  for (const css of [...refs].filter(name => name.endsWith(".css"))) {
    for (const m of read(css).matchAll(/url\("([^":]+)"\)/g)) refs.add(m[1]);
  }
  // Chrome từ chối tải extension khi thiếu bản dịch của default_locale.
  if (manifest.default_locale) refs.add(`_locales/${manifest.default_locale}/messages.json`);
  const worker = manifest.background.service_worker;
  for (const m of read(worker).matchAll(/importScripts\(([^)]*)\)/g)) {
    for (const s of m[1].matchAll(/["\x27]([^"\x27]+)["\x27]/g)) refs.add(s[1]);
  }
  const missing = [...refs].filter(name => !files.has(name));
  if (missing.length) { console.error("Thiếu trong zip: " + missing.join(", ")); process.exit(1); }
'
echo "$zip"
