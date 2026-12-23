#!/usr/bin/env bash
# In version sẽ phát hành, lấy từ manifest.json ở thư mục hiện tại.
# Không in gì nếu commit này đã nằm trong bản phát hành mới nhất. Báo lỗi nếu version không lớn hơn tag mới nhất.
set -euo pipefail
fail() { echo "::error file=manifest.json::$1" >&2; exit 1; }

version=$(node -p 'JSON.parse(fs.readFileSync("manifest.json", "utf8")).version')
number='(0|[1-9][0-9]*)'
[[ $version =~ ^$number\.$number\.$number$ ]] || fail "\"version\" must look like X.Y.Z, but it is \"$version\"."

latest=$(git tag -l | sed -nE 's/^v([0-9]+\.[0-9]+\.[0-9]+)$/\1/p' | sort -V | tail -n 1)
if [[ -n $latest ]]; then
  if git merge-base --is-ancestor HEAD "v$latest"; then
    echo "This commit is already in v$latest. Nothing to release." >&2
    exit 0
  fi
  if [[ $version == "$latest" || $(printf '%s\n' "$version" "$latest" | sort -V | tail -n 1) != "$version" ]]; then
    fail "\"version\" is $version, but v$latest is already released from another commit. Set \"version\" in manifest.json to ${latest%.*}.$((${latest##*.} + 1)) or higher."
  fi
fi
echo "$version"
