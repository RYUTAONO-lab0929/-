#!/bin/sh
# 遊ぶのに必要なファイルだけを gh-pages の枝に置き、GitHub Pages で公開する。使い方: sh tools/publish.sh   （先に main へ記録しておく）
set -e
cd "$(dirname "$0")/.."; TOP=$(git rev-parse --show-toplevel); cd "$TOP"
[ -z "$(git status --porcelain -- AtelierIsland)" ] || { echo '記録していない変更があります'; exit 1; }
export GIT_INDEX_FILE="$(mktemp -d)/index"; A=HEAD:AtelierIsland
for d in src vendor assets data; do git read-tree --prefix=$d/ "$A/$d"; done
git update-index --add --cacheinfo 100644,"$(git rev-parse $A/index.html)",index.html
git update-index --add --cacheinfo 100644,"$(printf '' | git hash-object -w --stdin)",.nojekyll
git ls-files -z -- '*demo.html' '*/demo.js' 'data/parts/*' 'data/hard/*' | git update-index -z --force-remove --stdin
C=$(git commit-tree "$(git write-tree)" -m "公開版: $(git rev-parse --short HEAD)")
git push -q --force origin "$C:refs/heads/gh-pages"; echo "公開した: $C"
