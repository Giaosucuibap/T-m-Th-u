/* ============================================================================
 *  4.26.0 — TÌM THEO TỪ GỢI Ý: từ vài chữ và một tỉnh ra dự án → kế hoạch → gói thầu
 *
 *  Chạy nguyên background.js với các mô-đun thật; chỉ Chrome là giả, e-GP là bộ tìm giả BIẾT LỌC (tools/test/mock-goi-y.mjs).
 *  Ba điều e-GP chưa có bằng chứng thật (hỏi theo danh sách mã kế hoạch, hỏi có dấu, trả lỗi giữa chừng) đều thử cả lúc chạy đúng lẫn sai.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background, source } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import * as d from '../GiaoSuCuiBap/lib/discover.js';
import { rememberPlanNames, PLAN_NAMES_KEPT } from '../GiaoSuCuiBap/lib/runtime-discover.js';
import { spreadWords } from '../GiaoSuCuiBap/lib/trade-words.js';
import { createExportRuntime } from '../GiaoSuCuiBap/lib/runtime-export.js';
import { droppedHtml, notesFor } from '../GiaoSuCuiBap/lib/discover-view.js';
import { projectOf } from '../GiaoSuCuiBap/lib/text-match.js';

const small = createGoiY(), large = createGoiY({ fillers: 700 });
const run = async (words, { data = small, codes = 1, accents = 1, start = {}, ...rest } = {}) => {
  const h = await background({ search: (query) => data.search(query, { codes, accents }), ...rest });
  const started = await h.send('DISCOVER_START', { words, province: 'Lâm Đồng', category: 'XL', days: 365, ...start });
  assert.equal(started.ok, true, started.message);
  const job = await h.settled();
  return { h, job, projects: d.buildProjects(h.data, job.criteria) };
};
/** Một từ KHÔNG có từ rộng hơn, cho đúng bốn câu hỏi và sáu dự án: các bài về thứ tự bước, về lỗi giữa chừng dễ đếm. */
const PLAIN = 'chứa';
const names = (projects) => projects.map((project) => project.name);
const asked = (h) => h.calls.dispatched.map((p) => `${p.mode} ${p.query.matchType || '-'} ${p.query.keyWord || '-'}`);

test('gõ "hồ chứa" ở Lâm Đồng: ra mọi dự án hồ, kể cả tên chỉ ghi "hồ Cây Dầu"; gói tên chung chung vẫn nằm đúng kế hoạch của nó', async () => {
  const { h, job, projects } = await run('hồ chứa');
  assert.equal(job.status, 'SUCCESS', job.message);
  assert.deepEqual(names(projects), ['Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', 'Cải tạo hồ chứa nước Tân Rai và khu tưới', 'Thay thế cống lấy nước hồ Cây Dầu', 'Sửa chữa hồ chứa nước Lộc Thắng',
    'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', 'Khoan phụt chống thấm đập hồ Phước Lợi', 'Sửa chữa, nâng cấp hồ chứa nước Tân Lệ', 'Sửa chữa hồ chứa nước Đắk Re và Đắk Toa']);
  // Gói đang mời thầu đứng trước, cùng giai đoạn thì tên ghi đúng "hồ chứa" đứng trước; hồ ở Đồng Nai, Quảng Ngãi không lọt vào; Bình Thuận cũ (mã tỉnh 721) có mặt.
  assert.deepEqual(projects.map((p) => p.stage), ['OPEN', 'OPEN', 'OPEN', 'SOON', 'SOON', 'SOON', 'WAIT', 'DONE']);
  assert.ok(projects.every((p) => p.relevance.tier === 5)); assert.deepEqual(projects.map((p) => p.relevance.wide ? p.relevance.phrase : ''), ['', '', 'hồ', '', '', 'hồ', '', '']);
  // "Gói thầu số 04: Thi công xây dựng" không có chữ "hồ chứa" nào: chỉ nối được nhờ mã kế hoạch.
  const tanHoa = projects[0].plans[0];
  assert.deepEqual(tanHoa.items.map((item) => [item.name, item.tender?.notifyNo || '', item.work]), [['Gói thầu số 04: Thi công xây dựng', small.tenders[0].notifyNo, true],
    ['Gói thầu số 05: Tư vấn giám sát thi công xây dựng', small.tenders[1].notifyNo, false], ['Gói thầu số 06: Bảo hiểm công trình', '', false]]);
  assert.equal(projects[0].total, 38_400_000_000 + 920_000_000 + 110_000_000);
  assert.equal(projects[0].closing, tanHoa.items[0].tender.closeDate, 'hạn nộp gần nhất trong các gói đang mời');
  // Duyệt từ 700 ngày trước, ngoài 12 tháng: thấy qua tên gói, tên dự án hỏi thêm theo mã.
  assert.equal(projects[1].plans[0].how, 'linked');
  assert.equal(projects.at(-1).tenders[0].winner, 'Liên danh Xây lắp An Bình – Thủy lợi Miền Cao');
  assert.deepEqual(asked(h).slice(0, 4), ['khlcnt all-0 hồ chứa', 'khlcnt all-0 hồ', 'tbmt all-0 hồ chứa', 'tbmt all-0 hồ'], 'cụm rõ hỏi trước, từ rộng hỏi kèm');
  assert.deepEqual(asked(h).slice(4).map((q) => q.split(' ').slice(0, 2).join(' ')), ['khlcnt any-0', 'tbmt any-0'], 'rồi hai câu theo mã kế hoạch, hết sáu lượt hỏi');
  const tinh = h.calls.dispatched[0].query.filters.find((f) => f.fieldName === 'locations.provCode').fieldValues;
  assert.deepEqual([...tinh].sort(), ['68', '703', '720', '721'], 'kèm mã cũ của Lâm Đồng, Đắk Nông, Bình Thuận');
});

