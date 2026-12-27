/* ============================================================================
 *  4.29.0 — NHẮN CHO BOT ĐỂ TÌM: hỏi từ điện thoại, máy đang bật tìm trên e-GP rồi trả lời
 *
 *  Chạy nguyên background.js với e-GP giả và Telegram giả (có chờ dài, có offset, có báo 409 khi hai nơi cùng hỏi). Khoá: mặc định tắt và không gọi gì ra ngoài;
 *  chỉ trả lời đúng người; câu hỏi không mất khi tắt máy; người ngồi trước máy được ưu tiên; mọi nút bấm dùng được.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import { createTelegram } from '../tools/test/mock-telegram.mjs';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import { readMessage, scopeOf, helpText, isLinkCode, linkText, BOT_COMMANDS } from '../GiaoSuCuiBap/lib/bot-ask.js';
import { sanitizeBackupFeatures, safeSettingsForBackup } from '../GiaoSuCuiBap/lib/backup.js';

const WARDS = { wardCatalog: Object.fromEntries(['68', '703', '720', '721'].map((code) => [code, { fetchedAt: new Date().toISOString(), rows: [] }])) }, ME = '555666777', GROUP = '-1001234567890';
const start = async ({ settings = {}, initial = {}, data = createGoiY({ history: true }), tg = createTelegram({ token: `${Math.floor(Math.random() * 1e9)}:T` }), ...more } = {}) => {
  const h = await background({ search: (query) => data.search(query), telegram: tg, initial: { ...WARDS, discoverScope: { province: 'Tỉnh Lâm Đồng', category: 'XL', days: 365 }, settings: { ...DEFAULT_SETTINGS, readOnlyMode: false, telegramEnabled: true, telegramListen: true, telegramBotToken: tg.token, telegramChatId: ME, telegramGroupChatId: GROUP, ...settings }, ...initial }, ...more });
  const until = (test, what) => h.wait(() => test(), what), ready = () => until(() => h.state.telegramBot?.ready, 'bot sẵn sàng');
  /** Nhắn một câu, chờ tới khi có tin trả lời đúng điều mong đợi. */
  const ask = async (text, expect, more1) => { const before = tg.sent.length; tg.say(text, more1); await until(() => tg.sent.slice(before).some((one) => expect.test(one.text)), `trả lời “${text}” bằng ${expect}: ${tg.sent.slice(before).map((one) => one.text.slice(0, 80)).join(' / ')}`); return tg.sent.slice(before).find((one) => expect.test(one.text)); };
  const press = async (message, label, expect = null) => { const before = tg.sent.length, had = tg.answers.length; tg.press(message, label); await until(() => tg.answers.length > had && (!expect || tg.sent.slice(before).some((one) => expect.test(one.text))), `bấm ${label}`); return expect ? tg.sent.slice(before).find((one) => expect.test(one.text)) : tg.answers.at(-1); };
  /** Xong bài thì tắt nghe thật, không để vòng chờ dài giữ tiến trình sống. */
  const end = async () => { await h.send('UPDATE_SETTINGS', { telegramListen: false, readOnlyMode: false }); tg.close(); };
  return { h, tg, data, until, ready, ask, press, end };
};
const rest = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

