/* ============================================================================
 *  KỊCH BẢN: TÌM THEO TỪ GỢI Ý trên máy tính (4.26.0) — Chromium + tiện ích thật, e-GP GIẢ LẬP biết lọc
 *
 *  Yêu cầu của người dùng ngày 25/12/2026: "khi mình tìm theo 1 vài từ gợi ý thì bạn sẽ đưa ra từ kế hoạch lựa chọn nhà thầu cho
 *  đến gói thầu cũng như dự án có liên quan đến từ đó ở vị trí tỉnh đó cho phù hợp nhất".
 *
 *  Tỉnh giả có 700 kế hoạch không liên quan (tools/test/mock-goi-y.mjs); tên công trình chỉ nằm ở kế hoạch, thông báo mời thầu chỉ
 *  ghi "Gói thầu số 04: Thi công xây dựng". Bấm chuột, gõ phím trên giao diện thật:
 *    - trang chủ → Tìm dự án: ra đúng 8 dự án hồ của tỉnh trong vài giây, tab đang xem không bị giật sang e-GP;
 *    - từ ngắn "kè" (bỏ dấu thì trùng "Kế hoạch"): ra cả kè duyệt từ gần một năm trước, không phải đọc hết 700 kế hoạch;
 *    - lọc giai đoạn, giá, chữ; xếp; xuất Excel; mở lại trang không hỏi e-GP; Tìm nhanh Ctrl K; hồ sơ gói → cả kế hoạch;
 *    - không có gì khớp thì nói thẳng và đưa nút nới; bốn cỡ cửa sổ không tràn ngang; không lỗi console.
 *
 *  MOCK_CHAOS=autoload,goiy,fillers=700 node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443; MOCK_LOG để đếm câu hỏi)
 *  xvfb-run -a node tools/test/tim-goi-y.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]
 * ========================================================================== */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';

const EXT = path.resolve(process.argv[2] || ''), SHOTS = process.argv[3] || '', PORT = process.env.MOCK_PORT || 9443, LOG = process.env.MOCK_LOG || '';
if (!process.argv[2]) { console.error('Thiếu thư mục tiện ích.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-goi-y-'));
const ctx = await chromium.launchPersistentContext(UD, { headless: false, viewport: { width: 1366, height: 860 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    '--proxy-server=direct://', '--proxy-bypass-list=*', '--ignore-certificate-errors',
    `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}`] });
const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const ID = new URL(sw.url()).host, page = await ctx.newPage(), errors = [];
page.on('pageerror', (error) => errors.push(error.message));
page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