/** Thêm vào e-GP giả một kế hoạch có hai gói xây lắp: chỉ gói số 01 có chữ "hồ chứa" trong tên thông báo mời thầu. */
function withSiblings({ ageDays = 60 } = {}) {
  const data = createGoiY(), [plan] = data.plans, [first] = data.tenders, at = new Date(Date.now() - ageDays * 86_400_000).toISOString().slice(0, 19);
  const row = { ...structuredClone(plan), id: 'anh-em', planNo: 'PL2600777001', planNoStand: 'PL2600777001-00', name: 'Kế hoạch lựa chọn nhà thầu dự án Hồ chứa nước Thử Nghiệm', pname: 'Hồ chứa nước Thử Nghiệm', haveBidNotNotify: 0, decisionDate: at, bidCloseDate: at, publicDate: at,
    bidName: ['Gói thầu số 01: Thi công cụm đầu mối hồ chứa nước Thử Nghiệm', 'Gói thầu số 02: Thi công đường quản lý vận hành', 'Gói thầu số 03: Tư vấn giám sát'], bidPrice: [30e9, 8e9, 5e8], investField: ['XL', 'TV'], locations: Array(3).fill(plan.locations[0]) };
  data.plans.push(row);
  const notice = (n, name, price) => data.tenders.push({ ...structuredClone(first), id: `anh-em-${n}`, notifyId: `anh-em-${n}`, notifyNo: `IB260077700${n}`, notifyNoStand: `IB260077700${n}-00`, bidNo: `BP260077700${n}`, planNo: row.planNo, bidName: [name], bidPrice: [price] });
  notice(1, 'Gói thầu số 01: Thi công cụm đầu mối hồ chứa nước Thử Nghiệm', 30e9); notice(2, 'Gói thầu số 02 : Thi công đường quản lý, vận hành công trình', 8e9);
  return data;
}
const siblings = (projects) => projects.find((project) => project.name === 'Hồ chứa nước Thử Nghiệm').plans[0].items.map((item) => item.tender?.notifyNo || '');

test('thấy một gói rồi vẫn hỏi tiếp các gói cùng kế hoạch: gói anh em tên chung chung không bị ghi nhầm là "chưa thấy thông báo"', async () => {
  const data = withSiblings(), { h, projects } = await run(PLAIN, { data });
  assert.deepEqual(siblings(projects), ['IB2600777001', 'IB2600777002', ''], 'gói số 02 ghép được theo số hiệu gói dù tên thông báo viết hơi khác');
  assert.equal(h.calls.dispatched.length, 4, 'vẫn bốn lượt hỏi: thêm mã vào câu hỏi có sẵn, không thêm câu');
  // Kế hoạch duyệt đã lâu, chỉ thấy qua tên gói: các gói cùng mã kế hoạch cũng phải ra.
  assert.deepEqual(siblings((await run(PLAIN, { data: withSiblings({ ageDays: 900 }) })).projects), ['IB2600777001', 'IB2600777002', '']);
  // e-GP không hiểu câu hỏi theo mã: đối chiếu qua danh sách gói của cả tỉnh, cũng phải ra.
  assert.deepEqual(siblings((await run(PLAIN, { data, codes: 2 })).projects), ['IB2600777001', 'IB2600777002', '']);
});

test('gói lấy tạm từ kho trên máy được hỏi lại e-GP: hết lượt không còn dòng nào là bản cũ', async () => {
  const data = withSiblings(), first = await run('hồ chứa', { data }), tenders = first.h.state.tenders.map((t) => ({ ...t, price: 1 }));
  assert.ok(tenders.length >= 4, 'gói đang mời đã vào kho');
  const { h, projects } = await run('hồ chứa', { data, initial: { tenders, planNames: first.h.state.planNames } });
  assert.ok(h.data.tenders.length > 0); assert.deepEqual(h.data.tenders.filter((row) => row.source === 'kho').map((row) => row.name), []);
  assert.deepEqual(siblings(projects), ['IB2600777001', 'IB2600777002', '']); assert.ok(projects.every((project) => project.tenders.every((tender) => tender.price !== 1)), 'giá là giá e-GP vừa trả, không phải giá cũ trong kho');
});

test('số hiệu gói: chỉ lấy số đứng đầu tên, giữ cả chữ XL, TV', () => {
  const cases = { 'Gói thầu số 04: Thi công xây dựng': '4', 'Gói thầu số 4 Thi công xây dựng': '4', 'Số 17 - Thi công xây dựng công trình': '17', 'Gói thầu XL-01: Thi công': 'xl1', 'Gói số XL01: Thi công': 'xl1', 'Gói TV 02 Giám sát': 'tv2', 'Gói thầu 10: Bảo hiểm': '10',
    'Thi công 3 kênh nhánh': '', 'Gói thầu xây lắp tuyến kênh N1': '', 'Gói thầu số 10.2: Thi công': '', 'Sửa chữa hồ số 5': '', '': '' };
  for (const [name, number] of Object.entries(cases)) assert.equal(d.packNumber(name), number, name);
  // TV-01 và XL-01 khác nhau; hai gói cùng số thì không đoán.
  const project = (packs, notice) => d.buildProjects({ plans: [{ key: 'k', planNo: 'PL2600000009', version: '00', project: 'Hồ A', topic: '', name: '', investor: 'B', location: '', packages: packs, packageCount: packs.length, fields: [], how: 'words' }],
    tenders: [{ key: 't', notifyNo: 'IB2600000009', version: '00', planNo: 'PL2600000009', name: notice, project: '', step: 1, closeDate: '2099-01-01', source: 'egp', how: 'words' }] }, { phrases: ['hồ'] })[0].plans[0];
  assert.deepEqual(project(['Gói thầu TV-01: Giám sát', 'Gói thầu XL-01: Thi công'], 'Gói thầu XL-01: Thi công xây dựng hồ A').items.map((item) => Boolean(item.tender)), [false, true]);
  const twice = project(['Gói thầu số 01: Thi công', 'Gói thầu số 01: Thiết bị'], 'Gói thầu số 01: Thi công và thiết bị'); assert.deepEqual([twice.items.some((item) => item.tender), twice.extra.length], [false, 1]);
});

