/* ============================================================================
 *  KỊCH BẢN: CẬP NHẬT CHỦ ĐẦU TƯ TỪ e-GP VÀ TÊN ĐƠN VỊ THEO HỒ SƠ MỚI NHẤT (4.36.0) — Chromium + tiện ích thật, e-GP GIẢ LẬP biết lọc
 *
 *  Yêu cầu của người dùng ngày 28/12/2026: "bạn hãy dò lại tất cả tên công ty, cũng như các chủ đầu tư sau khi sát nhập, vì ví dụ như hiện nay công ty này đã đổi tên
 *  ngắn lại. cách chính xác nhất là bạn hãy lấy thông tin từ trang muasamcong kể từ sau sát nhập để cập nhật thêm các chủ đầu tư mới, từ xã phường, cho tới các cơ quan
 *  ban ngành."
 *
 *  Các đơn vị trong máy chủ thử đều là BỊA (tools/test/mock-goi-y.mjs, `owners`): một công ty giữ mã nhưng đổi sang tên ngắn hơn từ 09/2026, phường xã lập sau
 *  01/07/2025, một Phòng cấp huyện còn đăng kế hoạch đầu tháng 7/2025. Bấm chuột, gõ phím trên giao diện thật:
 *    TRƯỚC      ô Chủ đầu tư của trang Kế hoạch mới có các Ban soạn sẵn; đầu khung gợi ý có dòng mời cập nhật từ e-GP;
 *    CẬP NHẬT   bấm một nút: phần mềm đọc danh sách kế hoạch từng tháng kể từ 07/2025, có dòng tiến độ và nút Dừng, tab đang xem không bị giật sang e-GP;
 *    SAU        gõ tên CŨ của công ty vẫn ra, dưới tên MỚI, kèm "trước đây"; chọn thì thẻ ghi tên mới; có UBND phường xã, sở ngành; đơn vị mang tên cấp huyện nằm cuối;
 *               tra kế hoạch theo mã ra cả hồ sơ đăng dưới tên cũ; trang Tìm gói thầu dùng chung danh sách;
 *    NHƯỜNG     đang cập nhật mà bấm Tra cứu thì lượt cập nhật nhường, tháng đã đọc vẫn giữ, bấm "Đọc tiếp" thì chạy nốt; bấm Dừng thì dừng;
 *    CHUNG      bốn cỡ cửa sổ không tràn ngang khi khung gợi ý đang mở; không lỗi console.
 *
 *  MOCK_CHAOS=autoload,goiy,units=1,slow=900 node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443; slow để kịp bấm giữa lượt)
 *  xvfb-run -a node tools/test/chu-dau-tu.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]
 * ========================================================================== */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EXT = path.resolve(process.argv[2] || ''), SHOTS = process.argv[3] || '', PORT = process.env.MOCK_PORT || 9443;
