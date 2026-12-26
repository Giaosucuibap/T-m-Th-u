import Network
import UIKit
import WebKit

/// Cửa sổ chính của app: một WKWebView mở trang muasamcong, có đoạn mã nap-app.js tiêm vào cuối mỗi trang để chạy
/// Cùi Bắp ngay trong trang đó — đúng cách bản Safari chạy khi người dùng chạm dấu trang, chỉ khác là không ai phải chạm.
final class ShellViewController: UIViewController {
    private(set) var webView: WKWebView!
    private let splash = SplashView()
    private let awayBar = AwayBar()
    private var awayBarHeight: NSLayoutConstraint!
    private var urlWatch: NSKeyValueObservation?
    private var downloads: [ObjectIdentifier: URL] = [:]
    private var splashDeadline: DispatchWorkItem?
    private var probeStarted = false
    /// Chế độ thử được yêu cầu nhưng máy không đặt được proxy (iOS dưới 17): TUYỆT ĐỐI không tải trang nào — nếu tải,
    /// yêu cầu sẽ đi thẳng tới muasamcong thật.
    private var testProxyMissing = false

    // MARK: - Dựng giao diện

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(named: "NenKhoiDong") ?? .systemBackground

        webView = WKWebView(frame: .zero, configuration: makeConfiguration())
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.allowsBackForwardNavigationGestures = true          // vuốt từ mép trái = "về màn hình trước" của Cùi Bắp, như trong Safari
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.isOpaque = false
        webView.backgroundColor = .clear
        #if DEBUG
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        #endif

        awayBar.onHome = { [weak self] in self?.goHome() }
        for child in [awayBar, webView!, splash] as [UIView] {
            child.translatesAutoresizingMaskIntoConstraints = false
            view.addSubview(child)
        }
        let safe = view.safeAreaLayoutGuide
        awayBarHeight = awayBar.heightAnchor.constraint(equalToConstant: 0)
        NSLayoutConstraint.activate([
            awayBar.topAnchor.constraint(equalTo: safe.topAnchor),
            awayBar.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            awayBar.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            awayBarHeight,
            webView.topAnchor.constraint(equalTo: awayBar.bottomAnchor),
            webView.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: safe.bottomAnchor),
            splash.topAnchor.constraint(equalTo: view.topAnchor),
            splash.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            splash.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            splash.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        splash.onRetry = { [weak self] in self?.goHome() }

        // Người dùng đi sang một trang KHÔNG phải muasamcong (bấm một đường dẫn ra ngoài): app không có thanh địa chỉ,
        // nên hiện một thanh mảnh có nút quay về.
        urlWatch = webView.observe(\.url, options: [.new]) { [weak self] _, _ in
            DispatchQueue.main.async { self?.updateAwayBar() }
        }
        goHome()
    }

    private func makeConfiguration() -> WKWebViewConfiguration {
        let configuration = WKWebViewConfiguration()
        let store = WKWebsiteDataStore.default()                      // lưu bền: dữ liệu của Cùi Bắp (IndexedDB) còn qua các lần mở app
        #if DEBUG
        if let test = TestMode.current {
            if #available(iOS 17.0, *), let port = NWEndpoint.Port(rawValue: test.proxyPort) {
                store.proxyConfigurations = [ProxyConfiguration(httpCONNECTProxy: .hostPort(host: NWEndpoint.Host(test.proxyHost), port: port))]
                TestMode.log("che do thu: moi yeu cau di qua proxy \(test.proxyHost):\(test.proxyPort)")
            } else {
                testProxyMissing = true
            }
        }
        #endif
        configuration.websiteDataStore = store
        configuration.applicationNameForUserAgent = SafariLikeUserAgent.applicationName
        configuration.allowsInlineMediaPlayback = true

