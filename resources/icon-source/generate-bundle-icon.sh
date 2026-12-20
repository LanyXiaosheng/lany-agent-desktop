#!/bin/bash
# Render the packaged launch icon (Finder/Launchpad/Dock/DMG/installer) from the
# light "Lany Titanium" master art, so it matches the default in-app icon.
#
# `generate.sh` still owns the Icon Composer project (the dark "Lany Obsidian" tile and
# resources/icon.png). Run this one afterwards when the launch icon should be Titanium.
#
# Produces: resources/build/icon.icns, resources/build/icon.png, resources/build/icon.ico
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$(dirname "$SCRIPT_DIR")")"
BUILD_DIR="$PROJECT_DIR/resources/build"
SOURCE_PNG="$PROJECT_DIR/resources/app-icons/lany-watercolor-mac.png"
TMP_DIR=$(mktemp -d)

trap 'rm -rf "$TMP_DIR"' EXIT

if [ ! -f "$SOURCE_PNG" ]; then
  echo "Error: missing source art at $SOURCE_PNG" >&2
  exit 1
fi

ICONSET_DIR="$TMP_DIR/icon.iconset"
mkdir -p "$ICONSET_DIR"

# Small slots are trimmed of the safe-area inset; macOS list views draw them directly.
# Uses the repo's pngjs trim so no ImageMagick dependency is needed.
render_trimmed() {
  local size="$1"
  local out="$2"
  sips -s format png --resampleHeightWidth "$size" "$size" "$SOURCE_PNG" --out "$out" >/dev/null
  node "$PROJECT_DIR/config/scripts/desktop-distribution/macos/trim-macos-icon-source.mjs" "$out" "$out" "$size"
}

echo "Rendering iconset from $SOURCE_PNG..."
render() {
  local size="$1"
  local out="$2"
  sips -s format png --resampleHeightWidth "$size" "$size" "$SOURCE_PNG" --out "$out" >/dev/null
}
render 128 "$ICONSET_DIR/icon_128x128.png"
render 256 "$ICONSET_DIR/icon_128x128@2x.png"
render 256 "$ICONSET_DIR/icon_256x256.png"
render 512 "$ICONSET_DIR/icon_256x256@2x.png"
render 512 "$ICONSET_DIR/icon_512x512.png"
render 1024 "$ICONSET_DIR/icon_512x512@2x.png"
render_trimmed 16 "$ICONSET_DIR/icon_16x16.png"
render_trimmed 32 "$ICONSET_DIR/icon_16x16@2x.png"
render_trimmed 32 "$ICONSET_DIR/icon_32x32.png"
render_trimmed 64 "$ICONSET_DIR/icon_32x32@2x.png"

iconutil -c icns "$ICONSET_DIR" -o "$BUILD_DIR/icon.icns"
echo "  -> resources/build/icon.icns"

render 1024 "$BUILD_DIR/icon.png"
echo "  -> resources/build/icon.png (1024x1024)"

# #5357: Windows scales the safe-area-inset render into undersized taskbar/Open-with icons.
node "$PROJECT_DIR/config/scripts/desktop-distribution/windows/trim-windows-icon-source.mjs"
echo "  -> resources/build/icon.ico (trimmed, filled multi-size ICO)"

echo "Done! Launch icon rendered from Lany Titanium art."
