/* ============================================================================
 *  4.30.0 — NĂNG LỰC ĐƠN VỊ VỪA TRÚNG, VÀ HỎI NĂNG LỰC NHÀ THẦU QUA TELEGRAM
 *
 *  Yêu cầu ngày 26/12/2026 nói về đúng một bộ săn: loại "Theo từ gợi ý", chữ "hồ chứa, đập, khoan phụt", báo "Mọi gói, cả kết quả".
 *  Chạy nguyên background.js với e-GP giả và Telegram giả. Khoá: tin "vừa có kết quả" đi ngay, không chờ đọc hồ sơ; đọc hỏng không làm mất tin; tắt được cho từng bộ săn;
 *  kết quả đang xem trên màn hình vẫn nguyên.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import { createTelegram } from '../tools/test/mock-telegram.mjs';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import { validateHunt, safeHunts } from '../GiaoSuCuiBap/lib/hunts.js';
import { readMessage, readFirmsAsk, helpText, BOT_COMMANDS } from '../GiaoSuCuiBap/lib/bot-ask.js';
import { createFirmsRuntime, WINNERS_MAX } from '../GiaoSuCuiBap/lib/runtime-firms.js';

const DAY = 86_400_000, NOW = Date.now(), iso = (days) => new Date(NOW + days * DAY).toISOString(), ME = '555666777', ALARM = 'gscb-firm-read';
const WARDS = { wardCatalog: Object.fromEntries(['68', '703', '720', '721'].map((code) => [code, { fetchedAt: new Date().toISOString(), rows: [] }])) };
const HUNT = { name: 'Hồ đập Lâm Đồng', kind: 'words', enabled: true, telegram: true, times: ['06:30'], criteria: { keyword: 'hồ chứa, đập, khoan phụt', province: 'Lâm Đồng', category: 'XL', days: 365 } };
const start = async ({ settings = {}, data = createGoiY({ firms: true }), initial = {}, ...more } = {}) => {
  const tg = createTelegram({ token: `${Math.floor(Math.random() * 1e9)}:T` });
  const h = await background({ search: (query) => data.search(query), telegram: tg, initial: { ...WARDS, discoverScope: { province: 'Tỉnh Lâm Đồng', category: 'XL', days: 365 }, settings: { ...DEFAULT_SETTINGS, readOnlyMode: false, telegramEnabled: true, telegramBotToken: tg.token, telegramChatId: ME, capability: { taxCode: data.who.minh[0] }, ...settings }, ...initial }, ...more });
  const until = (check, what) => h.wait(check, what), idle = () => until(() => !h.state.discover?.aside && !(h.state.telegramOutbox || []).length && h.state.hunts?.[0]?.lastStatus !== 'RUNNING', 'bộ săn chạy xong');
  const run = async () => { const before = tg.sent.length; await h.send('RUN_HUNT', { id: h.state.hunts[0].id }); await idle(); return tg.sent.slice(before).map((one) => one.text); };
  /** Báo thức đọc hồ sơ: lần một bắt đầu đọc, lần hai (sau khi đọc xong) soạn tin. */
  const read = async () => { const before = tg.sent.length; await h.alarm(ALARM); await until(() => !h.state.discover?.aside && !(h.state.firmQueue || []).some((one) => one.tries > 0 && h.state.discover?.aside), 'đọc xong'); if (h.alarms.has(ALARM)) await h.alarm(ALARM); await idle(); return tg.sent.slice(before).map((one) => one.text); };
  return { h, tg, data, until, run, read, idle };
};
/** Một gói đang mời thầu vừa có kết quả. */
const award = (data, notifyNo, winner, value = 21.4e9) => { const row = data.tenders.find((one) => one.notifyNo === notifyNo); delete row.locations; Object.assign(row, { stepCode: 'notify-contractor-step-4-kqlcnt', statusForNotify: 'DXT', numBidderJoin: 4, winningCode: [`vn${winner[0]}`], winningContractorName: [winner[1]], bidWinningPrice: [value], decisionDate: iso(-0.1).slice(0, 19), publicDateKqlcnt: iso(-0.05).slice(0, 19), notifyVersion: '02' }); return row; };

