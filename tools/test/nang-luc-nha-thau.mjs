/* ============================================================================
 *  KỊCH BẢN: NĂNG LỰC NHÀ THẦU THEO HẠNG MỤC (4.30.0) — Chromium + tiện ích thật, e-GP và Telegram GIẢ LẬP
 *
 *  Yêu cầu của người dùng ngày 26/12/2026, nói về bộ săn "Theo từ gợi ý" với chữ "hồ chứa, đập, khoan phụt", chọn "Mọi gói, cả kết quả": "Mình muốn bạn phát triển về chức năng
 *  này để đánh giá năng lực của các nhà thầu tương tự về hạng mục thi công này". Tám nhà thầu trong máy chủ thử đều là BỊA (tools/test/mock-goi-y.mjs, `firms`).
 *  Bấm chuột trên giao diện thật:
 *    BẢNG      từ thẻ bộ săn sang bảng xếp; điểm tạm tính ghi rõ là tạm tính; chưa bấm thì không hỏi hồ sơ ai; đọc xong thì đủ tên, đủ gói dẫn chứng, danh sách gói vẫn nguyên;
 *    GÓI       "Ai đủ sức" trên gói đang mời; tìm theo tên riêng thì tự hỏi thêm gói cùng loại rồi quay lại được; "Năng lực đơn vị trúng" trên gói đã có kết quả;
 *    GỬI       tệp Excel ba trang; bảng năng lực vào Telegram; bộ săn thấy đơn vị vừa trúng thì nhắn thêm năng lực của họ; nhắn "nhà thầu nào làm khoan phụt" là bot trả lời;
 *    CHUNG     mở lại trang không hỏi e-GP; bốn cỡ cửa sổ không tràn ngang; không lỗi console.
 *
 *  MOCK_CHAOS=autoload,goiy,firms=1 node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443; MOCK_LOG để đếm câu hỏi)
 *  xvfb-run -a node tools/test/nang-luc-nha-thau.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]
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
const TOKEN = '7123456789:AAHtoken-cua-kich-ban-khong-that', ME = 555666777, MINE = '9900000101', TOP = 'Công ty Cổ phần Thủy lợi Miền Cao';

const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-nang-luc-'));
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
  catch (error) { failures.push(name); console.log(`  HỎNG ${name}\n       ${String(error?.message || error).split('\n').slice(0, 14).join('\n       ')}`); await shot(`hong-${failures.length}`); }
}
const send = (type, payload = {}) => page.evaluate(([t, p]) => chrome.runtime.sendMessage({ type: t, payload: p }), [type, payload]);
const open = async (name) => { await page.goto(`chrome-extension://${ID}/${name}`); await page.waitForTimeout(500); };
const text = (selector) => page.$eval(selector, (el) => el.innerText.replace(/\s+/g, ' ').trim());
const firms = () => page.$$eval('#firms .fm-card', (list) => list.map((el) => [el.querySelector('h3').textContent, el.querySelector('.fm-score b').textContent, el.querySelector('.dc-badge').textContent]));
const names = async () => (await firms()).map(([name]) => name);
/** Bảng nhà thầu đã vẽ xong: không còn tìm, không còn đọc. */
const ranked = (what) => until(() => document.getElementById('run').hidden && !document.getElementById('go').disabled && !document.querySelector('.fm-read[data-state=busy]') && document.querySelectorAll('#firms .fm-card').length > 0, what, 60000);
const packsDone = () => until(() => { const title = document.getElementById('result-title').textContent; return document.getElementById('run').hidden && !document.getElementById('go').disabled && /^\d+ gói (thầu:|khớp)/.test(title) ? title : ''; }, 'lượt tìm xong', 60000);
const mode = async (value) => { await page.click(`#mode [data-mode="${value}"]`); await page.waitForTimeout(200); };
/** Số lượt phần mềm hỏi e-GP. */
const asked = () => (LOG && fs.existsSync(LOG) ? (fs.readFileSync(LOG, 'utf8').match(/\[mock\] SEARCH page=\d+ size=50/g) || []).length : null);
const mock = (what, data = {}) => page.evaluate(async ([url, body]) => (await fetch(url, { method: 'POST', body: JSON.stringify(body) })).json(), [`https://muasamcong.mof.gov.vn/__mock/${what}`, data]);
const phone = async () => mock('telegram/state'), count = async () => (await phone()).sent.length;
async function arrives(from, match, what, timeout = 60000) {
  for (const t = Date.now(); ;) { const got = await phone(), found = got.sent.slice(from).find((one) => match.test(one.text)); if (found) return found; if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ tin ${what}. Đã nhận: ${JSON.stringify(got.sent.slice(from).map((one) => one.text.slice(0, 160)))}`); await page.waitForTimeout(250); }
}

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

console.log('■ Bảng năng lực');
await step('Tạo bộ săn “hồ chứa, đập, khoan phụt”, mọi gói cả kết quả: ô kèm năng lực đơn vị trúng bật sẵn; chỉ canh gói chưa mở, hoặc không báo Telegram, thì ô đó tự cất', async () => {
  await open('hunts.html'); await page.fill('#name', 'Hồ đập Lâm Đồng'); await page.fill('#words', 'hồ chứa, đập, khoan phụt'); await page.fill('#province', 'Lâm Đồng'); await page.keyboard.press('Escape'); await page.selectOption('#category', 'XL');
  assert.equal(await page.isChecked('#firms'), true); await page.selectOption('#side', 'chua'); assert.equal(await page.isVisible('#firms'), false); await page.selectOption('#side', ''); assert.equal(await page.isVisible('#firms'), true);
  await page.uncheck('#telegram'); assert.equal(await page.isVisible('#firms'), false); await page.check('#telegram'); assert.equal(await page.isVisible('#firms'), true); await page.click('#hunt-form button[type=submit]');
  await until(() => document.querySelector('[data-firms]'), 'nút Năng lực nhà thầu', 8000); assert.match(await text('#hunt-list .row-item'), /kèm năng lực đơn vị trúng/); await shot('1-bo-san');
});
await step('Bấm Năng lực nhà thầu trên bộ săn: tự tìm trong 5 năm, ra sáu nhà thầu xếp theo điểm, ghi rõ là tạm tính; chưa bấm đọc thì không hỏi hồ sơ ai', async () => {
  await page.click('[data-firms]'); await page.waitForURL(/discover\.html/); await ranked('bảng nhà thầu'); assert.deepEqual([await page.inputValue('#words'), await page.inputValue('#days')], ['hồ chứa, đập, khoan phụt', '1825']); const list = await firms(); assert.equal(list.length, 6); assert.equal(list[0][0], TOP);
  assert.match(await text('#result-title'), /^\d trong 6 nhà thầu đủ giá trị hợp đồng tương tự cho gói [\d,]+ tỷ$/); assert.match(await text('#fm-read'), /tạm tính trên \d+ gói vừa tìm thấy/); const before = asked(); await page.waitForTimeout(1500); assert.equal(asked(), before, 'mới xem mà đã hỏi e-GP'); await shot('2-tam-tinh'); return await text('#result-title');
});
await step('Ghi mã số thuế công ty mình và cỡ gói, bấm Đọc đủ hồ sơ: hỏi e-GP theo mã số thuế, biết tên mọi nhà thầu, có gói dẫn chứng; điểm khớp với cách chấm; danh sách gói vẫn nguyên', async () => {
  await page.fill('#fm-tax', MINE); await page.press('#fm-tax', 'Enter'); await until(() => document.querySelector('#firms [data-own=true]'), 'công ty mình', 8000); assert.equal((await send('GET_STATE')).settings.capability.taxCode, MINE); await page.fill('#fm-target', '15'); await until(() => /cho gói 15 tỷ$/.test(document.getElementById('result-title').textContent), 'chấm theo 15 tỷ', 5000);
  const before = asked(), t = Date.now(); await page.click('[data-read]'); await until(() => document.querySelector('.fm-read[data-state=busy] [role=progressbar]'), 'tiến trình', 8000); await until(() => document.querySelector('.fm-read[data-state=done]'), 'đọc xong', 60000); const took = Date.now() - t, calls = asked() - before;
  const list = await firms(); assert.deepEqual(list[0], [TOP, '98', 'Mạnh']); assert.equal(list.some(([name]) => /mã số thuế/.test(name)), false, 'còn nhà thầu chưa biết tên'); assert.equal(await text('#result-title'), '2 trong 5 nhà thầu khác đủ giá trị hợp đồng tương tự cho gói 15 tỷ'); assert.match(await text('#fm-own'), /^Công ty mình đứng thứ 2 trong 6 nhà thầu, 74 điểm\..*Đi liên danh thì gói tự làm/);
  await page.click('#firms .fm-card:first-child .fm-fold:first-child > summary'); const links = await page.$$eval('#firms .fm-card:first-child .fm-proofs a', (list1) => list1.map((a) => a.href)); assert.equal(links.length, 8); assert.ok(links.every((href) => /^https:\/\/muasamcong\.(mof|mpi)\.gov\.vn\//.test(href))); await shot('3-da-doc');
  await mode('goi'); assert.match(await text('#result-title'), /^\d+ gói thầu: \d+ chưa mở, \d+ đã mở/); await mode('nha'); assert.equal((await firms()).length, 6); return `${calls} câu hỏi, ${(took / 1000).toFixed(1)}s`;
});
await step('Lọc đủ / cần xem / chưa thấy đủ, lọc theo hạng mục, ngang cỡ mình, xếp lại, gõ tên: đổi ngay, không hỏi e-GP; so ba nhà thầu cạnh nhau', async () => {
  const before = asked(); for (const [state, others] of [['du', 2], ['xem', 2], ['thieu', 1]]) { await page.click(`#fm-tiles [data-fit-state="${state}"]`); assert.equal((await firms()).length, others + 1, `${state}: cộng thêm công ty mình để so`); } await page.click('#fm-tiles [data-fit-state=""]');
  await page.click('#fm-trades [data-trade="khoan phụt"]'); assert.deepEqual((await names()).sort(), [TOP, 'Công ty TNHH Khoan phụt Sao Biển', 'Công ty TNHH Xây lắp An Bình'].sort()); await page.click('#fm-trades [data-trade="khoan phụt"]'); await page.click('#fm-trades [data-like]'); assert.ok((await names()).length < 6); await page.click('#active [data-drop="fm-like"]');
  await page.selectOption('#fm-sort', 'best'); assert.equal((await names())[0], TOP); await page.selectOption('#fm-sort', 'score'); await page.fill('#quick', 'ben do'); await page.waitForTimeout(400); assert.ok((await names()).includes('Công ty TNHH Cơ giới Bến Đò')); await page.fill('#quick', ''); await page.waitForTimeout(400);
  for (const n of [1, 3]) await page.click(`#firms .fm-card:nth-child(${n}) [data-firm-act="pick"]`); await page.click('#fm-tray [data-vs-own]'); assert.equal(await page.$$eval('.fm-vs thead th', (list) => list.length), 4); assert.ok(await page.$$eval('.fm-vs .fm-best', (list) => list.length) > 4); assert.deepEqual(await page.$$eval('.fm-vs .fm-best', (list) => [...new Set(list.map((el) => getComputedStyle(el).backgroundColor))].map((color) => /, 0\)$|transparent/.test(color))), [false], 'mọi ô hơn đều được tô, kể cả ở dòng chẵn'); await shot('4-so-sanh'); await page.click('[data-vs-close]'); assert.equal(asked(), before);
});

