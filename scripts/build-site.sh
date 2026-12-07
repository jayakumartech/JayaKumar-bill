#!/usr/bin/env bash
set -euo pipefail

rm -rf _site
mkdir -p _site/assets
cp index.html manifest.webmanifest sw.js _site/
cp assets/* _site/assets/

test -s _site/index.html
test -s _site/assets/app.js
test -s _site/assets/storage.js
test -s _site/sw.js
if find _site -type f | grep -E '(^|/)(node_modules|backend|tests|docs)(/|$)'; then
  echo "Unexpected development or backend files found in website artifact." >&2
  exit 1
fi

echo "Static website staged in _site."
