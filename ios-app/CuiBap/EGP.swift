import Foundation
import UIKit
import WebKit

/// Hệ thống mạng đấu thầu quốc gia: hai tên miền (mới và cũ) chạy cùng một phần mềm.
enum EGP {
    static let hosts: Set<String> = ["muasamcong.mof.gov.vn", "muasamcong.mpi.gov.vn"]
    /// Trang Tra cứu › Lựa chọn nhà thầu — nơi app mở ra đầu tiên (đúng trang mà dấu trang của bản Safari mở).
    static let start = URL(string: "https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?render=search")!

    static func isEGP(host: String?) -> Bool {
        guard let host = host?.lowercased() else { return false }
        return hosts.contains(host)
    }

    static func isEGP(_ url: URL?) -> Bool {
        guard let url = url, url.scheme?.lowercased() == "https" else { return false }
        return isEGP(host: url.host)
    }
}

/// Chuỗi nhận dạng trình duyệt giống Safari trên cùng máy (WKWebView mặc định thiếu phần "Version/… Safari/…";
/// có trang dựa vào phần đó để nhận ra Safari).
enum SafariLikeUserAgent {
    static var applicationName: String {
        let parts = UIDevice.current.systemVersion.split(separator: ".")
        let version = parts.count >= 2 ? "\(parts[0]).\(parts[1])" : (parts.first.map(String.init) ?? "17") + ".0"
        // iPad xin "trang cho máy tính" như Safari của iPad (chuỗi kiểu máy Mac); iPhone giữ chuỗi di động.
        return UIDevice.current.userInterfaceIdiom == .pad ? "Version/\(version) Safari/605.1.15" : "Version/\(version) Mobile/15E148 Safari/604.1"
    }
}

/// Tệp web nằm trong gói app (thư mục Web): đoạn mã tiêm vào trang và tệp cuibap.js kèm theo.
enum BundledWeb {
    private static func text(_ name: String, _ ext: String) -> String? {
        guard let url = Bundle.main.url(forResource: name, withExtension: ext) ?? Bundle.main.url(forResource: name, withExtension: ext, subdirectory: "Web") else { return nil }
        return try? String(contentsOf: url, encoding: .utf8)
    }

    /// Đoạn mã tiêm vào cuối mỗi trang muasamcong (do safari/build.mjs sinh ra).
    static let bootstrap: String = text("nap-app", "js") ?? ""
    /// Tệp cuibap.js kèm theo app — dùng ở lần chạy đầu, khi máy chưa có bản lưu sẵn. Đọc khi cần (hơn 3 MB).
    static func seed() -> String? { text("cuibap", "js") }
    /// Kịch bản thử chạy trong trang (chỉ có trong bản dựng để thử trên máy mô phỏng).
    static func probe() -> String? { text("thu-nghiem", "js") }
}

/// Đưa một việc lên bộ điều khiển đang nằm trên cùng (hộp thoại, bảng chia sẻ…).
extension UIViewController {
    var topMost: UIViewController {
        var top = self
        while let next = top.presentedViewController, !next.isBeingDismissed { top = next }
        return top
    }
}

/// Ba hộp thoại của JavaScript (alert / confirm / prompt). WKWebView không tự hiện; không làm thì chúng im lặng.
/// Mỗi hàm BẢO ĐẢM gọi `done` đúng một lần — kể cả khi không hiện được hộp thoại (WebKit dừng app nếu bỏ quên).
enum ScriptDialogs {
    static func alert(on host: UIViewController, message: String, done: @escaping () -> Void) {
        guard host.viewIfLoaded?.window != nil else { done(); return }
        let box = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "OK", style: .default) { _ in done() })
        host.topMost.present(box, animated: true)
    }

    static func confirm(on host: UIViewController, message: String, done: @escaping (Bool) -> Void) {
        guard host.viewIfLoaded?.window != nil else { done(false); return }
        let box = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        box.addAction(UIAlertAction(title: "Huỷ", style: .cancel) { _ in done(false) })
        box.addAction(UIAlertAction(title: "OK", style: .default) { _ in done(true) })
        host.topMost.present(box, animated: true)
    }

    static func prompt(on host: UIViewController, message: String, defaultText: String?, done: @escaping (String?) -> Void) {
        guard host.viewIfLoaded?.window != nil else { done(nil); return }
        let box = UIAlertController(title: nil, message: message, preferredStyle: .alert)
        box.addTextField { $0.text = defaultText }
        box.addAction(UIAlertAction(title: "Huỷ", style: .cancel) { _ in done(nil) })
        box.addAction(UIAlertAction(title: "OK", style: .default) { [weak box] _ in done(box?.textFields?.first?.text ?? "") })
        host.topMost.present(box, animated: true)
    }
}

