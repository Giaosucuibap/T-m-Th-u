/* ============================================================================
 *  KỊCH BẢN: TÌM RỒI GỬI TELEGRAM (4.29.0) — Chromium + tiện ích thật, e-GP và Telegram GIẢ LẬP, không bao giờ nhắn ra ngoài
 *
 *  Yêu cầu của người dùng ngày 26/12/2026: "Mình muốn bạn tìm rồi gửi telegram cho mình, hãy phát triển chức năng đó thật tốt nhé".
 *  Bấm chuột trên giao diện thật, đọc đúng tin mà Telegram nhận:
 *    NỐI       token sai thì nói ngay; mạng chặn Telegram thì nói là mạng chặn; ba bước là xong, không phải chép Chat ID, không phải bấm Lưu;
 *    GỬI       kết quả đang hiện, đúng bộ lọc; nhiều gói thì kèm Excel; mất đường thì giữ lại, có đường gửi đúng một lần;
 *    TỰ TÌM    đặt lịch ngay trên kết quả; chưa có gì mới thì im; có gói mời thầu, gia hạn, có kết quả thì nhắn đúng những gói đó, không nhắc lại;
 *    NHẮN BOT  hỏi "hồ chứa Lâm Đồng" là trả lời, có nút theo dõi, xem tiếp, tệp Excel; người lạ không lấy được gì; kết quả đang xem trên máy còn nguyên;
 *              người dùng bấm tìm thì câu hỏi của bot nhường rồi làm tiếp.
 *
 *  MOCK_CHAOS=autoload,goiy,history=1 node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443)
 *  xvfb-run -a node tools/test/telegram.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]
 * ========================================================================== */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const EXT = path.resolve(process.argv[2] || ''), SHOTS = process.argv[3] || '', PORT = process.env.MOCK_PORT || 9443;
if (!process.argv[2]) { console.error('Thiếu thư mục tiện ích.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const TOKEN = '7123456789:AAHtoken-cua-kich-ban-khong-that', ME = 555666777, STRANGER = 888999000;

const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-telegram-'));
const ctx = await chromium.launchPersistentContext(UD, { headless: false, viewport: { width: 1366, height: 860 },
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    '--proxy-server=direct://', '--proxy-bypass-list=*', '--ignore-certificate-errors',
    `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}, MAP api.telegram.org 127.0.0.1:${PORT}`] });
const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const ID = new URL(sw.url()).host, page = await ctx.newPage(), errors = [];
page.on('pageerror', (error) => errors.push(error.message));
// Chrome tự ghi "Failed to load resource" khi mạng bị cắt hoặc Telegram trả 401: đó là điều kịch bản cố ý gây ra, không phải lỗi của trang.
page.on('console', (message) => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });

