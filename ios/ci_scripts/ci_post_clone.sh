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
cd ios
# Provide both node and npm to Xcode script phases in the subsequent process.
printf 'export NODE_BINARY="%s"\nexport PATH="%s:$PATH"\n' "$NODE_BINARY" "$dir/$package/bin" > .xcode.env.local
pod install
test -s "Pods/Target Support Files/Pods-pethero/Pods-pethero.release.xcconfig"