        let content = configuration.userContentController
        // window.print() không làm gì trong WKWebView: chuyển thành lời nhờ phần gốc mở bảng In của hệ điều hành.
        content.addUserScript(WKUserScript(source: "window.print = function () { try { window.webkit.messageHandlers.gscb.postMessage({ type: 'in' }); } catch (e) {} };",
                                           injectionTime: .atDocumentStart, forMainFrameOnly: true))
        content.addUserScript(WKUserScript(source: BundledWeb.bootstrap, injectionTime: .atDocumentEnd, forMainFrameOnly: true))
        content.addScriptMessageHandler(self, contentWorld: .page, name: "gscb")
        return configuration
    }

    // MARK: - Điều hướng

    private func goHome() {
        if testProxyMissing {
            splash.showFailure(title: "Chế độ thử cần iOS 17 trở lên", detail: "Máy này không đặt được proxy cho WKWebView nên app không tải trang nào.")
            TestMode.writeResult("{\"ok\":false,\"error\":\"chế độ thử cần iOS 17 trở lên (không đặt được proxy)\"}")
            return
        }
        splash.show(status: "Đang mở trang muasamcong…")
        webView.load(URLRequest(url: EGP.start, cachePolicy: .useProtocolCachePolicy, timeoutInterval: 40))
    }

    private func updateAwayBar() {
        let url = webView.url
        let away = url != nil && url?.scheme?.lowercased() != "about" && !EGP.isEGP(url)
        awayBar.setHost(url?.host ?? "")
        guard (awayBarHeight.constant > 0) != away else { return }
        awayBarHeight.constant = away ? 48 : 0
        awayBar.isHidden = !away
        UIView.animate(withDuration: 0.2) { self.view.layoutIfNeeded() }
    }

    /// Màn chờ của app nhường chỗ khi Cùi Bắp báo giao diện đã lên; nếu sau một quãng vẫn chưa thấy báo (tệp không chạy
    /// được, trang lạ) thì cũng gỡ, để người dùng thấy trang đang có gì.
    private func armSplashDeadline(seconds: TimeInterval) {
        splashDeadline?.cancel()
        let work = DispatchWorkItem { [weak self] in self?.splash.hide() }
        splashDeadline = work
        DispatchQueue.main.asyncAfter(deadline: .now() + seconds, execute: work)
    }

    // MARK: - Tệp tải về, chia sẻ, in

    func share(_ items: [Any]) {
        let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
        let host = topMost
        if let popover = sheet.popoverPresentationController {         // iPad: bảng chia sẻ là một ô nổi, phải có chỗ neo
            popover.sourceView = host.view
            popover.sourceRect = CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 0, height: 0)
            popover.permittedArrowDirections = []
        }
        host.present(sheet, animated: true)
    }

    func printContents(of target: WKWebView) {
        let controller = UIPrintInteractionController.shared
        let info = UIPrintInfo(dictionary: nil)
        info.jobName = target.title?.isEmpty == false ? target.title! : "Giáo Sư Cùi Bắp"
        info.outputType = .general
        controller.printInfo = info
        controller.printFormatter = target.viewPrintFormatter()
        let host = topMost
        if UIDevice.current.userInterfaceIdiom == .pad {
            controller.present(from: CGRect(x: host.view.bounds.midX, y: host.view.bounds.midY, width: 0, height: 0), in: host.view, animated: true, completionHandler: nil)
        } else {
            controller.present(animated: true, completionHandler: nil)
        }
    }

    // MARK: - Chế độ thử (chỉ bản Debug)

    /// Sau khi Cùi Bắp báo sẵn sàng: chạy kịch bản thử trong trang rồi ghi kết quả ra tệp cho máy thử đọc.
    private func runProbeIfTesting() {
        #if DEBUG
        guard TestMode.current != nil, !probeStarted, let probe = BundledWeb.probe() else { return }
        probeStarted = true
        TestMode.log("bat dau kich ban thu trong trang")
        webView.callAsyncJavaScript(probe, arguments: [:], in: nil, in: .page) { result in
            switch result {
            case .success(let value):
                TestMode.log("kich ban thu xong")
                TestMode.writeResult((value as? String) ?? "{\"ok\":false,\"error\":\"kịch bản thử không trả về chuỗi\"}")
            case .failure(let error):
                TestMode.log("kich ban thu hong: \(error.localizedDescription)")
                let text = String(describing: error).replacingOccurrences(of: "\\", with: "\\\\").replacingOccurrences(of: "\"", with: "'").replacingOccurrences(of: "\n", with: " ")
                TestMode.writeResult("{\"ok\":false,\"error\":\"\(text)\"}")
            }
        }
        #endif
    }
}

