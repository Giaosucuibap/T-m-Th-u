/* ============================================================================
 *  4.29.0 — GỬI TELEGRAM: tin đọc được, không mất, không trùng, hỏng thì nói đúng vì sao
 *
 *  Trước bản này gửi hỏng là mất tin, và mạng bị nhà mạng chặn thì phần mềm đứng chờ không hạn. Bài này khoá: cách soạn thẻ gói, cách chia tin theo chữ HIỆN RA,
 *  sổ chờ gửi lại, và việc phân biệt ba chuyện khác hẳn nhau: máy mất mạng, mạng chặn Telegram, trình duyệt không cho đọc câu trả lời.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import * as c from '../GiaoSuCuiBap/lib/telegram-cards.js';
import { createTelegramRuntime, chunkForTelegram, telegramTenderLine, OUTBOX_KEY, OUTBOX_KEEP_MS, RETRY_ALARM, BLOCKED_TEXT, BLOCKED_WHY, OFFLINE_TEXT, BLIND_TEXT } from '../GiaoSuCuiBap/lib/runtime-telegram.js';
import { createTelegram, renderHtml } from '../tools/test/mock-telegram.mjs';

const NOW = Date.parse('2026-12-26T01:00:00Z'), HOUR = 3_600_000, DAY = 24 * HOUR;          // 08:00 giờ Việt Nam
const LONG = `https://muasamcong.mpi.gov.vn/vi/web/guest/contractor-selection?${'p=1&'.repeat(160)}`;     // ~700 ký tự như đường dẫn thật
const pack = (n, more = {}) => ({ id: `TB:IB26000000${String(n).padStart(2, '0')}`, name: `Thi công kè suối ${n}`, project: '', stage: 'OPEN', side: 'chua', sure: true, price: 15.2e9, cut: null, closeDate: new Date(NOW + 4 * DAY + 6 * HOUR).toISOString(), location: 'Xã Đạ Tẻh - Tỉnh Lâm Đồng', investor: 'Ban Quản lý dự án thủy lợi An Bình', notifyNo: `IB26000000${String(n).padStart(2, '0')}`, planNo: 'PL2600000001', url: LONG, relevance: { tier: 5 }, ...more });

test('thẻ gói đang mời: tên bấm được, hạn nộp kèm số ngày còn lại, giá, nơi, chủ đầu tư, mã chép được', () => {
  const card = c.packCard(pack(1), { now: NOW, index: 1 }), text = renderHtml(card);
  assert.deepEqual(text.split('\n'), ['1. 🟢 Thi công kè suối 1', 'Đang mời thầu, nộp trước 14:00 ngày 30/12/2026 (còn 4 ngày 6 giờ)', 'Giá gói 15,2 tỷ · Xã Đạ Tẻh, Lâm Đồng', 'Ban Quản lý dự án thủy lợi An Bình', 'IB2600000001  PL2600000001']);
  assert.match(card, /<a href="https:\/\/muasamcong\.mof\.gov\.vn\/[^"]+">Thi công kè suối 1<\/a>/, 'đường dẫn đổi sang địa chỉ e-GP đang chạy');
  assert.match(renderHtml(c.packCard(pack(1, { closeDate: new Date(NOW + 30 * HOUR).toISOString() }), { now: NOW })), /\(⏰ còn 1 ngày 6 giờ\)/, 'sát hạn thì có dấu nhắc');
});
test('thẻ gói đã có kết quả, gói sắp mời, gói tên chung chung, gói chưa rõ giá, chưa rõ tỉnh', () => {
  const done = renderHtml(c.packCard(pack(2, { stage: 'DONE', side: 'da', winner: 'Công ty TNHH Xây lắp An Bình', winningPrice: 14.4e9, cut: 5.26, awardDate: '2026-12-20T00:00:00Z' }), { now: NOW }));
  assert.match(done, /🏆 .*\nĐã có kết quả 20\/12\/2026: Công ty TNHH Xây lắp An Bình trúng 14,4 tỷ \(giảm 5,3%\)\nGiá gói 15,2 tỷ · Xã Đạ Tẻh, Lâm Đồng/);
  const soon = renderHtml(c.packCard(pack(3, { stage: 'SOON', notifyNo: '', url: '', planSource: 'abc-1', price: null, decisionDate: '2026-12-01T00:00:00Z' }), { now: NOW }));
  assert.match(soon, /🟡/); assert.match(soon, /Chưa mời thầu, kế hoạch duyệt 01\/12\/2026\nChưa rõ giá gói/); assert.doesNotMatch(soon, /còn \d/);
  assert.match(c.packCard(pack(3, { stage: 'SOON', url: '', planSource: 'abc-1' }), { now: NOW }), /<a href="https:\/\/muasamcong\.mof\.gov\.vn\/[^"]*id=abc-1/, 'chưa có thông báo thì mở kế hoạch');
  assert.match(renderHtml(c.packCard(pack(4, { name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa hồ Lộc Thắng' }), { now: NOW })), /^🟢 Sửa chữa hồ Lộc Thắng\nGói thầu số 04: Thi công xây dựng\n/, 'đưa tên công trình lên trước');
  assert.match(renderHtml(c.packCard(pack(5, { unknownPlace: true }), { now: NOW })), /chưa rõ tỉnh/);
  assert.equal(c.placeShort('Xã A - Tỉnh Lâm Đồng; Xã B - Tỉnh Lâm Đồng; Phường C - Thành phố Đồng Nai'), 'Xã A, Lâm Đồng và 2 nơi nữa');
});
test('ký tự lạ trong tên gói không làm hỏng tin; đường dẫn ngoài e-GP không lọt vào tin', () => {
  const card = c.packCard(pack(1, { name: 'Kênh <N1> & "mương" </a><script>', investor: 'Ban <b>X</b>', url: 'https://evil.example/x' }), { now: NOW });
  assert.match(renderHtml(card), /Kênh <N1> & "mương" <\/a><script>/); assert.doesNotMatch(card, /evil|<script>/);
  assert.equal(c.linkOf({ url: 'javascript:alert(1)' }), '');
});
test('chia tin theo chữ hiện ra: 30 gói có đường dẫn dài, không tin nào quá 4.096, không cắt giữa thẻ, tiêu đề nhóm luôn dính thẻ đầu', () => {
  const packs = Array.from({ length: 30 }, (_, i) => pack(i, i > 19 ? { stage: 'WAIT', side: 'da', closeDate: new Date(NOW - DAY).toISOString() } : {}));
  const parts = c.listMessages({ title: '🔎 <b>kè</b>', groups: c.sideGroups(packs, 15), now: NOW }), shown = parts.map(renderHtml);
  assert.ok(parts.length > 1 && parts.length < 6, `${parts.length} tin`); for (const [i, text] of shown.entries()) { assert.ok(text.length <= 4096, `${text.length}`); assert.ok(parts[i].length <= c.RAW_LIMIT + 100); assert.match(text, new RegExp(`Tin ${i + 1}/${parts.length}$`)); assert.doesNotMatch(text.replace(/\n\nTin .*$/, ''), /\((?:20|10)\)$/, 'tiêu đề nhóm không nằm trơ ở cuối tin'); }
  const all = shown.join('\n'); assert.match(all, /CHƯA MỞ THẦU \(20\)\n1\. /); assert.match(all, /Còn 5 gói chưa mở thầu\./); assert.match(all, /ĐÃ MỞ THẦU \(10\)\n16\. /); assert.equal((all.match(/^\d+\. /gm) || []).length, 25);
  for (const text of shown) for (const line of text.split('\n\n')) if (/^\d+\. /.test(line)) assert.match(line, /IB\d{10}/, 'thẻ nào cũng trọn vẹn');
  assert.equal(c.joinBlocks(['a'.repeat(9000)]).every((one) => one.length <= c.SHOWN_LIMIT), true); assert.deepEqual(c.joinBlocks([]), []);
  // Cắt khúc văn bản thường cũng đếm chữ hiện ra: 12 dòng có đường dẫn dài vẫn nằm gọn trong một tin.
  assert.equal(chunkForTelegram(Array.from({ length: 12 }, (_, i) => `<a href="${LONG}">Gói ${i}</a>`).join('\n')).length, 1);
});
test('gói của bộ săn thông báo mời thầu dùng chung một kiểu thẻ, thêm điểm và dấu điều chỉnh', () => {
  const text = renderHtml(telegramTenderLine({ score: 91, displayCode: 'IB2600455130-00', bidName: 'Nạo vét kênh N1', price: 5e9, location: 'Lâm Đồng', status: 'OPEN', closeDate: new Date(NOW + 6 * DAY).toISOString(), alertKind: 'amendment', detailUrl: LONG }, { index: 2, now: NOW }));
  assert.deepEqual(text.split('\n').slice(0, 3), ['2. 🟢 Nạo vét kênh N1', 'Vừa điều chỉnh hoặc gia hạn · 91 điểm', 'Đang mời thầu, nộp trước 08:00 ngày 01/01/2027 (còn 6 ngày)']);
});

/** Đường gửi thật, Telegram giả, đồng hồ giả. */
function line({ settings = {}, tg = createTelegram({ chats: ['555666777', '-1001234567890'] }), online = true, moveChat } = {}) {
  let now = NOW, isOnline = online; const s = { settings: { telegramEnabled: true, telegramBotToken: tg.token, telegramChatId: '555666777', ...settings }, telegramLog: [], hunts: [] }, box = {}, alarms = new Map(), naps = [];
  const make = () => createTelegramRuntime({ getState: async () => s, save: async (patch) => { Object.assign(s, patch); }, withLock: (fn) => fn(), KEYS: { telegramLog: 'telegramLog' }, fetchImpl: tg.fetch, sleep: async (ms) => { naps.push(ms); }, now: () => now, online: () => isOnline,
    local: { get: async (keys) => Object.fromEntries(Object.entries(keys).map(([key, fallback]) => [key, structuredClone(box[key] ?? fallback)])), set: async (patch) => { Object.assign(box, structuredClone(patch)); } }, alarms: { create: async (name, info) => { alarms.set(name, info); }, clear: async (name) => alarms.delete(name) }, ...(moveChat ? { moveChat } : {}) });
  return { tg, s, box, alarms, naps, rt: make(), restart() { this.rt = make(); return this; }, after: (ms) => { now += ms; }, setOnline: (value) => { isOnline = value; }, now: () => now };
}
const quiet = () => new Promise((resolve) => setTimeout(resolve, 15));