test('gói đang mời thầu vào kho kèm tên dự án, chấm điểm được; không tạo lượt quét, không báo động, không nhắn Telegram', async () => {
  const { h } = await run(PLAIN), kho = h.state.tenders;
  assert.equal(kho.length, 3, 'chỉ gói còn hạn nộp');
  const goi = kho.find((t) => t.notifyNo === small.tenders[0].notifyNo);
  assert.equal(goi.projectName, 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa');
  assert.equal(goi.filterState, 'MATCH');
  assert.ok(goi.score >= 70, `điểm ${goi.score}: tên gói chung chung nhưng dự án là hồ chứa`);
  assert.equal(h.state.runs, undefined); assert.equal(h.calls.notifications.length, 0); assert.equal(h.state.telegramLog, undefined);
  assert.equal(h.job.kept, true); assert.equal([...h.alarms.keys()].some((name) => name.startsWith('gscb-timeout:')), false, 'hẹn giờ canh lượt đã dọn');
});

test('gói TBMT quét ở trang khác, tên chung chung: có tên dự án nhờ kế hoạch máy đã gặp', async () => {
  const { h } = await run('hồ chứa'), before = h.state;
  assert.ok(Object.keys(before.planNames).length >= 6);
  h.set({ tenders: [], activeRun: null });
  const raw = { ...small.tenders[0], notifyNo: 'IB2600899999', id: 'moi', notifyId: 'moi', bidName: ['Gói thầu số 07: Thi công xây dựng'] };
  await h.send('INGEST_CAPTURE', { records: [raw], url: 'https://muasamcong.mpi.gov.vn/x', pageUrl: 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection' }, 77);
  const row = h.state.tenders.find((t) => t.notifyNo === 'IB2600899999');
  assert.equal(row?.projectName, 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa');
});

test('từ ngắn bị lẫn ("kè" trùng "Kế hoạch"): hỏi lại đúng dấu, không mất kè duyệt từ gần một năm trước', async () => {
  const { h, job, projects } = await run('kè', { data: large });
  assert.equal(job.status, 'SUCCESS'); assert.deepEqual(job.uncovered, []);
  assert.deepEqual(names(projects), ['Kè chống sạt lở suối Đạ Lây', 'Kè bờ tả sông La Ngà đoạn qua trung tâm xã']);
  assert.deepEqual(asked(h).slice(0, 3), ['khlcnt all-0 kè', 'tbmt all-0 kè', 'khlcnt all-1 kè']);
  assert.equal(h.calls.dispatched[0].maxPages, d.STEP_PAGES.quick, 'câu không dấu chỉ đọc 2 trang, không cày 700 kế hoạch lẫn');
  // Lần sau máy nhớ là e-GP hiểu câu hỏi có dấu: "cống" không có gói nào thì tin là không có, không đọc lại hàng trăm gói "Thi công".
  assert.ok(h.state.discoverMemo.sharpAt > 0);
  await h.send('DISCOVER_START', { words: 'cống', province: 'Lâm Đồng', category: 'XL', days: 365 });
  const second = await h.settled();
  assert.equal(second.status, 'SUCCESS'); assert.deepEqual(names(d.buildProjects(h.data, second.criteria)), ['Thay thế cống lấy nước hồ Cây Dầu']);
  assert.ok(second.steps.every((step) => step.kind !== 'full'));
});

test('tìm hai từ một lúc: câu "kè" giữ cả hồ chứa cũng không bị coi là e-GP trả thiếu', async () => {
  const { job, projects } = await run('hồ chứa, kè', { data: large });
  assert.equal(job.steps.find((step) => step.kind === 'sharp').verdict, 'ok');
  assert.equal(job.steps.some((step) => step.kind === 'spread'), false); assert.equal(job.status, 'SUCCESS');
  assert.equal(projects.length, 10, 'sáu dự án "hồ chứa", hai dự án chỉ ghi "hồ", hai dự án kè');
});

test('e-GP không hiểu câu hỏi có dấu: hỏi thêm các cụm hay gặp, nói rõ là chưa đọc hết, lần sau khỏi hỏi lại cách đó', async () => {
  for (const accents of [2, 3]) {
    const { h, job, projects } = await run('kè', { data: large, accents });
    assert.deepEqual(names(projects), ['Kè chống sạt lở suối Đạ Lây', 'Kè bờ tả sông La Ngà đoạn qua trung tâm xã'], `accents=${accents}`);
    assert.equal(job.steps.find((step) => step.kind === 'sharp').verdict, accents === 2 ? 'weak' : 'same');
    assert.deepEqual(job.steps.filter((step) => step.kind === 'spread').map((step) => step.phrase), spreadWords('kè'));
    assert.equal(job.status, 'PARTIAL', 'không được báo là đã tìm hết');
    assert.deepEqual(job.uncovered.map((row) => [row.step, row.phrase, row.total]), [['plans', 'kè', 712]]);
    if (accents !== 2) continue;
    assert.ok(h.state.discoverMemo.sharpBadAt > 0);
    await h.send('DISCOVER_START', { words: 'kè', province: 'Lâm Đồng', category: 'XL', days: 365 });
    assert.equal((await h.settled()).steps.some((step) => step.kind === 'sharp'), false);
  }
});

test('từ rộng ra hơn 180 kế hoạch: hỏi gói mời thầu của 180 kế hoạch liên quan nhất, mới nhất, và nói rõ phần chưa hỏi tới', async () => {
  const data = createGoiY(), [plan] = data.plans, stamp = (i) => new Date(Date.now() - (i + 1) * 86_400_000).toISOString().slice(0, 19);
  for (let i = 0; i < 200; i++) data.plans.push({ ...structuredClone(plan), id: `rong-${i}`, planNo: `PL26005${String(10000 + i)}`, planNoStand: `PL26005${String(10000 + i)}-00`, name: `Kế hoạch lựa chọn nhà thầu dự án Cứng hóa tuyến nội đồng số ${i}`, pname: `Cứng hóa tuyến nội đồng số ${i}`,
    decisionDate: stamp(i), bidCloseDate: stamp(i), publicDate: stamp(i), bidName: ['Gói thầu số 01: Thi công xây dựng'], bidPrice: [2e9], investField: ['XL'], locations: [plan.locations[0]] });
  const { h, job, projects } = await run('tuyến nội đồng', { data }), linked = h.calls.dispatched.filter((p) => p.mode === 'tbmt' && p.query.matchType === 'any-0');
  assert.equal(projects.length, 200); assert.equal(linked.length, 6); assert.ok(linked[0].query.keyWord.includes('PL2600510000') && !linked.some((p) => p.query.keyWord.includes('PL2600510199')), 'mới nhất trước');
  assert.equal(job.status, 'PARTIAL'); assert.deepEqual(job.uncovered.map((row) => [row.step, row.read, row.total]), [['codes', 180, 200]]);
  assert.match(notesFor(job, projects).map((note) => note.html).join(' '), /Có 200 kế hoạch khớp, phần mềm mới hỏi gói mời thầu của 180 kế hoạch/); assert.match((await exported(h.state)).spec.exportInfo.coverage, /Gói mời thầu của các kế hoạch xếp sau/);
});

test('từ hai chữ trở lên bị lẫn mà e-GP không hiểu câu có dấu: đọc tiếp tới trần rồi nói rõ còn bao nhiêu', async () => {
  const { h, job } = await run('thi công', { data: large, accents: 2, start: { days: 0 } });
  const plans = job.steps.filter((step) => step.step === 'plans').map((step) => step.kind);
  assert.deepEqual(plans, ['quick', 'sharp', 'full']);
  assert.ok(h.calls.dispatched.every((p) => p.maxPages <= d.STEP_PAGES.area));
  assert.ok(job.uncovered.some((row) => row.step === 'plans' && row.read === d.STEP_PAGES.plans * 50 && row.total > row.read));
});

test('e-GP không hiểu câu hỏi theo danh sách mã: tự phát hiện, đối chiếu qua danh sách gói của cả tỉnh, nhớ cho lần sau', async () => {
  const { h, job, projects } = await run('hồ chứa', { codes: 2 });
  assert.equal(job.steps.find((step) => step.step === 'links').verdict, 'broken', 'thiếu mã đối chứng');
  assert.equal(job.steps.at(-1).step, 'area');
  assert.equal(projects[0].plans[0].items[0].tender?.notifyNo, small.tenders[0].notifyNo, 'vẫn nối được gói đang mời thầu');
  // Hỏi gộp không ra tên dự án thì hỏi đích danh từng mã (cách đã chạy thật).
  assert.ok(asked(h).includes(`khlcnt exact ${small.plans[8].planNo}`)); assert.ok(names(projects).includes('Cải tạo hồ chứa nước Tân Rai và khu tưới'));
  assert.equal(h.state.discoverMemo.broken, true);
  h.calls.dispatched.length = 0;
  await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365 });
  const second = await h.settled();
  assert.equal(second.steps.some((step) => step.step === 'links'), false, 'bảy ngày tới khỏi thử lại cách hỏng');
  assert.equal(second.steps.some((step) => step.step === 'area'), true);
});

test('e-GP lặng lẽ bỏ qua bộ lọc mã, trả mọi thứ: chỉ nhận bản ghi mang đúng mã đã hỏi', async () => {
  const { h, projects } = await run(PLAIN, { codes: 3 });
  assert.equal(projects.length, 6);
  const codes = new Set(projects.flatMap((p) => p.plans.map((plan) => plan.planNo)));
  assert.ok(h.data.tenders.every((t) => codes.has(t.planNo)));
});

test('không có dự án nào đúng cả cụm thì tìm nới, và ghi rõ đó là gần đúng', async () => {
  const { job, projects } = await run('kè suối Tà Lài');
  assert.deepEqual(job.criteria.relaxed, ['kè']);
  assert.deepEqual(projects.map((p) => [p.name, p.relevance.tier]), [['Kè chống sạt lở suối Đạ Lây', 1], ['Kè bờ tả sông La Ngà đoạn qua trung tâm xã', 1]]);
});

test('bản ghi bị loại: đúng từ mà khác tỉnh có suất riêng, không bị hàng trăm thứ trùng chữ không dấu lấn mất; câu sau nhận lại thì thôi báo là bị loại', async () => {
  // e-GP trả lẫn: 60 kế hoạch không liên quan đứng trước, rồi mới tới hồ chứa của tỉnh khác.
  const named = large.plans.filter((row) => /hồ chứa/i.test(row.name)), noise = large.plans.filter((row) => !named.includes(row) && row.locations[0].provCode === '68').slice(-60);
  const { h, job, projects } = await run('hồ chứa', { search: (query, payload) => (payload.mode === 'khlcnt' && query.matchType === 'all-0' ? [...noise, ...named] : small.search(query, { codes: 1, accents: 2 })) });
  const { dropped } = h.data, near = dropped.filter((row) => row.type === 'near');
  assert.equal(noise.length, 60); assert.ok(job.droppedCount >= 60, 'đếm đủ, kể cả phần không giữ lại để xem');
  assert.equal(dropped.filter((row) => row.type === 'noise').length, 30); assert.ok(near.some((row) => /Cầu Mới/.test(row.name) && row.why === 'Khác tỉnh hoặc ngoài khoảng thời gian'), JSON.stringify(near));
  const html = droppedHtml(dropped); assert.ok(html.indexOf('Cầu Mới') < html.indexOf(noise[0].pname), 'thứ đáng xem đứng trước');
  assert.ok(projects.every((project) => project.plans.every((plan) => !dropped.some((row) => row.key === plan.key))));
  // Câu đầu loại vì chưa đúng cụm, câu nới sau đó nhận: chỉ còn ở danh sách kết quả.
  const loose = await run('kè suối Tà Lài', { search: (query, payload) => (payload.mode === 'khlcnt' && query.matchType === 'all-0' ? large.plans.filter((row) => /Đạ Lây/.test(row.name)) : small.search(query, { codes: 1, accents: 2 })) });
  assert.deepEqual(names(loose.projects), ['Kè chống sạt lở suối Đạ Lây']); assert.equal(loose.projects[0].relevance.tier, 1); assert.deepEqual(loose.h.data.dropped.filter((row) => /Đạ Lây/.test(row.name)), []);
});

test('tên dự án ghi dưới tên gói ở Kho gói và Hồ sơ quyết định: chỉ khi biết và tên gói chưa nói', () => {
  assert.equal(projectOf({ bidName: 'Gói thầu số 04: Thi công xây dựng', projectName: 'Kế hoạch lựa chọn nhà thầu dự án Sửa chữa hồ chứa nước Tân Hòa' }), 'Sửa chữa hồ chứa nước Tân Hòa');
  assert.equal(projectOf({ bidName: 'Thi công công trình: SỬA CHỮA HỒ CHỨA NƯỚC TÂN HÒA', projectName: 'Sửa chữa hồ chứa nước Tân Hòa' }), '');
  for (const nothing of [undefined, null, {}, { bidName: 'Thi công' }, { projectName: '   ' }]) assert.equal(projectOf(nothing), '');
});

test('gõ thẳng mã kế hoạch: ra đúng kế hoạch đó và mọi gói đã mời thầu, không cần chọn tỉnh', async () => {
  const code = small.plans[1].planNo, { h, job, projects } = await run(`${code}-00`, { start: { province: '' } });
  assert.equal(job.status, 'SUCCESS'); assert.equal(job.criteria.code, code);
  assert.deepEqual(asked(h), [`khlcnt exact ${code}`, `tbmt exact ${code}`]);
  assert.equal(projects.length, 1); assert.equal(projects[0].plans[0].items[0].tender.stage, 'WAIT');
});

test('thiếu từ, sai tỉnh, sai loại gói: từ chối bằng lời, không hỏi e-GP', async () => {
  const h = await background({ search: () => [] });
  for (const [payload, field, pattern] of [[{ words: '  , ' }, 'words', /ít nhất một từ/], [{ words: 'kè', province: 'Atlantis' }, 'province', /Không nhận ra/], [{ words: 'kè', category: 'ABC' }, 'category', /không hợp lệ/]]) {
    const reply = await h.send('DISCOVER_START', payload);
    assert.equal(reply.ok, false); assert.equal(reply.field, field); assert.match(reply.message, pattern);
  }
  assert.equal(h.calls.dispatched.length, 0); assert.equal(h.job, undefined);
  // Danh mục tỉnh chưa tải được thì KHÔNG tìm cả nước thay cho người dùng.
  const offline = await background({ search: () => [], initial: { provinceCatalog: null } });
  const reply = await offline.send('DISCOVER_START', { words: 'kè', province: 'Lâm Đồng' });
  assert.equal(reply.ok, false); assert.match(reply.message, /tiêu chí tỉnh chưa bị bỏ qua/); assert.equal(offline.calls.dispatched.length, 0);
});

test('bấm Dừng giữa chừng: giữ phần đã có, không hỏi thêm e-GP, bấm tìm lại được ngay', async () => {
  const h = await background({ search: (query) => small.search(query), hold: (payload, index) => index === 2 });
  await h.send('DISCOVER_START', { words: PLAIN, province: 'Lâm Đồng', category: 'XL', days: 365 });
  await h.wait(() => h.calls.dispatched.length === 3, 'tới bước ba');
  const stopped = await h.send('CANCEL_DISCOVER');
  assert.match(stopped.message, /Đã dừng: tìm theo từ gợi ý/);
  await h.wait(() => h.job.kept, 'ghi kho');
  assert.equal(h.job.status, 'PARTIAL'); assert.match(h.job.message, /^Đã dừng: giữ lại 6 dự án · 5 kế hoạch · 1 gói mời thầu\.$/);
  assert.deepEqual(h.job.steps.map((step) => step.status), ['OK', 'OK', 'STOP', 'SKIP']);
  assert.ok(h.calls.told.some(({ message }) => message.type === 'KQLCNT_CANCEL' && message.payload.planId === h.job.id));
  // Tab e-GP trả lời muộn cho lượt đã dừng: bỏ qua, không chạy tiếp.
  const late = h.calls.dispatched[2]; await h.serve(77, late, 99);
  assert.equal(h.calls.dispatched.length, 3); assert.equal(h.job.status, 'PARTIAL');
  assert.equal((await h.send('DISCOVER_START', { words: 'kè', province: 'Lâm Đồng', category: 'XL', days: 365 })).ok, true);
  assert.equal((await h.settled()).status, 'SUCCESS');
});

test('việc phụ hỏng thì bỏ qua và làm tiếp; việc chính hỏng thì giữ phần đã có và nói lý do', async () => {
  const links = await run(PLAIN, { fail: (payload) => (payload.query.matchType === 'any-0' && payload.mode === 'tbmt' ? 'e-GP trả mã 400.' : '') });
  assert.equal(links.job.status, 'PARTIAL');
  assert.deepEqual(links.job.steps.map((step) => [step.step, step.status, step.verdict]), [['plans', 'OK', ''], ['tenders', 'OK', ''], ['projects', 'OK', ''], ['links', 'FAIL', 'doubt'], ['area', 'OK', '']]);
  assert.equal(links.projects.length, 6); assert.equal(links.h.state.discoverMemo?.broken, undefined, 'một lần hỏng chưa đủ để kết luận e-GP không hiểu');
  const sharp = await run('kè', { data: large, fail: (payload) => (payload.query.matchType === 'all-1' ? 'e-GP trả mã 500.' : '') });
  assert.equal(sharp.projects.length, 2, 'hỏi có dấu bị lỗi thì vẫn còn các cụm hay gặp');
  const main = await run(PLAIN, { fail: (payload, index) => (index === 1 ? 'Mất kết nối tới e-GP.' : '') });
  assert.equal(main.job.status, 'PARTIAL'); assert.equal(main.job.problem, 'Mất kết nối tới e-GP.'); assert.equal(main.projects.length, 5);
  assert.deepEqual(main.job.steps.map((step) => step.status), ['OK', 'FAIL']);
  const first = await run(PLAIN, { fail: () => 'Trang e-GP không mở được.' });
  assert.equal(first.job.status, 'ERROR'); assert.equal(first.job.message, 'Trang e-GP không mở được.', 'chưa có gì thì là lỗi, không phải "không có kết quả"');
  assert.equal(first.h.calls.dispatched.length, 1);
});

test('e-GP báo LỖI với câu hỏi có dấu: bỏ mọi câu cùng kiểu, hỏi cụm hay gặp thay vào, lượt không bị đứt; hai lượt liền như vậy thì thôi hỏi kiểu đó', async () => {
  const fail = (payload) => (payload.query.matchType === 'all-1' ? 'e-GP trả mã lỗi 400.' : '');
  const { h, job, projects } = await run('kè', { data: large, accents: 2, fail }), kinds = (from = 0) => h.calls.dispatched.slice(from).map((p) => p.query.matchType);
  assert.equal(job.problem, '', 'hai câu có dấu (kế hoạch, mời thầu) đều chờ; lỗi câu đầu thì bỏ luôn câu sau, không thành "hai lỗi liền"');
  assert.equal(kinds().filter((type) => type === 'all-1').length, 1); assert.ok(names(projects).includes('Kè chống sạt lở suối Đạ Lây'));
  assert.deepEqual(job.steps.filter((step) => step.kind === 'sharp').map((step) => [step.status, step.why]), [['FAIL', 'e-GP trả mã lỗi 400.']]);
  const again = async (words) => { const from = h.calls.dispatched.length; await h.send('DISCOVER_START', { words, province: 'Lâm Đồng', category: 'XL', days: 365 }); await h.settled(); return kinds(from).filter((type) => type === 'all-1').length; };
  assert.equal(h.state.discoverMemo.sharpBadAt, undefined, 'một lỗi lẻ chưa đủ để kết luận'); assert.equal(await again('cống'), 1); assert.ok(h.state.discoverMemo.sharpBadAt > 0); assert.equal(await again('kè'), 0, 'hai lượt liền: đã nhớ');
});

test('e-GP báo LỖI với câu hỏi theo danh sách mã: chuyển ngay sang đối chiếu cả tỉnh, hỏi đích danh từng mã; hai lượt liền như vậy thì đi thẳng cách đó', async () => {
  const fail = (payload) => (payload.query.matchType === 'any-0' ? 'e-GP trả mã lỗi 500.' : '');
  const { h, job, projects } = await run(PLAIN, { fail });
  assert.equal(job.problem, ''); assert.equal(h.calls.dispatched.filter((p) => p.query.matchType === 'any-0').length, 1, 'câu tên dự án lỗi thì không hỏi câu nối gói cùng kiểu nữa');
  assert.deepEqual(names(projects), ['Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', 'Cải tạo hồ chứa nước Tân Rai và khu tưới', 'Sửa chữa hồ chứa nước Lộc Thắng', 'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', 'Sửa chữa, nâng cấp hồ chứa nước Tân Lệ', 'Sửa chữa hồ chứa nước Đắk Re và Đắk Toa']);
  assert.ok(projects[0].plans[0].items[0].tender, 'gói tên chung chung vẫn nối được qua danh sách gói của cả tỉnh'); assert.equal(h.state.discoverMemo.broken, undefined);
  for (const [turn, count] of [['lượt hai: thử lại một câu, lại lỗi', 1], ['lượt ba: đã nhớ, không hỏi kiểu đó nữa', 0]]) {
    const asked = h.calls.dispatched.length; await h.send('DISCOVER_START', { words: PLAIN, province: 'Lâm Đồng', category: 'XL', days: 365 }); const again = await h.settled();
    assert.equal(h.calls.dispatched.slice(asked).filter((p) => p.query.matchType === 'any-0').length, count, turn); assert.equal(h.state.discoverMemo.broken, true); assert.deepEqual(names(d.buildProjects(h.data, again.criteria)), names(projects), `${turn}: vẫn đủ tên dự án`);
  }
});

test('e-GP báo lỗi MỌI câu phụ: hai lỗi liền thì dừng, giữ phần đã có và không ghi nhớ nhầm', async () => {
  const { h, job, projects } = await run(PLAIN, { fail: (payload, index) => (index >= 2 ? 'Mất mạng.' : '') });
  assert.equal(job.status, 'PARTIAL'); assert.match(job.problem, /Mất mạng/); assert.ok(projects.length >= 5); assert.equal(h.calls.dispatched.length, 4);
  assert.equal(h.state.discoverMemo?.broken || false, false, 'mất mạng không phải bằng chứng là e-GP không nhận kiểu hỏi');
});

test('một câu e-GP trả chưa trọn: vẫn làm tiếp các câu sau nhưng ghi rõ là thiếu; hai câu liền chưa trọn thì dừng', async () => {
  const once = await run(PLAIN, { lose: (payload, index) => index === 0 });
  assert.equal(once.job.status, 'PARTIAL'); assert.deepEqual([once.job.steps[0].status, once.job.steps[0].why], ['PART', 'e-GP chưa cung cấp đủ tổng số trang/bản ghi để xác nhận hoàn tất.']);
  assert.equal(once.h.calls.dispatched.length, 4, 'các câu sau vẫn được hỏi'); assert.equal(once.projects.length, 6); assert.equal(once.job.problem, '');
  assert.match(notesFor(once.job, once.projects).map((note) => note.html).join(' '), /e-GP trả lời thiếu nên danh sách có thể chưa đủ/);
  const odd = await run(PLAIN, { lose: (payload, index) => index === 1 && 'schema' }); assert.deepEqual([odd.job.status, odd.job.steps[1].status, odd.job.steps[1].why], ['PARTIAL', 'PART', 'Có bản ghi e-GP sai cấu trúc.']);
  const twice = await run(PLAIN, { lose: () => true });
  assert.equal(twice.job.status, 'PARTIAL'); assert.equal(twice.h.calls.dispatched.length, 2, 'hai câu liền chưa trọn là mạng hoặc e-GP có vấn đề'); assert.match(twice.job.problem, /Tổng số trên e-GP đổi/); assert.ok(twice.projects.length >= 5, 'phần đã nhận vẫn dùng được');
});

test('e-GP im lặng quá hạn: hẹn giờ canh lượt tự chốt, giữ phần đã nhận', async () => {
  const h = await background({ search: (query) => small.search(query), hold: (payload, index) => index === 1 });
  await h.send('DISCOVER_START', { words: PLAIN, province: 'Lâm Đồng', category: 'XL', days: 365 });
  await h.wait(() => h.calls.dispatched.length === 2);
  const alarm = [...h.alarms.keys()].find((name) => name === `gscb-timeout:${h.job.id}`);
  assert.ok(alarm, 'lượt đang chạy luôn có hẹn giờ canh');
  for (const fn of h.chrome.alarms.onAlarm.listeners) await fn({ name: alarm });
  assert.equal(h.job.status, 'PARTIAL'); assert.match(h.job.problem, /Quá thời gian chờ e-GP/); assert.equal(d.buildProjects(h.data, h.job.criteria).length, 5);
});

test('e-GP không trả lời, tự chạy lại một lần mà tab đã mất: lượt vẫn được chốt đúng sổ, giữ phần đã có, nói rõ vì sao', async () => {
  const h = await background({ search: (query) => small.search(query, { codes: 1, accents: 1 }), hold: (payload, index) => index === 1 });
  await h.send('DISCOVER_START', { words: PLAIN, province: 'Lâm Đồng', category: 'XL', days: 365 });
  await h.wait(() => h.calls.dispatched.length === 2 && h.job.qi === 1, 'bước hai đang chờ e-GP'); const { id } = h.job; h.tabs.clear();
  const url = 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection', reply = await h.send('KQLCNT_DONE', { planId: id, mode: 'tbmt', queryIndex: 1, ok: false, message: 'e-GP không trả lời.', trace: { stage: 'response', attempt: 1, pages: 0 } }, 77, url);
  assert.equal(reply.retrying, true, JSON.stringify(reply)); const job = await h.settled();
  assert.deepEqual([job.status, job.steps.map((step) => step.status)], ['PARTIAL', ['OK', 'FAIL']]); assert.match(job.problem, /Đã tự chạy lại một lần nhưng không được/); assert.equal(job.counts.projects, 5); assert.ok(job.finishedAt);
});

test('phần nền bị trình duyệt tắt giữa hai bước: tín hiệu "xong" tới sau vẫn đi tiếp, không đếm trùng', async () => {
  const h = await background({ search: (query) => small.search(query), hold: (payload, index) => index === 1 });
  await h.send('DISCOVER_START', { words: PLAIN, province: 'Lâm Đồng', category: 'XL', days: 365 });
  await h.wait(() => h.calls.dispatched.length === 2);
  const p = h.calls.dispatched[1], base = { planId: p.id, mode: p.mode, queryIndex: p.queryIndex, totalElements: 1, totalPages: 1 }, records = small.search(p.query);
  await h.send('KQLCNT_RESULTS', { ...base, pageIndex: 0, records }, 77);
  await h.send('KQLCNT_RESULTS', { ...base, pageIndex: 0, records }, 77);                       // gửi lại vì tưởng chưa tới
  await h.send('KQLCNT_RESULTS', { ...base, pageIndex: 1, records: [], done: true }, 77);
  h.forget();                                                                                    // bộ nhớ của phần nền mất, chỉ còn kho
  await h.send('KQLCNT_DONE', { planId: p.id, mode: p.mode, queryIndex: p.queryIndex, ok: true }, 77);
  const job = await h.settled();
  assert.equal(job.status, 'SUCCESS'); assert.equal(job.steps[1].got, 1); assert.equal(d.buildProjects(h.data, job.criteria).length, 6);
});

test('kho trên máy có sẵn gói khớp thì hiện ngay, ghi rõ nguồn; e-GP trả bản mới thì thay', async () => {
  const seed = await run('hồ chứa'), kho = seed.h.state.tenders, h = await background({ search: (query) => small.search(query), hold: () => true, initial: { tenders: kho, planNames: seed.h.state.planNames } });
  await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365 });
  await h.wait(() => h.data?.tenders.length > 0, 'gói từ kho');
  const early = d.buildProjects(h.data, h.job.criteria);
  assert.ok(early.length >= 2 && early.every((p) => p.fromStore)); assert.ok(names(early).includes('Sửa chữa, nâng cấp hồ chứa nước Tân Hòa'));
  assert.ok(h.job.controlCode, 'mã kế hoạch trong kho làm mã đối chứng');
  await h.send('CANCEL_DISCOVER');
});