// MARK: - Tin nhắn từ trang (window.webkit.messageHandlers.gscb)

extension ShellViewController: WKScriptMessageHandlerWithReply {
    func userContentController(_ userContentController: WKUserContentController, didReceive message: WKScriptMessage, replyHandler: @escaping (Any?, String?) -> Void) {
        // Chỉ nghe khung chính của một trang muasamcong (cửa sổ in mở từ trang đó cũng mang nguồn gốc muasamcong).
        guard message.frameInfo.isMainFrame, EGP.isEGP(host: message.frameInfo.securityOrigin.host),
              let body = message.body as? [String: Any], let type = body["type"] as? String else {
            replyHandler(nil, "app không nhận tin từ trang này")
            return
        }
        let fromMain = message.webView === webView
        switch type {
        case "vai-tro":
            replyHandler(fromMain ? "chinh" : "phu", nil)
        case "seed":
            guard fromMain else { replyHandler(nil, "chỉ cửa sổ chính được nhận tệp kèm theo"); return }
            TestMode.log("trang xin tep kem theo app")
            DispatchQueue.global(qos: .userInitiated).async {
                let text = BundledWeb.seed()
                DispatchQueue.main.async {
                    if let text = text { replyHandler(text, nil) } else { replyHandler(nil, "app không kèm tệp cuibap.js") }
                }
            }
        case "san-sang":
            guard fromMain else { replyHandler(false, nil); return }
            TestMode.log("cui bap bao san sang: \(body["version"] ?? "?") \(body["build"] ?? "?")")
            splashDeadline?.cancel()
            splash.hide()
            replyHandler(true, nil)
            runProbeIfTesting()
        case "giu-thuc":
            guard fromMain else { replyHandler(false, nil); return }
            UIApplication.shared.isIdleTimerDisabled = (body["on"] as? Bool) ?? false
            replyHandler(true, nil)
        case "in":
            if let target = message.webView { printContents(of: target) }
            replyHandler(true, nil)
        default:
            replyHandler(nil, "app không hiểu lời nhờ \(type)")
        }
    }
}

// MARK: - WKNavigationDelegate

extension ShellViewController: WKNavigationDelegate {
    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, preferences: WKWebpagePreferences, decisionHandler: @escaping (WKNavigationActionPolicy, WKWebpagePreferences) -> Void) {
        if navigationAction.shouldPerformDownload { decisionHandler(.download, preferences); return }
        guard let url = navigationAction.request.url, let scheme = url.scheme?.lowercased() else { decisionHandler(.cancel, preferences); return }
        // Đường dẫn gọi điện, thư, bản đồ, app khác: giao cho hệ điều hành.
        if !["http", "https", "about", "blob", "data", "javascript"].contains(scheme) {
            // Nút "Mở bot trong Telegram" (tg://) nằm trong khung của Cùi Bắp, không phải khung chính: người dùng tự chạm thì vẫn mở ứng dụng.
            if (navigationAction.targetFrame?.isMainFrame ?? true) || (scheme == "tg" && navigationAction.navigationType == .linkActivated) { UIApplication.shared.open(url) }
            decisionHandler(.cancel, preferences)
            return
        }
        decisionHandler(.allow, preferences)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        if let http = navigationResponse.response as? HTTPURLResponse, let disposition = http.value(forHTTPHeaderField: "Content-Disposition"), disposition.lowercased().hasPrefix("attachment") {
            decisionHandler(.download)
            return
        }
        decisionHandler(navigationResponse.canShowMIMEType ? .allow : .download)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = self }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = self }

    func webView(_ webView: WKWebView, didReceive challenge: URLAuthenticationChallenge, completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        TestMode.handle(challenge, completionHandler: completionHandler)
    }

    func webView(_ webView: WKWebView, didCommit navigation: WKNavigation!) {
        probeStarted = false
        updateAwayBar()
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        TestMode.log("trang tai xong: \(webView.url?.absoluteString ?? "?")")
        updateAwayBar()
        if EGP.isEGP(webView.url) { armSplashDeadline(seconds: 10) } else { splash.hide() }
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let failure = error as NSError
        // Bị một lệnh chuyển trang khác chen vào, hoặc trang hoá ra là một tệp tải về: không phải lỗi.
        if failure.domain == NSURLErrorDomain && failure.code == NSURLErrorCancelled { return }
        if failure.domain == "WebKitErrorDomain" && (failure.code == 102 || failure.code == 204) { return }
        TestMode.log("khong mo duoc trang: \(TestMode.describe(error))")
        // Chỉ che màn hình khi chưa có trang nào để xem; đang ở trong Cùi Bắp mà một lần chuyển trang hỏng thì để yên.
        if webView.url == nil || splash.isShowing {
            splash.showFailure(title: "Không mở được trang muasamcong", detail: "\(failure.localizedDescription)\nKiểm tra mạng rồi bấm Thử lại.")
            TestMode.writeFailure("không mở được trang muasamcong: \(TestMode.describe(error))")
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // iOS thu hồi bộ nhớ của trang khi app nằm nền lâu: nạp lại trang, Cùi Bắp tự mở lại từ bản lưu sẵn.
        TestMode.log("tien trinh trang bi thu hoi: nap lai")
        if testProxyMissing { return }
        if webView.url != nil { webView.reload() } else { goHome() }
    }
}

