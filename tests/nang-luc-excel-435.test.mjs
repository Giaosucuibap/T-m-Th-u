/* ============================================================================
 *  4.35.0 — KHAI NHÂN SỰ CHỦ CHỐT VÀ THIẾT BỊ THI CÔNG BẰNG EXCEL
 *
 *  Nối tiếp bảng kê hợp đồng tương tự của 4.34.0: cùng một tệp, thêm hai trang "Nhân sự chủ chốt" và "Thiết bị thi công" (lib/resources-sheet.js).
 *
 *  Bài này khoá: tệp mẫu và tệp xuất là một, điền xong nạp lại được; danh sách riêng của công ty không theo mẫu vẫn đọc được (nhận cột theo tên); từng dòng lỗi
 *  có lý do; ba chỗ dễ nhận nhầm đã gặp khi viết (ô "Chứng chỉ hành nghề" bị coi là ô hạn vì "hanh" chứa "han"; dòng của trang Hướng dẫn bị coi là tiêu đề;
 *  danh sách xe máy có cột "Năm sản xuất" bị bộ đọc bảng kê hợp đồng đoán thành hợp đồng); và hai tệp do HAI THƯ VIỆN GHI EXCEL KHÁC ghi (xlsxwriter, openpyxl,
 *  dựng bằng tests/fixtures/tao-danh-sach-thu.py). Vẫn CHƯA có tệp nào do chính Microsoft Excel ghi.
 *  Mọi họ tên, biển số, tên công ty là bịa.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { capabilityBook, readPeopleSheet, readMachineSheet, readResourceSheets, readCapabilityFile, PEOPLE_SHEET, MACHINES_SHEET, PEOPLE_COLUMNS, MACHINE_COLUMNS } from '../GiaoSuCuiBap/lib/resources-sheet.js';
import { SHEET_NAME, GENERAL_SHEET, GUIDE_SHEET, SPARE_ROWS, EXAMPLE_MARK } from '../GiaoSuCuiBap/lib/contracts-sheet.js';
import { safePeople, safeMachines, mergePeople, mergeMachines, normalizePerson, normalizeMachine, PEOPLE_MAX } from '../GiaoSuCuiBap/lib/resources.js';
import { normalizeCapability } from '../GiaoSuCuiBap/lib/capability.js';
import { contractHandlers } from '../GiaoSuCuiBap/lib/handlers/contracts.js';
import { buildXlsx } from '../GiaoSuCuiBap/lib/xlsx.js';
import { readXlsx, readTableFile } from '../GiaoSuCuiBap/lib/xlsx-read.js';

const NOW = Date.parse('2026-12-28T03:00:00Z');
const CREW = [
  { id: 'ns-1', name: 'Lê Văn Bình', job: 'Chỉ huy trưởng công trường', degree: 'dai-hoc', major: 'Kỹ thuật công trình thủy', cert: 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', certGrade: 'II', certExpiry: '2028-06-30', years: 12, safetyExpiry: '2027-03-15', busyAt: 'Hồ Suối Đá', note: 'đã có quyết định bổ nhiệm' },
  { id: 'ns-2', name: 'Trần Quốc Dũng', job: 'Cán bộ kỹ thuật thi công', degree: 'dai-hoc', years: 7 },
  { id: 'ns-3', job: 'Trắc đạc', degree: 'trung-cap' }
];
const FLEET = [
  { id: 'tb-1', kind: 'Máy đào bánh xích', spec: 'gầu 0,8 m3', count: 2, own: 'so-huu', plate: '49XA-0123', checkExpiry: '2027-08-31', busyAt: 'Kè suối Đạ Ròn', note: 'máy mới đại tu' },
  { id: 'tb-2', kind: 'Ô tô tự đổ', spec: '10 tấn', count: 3, own: 'thue' },
  { id: 'tb-3', kind: 'Máy đầm dùi', count: 1 }
];
const HO = { id: 'hd-1', name: 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', contractNo: '12/2023/HĐ-XD', price: 18_650_000_000, doneDate: '2024-06-30', workType: 'thuy-loi' };
const sheet = (rows, more = {}) => ({ name: 'Trang 1', hidden: false, rows, at: rows.map((_, i) => i + 1), more: false, ...more });
const people = (rows, options = {}) => readPeopleSheet([sheet(rows)], { now: NOW, ...options }), machines = (rows, options = {}) => readMachineSheet([sheet(rows)], { now: NOW, ...options });
const lines = (got) => got.rows.map((row) => [row.line, row.state]);
const fixture = (name) => new Uint8Array(fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const strip = (list) => list.map(({ id, ...rest }) => rest);

/* ------------------------------------------------------------------ tệp mẫu, tệp xuất --- */
test('tệp mẫu: năm trang theo thứ tự, hai trang mới có đủ cột, hai dòng ví dụ và 200 dòng trống kẻ sẵn, ô chọn sẵn cho trình độ, hạng, sở hữu hay thuê', () => {
  const book = capabilityBook();
  assert.deepEqual(book.sheets.map((one) => one.sheetName), [SHEET_NAME, PEOPLE_SHEET, MACHINES_SHEET, GENERAL_SHEET, GUIDE_SHEET]); assert.equal(PEOPLE_SHEET, 'Nhân sự chủ chốt'); assert.equal(MACHINES_SHEET, 'Thiết bị thi công');
  const [, staff, gear, , guide] = book.sheets;
  assert.deepEqual(staff.columns.map((one) => one.header), ['Họ và tên', 'Chức danh, vị trí đảm nhận', 'Trình độ', 'Chuyên ngành', 'Chứng chỉ hành nghề', 'Hạng chứng chỉ', 'Ngày hết hạn chứng chỉ', 'Số năm kinh nghiệm', 'Hạn chứng nhận an toàn lao động', 'Đang ở công trình', 'Ghi chú']);
  assert.deepEqual(gear.columns.map((one) => one.header), ['Loại thiết bị', 'Thông số chính', 'Số lượng', 'Sở hữu hay thuê', 'Biển số, số máy', 'Hạn kiểm định', 'Đang ở công trình', 'Ghi chú']);
  for (const one of [staff, gear]) { assert.equal(one.rows.length, 2 + SPARE_ROWS); assert.equal(one.typedBlanks, true); assert.ok(one.columns.every((column) => !('hint' in column)), 'lời hướng dẫn nằm ở trang Hướng dẫn, không lẫn vào cột'); assert.ok(one.rows.slice(2).every((row) => !Object.keys(row).length)); }
  assert.ok(staff.rows.slice(0, 2).every((row) => row.name.startsWith(EXAMPLE_MARK))); assert.ok(gear.rows.slice(0, 2).every((row) => row.kind.startsWith(EXAMPLE_MARK)));
  assert.deepEqual(staff.columns.find((one) => one.key === 'degree').options, ['Sau đại học', 'Đại học', 'Cao đẳng', 'Trung cấp']); assert.deepEqual(staff.columns.find((one) => one.key === 'certGrade').options, ['I', 'II', 'III']); assert.deepEqual(gear.columns.find((one) => one.key === 'own').options, ['Sở hữu', 'Thuê']);
  assert.deepEqual([staff.columns.find((one) => one.key === 'certExpiry').type, staff.columns.find((one) => one.key === 'years').type, gear.columns.find((one) => one.key === 'count').type, gear.columns.find((one) => one.key === 'checkExpiry').type], ['date', 'integer', 'integer', 'date']);
  // Trang Hướng dẫn giải thích từng cột của hai trang mới.
  const titles = guide.rows.map((row) => row.title); for (const column of PEOPLE_COLUMNS) assert.ok(titles.includes(`Nhân sự: cột “${column.header}”`), column.header); for (const column of MACHINE_COLUMNS) assert.ok(titles.includes(`Thiết bị: cột “${column.header}”`), column.header);
  assert.ok(PEOPLE_COLUMNS.every((one) => one.hint.length > 10) && MACHINE_COLUMNS.every((one) => one.hint.length > 10));
});
test('tệp mẫu chưa điền đem nạp: không có dòng nào, hai dòng ví dụ mỗi trang được nhận ra và bỏ qua; ghi ra tệp .xlsx thật rồi đọc lại vẫn vậy', () => {
  const bytes = buildXlsx(capabilityBook()), book = readXlsx(bytes); assert.equal(book.ok, true, book.message);
  assert.deepEqual(book.sheets.map((one) => [one.name, one.rows.length]), [[SHEET_NAME, 3], [PEOPLE_SHEET, 3], [MACHINES_SHEET, 3], [GENERAL_SHEET, 4], [GUIDE_SHEET, book.sheets[4].rows.length]]); assert.ok(book.sheets[4].rows.length > 35);
  const got = readCapabilityFile(book.sheets, { now: NOW });
  assert.deepEqual([got.people.sheet, got.people.headerLine, got.people.counts.usable, got.people.counts.examples, got.people.rows.length], [PEOPLE_SHEET, 1, 0, 2, 0]); assert.deepEqual([got.machines.sheet, got.machines.counts.usable, got.machines.counts.examples], [MACHINES_SHEET, 0, 2]);
  assert.equal(got.contracts.ok, true); assert.deepEqual([got.contracts.sheet, got.contracts.counts.usable, got.contracts.counts.examples], [SHEET_NAME, 0, 2]); assert.equal(got.people.columns.length, 11); assert.equal(got.machines.columns.length, 8); assert.deepEqual(got.people.unused, []);
  const raw = Buffer.from(bytes).toString('latin1'); assert.match(raw, /<dataValidation type="list"[^>]*sqref="C2:C203"/, 'ô chọn trình độ phủ cả 200 dòng trống'); assert.match(raw, /<dataValidation type="list"[^>]*sqref="D2:D203"/, 'ô chọn sở hữu hay thuê');
});
test('xuất ra rồi nạp lại: đủ từng trường của từng người, từng máy; nạp lại vào chính danh sách đó thì không dòng nào đổi', () => {
  const capability = normalizeCapability({ people: CREW, machines: FLEET, taxCode: '5800000123', avgRevenue: 42.5e9 }), book = capabilityBook({ contracts: [HO], capability });
  assert.equal(book.sheets[1].rows.length, 3 + SPARE_ROWS); assert.equal(book.sheets[2].rows.length, 3 + SPARE_ROWS); assert.equal(book.sheets[1].rows[0].name, 'Lê Văn Bình'); assert.equal(book.sheets[1].rows[0].degree, 'Đại học'); assert.equal(book.sheets[2].rows[1].own, 'Thuê');
  const file = readTableFile(buildXlsx(book), 'Nang-luc-cong-ty-2026-12-28.xlsx'); assert.equal(file.ok, true, file.message);
  const got = readCapabilityFile(file.sheets, { now: NOW });
  assert.deepEqual([got.people.counts.usable, got.people.counts.error, got.people.counts.warn, got.machines.counts.usable, got.machines.counts.error, got.contracts.counts.usable], [3, 0, 0, 3, 0, 1]);
  assert.deepEqual(strip(safePeople(got.people.items)), strip(CREW)); assert.deepEqual(strip(safeMachines(got.machines.items)), strip(FLEET));
  const again = mergePeople(CREW, got.people.items), fleet = mergeMachines(FLEET, got.machines.items); assert.deepEqual([again.added, again.updated, again.same], [0, 0, 3]); assert.deepEqual([fleet.added, fleet.updated, fleet.same], [0, 0, 3]); assert.deepEqual(again.list.map((one) => one.id), ['ns-1', 'ns-2', 'ns-3']);
  assert.deepEqual(got.contracts.general, { taxCode: '5800000123', avgRevenue: 42.5e9 }); assert.equal(got.contracts.contracts[0].name, HO.name);
  // Một trang có dòng thật thì trang đó không còn dòng ví dụ; trang chưa có gì vẫn là hai dòng ví dụ.
  const half = capabilityBook({ capability: { people: CREW } }); assert.equal(half.sheets[1].rows[0].name, 'Lê Văn Bình'); assert.ok(half.sheets[2].rows[0].kind.startsWith(EXAMPLE_MARK)); assert.equal(capabilityBook({ capability: null }).sheets.length, 5);
});

