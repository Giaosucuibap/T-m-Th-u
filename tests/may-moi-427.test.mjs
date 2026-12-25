/* ============================================================================
 *  MÁY MỚI, KHO CÒN TRỐNG (4.27.0) — các trang phải nói được việc cần làm, bằng tiếng Việt
 *
 *  Chụp mọi trang trên một máy chưa có dữ liệu (25/12/2026) lộ ra những chỗ ảnh chụp trên máy có sẵn dữ liệu không thấy:
 *  hai trang in nguyên câu lỗi tiếng Anh của trình duyệt dưới ô Xã / phường, trang Gói lặp lại chỉ đường tới chỗ không có
 *  Kho lịch sử. Phần khoảng hở giữa các khung đo trong trình duyệt thật: tools/test/audit-khung.mjs.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { describeGlued, MIN_GAP } from '../tools/test/audit-khung.mjs';

const read = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8');

test('không trang nào in nguyên câu lỗi của trình duyệt ("Failed to fetch") dưới ô Xã / phường', () => {
  for (const page of ['plans.js', 'market.js', 'search.js', 'hunts.js']) {
    assert.doesNotMatch(read(page), /ward-hint'\)\.textContent\s*=\s*\(?res\s*&&\s*res\.message/, page);
  }
  assert.match(read('plans.js'), /Danh mục địa bàn chưa tải được; vẫn tra cứu được theo từ khoá hoặc chủ đầu tư/);
  assert.match(read('market.js'), /Danh mục địa bàn chưa tải được; vẫn soi được theo chủ đầu tư/);
});

test('Gói lặp lại: kho chưa đủ năm thì dẫn thẳng tới thẻ Kho lịch sử, và thẻ đó có thật', () => {
  const js = read('forecast.js'), target = /href="(analytics\.html)\?the=([a-z]+)"/.exec(js);
  assert.ok(target, 'khung trống phải có nút đi tiếp');
  const html = read(target[1]);
  assert.match(html, new RegExp(`data-t="${target[2]}">Kho lịch sử<`));
  assert.match(html, new RegExp(`id="p-${target[2]}"`));
  assert.match(read('analytics.js'), /searchParams\.get\('the'\)/);
  // Câu nhắc bỏ dấu phải gọi đúng tên ô chọn đang có trên trang.
  const label = /<input id="upcoming"[^>]*>\s*([^<]+)</.exec(read('forecast.html'))[1].trim();
  assert.ok(js.includes(`“${label}”`), `câu nhắc phải ghi đúng chữ của ô chọn: ${label}`);
});

test('kho trống không phải là lỗi: trang Phân tích báo bằng khung thường, không phải khung đỏ', () => {
  assert.doesNotMatch(read('analytics.js'), /notice error';\s*\r?\n\s*box\.innerHTML = `<b>Kho dữ liệu còn trống/);
});

test('phép đo khung dính nhau: bỏ qua đúng các cặp không bao giờ cùng hiện, còn lại đều báo', () => {
  const found = [{ a: 'section.card.search-panel', b: 'div#run-scope.run-strip', gap: 0, between: 'div#alert.notice' }];
  assert.equal(describeGlued('search.html', found).length, 1);
  assert.match(describeGlued('search.html', found)[0], /search\.html: .*dính div#run-scope.*hở 0px, khi ẩn div#alert/);
  assert.equal(describeGlued('analytics.html', [{ a: 'section#p-profile', b: 'section#p-history', gap: 0, between: '' }]).length, 0);
  assert.equal(describeGlued('contractors.html', [{ a: 'div.card', b: 'div#results.card', gap: 0, between: 'div#summary' }]).length, 0);
  assert.equal(describeGlued('contractors.html', found).length, 1, 'chỉ bỏ qua đúng cặp đã nêu, không bỏ qua cả trang');
  assert.ok(MIN_GAP >= 6);
});
