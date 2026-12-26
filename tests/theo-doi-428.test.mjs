/* ============================================================================
 *  4.28.0 — THEO DÕI MỘT GÓI: từ lúc còn nằm trong kế hoạch tới lúc có kết quả
 *
 *  Gói sắp mời thầu chưa có mã thông báo nên nhận ra bằng mã kế hoạch và tên gói. Phần mềm KHÔNG tự hỏi e-GP: chỉ hỏi khi bấm "Kiểm tra ngay", hoặc ghi
 *  luôn khi một lượt tìm bất kỳ gặp lại gói đó. Chạy nguyên background.js; e-GP giả đổi dữ liệu dần như thật.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import * as d from '../GiaoSuCuiBap/lib/discover.js';
import * as p from '../GiaoSuCuiBap/lib/packages.js';
import * as f from '../GiaoSuCuiBap/lib/follow.js';
import { createFollowRuntime } from '../GiaoSuCuiBap/lib/runtime-follow.js';
import { buildHomeSummary } from '../GiaoSuCuiBap/lib/home-summary.js';
import { buildSafeBackupState, sanitizeBackupFeatures } from '../GiaoSuCuiBap/lib/backup.js';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';

const DAY = 86_400_000, iso = (days) => new Date(Date.now() + days * DAY).toISOString();
const WARDS = { wardCatalog: Object.fromEntries(['68', '703', '720', '721'].map((code) => [code, { fetchedAt: new Date().toISOString(), rows: [] }])) };
const started = async (data, words = 'hồ chứa') => {
  const h = await background({ search: (query) => data.search(query), initial: WARDS });
  await h.send('DISCOVER_START', { words, province: 'Lâm Đồng', category: 'XL', days: 365, results: true });
  const job = await h.settled(), packs = () => p.buildPackages(d.buildProjects(h.data, h.job.criteria), h.job.criteria);
  /** Bấm "Kiểm tra ngay" rồi chờ phần mềm trả lại kết quả tìm đang có trên màn hình. */
  const check = async () => { const before = h.calls.dispatched.length, reply = await h.send('DISCOVER_START', { follow: true, focusTab: false }); if (!reply.ok) return { reply };
    await h.wait(() => h.state.followReport && h.job && !h.job.criteria.follow, 'kiểm tra xong'); const list = await h.send('FOLLOW_LIST'), report = h.state.followReport; h.set({ followReport: null });
    return { reply, list, report, asked: h.calls.dispatched.slice(before) }; };
  return { h, job, packs, check };
};
/** Thông báo mời thầu mới của một kế hoạch, đúng hình dạng bản ghi e-GP. */
const publish = (data, plan, name, more = {}) => { const like = data.tenders.find((row) => /step-1/.test(row.stepCode)), row = { ...structuredClone(like), id: `moi-${data.tenders.length}`, notifyId: `moi-${data.tenders.length}`, notifyNo: `IB26009${String(10000 + data.tenders.length)}`, notifyVersion: '00', planNo: plan.planNo, bidName: [name], bidPrice: [4.85e9], investorName: plan.investorName, investorCode: plan.investorCode, procuringEntityName: plan.investorName, procuringEntityCode: plan.investorCode, locations: plan.locations.slice(0, 1), publicDate: iso(-0.2).slice(0, 19), bidCloseDate: iso(12).slice(0, 19), bidOpenDate: iso(12).slice(0, 19), ...more }; data.tenders.push(row); return row; };