/// Chế độ thử (CHỈ có trong bản dựng Debug): mọi yêu cầu mạng của WKWebView đi qua một proxy trên máy thử, proxy đó
/// ánh xạ tên miền muasamcong và GitHub về máy chủ GIẢ LẬP và từ chối mọi tên miền khác — bài thử không bao giờ
/// chạm vào e-GP thật. Bật bằng tham số khởi chạy: -GSCBTestProxy 127.0.0.1:<cổng>.
struct TestMode {
    let proxyHost: String
    let proxyPort: UInt16

    static let current: TestMode? = {
        #if DEBUG
        guard let value = UserDefaults.standard.string(forKey: "GSCBTestProxy"), let colon = value.lastIndex(of: ":"),
              let port = UInt16(value[value.index(after: colon)...]), port > 0 else { return nil }
        return TestMode(proxyHost: String(value[..<colon]), proxyPort: port)
        #else
        return nil
        #endif
    }()

    /// Lời hỏi xác thực của máy chủ. App KHÔNG tự tin một chứng chỉ nào — kể cả ở chế độ thử: luôn để hệ điều hành thẩm định.
    /// (Bài thử trên máy mô phỏng đưa một gốc thử vào kho tin cậy của chính máy mô phỏng; lượt chạy 30/11/2026 cho thấy
    /// tự nhận chứng chỉ ở đây cũng không qua được bước thẩm định của hệ điều hành, nên cửa đó đã bỏ hẳn.)
    static func handle(_ challenge: URLAuthenticationChallenge, completionHandler: @escaping (URLSession.AuthChallengeDisposition, URLCredential?) -> Void) {
        log("hoi xac thuc: \(challenge.protectionSpace.host) \(challenge.protectionSpace.authenticationMethod)")
        completionHandler(.performDefaultHandling, nil)
    }

    /** Mô tả đầy đủ một lỗi mạng (kèm lỗi gốc bên dưới) — chỉ để ghi nhật ký của lượt thử. */
    static func describe(_ error: Error) -> String {
        let failure = error as NSError
        var parts = ["\(failure.domain) \(failure.code) \(failure.localizedDescription)"]
        for key in ["_kCFStreamErrorCodeKey", "_kCFStreamErrorDomainKey", "NSErrorFailingURLStringKey"] {
            if let value = failure.userInfo[key] { parts.append("\(key)=\(value)") }
        }
        if let under = failure.userInfo[NSUnderlyingErrorKey] as? NSError { parts.append("goc: \(under.domain) \(under.code) \(under.localizedDescription)") }
        return parts.joined(separator: " | ")
    }

    /// Nhật ký từng chặng của một lượt thử, ghi vào thư mục Documents của app để kịch bản trên máy thử đọc.
    static func log(_ line: String) {
        #if DEBUG
        guard current != nil, let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
        let file = dir.appendingPathComponent("giai-doan.txt")
        let text = "\(ISO8601DateFormatter().string(from: Date())) \(line)\n"
        if let handle = try? FileHandle(forWritingTo: file) { handle.seekToEndOfFile(); handle.write(Data(text.utf8)); try? handle.close() }
        else { try? Data(text.utf8).write(to: file) }
        #endif
    }

    static func writeResult(_ json: String) {
        #if DEBUG
        guard current != nil, let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
        try? Data(json.utf8).write(to: dir.appendingPathComponent("ket-qua.json"), options: .atomic)
        #endif
    }

    /// Lượt thử hỏng trước khi kịch bản trong trang kịp chạy (không mở được trang): ghi ngay lý do để máy thử khỏi chờ hết hạn.
    static func writeFailure(_ message: String) {
        #if DEBUG
        guard current != nil else { return }
        let data = (try? JSONSerialization.data(withJSONObject: ["ok": false, "error": message])) ?? Data("{\"ok\":false}".utf8)
        writeResult(String(decoding: data, as: UTF8.self))
        #endif
    }
}
