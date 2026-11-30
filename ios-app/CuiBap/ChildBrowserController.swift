import UIKit
import WebKit

/// Cửa sổ phụ: nơi mở những gì trang gọi window.open() — bản in / PDF của Cùi Bắp, hoặc một trang muasamcong
/// mở ở "tab mới". Có nút Đóng, In / Lưu PDF và Chia sẻ. Cùi Bắp KHÔNG chạy ở đây (đoạn mã tiêm hỏi vai trò
/// của cửa sổ rồi mới chạy), nên cửa sổ chính không bị giành quyền.
final class ChildBrowserController: UIViewController, WKNavigationDelegate, WKUIDelegate {
    let webView: WKWebView
    private weak var owner: ShellViewController?
    private var titleWatch: NSKeyValueObservation?

    init(configuration: WKWebViewConfiguration, owner: ShellViewController) {
        // PHẢI dùng đúng cấu hình WebKit trao cho: cửa sổ mới chung phiên, chung kho dữ liệu với trang đã mở nó.
        webView = WKWebView(frame: .zero, configuration: configuration)
        self.owner = owner
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) { fatalError("ChildBrowserController chỉ dựng bằng mã") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        webView.navigationDelegate = self
        webView.uiDelegate = self
        webView.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(webView)
        let safe = view.safeAreaLayoutGuide
        NSLayoutConstraint.activate([
            webView.topAnchor.constraint(equalTo: safe.topAnchor),
            webView.leadingAnchor.constraint(equalTo: safe.leadingAnchor),
            webView.trailingAnchor.constraint(equalTo: safe.trailingAnchor),
            webView.bottomAnchor.constraint(equalTo: view.bottomAnchor)
        ])
        navigationItem.leftBarButtonItem = UIBarButtonItem(title: "Đóng", style: .done, target: self, action: #selector(close))
        let printItem = UIBarButtonItem(image: UIImage(systemName: "printer"), style: .plain, target: self, action: #selector(printPage))
        printItem.accessibilityLabel = "In hoặc lưu PDF"
        let shareItem = UIBarButtonItem(barButtonSystemItem: .action, target: self, action: #selector(sharePage))
        shareItem.accessibilityLabel = "Chia sẻ"
        navigationItem.rightBarButtonItems = [printItem, shareItem]
        titleWatch = webView.observe(\.title, options: [.new]) { [weak self] view, _ in
            DispatchQueue.main.async { self?.title = view.title?.isEmpty == false ? view.title : "Cùi Bắp" }
        }
        title = "Cùi Bắp"
    }

    @objc private func close() { dismiss(animated: true) }

    @objc private func printPage() { owner?.printContents(of: webView) }

    @objc private func sharePage() {
        // Trang có địa chỉ thật thì chia sẻ địa chỉ; bản in của Cùi Bắp (about:blank) thì chia sẻ bản PDF của trang.
        if let url = webView.url, url.scheme?.lowercased() == "https" { owner?.share([url]); return }
        webView.createPDF { [weak self] result in
            guard let self = self, case .success(let data) = result else { return }
            let name = (self.webView.title?.isEmpty == false ? self.webView.title! : "Cùi Bắp").replacingOccurrences(of: "/", with: "-")
            let file = FileManager.default.temporaryDirectory.appendingPathComponent("\(name).pdf")
            do { try data.write(to: file, options: .atomic); self.owner?.share([file]) } catch { /* không ghi được tệp tạm: bỏ qua */ }
        }
    }

    // MARK: WKNavigationDelegate

    func webView(_ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction, preferences: WKWebpagePreferences, decisionHandler: @escaping (WKNavigationActionPolicy, WKWebpagePreferences) -> Void) {
        if navigationAction.shouldPerformDownload { decisionHandler(.download, preferences); return }
        decisionHandler(.allow, preferences)
    }

    func webView(_ webView: WKWebView, decidePolicyFor navigationResponse: WKNavigationResponse, decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
        decisionHandler(navigationResponse.canShowMIMEType ? .allow : .download)
    }

    func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) { download.delegate = owner }
    func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) { download.delegate = owner }

    func webView(_ webView: WKWebView, didReceive challenge: URLAuthenticationChallenge, completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        TestMode.handle(challenge, completionHandler: completionHandler)
    }

    // MARK: WKUIDelegate

    func webViewDidClose(_ webView: WKWebView) { dismiss(animated: true) }

    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration, for navigationAction: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        // Cửa sổ phụ không mở thêm cửa sổ: đường dẫn "tab mới" được mở ngay tại đây.
        if navigationAction.request.url != nil { webView.load(navigationAction.request) }
        return nil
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