test('theo dõi gói SẮP MỜI: có thông báo, đổi hạn nộp, mở thầu, có kết quả — mỗi lần đổi là một tin, kết quả đang xem vẫn nguyên', async () => {
  const data = createGoiY({ history: true }), { h, job, packs, check } = await started(data), soon = packs().find((pack) => pack.project === 'Sửa chữa hồ chứa nước Lộc Thắng' && pack.work);
  assert.deepEqual([soon.stage, soon.notifyNo], ['SOON', '']);
  const added = await h.send('SET_FOLLOW', { on: true, id: soon.id, pack: soon }); assert.equal(added.ok, true); assert.equal(added.follows.length, 1); assert.match(added.message, /^Đã theo dõi/);
  assert.equal((await h.send('SET_FOLLOW', { on: true, id: soon.id, pack: soon })).follows.length, 1, 'bấm hai lần vẫn một mục');

  // Chưa có gì mới: nói đúng như vậy. Một câu hỏi cho cả danh sách theo mã chủ đầu tư, rồi hỏi thêm những gói chưa thấy.
  const quiet = await check(); assert.deepEqual([quiet.report.ok, quiet.report.news, quiet.report.message], [true, 0, 'Đã hỏi e-GP, các gói đang theo dõi chưa có gì mới.']);
  assert.equal(quiet.asked.length, 2); assert.deepEqual(quiet.asked[0].query.filters.find((one) => one.fieldName === 'investorCode').fieldValues, [data.codeOf('Ủy ban nhân dân xã Bảo Lâm 1')]); assert.deepEqual([quiet.asked[1].query.keyWord, quiet.asked[1].query.matchFields], [soon.planNo, ['planNo']], 'chưa thấy theo chủ đầu tư thì hỏi thêm theo mã kế hoạch của gói sắp mời');
  assert.equal(h.job.id, job.id, 'trả lại đúng lượt tìm trước'); assert.equal(packs().length, 16); assert.equal(h.state.discoverKept, null);

  const plan = data.plans.find((row) => row.pname === 'Sửa chữa hồ chứa nước Lộc Thắng'), row = publish(data, plan, 'Gói thầu số 01: Thi công xây dựng công trình');
  publish(data, plan, 'Gói thầu số 02: Giám sát thi công', { bidPrice: [0.12e9], investField: ['TV'] });
  const out = await check(); assert.equal(out.report.message, 'Có 1 tin mới về các gói đang theo dõi.');
  const [entry] = out.list.follows; assert.equal(entry.notifyNo, row.notifyNo, 'nhận đúng gói số 01, không nhầm gói giám sát của cùng kế hoạch'); assert.match(entry.news[0].text, /^Đã mời thầu, nộp trước \d\d:\d\d ngày \d\d\/\d\d\/\d{4}$/); assert.equal(entry.news[0].seen, false);
  assert.deepEqual(entry.ids, [soon.id, `TB:${row.notifyNo}`], 'thẻ gói trong kết quả cũ và mới đều hiện "Đang theo dõi"');

  row.bidCloseDate = iso(16).slice(0, 19); row.notifyVersion = '01';
  assert.match((await check()).list.follows[0].news[0].text, /^Đổi hạn nộp từ \d\d:\d\d ngày .* sang \d\d:\d\d ngày /);
  Object.assign(row, { stepCode: 'notify-contractor-step-2-kqmt', bidCloseDate: iso(-1).slice(0, 19), bidOpenDate: iso(-1).slice(0, 19), notifyVersion: '02' });
  const opened = await check(); assert.equal(f.stageNow(opened.list.follows[0]), 'WAIT'); assert.equal(opened.list.follows[0].opened, true);
  delete row.locations; Object.assign(row, { stepCode: 'notify-contractor-step-4-kqlcnt', statusForNotify: 'DXT', numBidderJoin: 4, winningCode: ['vn9900000123'], winningContractorName: ['Công ty TNHH Xây lắp An Bình'], bidWinningPrice: [4.61e9], decisionDate: iso(-0.1).slice(0, 19), publicDateKqlcnt: iso(-0.05).slice(0, 19) });
  const won = await check(); assert.match(won.list.follows[0].news[0].text, /^Đã có kết quả \d\d\/\d\d\/\d{4}: Công ty TNHH Xây lắp An Bình trúng 4,61 tỷ/); assert.equal(won.list.follows[0].stage, 'DONE');
  // Có kết quả rồi thì thôi hỏi.
  const done = await check(); assert.equal(done.reply.ok, false); assert.match(done.reply.message, /đều đã có kết quả/);
  // Xem rồi thì hết dấu "tin mới"; bỏ theo dõi thì sạch.
  assert.ok((await h.send('CLEAR_FOLLOW_NEWS')).follows[0].news.every((one) => one.seen)); assert.equal((await h.send('SET_FOLLOW', { on: false, id: `TB:${row.notifyNo}` })).follows.length, 0);
  assert.match((await h.send('DISCOVER_START', { follow: true })).message, /Chưa theo dõi gói nào/);
});

