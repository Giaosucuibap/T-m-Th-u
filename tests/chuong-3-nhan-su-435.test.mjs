/* ============================================================================
 *  4.35.0 — NHÂN SỰ, THIẾT BỊ: từ Chương III tới câu kết luận, trang Hôm nay, bản tin, sao lưu
 *
 *  Bài này khoá phần NỐI của bản 4.35.0:
 *    · hai bảng "Nhân sự chủ chốt", "Thiết bị thi công chủ yếu" của Mục 2.2 Chương III được bóc đúng (lib/chapter3.js), kể cả hàng bị ngắt trang, ô chỉ ghi con số,
 *      và bảng dán từ trang web; trên e-GP hai bảng này là webform riêng nên dán riêng vào gói đã đọc thì được ghép thêm (lib/runtime-needs.js);
 *    · khung "Chương III đòi gì" có thêm hai hàng, câu kết luận nói thiếu người, thiếu máy mà không đổi kết luận về hợp đồng tương tự (lib/needs-fit.js, lib/needs-view.js);
 *    · hồ sơ năng lực giữ hai danh sách qua mọi đường ghi (lib/capability.js, lệnh UPDATE_SETTINGS, bản sao lưu);
 *    · giấy tờ sắp hết hạn lên trang Hôm nay và bản tin sáng, bản tin không nhắc một tờ giấy suốt 60 ngày (lib/home-summary.js, lib/morning-bulletin.js).
 *  CHƯA có Chương III thật nào của e-GP có hai bảng này để đối chiếu: bảng ở đây dựng theo tên cột của mẫu E-HSMT xây lắp (tools/test/mock-hsmt.mjs).
 *  Mọi họ tên, tên công trình, mã số thuế là bịa.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { background } from './nen-gia-426.mjs';
import { readNeeds } from '../GiaoSuCuiBap/lib/chapter3.js';
import { readPdf } from '../GiaoSuCuiBap/lib/pdf-text.js';
import { createNeedsRuntime, parseDoc } from '../GiaoSuCuiBap/lib/runtime-needs.js';
import { judgeNeeds, asksOf } from '../GiaoSuCuiBap/lib/needs-fit.js';
import { fitFromAsks, fitFor } from '../GiaoSuCuiBap/lib/own-fit.js';
import { packCard } from '../GiaoSuCuiBap/lib/telegram-cards.js';
import { needsBlock, GROUPS, groupOf } from '../GiaoSuCuiBap/lib/needs-view.js';
import { normalizeCapability, applyCapability } from '../GiaoSuCuiBap/lib/capability.js';
import { buildHomeSummary } from '../GiaoSuCuiBap/lib/home-summary.js';
import { buildBulletin, papersForBulletin, PAPER_DAILY, PAPER_WEEKLY, PAPER_LINES } from '../GiaoSuCuiBap/lib/morning-bulletin.js';
import { papersDue } from '../GiaoSuCuiBap/lib/resources.js';
import { buildSafeBackupState } from '../GiaoSuCuiBap/lib/backup.js';
import { matchRequirements } from '../GiaoSuCuiBap/lib/hsmt-ai.js';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import { chapterPdf, needsFor, crewFor } from '../tools/test/mock-hsmt.mjs';

const NOW = Date.parse('2026-12-28T03:00:00Z'), TY = 1e9;   // thứ Hai 28/12/2026, 10:00 giờ Việt Nam
const read = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8');
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const BINH = { id: 'ns-1', name: 'Lê Văn Bình', job: 'Chỉ huy trưởng công trường', degree: 'dai-hoc', cert: 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', certGrade: 'II', certExpiry: '2028-06-30', years: 12 };
const DUNG = { id: 'ns-2', name: 'Trần Quốc Dũng', job: 'Cán bộ kỹ thuật thi công', degree: 'dai-hoc', years: 7 }, HOA = { id: 'ns-3', name: 'Phạm Thị Hoa', job: 'Cán bộ kỹ thuật thi công', degree: 'cao-dang', years: 5 };
const KHANG = { id: 'ns-4', name: 'Đỗ Minh Khang', job: 'Cán bộ phụ trách an toàn lao động', degree: 'cao-dang', years: 6 }, LONG = { id: 'ns-5', name: 'Võ Thành Long', job: 'Trắc đạc', degree: 'trung-cap', years: 9 };
const CREW = [BINH, DUNG, HOA, KHANG, LONG];
const FLEET = [{ id: 'tb-1', kind: 'Máy đào bánh xích', spec: 'gầu 0,8 m3', count: 2 }, { id: 'tb-2', kind: 'Ô tô tự đổ', spec: '10 tấn', count: 3, own: 'thue' }, { id: 'tb-3', kind: 'Máy trộn bê tông', spec: '250 lít', count: 4 }, { id: 'tb-4', kind: 'Máy đầm dùi', count: 6 }, { id: 'tb-5', kind: 'Máy khoan phụt vữa', count: 1 }];

/* ------------------------------------------------------------------ bóc hai bảng từ Chương III --- */
const row = (cells, lefts) => ({ kind: 'row', page: 1, cells: cells.map((one, i) => ({ left: lefts[i], right: lefts[i] + 80, text: one })).filter((cell) => cell.text !== '') });
const S = [30, 70, 250, 320, 420, 540], G = [30, 70, 420];
const S_HEAD = ['STT', 'Vị trí công việc', 'Số lượng', 'Tổng số năm kinh nghiệm (tối thiểu ___ năm)', 'Kinh nghiệm trong các công việc tương tự (tối thiểu ___ năm)', 'Chứng chỉ/trình độ chuyên môn'], G_HEAD = ['STT', 'Loại thiết bị và đặc điểm thiết bị', 'Số lượng tối thiểu cần có'];
test('bảng nhân sự, thiết bị trong tệp PDF của Chương III: đọc đủ từng vị trí, từng loại máy; ô chỉ ghi con số lấy nghĩa theo tên cột; gói không có hai bảng thì để trống', async () => {
  const base = needsFor({ price: 24e9, topic: 'Kè chống sạt lở bờ suối' }), plain = readNeeds(await readPdf(new Uint8Array(chapterPdf(base)))); assert.equal(plain.ok, true); assert.deepEqual([plain.staff, plain.gear], [[], []]);
  const pdf = await readPdf(new Uint8Array(chapterPdf({ ...base, crew: crewFor(base) }))); assert.equal(pdf.ok, true); assert.equal(pdf.pages, 3, 'hai bảng làm Chương III dài sang trang thứ ba, có tiêu đề lặp lại');
  const got = readNeeds(pdf); assert.equal(got.ok, true); assert.equal(got.similar.length, 1, 'bảng hợp đồng tương tự vẫn đọc như cũ');
  assert.deepEqual(got.staff.map((one) => [one.text, one.count]), [['Chỉ huy trưởng công trình', 1], ['Cán bộ kỹ thuật thi công', 2], ['Cán bộ phụ trách an toàn lao động', 1], ['Cán bộ trắc đạc', 1]]);
  assert.deepEqual(got.staff[0].more, ['7 năm kinh nghiệm', '5 năm làm công việc tương tự', 'Tốt nghiệp đại học trở lên chuyên ngành thủy lợi; có chứng chỉ hành nghề giám sát thi công xây dựng công trình nông nghiệp và phát triển nông thôn hạng III trở lên']);
  assert.deepEqual(got.staff[2].more, ['3 năm kinh nghiệm', 'Cao đẳng trở lên'], 'ô kinh nghiệm tương tự để trống thì không có gì');
  assert.deepEqual(got.gear.map((one) => [one.text, one.count, one.more]), [['Máy đào dung tích gầu ≥ 0,8 m3', 2, []], ['Ô tô tự đổ tải trọng ≥ 7 tấn', 3, []], ['Máy trộn bê tông ≥ 250 lít', 2, []], ['Máy đầm dùi', 4, []], ['Máy khoan phụt vữa', 1, []]]);
  assert.deepEqual(['staffCut' in got, 'gearCut' in got, 'staffCut' in plain], [false, false, false], 'bảng đọc trọn thì không có dấu "đọc thiếu"');
  assert.equal(readNeeds(await readPdf(new Uint8Array(chapterPdf({ ...needsFor({ price: 30e9, topic: 'Đường giao thông' }), crew: crewFor({ structure: 'công trình giao thông đường bộ' }) })))).gear.at(-1).text, 'Máy lu rung ≥ 16 tấn');
});
test('bảng nhân sự: tiêu đề lặp lại ở đầu trang sau, hàng bị ngắt trang được nối vào dòng trước; ô chữ ở cột kinh nghiệm được ghi kèm tên cột; cột số thứ tự bị bỏ', () => {
  const blocks = [{ kind: 'line', page: 1, text: 'a) Nhân sự chủ chốt' }, row(S_HEAD, S),
    row(['1', 'Chỉ huy trưởng công trình', '01', '7', 'Tối thiểu 05 năm hoặc tối thiểu 01 hợp đồng', 'Đại học; chứng chỉ hành nghề giám sát hạng III'], S), row(['2', 'Cán bộ phụ trách an toàn', '1', '3', '', 'Có chứng nhận huấn luyện'], S),
    row(S_HEAD, S), row(['', 'lao động, vệ sinh môi trường', '', '', '', 'an toàn lao động còn hiệu lực'], S), row(['3', 'Cán bộ trắc đạc', '2', '', '2', 'Trung cấp trở lên'], S), row(['', '', '', '', '', ''], S), row(['4', 'Thủ kho', '0', '', '', ''], S),
    { kind: 'line', page: 2, text: 'b) Thiết bị thi công chủ yếu' }, row(G_HEAD, G), row(['1', 'Máy đào ≥ 0,8 m3', '02 chiếc'], G), row(['', 'bánh xích hoặc bánh lốp', ''], G), row(['2', 'Ô tô tự đổ', 'đủ dùng'], G), row(['3', 'Máy đầm dùi', '4'], G)];
  const got = readNeeds({ blocks, text: '' });
  assert.deepEqual(got.staff, [{ text: 'Chỉ huy trưởng công trình', count: 1, more: ['7 năm kinh nghiệm', 'Kinh nghiệm công việc tương tự: Tối thiểu 05 năm hoặc tối thiểu 01 hợp đồng', 'Đại học; chứng chỉ hành nghề giám sát hạng III'] },
    { text: 'Cán bộ phụ trách an toàn lao động, vệ sinh môi trường', count: 1, more: ['3 năm kinh nghiệm', 'Có chứng nhận huấn luyện', 'an toàn lao động còn hiệu lực'] }, { text: 'Cán bộ trắc đạc', count: 2, more: ['2 năm làm công việc tương tự', 'Trung cấp trở lên'] }]);
  assert.deepEqual(got.gear.map((one) => [one.text, one.count]), [['Máy đào ≥ 0,8 m3 bánh xích hoặc bánh lốp', 2]], 'dòng không đọc được số lượng thì bảng dừng ở đó, không đoán');
  assert.deepEqual([got.gearCut, got.staffCut], [true, undefined], 'bảng thiết bị còn dòng không lấy được nên mang dấu "đọc thiếu"; dòng số lượng 0 của bảng nhân sự thì không phải đọc thiếu');
  // Dòng số lượng 0 ở giữa bảng: bỏ dòng đó, đọc tiếp các dòng sau; phần nối của nó không dính vào dòng trước.
  const zero = readNeeds({ blocks: [row(S_HEAD, S), row(['1', 'Chỉ huy trưởng công trình', '1', '', '', ''], S), row(['2', 'Cán bộ phụ trách an toàn', '0', '', '', ''], S), row(['', 'lao động (nếu có)', '', '', '', ''], S), row(['3', 'Cán bộ trắc đạc', '2', '', '', ''], S)], text: '' });
  assert.deepEqual(zero.staff.map((one) => [one.text, one.count]), [['Chỉ huy trưởng công trình', 1], ['Cán bộ trắc đạc', 2]]); assert.equal(zero.staffCut, undefined);
  // Dòng có số thứ tự, có tên mà ô số lượng để trống: không đoán là 1, bảng dừng và mang dấu "đọc thiếu".
  const blankCount = readNeeds({ blocks: [row(S_HEAD, S), row(['1', 'Cán bộ trắc đạc', '1', '', '', ''], S), row(['2', 'Cán bộ thí nghiệm', '', '', '', 'Trung cấp'], S), row(['3', 'Thủ kho', '1', '', '', ''], S)], text: '' });
  assert.deepEqual([blankCount.staff.map((one) => one.text), blankCount.staffCut], [['Cán bộ trắc đạc'], true]);
  assert.equal(readNeeds({ blocks: [row(G_HEAD, G), row(['1', 'Máy đào', '2'], G), row(['2', 'Ô tô tự đổ'], G), row(['3', 'Máy đầm dùi', '4'], G)], text: '' }).gearCut, true, 'dòng chỉ có số thứ tự và tên, không có ô số lượng');
  // Bảng thiết bị đứng ngay sau bảng nhân sự, không có dòng chữ ngăn: tiêu đề của bảng sau không bị nối vào người cuối của bảng trước.
  const tight = readNeeds({ blocks: [row(S_HEAD, S), row(['1', 'Cán bộ trắc đạc', '1', '', '', ''], S), row(G_HEAD, G), row(['1', 'Máy đầm dùi', '4'], G)], text: '' }); assert.deepEqual(tight.staff.map((one) => one.text), ['Cán bộ trắc đạc']); assert.deepEqual(tight.gear.map((one) => one.text), ['Máy đầm dùi']);
  // Bảng thiết bị không có cột số thứ tự đứng ngay sau bảng nhân sự: dòng tiêu đề của nó nằm đúng cột tên, không có số lượng, trông như phần nối của hàng bị ngắt trang, nhưng không được nối vào người cuối.
  const noStt = readNeeds({ blocks: [row(S_HEAD, S), row(['1', 'Cán bộ trắc đạc', '1', '', '', ''], S), row(['', 'Loại thiết bị và đặc điểm thiết bị', '', '', '', 'Số lượng tối thiểu cần có'], S), row(['', 'Máy đầm dùi', '', '', '', '4'], S)], text: '' });
  assert.deepEqual(noStt.staff.map((one) => one.text), ['Cán bộ trắc đạc']); assert.deepEqual(noStt.gear.map((one) => [one.text, one.count]), [['Máy đầm dùi', 4]]);
  // Tên cột của bảng sau ghi kiểu khác ("Máy móc, thiết bị thi công"): riêng ô "Số lượng…" ở dòng tiêu đề đã đủ để biết bảng nhân sự kết thúc.
  const named = readNeeds({ blocks: [row(S_HEAD, S), row(['1', 'Cán bộ trắc đạc', '1', '', '', ''], S), row(['', 'Máy móc, thiết bị thi công', '', '', '', 'Số lượng yêu cầu'], S), row(['', 'Máy đầm dùi', '', '', '', '4'], S)], text: '' });
  assert.deepEqual([named.staff.map((one) => one.text), named.gear.map((one) => one.text)], [['Cán bộ trắc đạc'], ['Máy đầm dùi']]);
  // Bảng sau có tiêu đề không ghi "Số lượng" (máy không đọc bảng đó): tiêu đề và các hàng của nó cũng không được nối vào người cuối.
  const other = readNeeds({ blocks: [row(S_HEAD, S), row(['1', 'Cán bộ trắc đạc', '1', '', '', ''], S), row(['', 'Loại thiết bị', '', '', '', 'Đặc điểm kỹ thuật'], S), row(['', 'Máy đầm dùi', '', '', '', 'loại 1,5 kW'], S)], text: '' });
  assert.deepEqual(other.staff, [{ text: 'Cán bộ trắc đạc', count: 1, more: [] }]);
  // Một hàng của chính bảng nhân sự có ô điều kiện mở đầu bằng chữ "Số lượng" vẫn là một hàng, bảng không dừng ở đó.
  const sly = readNeeds({ blocks: [row(S_HEAD, S), row(['1', 'Chỉ huy trưởng công trình', '1', '', '', 'Số lượng công trình đã làm chỉ huy trưởng: 02'], S), row(['2', 'Cán bộ trắc đạc', '1', '', '', ''], S)], text: '' }); assert.deepEqual(sly.staff.map((one) => one.text), ['Chỉ huy trưởng công trình', 'Cán bộ trắc đạc']);
  // Tên cột hồ sơ ghi hơi khác mẫu vẫn nhận.
  for (const [head, key] of [[['TT', 'Vị trí', 'Số lượng'], 'staff'], [['TT', 'Chức danh', 'Số lượng (người)'], 'staff'], [['STT', 'Tên thiết bị', 'Số lượng'], 'gear'], [['STT', 'Thiết bị thi công chủ yếu', 'Số lượng yêu cầu'], 'gear'], [['STT', 'Loại máy', 'Số lượng'], 'gear']])
    assert.equal(readNeeds({ blocks: [row(head, G), row(['1', key === 'staff' ? 'Chỉ huy trưởng' : 'Máy đào', '2'], G)], text: '' })[key].length, 1, head.join(' | '));
  assert.deepEqual(readNeeds({ blocks: [row(['STT', 'Hạng mục', 'Số lượng'], G), row(['1', 'Kè đá hộc', '2'], G)], text: '' }).staff, [], 'bảng khối lượng không phải bảng nhân sự');
  const long = (n) => readNeeds({ blocks: Array.from({ length: n + 1 }, (_, i) => (i ? row([String(i), `Máy số ${i}`, '1'], G) : row(G_HEAD, G))), text: '' });
  assert.deepEqual([long(39).gear.length, long(39).gearCut], [30, true], 'giữ tối đa 30 dòng, và nói là bảng còn dài hơn'); assert.deepEqual([long(30).gear.length, long(30).gearCut], [30, undefined]);
});
const PASTED = ['STT\tVị trí công việc\tSố lượng\tKinh nghiệm trong các công việc tương tự\tChứng chỉ/trình độ chuyên môn', '1\tChỉ huy trưởng công trình\t1\tTối thiểu 05 năm hoặc tối thiểu 01 hợp đồng\tĐại học, chứng chỉ hành nghề giám sát hạng III', '2\tCán bộ kỹ thuật thi công\t2\t3 năm\tCao đẳng trở lên', '',
  'STT\tLoại thiết bị và đặc điểm thiết bị\tSố lượng tối thiểu cần có', '1\tMáy đào ≥ 0,8 m3\t2', '2\tÔ tô tự đổ ≥ 7 tấn\t3'].join('\n');
