#!/bin/bash
set -euo pipefail

if [[ $# -gt 0 ]]; then
    mes="$(date +%Y-%m-%dT%T%:z) $1"
else
    mes="$(date +%Y-%m-%dT%T%:z)"
fi

Rscript scripts/R/build.R

python scripts/genrefs.py -c
python scripts/getdiarylist.py

echo "=> build encrypted site"
node scripts/build.mjs --gc --minify

echo "=> push theme changes to Github"
if [ -e themes/daisilia/.git ]; then
    if [ -n "$(git -C themes/daisilia status --porcelain)" ]; then
        git -C themes/daisilia add -A
        git -C themes/daisilia commit -m "${mes}"
    fi
    git -C themes/daisilia push
fi

echo "=> push code to Github"
if [ -n "$(git status --porcelain)" ]; then
    git add .
    git commit -m "${mes}"
fi
git push

echo "############## deployment completed ##############"
