#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/../.."
root="$PWD"
src="$root/platforms/macos"
app="$root/dist/mac/从前有张贴纸.app"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
export COPYFILE_DISABLE=1
arches=(arm64 x86_64)
flags=(-O -whole-module-optimization)
if [[ "$#" -gt 0 && "$1" == verify ]]; then
  : "$TESTDIR"
  app="$TESTDIR/Folio-Test.app"
  arches=("$(uname -m)")
  flags=(-D VERIFY)
fi
mkdir -p "$work/Contents/MacOS" "$work/Contents/Resources" "$(dirname "$app")"
resources="$work/Contents/Resources"
cp "$src/Info.plist" "$work/Contents/Info.plist"
cp dist/h5/index.html "$resources/Folio.html"
iconutil -c icns dist/icons/Sticker.iconset -o "$resources/Folio.icns"
for lang in zh-Hans en; do
  mkdir -p "$resources/$lang.lproj"
  title="从前有张贴纸"
  if [[ $lang == en ]]; then title="Once Upon a Sticker"; fi
  printf '"CFBundleDisplayName" = "%s";\n"CFBundleName" = "%s";\n' "$title" "$title" > "$resources/$lang.lproj/InfoPlist.strings"
done
slices=()
for arch in "${arches[@]}"; do
  swiftc -parse-as-library -target "$arch-apple-macos14.0" "${flags[@]}" \
    -Xfrontend -no-serialize-debugging-options -file-prefix-map "$root"=. -debug-prefix-map "$HOME"=. \
    -module-name StickerGame platforms/macos/main.swift -framework AppKit -framework WebKit -o "$work/$arch"
  slices+=("$work/$arch")
done
xcrun lipo -create "${slices[@]}" -output "$work/Contents/MacOS/Folio"
strip -x -S "$work/Contents/MacOS/Folio"
# Replace only our own generated bundle after a successful compile.
mkdir -p "$app"
if [[ -e "$app/Contents" ]]; then mv "$app/Contents" "$work/previous"; fi
mv "$work/Contents" "$app/Contents"
codesign --force --sign - --timestamp=none "$app"
codesign --verify --strict --deep "$app"
xcrun lipo -archs "$app/Contents/MacOS/Folio"
if [[ "$#" -gt 0 && "$1" == verify ]]; then
  cp tests/wk-case.js "$TESTDIR/"
  "$app/Contents/MacOS/Folio" "$TESTDIR"
fi