test('một lượt tìm thường gặp lại gói đang theo dõi thì cũng thành tin, không phải bấm Kiểm tra', async () => {
  const data = createGoiY(), { h, packs } = await started(data, 'hồ chứa Lộc Thắng'), soon = packs().find((pack) => pack.work); await h.send('SET_FOLLOW', { on: true, pack: soon });
  publish(data, data.plans.find((row) => row.pname === 'Sửa chữa hồ chứa nước Lộc Thắng'), 'Gói thầu số 01: Thi công xây dựng công trình');
  await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); await h.settled();
  const list = await h.send('FOLLOW_LIST'); assert.equal(list.news, 1); assert.equal(list.follows[0].stage, 'OPEN');
  const home = await h.send('HOME_SUMMARY'); assert.deepEqual([home.followCount, home.followNews, home.followed[0].stage], [1, 1, 'OPEN']); assert.match(home.followed[0].news, /^Đã mời thầu/);
});

test('tìm lại y như cũ mà không có gì đổi thì không có tin; bản cũ còn nằm trong kho không thành tin "đổi hạn nộp"', async () => {
  const data = createGoiY(), { h, packs, check } = await started(data), open = packs().find((pack) => pack.stage === 'OPEN' && pack.key); await h.send('SET_FOLLOW', { on: true, pack: open });
  // Cùng một gói đi hai đường: bản rút gọn của lượt tìm, và bản đầy đủ ghi vào kho rồi đối chiếu lại.
  await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); await h.settled(); await new Promise((resolve) => setTimeout(resolve, 60));
  let list = await h.send('FOLLOW_LIST'); assert.deepEqual([list.news, list.follows[0].stage, list.follows[0].closeDate], [0, 'OPEN', open.closeDate]); const stored = h.state.tenders.find((row) => row.notifyNo === open.notifyNo); assert.ok(stored, 'gói đang mời đã vào kho');
  // e-GP gia hạn. "Kiểm tra ngay" thấy bản đính chính; sau đó kho (còn bản cũ) được ghi lại vì một việc khác.
  const row = data.tenders.find((one) => one.notifyNo === open.notifyNo); row.notifyVersion = '01'; row.bidCloseDate = iso(20).slice(0, 19); const moved = await check(); assert.match(moved.list.follows[0].news[0].text, /^Đổi hạn nộp/); const after = moved.list.follows[0].closeDate;
  assert.equal((await h.send('SET_WATCH', { key: stored.key, value: true })).ok, true); await new Promise((resolve) => setTimeout(resolve, 60)); list = await h.send('FOLLOW_LIST'); assert.deepEqual([list.follows[0].news.length, list.follows[0].closeDate, list.follows[0].version], [1, after, '01'], 'bản 00 trong kho không kéo hạn nộp lùi lại');
  const [entry] = f.safeFollows([{ ...list.follows[0], news: [] }]), old = { notifyNo: entry.notifyNo, planNo: entry.planNo, name: entry.name, version: '00', step: 1, closeDate: iso(3) }; assert.equal(f.meetFollow(entry, old).entry, entry); assert.equal(f.meetFollow(entry, { ...old, step: 4, awarded: true, winner: 'Công ty B' }).entry.stage, 'DONE', 'bản cũ hơn nhưng đã có kết quả thì vẫn là tin');
});

