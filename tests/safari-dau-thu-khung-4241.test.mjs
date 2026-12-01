/* ============================================================================
 *  4.24.1 — BẢN SAFARI: dấu "đang thử dựng khung" không bị gỡ quá sớm
 *
 *  Trên Safari đời cũ (không có Navigation API), nếu trang e-GP dựng trong khung ẩn tự "nhảy ra" làm cả trang
 *  muasamcong tải lại thì lần chạm dấu trang kế tiếp phải vào chế độ hạn chế thay vì thử khung lần nữa. Dấu
 *  ghi trong sessionStorage cho biết điều đó. Từ 4.22.0 dấu bị gỡ NGAY khi phép dò báo khung dùng được; nhưng
 *  lệnh chuyển trang của khung chỉ có hiệu lực khi trang mới về tới — có khi sau đó cả giây. Khi thứ tự là
 *  "dò được → trang bị tải lại" thì dấu đã mất và phần mềm lặp vòng: chạm, tải lại, chạm, tải lại.
 *
 *  CI bắt được ngày 30/11/2026: cùng một commit, một lượt chạy đạt, một lượt hỏng ở kịch bản này. Tái hiện tại
 *  chỗ khi máy bận: 2/5 lần hỏng; sau khi sửa: 8/8 đạt. Phần chạy thật nằm ở tools/test/safari-app.mjs (kịch bản
 *  "Trang e-GP có mã chống nhúng khung — Safari đời cũ", có bước dựng đúng thứ tự gây lỗi một cách tất định).
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (...parts) => fs.readFileSync(new URL(parts.join('/'), root), 'utf8').replace(/\r\n/g, '\n');
const main = read('safari', 'src', '90-main.js');

test('dò được khung rồi vẫn giữ dấu một quãng; chỉ Safari có Navigation API mới gỡ ngay', () => {
  assert.match(main, /const BOOT_FLAG_GRACE_MS = 20_000;/);
  const settle = main.slice(main.indexOf('function settleBootFlag() {'), main.indexOf('/**', main.indexOf('function settleBootFlag() {')));
  assert.match(settle, /if \(NAV_API\) \{ setBootFlag\(false\); return; \}/, 'Safari mới đã có chốt chặn chuyển trang: không cần dấu');
  assert.match(settle, /TOP\.setTimeout\(\(\) => setBootFlag\(false\), wait\)/, 'trang còn sống qua quãng chờ thì dấu mới được gỡ');
  assert.match(settle, /OPTS\.flagGraceMs >= 0 \? OPTS\.flagGraceMs : BOOT_FLAG_GRACE_MS/, 'bài kiểm thử rút ngắn được quãng chờ');
});

test('chooseMode: cả nhánh dò được lẫn nhánh dò thất bại đều không gỡ dấu ngay', () => {
  const choose = main.slice(main.indexOf('async function chooseMode(background) {'), main.indexOf('async function boot() {'));
  assert.match(choose, /if \(probe\?\.ok && \(probe\.searchView \|\| probe\.resultsView\)\) \{ settleBootFlag\(\); return \{ ok: true, tabId: tab\.id \}; \}/);
  assert.match(choose, /await hub\.tabs\.remove\(tab\.id\);\n  settleBootFlag\(\);/);
  // Hai chỗ còn gỡ ngay: dấu vừa được dùng để vào chế độ hạn chế, và khung chưa hề được tạo.
  const immediate = [...choose.matchAll(/setBootFlag\(false\)/g)].length;
  assert.equal(immediate, 2, `${immediate} chỗ gỡ dấu ngay trong chooseMode`);
  assert.match(choose, /if \(previousAttemptKilledPage\(\)\) \{\n    setBootFlag\(false\);/);
  assert.match(choose, /catch \(error\) \{ setBootFlag\(false\); return \{ ok: false, reason: String\(error\?\.message \|\| error\) \}; \}/);
  // Dấu chỉ có nghĩa trong 3 phút và chỉ trên Safari đời cũ.
  assert.match(main, /if \(NAV_API\) return false;\n  try \{ const at = Number\(TOP\.sessionStorage\.getItem\(BOOT_FLAG\)\); return at > 0 && Date\.now\(\) - at < 180_000; \}/);
});

test('máy chủ giả lập dựng được đúng thứ tự gây lỗi (bustslow) và bài đầu-cuối có bước kiểm cho nó', () => {
  const mock = read('tools', 'test', 'mock-egp.mjs'), page = read('tools', 'test', 'mock-page.html'), e2e = read('tools', 'test', 'safari-app.mjs');
  assert.match(mock, /bust: Boolean\(CHAOS\.bust \|\| CHAOS\.bustslow\), bustslow: Number\(CHAOS\.bustslow\) \|\| 0/);
  assert.match(mock, /CHAOS\.bustslow && url\.searchParams\.has\('gscb_bust'\) \? Number\(CHAOS\.bustslow\) : 0/);
  assert.match(page, /CHAOS\.bustslow \? \(window\.self\.location\.search \? '&' : '\?'\) \+ 'gscb_bust=1' : ''/);
  assert.match(e2e, /chaos: 'autoload,bustslow=2500', opts: \{ noNavigationApi: true \}/);
  assert.match(e2e, /assert\.ok\(Number\(up\.flag\) > 0, 'lúc khung dựng xong dấu vẫn còn/);
  // Không nhận nhầm: trang bình thường thì dấu tự gỡ và lần chạm sau vẫn vào chế độ đầy đủ.
  assert.match(e2e, /opts: \{ noNavigationApi: true, flagGraceMs: 1500 \}/);
  assert.match(e2e, /assert\.equal\(st\.mode\.mode, 'frame'\);/);
});