if (!process.argv[2]) { console.error('Thiếu thư mục tiện ích.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const OLD = 'CÔNG TY TNHH MỘT THÀNH VIÊN KHAI THÁC CÔNG TRÌNH THỦY LỢI MIỀN ĐÔNG', NEW = 'Công ty TNHH MTV Thủy lợi Miền Đông', WARD = 'Ủy ban nhân dân phường Trấn Biên Đông', ROOM = 'Phòng Kinh tế và Hạ tầng huyện Thử Nghiệm Đông';

const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-chu-dau-tu-'));
const ctx = await chromium.launchPersistentContext(UD, { headless: false, viewport: { width: 1366, height: 860 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run', '--proxy-server=direct://', '--proxy-bypass-list=*', '--ignore-certificate-errors',
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-default-apps',
    `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}, MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1`] });
const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const ID = new URL(sw.url()).host, page = await ctx.newPage(), errors = [];
// Trang hướng dẫn lần đầu tự mở ở một tab khác: đóng đi, để "tab đang xem" đúng là trang đang thử. Phải CHỜ nó hiện ra rồi mới đóng: chờ cứng 0,8 giây thì trên máy
// đang bận nó mở muộn hơn, chiếm chỗ tab đang xem giữa bài và làm bước "tab đang xem vẫn là trang Kế hoạch" hỏng oan (gặp ngày 28/12/2026 khi chạy sáu làn cùng lúc).
for (let i = 0; i < 40 && !ctx.pages().some((tab) => /onboarding\.html/.test(tab.url())); i++) await page.waitForTimeout(250);
for (const other of ctx.pages()) if (other !== page) await other.close().catch(() => {}); await page.bringToFront();
page.on('pageerror', (error) => errors.push(error.message)); page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

async function until(fn, what, timeout = 30000, arg) {
  for (const t = Date.now(); ;) { const value = await page.evaluate(fn, arg).catch(() => null); if (value) return value; if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ: ${what}`); await page.waitForTimeout(120); }
}
let passed = 0; const failures = [];
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), timeout: 8000 }).catch(() => console.log(`       (không chụp được ảnh ${name})`)); };
async function step(name, fn) {
  const t = Date.now();
  try { const note = await fn(); passed++; console.log(`  ĐẠT  ${name}${note ? ` — ${note}` : ''} (${((Date.now() - t) / 1000).toFixed(1)}s)`); }
  catch (error) { failures.push(name); console.log(`  HỎNG ${name}\n       ${String(error?.message || error).split('\n').slice(0, 14).join('\n       ')}`); await shot(`hong-${failures.length}`); }
}
const send = (type, payload = {}) => page.evaluate(([t, p]) => chrome.runtime.sendMessage({ type: t, payload: p }), [type, payload]);
const open = async (name) => { await page.goto(`chrome-extension://${ID}/${name}`); await page.waitForTimeout(600); };
/** Chọn tỉnh như người dùng gõ rồi rời ô. */
const province = async (name) => { await page.fill('#province', name); await page.dispatchEvent('#province', 'change'); await page.keyboard.press('Escape'); await page.waitForTimeout(150); };
/** Bấm vào ô Chủ đầu tư, gõ (nếu có), chờ khung gợi ý. Trả về các dòng gợi ý và dòng cập nhật. */
async function suggest(typed = '') {
  await page.click('#investor'); await page.fill('#investor', typed); await page.waitForTimeout(250);
  await until(() => { const list = document.getElementById('investor-directory-list'); return list && !list.hidden && list.querySelector('.investor-directory-coverage'); }, 'khung gợi ý chủ đầu tư', 15000);
  return page.evaluate(() => { const list = document.getElementById('investor-directory-list'), scan = list.querySelector('.investor-directory-scan');
    return { head: list.querySelector('.investor-directory-head')?.textContent || '', scan: scan && !scan.hidden ? scan.querySelector('span').textContent : '', button: scan?.querySelector('button')?.textContent || '',
      rows: [...list.querySelectorAll('[role="option"]')].map((el) => ({ name: el.querySelector('strong').textContent, meta: el.querySelector('.investor-directory-meta').textContent, dim: el.classList.contains('is-former') })), foot: list.querySelector('.investor-directory-coverage').textContent }; });
}
const closeList = async () => { await page.keyboard.press('Escape'); await page.click('h1, .page-title, body', { position: { x: 5, y: 5 } }).catch(() => {}); await page.waitForTimeout(150); };
const scanLine = () => page.evaluate(() => { const box = document.querySelector('.investor-scan'); return box && !box.hidden ? { text: box.querySelector('.investor-scan-text').textContent, stop: !box.querySelector('.investor-scan-stop').hidden, error: box.classList.contains('is-error') } : null; });
const activeTab = () => page.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.url || '');
const state = (name) => send('OWNER_SCAN_STATE', { province: name });
const MONTHS = await (async () => { const from = [2025, 7], now = new Date(Date.now() + 7 * 3_600_000); return (now.getUTCFullYear() - from[0]) * 12 + now.getUTCMonth() + 1 - from[1] + 1; })();

let CODE = '';
console.log(`Cập nhật chủ đầu tư từ e-GP (${MONTHS} tháng kể từ 07/2025)`);

await step('Trước khi cập nhật: ô Chủ đầu tư ở Đồng Nai mới có các Ban soạn sẵn; đầu khung gợi ý mời cập nhật từ e-GP; chưa chọn tỉnh thì không có nút', async () => {
  await open('plans.html');
  const none = await suggest(); assert.equal(none.button, ''); assert.match(none.scan, /^Chọn một tỉnh\/thành để cập nhật chủ đầu tư/); await closeList();
  await province('Thành phố Đồng Nai');
  const list = await suggest(); assert.equal(list.button, 'Cập nhật từ e-GP'); assert.match(list.scan, /^Danh sách này hiện chỉ có các Ban quản lý dự án soạn sẵn.*ở Thành phố Đồng Nai.*từ 07\/2025 tới nay\. /);
  assert.ok(list.rows.length >= 3 && list.rows.every((row) => /^Ban /.test(row.name)), JSON.stringify(list.rows.map((row) => row.name))); assert.ok(!list.rows.some((row) => row.name === NEW));
  await shot('01-truoc-khi-cap-nhat'); return `${list.rows.length} Ban soạn sẵn`;
});

await step('Bấm "Cập nhật từ e-GP": có dòng tiến độ và nút Dừng ngay dưới ô, tab đang xem vẫn là trang Kế hoạch; đọc đủ mọi tháng thì báo số đơn vị mới', async () => {
  await suggest(); await page.click('.investor-directory-scan-button');
  await until(() => { const box = document.querySelector('.investor-scan'); return box && !box.hidden && /Đang đọc kế hoạch phê duyệt tháng \d\d\/\d{4} ở Thành phố Đồng Nai \(bước \d+\/\d+\)…/.test(box.textContent); }, 'dòng tiến độ', 20000);
  const line = await scanLine(); assert.equal(line.stop, true); assert.match(line.text, /Cứ làm việc khác, bấm tra cứu thì lượt này tự nhường\.$/); assert.match(await activeTab(), /plans\.html$/); await shot('02-dang-cap-nhat');
  await until(() => /^Đã đọc [\d.]+ kế hoạch của \d+\/\d+ tháng cần đọc/.test(document.querySelector('.investor-scan-text')?.textContent || ''), 'lượt cập nhật xong', 150000);
  const done = await scanLine(), report = (await state('Đồng Nai')); assert.equal(done.stop, false); assert.equal(done.error, false);
  assert.match(done.text, new RegExp(`^Đã đọc [\\d.]+ kế hoạch của ${MONTHS}/${MONTHS} tháng cần đọc ở Thành phố Đồng Nai: thêm \\d+ đơn vị mới vào danh sách gợi ý\\.$`));
  assert.deepEqual([report.report.ok, report.place.read, report.place.left.length, report.running], [true, MONTHS, 0, null]); assert.ok(report.census.active >= 20); assert.equal(report.census.renamed, 1);
  assert.match(await activeTab(), /plans\.html$/); await shot('03-cap-nhat-xong'); return done.text;
});

await step('Gõ tên CŨ của công ty: ra đúng một đơn vị dưới tên MỚI, kèm "trước đây"; chọn thì thẻ và dòng ghi chú đều là tên mới, ô ghi mã e-GP', async () => {
  const list = await suggest('khai thác công trình thủy lợi miền đông'), mine = list.rows.filter((row) => /Mã e-GP vnz/.test(row.meta));
  assert.deepEqual(mine.map((row) => row.name), [NEW]); assert.match(mine[0].meta, new RegExp(`^Mã e-GP vnz\\d+ · hồ sơ gần nhất \\d\\d/\\d{4} · trước đây: ${OLD}$`)); await shot('04-go-ten-cu');
  await page.click(`#investor-directory-list [role="option"]:has(strong:text-is("${NEW}"))`);
  const chosen = await page.evaluate(() => ({ value: document.getElementById('investor').value, chip: document.querySelector('.investor-directory-chip span')?.textContent, detail: document.querySelector('.investor-directory-chip small')?.textContent, note: document.getElementById('investor-directory-message').textContent }));
  assert.match(chosen.value, /^vnz\d+$/); assert.equal(chosen.chip, NEW); assert.match(chosen.detail, /^Thành phố Đồng Nai · Mã e-GP vnz\d+$/);
  assert.match(chosen.note, new RegExp(`^${NEW} · dùng mã e-GP đã đối chiếu\\. Tên và mã theo hồ sơ e-GP · hồ sơ gần nhất \\d\\d/\\d{4} · trước đây: ${OLD} · chưa xác nhận tình trạng pháp lý hiện tại$`));
  CODE = chosen.value; await shot('05-da-chon'); return chosen.value;
});

await step('Tra kế hoạch theo mã vừa chọn, hai năm gần đây: ra cả kế hoạch đăng dưới tên cũ lẫn tên mới', async () => {
  await page.selectOption('#period', 'custom'); await page.fill('#fromDate', '2025-07-01'); await page.fill('#toDate', new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)); await page.click('#go');
  const lookup = await until(async () => { const reply = await chrome.runtime.sendMessage({ type: 'GET_PLAN_STATE', payload: {} }), job = reply?.lookup; return job && (job.listFinished || !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(job.status)) ? { status: job.status, names: [...new Set((job.plans || []).concat(job.insufficientPlans || []).map((plan) => plan.investorName))], count: (job.plans || []).length + (job.insufficientPlans || []).length } : null; }, 'tra kế hoạch xong', 60000);
  assert.equal(lookup.count, 4, JSON.stringify(lookup)); assert.deepEqual(lookup.names.sort(), [NEW, OLD].sort());
  await send('CANCEL_PLAN_LOOKUP'); await shot('06-ke-hoach-theo-ma'); return `${lookup.count} kế hoạch, ${lookup.names.length} tên`;
});

await step('Sau cập nhật: danh sách có UBND phường xã, sở ngành; đơn vị còn mang tên cấp huyện nằm cuối và hiện mờ; đầu khung ghi đã cập nhật đủ, không còn nút', async () => {
  await page.fill('#investor', ''); const list = await suggest(), names = list.rows.map((row) => row.name);
  assert.match(list.scan, new RegExp(`^Đã cập nhật từ e-GP ngày \\d\\d/\\d\\d/\\d{4}, đủ ${MONTHS} tháng kể từ 07/2025: \\d+ đơn vị có hồ sơ từ 07/2025 \\(\\d+ xã, phường; .*\\), trong đó 1 đơn vị đã đổi tên\\.$`)); assert.equal(list.button, '');
  for (const name of [WARD, 'Sở Nông nghiệp và Môi trường Miền Đông', 'Chi cục Thủy lợi Miền Đông', 'Ủy ban nhân dân xã Thử Nghiệm Đông 1', NEW]) assert.ok(names.includes(name), `${name} không có trong: ${names.join(' | ')}`);
  const last = list.rows.at(-1); assert.deepEqual([last.name, last.dim], [ROOM, true]); assert.match(last.meta, /hồ sơ gần nhất 07\/2025$/);
  assert.ok(names.indexOf('Sở Nông nghiệp và Môi trường Miền Đông') < names.indexOf(WARD) && names.indexOf(WARD) < names.indexOf(NEW), 'sở ngành, rồi xã phường, rồi doanh nghiệp');
  assert.match(list.foot, /đơn vị có nguồn trong danh mục.*, và \d+ đơn vị máy đã gặp trong hồ sơ e-GP\./); assert.match(list.head, /^\d+ gợi ý ở Thành phố Đồng Nai/);
  await shot('07-sau-cap-nhat'); await closeList(); return `${names.length} dòng đang hiện`;
});

await step('Mở lại trang Kế hoạch (ô điền lại mã lần trước) hoặc gõ thẳng mã e-GP: dưới ô tự hiện thẻ ghi tên MỚI của đơn vị; đổi sang tỉnh khác thì thẻ tự bỏ, mã vẫn trong ô và không bị chặn', async () => {
  await open('plans.html'); await page.waitForTimeout(900);
  const restored = /^vnz\d+$/.test(await page.inputValue('#investor'));
  if (!restored) { await province('Thành phố Đồng Nai'); await page.fill('#investor', CODE); await page.dispatchEvent('#investor', 'change'); }
  await until(() => document.querySelector('.investor-directory-chip span')?.textContent, 'thẻ tên tự ghi dưới ô', 10000);
  const chip = await page.evaluate(() => ({ name: document.querySelector('.investor-directory-chip span').textContent, detail: document.querySelector('.investor-directory-chip small').textContent, value: document.getElementById('investor').value }));
  assert.deepEqual([chip.name, chip.value], [NEW, CODE]); assert.match(chip.detail, /^Thành phố Đồng Nai · Mã e-GP vnz\d+$/); await shot('06b-ten-tu-ghi');
  await province('Tỉnh Lâm Đồng'); await page.waitForTimeout(500);
  const moved = await page.evaluate(() => ({ chips: document.querySelectorAll('.investor-directory-chip').length, value: document.getElementById('investor').value, valid: document.getElementById('investor').validity.valid }));
  assert.deepEqual(moved, { chips: 0, value: CODE, valid: true }); await page.fill('#investor', ''); await page.dispatchEvent('#investor', 'change');
  return restored ? 'trang tự điền lại mã' : 'gõ tay mã';
});

await step('Trang Tìm gói thầu dùng chung danh sách: chọn Đồng Nai, gõ "trấn biên" ra UBND phường vừa học từ e-GP', async () => {
  await open('search.html'); await province('Thành phố Đồng Nai');
  const list = await suggest('trấn biên'); assert.deepEqual(list.rows.map((row) => row.name), [WARD]); assert.match(list.rows[0].meta, /^Mã e-GP vnz\d+ · hồ sơ gần nhất \d\d\/\d{4}$/); await closeList();
});

await step('Đang cập nhật Lâm Đồng mà bấm Tra cứu kế hoạch: lượt cập nhật nhường ngay, tra cứu chạy được, dòng tiến độ nói rõ; mở lại khung thì nút là "Đọc tiếp"', async () => {
  await open('plans.html'); await province('Tỉnh Lâm Đồng'); await page.fill('#investor', '');
  await suggest(); await page.click('.investor-directory-scan-button');
  await until(() => /\(bước [2-9]\/\d+\)/.test(document.querySelector('.investor-scan-text')?.textContent || ''), 'đã đọc xong ít nhất một tháng', 60000);
  await page.click('#go');
  await until(async () => Boolean((await chrome.runtime.sendMessage({ type: 'GET_PLAN_STATE', payload: {} }))?.lookup?.id), 'lượt tra kế hoạch đã bắt đầu', 30000);
  await until(() => /Lượt cập nhật đã nhường cho lượt tra anh vừa bấm; bấm Cập nhật lần nữa để đọc tiếp\.$/.test(document.querySelector('.investor-scan-text')?.textContent || ''), 'dòng báo đã nhường', 30000);
  const after = await state('Lâm Đồng'); assert.equal(after.running, null); assert.equal(after.report.yielded, true); assert.ok(after.place.read >= 1 && after.place.read < MONTHS, `đã ghi sổ ${after.place.read} tháng`);
  await until(async () => { const job = (await chrome.runtime.sendMessage({ type: 'GET_PLAN_STATE', payload: {} }))?.lookup; return job && (job.listFinished || !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(job.status)); }, 'tra kế hoạch xong', 60000); await send('CANCEL_PLAN_LOOKUP');
  const list = await suggest(); assert.equal(list.button, 'Đọc tiếp'); assert.match(list.scan, new RegExp(`^Đã đọc e-GP ${after.place.read}/${MONTHS} tháng kể từ 07/2025.* Còn ${MONTHS - after.place.read} tháng chưa đọc`));
  await shot('08-da-nhuong'); return `đã giữ ${after.place.read}/${MONTHS} tháng`;
});

await step('Bấm "Đọc tiếp" rồi bấm Dừng: lượt dừng, dòng báo ghi đã dừng theo yêu cầu; bấm lần nữa thì đọc nốt tới đủ', async () => {
  await page.click('.investor-directory-scan-button');
  await until(() => { const box = document.querySelector('.investor-scan'); return box && !box.hidden && !box.querySelector('.investor-scan-stop').hidden; }, 'nút Dừng', 20000);
  await page.click('.investor-scan-stop');
  await until(() => /Đã dừng theo yêu cầu; bấm Cập nhật lần nữa để đọc tiếp\.$|^Đã đọc [\d.]+ kế hoạch của (\d+)\/\1 tháng/.test(document.querySelector('.investor-scan-text')?.textContent || ''), 'dòng báo đã dừng', 30000);
  const stopped = await state('Lâm Đồng'); assert.equal(stopped.running, null);
  if (stopped.place.left.length) { await suggest(); await page.click('.investor-directory-scan-button'); }
  await until(async () => { const reply = await chrome.runtime.sendMessage({ type: 'OWNER_SCAN_STATE', payload: { province: 'Lâm Đồng' } }); return !reply.running && reply.place.left.length === 0; }, 'đọc nốt Lâm Đồng', 150000);
  const list = await suggest(); assert.match(list.scan, new RegExp(`^Đã cập nhật từ e-GP ngày .*, đủ ${MONTHS} tháng kể từ 07/2025`)); assert.equal(list.button, ''); await closeList();
});

await step('Bốn cỡ cửa sổ không tràn ngang khi khung gợi ý đang mở và có dòng tiến độ; không lỗi console', async () => {
  await province('Thành phố Đồng Nai');
  for (const [width, height] of [[1920, 1080], [1366, 768], [1024, 768], [720, 900]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(300); await suggest('ủy ban');
    const wide = await page.evaluate(() => { const list = document.getElementById('investor-directory-list').getBoundingClientRect(); return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, right: Math.round(list.right - window.innerWidth), left: Math.round(list.left) }; });
    assert.ok(wide.page <= 1 && wide.right <= 0 && wide.left >= 0, `${width}×${height}: ${JSON.stringify(wide)}`); await shot(`09-rong-${width}`); await closeList();
  }
  assert.deepEqual(errors, []);
});

console.log(`\nCập nhật chủ đầu tư: ĐẠT ${passed}/${passed + failures.length}`); await ctx.close(); process.exit(failures.length ? 1 : 0);
