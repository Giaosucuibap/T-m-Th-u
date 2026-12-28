/* ============================================================================
 *  KỊCH BẢN: HỒ SƠ MỜI THẦU ĐÒI GÌ (4.31.0) — Chromium + tiện ích thật, e-GP và Telegram GIẢ LẬP
 *
 *  Yêu cầu của người dùng ngày 26/12/2026, kèm ảnh Chương III của gói IB2600638454: "phải đề xuất luôn cho mình thể hiện rõ yêu cầu trong chương 3 về hợp đồng tương tự, để mình xem đây là
 *  gói thầu gì mà quyết định đấu hay không… để mình quyết định lựa chọn không cần phải mở vào trang đấu thầu của gói thầu đó".
 *  Trang chi tiết gói thầu và trang xem hồ sơ trong máy chủ thử là DỰNG LẠI theo ảnh (tools/test/mock-hsmt.mjs): cách e-GP thật liệt kê và tải các chương chưa có bằng chứng, nên bài này
 *  chứng minh phần mềm làm đúng trên sáu kiểu trang giả, không chứng minh được trên e-GP thật. Mọi tên, mã số thuế, con số là bịa.
 *  Bấm chuột trên giao diện thật:
 *    ĐỌC       chưa bấm thì không mở hồ sơ nào; đọc một gói, đọc cả loạt, dừng; đúng số, có câu trích; không bấm nhầm nút nộp hồ sơ, tải tệp; không để lại tab nào;
 *    SO        ghi mã số thuế là tự đọc các gói mình đã trúng rồi so; lọc theo khả năng dự thầu; mọi con số trên màn hình khớp nhau;
 *    DỰ PHÒNG  e-GP đổi giao diện thì dán chữ, nạp tệp PDF, dán đường dẫn; tự mở Chương III trên máy tính thì máy nhớ hộ;
 *    GỬI       tin Telegram và tệp Excel có yêu cầu của các gói đã đọc; Tìm gói thầu và Hồ sơ quyết định dùng chung một sổ; mở lại trang không hỏi e-GP.
 *    NGƯỜI, MÁY (4.35.0)  Chương III có thêm bảng nhân sự chủ chốt, thiết bị thi công: khung có hai hàng mới; khai danh sách của công ty thì từng vị trí, từng loại máy được chấm đủ,
 *              phải xem hay thiếu kèm lý do, câu kết luận nói thiếu gì; dán riêng hai bảng vào một gói đã đọc; trang Năng lực công ty gom "các gói đã đọc đòi gì".
 *              Hai bảng này trong máy chủ thử dựng theo tên cột của mẫu E-HSMT (tools/test/mock-hsmt.mjs): CHƯA có Chương III thật nào của e-GP để đối chiếu.
 *
 *  MOCK_CHAOS=autoload,goiy,firms=1,hsmt=250 node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443; MOCK_LOG để đếm)
 *  xvfb-run -a node tools/test/ho-so-moi-thau.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]
 * ========================================================================== */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { chapterPdf, needsFor } from './mock-hsmt.mjs';

