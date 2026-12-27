/* ============================================================================
 *  4.34.0 — KHAI HỢP ĐỒNG TƯƠNG TỰ BẰNG EXCEL
 *
 *  Người dùng (27/12/2026): "bây giờ mình phải kê khai thủ công vào như thế nào hay mình kê khai trên Excel rồi mình upload lên cho bạn được không".
 *
 *  Bài này khoá: hợp đồng tự khai ghi thêm được những gì (lib/contracts.js); tệp mẫu và tệp xuất là một, điền xong nạp lại được (lib/contracts-sheet.js,
 *  lib/xlsx.js); bảng kê riêng của công ty không theo mẫu vẫn đọc được; ba chỗ dễ đọc sai (đơn vị tiền, số kiểu Việt Nam, ngày kiểu Việt Nam) đọc đúng hoặc
 *  nói là không đọc được; lệnh nạp ở phần nền không bao giờ xoá sạch danh sách vì một tệp hỏng (lib/handlers/contracts.js).
 *  Tệp đọc ở đây do chính phần mềm ghi hoặc dựng tay thành các dòng. Tệp do LibreOffice ghi nằm ở tests/doc-excel-434.test.mjs.
 *  Bài cuối đọc ba bảng kê kiểu doanh nghiệp do HAI THƯ VIỆN GHI EXCEL KHÁC ghi (xlsxwriter 3.3.7, ghi rất giống Microsoft Excel, và openpyxl 3.1.5), dựng bằng
 *  tests/fixtures/tao-bang-ke-thu.py. Vẫn CHƯA có tệp nào do chính Microsoft Excel ghi.
 *  Mọi tên hợp đồng, đơn vị, mã số thuế là bịa.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeContract, worthOf, doneOf, contractKey, mergeContracts, safeContracts, isoDay, gradeRank, gradeLabel, roleLabel, workTypeLabel, WORK_TYPES, ROLES, GRADES, CONTRACTS_MAX } from '../GiaoSuCuiBap/lib/contracts.js';
import { contractsBook, readContractSheets, numberVN, moneyOf, unitOfHeader, dayOf, kindOf, gradeOf, roleOf, shareOf, headerKey, unitLabel, UNITS, SHEET_COLUMNS, SHEET_NAME, GENERAL_SHEET, GUIDE_SHEET, SPARE_ROWS, EXAMPLE_MARK, KIND_ON_SHEET, GENERAL_LABEL } from '../GiaoSuCuiBap/lib/contracts-sheet.js';
import { contractHandlers } from '../GiaoSuCuiBap/lib/handlers/contracts.js';
import { buildXlsx } from '../GiaoSuCuiBap/lib/xlsx.js';
import { readXlsx, readTableFile } from '../GiaoSuCuiBap/lib/xlsx-read.js';

const NOW = Date.parse('2026-12-27T03:00:00Z');
const BAN = 'Ban Quản lý dự án đầu tư xây dựng khu vực Bình An';
const HO = { name: 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', contractNo: '12/2023/HĐ-XD', owner: BAN, province: 'Lâm Đồng', workType: 'thuy-loi', grade: 'III', price: 18_650_000_000, signedDate: '2023-03-15', doneDate: '2024-06-30', works: 'Đập đất cao 14 m, tràn xả lũ, khoan phụt chống thấm 850 m' };
const KE = { name: 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', contractNo: '07/2022/HĐTC', owner: 'UBND xã Tân Lập', province: 'Lâm Đồng', workType: 'ke-bo', grade: 'IV', role: 'lien-danh', price: 9_400_000_000, ownValue: 5_640_000_000, doneDate: '2022-12-20' };
/** Một trang tính như lib/xlsx-read.js trả về, từ các dòng viết tay. */
const sheet = (rows, more = {}) => ({ name: 'Trang 1', hidden: false, rows, at: rows.map((_, i) => i + 1), more: false, ...more });
const read = (rows, options = {}) => readContractSheets([sheet(rows)], { now: NOW, ...options });
const bytesOf = (spec) => readXlsx(buildXlsx(spec));

/* ------------------------------------------------------------------ hợp đồng tự khai ghi thêm được gì --- */
test('hợp đồng tự khai giữ thêm chủ đầu tư, số hợp đồng, ngày, vai trò, phần mình làm, cấp, hạng mục; trường không khai thì không có trong bản ghi', () => {
  const full = normalizeContract({ ...KE, id: 'a b/c', signedDate: '2022-04-10', works: '  Kè đá hộc   xây dài 620 m ' });
  assert.deepEqual({ owner: full.owner, contractNo: full.contractNo, signedDate: full.signedDate, doneDate: full.doneDate, role: full.role, ownValue: full.ownValue, grade: full.grade, works: full.works, year: full.year, id: full.id },
    { owner: 'UBND xã Tân Lập', contractNo: '07/2022/HĐTC', signedDate: '2022-04-10', doneDate: '2022-12-20', role: 'lien-danh', ownValue: 5_640_000_000, grade: 'IV', works: 'Kè đá hộc xây dài 620 m', year: 2022, id: 'abc' });
  // Hợp đồng lưu từ bản trước (chỉ có tên, loại, giá, năm, tỉnh, ghi chú) đi qua vẫn đúng dạng cũ: không mọc thêm trường rỗng.
  const old = normalizeContract({ id: 'hd-1', name: 'Kênh N2 xã Tân Lập', workType: 'thuy-loi', price: 7_200_000_000, year: 2019, province: 'Đắk Lắk', note: '' });
  assert.deepEqual(Object.keys(old).sort(), ['gates', 'id', 'name', 'note', 'price', 'province', 'updatedAt', 'windowYears', 'workType', 'year'].sort());
  // Giá trị lạ không lọt: vai trò không có trong danh sách, cấp không có, ngày không có thật, phần mình làm bằng hoặc lớn hơn giá hợp đồng.
  const odd = normalizeContract({ name: 'Trạm bơm điện Phú Hội', price: 12e9, role: 'tong-thau', grade: 'V', doneDate: '2024-02-31', signedDate: '15/03/2023', ownValue: 12e9 });
  for (const key of ['role', 'grade', 'doneDate', 'signedDate', 'ownValue']) assert.equal(key in odd, false, key);
  assert.equal(normalizeContract({ name: 'Trạm bơm điện Phú Hội', price: 12e9, ownValue: 15e9 }).ownValue, undefined);
  assert.equal(normalizeContract({ name: 'Trạm bơm điện Phú Hội', ownValue: 5e9 }).ownValue, 5e9, 'chưa khai giá hợp đồng thì vẫn giữ phần mình làm');
  // Không khai năm: lấy năm của ngày hoàn thành, không có thì năm ký.
  assert.equal(normalizeContract({ name: 'Trạm bơm điện Phú Hội', doneDate: '2025-09-15', signedDate: '2024-01-10' }).year, 2025);
  assert.equal(normalizeContract({ name: 'Trạm bơm điện Phú Hội', signedDate: '2024-01-10' }).year, 2024);
  assert.equal(normalizeContract({ name: 'Trạm bơm điện Phú Hội', year: 2021, doneDate: '2025-09-15' }).year, 2021, 'đã khai năm thì theo năm đã khai');
  assert.equal(normalizeContract({ name: 'abc' }), null); assert.equal(normalizeContract(null), null); assert.equal(normalizeContract(['x']), null);
});
test('ngày phải có thật trên lịch; cấp, vai trò, loại công trình có nhãn để hiện', () => {
  assert.equal(isoDay('2024-02-29'), '2024-02-29'); assert.equal(isoDay('2023-02-29'), ''); assert.equal(isoDay('2024-06-30T00:00:00.000Z'), '2024-06-30');
  for (const bad of ['30/06/2024', '2024-6-30', '1989-12-31', '2101-01-01', '', null, undefined, 20240630]) assert.equal(isoDay(bad), '', String(bad));
  assert.deepEqual(GRADES.map((one) => gradeRank(one.value)), [0, 1, 2, 3, 4]); assert.equal(gradeRank('V'), -1); assert.equal(gradeRank(''), -1);
  assert.deepEqual(['dac-biet', 'I', 'IV', 'x'].map(gradeLabel), ['cấp đặc biệt', 'cấp I', 'cấp IV', '']);
  assert.deepEqual(['chinh', 'lien-danh', 'thau-phu', ''].map(roleLabel), ['Nhà thầu độc lập', 'Thành viên liên danh', 'Nhà thầu phụ', 'Nhà thầu độc lập']);
  assert.deepEqual(WORK_TYPES.map((one) => one.value), ['thuy-loi', 'giao-thong', 'cap-thoat', 'ke-bo', 'dan-dung', 'ha-tang', 'cong-nghiep']); assert.equal(workTypeLabel('ha-tang'), 'Hạ tầng kỹ thuật'); assert.equal(workTypeLabel('x'), '');
  assert.deepEqual(ROLES.map((one) => one.value), ['chinh', 'lien-danh', 'thau-phu']);
});
test('giá trị được tính: liên danh chỉ tính phần mình làm, chưa khai phần đó thì chưa dám tính; ngày để xét thời hạn là ngày hoàn thành, không có thì cuối năm đã khai', () => {
  assert.deepEqual(worthOf(HO), { value: 18_650_000_000, sure: true }); assert.deepEqual(worthOf(KE), { value: 5_640_000_000, sure: true });
  assert.deepEqual(worthOf({ ...KE, ownValue: 0 }), { value: 9_400_000_000, sure: false });
  assert.deepEqual(worthOf({ price: 4.1e9, role: 'thau-phu' }), { value: 4.1e9, sure: true }, 'thầu phụ: giá trị hợp đồng thầu phụ là phần mình làm');
  assert.deepEqual(worthOf({}), { value: 0, sure: true });
  assert.equal(doneOf(HO), '2024-06-30'); assert.equal(doneOf({ year: 2019 }), '2019-12-31'); assert.equal(doneOf({}), '');
});
test('hai dòng là một hợp đồng khi trùng tên và số hợp đồng; không có số thì trùng tên và năm', () => {
  assert.equal(contractKey(HO), contractKey({ ...HO, name: 'SỬA CHỮA, NÂNG CẤP HỒ CHỨA NƯỚC SUỐI ĐÁ ', contractNo: '12/2023/hđ-xd', price: 1 }));
  assert.notEqual(contractKey(HO), contractKey({ ...HO, contractNo: '13/2023/HĐ-XD' }));
  assert.notEqual(contractKey({ name: HO.name, contractNo: '01/2023/HĐ' }), contractKey({ name: KE.name, contractNo: '01/2023/HĐ' }), 'số hợp đồng trùng mà khác tên là hai hợp đồng');
  assert.equal(contractKey({ name: HO.name, year: 2024 }), contractKey({ name: HO.name, year: 2024, price: 5 })); assert.notEqual(contractKey({ name: HO.name, year: 2024 }), contractKey({ name: HO.name, year: 2023 }));
  assert.equal(contractKey({ name: HO.name, contractNo: '12/2023', year: 2023 }), contractKey({ name: HO.name, contractNo: '12/2023', year: 2024 }), 'đã có số hợp đồng thì năm không còn là khoá');
});