test('bộ săn "mọi gói, cả kết quả": có đơn vị trúng thì báo ngay, rồi nhắn thêm một tin năng lực của họ ở đúng hạng mục đang canh', async () => {
  const { h, tg, data, run, read } = await start(); assert.equal((await h.send('SAVE_HUNT', HUNT)).ok, true); assert.equal(h.state.hunts[0].firms, true, 'mặc định bật'); await run(); assert.equal((h.state.firmQueue || []).length, 0, 'lượt đầu chỉ là tổng quan, không đọc hồ sơ ai');
  const row = award(data, 'IB2600810001', data.who.caoNguyen), first = await run(); assert.equal(first.length, 1); assert.match(first[0], /VỪA CÓ KẾT QUẢ \(1\)/); assert.match(first[0], /Thủy lợi Miền Cao trúng 21,4 tỷ/); assert.doesNotMatch(first[0], /Năng lực/, 'tin kết quả đi trước, không chờ đọc hồ sơ');
  assert.equal(h.state.firmQueue.length, 1); assert.ok(h.alarms.has(ALARM)); const [text, ...none] = await read(); assert.deepEqual(none, []);
  assert.match(text, /^📊 Năng lực đơn vị vừa trúng\nBộ săn Hồ đập Lâm Đồng · /); assert.match(text, /🏆 .*, trúng 21,4 tỷ\n/); assert.match(text, /Công ty Cổ phần Thủy lợi Miền Cao\n(?:Mạnh|Khá), \d+ điểm\. \d+ gói cùng hạng mục: hồ chứa \d+, đập \d+, khoan phụt \d+ \(\d+ tự làm, \d+ liên danh\)\./); assert.match(text, /\nTự làm lớn nhất 21,4 tỷ, .*gói gần nhất \d+\/\d{4}\./); assert.match(text, /Tính riêng “hồ chứa”, “đập”, “khoan phụt”, trong 5 năm, chấm theo gói 38,4 tỷ\./); assert.match(text, /không phải xác suất trúng thầu/); assert.doesNotMatch(text, /tạm tính/, 'đã đọc đủ hồ sơ');
  assert.deepEqual(h.state.firmQueue, []); assert.deepEqual(Object.keys(h.state.firmBook), [data.who.caoNguyen[0]]); assert.equal(h.state.discover, null, 'không để lại gì trên màn hình'); assert.ok(row.notifyNo); assert.deepEqual(await run(), [], 'báo rồi thì thôi'); tg.close();
});
test('đơn vị trúng đã có hồ sơ đọc trong tháng: soạn tin luôn, không hỏi e-GP thêm; kết quả đang xem trên màn hình vẫn nguyên', async () => {
  const { h, tg, data, run, read, idle } = await start(); await h.send('SAVE_HUNT', HUNT); await run(); award(data, 'IB2600810001', data.who.caoNguyen); await run(); await read(); const asked = h.calls.dispatched.length;
  await h.send('DISCOVER_START', { words: 'kè', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); const shown = await h.settled(); const mid = h.calls.dispatched.length; award(data, 'IB2600810008', data.who.caoNguyen, 30.1e9); const before = tg.sent.length; await run(); await idle();
  const texts = tg.sent.slice(before).map((one) => one.text); assert.equal(texts.length, 2); assert.match(texts[0], /VỪA CÓ KẾT QUẢ/); assert.match(texts[1], /^📊 Năng lực đơn vị vừa trúng/); assert.ok(asked && mid); assert.equal(h.calls.dispatched.slice(mid).some((call) => call.query.filters.some((filter) => filter.fieldName === 'winningCode')), false); assert.equal(h.job.id, shown.id); tg.close();
});
test('tắt được cho từng bộ săn; chỉ canh gói chưa mở thì không có gì để đọc; mạng hỏng thì tin kết quả vẫn tới và máy thử lại', async () => {
  const off = await start(); await off.h.send('SAVE_HUNT', { ...HUNT, firms: false }); await off.run(); award(off.data, 'IB2600810001', off.data.who.caoNguyen); assert.equal((await off.run()).length, 1); assert.equal((off.h.state.firmQueue || []).length, 0); off.tg.close();
  assert.equal(validateHunt({ ...HUNT, criteria: { ...HUNT.criteria, side: 'chua' } }).hunt.firms, false); assert.equal(validateHunt({ ...HUNT, kind: 'tbmt', criteria: { province: 'Lâm Đồng' } }).hunt.firms, false); assert.equal(safeHunts([{ ...HUNT, id: 'a' }])[0].firms, true, 'bộ săn lưu từ bản trước: bật sẵn'); assert.equal(validateHunt({ ...HUNT, criteria: { ...HUNT.criteria, days: 1825 } }).hunt.criteria.days, 1825);
  let broken = false; const bad = await start({ fail: (payload) => (broken && payload.query.filters.some((filter) => filter.fieldName === 'winningCode') ? 'Mạng rớt.' : '') }); await bad.h.send('SAVE_HUNT', HUNT); await bad.run(); award(bad.data, 'IB2600810001', bad.data.who.caoNguyen); broken = true; assert.match((await bad.run())[0], /VỪA CÓ KẾT QUẢ/);
  assert.deepEqual(await bad.read(), [], 'chưa đọc được thì chưa nói gì'); assert.equal(bad.h.state.firmQueue.length, 1); assert.ok(bad.h.alarms.has(ALARM), 'hẹn đọc lại'); broken = false; const again = await bad.read(); assert.match(again[0], /Năng lực đơn vị vừa trúng/); bad.tg.close();
});
test('bộ săn không nhắn Telegram, hoặc Telegram đang tắt ở Cấu hình: không hỏi e-GP ngầm để đọc hồ sơ mà chẳng có chỗ nào để nói', async () => {
  for (const [hunt, settings] of [[{ ...HUNT, telegram: false }, {}], [HUNT, { telegramEnabled: false }]]) {
    const { h, tg, data, run } = await start({ settings }); await h.send('SAVE_HUNT', hunt); await run(); award(data, 'IB2600810001', data.who.caoNguyen); const before = h.calls.dispatched.length; assert.deepEqual(await run(), []);
    assert.match(h.state.hunts[0].lastMessage, /1 gói vừa có kết quả/, 'vẫn thấy gói vừa có kết quả'); assert.equal((h.state.firmQueue || []).length, 0); assert.equal(h.alarms.has(ALARM), false);
    assert.equal(h.calls.dispatched.slice(before).some((call) => call.query.filters.some((filter) => filter.fieldName === 'winningCode')), false); tg.close();
  }
});
/** Riêng phần hàng chờ đọc hồ sơ, sổ giả, đồng hồ giả: `open` giữ lượt đọc ở trạng thái "đang mở" bao lâu tuỳ bài. */
const line = () => {
  const box = {}, told = []; let chain = Promise.resolve(), open = null, clock = NOW;
  const store = { get: async (defaults) => ({ ...defaults, ...structuredClone(Object.fromEntries(Object.keys(defaults).filter((key) => key in box).map((key) => [key, box[key]]))) }), set: async (patch) => { Object.assign(box, structuredClone(patch)); } };
  const firms = createFirmsRuntime({ store, withLock: (fn) => (chain = chain.then(fn, fn)), alarms: { create: async () => {} }, ownTax: async () => '', observations: async () => [], provincesOf: async () => new Map(), shown: async () => ({}), now: () => ++clock,
    startRead: () => new Promise((done) => { open = done; }), onRead: async (entry) => { told.push(entry.packs.map((pack) => pack.id)); } });
  return { firms, told, queue: () => (box.firmQueue || []).map((one) => [one.huntId, one.tries, one.packs.map((pack) => pack.id), one.codes]), opened: async () => { while (!open) await new Promise(setImmediate); const done = open; open = null; return done; },
    entry: (huntId, id, code) => ({ huntId, label: huntId, codes: [code], packs: [{ id }], criteria: {} }), read: (codes) => firms.learn({ codes, awards: [], unfinished: new Set() }) };
};
test('hai bộ săn xong sát nhau: việc xếp vào đúng lúc máy đang mở lượt đọc khác không bị mất, tin nào cũng tới', async () => {
  const { firms, told, queue, opened, entry, read } = line(), [A, B] = ['9900000001', '9900000002'];
  await firms.enqueue(entry('a', 'a1', A)); const opening = firms.pump(), done = await opened(); await firms.enqueue(entry('b', 'b1', B)); done({ ok: true }); await opening;
  assert.deepEqual(queue(), [['a', 1, ['a1'], [A]], ['b', 0, ['b1'], [B]]]); await read([A]); await firms.pump(); assert.deepEqual([told, queue().length], [[['a1']], 1]);
  const next = firms.pump(); (await opened())({ ok: true }); await next; await read([B]); await firms.pump(); assert.deepEqual([told, queue()], [[['a1'], ['b1']], []]); await firms.pump(); assert.equal(told.length, 2, 'hết việc thì thôi');
});
test('hai lượt liền nhau của cùng một bộ săn, lượt trước chưa kịp đọc: gộp thành một tin, gói mới đứng trước, không quá số gói một tin kể được', async () => {
  const { firms, told, queue, opened, entry, read } = line(), [A, B] = ['9900000001', '9900000002'];
  await firms.enqueue(entry('a', 'a1', A)); await firms.enqueue(entry('a', 'a2', B)); assert.deepEqual(queue(), [['a', 0, ['a2', 'a1'], [B, A]]]);
  const opening = firms.pump(), done = await opened(); await firms.enqueue(entry('a', 'a1', A)); done({ ok: true }); await opening; assert.deepEqual(queue(), [['a', 0, ['a1', 'a2'], [A, B]]], 'gói nhắc lại thì không kể hai lần');
  await read([A, B]); await firms.pump(); assert.deepEqual([told, queue()], [[['a1', 'a2']], []]);
  for (let i = 0; i < WINNERS_MAX + 3; i++) await firms.enqueue(entry('c', `c${i}`, `99000001${String(i).padStart(2, '0')}`)); assert.equal(queue()[0][2].length, WINNERS_MAX); assert.equal(queue()[0][2][0], `c${WINNERS_MAX + 2}`);
});
test('đặt lịch từ trang tìm: ô "kèm năng lực đơn vị trúng" theo đúng lựa chọn; đặt lại lịch cũ thì giữ lựa chọn cũ', async () => {
  const { h, tg } = await start(); await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); await h.settled(); await h.send('SAVE_DISCOVER_DAILY', { times: '06:30', firms: false }); assert.equal(h.state.hunts[0].firms, false); await h.send('SAVE_DISCOVER_DAILY', { times: '07:00' }); assert.deepEqual([h.state.hunts.length, h.state.hunts[0].firms, h.state.hunts[0].times], [1, false, ['07:00']]); await h.send('SAVE_DISCOVER_DAILY', { times: '07:00', firms: true }); assert.equal(h.state.hunts[0].firms, true); tg.close();
});

