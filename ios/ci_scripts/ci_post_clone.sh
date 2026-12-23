#!/bin/bash
set -euo pipefail
cd "$CI_PRIMARY_REPOSITORY_PATH"
HOMEBREW_NO_AUTO_UPDATE=1 brew install node@22
export PATH="$(brew --prefix node@22)/bin:$PATH"
node --version
npm --version
npm ci --ignore-scripts
python3 scripts/ios_google.py
echo "export NODE_BINARY=\"$(command -v node)\"" > ios/.xcode.env.local
cd ios
pod install
test -s "Pods/Target Support Files/Pods-pethero/Pods-pethero.release.xcconfig"
