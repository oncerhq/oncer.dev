#!/bin/sh
# Stamps styles.css and main.js in index.html with ?v=<short hash of the file>,
# so a changed file gets a new URL and browsers never pair a new page with an
# old cached script or stylesheet. Run after every change to either file:
#   sh tools/version.sh          rewrite index.html
#   sh tools/version.sh --check  exit 1 if index.html is out of date
set -eu
cd "$(dirname "$0")/.."

status=0
for file in styles.css main.js; do
  hash=$(shasum -a 256 "$file" | cut -c1-8)
  if [ "${1:-}" = "--check" ]; then
    grep -q "/$file?v=$hash\"" index.html || { echo "index.html: $file is not ?v=$hash" >&2; status=1; }
  else
    sed -i.bak -E "s#\"/$file(\?v=[0-9a-f]*)?\"#\"/$file?v=$hash\"#" index.html && rm index.html.bak
    echo "$file?v=$hash"
  fi
done
exit $status