test('một lúc chỉ một lượt: đang tìm thì trang khác không chen vào và ngược lại', async () => {
  const h = await background({ search: (query) => small.search(query), hold: () => true });
  assert.equal((await h.send('DISCOVER_START', { words: 'kè', province: 'Lâm Đồng' })).ok, true);
  assert.equal((await h.send('PLAN_LOOKUP', { province: 'Lâm Đồng', days: 30 })).ok, false);
  const again = await h.send('DISCOVER_START', { words: 'hồ', province: 'Lâm Đồng' });
  assert.equal(again.ok, false); assert.match(again.message, /Đang có một lượt tra khác/);
  await h.send('CANCEL_DISCOVER');
  h.set({ settings: { ...h.state.settings, readOnlyMode: true } });
  assert.match((await h.send('DISCOVER_START', { words: 'kè' })).message, /chỉ xem|Đang khóa/);
});

test('trạng thái cho màn hình: không đổi thì không gửi lại dữ liệu; Xoá kết quả là sạch', async () => {
  const { h } = await run('hồ chứa'), full = await h.send('GET_DISCOVER_STATE', {});
  assert.equal(full.ok, true); assert.ok(full.data.plans.length >= 6); assert.equal('queryBatch' in full.job, false, 'không gửi truy vấn ra màn hình');
  const same = await h.send('GET_DISCOVER_STATE', { revision: full.revision });
  assert.deepEqual(same, { ok: true, unchanged: true, revision: full.revision });
  await h.send('CLEAR_DISCOVER');
  assert.deepEqual((await h.send('GET_DISCOVER_STATE', {})).job, null); assert.equal(h.state.discoverData, null);
});