/* ------------------------------------------------------------------ nhập vào danh sách đang có --- */
test('nhập thêm: hợp đồng mới thì thêm, trùng khoá thì cập nhật đúng trường tệp có, giống hệt thì không đụng tới; ô tự rà soát và mã của hợp đồng cũ được giữ', () => {
  let n = 0; const newId = () => `moi-${++n}`, now = '2026-12-27T03:00:00.000Z';
  const had = safeContracts([{ ...HO, id: 'cu-1', updatedAt: '2026-01-01T00:00:00.000Z', gates: { scale: true }, note: 'đã có biên bản nghiệm thu' }, { id: 'cu-2', name: 'Kiên cố hoá kênh N2 xã Tân Lập', workType: 'thuy-loi', price: 7.2e9, year: 2019 }]);
  // Tệp chỉ có ba cột: tên, số hợp đồng, giá trị. Giá đổi → cập nhật; các trường tệp không có cột (cấp, hạng mục, ghi chú, ô rà soát) giữ nguyên.
  const first = mergeContracts(had, [{ name: HO.name, contractNo: HO.contractNo, price: 19e9 }, { name: 'Trạm bơm điện Phú Hội', contractNo: '21/2025/HĐXL', price: 12e9 }], { newId, now });
  assert.deepEqual([first.added, first.updated, first.same, first.removed, first.dropped], [1, 1, 0, 0, 0]); assert.equal(first.contracts.length, 3);
  const ho = first.contracts.find((one) => one.id === 'cu-1');
  assert.deepEqual([ho.price, ho.grade, ho.works, ho.note, ho.doneDate, ho.updatedAt], [19e9, 'III', HO.works, 'đã có biên bản nghiệm thu', '2024-06-30', now]); assert.deepEqual(ho.gates, had[0].gates, 'ô tự rà soát không bị tệp ghi đè');
  assert.deepEqual(first.contracts.map((one) => one.id), ['cu-1', 'moi-1', 'cu-2'], 'hợp đồng trong tệp đứng trước, hợp đồng tệp không nhắc tới vẫn còn');
  // Nạp lại đúng tệp đó: không thêm, không đổi, mốc cập nhật không nhảy.
  const again = mergeContracts(first.contracts, [{ name: HO.name, contractNo: HO.contractNo, price: 19e9 }, { name: 'Trạm bơm điện Phú Hội', contractNo: '21/2025/HĐXL', price: 12e9 }], { newId, now: '2027-01-01T00:00:00.000Z' });
  assert.deepEqual([again.added, again.updated, again.same], [0, 0, 2]); assert.equal(again.contracts.find((one) => one.id === 'cu-1').updatedAt, now);
  // Tệp có cột mà ô để trống là xoá trường đó (người dùng đã xoá chữ trong tệp).
  const cleared = mergeContracts(first.contracts, [{ name: HO.name, contractNo: HO.contractNo, grade: '', works: '' }], { newId, now });
  const after = cleared.contracts.find((one) => one.id === 'cu-1'); assert.equal('grade' in after, false); assert.equal('works' in after, false); assert.equal(after.price, 19e9); assert.equal(cleared.updated, 1);
  // Hai dòng trùng khoá trong một tệp: chỉ lấy dòng trên. Dòng không thành hợp đồng thì bỏ.
  const twice = mergeContracts([], [{ name: HO.name, contractNo: '1', price: 1e9 }, { name: HO.name, contractNo: '1', price: 2e9 }, { name: 'ab' }, null, 'x'], { newId, now });
  assert.deepEqual([twice.added, twice.contracts.length, twice.contracts[0].price], [1, 1, 1e9]);
  // Mã của dòng trong tệp không được dùng: không ai chèn được mã của hợp đồng khác để ghi đè.
  const sneaky = mergeContracts(had, [{ id: 'cu-2', tenderKey: 'x', name: 'Đường giao thông nông thôn thôn 4', price: 4.1e9, year: 2023 }], { newId, now });
  assert.equal(sneaky.added, 1); assert.equal(sneaky.contracts.find((one) => one.id === 'cu-2').name, 'Kiên cố hoá kênh N2 xã Tân Lập'); assert.equal('tenderKey' in sneaky.contracts[0], false);
});
test('thay cả danh sách: chỉ còn hợp đồng trong tệp, đếm đúng số đã bỏ; quá 500 hợp đồng thì cắt và nói ra', () => {
  const had = safeContracts([{ ...HO, id: 'cu-1' }, { ...KE, id: 'cu-2' }, { id: 'cu-3', name: 'Kiên cố hoá kênh N2 xã Tân Lập', price: 7.2e9, year: 2019 }]);
  const out = mergeContracts(had, [{ name: HO.name, contractNo: HO.contractNo, price: 18_650_000_000 }, { name: 'Trạm bơm điện Phú Hội', price: 12e9, year: 2025 }], { mode: 'thay', newId: () => 'moi' });
  assert.deepEqual([out.added, out.updated, out.same, out.removed], [1, 0, 1, 2]); assert.deepEqual(out.contracts.map((one) => one.id), ['cu-1', 'moi']);
  const many = Array.from({ length: CONTRACTS_MAX + 7 }, (_, i) => ({ name: `Công trình thủy lợi số ${i + 1}`, price: 1e9 + i, year: 2024 })); let n = 0;
  const big = mergeContracts([], many, { newId: () => `m${++n}` }); assert.equal(big.contracts.length, CONTRACTS_MAX); assert.equal(big.dropped, 7); assert.equal(big.added, CONTRACTS_MAX + 7);
  assert.deepEqual(mergeContracts(had, 'không phải mảng').contracts.map((one) => one.id), ['cu-1', 'cu-2', 'cu-3']);
});