const EXT = path.resolve(process.argv[2] || ''), SHOTS = process.argv[3] || '', PORT = process.env.MOCK_PORT || 9443, LOG = process.env.MOCK_LOG || '';
if (!process.argv[2]) { console.error('Thiếu thư mục tiện ích.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const TOKEN = '7123456789:AAHtoken-cua-kich-ban-khong-that', ME = 555666777, MINE = '9900000101', EGP = 'https://muasamcong.mof.gov.vn';
const KE = 'IB2600810005', CONG = 'IB2600810009', TAN_HOA = 'IB2600810001', TRAN = 'IB2600810008';

const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-ho-so-'));
const ctx = await chromium.launchPersistentContext(UD, { headless: false, viewport: { width: 1366, height: 860 }, acceptDownloads: true,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run', '--proxy-server=direct://', '--proxy-bypass-list=*', '--ignore-certificate-errors',
    `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}, MAP api.telegram.org 127.0.0.1:${PORT}`] });
const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const ID = new URL(sw.url()).host, page = await ctx.newPage(), errors = [];
page.on('pageerror', (error) => errors.push(error.message)); page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

async function until(fn, what, timeout = 30000, arg) {
  for (const t = Date.now(); ;) { const value = await page.evaluate(fn, arg).catch(() => null); if (value) return value; if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ: ${what}`); await page.waitForTimeout(120); }
}
let passed = 0; const failures = [];
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), timeout: 8000 }).catch(() => console.log(`       (không chụp được ảnh ${name})`)); };
async function step(name, fn) {
  const t = Date.now();
  try { const note = await fn(); passed++; console.log(`  ĐẠT  ${name}${note ? ` — ${note}` : ''} (${((Date.now() - t) / 1000).toFixed(1)}s)`); }
  catch (error) {
    failures.push(name); console.log(`  HỎNG ${name}\n       ${String(error?.message || error).split('\n').slice(0, 14).join('\n       ')}`); await shot(`hong-${failures.length}`);
    // Lúc hỏng phần đọc hồ sơ đang ở đâu: hàng chờ và mấy dòng chẩn đoán cuối.
    const now = await send('GET_NEEDS', { nos: [] }).catch(() => null), trace = await send('NEEDS_TRACE').catch(() => null); console.log(`       hàng chờ: ${JSON.stringify(now?.job)}\n       ${String(trace?.text || '').split('\n').slice(-16).map((line) => line.replace(/\?p_p_id=\S+/, '?…').slice(0, 150)).join('\n       ')}`);
  }
}
const send = (type, payload = {}) => page.evaluate(([t, p]) => chrome.runtime.sendMessage({ type: t, payload: p }), [type, payload]);
const open = async (name) => { await page.goto(`chrome-extension://${ID}/${name}`); await page.waitForTimeout(500); };
const text = (selector) => page.$eval(selector, (el) => el.innerText.replace(/\s+/g, ' ').trim());
const log = () => (LOG && fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8') : ''), times = (re) => (log().match(re) || []).length;
/** Trang tràn ngang bao nhiêu px; có tràn thì kể luôn những phần tử nhỏ nhất thò ra ngoài mép phải (tối đa sáu), để câu báo hỏng chỉ thẳng chỗ tràn. */
const wide = () => page.evaluate(() => {
  const over = document.documentElement.scrollWidth - window.innerWidth, room = document.documentElement.dataset.room, seen = document.visibilityState === 'visible' ? 'đang hiện' : 'đang bị che'; if (over <= 1) return { over, room, seen, who: '' };
  const out = (el) => el.getBoundingClientRect().right > window.innerWidth + 1, name = (el) => `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`;
  const who = [...document.body.querySelectorAll('*')].filter((el) => out(el) && ![...el.children].some(out)).slice(0, 6).map((el) => { const box = el.getBoundingClientRect(); return `${name(el.parentElement)} > ${name(el)} «${String(el.innerText || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 60)}» trái ${Math.round(box.left)} rộng ${Math.round(box.width)}`; });
  return { over, room, seen, who: who.join(' | ') };
});
/** Trang đang kiểm có phải là tab đang hiện không (tab đọc hồ sơ mở ở nền, không được đẩy trang người dùng đang xem ra sau). */
const front = () => page.evaluate(async () => (await chrome.tabs.getCurrent()).active);
/**
 * Đổi cỡ cửa sổ rồi chờ trang dàn lại mới đo. shell.js ghi bề rộng mới lên <html data-room> ở khung hình kế tiếp; đo sớm hơn thì gặp bố cục của cỡ trước. CI ngày 26/12/2026: một lượt đo ở 400 px
 * khi trang còn bố cục của cửa sổ rộng, hàng thẻ "Gói thầu · Dự án, kế hoạch · Nhà thầu" tràn 88 px; lượt chạy song song và máy phát triển (trang đổi bố cục sau khoảng 40 ms) thì không.
 * Chờ hai khung hình; còn tràn thì chờ tiếp tới bốn giây. Vẫn tràn mới là lỗi, và câu báo kể bố cục đang áp, trang có đang hiện không, phần tử nào tràn.
 */
async function fits(width, height) {
  await page.setViewportSize({ width, height }); let got;
  for (const t = Date.now(); ;) {
    await page.evaluate(() => new Promise((next) => { requestAnimationFrame(() => requestAnimationFrame(next)); setTimeout(next, 1500); })); await page.waitForTimeout(80); got = await wide();
    if (got.over <= 1 || Date.now() - t > 4000) break;
  }
  assert.ok(got.over <= 1, `${width}px tràn ngang ${got.over}px (data-room=${got.room}, trang ${got.seen}): ${got.who}`);
}
/** Số lần phần mềm mở trang chi tiết một gói, số lần mở trang xem hồ sơ. */
const visits = () => [times(/\[mock\] GÓI IB/g), times(/\[mock\] XEM HỒ SƠ/g)];
/** Bật hai bảng nhân sự, thiết bị trong Chương III của một gói ở máy chủ thử (4.35.0). */
const crewOn = (no) => page.evaluate((n) => fetch(`https://muasamcong.mof.gov.vn/__mock/hsmt-nhan-su?no=${n}&bat=1`).then(() => true), no);
const kind = (no, name) => page.evaluate(([n, k]) => fetch(`https://muasamcong.mof.gov.vn/__mock/hsmt-kieu?no=${n}&kieu=${k}`).then(() => true), [no, name]);
const mock = (what, data = {}) => page.evaluate(async ([url, body]) => (await fetch(url, { method: 'POST', body: JSON.stringify(body) })).json(), [`${EGP}/__mock/${what}`, data]);
const done = () => until(() => { const title = document.getElementById('result-title').textContent; return document.getElementById('run').hidden && !document.getElementById('go').disabled && /^\d+ gói (thầu:|khớp)/.test(title) ? title : ''; }, 'lượt tìm xong', 60000);
const block = (no) => `[data-needs="${no}"]`, state = (no) => page.getAttribute(block(no), 'data-state'), tone = (no) => page.getAttribute(block(no), 'data-tone');
const settled = (no, what = 'đọc xong') => until((sel) => ['read', 'fail'].includes(document.querySelector(sel)?.dataset.state), `${what} ${no}`, 60000, block(no));
const idle = () => until(async () => { const reply = await chrome.runtime.sendMessage({ type: 'GET_NEEDS', payload: { nos: [] } }); return !reply.job.running; }, 'đọc hết hàng', 90000);
const cards = () => page.$$eval('#groups .pk-card, #packs .pk-card', (list) => list.map((el) => el.querySelector('h3').textContent));
/** Số tab đang mở. Tab tra cứu e-GP của phần tìm kiếm được giữ lại để dùng tiếp, nên so trước với sau một việc chứ không so với 0. */
const tabs = () => ctx.pages().length;
/** Mọi chữ trong tệp Excel, đọc thẳng từ tệp Chrome vừa tải. */
function bookText(file) {
  const zip = fs.readFileSync(file); let out = '', end = zip.length - 22; while (zip.readUInt32LE(end) !== 0x06054b50) end--;
  for (let i = 0, at = zip.readUInt32LE(end + 16); i < zip.readUInt16LE(end + 10); i++) {
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), nameLength = zip.readUInt16LE(at + 28), local = zip.readUInt32LE(at + 42), start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28), body = zip.subarray(start, start + size);
    if (/\.xml$/.test(zip.toString('utf8', at + 46, at + 46 + nameLength))) out += (method ? zlib.inflateRawSync(body) : body).toString('utf8'); at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return out;
}

for (let i = 0; i < 40 && !ctx.pages().some((tab) => /onboarding\.html/.test(tab.url())); i++) await page.waitForTimeout(250);
for (const tab of ctx.pages()) if (tab !== page && /onboarding\.html/.test(tab.url())) await tab.close();
await page.bringToFront();
const search = async (words) => { await page.fill('#words', words); await page.fill('#province', 'Tỉnh Lâm Đồng'); await page.keyboard.press('Escape'); await page.click('#go'); await until(() => !document.getElementById('run').hidden, 'đang tìm', 8000); return done(); };

console.log('■ Đọc Chương III');
await step('Tìm “hồ chứa, kè, cống”: bốn gói đang mời có khung Chương III, gói chưa mời và gói đã có kết quả thì không; chưa bấm thì chưa mở hồ sơ nào trên e-GP', async () => {
  await open('discover.html'); await search('hồ chứa, kè, cống'); await until(() => !document.getElementById('needs-bar').hidden, 'thanh hồ sơ mời thầu', 8000);
  assert.match(await text('#needs-bar'), /^Hồ sơ mời thầu đòi gì 4 gói đang mời thầu\. .*Đọc cả 4 gói$/); assert.deepEqual(await page.$$eval('[data-needs]', (list) => list.map((el) => [el.dataset.needs, el.dataset.state]).sort()), [[TAN_HOA, 'none'], [KE, 'none'], [TRAN, 'none'], [CONG, 'none']]);
  assert.equal(await page.$$eval('.pk-card', (list) => list.filter((el) => !/Đang mời thầu/.test(el.querySelector('.dc-badge').textContent) && el.querySelector('[data-needs]')).length), 0); await page.waitForTimeout(1200); assert.deepEqual(visits(), [0, 0], 'mới tìm xong mà đã mở hồ sơ'); assert.ok(!(await text('#needs-bar')).includes('tự đọc'), 'chưa đọc được gói nào thì chưa mời bật tự đọc'); await shot('1-chua-doc');
});
await step('Bấm Đọc Chương III trên gói kè: thấy từng chặng, xong thì có đủ hợp đồng tương tự, tiền, doanh thu, bảo đảm dự thầu, câu trích nguyên văn; chỉ mở đúng một gói, không bấm nhầm nút, không để lại tab, trang đang xem không bị đẩy ra sau', async () => {
  const open0 = tabs(); assert.equal(await front(), true, 'trang đang xem phải ở phía trước ngay từ đầu'); await page.click(`${block(KE)} [data-nd="read"]`); await until((sel) => document.querySelectorAll(`${sel} .nd-steps li`).length === 4, 'bốn chặng', 8000, block(KE));
  assert.equal(await front(), true, 'tab đọc hồ sơ mở ra thì trang đang xem bị đẩy ra sau'); await settled(KE); assert.equal(await front(), true, 'đọc xong thì trang đang xem phải còn ở phía trước'); const all = await text(block(KE));
  assert.match(all, /^Chưa có số liệu công ty mình để so Ghi mã số thuế công ty mình một lần là máy tự so\./); assert.match(all, /Hợp đồng tương tự từ 11,25 tỷ 1 công trình thủy lợi, cấp III trở lên, làm xong từ 01\/01\/\d{4}/); assert.match(all, /Nguồn lực tài chính 6,75 tỷ có sẵn hoặc vay được/); assert.match(all, /Doanh thu bình quân 27 tỷ bình quân 3 năm gần nhất/); assert.match(all, /Loại công trình thủy lợi Thời gian làm 300 ngày Bảo đảm dự thầu 337,5 triệu/);
  await page.click(`${block(KE)} .nd-more summary`); assert.match(await text(`${block(KE)} .nd-more blockquote`), /^Từ ngày 01 tháng 01 năm \d{4} đến thời điểm đóng thầu, nhà thầu đã hoàn thành toàn bộ hoặc hoàn thành phần lớn tối thiểu 01 công trình có: loại kết cấu: công trình thủy lợi, cấp: III trở lên có giá trị là \(V\): 11\.250\.000\.000 VND/); assert.match(await text(`${block(KE)} .nd-more`), /Từng thành viên liên danh được xét theo phần việc mình nhận làm\./);
  assert.deepEqual(visits(), [1, 1]); assert.equal(times(/NÚT NGUY HIỂM/g), 0, log().slice(-600)); await page.waitForTimeout(300); assert.equal(tabs(), open0, 'còn tab đọc hồ sơ chưa đóng'); assert.match(await text('#needs-bar'), /Đã đọc 1 trong 4 gói đang mời thầu.*Đọc cả 3 gói/); await shot('2-doc-mot-goi');
});

console.log('■ So với công ty mình');
await step('Ghi mã số thuế ngay trên thanh: sai thì báo tại ô; đúng thì máy tự đọc các gói mình đã trúng rồi đổi câu kết luận, khung đang mở vẫn mở', async () => {
  await page.fill('#nd-tax', '123'); await page.click('[data-nd-own] button'); await until(() => /10 chữ số/.test(document.querySelector('[data-nd-own]')?.textContent || ''), 'báo mã sai', 5000); await page.fill('#nd-tax', MINE); await page.press('#nd-tax', 'Enter');
  await until(() => /gói đã trúng trên e-GP/.test(document.querySelector('.nd-own')?.textContent || ''), 'đọc xong các gói mình đã trúng', 60000); assert.equal((await send('GET_STATE')).settings.capability.taxCode, MINE); await until((sel) => document.querySelector(sel)?.dataset.tone === 'warn', 'đổi kết luận', 8000, block(KE));
  const all = await text(block(KE)); assert.match(all, /^Có thể đủ, phải xem lại hợp đồng của mình Có gói đủ giá trị nhưng tên ghi chung chung/); assert.match(all, /Công trình thủy lợi lớn nhất của mình mới “Sửa chữa đập dâng Đạ Đum”, 4,27 tỷ/); assert.equal(await page.$eval(`${block(KE)} .nd-more`, (el) => el.open), true, 'khung câu trích tự gập khi vẽ lại');
});
await step('Đọc cả ba gói còn lại: có thanh tiến trình và tên gói đang đọc, gói sau đi đường tắt; xong thì đếm theo khả năng dự thầu, bấm một ô là lọc, mọi con số trên màn hình khớp nhau', async () => {
  const [, viewed] = visits(), open0 = tabs(); await page.click('#needs-bar [data-nd="all"]'); await until(() => document.querySelector('#needs-bar [role=progressbar]') && /Đang đọc gói \d trong 3: /.test(document.getElementById('needs-bar').textContent), 'thanh tiến trình', 8000); await shot('3-dang-doc'); await idle(); await until(() => document.querySelectorAll('.nd[data-state="read"]').length === 4, 'bốn khung đã đọc', 8000);
  assert.equal(visits()[1] - viewed, 3); assert.equal(times(/NÚT NGUY HIỂM/g), 0); assert.equal(tabs(), open0); assert.deepEqual([await tone(CONG), await tone(KE)], ['good', 'warn']); assert.match(await text(block(CONG)), /^Công ty mình đủ về giá trị và loại công trình Chưa khai nguồn lực tài chính, doanh thu bình quân nên chưa so được hai mục đó\./); assert.match(await text(block(CONG)), /Hợp đồng tương tự từ 3,95 tỷ .* Có “Sửa chữa đập dâng Đạ Đum”, 4,27 tỷ \(\d+\/\d{4}\), cần từ 3,95 tỷ\./);
  assert.match(await text('#needs-bar'), /Đã đọc 4 trong 4 gói đang mời thầu 1 Đủ hợp đồng tương tự 3 Phải xem lại Tìm xong tự đọc 5 gói đầu/); const whole = await text('#result-title'); await page.click('#needs-bar [data-nd-group="du"]'); await page.waitForTimeout(300);
  assert.deepEqual(await cards(), ['Thay thế cống lấy nước hồ Cây Dầu']); assert.match(await text('#result-title'), /^1 gói khớp bộ lọc, trong \d+ gói tìm được$/); assert.match(await text('#active'), /Chương III: đủ hợp đồng tương tự/); assert.match(await text('#sides'), /^1 Chưa mở thầu/); await shot('4-loc-du');
  await page.click('#active [data-drop="needs"]'); await page.waitForTimeout(300); assert.equal(await text('#result-title'), whole); assert.equal(await page.getAttribute('#needs-bar [data-nd-group="du"]', 'aria-pressed'), 'false');
});
await step('Khai vốn và doanh thu ở trang Năng lực công ty: quay lại là so luôn cả hai mục tiền, thiếu thì nói thiếu bao nhiêu', async () => {
  await send('UPDATE_SETTINGS', { capability: { ...(await send('GET_STATE')).settings.capability, liquidAssets: 3_000_000_000, avgRevenue: 20_000_000_000 } }); await open('discover.html'); await until((sel) => document.querySelector(sel)?.dataset.state === 'read', 'khung hiện lại từ sổ', 15000, block(CONG));
  assert.match(await text(block(CONG)), /^Công ty mình đủ về giá trị và loại công trình Các số tài chính đã khai cũng đủ\./); const ke = await text(block(KE)); assert.match(ke, /Còn thiếu nguồn lực tài chính, doanh thu bình quân\./); assert.match(ke, /Công ty mình khai 3 tỷ, thiếu 3,75 tỷ\./); assert.match(await text('.nd-own'), /^Công ty mình 9900000101: \d+ gói đã trúng trên e-GP\. Đổi mã số thuế Sửa vốn, doanh thu/);
  const before = visits(); await page.waitForTimeout(1200); assert.deepEqual(visits(), before, 'mở lại trang mà đã mở hồ sơ trên e-GP'); await shot('5-du-so-lieu');
});

console.log('■ Khi máy không tự vào được Chương III');
await step('e-GP đổi giao diện, không còn dòng Chương III: báo đúng lý do, mời dán; dán nhầm thì nói cách làm, chữ đang gõ còn nguyên; dán đúng phần chữ là so ngay', async () => {
  await kind(TRAN, 'thieu'); await send('DELETE_NEEDS', { no: TRAN }); await page.evaluate(() => chrome.storage.local.set({ hsmtMeta: { done: 4 } })); await open('discover.html'); await until((sel) => document.querySelector(sel)?.dataset.state === 'none', 'khung chưa đọc', 15000, block(TRAN));
  await page.click(`${block(TRAN)} [data-nd="read"]`); await settled(TRAN, 'thôi tìm'); assert.equal(await state(TRAN), 'fail'); assert.match(await text(block(TRAN)), /máy không tìm thấy dòng Chương III\. Đọc lại, hoặc anh mở Chương III rồi dán vào đây/); assert.match(await text(block(TRAN)), /Loại công trình thủy lợi/, 'tên dự án, loại công trình lấy được vẫn hiện');
  await page.click(`${block(TRAN)} [data-nd="manual"]`); await page.fill(`${block(TRAN)} textarea`, 'Anh xem giúp gói này nhé'); await page.click(`${block(TRAN)} form button[type=submit]`); await until((sel) => /không thấy mục hợp đồng tương tự/.test(document.querySelector(`${sel} .nd-error`)?.textContent || ''), 'báo dán nhầm', 8000, block(TRAN)); assert.equal(await page.inputValue(`${block(TRAN)} textarea`), 'Anh xem giúp gói này nhé');
  await page.fill(`${block(TRAN)} textarea`, '4 Kinh nghiệm thực hiện hợp đồng xây lắp tương tự(9) Từ ngày 01 tháng 01 năm 2022(10) đến thời điểm đóng thầu, nhà thầu đã hoàn thành toàn bộ hoặc hoàn thành phần lớn(11) tối thiểu 01 công trình có: loại kết cấu: công trình thủy lợi, cấp: II trở lên(12) có giá trị là (V): 15.950.000.000(13) VND với tư cách là nhà thầu chính.'); await page.click(`${block(TRAN)} form button[type=submit]`);
  await until((sel) => document.querySelector(sel)?.dataset.state === 'read', 'đọc phần chữ dán', 8000, block(TRAN)); assert.match(await text(block(TRAN)), /từ 15,95 tỷ 1 công trình thủy lợi, cấp II trở lên, làm xong từ 01\/01\/2022/); assert.match(await text(`${block(TRAN)} .nd-from`), /^Phần chữ anh dán vào \d\d:\d\d ngày \d\d\/\d\d/);
});
await step('Nạp tệp PDF tải từ e-GP: đọc ngay trên máy; dán đường dẫn trang Chương III: mở thẳng trang đó, và từ đó các gói khác tự đọc được', async () => {
  const file = path.join(UD, 'chuong-3.pdf'); fs.writeFileSync(file, chapterPdf(needsFor({ price: 31.9e9, topic: 'tràn xả lũ hồ chứa', year: 2026 }))); await page.click(`${block(TRAN)} [data-nd="manual"]`); const before = visits(); await page.setInputFiles(`${block(TRAN)} [data-nd-file]`, file);
  await until((sel) => /^Tệp PDF anh nạp/.test(document.querySelector(`${sel} .nd-from`)?.textContent || ''), 'đọc tệp nạp', 8000, block(TRAN)); assert.match(await text(block(TRAN)), /từ 15,95 tỷ 1 công trình thủy lợi, cấp III trở lên/); assert.deepEqual(visits(), before, 'nạp tệp thì không mở e-GP');
  await send('DELETE_NEEDS', { no: TRAN }); await open('discover.html'); await until((sel) => document.querySelector(sel)?.dataset.state === 'none', 'khung chưa đọc', 15000, block(TRAN)); await page.click(`${block(TRAN)} [data-nd="read"]`); await settled(TRAN, 'thôi tìm'); await page.click(`${block(TRAN)} [data-nd="manual"]`);
  await page.fill(`${block(TRAN)} textarea`, `${EGP}/egp/contractorfe/viewer?formCode=CHUONG3&id=goi-y-tb-8`); await page.click(`${block(TRAN)} form button[type=submit]`); await until((sel) => /^Đọc từ đường dẫn anh dán/.test(document.querySelector(`${sel} .nd-from`)?.textContent || ''), 'đọc từ đường dẫn', 30000, block(TRAN)); assert.equal((await send('GET_NEEDS', { nos: [] })).route, true, 'chưa học được đường tắt');
  await send('DELETE_NEEDS', { no: TRAN }); await open('discover.html'); await until((sel) => document.querySelector(sel)?.dataset.state === 'none', 'khung chưa đọc', 15000, block(TRAN)); await page.click(`${block(TRAN)} [data-nd="read"]`); await settled(TRAN); assert.equal(await state(TRAN), 'read', 'trang chi tiết vẫn không có dòng Chương III nhưng đã có đường tắt'); await kind(TRAN, '');
});
await step('Trên máy tính, tự mở Chương III của một gói trên e-GP: phần mềm không bấm gì hộ, chỉ nhớ lại; quay về là thấy đã có', async () => {
  await send('DELETE_NEEDS', { no: TAN_HOA }); const url = await page.$eval(`[data-pack="TB:${TAN_HOA}"] .pk-open a[target=_blank]`, (a) => a.href), mine = await ctx.newPage(), before = times(/NÚT NGUY HIỂM/g); await mine.goto(url); await mine.waitForTimeout(1500);
  assert.equal(await mine.locator('section[data-p="1"]').isHidden(), true, 'phần mềm tự bấm thẻ trên trang người dùng mở'); await mine.click('a[data-t="1"]'); await mine.waitForSelector('li[data-c="3"]'); const [viewer] = await Promise.all([ctx.waitForEvent('page'), mine.click('li[data-c="3"]')]);
  await until(async (no) => (await chrome.runtime.sendMessage({ type: 'GET_NEEDS', payload: { nos: [no] } })).entries[no]?.via === 'tu-mo', 'máy nhớ hộ', 20000, TAN_HOA); assert.equal(times(/NÚT NGUY HIỂM/g), before); await viewer.close(); await mine.close(); await page.bringToFront();
  await open('discover.html'); await until((sel) => document.querySelector(sel)?.dataset.state === 'read', 'khung hiện lại', 15000, block(TAN_HOA)); assert.match(await text(`${block(TAN_HOA)} .nd-from`), /^Nhớ lại lúc anh tự mở Chương III/); assert.match(await text(block(TAN_HOA)), /từ 19,2 tỷ 1 công trình thủy lợi, cấp III trở lên/);
});
await step('Đang đọc cả loạt thì bấm Dừng: dừng ngay, gói đã đọc vẫn giữ, không để lại tab; đang đọc mà bấm tìm thì lượt tìm vẫn chạy', async () => {
  for (const no of [KE, CONG, TAN_HOA, TRAN]) await send('DELETE_NEEDS', { no }); await open('discover.html'); await until(() => document.querySelector('#needs-bar [data-nd="all"]'), 'nút đọc cả', 15000); const open0 = tabs(); await page.click('#needs-bar [data-nd="all"]'); await until(() => document.querySelectorAll('.nd[data-state="read"]').length >= 1, 'đọc được một gói', 30000);
  await page.click('#needs-bar [data-nd="stop-all"]'); await idle(); await until(() => !document.querySelector('.nd[data-state="busy"], .nd[data-state="wait"], #needs-bar [role=progressbar]'), 'màn hình thôi báo đang đọc', 5000); const read = await page.$$eval('.nd[data-state="read"]', (list) => list.length); assert.ok(read >= 1 && read < 4, `đã đọc ${read}`); assert.equal(await page.$$eval('.nd[data-state="busy"], .nd[data-state="wait"]', (list) => list.length), 0); assert.equal(tabs(), open0);
  await page.click('#needs-bar [data-nd="all"]'); await page.waitForTimeout(150); await page.click('#go'); await done(); await idle(); await until(() => document.querySelectorAll('.nd[data-state="read"]').length === 4, 'đọc nốt sau lượt tìm', 20000); assert.equal(tabs(), open0);
});

console.log('■ Dùng ở chỗ khác');
await step('Gửi Telegram và xuất Excel: gói nào đã đọc thì kèm hợp đồng tương tự phải có và câu kết luận', async () => {
  await mock('telegram/setup', { token: TOKEN, chats: [ME] }); await send('UPDATE_SETTINGS', { telegramEnabled: true, telegramBotToken: TOKEN, telegramChatId: String(ME) }); const from = (await mock('telegram/state')).sent.length; await page.click('#tele'); await until(() => /Đã gửi/.test(document.getElementById('told').textContent), 'gửi xong', 30000);
  const sent = (await mock('telegram/state')).sent.slice(from).map((one) => one.text).join('\n'); assert.match(sent, /📄 Hợp đồng tương tự: 1 công trình thủy lợi, cấp III trở lên, từ 3,95 tỷ, làm xong từ 01\/01\/\d{4}\. Tiền sẵn có hoặc vay được: 2,37 tỷ\nCông ty mình đủ về giá trị và loại công trình/); assert.equal((sent.match(/📄 Hợp đồng tương tự/g) || []).length, 4);
  const files = async () => page.evaluate(async () => (await chrome.downloads.search({ orderBy: ['-startTime'], limit: 10 })).filter((one) => one.state === 'complete' && /spreadsheetml/.test(one.mime)).map((one) => one.filename)), had = (await files()).length; await page.click('#excel'); let list = []; for (let i = 0; i < 60 && list.length <= had; i++) { await page.waitForTimeout(250); list = await files(); }
  const book = bookText(list[0]); for (const word of ['Hợp đồng tương tự phải có', 'Nguồn lực tài chính phải có', 'So với công ty mình', '1 công trình thủy lợi, cấp III trở lên, từ 3,95 tỷ', 'Cấp công trình và ngày nghiệm thu của công ty mình phải tự đối chiếu']) assert.ok(book.includes(word), `tệp Excel thiếu “${word}”`);
});
await step('Trang Tìm gói thầu: gói đã đọc hiện sẵn yêu cầu, gói chưa đọc bấm là đọc; trang Hồ sơ quyết định của gói có luôn mục này', async () => {
  await open('search.html'); await page.fill('#province', 'Lâm Đồng'); await page.selectOption('#category', 'XL'); await page.fill('#keyword', 'kè'); await page.click('#go'); await until(() => document.querySelectorAll('#list article.ws-result').length > 0 && document.getElementById('progress').classList.contains('hidden'), 'tìm xong', 90000);
  // Trang Tìm gói thầu đưa tab e-GP lên trước lúc tìm (search.js gửi focusTab:true, có từ bản nền 4.16). Người dùng bấm về lại trang kết quả; không làm bước này thì các bước sau chạy trên
  // một trang đang nằm sau, và phép đo cỡ cửa sổ ở bước cuối gặp bố cục chưa kịp đổi (xem fits()).
  await page.bringToFront(); assert.equal(await front(), true, 'bấm về lại trang kết quả mà trang không lên trước');
  await until((sel) => document.querySelector(sel)?.dataset.state === 'read', 'khung của gói kè', 15000, block(KE)); assert.match(await text(block(KE)), /từ 11,25 tỷ 1 công trình thủy lợi/); assert.ok(!(await page.isHidden('#needs-bar'))); assert.match(await text('#needs-bar'), /Đã đọc \d+ trong \d+ gói đang mời thầu/); const before = visits(); await page.waitForTimeout(800); assert.deepEqual(visits(), before); await shot('6-tim-goi');
  // Gói chưa đọc: thẻ thu gọn không có hàng riêng cho Chương III (vẫn ba thẻ mỗi màn hình), chỉ một nút nhỏ đứng cùng hàng nhãn. Bấm thì đọc, đọc xong khung đầy đủ hiện ở chỗ của nó.
  await send('DELETE_NEEDS', { no: KE }); await open('search.html'); const slim = `.nd-slim[data-needs="${KE}"]`; await until((sel) => document.querySelector(sel), 'nút nhỏ Chương III', 15000, slim); const card = `article.ws-result:has(${slim})`;
  assert.equal(await page.locator(`${card} section.nd`).count(), 0, 'gói chưa đọc mà đã có khung'); assert.equal(await page.$eval(slim, (el) => el.parentElement.className), 'reason-chips'); const low = await page.$eval(card, (el) => el.offsetHeight); assert.ok(low <= 215, `thẻ thu gọn cao ${low} px`);
  assert.ok(await page.$eval(card, (el) => { const chips = el.querySelector('.reason-chips').getBoundingClientRect(), links = el.querySelector('.result-links').getBoundingClientRect(); return Math.abs(chips.top - links.top) < 12 && chips.right <= links.left + 1; }), 'nút nhỏ làm hàng nhãn xuống dòng hoặc đè hàng nút'); await shot('6-tim-goi-chua-doc');
  // Cửa sổ hẹp cỡ điện thoại, dùng chuột: hàng dưới của thẻ xếp dọc, khối nhãn rộng theo nội dung. Nút nhỏ đứng trước một nhãn dài không được đẩy khối nhãn ra ngoài thẻ: nhãn phải co lại bằng dấu …
  // (CI 26/12/2026, Safari cỡ iPhone: nhãn "+7" thò ra ngoài màn hình 18 px). Nhãn của gói này ngắn nên bài thử đổi chữ của nó thành một câu dài.
  const chip = `${card} .reason-chip.top:not(.reason-more)`; assert.equal(await page.locator(chip).count(), 1, 'thẻ thu gọn không có nhãn đứng đầu để thử'); const words = await page.$eval(chip, (el) => { const had = el.textContent; el.textContent = 'Hồ sơ mời thầu vừa sửa đổi lần thứ ba, thời gian chuẩn bị hồ sơ dự thầu còn rất ngắn'; return had; });
  await fits(400, 800); const row = await page.$eval(card, (el) => { const box = (one) => one.getBoundingClientRect(), chips = el.querySelector('.reason-chips'), top = el.querySelector('.reason-chip.top:not(.reason-more)'); return { over: Math.round(box(chips).right - box(el).right), cut: top.scrollWidth > top.clientWidth, slim: Math.round(box(el.querySelector('.nd-slim')).width) }; });
  assert.ok(row.over <= 0, `khối nhãn rộng hơn thẻ ${row.over} px`); assert.ok(row.cut, 'nhãn dài không co lại bằng dấu …'); assert.ok(row.slim >= 80, `nút nhỏ bị bóp còn ${row.slim} px`); await page.$eval(card, (el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await shot('6-tim-goi-hep');
  await page.$eval(chip, (el, text) => { el.textContent = text; }, words); await fits(1366, 860);
  await page.click(`${slim} button`); await until((sel) => document.querySelector(sel)?.dataset.state === 'read', 'đọc từ nút nhỏ', 60000, `section.nd[data-needs="${KE}"]`); assert.equal(await page.locator(slim).count(), 0, 'đọc xong mà còn nút nhỏ'); assert.match(await text(`section.nd[data-needs="${KE}"]`), /từ 11,25 tỷ 1 công trình thủy lợi/);
  const key = await page.$eval(`article.ws-result:has(${block(KE)})`, (el) => el.dataset.key); await open(`brief.html?key=${encodeURIComponent(key)}`); await until((sel) => document.querySelector(`#needs ${sel}`)?.dataset.state === 'read', 'mục Chương III ở hồ sơ quyết định', 15000, block(KE)); assert.match(await text('#needs'), /^Hồ sơ mời thầu đòi gì Công ty mình 9900000101: \d+ gói đã trúng trên e-GP/); assert.match(await text('#needs'), /từ 11,25 tỷ/); await shot('7-ho-so-quyet-dinh');
});
await step('Bật “Tìm xong tự đọc 5 gói đầu”: lượt tìm sau tự đọc, không quá năm gói; tắt thì thôi', async () => {
  await open('discover.html'); await until(() => document.querySelector('[data-nd-auto]'), 'ô tự đọc', 15000); await page.check('[data-nd-auto]'); const before = visits()[0]; await search('đường, trường, nhà văn hóa, cầu'); await page.waitForTimeout(600); await idle(); const read = visits()[0] - before; assert.ok(read >= 1 && read <= 5, `tự đọc ${read} gói`);
  await page.uncheck('[data-nd-auto]'); const then = visits()[0]; await search('kênh, trạm y tế'); await page.waitForTimeout(1500); assert.equal(visits()[0], then, 'đã tắt mà vẫn tự đọc'); return `tự đọc ${read} gói`;
});
console.log('■ Nhân sự chủ chốt, thiết bị thi công (4.35.0)');
const capability = async () => (await send('GET_STATE')).settings.capability, later = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
const BINH = { name: 'Lê Văn Bình', job: 'Chỉ huy trưởng công trường', degree: 'dai-hoc', cert: 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', certGrade: 'II', certExpiry: later(500), years: 12 }, DUNG = { name: 'Trần Quốc Dũng', job: 'Cán bộ kỹ thuật thi công', degree: 'dai-hoc', years: 7 };
const HOA = { name: 'Phạm Thị Hoa', job: 'Cán bộ kỹ thuật thi công', degree: 'cao-dang', years: 4 }, LONG = { name: 'Võ Thành Long', job: 'Trắc đạc', degree: 'trung-cap', years: 9 }, KHANG = { name: 'Đỗ Minh Khang', job: 'Cán bộ phụ trách an toàn lao động', degree: 'cao-dang', years: 6 };
const FLEET = [{ kind: 'Máy đào bánh xích', spec: 'gầu 0,8 m3', count: 2, own: 'so-huu' }, { kind: 'Ô tô tự đổ', spec: '10 tấn', count: 3, own: 'thue' }, { kind: 'Máy trộn bê tông', spec: '250 lít', count: 4, own: 'so-huu' }, { kind: 'Máy đầm dùi', count: 6, own: 'so-huu' }];
const fitRows = (no) => page.$$eval(`${block(no)} .nd-fit li`, (list) => list.map((el) => [el.dataset.fit, el.innerText.replace(/\s+/g, ' ').trim()]));
const reopen = async (no) => { await open('discover.html'); await until((sel) => document.querySelector(sel)?.dataset.state === 'read', 'khung hiện lại từ sổ', 15000, block(no)); };
await step('Chương III của gói cống có thêm bảng nhân sự, thiết bị: đọc lại thì khung có hai hàng mới; chưa khai người, máy thì nói là chưa khai và kết luận về hợp đồng tương tự giữ nguyên', async () => {
  await crewOn(CONG); await kind(CONG, 'bang'); await search('hồ chứa, kè, cống'); await until((sel) => document.querySelector(sel)?.dataset.state === 'read', 'khung gói cống', 15000, block(CONG));
  assert.doesNotMatch(await text(block(CONG)), /Nhân sự chủ chốt/, 'bản đọc trước chưa có hai bảng'); const viewed = visits()[1], open0 = tabs();
  await page.click(`${block(CONG)} .nd-from [data-nd="read"]`); await until((sel) => /Nhân sự chủ chốt/.test(document.querySelector(sel)?.textContent || '') && document.querySelector(sel).dataset.state === 'read', 'đọc lại có hai hàng mới', 60000, block(CONG)); await idle();
  assert.equal(visits()[1] - viewed, 1); assert.equal(times(/NÚT NGUY HIỂM/g), 0); assert.equal(tabs(), open0); const all = await text(block(CONG));
  assert.match(all, /^Công ty mình đủ về giá trị và loại công trình Chưa khai nhân sự chủ chốt, thiết bị thi công nên chưa so được hai mục đó\./); assert.equal(await tone(CONG), 'good');
  assert.match(all, /Nhân sự chủ chốt 4 vị trí, 5 người Chưa khai nhân sự ở trang Năng lực công ty\./); assert.match(all, /Thiết bị thi công 5 loại máy, 12 chiếc Chưa khai thiết bị ở trang Năng lực công ty\./);
  await page.click(`${block(CONG)} .nd-more summary`); const more = await text(`${block(CONG)} .nd-more`);
  assert.match(more, /Nhân sự chủ chốt 1 Chỉ huy trưởng công trình 7 năm kinh nghiệm; 5 năm làm công việc tương tự; Tốt nghiệp đại học trở lên chuyên ngành thủy lợi; có chứng chỉ hành nghề giám sát thi công xây dựng công trình nông nghiệp và phát triển nông thôn hạng III trở lên 2 Cán bộ kỹ thuật thi công/);
  assert.match(more, /Thiết bị 2 Máy đào dung tích gầu ≥ 0,8 m3 3 Ô tô tự đổ tải trọng ≥ 7 tấn 2 Máy trộn bê tông ≥ 250 lít 4 Máy đầm dùi 1 Máy khoan phụt vữa/); assert.deepEqual(await fitRows(CONG), [], 'chưa khai thì chỉ liệt kê, không có nhãn Đủ, Thiếu'); await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: 'start' }), block(CONG)); await shot('9-hai-bang-chua-khai');
});
await step('Khai người và máy của công ty: từng vị trí, từng loại máy được chấm Đủ, Phải xem, Thiếu kèm lý do; kết luận thành “đủ hợp đồng tương tự, còn thiếu nhân sự và thiết bị”, gói chuyển sang nhóm Phải xem lại', async () => {
  assert.equal((await send('UPDATE_SETTINGS', { capability: { ...(await capability()), people: [BINH, DUNG, HOA, LONG], machines: FLEET } })).ok, true); await reopen(CONG);
  const all = await text(block(CONG)); assert.equal(await tone(CONG), 'warn'); assert.match(all, /^Đủ hợp đồng tương tự, còn thiếu nhân sự và thiết bị Thiếu 2 trong 4 vị trí: Cán bộ kỹ thuật thi công; Cán bộ phụ trách an toàn lao động\. Thiếu 1 trong 5 loại máy: Máy khoan phụt vữa\. Tuyển, thuê hoặc ký hợp đồng nguyên tắc trước ngày nộp/);
  assert.match(all, /Nhân sự chủ chốt 4 vị trí, 5 người Thiếu 2 trong 4 vị trí: Cán bộ kỹ thuật thi công; Cán bộ phụ trách an toàn lao động\./); assert.match(all, /Thiết bị thi công 5 loại máy, 12 chiếc Thiếu 1 trong 5 loại máy: Máy khoan phụt vữa\./);
  await page.click(`${block(CONG)} .nd-more summary`); const rows = await fitRows(CONG); assert.deepEqual(rows.map(([state]) => state), ['xem', 'thieu', 'thieu', 'du', 'du', 'du', 'du', 'du', 'thieu']);
  assert.match(rows[0][1], /Phải xem: Lê Văn Bình \(Chỉ huy trưởng công trường\)\. Hồ sơ còn điều kiện máy không so được/); assert.match(rows[1][1], /Thiếu: Trần Quốc Dũng \(Cán bộ kỹ thuật thi công\)\. Mới xếp được 1 trong 2 người\. Không tính: Phạm Thị Hoa \(Cán bộ kỹ thuật thi công\) \(4 năm kinh nghiệm, hồ sơ đòi 5 năm\)\.$/);
  assert.match(rows[2][1], /Thiếu: Chưa có ai khai chức danh an toàn lao động\.$/); assert.match(rows[3][1], /^1 Cán bộ trắc đạc 3 năm kinh nghiệm; Trung cấp trở lên Đủ: Võ Thành Long \(Trắc đạc\)$/);
  assert.match(rows[5][1], /^3 Ô tô tự đổ tải trọng ≥ 7 tấn Đủ: 3 Ô tô tự đổ 10 tấn \(thuê\)$/); assert.match(rows[8][1], /^1 Máy khoan phụt vữa Thiếu: Chưa có máy loại này trong danh sách\.$/);
  await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: 'start' }), block(CONG)); await shot('10-thieu-nguoi-may');
  assert.match(await text('#needs-bar'), /Phải xem lại/); await page.click('#needs-bar [data-nd-group="xem"]'); await page.waitForTimeout(300); assert.ok((await cards()).includes('Thay thế cống lấy nước hồ Cây Dầu'), 'gói thiếu người, thiếu máy phải nằm trong nhóm Phải xem lại'); await page.click('#active [data-drop="needs"]');
});
await step('Bổ sung đủ người và máy: kết luận trở lại “đủ”, nói rõ còn điều kiện phải đối chiếu và có máy thuê phải kèm hợp đồng thuê; không hỏi lại e-GP', async () => {
  const before = visits(); assert.equal((await send('UPDATE_SETTINGS', { capability: { ...(await capability()), people: [BINH, DUNG, { ...HOA, years: 5 }, LONG, KHANG], machines: [...FLEET, { kind: 'Máy khoan phụt vữa XY-1', count: 1, own: 'so-huu' }] } })).ok, true); await reopen(CONG);
  const all = await text(block(CONG)); assert.equal(await tone(CONG), 'good'); assert.match(all, /^Công ty mình đủ về giá trị và loại công trình Các số tài chính đã khai cũng đủ\. Nhân sự, thiết bị xếp đủ theo danh sách đã khai, còn điều kiện phải đối chiếu\./);
  assert.match(all, /Nhân sự chủ chốt 4 vị trí, 5 người Xếp đủ người cho 4 vị trí theo chức danh đã khai\. Còn điều kiện phải đối chiếu, xem từng vị trí bên dưới\./); assert.match(all, /Thiết bị thi công 5 loại máy, 12 chiếc Đủ 5 loại máy hồ sơ đòi\. Trong đó có máy thuê: nhớ kèm hợp đồng thuê\./);
  await page.click(`${block(CONG)} .nd-more summary`); assert.deepEqual((await fitRows(CONG)).map(([state]) => state), ['xem', 'xem', 'du', 'du', 'du', 'du', 'du', 'du', 'du']); assert.deepEqual(visits(), before, 'so lại với danh sách mới mà đã mở hồ sơ trên e-GP');
});
await step('Gói kè đã đọc mà Chương III không có hai bảng: mở ô dán thấy lời chỉ cách làm, dán hai bảng chép từ trang web thì máy ghép thêm vào bản đã đọc, hợp đồng tương tự và tiền giữ nguyên', async () => {
  assert.doesNotMatch(await text(block(KE)), /Nhân sự chủ chốt/); const similar = (await text(block(KE))).match(/Hợp đồng tương tự từ [\d,]+ tỷ/)[0]; await page.click(`${block(KE)} .nd-from [data-nd="manual"]`);
  assert.match(await text(`${block(KE)} .nd-manual`), /Bản đã đọc chưa có bảng nhân sự chủ chốt, thiết bị thi công mà trên e-GP có: bôi đen cả hai bảng đó \(kể cả dòng tiêu đề\), chép rồi dán vào đây\./);
  const pasted = ['STT\tVị trí công việc\tSố lượng\tKinh nghiệm trong các công việc tương tự\tChứng chỉ/trình độ chuyên môn', '1\tChỉ huy trưởng công trình\t1\tTối thiểu 05 năm hoặc tối thiểu 01 hợp đồng\tĐại học, chứng chỉ hành nghề giám sát hạng III', '2\tCán bộ kỹ thuật thi công\t2\t3 năm\tCao đẳng trở lên', '', 'STT\tLoại thiết bị và đặc điểm thiết bị\tSố lượng tối thiểu cần có', '1\tMáy đào ≥ 0,8 m3\t2', '2\tMáy lu rung ≥ 16 tấn\t1'].join('\n');
  await page.fill(`${block(KE)} .nd-manual textarea`, pasted); await page.click(`${block(KE)} .nd-manual button[type="submit"]`); await until((sel) => /Nhân sự chủ chốt/.test(document.querySelector(sel)?.textContent || '') && !document.querySelector(`${sel} .nd-manual`), 'ghép xong hai bảng', 15000, block(KE));
  const all = await text(block(KE)); assert.ok(all.includes(similar), 'phần hợp đồng tương tự đổi sau khi dán hai bảng'); assert.match(all, /Nhân sự chủ chốt 2 vị trí, 3 người Xếp đủ người cho 2 vị trí theo chức danh đã khai\. Còn điều kiện phải đối chiếu/); assert.match(all, /Thiết bị thi công 2 loại máy, 3 chiếc Thiếu 1 trong 2 loại máy: Máy lu rung ≥ 16 tấn\./);
  const entry = (await send('GET_NEEDS', { nos: [KE] })).entries[KE]; assert.deepEqual([entry.needs.staff.length, entry.needs.gear.length, entry.needs.similar.length], [2, 2, 1]); assert.equal(times(/NÚT NGUY HIỂM/g), 0);
});
await step('Trang Năng lực công ty: bảng “các gói đã đọc Chương III đòi gì” gom từ hai gói vừa có bảng, kể chức danh, loại máy nào bị đòi nhiều và công ty đã khai bao nhiêu', async () => {
  await open('capability.html'); await until(() => document.querySelectorAll('#demand-body table').length === 2, 'hai bảng gom yêu cầu', 15000); const [staff, gear] = await page.$$eval('#demand-body table', (tables) => tables.map((table) => [...table.tBodies[0].rows].map((row) => [...row.cells].map((cell) => cell.innerText.replace(/\s+/g, ' ').trim()))));
  assert.match(await text('#demand-body'), /^Gom từ 2 gói đã đọc Chương III có bảng nhân sự hoặc thiết bị\./);
  assert.deepEqual(staff, [['Kỹ thuật thi công', '2', '2 người', '2 người', 'Đủ số'], ['Chỉ huy trưởng', '2', '1 người', '1 người', 'Đủ số'], ['An toàn lao động', '1', '1 người', '1 người', 'Đủ số'], ['Trắc đạc', '1', '1 người', '1 người', 'Đủ số']]);
  assert.deepEqual(gear, [['Máy đào', '2', '2 chiếc', '2 chiếc', 'Đủ số'], ['Máy đầm', '1', '4 chiếc', '6 chiếc', 'Đủ số'], ['Ô tô tự đổ', '1', '3 chiếc', '3 chiếc', 'Đủ số'], ['Máy trộn', '1', '2 chiếc', '4 chiếc', 'Đủ số'], ['Máy khoan phụt', '1', '1 chiếc', '1 chiếc', 'Đủ số'], ['Máy lu', '1', '1 chiếc', '0 chiếc', 'Chưa khai']]);
  assert.equal((await text('#people-count')), '(5)'); await page.evaluate(() => document.getElementById('demand').scrollIntoView({ block: 'start' })); await shot('11-cac-goi-doi-gi'); await open('discover.html');
});
await step('Bốn cỡ cửa sổ không tràn ngang, kể cả khi mở mọi khung và ô dán; không lỗi console; không lần nào bấm nhầm nút nộp hồ sơ, tải tệp', async () => {
  assert.equal(await front(), true, 'tự đọc xong mấy lượt thì trang đang xem phải còn ở phía trước'); await search('hồ chứa, kè, cống'); await until(() => document.querySelectorAll('.nd[data-state="read"]').length >= 3, 'các khung đã đọc', 15000); await page.click(`${block(KE)} [data-nd="manual"]`); await page.evaluate(() => { for (const d of document.querySelectorAll('.nd-more')) d.open = true; });
  for (const [width, height] of [[1920, 1080], [1366, 768], [1024, 768], [720, 900], [400, 800]]) { await fits(width, height); await page.evaluate((sel) => document.querySelector(sel).scrollIntoView({ block: 'start' }), block(KE)); await shot(`8-${width}`); }
  assert.equal(times(/NÚT NGUY HIỂM/g), 0); assert.deepEqual(errors, []);
});

console.log(`\nHồ sơ mời thầu đòi gì: ĐẠT ${passed}/${passed + failures.length}`); await ctx.close(); process.exit(failures.length ? 1 : 0);
