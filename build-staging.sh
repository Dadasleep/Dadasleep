#!/bin/sh
set -eu
test "$(git branch --show-current)" = staging
node tests/staging.cjs
test ! -e dist-staging
mkdir -p dist-staging/assets/images
cp index.html dist-staging/
cp assets/images/*.webp dist-staging/assets/images/
cp assets/demo-weaning.pdf assets/demo-sijil.pdf dist-staging/assets/
