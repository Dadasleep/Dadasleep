#!/bin/sh
set -eu
test "$(git branch --show-current)" = staging
node tests/staging.cjs
node tests/invite.cjs
node tests/archive.cjs
node tests/export.cjs
test ! -e dist-staging
mkdir -p dist-staging/assets/images
cp index.html dist-staging/
cp assets/exceljs.min.js assets/exceljs.LICENSE.txt dist-staging/assets/
cp assets/images/*.webp dist-staging/assets/images/
cp assets/demo-weaning.pdf assets/demo-sijil.pdf dist-staging/assets/
# Only reviewed dummy PDFs may appear in the public staging build.
(cd dist-staging && sha256sum -c ../tests/demo.sha256)
test "$(find dist-staging -iname '*.pdf' | wc -l)" -eq 2
