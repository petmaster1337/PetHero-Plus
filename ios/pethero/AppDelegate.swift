import Expo
import React
import ReactAppDependencyProvider

#if targetEnvironment(simulator)
// Only for fresh simulator containers created by the CI launch test.
private func launchTrace(_ value: String) {
  guard ProcessInfo.processInfo.environment["PETHERO_SMOKE"] == "1" else { return }
  let file = URL(fileURLWithPath: NSHomeDirectory()).appendingPathComponent("Documents/launch-trace")
  let old = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
  try? (old + String(value.prefix(600)) + "\n").write(to: file, atomically: true, encoding: .utf8)
}
#endif

@UIApplicationMain
public class AppDelegate: ExpoAppDelegate {
  var window: UIWindow?

  var reactNativeDelegate: ExpoReactNativeFactoryDelegate?
  var reactNativeFactory: RCTReactNativeFactory?

  public override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
  ) -> Bool {
    #if targetEnvironment(simulator)
    if ProcessInfo.processInfo.environment["PETHERO_SMOKE"] == "1" {
      launchTrace("didFinishLaunching")
      NSSetUncaughtExceptionHandler { e in
        launchTrace("Exception " + e.name.rawValue + " " + (e.reason ?? ""))
      }
    }
    #endif
    let delegate = ReactNativeDelegate()
    let factory = ExpoReactNativeFactory(delegate: delegate)
    delegate.dependencyProvider = RCTAppDependencyProvider()

    reactNativeDelegate = delegate
    reactNativeFactory = factory
    bindReactNativeFactory(factory)

#if os(iOS) || os(tvOS)
    window = UIWindow(frame: UIScreen.main.bounds)
    #if targetEnvironment(simulator)
    launchTrace("starting React Native")
    #endif
    factory.startReactNative(
      withModuleName: "main",
      in: window,
      launchOptions: launchOptions)
#endif

    #if targetEnvironment(simulator)
    launchTrace("starting Expo")
    #endif
    let launched = super.application(application, didFinishLaunchingWithOptions: launchOptions)
    #if targetEnvironment(simulator)
    launchTrace("finished native setup")
    #endif
    return launched
  }

  // Linking API
  public override func application(
    _ app: UIApplication,
    open url: URL,
    options: [UIApplication.OpenURLOptionsKey: Any] = [:]
  ) -> Bool {
    return super.application(app, open: url, options: options) || RCTLinkingManager.application(app, open: url, options: options)
  }

  // Universal Links
  public override func application(
    _ application: UIApplication,
    continue userActivity: NSUserActivity,
    restorationHandler: @escaping ([UIUserActivityRestoring]?) -> Void
  ) -> Bool {
    let result = RCTLinkingManager.application(application, continue: userActivity, restorationHandler: restorationHandler)
    return super.application(application, continue: userActivity, restorationHandler: restorationHandler) || result
  }
}

class ReactNativeDelegate: ExpoReactNativeFactoryDelegate {
  // Extension point for config-plugins

  override func sourceURL(for bridge: RCTBridge) -> URL? {
    // needed to return the correct URL for expo-dev-client.
    bridge.bundleURL ?? bundleURL()
  }

  override func bundleURL() -> URL? {
#if DEBUG
    return RCTBundleURLProvider.sharedSettings().jsBundleURL(forBundleRoot: ".expo/.virtual-metro-entry")
#else
    return Bundle.main.url(forResource: "main", withExtension: "jsbundle")
#endif
  }
}