/* ------------------------------------------------------------------ hỏi qua Telegram --- */
const chat = async (more = {}) => { const s = await start({ settings: { telegramListen: true, ...more.settings }, ...more }), { h, tg, until } = s; await until(() => h.state.telegramBot?.ready, 'bot sẵn sàng');
  const ask = async (text, expect) => { const before = tg.sent.length; tg.say(text); await until(() => tg.sent.slice(before).some((one) => expect.test(one.text)), `trả lời “${text}”: ${tg.sent.slice(before).map((one) => one.text.slice(0, 90)).join(' / ')}`); return tg.sent.slice(before).find((one) => expect.test(one.text)); };
  const press = async (message, label, expect) => { const before = tg.sent.length; tg.press(message, label); await until(() => tg.sent.slice(before).some((one) => expect.test(one.text)), `bấm ${label}`); return tg.sent.slice(before).find((one) => expect.test(one.text)); };
  const end = async () => { await h.send('UPDATE_SETTINGS', { telegramListen: false, readOnlyMode: false }); tg.close(); }; return { ...s, ask, press, end }; };

test('nhắn /nhathau hoặc hỏi bằng lời thường: ra bảng năng lực chấm theo đúng cỡ gói; bấm nút là đọc đủ hồ sơ rồi gửi lại; có tệp Excel', async () => {
  const { h, tg, data, until, ask, press, end } = await chat(); const reply = await ask('/nhathau hồ chứa, đập, khoan phụt Lâm Đồng 15 tỷ', /^📊/);
  assert.match(reply.text, /^📊 Năng lực nhà thầu: “hồ chứa”, “đập”, “khoan phụt” ở Lâm Đồng\nChấm theo gói 15 tỷ: cần một hợp đồng cùng hạng mục từ 7,5 tỷ \(50%\) trong 5 năm\.\n\d+ nhà thầu\. Tạm tính/); assert.doesNotMatch(reply.text, /không ghi tỉnh|Chưa ghi cỡ gói/); const [[button], [excel]] = reply.buttons; assert.match(button.text, /^Đọc đủ hồ sơ \d nhà thầu$/); assert.equal(excel.text, 'Tệp Excel');
  // Tìm trong 5 năm dù lần tìm trước trên màn hình chọn 1 năm.
  const since = h.calls.dispatched.map((call) => call.query.filters.find((filter) => filter.fieldName === 'publicDate')?.from).filter(Boolean); assert.ok(since.length && since.every((from) => Math.abs(from - (NOW - 1825 * DAY)) < DAY), 'hỏi gói đã có kết quả trong 5 năm');
  const full = await press(reply, 'Đọc đủ', /^📊[\s\S]*Đã đọc hồ sơ trúng thầu của tất cả/); assert.match(full.text, /1\. Công ty Cổ phần Thủy lợi Miền Cao\nMạnh, \d+ điểm\./); assert.match(full.text, /✅ Đã trúng một mình gói/); assert.match(full.text, /\(công ty mình\)/); assert.equal(full.buttons.length, 1, 'đọc đủ rồi thì hết nút đọc'); assert.ok(Object.keys(h.state.firmBook).length >= 5);
  tg.press(full, 'Tệp Excel'); await until(() => tg.files.length, 'tệp Excel'); assert.match(tg.files[0].name, /^Nang-luc-nha-thau-.*\.xlsx$/); assert.equal(tg.files[0].bytes.subarray(0, 2).toString(), 'PK'); assert.equal(h.state.discover, null); assert.ok(data);
  const plain = await ask('nhà thầu nào làm khoan phụt?', /^📊/); assert.match(plain.text, /“khoan phụt” ở Lâm Đồng/); assert.match(plain.text, /Tin nhắn không ghi tỉnh nên xem ở Lâm Đồng/); assert.match(plain.text, /Chưa ghi cỡ gói nên chấm theo gói hay gặp/); await end();
});
test('không có ai, thiếu hạng mục, kết quả quá cũ: nói thẳng, không để người hỏi chờ', async () => {
  const { h, ask, tg, until, end } = await chat(); assert.match((await ask('/nhathau', /Ghi thêm hạng mục/)).text, /\/nhathau hồ chứa, đập Lâm Đồng 15 tỷ/); assert.match((await ask('/nhathau cầu cảng Lâm Đồng', /Chưa thấy nhà thầu nào/)).text, /trong 5 năm/);
  const reply = await ask('/nhathau hồ chứa', /^📊/); h.set({ telegramBotSessions: [] }); const had = tg.answers.length; tg.press(reply, 'Đọc đủ'); await until(() => tg.answers.length > had, 'trả lời nút'); assert.match(tg.answers.at(-1).text, /cũ quá/); await end();
});
test('hiểu câu hỏi: lệnh, lời thường, cỡ gói; câu tìm gói bình thường không bị hiểu nhầm', () => {
  const firms = (text) => { const one = readMessage(text); return one.firms ? [one.words, one.target / 1e9, one.nation] : null; };
  assert.deepEqual(firms('/nhathau hồ chứa, đập Lâm Đồng 15 tỷ'), ['hồ chứa, đập Lâm Đồng', 15, false]); assert.deepEqual(firms('năng lực các nhà thầu hồ chứa Lâm Đồng gói 7,5 tỷ'), ['hồ chứa Lâm Đồng', 7.5, false]); assert.deepEqual(firms('Đánh giá năng lực nhà thầu kè cả nước'), ['kè', 0, true]); assert.deepEqual(firms('nhà thầu tương tự về hạng mục đập'), ['đập', 0, false]); assert.deepEqual(firms('nhà thầu'), ['', 0, false]);
  assert.equal(firms('hồ chứa dưới 20 tỷ'), null); assert.equal(firms('Công ty An Bình'), null); assert.equal(readMessage('nhà thầu nào', { group: true }), null, 'trong nhóm chỉ nhận lệnh'); assert.deepEqual(readFirmsAsk('kè khoảng 20 tỉ đồng'), { target: 20e9, words: 'kè' }); assert.deepEqual(readFirmsAsk('hồ 2025'), { target: 0, words: 'hồ 2025' });
  assert.ok(BOT_COMMANDS.some((one) => one.command === 'nhathau')); assert.match(helpText({}), /\/nhathau/);
});
