/* ============================================================================
 *  4.30.0 — ĐỌC HỒ SƠ NHÀ THẦU: chạy nguyên background.js với e-GP giả biết lọc theo mã số thuế
 *
 *  Phần tính toán có bài riêng (nang-luc-nha-thau-430). Ở đây kiểm việc hỏi e-GP: hỏi đúng câu, gom đủ trang, tìm tên dự án cho gói tên chung chung, không làm mất kết quả đang xem,
 *  hỏng một phần thì giữ phần đọc được và nói rõ còn ai, bộ săn báo kết quả rồi mới báo năng lực.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import * as f from '../GiaoSuCuiBap/lib/firms.js';
import * as d from '../GiaoSuCuiBap/lib/discover.js';
import * as p from '../GiaoSuCuiBap/lib/packages.js';

const data = createGoiY({ firms: true }), MINE = data.who.minh[0], WORDS = 'hồ chứa, đập, khoan phụt';
const settings = (more = {}) => ({ settings: { readOnlyMode: false, capability: { taxCode: MINE }, ...more } });
const open = async ({ search = {}, source = data, initial = {}, ...rest } = {}) => {
  const h = await background({ search: (query) => source.search(query, search), initial: { ...settings(), ...initial }, ...rest });
  const started = await h.send('DISCOVER_START', { words: WORDS, province: 'Lâm Đồng', category: 'XL', days: 0, results: true }); assert.equal(started.ok, true, started.message);
  await h.settled(); return h;
};
const packsOf = (h) => p.buildPackages(d.buildProjects(h.data, h.job.criteria), h.job.criteria);
const assess = (h, view, more = {}) => f.assessFirms({ packs: packsOf(h), criteria: h.job.criteria, target: 15e9, ...view, ...more });
/** Đọc hồ sơ các nhà thầu còn thiếu rồi chờ xong. */
const read = async (h, codes) => { const reply = await h.send('READ_FIRMS', { codes }); assert.equal(reply.ok, true, reply.message); await h.wait(() => h.job?.id !== reply.id && !h.state.discoverKept, 'đọc xong hồ sơ nhà thầu'); return h.send('GET_FIRMS'); };
const firmCalls = (h) => h.calls.dispatched.filter((call) => call.query.filters.some((filter) => filter.fieldName === 'winningCode'));

test('đọc đủ hồ sơ: hỏi gộp theo mã số thuế, gom đủ gói, biết tên dự án của gói chỉ ghi "Thi công xây dựng"; kết quả đang xem vẫn nguyên', async () => {
  const h = await open(), before = JSON.stringify([h.job.id, h.data]), first = await h.send('GET_FIRMS');
  assert.deepEqual([first.ok, first.own, Object.keys(first.book).length], [true, MINE, 0]);
  const quick = assess(h, first); assert.ok(quick.firms.length >= 5); assert.ok(quick.firms.every((firm) => !firm.read), 'chưa đọc thì ghi là tạm tính'); assert.equal(quick.toRead[0], MINE);
  const view = await read(h, quick.toRead), full = assess(h, view), of = (key) => full.firms.find((firm) => firm.code === data.who[key][0]);
  assert.equal(JSON.stringify([h.job.id, h.data]), before, 'danh sách gói đang xem không bị thay'); assert.deepEqual([full.toRead, view.report.left, view.report.ok], [[], [], true]);
  // Câu hỏi: năm nhà thầu một câu, chỉ gói đã có kết quả, chỉ xây lắp và hỗn hợp, từ năm năm trước.
  const calls = firmCalls(h), values = (call, name) => call.query.filters.find((filter) => filter.fieldName === name).fieldValues; assert.deepEqual(calls.map((call) => values(call, 'winningCode').length), [5, quick.toRead.length - 5]);
  assert.deepEqual([values(calls[0], 'stepCode'), values(calls[0], 'investField')], [['notify-contractor-step-4-kqlcnt'], ['XL', 'HON_HOP']]); assert.equal(calls[0].query.filters.find((filter) => filter.fieldName === 'publicDate').from, f.sinceOf(5));
  // Bến Đò: chín gói đường không tính là cùng hạng mục, nhưng có trong tổng số gói xây lắp; gói "Thi công xây dựng" nhận ra nhờ tên dự án.
  const ben = of('ben'); assert.deepEqual([ben.count, ben.solo, ben.joint, ben.all.count, ben.share], [2, 1, 1, 11, 18]); assert.ok(ben.same.some((row) => row.name === 'Gói thầu số 04: Thi công xây dựng' && row.project === 'Sửa chữa, nâng cấp hồ chứa nước Đạ Khai'));
  // Mây Trắng chưa từng trúng một mình: tên suy ra từ hai liên danh, gói 61 tỷ không chứng minh đủ năng lực.
  assert.deepEqual([of('may').name, of('may').solo, of('may').fit.why], ['Công ty Cổ phần Hạ tầng Mây Trắng', 0, 'joint']); assert.deepEqual([of('caoNguyen').grade.id, of('caoNguyen').fit.state, of('caoNguyen').rank], ['manh', 'du', 1]); assert.equal(of('doi').fit.why, 'young'); assert.equal(of('phut').fit.state, 'thieu');
  assert.equal(of('dong'), undefined, 'nhà thầu chỉ làm ở Đồng Nai không lọt vào danh sách Lâm Đồng'); assert.equal(of('lanh'), undefined, 'gói duy nhất đã hơn năm năm'); assert.ok(full.own.count >= 3);
  // Lần sau mở lại khỏi hỏi e-GP: sổ nằm trên máy.
  const again = await h.send('GET_FIRMS'); assert.deepEqual(Object.keys(again.book).sort(), Object.keys(view.book).sort()); assert.equal(firmCalls(h).length, 2);
});