test('mặc định tắt: không hỏi Telegram câu nào; bật ở Cấu hình thì nghe, tắt thì thôi ngay', async () => {
  assert.equal(DEFAULT_SETTINGS.telegramListen, false); const { h, tg, until, end } = await start({ settings: { telegramListen: false } }); await rest(); assert.equal(tg.calls.length, 0); assert.equal(h.alarms.has('gscb-telegram-listen'), false);
  assert.equal((await h.send('UPDATE_SETTINGS', { telegramListen: true })).ok, true); await until(() => h.state.telegramBot?.status.state === 'listening', 'đang nghe'); assert.deepEqual(h.alarms.get('gscb-telegram-listen').periodInMinutes, 1, 'phần nền bị tắt thì có báo thức gọi lại'); assert.equal(tg.commands.length, BOT_COMMANDS.length); const status = (await h.send('TELEGRAM_STATUS')).bot; assert.deepEqual([status.on, status.state, status.username], [true, 'listening', 'ThauGiaBot']);
  await h.send('UPDATE_SETTINGS', { telegramListen: false }); await until(() => !h.alarms.has('gscb-telegram-listen'), 'bỏ báo thức'); await rest(80); const count = tg.calls.length; await rest(120); assert.equal(tg.calls.length, count, 'không hỏi thêm câu nào'); assert.equal((await h.send('TELEGRAM_STATUS')).bot.on, false); await end();
});
test('nhắn vài chữ: trả lời đúng tỉnh chọn lần trước, nói rõ là mượn tỉnh đó; câu "đang tìm" được xoá; kết quả trên màn hình vẫn nguyên', async () => {
  const { h, tg, ready, ask, end } = await start(); await ready(); await h.send('DISCOVER_START', { words: 'kè', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); const shown = await h.settled();
  const reply = await ask('hồ chứa', /^🔎/); assert.match(reply.text, /^🔎 “hồ chứa” \(cả “hồ”\) ở Lâm Đồng\n13 gói: 6 chưa mở, 7 đã mở\nTin nhắn không ghi tỉnh nên tìm ở Lâm Đồng\. Muốn tìm hết thì ghi thêm “cả nước”\./); assert.equal(reply.replyTo, null); assert.equal((reply.text.match(/^\d\. /gm) || []).length, 5);
  assert.deepEqual(reply.buttons.map((row) => row.map((one) => one.text)), [['🔔 1', '🔔 2', '🔔 3', '🔔 4', '🔔 5'], ['Xem tiếp 5 gói (còn 8)'], ['Chưa mở (6)', 'Đã mở (7)'], ['Tự báo mỗi ngày', 'Tệp Excel']]); await rest(); assert.deepEqual(tg.visible().map((one) => one.id), [reply.id], 'khung chat chỉ còn câu trả lời'); assert.ok(tg.calls.some((call) => call.method === 'sendChatAction'));
  assert.equal(h.job.id, shown.id); assert.deepEqual(h.state.telegramBot.asks, []); await end();
});
test('mọi nút dưới tin nhắn: xem tiếp, chỉ gói đã mở, theo dõi, tự báo mỗi ngày, tệp Excel', async () => {
  const { h, tg, ready, ask, press, until, end } = await start(); await ready(); const reply = await ask('hồ chứa', /^🔎/);
  const more = await press(reply, 'Xem tiếp', /tiếp theo/); assert.match(more.text, /^“hồ chứa” \(cả “hồ”\) ở Lâm Đồng, tiếp theo\n\n6\. /); // 4.33.0: gói đã có kết quả có thêm nút 📄 kèm số để xin tệp báo cáo đánh giá, đứng ngay dưới hàng 🔔.
  assert.deepEqual(more.buttons.map((row) => row.map((one) => one.text)), [['🔔 6', '🔔 7', '🔔 8', '🔔 9', '🔔 10'], ['📄 9', '📄 10'], ['Xem tiếp 3 gói (còn 3)']]); const last = await press(more, 'Xem tiếp', /^“hồ chứa”[\s\S]*\n\n11\. /); assert.equal(last.buttons.flat().some((one) => /Xem tiếp/.test(one.text)), false, 'hết gói thì hết nút xem tiếp');
  const da = await press(reply, 'Đã mở', /Dưới đây|1\. (?:🔵|🏆)/); assert.doesNotMatch(da.text, /🟢|🟡/); const followed = await press(more, '🔔 7'); assert.match(followed.text, /^Đã theo dõi/); assert.match((await press(more, '🔔 7')).text, /đang được theo dõi rồi/); assert.equal(h.state.follows.length, 1); assert.ok(more.text.includes(h.state.follows[0].notifyNo), 'đúng gói số 7');
  await press(reply, 'Tự báo', /Từ mai, 06:30/); const [hunt] = h.state.hunts; assert.deepEqual([hunt.kind, hunt.telegram, hunt.times, hunt.criteria.keyword, hunt.criteria.province], ['words', true, ['06:30'], 'hồ chứa', 'Tỉnh Lâm Đồng']); assert.equal(h.state.huntMemory[hunt.id].items.length, 13, 'ghi sẵn sổ: sáng mai chỉ báo cái mới');
  tg.press(reply, 'Tệp Excel'); await until(() => tg.files.length, 'tệp Excel'); assert.match(tg.files[0].name, /^Tim-goi-thau-.*\.xlsx$/); assert.equal(tg.files[0].bytes.subarray(0, 2).toString(), 'PK'); assert.match(tg.files[0].caption, /13 gói, lấy từ e-GP lúc/);
  // Bấm "Tự báo mỗi ngày" lần nữa, hoặc hỏi lại đúng câu đó rồi bấm: vẫn chỉ một lịch, và nói là đã có.
  await press(reply, 'Tự báo', /Lịch này có rồi: 06:30 mỗi ngày/); assert.equal(h.state.hunts.length, 1);
  // Kết quả quá cũ, máy không còn giữ.
  h.set({ telegramBotSessions: [] }); const old = await press(reply, 'Xem tiếp'); assert.deepEqual([old.alert, /cũ quá/.test(old.text)], [true, true]); await end();
});
test('câu có tỉnh, có giá; "cả nước"; tên riêng thì tìm cả nước; /mo, /ketqua; mã IB', async () => {
  const { h, tg, ready, ask, data, end } = await start(); await ready();
  const priced = await ask('hồ chứa Lâm Đồng trên 30 tỷ', /^🔎/); assert.doesNotMatch(priced.text, /7,9 tỷ|12,2 tỷ/); assert.doesNotMatch(priced.text, /không ghi tỉnh/); assert.match((await ask('hồ chứa cả nước', /^🔎/)).text, /^🔎 “hồ chứa” \(cả “hồ”\) trên cả nước/); assert.match((await ask('suối Đạ Hàm', /^🔎/)).text, /trên cả nước/);
  const open = await ask('/mo hồ chứa', /^🔎/); assert.match(open.text, /Dưới đây là các gói chưa mở thầu\./); assert.doesNotMatch(open.text, /🏆|🔵/); assert.equal(open.buttons.flat().some((one) => /Đã mở/.test(one.text)), false, 'không hỏi e-GP nhóm đã mở thì không mời xem');
  const won = await ask('/ketqua hồ chứa', /^🔎/); assert.match(won.text, /đã có kết quả\./); assert.match(won.text, /1\. 🏆/); assert.doesNotMatch(won.text, /🟢|🟡|🔵/); const code = data.tenders[0].notifyNo, exact = await ask(`xem giúp gói ${code} nhé`, /^🔎/); assert.match(exact.text, new RegExp(`^🔎 mã ${code}`)); assert.equal(exact.buttons.flat().some((one) => /Tự báo/.test(one.text)), false);
  assert.match((await ask('/tim', /Ghi thêm/)).text, /\/tim hồ chứa Lâm Đồng/); assert.match((await ask('chào bot', /Nhắn vài chữ/)).text, /\/giup/); assert.match((await ask('/abc', /Chưa có lệnh/)).text, /\/giup/); assert.match((await ask('/giup', /Không ghi tỉnh/)).text, /Lâm Đồng, tỉnh chọn lần gần nhất/); await end();
});
test('các lệnh xem nhanh không hỏi e-GP: /theodoi, /bosan, /homnay; từ đó bấm kiểm tra ngay và chạy ngay bộ săn', async () => {
  const { h, tg, ready, ask, press, until, end } = await start(); await ready(); assert.match((await ask('/theodoi', /Chưa theo dõi/)).text, /bấm 🔔/); assert.match((await ask('bộ săn', /Chưa có bộ săn/)).text, /Tự báo mỗi ngày/); const asked = h.calls.dispatched.length; assert.match((await ask('hôm nay', /Bản tin sáng/)).text, /không tự hỏi e-GP/); assert.equal(h.calls.dispatched.length, asked);
  const reply = await ask('hồ chứa', /^🔎/); await press(reply, '🔔 1'); await press(reply, 'Tự báo', /Từ mai/); const follows = await ask('/theodoi', /Đang theo dõi 1 gói/); assert.match(follows.text, /1\. 🟢/); await press(follows, 'Kiểm tra ngay', /chưa có gì mới/);
  const hunts = await ask('/bosan', /1 bộ săn/); assert.match(hunts.text, /Chạy lúc 06:30/); assert.match((await press(hunts, 'Chạy ngay')).text, /Đã bắt đầu/); await until(() => h.state.hunts[0].lastStatus === 'SUCCESS', 'bộ săn chạy'); await end();
});
test('chỉ trả lời chat đã khai: người lạ bị bỏ qua hoàn toàn; trong nhóm chỉ nhận lệnh, trả lời đúng tin đó, không gửi thêm bản nào vào chat riêng', async () => {
  const { h, tg, ready, ask, end } = await start(); await ready(); tg.say('hồ chứa', { chat: 999888777 }); tg.say('/tim hồ chứa', { chat: -1009999999999 }); await rest(150); assert.equal(tg.sent.length, 0); assert.equal(h.calls.dispatched.length, 0); assert.deepEqual(h.state.telegramBot.chats.map((chat) => chat.id).sort(), ['-1009999999999', '999888777'], 'vẫn nhớ để trang Cấu hình cho chọn');
  tg.say('trưa nay ăn gì', { chat: GROUP }); tg.say('/mo@BotKhac hồ chứa', { chat: GROUP }); await rest(100); assert.equal(tg.sent.length, 0); const reply = await ask('/tim@ThauGiaBot hồ chứa', /^🔎/, { chat: GROUP }); assert.equal(reply.chat, GROUP); assert.ok(reply.replyTo > 0); assert.ok(tg.sent.every((one) => one.chat === GROUP)); await end();
});
test('tắt máy giữa chừng: tin chưa kịp đọc vẫn còn ở Telegram, câu đã nhận vẫn còn trong máy, mở lại là trả lời', async () => {
  // Máy tắt: hai câu nằm chờ ở Telegram. Lần bật trước đã xong phần làm quen.
  const tg = createTelegram({ token: '777:T' }), mark = '777:T'.slice(0, 12); tg.say('hồ chứa', { at: Date.now() - 3 * 3_600_000 }); tg.say('kè', { at: Date.now() - 20 * 3_600_000 });
  const { h, until, end } = await start({ tg, initial: { telegramBot: { ready: true, token: mark, username: 'ThauGiaBot', offset: 1, asks: [{ id: 'cu', chat: ME, group: false, msg: 5, at: Date.now() - 60_000, words: 'suối Đạ Hàm', side: '', stage: '', nation: false }], chats: [], status: {} } } });
  await until(() => tg.sent.filter((one) => /^🔎/.test(one.text)).length === 2, 'trả lời cả hai câu'); const answers = tg.sent.filter((one) => /^🔎/.test(one.text)).map((one) => one.text.split('\n')[0]); assert.match(answers[0], /Đạ Hàm/); assert.match(answers[1], /hồ chứa/); assert.ok(tg.sent.some((one) => /câu hỏi lúc .* máy vừa mở lại/.test(one.text))); assert.ok(tg.sent.some((one) => /Câu hỏi “kè” .* quá 12 giờ nên bỏ qua/.test(one.text))); assert.equal(tg.pending, 0); assert.deepEqual(h.state.telegramBot.asks, []); await end();
});
test('người ngồi trước máy bấm tìm: câu hỏi từ Telegram nhường, rồi vẫn được trả lời; máy đang bận việc khác thì báo là chờ', async () => {
  let block = true; const { h, tg, ready, until, end } = await start({ hold: () => block }); await ready(); tg.say('hồ chứa'); await until(() => h.job?.aside?.kind === 'bot', 'bot chiếm lượt'); block = false;
  const mine = await h.send('DISCOVER_START', { words: 'kè', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); assert.equal(mine.ok, true, mine.message); await until(() => h.job?.id === mine.id && h.job.kept, 'lượt của người dùng xong'); assert.equal(h.state.telegramBot.asks.length, 1, 'câu hỏi vẫn còn đó'); await h.alarm('gscb-telegram-listen'); await until(() => tg.sent.some((one) => /^🔎 “hồ chứa”/.test(one.text)), 'rồi cũng trả lời'); assert.equal(h.job.id, mine.id); await end();
});
test('/dung dừng lượt đang tìm; không có gì chạy thì nói vậy', async () => {
  const { h, tg, ready, ask, until, end } = await start({ hold: () => true }); await ready(); assert.match((await ask('/dung', /Không có lượt nào/)).text, /đang chạy/); tg.say('hồ chứa'); await until(() => h.job?.aside, 'đang tìm'); await until(() => h.state.telegramBot.asks[0]?.job, 'đã ghi'); await ask('/dung', /Đã dừng/); await until(() => !h.state.telegramBot.asks.length && !h.state.discover, 'trả lại chỗ'); await end();
});
test('máy khác cũng đang nhận tin của bot: nói rõ, không giành giật liên tục; bot nối webhook, token sai cũng nói đúng', async () => {
  const { h, tg, ready, until, end } = await start(); await ready(); tg.failNext('getUpdates', 409, 'Conflict: terminated by other getUpdates request; make sure that only one bot instance is running'); await until(() => h.state.telegramBot.status.state === 'conflict', 'báo có máy khác'); assert.match(h.state.telegramBot.status.message, /Chỉ bật ở một máy/); const count = tg.calls.length; await rest(150); assert.ok(tg.calls.length - count < 3, 'nghỉ rồi mới thử lại'); await end();
  const bad = await start({ settings: { telegramBotToken: '1:sai' }, tg: createTelegram({ token: '2:dung' }) }); await rest(80); assert.equal(bad.h.state.telegramBot?.ready ?? false, false); await bad.end();
});
test('vừa bật là nhắn ngay, máy còn đang nối: câu đó vẫn được trả lời; tin có từ trước lúc bật thì bỏ qua', async () => {
  const real = createTelegram({ token: `${Math.floor(Math.random() * 1e9)}:T` }), slow = { ...real, fetch: async (url, init) => { if (/getMe$/.test(url)) await rest(120); return real.fetch(url, init); } };
  real.say('kè Lâm Đồng', { at: Date.now() - 90_000 }); const { h, until, end } = await start({ settings: { telegramListen: false }, tg: slow }); await h.send('UPDATE_SETTINGS', { telegramListen: true }); await rest(10); real.say('hồ chứa Lâm Đồng');
  await until(() => real.sent.some((one) => /^🔎 “hồ chứa”/.test(one.text)), 'trả lời câu nhắn lúc máy còn đang nối'); await rest(80); assert.equal(real.sent.some((one) => /“kè”/.test(one.text)), false, 'câu nhắn từ trước lúc bật không phải câu hỏi'); await end();
});
test('hai máy chung một bot: máy đang nghe đọc mất tin START của máy đang nối thì chỉ cách làm tiếp, kèm Chat ID; START thường vẫn ra cách dùng', async () => {
  const { h, tg, ready, ask, end } = await start(); await ready(); const reply = await ask('/start cb0123456789ab', /Có máy vừa nối/); assert.equal(reply.chat, ME); assert.match(reply.text, /đã báo “Xong” là được/); assert.match(reply.text, /bấm lại Mở bot của tôi rồi START/); assert.match(reply.text, new RegExp(`Chat ID ${ME}`));
  assert.match(linkText(ME), new RegExp(`<code>${ME}</code>`), 'chạm vào Chat ID là chép được'); assert.equal(isLinkCode('cb0123456789AB'), false); assert.match((await ask('/start', /Nhắn vài chữ nhớ được/)).text, /\/theodoi/); assert.match((await ask('/start xin-chao', /Nhắn vài chữ nhớ được/)).text, /\/mo/); assert.equal(h.calls.dispatched.length, 0); await end();
});
test('có gì đó trả lời ngay lập tức mà rỗng (không chờ dài như Telegram): nghỉ một nhịp, không hỏi dồn hàng trăm câu', async () => {
  const { tg, ready, ask, end } = await start({ tg: createTelegram({ token: '777:NHANH', pollMs: 1 }) }); await ready(); const before = tg.calls.length; await rest(400); assert.ok(tg.calls.length - before <= 2, `${tg.calls.length - before} câu trong 0,4 giây`); assert.ok(await ask('/giup', /Nhắn vài chữ/)); await end();
});
test('trình duyệt không cho đọc tin (bản Safari bị chặn CORS): nói rõ và chỉ sang máy tính, không quay vòng', async () => {
  const tg = createTelegram({ token: '888:T' }); tg.setMode('blind'); const { h, until, end } = await start({ tg }); await until(() => h.state.telegramBot?.status.state === 'unreadable', 'báo không đọc được'); await end();
});
test('dò Chat ID trong lúc bot đang nghe: tin bot đã đọc rồi vẫn tìm thấy, dò xong bot nghe tiếp', async () => {
  const { h, tg, ready, until, end } = await start(); await ready(); tg.say('xin chào', { chat: 111222333 }); await until(() => h.state.telegramBot.chats.length, 'bot đã đọc'); const found = await h.send('TELEGRAM_DETECT_CHAT', { token: '' }); assert.equal(found.ok, true, found.message); assert.ok(found.chats.some((chat) => chat.id === '111222333')); const at = tg.calls.length; await until(() => tg.calls.length > at + 1, 'nghe tiếp'); await end();
});
test('e-GP không trả lời: nói thẳng, và nếu có gói lưu sẵn thì ghi rõ là lấy từ trong máy', async () => {
  let broken = false; const { h, tg, ready, ask, end } = await start({ fail: () => (broken ? 'e-GP trả mã 500.' : '') }); await ready(); broken = true; assert.match((await ask('hồ chứa', /Chưa tìm được/)).text, /500/); broken = false; await ask('hồ chứa', /^🔎/); broken = true; h.set({ discover: null }); const stale = await ask('hồ chứa', /e-GP không trả lời/); assert.match(stale.text, /máy đã lưu từ trước/); await end();
});
test('khoá chỉnh sửa thì bot ngừng nghe; xoá dữ liệu về mặc định cũng vậy; công tắc không theo bản sao lưu sang máy khác', async () => {
  const { h, tg, ready, until, end } = await start(); await ready(); await h.send('UPDATE_SETTINGS', { readOnlyMode: true }); await until(() => !h.alarms.has('gscb-telegram-listen'), 'ngừng nghe'); await rest(80); const count = tg.calls.length; await rest(100); assert.equal(tg.calls.length, count); await end();
  const source = await import('node:fs').then((fs) => fs.readFileSync(new URL('../GiaoSuCuiBap/background.js', import.meta.url), 'utf8')); assert.match(source, /out\.telegramBackupDaily=false;out\.telegramListen=false;/); assert.equal('telegramBotToken' in safeSettingsForBackup({ ...DEFAULT_SETTINGS, telegramBotToken: '1:a' }, DEFAULT_SETTINGS), false); assert.deepEqual(sanitizeBackupFeatures({ hunts: [{ id: 'a', name: 'x', kind: 'words', telegram: true, enabled: true, telegramChatId: '-1001', criteria: { keyword: 'kè' } }] }).hunts.map((hunt) => [hunt.kind, hunt.enabled, hunt.telegram, 'telegramChatId' in hunt]), [['words', false, false, false]]);
});
test('đọc tin nhắn: lệnh có tên bot, chữ thường thay lệnh, lời chào không bị đem đi tìm, tên gõ thiếu dấu vẫn là tên', () => {
  assert.deepEqual(readMessage('/mo hồ chứa'), { cmd: 'search', side: 'chua', stage: '', words: 'hồ chứa', nation: false }); assert.equal(readMessage('/mo@Khac x', { username: 'Bot' }), null); assert.equal(readMessage('nói chuyện', { group: true }), null); assert.equal(readMessage('/lung tung', { group: true }), null); assert.equal(readMessage('   '), null);
  for (const text of ['ok em', 'Cảm ơn nhé!', 'chào', 'ok cảm ơn', 'test']) assert.equal(readMessage(text).cmd, 'hello', text); for (const text of ['dạ hàm', 'thử nghiệm bê tông', 'hi vọng xanh', 'ok kè suối']) assert.equal(readMessage(text).cmd, 'search', text); assert.equal(readMessage('Theo dõi.').cmd, 'follows'); assert.deepEqual([readMessage('kè, cả nước').words, readMessage('kè, cả nước').nation], ['kè', true]);
  const last = { province: 'Tỉnh Lâm Đồng', category: 'XL', days: 730 }; assert.deepEqual(scopeOf('hồ chứa', { last }), { province: 'Tỉnh Lâm Đồng', category: 'XL', days: 730, borrowed: true }); for (const words of ['kè suối Đạ Hàm', 'hồ chứa Đồng Nai', 'IB2600123456', 'đường xã Đạ Tẻh']) assert.equal(scopeOf(words, { last }).province, '', words); assert.equal(scopeOf('hồ chứa', { last, nation: true }).province, ''); assert.equal(scopeOf('hồ chứa').category, 'XL');
  for (const one of BOT_COMMANDS) { assert.match(one.command, /^[a-z0-9_]{1,32}$/); assert.ok(one.description.length <= 256); } assert.ok(helpText().length < 3000);
});
