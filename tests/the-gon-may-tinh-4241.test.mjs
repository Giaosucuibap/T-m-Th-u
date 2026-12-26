/* ============================================================================
 *  4.24.1 — THẺ GÓI THẦU THU GỌN TRÊN MÁY TÍNH
 *
 *  Đo ngày 30/11/2026 trên Chromium 1366×768: thẻ ở trang Tìm gói thầu cao 524 px (4.23.0: 550), tức 1,3
 *  thẻ mỗi màn hình — bản 4.24.0 mới gọn phần đầu thẻ. Máy cảm ứng đã thu gọn thẻ từ 4.22.0; từ 4.24.1 máy
 *  tính dùng chung cơ chế đó khi nút mật độ ở góc trên là "Gọn" (mặc định): 187 px, 3,5 thẻ mỗi màn hình.
 *  "Thoáng" trả về thẻ đầy đủ. Phần đo và bấm thật nằm ở tools/test/the-gon.mjs (chạy trên CI); bài này
 *  giữ phần nối dây và ranh giới: máy cảm ứng và bản Safari trên iPad không đổi.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (...parts) => fs.readFileSync(new URL(parts.join('/'), root), 'utf8').replace(/\r\n/g, '\n');
const search = read('GiaoSuCuiBap', 'search.js');
const css = read('GiaoSuCuiBap', 'theme.css');
// Khối 4.24.1 kết thúc ở chỗ khối 4.25.0 (thẻ Kho gói thu gọn — tests/kho-goi-thu-gon-425.test.mjs) bắt đầu.
const BLOCK = css.slice(css.indexOf('/* ---- 4.24.1 — THẺ GÓI THU GỌN TRÊN MÁY TÍNH'), css.indexOf('/* ---- 4.25.0 — THẺ KHO GÓI THU GỌN TRÊN MÁY TÍNH'));
const DESK = 'html[data-density="compact"]:not([data-touch])';

test('search.js: mọi máy nhận mã thẻ thu gọn — nhãn đã đánh dấu, ô +N, nút "Chi tiết"; số nhãn của máy cảm ứng giữ nguyên', () => {
  assert.match(search, /const chips=capChipHtml\(allChips,TOUCH\?\(innerWidth<=540\?2:1\):\(innerWidth>=1600\?2:1\)\);/);
  // Nút "Chi tiết" không còn nằm sau điều kiện TOUCH.
  assert.match(search, /<button type="button" class="card-more" data-more="\$\{esc\(t\.key\)\}" aria-expanded="\$\{isOpen\}">\$\{isOpen\?'Thu gọn':'Chi tiết'\}<\/button>/);
  assert.doesNotMatch(search, /\$\{TOUCH\?`<button type="button" class="card-more"/);
  // Ô +N chỉ là chỗ bấm trên máy tính; trên máy cảm ứng nó nhỏ hơn 44 px nên không nhận chạm.
  assert.match(search, /const more=e\.target\.closest\('\[data-more\]'\)\|\|\(!TOUCH&&e\.target\.closest\('\.reason-more'\)\);/);
  // Máy tính vẫn 30 gói một trang.
  assert.match(search, /const PAGE_SIZE=pageSize\(30,20\);/);
});

test('theme.css: mọi quy tắc thu gọn của máy tính đều gắn với mật độ "Gọn" và loại trừ máy cảm ứng', () => {
  assert.ok(BLOCK.length > 1500, 'có khối 4.24.1');
  const rules = [...BLOCK.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ selectors: m[1].trim().split(/,\s*/), body: m[2] }));
  assert.ok(rules.length >= 12, `${rules.length} quy tắc`);
  const free = [];
  for (const rule of rules) for (const sel of rule.selectors) {
    if (sel === '.result-links .card-more') { assert.equal(rule.body, 'display:none'); free.push(sel); continue; }
    assert.ok(sel.startsWith('html[data-density="compact"]') && sel.includes(':not([data-touch])'), `quy tắc ngoài phạm vi: ${sel}`);
    assert.ok(sel.includes('.ws-result'), `chỉ thẻ của trang Tìm gói thầu: ${sel}`);
  }
  assert.deepEqual(free, ['.result-links .card-more'], 'quy tắc duy nhất không gắn mật độ là ẩn nút "Chi tiết" theo mặc định');
  // Không quy tắc nào trong khối nhắm vào máy cảm ứng: iPad và iPhone giữ nguyên như 4.24.0.
  assert.doesNotMatch(BLOCK.replace(/\/\*[\s\S]*?\*\//g, ''), /html\[data-touch\]/);
  assert.doesNotMatch(BLOCK, /comfortable/, '"Thoáng" không có quy tắc riêng: thẻ hiện đủ như bản trước');
});