const SIMILAR = 'Kinh nghiệm thực hiện hợp đồng xây lắp tương tự Từ ngày 01 tháng 01 năm 2022 đến thời điểm đóng thầu, nhà thầu đã hoàn thành tối thiểu 01 công trình có: loại kết cấu: công trình thủy lợi, cấp: III trở lên có giá trị là (V): 9.500.000.000 VND với tư cách là nhà thầu chính.';
test('bảng dán từ trang web (mỗi ô cách nhau một tab) cũng đọc được; dán cùng phần chữ hợp đồng tương tự thì có đủ cả ba', () => {
  const crew = readNeeds(PASTED); assert.equal(crew.ok, false, 'chỉ có hai bảng thì chưa phải một Chương III');
  assert.deepEqual(crew.staff, [{ text: 'Chỉ huy trưởng công trình', count: 1, more: ['Kinh nghiệm công việc tương tự: Tối thiểu 05 năm hoặc tối thiểu 01 hợp đồng', 'Đại học, chứng chỉ hành nghề giám sát hạng III'] }, { text: 'Cán bộ kỹ thuật thi công', count: 2, more: ['Kinh nghiệm công việc tương tự: 3 năm', 'Cao đẳng trở lên'] }]);
  assert.deepEqual(crew.gear, [{ text: 'Máy đào ≥ 0,8 m3', count: 2, more: [] }, { text: 'Ô tô tự đổ ≥ 7 tấn', count: 3, more: [] }]);
  const all = readNeeds(`${SIMILAR}\n${PASTED}`); assert.equal(all.ok, true); assert.deepEqual([all.similar[0].value, all.staff.length, all.gear.length], [9.5e9, 2, 2]);
  assert.deepEqual([readNeeds(SIMILAR).staff, readNeeds('STT Vị trí công việc Số lượng 1 Chỉ huy trưởng 1').staff], [[], []], 'chữ dán không có dấu tab thì không đoán ra bảng');
  // Bảng dán không có cột số thứ tự, sau bảng là một dòng chữ thường: dòng đó không phải hàng của bảng, không được nối vào tên vị trí cuối.
  assert.deepEqual(readNeeds('Vị trí công việc\tSố lượng\nChỉ huy trưởng công trình\t1\nGhi chú: nhà thầu kê khai theo mẫu số 06A').staff, [{ text: 'Chỉ huy trưởng công trình', count: 1, more: [] }]);
});

