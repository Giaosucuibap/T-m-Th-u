/* ============================================================================
 *  KỊCH BẢN: TÌM THEO TỪ GỢI Ý trên máy tính (4.26.0, tìm thẳng gói thầu từ 4.28.0) — Chromium + tiện ích thật, e-GP GIẢ LẬP biết lọc
 *
 *  Yêu cầu của người dùng ngày 25/12/2026: "khi mình tìm theo 1 vài từ gợi ý thì bạn sẽ đưa ra từ kế hoạch lựa chọn nhà thầu cho
 *  đến gói thầu cũng như dự án có liên quan đến từ đó ở vị trí tỉnh đó cho phù hợp nhất"; cùng ngày: "tìm gói thầu đã mở và chưa mở… mình
 *  vẫn gõ một vài tên thì bạn có thể tìm luôn cho mình gói đó sắp chuẩn bị đấu hoặc đã đấu rồi và có kết quả rồi".
 *
 *  Tỉnh giả có 700 kế hoạch không liên quan (tools/test/mock-goi-y.mjs); tên công trình chỉ nằm ở kế hoạch, thông báo mời thầu chỉ
 *  ghi "Gói thầu số 04: Thi công xây dựng"; gói đã có kết quả không ghi địa bàn. Bấm chuột, gõ phím trên giao diện thật:
 *    GÓI THẦU  trang chủ → Tìm gói thầu: ra gói sắp mời, đang mời, đã mở, đã có kết quả của tỉnh trong vài giây, tab đang xem không bị giật sang e-GP;
 *              lọc theo tình trạng, đơn vị trúng, chủ đầu tư, giá, chữ; nhớ sai dấu, công trình đấu đã lâu; gợi ý khi gõ; gói tương tự rồi quay lại;
 *              theo dõi gói và kiểm tra ngay; đánh dấu gói mới so với lần tìm trước; xuất Excel;
 *    DỰ ÁN     từ ngắn "kè" (bỏ dấu thì trùng "Kế hoạch"): ra cả kè duyệt từ gần một năm trước, không phải đọc hết 700 kế hoạch; lọc giai đoạn, giá, chữ; Excel;
 *    CHUNG     mở lại trang không hỏi e-GP; Tìm nhanh Ctrl K; hồ sơ gói → cả kế hoạch; không có gì khớp thì nói thẳng và đưa nút nới; bốn cỡ cửa sổ
 *              không tràn ngang; không lỗi console.
 *
 *  MOCK_CHAOS=autoload,goiy,fillers=700,history=1 node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443; MOCK_LOG để đếm câu hỏi)
 *  xvfb-run -a node tools/test/tim-goi-y.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]
 * ========================================================================== */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { gluedBoxes, describeGlued, MIN_GAP } from './audit-khung.mjs';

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
/** Các thẻ gói đang hiện: [tình trạng, tên đứng đầu thẻ]. */
const packs = () => page.$$eval('#groups .pk-card,#packs .pk-card', (list) => list.map((el) => [el.querySelector('.dc-badge').textContent.trim(), el.querySelector('h3').textContent.trim()]));
const card = (name) => page.locator('.pk-card', { hasText: name }).first();
const mode = async (value) => { await page.click(`#mode [data-mode="${value}"]`); await page.waitForTimeout(150); };
const text = (selector) => page.$eval(selector, (el) => el.innerText.replace(/\s+/g, ' ').trim());
/** Chờ lượt tìm xong, trả tiêu đề kết quả. Lượt nào cũng kiểm: tab người dùng đang xem không bị giật sang e-GP. */
async function finished() {
  const title = await until(() => { const text = document.getElementById('result-title').textContent; return document.getElementById('run').hidden && !document.getElementById('go').disabled && /^(\d+ dự án|\d+ gói (thầu:|khớp)|Không thấy)/.test(text) ? text : ''; }, 'lượt tìm xong', 60000);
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

console.log('■ Tìm theo từ gợi ý: gói thầu, dự án, kế hoạch (Chromium)');
await step('Trang chủ: gõ "hồ chứa" và tỉnh rồi bấm Tìm gói thầu — ra gói sắp mời, đang mời, chờ kết quả, đã có kết quả của tỉnh; vẫn ở nguyên trang đang xem', async () => {
  await page.goto(`chrome-extension://${ID}/home.html`); await until(() => document.getElementById('home-discover'), 'trang chủ');
  await page.fill('#keyword', 'hồ chứa'); await page.fill('#province', 'Tỉnh Lâm Đồng'); await page.keyboard.press('Escape');
  const before = asked(), t = Date.now(); await page.click('#home-discover');
  await until(() => location.pathname === '/discover.html', 'sang trang Tìm theo từ gợi ý', 8000);
  await until(() => document.querySelectorAll('.pk-card').length > 0, 'gói đầu tiên'); const first = Date.now() - t;
  assert.equal(await finished(), '13 gói thầu: 6 chưa mở, 7 đã mở'); const total = Date.now() - t;
  assert.match(await text('#sides'), /^6 Chưa mở thầu còn kịp dự 3 Sắp mời thầu 3 Đang mời thầu 7 Đã mở thầu xem ai trúng, giá bao nhiêu 2 Chờ kết quả 5 Đã có kết quả$/);
  assert.deepEqual((await packs()).slice(0, 6), [['Đang mời thầu', 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa'], ['Đang mời thầu', 'Gói thầu số 12: Nâng cấp tràn xả lũ hồ chứa'], ['Đang mời thầu', 'Thay thế cống lấy nước hồ Cây Dầu'],
    ['Sắp mời thầu', 'Sửa chữa hồ chứa nước Lộc Thắng'], ['Sắp mời thầu', 'Gói thầu số 09: Xây lắp hệ thống kênh'], ['Sắp mời thầu', 'Gói thầu số 02: Khoan phụt, xử lý thấm thân đập']]);
  assert.match(await text('#result-sub'), /^“hồ chứa” \(cả “hồ”\) · Tỉnh Lâm Đồng · Xây lắp · 1 năm gần đây/); assert.match(await text('.pk-card'), /Nộp trước \d\d:\d\d ngày \d\d\/\d\d\/\d{4}, đăng/);
  assert.match(await card('Tuyền Lâm').innerText(), /Công ty TNHH Xây lắp An Bình trúng thầu ngày \d\d\/\d\d\/\d{4}, 3 nhà thầu dự/); await shot('1-goi-thau');
  const count = before === null ? '' : `, ${asked() - before} câu hỏi`; if (before !== null) assert.ok(asked() - before <= 14, `hỏi e-GP quá nhiều: ${asked() - before}`);
  return `gói đầu tiên sau ${(first / 1000).toFixed(1)} giây, xong sau ${(total / 1000).toFixed(1)} giây${count}`;
});
await step('Lọc ngay trên kết quả: đã có kết quả, đơn vị hay trúng, chủ đầu tư, giá, sát hạn, chữ; bỏ lọc là trở lại đủ', async () => {
  await page.click('#sides [data-stage="DONE"]'); assert.deepEqual([...new Set((await packs()).map(([stage]) => stage))], ['Đã có kết quả']); assert.equal((await packs()).length, 5);
  assert.match(await text('.pk-insight'), /Giá trúng thường thấp hơn giá gói khoảng 4,1%\. Một nửa số gói giảm từ 3,3% đến 4,1%, gói giảm nhiều nhất 6,2%\. Tính trên 5 gói/); await shot('1-da-co-ket-qua');
  await page.click('.pk-insight [data-winner="Công ty Cổ phần Thủy lợi Miền Cao"]'); assert.equal((await packs()).length, 2); assert.match(await text('#active'), /Đang lọc: Công ty Cổ phần Thủy lợi Miền Cao trúng ×/); await page.click('#active [data-drop="winner"]'); assert.equal((await packs()).length, 5);
  await page.click('.pk-group [data-side=""]'); assert.equal((await packs()).length, 13);
  const owner = await page.$eval('#owner option:nth-child(2)', (el) => [el.value, Number(el.textContent.match(/\((\d+)\)$/)[1])]); await page.selectOption('#owner', owner[0]); assert.equal((await packs()).length, owner[1], 'số ghi trong ô chọn đúng bằng số thẻ hiện ra'); await page.selectOption('#owner', '');
  await page.fill('#from', '40'); await page.waitForTimeout(450); assert.equal(await text('#result-title'), '3 gói khớp bộ lọc, trong 13 gói tìm được', 'tiêu đề, hai khung và số thẻ khớp nhau'); assert.match(await text('#sides'), /^0 Chưa mở thầu .* 3 Đã mở thầu/); assert.deepEqual((await packs()).map(([, name]) => name).sort(), ['Gói thầu số 08: Xây lắp cụm đầu mối', 'Sửa chữa, nâng cấp hồ chứa nước Tân Lệ', 'Xây lắp cụm đầu mối hồ chứa nước Ka La']); await page.fill('#from', ''); await page.waitForTimeout(450);
  await page.selectOption('#sort', 'closing'); assert.equal((await packs())[0][1], 'Thay thế cống lấy nước hồ Cây Dầu', 'sát hạn nhất'); await page.selectOption('#sort', 'relevance');
  await page.fill('#quick', 'tuyen lam'); await page.waitForTimeout(400); assert.deepEqual(await packs(), [['Đã có kết quả', 'Thi công nâng cấp hồ chứa nước Tuyền Lâm']]); await page.fill('#quick', 'không có gói này'); await page.waitForTimeout(400); await page.click('#packs [data-clear]'); assert.equal((await packs()).length, 13);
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
let files = 0;
/** Bấm Xuất Excel, chờ tệp MỚI tải xong, trả phần chữ bên trong. Playwright đổi tên tệp tải về thành một mã, nên tên tệp kiểm ở bài đơn vị. */
async function workbook() {
  await page.click('#excel');
  const file = await until(async (had) => { const list = await chrome.downloads.search({ orderBy: ['-startTime'], limit: 10 }), done = list.filter((one) => one.state === 'complete' && /spreadsheetml/.test(one.mime)); return done.length > had ? { name: done[0].filename, size: done[0].fileSize, count: done.length } : null; }, 'tệp Excel', 20000, files);
  files = file.count; assert.equal(await page.$eval('#alert', (el) => el.hidden), true); return { inside: workbookText(file.name), size: `${Math.round(file.size / 1024)} KB` };
}
await step('Xuất Excel danh sách gói: đủ 13 gói đang xem, có trang mặt bằng giá trúng', async () => {
  const { inside, size } = await workbook(); for (const [stage, name] of await packs()) assert.ok(inside.includes(name) && inside.includes(stage), `thiếu gói ${name}`); assert.ok(inside.includes('Mặt bằng giá trúng')); return size;
});
await step('Chỉ nhớ tên con suối, gõ không dấu, công trình đấu hơn hai năm trước: tự tìm cả các năm trước, gói đúng đứng đầu, nói rõ gói nào chưa rõ tỉnh', async () => {
  await setWords('suoi da ham'); assert.match(await search(), /^\d+ gói thầu: 0 chưa mở/); const list = await packs();
  assert.deepEqual(list.slice(0, 2).map(([, name]) => name).sort(), ['Thi công kè chống sạt lở suối Đạ Hàm giai đoạn 2', 'Thi công xây dựng kè chống sạt lở suối Đạ Hàm, xã Đạ Tẻh']);
  const notes = await text('#notes'); assert.match(notes, /Trong 1 năm gần đây có quá ít kết quả nên phần mềm tìm luôn cả các năm trước/); assert.match(notes, /chưa rõ ở tỉnh nào/); assert.match(await card('giai đoạn 2').innerText(), /Chưa rõ tỉnh/); await shot('2-nho-mang-mang');
});
await step('Gợi ý khi gõ: chạm ô trống ra các lượt vừa tìm; gõ hai chữ ra tên công trình đã gặp, chọn bằng phím; quên bật bộ gõ thì đọc lại hộ', async () => {
  const before = asked(); await page.evaluate(() => document.activeElement?.blur()); await page.fill('#words', ''); await page.click('#words'); await until(() => document.querySelectorAll('.ws-opt').length === 2, 'hai lượt vừa tìm', 5000);
  assert.match(await text('.ws-pop'), /^Vừa tìm, chạm để tìm lại su\S+ \S+ \S+ Lâm Đồng · \d+ gói · \d\d\/\d\d\/\d{4} hồ chứa Lâm Đồng · 13 gói/i);
  await page.keyboard.type('hoof chuwas', { delay: 25 }); await until(() => document.querySelector('.ws-opt .sg-title')?.textContent === 'hồ chứa', 'dòng đọc lại chữ', 5000); assert.match(await text('.ws-opt'), /bộ gõ tiếng Việt chưa bật/);
  await page.keyboard.press('Escape'); assert.equal(await page.$eval('.ws-pop', (el) => el.hidden), true); await page.fill('#words', ''); await page.keyboard.type('tan hoa', { delay: 25 }); await until(() => [...document.querySelectorAll('.ws-opt .sg-title')].some((el) => /Tân Hòa/.test(el.textContent)), 'tên công trình đã gặp', 5000);
  const box = await page.$eval('.ws-opt', (el) => { const icon = el.querySelector('svg').getBoundingClientRect(), name = el.querySelector('.sg-title').getBoundingClientRect(); return { beside: icon.right <= name.left, level: Math.abs(icon.top - name.top) < 14 }; }); assert.deepEqual(box, { beside: true, level: true }, 'biểu tượng nằm cạnh tên');
  // Danh sách gợi ý không được đè lên ô Tỉnh và nút tìm: bấm vào đó mà thành chọn nhầm một gợi ý là hỏng cả lượt tìm.
  assert.deepEqual(await page.evaluate(() => ['province', 'category', 'open', 'days', 'go'].map((id) => { const el = document.getElementById(id), r = el.getBoundingClientRect(), top = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el === top || el.contains(top); })), [true, true, true, true, true]); await shot('3-goi-y');
  if (before !== null) assert.equal(asked(), before, 'gợi ý mà đã hỏi e-GP'); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await until(() => !document.getElementById('run').hidden, 'chọn tên là tìm luôn', 8000); assert.match(await finished(), /^\d+ gói thầu/); assert.equal((await packs())[0][1], 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa');
});
await step('Gói tương tự đã có kết quả: một lượt tìm mới lọc sẵn theo giá, bấm quay lại là đúng kết quả cũ, không hỏi lại', async () => {
  await setWords('hồ chứa'); await search(); await card('Tân Hòa').locator('[data-act="similar"]').click(); await until(() => !document.getElementById('run').hidden, 'tìm gói tương tự', 8000); await finished();
  assert.deepEqual([await page.inputValue('#open'), await page.inputValue('#words')], ['da', 'hồ chứa nước']); assert.match(await text('#active'), /Giá 19,2 tỷ đến 76,8 tỷ/); assert.match(await text('#result-title'), /^\d+ gói khớp bộ lọc, trong \d+ gói tìm được$/); assert.ok((await packs()).length > 0 && (await packs()).every(([stage]) => stage === 'Đã có kết quả')); await shot('4-goi-tuong-tu');
  const before = asked(); assert.match(await text('#back'), /Kết quả tìm “hồ chứa” vẫn còn/); await page.click('#back-go'); assert.equal(await text('#result-title'), '13 gói thầu: 6 chưa mở, 7 đã mở'); assert.deepEqual([await page.inputValue('#words'), await page.inputValue('#open'), await page.$eval('#excel', (el) => el.disabled)], ['hồ chứa', '', true]); assert.equal(asked(), before);
});
await step('Theo dõi một gói sắp mời: có ngay ở đầu trang, bấm Kiểm tra ngay thì hỏi e-GP rồi trả lại đúng kết quả đang xem; trang Hôm nay có tên gói', async () => {
  await search(); await card('Lộc Thắng').locator('[data-act="follow"]').click(); await until(() => !document.getElementById('follow').hidden, 'khung đang theo dõi', 5000); assert.match(await card('Lộc Thắng').innerText(), /Đang theo dõi/);
  await page.click('#follow-head'); const before = asked(); await page.click('#follow [data-check]'); await until(() => /chưa có gì mới/.test(document.getElementById('follow-body').textContent) && document.getElementById('run').hidden, 'kiểm tra xong', 20000);
  if (before !== null) assert.ok(asked() - before >= 1 && asked() - before <= 3, `hỏi ${asked() - before} câu`); assert.equal(await text('#result-title'), '13 gói thầu: 6 chưa mở, 7 đã mở'); assert.equal((await packs()).length, 13); assert.match(await page.$eval('#follow .fw-acts a', (el) => `${el.textContent} ${el.href}`), /^Mở kế hoạch https:\/\/muasamcong\.m[a-z]+\.gov\.vn\//); await shot('5-theo-doi');
  await page.goto(`chrome-extension://${ID}/home.html`); await until(() => !document.getElementById('home-follow').hidden, 'khung theo dõi ở trang Hôm nay', 6000); assert.match(await text('#home-follow'), /Đang theo dõi 1 gói Mở và kiểm tra Sửa chữa hồ chứa nước Lộc Thắng .* Sắp mời thầu/); await shot('6-hom-nay');
  await page.click('#home-follow .home-row'); await until(() => location.pathname === '/discover.html' && document.getElementById('follow')?.open, 'mở đúng khung theo dõi', 8000); await page.click('#follow [data-drop-follow]'); await until(() => document.getElementById('follow').hidden, 'bỏ theo dõi', 5000);
});
await step('Tìm lại đúng từ cũ: gói chưa thấy lần trước có nhãn "Mới"; nút Gửi chép sẵn đoạn chữ', async () => {
  await page.evaluate(() => { const list = JSON.parse(localStorage.getItem('gscb_discover_recent')), row = list.find((one) => one.words === 'hồ chứa'); row.seen = row.seen.filter((key) => !key.includes('|OPEN')).concat('TB:IB0000000000|DONE'); localStorage.setItem('gscb_discover_recent', JSON.stringify(list)); });
  await page.reload(); await until(() => document.querySelectorAll('.pk-card').length === 13, 'kết quả lượt trước', 8000); await search(); assert.equal(await page.$$eval('.pk-card .pk-new', (list) => list.length), 3); assert.match(await text('#notes'), /có 3 gói mới hoặc vừa đổi tình trạng/);
  await card('Tân Hòa').locator('[data-act="share"]').click(); await until(() => /Đã chép, dán vào Zalo/.test(document.querySelector('.pk-card [data-act="share"]').textContent), 'đã chép', 4000);
});
await step('Cách xem Dự án, kế hoạch: đúng 12 dự án hồ của tỉnh (cả hồ không ghi "chứa"), thẻ có mốc thời gian, kế hoạch và từng gói', async () => {
  await mode('duan'); assert.equal(await text('#result-title'), '12 dự án, 8 kế hoạch, 11 gói mời thầu');
  assert.deepEqual((await names()).slice(0, 8), ['Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', 'Cải tạo hồ chứa nước Tân Rai và khu tưới', 'Thay thế cống lấy nước hồ Cây Dầu', 'Sửa chữa hồ chứa nước Lộc Thắng',
    'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', 'Khoan phụt chống thấm đập hồ Phước Lợi', 'Sửa chữa, nâng cấp hồ chứa nước Tân Lệ', 'Sửa chữa hồ chứa nước Đắk Re và Đắk Toa']);
  assert.match(await text('#list .dc-card'), /Đang mời thầu Còn \d+ ngày.*Gói thầu số 04: Thi công xây dựng Đang mời thầu, nộp trước/);
  assert.match(await page.locator('#list .dc-card', { hasText: 'Đắk Re' }).innerText().then((value) => value.replace(/\s+/g, ' ')), /Trúng thầu: Liên danh Xây lắp An Bình – Thủy lợi Miền Cao, 9,21 tỷ \(giảm 4,1%\)/); await shot('7-du-an');
});
await step('Từ ngắn "kè" trong tỉnh có hơn 700 kế hoạch: ra cả kè duyệt gần một năm trước, không cày hết danh sách', async () => {
  await setWords('kè'); const before = asked(); await search(); const list = await names();
  for (const name of ['Kè chống sạt lở suối Đạ Lây', 'Kè bờ tả sông La Ngà đoạn qua trung tâm xã']) assert.ok(list.includes(name), `thiếu ${name}: ${list.join(' | ')}`); assert.ok(list.every((name) => /kè/i.test(name)), `lẫn chữ khác: ${list.join(' | ')}`);
  assert.doesNotMatch(await text('#notes'), /còn sót|Mới đọc/, 'e-GP hiểu câu hỏi có dấu thì không có gì phải cảnh báo');
  if (before !== null) assert.ok(asked() - before <= 20, `đọc ${asked() - before} trang`);
  await page.click('#log summary'); await until(() => document.querySelector('#log-body table'), 'bảng câu hỏi'); assert.match(await text('#log-body'), /“kè” · hỏi đúng dấu/); await page.click('#log summary');
});
await step('Gõ không dấu "ho chua, ke": vẫn hiểu; bấm ô giai đoạn, ô giá, ô chữ, ô xếp là đổi ngay', async () => {
  await setWords('ho chua, ke'); assert.match(await search(), /^14 dự án/); assert.equal(await page.inputValue('#words'), 'hồ chứa, kè', 'ô nhập viết lại đúng như đã hiểu');
  await page.click('#stages [data-stage="OPEN"]'); assert.equal((await names()).length, 4); assert.equal(await page.$eval('#stages [data-stage="OPEN"]', (el) => el.getAttribute('aria-pressed')), 'true'); await page.click('#stages [data-stage=""]');
  await page.fill('#from', '40'); await page.waitForTimeout(500); assert.equal((await names()).length, 4); await page.fill('#from', '0,5'); await page.waitForTimeout(500); assert.equal((await names()).length, 14); await page.fill('#from', '');
  await page.selectOption('#sort', 'price'); assert.equal((await names())[0], 'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', 'gói lớn nhất 61,7 tỷ'); await page.selectOption('#sort', 'closing'); assert.equal((await names())[0], 'Kè chống sạt lở suối Đạ Lây', 'sát hạn nhất: còn 3 ngày'); await page.selectOption('#sort', 'relevance');
  await page.fill('#quick', 'la nga'); await page.waitForTimeout(400); assert.deepEqual(await names(), ['Kè bờ tả sông La Ngà đoạn qua trung tâm xã']); await page.fill('#quick', ''); await page.waitForTimeout(400); assert.equal((await names()).length, 14);
});
await step('Xuất Excel: đủ mọi dự án đang xem, không báo lỗi', async () => {
  const { inside, size } = await workbook(); for (const name of await names()) assert.ok(inside.includes(name), `thiếu dự án ${name}`); return size;
});
await step('Mở lại trang: thấy ngay kết quả lượt trước, không hỏi e-GP; hồ sơ một gói có tên dự án và lối sang cả kế hoạch', async () => {
  const before = asked(); await page.reload(); await until(() => document.querySelectorAll('#list .dc-card').length === 14, 'kết quả lượt trước', 8000);
  assert.match(await text('#result-sub'), /kết quả lượt trước/); await page.waitForTimeout(1500); assert.equal(asked(), before, 'mở trang mà đã hỏi e-GP');
  const href = await page.$eval('#list .dc-card:nth-child(2) .dc-acts a[href^="brief.html"]', (el) => el.getAttribute('href'));
  await mode('goi'); await page.goto(`chrome-extension://${ID}/${href}`); await until(() => document.querySelector('.brief-title'), 'hồ sơ quyết định');
  assert.match(await text('#head'), /Gói thầu số 04: Thi công xây dựng Dự án: Sửa chữa, nâng cấp hồ chứa nước Tân Hòa/); await shot('8-ho-so');
  await page.click('#head a[href^="discover.html"]'); assert.match(await finished(), /^1 dự án, 1 kế hoạch, 2 gói mời thầu$/, 'từ hồ sơ sang là xem trọn dự án, dù người dùng đang quen cách xem Gói thầu'); assert.match(await text('#result-sub'), /^PL26001\d{5} · /);
  await page.reload(); await until(() => document.querySelectorAll('#list .dc-card').length === 1, 'tải lại thì vẫn đúng chỗ đang xem', 8000); await page.goto(`chrome-extension://${ID}/discover.html`); await until(() => document.querySelectorAll('.pk-card').length > 0, 'mở lại từ menu thì về cách xem người dùng đã chọn', 8000); assert.equal(await page.$eval('#mode [data-mode="goi"]', (el) => el.getAttribute('aria-pressed')), 'true');
  await page.goto(`chrome-extension://${ID}/dashboard.html`); assert.ok(await until(() => [...document.querySelectorAll('.result-project')].some((el) => el.textContent.trim() === 'Dự án: Sửa chữa, nâng cấp hồ chứa nước Tân Hòa'), 'tên dự án dưới tên gói ở Kho gói'));
});
await step('Tìm nhanh Ctrl K: gõ từ gợi ý rồi Enter là sang trang này và chạy; không có gì khớp thì nói thẳng, bấm nút nới là tìm lại', async () => {
  await page.goto(`chrome-extension://${ID}/search.html`); await until(() => document.querySelector('#workspace-nav a'), 'khung trang'); await page.waitForTimeout(600);
  await page.keyboard.press('Control+k'); await page.waitForTimeout(400); await page.keyboard.type('nhà máy điện gió'); await until(() => [...document.querySelectorAll('a[href^="discover.html?q="],[data-href^="discover.html?q="]')].length > 0 || /Tìm gói thầu, dự án có/.test(document.body.innerText), 'dòng tìm theo từ', 6000);
  await page.keyboard.press('Enter'); await until(() => location.pathname === '/discover.html', 'sang trang Tìm theo từ gợi ý', 8000);
  assert.match(await finished(), /^Không thấy gói thầu nào$/); assert.match(await text('#packs'), /e-GP không trả về gì khớp với “nhà máy điện gió” · Tỉnh Lâm Đồng/); assert.ok(await page.$('#packs [data-try="category"]')); await shot('9-khong-co');
  await page.click('#packs [data-try="category"]'); await until(() => document.getElementById('category').value === '' && !document.getElementById('run').hidden, 'nới loại gói rồi tìm lại', 8000); await finished(); await page.selectOption('#category', 'XL');
});
await step('Trang chủ, nút "Gói đang mời" kèm "hồ chứa, kè": ra ngay các gói đang mời của cả hai, không phải 0 gói; không có gói nào đang mời thì nói rõ và hiện phần còn lại', async () => {
  const go = async (words) => { await page.goto(`chrome-extension://${ID}/home.html`); await until(() => document.getElementById('home-go'), 'trang chủ'); await page.fill('#keyword', words); await page.fill('#province', 'Tỉnh Lâm Đồng'); await page.keyboard.press('Escape'); await page.selectOption('#category', 'XL'); await page.click('#home-go'); await until(() => location.pathname === '/discover.html', 'sang trang Tìm theo từ gợi ý', 8000); await until(() => document.querySelectorAll('.pk-card').length > 0, 'gói đầu tiên'); return finished(); };
  assert.equal(await go('hồ chứa, kè'), '15 gói thầu: 8 chưa mở, 7 đã mở'); assert.equal(await page.$eval('#sides [data-stage="OPEN"]', (el) => el.getAttribute('aria-pressed')), 'true'); assert.deepEqual((await packs()).map(([stage]) => stage), Array(4).fill('Đang mời thầu')); assert.equal(await text('#notes'), '');
  await page.click('.pk-group [data-side=""]'); assert.equal((await packs()).length, 15);
  assert.match(await go('khoan phụt'), /^\d+ gói thầu: 1 chưa mở/); assert.match(await text('#notes'), /Không thấy gói nào đang mời thầu có từ này\. Bên dưới là mọi gói tìm được/); assert.deepEqual((await packs())[0], ['Sắp mời thầu', 'Gói thầu số 02: Khoan phụt, xử lý thấm thân đập']); assert.match(await text('.pk-card'), /Dự án: Khoan phụt chống thấm đập hồ Phước Lợi/);
});
await step('Gõ tự nhiên: quên dấu phẩy, gõ lẫn tên tỉnh, quá bốn cụm, dán mã IB — đều hiểu đúng và ghi lại đúng như đã hiểu', async () => {
  await page.fill('#province', ''); await page.keyboard.press('Escape'); await page.selectOption('#days', '365'); await setWords('công trình hồ chứa kè lâm đồng'); assert.match(await search(), /^15 gói thầu/);
  assert.deepEqual([await page.inputValue('#words'), await page.inputValue('#province')], ['hồ chứa, kè', 'Tỉnh Lâm Đồng']); assert.equal(await page.$eval('#presets [data-word="kè"]', (el) => el.getAttribute('aria-pressed')), 'true');
  await setWords('kè, đập, cống, trạm bơm, hồ chứa'); await search(); assert.match(await text('#notes'), /Mỗi lượt tìm tối đa bốn cụm\. Chưa tìm “hồ chứa”\./); await shot('10-qua-bon-cum');
  await page.click('#notes [data-set-words]'); await until(() => !document.getElementById('run').hidden, 'tìm tiếp cụm còn lại', 8000); assert.match(await finished(), /^13 gói thầu/); assert.equal(await page.inputValue('#words'), 'hồ chứa');
  await setWords('IB2600810001'); await search(); assert.equal((await packs())[0][1], 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa'); assert.match(await text('.pk-card .dc-fit'), /Đúng mã thông báo mời thầu/); await mode('duan'); assert.equal(await text('#result-title'), '1 dự án, 1 kế hoạch, 2 gói mời thầu'); await mode('goi'); assert.equal(await page.inputValue('#province'), 'Tỉnh Lâm Đồng', 'tìm theo mã thì ô tỉnh giữ nguyên');
  await page.reload(); await until(() => document.querySelectorAll('.pk-card').length > 0, 'kết quả lượt trước', 8000); assert.deepEqual([await page.inputValue('#words'), await page.inputValue('#province')], ['IB2600810001', 'Tỉnh Lâm Đồng'], 'mở lại trang vẫn nhớ tỉnh');
});
await step('Bốn cỡ cửa sổ (1920, 1366, 1024, 760 px), cả hai cách xem: không tràn ngang, không chữ dưới 12 px, nút không bị cắt', async () => {
  await setWords('hồ chứa, kè'); await page.selectOption('#days', '365'); await search(); await page.evaluate(() => { for (const el of document.querySelectorAll('main details:not([open])')) el.open = true; });
  for (const [width, height, how] of [[1920, 1000, 'goi'], [1366, 768, 'goi'], [1024, 768, 'goi'], [760, 900, 'goi'], [760, 900, 'duan'], [1366, 768, 'duan']]) {
    await page.setViewportSize({ width, height }); if (await page.$eval(`#mode [data-mode="${how}"]`, (el) => el.getAttribute('aria-pressed')) !== 'true') await mode(how); await page.waitForTimeout(350);
    const bad = await page.evaluate(() => {
      const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0; }, out = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) out.push(`tràn ngang ${document.documentElement.scrollWidth - innerWidth} px`);
      for (const el of document.querySelectorAll('main *')) if (seen(el) && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && parseFloat(getComputedStyle(el).fontSize) < 12) out.push(`chữ nhỏ: ${el.textContent.trim().slice(0, 30)}`);
      for (const el of document.querySelectorAll('main button,main .btn')) if (seen(el) && el.scrollWidth > el.clientWidth + 1) out.push(`nút bị cắt: ${el.textContent.trim().slice(0, 30)}`);
      return out.slice(0, 5);
    });
    assert.deepEqual(bad, [], `ở ${width} px, cách xem ${how}`); await shot(`11-${how}-${width}`);
  }
});
/** Chữ nào không đủ tương phản với nền của nó (WCAG AA: 4,5:1, chữ lớn 3:1). Cùng cách đo với ui-shots.mjs; ở đây trang có đủ thẻ gói, nhãn, khung màu. */
const pale = () => page.evaluate(() => {
  const rgb = (s) => { const m = String(s).match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(',').map(parseFloat); return { r: v[0], g: v[1], b: v[2], a: v[3] ?? 1 }; }, lum = ({ r, g, b }) => { const f = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const ground = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a >= 0.9) return c; } return { r: 255, g: 255, b: 255 }; }, out = []; let count = 0;
  for (const el of document.querySelectorAll('main *')) {
    if (![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) || !el.getClientRects().length || el.closest('[aria-hidden="true"],.sr-only,option,:disabled')) continue;
    const cs = getComputedStyle(el), c = rgb(cs.color); if (!c || cs.visibility === 'hidden') continue; count++;
    const a = lum(c), b = lum(ground(el)), ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05), size = parseFloat(cs.fontSize), big = size >= 24 || (size >= 18.66 && parseInt(cs.fontWeight, 10) >= 700);
    if (ratio < (big ? 3 : 4.5)) out.push(`${el.className || el.tagName} "${el.textContent.trim().slice(0, 30)}" ${ratio.toFixed(2)}:1`);
  }
  return { count, out: out.slice(0, 8) };
});
await step('Mọi chữ trên thẻ gói, nhãn, khung màu đọc rõ (từ 4,5:1); không hai khung nào dính nhau, ở cả hai cách xem', async () => {
  await page.setViewportSize({ width: 1366, height: 860 }); let total = 0;
  for (const how of ['goi', 'duan']) { if (await page.$eval(`#mode [data-mode="${how}"]`, (el) => el.getAttribute('aria-pressed')) !== 'true') await mode(how); const look = await pale(); assert.deepEqual(look.out, [], `cách xem ${how}`); total += look.count; assert.deepEqual(describeGlued('discover.html', await page.evaluate(gluedBoxes, MIN_GAP)), [], `cách xem ${how}`); }
  await mode('goi'); await page.click('#sides [data-stage="DONE"]'); await page.locator('.pk-card [data-act="follow"]').first().click(); await until(() => !document.getElementById('follow').hidden, 'khung theo dõi', 5000); await page.evaluate(() => { document.getElementById('follow').open = true; }); const look = await pale(); assert.deepEqual(look.out, [], 'đang lọc và đang theo dõi'); return `${total + look.count} khối chữ`;
});
await step('Không lỗi JavaScript, không lỗi console trong cả kịch bản', async () => { assert.deepEqual(errors, []); });

console.log(`\nTìm theo từ gợi ý (Chromium): ĐẠT ${passed}/${passed + failures.length}`);
await ctx.close(); fs.rmSync(UD, { recursive: true, force: true });
process.exit(failures.length ? 1 : 0);
