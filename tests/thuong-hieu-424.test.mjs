/* ============================================================================
 *  4.24.0 — LOGO VÀ TÊN CÔNG TY CỦA NGƯỜI DÙNG (lib/company-brand.js)
 *
 *  Mục nạp logo có từ lâu nhưng logo chỉ làm hình chìm, và hình chìm bị tắt từ 4.18.0: nạp xong
 *  không thấy logo ở đâu. Từ 4.24.0 logo và tên công ty hiện ở đầu thanh điều hướng, trang chủ,
 *  cửa sổ bật lên, đầu bản in và màn chờ của bản Safari. Bài này kiểm phần hàm thuần và việc nối dây.
 *  Dữ liệu thử là công ty GIẢ ĐỊNH — không dùng tên công ty thật nào.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BRAND_KEY, MIRROR_KEY, MIRROR_MAX, isLogoUrl, cleanName, shortName, normalizeBrand, readMirror, writeMirror, loadBrand, watchBrand,
  thumbSize, contentBox, brandBlockHtml, brandLabel, makeThumb, ensureThumb } from '../GiaoSuCuiBap/lib/company-brand.js';
import { brandHeadHtml, snapshotHtml } from '../GiaoSuCuiBap/lib/print.js';

const read = (...parts) => fs.readFileSync(new URL(`../${parts.join('/')}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const PNG = `data:image/png;base64,${'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='}`;
const store = (initial = {}) => { const map = new Map(Object.entries(initial)); return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map }; };

test('chỉ nhận ảnh điểm dạng data URL: không SVG, không đường dẫn ngoài, không javascript:', () => {
  assert.equal(isLogoUrl(PNG), true);
  assert.equal(isLogoUrl(PNG.replace('image/png', 'image/jpeg')), true);
  assert.equal(isLogoUrl(PNG.replace('image/png', 'image/webp')), true);
  for (const bad of [PNG.replace('image/png', 'image/svg+xml'), 'https://example.com/logo.png', 'javascript:alert(1)', 'data:text/html;base64,PHNjcmlwdD4=', `${PNG}"><script>`, '', null, 42, PNG.slice(0, 40)]) {
    assert.equal(isLogoUrl(bad), false, String(bad).slice(0, 40));
  }
});

test('tên công ty: gộp khoảng trắng, bỏ ký tự điều khiển, cắt ở 80 ký tự', () => {
  assert.equal(cleanName('  Công ty   TNHH\tXây lắp\nAn Bình  '), 'Công ty TNHH Xây lắp An Bình');
  assert.equal(cleanName('x'.repeat(200)).length, 80);
  assert.equal(cleanName(null), '');
});

test('tên gọi ngắn: bỏ loại hình doanh nghiệp ở đầu; tên không có loại hình thì giữ nguyên', () => {
  const cases = [
    ['Công ty TNHH Xây lắp An Bình', 'Xây lắp An Bình'],
    ['CÔNG TY CỔ PHẦN Thủy lợi Sông Đà Mới', 'Thủy lợi Sông Đà Mới'],
    ['Công ty TNHH MTV Hạ tầng Phương Nam', 'Hạ tầng Phương Nam'],
    ['Công ty trách nhiệm hữu hạn một thành viên Cấp nước Miền Trung', 'Cấp nước Miền Trung'],
    ['Cty CP Xây dựng Số Chín', 'Xây dựng Số Chín'],
    ['Công ty Xây dựng An Phú', 'Xây dựng An Phú'],
    ['Tổng thầu Hòa Bình Xanh', 'Tổng thầu Hòa Bình Xanh'],
    ['Liên danh A – B', 'Liên danh A – B']
  ];
  for (const [full, short] of cases) assert.equal(shortName(full), short, full);
  // Tên chỉ có loại hình thì không cắt thành rỗng.
  assert.equal(shortName('Công ty TNHH A'), 'Công ty TNHH A');
});

test('mục lưu → thông tin để vẽ: thiếu ảnh nhỏ thì dùng ảnh đầy đủ; rác thì bỏ', () => {
  assert.equal(normalizeBrand(null), null);
  assert.equal(normalizeBrand({ dataUrl: 'https://x/y.png' }), null);
  const full = normalizeBrand({ dataUrl: PNG, name: ' Công ty TNHH Xây lắp An Bình ' });
  assert.deepEqual(full, { logo: PNG, thumb: PNG, name: 'Công ty TNHH Xây lắp An Bình', short: 'Xây lắp An Bình' });
  const thumbed = normalizeBrand({ dataUrl: PNG, thumb: PNG.replace('image/png', 'image/webp') });
  assert.notEqual(thumbed.thumb, thumbed.logo);
  // Chỉ có tên (chưa nạp logo) vẫn là một thương hiệu hợp lệ.
  assert.deepEqual(normalizeBrand({ name: 'Công ty CP An Phát' }), { logo: '', thumb: '', name: 'Công ty CP An Phát', short: 'An Phát' });
  // Mục đời cũ (chỉ có độ đậm, cỡ hình chìm) không có ảnh hợp lệ → null.
  assert.equal(normalizeBrand({ opacity: 0.04, size: 560 }), null);
});

/* Hai bài dưới đây kiểm cơ chế bản sao KHI GÓI CÀI KHÔNG ĐẶT SẴN THƯƠNG HIỆU (tham số cuối là null). Phần thương hiệu đặt sẵn
   (4.25.0) nằm ở tests/thuong-hieu-dat-san-425.test.mjs. */
