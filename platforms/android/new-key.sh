#!/bin/bash
# One-time setup for a new application ID. Updates need the original key.
set -euo pipefail
umask 077
: "${JAVA_HOME:?Set JAVA_HOME to JDK 21}"
signing="${STICKER_SIGNING_DIR:-$HOME/.local/share/once-upon-a-sticker/signing}"
mkdir -p "$(dirname "$signing")"
if ! mkdir "$signing"; then
  echo "Refusing to replace a signing directory." >&2
  exit 1
fi
openssl rand -hex 32 > "$signing/password"
"$JAVA_HOME/bin/keytool" -genkeypair -keystore "$signing/release.p12" \
  -alias sticker-release -keyalg RSA -keysize 3072 -validity 15000 \
  -dname 'CN=Once Upon a Sticker' -storetype PKCS12 -storepass:file "$signing/password"
chmod 600 "$signing/password" "$signing/release.p12"
