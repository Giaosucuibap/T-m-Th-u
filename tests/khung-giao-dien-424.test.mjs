/* ============================================================================
 *  4.24.0 — HỆ THIẾT KẾ 2.0: khung sáng, dải điều hướng hẹp cho iPad cầm dọc, một thanh tiêu đề,
 *  thẻ gói thầu gọn.
 *
 *  Đo trên iPad Pro 13 inch cầm dọc với bản 4.23.0 (30/11/2026): thanh trái 228 px làm nhãn xuống hai
 *  dòng và nội dung chỉ còn ~680 px; nút "Tìm gói thầu" nằm ở điểm 1140/1244; một thẻ gói cao ~470 px.
 *  Các số đo bằng nhân Safari nằm ở tools/test (bài bang-doc-duoc và safari-app); bài này giữ cho phần
 *  nối dây và các cam kết về kiểu chữ không bị lùi.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (...parts) => fs.readFileSync(new URL(parts.join('/'), root), 'utf8').replace(/\r\n/g, '\n');
const exists = (...parts) => fs.existsSync(new URL(parts.join('/'), root));
const shell = read('GiaoSuCuiBap', 'shell.js');
const css = read('GiaoSuCuiBap', 'theme.css');
const V2 = css.slice(css.indexOf('HỆ THIẾT KẾ 2.0 (4.24.0)'));
const pages = fs.readdirSync(new URL('GiaoSuCuiBap/', root)).filter((f) => f.endsWith('.html'));

test('danh mục: "Hôm nay" đứng đầu; mọi trang trong danh mục và trong dải hẹp đều có tệp', () => {
  const groups = shell.slice(shell.indexOf('export const NAV_GROUPS = ['), shell.indexOf('export const NAV_ITEMS'));
  const navPages = [...groups.matchAll(/\['([a-z0-9-]+\.html)', '([a-z]+)', '([^']+)'\]/g)].map((m) => m[1]);
  assert.equal(navPages[0], 'home.html');
  assert.equal(navPages.length, 24, 'mục trong thanh điều hướng');
  assert.equal(new Set(navPages).size, navPages.length, 'không trang nào lặp');
  for (const page of navPages) assert.ok(exists('GiaoSuCuiBap', page), page);
  const rail = shell.slice(shell.indexOf('export const RAIL_ITEMS = ['), shell.indexOf('];', shell.indexOf('export const RAIL_ITEMS = [')));
  const railItems = [...rail.matchAll(/\['([a-z0-9-]+\.html)', '([a-z]+)', '([^']+)'\]/g)].map((m) => ({ page: m[1], glyph: m[2], label: m[3] }));
  assert.deepEqual(railItems.map((r) => r.page), ['home.html', 'discover.html', 'search.html', 'plans.html', 'bidopen.html', 'winners.html', 'dashboard.html', 'hunts.html']);
  for (const item of railItems) {
    assert.ok(navPages.includes(item.page), `${item.page} cũng có trong danh mục đầy đủ`);
    assert.ok(item.label.length <= 10, `nhãn "${item.label}" phải vừa một dòng dưới biểu tượng trong dải 88 px`);
  }
  // Biểu tượng dùng trong danh mục và dải hẹp đều có trong bộ biểu tượng.
  const icons = read('GiaoSuCuiBap', 'lib', 'icons.js');
  for (const glyph of new Set([...groups.matchAll(/'[a-z0-9-]+\.html', '([a-z]+)'/g)].map((m) => m[1]).concat(railItems.map((r) => r.glyph), ['menu', 'grid']))) {
    assert.match(icons, new RegExp(`\\n  ${glyph}:'<`), `thiếu biểu tượng ${glyph}`);
  }
});

test('mọi trang dùng chung khung: nạp theme.css và shell.js', () => {
  assert.equal(pages.length, 27);
  for (const page of pages) {
    const html = read('GiaoSuCuiBap', page);
    assert.match(html, /<link rel="stylesheet" href="theme\.css">/, `${page} nạp theme.css`);
    assert.match(html, /<script type="module" src="shell\.js"><\/script>/, `${page} nạp shell.js`);
  }
});

test('khung: thanh tiêu đề chung cho trang đời mới, dải hẹp mở ngăn kéo, liên kết thương hiệu về trang chủ', () => {
  assert.match(shell, /function adoptTopbar\(\) \{/);
  assert.match(shell, /if \(!IS_POPUP\) \{\n  adoptLegacyHeader\(\);\n  adoptTopbar\(\);/);
  // Phần tử trong thanh cũ không phải đường dẫn (liên kết nguồn, nút quay lại) đi theo sang thanh tiêu đề mới — không bị xoá.
  assert.match(shell, /for \(const child of \[\.\.\.bar\.children\]\) if \(!child\.classList\.contains\('breadcrumb'\)\) header\.append\(child\);/);
  assert.match(shell, /function renderRail\(shell\) \{/);
  assert.match(shell, /class="rail-more\$\{inRail \? '' : ' here'\}" aria-label="Mở toàn bộ danh mục chức năng" aria-controls="workspace-nav" aria-expanded="false"/);
  assert.match(shell, /for \(const button of document\.querySelectorAll\('\.ws-menu-btn, \.rail-more'\)\) button\.setAttribute\('aria-expanded', String\(open\)\);/);
  assert.match(shell, /<a class="ws-brand\$\{brand\?\.thumb \? ' has-logo' : ''\}" href="home\.html"/);
  assert.match(shell, /document\.documentElement\.dataset\.page = file\.replace\(\/\\\.html\$\/, ''\);/);
  // Nhóm một mục ("Hôm nay") không có tiêu đề nhóm.
  assert.match(shell, /if \(g\.id === 'tong-quan'\) return links;/);
});

test('theme.css: thanh điều hướng sáng dùng biến màu; ba chế độ theo bề rộng cửa sổ; dải hẹp không hiện khi in', () => {
  assert.ok(V2.length > 4000, 'có mục HỆ THIẾT KẾ 2.0');
  assert.match(V2, /\.ws-sidebar\{[^}]*background-color:var\(--surface\);background-image:none;border-right:1px solid var\(--line\)/);
  assert.match(V2, /\.ws-sidebar nav a\[aria-current\]\{background:var\(--brand-50\);color:var\(--brand-800\)/);
  assert.match(V2, /:root\{\n  --rail-w:88px;/);
  assert.match(V2, /\.ws-rail\{display:none\}\n@media \(max-width:1179px\)\{/);
  assert.match(V2, /@media \(min-width:720px\) and \(max-width:1179px\)\{\n  body\.workspace\{padding-left:var\(--rail-w\)\}\n  \.ws-menu-btn\{display:none\}/);
  assert.match(V2, /@media print\{\.ws-rail\{display:none!important\}\}/);
  // Ngăn kéo nằm trên dải hẹp và trên lớp phủ.
  const z = (sel) => Number((V2.match(new RegExp(`${sel}\\{[^}]*z-index:(\\d+)`)) || [])[1]);
  assert.ok(z('\\.ws-sidebar') > z('body\\.nav-open::after') && z('body\\.nav-open::after') > z('\\.ws-rail'), 'thứ tự lớp: ngăn kéo > lớp phủ > dải hẹp');
  // Khối giới thiệu lớn chỉ thu gọn trên màn hình; bản in vẫn giữ tiêu đề báo cáo.
  assert.match(V2, /@media screen\{\n  \.ws-intro\{display:block;padding:0 0 2px\}\n  \.ws-intro \.ws-kicker,\.ws-intro h1,\.ws-intro \.ws-intro-art\{display:none\}/);
  assert.match(V2, /html\[data-page="search"\] \.ws-intro\{display:none\}/);
});

test('theme.css: lớp 2.0 giữ cam kết của 4.18.0 — không chữ nào dưới 12 px, ngoặc cân bằng, không màu chữ viết cứng ngoài bảng', () => {
  let depth = 0;
  for (const ch of css) { if (ch === '{') depth++; else if (ch === '}') depth--; assert.ok(depth >= 0, 'ngoặc đóng thừa'); }
  assert.equal(depth, 0, 'ngoặc cân bằng');
  const sizes = [...V2.matchAll(/font-size:([\d.]+)px/g)].map((m) => Number(m[1]));
  assert.ok(sizes.length >= 15, `${sizes.length} cỡ chữ`);
  assert.ok(Math.min(...sizes) >= 12, `cỡ chữ nhỏ nhất ${Math.min(...sizes)} px`);
  // Chữ trong lớp 2.0 lấy màu từ biến (để giao diện tối của bản Safari đổi theo); ngoại lệ: bản in (đen) và nhãn nhóm của cửa sổ bật lên.
  const hard = [...V2.replace(/@media print\{[^@]*?\}\}/g, '').matchAll(/[{;]color:(#[0-9a-fA-F]{3,8})/g)].map((m) => m[1]);
  assert.deepEqual(hard, ['#2f5a27'], `màu chữ viết cứng: ${hard.join(', ')}`);
});

test('thẻ gói thầu: hạn đóng thầu thành nhãn màu ở hàng đầu; hàng số liệu là giá · chủ đầu tư · địa điểm; máy tính bảng một nhãn + ô +N', () => {
  const search = read('GiaoSuCuiBap', 'search.js');
  const top = search.match(/<div class="ws-result-top">[^\n]*<\/div>\n/)[0];
  assert.match(top, /<span class="ws-due \$\{dl\.level\}">\$\{icon\('clock',14\)\}<span class="\$\{dl\.level\} deadline-left"/);
  assert.ok(top.indexOf('class="ws-due') < top.indexOf('class="select-check"'), 'nhãn hạn đứng trước ô So sánh');
  const meta = search.match(/<div class="ws-result-meta">[\s\S]*?<\/div><\/div><\/div>/)[0];
  assert.doesNotMatch(meta, /deadline-left|icon\('clock'/, 'hạn đóng thầu không còn lặp ở hàng số liệu');
  assert.match(meta, /<div class="ws-price">\$\{icon\('wallet',14\)\}<strong>\$\{esc\(formatMoney\(t\.price\)\)\}<\/strong><\/div>/);
  assert.match(search, /capChipHtml\(allChips,TOUCH\?\(innerWidth<=540\?2:1\):\(innerWidth>=1600\?2:1\)\)/);
  for (const level of ['danger', 'warn', 'good']) assert.match(V2, new RegExp(`\\.ws-due\\.${level}\\{background:var\\(--[a-z]+-bg\\);color:var\\(--[a-z]+\\)\\}`));
  assert.match(V2, /html\[data-touch\] \.ws-result:not\(\.open\) \.reason-chips\{flex:1 1 0;flex-wrap:nowrap;overflow:hidden\}/);
  // Chỗ chạm trên máy cảm ứng vẫn ≥ 44 px (quy tắc của 4.22.0 còn nguyên, lớp 2.0 không hạ xuống).
  assert.match(css, /html\[data-touch\] \.result-links button,html\[data-touch\] \.result-links a\{min-height:44px/);
  assert.doesNotMatch(V2, /html\[data-touch\][^{]*\{[^}]*min-height:(?:[1-3]\d|4[0-3])px/);
});

test('biểu mẫu tìm: Tỉnh/thành và Loại gói thầu (hai ô dùng nhiều nhất) đứng hàng đầu', () => {
  const html = read('GiaoSuCuiBap', 'search.html');
  const order = [...html.slice(html.indexOf('class="search-grid has-category"'), html.indexOf('class="price-row"')).matchAll(/<label for="([a-zA-Z]+)">/g)].map((m) => m[1]);
  assert.deepEqual(order, ['province', 'category', 'investor', 'ward', 'mustKeywords', 'excludeKeywords']);
  // Bố cục bốn cột: ô Chủ đầu tư (nhiều tên, chú thích dài) rộng gấp đôi — chú thích còn hai dòng thay vì bốn.
  assert.match(V2, /@media \(min-width:1151px\)\{html\[data-page="search"\] \.search-grid\.has-category>div:has\(#investor\)\{grid-column:span 2\}\}/);
});

test('đầu cửa sổ bật lên: tên và dòng phụ luôn một dòng (còn chỗ cho nút Hôm nay và nút Cấu hình)', () => {
  const popup = read('GiaoSuCuiBap', 'popup.html');
  assert.match(popup, /header \.grow\{min-width:0\}\n  header h1,header \.sub\{white-space:nowrap;overflow:hidden;text-overflow:ellipsis\}/);
  assert.match(popup, /<div class="sub">Radar đấu thầu &amp; thị trường<\/div>/);
  // Có tên công ty thì dòng phụ là tên phần mềm; không thì là dòng giới thiệu ngắn — cả hai vừa một dòng ở 420 px.
  assert.match(shell, /sub\.textContent = b\?\.short \? 'Giáo Sư Cùi Bắp' : 'Radar đấu thầu & thị trường';/);
});

test('thanh điều hướng: tên công ty hai dòng được chia đều; logo chỉ vẽ lại khi ảnh hoặc tên đang hiện đổi', () => {
  assert.match(V2, /\.ws-brand-text b\{[^}]*-webkit-line-clamp:2;[^}]*text-wrap:balance\}/);
  assert.match(shell, /const changed = \(fresh\?\.thumb \|\| ''\) !== \(brand\?\.thumb \|\| ''\) \|\| \(fresh\?\.name \|\| ''\) !== \(brand\?\.name \|\| ''\);\n      brand = fresh;/);
  assert.match(V2, /\.home-kpi\{align-content:start\}/);
});

test('cửa sổ bật lên có lối vào trang chủ; bộ dò tương phản ghi lại phần tử gây lỗi', () => {
  assert.match(read('GiaoSuCuiBap', 'popup.html'), /<button id="open-home" class="btn ghost sm" type="button"/);
  assert.match(read('GiaoSuCuiBap', 'popup.js'), /\$\('open-home'\)\.addEventListener\('click',\(\)=>send\('OPEN_HOME'\)\);/);
  assert.match(read('tools', 'test', 'ui-shots.mjs'), /kemO\.push\(/);
});