/* ------------------------------------------------------------------ danh sách riêng của công ty --- */
const P_HEAD = ['STT', 'Họ và tên', 'Chức danh', 'Trình độ chuyên môn', 'Chứng chỉ hành nghề', 'Hạng', 'Ngày hết hạn chứng chỉ', 'Số năm kinh nghiệm', 'Thẻ an toàn hết hạn', 'Số điện thoại', 'Ghi chú'];
test('danh sách nhân sự không theo mẫu: nhận cột theo tên, tiêu đề ở dòng 4, cột lạ thì bỏ qua và nói ra; từng dòng lỗi có lý do', () => {
  const got = people([['CÔNG TY TNHH XÂY LẮP AN BÌNH'], ['DANH SÁCH CÁN BỘ CHỦ CHỐT'], [], P_HEAD,
    [1, 'Lê Văn Bình', 'Chỉ huy trưởng công trường', 'Kỹ sư thủy lợi', 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', '', '30/06/2028', 12, '15/03/2027', '0900 000 001', 'đã bổ nhiệm'],
    [2, 'Trần Quốc Dũng', 'Cán bộ kỹ thuật thi công', 'Đại học', '', '', '', '7 năm', '', '', ''],
    [3, 'Võ Thành Long', 'Trắc đạc', 'Trung cấp', '', '', '', 'chín năm', '', '', ''],
    [4, 'Ngô Văn Mạnh', '', 'Đại học', '', '', '', 3, '', '', ''],
    [5, 'Lê Văn Bình', 'Chỉ huy trưởng công trường', '', '', '', '', '', '', '', ''],
    [6, 'Hồ Sỹ Nam', 'Thủ kho', 'bằng nghề', '', 'IV', '31/02/2027', 2, '', '', ''],
    [7, 'Đỗ Minh Khang', 'Cán bộ an toàn lao động', 'Cao đẳng', 'Giám sát hạng III', 'hạng 3', 2027, 6, '20/12/2026', '', ''],
    [], ['', '', '', '', '', '', '', '', '', '', '']]);
  assert.deepEqual([got.ok, got.headerLine, got.sheet], [true, 4, 'Trang 1']); assert.deepEqual(got.columns.map((one) => one.key), ['name', 'job', 'degree', 'cert', 'certGrade', 'certExpiry', 'years', 'safetyExpiry', 'note']); assert.deepEqual(got.unused, ['Số điện thoại']);
  assert.deepEqual(lines(got), [[5, 'ok'], [6, 'ok'], [7, 'warn'], [8, 'error'], [9, 'error'], [10, 'error'], [11, 'warn']]);
  assert.deepEqual(got.counts, { ok: 2, warn: 2, error: 3, examples: 0, totals: 0, blanks: 2, duplicates: 1, numbering: 0, usable: 4, over: 0 });
  assert.deepEqual(normalizePerson(got.items[0]), { id: '', job: 'Chỉ huy trưởng công trường', name: 'Lê Văn Bình', degree: 'dai-hoc', major: 'Kỹ sư thủy lợi', cert: 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', certGrade: 'II', certExpiry: '2028-06-30', years: 12, safetyExpiry: '2027-03-15', note: 'đã bổ nhiệm' });
  assert.equal(got.items[1].years, 7, '"7 năm" đọc ra 7'); assert.equal(got.items[2].years, undefined); assert.deepEqual(got.rows[2].warnings, ['Không đọc được số năm kinh nghiệm “chín năm”, đang bỏ trống.']);
  assert.deepEqual(got.rows[3].errors, ['Chưa ghi chức danh: phần mềm không biết đem người này so với vị trí nào.']); assert.deepEqual(got.rows[4].errors, ['Trùng với dòng 5 (cùng họ tên và chức danh): chỉ lấy dòng trên.']);
  assert.match(got.rows[5].errors[0], /^Không đọc được ngày hết hạn chứng chỉ “31\/02\/2027”/); assert.ok(got.rows[5].warnings.some((text) => /Không nhận ra trình độ “bằng nghề”/.test(text))); assert.ok(got.rows[5].warnings.some((text) => /Không nhận ra hạng chứng chỉ “IV”/.test(text)));
  const khang = got.rows[6]; assert.deepEqual([khang.item.certGrade, khang.item.certExpiry, khang.item.safetyExpiry], ['III', '2027-12-31', '2026-12-20']); assert.deepEqual(khang.warnings, ['Ô ngày hết hạn chứng chỉ chỉ ghi năm 2027: đang hiểu là 31/12/2027.']);
  assert.equal(got.rows.every((row) => (row.state === 'error') === (row.item === null)), true, 'dòng lỗi không có bản ghi để nạp');
});
test('danh sách nhân sự: chứng chỉ đã hết hạn và chứng chỉ chưa ghi hạn đều được nhắc; chức danh lạ vẫn lưu; dòng ví dụ, dòng đánh số cột, dòng tổng không phải người', () => {
  const got = people([['Họ và tên', 'Chức danh', 'Chứng chỉ hành nghề', 'Ngày hết hạn chứng chỉ'], ['(1)', '(2)', '(3)', '(4)'], ['(Ví dụ) Nguyễn Văn A', 'Chỉ huy trưởng', '', ''], ['Ví dụ: Trần Thị B', 'Trắc đạc', '', ''],
    ['Lê Văn Bình', 'Chỉ huy trưởng', 'Giám sát hạng II', '27/12/2026'], ['Trần Quốc Dũng', 'Cán bộ kỹ thuật', 'Giám sát hạng III', ''], ['Hồ Sỹ Nam', 'Thủ kho', '', ''], ['Họ và tên', 'Chức danh', '', ''], ['Tổng cộng', '', '', ''], ['', 'ab', '', '']]);
  assert.deepEqual(got.counts, { ok: 0, warn: 3, error: 1, examples: 2, totals: 1, blanks: 0, duplicates: 0, numbering: 2, usable: 3, over: 0 });
  assert.deepEqual(got.rows.map((row) => row.name), ['Lê Văn Bình', 'Trần Quốc Dũng', 'Hồ Sỹ Nam', 'ab']);
  assert.deepEqual(got.rows[0].warnings, ['Chứng chỉ đã hết hạn ngày 27/12/2026: người này không được tính cho vị trí đòi chứng chỉ.']); assert.deepEqual(got.rows[1].warnings, ['Có chứng chỉ mà chưa ghi ngày hết hạn: phần mềm không nhắc được khi sắp hết hạn.']);
  assert.match(got.rows[2].warnings[0], /^Phần mềm không nhận ra chức danh này/); assert.deepEqual(got.rows[3].errors, ['Chức danh “ab” quá ngắn.']);
  // Không có cột trình độ riêng mà ô ghi "Kỹ sư thủy lợi": trình độ là đại học, chuyên ngành giữ nguyên chữ. Có cột chuyên ngành thì không chép đè.
  assert.deepEqual(people([['Họ tên', 'Chức vụ', 'Bằng cấp'], ['Lê Văn Bình', 'Chỉ huy trưởng', 'Kỹ sư thủy lợi']]).items[0], { name: 'Lê Văn Bình', job: 'Chỉ huy trưởng', degree: 'dai-hoc', major: 'Kỹ sư thủy lợi' });
  assert.deepEqual(people([['Họ tên', 'Chức vụ', 'Bằng cấp', 'Chuyên ngành'], ['Lê Văn Bình', 'Chỉ huy trưởng', 'Kỹ sư thủy lợi', 'Công trình thủy']]).items[0], { name: 'Lê Văn Bình', job: 'Chỉ huy trưởng', degree: 'dai-hoc', major: 'Công trình thủy' });
  const many = people([['Họ tên', 'Chức danh'], ...Array.from({ length: PEOPLE_MAX + 7 }, (_, i) => [`Người ${i + 1}`, 'Công nhân'])]); assert.deepEqual([many.items.length, many.counts.usable, many.counts.over], [PEOPLE_MAX, PEOPLE_MAX + 7, 7]);
});
const M_HEAD = ['TT', 'Tên thiết bị', 'Công suất', 'Số lượng', 'Năm sản xuất', 'Sở hữu/thuê', 'Biển số', 'Hạn kiểm định'];
test('danh sách xe máy không theo mẫu: nhận cột theo tên; số lượng sai là lỗi; hết kiểm định, chưa ghi công suất, loại lạ thì nhắc; dòng tổng không phải máy', () => {
  const got = machines([['DANH SÁCH XE MÁY, THIẾT BỊ'], M_HEAD,
    [1, 'Máy đào bánh xích Komatsu PC200', 'gầu 0,8 m3', 2, 2019, 'Sở hữu', '', '31/08/2027'], [2, 'Ô tô tự đổ Howo', '10 tấn', '03 chiếc', 2021, 'đi thuê', '49C-123.45', '28/02/2025'], [3, 'Lu rung Sakai', '', 1, 2018, 'công ty', '', ''],
    [4, 'Máy trộn bê tông', '250 lít', '', 2022, '', '', ''], [5, 'Máy khoan phụt vữa XY-1', '', 'hai', 2020, 'mượn', '', ''], [6, 'Bàn ghế văn phòng', '', 10, '', '', '', ''], [7, 'Máy đào bánh xích Komatsu PC200', 'gầu 0,8 m3', 1, '', '', '', ''],
    ['', 'Tổng cộng', '', 19, '', '', '', ''], [8, 'Tổng đài điện thoại', '', 1, '', '', 'TD-01', '']]);
  assert.deepEqual(got.columns.map((one) => one.key), ['kind', 'spec', 'count', 'own', 'plate', 'checkExpiry']); assert.deepEqual(got.unused, ['Năm sản xuất']); assert.equal(got.headerLine, 2);
  assert.deepEqual(lines(got), [[3, 'ok'], [4, 'warn'], [5, 'warn'], [6, 'ok'], [7, 'error'], [8, 'warn'], [9, 'error'], [11, 'warn']]);
  assert.deepEqual(got.counts, { ok: 2, warn: 4, error: 2, examples: 0, totals: 1, blanks: 0, duplicates: 1, numbering: 0, usable: 6, over: 0 });
  assert.deepEqual(normalizeMachine(got.items[0]), { id: '', kind: 'Máy đào bánh xích Komatsu PC200', count: 2, spec: 'gầu 0,8 m3', own: 'so-huu', checkExpiry: '2027-08-31' }); assert.deepEqual([got.items[1].count, got.items[1].own, got.items[1].plate], [3, 'thue', '49C-123.45']);
  assert.deepEqual(got.rows[1].warnings, ['Kiểm định đã hết hạn ngày 28/02/2025: máy này không được tính.']); assert.match(got.rows[2].warnings[0], /^Chưa ghi công suất hay tải trọng/); assert.equal(got.items[2].own, 'so-huu'); assert.equal(got.items[3].count, 1, 'ô số lượng trống là 1');
  assert.deepEqual(got.rows[4].errors, ['Không đọc được số lượng “hai” (ghi số nguyên từ 1).']); assert.match(got.rows[5].warnings[0], /^Phần mềm không nhận ra loại máy này/); assert.match(got.rows[6].errors[0], /^Trùng với dòng 3 \(cùng loại, thông số và biển số\)/);
  assert.equal(got.rows[7].name, 'Tổng đài điện thoại', 'máy tên bắt đầu bằng chữ "Tổng" mà có biển số thì không phải dòng tổng');
  // Dòng đánh số cột ngay dưới tiêu đề không phải một máy; số lượng lẻ ("2,5") là ghi nhầm, báo lỗi chứ không tự làm tròn.
  const numbered = machines([['STT', 'Tên thiết bị', 'Số lượng', 'Hạn kiểm định'], ['(1)', '(2)', '(3)', '(4)'], [1, 'Máy đào', 2, ''], [2, 'Máy đầm dùi', '2,5', ''], [3, 'Máy hàn', '04', '']]);
  assert.deepEqual([numbered.counts.numbering, numbered.counts.usable, numbered.counts.error], [1, 2, 1]); assert.deepEqual(numbered.items.map((one) => [one.kind, one.count]), [['Máy đào', 2], ['Máy hàn', 4]]); assert.deepEqual(numbered.rows[1].errors, ['Không đọc được số lượng “2,5” (ghi số nguyên từ 1).']);
  // Máy đầm, máy hàn… không đòi công suất thì không nhắc; số lượng quá 999 là lỗi.
  const more = machines([['Loại thiết bị', 'Số lượng', 'Sở hữu hay thuê'], ['Máy đầm cóc', 4, 'Mượn tạm'], ['Máy hàn', 1000, '']]); assert.deepEqual(more.rows[0].warnings, ['Không nhận ra “Mượn tạm” là sở hữu hay thuê, đang bỏ trống.']); assert.match(more.rows[1].errors[0], /^Không đọc được số lượng “1000”/);
});

/* ------------------------------------------------------------------ chỗ dễ nhận nhầm --- */
test('nhận cột: "Chứng chỉ hành nghề" không phải cột hạn; dòng dài của trang Hướng dẫn không phải tiêu đề; chỉ có cột chính với Ghi chú thì chưa phải bảng', () => {
  const got = people([['Họ và tên', 'Chức danh', 'Chứng chỉ hành nghề', 'Hạng chứng chỉ', 'Ngày hết hạn chứng chỉ', 'Hạn chứng nhận an toàn lao động'], ['Lê Văn Bình', 'Chỉ huy trưởng', 'Giám sát hạng II', 'II', '30/06/2028', '15/03/2027']]);
  assert.deepEqual(got.columns.map((one) => one.key), ['name', 'job', 'cert', 'certGrade', 'certExpiry', 'safetyExpiry']); assert.deepEqual([got.items[0].cert, got.items[0].certExpiry, got.items[0].safetyExpiry], ['Giám sát hạng II', '2028-06-30', '2027-03-15']);
  for (const [header, key] of [['Hiệu lực chứng chỉ đến', 'certExpiry'], ['Chứng chỉ có hiệu lực đến', 'certExpiry'], ['Ngày hết hạn', 'certExpiry'], ['CCHN', 'cert'], ['Thâm niên (năm)', 'years'], ['Thẻ ATLĐ hết hạn', 'safetyExpiry'], ['Ngày huấn luyện an toàn', 'safetyExpiry'], ['Bằng cấp', 'degree'], ['Vị trí công việc', 'job'], ['Nhiệm vụ', 'job'], ['Chức vụ', 'job']])
    assert.ok(people([['Họ tên', header, ...(key === 'job' ? [] : ['Chức danh'])], ['Lê Văn Bình', 'x', 'Trắc đạc']]).columns.some((one) => one.key === key && one.header === header), header);
  assert.equal(people([['Vị trí công việc', 'Ghi chú'], ['Chỉ huy trưởng', 'x']]), null); assert.equal(machines([['Tên thiết bị', 'Ghi chú'], ['Máy đào', 'x']]), null);
  // Ô dài quá 50 ký tự là một câu giải thích, không phải tên cột, dù trong câu có đủ chữ "chức danh", "tên thiết bị" (trang ghi chú của công ty không mang tên "Hướng dẫn" cũng được bỏ qua).
  assert.equal(people([['Chức danh ghi như khi kê trong hồ sơ dự thầu, ví dụ chỉ huy trưởng công trường', 'Họ và tên'], ['Lê Văn Bình', 'x']]), null, 'ô dài quá 50 ký tự không phải tên cột');
  assert.equal(machines([['Tên thiết bị ghi như trong hồ sơ dự thầu, ví dụ máy đào bánh xích', 'Số lượng'], ['Máy đào', 2]]), null, 'ô dài quá 50 ký tự không phải tên cột');
  assert.equal(people([['Chức danh ghi trong hồ sơ dự thầu', 'Họ và tên'], ['Trắc đạc', 'Võ Thành Long']]).items.length, 1, 'tên cột dài vừa phải vẫn nhận');
  const guide = readResourceSheets([{ ...sheet([['Họ và tên', 'Chức danh, vị trí đảm nhận'], ['Lê Văn Bình', 'Chỉ huy trưởng']]), name: GUIDE_SHEET }], { now: NOW }); assert.deepEqual(guide, { people: null, machines: null });
  // Bảng kê hợp đồng có cột "Vị trí công trình", "Phần việc đảm nhận" không phải danh sách nhân sự.
  for (const header of ['Vị trí công trình', 'Vị trí xây dựng', 'Phần việc đảm nhận', 'Giá trị phần công ty đảm nhận']) assert.equal(people([['Tên công trình', header, 'Số năm thực hiện', 'Ghi chú'], ['Hồ chứa nước Suối Đá', 'Xã Tân Lập', 2, '']]), null, header);
  // Hai bảng trong một tệp: trang nào nhận ra nhiều cột hơn thì lấy; trang ẩn chỉ được xét sau trang hiện.
  const two = readPeopleSheet([{ ...sheet([['Họ tên', 'Chức danh'], ['Nháp', 'Trắc đạc']]), name: 'Nháp', hidden: true }, { ...sheet([['Họ tên', 'Chức danh'], ['Lê Văn Bình', 'Chỉ huy trưởng']]), name: 'Chính' }], { now: NOW }); assert.equal(two.sheet, 'Chính');
  assert.deepEqual(readResourceSheets([], { now: NOW }), { people: null, machines: null }); assert.deepEqual(readResourceSheets(null), { people: null, machines: null });
});
test('đọc cả tệp: trang đã nhận là nhân sự hay thiết bị thì không đem đoán thành bảng kê hợp đồng; bảng kê hợp đồng trong cùng tệp vẫn đọc được', () => {
  const staff = { ...sheet([['STT', 'Tên', 'Chức danh', 'Trình độ', 'Ghi chú'], [1, 'Lê Văn Bình', 'Chỉ huy trưởng', 'Đại học', 'đang ở hồ Suối Đá'], [2, 'Trần Quốc Dũng', 'Cán bộ kỹ thuật', 'Đại học', '']]), name: 'Nhân sự' };
  const gear = { ...sheet([['Tên thiết bị', 'Số lượng', 'Năm sản xuất', 'Nguyên giá'], ['Máy đào bánh xích Komatsu PC200', 2, 2019, 2_400_000_000], ['Ô tô tự đổ Howo', 3, 2021, 1_350_000_000]]), name: 'Xe máy' };
  const deals = { ...sheet([['Tên công trình', 'Giá trị hợp đồng (đồng)', 'Năm hoàn thành'], ['Sửa chữa, nâng cấp hồ chứa nước Suối Đá', 18_650_000_000, 2024]]), name: 'Hợp đồng' };
  // Trước khi có hàm đọc cả tệp: bộ đọc bảng kê hợp đồng nhận trang nhân sự (có cột "Tên", "Ghi chú") và đoán trang xe máy (cột chữ dài, cột tiền, cột năm) là bảng kê.
  const only = readCapabilityFile([staff, gear], { now: NOW }); assert.equal(only.contracts.ok, false); assert.deepEqual([only.people.counts.usable, only.machines.counts.usable], [2, 2]); assert.deepEqual(only.machines.unused, ['Năm sản xuất', 'Nguyên giá']);
  const all = readCapabilityFile([deals, staff, gear], { now: NOW }); assert.equal(all.contracts.ok, true); assert.deepEqual([all.contracts.sheet, all.contracts.counts.usable, all.people.sheet, all.machines.sheet], ['Hợp đồng', 1, 'Nhân sự', 'Xe máy']);
  const just = readCapabilityFile([deals], { now: NOW }); assert.deepEqual([just.people, just.machines, just.contracts.counts.usable], [null, null, 1]);
  assert.equal(readCapabilityFile([], { now: NOW }).contracts.ok, false); assert.equal(readCapabilityFile(undefined).people, null); assert.equal(readCapabilityFile([deals], { now: NOW, unit: 1e6 }).contracts.unit.chosen, true, 'đơn vị tiền người dùng chọn được chuyển cho bộ đọc bảng kê');
});

/* ------------------------------------------------------------------ tệp do thư viện ghi Excel khác ghi --- */
test('tệp do xlsxwriter ghi: ba trang, tiêu đề lớn có ô gộp, dòng đánh số cột, ô ngày kiểu Excel, dòng tổng có công thức; trang hợp đồng có cột "Vị trí công trình"', () => {
  const book = readTableFile(fixture('danh-sach-xlsxwriter.xlsx'), 'danh-sach-xlsxwriter.xlsx'); assert.equal(book.ok, true, book.message); const got = readCapabilityFile(book.sheets, { now: NOW });
  assert.deepEqual([got.contracts.ok, got.contracts.sheet, got.contracts.counts.usable, Boolean(got.contracts.guessed)], [true, 'HĐ tương tự', 2, false]);
  assert.deepEqual([got.people.sheet, got.people.headerLine, got.people.counts.usable, got.people.counts.numbering, got.people.counts.error, got.people.counts.warn], ['DS nhân sự', 4, 5, 1, 0, 0]); assert.deepEqual(got.people.columns.map((one) => one.key), ['name', 'job', 'degree', 'cert', 'certExpiry', 'years', 'safetyExpiry']);
  assert.deepEqual(normalizePerson(got.people.items[0]), { id: '', job: 'Chỉ huy trưởng công trường', name: 'Lê Văn Bình', degree: 'dai-hoc', major: 'Kỹ sư thủy lợi', cert: 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', certGrade: 'II', certExpiry: '2028-06-30', years: 12, safetyExpiry: '2027-03-15' });
  assert.deepEqual(got.people.items.map((one) => [one.name, one.years, one.safetyExpiry || '']), [['Lê Văn Bình', 12, '2027-03-15'], ['Trần Quốc Dũng', 7, ''], ['Phạm Thị Hoa', 5, ''], ['Đỗ Minh Khang', 6, '2027-01-20'], ['Võ Thành Long', 9, '']]);
  assert.deepEqual([got.machines.sheet, got.machines.headerLine, got.machines.counts.usable, got.machines.counts.totals, got.machines.counts.warn], ['DS xe máy', 3, 6, 1, 0]); assert.deepEqual(got.machines.unused, ['Năm sản xuất']);
  assert.deepEqual(got.machines.items.map((one) => [one.kind, one.spec || '', one.count, one.own, one.checkExpiry || '']), [['Máy đào bánh xích Komatsu PC200', 'gầu 0,8 m3', 2, 'so-huu', '2027-08-31'], ['Ô tô tự đổ Howo', '10 tấn', 3, 'thue', '2027-02-28'], ['Máy lu rung Sakai', '16 tấn', 1, 'so-huu', ''],
    ['Máy trộn bê tông', '250 lít', 4, 'so-huu', ''], ['Máy khoan phụt vữa XY-1', '', 1, 'so-huu', ''], ['Máy toàn đạc điện tử Leica', '', 1, 'so-huu', '2027-05-10']]);
  assert.equal(got.machines.items[1].plate, '49C-123.45; 49C-123.46; 49C-123.47');
});
test('tệp do openpyxl ghi: chỉ có danh sách nhân sự, ô ngày kiểu openpyxl lẫn ngày ghi bằng chữ, dòng trống xen giữa, một người chưa có chức danh; không bị coi là bảng kê hợp đồng', () => {
  const book = readTableFile(fixture('danh-sach-openpyxl-nhan-su.xlsx'), 'danh-sach-openpyxl-nhan-su.xlsx'); assert.equal(book.ok, true, book.message); const got = readCapabilityFile(book.sheets, { now: NOW });
  assert.equal(got.contracts.ok, false); assert.equal(got.machines, null); assert.deepEqual([got.people.sheet, got.people.headerLine], ['Nhân sự', 3]); assert.deepEqual(got.people.columns.map((one) => one.key), ['name', 'job', 'degree', 'certGrade', 'certExpiry', 'years']);
  assert.deepEqual(lines(got.people), [[4, 'ok'], [5, 'ok'], [7, 'error'], [8, 'ok']]); assert.deepEqual(got.people.items.map((one) => [one.name, one.job, one.certGrade || '', one.certExpiry || '']), [['Lê Văn Bình', 'Chỉ huy trưởng', 'II', '2028-06-30'], ['Trần Quốc Dũng', 'Cán bộ kỹ thuật', '', ''], ['Đỗ Minh Khang', 'Cán bộ an toàn lao động', 'III', '2027-01-15']]);
});

/* ------------------------------------------------------------------ lệnh xuất ở phần nền --- */
test('lệnh xuất: tệp có đủ hợp đồng, nhân sự, thiết bị và trả lại số từng loại; chỉ khai nhân sự cũng là tệp có dữ liệu; tệp mẫu không lộ danh sách của công ty', async () => {
  const files = [], nen = (contracts, capability) => contractHandlers({ readContracts: async () => contracts, saveContracts: async () => {}, readCapability: async () => capability, download: async (filename, spec) => { files.push({ filename, spec }); }, now: () => NOW });
  const full = nen([HO], normalizeCapability({ people: CREW, machines: FLEET }));
  assert.deepEqual(await full.EXPORT_CONTRACTS_XLSX({}), { ok: true, count: 1, people: 3, machines: 3, template: false }); assert.equal(files[0].filename, 'GiaoSuCuiBap/Nang-luc-cong-ty-2026-12-28.xlsx'); assert.equal(files[0].spec.sheets[1].rows[0].name, 'Lê Văn Bình'); assert.equal(files[0].spec.sheets[2].rows[0].kind, 'Máy đào bánh xích');
  assert.deepEqual(await full.EXPORT_CONTRACTS_XLSX({ template: true }), { ok: true, count: 0, people: 0, machines: 0, template: true }); assert.equal(files[1].filename, 'GiaoSuCuiBap/Mau-ke-khai-nang-luc.xlsx'); assert.ok(files[1].spec.sheets[1].rows[0].name.startsWith(EXAMPLE_MARK)); assert.ok(!JSON.stringify(files[1].spec).includes('Lê Văn Bình'));
  const crew = nen([], normalizeCapability({ people: CREW })); assert.deepEqual(await crew.EXPORT_CONTRACTS_XLSX({}), { ok: true, count: 0, people: 3, machines: 0, template: false }); assert.match(files[2].filename, /Nang-luc-cong-ty-/);
  assert.deepEqual(await nen([], undefined).EXPORT_CONTRACTS_XLSX({}), { ok: true, count: 0, people: 0, machines: 0, template: true }); assert.deepEqual(await nen([], normalizeCapability({ taxCode: '5800000123' })).EXPORT_CONTRACTS_XLSX(), { ok: true, count: 0, people: 0, machines: 0, template: true });
});