test('e-GP không trả lời, hoặc người dùng bấm Dừng: nói là chưa kiểm tra hết, trả lại kết quả cũ, không ghi là đã kiểm tra', async () => {
  const data = createGoiY(); let broken = false; const h = await background({ search: (query) => data.search(query), initial: WARDS, fail: () => (broken ? 'e-GP trả mã 500.' : '') });
  await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); const job = await h.settled(), pack = p.buildPackages(d.buildProjects(h.data, job.criteria), job.criteria)[0];
  await h.send('SET_FOLLOW', { on: true, pack }); const before = (await h.send('FOLLOW_LIST')).follows[0].checkedAt; broken = true;
  await h.send('DISCOVER_START', { follow: true }); await h.wait(() => h.state.followReport && h.job && !h.job.criteria.follow, 'trả lại kết quả');
  assert.match(h.state.followReport.message, /^Chưa kiểm tra hết: /); assert.equal(h.job.id, job.id); assert.ok(h.data.plans.length); assert.equal((await h.send('FOLLOW_LIST')).follows[0].checkedAt, before);
});

test('gói không rõ mã chủ đầu tư thì hỏi đích danh từng mã; câu gộp chưa thấy gói nào thì hỏi thêm gói đó', () => {
  const entry = (n, more = {}) => ({ ids: [`TB:IB260000000${n}`], notifyNo: `IB260000000${n}`, planNo: '', name: `Gói ${n}`, stage: 'OPEN', closeDate: iso(n), news: [], owner: '', ...more });
  const list = f.safeFollows([entry(1), entry(2, { closeDate: iso(-2) }), entry(3, { stage: 'DONE' })]); assert.deepEqual(f.followTasks(list).map((task) => [task.kind, task.query.matchType, task.query.keyWord]), [['one', 'exact', 'IB2600000001'], ['one', 'exact', 'IB2600000002']]);
  const known = f.safeFollows([entry(1, { owner: 'vnz990000001' }), entry(2, { owner: 'vnz990000002', closeDate: iso(-2) }), entry(4)]), [ask, ...rest] = f.followTasks(known); assert.equal(rest.length, 0); assert.equal(ask.owners, 2);
  assert.deepEqual(f.followRest(known, [{ notifyNo: 'IB2600000001' }]).tasks.map((task) => task.phrase), ['IB2600000002', 'IB2600000004'], 'gói đã quá hạn nộp hỏi trước vì dễ có kết quả');
  // Gói sắp mời chưa có mã thông báo: hỏi theo mã kế hoạch của nó.
  const soon = f.safeFollows([{ ids: ['KH:PL2600000007:0'], planNo: 'PL2600000007', name: 'Gói thầu số 01: Thi công', stage: 'SOON' }, { ids: ['KH:PL2600000008:1'], planNo: 'PL2600000008', name: 'Thi công kè', stage: 'SOON', owner: 'vnz990000003' }]);
  assert.deepEqual(f.followTasks(soon.slice(0, 1)).map((task) => [task.kind, task.codes, task.query.matchType, task.query.matchFields]), [['plans', ['PL2600000007'], 'exact', ['planNo']]]); const later = f.followRest(soon, []); assert.deepEqual([later.left, later.tasks.map((task) => [task.kind, task.codes])], [0, [['plans', ['PL2600000007', 'PL2600000008']]]]);
  assert.equal(f.followRest(soon, [{ notifyNo: 'IB2600000009', planNo: 'PL2600000008', name: 'Thi công kè' }]).tasks[0].codes.length, 1, 'gói đã thấy thông báo thì thôi'); assert.equal(f.followRest(f.safeFollows(Array.from({ length: 15 }, (_, i) => ({ ids: [`TB:IB26000001${String(i).padStart(2, '0')}`], notifyNo: `IB26000001${String(i).padStart(2, '0')}`, name: 'Gói', stage: 'OPEN' }))), []).left, 3);
});

