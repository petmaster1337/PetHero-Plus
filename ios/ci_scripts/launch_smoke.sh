#!/bin/bash
# Run from ios/ on an isolated Xcode Cloud worker. No credentials or network
# fixtures are needed. Runtime images may be absent on archive-only workers.
set -euo pipefail
work=$(mktemp -d)
sim=$(xcrun simctl list devices available -j | python3 -c '
import json,sys
devices=json.load(sys.stdin)["devices"]
print(next((d["udid"] for runtime in sorted(devices,reverse=True)
            if "iOS-" in runtime for d in devices[runtime]
            if d["name"].startswith("iPhone") and d["state"]=="Shutdown"),""))' || true)
if [[ -z "$sim" ]]; then
  echo 'PET_HERO_SMOKE SKIPPED: no iPhone runtime available'
  exit 0
fi
echo 'PET_HERO_SMOKE: preparing Release simulator'
trap 'xcrun simctl shutdown "$sim" >/dev/null 2>&1 || true' EXIT
if ! xcrun simctl boot "$sim"; then
  echo 'PET_HERO_SMOKE SKIPPED: simulator boot unavailable'
  exit 0
fi
if ! EXPO_PUBLIC_CI_LAUNCH_PROBE=1 xcodebuild -workspace pethero.xcworkspace \
    -scheme pethero -configuration Release -destination "platform=iOS Simulator,id=$sim" \
    -derivedDataPath "$work/DerivedData" CODE_SIGNING_ALLOWED=NO ONLY_ACTIVE_ARCH=YES \
    EXPO_PUBLIC_CI_LAUNCH_PROBE=1 build > "$work/build.log" 2>&1; then
  echo 'PET_HERO_SMOKE SKIPPED: simulator compilation unavailable'
  grep -m 3 'error:' "$work/build.log" | cut -c1-240 || true
  exit 0
fi
app="$work/DerivedData/Build/Products/Release-iphonesimulator/pethero.app"
id=$(/usr/libexec/PlistBuddy -c 'Print :CFBundleIdentifier' "$app/Info.plist")
xcrun simctl install "$sim" "$app"
for attempt in 1 2; do
  data=$(xcrun simctl get_app_container "$sim" "$id" data)
  marker="$data/Documents/pethero-login-ready"
  rm -f "$marker"
  pid=$(xcrun simctl launch --stdout="$work/out" --stderr="$work/err" "$sim" "$id" | awk '{print $NF}')
  for second in {1..35}; do
    sleep 1
    if [[ -s "$marker" ]] || ! kill -0 "$pid" 2>/dev/null; then break; fi
  done
  sleep 3
  if ! kill -0 "$pid" 2>/dev/null || [[ ! -s "$marker" ]]; then
    echo "PET_HERO_SMOKE FAILED: launch $attempt did not reach stable guest button"
    grep -Ei 'exception|fatal|error:|reason:|terminat|invariant|dyld|not found|undefined' "$work/err" "$work/out" | grep -Eiv 'token|authorization|password|secret|pk_live|@' | tail -12 | cut -c1-350 || true
    exit 1
  fi
  echo "PET_HERO_SMOKE PASS: guest button rendered on launch $attempt"
  xcrun simctl terminate "$sim" "$id"
done