/** Xuất Excel từ đúng trạng thái đang có; trả {filename, spec} thay vì ghi tệp. */
async function exported(state, view = {}) {
  const output = [], runtime = createExportRuntime({ getState: async () => state, downloadXlsx: async (filename, spec) => { output.push({ filename, spec }); }, stamp: () => '20261225', numOrNull: (v) => (v === null || v === undefined || v === '' || !Number.isFinite(Number(v)) ? null : Number(v)), chrome: { storage: { local: { get: async (keys) => Object.fromEntries(Object.keys(keys).map((k) => [k, state[k] ?? keys[k]])) } } } });
  await runtime.exportDiscoverXlsx(view);
  return output[0];
}
test('xuất Excel: đúng những gì đang hiện, giá chưa biết thì để trống và nói rõ', async () => {
  const { h, job } = await run(PLAIN), { filename, spec } = await exported(h.state, { stage: 'OPEN' }), [detail, total] = spec.sheets;
  assert.match(filename, /^GiaoSuCuiBap\/Tim-theo-tu-/);
  assert.equal(total.rows.length, 2, 'chỉ hai dự án đang mời thầu như bộ lọc trên màn hình');
  assert.deepEqual(detail.rows.slice(0, 3).map((row) => [row.packageName, row.packagePrice, row.stage]), [['Gói thầu số 04: Thi công xây dựng', 38_400_000_000, 'Đang mời thầu'], ['Gói thầu số 05: Tư vấn giám sát thi công xây dựng', 920_000_000, 'Đang mời thầu'], ['Gói thầu số 06: Bảo hiểm công trình', null, 'Chưa thấy thông báo mời thầu']]);
  assert.match(spec.exportInfo.scope, /2 dự án, 4 dòng gói thầu tìm theo “chứa” ở Tỉnh Lâm Đồng/); assert.match(spec.exportInfo.coverage, /Đã đi hết/);
  await assert.rejects(exported(h.state, { text: 'không có dự án này' }), /Chưa có dự án nào/);
  assert.equal(job.status, 'SUCCESS');
  // Câu không dấu đọc dở (700 kế hoạch lẫn) nhưng câu đúng dấu đã lấy đủ: không được ghi là thiếu. e-GP không hiểu dấu thì phải ghi.
  const full = await run('kè', { data: large }); assert.ok(full.job.steps.some((step) => step.capped)); assert.equal((await exported(full.h.state)).spec.exportInfo.coverage, 'Đã đi hết các bước tìm.');
  const short = await run('kè', { data: large, accents: 2 }); assert.match((await exported(short.h.state)).spec.exportInfo.coverage, /^Lượt tìm chưa lấy hết: Kế hoạch, dự án có từ này “kè”/);
  const lost = await run(PLAIN, { start: { province: '' }, fail: (payload) => (payload.query.matchType === 'any-0' ? 'e-GP trả mã 500.' : '') }); assert.ok((await exported(lost.h.state)).spec.exportInfo.notes.some((note) => /KHÔNG có nghĩa là gói chưa mời thầu/.test(note)), 'tìm cả nước, e-GP không nhận câu hỏi theo mã');
});