test('bản sao trong localStorage: ghi, đọc lại, gỡ; ảnh quá lớn thì chỉ ghi tên; localStorage hỏng không làm hỏng trang', () => {
  const s = store();
  const brand = normalizeBrand({ dataUrl: PNG, name: 'Công ty TNHH Xây lắp An Bình' });
  assert.equal(writeMirror(brand, s), 'full');
  const saved = JSON.parse(s.getItem(MIRROR_KEY));
  assert.deepEqual(Object.keys(saved).sort(), ['name', 'short', 'thumb']);
  assert.equal(saved.short, 'Xây lắp An Bình', 'lớp vỏ Safari đọc sẵn tên gọi ngắn');
  assert.deepEqual(readMirror(s, null), brand);
  assert.equal(writeMirror(null, s), 'removed');
  assert.equal(readMirror(s, null), null);
  // Ảnh vượt mức: bản sao chỉ mang tên (logo vẫn hiện sau khi đọc xong chrome.storage).
  const big = { ...brand, thumb: `data:image/png;base64,${'A'.repeat(MIRROR_MAX + 8)}` };
  assert.equal(writeMirror(big, s), 'name-only');
  assert.deepEqual(readMirror(s, null), { logo: '', thumb: '', name: brand.name, short: brand.short });
  // localStorage ném lỗi (Safari duyệt riêng tư, hết chỗ).
  const broken = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); }, removeItem() { throw new Error('x'); } };
  assert.equal(readMirror(broken, null), null);
  assert.equal(writeMirror(brand, broken), 'failed');
  // Bản sao bị sửa tay thành thứ khác: không tin.
  assert.equal(readMirror(store({ [MIRROR_KEY]: '{"thumb":"javascript:alert(1)","name":""}' })), null);
  assert.equal(readMirror(store({ [MIRROR_KEY]: 'không phải JSON' }), null), null);
});

test('đọc từ chrome.storage cập nhật bản sao; nghe thay đổi để mọi trang đang mở đổi logo ngay', async () => {
  const s = store();
  const listeners = [];
  const api = { storage: { local: { get: async () => ({ [BRAND_KEY]: { dataUrl: PNG, name: 'Công ty CP An Phát' } }) }, onChanged: { addListener: (fn) => listeners.push(fn) } } };
  const brand = await loadBrand(api, s, null);
  assert.equal(brand.short, 'An Phát');
  assert.ok(s.getItem(MIRROR_KEY).includes('An Phát'));
  const seen = [];
  watchBrand((b) => seen.push(b), api, s, null);
  listeners[0]({ other: { newValue: 1 } }, 'local');
  listeners[0]({ [BRAND_KEY]: { newValue: { name: 'Công ty TNHH Bình Minh' } } }, 'sync');
  assert.equal(seen.length, 0, 'khoá khác và vùng lưu khác thì bỏ qua');
  listeners[0]({ [BRAND_KEY]: { newValue: { name: 'Công ty TNHH Bình Minh' } } }, 'local');
  assert.equal(seen[0].short, 'Bình Minh');
  listeners[0]({ [BRAND_KEY]: { newValue: undefined } }, 'local');
  assert.equal(seen[1], null);
  assert.equal(s.getItem(MIRROR_KEY), null, 'gỡ logo thì gỡ luôn bản sao');
  // chrome.storage hỏng: dùng bản sao, không ném lỗi.
  writeMirror(brand, s);
  assert.equal((await loadBrand({ storage: { local: { get: async () => { throw new Error('hỏng'); } } } }, s, null)).short, 'An Phát');
});