test('nhà mạng chặn Telegram: nói đúng như vậy, tin nằm trong sổ, có mạng thì tự gửi, ghi rõ là gửi muộn', async () => {
  const l = line(); l.tg.setMode('blocked');
  const out = await l.rt.sendTelegram(l.s.settings, 'Gói mới <b>A</b>', { kind: 'word-hunt' });
  assert.deepEqual([out.ok, out.queued, out.reason], [false, true, 'blocked']); assert.ok(out.message.startsWith(BLOCKED_TEXT)); assert.match(out.message, /giữ lại và tự gửi/);
  assert.equal(l.box[OUTBOX_KEY].length, 1); assert.ok(l.alarms.get(RETRY_ALARM).when > l.now(), 'đã hẹn giờ gửi lại'); assert.equal((await l.rt.outboxStatus()).waiting, 1);
  // Chưa tới giờ hẹn thì không thử; tới giờ mà mạng vẫn chặn thì giãn thời gian ra.
  assert.equal((await l.rt.flush()).sent, 0); const first = l.box[OUTBOX_KEY][0].next; l.after(2 * 60_000); assert.equal((await l.rt.flush()).ok, false); assert.ok(l.box[OUTBOX_KEY][0].next - l.now() > first - NOW, 'lần sau chờ lâu hơn');
  l.tg.setMode(''); l.after(40 * 60_000); assert.deepEqual(await l.rt.flush(), { ok: true, sent: 1, left: 0, message: '' });
  assert.equal(l.tg.sent[0].text, 'Tin soạn lúc 08:00 ngày 26/12, gửi muộn vì máy không tới được Telegram.\n\nGói mới A'); assert.equal(l.alarms.has(RETRY_ALARM), false); assert.match(l.s.telegramLog[0].message, /gửi muộn/);
});
test('đang nằm chờ mà một tin khác vừa gửi được: đường đã thông nên gửi nốt ngay, không chờ hẹn giờ', async () => {
  const l = line(); l.tg.setMode('blocked'); await l.rt.sendTelegram(l.s.settings, 'tin cũ'); l.tg.setMode(''); assert.equal((await l.rt.sendTelegram(l.s.settings, 'tin mới')).ok, true); await quiet(); assert.deepEqual(l.tg.sent.map((one) => one.text), ['tin mới', 'tin cũ']); assert.equal(l.box[OUTBOX_KEY].length, 0);
});
test('máy mất mạng khác với bị chặn; tin thử (bấm nút) thì không để lại gửi sau', async () => {
  const l = line({ online: false }); l.tg.setMode('blocked'); const out = await l.rt.sendTelegram(l.s.settings, 'x', { force: true, kind: 'test' }); assert.deepEqual([out.message, out.queued, out.reason], [OFFLINE_TEXT, undefined, 'offline']); assert.equal((l.box[OUTBOX_KEY] || []).length, 0);
});
test('tới được Telegram mà trình duyệt không cho đọc trả lời (bản Safari): coi là đã gửi, KHÔNG gửi lại kẻo trùng', async () => {
  const l = line(); l.tg.setMode('blind'); const out = await l.rt.sendTelegram(l.s.settings, 'x'); assert.deepEqual([out.ok, out.blind, out.message], [true, true, BLIND_TEXT]); assert.equal(l.tg.sent.length, 1); assert.equal(l.box[OUTBOX_KEY].length, 0);
  await l.rt.flush({ all: true }); assert.equal(l.tg.sent.length, 1); assert.equal((await l.rt.telegramWho(l.tg.token)).blind, true);
});
test('gửi dồn thì chờ đúng số giây Telegram bảo; chờ lâu quá thì để sổ chờ lo', async () => {
  const l = line(); l.tg.failNext('sendMessage', 429, 'Too Many Requests: retry after 3', { retry_after: 3 }); assert.equal((await l.rt.sendTelegram(l.s.settings, 'x')).ok, true); assert.deepEqual(l.naps, [4000]);
  l.tg.failNext('sendMessage', 429, 'Too Many Requests: retry after 120', { retry_after: 120 }); const out = await l.rt.sendTelegram(l.s.settings, 'y'); assert.equal(out.queued, true); assert.equal(l.box[OUTBOX_KEY][0].next, l.now() + 122_000);
});
test('nhóm được nâng cấp nên đổi Chat ID: gửi tới mã mới và báo cho nền ghi lại', async () => {
  const moved = [], l = line({ moveChat: async (...a) => { moved.push(a); }, settings: { telegramGroupChatId: '-4567890123' } }); l.tg.failNext('sendMessage', 200, ''); l.tg.calls.length = 0;
  const l2 = line({ moveChat: async (...a) => { moved.push(a); } }); l2.tg.failNext('sendMessage', 400, 'Bad Request: group chat was upgraded to a supergroup chat', { migrate_to_chat_id: -1001234567890 });
  assert.equal((await l2.rt.sendTelegram(l2.s.settings, 'x', { chatId: '-4567890123', kind: 'matches' })).ok, true); assert.deepEqual(moved, [['-4567890123', '-1001234567890']]); assert.equal(l2.tg.sent[0].chat, '-1001234567890'); void l;
});
test('Telegram không nhận thẻ HTML thì gửi lại dạng chữ trơn; tin quá dài thì tự chia đôi: thà xấu còn hơn mất', async () => {
  const l = line(); assert.equal((await l.rt.sendTelegram(l.s.settings, ['<b>Gói</b> <la>A</la>'])).ok, true); assert.equal(l.tg.sent[0].html, 'Gói A');
  l.tg.failNext('sendMessage', 400, 'Bad Request: message is too long'); assert.equal((await l.rt.sendTelegram(l.s.settings, [Array.from({ length: 40 }, (_, i) => `Đoạn ${i} ${'x'.repeat(60)}`).join('\n\n')])).ok, true); assert.ok(l.tg.sent.length >= 3); assert.match(l.tg.sent.at(-1).text, /Đoạn 39/);
});
test('lỗi do cấu hình (token sai, chưa bấm START) thì báo ngay, không để dành gửi lại', async () => {
  const l = line({ settings: { telegramChatId: '999888777' } }); const out = await l.rt.sendTelegram(l.s.settings, 'x'); assert.equal(out.queued, undefined); assert.match(out.message, /bấm START/); assert.equal(l.box[OUTBOX_KEY].length, 0);
  const bad = line({ settings: { telegramBotToken: '1:sai' } }); assert.match((await bad.rt.sendTelegram(bad.s.settings, 'x')).message, /Bot Token sai/);
});
test('tin dài đứt giữa chừng: phần đã tới không gửi lại; tắt máy rồi mở lại vẫn gửi nốt', async () => {
  const l = line(); let count = 0; const real = l.tg.fetch, parts = ['phần 1', 'phần 2', 'phần 3'];
  const cut = createTelegram(); void cut; const flaky = line({ tg: { ...l.tg, fetch: async (url, init) => { if (/sendMessage/.test(url) && ++count > 1 && count < 9) throw new TypeError('đứt'); if (count > 1 && count < 9) throw new TypeError('đứt'); return real(url, init); } } });
  const out = await flaky.rt.sendTelegram(flaky.s.settings, parts); assert.equal(out.queued, true); assert.deepEqual(flaky.box[OUTBOX_KEY][0].parts, ['phần 2', 'phần 3']); count = 20; flaky.after(5 * 60_000); await flaky.restart().rt.flush(); assert.deepEqual(l.tg.sent.map((one) => one.text), parts);
});
test('ghi sổ rồi gửi ở phía sau: sổ "đã báo gói nào" được lưu cùng lúc với tin, cả bản cho nhóm', async () => {
  const l = line({ settings: { telegramGroupChatId: '-1001234567890' } }); l.tg.setMode('blocked');
  assert.equal((await l.rt.postTelegram(l.s.settings, ['tin săn'], { kind: 'word-hunt', also: { huntMemory: { a: 1 } }, buttons: [[{ text: 'Xem', callback_data: 'v:1' }]] })).queued, true); assert.deepEqual(l.box.huntMemory, { a: 1 }); assert.deepEqual(l.box[OUTBOX_KEY].map((one) => [one.kind, one.chatId]), [['word-hunt', ''], ['word-hunt-nhom', '-1001234567890']]);
  await quiet(); l.tg.setMode(''); l.after(HOUR); await l.rt.flush(); assert.deepEqual(l.tg.sent.map((one) => [one.chat, one.buttons.length]), [['555666777', 1], ['-1001234567890', 1]]);
  assert.equal((await l.rt.postTelegram({ ...l.s.settings, telegramEnabled: false }, ['x'])).ok, false); assert.equal((await l.rt.postTelegram({ ...l.s.settings, telegramChatId: '' }, ['x'])).ok, false);
});
test('đang chặn mà có tin nghiệp vụ: bản cho nhóm cũng nằm chờ; tin quá hai ngày thì bỏ và ghi nhật ký; tắt gửi thì không gửi', async () => {
  const l = line({ settings: { telegramGroupChatId: '-1001234567890' } }); l.tg.setMode('blocked'); await l.rt.sendTelegram(l.s.settings, 'x', { kind: 'bulletin' }); assert.deepEqual(l.box[OUTBOX_KEY].map((one) => one.kind), ['bulletin', 'bulletin-nhom']);
  l.tg.setMode(''); l.s.settings.telegramEnabled = false; l.after(HOUR); await l.rt.flush({ all: true }); assert.equal(l.tg.sent.length, 0); l.s.settings.telegramEnabled = true; l.after(OUTBOX_KEEP_MS); await l.rt.flush({ all: true }); assert.equal(l.tg.sent.length, 0); assert.equal(l.box[OUTBOX_KEY].length, 0); assert.match(l.s.telegramLog[0].message, /Bỏ 2 tin quá hai ngày/);
});
test('tường lửa trả một trang web thay cho Telegram (mã 200): không được báo là đã gửi, tin vẫn nằm chờ', async () => {
  const one = line(); one.tg.setMode('portal'); const out = await one.rt.sendTelegram(one.s.settings, 'Gói mới', { kind: 'matches' });
  assert.equal(out.ok, false); assert.equal(out.queued, true); assert.match(out.message, /không phải của Telegram.*Tin được giữ lại/); assert.equal(one.box[OUTBOX_KEY].length, 1); assert.match((await one.rt.telegramWho(one.tg.token)).message, /tường lửa/);
  one.tg.setMode(''); assert.equal((await one.rt.flush({ all: true })).sent, 1); assert.equal(one.tg.sent.length, 1);
});
test('tường lửa trả trang "cấm" (mã 403): không phải lời của Telegram, tin không được bỏ; máy chủ Telegram trục trặc (mã 502) thì cũng giữ lại', async () => {
  const one = line(); one.tg.setMode('portal403'); const out = await one.rt.sendTelegram(one.s.settings, 'Gói mới', { kind: 'matches' }); assert.deepEqual([out.ok, out.queued, /không phải của Telegram/.test(out.message)], [false, true, true]);
  one.tg.setMode('portal502'); one.after(HOUR); await one.rt.flush({ all: true }); assert.equal(one.box[OUTBOX_KEY].length, 1); assert.match(one.box[OUTBOX_KEY][0].error, /HTTP 502/); one.tg.setMode(''); one.after(HOUR); await one.rt.flush({ all: true }); assert.equal(one.tg.sent.length, 1);
  // Telegram thật sự từ chối (có nói lý do) thì vẫn báo đúng lý do đó, không giữ lại gửi hoài.
  const two = line(); two.tg.failNext('sendMessage', 403, 'Forbidden: bot was blocked by the user'); const no = await two.rt.sendTelegram(two.s.settings, 'x', { kind: 'matches' }); assert.deepEqual([no.ok, Boolean(no.queued)], [false, false]); assert.match(no.message, /chặn bot này/);
});
test('thử đường truyền khi chưa có bot: thông, bị chặn, tường lửa, mất mạng, trình duyệt không cho đọc đều nói đúng; không gửi token nào', async () => {
  const one = line(), ask = () => one.rt.telegramPath(); assert.deepEqual(await ask(), { ok: true });
  one.tg.setMode('blocked'); assert.equal((await ask()).reason, 'blocked'); assert.equal((await ask()).message, `${BLOCKED_TEXT} ${BLOCKED_WHY}`); assert.equal((await one.rt.telegramWho(one.tg.token)).message, `${BLOCKED_TEXT} ${BLOCKED_WHY}`, 'trang Cấu hình giải thích vì sao'); assert.doesNotMatch((await one.rt.sendTelegram(one.s.settings, 'x')).message, /Nhà mạng/, 'chỗ khác chỉ cần câu ngắn'); for (const mode of ['portal', 'portal403']) { one.tg.setMode(mode); const out = await ask(); assert.equal(out.ok, false, mode); assert.match(out.message, /không phải của Telegram/); }
  one.tg.setMode('blind'); assert.equal((await ask()).blind, true); one.tg.setMode(''); assert.ok(one.tg.sent.length === 0);
  const urls = [], net = line({ tg: { ...createTelegram({ token: '8:BIMAT' }), fetch: (url) => { urls.push(url); throw new TypeError('đứt'); } } }); await net.rt.telegramWho('8:BIMAT'); assert.equal(urls[0], 'https://api.telegram.org/bot8:BIMAT/getMe', 'đúng dạng trong tài liệu Bot API'); urls.length = 0; await net.rt.telegramPath(); assert.ok(urls.length && urls.every((url) => url === 'https://api.telegram.org/bot0/getMe'), urls.join());
});
/** Đồng hồ giả: nhích từng nửa giây, mỗi lần để các việc đang chờ chạy hết. */
const sitter = (t) => { t.mock.timers.enable({ apis: ['setTimeout'] }); return async (ms) => { for (let at = 0; at < ms; at += 500) { t.mock.timers.tick(500); for (let i = 0; i < 30; i++) await Promise.resolve(); } }; };
const hush = (init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }))));
test('mạng chặn kiểu im lặng: người bấm Gửi biết sau khoảng 12 giây, tin được giữ lại; mạng chỉ chậm thì không cắt ngang', async (t) => {
  const sit = sitter(t), l = line({ tg: { ...createTelegram(), fetch: (url, init) => hush(init) } }); let out = null; void l.rt.sendTelegram(l.s.settings, 'x').then((value) => { out = value; });
  await sit(11_500); assert.equal(out, null); await sit(1_500); assert.equal(out?.reason, 'blocked'); assert.equal(out.queued, true); assert.equal(l.box[OUTBOX_KEY].length, 1);
  // Mạng chậm: câu trả lời tới sau 10 giây, còn phép thử thì qua ngay. Phải chờ, cắt ngang rồi gửi lại là người nhận thấy hai tin.
  const real = createTelegram(), seen = [], slow = line({ tg: { ...real, fetch: (url, init) => { seen.push(url.split('/').pop()); return init.mode === 'no-cors' ? Promise.resolve({ ok: false, status: 0, type: 'opaque' }) : new Promise((resolve) => setTimeout(() => resolve(real.fetch(url, init)), 10_000)); } } }); let done = null; void slow.rt.sendTelegram(slow.s.settings, 'chậm mà tới').then((value) => { done = value; });
  await sit(9_500); assert.equal(done, null); await sit(1_500); assert.equal(done?.ok, true); assert.deepEqual(seen, ['sendMessage', 'getMe']); assert.equal(real.sent.length, 1);
});
test('đọc tin chờ dài 25 giây thì không bị coi là mạng chặn; phép thử hỏi thẳng api.telegram.org, không kèm token', async (t) => {
  const sit = sitter(t), urls = [], l = line({ tg: { ...createTelegram(), fetch: (url, init) => { urls.push(url); return new Promise((resolve) => setTimeout(() => resolve({ ok: true, status: 200, json: async () => ({ ok: true, result: [] }) }), 25_000)); } } }); let out = null; void l.rt.ask('9:T', 'getUpdates', { offset: 1, timeout: 25 }, { timeoutMs: 29_000 }).then((value) => { out = value; });
  await sit(24_500); assert.equal(out, null); await sit(1_000); assert.deepEqual([out?.ok, urls.length], [true, 1]);
  const quietNet = line({ tg: { ...createTelegram({ token: '8:BIMAT' }), fetch: (url, init) => { urls.push(url); return hush(init); } } }); void quietNet.rt.ask('8:BIMAT', 'getMe', {}); await sit(5_000); assert.equal(urls.at(-1), 'https://api.telegram.org/bot0/getMe');
});
test('dò Chat ID: người bấm START từ nút của phần mềm mang theo mã, người lạ thì không; nhắn thêm câu khác thì mã vẫn còn', async () => {
  const one = line(); one.tg.say('/start', { chat: 111222333 }); one.tg.say('/start cb0123456789ab', { chat: 555666777 }); one.tg.say('alo', { chat: 555666777 }); one.tg.say('/start cb<x>', { chat: 444555666 });
  const { chats } = await one.rt.telegramDetectChatId(one.tg.token); assert.deepEqual(chats.map((chat) => [chat.id, chat.start || '']), [['111222333', ''], ['555666777', 'cb0123456789ab'], ['444555666', '']]);
});
test('dò Chat ID: thấy cả nhóm vừa thêm bot vào dù chưa ai nhắn gì; hỏi bot là ai', async () => {
  const l = line(); assert.deepEqual(await l.rt.telegramWho(l.tg.token), { ok: true, username: 'ThauGiaBot', botName: '@ThauGiaBot', name: 'Bot đấu thầu thử' }); const none = await l.rt.telegramDetectChatId(l.tg.token); assert.deepEqual([none.ok, none.empty], [false, true]);
  l.tg.say('xin chào'); l.tg.push({ my_chat_member: { chat: { id: -1009998887776, title: 'Phòng đấu thầu', type: 'supergroup' } } }); assert.deepEqual((await l.rt.telegramDetectChatId(l.tg.token)).chats.map((chat) => [chat.id, chat.name]), [['555666777', 'Người dùng thử'], ['-1009998887776', 'Phòng đấu thầu']]);
});