/* ------------------------------------------------------------------ phần tính toán thuần --- */
test('gom dự án: cùng tên khác chủ đầu tư là hai dự án; bản kế hoạch mới thay bản cũ; gói lạ đứng riêng', () => {
  const plan = (planNo, investor, extra = {}) => ({ key: `${planNo}::00`, planNo, version: '00', name: 'x', project: 'Sửa chữa kênh mương năm 2026', topic: '', investor, location: '', packages: ['Thi công'], prices: null, ...extra });
  const tender = (notifyNo, planNo, name, extra = {}) => ({ key: `${notifyNo}::00`, notifyNo, version: '00', planNo, name, project: '', price: 5e9, closeDate: '2099-01-01T00:00:00.000Z', step: 1, investor: 'Xã A', location: '', source: 'egp', how: 'words', ...extra });
  const groups = d.buildProjects({ plans: [plan('PL2600000001', 'Xã A'), plan('PL2600000001', 'Xã A', { version: '01', packages: ['Thi công', 'Giám sát'] }), plan('PL2600000002', 'Xã B')],
    tenders: [tender('IB2600000001', 'PL2600000001', 'Thi công'), tender('IB2600000002', 'PL2600000001', 'Gói bổ sung'), tender('IB2600000003', 'PL2600000009', 'Nạo vét kênh mương'), tender('IB2600000004', '', 'Trường học')] }, { phrases: ['kênh mương'] });
  assert.equal(groups.length, 3, '"Trường học" không dính tới từ đang tìm nên không hiện');
  const a = groups.find((g) => g.investor === 'Xã A' && g.named);
  assert.equal(a.plans.length, 1); assert.equal(a.plans[0].version, '01'); assert.equal(a.plans[0].items[0].tender.notifyNo, 'IB2600000001'); assert.deepEqual(a.plans[0].extra.map((t) => t.notifyNo), ['IB2600000002']);
  assert.equal(groups.find((g) => !g.named).name, 'Nạo vét kênh mương');
});