test('ảnh nhỏ: giữ tỉ lệ, không phóng to; vùng nội dung bỏ lề trắng và lề trong suốt', () => {
  assert.deepEqual(thumbSize(1600, 900), { width: 373, height: 210 });
  assert.deepEqual(thumbSize(900, 900), { width: 210, height: 210 });
  assert.deepEqual(thumbSize(200, 80), { width: 200, height: 80 }, 'ảnh nhỏ sẵn thì giữ nguyên');
  assert.deepEqual(thumbSize(0, 0), { width: 1, height: 1 });
  // Ảnh 6×4: nội dung (điểm xanh) ở cột 2–3, hàng 1–2; còn lại trắng hoặc trong suốt.
  const w = 6, h = 4, data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set([255, 255, 255, i % 2 ? 255 : 0], i * 4);
  for (const [x, y] of [[2, 1], [3, 1], [2, 2], [3, 2]]) data.set([20, 40, 220, 255], (y * w + x) * 4);
  assert.deepEqual(contentBox(data, w, h), { x: 2, y: 1, w: 2, h: 2 });
  // Ảnh toàn trắng: trả cả ảnh, không trả hộp âm.
  assert.deepEqual(contentBox(new Uint8ClampedArray(w * h * 4).fill(255), w, h), { x: 0, y: 0, w, h });
});

test('không có <canvas> (nền, kiểm thử) thì việc tạo ảnh nhỏ trả rỗng chứ không ném lỗi', async () => {
  assert.equal(await makeThumb(PNG, null), '');
  assert.equal(await makeThumb('không phải ảnh', {}), '');
  assert.equal(await ensureThumb({ storage: { local: { get: async () => ({ [BRAND_KEY]: { dataUrl: PNG, thumb: PNG } }) } } }, null), false, 'đã có ảnh nhỏ thì không làm gì');
  assert.equal(await ensureThumb({ storage: { local: { get: async () => ({ [BRAND_KEY]: null }) } } }, null), false);
});