async function until(fn, what, timeout = 30000, arg) {
  for (const t = Date.now(); ;) {
    const value = await page.evaluate(fn, arg).catch(() => null);
    if (value) return value;
    if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ: ${what}`);
    await page.waitForTimeout(120);
  }
}
let passed = 0; const failures = [];
async function step(name, fn) {
  const t = Date.now();
  try { const note = await fn(); passed++; console.log(`  ĐẠT  ${name}${note ? ` — ${note}` : ''} (${((Date.now() - t) / 1000).toFixed(1)}s)`); }
  catch (error) { failures.push(name); console.log(`  HỎNG ${name}\n       ${String(error?.message || error).split('\n').slice(0, 14).join('\n       ')}`); await shot(`hong-${failures.length}`); }
}
/* Ảnh chỉ để người xem, không phải phép kiểm. */
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), timeout: 8000 }).catch(() => console.log(`       (không chụp được ảnh ${name})`)); };
/** Số lượt phần mềm hỏi e-GP (trang của ta xin 50 bản ghi; trang e-GP tự tải danh sách thì xin 10). */
const asked = () => (LOG && fs.existsSync(LOG) ? (fs.readFileSync(LOG, 'utf8').match(/\[mock\] SEARCH page=\d+ size=50/g) || []).length : null);
const names = () => page.$$eval('#list .dc-card h3', (list) => list.map((el) => el.textContent.trim()));
const text = (selector) => page.$eval(selector, (el) => el.innerText.replace(/\s+/g, ' ').trim());
/** Chờ lượt tìm xong, trả tiêu đề kết quả. Lượt nào cũng kiểm: tab người dùng đang xem không bị giật sang e-GP. */
async function finished() {
  const title = await until(() => { const text = document.getElementById('result-title').textContent; return document.getElementById('run').hidden && !document.getElementById('go').disabled && /^(\d+ dự án|Không thấy)/.test(text) ? text : ''; }, 'lượt tìm xong', 60000);
  const front = await page.evaluate(async () => ({ seen: document.visibilityState, active: (await chrome.tabs.query({ active: true, currentWindow: true })).map((tab) => tab.id), mine: (await chrome.tabs.getCurrent()).id }));
  assert.deepEqual([front.seen, front.active], ['visible', [front.mine]], 'tab đang xem bị giật sang chỗ khác');
  return title;
}
const search = async () => { await page.click('#go'); await until(() => !document.getElementById('run').hidden, 'bắt đầu tìm', 8000); return finished(); };
const setWords = async (words) => { await page.fill('#words', words); await page.waitForTimeout(220); };

/* Lần cài đầu, tiện ích tự mở trang "Bắt đầu sử dụng" và trang đó đứng trước. Đóng nó lại rồi đưa tab của ta lên, như người dùng đang ngồi ở tab
   này. Bỏ bước này thì tab của ta nằm nền mà Playwright vẫn báo "visible": phép kiểm "không bị giật tab" vô nghĩa, và lệnh chụp ảnh treo. */
for (let i = 0; i < 40 && !ctx.pages().some((tab) => /onboarding\.html/.test(tab.url())); i++) await page.waitForTimeout(250);
for (const tab of ctx.pages()) if (tab !== page && /onboarding\.html/.test(tab.url())) await tab.close();
await page.bringToFront();

console.log('■ Tìm theo từ gợi ý: dự án → kế hoạch → gói thầu (Chromium)');
await step('Trang chủ: gõ "hồ chứa" và tỉnh rồi bấm Tìm dự án — đúng 8 dự án hồ của tỉnh (cả hồ không ghi "chứa"), gói đang mời thầu đứng đầu, vẫn ở nguyên trang đang xem', async () => {
  await page.goto(`chrome-extension://${ID}/home.html`); await until(() => document.getElementById('home-discover'), 'trang chủ');
  await page.fill('#keyword', 'hồ chứa'); await page.fill('#province', 'Tỉnh Lâm Đồng'); await page.keyboard.press('Escape');
  const before = asked(), t = Date.now(); await page.click('#home-discover');
  await until(() => location.pathname === '/discover.html', 'sang trang Tìm theo từ gợi ý', 8000);
  await until(() => document.querySelectorAll('#list .dc-card').length > 0, 'dự án đầu tiên'); const first = Date.now() - t;
  assert.match(await finished(), /^8 dự án, 8 kế hoạch, 7 gói mời thầu$/); const total = Date.now() - t;
  assert.deepEqual(await names(), ['Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', 'Cải tạo hồ chứa nước Tân Rai và khu tưới', 'Thay thế cống lấy nước hồ Cây Dầu', 'Sửa chữa hồ chứa nước Lộc Thắng',
    'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', 'Khoan phụt chống thấm đập hồ Phước Lợi', 'Sửa chữa, nâng cấp hồ chứa nước Tân Lệ', 'Sửa chữa hồ chứa nước Đắk Re và Đắk Toa']);
  assert.match(await text('#result-sub'), /^“hồ chứa” \(cả “hồ”\) · Tỉnh Lâm Đồng · /);
  assert.match(await text('#list .dc-card'), /Đang mời thầu Còn \d+ ngày.*Gói thầu số 04: Thi công xây dựng Đang mời thầu, nộp trước/);
  assert.match(await text('#list .dc-card:last-child'), /Trúng thầu: Liên danh Xây lắp An Bình – Thủy lợi Miền Cao, 9,21 tỷ \(giảm 4,1%\)/);
  await shot('1-ho-chua');
  const count = before === null ? '' : `, ${asked() - before} câu hỏi`; if (before !== null) assert.ok(asked() - before <= 8, `hỏi e-GP quá nhiều: ${asked() - before}`);
  return `dự án đầu tiên sau ${(first / 1000).toFixed(1)} giây, xong sau ${(total / 1000).toFixed(1)} giây${count}`;
});
await step('Từ ngắn "kè" trong tỉnh có hơn 700 kế hoạch: ra cả kè duyệt gần một năm trước, không cày hết danh sách', async () => {
  await setWords('kè'); const before = asked(); assert.match(await search(), /^2 dự án/);
  assert.deepEqual(await names(), ['Kè chống sạt lở suối Đạ Lây', 'Kè bờ tả sông La Ngà đoạn qua trung tâm xã']);
  assert.equal(await text('#notes'), '', 'e-GP hiểu câu hỏi có dấu thì không có gì phải cảnh báo');
  if (before !== null) assert.ok(asked() - before <= 14, `đọc ${asked() - before} trang`);
  await page.click('#log summary'); await until(() => document.querySelector('#log-body table'), 'bảng câu hỏi'); assert.match(await text('#log-body'), /“kè” · hỏi đúng dấu/); await page.click('#log summary');
});
await step('Gõ không dấu "ho chua, ke": vẫn hiểu; bấm ô giai đoạn, ô giá, ô chữ, ô xếp là đổi ngay', async () => {
  await setWords('ho chua, ke'); assert.match(await search(), /^10 dự án/); assert.equal(await page.inputValue('#words'), 'hồ chứa, kè', 'ô nhập viết lại đúng như đã hiểu');
  await page.click('#stages [data-stage="OPEN"]'); assert.equal((await names()).length, 4); assert.equal(await page.$eval('#stages [data-stage="OPEN"]', (el) => el.getAttribute('aria-pressed')), 'true'); await page.click('#stages [data-stage=""]');
  await page.fill('#from', '40'); await page.waitForTimeout(500); assert.equal((await names()).length, 3); await page.fill('#from', '0,5'); await page.waitForTimeout(500); assert.equal((await names()).length, 10); await page.fill('#from', '');
  await page.selectOption('#sort', 'price'); assert.equal((await names())[0], 'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', 'gói lớn nhất 61,7 tỷ'); await page.selectOption('#sort', 'closing'); assert.equal((await names())[0], 'Kè chống sạt lở suối Đạ Lây', 'sát hạn nhất: còn 3 ngày'); await page.selectOption('#sort', 'relevance');
  await page.fill('#quick', 'la nga'); await page.waitForTimeout(400); assert.deepEqual(await names(), ['Kè bờ tả sông La Ngà đoạn qua trung tâm xã']); await page.fill('#quick', ''); await page.waitForTimeout(400); assert.equal((await names()).length, 10);
});
/** Chữ trong tệp Excel (tệp zip): đọc danh mục cuối tệp rồi giải nén từng phần. */
function workbookText(file) {
  const zip = fs.readFileSync(file); let out = '', at = zip.readUInt32LE(zip.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])) + 16);
  while (zip.readUInt32LE(at) === 0x02014b50) {
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), nameLength = zip.readUInt16LE(at + 28), head = zip.readUInt32LE(at + 42), start = head + 30 + zip.readUInt16LE(head + 26) + zip.readUInt16LE(head + 28), body = zip.subarray(start, start + size);
    if (/\.xml$/.test(zip.toString('utf8', at + 46, at + 46 + nameLength))) out += (method ? zlib.inflateRawSync(body) : body).toString('utf8');
    at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return out;
}
await step('Xuất Excel: đủ mười dự án đang xem, không báo lỗi', async () => {
  await page.click('#excel');
  const file = await until(async () => { const [last] = await chrome.downloads.search({ orderBy: ['-startTime'], limit: 1 }); return last?.state === 'complete' && /spreadsheetml/.test(last.mime) ? { name: last.filename, size: last.fileSize } : null; }, 'tệp Excel', 20000);
  // Playwright đổi tên tệp tải về thành một mã, nên chỉ kiểm phần ruột; tên tệp kiểm ở tests/tim-goi-y-426.test.mjs.
  const inside = workbookText(file.name); for (const name of await names()) assert.ok(inside.includes(name), `thiếu dự án ${name}`);
  assert.equal(await page.$eval('#alert', (el) => el.hidden), true);
  return `${Math.round(file.size / 1024)} KB`;
});
await step('Mở lại trang: thấy ngay kết quả lượt trước, không hỏi e-GP; hồ sơ một gói có tên dự án và lối sang cả kế hoạch', async () => {
  const before = asked(); await page.reload(); await until(() => document.querySelectorAll('#list .dc-card').length === 10, 'kết quả lượt trước', 8000);
  assert.match(await text('#result-sub'), /kết quả lượt trước/); await page.waitForTimeout(1500); assert.equal(asked(), before, 'mở trang mà đã hỏi e-GP');
  const href = await page.$eval('#list .dc-card:nth-child(2) .dc-acts a[href^="brief.html"]', (el) => el.getAttribute('href'));
  await page.goto(`chrome-extension://${ID}/${href}`); await until(() => document.querySelector('.brief-title'), 'hồ sơ quyết định');
  assert.match(await text('#head'), /Gói thầu số 04: Thi công xây dựng Dự án: Sửa chữa, nâng cấp hồ chứa nước Tân Hòa/); await shot('2-ho-so');
  await page.click('#head a[href^="discover.html"]'); assert.match(await finished(), /^1 dự án, 1 kế hoạch, 2 gói mời thầu$/); assert.match(await text('#result-sub'), /^PL26001\d{5} · /);
  await page.goto(`chrome-extension://${ID}/dashboard.html`); assert.ok(await until(() => [...document.querySelectorAll('.result-project')].some((el) => el.textContent.trim() === 'Dự án: Sửa chữa, nâng cấp hồ chứa nước Tân Hòa'), 'tên dự án dưới tên gói ở Kho gói'));
});
await step('Tìm nhanh Ctrl K: gõ từ gợi ý rồi Enter là sang trang này và chạy; không có gì khớp thì nói thẳng, bấm nút nới là tìm lại', async () => {
  await page.goto(`chrome-extension://${ID}/search.html`); await until(() => document.querySelector('#workspace-nav a'), 'khung trang'); await page.waitForTimeout(600);
  await page.keyboard.press('Control+k'); await page.waitForTimeout(400); await page.keyboard.type('nhà máy điện gió'); await until(() => [...document.querySelectorAll('a[href^="discover.html?q="],[data-href^="discover.html?q="]')].length > 0 || /Tìm dự án, kế hoạch, gói thầu có/.test(document.body.innerText), 'dòng tìm theo từ', 6000);
  await page.keyboard.press('Enter'); await until(() => location.pathname === '/discover.html', 'sang trang Tìm theo từ gợi ý', 8000);
  assert.match(await finished(), /^Không thấy dự án nào$/); assert.match(await text('#list'), /e-GP không trả về gì khớp với “nhà máy điện gió” · Tỉnh Lâm Đồng/); assert.ok(await page.$('#list [data-try="days"]')); await shot('3-khong-co');
  await page.click('#list [data-try="days"]'); await until(() => document.getElementById('days').value === '0' && !document.getElementById('run').hidden, 'nới thời gian rồi tìm lại', 8000); await finished();
});
await step('Trang chủ, nút "Gói đang mời" kèm "hồ chứa, kè": ra ngay các gói đang mời của cả hai, không phải 0 gói; không có gói nào đang mời thì nói rõ và hiện phần còn lại', async () => {
  const go = async (words) => { await page.goto(`chrome-extension://${ID}/home.html`); await until(() => document.getElementById('home-go'), 'trang chủ'); await page.fill('#keyword', words); await page.fill('#province', 'Tỉnh Lâm Đồng'); await page.keyboard.press('Escape'); await page.click('#home-go'); await until(() => location.pathname === '/discover.html', 'sang trang Tìm theo từ gợi ý', 8000); await until(() => document.querySelectorAll('#list .dc-card').length > 0, 'dự án đầu tiên'); return finished(); };
  assert.match(await go('hồ chứa, kè'), /^10 dự án/); assert.equal(await page.$eval('#stages [data-stage="OPEN"]', (el) => el.getAttribute('aria-pressed')), 'true'); assert.equal((await names()).length, 4); assert.equal(await text('#notes'), '');
  await page.click('#stages [data-stage=""]'); assert.equal((await names()).length, 10);
  assert.match(await go('khoan phụt'), /^1 dự án/); assert.match(await text('#notes'), /Không thấy gói nào đang mời thầu có từ này\. Bên dưới là mọi dự án tìm được/); assert.deepEqual(await names(), ['Khoan phụt chống thấm đập hồ Phước Lợi']);
});
await step('Gõ tự nhiên: quên dấu phẩy, gõ lẫn tên tỉnh, quá bốn cụm, dán mã IB — đều hiểu đúng và ghi lại đúng như đã hiểu', async () => {
  await page.fill('#province', ''); await page.keyboard.press('Escape'); await page.selectOption('#days', '365'); await setWords('công trình hồ chứa kè lâm đồng'); assert.match(await search(), /^10 dự án/);
  assert.deepEqual([await page.inputValue('#words'), await page.inputValue('#province')], ['hồ chứa, kè', 'Tỉnh Lâm Đồng']); assert.equal(await page.$eval('#presets [data-word="kè"]', (el) => el.getAttribute('aria-pressed')), 'true');
  await setWords('kè, đập, cống, trạm bơm, hồ chứa'); await search(); assert.match(await text('#notes'), /Mỗi lượt tìm tối đa bốn cụm\. Chưa tìm “hồ chứa”\./); await shot('5-qua-bon-cum');
  await page.click('#notes [data-set-words]'); await until(() => !document.getElementById('run').hidden, 'tìm tiếp cụm còn lại', 8000); assert.match(await finished(), /^8 dự án/); assert.equal(await page.inputValue('#words'), 'hồ chứa');
  await setWords('IB2600810001'); assert.match(await search(), /^1 dự án, 1 kế hoạch, 2 gói mời thầu$/); assert.deepEqual(await names(), ['Sửa chữa, nâng cấp hồ chứa nước Tân Hòa']); assert.match(await text('#list .dc-fit'), /Đúng mã thông báo mời thầu/); assert.equal(await page.inputValue('#province'), 'Tỉnh Lâm Đồng', 'tìm theo mã thì ô tỉnh giữ nguyên');
  await page.reload(); await until(() => document.querySelectorAll('#list .dc-card').length === 1, 'kết quả lượt trước', 8000); assert.deepEqual([await page.inputValue('#words'), await page.inputValue('#province')], ['IB2600810001', 'Tỉnh Lâm Đồng'], 'mở lại trang vẫn nhớ tỉnh');
});
await step('Bốn cỡ cửa sổ (1920, 1366, 1024, 760 px): không tràn ngang, không chữ dưới 12 px, nút không bị cắt', async () => {
  await setWords('hồ chứa, kè'); await page.selectOption('#days', '365'); await search();
  for (const [width, height] of [[1920, 1000], [1366, 768], [1024, 768], [760, 900]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(350);
    const bad = await page.evaluate(() => {
      const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, out = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`tràn ngang ${document.documentElement.scrollWidth - innerWidth} px`);
      for (const el of document.querySelectorAll('main *')) if (seen(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 12) out.push(`chữ nhỏ: ${el.textContent.trim().slice(0, 30)}`);
      for (const el of document.querySelectorAll('main button,main .btn')) if (seen(el) && el.scrollWidth > el.clientWidth + 1) out.push(`nút bị cắt: ${el.textContent.trim().slice(0, 30)}`);
      return out.slice(0, 5);
    });
    assert.deepEqual(bad, [], `ở ${width} px`); await shot(`4-${width}`);
  }
});
await step('Không lỗi JavaScript, không lỗi console trong cả kịch bản', async () => { assert.deepEqual(errors, []); });

console.log(`\nTìm theo từ gợi ý (Chromium): ĐẠT ${passed}/${passed + failures.length}`);
await ctx.close(); fs.rmSync(UD, { recursive: true, force: true });
process.exit(failures.length ? 1 : 0);