test('mức liên quan: nguyên cụm trong tên dự án > tên gói > đủ chữ > gần đúng; "hồ sơ" không phải hồ', () => {
  const tier = (texts, phrase) => d.relevance({ project: [], packages: [], around: [], ...texts }, [phrase]).tier;
  assert.equal(tier({ project: ['Sửa chữa hồ chứa nước A'] }, 'hồ chứa'), 5);
  assert.equal(tier({ project: ['Dự án B'], packages: ['Thi công hồ chứa'] }, 'hồ chứa'), 4);
  assert.equal(tier({ project: ['Hồ thủy lợi có sức chứa lớn'] }, 'hồ chứa'), 3);
  assert.equal(tier({ project: ['Kè suối'], around: ['Xã Đạ Tẻh'] }, 'kè Đạ Tẻh'), 2);
  assert.equal(tier({ packages: ['Lập hồ sơ mời thầu'] }, 'hồ'), 0);
  assert.equal(tier({ project: ['Thiết kế, kế hoạch'] }, 'kè'), 0);
});

test('phán xét câu trả lời: chỉ tin khi có căn cứ', () => {
  assert.equal(d.judgeCodeReply({ control: 'PL1', controlSeen: true }), 'ok'); assert.equal(d.judgeCodeReply({ control: 'PL1', hits: 3, got: 3 }), 'broken');
  assert.equal(d.judgeCodeReply({ hits: 1, got: 1 }), 'ok'); assert.equal(d.judgeCodeReply({ got: 50 }), 'broken'); assert.equal(d.judgeCodeReply({}), 'unproven'); assert.equal(d.judgeCodeReply({ announced: true }), 'doubt');
  assert.equal(d.judgeSharp({ got: 10, hits: 9, total: 10, quickTotal: 800 }), 'ok'); assert.equal(d.judgeSharp({ got: 10, hits: 9, total: 10, quickTotal: 800, missed: 1 }), 'weak');
  assert.equal(d.judgeSharp({ got: 500, hits: 2, total: 800, quickTotal: 800 }), 'same'); assert.equal(d.judgeSharp({ total: 0, quickTotal: 800 }), 'weak'); assert.equal(d.judgeSharp({ total: 0, quickTotal: 800, proven: true }), 'ok');
});

