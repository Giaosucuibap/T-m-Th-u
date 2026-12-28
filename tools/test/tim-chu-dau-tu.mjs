/* ============================================================================
 *  KỊCH BẢN: TÌM NHANH MỘT CHỦ ĐẦU TƯ TRÊN e-GP THEO CHỮ ĐANG GÕ (4.37.0) — Chromium + tiện ích thật, e-GP GIẢ LẬP biết lọc
 *
 *  Câu hỏi của người dùng ngày 29/12/2026: "Sao mình tìm trong kế hoạch lựa chọn nhà thầu khi vào tỉnh Đồng Nai và mình chọn chủ đầu tư là công ty khai thác thì không
 *  hiện lên gợi ý các chủ đầu tư vậy". Danh sách gợi ý trên máy chỉ có các Ban soạn sẵn và những đơn vị máy đã gặp; công ty đó chưa có, và cách duy nhất để có là
 *  cập nhật cả tỉnh (hơn mười phút). Từ bản này khung gợi ý nói thẳng là danh sách chưa có đơn vị khớp và có nút "Tìm trên e-GP": hỏi e-GP đúng mấy chữ đang gõ.
 *
 *  Các đơn vị trong máy chủ thử đều là BỊA (tools/test/mock-goi-y.mjs, `owners`): một công ty giữ mã nhưng đã đổi sang tên ngắn hơn, không còn chữ "khai thác".
 *  Bấm chuột, gõ phím trên giao diện thật:
 *    TRƯỚC      gõ "công ty khai thác": dòng đầu ghi danh sách trên máy chưa có đơn vị khớp; dòng "Tìm trên e-GP" đứng ngay dưới; dòng cập nhật cả tỉnh lùi xuống;
 *    TÌM        bấm một nút: có dòng tiến độ dưới ô, tab đang xem không bị giật sang e-GP, khung gợi ý tự mở lại với công ty dưới TÊN MỚI kèm "trước đây";
 *    GÕ TẮT     "cty tnhh mtv thủy lợi" ra ngay từ danh sách trên máy; "ubnd xã" thì hỏi e-GP rồi ra mười hai xã;
 *    KHÔNG CÓ   e-GP không có đơn vị nào: câu trả lời nằm ngay trong khung (dòng dưới ô bị khung che), kèm nút Tìm lại;
 *    MÃ         gõ một mã chưa gặp: hỏi e-GP theo mã, dưới ô tự hiện thẻ ghi tên đơn vị;
 *    NHƯỜNG     đang tìm mà bấm Tra cứu thì lượt tìm nhường, lượt tra chạy được;
 *    CHUNG      trang Tìm gói thầu dùng chung; chưa chọn đúng một tỉnh hoặc mới gõ một chữ cái thì không có nút; bốn cỡ cửa sổ không tràn ngang; không lỗi console.
 *
 *  MOCK_CHAOS=autoload,goiy,units=1,slow=300 node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443; bước NHƯỜNG tự cho e-GP giả chậm lại qua /__mock/slow)
 *  xvfb-run -a node tools/test/tim-chu-dau-tu.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]
 * ========================================================================== */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createGoiY } from './mock-goi-y.mjs';

