/* ============================================================================
 *  4.30.0 — NĂNG LỰC NHÀ THẦU THEO HẠNG MỤC: phần tính toán (lib/firms.js)
 *
 *  "Mình muốn bạn phát triển về chức năng này để đánh giá năng lực của các nhà thầu tương tự về hạng mục thi công này" (26/12/2026).
 *
 *  Sai ở đây là sai lặng lẽ: cộng giá trị liên danh cho một bên, coi gói vừa trúng là đã làm xong, tính "Đường vào hồ chứa" là làm hồ chứa… thì màn hình vẫn đẹp mà
 *  người đọc quyết định nhầm. Nên mỗi điều phải phân biệt có một bài riêng, dữ liệu dựng tay để biết chắc đáp số.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as f from '../GiaoSuCuiBap/lib/firms.js';

const NOW = Date.parse('2026-12-26T03:00:00Z'), TY = 1e9, A = '5800000001', B = '5800000002', C = '5800000003', ME = '5800000009';
const ago = (months) => new Date(NOW - months * 30.44 * 86_400_000).toISOString();
let seq = 0;
const row = (name, value, months, more = {}) => ({ no: `IB26000${String(++seq).padStart(5, '0')}`, name, plan: '', project: '', investor: 'Ban Quản lý dự án thủy lợi An Bình', owner: 'vnz990000001', price: value === null ? null : value * TY * 1.03, value: value === null ? null : value * TY, cut: 3, at: ago(months), codes: [A], joint: false, who: 'Công ty A', members: [], bidders: 3, form: 'DTRR', link: {}, ...more });
const book = (code, rows, more = {}) => ({ [code]: { code, name: '', at: new Date(NOW).toISOString(), since: 1, whole: true, rows, ...more } });
const pack = (award, more = {}) => ({ id: `TB:${award.no}`, stage: 'DONE', aside: false, relevance: { tier: 5 }, name: award.name, project: '', investor: award.investor, owner: award.owner, planNo: '', price: award.price, winningPrice: award.value, cut: award.cut, awardDate: award.at, winner: award.who, winnerCodes: award.codes, bidders: award.bidders, notifyNo: award.no, url: 'https://muasamcong.mof.gov.vn/x', tender: { form: award.form }, ...more });
const DAP = { phrases: ['hồ chứa', 'đập', 'khoan phụt'], province: 'Tỉnh Lâm Đồng', former: [] };
const assess = (input) => f.assessFirms({ criteria: DAP, target: 15 * TY, now: NOW, places: { vnz990000001: ['Tỉnh Lâm Đồng'] }, ...input });

test('bản ghi kết quả của e-GP: lấy đúng giá, mã, vai trò; gói huỷ và gói không ghi mã số thuế thì bỏ', () => {
  const raw = { id: 'x1', notifyNo: 'IB2600000001', notifyVersion: '00', bidName: ['Sửa chữa hồ chứa nước Tân Hòa'], planNo: 'PL2600000001', investorName: 'Ban A', investorCode: 'vnz000000001', investField: ['XL'], bidPrice: [10 * TY], bidWinningPrice: [9.5 * TY], decisionDate: '2026-03-01T00:00:00', winningCode: ['vn5800000001'], winningContractorName: ['Công ty A'], contractorName: ['Công ty A'], numBidderJoin: 4, bidForm: 'DTRR', statusForNotify: 'DXT', inputResultId: 'kq-1' };
  const one = f.compactAward(raw);
  assert.deepEqual([one.no, one.value, one.price, one.cut, one.codes, one.joint, one.who, one.bidders, one.plan], ['IB2600000001', 9.5 * TY, 10 * TY, 5, [A], false, 'Công ty A', 4, 'PL2600000001']);
  const link = new URL(f.awardUrl(one)); assert.equal(link.hostname, 'muasamcong.mof.gov.vn'); assert.deepEqual(['notifyNo', 'inputResultId', 'step'].map((key) => link.searchParams.get(key)), ['IB2600000001', 'kq-1', 'kqlcnt']);
  const joint = f.compactAward({ ...raw, winningCode: ['vn5800000001', 'vn5800000002'], winningContractorName: ['Công ty B', 'Công ty A'], ventureName: 'Liên danh gói thầu số 4' });
  assert.deepEqual([joint.joint, joint.codes, joint.members, joint.who], [true, [A, B], ['Công ty B', 'Công ty A'], 'Liên danh gói thầu số 4']);
  assert.equal(f.compactAward({ ...raw, statusForNotify: 'HUY' }), null); assert.equal(f.compactAward({ ...raw, winningCode: [] }), null); assert.equal(f.compactAward(null), null);
});

test('tên trong liên danh: e-GP ghi mã và tên theo hai thứ tự khác nhau, không bao giờ ghép theo vị trí', () => {
  const joint = (codes, members) => row('Hồ chứa', 5, 3, { codes, members, joint: true, who: 'Liên danh gói thầu số 1' });
  // Biết A nhờ gói trúng một mình → suy ra B từ liên danh A + B.
  assert.deepEqual([...f.resolveNames([row('x', 1, 1), joint([A, B], ['Công ty B', 'Công ty A'])])], [[A, 'Công ty A'], [B, 'Công ty B']]);
  // Hai liên danh khác nhau của C: tên có mặt ở cả hai mới là C.
  assert.equal(f.resolveNames([joint([C, A], ['Công ty A', 'Công ty C']), joint([B, C], ['Công ty C', 'Công ty B'])]).get(C), 'Công ty C');
  // Một liên danh duy nhất, không biết ai: để trống, không đoán.
  assert.equal(f.resolveNames([joint([C, B], ['Công ty B', 'Công ty C'])]).size, 0);
});

test('đúng hạng mục: chỉ nhắc tới công trình thì không tính; tên gói chung chung thì xét tên dự án', () => {
  const trades = DAP.phrases, hits = (name, project = '') => f.tradeHits(row(name, 1, 1, { project }), trades);
  assert.deepEqual(hits('Khoan phụt chống thấm đập hồ Phước Lợi'), ['hồ chứa', 'đập', 'khoan phụt'], '"hồ" là cách gọi của hồ chứa, như ở trang tìm');
  assert.deepEqual(hits('Đường vào hồ chứa nước Tân Hòa'), []); assert.deepEqual(hits('Thi công kè suối Đạ Tẻh'), []);
  assert.deepEqual(hits('Hỗ trợ hộ nghèo, lập hồ sơ mời thầu'), [], 'e-GP so không dấu nhưng máy thì so đúng dấu');
  assert.deepEqual(hits('Gói thầu số 04: Thi công xây dựng'), []); assert.deepEqual(hits('Gói thầu số 04: Thi công xây dựng', 'Sửa chữa hồ chứa nước Đạ Khai'), ['hồ chứa']);
  // Tìm một công trình cụ thể thì so trên loại công trình; tìm bằng mã thì lấy loại trong tên gói.
  assert.deepEqual(f.tradesOf({ phrases: ['hồ chứa Đạ Tẻh'] }), ['hồ chứa']); assert.deepEqual(f.tradesOf({ phrases: [] }, [{ name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa hồ chứa nước Tân Hòa' }]), ['hồ chứa nước']);
});

test('đủ hợp đồng tương tự: chỉ gói TỰ LÀM đã qua một năm mới là "đủ"; mới trúng và liên danh thì "cần xem thêm"', () => {
  const need = 7.5 * TY, fit = (rows) => { const one = f.fitOf(rows, need, NOW); return `${one.state}/${one.why}`; }, joint = { joint: true, codes: [A, B] };
  assert.equal(fit([row('Hồ', 7.5, 13)]), 'du/solo'); assert.equal(fit([row('Hồ', 7.49, 13)]), 'thieu/short'); assert.equal(fit([row('Hồ', 9, 11)]), 'xem/young');
  assert.equal(fit([row('Hồ', 60, 30, joint), row('Hồ', 3, 30)]), 'xem/joint', 'gói liên danh 60 tỷ không chứng minh được một bên đã làm 7,5 tỷ');
  assert.equal(fit([]), 'thieu/none'); assert.equal(fit([row('Hồ', null, 20)]), 'ro/noprice'); assert.equal(f.fitOf([row('Hồ', 9, 20)], 0, NOW), null);
  assert.equal(fit([row('Hồ', 9, 20, { at: null })]), 'xem/young', 'e-GP không ghi ngày thì không dám nói là đã xong');
  // Có cả gói cũ đủ mức lẫn gói mới lớn hơn: vẫn là "đủ", dẫn chứng bằng gói cũ.
  const both = f.fitOf([row('Hồ', 30, 2), row('Hồ', 8, 40)], need, NOW); assert.deepEqual([both.state, both.award.value], ['du', 8 * TY]);
});

test('điểm: thiếu dữ liệu thì bỏ khỏi mẫu số chứ không thành 0; liên danh không bao giờ hơn tự làm; thêm gói thì không bao giờ tụt', () => {
  const base = { solo: 3, joint: 0, bestSolo: { value: 9 * TY }, bestJoint: null, last: ago(2), here: { count: 3, known: 3 }, open: { known: 3, many: 3 } }, opt = { need: 7.5 * TY, placed: true, now: NOW };
  const score = (facts, more = {}) => f.scoreOf({ ...base, ...facts }, { ...opt, ...more });
  assert.equal(score({}).parts.map((part) => part.max).reduce((a, b) => a + b, 0), 100);
  // Không ghi số người dự: điểm tính trên 85, không phải mất 15.
  const blind = score({ open: { known: 0, many: 0 } }); assert.equal(blind.parts.find((part) => part.id === 'ct').points, null); assert.equal(blind.total, Math.round((22.1 + 30 + 10 + 8) / 85 * 100));
  assert.ok(score({ here: { count: 0, known: 0 } }).total > score({ here: { count: 0, known: 3 } }).total, 'chưa biết nơi khác với biết là không ở tỉnh này');
  for (let solo = 0; solo < 12; solo++) for (let joint = 0; joint < 5; joint++) {
    const now = score({ solo, joint }).total; assert.ok(score({ solo: solo + 1, joint }).total >= now); assert.ok(score({ solo, joint: joint + 1 }).total >= now); assert.ok(score({ solo: solo + 1, joint }).total >= score({ solo, joint: joint + 1 }).total); assert.ok(now >= 0 && now <= 100);
  }
  // Một gói duy nhất thì không thể là "Mạnh", dù gói đó to và mới.
  const single = score({ solo: 1, here: { count: 1, known: 1 }, open: { known: 1, many: 1 }, bestDone: { value: 9 * TY } }); assert.notEqual(single.grade.id, 'manh'); assert.equal(single.parts.find((part) => part.id === 'ct').points, 5, 'một gói thắng có đối thủ chưa nói lên gì');
  // Gói liên danh to mấy cũng chỉ được nửa điểm quy mô.
  assert.equal(score({ solo: 0, joint: 3, bestSolo: null, bestDone: null, bestJoint: { value: 200 * TY } }).parts.find((part) => part.id === 'qm').points, 15);
  assert.equal(score({}, { need: 0 }).parts.find((part) => part.id === 'qm').points, null); assert.equal(score({}, { placed: false }).parts.some((part) => part.id === 'db'), false);
});

test('đánh giá cả nhóm: gom đúng theo mã số thuế, tách tự làm và liên danh, bỏ gói hạng mục khác và gói ngoài số năm đang xét', () => {
  const joint = row('Xây lắp đầu mối hồ chứa Ka Nan', 60, 20, { codes: [B, A], members: ['Công ty A', 'Công ty B'], joint: true, who: 'Liên danh gói thầu số 2', bidders: 2 });
  const rowsA = [row('Sửa chữa hồ chứa nước Đạ Sọ', 9, 5), row('Nâng cấp đập Đạ Tro', 18, 20), row('Khoan phụt chống thấm hồ Đa Sa', 4, 40), row('Đường giao thông thôn 3', 50, 4), row('Hồ chứa nước Đạ Lô', 30, 75), joint];
  const r = assess({ packs: [pack(rowsA[0]), pack(joint)], book: { ...book(A, rowsA), ...book(B, [joint]) } }), [a, b] = r.firms;
  assert.deepEqual([r.need, r.trades, r.firms.length], [7.5 * TY, DAP.phrases, 2]);
  assert.deepEqual([a.code, a.name, a.count, a.solo, a.joint, a.soloValue, a.jointValue], [A, 'Công ty A', 4, 3, 1, 31 * TY, 60 * TY], 'gói đường và gói hơn sáu năm trước không tính; tiền liên danh để riêng');
  assert.deepEqual(a.trades, [{ phrase: 'hồ chứa', count: 3 }, { phrase: 'đập', count: 1 }, { phrase: 'khoan phụt', count: 1 }]); assert.equal(a.all.count, 5, 'mọi gói xây lắp trong năm năm'); assert.equal(a.share, 80);
  assert.deepEqual([a.bestSolo.value, a.bestJoint.value, a.fit.state, a.here], [18 * TY, 60 * TY, 'du', { count: 4, known: 4 }]);
  assert.deepEqual([b.name, b.solo, b.fit.state, b.fit.why, b.partners], ['Công ty B', 0, 'xem', 'joint', [{ code: A, name: 'Công ty A', count: 1 }]]);
  assert.deepEqual(a.years.map(({ year, count }) => [year, count]), [[2026, 1], [2025, 2], [2023, 1]]); assert.deepEqual([a.rank, b.rank], [1, 2]);
  assert.match(b.remarks.weak[0], /Chỉ có một gói, lại là liên danh/); assert.ok(a.remarks.good.length);
});

test('người của tỉnh khác không lọt vào; người trong sổ từng làm đúng hạng mục ở đúng tỉnh thì có mặt dù lượt tìm không gặp', () => {
  const here = row('Sửa chữa hồ chứa nước Đạ Sọ', 9, 5), far = row('Hồ chứa nước Gia Măng', 40, 9, { codes: [B], who: 'Công ty B', investor: 'Ủy ban nhân dân tỉnh Đồng Nai', owner: 'vnz990000077' }), old = row('Nâng cấp đập Đạ Tro', 7, 50, { codes: [C], who: 'Công ty C' }), other = row('Kè sông La Ngà', 7, 5, { codes: ['5800000004'], who: 'Công ty D' });
  const r = assess({ packs: [pack(here)], book: { ...book(B, [far]), ...book(C, [old]), ...book('5800000004', [other]) } });
  assert.deepEqual(r.firms.map((firm) => [firm.name, firm.from]).sort(), [['Công ty A', 'search'], ['Công ty C', 'book']]);
  // Tìm cả nước thì không loại ai theo tỉnh, và không chấm "quen địa bàn".
  const nation = assess({ criteria: { ...DAP, province: '' }, packs: [pack(here)], book: book(B, [far]) }); assert.equal(nation.firms.length, 2); assert.equal(nation.placed, false); assert.equal(nation.firms[0].parts.some((part) => part.id === 'db'), false);
});

test('công ty mình luôn có mặt để so, kể cả khi chưa trúng gói nào; nói đúng thứ hạng và chỗ kém nhất', () => {
  const rowsA = [row('Sửa chữa hồ chứa nước Đạ Sọ', 9, 5), row('Nâng cấp đập Đạ Tro', 18, 20), row('Hồ chứa Đạ Bo', 12, 30)], mine = [row('Hồ chứa nước Lạc Sơn', 5, 8, { codes: [ME], who: 'Công ty mình' })], packs = rowsA.map((one) => pack(one));
  const none = assess({ packs, own: ME }), some = assess({ packs, own: ME, book: book(ME, mine) });
  assert.equal(none.own.count, 0); assert.match(f.ownText(none), /chưa trúng gói nào cùng hạng mục.*chưa đọc hồ sơ công ty mình/); assert.deepEqual(none.toRead[0], ME, 'công ty mình được đọc trước');
  assert.match(f.ownText(some), /^Công ty mình đứng thứ 2 trong 2 nhà thầu, \d+ điểm\. Lớn nhất mới 5 tỷ \(4\/2026\), cần từ 7,5 tỷ\. Kém Công ty A nhiều nhất ở mục [^:]+: [^:]*mình .+, (?:của )?họ .+\.$/);
  assert.equal(assess({ packs }).own, null); assert.equal(f.ownText(assess({ packs })), '');
  // Ngang cỡ: gói tự làm lớn nhất hơn kém không quá hai lần.
  const near = assess({ packs: [pack(row('Hồ chứa Đạ Kho', 9, 5, { codes: [B], who: 'Công ty B' })), pack(rowsA[1])], own: ME, book: book(ME, mine) }); assert.deepEqual(near.firms.filter((firm) => firm.like).map((firm) => firm.name), ['Công ty B']);
  assert.deepEqual(f.filterFirms(near.firms, { like: true }).map((firm) => firm.code).sort(), [B, ME].sort(), 'lọc thì vẫn giữ công ty mình để có cái so');
});

test('ghi sổ: đọc dở thì giữ gói cũ và ghi là chưa đủ, chưa đọc được gì thì không xoá mục cũ; tên dự án đi kèm gói tên chung chung', () => {
  const old = row('Hồ chứa Đạ Bo', 12, 30), fresh = row('Gói thầu số 04: Thi công xây dựng', 9, 2, { plan: 'PL2600000009' });
  const first = f.learnFirms({}, { codes: [A], awards: [old], at: ago(3), since: 1 }); assert.deepEqual([first[A].whole, first[A].rows.length, first[A].name], [true, 1, 'Công ty A']);
  const short = f.learnFirms(first, { codes: [A], awards: [fresh], names: { PL2600000009: 'Sửa chữa hồ chứa nước Đạ Khai' }, at: ago(0), unfinished: new Set([A]) });
  assert.deepEqual([short[A].whole, short[A].rows.map((one) => one.no), short[A].rows[0].project], [false, [fresh.no, old.no], 'Sửa chữa hồ chứa nước Đạ Khai']);
  assert.deepEqual(f.learnFirms(first, { codes: [A], awards: [], at: ago(0), unfinished: new Set([A]) })[A], first[A]);
  assert.equal(f.learnFirms(first, { codes: [A], awards: [], at: ago(0) })[A].rows.length, 0, 'đọc trọn mà không có gói nào thì đúng là không có');
  // Sổ có trần; mục đọc lâu nhất bị bỏ trước. Dữ liệu hỏng không làm hỏng cả sổ.
  let many = {}; for (let i = 0; i < f.FIRMS_KEPT + 5; i++) many = f.learnFirms(many, { codes: [String(5700000000 + i)], awards: [], at: new Date(NOW + i * 1000).toISOString() });
  assert.equal(Object.keys(many).length, f.FIRMS_KEPT); assert.equal(many['5700000000'], undefined);
  assert.deepEqual(Object.keys(f.safeBook({ ...first, x: {}, 5800000005: { at: 'sai', rows: [] }, 5800000006: null })), [A]); assert.deepEqual(f.safeBook('hỏng'), {});
});

test('đọc ai: chưa đọc hoặc đọc quá một tháng; người nhiều gói đứng trước; hỏi gộp năm nhà thầu một câu, tối đa hai mươi', () => {
  const one = row('Hồ chứa Đạ Sọ', 9, 5), two = row('Hồ chứa Đạ Bo', 8, 6), b = row('Đập Đạ Tro', 7, 6, { codes: [B], who: 'Công ty B' });
  assert.deepEqual(assess({ packs: [one, two, b].map((x) => pack(x)) }).toRead, [A, B]); assert.deepEqual(assess({ packs: [one, b].map((x) => pack(x)), book: book(A, [one]) }).toRead, [B]);
  assert.deepEqual(assess({ packs: [one, b].map((x) => pack(x)), book: book(A, [one], { at: ago(2) }) }).toRead, [A, B]);
  const codes = Array.from({ length: 33 }, (_, i) => String(5800000100 + i)), tasks = f.firmTasks(codes, { since: f.sinceOf(5, NOW), until: NOW }); assert.deepEqual(tasks.map((task) => task.firms.length), [5, 5, 5, 5]);
  const filters = Object.fromEntries(tasks[0].query.filters.map((filter) => [filter.fieldName, filter])); assert.deepEqual(filters.winningCode.fieldValues, codes.slice(0, 5).map((code) => `vn${code}`)); assert.deepEqual(filters.stepCode.fieldValues, ['notify-contractor-step-4-kqlcnt']);
  assert.equal(filters.publicDate.from, Date.parse('2020-12-31T17:00:00Z'), 'từ 0 giờ ngày 1/1/2021 giờ Việt Nam'); assert.equal('keyWord' in tasks[0].query, false);
  // Mọi câu hỏi phải qua được cổng kiểm ở trang e-GP, không thì e-GP không bao giờ nhận được.
  const hook = fs.readFileSync(new URL('../GiaoSuCuiBap/page-hook.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), valid = new Function(`${hook.slice(hook.indexOf('const PLAN_KEYS = new Set('), hook.indexOf('function validatedPlan('))}\nreturn validQuery;`)();
  for (const task of [...tasks, ...f.nameTasks([row('Gói thầu số 04: Thi công xây dựng', 9, 2, { plan: 'PL2600000009' })])]) assert.equal(valid(task.query), true, JSON.stringify(task.query));
  assert.deepEqual(f.nameTasks([row('Hồ chứa', 1, 1, { plan: 'PL2600000009' }), row('Thi công xây dựng', 1, 1, { plan: 'PL2600000008' })], { PL2600000008: 'đã biết' }), [], 'chỉ hỏi tên dự án khi tên gói không nói lên điều gì và máy chưa biết');
});

test('bảng so sánh: đánh dấu ô tốt nhất, bằng nhau hết thì không đánh dấu, tiền liên danh không đem ra thi', () => {
  const a = [row('Hồ chứa Đạ Sọ', 9, 15), row('Đập Đạ Tro', 18, 20)], b = [row('Hồ chứa Đạ Kho', 4, 3, { codes: [B], who: 'Công ty B' }), row('Hồ chứa Ka Nan', 90, 20, { codes: [B, C], members: ['Công ty B', 'Công ty C'], joint: true })];
  const r = assess({ packs: [...a, ...b].map((x) => pack(x)) }), rows = Object.fromEntries(f.compareRows(r.firms.filter((firm) => firm.code !== C), r).map((line) => [line.label, line]));
  assert.deepEqual(rows['Tự làm lớn nhất'], { label: 'Tự làm lớn nhất', cells: ['18 tỷ', '4 tỷ'], best: [0] }); assert.deepEqual(rows['Liên danh lớn nhất'], { label: 'Liên danh lớn nhất', cells: ['Không có', '90 tỷ (cả liên danh)'], best: [] });
  assert.deepEqual(rows['Gói cùng hạng mục'], { label: 'Gói cùng hạng mục', cells: ['2 gói, đều tự làm', '2 gói: 1 tự làm, 1 liên danh'], best: [] }); assert.deepEqual(rows['Hợp đồng tương tự từ 7,5 tỷ'].cells, ['Đủ về giá trị', 'Cần xem thêm']); assert.equal(rows['Trúng 18 tháng qua'].cells[0], 'Chưa đọc hồ sơ', 'chưa đọc thì không nói là không có việc');
});

test('cỡ gói để chấm khi chưa ghi: giá ở giữa của các gói tìm thấy, làm tròn; không có giá thì 0', () => {
  const at = (value, more) => ({ aside: false, relevance: { tier: 5 }, price: value * TY, ...more });
  assert.equal(f.usualSize([at(6.9), at(12.4), at(18.6)]), 12.5 * TY); assert.equal(f.usualSize([at(0.23)]), 0.2 * TY); assert.equal(f.usualSize([at(3), at(900, { aside: true }), at(700, { relevance: { tier: 1 } })]), 3 * TY); assert.equal(f.usualSize([]), 0);
});

test('đi liên danh thì nhận được bao nhiêu phần gói: tính từ gói tự làm đã xong, đủ một mình rồi thì không nói', () => {
  const firm = (value, done, state = 'thieu') => ({ fit: { state }, bestSolo: { value: value * TY }, bestDone: done ? { value: done * TY } : null }), ask = { target: 40 * TY, ratio: 50 };
  const one = f.jointShare(firm(12, 7), ask); assert.deepEqual([one.cover, one.share, one.sure], [14 * TY, 35, true], 'lấy gói đã qua một năm chứ không lấy gói vừa trúng'); assert.deepEqual([one.later.cover, one.later.share], [24 * TY, 60], 'gói vừa trúng lớn hơn, nghiệm thu rồi thì nhận được nhiều hơn'); assert.equal(f.jointShare(firm(7, 7), ask).later, null); assert.equal(f.jointShare(firm(25, 7, 'xem'), ask).later, null, 'gói vừa trúng đã đủ cho cả gói thì câu trên nó nói rồi');
  const young = f.jointShare({ ...firm(12, 0), bestDone: null }, ask); assert.deepEqual([young.cover, young.sure], [24 * TY, false]); assert.equal(f.jointShare(firm(12, 7, 'du'), ask), null); assert.equal(f.jointShare(firm(0, 0), ask), null); assert.equal(f.jointShare(firm(12, 7), { target: 0, ratio: 50 }), null); assert.equal(f.jointShare(null, ask), null);
  assert.equal(f.jointShare(firm(3, 3), { target: 5 * TY, ratio: 50 }), null, 'phần việc bằng cả gói trở lên thì câu này vô nghĩa');
  const packs = [pack(row('Nâng cấp hồ chứa nước Đạ Tro', 30, 20))], all = assess({ target: 40 * TY, packs, own: ME, book: book(ME, [row('Hồ chứa nước Lạc Sơn', 7, 20, { codes: [ME], who: 'Công ty mình' })]) }); assert.match(f.ownText(all), /Đi liên danh thì gói tự làm 7 tỷ đủ mức cho phần việc tới 14 tỷ, khoảng 35% gói\. E-HSMT thường xét từng thành viên theo phần việc đảm nhận/);
  const two = assess({ target: 40 * TY, packs, own: ME, book: book(ME, [row('Hồ chứa nước Lạc Sơn', 7, 20, { codes: [ME], who: 'Công ty mình' }), row('Sửa chữa hồ chứa Đạ Lô', 12, 6, { codes: [ME], who: 'Công ty mình' })]) }); assert.match(f.ownText(two), /khoảng 35% gói; gói 12 tỷ \(\d+\/\d{4}\) nghiệm thu rồi thì tới 24 tỷ, khoảng 60% gói\. E-HSMT/);
});
