#!/bin/bash
# Run the release checks against the exact offline file used by players.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ -z "${TESTDIR:-}" ]]; then
  TESTDIR="$(mktemp -d "${TMPDIR:-/tmp}/folio.XXXXXXXX")"
fi
export TESTDIR
mkdir -p "$TESTDIR" dist/stills
echo "检查日志与截图保存在 $TESTDIR"
run_case() {
  local label="$1"; shift
  local logfile="$TESTDIR/run-$label.log"
  if "$@" >"$logfile" 2>&1; then
    echo "✓ $label"
    tail -1 "$logfile" | cut -c 1-195
  else
    echo "✗ $label"
    tail -18 "$logfile" | cut -c 1-300
    return 1
  fi
}
for name in rules economy-check new-families binding materials recordings soft-audio samples mixer opening ribbon counter hover revision gestures hand counter-sale volumes touch scenery murals markets limits edition art-mode last-page forecast resonance legacy-result scroll-layout overlap library; do
  run_case "$name" node "tests/$name.cjs"
done
run_case reward-drop node tests/reward-drop.cjs
run_case update-protocol node tests/update-protocol.cjs
run_case update-packaging node tests/update-packaging.cjs
run_case updates node tests/updates.cjs
run_case fold node tests/fold.cjs --brief
run_case cards node tests/cards.cjs
run_case painted node tests/cards.cjs --painted
run_case ink node tests/ink.cjs
run_case play node tests/play.cjs
if [[ "$(uname -s)" == "Darwin" ]]; then
  run_case native bash platforms/macos/build.sh verify
  run_case inkcheck node tests/native-art.cjs
  run_case nativestall node tests/native-scroll.cjs
  run_case nativemotion node tests/native-drag.cjs
  run_case nativeeconomy node tests/native-economy.cjs
fi
echo "本轮验证完成"
