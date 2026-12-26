//  Giáo Sư Cùi Bắp — app iOS.
//
//  App là một VỎ GỐC quanh WKWebView (cùng nhân với Safari): mở trang muasamcong rồi chạy đúng tệp cuibap.js của
//  bản Safari trong trang đó. Toàn bộ giao diện và nghiệp vụ nằm ở tệp cuibap.js; phần Swift chỉ lo những việc
//  mà một trang web không tự làm được: mở là vào thẳng, in / lưu PDF, lưu tệp tải về, giữ màn hình sáng.
//  Xem ios-app/README.md.

import UIKit

@main
final class AppDelegate: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        true
    }

    func application(_ application: UIApplication, configurationForConnecting connectingSceneSession: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let configuration = UISceneConfiguration(name: "Default Configuration", sessionRole: connectingSceneSession.role)
        configuration.delegateClass = SceneDelegate.self
        return configuration
    }
}

final class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }
        let window = UIWindow(windowScene: windowScene)
        window.rootViewController = ShellViewController()
        window.makeKeyAndVisible()
        self.window = window
    }
}
