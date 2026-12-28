/* ============================================================================
 *  4.29.0 — BỘ SĂN THEO TỪ GỢI Ý VÀ GÓI THEO DÕI: tự tìm theo giờ, chỉ nhắn cái MỚI
 *
 *  Chạy nguyên background.js với e-GP giả đổi dữ liệu dần và Telegram giả. Khoá: lượt đầu gửi tổng quan, lượt sau chỉ báo gói mới / đổi hạn / có kết quả; gói cũ
 *  hôm nay mới thấy không bị gọi là mới; kết quả người dùng đang xem vẫn nguyên; người dùng bấm tìm thì bộ săn nhường.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import { createTelegram } from '../tools/test/mock-telegram.mjs';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import * as n from '../GiaoSuCuiBap/lib/hunt-news.js';
import { validateHunt, safeHunts, huntLabel, FOLLOW_HUNT_ID } from '../GiaoSuCuiBap/lib/hunts.js';
import { buildPackages } from '../GiaoSuCuiBap/lib/packages.js';
import { buildProjects } from '../GiaoSuCuiBap/lib/discover.js';
import { takeUntold, safeFollows } from '../GiaoSuCuiBap/lib/follow.js';

const DAY = 86_400_000, NOW = Date.now(), iso = (days) => new Date(NOW + days * DAY).toISOString();
const WARDS = { wardCatalog: Object.fromEntries(['68', '703', '720', '721'].map((code) => [code, { fetchedAt: new Date().toISOString(), rows: [] }])) };
const HUNT = { name: 'Hồ chứa Lâm Đồng', kind: 'words', enabled: true, telegram: true, times: ['06:30'], criteria: { keyword: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365 } };
const start = async ({ settings = {}, data = createGoiY({ history: true }), ...more } = {}) => {
  const tg = createTelegram({ token: `${Math.floor(Math.random() * 1e9)}:T`, chats: ['555666777', '-1001234567890'] });
  const h = await background({ search: (query) => data.search(query), telegram: tg, initial: { ...WARDS, settings: { ...DEFAULT_SETTINGS, readOnlyMode: false, telegramEnabled: true, telegramBotToken: tg.token, telegramChatId: '555666777', ...settings } }, ...more });
  const id = () => h.state.hunts[0].id, idle = () => h.wait(() => !h.state.discover?.aside && !(h.state.telegramOutbox || []).length && h.state.hunts?.[0]?.lastStatus !== 'RUNNING', 'bộ săn chạy xong');
  /** Bấm "Chạy ngay", chờ xong; trả các tin vừa gửi. */
  const run = async (which = id()) => { const before = tg.sent.length, reply = await h.send('RUN_HUNT', { id: which }); await idle(); return { reply, texts: tg.sent.slice(before).map((one) => one.text), hunt: h.state.hunts.find((one) => one.id === which) }; };
  return { h, tg, data, run, idle, id };
};
const publish = (data, plan, name, more = {}) => { const like = data.tenders.find((row) => /step-1/.test(row.stepCode)), n0 = data.tenders.length, row = { ...structuredClone(like), id: `moi-${n0}`, notifyId: `moi-${n0}`, notifyNo: `IB26009${String(10000 + n0)}`, notifyVersion: '00', planNo: plan.planNo, investorCode: plan.investorCode, investorName: plan.investorName, bidName: [name], locations: plan.locations, publicDate: iso(-0.1).slice(0, 19), publicDateKqmt: iso(-0.1).slice(0, 19), bidCloseDate: iso(11).slice(0, 19), bidOpenDate: iso(11).slice(0, 19), ...more }; data.tenders.push(row); return row; };