test('khối thương hiệu ở đầu thanh điều hướng: ba trạng thái, và tên công ty luôn được thoát ký tự', () => {
  const none = brandBlockHtml(null);
  assert.match(none, /<img class="ws-brand-mark" src="icons\/brand-mark\.svg"/);
  assert.match(none, /<b>Giáo Sư Cùi Bắp<\/b><small>KHÔNG GIAN TÌM THẦU<\/small>/);
  const nameOnly = brandBlockHtml(normalizeBrand({ name: 'Công ty TNHH Xây lắp An Bình' }));
  assert.match(nameOnly, /ws-brand-mark/);
  assert.match(nameOnly, /<b>Xây lắp An Bình<\/b><small>Giáo Sư Cùi Bắp<\/small>/);
  const withLogo = brandBlockHtml(normalizeBrand({ dataUrl: PNG, name: 'Công ty TNHH Xây lắp An Bình' }));
  assert.match(withLogo, /<span class="ws-brand-logo keep-colors"><img src="data:image\/png;base64,/, 'logo nằm trong khối giữ màu (giao diện tối của bản Safari)');
  assert.doesNotMatch(withLogo, /ws-brand-mark/);
  const logoOnly = brandBlockHtml(normalizeBrand({ dataUrl: PNG }));
  assert.match(logoOnly, /<b>Giáo Sư Cùi Bắp<\/b>/);
  const evil = brandBlockHtml(normalizeBrand({ name: '<img src=x onerror=alert(1)>"&' }));
  assert.doesNotMatch(evil, /<img src=x/);
  assert.match(evil, /&lt;img src=x onerror=alert\(1\)&gt;&quot;&amp;/);
  assert.equal(brandLabel(normalizeBrand({ name: 'Công ty CP An Phát' })), 'Công ty CP An Phát — Giáo Sư Cùi Bắp: về trang chủ');
  assert.equal(brandLabel(null), 'Giáo Sư Cùi Bắp: về trang chủ');
});

test('đầu bản in mang logo và tên công ty; không có thương hiệu thì bản in như cũ', () => {
  assert.equal(brandHeadHtml(null), '');
  assert.equal(brandHeadHtml({ logo: 'javascript:alert(1)', name: '' }), '');
  const head = brandHeadHtml({ logo: PNG, name: 'Công ty <b>X</b>' });
  assert.match(head, /^<div class="print-brand"><img src="data:image\/png;base64,[^"]+" alt=""><b>Công ty &lt;b&gt;X&lt;\/b&gt;<\/b><\/div>$/);
  // Bản chụp cho Safari: khối thương hiệu đứng trước dòng tiêu đề báo cáo.
  const fakeDoc = { querySelector: () => null, createElement: () => ({ outerHTML: '<main></main>', querySelectorAll: () => [] }), styleSheets: [], title: 'Báo cáo' };
  const html = snapshotHtml(fakeDoc, { title: 'Hồ sơ quyết định', now: Date.UTC(2026, 10, 30, 3, 0), version: '4.24.0', brand: { logo: PNG, name: 'Công ty CP An Phát' } });
  assert.ok(html.indexOf('class="print-brand"') > 0 && html.indexOf('class="print-brand"') < html.indexOf('class="print-head"'));
  assert.match(html, /<b>Công ty CP An Phát<\/b>/);
  assert.doesNotMatch(snapshotHtml(fakeDoc, { title: 'x' }), /<div class="print-brand">/);
});

test('nối dây: khung, cửa sổ bật lên, Cấu hình, bản Safari đều dùng chung một khoá lưu và một bản sao', () => {
  const shell = read('GiaoSuCuiBap', 'shell.js'), options = read('GiaoSuCuiBap', 'options.js'), optionsHtml = read('GiaoSuCuiBap', 'options.html');
  const popup = read('GiaoSuCuiBap', 'popup.html'), ui = read('safari', 'src', '50-ui.js'), assets = read('safari', 'src', '10-assets.js'), css = read('GiaoSuCuiBap', 'theme.css');
  assert.equal(BRAND_KEY, 'brandLogo', 'giữ khoá cũ: logo người dùng đã nạp ở bản trước vẫn dùng được');
  assert.match(options, /const LOGO_KEY = 'brandLogo';/);
  assert.match(shell, /import \{ brandBlockHtml, brandLabel, readMirror, loadBrand, watchBrand, ensureThumb \} from '\.\/lib\/company-brand\.js';/);
  assert.match(shell, /brand = readMirror\(\)/, 'vẽ ngay từ bản sao, không chờ chrome.storage');
  assert.match(shell, /printModule\.printPage\(\{ title: main\.getAttribute\('data-print'\), brand \}\)/);
  assert.match(shell, /if \(IS_POPUP\) \{[\s\S]{0,200}paintPopupBrand/);
  // Cấu hình: có ô tên công ty; hai thanh trượt của hình chìm (đã tắt từ 4.18.0) không còn.
  assert.match(optionsHtml, /<h2>Logo và tên công ty<\/h2>/);
  assert.match(optionsHtml, /<input id="brandName" maxlength="80"/);
  assert.doesNotMatch(optionsHtml, /logoOpacity|logoSize/);
  assert.doesNotMatch(options, /logoOpacity|logoSize/);
  assert.match(options, /entry\.thumb = await makeThumb\(logoPending\.dataUrl\)/);
  assert.match(popup, /header \.logo\.brand-logo\{[^}]*background:#fff/);
  // Bản Safari: lớp vỏ đọc đúng khoá bản sao; thanh trái (nay nền sáng) không còn nằm trong danh sách "giữ màu thật".
  assert.match(ui, new RegExp(`const BRAND_MIRROR = '${MIRROR_KEY}';`));
  assert.match(ui, /data-el="splash-logo"/);
  assert.match(assets, /const SAFARI_KEEP = \[[^\]]*'\.keep-colors'[^\]]*\];/);
  assert.doesNotMatch(assets.match(/const SAFARI_KEEP = \[[^\]]*\];/)[0], /ws-sidebar/);
  assert.match(assets, /html\[data-gscb-dark\] \.ws-brand-logo,html\[data-gscb-dark\] \.home-logo\{background:#fff/);
  assert.match(css, /\.print-brand\{display:none\}/);
  // Logo không nằm trong sao lưu hay tệp chẩn đoán (mỗi người dùng tự nạp logo của công ty mình).
  for (const file of ['backup.js', 'runtime-backup.js', 'telegram-backup.js', 'sync-pack.js', 'runtime-export.js']) {
    assert.doesNotMatch(read('GiaoSuCuiBap', 'lib', file), /brandLogo/, file);
  }
});

test('kho mã không mang logo hay tên công ty thật nào: thương hiệu chỉ do người dùng nạp trên máy của họ', () => {
  const placeholder = read('GiaoSuCuiBap', 'options.html').match(/id="brandName"[^>]*placeholder="([^"]+)"/)[1];
  assert.equal(placeholder, 'Ví dụ: Công ty TNHH Xây lắp An Bình');
  assert.ok(!fs.existsSync(new URL('../GiaoSuCuiBap/icons/company-logo.png', import.meta.url)));
});
