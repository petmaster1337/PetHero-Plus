import json, plistlib, xml.etree.ElementTree as ET
from pathlib import Path
app=json.loads(Path('app.json').read_text())['expo']
ios=plistlib.loads(Path('ios/pethero/Info.plist').read_bytes())
for conf in [ios, app['ios']['infoPlist']]:
    assert 'location' not in conf['UIBackgroundModes']
    assert 'remote-notification' in conf['UIBackgroundModes']
    assert not any('LocationAlways' in key for key in conf)
    assert conf['NSLocationWhenInUseUsageDescription']
print('PASS iOS foreground only and remote notifications retained')
xml=ET.parse('android/app/src/main/AndroidManifest.xml')
permissions={p.get('{http://schemas.android.com/apk/res/android}name') for p in xml.findall('uses-permission') if p.get('{http://schemas.android.com/tools}node')!='remove'}
for group in [permissions,app['android']['permissions']]:
    assert 'android.permission.ACCESS_FINE_LOCATION' in group
    assert not any(key.endswith(('BACKGROUND_LOCATION','MEDIA_LOCATION','FOREGROUND_SERVICE_LOCATION')) for key in group)
print('PASS Android location declarations in manifest and Expo')
plugin=next(x[1] for x in app['plugins'] if x[0]=='expo-location')
assert all(plugin[k] is False for k in ['isIosBackgroundLocationEnabled','isAndroidBackgroundLocationEnabled','isAndroidForegroundServiceEnabled','locationAlwaysPermission','locationAlwaysAndWhenInUsePermission'])
print('PASS Expo background flags disabled')
manifest = ios['UIApplicationSceneManifest']
assert manifest['UIApplicationSupportsMultipleScenes'] is False
scene, = manifest['UISceneConfigurations']['UIWindowSceneSessionRoleApplication']
assert scene['UISceneDelegateClassName'] == '$(PRODUCT_MODULE_NAME).SceneDelegate'
delegate = Path('ios/pethero/AppDelegate.swift').read_text()
assert 'class SceneDelegate: UIResponder, UIWindowSceneDelegate' in delegate
assert 'UIWindow(windowScene:' in delegate and 'UIWindow(frame:' not in delegate
assert delegate.count('factory.startReactNative(') == 1
assert 'openURLContexts' in delegate and 'continue userActivity:' in delegate
print('PASS iOS window scene manifest, main window and link handlers')