/* ------------------------------------------------------------------ dán riêng hai bảng vào gói đã đọc --- */
function needsRuntime({ capability = {}, contracts = [] } = {}) {
  const data = {}; let chain = Promise.resolve();
  const store = { get: async (d) => ({ ...structuredClone(d), ...Object.fromEntries(Object.keys(d).filter((k) => k in data).map((k) => [k, structuredClone(data[k])])) }), set: async (patch) => { Object.assign(data, structuredClone(patch)); } };
  const tabs = { create: async () => ({ id: 1 }), remove: async () => {}, get: async () => { throw new Error('không mở trang nào'); }, update: async () => ({}), onCreated: { addListener() {}, removeListener() {} } };
  return { data, runtime: createNeedsRuntime({ store, withLock: (fn) => (chain = chain.then(fn, fn)), tabs, readSettings: async () => ({ capability }), readBook: async () => ({}), readContracts: async () => contracts, limits: {}, version: '4.35.0', now: () => NOW }) };
}
test('dán riêng hai bảng nhân sự, thiết bị: gói đã đọc Chương III thì ghép thêm, phần hợp đồng tương tự giữ nguyên; gói chưa đọc thì nói phải đọc trước', async () => {
  const { runtime, data } = needsRuntime(), no = 'IB2600555001';
  const early = await runtime.paste({ no, text: PASTED }); assert.equal(early.ok, false); assert.match(early.message, /^Phần vừa đưa vào có bảng nhân sự, thiết bị, nhưng gói này chưa đọc được Chương III\./); assert.equal(data.hsmtNeeds, undefined, 'chưa ghi gì');
  const first = await runtime.paste({ no, version: '00', text: SIMILAR }); assert.equal(first.ok, true); assert.deepEqual([first.entry.needs.staff, first.entry.needs.gear, first.entry.via], [[], [], 'dan']);
  const added = await runtime.paste({ no, version: '00', text: PASTED }); assert.deepEqual([added.ok, added.crew], [true, { staff: 2, gear: 2 }]);
  const kept = (await runtime.view({ nos: [no] })).entries[no]; assert.deepEqual([kept.needs.similar[0].value, kept.needs.staff.length, kept.needs.gear.length, kept.via, kept.at], [9.5e9, 2, 2, 'dan', first.entry.at]);
  // Dán riêng bảng thiết bị lần nữa: chỉ bảng thiết bị bị thay, bảng nhân sự còn nguyên.
  const gear = await runtime.paste({ no, text: 'STT\tLoại thiết bị và đặc điểm thiết bị\tSố lượng tối thiểu cần có\n1\tMáy đầm dùi\t4' }); assert.deepEqual(gear.crew, { staff: 0, gear: 1 });
  const after = (await runtime.view({ nos: [no] })).entries[no]; assert.deepEqual([after.needs.staff.length, after.needs.gear.map((one) => one.text)], [2, ['Máy đầm dùi']]);
  // Bảng dán thiếu (một dòng không có số lượng) thì bản ghi mang dấu "đọc thiếu"; dán lại bảng đủ thì dấu được gỡ, bảng nhân sự không bị đụng tới.
  await runtime.paste({ no, text: 'STT\tLoại thiết bị và đặc điểm thiết bị\tSố lượng tối thiểu cần có\n1\tMáy đầm dùi\t4\n2\tMáy bơm nước\ttheo biện pháp thi công' }); assert.deepEqual([(await runtime.view({ nos: [no] })).entries[no].needs.gearCut, (await runtime.view({ nos: [no] })).entries[no].needs.gear.length], [true, 1]);
  await runtime.paste({ no, text: 'STT\tLoại thiết bị và đặc điểm thiết bị\tSố lượng tối thiểu cần có\n1\tMáy đầm dùi\t4' }); const clean = (await runtime.view({ nos: [no] })).entries[no].needs; assert.deepEqual(['gearCut' in clean, clean.staff.length], [false, 2]);
  assert.match((await runtime.paste({ no, text: 'chào anh' })).message, /không thấy mục hợp đồng tương tự/); assert.equal((await runtime.view({ nos: [no] })).entries[no].needs.staff.length, 2, 'dán nhầm không làm mất gì');
  const doc = await parseDoc({ kind: 'text', text: PASTED }); assert.deepEqual([doc.needs, doc.crew.staff.length, doc.crew.gear.length, doc.problem], [null, 2, 2, 'khong-co-muc']); assert.equal((await parseDoc({ kind: 'text', text: 'không có gì' })).crew, null);
});
test('phần nền: "công ty mình" có thêm hai danh sách để so; bảng "các gói đã đọc đòi gì" gom từ các gói đã đọc', async () => {
  const { runtime } = needsRuntime({ capability: normalizeCapability({ people: CREW, machines: FLEET, taxCode: '5800000123' }) });
  const own = await runtime.own(); assert.deepEqual([own.people.length, own.machines.length, own.people[0].name, own.machines[0].kind], [5, 5, 'Lê Văn Bình', 'Máy đào bánh xích']);
  assert.deepEqual(await runtime.demand(), { ok: true, packs: 0, staff: [], gear: [] });
  await runtime.paste({ no: 'IB2600555001', text: `${SIMILAR}\n${PASTED}` }); await runtime.paste({ no: 'IB2600555002', text: SIMILAR }); await runtime.paste({ no: 'IB2600555003', text: `${SIMILAR}\nSTT\tVị trí công việc\tSố lượng\n1\tCán bộ kỹ thuật\t4\n2\tCán bộ thí nghiệm\t1` });
  const demand = await runtime.demand(); assert.equal(demand.packs, 2, 'gói không có bảng nhân sự, thiết bị thì không đếm');
  assert.deepEqual(demand.staff, [{ id: 'ky-thuat', label: 'kỹ thuật thi công', packs: 2, most: 4, have: 2 }, { id: 'chi-huy', label: 'chỉ huy trưởng', packs: 1, most: 1, have: 1 }, { id: 'thi-nghiem', label: 'thí nghiệm', packs: 1, most: 1, have: 0 }]);
  assert.deepEqual(demand.gear, [{ id: 'o-to', label: 'ô tô tự đổ', packs: 1, most: 3, have: 3 }, { id: 'dao', label: 'máy đào', packs: 1, most: 2, have: 2 }]);
  const blank = needsRuntime(); assert.deepEqual([(await blank.runtime.own()).people, (await blank.runtime.own()).machines], [[], []]);
});

