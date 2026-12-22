#!/usr/bin/env bash
# In phiên bản sẽ phát hành. Tham số 1: version trong manifest. stdin: danh sách tag.
set -euo pipefail
manifest=$1
[[ $manifest =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo "Version manifest phải có dạng X.Y.Z: $manifest" >&2; exit 1; }
latest=$(sed -nE 's/^v([0-9]+\.[0-9]+\.[0-9]+)$/\1/p' | sort -V | tail -n 1)
if [[ -z $latest ]]; then
  echo "$manifest"
elif [[ $manifest != "$latest" && $(printf '%s\n' "$manifest" "$latest" | sort -V | tail -n 1) == "$manifest" ]]; then
  echo "$manifest"
else
  echo "${latest%.*}.$((${latest##*.} + 1))"
fi