console.log('■ Đi từ gói thầu');
await step('Gói đang mời có nút Ai đủ sức: chấm theo đúng giá và đúng hạng mục của gói đó, dùng ngay kết quả đang có', async () => {
  await mode('goi'); const before = asked(), open1 = page.locator('.pk-card', { hasText: 'Đang mời thầu' }).first(), name = await open1.locator('h3').innerText(), price = await open1.locator('.dc-money b').innerText(); await open1.locator('[data-act="able"]').click(); await page.waitForTimeout(400);
  assert.match(await text('#result-title'), new RegExp(`cho gói ${price}$`)); assert.ok((await page.$eval('#fm-pack', (el) => el.selectedOptions[0].textContent)).startsWith(name.slice(0, 50))); assert.equal(await page.isDisabled('#fm-target'), true); assert.match(await text('#fm-need'), new RegExp(`^Gói này giá ${price}\\. Nhà thầu cần một hợp đồng “hồ chứa” từ`)); assert.equal(asked(), before); await shot('5-ai-du-suc'); return `${name}, ${price}`;
});
await step('Tìm theo tên riêng thì chỉ thấy gói của chính công trình đó: Ai đủ sức tự hỏi thêm các gói cùng loại, xong vẫn quay lại được kết quả cũ', async () => {
  await mode('goi'); await page.fill('#words', 'hồ chứa Tân Hòa'); await page.selectOption('#days', '365'); await page.click('#go'); await until(() => !document.getElementById('run').hidden, 'đang tìm', 8000); const mine = await packsDone(); await page.locator('.pk-card', { hasText: 'Tân Hòa' }).first().locator('[data-act="able"]').click();
  await until(() => !document.getElementById('run').hidden, 'tìm gói cùng loại', 8000); await ranked('bảng nhà thầu'); assert.match(await text('#back-text'), /^Đang xem ai đủ sức làm gói “.*Tân Hòa.*Kết quả tìm “hồ chứa Tân Hòa” vẫn còn\.$/); assert.match(await text('#result-title'), /cho gói 38,4 tỷ$/); assert.ok((await firms()).length >= 4); await shot('6-goi-cung-loai');
  await page.click('#back-go'); await page.waitForTimeout(400); assert.equal(await text('#result-title'), mine);
});
await step('Gói đã có kết quả: Năng lực đơn vị trúng chỉ hiện đúng đơn vị đó và công ty mình; mở Hồ sơ 360° là tra đúng mã số thuế, quay lại thì về đúng chỗ đang xem', async () => {
  await page.fill('#words', 'hồ chứa, đập, khoan phụt'); await page.selectOption('#days', '1825'); await page.click('#go'); await until(() => !document.getElementById('run').hidden, 'đang tìm', 8000); await packsDone(); await page.fill('#quick', 'sao bien'); await page.waitForTimeout(400); await page.locator('.pk-card [data-act="firm"]').first().click(); await page.waitForTimeout(400);
  assert.deepEqual((await names()).sort(), ['Công ty TNHH Khoan phụt Sao Biển', 'Công ty TNHH Xây lắp An Bình']); assert.match(await text('#active'), /Đơn vị trúng “/); const seen = [await names(), await text('#active'), await text('#result-title')]; await page.click('#firms .fm-card:not([data-own]) .pk-open a'); await page.waitForURL(/profile\.html/); await until(() => document.getElementById('p-mst')?.textContent === '9900000301', 'hồ sơ 360', 60000); assert.equal(new URL(page.url()).search, ''); assert.match(await text('#p-name'), /Khoan phụt Sao Biển/);
  await page.goBack(); await ranked('quay lại bảng nhà thầu'); assert.deepEqual([await names(), await text('#active'), await text('#result-title')], seen, 'quay lại phải đúng chỗ vừa xem');
});