test('e-GP báo lỗi với câu gộp theo chủ đầu tư: chuyển sang hỏi đích danh từng gói, vẫn ra tin và vẫn là kiểm tra đủ', async () => {
  const data = createGoiY(), h = await background({ search: (query) => data.search(query), initial: WARDS, fail: (payload) => (payload.query.filters.some((one) => one.fieldName === 'investorCode') && !payload.query.keyWord ? 'e-GP trả mã 500.' : '') });
  await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); const job = await h.settled(), packs = p.buildPackages(d.buildProjects(h.data, job.criteria), job.criteria);
  const open = packs.find((pack) => pack.stage === 'OPEN'), soon = packs.find((pack) => /Lộc Thắng/.test(pack.project) && pack.work); for (const pack of [open, soon]) await h.send('SET_FOLLOW', { on: true, pack });
  publish(data, data.plans.find((row) => row.pname === soon.project), soon.name); const before = h.calls.dispatched.length;
  await h.send('DISCOVER_START', { follow: true }); await h.wait(() => h.state.followReport && h.job && !h.job.criteria.follow, 'trả lại kết quả');
  assert.deepEqual([h.state.followReport.ok, h.state.followReport.message], [true, 'Có 1 tin mới về các gói đang theo dõi.']); assert.deepEqual(h.calls.dispatched.slice(before).map((call) => [call.query.matchType, call.query.matchFields?.[0]]), [[undefined, undefined], ['exact', 'notifyNo'], ['exact', 'planNo']], 'câu gộp hỏng, rồi hỏi theo mã gói, rồi theo mã kế hoạch của gói sắp mời');
  const list = (await h.send('FOLLOW_LIST')).follows; assert.equal(list.find((entry) => /Lộc Thắng/.test(entry.project)).stage, 'OPEN'); assert.equal(h.job.id, job.id);
});

test('nhận đúng gói: so mã thông báo; chưa có mã thì so mã kế hoạch cộng tên hoặc số hiệu gói; bản cũ hơn thì bỏ qua', () => {
  const [entry] = f.safeFollows([{ ids: ['KH:PL2600000001:0'], planNo: 'PL2600000001', name: 'Gói thầu số 04: Thi công xây dựng', stage: 'SOON' }]), row = (more) => ({ notifyNo: 'IB2600000009', planNo: 'PL2600000001', name: 'Gói số 4 - Thi công xây lắp', version: '00', step: 1, closeDate: iso(5), ...more });
  assert.equal(f.sameFollow(entry, row()), true, 'cùng kế hoạch, cùng số hiệu gói'); assert.equal(f.sameFollow(entry, row({ name: 'Gói thầu số 05: Giám sát' })), false); assert.equal(f.sameFollow(entry, row({ planNo: 'PL2600000002' })), false);
  assert.equal(f.sameFollow({ ...entry, single: true }, row({ name: 'Tên khác hẳn' })), true, 'kế hoạch chỉ có một gói');
  const open = f.meetFollow(entry, row()).entry, later = f.meetFollow(open, row({ step: 4, awarded: true, winner: 'Công ty B', winningPrice: 1e9 })).entry; assert.equal(later.stage, 'DONE');
  assert.equal(f.meetFollow(later, row()).entry, later, 'đã có kết quả mà gặp lại bản ghi mời thầu cũ thì không lùi lại');
});

test('danh sách theo dõi đọc từ bộ nhớ và từ tệp sao lưu: chỉ giữ trường biết, đúng kiểu, không quá 60 mục', () => {
  const good = { ids: ['TB:IB2600000001'], notifyNo: 'IB2600000001', name: 'Kè suối', stage: 'OPEN', url: 'https://muasamcong.mpi.gov.vn/x', closeDate: iso(3), news: [{ text: 'Đã mời thầu', at: iso(-1), stage: 'OPEN' }] };
  const read = f.safeFollows([good, good, null, 'rác', { ids: ['../../x'], name: 'x' }, { ids: ['TB:IB2600000002'], name: '' }, { ...good, ids: ['TB:IB2600000003'], notifyNo: '<b>', url: 'javascript:alert(1)', stage: 'LẠ', price: 'abc', step: 99, owner: 'không phải mã', token: 'bí mật' }]);
  assert.equal(read.length, 2); assert.deepEqual([read[1].notifyNo, read[1].url, read[1].stage, read[1].price, read[1].step, read[1].owner, 'token' in read[1]], ['', '', 'KNOWN', null, 4, '', false]);
  assert.equal(f.safeFollows(Array.from({ length: 80 }, (_, i) => ({ ids: [`TB:IB26${String(i).padStart(8, '0')}`], name: 'Gói' }))).length, f.MAX_FOLLOWS); assert.deepEqual(f.safeFollows(undefined), []);
  // Đi trọn một vòng sao lưu rồi khôi phục.
  const state = { settings: DEFAULT_SETTINGS, tenders: [], follows: read }, saved = JSON.parse(JSON.stringify(buildSafeBackupState(state, { templates: [], lastTemplate: null }, DEFAULT_SETTINGS))); assert.deepEqual(sanitizeBackupFeatures(saved).follows, read);
});

