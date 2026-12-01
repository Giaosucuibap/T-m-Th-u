/* ============================================================================
 *  4.25.0 — THẺ Ở KHO GÓI ĐÃ LƯU THU GỌN TRÊN MÁY TÍNH
 *
 *  Đo 1/12/2026 (Chromium 1366×768): thẻ ở Kho gói cao 441 px — mỗi thẻ mang cả bảng quyết định — nên mỗi màn hình
 *  chỉ thấy 1,6 thẻ. Từ 4.25.0, khi nút mật độ là "Gọn" (mặc định), thẻ trên máy tính thu gọn còn 185 px (3,6 thẻ),
 *  bảng quyết định mở bằng nút "Chi tiết và quyết định". Bài này giữ phần đọc mã là kiểm được; phần đo bằng chuột
 *  trên tiện ích thật nằm ở tools/test/the-gon.mjs.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const js = read('GiaoSuCuiBap/dashboard.js'), css = read('GiaoSuCuiBap/theme.css');
const START = '/* ---- 4.25.0 — THẺ KHO GÓI THU GỌN TRÊN MÁY TÍNH', END = '/* ---- Tương phản: ba nhãn còn màu của bảng cũ';
const BLOCK = css.slice(css.indexOf(START), css.indexOf(END));
const DESK = 'html[data-density="compact"]:not([data-touch])';
const rules = [...BLOCK.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ selectors: m[1].split(',').map((x) => x.trim()).filter(Boolean), body: m[2].trim() }));

test('mã của thẻ giống nhau trên mọi máy: nút "Chi tiết và quyết định", hai nút nhanh, nhãn trạng thái quyết định đứng đầu', () => {
  assert.doesNotMatch(js, /\$\{TOUCH \? `<button type="button" class="btn light sm card-more"/, 'nút mở thẻ không còn chỉ dành cho máy cảm ứng');
  const quick = js.slice(js.indexOf('<div class="card-quick">'), js.indexOf('<div class="confidence"'));
  assert.match(quick, /<button type="button" class="btn light sm card-more" data-more aria-expanded="\$\{isOpen\}">\$\{isOpen \? 'Thu gọn' : 'Chi tiết và quyết định'\}<\/button>/);
  assert.match(quick, /<a class="btn light sm quick-only" href="brief\.html\?key=\$\{encodeURIComponent\(tender\.key\)\}">Hồ sơ quyết định · E-HSMT<\/a>/);
  assert.match(quick, /<button class="btn light sm quick-only" type="button" data-watch aria-pressed="\$\{Boolean\(tender\.watchlisted\)\}"/);
  // Nhãn trạng thái: chỉ khi đã có quyết định (gói "mới phát hiện" thì không thêm nhãn thừa), và là nhãn ĐẦU TIÊN.
  const tags = js.slice(js.indexOf('<div class="tag-row">'), js.indexOf('<div class="card-quick">'));
  assert.match(tags, /^<div class="tag-row">\s+\$\{decision === 'NEW' \? '' : `<span class="tag state" title="Trạng thái quyết định">\$\{esc\(DECISION_STATE_LABEL\[decision\]\)\}<\/span>`\}/);
  // Nút Theo dõi có hai chỗ (hàng nút nhanh và bảng quyết định): mọi nút đều được gắn xử lý, thẻ vẽ lại sau khi đổi.
  assert.match(js, /\$\('list'\)\.querySelectorAll\('\[data-watch\]'\)\.forEach\(/);
  // Thẻ đang mở giữ nguyên khi danh sách vẽ lại.
  assert.match(js, /const isOpen = openedCards\.has\(tender\.key\);/);
});

test('mọi quy tắc thu gọn của máy tính đều gắn với mật độ "Gọn" và loại trừ máy cảm ứng; "Thoáng" không bị quy tắc nào chạm tới', () => {
  assert.ok(BLOCK.length > 1500, 'có khối 4.25.0');
  const free = [];
  for (const rule of rules) for (const sel of rule.selectors) {
    if (sel.startsWith(DESK) || /^html\[data-density="compact"\]\[data-room="(xs|s)"\]:not\(\[data-touch\]\)/.test(sel)) continue;
    free.push(`${sel}{${rule.body}}`);
  }
  // Ba quy tắc nền (không gắn mật độ): hàng nút nhanh và nút nhanh ẩn theo mặc định, màu của nhãn trạng thái; và quy tắc in.
  assert.deepEqual(free, [
    '.result-card .card-quick{display:none;gap:8px;flex-wrap:wrap;align-items:center;margin-top:10px}',
    '.result-card .card-quick .quick-only{display:none}',
    '.tag.state{background:var(--brand-50);color:var(--brand-800);border:1px solid var(--brand-100)}',
    '.result-card .card-quick{display:none!important}'
  ]);
  assert.match(BLOCK, /@media print\{\.result-card \.card-quick\{display:none!important\}\}/);
});

test('thẻ thu gọn: ẩn bảng quyết định và thanh độ tin cậy, bốn mục lên một hàng, giá và hạn không bao giờ bị cắt', () => {
  const has = (text) => assert.ok(BLOCK.includes(text), `thiếu: ${text}`);
  has(`${DESK} .result-card .card-quick{display:flex}`);
  has(`${DESK} .result-card:not(.open) .card-quick .quick-only{display:inline-flex}`);
  has(`${DESK} .result-card:not(.open) .result-side,\n${DESK} .result-card:not(.open) .confidence,\n${DESK} .result-card:not(.open) .tag-row .tag:nth-child(n+5){display:none}`);
  has(`${DESK} .result-card:not(.open) .result-layout{grid-template-columns:64px minmax(0,1fr)}`);
  has(`${DESK} .result-card:not(.open) .result-meta{grid-template-columns:minmax(max-content,.8fr) minmax(max-content,.9fr) minmax(0,1.1fr) minmax(0,1.5fr);margin:8px 0}`);
  has(`${DESK} .result-card:not(.open) .result-meta>div>b{white-space:nowrap}`);
  // Chỉ chữ thường (địa điểm, chủ đầu tư) mới được cắt bằng dấu ba chấm; số đậm (giá, hạn) thì không.
  const clip = rules.filter((rule) => /text-overflow:ellipsis/.test(rule.body)).flatMap((rule) => rule.selectors);
  assert.deepEqual(clip, [`${DESK} .result-card:not(.open) .result-meta>div>span`]);
});

test('máy cảm ứng giữ cách của 4.22.0: hàng nút chỉ có nút mở thẻ, bảng quyết định ẩn tới khi mở', () => {
  assert.match(css, /html\[data-touch\] \.result-card \.card-quick\{display:flex\}\nhtml\[data-touch\] \.result-card \.card-more\{display:inline-flex\}/);
  assert.match(css, /html\[data-touch\] \.result-card:not\(\.open\) \.result-side,html\[data-touch\] \.result-card:not\(\.open\) \.confidence,html\[data-touch\] \.result-card:not\(\.open\) \.tag-row \.tag:nth-child\(n\+4\)\{display:none\}/);
  // Không quy tắc nào bật nút nhanh trên máy cảm ứng.
  assert.doesNotMatch(css, /html\[data-touch\][^{]*\.quick-only\{[^}]*display:(?:inline-)?flex/);
});

test('bài đo bằng chuột trên tiện ích thật có trong CI và kiểm cả Kho gói', () => {
  const run = read('tools/test/the-gon.mjs'), ci = read('.github/workflows/kiem-thu.yml');
  assert.match(ci, /node tools\/test\/the-gon\.mjs/);
  assert.match(run, /dashboard\.html/);
  assert.match(run, /assert\.ok\(k\.theMoiManHinh >= 3/);
  assert.match(run, /assert\.equal\(c\.soCat, false, 'giá và hạn hiện đủ, không bị cắt bằng dấu ba chấm'\)/);
});