test('theme.css: thẻ thu gọn ẩn đúng phần phụ, giữ hàng nút một dòng, nhãn có dấu ba chấm khi dài', () => {
  const has = (text) => assert.ok(BLOCK.includes(text), `thiếu: ${text}`);
  has(`${DESK} .ws-result:not(.open) .reason-chip:not(.top){display:none}`);
  has(`${DESK} .ws-result:not(.open)>details.explain,\n${DESK} .ws-result:not(.open)>.fresh-stamp,\n${DESK} .ws-result:not(.open)>p{display:none}`);
  has(`${DESK} .ws-result:not(.open) [data-outline]{display:none}`);
  has(`${DESK} .ws-result .card-more{display:inline-flex;`);
  has(`${DESK} .ws-result:not(.open) .reason-chips{flex:1 1 0;flex-wrap:nowrap;overflow:hidden}`);
  has(`${DESK} .ws-result:not(.open) .result-links{flex-wrap:nowrap;flex-shrink:0}`);
  // Nhãn vốn là inline-flex; dấu ba chấm chỉ hiện khi nhãn là khối.
  assert.match(BLOCK, /\.reason-chip\.top\{display:block;flex:0 1 auto;min-width:0;max-width:360px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap\}/);
  // Quy tắc chung ẩn nút "Chi tiết" phải đứng TRƯỚC quy tắc hiện nó, và mục máy cảm ứng (4.22.0) vẫn hiện nút đó.
  assert.ok(BLOCK.indexOf('.result-links .card-more{display:none}') < BLOCK.indexOf(`${DESK} .ws-result .card-more{display:inline-flex`));
  assert.match(css, /html\[data-touch\] \.result-links \.card-more\{display:inline-flex;/);
  // Cửa sổ hẹp: hàng nút được xuống dòng.
  assert.match(BLOCK, /html\[data-density="compact"\]\[data-room="xs"\]:not\(\[data-touch\]\) \.ws-result:not\(\.open\) \.result-links,html\[data-density="compact"\]\[data-room="s"\]:not\(\[data-touch\]\) \.ws-result:not\(\.open\) \.result-links\{flex-wrap:wrap\}/);
});

test('mật độ mặc định là "Gọn" và được ghi lên <html>; bản in không mang nút "Chi tiết"', () => {
  const shell = read('GiaoSuCuiBap', 'shell.js');
  assert.match(shell, /let density = store\.get\(densityKey\) === 'comfortable' \? 'comfortable' : 'compact';/);
  assert.match(shell, /document\.documentElement\.dataset\.density = density;/);
  assert.match(css, /@media print\{[\s\S]*?\.card-more[\s\S]*?\{display:none!important\}/);
});

test('có bài đo thật trên CI: tools/test/the-gon.mjs được gọi trong việc Chromium', () => {
  const script = read('tools', 'test', 'the-gon.mjs');
  assert.match(script, /assert\.ok\(m\.theMoiManHinh >= 3,/);
  assert.match(script, /\[\[1280, 720\], \[1920, 1080\]\]/);
  assert.match(read('.github', 'workflows', 'kiem-thu.yml'), /xvfb-run -a node tools\/test\/the-gon\.mjs "\$PWD\/GiaoSuCuiBap"/);
});