test('bộ săn theo từ: lượt đầu gửi tổng quan, lượt sau im khi không có gì mới, có gói mời thầu thì báo đúng một tin', async () => {
  const { h, tg, data, run } = await start(); assert.equal((await h.send('SAVE_HUNT', HUNT)).ok, true); assert.ok([...h.alarms.keys()].some((name) => /^gscb-hunt:.*:06:30$/.test(name)), 'đã hẹn giờ');
  const first = await run(); assert.match(first.texts[0], /^✅ Đã bật tự tìm: Hồ chứa Lâm Đồng\n“hồ chứa” ở Lâm Đồng, chạy lúc 06:30 mỗi ngày\.\nHiện có 13 gói: 6 chưa mở, 7 đã mở\. Từ lượt sau chỉ nhắn khi có gói mới/); assert.match(first.hunt.lastMessage, /^13 gói: 6 chưa mở, 7 đã mở\. Lượt đầu/); assert.equal(first.hunt.lastStatus, 'SUCCESS');
  assert.equal(h.state.discover, null, 'không để lại kết quả lạ trên màn hình'); assert.equal(h.state.discoverKept, null);
  const second = await run(); assert.deepEqual(second.texts, []); assert.match(second.hunt.lastMessage, /Không có gì mới\.$/);
  // Gói hôm trước còn nằm trong kế hoạch (Lộc Thắng), hôm nay có thông báo; một gói khác đổi hạn; một gói có kết quả.
  const plan = data.plans.find((row) => row.pname === 'Sửa chữa hồ chứa nước Lộc Thắng'), row = publish(data, plan, 'Gói thầu số 01: Thi công xây dựng công trình');
  const due = data.tenders.find((one) => one.notifyNo === 'IB2600810001'); Object.assign(due, { bidCloseDate: iso(20).slice(0, 19), notifyVersion: '01' });
  const third = await run(); assert.equal(third.texts.length, 1); const [text] = third.texts; assert.match(text, /^🔔 Hồ chứa Lâm Đồng: 2 tin mới\n“hồ chứa” ở Lâm Đồng · \d\d:\d\d ngày \d\d\/\d\d/); assert.match(text, /MỚI MỜI THẦU \(1\)\n1\. 🟢 Sửa chữa hồ chứa nước Lộc Thắng/); assert.match(text, new RegExp(row.notifyNo)); assert.match(text, /ĐỔI HẠN NỘP \(1\)\n2\. 🟢 Sửa chữa, nâng cấp hồ chứa nước Tân Hòa\n.*\nHạn cũ \d\d:\d\d ngày .*, hạn mới /); assert.match(third.hunt.lastMessage, /1 gói mới mời thầu, 1 gói đổi hạn nộp, đã nhắn Telegram\.$/); assert.ok(h.calls.notifications.some((args) => /Bộ săn Hồ chứa Lâm Đồng/.test(args.at(-1).title)));
  delete row.locations; Object.assign(row, { stepCode: 'notify-contractor-step-4-kqlcnt', statusForNotify: 'DXT', numBidderJoin: 4, winningCode: ['vn9900000123'], winningContractorName: ['Công ty TNHH Xây lắp An Bình'], bidWinningPrice: [4.61e9], decisionDate: iso(-0.1).slice(0, 19), publicDateKqlcnt: iso(-0.05).slice(0, 19), notifyVersion: '02' });
  const won = await run(); assert.match(won.texts[0], /VỪA CÓ KẾT QUẢ \(1\)\n1\. 🏆 Sửa chữa hồ chứa nước Lộc Thắng\n.*\nĐã có kết quả .*: Công ty TNHH Xây lắp An Bình trúng 4,61 tỷ/); assert.deepEqual((await run()).texts, [], 'báo rồi thì thôi'); tg.close();
});
test('người dùng muốn được báo cả khi không có gì mới; bộ săn không bật Telegram thì vẫn ghi sổ, không nhắn', async () => {
  const { h, run, tg } = await start({ settings: { telegramDailySummary: true } }); await h.send('SAVE_HUNT', HUNT); await run(); assert.match((await run()).texts[0], /^✔️ Hồ chứa Lâm Đồng\n.*\nĐã tìm xong, không có gói mới\. Đang theo 13 gói\.$/);
  const [hunt] = h.state.hunts; await h.send('SAVE_HUNT', { ...hunt, telegram: false }); const silent = await run(); assert.deepEqual(silent.texts, []); assert.equal(silent.hunt.lastStatus, 'SUCCESS'); tg.close();
});
test('đổi từ khoá, tỉnh hay khoảng giá thì sổ cũ hết giá trị; đổi giờ, đổi tên thì không', async () => {
  const { h, run, tg } = await start(); await h.send('SAVE_HUNT', HUNT); await run(); const [hunt] = h.state.hunts; await h.send('SAVE_HUNT', { ...hunt, name: 'Tên khác', times: ['07:00', '16:00'] }); assert.deepEqual((await run()).texts, []);
  await h.send('SAVE_HUNT', { ...h.state.hunts[0], criteria: { ...hunt.criteria, side: 'chua', minPrice: '20 tỷ' } }); const again = await run(); assert.match(again.texts[0], /Đã bật tự tìm: Tên khác/); assert.match(again.texts[0], /Hiện có \d gói: \d chưa mở\./); assert.doesNotMatch(again.texts[0], /ĐÃ MỞ THẦU/); assert.equal(h.calls.dispatched.at(-1).query.filters.some((one) => one.fieldValues?.includes('notify-contractor-step-4-kqlcnt') && h.calls.dispatched.at(-1).label.includes('bước 1')), false);
  await h.send('DELETE_HUNT', { id: hunt.id }); assert.equal(h.state.hunts.length, 0); tg.close();
});
test('kết quả đang xem trên màn hình không mất khi bộ săn chạy; trang mở giữa lúc đó vẫn thấy kết quả cũ kèm dòng "bộ săn đang chạy"', async () => {
  let block = false; const { h, tg, run, id } = await start({ hold: () => block }); await h.send('DISCOVER_START', { words: 'kè', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); const shown = await h.settled(); await h.send('SAVE_HUNT', HUNT);
  block = true; await h.send('RUN_HUNT', { id: id() }); await h.wait(() => h.job?.aside, 'bộ săn chiếm lượt'); const view = await h.send('GET_DISCOVER_STATE', {}); assert.equal(view.job.id, shown.id); assert.ok(view.data.plans.length); assert.deepEqual([view.other.kind, view.other.label], ['hunt', 'Hồ chứa Lâm Đồng']); assert.match(view.other.message, /Đang hỏi e-GP/); assert.equal('queryBatch' in view.job, false);
  const light = await h.send('GET_DISCOVER_STATE', { have: shown.id }); assert.deepEqual([light.same, 'data' in light], [true, false], 'khỏi gửi lại cả danh sách'); assert.equal((await h.send('GET_DISCOVER_STATE', { have: shown.id, revision: light.revision })).unchanged, true);
  assert.equal((await h.send('EXPORT_DISCOVER_XLSX', { mode: 'goi' })).ok, true); assert.match(h.calls.downloads.at(-1).filename, /-ke-/i, 'Excel lấy từ kết quả đang xem, không phải của bộ săn');
  // Người dùng bấm tìm: bộ săn nhường, lượt của người dùng chạy ngay, bộ săn được hẹn chạy lại.
  block = false; const mine = await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); assert.equal(mine.ok, true, mine.message); const job = await h.settled(); assert.equal(job.id, mine.id); assert.equal(job.aside, undefined); assert.equal(h.state.hunts[0].lastStatus, 'QUEUED'); assert.match(h.state.hunts[0].lastMessage, /nhường/); assert.ok(h.alarms.has(`gscb-hunt-wait:${id()}`));
  assert.equal(tg.sent.length, 0); await h.alarm(`gscb-hunt-wait:${id()}`); await h.wait(() => tg.sent.length > 0 && !h.job?.aside, 'chạy lại'); assert.match(tg.sent[0].text, /Đã bật tự tìm/); assert.equal(h.job.id, mine.id, 'xong thì trả lại kết quả của người dùng'); void run; tg.close();
});
test('phần nền bị tắt đúng lúc bộ săn vừa xong: mở lại thì làm nốt, không mất tin, không nhắn hai lần', async () => {
  const { h, tg, run } = await start(); await h.send('SAVE_HUNT', HUNT); await run(); const before = tg.sent.length;
  // Dựng lại đúng tình trạng bị tắt: lượt đã chốt nhưng chưa giao kết quả, chưa trả lại chỗ.
  const job = { id: 'do-dang', aside: { kind: 'hunt', id: h.state.hunts[0].id, label: 'x' }, status: 'SUCCESS', criteria: { phrases: ['hồ chứa'], wide: ['hồ'], provinces: [], province: '', category: 'XL', days: 365 }, queryBatch: [], steps: [{ status: 'OK', got: 1 }], results: true };
  h.set({ discover: job, discoverData: { id: 'do-dang', plans: [], tenders: [{ key: 'TB', notifyNo: 'IB2600999999', version: '00', name: 'Sửa chữa hồ chứa nước Mới Tinh', step: 1, planNo: '', price: 9e9, closeDate: iso(9), publicDate: iso(-0.2), provinceCodes: ['68'], location: 'Lâm Đồng', investor: 'UBND xã', source: 'egp', by: [0] }], dropped: [] } });
  await h.send('GET_DISCOVER_STATE', {}); await h.wait(() => tg.sent.length > before, 'tin của lượt dở'); assert.match(tg.sent.at(-1).text, /Mới Tinh/); assert.equal(h.state.discover, null); h.set({ discover: job, discoverData: { id: 'do-dang', plans: [], tenders: [], dropped: [] } }); await h.send('GET_DISCOVER_STATE', {}); await new Promise((resolve) => setTimeout(resolve, 30)); assert.equal(tg.sent.length, before + 1, 'cùng một lượt không báo hai lần'); tg.close();
});
test('e-GP hỏng: bộ săn báo lỗi một lần, chạy lại được thì báo hồi phục; không ghi sổ bừa', async () => {
  let broken = false; const { h, tg, run } = await start({ fail: () => (broken ? 'e-GP trả mã 500.' : '') }); await h.send('SAVE_HUNT', HUNT); await run(); const memory = JSON.stringify(h.state.huntMemory); broken = true;
  const bad = await run(); assert.equal(bad.hunt.lastStatus, 'ERROR'); assert.match(bad.texts[0], /^⚠️ Bộ săn lỗi: Hồ chứa Lâm Đồng/); assert.deepEqual((await run()).texts, []); assert.equal(JSON.stringify(h.state.huntMemory), memory); broken = false; assert.match((await run()).texts[0], /^✅ Bộ săn chạy lại bình thường/); tg.close();
});
test('nhà mạng chặn Telegram đúng lúc bộ săn chạy: gói mới nằm trong sổ chờ, có mạng là tới, không bị coi là đã báo rồi bỏ', async () => {
  const { h, tg, data, id } = await start(); await h.send('SAVE_HUNT', HUNT); const finish = () => h.wait(() => !h.state.discover?.aside && h.state.hunts[0].lastStatus !== 'RUNNING', 'xong'); await h.send('RUN_HUNT', { id: id() }); await finish(); await h.wait(() => !(h.state.telegramOutbox || []).length, 'gửi xong');
  tg.setMode('blocked'); publish(data, data.plans.find((row) => row.pname === 'Sửa chữa hồ chứa nước Lộc Thắng'), 'Gói thầu số 01: Thi công xây dựng công trình'); const before = tg.sent.length; await h.send('RUN_HUNT', { id: id() }); await finish(); await h.wait(() => h.state.telegramOutbox?.[0]?.tries > 0, 'đã thử gửi'); assert.ok(h.alarms.has('gscb-telegram-retry')); assert.equal(tg.sent.length, before);
  tg.setMode(''); h.set({ telegramOutbox: h.state.telegramOutbox.map((one) => ({ ...one, next: 0 })) }); await h.alarm('gscb-telegram-retry'); assert.match(tg.sent.at(-1).text, /Lộc Thắng/); assert.equal(h.state.telegramOutbox.length, 0); assert.match(h.state.telegramLog.find((one) => !one.ok).message, /không tới được Telegram\. Tin được giữ lại/); tg.close();
});
test('đặt lịch ngay trên kết quả đang xem: lượt chạy đầu chỉ báo cái mới; bấm lần nữa là sửa bộ cũ, không đẻ thêm', async () => {
  const { h, tg, data, run } = await start(); assert.match((await h.send('SAVE_DISCOVER_DAILY', {})).message, /Tìm một lượt/); await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); const shown = await h.settled();
  const made = await h.send('SAVE_DISCOVER_DAILY', { times: '06:15, 17:00' }); assert.deepEqual([made.ok, made.updated, made.telegram, made.hunt.times], [true, false, true, ['06:15', '17:00']]); assert.equal(made.message, 'Đã đặt: mỗi ngày lúc 06:15, 17:00 tự tìm “hồ chứa” ở Lâm Đồng.'); assert.deepEqual((await run()).texts, [], 'vừa đọc danh sách xong thì khỏi gửi lại'); assert.equal(h.job.id, shown.id);
  publish(data, data.plans.find((row) => row.pname === 'Sửa chữa hồ chứa nước Lộc Thắng'), 'Gói thầu số 01: Thi công xây dựng công trình'); assert.match((await run()).texts[0], /1 tin mới/); const again = await h.send('SAVE_DISCOVER_DAILY', { times: '05:45' }); assert.deepEqual([again.updated, h.state.hunts.length, h.state.hunts[0].times], [true, 1, ['05:45']]); assert.deepEqual((await run()).texts, []); tg.close();
});
test('gửi danh sách đang hiện: đúng bộ lọc, nhiều gói thì kèm Excel đủ danh sách; chưa nối Telegram thì chỉ chỗ cài', async () => {
  const { h, tg } = await start(); assert.match((await h.send('DISCOVER_TO_TELEGRAM', { mode: 'goi' })).message, /Chưa có kết quả/); await h.send('DISCOVER_START', { words: 'hồ chứa, kè', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); await h.settled();
  const all = await h.send('DISCOVER_TO_TELEGRAM', { mode: 'goi', side: '', stage: '', sort: 'relevance' }); assert.equal(all.ok, true); assert.match(tg.sent[0].text, /^🔎 “hồ chứa” \(cả “hồ”\) hoặc “kè” ở Lâm Đồng\n\d+ gói: \d+ chưa mở, \d+ đã mở\nLấy từ e-GP lúc/); if (tg.files.length) { assert.match(tg.files[0].name, /\.xlsx$/); assert.match(all.message, /kèm tệp Excel/); }
  const before = tg.sent.length, open = await h.send('DISCOVER_TO_TELEGRAM', { mode: 'goi', side: 'chua', stage: 'OPEN', minPrice: 10e9 }); assert.match(tg.sent[before].text, /Đang lọc: Đang mời thầu/); assert.doesNotMatch(tg.sent[before].text, /ĐÃ MỞ THẦU|7,9 tỷ/); assert.match(open.message, /^Đã gửi \d+ gói vào Telegram\.$/);
  // Công tắc gửi tự động đang tắt thì nút bấm tay vẫn gửi được.
  h.set({ settings: { ...h.state.settings, telegramEnabled: false } }); assert.equal((await h.send('DISCOVER_TO_TELEGRAM', { mode: 'goi', side: 'chua' })).ok, true); tg.setMode('blocked'); const blocked = await h.send('DISCOVER_TO_TELEGRAM', { mode: 'goi' }); assert.deepEqual([blocked.ok, blocked.queued, blocked.reason], [false, false, 'blocked']); const none = await h.send('DISCOVER_TO_TELEGRAM', { mode: 'goi', minPrice: 9e14 }); assert.deepEqual([none.ok, 'reason' in none], [false, false], 'danh sách trống không phải lỗi đường truyền');
  h.set({ settings: { ...h.state.settings, telegramBotToken: '' } }); assert.equal((await h.send('DISCOVER_TO_TELEGRAM', {})).needsSetup, true); h.set({ settings: { ...h.state.settings, readOnlyMode: true } }); assert.match((await h.send('DISCOVER_TO_TELEGRAM', {})).message, /khóa chỉnh sửa/); tg.close();
});
test('chia sẻ, chép danh sách: đúng danh sách đang hiện, chữ thường, vừa một tin nhắn; không cần bot và không gọi tới Telegram', async () => {
  const { h, tg } = await start(); assert.match((await h.send('DISCOVER_SHARE_TEXT', { mode: 'goi' })).message, /Chưa có kết quả/); await h.send('DISCOVER_START', { words: 'hồ chứa, kè, kênh, đập', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); await h.settled();
  h.set({ settings: { ...h.state.settings, telegramBotToken: '', telegramChatId: '', readOnlyMode: true } }); const calls = tg.calls.length, all = await h.send('DISCOVER_SHARE_TEXT', { mode: 'goi', side: '', stage: '', sort: 'relevance' }); assert.equal(all.ok, true); assert.ok(all.count > 10 && all.text.length <= 3500, `${all.count} gói, ${all.text.length} chữ`);
  assert.match(all.text, new RegExp(`^🔎 “hồ chứa”[^\\n]*ở Lâm Đồng\\n${all.count} gói: `)); assert.doesNotMatch(all.text, /<\/?[a-z]+[ >]|&(?:amp|lt|gt|quot);|tệp Excel|\(1\/\d\)/); assert.match(all.text, /\n1\. (?:🟢|🟡)/); assert.match(all.text, /IB26\d{8}/); const left = [...all.text.matchAll(/Còn (\d+) gói/g)].reduce((sum, one) => sum + Number(one[1]), 0), listed = (all.text.match(/^\d+\. /gm) || []).length; assert.equal(listed + left, all.count, 'gói không kể ra thì phải nói là còn bao nhiêu');
  const open = await h.send('DISCOVER_SHARE_TEXT', { mode: 'goi', side: 'chua', stage: 'OPEN' }); assert.match(open.text, /Đang lọc: Đang mời thầu/); assert.doesNotMatch(open.text, /ĐÃ MỞ THẦU/); assert.equal((await h.send('DISCOVER_SHARE_TEXT', { mode: 'goi', minPrice: 9e14 })).ok, false); assert.equal(tg.calls.length, calls); tg.close();
});
test('nối thêm máy: bot gửi dòng "token#Chat ID" vào đúng chat riêng; nơi nhận là nhóm thì không gửi; token không nằm lại trong sổ chờ hay nhật ký', async () => {
  const { h, tg } = await start(), token = h.state.settings.telegramBotToken; assert.equal((await h.send('TELEGRAM_PAIR')).ok, true); const [sent] = tg.sent.slice(-1); assert.equal(sent.chat, '555666777'); assert.ok(sent.text.includes(`\n${token}#555666777\n`)); assert.ok(sent.html.includes(`<code>${token}#555666777</code>`), 'chạm vào là chép được cả dòng');
  const count = tg.sent.length, kept = () => JSON.stringify([h.state.telegramOutbox || [], h.state.telegramLog || []]); h.set({ settings: { ...h.state.settings, telegramGroupChatId: '-1001234567890' } }); await h.send('TELEGRAM_PAIR'); assert.deepEqual(tg.sent.slice(count).map((one) => one.chat), ['555666777'], 'không gửi thêm vào nhóm');
  tg.setMode('blocked'); const no = await h.send('TELEGRAM_PAIR'); assert.deepEqual([no.ok, no.reason], [false, 'blocked']); assert.equal((h.state.telegramOutbox || []).length, 0); assert.ok(!kept().includes(token)); tg.setMode('');
  h.set({ settings: { ...h.state.settings, telegramChatId: '-1001234567890' } }); const group = await h.send('TELEGRAM_PAIR'); assert.equal(group.ok, false); assert.match(group.message, /cả nhóm đều thấy/); assert.equal(tg.sent.length, count + 1);
  h.set({ settings: { ...h.state.settings, telegramChatId: '' } }); assert.equal((await h.send('TELEGRAM_PAIR')).needsSetup, true); h.set({ settings: { ...h.state.settings, telegramChatId: '555666777', readOnlyMode: true } }); assert.match((await h.send('TELEGRAM_PAIR')).message, /khóa chỉnh sửa/); tg.close();
});
test('gói đang theo dõi: tự kiểm tra theo giờ, có tin thì nhắn; lượt tìm nào gặp lại cũng nhắn; mỗi tin một lần', async () => {
  const { h, tg, data } = await start(); await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); const shown = await h.settled(), soon = buildPackages(buildProjects(h.data, shown.criteria), shown.criteria).find((pack) => pack.project === 'Sửa chữa hồ chứa nước Lộc Thắng' && pack.work); await h.send('SET_FOLLOW', { on: true, pack: soon });
  const set = await h.send('SAVE_FOLLOW_DAILY', { on: true, times: '07:15' }); assert.deepEqual([set.ok, set.hunt.id, set.hunt.times, set.telegram], [true, FOLLOW_HUNT_ID, ['07:15'], true]); assert.deepEqual((await h.send('TELEGRAM_STATUS')).followDaily.times, ['07:15']); await h.send('SAVE_FOLLOW_DAILY', { on: true, times: '08:00' }); assert.equal(h.state.hunts.length, 1);
  const check = async () => { const before = tg.sent.length; await h.alarm(`gscb-hunt:${FOLLOW_HUNT_ID}:08:00`); await h.wait(() => !h.job?.aside && h.state.hunts[0].lastStatus !== 'RUNNING' && !(h.state.telegramOutbox || []).length, 'kiểm tra xong'); await new Promise((resolve) => setTimeout(resolve, 20)); return tg.sent.slice(before).map((one) => one.text); };
  assert.deepEqual(await check(), []); assert.match(h.state.hunts[0].lastMessage, /chưa có gì mới/); assert.equal(h.job.id, shown.id);
  const plan = data.plans.find((row) => row.pname === 'Sửa chữa hồ chứa nước Lộc Thắng'), row = publish(data, plan, 'Gói thầu số 01: Thi công xây dựng công trình'); const [text, ...rest] = await check(); assert.equal(rest.length, 0); assert.match(text, /^🔔 Gói đang theo dõi có tin mới\n\n🟢 Sửa chữa hồ chứa nước Lộc Thắng\nGói thầu số 01: Thi công xây dựng công trình\nĐã mời thầu, nộp trước/); assert.deepEqual(await check(), []);
  // Đổi hạn, và lần này người dùng tự tìm chứ không phải bộ săn.
  Object.assign(row, { bidCloseDate: iso(17).slice(0, 19), notifyVersion: '01' }); const before = tg.sent.length; await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); await h.settled(); await h.wait(() => tg.sent.length > before, 'nhắn đổi hạn'); assert.match(tg.sent.at(-1).text, /Đổi hạn nộp từ .* sang/);
  await h.send('SAVE_FOLLOW_DAILY', { on: false }); assert.equal(h.state.hunts.length, 0); assert.equal((await h.send('TELEGRAM_STATUS')).followDaily, null); tg.close();
});
test('không có gói nào cần kiểm tra thì bộ săn gói theo dõi ghi là xong, không phải lỗi; tắt nhắn gói theo dõi thì im', async () => {
  const { h, tg } = await start({ settings: { telegramFollowNews: false } }); await h.send('SAVE_HUNT', { id: FOLLOW_HUNT_ID, name: 'Theo dõi', kind: 'follow', telegram: true, times: ['07:00'] }); const reply = await h.send('RUN_HUNT', { id: FOLLOW_HUNT_ID }); assert.equal(reply.ok, true); assert.deepEqual([h.state.hunts[0].lastStatus, h.state.hunts[0].lastMessage], ['SUCCESS', 'Chưa theo dõi gói nào.']); assert.equal(tg.sent.length, 0); tg.close();
});
test('nhắc hạn nộp cho gói theo dõi chưa từng nằm trong kho; gói đã có trong kho thì không nhắc hai lần', async () => {
  const entry = (no, hours) => ({ ids: [`TB:${no}`], notifyNo: no, name: `Thi công kè ${no}`, stage: 'OPEN', closeDate: new Date(NOW + hours * 3_600_000).toISOString(), news: [] }); const { h, tg } = await start(); h.set({ follows: [entry('IB2600000001', 20), entry('IB2600000002', 24 * 9), entry('IB2600000003', 20)], tenders: [{ key: 'k3', notifyNo: 'IB2600000003', bidName: 'Trong kho', watchlisted: true, closeDate: new Date(NOW + 20 * 3_600_000).toISOString() }] });
  await h.alarm('gscb-deadlines'); await h.wait(() => tg.sent.length >= 2, 'hai tin nhắc'); await new Promise((resolve) => setTimeout(resolve, 20)); assert.equal(tg.sent.length, 2); assert.ok(tg.sent.some((one) => /^⏰ Gói đang theo dõi sắp đóng thầu\n\n🟢 Thi công kè IB2600000001/.test(one.text))); await h.alarm('gscb-deadlines'); await new Promise((resolve) => setTimeout(resolve, 20)); assert.equal(tg.sent.length, 2, 'một mốc chỉ nhắc một lần'); tg.close();
});

