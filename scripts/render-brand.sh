#!/usr/bin/env sh
set -eu

root=$(cd "$(dirname "$0")/.." && pwd)
chrome=${CHROME:-google-chrome}
profile=$(mktemp -d)
trap 'rm -rf "$profile"' EXIT

render() {
  "$chrome" --headless=new --no-sandbox --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
    --allow-file-access-from-files --user-data-dir="$profile" --window-size="$2,$3" \
    --screenshot="$root/$4" "file://$root/scripts/brand/$1"
}

render icon.html 180 180 public/apple-touch-icon.png
render favicon.html 32 32 public/favicon-32.png
render social-preview.html 1280 640 public/brand/social-preview.png