test('hồ sơ máy lưu ở trang khác (Tìm gói, Trúng thầu, Soi địa bàn) cũng cập nhật danh sách; không theo dõi gì thì không đọc bộ nhớ', async () => {
  let state = { follows: [] }, reads = 0; const store = { get: async (keys) => { reads++; return Object.fromEntries(Object.entries(keys).map(([key, fallback]) => [key, structuredClone(state[key] ?? fallback)])); }, set: async (patch) => { state = { ...state, ...structuredClone(patch) }; } };
  const runtime = createFollowRuntime({ store, withLock: (work) => work() });
  await runtime.observe({ tenders: [{ notifyNo: 'IB2600000001' }] }); const first = reads; for (let i = 0; i < 5; i++) await runtime.observe({ tenders: [{ notifyNo: 'IB2600000001' }] }); assert.equal(reads, first, 'mỗi lần lưu kho không tốn thêm một lần đọc');
  assert.equal((await runtime.set({ pack: { id: 'TB:IB2600000001', notifyNo: 'IB2600000001', planNo: '', name: 'Thi công kè', stage: 'OPEN', closeDate: iso(4), price: 5e9 } })).ok, true);
  await runtime.observe({ areaScan: { packages: [{ notifyNo: 'IB2600000001', bidName: 'Thi công kè', winnerName: 'Công ty TNHH Xây lắp An Bình', winningPrice: 4.8e9, priceBasis: 5e9, statusForNotify: 'DXT', stepCode: 'notify-contractor-step-4-kqlcnt', winningCode: 'vn9900000123', decisionDate: iso(-1) }, { notifyNo: 'IB2600000777', bidName: 'Gói khác' }] } });
  assert.equal(state.follows[0].stage, 'DONE'); assert.match(state.follows[0].news[0].text, /An Bình trúng/); assert.equal(state.follows.length, 1);
  state.follows = Array.from({ length: f.MAX_FOLLOWS }, (_, i) => ({ ids: [`TB:IB27${String(i).padStart(8, '0')}`], name: 'Gói' })); runtime.forget();
  const full = await runtime.set({ pack: { id: 'TB:IB2600000005', notifyNo: 'IB2600000005', name: 'Thêm' } }); assert.equal(full.ok, false); assert.match(full.message, /tối đa 60 gói/); assert.equal((await runtime.set({ pack: { id: 'lung tung', name: 'x' } })).ok, false);
});

test('trang Hôm nay: tin chưa xem trước, rồi gói đang mời gần hạn, rồi gói sắp mời; không đụng tới các số đếm cũ', () => {
  const now = Date.now(), one = (n, more) => ({ ids: [`TB:IB260000000${n}`], notifyNo: `IB260000000${n}`, name: `Gói ${n}`, stage: 'OPEN', closeDate: iso(n), news: [], ...more });
  const s = buildHomeSummary({ follows: [one(5), one(2), one(3, { stage: 'SOON', closeDate: '' }), one(4, { stage: 'DONE', winner: 'Công ty B', project: 'Kè suối', news: [{ at: iso(-1), stage: 'DONE', text: 'Đã có kết quả', seen: false }] }), one(1, { closeDate: iso(-1) })] }, now);
  assert.deepEqual(s.followed.map((row) => [row.name, row.stage]), [['Kè suối', 'DONE'], ['Gói 2', 'OPEN'], ['Gói 5', 'OPEN'], ['Gói 3', 'SOON'], ['Gói 1', 'WAIT']]); assert.deepEqual([s.followCount, s.followNews, s.followed[0].sub, s.followed[0].news], [5, 1, 'Gói 4', 'Đã có kết quả']);
  assert.deepEqual([buildHomeSummary({}, now).followed, buildHomeSummary({}, now).followCount], [[], 0]);
});
