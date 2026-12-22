#!/bin/bash
# Android SDK command line build. Keep the signing key outside this project.
set -euo pipefail
cd "$(dirname "$0")/../.."
sdk="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-}}"
: "${sdk:?Set ANDROID_HOME to the Android SDK}"
bt="$sdk/build-tools/${BUILD_TOOLS:-36.1.0}"
platform="$sdk/platforms/android-36/android.jar"
signing="${STICKER_SIGNING_DIR:-$HOME/.local/share/once-upon-a-sticker/signing}"
if [[ ! -s "$signing/release.p12" || ! -s "$signing/password" ]]; then
  echo "Missing Android key. Create a key with platforms/android/new-key.sh for a new app, or select the original key with STICKER_SIGNING_DIR." >&2
  exit 2
fi
: "${JAVA_HOME:?Set JAVA_HOME to a JDK 21 installation}"
export PATH="$JAVA_HOME/bin:$PATH"
export COPYFILE_DISABLE=1
src=platforms/android
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
mkdir -p dist/android "$work/classes" "$work/res" "$work/dex" "$work/assets"
cp dist/h5/index.html "$work/assets/index.html"
cp -R "$src/res/." "$work/res"
cp -R dist/icons/android/. "$work/res"
"$bt/aapt2" compile --dir "$work/res" -o "$work/resources.zip"
"$bt/aapt2" link -I "$platform" --manifest "$src/AndroidManifest.xml" \
  -A "$work/assets" -0 html --min-sdk-version 26 --target-sdk-version 36 \
  -o "$work/base.apk" "$work/resources.zip"
javac --release 11 -encoding UTF-8 -g:none -classpath "$platform" \
  -d "$work/classes" "$src/src/StickerActivity.java"
"$bt/d8" --release --min-api 26 --lib "$platform" --output "$work/dex" \
  "$work/classes/com/onceuponasticker/game/"*.class
(cd "$work/dex" && zip -q -X "$work/base.apk" classes.dex)
"$bt/zipalign" -P 16 -f 4 "$work/base.apk" "$work/aligned.apk"
"$bt/apksigner" sign --ks "$signing/release.p12" --ks-type PKCS12 \
  --ks-key-alias sticker-release --ks-pass "file:$signing/password" --v4-signing-enabled false \
  --out "$work/signed.apk" "$work/aligned.apk"
"$bt/zipalign" -P 16 -c 4 "$work/signed.apk"
"$bt/apksigner" verify --verbose "$work/signed.apk"
mv "$work/signed.apk" dist/android/Once-Upon-a-Sticker.apk