console.log('■ Gửi đi');
await step('Mở lại trang: đúng cách xem, hồ sơ đã đọc còn đó, không hỏi e-GP; tệp Excel có ba trang', async () => {
  await open('discover.html?xem=nha-thau'); await ranked('mở lại'); const before = asked(); await page.waitForTimeout(1200); assert.equal(asked(), before); assert.match(await text('#fm-read'), /Đã đọc hồ sơ trúng thầu của cả 6 nhà thầu/);
  await page.fill('#fm-target', '15'); await page.waitForTimeout(500); const files = async () => page.evaluate(async () => (await chrome.downloads.search({ orderBy: ['-startTime'], limit: 10 })).filter((one) => one.state === 'complete' && /spreadsheetml/.test(one.mime)).map((one) => one.filename)), had = (await files()).length; await page.click('#excel'); let list = []; for (let i = 0; i < 80 && (list = await files()).length === had; i++) await page.waitForTimeout(200); assert.equal(list.length, had + 1, 'chưa tải được tệp Excel');
  const book = bookText(list[0]); for (const word of ['Năng lực nhà thầu', 'Gói dẫn chứng', 'Cách chấm', TOP, 'Đủ về giá trị', 'cấp công trình', 'Khoan phụt chống thấm thân đập hồ Liên Khang', 'không phải xác suất trúng thầu', 'Trần điểm']) assert.ok(book.toLowerCase().includes(word.toLowerCase()), `Excel thiếu “${word}”`);
});
await step('Gửi Telegram: bảng năng lực đúng như đang hiện, kèm tệp Excel', async () => {
  await mock('telegram/setup', { token: TOKEN, chats: [ME] }); await send('UPDATE_SETTINGS', { telegramEnabled: true, telegramBotToken: TOKEN, telegramChatId: String(ME) }); const from = await count(), files = (await phone()).files.length; await page.click('#fm-tiles [data-fit-state="du"]'); await page.click('#tele'); await until(() => !document.getElementById('told').hidden && !document.getElementById('tele').disabled, 'câu trả lời dưới nút', 45000); assert.match(await text('#told p'), /^Đã gửi bảng năng lực 3 nhà thầu vào Telegram, kèm tệp Excel\.$/);
  const one = await arrives(from, /^📊/, 'bảng năng lực'); assert.match(one.text, /Chấm theo gói 15 tỷ: cần một hợp đồng cùng hạng mục từ 7,5 tỷ \(50%\) trong 5 năm\./); assert.match(one.text, /1\. Công ty Cổ phần Thủy lợi Miền Cao\nMạnh, 98 điểm\./); assert.match(one.text, /không phải xác suất trúng thầu/); assert.equal((await phone()).files.length, files + 1); await shot('7-gui');
});
await step('Bộ săn thấy đơn vị vừa trúng: báo kết quả trước, rồi tự đọc hồ sơ và nhắn thêm năng lực của họ', async () => {
  const run = async () => { await open('hunts.html'); const id = await page.getAttribute('#hunt-list [data-run]', 'data-run'), was = (await send('GET_STATE')).hunts[0].lastRunAt || ''; await page.click('#hunt-list [data-run]'); await until(async ([key, before]) => { const hunt = (await chrome.runtime.sendMessage({ type: 'GET_STATE' })).hunts.find((one) => one.id === key); return hunt.lastRunAt !== before && !['RUNNING', 'QUEUED', 'STARTING'].includes(hunt.lastStatus); }, 'bộ săn chạy xong', 60000, [id, was]); };
  await run(); await mock('goiy/mien-cao-trung'); const from = await count(); await run(); await arrives(from, /VỪA CÓ KẾT QUẢ \(1\)[\s\S]*Tân Hòa/, 'vừa có kết quả'); const more = await arrives(from, /^📊 Năng lực đơn vị vừa trúng/, 'năng lực đơn vị trúng'); assert.match(more.text, /Tân Hòa, trúng 37,2 tỷ\nCông ty Cổ phần Thủy lợi Miền Cao\n/); assert.match(more.text, /\d+ gói cùng hạng mục: hồ chứa \d+, đập \d+, khoan phụt \d+/);
});
await step('Nhắn cho bot “nhà thầu nào làm khoan phụt ở Lâm Đồng”: trả lời bằng bảng năng lực, có tệp Excel; kết quả đang xem trên máy còn nguyên', async () => {
  await open('discover.html'); await until(() => document.getElementById('result-title').textContent, 'kết quả cũ'); const mine = await text('#result-title'); await send('UPDATE_SETTINGS', { telegramListen: true }); const from = await count(); await mock('telegram/say', { text: 'nhà thầu nào làm khoan phụt ở Lâm Đồng', chat: ME }); const answer = await arrives(from, /^📊 Năng lực nhà thầu: “khoan phụt” ở Lâm Đồng/, 'câu trả lời của bot'); assert.match(answer.text, /Khoan phụt Sao Biển/);
  const files = (await phone()).files.length; await mock('telegram/press', { id: answer.id, label: 'Excel' }); for (let i = 0; i < 80 && (await phone()).files.length === files; i++) await page.waitForTimeout(200); assert.equal((await phone()).files.length, files + 1); await send('UPDATE_SETTINGS', { telegramListen: false }); assert.equal(await text('#result-title'), mine);
});
await step('Bốn cỡ cửa sổ không tràn ngang, kể cả khi mở mọi khung; không lỗi console', async () => {
  await mode('nha'); await page.evaluate(() => { for (const d of document.querySelectorAll('#result details')) d.open = true; }); for (const [width, height] of [[1920, 1080], [1366, 768], [1024, 768], [720, 900]]) { await page.setViewportSize({ width, height }); await page.waitForTimeout(350); const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth); assert.ok(over <= 1, `${width}×${height}: tràn ${over} px`); await shot(`8-${width}`); }
  assert.deepEqual(errors, []);
});

console.log(`\nNăng lực nhà thầu: ĐẠT ${passed}/${passed + failures.length}`); await ctx.close(); process.exit(failures.length ? 1 : 0);