/* ------------------------------------------------------------------ đọc số tiền --- */
test('số kiểu Việt Nam: chấm ngăn hàng nghìn, phẩy là thập phân; kiểu Anh chỉ nhận khi không thể hiểu khác', () => {
  const cases = [['38.400.000.000', 38_400_000_000], ['38,4', 38.4], ['1.234,56', 1234.56], ['38,400,000,000', 38_400_000_000], ['5 000 000 000', 5e9], ['1,234.56', 1234.56], ['1.250', 1250], ['12.5', 12.5], ['12.50', 12.5], ['7', 7], ['0,5', 0.5], ['18\u00a0650\u00a0000\u00a0000', 18_650_000_000]];
  for (const [text, want] of cases) assert.equal(numberVN(text), want, text);
  for (const bad of ['', 'ba tỷ', '12.', '1,2,3.4.5', '.5', '-3', '1e9', '12 tỷ', null, undefined]) assert.ok(Number.isNaN(numberVN(bad)), String(bad));
});
test('ô tiền: ô tự ghi đơn vị thì theo ô, ô chỉ có số thì theo đơn vị của cột; không đọc được thì nói không đọc được chứ không ra số bừa', () => {
  const cases = [['38,4 tỷ', 1, 38_400_000_000], ['38.400.000.000 đ', 1e9, 38_400_000_000], ['38.400.000.000 đồng', 1e6, 38_400_000_000], ['12 tỷ 500 triệu', 1, 12_500_000_000], ['1.250 triệu', 1, 1_250_000_000], ['850 triệu đồng', 1e9, 850_000_000],
    ['18,65', 1e9, 18_650_000_000], [18.65, 1e9, 18_650_000_000], [9400, 1e6, 9_400_000_000], ['9.400', 1e6, 9_400_000_000], [18_650_000_000, 1, 18_650_000_000], ['4,1 tỉ', 1, 4_100_000_000], ['500 nghìn', 1, 500_000], ['7,2 TỶ', 1, 7_200_000_000], ['40,2 ty', 1, 40_200_000_000], ['3 tr', 1, 3_000_000],
    // Người gõ kèm chữ ("khoảng 5 tỷ") thì vẫn lấy con số có đơn vị đi kèm.
    ['khoảng 5 tỷ', 1, 5_000_000_000], ['HĐ số 12 giá 5 tỷ', 1e6, 5_000_000_000], ['18.650.000.000 (đã quyết toán)', 1, 18_650_000_000]];
  for (const [cell, unit, want] of cases) assert.deepEqual(moneyOf(cell, unit), { value: want }, `${cell} × ${unit}`);
  for (const cell of ['', null, undefined]) assert.deepEqual(moneyOf(cell, 1e9), { value: 0 }, 'ô trống không phải lỗi');
  for (const cell of ['ba tỷ', 'chưa quyết toán', 'khoảng 5', -5, 0, NaN, Infinity, 'tỷ', '1,2,3.4.5 tỷ', 'HĐ số 12', '0 tỷ']) assert.deepEqual(moneyOf(cell, 1), { bad: true }, String(cell));
});
test('đơn vị ở tiêu đề cột: trong ngoặc thì theo ngoặc; chữ "đồng" trong "hợp đồng" và chữ "ty" trong "công ty" không phải đơn vị', () => {
  const cases = [['Giá trị hợp đồng (tỷ đồng)', 1e9], ['Giá trị HĐ (triệu đồng)', 1e6], ['Giá trị (1.000 đồng)', 1e3], ['Giá trị hợp đồng (đồng)', 1], ['Giá trị hợp đồng (VNĐ)', 1], ['Giá trị (tỉ)', 1e9], ['Giá trị (Tr.đ)', 1e6], ['Giá trị hợp đồng', 0], ['Phần công ty mình làm', 0],
    ['Giá trị hợp đồng tỷ đồng', 1e9], ['Giá trị triệu đồng', 1e6], ['Giá trị (nghìn đồng)', 1e3], ['', 0], [null, 0]];
  for (const [header, want] of cases) assert.equal(unitOfHeader(header), want, String(header));
  assert.deepEqual(UNITS.map(unitLabel), ['tỷ đồng', 'triệu đồng', 'nghìn đồng', 'đồng']); assert.equal(unitLabel(7), 'đồng');
});

/* ------------------------------------------------------------------ đọc ngày, loại, cấp, vai trò, tỷ lệ --- */
test('ngày kiểu Việt Nam: 05/03/2023 là ngày 5 tháng 3; chỉ khi không thể là ngày/tháng mới đọc tháng/ngày; chỉ nhớ năm thì ghi năm', () => {
  const cases = [['05/03/2023', '2023-03-05', 2023], ['15/03/2023', '2023-03-15', 2023], ['03/15/2023', '2023-03-15', 2023], ['15-3-2023', '2023-03-15', 2023], ['15.03.2023', '2023-03-15', 2023], ['2024-06-30', '2024-06-30', 2024], ['2024-06-30T00:00:00', '2024-06-30', 2024],
    ['ngày 15 tháng 3 năm 2023', '2023-03-15', 2023], ['Nghiệm thu ngày 20 tháng 12 năm 2022', '2022-12-20', 2022], ['03/2023', '2023-03-31', 2023], ['02/2024', '2024-02-29', 2024], ['tháng 6 năm 2024', '2024-06-30', 2024], ['2023', '', 2023], ['Năm 2019', '', 2019], [2019, '', 2019], [45000, '2023-03-15', 2023], ['Ngày 5/3/2023', '2023-03-05', 2023]];
  for (const [cell, date, year] of cases) assert.deepEqual(dayOf(cell), { date, year }, String(cell));
  for (const cell of ['', null, undefined]) assert.deepEqual(dayOf(cell), { date: '', year: 0 });
  for (const cell of ['31/02/2024', '32/01/2024', '13/13/2023', '13/2023', 'quý 3 năm 2023', 'đang thi công', '1989', 1500, 2101, 12.5, '15/03/23', '2023-13-01']) assert.deepEqual(dayOf(cell), { bad: true }, String(cell));
});
test('loại công trình, cấp, vai trò, tỷ lệ tham gia: nhận nhiều cách ghi, không nhận ra thì nói không nhận ra', () => {
  assert.deepEqual(['Thủy lợi', 'Công trình NN&PTNT', 'Kè bờ', 'kè chống sạt lở', 'Giao thông', 'Đường bộ', 'Hạ tầng kỹ thuật', 'Cấp thoát nước', 'Dân dụng', 'Công nghiệp', 'Điện', 'Khác', ''].map(kindOf),
    ['thuy-loi', 'thuy-loi', 'ke-bo', 'ke-bo', 'giao-thong', 'giao-thong', 'ha-tang', 'cap-thoat', 'dan-dung', 'cong-nghiep', 'cong-nghiep', '', '']);
  // Nhãn trên tệp mẫu đọc lại ra đúng mã loại.
  for (const [value, label] of Object.entries(KIND_ON_SHEET)) assert.equal(kindOf(label), value, label);
  assert.deepEqual(['III', 'cấp III', 'Cấp 3', 'iv', 'Công trình cấp II', 'I', 'Đặc biệt', 'cấp đặc biệt', '3', 'V', 'cấp', '', 'IIII'].map(gradeOf), ['III', 'III', 'III', 'IV', 'II', 'I', 'dac-biet', 'dac-biet', 'III', '', '', '', '']);
  assert.deepEqual(['Nhà thầu độc lập', 'Nhà thầu chính', 'Thành viên liên danh', 'Liên danh', 'LD', 'Nhà thầu phụ', 'Thầu phụ', 'Tổng thầu', '', 'Đơn vị thi công'].map(roleOf), ['chinh', 'chinh', 'lien-danh', 'lien-danh', 'lien-danh', 'thau-phu', 'thau-phu', 'chinh', '', '?']);
  for (const [cell, want] of [['60%', 60], [60, 60], [0.6, 60], ['0,6', 60], ['45,5%', 45.5], ['100', 100], ['', 0], [null, 0], [1, 100]]) assert.equal(shareOf(cell), want, String(cell));
  for (const cell of ['150', '-5', 'sáu mươi', 0, 250]) assert.ok(Number.isNaN(shareOf(cell)), String(cell));
});
test('nhận cột theo tên cột, không theo thứ tự: bảng kê năng lực sẵn có của một công ty đọc được ngay', () => {
  const cases = [['STT', 'stt'], ['TT', 'stt'], ['Tên hợp đồng / công trình', 'name'], ['Tên công trình', 'name'], ['Tên gói thầu', 'name'], ['Tên dự án', 'name'], ['Nội dung hợp đồng', 'name'], ['Số hợp đồng', 'contractNo'], ['Số HĐ', 'contractNo'], ['Chủ đầu tư', 'owner'], ['Bên mời thầu', 'owner'],
    ['Tỉnh / thành phố', 'province'], ['Địa điểm', 'province'], ['Loại công trình', 'kind'], ['Lĩnh vực', 'kind'], ['Cấp công trình', 'grade'], ['Loại, cấp công trình', 'kindGrade'], ['Vai trò', 'role'], ['Tư cách tham gia', 'role'], ['Giá trị hợp đồng (đồng)', 'price'], ['Giá trị HĐ', 'price'], ['Giá hợp đồng', 'price'],
    ['Phần công ty mình làm (đồng)', 'ownValue'], ['Giá trị nhà thầu thực hiện', 'ownValue'], ['Giá trị phần liên danh đảm nhận', 'ownValue'], ['Tỷ lệ tham gia', 'share'], ['Tỷ lệ (%)', 'share'], ['Ngày ký', 'signedDate'], ['Ngày ký hợp đồng', 'signedDate'], ['Ngày hoàn thành', 'doneDate'], ['Năm hoàn thành', 'doneDate'], ['Ngày nghiệm thu', 'doneDate'],
    ['Năm', 'year'], ['Năm thực hiện', 'year'], ['Hạng mục chính, quy mô', 'works'], ['Quy mô, hạng mục chính', 'works'], ['Tính chất công việc', 'works'], ['Ghi chú', 'note'], ['Người phụ trách', ''], ['Điện thoại', ''], ['', ''], [2023, ''], [null, '']];
  for (const [header, want] of cases) assert.equal(headerKey(header), want, String(header));
  assert.equal(headerKey('x'.repeat(81)), '', 'một ô chữ dài là nội dung, không phải tiêu đề cột');
});

