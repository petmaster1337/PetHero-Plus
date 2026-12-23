"""Install the Google sign-in URL scheme for the current iOS build only."""
import os
import plistlib
import re
from pathlib import Path


def configure(path, client_id):
    if not client_id:
        return
    if not re.fullmatch(r"[0-9]+-[A-Za-z0-9_-]+\.apps\.googleusercontent\.com", client_id):
        raise ValueError("Invalid EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID")
    scheme = ".".join(reversed(client_id.split(".")))
    info = plistlib.loads(path.read_bytes())
    urls = info.setdefault("CFBundleURLTypes", [])
    urls[:] = [item for item in urls if item.get("CFBundleURLName") != "PetHeroGoogleLogin"]
    if not any(scheme in item.get("CFBundleURLSchemes", []) for item in urls):
        urls.append({"CFBundleURLName": "PetHeroGoogleLogin", "CFBundleURLSchemes": [scheme]})
    path.write_bytes(plistlib.dumps(info, sort_keys=False))


if __name__ == "__main__" and os.getenv("EAS_BUILD_PLATFORM", "ios") == "ios":
    configure(Path(__file__).resolve().parents[1] / "ios/pethero/Info.plist",
              os.getenv("EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID"))