// MARK: - WKUIDelegate

extension ShellViewController: WKUIDelegate {
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        // Đường dẫn ra ngoài muasamcong: mở bằng Safari. Còn lại (bản in của Cùi Bắp, một trang muasamcong mở ở cửa sổ mới):
        // mở một cửa sổ phụ ngay trong app, có nút Đóng, In / Lưu PDF, Chia sẻ.
        if let url = navigationAction.request.url, let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https", !EGP.isEGP(url) {
            UIApplication.shared.open(url)
            return nil
        }
        let child = ChildBrowserController(configuration: configuration, owner: self)
        let wrapper = UINavigationController(rootViewController: child)
        wrapper.modalPresentationStyle = .fullScreen
        topMost.present(wrapper, animated: true)
        return child.webView
    }

    func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
        ScriptDialogs.alert(on: self, message: message, done: completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
        ScriptDialogs.confirm(on: self, message: message, done: completionHandler)
    }

    func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?, initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
        ScriptDialogs.prompt(on: self, message: prompt, defaultText: defaultText, done: completionHandler)
    }
}

// MARK: - WKDownloadDelegate

extension ShellViewController: WKDownloadDelegate {
    func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String, completionHandler: @escaping (URL?) -> Void) {
        // Mỗi tệp một thư mục tạm riêng: giữ đúng tên tệp, không đè lên tệp trùng tên của lần trước.
        let folder = FileManager.default.temporaryDirectory.appendingPathComponent("tai-ve-\(UUID().uuidString)", isDirectory: true)
        do { try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true) } catch { completionHandler(nil); return }
        let name = suggestedFilename.isEmpty ? "tep-tai-ve" : suggestedFilename.replacingOccurrences(of: "/", with: "-")
        let file = folder.appendingPathComponent(name)
        downloads[ObjectIdentifier(download)] = file
        completionHandler(file)
    }

    func downloadDidFinish(_ download: WKDownload) {
        guard let file = downloads.removeValue(forKey: ObjectIdentifier(download)) else { return }
        share([file])                                                // bảng chia sẻ: Lưu vào Tệp, gửi Zalo, AirDrop…
    }

    func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
        downloads.removeValue(forKey: ObjectIdentifier(download))
        ScriptDialogs.alert(on: self, message: "Không tải được tệp: \(error.localizedDescription)", done: {})
    }
}

// MARK: - Màn chờ và thanh quay về

