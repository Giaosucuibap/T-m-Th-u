/* ============================================================================
 *  4.33.0 — XIN TỆP BÁO CÁO ĐÁNH GIÁ QUA BOT: nhắn "/baocao IB…" hoặc bấm 📄 kèm số, máy tính đang nghe tải tệp rồi gửi vào Telegram
 *
 *  Chạy nguyên background.js với e-GP giả, Telegram giả, Agent giả và chrome.downloads giả (tests/nen-gia-426.mjs). Danh sách tệp của trang kết quả được gieo sẵn, vì khung này
 *  không dựng trang e-GP; việc mở trang kết quả để lấy danh sách tệp kiểm ở tests/tai-bao-cao-432.test.mjs và ở bài chạy Chrome thật (tools/test/bao-cao-danh-gia.mjs).
 *  Mọi mã gói, mã tệp, tên đơn vị ở đây là bịa. Không gọi e-GP, Telegram hay Agent thật.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import { createTelegram } from '../tools/test/mock-telegram.mjs';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import { mergeAttachments, extractAttachments } from '../GiaoSuCuiBap/lib/attachments.js';
import { EMPTY_REPORT_TEXT, REPORT_NEEDS_PC_TEXT } from '../GiaoSuCuiBap/lib/bot-ask.js';
import { createBotRuntime } from '../GiaoSuCuiBap/lib/runtime-bot.js';

/** Gói đã có kết quả và gói đang mời thầu trong dữ liệu giả (tools/test/mock-goi-y.mjs). */
const DONE = 'IB2600810004', OPEN = 'IB2600810001', ME = '555666777', GROUP = '-1001234567890', FOLDER = 'C:\\Users\\An Binh\\Downloads\\GiaoSuCuiBap\\HoSo';
const uuid = (n) => `12345678-1234-4234-8234-${String(n).padStart(12, '0')}`;
const pdf = (size, fill) => { const bytes = new Uint8Array(size).fill(fill); bytes.set([0x25, 0x50, 0x44, 0x46, 0x2d]); return bytes; };
const WARDS = { wardCatalog: Object.fromEntries(['68', '703', '720', '721'].map((code) => [code, { fetchedAt: new Date().toISOString(), rows: [] }])) };
/** Danh sách tệp của trang kết quả như phần mềm đã thu khi trang được mở: một quyết định, một báo cáo đánh giá. */
const attachments = (no = DONE) => ({ [no]: { notifyNo: no, updatedAt: '2026-12-20T00:00:00.000Z', resultAt: '2026-12-20T00:00:00.000Z',
  files: mergeAttachments([], extractAttachments({ id: uuid(900), decisionFileId: uuid(1), decisionFileName: `${no}_QuyetDinhPheDuyetKQLCNT.pdf`, evalReportFileInfo: JSON.stringify([{ fileId: uuid(10), fileName: 'scan0012.pdf' }]) })) } });
/** Agent giả: trả tệp theo mã; `down` thì như phần mềm hỗ trợ không chạy. */
function fakeAgent() {
  const agent = { down: false, asked: [], files: { [uuid(1)]: pdf(30_000, 0x51), [uuid(10)]: pdf(170_000, 0x52) }, async fetch(url) {
    const id = new URL(url).searchParams.get('fileId'); agent.asked.push(id); if (agent.down) throw new TypeError('Failed to fetch');
    return agent.files[id] ? new Response(agent.files[id], { status: 200, headers: { 'content-type': 'application/pdf' } }) : new Response('{}', { status: 404, headers: { 'content-type': 'application/json' } });
  } };
  return agent;
}
const start = async ({ settings = {}, initial = {}, agent = fakeAgent(), tg = createTelegram({ token: `${Math.floor(Math.random() * 1e9)}:T` }), data = createGoiY({ history: true }), ...more } = {}) => {
  const h = await background({ search: (query) => data.search(query), telegram: tg, agent, initial: { ...WARDS, attachments: attachments(), discoverScope: { province: 'Tỉnh Lâm Đồng', category: 'XL', days: 365 },
    settings: { ...DEFAULT_SETTINGS, readOnlyMode: false, telegramEnabled: true, telegramListen: true, telegramBotToken: tg.token, telegramChatId: ME, telegramGroupChatId: GROUP, ...settings }, ...initial }, ...more });
  const until = (check, what) => h.wait(() => check(), what), ready = () => until(() => h.state.telegramBot?.ready, 'bot sẵn sàng');
  const ask = async (text, expect, more1) => { const before = tg.sent.length; tg.say(text, more1); await until(() => tg.sent.slice(before).some((one) => expect.test(one.text)), `trả lời “${text}” bằng ${expect}: ${tg.sent.slice(before).map((one) => one.text.slice(0, 90)).join(' / ')}`); return tg.sent.slice(before).find((one) => expect.test(one.text)); };
  const end = async () => { await h.send('UPDATE_SETTINGS', { telegramListen: false, readOnlyMode: false }); tg.close(); };
  return { h, tg, agent, data, until, ready, ask, end };
};
const rest = (ms = 40) => new Promise((resolve) => setTimeout(resolve, ms));