/* ------------------------------------------------------------------ tệp mẫu --- */
test('tệp mẫu: ba trang tính, hai dòng ví dụ, 200 dòng kẻ sẵn, ô chọn sẵn loại, cấp, vai trò; nạp chính tệp mẫu chưa điền thì không ra hợp đồng nào', () => {
  const book = contractsBook(), [list, general, guide] = book.sheets; assert.equal(book.info, false); assert.deepEqual(book.sheets.map((one) => one.sheetName), [SHEET_NAME, GENERAL_SHEET, GUIDE_SHEET]);
  assert.equal(list.rows.length, 2 + SPARE_ROWS); assert.ok(list.rows.slice(0, 2).every((row) => row.name.startsWith(EXAMPLE_MARK))); assert.equal(list.typedBlanks, true);
  assert.deepEqual(list.columns.map((column) => column.header), SHEET_COLUMNS.map((column) => column.header)); assert.ok(list.columns.every((column) => !('hint' in column)), 'lời hướng dẫn nằm ở trang Hướng dẫn, không lọt vào cột');
  // Danh sách thả xuống: mục nào cũng không có dấu phẩy (Excel lấy dấu phẩy ngăn các mục).
  const options = Object.fromEntries(list.columns.filter((column) => column.options).map((column) => [column.key, column.options]));
  assert.deepEqual(options, { kind: ['Thủy lợi', 'Kè bờ', 'Giao thông', 'Cấp thoát nước', 'Hạ tầng kỹ thuật', 'Dân dụng', 'Công nghiệp'], grade: ['Đặc biệt', 'I', 'II', 'III', 'IV'], role: ['Nhà thầu độc lập', 'Thành viên liên danh', 'Nhà thầu phụ'] });
  assert.ok(Object.values(options).flat().every((label) => !label.includes(',')));
  assert.deepEqual(general.rows.map((row) => row.label), ['Mã số thuế', 'Doanh thu bình quân 3 năm gần nhất (đồng)', 'Nguồn lực tài chính (đồng)']); assert.ok(general.rows.every((row) => row.value === ''));
  // Trang Hướng dẫn có một dòng cho từng cột, và nói rõ tệp chỉ đọc trên máy.
  for (const column of SHEET_COLUMNS) assert.ok(guide.rows.some((row) => row.title === `Cột “${column.header}”` && row.text === column.hint), column.header);
  assert.match(guide.rows.find((row) => row.title === 'Tệp nằm ở đâu').text, /chỉ được đọc ngay trên máy đang dùng\. Phần mềm không gửi tệp hay nội dung tệp đi đâu\./);
  // Ghi ra .xlsx thật rồi đọc lại: ba trang, tiêu đề đúng, hai dòng ví dụ bị bỏ qua, không dòng kẻ sẵn nào thành hợp đồng.
  const file = bytesOf(book); assert.equal(file.ok, true, file.message); assert.deepEqual(file.sheets.map((one) => one.name), [SHEET_NAME, GENERAL_SHEET, GUIDE_SHEET]);
  const got = readContractSheets(file.sheets, { now: NOW }); assert.equal(got.ok, true, got.message); assert.equal(got.sheet, SHEET_NAME); assert.equal(got.headerLine, 1); assert.equal(got.guessed, false);
  assert.deepEqual(got.columns.map((column) => column.key), SHEET_COLUMNS.map((column) => column.key)); assert.deepEqual(got.unused, []);
  assert.deepEqual([got.rows.length, got.contracts.length, got.counts.examples, got.counts.usable], [0, 0, 2, 0]); assert.deepEqual(got.unit, { value: 1, guessed: false, chosen: false }); assert.equal(got.general, null);
});
test('tệp ghi ra có danh sách thả xuống, ô trống vẫn giữ kiểu của cột, và không có trang "Thông tin xuất"', async () => {
  const bytes = buildXlsx(contractsBook({ contracts: [normalizeContract({ ...HO, id: 'a' })] })), text = new TextDecoder().decode(bytes);
  // ZIP không nén: nội dung các phần XML nằm nguyên trong tệp.
  // Danh sách chỉ là gợi ý (showErrorMessage="0"): gõ "Nhà thầu chính" hay "cấp 3" vẫn được, bộ đọc nhận nhiều cách ghi. Phủ cả 200 dòng kẻ sẵn.
  assert.match(text, /<dataValidations count="3">/); assert.match(text, /<dataValidation type="list" allowBlank="1" showInputMessage="0" showErrorMessage="0" sqref="E2:E202"><formula1>&quot;Thủy lợi,Kè bờ,Giao thông,Cấp thoát nước,Hạ tầng kỹ thuật,Dân dụng,Công nghiệp&quot;<\/formula1><\/dataValidation>/);
  assert.match(text, /sqref="F2:F202"><formula1>&quot;Đặc biệt,I,II,III,IV&quot;<\/formula1>/); assert.match(text, /sqref="G2:G202"><formula1>&quot;Nhà thầu độc lập,Thành viên liên danh,Nhà thầu phụ&quot;<\/formula1>/);
  // Thứ tự phần tử trong trang tính theo chuẩn OOXML: sheetData, autoFilter, dataValidations, rồi mới tới các phần sau. Sai thứ tự là Excel báo tệp hỏng.
  const order = ['<sheetData', '<autoFilter', '<dataValidations', '<pageMargins'].map((tag) => text.indexOf(tag)); assert.deepEqual([...order].sort((a, b) => a - b), order, String(order)); assert.ok(order.every((at) => at > 0));
  // Ô trống của 200 dòng kẻ sẵn vẫn mang kiểu của cột: cột tiền và cột ngày có kiểu riêng, khác kiểu chữ.
  const spare = text.match(/<row r="202"[^>]*>(.*?)<\/row>/)[1], styleOf = (col) => spare.match(new RegExp(`<c r="${col}202" s="(\\d+)"/>`))?.[1];
  assert.ok(styleOf('H') && styleOf('H') === styleOf('I') && styleOf('J') === styleOf('K'), spare); assert.equal(new Set([styleOf('A'), styleOf('H'), styleOf('J')]).size, 3, 'chữ, tiền, ngày là ba kiểu ô khác nhau');
  assert.doesNotMatch(text, /Thông tin xuất/); assert.equal((text.match(/<sheet name=/g) || []).length, 3);
  // Tệp không có danh sách thả xuống thì không có phần tử đó (các tệp Excel khác của phần mềm không đổi).
  const plain = new TextDecoder().decode(buildXlsx({ sheets: [{ sheetName: 'A', columns: [{ header: 'Tên', key: 'a' }], rows: [{ a: 'x' }] }] })); assert.doesNotMatch(plain, /dataValidation/); assert.match(plain, /Thông tin xuất/);
  // Mục có dấu phẩy sẽ làm hỏng danh sách: bộ ghi từ chối cột đó chứ không ghi sai.
  const comma = new TextDecoder().decode(buildXlsx({ info: false, sheets: [{ sheetName: 'A', columns: [{ header: 'Loại', key: 'a', options: ['Công nghiệp, điện', 'Khác', '  ', 5] }], rows: [{ a: 'Khác' }] }] }));
  assert.match(comma, /<formula1>&quot;Khác,5&quot;<\/formula1>/, 'mục có dấu phẩy và mục rỗng bị bỏ khỏi danh sách'); assert.doesNotMatch(comma, /Thông tin xuất/);
  // Danh sách dài quá 255 ký tự thì Excel không nhận: bỏ cả danh sách của cột đó chứ không ghi ra tệp hỏng.
  assert.doesNotMatch(new TextDecoder().decode(buildXlsx({ info: false, sheets: [{ sheetName: 'A', columns: [{ header: 'Loại', key: 'a', options: Array.from({ length: 40 }, (_, i) => `Mục số ${i + 1}`) }], rows: [{ a: 'x' }] }] })), /dataValidation/);
});
test('xuất danh sách rồi nạp lại chính tệp đó: từng hợp đồng đọc lại đúng, nhập vào không thêm không đổi gì', () => {
  const had = safeContracts([{ ...HO, id: 'a' }, { ...KE, id: 'b', signedDate: '2022-04-10', note: 'liên danh với Công ty Nam Sơn' }, { id: 'c', name: 'Kiên cố hoá kênh N2 xã Tân Lập', workType: 'thuy-loi', price: 7_200_000_000, year: 2019, province: 'Đắk Lắk' },
    { id: 'd', name: 'Đường giao thông nông thôn thôn 4 xã Tân Lập', workType: 'giao-thong', role: 'thau-phu', price: 4_100_000_000, doneDate: '2023-11-10', grade: 'IV' }, { id: 'e', name: 'Trụ sở làm việc Ban chỉ huy quân sự xã', workType: 'dan-dung', price: 0, year: 0 }]);
  const file = bytesOf(contractsBook({ contracts: had, capability: { taxCode: '5800000123', avgRevenue: 42_500_000_000, liquidAssets: 6_800_000_000 } })), got = readContractSheets(file.sheets, { now: NOW });
  assert.equal(got.ok, true); assert.deepEqual([got.counts.usable, got.counts.error, got.counts.examples, got.counts.blanks], [5, 0, 0, 0], 'dòng kẻ sẵn không có chữ gì: bộ đọc không coi là dòng');
  assert.deepEqual(got.general, { taxCode: '5800000123', avgRevenue: 42_500_000_000, liquidAssets: 6_800_000_000 });
  const back = mergeContracts(had, got.contracts, { newId: () => 'x' }); assert.deepEqual([back.added, back.updated, back.same], [0, 0, 5], JSON.stringify(got.rows.map((row) => [row.name, row.errors, row.warnings])));
  assert.deepEqual(back.contracts, had);
  // Hợp đồng chỉ khai năm ghi ra ô năm (số), không thành ngày 31/12.
  const kenh = got.contracts.find((one) => /kênh N2/.test(one.name)); assert.deepEqual([kenh.doneDate, kenh.year], ['', 2019]);
});

