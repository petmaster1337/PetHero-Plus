import UIKit
import UserNotifications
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
  // Expo SDK 54 still looks up the active window on the application delegate.
  var window: UIWindow?
  var startupOptions: [UIApplication.LaunchOptionsKey: Any]?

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

    startupOptions = launchOptions
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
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

// UIKit creates the scene before React Native mounts its view. The app has
// one window, with its factory and React Native delegate owned by AppDelegate.
final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
  var window: UIWindow?
  private var app: AppDelegate? { UIApplication.shared.delegate as? AppDelegate }

  func scene(
    _ scene: UIScene,
    willConnectTo session: UISceneSession,
    options connectionOptions: UIScene.ConnectionOptions
  ) {
    guard let scene = scene as? UIWindowScene,
          let app = app, let factory = app.reactNativeFactory else { return }

    let newWindow = UIWindow(windowScene: scene)
    window = newWindow
    app.window = newWindow
    var options = app.startupOptions ?? [:]
    app.startupOptions = nil
    if let url = connectionOptions.urlContexts.first?.url ??
      connectionOptions.userActivities.compactMap({ $0.webpageURL }).first {
      options[.url] = url
    }
    if let response = connectionOptions.notificationResponse {
      options[.remoteNotification] = response.notification.request.content.userInfo
    }
    #if targetEnvironment(simulator)
    launchTrace("launching React Native in scene")
    #endif
    factory.startReactNative(withModuleName: "main", in: newWindow, launchOptions: options)
  }

  func scene(_ scene: UIScene, openURLContexts contexts: Set<UIOpenURLContext>) {
    for context in contexts {
      var options: [UIApplication.OpenURLOptionsKey: Any] = [
        .openInPlace: context.options.openInPlace
      ]
      if let source = context.options.sourceApplication { options[.sourceApplication] = source }
      _ = app?.application(UIApplication.shared, open: context.url, options: options)
    }
  }

  func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
    _ = app?.application(UIApplication.shared, continue: userActivity, restorationHandler: { _ in })
  }

  func sceneDidBecomeActive(_ scene: UIScene) {
    app?.applicationDidBecomeActive(UIApplication.shared)
  }

  func sceneWillResignActive(_ scene: UIScene) {
    app?.applicationWillResignActive(UIApplication.shared)
  }

  func sceneWillEnterForeground(_ scene: UIScene) {
    app?.applicationWillEnterForeground(UIApplication.shared)
  }

  func sceneDidEnterBackground(_ scene: UIScene) {
    app?.applicationDidEnterBackground(UIApplication.shared)
  }

  func sceneDidDisconnect(_ scene: UIScene) {
    if app?.window === window { app?.window = nil }
    window = nil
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
