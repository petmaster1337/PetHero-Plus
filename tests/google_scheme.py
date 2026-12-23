import plistlib
import runpy
from pathlib import Path
from tempfile import TemporaryDirectory


root = Path(__file__).resolve().parents[1]
configure = runpy.run_path(str(root / "scripts/ios_google.py"))["configure"]
with TemporaryDirectory() as tmp:
    path = Path(tmp) / "Info.plist"
    original = (root / "ios/pethero/Info.plist").read_bytes()
    path.write_bytes(original)
    configure(path, None)
    assert path.read_bytes() == original
    for client in ["123-abc", "123-abc", "456-xyz"]:
        configure(path, client + ".apps.googleusercontent.com")
    urls = plistlib.loads(path.read_bytes())["CFBundleURLTypes"]
    schemes = [scheme for entry in urls for scheme in entry["CFBundleURLSchemes"]]
    assert "pethero-app" in schemes and "com.pethero.pethero" in schemes
    assert schemes.count("com.googleusercontent.apps.456-xyz") == 1
    assert "com.googleusercontent.apps.123-abc" not in schemes
    try:
        configure(path, "invalid")
    except ValueError:
        pass
    else:
        raise AssertionError("Invalid Google client ID accepted")
print("PASS Google callback, preservation, replacement, invalid ID and disabled sign-in")