/* ------------------------------------------------------------------ bảng kê riêng của công ty --- */
const TABLE = [
  ['BẢNG KÊ NĂNG LỰC KINH NGHIỆM'],
  [],
  ['STT', 'Tên công trình', 'Số HĐ', 'Chủ đầu tư', 'Địa điểm', 'Giá trị hợp đồng', 'Tỷ lệ tham gia', 'Năm hoàn thành', 'Tư cách tham gia', 'Cấp công trình', 'Quy mô, hạng mục chính', 'Người phụ trách'],
  [1, 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', '12/2023/HĐ-XD', BAN, 'Tỉnh Lâm Đồng', 18.65, '', '30/06/2024', 'Nhà thầu chính', 'III', 'Đập đất cao 14 m, tràn xả lũ', 'Anh Hùng'],
  [2, 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', '07/2022/HĐTC', 'UBND xã Tân Lập', 'Lâm Đồng', 9.4, '60%', '20/12/2022', 'Liên danh', 'IV', 'Kè đá hộc xây dài 620 m', ''],
  [3, 'Kiên cố hoá kênh N2 xã Tân Lập', '03/2019/HĐ', 'UBND xã Tân Lập', 'Đắk Lắk', 7.2, '', 2019, '', 'IV', 'Kênh bê tông dài 3,2 km', ''],
  [4, 'Nạo vét, gia cố kênh tiêu Đạ Mí', '09/2024/HĐ', 'UBND xã Đạ Mí', 'Lâm Đồng', 6.05, '', '31/02/2024', 'Nhà thầu chính', 'IV', '', ''],
  [5, 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', '12/2023/HĐ-XD', BAN, 'Lâm Đồng', 18.65, '', '30/06/2024', 'Nhà thầu chính', 'III', '', ''],
  [6, 'Khoan phụt chống thấm đập Đạ Tô Tôn', '', 'Công ty TNHH MTV Khai thác công trình thủy lợi Nam Sơn', 'Lâm Đồng', 'ba tỷ', '', '2023', 'Nhà thầu chính', '', '', ''],
  [7, 'Trụ sở Ủy ban nhân dân xã', '', '', '', 3.2, '', '', 'Đơn vị thi công', 'cấp 5', '', ''],
  [],
  ['', 'Tổng cộng', '', '', '', 63.15]
];
test('bảng kê riêng của công ty: tiêu đề ở dòng 3, cột lạ bỏ qua và nói ra, đơn vị tỷ đồng được đoán và nói là đang đoán; từng dòng có kết quả riêng', () => {
  const got = read(TABLE); assert.equal(got.ok, true, got.message); assert.equal(got.headerLine, 3); assert.equal(got.guessed, false);
  assert.deepEqual(got.columns.map((column) => column.key), ['name', 'contractNo', 'owner', 'province', 'price', 'share', 'doneDate', 'role', 'grade', 'works']); assert.deepEqual(got.unused, ['Người phụ trách']);
  assert.deepEqual(got.unit, { value: 1e9, guessed: true, chosen: false }, 'số nào cũng nhỏ, tiêu đề không ghi đơn vị: đoán tỷ đồng');
  assert.deepEqual(got.counts, { ok: 3, warn: 1, error: 3, examples: 0, totals: 1, blanks: 1, duplicates: 1, usable: 4, over: 0 });
  const by = Object.fromEntries(got.rows.map((row) => [row.line, row]));
  assert.deepEqual([by[4].state, by[5].state, by[6].state, by[7].state, by[8].state, by[9].state, by[10].state], ['ok', 'ok', 'ok', 'error', 'error', 'error', 'warn']);
  // Dòng 4: tỉnh bỏ chữ "Tỉnh", tiền nhân lên tỷ, ngày đọc kiểu Việt Nam.
  assert.deepEqual(by[4].raw, { name: HO.name, price: 18_650_000_000, role: '', ownValue: 0, doneDate: '2024-06-30', year: 2024, grade: 'III', contractNo: '12/2023/HĐ-XD', owner: BAN, works: 'Đập đất cao 14 m, tràn xả lũ', province: 'Lâm Đồng' });
  // Dòng 5: liên danh 60% của 9,4 tỷ là 5,64 tỷ.
  assert.deepEqual([by[5].raw.role, by[5].raw.ownValue, by[5].raw.price], ['lien-danh', 5_640_000_000, 9_400_000_000]); assert.deepEqual(by[5].contract.ownValue, 5_640_000_000);
  // Dòng 6: ô "Năm hoàn thành" chỉ ghi năm (số 2019) thì giữ là năm, không bịa ra ngày.
  assert.deepEqual([by[6].raw.doneDate, by[6].raw.year], ['', 2019]);
  assert.deepEqual(by[7].errors, ['Không đọc được ngày hoàn thành “31/02/2024” (ghi ngày/tháng/năm, hoặc chỉ ghi năm).']); assert.equal(by[7].contract, null); assert.equal(by[7].raw, null);
  assert.deepEqual(by[8].errors, ['Trùng với dòng 4 (cùng tên và số hợp đồng): chỉ lấy dòng trên.']);
  assert.deepEqual(by[9].errors, ['Không đọc được giá trị hợp đồng “ba tỷ”.']);
  assert.deepEqual(by[10].warnings, ['Không nhận ra vai trò “Đơn vị thi công”, đang coi là nhà thầu độc lập.', 'Chưa có năm hoàn thành: chưa biết hợp đồng còn trong thời hạn được tính hay không.', 'Không nhận ra cấp công trình “cấp 5” (ghi Đặc biệt, I, II, III hoặc IV).']);
  assert.deepEqual(got.contracts.map((one) => one.name), [HO.name, KE.name, 'Kiên cố hoá kênh N2 xã Tân Lập', 'Trụ sở Ủy ban nhân dân xã']);
});
test('người dùng chọn lại đơn vị thì cả cột đọc lại theo đơn vị đó; chọn sai thành số quá nhỏ thì từng dòng báo lỗi và chỉ cách sửa', () => {
  const million = read(TABLE, { unit: 1e6 }); assert.deepEqual(million.unit, { value: 1e6, guessed: false, chosen: true }); assert.equal(million.rows.find((row) => row.line === 4).raw.price, 18_650_000);
  const dong = read(TABLE, { unit: 1 }), first = dong.rows.find((row) => row.line === 4); assert.equal(first.state, 'error');
  assert.deepEqual(first.errors, ['Giá trị 19 đồng quá nhỏ để là một hợp đồng. Nếu cột ghi theo tỷ hoặc triệu đồng thì chọn lại đơn vị ở trên.']); assert.equal(dong.counts.usable, 0);
  assert.deepEqual(read(TABLE, { unit: 7 }).unit, { value: 1e9, guessed: true, chosen: false }, 'đơn vị lạ thì coi như chưa chọn');
  // Tiêu đề đã ghi đơn vị thì không đoán nữa; số đã đủ lớn thì là đồng.
  const told = read([['Tên hợp đồng', 'Giá trị hợp đồng (triệu đồng)'], ['Trạm bơm điện Phú Hội', 12000]]); assert.deepEqual(told.unit, { value: 1e6, guessed: false, chosen: false }); assert.equal(told.contracts[0].price, 12e9);
  const plain = read([['Tên hợp đồng', 'Giá trị hợp đồng'], ['Trạm bơm điện Phú Hội', 12_000_000_000], ['Kênh N2 xã Tân Lập', '7.200.000.000']]); assert.deepEqual(plain.unit, { value: 1, guessed: false, chosen: false }); assert.deepEqual(plain.contracts.map((one) => one.price), [12e9, 7.2e9]);
  const mid = read([['Tên hợp đồng', 'Giá trị'], ['Trạm bơm điện Phú Hội', 12000], ['Kênh N2 xã Tân Lập', 7200]]); assert.deepEqual(mid.unit, { value: 1e6, guessed: true, chosen: false }, 'số hàng nghìn, hàng vạn: đoán triệu đồng');
  // Ô nào tự ghi đơn vị thì theo ô, dù cột được hiểu theo đơn vị khác.
  const mixed = read([['Tên hợp đồng', 'Giá trị hợp đồng (tỷ đồng)'], ['Trạm bơm điện Phú Hội', '12 tỷ'], ['Kênh N2 xã Tân Lập', '7.200.000.000 đ'], ['Cống tiêu Đạ Mí', 3.5]]); assert.deepEqual(mixed.contracts.map((one) => one.price), [12e9, 7.2e9, 3.5e9]);
});
test('dòng không phải hợp đồng thì bỏ qua và có đếm: dòng ví dụ, dòng tổng, dòng trống; hợp đồng tên bắt đầu bằng "Tổng" mà có chủ đầu tư thì vẫn là hợp đồng', () => {
  const got = read([['Tên hợp đồng', 'Chủ đầu tư', 'Giá trị hợp đồng (đồng)', 'Năm'], [`${EXAMPLE_MARK} Hồ chứa nước mẫu`, BAN, 5e9, 2024], ['Ví dụ: Kè suối mẫu', '', 3e9, 2023], ['', '', '', ''], [], ['Tổng cộng', '', 8e9, ''], ['Cộng', '', 8e9, ''],
    ['Tổng kho vật tư nông nghiệp Bình An', BAN, 6e9, 2024], ['Trạm bơm điện Phú Hội', BAN, 12e9, 2025],
    // "Cống" bỏ dấu ra là "cong", trùng chữ "Cộng": hợp đồng làm cống không được biến mất như một dòng tổng.
    ['Cống tiêu Đạ Mí', '', 3.5e9, ''], ['Cống hộp qua đường ĐH 91', '', 2.1e9, ''], ['CỐNG LẤY NƯỚC HỒ CÂY DẦU', '', 7.9e9, ''], ['TONG CONG', '', 21.5e9, ''], ['Tổng số', '', 21.5e9, '']]);
  assert.deepEqual([got.counts.examples, got.counts.totals, got.counts.blanks, got.counts.usable], [2, 4, 2, 5]);
  assert.deepEqual(got.contracts.map((one) => one.name), ['Tổng kho vật tư nông nghiệp Bình An', 'Trạm bơm điện Phú Hội', 'Cống tiêu Đạ Mí', 'Cống hộp qua đường ĐH 91', 'CỐNG LẤY NƯỚC HỒ CÂY DẦU']);
  // Bảng không có cột chủ đầu tư, chỉ có năm: hợp đồng tên "Tổng kho…" có ghi năm thì vẫn là hợp đồng; dòng "Cộng" đặt ở cột STT cũng là dòng tổng.
  const lean = read([['STT', 'Tên hợp đồng', 'Giá trị hợp đồng (đồng)', 'Năm'], [1, 'Tổng kho vật tư nông nghiệp Bình An', 6e9, 2024], ['Cộng', '', 6e9, ''], ['Cống', '', '', '']]);
  assert.deepEqual([lean.counts.usable, lean.counts.totals, lean.counts.blanks], [1, 1, 1]);
});
test('cảnh báo đúng điều cần xem lại: liên danh chưa ghi phần mình, chưa có giá, ngày ở tương lai, ngày ký sau ngày hoàn thành, tên không nói rõ loại công trình', () => {
  const got = read([['Tên hợp đồng', 'Vai trò', 'Giá trị hợp đồng (đồng)', 'Phần công ty mình làm (đồng)', 'Ngày ký', 'Ngày hoàn thành', 'Loại công trình'],
    ['Kè chống sạt lở bờ suối Đạ Ròn', 'Thành viên liên danh', 9.4e9, '', '10/04/2022', '20/12/2022', 'Kè bờ'], ['Hồ chứa nước Đạ Quyn', '', '', '', '', '2024', 'Thủy lợi'], ['Trạm bơm điện Phú Hội', '', 12e9, '', '15/01/2026', '30/06/2027', 'Thủy lợi'],
    ['Kênh N2 xã Tân Lập', '', 7.2e9, '', '20/12/2024', '01/03/2024', 'Thủy lợi'], ['Gói thầu số 3: Thi công xây dựng', '', 5e9, '', '', '2024', ''], ['Gói thầu số 4: Thi công xây dựng', '', 5e9, '', '', '2024', 'Chưa rõ'], ['Kè suối Đạ Tẻh', 'Liên danh', 8e9, 9e9, '', '2023', ''], ['Đường nội đồng thôn 2', 'Thầu phụ', 4e9, 1.5e9, '', '2023', ''], ['Kè suối Đạ Nhar', 'Liên danh', 8e9, 8e9, '', '2023', '']]);
  const notes = got.rows.map((row) => [row.state, ...row.errors, ...row.warnings]);
  assert.deepEqual(notes[0], ['warn', 'Liên danh mà chưa ghi phần công ty mình làm: chưa tính hợp đồng này khi so cỡ gói.']);
  assert.deepEqual(notes[1], ['warn', 'Chưa có giá trị hợp đồng: hợp đồng này chưa dùng được để so cỡ gói.']);
  assert.deepEqual(notes[2], ['warn', 'Ngày hoàn thành ở tương lai: hợp đồng chưa xong thì hồ sơ mời thầu chưa tính.']);
  assert.deepEqual(notes[3], ['warn', 'Ngày ký sau ngày hoàn thành: xem lại hai ô ngày.']);
  assert.deepEqual(notes[4], ['warn', 'Tên không nói rõ loại công trình: chọn ở cột Loại công trình thì phần mềm mới biết đem so với gói nào.']);
  // Tên chung chung nhưng cột hạng mục chính nói rõ thì không còn gì phải nhắc.
  const told = read([['Tên hợp đồng', 'Hạng mục chính, quy mô', 'Giá trị hợp đồng (đồng)', 'Năm'], ['Gói thầu số 3: Thi công xây dựng', 'Kênh bê tông dài 3,2 km', 5e9, 2024], ['Gói thầu số 5: Thi công xây dựng', 'Phần xây lắp', 5e9, 2024]]);
  assert.deepEqual(told.rows.map((row) => row.state), ['ok', 'warn']);
  assert.deepEqual(notes[5], ['warn', 'Không nhận ra loại công trình “Chưa rõ”, đang đoán theo tên hợp đồng.', 'Tên không nói rõ loại công trình: chọn ở cột Loại công trình thì phần mềm mới biết đem so với gói nào.']);
  assert.deepEqual(notes[6], ['error', 'Phần công ty mình làm lớn hơn giá trị hợp đồng.']);
  assert.deepEqual([got.rows[7].state, got.rows[7].raw.role, got.rows[7].raw.ownValue], ['ok', 'thau-phu', 1.5e9]);
  assert.deepEqual([got.rows[8].state, ...got.rows[8].warnings, got.rows[8].raw.ownValue], ['warn', 'Liên danh mà phần công ty mình làm lại bằng cả giá trị hợp đồng: xem lại hai ô giá trị, hiện chưa tính hợp đồng này khi so cỡ gói.', 0]);
  assert.deepEqual([got.rows[0].raw.role, got.rows[0].raw.ownValue, got.rows[0].contract.role, 'ownValue' in got.rows[0].contract], ['lien-danh', 0, 'lien-danh', false]);
});
test('bảng chỉ có cột "Giá trị nhà thầu thực hiện" thì đó là cột giá trị; cột gộp "Loại, cấp công trình" tách được cả loại và cấp', () => {
  const only = read([['Tên gói thầu', 'Giá trị nhà thầu thực hiện (tỷ đồng)', 'Năm'], ['Trạm bơm điện Phú Hội', 12, 2025]]); assert.deepEqual(only.columns.map((column) => column.key), ['name', 'price', 'year']); assert.equal(only.contracts[0].price, 12e9); assert.equal('ownValue' in only.contracts[0], false);
  const both = read([['Tên công trình', 'Loại, cấp công trình', 'Giá trị hợp đồng (tỷ đồng)', 'Phần giá trị công ty thực hiện (triệu đồng)', 'Năm'], ['Hồ chứa nước Đạ Quyn', 'Công trình thủy lợi, cấp II', 45, 30000, 2025], ['Đường liên xã Hòa Ninh', 'Giao thông cấp III', 20, '', 2024]]);
  assert.deepEqual(both.contracts.map((one) => [one.workType, one.grade, one.price, one.ownValue]), [['thuy-loi', 'II', 45e9, 30e9], ['giao-thong', 'III', 20e9, 0]], 'cột phần mình làm có đơn vị riêng ở tiêu đề thì theo tiêu đề của nó');
  assert.deepEqual(both.contracts.map((one) => one.role), ['lien-danh', ''], 'có phần mình làm nhỏ hơn giá hợp đồng mà không ghi vai trò: hiểu là liên danh');
});
test('dán vài dòng không có tiêu đề: đoán cột theo nội dung và nói là đang đoán; không đoán nổi thì chỉ cách ghi', () => {
  const got = read([['Sửa chữa, nâng cấp hồ chứa nước Suối Đá', 18_650_000_000, 2024], ['Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', 9_400_000_000, 2022], ['Trạm bơm điện Phú Hội', '12 tỷ', 2025]]);
  assert.equal(got.ok, true); assert.equal(got.guessed, true); assert.equal(got.headerLine, 0); assert.deepEqual(got.columns.map((column) => column.key), ['name', 'price', 'year']);
  assert.deepEqual(got.contracts.map((one) => [one.name, one.price, one.year]), [[HO.name, 18_650_000_000, 2024], [KE.name, 9_400_000_000, 2022], ['Trạm bơm điện Phú Hội', 12e9, 2025]]);
  const none = read([['abc', 'def'], ['x', 'y']]); assert.equal(none.ok, false); assert.match(none.message, /^Không thấy dòng tiêu đề của bảng kê\. Cần một cột tên hợp đồng .* Bấm Tải tệp mẫu để xem cách ghi\.$/);
  assert.equal(readContractSheets([], { now: NOW }).ok, false); assert.equal(readContractSheets(null, { now: NOW }).ok, false); assert.equal(readContractSheets([{ name: 'A', rows: [], at: [] }], { now: NOW }).ok, false);
  // Bảng chỉ có một cột tên, không có cột nào khác: chưa đủ để là bảng kê.
  assert.equal(read([['Tên hợp đồng'], ['Trạm bơm điện Phú Hội']]).ok, false);
});
test('tệp nhiều trang tính: lấy trang nhận ra nhiều cột nhất, trang ẩn xét sau; trang "Năng lực chung" đọc ra ba con số, số vô lý thì bỏ', () => {
  const small = sheet([['Tên hợp đồng', 'Năm'], ['Kênh N2 xã Tân Lập', 2019]], { name: 'Tóm tắt' }), full = sheet([['Tên hợp đồng', 'Chủ đầu tư', 'Giá trị hợp đồng (đồng)', 'Năm'], ['Trạm bơm điện Phú Hội', BAN, 12e9, 2025]], { name: 'Chi tiết' });
  const hidden = sheet([['Tên hợp đồng', 'Chủ đầu tư', 'Số hợp đồng', 'Giá trị hợp đồng (đồng)', 'Năm'], ['Hợp đồng ở trang ẩn', BAN, '1', 5e9, 2020]], { name: 'Ẩn', hidden: true });
  const general = sheet([['Nội dung', 'Giá trị', 'Giải thích'], ['Mã số thuế', '5800000123', '10 chữ số'], ['Doanh thu bình quân 3 năm gần nhất (đồng)', 42_500_000_000, ''], ['Nguồn lực tài chính (tỷ đồng)', '6,8', ''], ['Ghi chú khác', 'x', '']], { name: GENERAL_SHEET });
  const got = readContractSheets([small, general, full], { now: NOW }); assert.equal(got.sheet, 'Chi tiết'); assert.deepEqual(got.general, { taxCode: '5800000123', avgRevenue: 42_500_000_000, liquidAssets: 6_800_000_000 });
  assert.equal(readContractSheets([small, hidden], { now: NOW }).sheet, 'Ẩn', 'trang ẩn nhận ra nhiều cột hơn thì vẫn được chọn'); assert.equal(readContractSheets([hidden, full], { now: NOW }).sheet, 'Ẩn');
  assert.equal(readContractSheets([full, { ...hidden, rows: full.rows, at: full.at }], { now: NOW }).sheet, 'Chi tiết', 'bằng nhau thì trang đang hiện được ưu tiên');
  const odd = sheet([['Mã số thuế', '12345'], ['MST', 'VN5800000123-001'], ['Doanh thu bình quân', 'chưa có'], ['Nguồn lực tài chính', 500]], { name: 'Khác' });
  assert.deepEqual(readContractSheets([full, odd], { now: NOW }).general, { taxCode: '5800000123' }, 'mã số thuế sai độ dài, tiền dưới một triệu, chữ không phải số đều bị bỏ');
  assert.deepEqual(GENERAL_LABEL, { taxCode: 'Mã số thuế', avgRevenue: 'Doanh thu bình quân', liquidAssets: 'Nguồn lực tài chính' });
  assert.equal(readContractSheets([{ ...full, more: true }], { now: NOW }).more, true, 'tệp dài hơn giới hạn đọc thì nói ra');
});

/* ------------------------------------------------------------------ lệnh ở phần nền --- */
function nen({ contracts = [], capability = {}, at = NOW } = {}) {
  let list = safeContracts(contracts); const files = []; let n = 0, saves = 0;
  const handlers = contractHandlers({ readContracts: async () => list, saveContracts: async (rows) => { saves++; list = rows; }, readCapability: async () => capability, download: async (filename, spec) => { files.push({ filename, spec }); }, withLock: async (fn) => fn(), newId: () => `moi-${++n}`, now: () => at });
  return { handlers, files, list: () => list, saves: () => saves };
}
test('lệnh nạp: thêm và cập nhật đúng số, trả lại danh sách mới; tệp không có dòng nào dùng được thì từ chối, kể cả khi chọn "thay cả danh sách"', async () => {
  const h = nen({ contracts: [{ ...HO, id: 'cu-1' }, { ...KE, id: 'cu-2' }] });
  const added = await h.handlers.IMPORT_CONTRACTS({ contracts: [{ name: HO.name, contractNo: HO.contractNo, price: 19e9 }, { name: 'Trạm bơm điện Phú Hội', price: 12e9, year: 2025 }], mode: 'them' });
  assert.deepEqual([added.ok, added.added, added.updated, added.same, added.removed, added.total], [true, 1, 1, 0, 0, 3]); assert.equal(added.pastContracts.length, 3); assert.equal(h.list().length, 3); assert.equal(added.pastContracts.find((one) => one.id === 'cu-1').updatedAt, new Date(NOW).toISOString());
  for (const payload of [{ contracts: [], mode: 'thay' }, { mode: 'thay' }, {}, undefined, { contracts: 'x' }]) { const out = await h.handlers.IMPORT_CONTRACTS(payload); assert.deepEqual(out, { ok: false, message: 'Không có hợp đồng nào nạp được từ tệp này, danh sách đang có giữ nguyên.' }); }
  const junk = await h.handlers.IMPORT_CONTRACTS({ contracts: [{ name: 'ab' }, null, 5], mode: 'thay' }); assert.deepEqual(junk, { ok: false, message: 'Không dòng nào trong tệp thành một hợp đồng hợp lệ, danh sách đang có giữ nguyên.' });
  assert.equal(h.list().length, 3, 'danh sách không bị xoá'); assert.equal(h.saves(), 1);
  const replaced = await h.handlers.IMPORT_CONTRACTS({ contracts: [{ name: 'Trạm bơm điện Phú Hội', price: 12e9, year: 2025 }], mode: 'thay' }); assert.deepEqual([replaced.ok, replaced.same, replaced.removed, replaced.total], [true, 1, 2, 1]);
  assert.equal((await h.handlers.IMPORT_CONTRACTS({ contracts: [{ name: 'Kênh N2 xã Tân Lập', price: 7.2e9 }], mode: 'xoá hết' })).total, 2, 'chế độ lạ thì là thêm');
});
test('lệnh xuất: chưa có hợp đồng thì tải tệp mẫu; có rồi thì tải danh sách kèm ba con số năng lực, tên tệp ghi ngày theo giờ Việt Nam', async () => {
  const empty = nen(); assert.deepEqual(await empty.handlers.EXPORT_CONTRACTS_XLSX({}), { ok: true, count: 0, template: true }); assert.equal(empty.files[0].filename, 'GiaoSuCuiBap/Mau-ke-khai-hop-dong-tuong-tu.xlsx'); assert.equal(empty.files[0].spec.sheets[0].rows.length, 2 + SPARE_ROWS);
  // 27/12/2026 lúc 23:30 giờ Việt Nam là 16:30 UTC: tên tệp phải ghi ngày 27, không phải 28; 00:30 giờ Việt Nam ngày 28 là 17:30 UTC ngày 27.
  for (const [utc, day] of [['2026-12-27T16:30:00Z', '2026-12-27'], ['2026-12-27T17:30:00Z', '2026-12-28']]) {
    const h = nen({ contracts: [{ ...HO, id: 'a' }], capability: { taxCode: '5800000123', avgRevenue: 42.5e9 }, at: Date.parse(utc) });
    assert.deepEqual(await h.handlers.EXPORT_CONTRACTS_XLSX({}), { ok: true, count: 1, template: false }); assert.equal(h.files[0].filename, `GiaoSuCuiBap/Hop-dong-tuong-tu-${day}.xlsx`);
    assert.equal(h.files[0].spec.sheets[0].rows[0].name, HO.name); assert.deepEqual(h.files[0].spec.sheets[1].rows.map((row) => row.value), ['5800000123', 42.5e9, '']);
    // Bấm "Tải tệp mẫu" khi đã có hợp đồng: vẫn là tệp mẫu, không lộ danh sách và số liệu công ty.
    assert.deepEqual(await h.handlers.EXPORT_CONTRACTS_XLSX({ template: true }), { ok: true, count: 0, template: true }); assert.equal(h.files[1].filename, 'GiaoSuCuiBap/Mau-ke-khai-hop-dong-tuong-tu.xlsx'); assert.ok(h.files[1].spec.sheets[1].rows.every((row) => row.value === ''));
  }
});

/* ------------------------------------------------------------------ tệp do thư viện ghi Excel khác ghi --- */
const fixture = (name) => new Uint8Array(fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const loadFile = (name) => { const book = readTableFile(fixture(name), name); assert.equal(book.ok, true, book.message); return { book, got: readContractSheets(book.sheets, { now: NOW }) }; };
const brief = (row) => [row.line, row.state, row.contract.name, row.contract.price, row.contract.ownValue || 0, row.contract.doneDate || row.contract.year || '', row.contract.role || '', row.contract.workType || '', row.contract.grade || '', row.contract.contractNo || ''];
test('bảng kê kiểu doanh nghiệp do xlsxwriter ghi (ghi giống Microsoft Excel): tiêu đề nằm dưới hai dòng gộp ô, chữ nhiều kiểu trong một ô, ô phần trăm, ô ngày, dòng tổng là công thức, trang ẩn, lọc tự động', () => {
  const { book, got } = loadFile('bang-ke-xlsxwriter.xlsx');
  assert.deepEqual(book.sheets.map((sheet) => [sheet.name, sheet.hidden, sheet.rows.length]), [['NĂNG LỰC KINH NGHIỆM', false, 9], ['Nháp', true, 2], ['Sheet3', false, 0]]);
  assert.deepEqual(book.sheets[0].at, [1, 2, 4, 5, 6, 7, 8, 9, 10], 'dòng 3 để trống: số dòng vẫn đúng như trên Excel'); assert.deepEqual(book.sheets[0].rows[0], ['CÔNG TY TNHH XÂY LẮP AN BÌNH']);
  assert.deepEqual([got.ok, got.sheet, got.headerLine, got.guessed, got.unit.value, got.unit.guessed, got.unused], [true, 'NĂNG LỰC KINH NGHIỆM', 4, false, 1, false, []], 'trang ẩn “Nháp” không được chọn; tiêu đề ở dòng 4');
  assert.deepEqual(got.columns.map((column) => [column.key, column.header]), [['name', 'Tên công trình / gói thầu'], ['contractNo', 'Số, ngày hợp đồng'], ['owner', 'Chủ đầu tư'], ['province', 'Địa điểm'], ['price', 'Giá trị hợp đồng (đồng)'], ['share', 'Tỷ lệ tham gia'],
    ['doneDate', 'Ngày hoàn thành'], ['role', 'Tư cách tham gia'], ['kind', 'Loại công trình'], ['grade', 'Cấp công trình'], ['works', 'Quy mô, hạng mục chính']], 'tiêu đề có xuống dòng trong ô vẫn nhận ra');
  assert.deepEqual([got.counts.usable, got.counts.error, got.counts.warn, got.counts.totals], [5, 0, 0, 1], 'dòng Tổng cộng (ô công thức) không thành hợp đồng');
  assert.deepEqual(got.rows.map(brief), [
    [5, 'ok', 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', 18_650_000_000, 0, '2024-06-30', '', 'thuy-loi', 'III', '12/2023/HĐ-XD ngày 15/03/2023'],
    [6, 'ok', 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', 9_400_000_000, 5_640_000_000, '2022-12-20', 'lien-danh', 'thuy-loi', 'IV', '07/2022/HĐTC'],
    [7, 'ok', 'Kiên cố hoá kênh N2 xã Tân Lập', 7_200_000_000, 0, 2019, '', 'thuy-loi', 'IV', '03/2019/HĐ'],
    [8, 'ok', 'Trạm bơm điện Phú Hội', 12_000_000_000, 0, '2025-09-15', '', 'thuy-loi', 'III', '21/2025/HĐXL'],
    [9, 'ok', 'Đường giao thông nông thôn thôn 4 xã Tân Lập', 4_100_000_000, 0, '2023-11-10', 'thau-phu', 'giao-thong', 'IV', '15/2023/HĐ']],
  'ô chữ nhiều kiểu (một nửa in đậm) đọc liền thành một tên; ô 60% thành phần mình làm 5,64 tỷ; ô ngày thành ngày; năm 2019 là năm');
  assert.equal(got.rows[0].contract.works, 'Đập đất cao 14 m, tràn xả lũ, khoan phụt chống thấm 850 m'); assert.equal(got.rows[0].contract.owner, BAN); assert.equal(got.rows[2].contract.province, 'Đắk Lắk');
});
test('bảng kê ghi theo tỷ đồng với lịch 1904 (xlsxwriter) và theo triệu đồng có dòng trống xen giữa (openpyxl): đơn vị lấy từ tiêu đề, ngày đọc đúng, dòng CỘNG không thành hợp đồng, “Cống…” không bị coi là dòng cộng', () => {
  const a = loadFile('bang-ke-xlsxwriter-ty-dong-1904.xlsx');
  assert.deepEqual([a.got.sheet, a.got.headerLine, a.got.unit.value, a.got.unit.guessed, a.got.counts.usable, a.got.counts.error, a.got.counts.totals], ['HĐ tương tự', 1, 1e9, false, 3, 0, 0]);
  assert.deepEqual(a.got.columns.map((column) => column.key), ['name', 'price', 'ownValue', 'doneDate', 'role', 'note']);
  assert.deepEqual(a.got.rows.map(brief), [
    [2, 'ok', 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', 18_650_000_000, 0, '2024-06-30', '', 'thuy-loi', '', ''],
    [3, 'ok', 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', 9_400_000_000, 5_640_000_000, '2022-12-20', 'lien-danh', 'ke-bo', '', ''],
    [4, 'ok', 'Trạm bơm điện Phú Hội', 12_000_000_000, 0, '2025-09-30', '', 'thuy-loi', '', '']],
  'ô ngày của sổ dùng lịch 1904 không lệch bốn năm; “20/12/2022” gõ thành chữ vẫn là ngày; “Tháng 9/2025” là cuối tháng 9; 18,65 và 5,64 nhân với một tỷ ra số đồng chẵn');
  assert.equal(a.got.rows[2].contract.note, 'đã quyết toán');
  const b = loadFile('bang-ke-openpyxl-trieu-dong.xlsx');
  assert.deepEqual(b.book.sheets.map((sheet) => [sheet.name, sheet.rows.length]), [['Hợp đồng tương tự', 6], ['Ghi chú', 1]]); assert.deepEqual(b.book.sheets[0].at, [1, 3, 4, 6, 7, 8]);
  assert.deepEqual([b.got.sheet, b.got.headerLine, b.got.unit.value, b.got.unit.guessed, b.got.counts.usable, b.got.counts.error, b.got.counts.totals], ['Hợp đồng tương tự', 3, 1e6, false, 3, 0, 1]);
  assert.deepEqual(b.got.rows.map(brief), [
    [4, 'ok', 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', 18_650_000_000, 0, 2024, '', 'thuy-loi', '', '12/2023/HĐ-XD'],
    [6, 'ok', 'Cống tiêu Đạ Mí', 3_500_000_000, 0, '2023-05-12', '', '', '', ''],
    [7, 'ok', 'Khoan phụt chống thấm đập Đạ Tô Tôn', 3_000_500_000, 0, 2023, '', 'thuy-loi', '', '05/2023/HĐ']],
  'dòng 5 để trống không làm lệch số dòng; 3000,5 triệu là 3,0005 tỷ; dòng “CỘNG” có công thức chưa tính không thành hợp đồng');
});