async function until(fn, what, timeout = 30000, arg) {
  for (const t = Date.now(); ;) {
    const value = await page.evaluate(fn, arg).catch(() => null);
    if (value) return value;
    if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ: ${what}`);
    await page.waitForTimeout(120);
  }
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

/* ---- đóng vai người dùng Telegram và e-GP của ngày hôm sau ---- */
const mock = (what, data = {}) => page.evaluate(async ([url, body]) => (await fetch(url, { method: 'POST', body: JSON.stringify(body) })).json(), [`https://muasamcong.mof.gov.vn/__mock/${what}`, data]);
const phone = async () => mock('telegram/state');
/** Chờ có tin mới sau `from` tin, đúng dạng. Bot sửa hoặc xoá câu "đang tìm" nên chỉ đọc những tin còn hiện. */
async function arrives(from, match, what, timeout = 40000) {
  for (const t = Date.now(); ;) {
    const got = await phone(), found = got.sent.slice(from).find((one) => match.test(one.text));
    if (found) return found;
    if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ tin ${what}. Đã nhận: ${JSON.stringify(got.sent.slice(from).map((one) => one.text.slice(0, 160)))}`);
    await page.waitForTimeout(200);
  }
}
const count = async () => (await phone()).sent.length;
const search = async (words, { province = 'Tỉnh Lâm Đồng' } = {}) => {
  await page.fill('#words', words); await page.fill('#province', province); await page.keyboard.press('Escape'); await page.click('#go');
  await until(() => !document.getElementById('run').hidden, 'bắt đầu tìm', 8000); return finished();
};
const finished = () => until(() => { const title = document.getElementById('result-title').textContent; return document.getElementById('run').hidden && !document.getElementById('go').disabled && /^(\d+ dự án|\d+ gói (thầu:|khớp)|Không thấy)/.test(title) ? title : ''; }, 'lượt tìm xong', 60000);
const told = async () => { await until(() => !document.getElementById('told').hidden && !document.getElementById('tele').disabled, 'câu trả lời dưới nút', 45000); return text('#told p'); };
/** Bấm "Chạy ngay" ở trang Bộ săn rồi chờ lượt đó xong. */
async function runHunt(name) {
  await open('hunts.html'); const row = page.locator('#hunt-list .row-item', { hasText: name }); await row.waitFor({ timeout: 8000 });
  const id = await row.locator('[data-run]').getAttribute('data-run'), was = (await send('GET_STATE')).hunts.find((one) => one.id === id)?.lastRunAt || '';
  await row.locator('[data-run]').click();
  await until(async ([key, before]) => { const state = await chrome.runtime.sendMessage({ type: 'GET_STATE' }), hunt = state.hunts.find((one) => one.id === key); return hunt && hunt.lastRunAt !== before && !['RUNNING', 'QUEUED', 'STARTING'].includes(hunt.lastStatus); }, `bộ săn “${name}” chạy xong`, 60000, [id, was]);
  return (await send('GET_STATE')).hunts.find((one) => one.id === id);
}

for (let i = 0; i < 40 && !ctx.pages().some((tab) => /onboarding\.html/.test(tab.url())); i++) await page.waitForTimeout(250);
for (const tab of ctx.pages()) if (tab !== page && /onboarding\.html/.test(tab.url())) await tab.close();
await page.bringToFront();

console.log('■ Nối Telegram');
await step('Chưa có bot vẫn thử được đường truyền, câu trả lời hiện ngay dưới nút: thông · mạng chặn · tường lửa', async () => {
  await open('options.html'); await mock('telegram/setup', { token: TOKEN, chats: [] }); const check = async (match, what) => { await page.click('#tg-check'); await until((one) => new RegExp(one).test(document.getElementById('tgMsg').textContent), what, 30000, match); };
  await check('^Thông\\. Telegram trả lời sau .* giây\\. Làm ba bước bên dưới để nối\\.', 'đường thông'); assert.equal(await page.evaluate(() => document.getElementById('tg-tools').nextElementSibling.id), 'tgMsg'); await shot('0-thu-duong');
  await mock('telegram/mode', { mode: 'blocked' }); await check('không tới được Telegram', 'mạng chặn'); await mock('telegram/mode', { mode: 'portal' }); await check('không phải của Telegram', 'tường lửa'); await mock('telegram/mode', { mode: '' });
  await page.fill('#telegramBotToken', '111111:SAI'); await check('^Máy này tới được Telegram\\. Bot Token sai', 'tới được nhưng token sai'); await page.fill('#telegramBotToken', '');
});
await step('Token sai: nói đúng chỗ sai, không bật gì; mạng chặn Telegram: nói là mạng chặn, không đổ cho token', async () => {
  await open('options.html'); await mock('telegram/setup', { token: TOKEN, chats: [] });
  assert.equal(await text('#tg-state'), 'Chưa nối'); assert.equal(await page.isVisible('#tg-again'), false, 'chưa nối thì chưa có nút Nối lại');
  await page.fill('#telegramBotToken', '111111:SAI'); await page.press('#telegramBotToken', 'Enter'); await until(() => /Bot Token sai/.test(document.getElementById('tgMsg').textContent), 'báo token sai', 15000);
  await mock('telegram/mode', { mode: 'blocked' }); await page.fill('#telegramBotToken', TOKEN); await page.click('#tg-connect');
  await until(() => /không tới được Telegram/.test(document.getElementById('tgMsg').textContent), 'báo mạng chặn', 30000); assert.match(await text('#tgMsg'), /Nhà mạng trong nước chặn Telegram.*đổi sang mạng khác/);
  assert.equal((await send('TELEGRAM_STATUS')).configured, false); await mock('telegram/mode', { mode: '' });
});
await step('Tường lửa công ty trả một trang web thay cho Telegram: không được coi là đã nối hay đã gửi', async () => {
  await mock('telegram/mode', { mode: 'portal' }); await page.click('#tg-connect'); await until(() => /không phải của Telegram/.test(document.getElementById('tgMsg').textContent), 'báo có thứ chặn giữa đường', 20000); assert.equal((await send('TELEGRAM_STATUS')).configured, false); await mock('telegram/mode', { mode: '' });
});
const wake = async () => { await page.click('#tg-connect'); await until(() => /@ThauGiaBot/.test(document.getElementById('tgMsg').textContent), 'nhận ra bot', 15000); assert.equal(await page.isVisible('#tg-open'), true); const [, code] = (await page.getAttribute('#tg-open', 'href')).match(/^tg:\/\/resolve\?domain=ThauGiaBot&start=(cb[0-9a-f]{12})$/); return code; };
let code = '';
await step('Người lạ bấm START trước: chỉ hiện thành một lựa chọn, không tự nối, không gửi gì cho họ, và phần mềm vẫn chờ đúng người', async () => {
  code = await wake(); await mock('telegram/say', { text: '/start', chat: STRANGER }); await until(() => /Đúng là bạn thì bấm vào tên để nhận tin ở đó/.test(document.getElementById('tgMsg').textContent), 'hiện tên để chọn', 15000); await shot('0-hoi-lai');
  assert.equal((await phone()).sent.length, 0); assert.equal((await send('TELEGRAM_STATUS')).configured, false); assert.equal(await text('#tg-connect'), 'Thôi chờ'); assert.equal(await page.locator('#tgMsg [data-chat]').count(), 1);
});
await step('Ba bước: dán token → nhận ra bot → bấm START từ nút của phần mềm là tự nhận đúng chat, gửi một tin, bật luôn; mở lại trang vẫn còn nối', async () => {
  await mock('telegram/say', { text: `/start ${code}`, chat: ME }); await until(() => /^Xong\. Đã gửi một tin vào chat “Người dùng thử”/.test(document.getElementById('tgMsg').textContent), 'nối xong', 20000);
  assert.equal(await page.isVisible('#tg-steps'), false); assert.equal(await page.isVisible('#tg-again'), true); assert.equal(await page.inputValue('#telegramChatId'), String(ME));
  const got = (await phone()).sent; assert.equal(got.length, 1, 'đúng một tin thử'); assert.equal(got[0].chat, String(ME));
  // Tự tìm bot rồi nhắn (không có mã): bấm vào tên là nối.
  await page.click('#tg-again'); await wake(); await until(() => document.querySelectorAll('#tgMsg [data-chat]').length === 2, 'hai người để chọn', 15000); await page.locator('#tgMsg [data-chat]', { hasText: 'Người dùng thử' }).click(); await until(() => /^Xong\./.test(document.getElementById('tgMsg').textContent), 'nối bằng cách chọn tên', 15000); assert.equal((await phone()).sent.at(-1).chat, String(ME)); assert.equal(await text('#tg-connect'), 'Nối Telegram');
  await open('options.html'); assert.match(await text('#tg-state'), /^Đang bật/); assert.equal(await page.isChecked('#telegramEnabled'), true); assert.equal(await page.isChecked('#telegramListen'), false, 'nhận câu hỏi mặc định tắt'); await shot('1-noi-xong');
});

await step('Nối thêm máy khác: bot gửi dòng mã vào chat riêng; dán dòng đó ở máy chưa nối, bấm Nối là xong, không phải START lần nữa', async () => {
  await open('options.html'); const from = await count(); await page.click('#tg-more'); await until(() => /Bot vừa gửi cho bạn một tin có dòng mã/.test(document.getElementById('tgMsg').textContent), 'báo đã gửi dòng mã', 15000); await shot('1a-noi-them-may');
  const line = (await phone()).sent.slice(from).at(-1).text.match(/\n(\S+#\d+)\n/)[1]; assert.equal(line, `${TOKEN}#${ME}`); await send('UPDATE_SETTINGS', { telegramBotToken: '', telegramChatId: '', telegramEnabled: false }); await open('options.html'); assert.equal(await text('#tg-state'), 'Chưa nối'); assert.equal(await page.isVisible('#tg-more'), false);
  await page.fill('#telegramBotToken', line); await page.click('#tg-connect'); await until(() => /^Xong\./.test(document.getElementById('tgMsg').textContent), 'nối bằng dòng mã', 15000); assert.deepEqual([await page.inputValue('#telegramBotToken'), await page.inputValue('#telegramChatId')], [TOKEN, String(ME)]); assert.equal((await phone()).sent.length, from + 2); assert.equal((await send('TELEGRAM_STATUS')).enabled, true);
});
await step('Thêm bot vào nhóm của phòng: bấm Dò Chat ID, chọn tên nhóm là số tự điền vào ô nhóm, bấm Lưu ngay tại đó', async () => {
  const GROUP = -1001234567890; await mock('telegram/say', { text: 'chào cả phòng', chat: GROUP }); await open('options.html'); await page.click('#telegramHelp > summary'); await page.click('#telegramDetect'); await page.locator('#tgMsg .pick', { hasText: 'Nhóm' }).click();
  assert.deepEqual([await page.inputValue('#telegramGroupChatId'), await page.inputValue('#telegramChatId')], [String(GROUP), String(ME)]); await page.locator('#tgMsg button[type=submit]').click(); await until(() => /^Đã lưu$/.test(document.querySelector('#tgMsg button[type=submit]')?.textContent || ''), 'nút lưu trả lời tại chỗ', 5000);
  assert.equal((await send('GET_PRIVATE_SETTINGS')).settings.telegramGroupChatId, String(GROUP)); await send('UPDATE_SETTINGS', { telegramGroupChatId: '' });
});

console.log('■ Gửi kết quả tìm');
await step('Tìm “hồ chứa” ở Lâm Đồng rồi bấm Gửi Telegram: đủ 13 gói đang hiện, có tình trạng, hạn nộp, giá, chủ đầu tư, tên gói bấm mở được e-GP', async () => {
  await open('discover.html'); assert.equal(await search('hồ chứa'), '13 gói thầu: 6 chưa mở, 7 đã mở');
  const from = await count(); await page.click('#tele'); assert.equal(await told(), 'Đã gửi 13 gói vào Telegram.'); await shot('2-gui');
  const got = (await phone()).sent.slice(from); assert.equal(got.length, 1); const [one] = got;
  assert.match(one.text, /^🔎 “hồ chứa” \(cả “hồ”\) ở Lâm Đồng\n13 gói: 6 chưa mở, 7 đã mở\nLấy từ e-GP lúc \d\d:\d\d ngày \d\d\/\d\d\n\nCHƯA MỞ THẦU \(6\)\n1\. /);
  assert.match(one.text, /Sửa chữa, nâng cấp hồ chứa nước Tân Hòa\nGói thầu số 04: Thi công xây dựng\nĐang mời thầu, nộp trước 09:00 ngày \d\d\/\d\d\/\d{4} \(còn \d ngày.*\)\nGiá gói 38,4 tỷ · Xã Đức Trọng, Lâm Đồng\nBan Quản lý dự án thủy lợi An Bình\nIB2600810001 {2}PL2600110001/);
  assert.match(one.text, /ĐÃ MỞ THẦU \(7\)\n7\. /); assert.match(one.text, /Công ty TNHH Xây lắp An Bình trúng 31,74 tỷ \(giảm 4,1%\)/); assert.match(one.html, /<a href="https:\/\/muasamcong\.mof\.gov\.vn\/[^"]+notifyNo=IB2600810001[^"]*">Sửa chữa, nâng cấp hồ chứa nước Tân Hòa<\/a>/, 'tên gói bấm được, mở đúng gói trên e-GP');
  return `${one.text.length} chữ trong một tin`;
});
await step('Đang lọc gì thì gửi đúng thế: chỉ nhóm Chưa mở, rồi chế độ Dự án; sai tỉnh không có gói nào thì không gửi', async () => {
  let from = await count(); await page.click('#sides [data-side="chua"][data-stage=""]'); await page.waitForTimeout(200); await page.click('#tele'); assert.equal(await told(), 'Đã gửi 6 gói vào Telegram.');
  let one = await arrives(from, /6 gói/, 'chỉ gói chưa mở'); assert.doesNotMatch(one.text, /ĐÃ MỞ THẦU/); assert.match(one.text, /Đang lọc: Chưa mở/);
  from = await count(); await page.click('#mode [data-mode="duan"]'); await page.waitForTimeout(200); await page.click('#tele'); await told(); one = await arrives(from, /hồ chứa/, 'chế độ dự án'); await page.click('#mode [data-mode="goi"]');
});
await step('Nhiều gói (tìm “thi công”): tin nêu mỗi nhóm 10 gói đầu, kèm tệp Excel có đủ', async () => {
  await search('thi công'); const from = await count(), files = (await phone()).files.length; await page.click('#tele'); const said = await told(); assert.match(said, /^Đã gửi \d+ gói vào Telegram, kèm tệp Excel\.$/);
  const got = await phone(), [file] = got.files.slice(files), all = Number(said.match(/\d+/)[0]); assert.equal(got.files.length, files + 1); assert.match(file.name, /\.xlsx$/); assert.equal(file.head, '504b0304', 'tệp Excel thật (nén zip)'); assert.ok(file.size > 4000);
  const words = got.sent.slice(from).map((one) => one.text).join('\n'); assert.ok(all > 20, `chỉ ${all} gói`); assert.match(words, /Đủ danh sách nằm trong tệp Excel gửi kèm/); assert.ok(got.sent.slice(from).every((one) => one.text.length <= 4096));
  return `${all} gói, ${got.sent.length - from} tin, tệp ${Math.round(file.size / 1024)} KB`;
});
await step('Mất đường tới Telegram: nói rõ, giữ tin lại; có đường, bấm Gửi lại ở Cấu hình thì tin tới đúng một lần', async () => {
  await search('hồ chứa'); await mock('telegram/mode', { mode: 'blocked' }); const from = await count(); await page.click('#tele'); assert.match(await told(), /không tới được Telegram.*Tin được giữ lại và tự gửi khi có đường/); assert.equal(await page.isVisible('#told a[href="options.html#telegram"]'), true); assert.equal(await page.isVisible('#told [data-other]'), true);
  await open('options.html'); await until(() => /Còn 1 tin chưa gửi được/.test(document.getElementById('tg-outbox').textContent), 'thấy tin đang chờ', 8000); await shot('3-tin-cho');
  await mock('telegram/mode', { mode: '' }); await page.click('#tg-flush'); await until(() => /Đã gửi 1 tin/.test(document.getElementById('tgMsg').textContent), 'gửi lại', 20000);
  const got = (await phone()).sent.slice(from); assert.equal(got.length, 1); assert.match(got[0].text, /13 gói/); assert.equal((await send('TELEGRAM_STATUS')).outbox.waiting, 0); assert.equal(await page.isVisible('#tg-outbox'), false);
});

console.log('■ Tự tìm mỗi ngày');
await step('Đặt lịch ngay trên kết quả: hai giờ mỗi ngày; trang Bộ săn có, sửa được; chạy ngay khi e-GP chưa có gì mới thì không nhắn', async () => {
  await open('discover.html'); await finished(); await page.click('#hunt'); assert.match(await text('#daily-title'), /^Tự tìm “hồ chứa” ở Lâm Đồng mỗi ngày$/); await page.fill('#daily-1', '06:15'); await page.fill('#daily-2', '13:30'); await shot('4-dat-lich'); await page.click('#daily-save');
  assert.match(await told(), /mỗi ngày lúc 06:15, 13:30 tự tìm “hồ chứa” ở Lâm Đồng\. Có gì mới là nhắn Telegram/);
  const from = await count(), hunt = await runHunt('hồ chứa'); assert.equal(hunt.kind, 'words'); assert.deepEqual(hunt.times, ['06:15', '13:30']); assert.equal(hunt.lastStatus, 'SUCCESS'); assert.equal(await count(), from, 'chưa có gì mới mà vẫn nhắn');
  await page.locator('#hunt-list .row-item', { hasText: 'hồ chứa' }).locator('[data-edit]').click(); assert.equal(await page.inputValue('#kind'), 'words'); assert.equal(await page.inputValue('#words'), 'hồ chứa'); assert.equal(await page.isVisible('#delta'), false, 'ô Quét nhanh chỉ dành cho bộ săn thông báo mời thầu'); assert.equal(await page.isVisible('#investor'), false); await shot('5-bo-san');
});
await step('Hôm sau có gói vừa mời thầu và gói được gia hạn: nhắn đúng hai gói đó; chạy thêm lượt nữa thì không nhắc lại', async () => {
  await mock('goiy/moi-thau'); await mock('goiy/gia-han'); const from = await count(), hunt = await runHunt('hồ chứa'); assert.equal(hunt.lastStatus, 'SUCCESS');
  const one = await arrives(from, /Lộc Thắng/, 'gói vừa mời thầu'); assert.match(one.text, /^🔔 hồ chứa · Lâm Đồng: 2 tin mới\n/); assert.match(one.text, /MỚI MỜI THẦU \(1\)\n1\. 🟢 Sửa chữa hồ chứa nước Lộc Thắng/); assert.match(one.text, /ĐỔI HẠN NỘP \(1\)\n2\. 🟢 Sửa chữa, nâng cấp hồ chứa nước Tân Hòa/); console.log(one.text.replace(/^/gm, '       | ')); assert.doesNotMatch(one.text, /Tuyền Lâm|Phước Lợi|Tân Lệ/); const after = await count(); assert.equal(after, from + 1, 'chỉ một tin');
  await runHunt('hồ chứa'); await page.waitForTimeout(600); assert.equal(await count(), after, 'nhắc lại gói đã báo'); return one.text.split('\n')[0];
});
await step('Theo dõi gói Sông Lúa, bật tự kiểm tra mỗi ngày: có đơn vị trúng là nhắn, nêu ai trúng, giá bao nhiêu', async () => {
  await open('discover.html'); await search('sông lúa'); const card = page.locator('.pk-card', { hasText: 'Gói thầu số 08' }).first(); await card.locator('[data-act="follow"]').click(); await until(() => !document.getElementById('follow').hidden, 'mục Đang theo dõi', 8000);
  await page.evaluate(() => { document.getElementById('follow').open = true; }); await page.check('#follow [data-auto]'); await until(() => /Đã đặt: tự kiểm tra lúc 07:00/.test(document.getElementById('follow').textContent), 'đặt giờ tự kiểm tra', 8000);
  await mock('goiy/co-ket-qua'); const from = await count(), hunt = await runHunt('Các gói đang theo dõi'); assert.equal(hunt.kind, 'follow'); const one = await arrives(from, /Sông Lúa/, 'gói theo dõi có kết quả'); assert.match(one.text, /Công ty Cổ phần Thủy lợi Miền Cao/); assert.match(one.text, /59,8 tỷ/);
});

await step('Lọc tới mức không còn gói nào rồi bấm gửi: nói là danh sách trống, không bày nút kiểm tra đường truyền', async () => {
  await open('discover.html'); await finished(); await page.fill('#quick', 'không có gói nào tên như vầy'); await page.waitForTimeout(500); await page.click('#tele'); assert.match(await told(), /^Không có gói nào trong danh sách đang hiện\./); assert.equal(await page.locator('#told a, #told button').count(), 0); await page.fill('#quick', ''); await page.waitForTimeout(400);
});
await step('Mạng chặn kiểu im lặng: năm giây chưa xong là chỉ luôn cách chép dán, chép được đúng danh sách; khoảng 12 giây thì kết luận là mạng chặn', async () => {
  await open('discover.html'); await finished(); await mock('telegram/mode', { mode: 'silent' }); const t = Date.now(); await page.click('#tele'); await until(() => /Vẫn đang gửi.*Cần ngay thì bấm Chép danh sách/.test(document.getElementById('told').textContent), 'lời chỉ đường khác', 8000); const hint = Date.now() - t; await shot('5a-dang-gui-cham');
  await page.evaluate(() => { navigator.clipboard.writeText = async (text) => { window.__chep = text; }; }); await page.click('#told [data-other]'); await until(() => /Đã chép, dán vào Telegram hoặc Zalo/.test(document.getElementById('told').textContent), 'đã chép', 4000);
  const copied = await page.evaluate(() => window.__chep), total = (await text('#result-title')).match(/^(\d+) gói/)[1]; assert.match(copied, new RegExp(`^🔎 .*\\n${total} gói: `)); assert.ok(copied.length <= 3500); assert.doesNotMatch(copied, /<b>|<a /);
  await until(() => /không tới được Telegram.*Tin được giữ lại.*Chép danh sách/.test(document.getElementById('told').textContent), 'kết luận mạng chặn', 14000); const took = Date.now() - t; assert.ok(took < 16_000, `${took} ms`); await shot('5b-mang-chan'); await mock('telegram/mode', { mode: '' }); await send('CLEAR_TELEGRAM_OUTBOX');
  return `chỉ đường khác sau ${(hint / 1000).toFixed(1)} giây, kết luận sau ${(took / 1000).toFixed(1)} giây`;
});

console.log('■ Nhắn cho bot để tìm');
let answer = null;
await step('Bật “Nhận câu hỏi từ Telegram”: nhắn “hồ chứa Lâm Đồng” là có trả lời kèm nút; trang tìm đang mở vẫn giữ nguyên kết quả của người dùng', async () => {
  await open('options.html'); await page.check('#telegramListen'); const row = page.locator('.option-row', { has: page.locator('#telegramListen') }); assert.match(await row.innerText(), /Chưa lưu\. Lưu cấu hình/, 'gạt công tắc mà không nhắc lưu'); await shot('6a-chua-luu');
  await row.locator('button[type=submit]').click(); await until(() => /Đã lưu\./.test(document.getElementById('telegramListen').closest('.option-row').textContent), 'câu báo đã lưu ngay tại công tắc', 5000); await until(() => /Đang nhận câu hỏi/.test(document.getElementById('listen-state').textContent), 'máy bắt đầu nghe', 15000); await shot('6-nhan-cau-hoi');
  await open('discover.html'); const mine = await search('kè'); const from = await count(), t = Date.now(); await mock('telegram/say', { text: 'hồ chứa Lâm Đồng', chat: ME });
  answer = await arrives(from, /gói: \d+ chưa mở/, 'câu trả lời', 60000); const took = ((Date.now() - t) / 1000).toFixed(1); assert.match(answer.text, /“hồ chứa”.*Lâm Đồng/); assert.ok(answer.buttons.flat().length >= 3); assert.equal(answer.chat, String(ME));
  assert.equal(await text('#result-title'), mine, 'kết quả đang xem bị thay'); assert.equal(await page.inputValue('#words'), 'kè'); await open('discover.html'); assert.equal(await finished(), mine, 'mở lại trang thì mất kết quả của người dùng');
  return `trả lời sau ${took} giây, nút: ${answer.buttons.flat().map((one) => one.text).join(' · ')}`;
});
await step('Bấm nút dưới câu trả lời: theo dõi gói đầu, lấy tệp Excel', async () => {
  const label = (match) => answer.buttons.flat().find((one) => match.test(one.text))?.text; const before = await phone();
  const follow = label(/^🔔 1$/), excel = label(/excel/i); assert.ok(follow && excel, JSON.stringify(answer.buttons)); await mock('telegram/press', { id: answer.id, label: follow });
  for (let i = 0; i < 60 && (await phone()).answers.length === before.answers.length; i++) await page.waitForTimeout(200); assert.match((await phone()).answers.at(-1).text, /theo dõi/i);
  await mock('telegram/press', { id: answer.id, label: excel }); for (let i = 0; i < 100 && (await phone()).files.length === before.files.length; i++) await page.waitForTimeout(200); assert.equal((await phone()).files.length, before.files.length + 1, 'chưa nhận được tệp Excel');
});
await step('Người lạ tìm ra bot: không nhận được gói thầu nào', async () => {
  const from = await count(); await mock('telegram/say', { text: 'hồ chứa Lâm Đồng', chat: STRANGER }); await page.waitForTimeout(3000); const got = (await phone()).sent.slice(from).filter((one) => one.chat === String(STRANGER));
  assert.ok(got.every((one) => !/IB26|PL26|gói thầu:/i.test(one.text)), JSON.stringify(got.map((one) => one.text)));
});
await step('Bot đang tìm mà người dùng bấm tìm: người dùng được chạy ngay, câu hỏi của bot làm tiếp sau đó', async () => {
  const from = await count(); await mock('telegram/say', { text: 'cống Lâm Đồng', chat: ME }); await until(() => !document.getElementById('other').hidden || chrome.runtime.sendMessage({ type: 'GET_DISCOVER_STATE' }).then((state) => Boolean(state.other)), 'bot bắt đầu tìm', 20000);
  assert.match(await search('trạm bơm'), /./); const one = await arrives(from, /“cống”/, 'câu trả lời về cống', 60000); assert.match(one.text, /Cây Dầu|cống/i); assert.equal(await page.inputValue('#words'), 'trạm bơm');
});
await step('Không có lỗi nào trên các trang; tắt nhận câu hỏi thì máy thôi nghe', async () => {
  await open('options.html'); await page.uncheck('#telegramListen'); const last = page.locator('#telegram > .form-actions button[type=submit]'); await last.click(); await until(() => document.querySelector('#telegram > .form-actions button[type=submit]').textContent === 'Đã lưu' && !/Chưa lưu/.test(document.getElementById('telegram').textContent), 'nút vừa bấm tự trả lời', 5000); await page.waitForTimeout(800); const from = await count(); await mock('telegram/say', { text: 'kè Lâm Đồng', chat: ME }); await page.waitForTimeout(3500); assert.equal(await count(), from);
  assert.deepEqual(errors, []);
});

await ctx.close(); fs.rmSync(UD, { recursive: true, force: true });
console.log(failures.length ? `\nHỎNG ${failures.length}/${failures.length + passed}: ${failures.join(' | ')}` : `\nĐẠT cả ${passed} bước`);
process.exit(failures.length ? 1 : 0);