test('e-GP không nhận nhiều mã một lúc: tự hỏi lại từng nhà thầu, kết quả y như nhau', async () => {
  const one = await open(), many = await open({ search: { winners: 2 } }), strip = (view) => Object.fromEntries(Object.entries(view.book).map(([code, entry]) => [code, [entry.whole, entry.rows.map((row) => row.no).sort()]]));
  const codes = assess(one, await one.send('GET_FIRMS')).toRead, a = await read(one, codes), b = await read(many, codes);
  assert.deepEqual(strip(b), strip(a)); assert.deepEqual(firmCalls(many).map((call) => call.query.filters.find((filter) => filter.fieldName === 'winningCode').fieldValues.length), [5, codes.length - 5, ...Array(codes.length - (codes.length - 5 === 1 ? 1 : 0)).fill(1)]);
});

test('rớt mạng giữa chừng: giữ phần đọc được, nói rõ còn nhà thầu nào, lần sau chỉ đọc phần còn thiếu', async () => {
  let broken = true; const h = await open({ fail: (payload) => (broken && payload.query.filters.some((filter) => filter.fieldName === 'winningCode' && filter.fieldValues.length < 5) ? 'Mạng rớt.' : '') }), codes = assess(h, await h.send('GET_FIRMS')).toRead;
  const view = await read(h, codes); assert.deepEqual(view.report.left, codes.slice(5)); assert.equal(view.report.ok, false); assert.match(view.report.message, /còn 1 nhà thầu chưa đọc hết/); assert.equal(Object.keys(view.book).length, 5);
  const left = assess(h, view).toRead; assert.deepEqual(left, codes.slice(5)); broken = false; assert.equal(assess(h, await read(h, left)).toRead.length, 0);
});

test('đang đọc mà bấm Dừng, hoặc bấm tìm lượt khác: phần đọc được vẫn vào sổ, lượt tìm mới chạy ngay', async () => {
  let hold = false; const h = await open({ hold: (payload) => hold && payload.query.filters.some((filter) => filter.fieldName === 'winningCode' && filter.fieldValues.length < 5) }), codes = assess(h, await h.send('GET_FIRMS')).toRead, kept = h.job.id; hold = true;
  const go = async () => { const reply = await h.send('READ_FIRMS', { codes }); assert.equal(reply.ok, true); await h.wait(() => h.job.qi === 1, 'câu thứ hai đang treo'); return reply; };
  await go(); const during = await h.send('GET_DISCOVER_STATE', { have: kept }); assert.deepEqual([during.other.kind, during.other.step, during.other.steps, during.other.firms, during.same], ['firms', 2, 2, codes.length, true]);
  await h.send('CANCEL_DISCOVER'); await h.wait(() => h.job?.id === kept, 'trả lại kết quả đang xem'); assert.equal(Object.keys((await h.send('GET_FIRMS')).book).length, 5);
  await h.send('CLEAR_DATA'); assert.deepEqual(h.state.firmBook, {}, 'xoá dữ liệu thì sổ cũng xoá'); hold = false;
  const again = await open({ hold: (payload) => payload.query.filters.some((filter) => filter.fieldName === 'winningCode' && filter.fieldValues.length < 5) }), codes2 = assess(again, await again.send('GET_FIRMS')).toRead;
  await again.send('READ_FIRMS', { codes: codes2 }); await again.wait(() => again.job.qi === 1, 'câu thứ hai đang treo'); const next = await again.send('DISCOVER_START', { words: 'kè', province: 'Lâm Đồng', category: 'XL', days: 365, results: true });
  assert.equal(next.ok, true, next.message); await again.settled(); assert.deepEqual(again.job.criteria.phrases, ['kè']); assert.equal(Object.keys(again.state.firmBook).length, 5, 'năm nhà thầu đọc xong trước khi nhường vẫn được ghi');
});

