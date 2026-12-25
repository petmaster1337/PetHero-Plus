#!/bin/bash
set -euo pipefail
cd "${CI_PRIMARY_REPOSITORY_PATH:?}"

# Use the upstream Node binary. Homebrew's node@22 on the hosted Mac
# depended on a different libsimdjson ABI and aborted before npm could run.
version=v22.24.0
case "$(uname -m)" in
  arm64) arch=arm64; sha=3c50870c74752340f1413be9b5005f1b1d71dbbe8e1a890a9425568614a75b5b ;;
  x86_64) arch=x64; sha=c31d8e8e0312aa534472f9bbc08745cc00df11ec32038a29a52c34a486478741 ;;
  *) echo "Unsupported Mac architecture" >&2; exit 1 ;;
esac
package="node-${version}-darwin-${arch}"
dir="$(mktemp -d "${HOME}/pethero-node.XXXXXXXX")"
curl --fail --location --silent --show-error --retry 3 --connect-timeout 30 \
  "https://nodejs.org/dist/${version}/${package}.tar.gz" -o "$dir/node.tar.gz"
echo "$sha  $dir/node.tar.gz" | shasum -a 256 --check
tar -xzf "$dir/node.tar.gz" -C "$dir"
export NODE_BINARY="$dir/$package/bin/node"
export PATH="$dir/$package/bin:$PATH"
node --version
npm --version
npm ci --ignore-scripts --no-audit --no-fund
python3 scripts/ios_google.py
# com.pethero.pethero is a primary Sign in with Apple App ID.
export EXPO_PUBLIC_APPLE_LOGIN="${EXPO_PUBLIC_APPLE_LOGIN:-true}"
# Match the signed capabilities to the enabled login providers. Each Xcode
# Cloud build starts from a fresh checkout. Keep the source entitlements intact.
if [[ "${EXPO_PUBLIC_APPLE_LOGIN:-false}" != "true" ]]; then
  python3 - <<'PYTHON'
import plistlib
from pathlib import Path
path = Path('ios/pethero/pethero.entitlements')
caps = plistlib.loads(path.read_bytes())
caps.pop('com.apple.developer.applesignin', None)
path.write_bytes(plistlib.dumps(caps, sort_keys=False))
PYTHON
fi
cd ios
# Provide both node and npm to Xcode script phases in the subsequent process.
printf 'export NODE_BINARY="%s"\nexport PATH="%s:$PATH"\n' "$NODE_BINARY" "$dir/$package/bin" > .xcode.env.local
printf 'export EXPO_PUBLIC_APPLE_LOGIN="%s"\n' "$EXPO_PUBLIC_APPLE_LOGIN" >> .xcode.env.local
for key in EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID; do
  value="${!key:-}"
  if [[ -n "$value" ]]; then
    [[ "$value" =~ ^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$ ]] || exit 1
    printf "%s=%s\n" "$key" "$value" >> ../.env.local
    printf "export %s=%s\n" "$key" "$value" >> .xcode.env.local
  fi
done
printf 'EXPO_PUBLIC_APPLE_LOGIN=%s\n' "$EXPO_PUBLIC_APPLE_LOGIN" >> ../.env.local
if [[ "${CI_BRANCH:-}" == "release/studio-v2-internal-20261225" || "${CI_WORKFLOW:-}" == "PetHeroPlus Launch TestFlight" ]]; then
  echo 'export EXPO_PUBLIC_STUDIO_V2=local' >> .xcode.env.local
  echo 'EXPO_PUBLIC_STUDIO_V2=local' >> ../.env.local
  echo 'export EXPO_PUBLIC_STUDIO_MODE=test' >> .xcode.env.local
  echo 'EXPO_PUBLIC_STUDIO_MODE=test' >> ../.env.local
  echo 'export EXPO_PUBLIC_BOOKING_DEMO=1' >> .xcode.env.local
  echo 'EXPO_PUBLIC_BOOKING_DEMO=1' >> ../.env.local
  echo 'PetHero internal booking preview enabled'
fi
pod install
test -s "Pods/Target Support Files/Pods-pethero/Pods-pethero.release.xcconfig"
node ../tests/startup.cjs
(cd .. && node tests/studio.cjs && node tests/studio-vault.cjs)
(cd .. && python3 tests/permissions.py)
if [[ "${CI_WORKFLOW:-}" == "PetHeroPlus Launch TestFlight" || "${CI_BRANCH:-}" == "release/studio-v2-internal-20261225" ]]; then
  bash ci_scripts/launch_smoke.sh
fi