const EXT = path.resolve(process.argv[2] || ''), SHOTS = process.argv[3] || '', PORT = process.env.MOCK_PORT || 9443;
if (!process.argv[2]) { console.error('Thiếu thư mục tiện ích.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const OLD = 'CÔNG TY TNHH MỘT THÀNH VIÊN KHAI THÁC CÔNG TRÌNH THỦY LỢI MIỀN ĐÔNG', NEW = 'Công ty TNHH MTV Thủy lợi Miền Đông', WARD = 'Ủy ban nhân dân phường Trấn Biên Đông', OFFICE = 'Sở Nông nghiệp và Môi trường Miền Đông';
const WHERE = 'Thành phố Đồng Nai';

const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-tim-chu-dau-tu-'));
const ctx = await chromium.launchPersistentContext(UD, { headless: false, viewport: { width: 1366, height: 860 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run', '--proxy-server=direct://', '--proxy-bypass-list=*', '--ignore-certificate-errors',
    '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-default-apps',
    `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}, MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1`] });
const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const ID = new URL(sw.url()).host, page = await ctx.newPage(), errors = [];
// Trang hướng dẫn lần đầu tự mở ở một tab khác: chờ nó hiện ra rồi đóng, để "tab đang xem" đúng là trang đang thử.
for (let i = 0; i < 40 && !ctx.pages().some((tab) => /onboarding\.html/.test(tab.url())); i++) await page.waitForTimeout(250);
for (const other of ctx.pages()) if (other !== page) await other.close().catch(() => {}); await page.bringToFront();
page.on('pageerror', (error) => errors.push(error.message)); page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

async function until(fn, what, timeout = 30000, arg) {
  for (const t = Date.now(); ;) { const value = await page.evaluate(fn, arg).catch(() => null); if (value) return value; if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ: ${what}`); await page.waitForTimeout(100); }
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
/** Khung gợi ý đang mở: dòng đầu, dòng Tìm trên e-GP, dòng cập nhật cả tỉnh, các gợi ý, chân khung và thứ tự các dòng. Khung đang đóng thì trả null. */
const panel = () => page.evaluate(() => {
  const list = document.getElementById('investor-directory-list'); if (!list || list.hidden || !list.querySelector('.investor-directory-coverage')) return null;
  const scan = list.querySelector('.investor-directory-scan'), find = list.querySelector('.investor-directory-find'), head = list.querySelector('.investor-directory-head');
  return { head: head?.textContent || '', empty: Boolean(head?.classList.contains('is-empty')),
    find: find ? { text: find.querySelector('span').textContent, button: find.querySelector('button')?.textContent || '', lead: find.classList.contains('is-lead'), asked: find.classList.contains('is-asked'), tall: Math.round(find.querySelector('button')?.getBoundingClientRect().height || 0) } : null,
    scan: scan && !scan.hidden ? { text: scan.querySelector('span').textContent, button: scan.querySelector('button')?.textContent || '', quiet: scan.classList.contains('is-quiet') } : null,
    rows: [...list.querySelectorAll('[role="option"]')].map((el) => ({ name: el.querySelector('strong').textContent, meta: el.querySelector('.investor-directory-meta').textContent })), foot: list.querySelector('.investor-directory-coverage').textContent,
    order: [...list.children].map((el) => el.className.replace('investor-directory-', '').split(' ')[0]).join(' ') };
});
/** Bấm vào ô Chủ đầu tư, gõ, chờ khung gợi ý. */
async function suggest(typed = '') {
  await page.click('#investor'); await page.fill('#investor', typed); await page.waitForTimeout(250);
  await until(() => { const list = document.getElementById('investor-directory-list'); return list && !list.hidden && list.querySelector('.investor-directory-coverage'); }, 'khung gợi ý chủ đầu tư', 15000);
  return panel();
}
const closeList = async () => { await page.keyboard.press('Escape'); await page.click('h1, .page-title, body', { position: { x: 5, y: 5 } }).catch(() => {}); await page.waitForTimeout(150); };
const line = () => page.evaluate(() => { const box = document.querySelector('.investor-scan'); return box && !box.hidden ? { text: box.querySelector('.investor-scan-text').textContent, stop: !box.querySelector('.investor-scan-stop').hidden, error: box.classList.contains('is-error') } : null; });
const activeTab = () => page.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]?.url || '');
const state = (name = WHERE) => send('OWNER_SCAN_STATE', { province: name });
/** Cho e-GP giả trả lời chậm `ms` mili-giây kể từ bây giờ (0 là trả lời ngay). */
const slow = (ms) => page.evaluate(async (url) => (await fetch(url)).json(), `https://muasamcong.mof.gov.vn/__mock/slow?ms=${ms}`);
/** Bấm nút Tìm trên e-GP (hoặc Tìm lại) trong khung đang mở, chờ dòng dưới ô ghi câu trả lời, rồi chờ khung tự mở lại. Trả [câu dưới ô, khung]. */
async function findNow(done = /^e-GP (?:có|không có) /) {
  await page.click('#investor-directory-list .investor-directory-find-button');
  const text = await until((source) => { const now = document.querySelector('.investor-scan-text')?.textContent || ''; return new RegExp(source).test(now) ? now : null; }, 'câu trả lời của e-GP dưới ô', 60000, done.source);
  await until(() => { const list = document.getElementById('investor-directory-list'); return list && !list.hidden && list.querySelector('.investor-directory-coverage'); }, 'khung gợi ý tự mở lại', 15000);
  await page.waitForTimeout(300);
  return [text, await panel()];
}

console.log('Tìm nhanh chủ đầu tư trên e-GP theo chữ đang gõ');

await step('Đồng Nai, gõ "công ty khai thác": dòng đầu nói thẳng danh sách trên máy chưa có đơn vị khớp; dòng "Tìm trên e-GP" đứng ngay dưới, dòng cập nhật cả tỉnh lùi xuống làm lựa chọn thứ hai', async () => {
  await open('plans.html'); await province(WHERE);
  const blank = await suggest(); assert.equal(blank.find, null, 'ô còn trống thì chưa mời tìm'); assert.equal(blank.scan.button, 'Cập nhật từ e-GP'); assert.equal(blank.scan.quiet, false); assert.match(blank.order, /^head scan option/);
  const list = await suggest('công ty khai thác');
  assert.equal(list.head, 'Danh sách trên máy chưa có đơn vị nào khớp “công ty khai thác” ở Thành phố Đồng Nai.'); assert.equal(list.empty, true); assert.deepEqual(list.rows, []);
  assert.deepEqual([list.find.text, list.find.button, list.find.lead, list.find.asked], ['Hỏi thẳng e-GP xem ở Thành phố Đồng Nai có đơn vị nào tên chứa “công ty khai thác”. Thường xong trong mươi giây.', 'Tìm trên e-GP', true, false]); assert.ok(list.find.tall >= 34, `nút cao ${list.find.tall}px`);
  assert.deepEqual([list.scan.text, list.scan.button, list.scan.quiet], ['Hoặc lấy một lần đủ mọi chủ đầu tư ở Thành phố Đồng Nai (xã phường, sở ngành, công ty) từ 07/2025 tới nay. Tỉnh nhiều hồ sơ có thể mất hơn mười phút.', 'Cập nhật từ e-GP', true]);
  assert.equal(list.order, 'head find scan coverage'); assert.match(list.foot, /^Không chọn gợi ý vẫn tra cứu được theo tên hoặc mã đang gõ\. · \d+ đơn vị có nguồn trong danh mục/);
  await shot('01-chua-co-don-vi-khop');
});

await step('Bấm "Tìm trên e-GP": dòng tiến độ ngay dưới ô, tab đang xem vẫn là trang Kế hoạch; xong thì khung gợi ý tự mở lại với công ty dưới TÊN MỚI kèm "trước đây", ô vẫn đang được gõ', async () => {
  await page.click('#investor-directory-list .investor-directory-find-button');
  const running = await until(() => { const now = document.querySelector('.investor-scan-text')?.textContent || ''; return /^Đang (?:mở e-GP để tìm|hỏi e-GP các chủ đầu tư)/.test(now) ? now : null; }, 'dòng tiến độ', 20000);
  assert.match(running, /“công ty khai thác”/); assert.match(await activeTab(), /plans\.html$/); assert.equal(await panel(), null, 'đang tìm thì khung gợi ý đóng');
  const text = await until(() => { const now = document.querySelector('.investor-scan-text')?.textContent || ''; return /^e-GP /.test(now) ? now : null; }, 'câu trả lời của e-GP', 60000);
  assert.equal(text, 'e-GP có 1 đơn vị ở Thành phố Đồng Nai tên chứa “công ty khai thác”, đã đưa vào danh sách gợi ý.'); assert.match(await activeTab(), /plans\.html$/);
  await until(() => { const list = document.getElementById('investor-directory-list'); return list && !list.hidden && list.querySelector('[role="option"]'); }, 'khung gợi ý tự mở lại với đơn vị vừa tìm', 15000);
  const list = await panel(); assert.equal(list.head, '1 gợi ý ở Thành phố Đồng Nai'); assert.equal(list.empty, false); assert.deepEqual(list.rows.map((row) => row.name), [NEW]);
  assert.match(list.rows[0].meta, new RegExp(`^Mã e-GP vnz\\d+ · hồ sơ gần nhất \\d\\d/\\d{4} · trước đây: ${OLD}$`));
  // Vừa hỏi xong: không mời hỏi lại y như cũ, chỉ nhắc câu trả lời. Đang gõ và đã có gợi ý: gợi ý lên trước, dòng cập nhật cả tỉnh xuống cuối.
  assert.deepEqual([list.find.text, list.find.button, list.find.lead, list.find.asked], [text, '', false, true]); assert.equal(list.order, 'head option find scan coverage'); assert.equal(list.scan.quiet, false);
  assert.equal(await page.evaluate(() => document.activeElement?.id), 'investor'); assert.equal(await page.inputValue('#investor'), 'công ty khai thác');
  const now = await state(); assert.deepEqual([now.running, now.report.ok, now.report.find, now.report.units, now.place.read], [null, true, 'công ty khai thác', 1, 0]);
  await shot('02-tim-xong'); return text;
});

await step('Chọn gợi ý vừa có: ô ghi mã e-GP, thẻ dưới ô ghi tên mới; tra kế hoạch theo mã ra cả kế hoạch đăng dưới tên cũ lẫn tên mới', async () => {
  await page.click(`#investor-directory-list [role="option"]:has(strong:text-is("${NEW}"))`);
  const chosen = await page.evaluate(() => ({ value: document.getElementById('investor').value, chip: document.querySelector('.investor-directory-chip span')?.textContent, detail: document.querySelector('.investor-directory-chip small')?.textContent }));
  assert.match(chosen.value, /^vnz\d+$/); assert.equal(chosen.chip, NEW); assert.match(chosen.detail, /^Thành phố Đồng Nai · Mã e-GP vnz\d+$/);
  await page.selectOption('#period', 'custom'); await page.fill('#fromDate', '2025-07-01'); await page.fill('#toDate', new Date(Date.now() + 7 * 3_600_000).toISOString().slice(0, 10)); await page.click('#go');
  const lookup = await until(async () => { const reply = await chrome.runtime.sendMessage({ type: 'GET_PLAN_STATE', payload: {} }), job = reply?.lookup; return job && (job.listFinished || !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(job.status)) ? { names: [...new Set((job.plans || []).concat(job.insufficientPlans || []).map((plan) => plan.investorName))], count: (job.plans || []).length + (job.insufficientPlans || []).length } : null; }, 'tra kế hoạch xong', 90000);
  assert.equal(lookup.count, 4, JSON.stringify(lookup)); assert.deepEqual(lookup.names.sort(), [NEW, OLD].sort());
  await send('CANCEL_PLAN_LOOKUP'); await shot('03-da-chon-va-tra'); return `${chosen.value}: ${lookup.count} kế hoạch, ${lookup.names.length} tên`;
});

await step('Gõ tắt "cty tnhh mtv thủy lợi" hoặc "công ty một thành viên": ra ngay công ty từ danh sách trên máy, không cần hỏi e-GP', async () => {
  for (const typed of ['cty tnhh mtv thủy lợi', 'công ty một thành viên', 'cty khai thác']) {
    const list = await suggest(typed); assert.deepEqual(list.rows.map((row) => row.name), [NEW], typed); assert.equal(list.head, '1 gợi ý ở Thành phố Đồng Nai', typed);
  }
  await shot('04-go-tat'); await closeList();
});

await step('Gõ "ubnd xã": danh sách trên máy chưa có; hỏi e-GP ra mười hai xã; gõ "ủy ban nhân dân xã thử nghiệm" thì ra từ danh sách vừa có', async () => {
  const before = await suggest('ubnd xã'); assert.equal(before.empty, true); assert.equal(before.find.text, 'Hỏi thẳng e-GP xem ở Thành phố Đồng Nai có đơn vị nào tên chứa “xã”. Thường xong trong mươi giây.', 'chữ "ubnd" e-GP ghi cả hai kiểu nên không gửi đi');
  const [text, list] = await findNow();
  assert.equal(text, 'e-GP có 12 đơn vị ở Thành phố Đồng Nai tên chứa “xã”, đã đưa vào danh sách gợi ý.'); assert.match(list.head, /^12 gợi ý ở Thành phố Đồng Nai/); assert.equal(list.rows.length, 12);
  assert.ok(list.rows.every((row) => /^Ủy ban nhân dân xã Thử Nghiệm Đông \d+$/.test(row.name)), JSON.stringify(list.rows.map((row) => row.name)));
  const again = await suggest('ủy ban nhân dân xã thử nghiệm'); assert.equal(again.rows.length, 12); await shot('05-ubnd-xa'); await closeList();
});

await step('e-GP không có đơn vị nào khớp: câu trả lời nằm ngay trong khung gợi ý, kèm nút "Tìm lại"; dòng dưới ô ghi cùng câu đó', async () => {
  const before = await suggest('viện hải dương học'); assert.equal(before.find.button, 'Tìm trên e-GP');
  const [text, list] = await findNow();
  assert.equal(text, 'e-GP không có kế hoạch nào ở Thành phố Đồng Nai mà tên chủ đầu tư có đủ các chữ “viện hải dương học”. e-GP so từng chữ trọn vẹn: gõ đủ chữ cuối, hoặc bớt chữ rồi tìm lại. Muốn có đủ mọi đơn vị của tỉnh thì bấm Cập nhật từ e-GP.');
  assert.equal(list.empty, true); assert.deepEqual([list.find.text, list.find.button, list.find.lead, list.find.asked], [text, 'Tìm lại', true, true]); assert.equal(list.order, 'head find scan coverage'); assert.equal(list.scan.button, 'Cập nhật từ e-GP');
  // Chữ gõ dở: gợi ý trên máy vẫn khớp phần đầu chữ, còn e-GP thì so chữ trọn vẹn; câu trả lời nằm cuối danh sách.
  const half = await suggest('khai th'); assert.deepEqual(half.rows.map((row) => row.name), [NEW]); assert.deepEqual([half.find.button, half.find.lead], ['Tìm trên e-GP', false]);
  const [, after] = await findNow(); assert.deepEqual(after.rows.map((row) => row.name), [NEW]); assert.match(after.find.text, /^e-GP không có kế hoạch nào ở Thành phố Đồng Nai mà tên chủ đầu tư có đủ các chữ “khai th”\./); assert.deepEqual([after.find.button, after.find.lead, after.find.asked], ['', false, true]);
  await shot('06-khong-co'); await closeList();
});

await step('Gõ một mã e-GP máy chưa gặp: hỏi e-GP theo mã; khung mở lại với đúng đơn vị đó và dưới ô tự hiện thẻ ghi tên đơn vị', async () => {
  // e-GP giả cấp mã theo thứ tự tên xuất hiện, nên dựng cùng bộ dữ liệu ở đây là biết mã của phường (máy chưa gặp phường này ở bước nào).
  const unit = createGoiY({ owners: true }).codeOf(WARD); assert.match(unit, /^vnz\d+$/);
  const before = await suggest(unit); assert.equal(before.empty, true); assert.deepEqual([before.find.text, before.find.button], [`Hỏi e-GP tên của đơn vị mang mã ${unit} ở Thành phố Đồng Nai.`, 'Tìm trên e-GP']);
  const [text, list] = await findNow(/^e-GP (?:có hồ sơ|không có) /);
  assert.equal(text, `e-GP có hồ sơ của đơn vị mang mã ${unit} ở Thành phố Đồng Nai: tên đơn vị đã có trong danh sách gợi ý.`); assert.deepEqual(list.rows.map((row) => row.name), [WARD]);
  await until(() => document.querySelector('.investor-directory-chip span')?.textContent, 'thẻ tên tự ghi dưới ô', 10000);
  assert.equal(await page.evaluate(() => document.querySelector('.investor-directory-chip span').textContent), WARD); assert.equal(await page.inputValue('#investor'), unit);
  await shot('07-theo-ma'); await closeList(); return unit;
});

await step('Đang tìm mà bấm Tra cứu trên e-GP: lượt tìm nhường ngay, lượt tra chạy được; dòng dưới ô nói rõ và khung có nút "Tìm lại"', async () => {
  // e-GP giả trả lời chậm sáu giây: lượt tìm chắc chắn còn đang chờ lúc người dùng bấm Tra cứu.
  assert.deepEqual(await slow(6000), { ok: true, slow: 6000 });
  await suggest('sở nông nghiệp'); await page.click('#investor-directory-list .investor-directory-find-button');
  await until(() => /^Đang hỏi e-GP các chủ đầu tư ở Thành phố Đồng Nai có tên chứa “sở nông nghiệp”…$/.test(document.querySelector('.investor-scan-text')?.textContent || ''), 'lượt tìm đang hỏi e-GP', 20000);
  assert.equal((await line()).stop, true, 'đang tìm thì có nút Dừng');
  await page.selectOption('#period', '90'); await page.click('#go');
  await until(async () => Boolean((await chrome.runtime.sendMessage({ type: 'GET_PLAN_STATE', payload: {} }))?.lookup?.id), 'lượt tra kế hoạch đã bắt đầu', 30000);
  const text = await until(() => { const now = document.querySelector('.investor-scan-text')?.textContent || ''; return /^Chưa hỏi xong e-GP/.test(now) ? now : null; }, 'dòng báo đã nhường', 30000);
  assert.equal(text, 'Chưa hỏi xong e-GP về “sở nông nghiệp”. Lượt tìm đã nhường cho lượt tra anh vừa bấm; bấm Tìm trên e-GP lần nữa.');
  const after = await state(); assert.deepEqual([after.running, after.report.ok, after.report.yielded, after.report.find], [null, false, true, 'sở nông nghiệp']); await slow(300);
  await until(async () => { const job = (await chrome.runtime.sendMessage({ type: 'GET_PLAN_STATE', payload: {} }))?.lookup; return job && (job.listFinished || !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(job.status)); }, 'tra kế hoạch xong', 90000); await send('CANCEL_PLAN_LOOKUP');
  // Mở lại khung: dòng đầu ghi câu vừa rồi, nút Tìm lại; bấm thì ra Sở.
  const list = await suggest('sở nông nghiệp'); assert.deepEqual([list.find.text, list.find.button, list.find.asked], [text, 'Tìm lại', true]);
  const [done, found] = await findNow(); assert.equal(done, 'e-GP có 1 đơn vị ở Thành phố Đồng Nai tên chứa “sở nông nghiệp”, đã đưa vào danh sách gợi ý.'); assert.deepEqual(found.rows.map((row) => row.name), [OFFICE]);
  await shot('08-da-nhuong-roi-tim-lai'); await closeList();
});

await step('Chưa chọn đúng một tỉnh, hoặc mới gõ một chữ cái: không có nút Tìm trên e-GP; dòng đầu vẫn nói rõ danh sách chưa có đơn vị khớp', async () => {
  await province(`${WHERE}; Tỉnh Lâm Đồng`); const two = await suggest('bệnh viện đa khoa'); assert.equal(two.find, null); assert.equal(two.head, 'Danh sách trên máy chưa có đơn vị nào khớp “bệnh viện đa khoa” ở Thành phố Đồng Nai; Tỉnh Lâm Đồng.'); assert.match(two.scan.text, /^Mỗi lần cập nhật chủ đầu tư của một tỉnh\/thành/); await closeList();
  await province(''); const none = await suggest('bệnh viện đa khoa'); assert.equal(none.find, null); assert.match(none.scan.text, /^Chọn một tỉnh\/thành để cập nhật chủ đầu tư/); await closeList();
  await province(WHERE); const one = await suggest('z'); assert.equal(one.find, null); assert.equal(one.head, 'Danh sách trên máy chưa có đơn vị nào khớp “z” ở Thành phố Đồng Nai.'); await closeList();
});

await step('Trang Tìm gói thầu dùng chung: gõ "chi cục thủy lợi", bấm Tìm trên e-GP, ra Chi cục; chọn thì ô ghi mã', async () => {
  await open('search.html'); await province(WHERE);
  const before = await suggest('chi cục thủy lợi'); assert.equal(before.empty, true); assert.equal(before.find.button, 'Tìm trên e-GP');
  const [text, list] = await findNow(); assert.equal(text, 'e-GP có 1 đơn vị ở Thành phố Đồng Nai tên chứa “chi cục thủy lợi”, đã đưa vào danh sách gợi ý.'); assert.deepEqual(list.rows.map((row) => row.name), ['Chi cục Thủy lợi Miền Đông']);
  await page.click('#investor-directory-list [role="option"]'); assert.match(await page.inputValue('#investor'), /^vnz\d+$/); await page.fill('#investor', ''); await page.dispatchEvent('#investor', 'change');
});

await step('Bốn cỡ cửa sổ không tràn ngang khi dòng "Tìm trên e-GP" đang hiện; nút đủ chỗ bấm; không lỗi console', async () => {
  await open('plans.html'); await province(WHERE);
  for (const [width, height] of [[1920, 1080], [1366, 768], [1024, 768], [720, 900]]) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(300); const list = await suggest('trung tâm văn hóa thể thao');
    assert.equal(list.find.lead, true); assert.ok(list.find.tall >= 34, `${width}: nút cao ${list.find.tall}px`);
    const wide = await page.evaluate(() => { const box = document.getElementById('investor-directory-list').getBoundingClientRect(); return { page: document.documentElement.scrollWidth - document.documentElement.clientWidth, right: Math.round(box.right - window.innerWidth), left: Math.round(box.left) }; });
    assert.ok(wide.page <= 1 && wide.right <= 0 && wide.left >= 0, `${width}×${height}: ${JSON.stringify(wide)}`); await shot(`09-rong-${width}`); await closeList();
  }
  assert.deepEqual(errors, []);
});

console.log(`\nTìm nhanh chủ đầu tư: ĐẠT ${passed}/${passed + failures.length}`); await ctx.close(); process.exit(failures.length ? 1 : 0);