test('lọc và xếp ngay trên màn hình: dự án chưa rõ giá không bị ô "giá từ" loại oan', () => {
  const base = { stages: ['OPEN'], stage: 'OPEN', plans: [], tenders: [], investor: '', location: '', relevance: { tier: 5, share: 1 } };
  const list = [{ ...base, id: 'a', name: 'A', maxPrice: 5e9, date: '2026-01-01', closing: '2026-02-01' }, { ...base, id: 'b', name: 'B', maxPrice: null, date: '2026-03-01', closing: null }, { ...base, id: 'c', name: 'C', maxPrice: 50e9, date: '2026-02-01', closing: '2026-01-15', stages: ['WAIT'], stage: 'WAIT' }];
  assert.deepEqual(d.filterProjects(list, { minPrice: 10e9 }).map((p) => p.id), ['b', 'c']);
  assert.deepEqual(d.filterProjects(list, { stage: 'OPEN' }).map((p) => p.id), ['a', 'b']);
  assert.deepEqual(d.sortProjects(list, 'price').map((p) => p.id), ['c', 'a', 'b']); assert.deepEqual(d.sortProjects(list, 'newest').map((p) => p.id), ['b', 'c', 'a']); assert.deepEqual(d.sortProjects(list, 'closing').map((p) => p.id), ['c', 'a', 'b']);
});

test('ô từ gợi ý: dấu phẩy là "hoặc", gõ nhanh không dấu vẫn hiểu, tối đa bốn cụm', () => {
  assert.deepEqual(d.phrasesOf('hồ chứa, ke; trạm bơm'), ['hồ chứa', 'kè', 'trạm bơm']);
  assert.deepEqual(d.phrasesOf('a, b, , 12'), ['12']); assert.equal(d.phrasesOf('một, hai, ba, bốn, năm').length, d.MAX_PHRASES);
  assert.deepEqual(d.relaxPhrases('kè suối Đạ Tẻh'), ['kè']); assert.deepEqual(d.relaxPhrases('kè'), []); assert.deepEqual(d.relaxPhrases('cống kênh mương'), ['cống', 'kênh mương']);
});

test('sổ tên dự án: chỉ ghi khi có gì mới, đầy thì bỏ mã cũ nhất', () => {
  const one = rememberPlanNames({}, [{ planNo: 'PL2600000001', projectName: '', name: 'Kế hoạch lựa chọn nhà thầu dự án Kè suối A' }]);
  assert.deepEqual(one, { PL2600000001: 'Kè suối A' });
  assert.equal(rememberPlanNames(one, [{ planNo: 'PL2600000001', projectName: 'Kè suối A' }]), null);
  assert.equal(rememberPlanNames({}, [{ planNo: 'sai-mã', projectName: 'x' }, { planNo: 'PL2600000002', name: 'PL2600000002' }]), null);
  const full = Object.fromEntries(Array.from({ length: PLAN_NAMES_KEPT }, (_, i) => [`PL26${String(i).padStart(8, '0')}`, 'cũ']));
  const next = rememberPlanNames(full, [{ planNo: 'PL2599999999', projectName: 'mới' }]);
  assert.equal(Object.keys(next).length, PLAN_NAMES_KEPT); assert.equal(next.PL2600000000, undefined); assert.equal(next.PL2599999999, 'mới');
});

test('mọi chỗ khoá lượt tra đều biết tới lượt tìm theo từ gợi ý', () => {
  for (const list of [/USER_RUN_TYPES=new Set\(\[[^\]]*'DISCOVER_START'/, /WRITE_TYPES=new Set\(\[[^\]]*'DISCOVER_START'/, /\{key:'discover',label:'tìm theo từ gợi ý',modes:\['khlcnt','tbmt'\],statuses:\['RUNNING'\]\}/]) assert.match(source, list);
  assert.match(source, /'SCAN_CURRENT_TAB','RUN_HUNT','TBMT_SEARCH','PLAN_LOOKUP','PLAN_DETAIL_MORE','DISCOVER_START'/, 'cấu trúc e-GP đang ĐỎ thì không cho chạy');
});
