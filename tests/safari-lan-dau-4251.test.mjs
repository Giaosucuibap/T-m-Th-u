/* 4.25.1 — LẦN MỞ ĐẦU TIÊN TRÊN MỘT MÁY MỚI (bản Safari)
 *
 *  Từ bản Safari đầu tiên (10/11/2026) tới 4.25.0, lớp vỏ chờ đúng 60 ms cho nền (background.js, onInstalled) tự mở
 *  trang "Bắt đầu sử dụng"; hết 60 ms mà chưa có trang nào thì vào trang chủ. Nền chỉ mở sau khi đã ghi xong cấu hình
 *  ban đầu xuống kho, nên trên máy chậm trang chủ hiện ra trước rồi 1–2 giây sau trang "Bắt đầu sử dụng" chen vào thay —
 *  có khi lúc người dùng đã sang trang khác. CI ngày 01/12/2026 (commit phát hành 4.25.0) hỏng năm bước đầu-cuối vì thế;
 *  dựng lại trong nhân Safari khi máy bận: 8/8 lượt (bản đã sửa: 0/6).
 *
 *  Cách sửa có ba mảnh nằm ở ba tệp; bài này giữ cả ba cùng lúc — thiếu một mảnh là lỗi trở lại:
 *    1. boot() (90-main.js): lần đầu thì LỚP VỎ tự mở trang đầu, và ghi hub.firstRun;
 *    2. create() (40-egp.js): lệnh mở chính trang đó của NỀN, tới sau, chỉ được ghi nhận — đúng một lần, trong phút đầu;
 *    3. chrome.tabs.create (30-chrome.js): nói cho create() biết khung nào gọi.
 *  Hành vi thật được thử trong nhân Safari: kịch bản "LẦN MỞ ĐẦU TIÊN trên một máy mới" của tools/test/safari-app.mjs.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const MAIN = read('safari/src/90-main.js'), EGP = read('safari/src/40-egp.js'), CHROME = read('safari/src/30-chrome.js');

test('boot(): lần đầu trên máy thì lớp vỏ tự mở trang "Bắt đầu sử dụng" — không còn trông vào việc nền kịp mở trong 60 ms', () => {
  assert.match(MAIN, /const FIRST_RUN_PAGE = 'onboarding\.html';/);
  assert.ok(fs.existsSync(path.join(ROOT, 'GiaoSuCuiBap/onboarding.html')), 'trang đó có trong tiện ích');
  const boot = MAIN.slice(MAIN.indexOf("const installed = hub.store.getMeta('installedVersion');"));
  assert.match(boot, /const firstRun = !installed;/);
  assert.match(boot, /if \(firstRun\) hub\.firstRun = \{ page: FIRST_RUN_PAGE, until: Date\.now\(\) \+ 60_000 \};/);
  assert.match(boot, /if \(!hub\.ui\.hasPage\(\)\) hub\.ui\.navigate\(firstRun \? FIRST_RUN_PAGE : backTo \|\| hub\.ui\.startPage\(\)\);/);
  // Dấu "lần đầu" phải được đặt TRƯỚC khi nền nhận sự kiện cài đặt: nền nhanh thì lệnh mở của nó tới trước cả trang đầu.
  assert.ok(boot.indexOf('hub.firstRun = {') < boot.indexOf("broadcast('installed', { reason: 'install' })"), 'ghi dấu trước khi báo cho nền');
  assert.doesNotMatch(boot, /if \(!hub\.ui\.hasPage\(\)\) hub\.ui\.navigate\(hub\.ui\.startPage\(\)\);/, 'không còn "hết 60 ms thì vào trang chủ" cho cả lần đầu');
});

test('create(): chỉ lệnh mở trang đầu của NỀN, một lần, trong phút đầu, được ghi nhận mà không chuyển trang', () => {
  const start = EGP.indexOf('async function create(props, from = \'\') {');
  assert.ok(start > 0, 'create() nhận loại khung gọi');
  const body = EGP.slice(start, EGP.indexOf('async function update(tabId, props) {', start));
  assert.match(body, /const first = hub\.firstRun;/);
  assert.match(body, /if \(first && from === 'background' && Date\.now\(\) < first\.until && parseExtensionUrl\(url\)\?\.page === first\.page\) \{\n\s+hub\.firstRun = null;/);
  assert.match(body, /return uiInfo\(\);\n\s+\}\n\s+hub\.ui\.navigate\(url\); return uiInfo\(\);/, 'mọi lệnh mở khác vẫn chuyển trang như trước');
  // Nút vặn "máy chậm" chỉ có tác dụng khi bài thử đặt nó, và chỉ với khung nền.
  assert.match(body, /if \(from === 'background' && OPTS\.slowBackgroundOpenMs > 0\)/);
});

test('chrome.tabs.create của từng khung nói rõ nó là khung nào; khung nền là "background"', () => {
  assert.match(CHROME, /create: \(props, callback\) => answer\(hub\.tabs\.create\(props \|\| \{\}, ctx\.kind\)/);
  assert.match(MAIN, /newContext\('background', win,/);
  assert.match(CHROME, /firstRun: null/);
});

test('nền của tiện ích vẫn tự mở trang đó khi vừa cài (bản Chrome cần), nên lớp vỏ Safari phải lo phần trùng', () => {
  const bg = read('GiaoSuCuiBap/background.js');
  assert.match(bg, /if\(details\.reason==='install'\)chrome\.tabs\.create\(\{url:chrome\.runtime\.getURL\('onboarding\.html'\)\}\);/);
});