test('/baocao kèm mã: máy tìm gói theo mã, tải tệp về thư mục HoSo, gửi từng tệp vào chat kèm chú thích, rồi báo xong', async () => {
  const { h, tg, agent, ask, ready, end } = await start(); await ready();
  const done = await ask(`/baocao ${DONE}`, /^✅/);
  assert.equal(done.text, `✅ Đã gửi 2 tệp của ${DONE} vào Telegram (0,2 MB).\nTệp cũng nằm trên máy tính, thư mục ${FOLDER}.`);
  assert.deepEqual(tg.files.map((file) => [file.chat, file.name, file.size, file.mime, file.replyTo]), [[ME, `${DONE}_scan0012.pdf`, 170_000, 'application/pdf', null], [ME, `${DONE}_QuyetDinhPheDuyetKQLCNT.pdf`, 30_000, 'application/pdf', null]]);
  assert.match(tg.files[0].caption, new RegExp(`^📄 Báo cáo đánh giá · ${DONE} · tệp 1/2\\nSửa chữa hồ chứa nước Đắk Re và Đắk Toa\\nChủ đầu tư: Công ty TNHH MTV Khai thác công trình thủy lợi An Bình\\nTrúng thầu: Liên danh Xây lắp An Bình – Thủy lợi Miền Cao, 9,21 tỷ$`));
  assert.match(tg.files[1].caption, new RegExp(`^📑 Quyết định phê duyệt kết quả · ${DONE} · tệp 2/2\\n`));
  assert.equal(tg.files[0].bytes[100], 0x52, 'đúng nội dung Agent đưa');
  // Tải về máy: hai tệp của Agent vào thư mục HoSo, cộng bảng kê; sổ ghi gói đã tải và đã gửi.
  const saved = h.calls.downloads.map((one) => one.filename); assert.deepEqual(saved, [`GiaoSuCuiBap/HoSo/${DONE}_scan0012.pdf`, `GiaoSuCuiBap/HoSo/${DONE}_QuyetDinhPheDuyetKQLCNT.pdf`, 'GiaoSuCuiBap/HoSo/00 Danh sách báo cáo đã tải.xlsx']);
  const entry = h.state.reportBook[DONE]; assert.deepEqual([entry.files.length, entry.tele.sent, entry.tele.total, entry.folder, entry.winner], [2, 2, 2, FOLDER, 'Liên danh Xây lắp An Bình – Thủy lợi Miền Cao']);
  // Mỗi tệp Agent bị hỏi hai lần: Chrome tải về đĩa, rồi phần mềm đọc để gửi. Không có lần thứ ba.
  assert.deepEqual(agent.asked.sort(), [uuid(1), uuid(1), uuid(10), uuid(10)].sort());
  await rest(); assert.deepEqual(tg.visible().map((one) => one.id), [done.id], 'câu "đang tìm", "đang lấy tệp" đã được xoá, khung chat chỉ còn câu báo xong'); assert.ok(tg.calls.some((call) => call.method === 'sendChatAction' && call.params.action === 'upload_document'));
  assert.deepEqual(h.state.telegramBot.asks, []); assert.equal(h.state.telegramLog.filter((one) => one.kind === 'report').length, 1, 'nhật ký một dòng cho cả gói');
  // Hỏi lại: gói đã nằm trong sổ nên không phải tìm trên e-GP lần nữa.
  const asked = h.calls.dispatched.length; await ask(`báo cáo đánh giá ${DONE}`, /^✅/); assert.equal(h.calls.dispatched.length, asked); assert.equal(tg.files.length, 4); await end();
});
test('Ô “tải xong gửi luôn” đang được đánh dấu: lệnh từ bot vẫn chỉ gửi mỗi tệp một lần, vào đúng chat đã hỏi', async () => {
  const { h, tg, ask, ready, end } = await start({ initial: { reportMeta: { telegram: true } } }); await ready();
  await ask(`/baocao ${DONE}`, /^✅/); await rest(300); assert.deepEqual(tg.files.map((file) => file.name), [`${DONE}_scan0012.pdf`, `${DONE}_QuyetDinhPheDuyetKQLCNT.pdf`]);
  assert.equal(h.state.reportMeta.telegram, true, 'lệnh từ bot không đổi lựa chọn của người dùng'); await end();
});
test('Bấm 📄 kèm số dưới một gói đã có kết quả: lấy tệp luôn, không tìm lại; gói chưa có kết quả thì không có nút', async () => {
  const { h, tg, ask, ready, until, end } = await start(); await ready();
  const list = await ask('/ketqua hồ chứa', /^🔎/); assert.match(list.text, /Bấm 🔔 kèm số để theo dõi gói đó, 📄 kèm số để nhận tệp báo cáo đánh giá\./);
  assert.deepEqual(list.buttons[1].map((one) => one.text), ['📄 1', '📄 2', '📄 3', '📄 4', '📄 5']); assert.match(list.text, new RegExp(`1\\. 🏆 Sửa chữa hồ chứa nước Đắk Re và Đắk Toa[\\s\\S]*?${DONE}`));
  const asked = h.calls.dispatched.length, before = tg.sent.length; tg.press(list, '📄 1'); await until(() => tg.sent.slice(before).some((one) => /^✅/.test(one.text)), 'báo xong');
  assert.equal(h.calls.dispatched.length, asked, 'đã biết trang kết quả của gói thì không hỏi e-GP'); assert.deepEqual(tg.files.map((file) => file.name), [`${DONE}_scan0012.pdf`, `${DONE}_QuyetDinhPheDuyetKQLCNT.pdf`]); assert.equal(tg.answers.at(-1).text, 'Đang lấy tệp…');
  const open = await ask('/mo hồ chứa', /^🔎/); assert.equal(open.buttons.flat().some((one) => one.text.startsWith('📄')), false); assert.doesNotMatch(open.text, /📄/); await end();
});
test('Quên mã, gói chưa có kết quả, mã không có trên e-GP: nói rõ từng chuyện, không gửi tệp nào', async () => {
  const { tg, agent, ask, ready, end } = await start(); await ready();
  assert.equal((await ask('/baocao', /Ghi kèm mã/)).html, EMPTY_REPORT_TEXT);
  const early = await ask(`/baocao ${OPEN}`, /chưa có kết quả/); assert.match(early.text, new RegExp(`^Gói ${OPEN} chưa có kết quả lựa chọn nhà thầu trên e-GP, nên chưa có báo cáo đánh giá để gửi\\.\\n\\n🟢`)); assert.match(early.text, /Đang mời thầu, nộp trước/);
  const none = await ask('/baocao IB2699999999', /Không thấy gói/); assert.equal(none.text, 'Không thấy gói IB2699999999 trên e-GP. Xem lại mã thông báo mời thầu.');
  assert.equal(tg.files.length, 0); assert.equal(agent.asked.length, 0); await end();
});
test('Agent của e-GP không chạy: báo đúng chuyện đó, không gửi gì', async () => {
  const { h, tg, agent, ask, ready, end } = await start(); await ready(); agent.down = true;
  const down = await ask(`/baocao ${DONE}`, /^⚠️/); assert.match(down.text, /^⚠️ Không liên lạc được với phần mềm hỗ trợ e-GP trên máy \(localhost:1234\)/); assert.equal(tg.files.length, 0); assert.equal(h.state.reportBook, undefined);
  assert.equal(agent.asked.length, 1, 'tệp đầu không tải được thì thôi, không thử tệp sau, cũng không thử đọc để gửi'); assert.deepEqual(h.state.telegramBot.asks, []); await end();
});
test('Máy chưa từng mở trang kết quả của gói: mở trang ở tab nền để lấy danh sách tệp rồi tải và gửi; trang chưa đăng tệp thì nói vậy', async () => {
  const result = { id: uuid(900), decisionFileId: uuid(1), decisionFileName: `${DONE}_QuyetDinhPheDuyetKQLCNT.pdf`, evalReportFileInfo: JSON.stringify([{ fileId: uuid(10), fileName: 'scan0012.pdf' }]) }; let answer = result;
  const { h, tg, ask, ready, end } = await start({ initial: { attachments: {} }, page: () => answer }); await ready();
  const done = await ask(`/baocao ${DONE}`, /^✅/); assert.match(done.text, new RegExp(`^✅ Đã gửi 2 tệp của ${DONE} vào Telegram`)); assert.equal(tg.files.length, 2);
  const opened = h.calls.opened.filter((url) => url.includes(`notifyNo=${DONE}`)); assert.equal(opened.length, 1, 'mở trang kết quả đúng một lần: lúc tải; lúc gửi đã biết danh sách tệp'); assert.match(opened[0], /^https:\/\/muasamcong\.mof\.gov\.vn\//);
  assert.equal([...h.tabs.values()].some((tab) => tab.url.includes(`notifyNo=${DONE}`)), false, 'xong thì đóng tab'); assert.equal(h.state.attachments[DONE].files.length, 2);
  // Gói khác, trang kết quả trả lời nhưng chủ đầu tư chưa đăng tệp nào.
  answer = { id: uuid(901), decisionFileId: null, decisionFileName: null, evalReportFileInfo: null }; h.set({ attachments: {}, reportBook: {} });
  const empty = await ask(`/baocao ${DONE}`, /^⚠️/); assert.equal(empty.text, `⚠️ Trang kết quả của ${DONE} chưa có tệp quyết định hay báo cáo đánh giá nào: chủ đầu tư chưa đăng.`); assert.equal(tg.files.length, 2); await end();
});
test('Chrome đang hỏi chỗ lưu mà không ai ở máy: không treo chờ, tệp vẫn tới Telegram, và nói rõ là chưa lưu được vào máy tính', { timeout: 30_000 }, async () => {
  const { h, tg, ask, ready, end } = await start({ askSave: true }); await ready(); const began = Date.now();
  const done = await ask(`/baocao ${DONE}`, /^✅/);
  assert.match(done.text, new RegExp(`^✅ Đã gửi 2 tệp của ${DONE} vào Telegram \\(0,2 MB\\)\\.\\nChưa lưu được vào máy tính: Chrome đang hỏi chỗ lưu cho từng tệp mà không có ai ở máy để bấm Lưu`)); assert.match(done.text, /chrome:\/\/settings\/downloads/);
  assert.equal(tg.files.length, 2); assert.equal(h.calls.cancelled.length, 1, 'huỷ lượt tải đang treo ở hộp Lưu, không bật thêm hộp cho tệp sau'); assert.ok(Date.now() - began < 15_000, 'không chờ hai phút');
  assert.equal(h.state.reportBook, undefined, 'chưa lưu được thì sổ không ghi là đã tải'); await end();
});
test('Trong nhóm: chỉ nhận lệnh có dấu /, tệp vào đúng nhóm và trả lời đúng tin đã hỏi; người lạ bị bỏ qua', async () => {
  const { tg, ask, ready, until, end } = await start(); tg.start(GROUP); await ready();
  const before = tg.sent.length, id = tg.say(`/baocao ${DONE}`, { chat: Number(GROUP) }); await until(() => tg.sent.slice(before).some((one) => /^✅/.test(one.text)), 'báo xong trong nhóm');
  assert.deepEqual(tg.files.map((file) => [file.chat, file.replyTo]), [[GROUP, id], [GROUP, id]]); const done = tg.sent.find((one) => /^✅/.test(one.text)); assert.deepEqual([done.chat, done.replyTo], [GROUP, id]);
  tg.say(`/baocao ${DONE}`, { chat: 999000111 }); tg.say(`báo cáo đánh giá ${DONE}`, { chat: Number(GROUP) }); await rest(300); assert.equal(tg.files.length, 2, 'người lạ, và câu thường trong nhóm, đều không kéo được tệp');
  assert.match((await ask('/giup', /\/baocao/)).text, /\/baocao IB2600123456: gửi tệp báo cáo đánh giá của gói đã có kết quả \(máy tính phải đang nhận câu hỏi\)/); await end();
});
test('Máy khởi động lại giữa chừng hai lần thì thôi, báo lại, không làm kẹt câu hỏi sau; lệnh quá 12 giờ thì bỏ', async () => {
  const stuck = { id: '77', chat: ME, group: false, msg: 5, at: Date.now(), words: DONE, report: { no: DONE, url: 'https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?notifyNo=IB2600810004&step=kqlcnt', name: 'x', investor: '', winner: '', winningPrice: null, awardDate: '' }, tries: 2 };
  const tg = createTelegram({ token: '424242:T' }), { h, until, ask, end } = await start({ tg, initial: { telegramBot: { offset: 0, ready: false, username: '', asks: [stuck], chats: [], status: { state: 'off', at: '', message: '' }, lastAsk: '' } } });
  await until(() => tg.sent.some((one) => /máy khởi động lại giữa chừng hai lần/.test(one.text)), 'báo thôi'); assert.equal(tg.files.length, 0); await until(() => h.state.telegramBot.asks.length === 0, 'bỏ câu kẹt');
  assert.match((await ask('/ketqua hồ chứa', /^🔎/)).text, /đã có kết quả/, 'câu hỏi sau vẫn chạy');
  const old = await ask(`/baocao ${DONE}`, /quá 12 giờ/, { at: Date.now() - 13 * 3_600_000 }); assert.match(old.text, new RegExp(`Lệnh xin báo cáo của ${DONE} gửi lúc .* quá 12 giờ nên bỏ qua`)); assert.equal(tg.files.length, 0); await end();
});
test('Máy đang nghe không phải máy tính (hoặc bản không có phần gửi tệp): nói rõ phải bật ở máy tính; không có nút 📄', async () => {
  const sent = [], answers = [], memory = { telegramBot: null, telegramBotSessions: [{ id: 'abc123', chat: ME, at: Date.now(), words: 'hồ chứa', province: '', side: 'da', stage: 'DONE', total: 1, criteria: { words: 'hồ chứa', phrases: ['hồ chứa'] }, hints: [],
    packs: [{ id: 'TB:1', name: 'Gói thầu số 05', project: 'Sửa chữa hồ An Bình', notifyNo: DONE, url: 'https://muasamcong.mof.gov.vn/x?notifyNo=IB2600810004', stage: 'DONE', side: 'da', winner: 'Công ty TNHH Xây lắp An Bình', winningPrice: 1e9, relevance: { tier: 3 }, sure: true }] }] };
  const local = { async get(defaults) { return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, memory[key] ?? value])); }, async set(patch) { Object.assign(memory, patch); } };
  const settings = { telegramEnabled: true, telegramListen: true, readOnlyMode: false, telegramBotToken: '1:T', telegramChatId: ME };
  const telegram = { async postTelegram(s, text, opts) { sent.push({ text: [].concat(text).join('\n'), opts }); return { ok: true }; }, async ask(token, method, payload) { if (method === 'answerCallbackQuery') answers.push(payload); return { ok: true, result: {} }; } };
  const bot = createBotRuntime({ local, readSettings: async () => settings, telegram, alarms: { create: async () => {}, clear: async () => {} }, discover: { start: async () => ({ ok: false, message: 'không dùng' }), cancel: async () => {} }, follows: {}, hunts: {}, bulletin: async () => '', excel: () => ({}), reports: { fetch: async () => assert.fail('không được tải'), sendNow: async () => assert.fail('không được gửi') }, desktop: false, machine: 'iPad/iPhone' });
  const message = (text, id) => ({ update_id: id, message: { message_id: id, date: Math.floor(Date.now() / 1000), chat: { id: Number(ME), type: 'private' }, text } });
  await bot.receive([message(`/baocao ${DONE}`, 1)], settings); assert.equal(sent.at(-1).text, REPORT_NEEDS_PC_TEXT);
  await bot.receive([{ update_id: 2, callback_query: { id: 'q1', data: 'b:abc123:0', message: { message_id: 9, chat: { id: Number(ME), type: 'private' } } } }], settings);
  assert.match(answers.at(-1).text, /không phải máy tính/); assert.equal(answers.at(-1).show_alert, true);
  await bot.receive([{ update_id: 3, callback_query: { id: 'q2', data: 'v:abc123:all:0', message: { message_id: 9, chat: { id: Number(ME), type: 'private' } } } }], settings);
  assert.equal(sent.at(-1).opts.buttons.flat().some((one) => one.text.startsWith('📄')), false, 'máy không gửi được tệp thì không mời bấm'); assert.doesNotMatch(sent.at(-1).text, /📄/);
  assert.deepEqual(memory.telegramBot.asks, []);
});
