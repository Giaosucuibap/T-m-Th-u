/* 4.25.0 — APP iOS (thư mục ios-app): vỏ gốc quanh WKWebView chạy đúng tệp cuibap.js của bản Safari.
 *
 * Mã Swift chỉ biên dịch được trên máy Mac (CI: .github/workflows/app-ios.yml dựng và chạy trên máy mô phỏng iPad).
 * Bài này giữ những điều KHÔNG ĐƯỢC SAI mà đọc mã là kiểm được, trên mọi máy:
 *   - app chỉ nghe lời nhắn từ khung chính của trang muasamcong; chỉ cửa sổ chính nhận tệp kèm theo;
 *   - chế độ thử (đi qua proxy, nhận chứng chỉ tự ký) không thể có trong bản phát hành, và không bao giờ tải trang
 *     khi không đặt được proxy (nếu tải thì yêu cầu đi thẳng tới muasamcong thật);
 *   - đoạn mã tiêm chỉ chạy trên muasamcong, ở khung chính, ở cửa sổ chính;
 *   - quy trình TestFlight không để lộ bí mật và không chạy khi thiếu bí mật.
 * Phần chạy trong trang được thử trong WebKit thật ở tools/test/safari-app.mjs (kịch bản "APP iOS"). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NAP_VERSION, appBootstrap, loaderCore, userscriptFiles } from '../safari/build.mjs';
import { decodePng, encodeRgbPng } from '../ios-app/scripts/tao-bieu-tuong.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const shell = read('ios-app/CuiBap/ShellViewController.swift');
const child = read('ios-app/CuiBap/ChildBrowserController.swift');
const common = read('ios-app/CuiBap/EGP.swift');
const plist = read('ios-app/CuiBap/Info.plist');
const project = read('ios-app/project.yml');
const SWIFT = [shell, child, common, read('ios-app/CuiBap/AppDelegate.swift')].join('\n');

test('đoạn mã app tiêm vào trang: chỉ chạy ở khung chính của trang muasamcong, hỏi vai trò cửa sổ rồi mới mở, dùng đúng bộ nạp đời 2', () => {
  const boot = appBootstrap();
  assert.doesNotThrow(() => new Function(boot));
  const guards = ['if (window.top !== window) return;', "if (!/^muasamcong\\.(mof|mpi)\\.gov\\.vn$/.test(location.hostname)) return;", 'if (window.__GSCB_APP__) return;'];
  let at = -1;
  for (const guard of guards) { const next = boot.indexOf(guard); assert.ok(next > at, `thiếu hoặc sai thứ tự: ${guard}`); at = next; }
  assert.ok(boot.indexOf('window.__GSCB_APP__ = {') > at, 'đặt dấu của app SAU ba chốt');
  assert.ok(boot.includes(loaderCore()), 'dùng đúng bộ nạp đời 2');
  assert.match(boot, /ask\('vai-tro'\)\.then\(function \(role\) \{\s+if \(role !== 'chinh'\) return;\s+main\(location\.href, \{ seed: function \(\) \{ return ask\('seed'\); \} \}\);/);
  assert.ok(boot.includes(`nap: '${NAP_VERSION}'`));
  // App dùng CHUNG phần "nút nổi + tự mở" với bản tự mở: cách mở ghi là 'app', có tệp kèm theo; bấm Ẩn rồi thì không tự mở lại
  // sau mỗi lần chuyển trang (người dùng cần dùng được trang muasamcong), và có nút nổi để quay lại.
  const { user } = userscriptFiles();
  const mainOf = (text) => text.slice(text.indexOf('function main(startHref, extra) {'), text.indexOf("if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();"));
  assert.ok(mainOf(boot).length > 4000 && mainOf(user).length > 4000);
  assert.equal(mainOf(boot).replace("{ k: 'app' }", "{ k: 'tu-mo' }"), mainOf(user), 'hai nơi khác nhau đúng một chỗ: cách mở');
  assert.match(mainOf(boot), /var open = function \(\) \{ var o = \{ k: 'app' \}; if \(extra && typeof extra\.seed === 'function'\) o\.seed = extra\.seed; nap\(o\); \};/);
  assert.match(mainOf(boot), /if \(!must && \(policy\(\) !== 'luon' \|\| read\('sessionStorage', KEY\.rest\)\)\) return;/, 'tôn trọng "vừa bấm Ẩn" và "chỉ hiện nút"');
  assert.match(mainOf(boot), /host\.id = 'gscb-nut';/);
  assert.ok(boot.indexOf("ask('vai-tro')") > boot.indexOf('function main(startHref, extra) {'), 'hỏi vai trò cửa sổ TRƯỚC khi gọi main');
  assert.equal((boot.match(/\bmain\(/g) || []).length, 2, 'main chỉ được gọi ở một chỗ (sau khi biết là cửa sổ chính)');
});

test('phần gốc chỉ nghe khung chính của trang muasamcong; tệp kèm theo, "sẵn sàng", giữ máy thức chỉ dành cho cửa sổ chính', () => {
  const handler = shell.slice(shell.indexOf('extension ShellViewController: WKScriptMessageHandlerWithReply'), shell.indexOf('// MARK: - WKNavigationDelegate'));
  assert.match(handler, /guard message\.frameInfo\.isMainFrame, EGP\.isEGP\(host: message\.frameInfo\.securityOrigin\.host\),/);
  assert.ok(handler.indexOf('guard message.frameInfo.isMainFrame') < handler.indexOf('switch type'), 'kiểm nguồn gốc TRƯỚC khi xét lời nhắn');
  for (const type of ['seed', 'san-sang', 'giu-thuc']) {
    const block = handler.slice(handler.indexOf(`case "${type}":`), handler.indexOf('case "', handler.indexOf(`case "${type}":`) + 8));
    assert.match(block, /guard fromMain else \{/, `${type}: chỉ cửa sổ chính`);
  }
  assert.match(handler, /let fromMain = message\.webView === webView/);
  // Mọi nhánh đều trả lời (WebKit dừng app nếu bỏ quên replyHandler).
  assert.match(handler, /default:\s+replyHandler\(nil, /);
  assert.match(common, /static let hosts: Set<String> = \["muasamcong\.mof\.gov\.vn", "muasamcong\.mpi\.gov\.vn"\]/);
  assert.match(common, /url\.scheme\?\.lowercased\(\) == "https"/, 'chỉ nhận https');
});

test('chế độ thử chỉ có trong bản Debug; không đặt được proxy thì không tải trang nào', () => {
  const mode = common.slice(common.indexOf('struct TestMode'), common.length);
  assert.match(mode, /static let current: TestMode\? = \{\s+#if DEBUG[\s\S]+?#else\s+return nil\s+#endif\s+\}\(\)/, 'bản phát hành luôn trả nil');
  // App KHÔNG tự tin một chứng chỉ nào, kể cả ở chế độ thử: mọi lời hỏi xác thực giao cho hệ điều hành thẩm định.
  const trust = mode.slice(mode.indexOf('static func handle('), mode.indexOf('static func describe('));
  assert.match(trust, /\{\s+log\([^\n]+\)\s+completionHandler\(\.performDefaultHandling, nil\)\s+\}/);
  assert.doesNotMatch(SWIFT, /URLCredential\(|\.useCredential|serverTrust|SecTrust/, 'không có chỗ nào trong app tự nhận chứng chỉ');
  // Ghi kết quả hỏng sớm (để máy thử khỏi chờ hết hạn) cũng chỉ có trong bản Debug.
  assert.match(mode, /static func writeFailure\(_ message: String\) \{\s+#if DEBUG\s+guard current != nil else \{ return \}[\s\S]+?#endif\s+\}/);
  // proxyConfigurations chỉ đặt trong #if DEBUG; thiếu proxy → goHome dừng lại, không gọi webView.load.
  const config = shell.slice(shell.indexOf('private func makeConfiguration()'), shell.indexOf('// MARK: - Điều hướng'));
  assert.match(config, /#if DEBUG\s+if let test = TestMode\.current \{[\s\S]+?store\.proxyConfigurations = \[[\s\S]+?\} else \{\s+testProxyMissing = true\s+\}\s+\}\s+#endif/);
  const home = shell.slice(shell.indexOf('private func goHome()'), shell.indexOf('private func updateAwayBar()'));
  assert.ok(home.indexOf('if testProxyMissing {') >= 0 && home.indexOf('if testProxyMissing {') < home.indexOf('webView.load('), 'kiểm trước khi tải');
  assert.match(home, /if testProxyMissing \{[\s\S]+?return\s+\}/);
  assert.match(shell, /func webViewWebContentProcessDidTerminate[\s\S]+?if testProxyMissing \{ return \}/);
  assert.equal((shell.match(/webView\.load\(/g) || []).length, 1, 'chỉ một chỗ tải trang đầu');
});

test('app mở đúng trang tra cứu của muasamcong và không chứa địa chỉ nào khác', () => {
  assert.match(common, /static let start = URL\(string: "https:\/\/muasamcong\.mof\.gov\.vn\/vi\/web\/guest\/contractor-selection\?render=search"\)!/);
  const urls = SWIFT.match(/https?:\/\/[^\s"')]+/g) || [];
  assert.deepEqual([...new Set(urls)].filter((u) => !/^https:\/\/muasamcong\.mof\.gov\.vn\//.test(u)), []);
  assert.doesNotMatch(SWIFT, /UserDefaults[\s\S]{0,80}set\(/, 'app không tự ghi cấu hình');
});

test('Info.plist: tên hiển thị, cảnh, ba lời xin quyền viết cho người đọc, không khai mã hoá riêng', () => {
  assert.match(plist, /<key>CFBundleDisplayName<\/key>\s*<string>Cùi Bắp<\/string>/);
  assert.match(plist, /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/);
  assert.match(plist, /<key>UIApplicationSceneManifest<\/key>/);
  for (const key of ['NSCameraUsageDescription', 'NSMicrophoneUsageDescription', 'NSPhotoLibraryUsageDescription']) assert.match(plist, new RegExp(`<key>${key}</key>\\s*<string>[^<]{30,}</string>`), key);
  assert.doesNotMatch(plist, /NSAllowsArbitraryLoads/, 'không nới bảo mật đường truyền');
  assert.match(read('ios-app/CuiBap/Resources/PrivacyInfo.xcprivacy'), /<key>NSPrivacyTracking<\/key>\s*<false\/>/);
});

test('dự án: cùng mức iOS tối thiểu với bản Safari (16.4); tệp web kèm theo không nằm trong kho mà sinh lại mỗi lần dựng', () => {
  assert.match(project, /deploymentTarget:\s+iOS: "16\.4"/);
  assert.match(read('safari/README.md'), /Mức Safari tối thiểu là 16\.4/);
  assert.match(project, /PRODUCT_BUNDLE_IDENTIFIER: vn\.giaosucuibap\.app/);
  const ignore = read('ios-app/.gitignore');
  assert.match(ignore, /^CuiBap\/Resources\/Web\/$/m);
  assert.match(ignore, /^\*\.xcodeproj$/m);
});

test('biểu tượng app: 1024×1024, PNG RGB không có kênh trong suốt (App Store từ chối biểu tượng có alpha)', () => {
  const icon = decodePng(fs.readFileSync(path.join(ROOT, 'ios-app/CuiBap/Resources/Assets.xcassets/AppIcon.appiconset/bieu-tuong-1024.png')));
  assert.deepEqual([icon.width, icon.height, icon.channels], [1024, 1024, 3]);
  // Bộ mã hoá tự viết: ảnh RGBA nửa trong suốt được trộn lên nền trắng, đọc lại đúng từng điểm ảnh.
  const pixels = Buffer.from([255, 0, 0, 255, 0, 0, 255, 128, 0, 0, 0, 0, 10, 20, 30, 255]);
  const back = decodePng(encodeRgbPng({ width: 2, height: 2, channels: 4, pixels }));
  assert.deepEqual([...back.pixels], [255, 0, 0, 127, 127, 255, 255, 255, 255, 10, 20, 30]);
});

test('quy trình chạy thử trên máy mô phỏng: không cần bí mật nào; quy trình TestFlight: chỉ chạy tay, dừng ngay khi thiếu bí mật, xoá khoá sau khi xong', () => {
  const sim = read('.github/workflows/app-ios.yml'), flight = read('.github/workflows/app-ios-testflight.yml');
  assert.doesNotMatch(sim, /secrets\./);
  assert.match(sim, /permissions:\s+contents: read/);
  assert.match(sim, /node ios-app\/scripts\/thu-may-mo-phong\.mjs/);
  assert.match(flight, /^on:\s+workflow_dispatch:\s*$/m);
  assert.doesNotMatch(flight, /\n {2}(push|pull_request|schedule):/, 'không tự chạy');
  assert.match(flight, /permissions:\s+contents: read/);
  const steps = flight.slice(flight.indexOf('steps:'));
  assert.ok(steps.indexOf('Kiểm đủ bốn bí mật') < steps.indexOf('actions/checkout'), 'kiểm bí mật là bước đầu tiên');
  assert.match(steps, /if: always\(\)\s+run: rm -rf "\$RUNNER_TEMP\/khoa"/);
  assert.doesNotMatch(flight, /echo[^\n]*\$\{?ASC_KEY_P8/, 'không in khoá ra nhật ký');
  // Kịch bản máy mô phỏng: mọi tên miền thật đều phải qua proxy ánh xạ; không có lệnh nào gọi thẳng ra muasamcong.
  const run = read('ios-app/scripts/thu-may-mo-phong.mjs');
  assert.match(run, /'-GSCBTestProxy', `127\.0\.0\.1:\$\{proxy\.port\}`/);
  assert.match(run, /const strange = \[\.\.\.proxy\.refused\]\.filter\(\(host\) => host !== 'raw\.githubusercontent\.com'\);\s+assert\.deepEqual\(strange, \[\]\);\s+assert\.ok\(proxy\.connected\.has\('muasamcong\.mof\.gov\.vn'\)/);
  // Gốc thử chỉ được đưa vào kho tin cậy của MÁY MÔ PHỎNG.
  assert.match(run, /must\('xcrun', \['simctl', 'keychain', UDID, 'add-root-cert', path\.join\(pki, 'goc\.pem'\)\]\);/);
  // Chứng chỉ thử: mọi trường nằm trong tệp cấu hình riêng (không -addext — OpenSSL 1.1.1 trên máy macOS của CI nhân đôi
  // trường basicConstraints), và được tự kiểm TRƯỚC khi dựng app.
  assert.deepEqual(run.split('\n').filter((line) => line.includes("'-addext'")).map((line) => line.includes("'/CN=doi chung'")), [true], 'chỉ dòng ĐỐI CHỨNG còn dùng -addext');
  assert.match(run, /'req', '-x509', '-config', pem\('goc\.cnf'\)/);
  assert.match(run, /'-extfile', pem\('may-chu\.cnf'\), '-extensions', 'v3_may_chu'/);
  assert.match(run, /'security', \['verify-cert', '-c', pem\('may-chu\.pem'\), '-r', pem\('goc\.pem'\), '-p', 'ssl', '-n', host, '-L'\]/);
  assert.ok(run.indexOf('for (const line of verifyTestPki())') > 0 && run.indexOf('for (const line of verifyTestPki())') < run.indexOf("stage('Sinh dự án Xcode"), 'tự kiểm chứng chỉ trước khi dựng');
  assert.doesNotMatch(run, /security add-trusted-cert|sudo /, 'không đụng tới kho tin cậy của máy dựng');
  assert.doesNotMatch(run, /curl|fetch\(/);
});