/* ------------------------------------------------------------------ hai hàng mới và câu kết luận --- */
const need = (value, more = {}) => ({ applies: true, similar: [{ count: 1, unit: 'công trình', structure: 'công trình thủy lợi', grade: null, value, since: '2021-01-01', role: '', quote: 'câu trích' }], finance: null, revenue: null, joint: 'phan-viec', ...more });   // không ghi cấp: câu kết luận không kèm lời nhắc đối chiếu cấp
const DAM = { no: 'IB1', name: 'Sửa chữa đập dâng Đạ Đum', project: '', value: 4.27 * TY, at: '2024-09-01', joint: false };
const own = (more = {}) => ({ taxCode: '9900000101', read: true, rows: [DAM], contracts: [], cash: 0, revenue: 0, ...more });
const judge = (needs, mine, price = 8 * TY) => judgeNeeds(needs, { price, own: mine, now: NOW });
const STAFF = [{ text: 'Chỉ huy trưởng công trình', count: 1, more: ['7 năm kinh nghiệm', 'Đại học'] }, { text: 'Cán bộ kỹ thuật thi công', count: 2, more: [] }], GEAR = [{ text: 'Máy đào ≥ 0,8 m3', count: 2, more: [] }, { text: 'Máy đầm dùi', count: 4, more: [] }];
const rowOf = (result, id) => result.rows.find((one) => one.id === id);
test('khung Chương III có thêm hai hàng Nhân sự chủ chốt và Thiết bị thi công khi gói có bảng yêu cầu; gói không có bảng thì không có hàng', () => {
  const none = judge(need(4 * TY), own({ people: CREW, machines: FLEET })); assert.deepEqual(none.rows.map((one) => one.id), ['similar0']); assert.equal(none.verdict.text, '', 'gói không đòi nhân sự, thiết bị thì câu kết luận như trước');
  const full = judge(need(4 * TY, { staff: STAFF, gear: GEAR }), own({ people: CREW, machines: FLEET }));
  assert.deepEqual(full.rows.map((one) => [one.id, one.title, one.need, one.state]), [['similar0', full.rows[0].title, full.rows[0].need, 'du'], ['staff', 'Nhân sự chủ chốt', '2 vị trí, 3 người', 'du'], ['gear', 'Thiết bị thi công', '2 loại máy, 6 chiếc', 'du']]);
  assert.deepEqual([rowOf(full, 'staff').text, rowOf(full, 'gear').text, rowOf(full, 'staff').quote], ['Xếp đủ người cho 2 vị trí, các điều kiện đọc được đều đạt.', 'Đủ 2 loại máy hồ sơ đòi.', '']); assert.deepEqual(rowOf(full, 'staff').items.map((one) => one.state), ['du', 'du']);
  assert.deepEqual([full.verdict.id, full.verdict.tone, full.verdict.text], ['du', 'good', 'Nhân sự, thiết bị đã khai cũng đủ.']);
  assert.equal(rowOf(judge(need(4 * TY, { staff: [{ text: 'Chỉ huy trưởng', count: 1 }] }), own({ people: CREW })), 'staff').need, '1 vị trí'); assert.equal(rowOf(judge(need(4 * TY, { gear: [{ text: 'Máy đào', count: 1 }] }), own()), 'gear').need, '1 loại máy');
});
test('câu kết luận: chưa khai thì nói chưa so được; thiếu người, thiếu máy thì nói thiếu gì và việc cần làm; không làm đổi kết luận về hợp đồng tương tự và tiền', () => {
  const needs = need(4 * TY, { staff: STAFF, gear: GEAR });
  const blank = judge(needs, own()); assert.deepEqual([blank.verdict.id, blank.verdict.text], ['du', 'Chưa khai nhân sự chủ chốt, thiết bị thi công nên chưa so được hai mục đó.']); assert.deepEqual([rowOf(blank, 'staff').state, rowOf(blank, 'staff').text], ['chua', 'Chưa khai nhân sự ở trang Năng lực công ty.']);
  const three = judge({ ...needs, finance: { value: 2 * TY, quote: '' } }, own()); assert.equal(three.verdict.text, 'Chưa khai nguồn lực tài chính, nhân sự chủ chốt, thiết bị thi công nên chưa so được ba mục đó.');
  const four = judge({ ...needs, finance: { value: 2 * TY, quote: '' }, revenue: { value: 9 * TY, years: 3, quote: '' } }, own()); assert.match(four.verdict.text, /nên chưa so được bốn mục đó\.$/);
  const one = judge(need(4 * TY, { staff: STAFF }), own({ machines: FLEET })); assert.equal(one.verdict.text, 'Chưa khai nhân sự chủ chốt nên chưa so được mục đó.');
  // Thiếu người: kết luận riêng, giọng nhắc việc.
  const lack = judge(needs, own({ people: [BINH, DUNG], machines: FLEET }));
  assert.deepEqual([lack.verdict.id, lack.verdict.tone, lack.verdict.title], ['thieu-nguoi-may', 'warn', 'Đủ hợp đồng tương tự, còn thiếu nhân sự']);
  assert.equal(lack.verdict.text, 'Thiếu 1 trong 2 vị trí: Cán bộ kỹ thuật thi công. Tuyển, thuê hoặc ký hợp đồng nguyên tắc trước ngày nộp; hồ sơ cho bổ sung, thay thế tới đâu thì đọc đúng mục đó trong Chương III.');
  const both = judge(needs, own({ people: [BINH, DUNG], machines: FLEET.slice(1) })); assert.equal(both.verdict.title, 'Đủ hợp đồng tương tự, còn thiếu nhân sự và thiết bị'); assert.match(both.verdict.text, /^Thiếu 1 trong 2 vị trí: Cán bộ kỹ thuật thi công\. Thiếu 1 trong 2 loại máy: Máy đào ≥ 0,8 m3\. Tuyển, thuê/);
  assert.equal(judge(needs, own({ people: CREW, machines: FLEET.slice(1) })).verdict.title, 'Đủ hợp đồng tương tự, còn thiếu thiết bị');
  // Còn điều phải đối chiếu: vẫn là "đủ" về hợp đồng tương tự, nhưng không nói nhân sự "cũng đủ".
  const check = judge(need(4 * TY, { staff: [{ text: 'Chỉ huy trưởng', count: 1, more: ['5 năm làm công việc tương tự'] }] }), own({ people: CREW })); assert.deepEqual([check.verdict.id, check.verdict.text], ['du', 'Nhân sự, thiết bị xếp đủ theo danh sách đã khai, còn điều kiện phải đối chiếu.']);
  // Hợp đồng tương tự chưa đủ, thiếu tiền: kết luận cũ giữ nguyên, thêm một câu về người và máy.
  const joint = judge(need(11.25 * TY, { staff: STAFF, gear: GEAR }), own({ people: [BINH], machines: FLEET }), 22.5 * TY); assert.equal(joint.verdict.id, 'lien-danh'); assert.match(joint.verdict.text, / Còn thiếu nhân sự chủ chốt, xem bảng dưới\.$/);
  const money = judge({ ...needs, finance: { value: 6 * TY, quote: '' } }, own({ cash: 2 * TY, people: [BINH], machines: [] })); assert.deepEqual([money.verdict.id, money.verdict.text], ['thieu-tien', 'Còn thiếu nguồn lực tài chính. Còn thiếu nhân sự chủ chốt, xem bảng dưới.']);
  const enough = judge({ ...needs, finance: { value: 2 * TY, quote: '' } }, own({ cash: 3 * TY, people: CREW, machines: FLEET })); assert.equal(enough.verdict.text, 'Các số tài chính đã khai cũng đủ. Nhân sự, thiết bị đã khai cũng đủ.');
  assert.equal(judge({ ...need(0), applies: false, similar: [], staff: STAFF }, own({ people: [BINH] })).verdict.id, 'khong-doi', 'gói không đòi hợp đồng tương tự: thiếu người không biến thành "thiếu"');
  // Bảng trong hồ sơ đọc thiếu: dù xếp đủ các dòng đọc được cũng chỉ là "phải xem", kèm lời nhắc xem đủ bảng; đã thiếu thì vẫn là thiếu.
  const cut = judge({ ...needs, staffCut: true, gearCut: true }, own({ people: CREW, machines: FLEET }));
  assert.deepEqual([rowOf(cut, 'staff').state, rowOf(cut, 'gear').state], ['xem', 'xem']); assert.equal(rowOf(cut, 'staff').text, 'Xếp đủ người cho 2 vị trí, các điều kiện đọc được đều đạt. Bảng nhân sự trong hồ sơ còn dòng máy không đọc được số lượng: xem đủ bảng trên e-GP.');
  assert.match(rowOf(cut, 'gear').text, / Bảng thiết bị trong hồ sơ còn dòng máy không đọc được số lượng: xem đủ bảng trên e-GP\.$/); assert.deepEqual([cut.verdict.id, cut.verdict.text], ['du', 'Nhân sự, thiết bị xếp đủ theo danh sách đã khai, còn điều kiện phải đối chiếu.']);
  const cutLack = judge({ ...needs, staffCut: true }, own({ people: [BINH, DUNG], machines: FLEET })); assert.equal(rowOf(cutLack, 'staff').state, 'thieu'); assert.match(rowOf(cutLack, 'staff').text, /^Thiếu 1 trong 2 vị trí: Cán bộ kỹ thuật thi công\. Bảng nhân sự trong hồ sơ còn dòng/); assert.equal(rowOf(cutLack, 'gear').text, 'Đủ 2 loại máy hồ sơ đòi.');
  assert.match(rowOf(judge({ ...needs, staffCut: true }, own()), 'staff').text, /^Chưa khai nhân sự ở trang Năng lực công ty\. Bảng nhân sự trong hồ sơ còn dòng/);
  // Chưa có hợp đồng nào của công ty để so (chưa ghi mã số thuế, chưa khai hợp đồng): kết luận vẫn là "chưa có số liệu", nhưng người và máy đã khai thì thiếu gì được nói ngay ở dòng kết luận.
  const bare = { taxCode: '', read: false, rows: [], contracts: [], cash: 0, revenue: 0 }, noWorks = judge(needs, { ...bare, people: [BINH, DUNG], machines: FLEET.slice(1) });
  assert.deepEqual([noWorks.verdict.id, noWorks.verdict.text], ['chua', 'Ghi mã số thuế công ty mình một lần là máy tự so. Còn thiếu nhân sự chủ chốt và thiết bị thi công, xem bảng dưới.']);
  assert.equal(judge(needs, { ...bare, people: CREW, machines: FLEET }).verdict.text, 'Ghi mã số thuế công ty mình một lần là máy tự so.', 'đủ người, đủ máy thì không thêm câu nào');
  assert.equal(asksOf(needs, { price: 8 * TY, own: { ...bare, people: [BINH] }, now: NOW }).title, '', 'chưa có số liệu hợp đồng thì tin Telegram và bộ săn chưa có kết luận theo Chương III');
});
test('bộ săn và tin Telegram: gói đủ hợp đồng tương tự mà còn thiếu người, thiếu máy đứng ở bậc "sát ngưỡng" như gói còn vướng tài chính, không rơi về ước lượng theo giá', () => {
  const needs = need(4 * TY, { staff: STAFF, gear: GEAR }), lack = asksOf(needs, { price: 8 * TY, own: own({ people: [BINH, DUNG], machines: FLEET }), now: NOW });
  assert.equal(lack.title, 'Đủ hợp đồng tương tự, còn thiếu nhân sự'); assert.match(lack.verdict, /^Đủ hợp đồng tương tự, còn thiếu nhân sự\. Thiếu 1 trong 2 vị trí: Cán bộ kỹ thuật thi công\. Tuyển, thuê/);
  const fit = fitFromAsks(lack); assert.deepEqual([fit.state, fit.read, fit.text], ['sat', true, 'Theo Chương III đã đọc: Đủ hợp đồng tương tự, còn thiếu nhân sự.']);
  assert.equal(fitFromAsks({ title: 'Đủ hợp đồng tương tự, còn thiếu thiết bị' }).state, 'sat'); assert.equal(fitFromAsks({ title: 'Đủ hợp đồng tương tự, còn thiếu nhân sự và thiết bị' }).state, 'sat');
  assert.equal(fitFor({ asks: lack, fit: { state: 'lon', text: 'ước lượng theo giá' } }).state, 'sat', 'gói đã đọc Chương III thì theo hồ sơ, không theo ước lượng');
  const enough = asksOf(needs, { price: 8 * TY, own: own({ people: CREW, machines: FLEET }), now: NOW }); assert.equal(fitFromAsks(enough).state, 'vua'); assert.equal(fitFromAsks(asksOf(needs, { price: 8 * TY, own: own(), now: NOW })).state, 'vua', 'chưa khai người, máy thì vẫn theo hợp đồng tương tự');
  assert.match(packCard({ no: 'IB2600555001', name: 'Kè chống sạt lở bờ suối', side: 'chua', stage: 'OPEN', price: 8 * TY, asks: lack }, { now: NOW }), /\n<i>Đủ hợp đồng tương tự, còn thiếu nhân sự<\/i>/);
});
test('màn hình: mở "Câu trích" thấy từng vị trí, từng loại máy kèm công ty có ai, có máy gì; kết luận thiếu người, thiếu máy xếp vào nhóm "Phải xem lại"; chữ trong hồ sơ không thành mã', () => {
  const pack = { no: 'IB2600555001', version: '00', price: 8 * TY }, entry = { no: pack.no, version: '00', at: '2026-12-28T02:00:00.000Z', via: 'egp', needs: need(4 * TY, { staff: STAFF, gear: [...GEAR, { text: 'Máy lu rung ≥ 16 tấn', count: 1, more: [] }] }), facts: null, problem: '' };
  const html = needsBlock(pack, { entry, own: own({ people: [BINH, DUNG], machines: [...FLEET, { id: 'lu', kind: 'Lu rung', count: 1 }] }), open: true });
  assert.match(html, /data-state="read" data-tone="warn"/); assert.match(text(html), /Đủ hợp đồng tương tự, còn thiếu nhân sự/); assert.match(text(html), /Nhân sự chủ chốt.*2 vị trí, 3 người/); assert.match(html, /<summary>Câu trích trong hồ sơ, nhân sự, thiết bị<\/summary>/);
  assert.match(html, /<li data-fit="du"><b>1<\/b> Chỉ huy trưởng công trình <small>7 năm kinh nghiệm; Đại học<\/small><span class="nd-got"><b>Đủ<\/b>: Lê Văn Bình \(Chỉ huy trưởng công trường\)<\/span><\/li>/);
  assert.match(html, /<li data-fit="thieu"><b>2<\/b> Cán bộ kỹ thuật thi công<span class="nd-got"><b>Thiếu<\/b>: Trần Quốc Dũng \(Cán bộ kỹ thuật thi công\)\. Mới xếp được 1 trong 2 người\.<\/span><\/li>/);
  assert.match(html, /<li data-fit="xem"><b>1<\/b> Máy lu rung ≥ 16 tấn<span class="nd-got"><b>Phải xem<\/b>: Lu rung\. Có 1 chiếc đúng loại, nhưng chưa ghi tấn nên chưa so chắc được công suất\.<\/span><\/li>/);
  // Chưa khai danh sách: chỉ liệt kê như bản trước, không có nhãn Đủ/Thiếu.
  const plain = needsBlock(pack, { entry, own: own(), open: true }); assert.doesNotMatch(plain, /nd-fit|nd-got/); assert.match(plain, /<h4>Nhân sự chủ chốt<\/h4><ul><li><b>1<\/b> Chỉ huy trưởng công trình <small>7 năm kinh nghiệm; Đại học<\/small><\/li>/);
  const evil = structuredClone(entry); evil.needs.staff = [{ text: '<img src=x onerror=alert(1)>', count: 1, more: ['<u>x</u>'] }]; const shown = needsBlock(pack, { entry: evil, own: own({ people: [{ id: 'x', name: '<b>Tên</b>', job: '<img src=x onerror=alert(1)>' }] }), open: true });
  assert.doesNotMatch(shown, /<img|<u>|<b>Tên/); assert.match(shown, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.equal(groupOf('thieu-nguoi-may'), 'xem'); assert.ok(GROUPS.find((one) => one.id === 'xem').verdicts.includes('thieu-nguoi-may'));
  // Ô dán của gói đã đọc có thêm lời chỉ cách đưa hai bảng vào; gói chưa đọc thì không.
  assert.match(needsBlock(pack, { entry, own: own(), manual: {} }), /bôi đen cả hai bảng đó \(kể cả dòng tiêu đề\), chép rồi dán vào đây/); assert.doesNotMatch(needsBlock(pack, { entry: { ...entry, needs: null, problem: 'khong-thay-chuong' }, own: own(), manual: {} }), /bôi đen cả hai bảng/);
  assert.match(needsBlock(pack), /<span class="nd-note">Hợp đồng tương tự, tiền, nhân sự, thiết bị<\/span>/);
});

/* ------------------------------------------------------------------ hồ sơ năng lực giữ hai danh sách --- */
test('hồ sơ năng lực: giữ hai danh sách đã chuẩn hoá; chưa khai thì không có hai khoá, hồ sơ lưu từ bản trước giữ nguyên dạng; chấm điểm gói không đổi', () => {
  const old = { trades: ['thủy lợi'], equipment: ['máy đào'], staff: [], avoidProvinces: [], maxComfortPrice: 0, notes: '', taxCode: '5800000123', avgRevenue: 45e9, liquidAssets: 8e9 };
  assert.deepEqual(normalizeCapability(old), old); assert.deepEqual(Object.keys(normalizeCapability({})), ['trades', 'equipment', 'staff', 'avoidProvinces', 'maxComfortPrice', 'notes', 'taxCode', 'avgRevenue', 'liquidAssets']);
  const full = normalizeCapability({ ...old, people: [BINH, { name: 'Không chức danh' }, BINH, 'x'], machines: [FLEET[0], { spec: 'thiếu loại' }, null] });
  assert.deepEqual([full.people.length, full.machines.length, full.people[0].name, full.machines[0].count], [1, 1, 'Lê Văn Bình', 2]); assert.deepEqual(normalizeCapability(full), full, 'chuẩn hoá hai lần không đổi gì');
  assert.deepEqual(Object.keys(normalizeCapability({ people: [], machines: 'x' })).includes('people'), false); assert.equal('machines' in normalizeCapability({ people: [BINH] }), false);
  const tender = { bidName: 'Thi công kè thủy lợi bằng máy đào', price: 5e9 }; assert.deepEqual(applyCapability(tender, full), applyCapability(tender, old), 'hai danh sách mới không tham gia chấm điểm gói');
});
test('lệnh lưu cài đặt: lưu khung nghề, cỡ gói thì hai danh sách còn nguyên; đang chỉ xem thì không ghi được; bản sao lưu giữ hai danh sách và nhập lại được', async () => {
  const h = await background({ initial: { settings: { ...DEFAULT_SETTINGS, readOnlyMode: false, capability: normalizeCapability({ people: CREW, machines: FLEET, trades: 'thủy lợi' }) } } });
  const before = (await h.send('GET_STATE')).settings.capability; assert.deepEqual([before.people.length, before.machines.length], [5, 5]);
  // Trang Năng lực công ty đọc bản đang lưu rồi ghi lại cả khối, chỉ thay các ô của khung vừa bấm lưu.
  const saved = await h.send('UPDATE_SETTINGS', { capability: normalizeCapability({ ...before, trades: 'thủy lợi\nkênh mương', taxCode: '5800000123' }) }); assert.equal(saved.ok, true, saved.message);
  const after = (await h.send('GET_STATE')).settings.capability; assert.deepEqual([after.trades, after.taxCode, after.people.map((one) => one.id), after.machines.length], [['thủy lợi', 'kênh mương'], '5800000123', CREW.map((one) => one.id), 5]);
  const junk = await h.send('UPDATE_SETTINGS', { capability: { ...after, people: [...after.people, { name: 'Không chức danh' }, { job: 'Đội trưởng', name: 'Bùi Anh Tú', years: 99, certExpiry: '31/02/2027' }] } }); assert.equal(junk.ok, true);
  const cleaned = (await h.send('GET_STATE')).settings.capability.people; assert.equal(cleaned.length, 6); assert.deepEqual(cleaned.at(-1), { id: 'ns-6', job: 'Đội trưởng', name: 'Bùi Anh Tú' }, 'nền tự soát lại từng dòng, không tin trang');
  const demand = await h.send('GET_NEEDS_DEMAND'); assert.deepEqual([demand.ok, demand.packs], [true, 0]);
  const home = await h.send('HOME_SUMMARY'); assert.deepEqual([home.ok, home.papers, home.paperCount], [true, [], 0]);
  // Bản sao lưu.
  const backup = buildSafeBackupState(h.state, {}, DEFAULT_SETTINGS); assert.deepEqual([backup.settings.capability.people.length, backup.settings.capability.machines.length, backup.settings.capability.people[0].cert], [6, 5, BINH.cert]);
  const fresh = await background({ initial: { settings: { ...DEFAULT_SETTINGS, readOnlyMode: false } } }); const restored = await fresh.send('IMPORT_BACKUP', { data: JSON.parse(JSON.stringify(backup)) }); assert.equal(restored.ok, true, restored.message);
  const back = (await fresh.send('GET_STATE')).settings.capability; assert.deepEqual([back.people.length, back.machines.length, back.people[0].name, back.machines[1].own], [6, 5, 'Lê Văn Bình', 'thue']);
  // Chỉ xem: không ghi.
  const locked = await background({ initial: { settings: { ...DEFAULT_SETTINGS, readOnlyMode: true, capability: normalizeCapability({ people: [BINH] }) } } });
  const refused = await locked.send('UPDATE_SETTINGS', { capability: normalizeCapability({ people: [] }) }); assert.equal(refused.ok, false); assert.match(refused.message, /Đang khóa chỉnh sửa/); assert.equal((await locked.send('GET_STATE')).settings.capability.people.length, 1);
});
test('bản đọc hồ sơ bằng AI: yêu cầu nhân sự, thiết bị được so với cả hai danh sách đã khai có cấu trúc, không chỉ hai ô chữ tự do', () => {
  const answer = { requirements: [{ group: 'nhan_su', text: 'Chỉ huy trưởng công trường có chứng chỉ giám sát hạng II', count: 1 }, { group: 'thiet_bi', text: 'Máy đào bánh xích gầu 0,8 m3', count: 2 }] };
  const none = matchRequirements(answer, { capability: normalizeCapability({}) }), typed = matchRequirements(answer, { capability: normalizeCapability({ people: [BINH], machines: FLEET }) });
  assert.ok(none.rows.every((one) => !/^Đã khai/.test(one.company))); assert.match(typed.rows[0].company, /^Đã khai: “Lê Văn Bình, Chỉ huy trưởng công trường/); assert.match(typed.rows[1].company, /^Đã khai: “2 Máy đào bánh xích gầu 0,8 m3”/);
});

/* ------------------------------------------------------------------ giấy tờ sắp hết hạn: trang Hôm nay, bản tin --- */
const PAPERS = { people: [{ ...BINH, certExpiry: '2027-01-02' }, { ...KHANG, safetyExpiry: '2027-01-20' }, { ...LONG, certExpiry: '2027-02-20' }], machines: [{ kind: 'Ô tô tự đổ', spec: '10 tấn', count: 3, checkExpiry: '2026-11-30' }, { kind: 'Máy đào', checkExpiry: '2027-12-31' }] };
test('trang Hôm nay: có giấy tờ tới hạn thì kèm danh sách, gần nhất trước, tối đa sáu dòng; không có thì danh sách rỗng', () => {
  const home = buildHomeSummary({ settings: { capability: normalizeCapability(PAPERS) } }, NOW);
  assert.deepEqual(home.papers.map((one) => [one.label, one.what, one.left, one.expired]), [['Ô tô tự đổ 10 tấn', 'Kiểm định thiết bị', -28, true], ['Lê Văn Bình', 'Chứng chỉ hành nghề', 5, false], ['Đỗ Minh Khang', 'Chứng nhận an toàn lao động', 23, false], ['Võ Thành Long', 'Chứng chỉ hành nghề', 54, false]]);
  assert.deepEqual([home.paperCount, home.paperExpired], [4, 1]);
  const many = buildHomeSummary({ settings: { capability: { people: Array.from({ length: 9 }, (_, i) => ({ job: 'Đội trưởng', name: `Người ${i}`, certExpiry: '2027-01-0' + (i + 1) })) } } }, NOW); assert.deepEqual([many.papers.length, many.paperCount, many.paperExpired], [6, 9, 0]);
  for (const state of [{}, { settings: {} }, { settings: { capability: null } }, undefined]) { const blank = buildHomeSummary(state, NOW); assert.deepEqual([blank.papers, blank.paperCount, blank.paperExpired], [[], 0, 0]); }
  const page = read('home.html'), js = read('home.js'); assert.match(page, /<section id="home-papers"[^>]*hidden>/); assert.match(page, /id="home-paper-list"/); assert.match(js, /renderPapers\(s\)/); assert.match(js, /\$\('home-papers'\)\.hidden = !list\.length/);
});
test('bản tin sáng: giấy còn từ 7 ngày trở xuống thì ngày nào cũng nhắc; thứ Hai nhắc thêm giấy còn tới 30 ngày và giấy đã hết hạn; không có giấy tới hạn thì bản tin như cũ', () => {
  const due = (now) => papersDue(PAPERS, now), monday = NOW, tuesday = NOW + 86_400_000;
  assert.deepEqual([PAPER_DAILY, PAPER_WEEKLY], [7, 30]);
  assert.deepEqual(papersForBulletin(due(monday), monday).map((one) => one.left), [-28, 5, 23], 'thứ Hai: giấy đã hết hạn, giấy còn 5 ngày, giấy còn 23 ngày; giấy còn 54 ngày thì chưa');
  assert.deepEqual(papersForBulletin(due(tuesday), tuesday).map((one) => one.left), [4], 'ngày thường: chỉ giấy còn từ 7 ngày trở xuống');
  assert.deepEqual(papersForBulletin(due(NOW + 5 * 86_400_000), NOW + 5 * 86_400_000).map((one) => one.left), [0], 'đúng ngày hết hạn vẫn nhắc'); assert.deepEqual(papersForBulletin(due(NOW + 6 * 86_400_000), NOW + 6 * 86_400_000), [], 'hết hạn rồi thì chờ tới thứ Hai');
  assert.deepEqual(papersForBulletin(due(NOW + 7 * 86_400_000), NOW + 7 * 86_400_000).map((one) => one.left), [-35, -2, 16]); assert.deepEqual([papersForBulletin(null, NOW), papersForBulletin([{ left: 'x', text: 'a' }, { left: 3 }, null], NOW)], [[], []]);
  const told = buildBulletin({ papers: due(monday), now: monday }); assert.deepEqual(told.counts, { fresh: 0, soon: 0, urgent: 0, linked: 0, papers: 3 });
  assert.match(told.text, /\n\n<b>Giấy tờ năng lực tới hạn: 3<\/b>\n🔴 Kiểm định Ô tô tự đổ 10 tấn đã hết hạn ngày 30\/11\/2026\n🟠 Chứng chỉ hành nghề của Lê Văn Bình hết hạn ngày 02\/01\/2027, còn 5 ngày\n🟡 Chứng nhận an toàn lao động của Đỗ Minh Khang hết hạn ngày 20\/01\/2027, còn 23 ngày\n\n<b>3\. Tình trạng<\/b>/);
  const plain = buildBulletin({ now: monday }); assert.doesNotMatch(plain.text, /Giấy tờ năng lực/); assert.deepEqual(plain.counts, { fresh: 0, soon: 0, urgent: 0, linked: 0 }); assert.equal(buildBulletin({ papers: due(tuesday).filter((one) => one.left > 7), now: tuesday }).text, buildBulletin({ now: tuesday }).text);
  const long = buildBulletin({ papers: Array.from({ length: PAPER_LINES + 3 }, (_, i) => ({ left: 2, text: `Chứng chỉ hành nghề của <Người ${i}> hết hạn` })), now: tuesday }); assert.match(long.text, /… và 3 giấy nữa ở trang Năng lực công ty\./); assert.match(long.text, /&lt;Người 0&gt;/); assert.equal((long.text.match(/🟠/g) || []).length, PAPER_LINES);
  const bg = read('background.js'); assert.equal((bg.match(/papers:papersDue\(s\.settings\.capability/g) || []).length, 2, 'cả bản tin tự gửi lẫn bản tin hỏi qua bot đều kèm giấy tờ');
});

/* ------------------------------------------------------------------ hai trang --- */
test('trang Năng lực công ty: đủ các khung và ô; lưu khung nghề không ghi đè hai danh sách; sửa danh sách không điền lại các ô đang gõ dở', () => {
  const html = read('capability.html'), js = read('capability-page.js');
  for (const id of ['excel', 'pick', 'template', 'export', 'file', 'preview', 'papers', 'papers-body', 'people-count', 'people-list', 'person-manual', 'machines-count', 'machines-list', 'machine-manual', 'demand', 'demand-body', 'form', 'alert',
    'p-id', 'p-name', 'p-job', 'p-job-hint', 'p-degree', 'p-major', 'p-cert', 'p-certGrade', 'p-certExpiry', 'p-years', 'p-safetyExpiry', 'p-busyAt', 'p-note', 'p-save', 'p-reset', 'm-id', 'm-kind', 'm-kind-hint', 'm-spec', 'm-spec-hint', 'm-count', 'm-own', 'm-plate', 'm-checkExpiry', 'm-busyAt', 'm-note', 'm-save', 'm-reset',
    'trades', 'equipment', 'staff', 'notes', 'avoidProvinces', 'maxComfortPrice', 'taxCode', 'avgRevenue', 'liquidAssets']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /<input id="file" type="file" accept="\.xlsx,\.csv,\.txt,[^"]*"[^>]*hidden>/); assert.match(html, /Tệp chỉ được đọc ngay trên máy này, không gửi đi đâu\./);
  // Mọi đường ghi đi qua store(): đọc bản đang lưu rồi mới ghi, nên khung nghề không làm mất hai danh sách và ngược lại.
  assert.match(js, /async function store\(change\) \{\s*const state = await send\('GET_STATE'\)/); assert.match(js, /const next = normalizeCapability\(\{ \.\.\.current, \.\.\.patch \}\)/); assert.equal((js.match(/send\('UPDATE_SETTINGS'/g) || []).length, 1, 'chỉ một chỗ ghi');
  assert.match(js, /\$\('form'\)\.onsubmit = async \(e\) => \{[\s\S]*?const saved = await store\(\(\) => \(\{\s*trades: /); assert.doesNotMatch(js.slice(js.indexOf("$('form').onsubmit")), /people|machines:/);
  assert.match(js, /async function load\(\{ form = true \} = \{\}\)/); assert.match(js, /CAP = next; CONTRACTS = [^;]+; paintLists\(\); await paintDemand\(\); return \{ ok: true \};/, 'ghi xong chỉ vẽ lại danh sách, không điền lại các ô');
  // Xoá phải bấm hai lần; tệp nạp chỉ đọc trên máy (không có lệnh gọi mạng nào trong trang).
  assert.match(js, /if \(!del\.dataset\.sure\) \{ del\.dataset\.sure = '1'; del\.textContent = 'Bấm lần nữa để xóa'/); assert.doesNotMatch(js, /fetch\(|XMLHttpRequest|sendBeacon/);
  assert.match(js, /readCapabilityFile\(got\.sheets\)/); assert.match(js, /mergePeople\(current\.people, P\.items, \{ mode \}\)/); assert.match(js, /mergeMachines\(current\.machines, M\.items, \{ mode \}\)/);
});
test('trang Hợp đồng tương tự: nạp một tệp là vào đủ cả hợp đồng, nhân sự, thiết bị; tệp chỉ có nhân sự, thiết bị thì không báo lỗi', () => {
  const js = read('contracts-page.js'), html = read('contracts.html');
  assert.match(js, /const all = readCapabilityFile\(SHEETS, \{ unit: UNIT \}\); PARSED = all\.contracts; CREW = \{ people: all\.people, machines: all\.machines \}/); assert.doesNotMatch(js, /readContractSheets\(/, 'trang không tự gọi bộ đọc bảng kê nữa: gọi thẳng thì danh sách xe máy có thể bị đoán thành hợp đồng');
  assert.match(js, /if \(!got\.ok && crew\.count\) return/); assert.match(js, /data-take="nhan-su"/); assert.match(js, /id="take-crew" type="checkbox" checked/); assert.match(js, /const extra = await saveCapability\(general, crew\)/);
  assert.match(js, /Đã tạo tệp mẫu Mau-ke-khai-nang-luc\.xlsx/); assert.match(html, /hai trang “Nhân sự chủ chốt” và “Thiết bị thi công”/);
});