test('đang khoá chỉnh sửa thì không đọc; không có mã hợp lệ thì nói rõ; chưa tìm gì thì chưa có gì để đánh giá', async () => {
  const locked = await open(); await locked.set({ settings: { ...locked.state.settings, readOnlyMode: true } }); assert.match((await locked.send('READ_FIRMS', { codes: [MINE] })).message, /khóa chỉnh sửa/); assert.equal(firmCalls(locked).length, 0);
  const h = await open(); assert.match((await h.send('READ_FIRMS', { codes: ['abc', ''] })).message, /Chưa có mã số thuế/); const blank = await background({ search: () => [] }); assert.equal((await blank.send('GET_FIRMS')).ok, false);
});

test('Excel: mỗi nhà thầu một dòng, có trang gói dẫn chứng; đúng bộ lọc đang chọn', async () => {
  const h = await open(); await read(h, assess(h, await h.send('GET_FIRMS')).toRead);
  assert.deepEqual(await h.send('EXPORT_FIRMS_XLSX', { target: 15e9, fit: 'du' }), { ok: true }); await h.wait(() => h.calls.downloads.length > 0, 'tải tệp'); assert.match(h.calls.downloads[0].filename, /^GiaoSuCuiBap\/Nang-luc-nha-thau-.+\.xlsx$/);
  assert.match((await h.send('EXPORT_FIRMS_XLSX', { text: 'không có ai tên này' })).message, /Không có nhà thầu nào/);
  const share = await h.send('FIRMS_SHARE_TEXT', { target: 15e9 }); assert.match(share.text, /Năng lực nhà thầu: “hồ chứa”, “đập”, “khoan phụt” ở Lâm Đồng/); assert.match(share.text, /cần một hợp đồng cùng hạng mục từ 7,5 tỷ \(50%\)/); assert.match(share.text, /không phải xác suất trúng thầu/); assert.ok(share.text.length <= 3500); assert.doesNotMatch(share.text, /<\/?\w+>|undefined|NaN|null/);
});

test('bộ săn đang chạy mà người dùng bấm đọc hồ sơ: bộ săn nhường rồi tự chạy lại; kết quả đang xem vẫn nguyên', async () => {
  let block = false; const h = await open({ hold: () => block }), kept = h.job.id, codes = assess(h, await h.send('GET_FIRMS')).toRead;
  await h.send('SAVE_HUNT', { name: 'Kè', kind: 'words', enabled: true, telegram: false, times: ['06:30'], criteria: { keyword: 'kè', province: 'Lâm Đồng', category: 'XL', days: 365 } }); block = true; await h.send('RUN_HUNT', { id: h.state.hunts[0].id }); await h.wait(() => h.job?.aside?.kind === 'hunt', 'bộ săn chiếm lượt'); block = false;
  const reply = await h.send('READ_FIRMS', { codes }); assert.equal(reply.ok, true, reply.message); await h.wait(() => h.job?.id === kept && !h.state.discoverKept, 'đọc xong, trả lại kết quả'); assert.equal(Object.keys((await h.send('GET_FIRMS')).book).length, codes.length); assert.equal(h.state.hunts[0].lastStatus, 'QUEUED'); assert.ok([...h.alarms.keys()].some((name) => name.startsWith('gscb-hunt-wait:')), 'bộ săn được hẹn chạy lại');
});