/// Màn chờ của app: hiện trong lúc trang muasamcong đang tải, và khi không mở được trang (kèm nút Thử lại).
final class SplashView: UIView {
    var onRetry: (() -> Void)?
    private let titleLabel = UILabel()
    private let statusLabel = UILabel()
    private let spinner = UIActivityIndicatorView(style: .medium)
    private let retryButton = UIButton(type: .system)
    private(set) var isShowing = true

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = UIColor(named: "NenKhoiDong") ?? .systemBackground
        titleLabel.text = "Giáo Sư Cùi Bắp"
        titleLabel.font = .systemFont(ofSize: 22, weight: .bold)
        titleLabel.textColor = UIColor(named: "AccentColor") ?? .systemTeal
        titleLabel.textAlignment = .center
        statusLabel.font = .systemFont(ofSize: 16)
        statusLabel.textColor = .secondaryLabel
        statusLabel.textAlignment = .center
        statusLabel.numberOfLines = 0
        retryButton.setTitle("Thử lại", for: .normal)
        retryButton.titleLabel?.font = .systemFont(ofSize: 17, weight: .semibold)
        retryButton.isHidden = true
        retryButton.addTarget(self, action: #selector(retry), for: .touchUpInside)
        let stack = UIStackView(arrangedSubviews: [titleLabel, statusLabel, spinner, retryButton])
        stack.axis = .vertical
        stack.alignment = .center
        stack.spacing = 14
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        NSLayoutConstraint.activate([
            stack.centerXAnchor.constraint(equalTo: centerXAnchor),
            stack.centerYAnchor.constraint(equalTo: centerYAnchor),
            stack.leadingAnchor.constraint(greaterThanOrEqualTo: leadingAnchor, constant: 24),
            stack.trailingAnchor.constraint(lessThanOrEqualTo: trailingAnchor, constant: -24),
            retryButton.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
            retryButton.widthAnchor.constraint(greaterThanOrEqualToConstant: 120)
        ])
        isAccessibilityElement = false
    }

    required init?(coder: NSCoder) { fatalError("SplashView chỉ dựng bằng mã") }

    func show(status: String) {
        titleLabel.text = "Giáo Sư Cùi Bắp"
        statusLabel.text = status
        retryButton.isHidden = true
        spinner.startAnimating()
        isShowing = true
        isHidden = false
        alpha = 1
    }

    func showFailure(title: String, detail: String) {
        titleLabel.text = title
        statusLabel.text = detail
        spinner.stopAnimating()
        retryButton.isHidden = false
        isShowing = true
        isHidden = false
        alpha = 1
    }

    func hide() {
        guard isShowing else { return }
        isShowing = false
        spinner.stopAnimating()
        UIView.animate(withDuration: 0.2, animations: { self.alpha = 0 }, completion: { _ in if !self.isShowing { self.isHidden = true } })
    }

    @objc private func retry() { onRetry?() }
}

/// Thanh mảnh hiện khi người dùng đang ở một trang ngoài muasamcong: cho biết đang ở đâu và có nút quay về.
final class AwayBar: UIView {
    var onHome: (() -> Void)?
    private let hostLabel = UILabel()
    private let homeButton = UIButton(type: .system)

    override init(frame: CGRect) {
        super.init(frame: frame)
        backgroundColor = .secondarySystemBackground
        clipsToBounds = true
        isHidden = true
        homeButton.setTitle("‹ Về Cùi Bắp", for: .normal)
        homeButton.titleLabel?.font = .systemFont(ofSize: 16, weight: .semibold)
        homeButton.addTarget(self, action: #selector(home), for: .touchUpInside)
        hostLabel.font = .systemFont(ofSize: 14)
        hostLabel.textColor = .secondaryLabel
        hostLabel.lineBreakMode = .byTruncatingMiddle
        hostLabel.textAlignment = .right
        for child in [homeButton, hostLabel] as [UIView] {
            child.translatesAutoresizingMaskIntoConstraints = false
            addSubview(child)
        }
        NSLayoutConstraint.activate([
            homeButton.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 12),
            homeButton.centerYAnchor.constraint(equalTo: centerYAnchor),
            homeButton.heightAnchor.constraint(greaterThanOrEqualToConstant: 44),
            hostLabel.trailingAnchor.constraint(equalTo: trailingAnchor, constant: -12),
            hostLabel.centerYAnchor.constraint(equalTo: centerYAnchor),
            hostLabel.leadingAnchor.constraint(greaterThanOrEqualTo: homeButton.trailingAnchor, constant: 12)
        ])
    }

    required init?(coder: NSCoder) { fatalError("AwayBar chỉ dựng bằng mã") }

    func setHost(_ host: String) { hostLabel.text = host }

    @objc private func home() { onHome?() }
}