/* ------------------------------------------------------------------ phần thuần tính toán --- */
const pack = (id, more = {}) => ({ id, name: `Thi công kè ${id}`, planNo: 'PL2600000001', stage: 'OPEN', side: 'chua', closeDate: iso(5), relevance: { tier: 5 }, price: 5e9, ...more });
test('so với sổ: nhận ra gói vừa chuyển từ kế hoạch sang mời thầu; gói đã xong từ lâu mà hôm nay mới thấy thì chỉ ghi sổ', () => {
  const first = n.compareHunt(null, [pack('KH:PL2600000001:0', { name: 'Thi công kè suối', stage: 'SOON', closeDate: null })], { now: NOW - DAY, sig: 's' }); assert.deepEqual([first.first, first.news.length, first.memory.items.length], [true, 0, 1]);
  const next = n.compareHunt(first.memory, [pack('TB:IB2600000001', { name: 'Thi công kè suối' }), pack('TB:IB2600000002', { planNo: '', stage: 'DONE', side: 'da', date: iso(-300) }), pack('TB:IB2600000003', { planNo: '', stage: 'DONE', side: 'da', date: iso(-1) }), pack('TB:IB2600000004', { planNo: 'PL2600000009', stage: 'KNOWN', side: '', decisionDate: iso(-200) }), pack('TB:IB2600000005', { planNo: 'PL2600000008', stage: 'KNOWN', side: '', decisionDate: iso(-3) })], { now: NOW, sig: 's', job: 'j2' });
  assert.deepEqual(next.news.map((one) => [one.type, one.pack.id]), [['open', 'TB:IB2600000001'], ['soon', 'TB:IB2600000005'], ['result', 'TB:IB2600000003']]); assert.equal(next.news[0].before.stage, 'SOON'); assert.equal(next.memory.items.length, 5, 'bỏ mã KH cũ, ghi đủ năm gói');
  assert.deepEqual(n.compareHunt(next.memory, [], { now: NOW, sig: 's', job: 'j2' }).repeated, true); assert.equal(n.compareHunt(next.memory, [pack('TB:IB2600000001')], { now: NOW, sig: 'khác', job: 'j3' }).first, true); assert.equal(n.newsText(next.news), '1 gói mới mời thầu, 1 gói mới trong kế hoạch, 1 gói vừa có kết quả');
  // Hôm nay e-GP trả thiếu một gói rồi mai trả lại: không phải gói mới.
  const short = n.compareHunt(next.memory, [], { now: NOW, sig: 's', job: 'j4' }); assert.deepEqual(n.compareHunt(short.memory, [pack('TB:IB2600000001', { name: 'Thi công kè suối' })], { now: NOW + DAY, sig: 's', job: 'j5' }).news, []);
});
test('sổ hỏng, sổ đầy; chỉ báo gói đúng từ, không lẫn gói tư vấn, đúng nhóm đã chọn', () => {
  for (const bad of [null, 5, {}, { at: 'x', items: [] }, { at: 1, items: 'x' }]) assert.equal(n.safeMemory(bad), null); assert.equal(n.safeMemory({ at: 1, items: [null, [5], ['a', 1, 2, 3, 'x']] }).items.length, 1);
  const full = n.compareHunt(null, Array.from({ length: 700 }, (_, i) => pack(`TB:${i}`)), { now: NOW }); assert.equal(full.memory.items.length, n.REMEMBER_MAX); assert.ok(JSON.stringify(full.memory).length < 80_000, `${JSON.stringify(full.memory).length} byte`);
  const list = [pack('a'), pack('b', { relevance: { tier: 1 } }), pack('c', { aside: true }), pack('d', { stage: 'DONE', side: 'da' }), pack('e', { stage: 'KNOWN', side: '' }), pack('f', { price: 1e9 }), pack('g', { price: null })]; assert.deepEqual(n.wantedPacks(list, { side: 'chua', minPrice: 3e9 }).map((one) => one.id), ['a', 'e', 'g']); assert.deepEqual(n.wantedPacks(list, {}).map((one) => one.id), ['a', 'd', 'e', 'f', 'g']);
});
test('bộ săn kế hoạch: lượt đầu tổng quan, sau đó chỉ báo kế hoạch chưa từng thấy', () => {
  const plan = (id) => ({ planNo: id }), first = n.comparePlans(null, [plan('PL1'), plan('PL2')], { now: NOW, job: 'a', sig: 's' }); assert.deepEqual([first.first, first.news], [true, []]); const next = n.comparePlans(first.memory, [plan('PL2'), plan('PL3')], { now: NOW, job: 'b', sig: 's' }); assert.deepEqual(next.news.map((one) => one.planNo), ['PL3']); assert.equal(n.comparePlans(next.memory, [plan('PL9')], { job: 'b', sig: 's' }).repeated, true);
});
test('kiểm bộ săn: từ gợi ý bắt buộc có, gói theo dõi không cần tiêu chí, khoảng thời gian lạ về một năm; bản cũ vẫn đọc được', () => {
  assert.equal(validateHunt({ name: 'x', kind: 'words', criteria: { province: 'Lâm Đồng' } }).field, 'keyword'); assert.equal(validateHunt({ name: 'x', kind: 'words', criteria: { keyword: 'kè', days: 17 } }).hunt.criteria.days, 365); assert.equal(validateHunt({ name: 'x', kind: 'words', criteria: { keyword: 'kè', days: 0 } }).hunt.criteria.days, 0); assert.deepEqual(validateHunt({ name: 'x', kind: 'follow' }).hunt.criteria, {});
  const [old] = safeHunts([{ id: 'cu', name: 'Cũ', kind: 'tbmt', criteria: { province: 'Lâm Đồng' } }]); assert.equal(old.kind, 'tbmt'); assert.match(huntLabel(old), /TBMT/); assert.equal(huntLabel(validateHunt({ name: 'x', kind: 'words', criteria: { keyword: 'kè', province: 'Tỉnh Lâm Đồng', side: 'chua' } }).hunt), '“kè” · Tỉnh Lâm Đồng · chỉ gói chưa mở thầu');
});
test('tin của gói theo dõi: chỉ nhắn tin ghi từ bản này, mỗi tin một lần, tin quá ba ngày thì thôi', () => {
  const [entry] = safeFollows([{ ids: ['TB:IB2600000001'], notifyNo: 'IB2600000001', name: 'Kè', stage: 'OPEN', news: [{ at: iso(-0.1), text: 'Mới', stage: 'OPEN', told: false }, { at: iso(-9), text: 'Cũ', stage: 'OPEN', told: false }, { at: iso(-0.2), text: 'Bản trước ghi', stage: 'OPEN' }] }]);
  const taken = takeUntold([entry], NOW); assert.deepEqual(taken.rows.map((row) => row.texts), [['Mới']]); assert.deepEqual(takeUntold(taken.follows, NOW).rows, []); assert.equal(taken.follows[0].news.length, 3, 'tin vẫn còn để xem trong phần mềm');
});
