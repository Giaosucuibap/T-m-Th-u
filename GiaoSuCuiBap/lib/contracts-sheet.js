/* ============================================================================
 *  BẢNG KÊ HỢP ĐỒNG TƯƠNG TỰ BẰNG EXCEL (4.34.0)
 *
 *  Người dùng (27/12/2026): "bây giờ mình phải kê khai thủ công vào như thế nào hay mình kê khai trên Excel rồi mình upload lên cho bạn được không".
 *
 *  Hai chiều:
 *    contractsBook()        danh sách đang có (hoặc vài dòng ví dụ) → sổ tính cho lib/xlsx.js ghi ra. Tệp mẫu và tệp xuất là một: điền hay sửa xong nạp lại được;
 *    readContractSheets()   các trang tính đã đọc (lib/xlsx-read.js) → từng hợp đồng, kèm lỗi và điều cần xem lại của từng dòng.
 *
 *  Không bắt người dùng theo đúng mẫu. Nhận cột theo TÊN CỘT (bảng kê năng lực sẵn có của một công ty thường đã có "Tên hợp đồng", "Giá trị", "Chủ đầu tư"…),
 *  dòng tiêu đề nằm ở đâu trong 40 dòng đầu cũng được, cột lạ thì bỏ qua và nói ra. Dán vài dòng không có tiêu đề thì đoán cột theo nội dung và nói là đang đoán.
 *
 *  Ba chỗ dễ đọc sai, đã chặn:
 *    · đơn vị tiền: cột ghi "tỷ đồng", "triệu đồng" thì nhân lên; tiêu đề không ghi đơn vị mà số nào cũng nhỏ thì ĐOÁN và báo là đang đoán, để màn hình hỏi lại;
 *    · số kiểu Việt Nam: 38.400.000.000 và 38,4 tỷ; dấu chấm ngăn hàng nghìn, dấu phẩy là thập phân. Kiểu Anh (38,400,000,000) cũng nhận khi không thể hiểu khác;
 *    · ngày kiểu Việt Nam: 05/03/2023 là ngày 5 tháng 3. Chỉ khi không thể là ngày/tháng (03/15/2023) mới đọc là tháng/ngày;
 *  và dòng không phải hợp đồng (dòng ví dụ của tệp mẫu, dòng "Tổng cộng", dòng trống) thì bỏ qua, có đếm.
 *
 *  Tệp thuần tính toán.
 * ========================================================================== */
import { normalizeContract, contractKey, ROLES, GRADES, roleLabel, isoDay, CONTRACTS_MAX } from './contracts.js';
import { similarWorkType } from './capability.js';
import { classesOf } from './needs-fit.js';
import { serialDate } from './xlsx-read.js';

const fold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
const flat = (value, max = 400) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const blank = (cell) => cell === '' || cell === null || cell === undefined;
const vn = (n) => Number(n).toLocaleString('vi-VN');

/* ------------------------------------------------------------------ các cột của tệp mẫu --- */
/** Nhãn loại công trình trên trang tính. Không nhãn nào có dấu phẩy: Excel lấy dấu phẩy ngăn các mục của danh sách thả xuống. */
export const KIND_ON_SHEET = Object.freeze({ 'thuy-loi': 'Thủy lợi', 'ke-bo': 'Kè bờ', 'giao-thong': 'Giao thông', 'cap-thoat': 'Cấp thoát nước', 'ha-tang': 'Hạ tầng kỹ thuật', 'dan-dung': 'Dân dụng', 'cong-nghiep': 'Công nghiệp' });
const GRADE_ON_SHEET = Object.freeze({ 'dac-biet': 'Đặc biệt', I: 'I', II: 'II', III: 'III', IV: 'IV' });
export const EXAMPLE_MARK = '(Ví dụ)';
/** Chữ ở ô Ngày hoàn thành của hợp đồng đang làm, khi xuất ra tệp; nạp lại thì đọc ra đúng là đang làm. */
export const ONGOING_ON_SHEET = 'Đang thi công';
export const SHEET_NAME = 'Hợp đồng tương tự', GENERAL_SHEET = 'Năng lực chung', GUIDE_SHEET = 'Hướng dẫn';
/** Số dòng trống kẻ sẵn trong tệp mẫu. */
export const SPARE_ROWS = 200;
export const SHEET_COLUMNS = Object.freeze([
  { key: 'name', header: 'Tên hợp đồng / công trình', type: 'text', width: 58, hint: 'Bắt buộc, ít nhất 4 ký tự. Ghi như trong hợp đồng.' },
  { key: 'contractNo', header: 'Số hợp đồng', type: 'text', width: 20, hint: 'Không bắt buộc.' },
  { key: 'owner', header: 'Chủ đầu tư', type: 'text', width: 38, hint: 'Không bắt buộc.' },
  { key: 'province', header: 'Tỉnh / thành phố', type: 'text', width: 18, hint: 'Nơi làm công trình. Phần mềm dùng để gợi ý tỉnh khi tự tìm gói.' },
  { key: 'kind', header: 'Loại công trình', type: 'text', width: 19, options: Object.values(KIND_ON_SHEET), hint: 'Chọn trong danh sách của ô. Để trống thì phần mềm đoán theo tên hợp đồng.' },
  { key: 'grade', header: 'Cấp công trình', type: 'text', width: 13, options: Object.values(GRADE_ON_SHEET), hint: 'Theo hợp đồng hoặc quyết định phê duyệt: Đặc biệt, I, II, III, IV. Chưa rõ thì để trống.' },
  { key: 'role', header: 'Vai trò', type: 'text', width: 22, options: ROLES.map((role) => role.label), hint: 'Để trống là nhà thầu độc lập.' },
  { key: 'price', header: 'Giá trị hợp đồng (đồng)', type: 'money', width: 24, hint: 'Ghi đủ số đồng, ví dụ 38400000000. Gõ “38,4 tỷ” cũng đọc được.' },
  { key: 'ownValue', header: 'Phần công ty mình làm (đồng)', type: 'money', width: 24, hint: 'Chỉ cần khi là thành viên liên danh: giá trị phần việc công ty mình đảm nhận. Làm cả hợp đồng thì để trống.' },
  { key: 'signedDate', header: 'Ngày ký', type: 'date', width: 14, hint: 'Ngày/tháng/năm, ví dụ 15/03/2023. Không bắt buộc.' },
  { key: 'doneDate', header: 'Ngày hoàn thành', type: 'date', typeKey: 'doneType', width: 16, hint: 'Ngày nghiệm thu hoàn thành. Chỉ nhớ năm thì ghi năm, ví dụ 2023. Hợp đồng chưa xong thì ghi “Đang thi công”. Hồ sơ mời thầu chỉ tính hợp đồng hoàn thành từ một mốc ngày trở đi.' },
  { key: 'works', header: 'Hạng mục chính, quy mô', type: 'text', width: 46, hint: 'Ví dụ: đập đất cao 14 m, tràn xả lũ, khoan phụt chống thấm 850 m. Giúp phần mềm nhận đúng loại việc để tìm gói.' },
  { key: 'note', header: 'Ghi chú', type: 'text', width: 30, hint: 'Không bắt buộc.' }
]);
const EXAMPLES = [
  { name: `${EXAMPLE_MARK} Sửa chữa, nâng cấp hồ chứa nước Suối Đá`, contractNo: '12/2023/HĐ-XD', owner: 'Ban Quản lý dự án đầu tư xây dựng khu vực Bình An', province: 'Lâm Đồng', kind: 'Thủy lợi', grade: 'III', role: 'Nhà thầu độc lập', price: 18_650_000_000, ownValue: '', signedDate: '2023-03-15', doneDate: '2024-06-30', works: 'Đập đất cao 14 m, tràn xả lũ, cống lấy nước, khoan phụt chống thấm 850 m', note: 'Dòng ví dụ: phần mềm bỏ qua khi nạp' },
  { name: `${EXAMPLE_MARK} Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3`, contractNo: '07/2022/HĐTC', owner: 'UBND xã Tân Lập', province: 'Lâm Đồng', kind: 'Kè bờ', grade: 'IV', role: 'Thành viên liên danh', price: 9_400_000_000, ownValue: 5_640_000_000, signedDate: '2022-04-10', doneDate: '2022-12-20', works: 'Kè đá hộc xây dài 620 m', note: 'Liên danh: công ty mình làm 60%' }
];
/* Trang "Năng lực chung": ba con số E-HSMT hay hỏi, đã có ô ở trang Năng lực công ty. */
const GENERAL_ROWS = [
  { key: 'taxCode', label: 'Mã số thuế', kind: 'text', help: '10 chữ số. Có mã số thuế thì phần mềm đọc thêm các gói công ty đã trúng trên e-GP.' },
  { key: 'avgRevenue', label: 'Doanh thu bình quân 3 năm gần nhất (đồng)', kind: 'money', help: 'Theo báo cáo tài chính. Để so với yêu cầu doanh thu trong hồ sơ mời thầu.' },
  { key: 'liquidAssets', label: 'Nguồn lực tài chính (đồng)', kind: 'money', help: 'Tiền mặt, tài sản thanh khoản và hạn mức tín dụng còn dùng được.' }
];
const sheetRow = (contract) => ({ name: contract.name, contractNo: contract.contractNo || '', owner: contract.owner || '', province: contract.province || '', kind: KIND_ON_SHEET[contract.workType] || '', grade: GRADE_ON_SHEET[contract.grade] || '',
  role: contract.role ? roleLabel(contract.role) : '', price: contract.price || '', ownValue: contract.ownValue || '', signedDate: contract.signedDate || '', doneDate: contract.ongoing ? ONGOING_ON_SHEET : contract.doneDate || contract.year || '', doneType: contract.ongoing ? 'text' : contract.doneDate ? 'date' : 'integer', works: contract.works || '', note: contract.note || '' });
/**
 * Sổ tính để ghi ra .xlsx: tệp mẫu (chưa có hợp đồng nào thì kèm hai dòng ví dụ) hoặc danh sách đang có.
 * @param {{contracts?:object[], capability?:object}} input
 */
export function contractsBook({ contracts = [], capability = {} } = {}) {
  const rows = contracts.length ? contracts.map(sheetRow) : EXAMPLES.map((row) => ({ ...row, doneType: 'date' }));
  return { info: false, sheets: [
    { sheetName: SHEET_NAME, typedBlanks: true, freezeColumns: 1, columns: SHEET_COLUMNS.map(({ hint, ...column }) => column), rows: [...rows, ...Array.from({ length: SPARE_ROWS }, () => ({ doneType: 'date' }))] },
    { sheetName: GENERAL_SHEET, freezeColumns: 0, columns: [{ header: 'Nội dung', key: 'label', width: 46, emphasis: 'bold' }, { header: 'Giá trị', key: 'value', typeKey: 'kind', width: 28 }, { header: 'Giải thích', key: 'help', type: 'note', width: 70 }],
      rows: GENERAL_ROWS.map((row) => ({ ...row, value: capability?.[row.key] || '' })) },
    { sheetName: GUIDE_SHEET, freezeColumns: 0, columns: [{ header: 'Mục', key: 'title', width: 34, emphasis: 'bold' }, { header: 'Cách ghi', key: 'text', type: 'note', width: 110 }], rows: [
      { title: 'Cách dùng', text: `Điền trang “${SHEET_NAME}”, mỗi hợp đồng một dòng. Lưu tệp. Trong phần mềm mở Năng lực công ty › Hợp đồng tương tự, bấm Nạp từ Excel rồi chọn tệp này.` },
      { title: 'Dòng ví dụ', text: `Dòng có chữ ${EXAMPLE_MARK} ở đầu tên là mẫu, phần mềm bỏ qua khi nạp. Xoá đi hay để nguyên đều được.` },
      { title: 'Bảng kê sẵn có', text: 'Công ty đã có bảng kê riêng thì nạp thẳng tệp đó cũng được, miễn có cột tên hợp đồng và thêm ít nhất một cột nữa (giá trị, năm…). Phần mềm nhận cột theo tên cột, không theo thứ tự.' },
      { title: 'Nạp lại nhiều lần', text: 'Nạp lại tệp đã sửa: hợp đồng trùng tên và số hợp đồng thì được cập nhật, không thành hai dòng. Muốn danh sách trong phần mềm đúng bằng tệp thì chọn Thay cả danh sách.' },
      { title: 'Tệp nằm ở đâu', text: 'Tệp chỉ được đọc ngay trên máy đang dùng. Phần mềm không gửi tệp hay nội dung tệp đi đâu.' },
      ...SHEET_COLUMNS.map((column) => ({ title: `Cột “${column.header}”`, text: column.hint })),
      { title: `Trang “${GENERAL_SHEET}”`, text: 'Không bắt buộc. Ghi vào cột Giá trị; khi nạp, phần mềm hỏi có cập nhật luôn trang Năng lực công ty không.' }
    ] }
  ] };
}

/* ------------------------------------------------------------------ đọc số tiền, ngày, lựa chọn --- */
/** "38.400.000.000", "38,4", "1.234,56", "38,400,000,000", "5 000 000 000" → số. Kiểu Việt trước: chấm ngăn hàng nghìn, phẩy là thập phân. Không đọc được thì NaN. */
export function numberVN(raw) {
  const s = String(raw ?? '').replace(/[\s\u00a0\u202f]/g, '');
  if (!/^\d[\d.,]*$/.test(s) || /[.,]$/.test(s)) return NaN;
  const dots = (s.match(/\./g) || []).length, commas = (s.match(/,/g) || []).length;
  if (dots && commas) { const decimal = s.lastIndexOf('.') > s.lastIndexOf(',') ? '.' : ',', thousand = decimal === '.' ? ',' : '.'; return s.split(decimal).length > 2 ? NaN : Number(s.split(thousand).join('').replace(decimal, '.')); }
  if (commas > 1) return Number(s.replace(/,/g, ''));
  if (dots > 1) return Number(s.replace(/\./g, ''));
  if (commas === 1) return Number(s.replace(',', '.'));
  return dots === 1 && /\.\d{3}$/.test(s) ? Number(s.replace('.', '')) : Number(s);
}
const SCALES = [[/([\d.,\s\u00a0]+)\s*(?:tỷ|tỉ|ty(?![\p{L}]))/iu, 1e9], [/([\d.,\s\u00a0]+)\s*(?:triệu|trieu|tr(?![\p{L}]))/iu, 1e6], [/([\d.,\s\u00a0]+)\s*(?:nghìn|nghin|ngàn|ngan)/iu, 1e3]];
/**
 * Một ô tiền → số đồng. `unit`: đơn vị của cột, dùng cho ô chỉ có số. Ô tự ghi đơn vị ("38,4 tỷ", "12 tỷ 500 triệu", "38.400.000.000 đ") thì theo ô.
 * @returns {{value:number}|{bad:true}} ô trống là {value: 0}
 */
export function moneyOf(cell, unit = 1) {
  if (blank(cell)) return { value: 0 };
  if (typeof cell === 'number') return cell > 0 && Number.isFinite(cell) ? { value: Math.round(cell * unit) } : { bad: true };
  let rest = String(cell).normalize('NFC'), total = 0, named = false;
  for (const [pattern, scale] of SCALES) { const m = rest.match(pattern); if (!m) continue; const n = numberVN(m[1]); if (!Number.isFinite(n)) return { bad: true }; total += n * scale; named = true; rest = rest.replace(m[0], ' '); }
  if (named) return total > 0 ? { value: Math.round(total) } : { bad: true };
  const m = rest.match(/\d[\d.,\s\u00a0]*/), n = m ? numberVN(m[0]) : NaN;
  if (!Number.isFinite(n) || n <= 0 || /[\p{L}]/u.test(rest.slice(0, m.index))) return { bad: true };
  return { value: Math.round(/(?:đ|đồng|dong|vn[dđ])\s*$/iu.test(rest.trim()) ? n : n * unit) };
}
/** Đơn vị ghi ở tiêu đề cột, thường trong ngoặc: "(tỷ đồng)", "(triệu đồng)", "(1.000 đồng)", "(đồng)". Không ghi thì 0. */
export function unitOfHeader(header) {
  const raw = String(header ?? ''), inside = fold(raw.match(/\(([^)]*)\)\s*$/)?.[1] ?? raw.replace(/công\s+ty|hợp\s+đồng/giu, ' '));   // "công ty", "hợp đồng" không phải đơn vị tiền
  return /\bty\b|\bti\b/.test(inside) ? 1e9 : /trieu|\btr\b/.test(inside) ? 1e6 : /nghin|ngan|1 ?000/.test(inside) ? 1e3 : /dong|vnd|\bd\b/.test(inside) ? 1 : 0;
}
const pad = (n) => String(n).padStart(2, '0');
const lastDay = (year, month) => new Date(Date.UTC(year, month, 0)).getUTCDate();
const dayOk = (year, month, day) => year >= 1990 && year <= 2100 && month >= 1 && month <= 12 && day >= 1 && day <= lastDay(year, month);
/**
 * Một ô ngày → {date: 'YYYY-MM-DD', year}; chỉ có năm thì {date: '', year}; ô trống {date: '', year: 0}; không hiểu thì {bad: true}.
 * Nhận: ngày Excel (đã thành 'YYYY-MM-DD'), 15/03/2023, 15-3-2023, 15.03.2023, 03/2023 (ngày cuối tháng), 2023, "ngày 15 tháng 3 năm 2023", số ngày của Excel.
 */
export function dayOf(cell) {
  if (blank(cell)) return { date: '', year: 0 };
  if (typeof cell === 'number') {
    if (Number.isInteger(cell) && cell >= 1990 && cell <= 2100) return { date: '', year: cell };
    const date = cell > 20_000 && cell < 80_000 ? serialDate(cell) : ''; return date ? { date, year: Number(date.slice(0, 4)) } : { bad: true };
  }
  const text = String(cell).normalize('NFC').trim().toLowerCase(), make = (year, month, day) => (dayOk(year, month, day) ? { date: `${year}-${pad(month)}-${pad(day)}`, year } : { bad: true });
  let m = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:$|[t\s])/); if (m) return make(+m[1], +m[2], +m[3]);
  m = text.match(/^(?:ngày\s*)?(\d{1,2})\s*[/.-]\s*(\d{1,2})\s*[/.-]\s*(\d{4})$/); if (m) return dayOk(+m[3], +m[2], +m[1]) ? make(+m[3], +m[2], +m[1]) : make(+m[3], +m[1], +m[2]);
  m = text.match(/ngày\s*(\d{1,2})\s*tháng\s*(\d{1,2})\s*năm\s*(\d{4})/); if (m) return make(+m[3], +m[2], +m[1]);
  m = text.match(/^(?:tháng\s*)?(\d{1,2})\s*(?:[/.-]|năm)\s*(\d{4})$/); if (m) return +m[1] >= 1 && +m[1] <= 12 ? make(+m[2], +m[1], lastDay(+m[2], +m[1])) : { bad: true };
  m = text.match(/^(?:năm\s*)?(\d{4})$/); if (m && +m[1] >= 1990 && +m[1] <= 2100) return { date: '', year: +m[1] };
  return { bad: true };
}
const DATE_BITS = /\b\d{1,2}\s*[/.-]\s*\d{1,2}\s*[/.-]\s*\d{4}\b|\b\d{4}-\d{1,2}-\d{1,2}\b|\b\d{1,2}\s*[/.-]\s*\d{4}\b|\b(?:19|20)\d{2}\b/g;
const ONGOING = /(?:đến|tới|[-–—>→~])\s*(?:nay|hiện\s*(?:nay|tại))|đang\s+(?:thi\s*công|thực\s*hiện|triển\s*khai|làm)|chưa\s+(?:xong|hoàn\s*thành|nghiệm\s*thu)/u;
/**
 * Một ô ngày hoàn thành mà người ghi lại ghi cả khoảng thời gian: "03/2022 - 11/2023", "2021-2022", "Từ 05/2024 đến 12/2024", "20/11/2023 (nghiệm thu)".
 * Đọc như dayOf() trước; không được thì lấy MỐC MUỘN NHẤT trong ô (`range`: ô có từ hai mốc). "2025 - nay", "đang thi công" → {ongoing: true}.
 * Không thấy mốc nào → {bad: true}.
 */
export function endOf(cell) {
  const one = dayOf(cell); if (!one.bad || typeof cell !== 'string') return one;
  const text = cell.normalize('NFC').toLowerCase(); if (ONGOING.test(text)) return { date: '', year: 0, ongoing: true };
  const found = (text.match(DATE_BITS) || []).map((bit) => dayOf(bit.replace(/\s+/g, ''))).filter((day) => !day.bad), stamp = (day) => day.date || `${day.year}-12-31`;
  return found.length ? { ...found.reduce((late, day) => (stamp(day) > stamp(late) ? day : late)), range: found.length > 1 } : { bad: true };
}
const KIND_RULES = [['ke-bo', /\bke\b|sat lo/], ['thuy-loi', /thuy loi|nong nghiep|nn ?ptnt|ho chua|\bdap\b|kenh|muong|de dieu|tuoi|tram bom/], ['ha-tang', /ha tang/], ['cap-thoat', /cap nuoc|thoat nuoc|cap thoat/], ['giao-thong', /giao thong|\bduong\b|\bcau\b/], ['dan-dung', /dan dung|nha|truong hoc|tru so/], ['cong-nghiep', /cong nghiep|\bdien\b|tram bien ap|duong day/]];
/** Chữ ở cột Loại công trình → mã loại. Không nhận ra thì ''. */
export function kindOf(cell) { const text = fold(cell); return text ? KIND_RULES.find(([, test]) => test.test(text))?.[0] || '' : ''; }
/** "cấp III", "III", "3", "Đặc biệt" → mã cấp. Không nhận ra thì ''. */
export function gradeOf(cell) {
  const text = fold(cell); if (!text) return ''; if (/dac biet/.test(text)) return 'dac-biet';
  const m = text.match(/(?:^|\s)(iv|iii|ii|i|[1-4])(?:\s|$)/); return m ? { i: 'I', ii: 'II', iii: 'III', iv: 'IV', 1: 'I', 2: 'II', 3: 'III', 4: 'IV' }[m[1]] : '';
}
/** Chữ ở cột Vai trò → 'chinh' · 'lien-danh' · 'thau-phu'; trống thì ''; không nhận ra thì '?'. */
export function roleOf(cell) { const text = fold(cell); return !text ? '' : /lien danh|\bld\b/.test(text) ? 'lien-danh' : /thau phu|\bphu\b/.test(text) ? 'thau-phu' : /doc lap|chinh|tong thau|quan ly/.test(text) ? 'chinh' : '?'; }
/** "60%", 60, 0,6 (ô định dạng phần trăm) → 60. Không đọc được thì NaN; trống thì 0. */
export function shareOf(cell) {
  if (blank(cell)) return 0; const n = typeof cell === 'number' ? cell : numberVN(String(cell).replace(/%/g, '').trim());
  return !Number.isFinite(n) || n <= 0 ? NaN : n <= 1 && !/%/.test(String(cell)) ? n * 100 : n <= 100 ? n : NaN;
}

/* ------------------------------------------------------------------ nhận cột --- */
/* Thứ tự có nghĩa: "Số hợp đồng" phải được nhận trước "…hợp đồng" của cột tên, "Phần công ty mình làm" trước "Giá trị", "Tính chất" trước "Tỉnh".
 * `period`: cột "Thời gian thực hiện" ghi cả khoảng ("03/2022 - 11/2023"); mốc cuối của khoảng là ngày hoàn thành. Cột chỉ ghi ngày bắt đầu ("Khởi công", "Từ ngày") thì không dùng. */
const HEAD_RULES = [
  ['stt', /^(stt|tt|so tt|so thu tu|no)$/],
  ['kindGrade', /loai.*cap cong trinh|loai va cap/],
  ['grade', /cap cong trinh|^cap$/],
  ['kind', /loai cong trinh|loai viec|loai hinh|linh vuc|nhom cong trinh|^loai$/],
  ['share', /ty le|phan tram|%/],
  ['ownValue', /(phan|gia tri).*(cong ty|nha thau|minh lam|dam nhan|thuc hien|lien danh)/],
  ['contractNo', /^so (hop dong|hd|ky hieu)|^so,? ?ngay hop dong/],
  ['signedDate', /ngay ky|ngay hop dong|ky ngay|thoi gian ky|nam ky/],
  ['doneDate', /hoan thanh|nghiem thu|ban giao|ket thuc|(?:^| )den(?: ngay| nam)?$/],
  ['year', /^nam( thuc hien| thi cong)?$/],
  ['period', { test: (name) => /thoi gian (?:thuc hien|thi cong|hop dong|xay dung)|thoi han (?:thuc hien|hop dong|thi cong)|^thoi gian$/.test(name) && !/khoi cong|bat dau|(?:^| )tu(?: ngay| nam)?$|^tu(?: ngay| nam)? /.test(name.replace(/dau tu$/, '')) }],
  ['price', /gia tri|gia hop dong|gia hd|tong gia|so tien|^gia$/],
  ['owner', /chu dau tu|ben moi thau|ben giao thau|ben a$|^cdt$/],
  ['role', /vai tro|tu cach/],
  ['works', /hang muc|quy mo|noi dung cong viec|mo ta|tinh chat|khoi luong/],
  ['note', /ghi chu/],
  ['name', /ten (hop dong|goi thau|cong trinh|du an)|noi dung hop dong|^ten$|^noi dung$|^(hop dong|cong trinh|goi thau|du an)$|ten va so hop dong/],
  ['province', /tinh|thanh pho|dia diem|dia ban|noi thuc hien/]
];
export const headerKey = (cell) => { const name = typeof cell === 'string' ? fold(cell) : ''; return name && name.length <= 80 ? HEAD_RULES.find(([, test]) => test.test(name))?.[0] || '' : ''; };
const RANK = new Map(HEAD_RULES.map(([key], i) => [key, i]));
/** Ô của dòng tiêu đề phụ: chữ ngắn, không mang số liệu. */
const labelLike = (cell) => typeof cell === 'string' && cell.trim().length <= 50 && !/\d{4}/.test(cell) && !Number.isFinite(numberVN(cell.trim()));
/**
 * Tên cột khi tiêu đề nằm trên hai dòng (bảng có ô gộp). Ghép ô trên với ô dưới theo cả hai thứ tự và thử riêng ô dưới, rồi lấy cách hiểu cụ thể nhất
 * (đứng trước trong HEAD_RULES): "Giá trị" + "Hợp đồng" là cột giá trị chứ không phải cột tên; "Nhà thầu thực hiện" + "Giá trị" là phần mình làm; "Hợp đồng" + "Số" là số hợp đồng.
 */
function pairKey(above, below) {
  const alone = headerKey(below); if (!above || alone === 'kind' || alone === 'grade') return alone;
  return [headerKey(`${above} ${below}`), headerKey(`${below} ${above}`), alone].filter(Boolean).sort((a, b) => RANK.get(a) - RANK.get(b))[0] || '';
}
/**
 * Dòng ngay dưới dòng tiêu đề là DÒNG TIÊU ĐỀ PHỤ khi: ô dưới cột tên và cột STT để trống, ô nào có chữ cũng ngắn và không mang số liệu,
 * và có ít nhất một ô nằm dưới ô trống của dòng trên (dấu vết của ô gộp: Excel chỉ giữ chữ ở ô đầu vùng gộp) hoặc ghi đơn vị tiền ("(tỷ đồng)").
 */
function subHeaderOf(main, next, keep) {
  if (!next || keep.some((col) => !blank(next[col]))) return null;
  const cells = next.map((cell, col) => ({ cell, col })).filter(({ cell }) => !blank(cell));
  return cells.length && cells.every(({ cell }) => labelLike(cell)) && cells.some(({ cell, col }) => blank(main[col]) || unitOfHeader(cell)) ? next : null;
}
/**
 * Dòng tiêu đề: dòng có cột tên và thêm ít nhất một cột nhận ra được; nhiều dòng như vậy thì lấy dòng nhận ra nhiều cột nhất.
 * Có dòng tiêu đề phụ ngay dưới thì ghép vào: `labels` là tên đầy đủ của từng cột ("Giá trị hợp đồng (tỷ đồng): Phần nhà thầu thực hiện"), `sub` báo là đã ghép.
 */
function headOf(sheet) {
  let best = null;
  for (let i = 0; i < Math.min(sheet.rows.length, 40); i++) {
    const main = sheet.rows[i], nameCol = main.findIndex((cell) => headerKey(cell) === 'name'); if (nameCol < 0) continue;
    const sttCol = main.findIndex((cell) => headerKey(cell) === 'stt'), sub = subHeaderOf(main, sheet.rows[i + 1], sttCol >= 0 ? [nameCol, sttCol] : [nameCol]), map = {}, labels = [];
    for (let col = 0, above = ''; col < Math.max(main.length, sub ? sub.length : 0); col++) {
      if (!blank(main[col])) above = typeof main[col] === 'string' ? flat(main[col], 80) : '';
      const below = sub && !blank(sub[col]) ? flat(sub[col], 60) : '', key = below ? pairKey(above, below) : headerKey(main[col]);
      labels[col] = below ? (above ? `${above}: ${below}` : below) : main[col];
      if (key && !(key in map)) map[key] = col;
    }
    const count = Object.keys(map).filter((key) => key !== 'stt').length;
    if ('name' in map && count >= 2 && (!best || count > best.count)) best = { index: i, map, count, labels, sub: Boolean(sub) };
  }
  if (best && !('price' in best.map) && 'ownValue' in best.map) { best.map.price = best.map.ownValue; delete best.map.ownValue; }   // chỉ có "Giá trị nhà thầu thực hiện": đó là cột giá trị
  return best;
}
/** Không có dòng tiêu đề (dán vài dòng chép từ Excel): cột chữ dài nhất là tên, cột số lớn là giá trị, cột toàn năm là năm. */
function guessColumns(sheet) {
  const rows = sheet.rows.slice(0, 30), width = Math.max(0, ...rows.map((row) => row.length)), stat = Array.from({ length: width }, (_, col) => {
    const cells = rows.map((row) => row[col]).filter((cell) => !blank(cell)), money = cells.map((cell) => moneyOf(cell, 1).value || 0), years = cells.filter((cell) => { const n = typeof cell === 'number' ? cell : Number(String(cell).trim()); return Number.isInteger(n) && n >= 1990 && n <= 2100; });
    return { col, filled: cells.length, letters: cells.reduce((sum, cell) => sum + (typeof cell === 'string' && /\p{L}{2}/u.test(cell) ? cell.length : 0), 0) / Math.max(1, cells.length), big: money.filter((n) => n >= 1e6).length, years: years.length };
  });
  const name = [...stat].sort((a, b) => b.letters - a.letters)[0]; if (!name || name.letters < 8) return null;
  const price = stat.filter((one) => one.col !== name.col && one.big && one.big >= one.filled / 2).sort((a, b) => b.big - a.big)[0], year = stat.find((one) => one.col !== name.col && one.col !== price?.col && one.years && one.years >= one.filled / 2);
  return price || year ? { index: -1, map: { name: name.col, ...(price ? { price: price.col } : {}), ...(year ? { year: year.col } : {}) }, count: 1 + Boolean(price) + Boolean(year), guessed: true } : null;
}

/* ------------------------------------------------------------------ đọc bảng kê --- */
const UNIT_LABEL = { 1: 'đồng', 1e3: 'nghìn đồng', 1e6: 'triệu đồng', 1e9: 'tỷ đồng' };
export const unitLabel = (unit) => UNIT_LABEL[unit] || 'đồng';
export const UNITS = Object.freeze([1e9, 1e6, 1e3, 1]);
/** Đơn vị của một cột tiền: theo tiêu đề; tiêu đề không ghi thì nhìn các ô chỉ có số. Số nào cũng dưới một triệu thì chắc chắn không phải đồng: đoán tỷ hay triệu. */
function unitOfColumn(header, cells) {
  const told = unitOfHeader(header); if (told) return { value: told, guessed: false };
  const plain = cells.map((cell) => (typeof cell === 'number' ? cell : /^[\d.,\s\u00a0]+$/.test(String(cell ?? '')) ? numberVN(cell) : NaN)).filter((n) => Number.isFinite(n) && n > 0), max = Math.max(0, ...plain);
  return plain.length && max < 1e6 ? { value: max <= 5000 ? 1e9 : 1e6, guessed: true } : { value: 1, guessed: false };
}
/** Dòng "Đơn vị tính: triệu đồng" (hoặc "ĐVT: đồng") ghi phía trên bảng: đơn vị của các cột tiền khi tiêu đề cột không ghi. */
const UNIT_LINE = /(?:đơn\s*vị\s*(?:tính|tiền(?:\s*tệ)?)|đvt)\s*[:：]?\s*([^:：]{1,30})$/iu;
function unitLine(rows) {
  for (const row of rows) for (const cell of row) {
    const m = typeof cell === 'string' ? cell.normalize('NFC').trim().replace(/[()]/g, ' ').trim().match(UNIT_LINE) : null, value = m ? unitOfHeader(m[1]) : 0;
    if (value) return { value, text: flat(cell, 60) };
  }
  return null;
}
/* Dòng đánh số cột ngay dưới tiêu đề: "(1) (2) (3)", "1 2 3", "A B C", "(6)=(4)x(5)". */
const NUMBERING = /^[(\[]?\s*(?:\d{1,2}|[a-zA-Z])\s*[)\]]?(?:\s*[=+x×*:/-]\s*[(\[]?\s*(?:\d{1,2}|[a-zA-Z])\s*[)\]]?)*$/;
export const isNumbering = (row) => { const cells = row.filter((cell) => !blank(cell)); return cells.length >= 2 && cells.every((cell) => (typeof cell === 'number' ? Number.isInteger(cell) && cell >= 1 && cell <= 60 : NUMBERING.test(String(cell).trim()))); };
/* Dòng mục chia nhóm trong bảng: "I | CÔNG TRÌNH THỦY LỢI", "A. Công trình đã hoàn thành". Số thứ tự La Mã hay chữ cái hoa giữa một bảng đánh số 1, 2, 3 là dấu của dòng mục. */
const ROMAN = /^(?:[IVXLC]{1,7}|[A-H])\.?$/, ROMAN_LEAD = /^(?:[IVXLC]{1,7}|[A-H])[.)]\s+\S/;
const arabic = (cell) => (typeof cell === 'number' ? Number.isInteger(cell) : /^\d{1,4}\.?$/.test(String(cell ?? '').trim()));
/* Dòng tổng. So ĐÚNG DẤU: "Cống tiêu Đạ Mí" là một hợp đồng, bỏ dấu ra thì trùng chữ "Cộng". Bảng gõ không dấu thì chỉ nhận "tong", "tong cong", "tong so". */
const TOTAL = /^(?:tổng cộng|tổng số|cộng tổng|tổng|cộng|tong cong|tong so|tong)(?![\p{L}\p{N}])/u;
export const isTotal = (cell) => TOTAL.test(String(cell ?? '').normalize('NFC').toLocaleLowerCase('vi-VN').replace(/\s+/g, ' ').trim());
/**
 * Đọc bảng kê hợp đồng từ các trang tính.
 * @param {{name:string, hidden?:boolean, rows:(string|number)[][], at:number[], more?:boolean}[]} sheets kết quả của lib/xlsx-read.js
 * @param {{unit?:number, now?:number}} options `unit`: người dùng đã chọn đơn vị cho cột giá trị (1, 1e3, 1e6, 1e9); 0 là để phần mềm tự xét
 * @returns {{ok:false, message:string, general:object|null} | {ok:true, sheet:string, headerLine:number, guessed:boolean, columns:{key:string, header:string}[], unused:string[], unit:{value:number, guessed:boolean, chosen:boolean},
 *   rows:{line:number, state:'ok'|'warn'|'error', name:string, contract:object|null, errors:string[], warnings:string[]}[], contracts:object[], counts:object, general:object|null, more:boolean}}
 *   `contracts`: các dòng nạp được, mỗi dòng chỉ mang những trường tệp có cột (xem mergeContracts ở lib/contracts.js).
 */
export function readContractSheets(sheets, { unit = 0, now = Date.now() } = {}) {
  const usable = (Array.isArray(sheets) ? sheets : []).filter((sheet) => sheet?.rows?.length), ordered = [...usable.filter((sheet) => !sheet.hidden), ...usable.filter((sheet) => sheet.hidden)];
  let pick = null;
  for (const sheet of ordered) { const head = headOf(sheet); if (head && (!pick || head.count > pick.head.count)) pick = { sheet, head }; }
  if (!pick) for (const sheet of ordered) { const head = guessColumns(sheet); if (head) { pick = { sheet, head }; break; } }
  const general = generalOf(usable.filter((sheet) => sheet !== pick?.sheet));
  if (!pick) return { ok: false, general, message: usable.length ? 'Không thấy dòng tiêu đề của bảng kê. Cần một cột tên hợp đồng (ví dụ “Tên hợp đồng”, “Tên công trình”, “Tên gói thầu”) và ít nhất một cột nữa như “Giá trị hợp đồng”, “Năm”, “Chủ đầu tư”. Bấm Tải tệp mẫu để xem cách ghi.' : 'Tệp không có dòng nào.' };
  const { sheet, head } = pick, { map } = head, first = head.index + 1 + (head.sub ? 1 : 0), header = head.index >= 0 ? head.labels : [], body = sheet.rows.slice(first), lines = sheet.at.slice(first), cellOf = (row, key) => (key in map ? row[map[key]] : undefined);
  const said = !unitOfHeader(header[map.price]) && head.index > 0 ? unitLine(sheet.rows.slice(0, head.index)) : null;
  const priceUnit = unit && UNITS.includes(unit) ? { value: unit, guessed: false, chosen: true } : said ? { value: said.value, guessed: false, chosen: false, line: said.text } : { ...unitOfColumn(header[map.price], body.map((row) => cellOf(row, 'price'))), chosen: false };
  const ownUnit = 'ownValue' in map ? unitOfHeader(header[map.ownValue]) || priceUnit.value : priceUnit.value;
  const has = (key) => key in map, today = new Date(now).toISOString().slice(0, 10), seen = new Map(), rows = [], counts = { ok: 0, warn: 0, error: 0, examples: 0, totals: 0, blanks: 0, duplicates: 0, headings: 0, numbering: 0 };
  const headName = head.index >= 0 ? fold(sheet.rows[head.index][map.name]) : '', numbered = has('stt') && body.some((row) => arabic(cellOf(row, 'stt'))), filled = Object.keys(map).filter((key) => key !== 'stt' && key !== 'name');
  // Tên mở đầu "I. ", "A. " chỉ là dấu của dòng mục khi trong bảng còn những dòng có tên không mở đầu kiểu đó. Bảng mà dòng nào cũng đánh số La Mã ngay trong tên thì đó là cách đánh số.
  const leadMixed = body.some((row) => { const one = flat(cellOf(row, 'name'), 240); return one && !ROMAN_LEAD.test(one) && !isTotal(one) && !isNumbering(row); });
  let ranges = '';
  for (const [i, row] of body.entries()) {
    const line = lines[i] ?? i + 1, name = flat(cellOf(row, 'name'), 240);
    if (isNumbering(row) || (headName && fold(name) === headName)) { counts.numbering++; continue; }   // dòng đánh số cột; dòng tiêu đề lặp lại ở đầu trang sau
    if (!name) { if (isTotal(row.find((cell) => !blank(cell)))) counts.totals++; else counts.blanks++; continue; }
    if (fold(name).startsWith(fold(EXAMPLE_MARK)) || /^vi du\b/.test(fold(name))) { counts.examples++; continue; }
    if (isTotal(name) && !['owner', 'contractNo', 'doneDate', 'signedDate', 'year', 'period'].some((key) => !blank(cellOf(row, key)))) { counts.totals++; continue; }
    // Dòng mục: số thứ tự La Mã giữa bảng đánh số 1, 2, 3; tên mở đầu "I. ", "A. "; hoặc chỉ có mỗi ô tên, viết hoa cả. Không phải hợp đồng, kể cả khi dòng có số cộng của nhóm.
    if ((numbered && ROMAN.test(String(cellOf(row, 'stt') ?? '').trim())) || (leadMixed && ROMAN_LEAD.test(name)) || (/\p{Lu}/u.test(name) && !/\p{Ll}/u.test(name) && !filled.some((key) => !blank(cellOf(row, key))))) { counts.headings++; continue; }
    const errors = [], warnings = [], raw = { name };
    if (name.length < 4) errors.push('Tên hợp đồng quá ngắn (cần ít nhất 4 ký tự).');
    // tiền
    const price = has('price') ? moneyOf(cellOf(row, 'price'), priceUnit.value) : { value: 0 };
    if (price.bad) errors.push(`Không đọc được giá trị hợp đồng “${flat(cellOf(row, 'price'), 40)}”.`);
    else if (price.value && price.value < 1e6) errors.push(`Giá trị ${vn(price.value)} đồng quá nhỏ để là một hợp đồng. Nếu cột ghi theo tỷ hoặc triệu đồng thì chọn lại đơn vị ở trên.`);
    else if (price.value > 1e14) errors.push('Giá trị hợp đồng quá lớn (trên 100.000 tỷ). Xem lại đơn vị của cột.');
    else if (has('price')) { raw.price = price.value; if (!price.value) warnings.push('Chưa có giá trị hợp đồng: hợp đồng này chưa dùng được để so cỡ gói.'); }
    // vai trò, phần mình làm
    const role = has('role') ? roleOf(cellOf(row, 'role')) : '', own = has('ownValue') ? moneyOf(cellOf(row, 'ownValue'), ownUnit) : { value: 0 }, share = has('share') ? shareOf(cellOf(row, 'share')) : 0;
    if (role === '?') warnings.push(`Không nhận ra vai trò “${flat(cellOf(row, 'role'), 40)}”, đang coi là nhà thầu độc lập.`);
    if (own.bad) errors.push(`Không đọc được phần công ty mình làm “${flat(cellOf(row, 'ownValue'), 40)}”.`);
    if (Number.isNaN(share)) errors.push(`Không đọc được tỷ lệ tham gia “${flat(cellOf(row, 'share'), 20)}” (ghi từ 1 tới 100).`);
    const part = own.value || (share > 0 && share < 100 && price.value ? Math.round((price.value * share) / 100) : 0), joint = role === 'lien-danh' || (!['thau-phu'].includes(role) && part > 0 && part < (price.value || Infinity) && role !== 'chinh');
    if (part && price.value && part > price.value) errors.push('Phần công ty mình làm lớn hơn giá trị hợp đồng.');
    if (has('role') || has('ownValue') || has('share')) { raw.role = role === 'thau-phu' ? 'thau-phu' : joint ? 'lien-danh' : ''; raw.ownValue = part && part < (price.value || Infinity) ? part : 0; }
    if (raw.role === 'lien-danh' && !raw.ownValue && !part) warnings.push('Liên danh mà chưa ghi phần công ty mình làm: chưa tính hợp đồng này khi so cỡ gói.');
    if (raw.role === 'lien-danh' && part && part === price.value) warnings.push('Liên danh mà phần công ty mình làm lại bằng cả giá trị hợp đồng: xem lại hai ô giá trị, hiện chưa tính hợp đồng này khi so cỡ gói.');
    // ngày, năm
    // Ô ngày hoàn thành hay ô năm mà ghi cả khoảng thời gian thì lấy mốc cuối. Cột "Thời gian thực hiện" (period) chỉ là đường lùi: ô ghi "12 tháng" không phải lỗi, chỉ là không có ngày.
    const NONE = { date: '', year: 0 }, signed = has('signedDate') ? dayOf(cellOf(row, 'signedDate')) : NONE, done = has('doneDate') ? endOf(cellOf(row, 'doneDate')) : NONE, typed = has('year') ? endOf(cellOf(row, 'year')) : NONE;
    const span = has('period') && !done.date && !done.year ? ((got) => (got.bad ? NONE : got))(endOf(cellOf(row, 'period'))) : NONE, going = [done, typed, span].find((one) => one.ongoing);
    if (signed.bad) errors.push(`Không đọc được ngày ký “${flat(cellOf(row, 'signedDate'), 30)}” (ghi ngày/tháng/năm, ví dụ 15/03/2023).`);
    // Ô có chữ số mà không ra ngày (31/02/2024) là ngày ghi sai: dòng lỗi. Ô chỉ có chữ ("Đã hoàn thành", "x") thì không phải ngày ghi sai: coi như chưa ghi ngày, và nói ra.
    const wordy = (key) => !/\d/.test(String(cellOf(row, key) ?? '')), loose = [done.bad && wordy('doneDate') ? 'doneDate' : '', typed.bad && wordy('year') ? 'year' : ''].filter(Boolean);
    if (done.bad && !loose.includes('doneDate')) errors.push(`Không đọc được ngày hoàn thành “${flat(cellOf(row, 'doneDate'), 30)}” (ghi ngày/tháng/năm, hoặc chỉ ghi năm).`);
    if (typed.bad && !loose.includes('year')) errors.push(`Không đọc được năm “${flat(cellOf(row, 'year'), 20)}”.`);
    for (const [one, key] of [[done, 'doneDate'], [typed, 'year'], [span, 'period']]) if (one.range && !ranges) ranges = flat(cellOf(row, key), 40);
    if (has('signedDate')) raw.signedDate = signed.date || '';
    if (has('doneDate') || has('period')) raw.doneDate = done.date || span.date || '';
    const year = done.year || typed.year || span.year || signed.year || 0;
    if (has('doneDate') || has('year') || has('signedDate') || has('period')) raw.year = year;
    if (has('doneDate') || has('year') || has('period')) raw.ongoing = Boolean(going);   // tệp có cột thời gian thì tệp nói hợp đồng đang làm hay đã xong
    if (going && !errors.length) warnings.push(`Ô thời gian ghi “${flat(cellOf(row, going === done ? 'doneDate' : going === typed ? 'year' : 'period'), 40)}”: hợp đồng đang làm. Hồ sơ thường chỉ tính hợp đồng đã xong, nên chưa lấy hợp đồng này để báo gói vừa sức.`);
    else if (!year && !errors.length) warnings.push(loose.length ? `Ô thời gian ghi “${flat(cellOf(row, loose[0]), 30)}”, không phải ngày tháng: chưa biết hợp đồng còn trong thời hạn được tính hay không.` : 'Chưa có năm hoàn thành: chưa biết hợp đồng còn trong thời hạn được tính hay không.');
    if (raw.doneDate && raw.doneDate > today) warnings.push('Ngày hoàn thành ở tương lai: hợp đồng chưa xong. Hồ sơ thường chỉ tính hợp đồng đã xong, nên tới ngày đó mới lấy hợp đồng này để báo gói vừa sức.');
    if (signed.date && raw.doneDate && signed.date > raw.doneDate) warnings.push('Ngày ký sau ngày hoàn thành: xem lại hai ô ngày.');
    // loại, cấp
    const both = has('kindGrade') ? cellOf(row, 'kindGrade') : '', kindCell = has('kind') ? cellOf(row, 'kind') : both, gradeCell = has('grade') ? cellOf(row, 'grade') : /c[ấa]p/iu.test(String(both)) ? String(both).slice(String(both).search(/c[ấa]p/iu)) : '';
    if (has('kind') || has('kindGrade')) { raw.workType = kindOf(kindCell); if (!blank(kindCell) && !raw.workType && has('kind')) warnings.push(`Không nhận ra loại công trình “${flat(kindCell, 40)}”, đang đoán theo tên hợp đồng.`); }
    if (has('grade') || has('kindGrade')) { raw.grade = gradeOf(gradeCell); if (!blank(gradeCell) && !raw.grade) warnings.push(`Không nhận ra cấp công trình “${flat(gradeCell, 30)}” (ghi Đặc biệt, I, II, III hoặc IV).`); }
    // Hợp đồng được đem so với gói theo nhóm công trình (lib/needs-fit.js): cột Loại, tên, hoặc hạng mục chính, một trong ba nói ra được là đủ.
    if (!(raw.workType || similarWorkType(name) || classesOf(name, has('works') ? flat(cellOf(row, 'works'), 400) : '').length) && !errors.length) warnings.push('Tên không nói rõ loại công trình: chọn ở cột Loại công trình thì phần mềm mới biết đem so với gói nào.');
    for (const [key, max] of [['contractNo', 80], ['owner', 200], ['works', 400], ['note', 400]]) if (has(key)) raw[key] = flat(cellOf(row, key), max);
    if (has('province')) raw.province = flat(cellOf(row, 'province'), 90).replace(/^(?:tỉnh|thành phố|tp\.?)\s+/iu, '').slice(0, 80);
    const contract = errors.length ? null : normalizeContract(raw), key = contract ? contractKey(contract) : '';
    if (!errors.length && !contract) errors.push('Dòng này không thành một hợp đồng hợp lệ.');
    if (key && seen.has(key)) { counts.duplicates++; errors.push(`Trùng với dòng ${seen.get(key)} (cùng tên${contract.contractNo ? ' và số hợp đồng' : ' và năm'}): chỉ lấy dòng trên.`); }
    else if (key) seen.set(key, line);
    const state = errors.length ? 'error' : warnings.length ? 'warn' : 'ok'; counts[state]++;
    rows.push({ line, state, name, contract: errors.length ? null : contract, raw: errors.length ? null : raw, errors, warnings });
  }
  const good = rows.filter((row) => row.raw), notes = [];
  if (head.sub) notes.push(`Tiêu đề của bảng nằm trên hai dòng (dòng ${sheet.at[head.index]} và ${sheet.at[head.index + 1]}): phần mềm ghép ô trên với ô dưới để nhận cột.`);
  if (ranges) notes.push(`Có ô ghi cả một khoảng thời gian (ví dụ “${ranges}”): phần mềm lấy mốc cuối làm ngày hoàn thành.`);
  return { ok: true, sheet: sheet.name, headerLine: head.index >= 0 ? sheet.at[head.index] : 0, guessed: Boolean(head.guessed), notes, columns: Object.entries(map).filter(([key]) => key !== 'stt').sort((a, b) => a[1] - b[1]).map(([key, col]) => ({ key, header: flat(header[col], 80) })),
    unused: header.map((cell, col) => (typeof cell === 'string' && cell.trim() && !Object.values(map).includes(col) ? flat(cell, 60) : '')).filter(Boolean), unit: priceUnit, rows, contracts: good.slice(0, CONTRACTS_MAX).map((row) => row.raw),
    counts: { ...counts, usable: good.length, over: Math.max(0, good.length - CONTRACTS_MAX) }, general, more: Boolean(sheet.more) };
}

/* ------------------------------------------------------------------ trang "Năng lực chung" --- */
const GENERAL_RULES = [['taxCode', /ma so thue|^mst$/], ['avgRevenue', /doanh thu/], ['liquidAssets', /nguon luc tai chinh|thanh khoan|han muc tin dung/]];
/** Ba con số của trang Năng lực công ty, nếu tệp có ghi: nhãn ở cột đầu, giá trị ở ô có dữ liệu kế đó. */
function generalOf(sheets) {
  const out = {};
  for (const sheet of sheets) for (const row of sheet.rows.slice(0, 80)) {
    const label = typeof row[0] === 'string' ? fold(row[0]) : ''; if (!label || label.length > 120) continue;
    const hit = GENERAL_RULES.find(([, test]) => test.test(label)); if (!hit || hit[0] in out) continue;
    const value = row.slice(1).find((cell) => !blank(cell) && !(typeof cell === 'string' && cell.length > 60)); if (value === undefined) continue;
    if (hit[0] === 'taxCode') { const digits = String(value).replace(/^vn/i, '').replace(/\D/g, ''); if (digits.length === 10 || digits.length === 13) out.taxCode = digits.slice(0, 10); continue; }
    const money = moneyOf(value, unitOfHeader(row[0]) || 1); if (!money.bad && money.value >= 1e6 && money.value <= 1e15) out[hit[0]] = money.value;
  }
  return Object.keys(out).length ? out : null;
}
export const GENERAL_LABEL = Object.freeze({ taxCode: 'Mã số thuế', avgRevenue: 'Doanh thu bình quân', liquidAssets: 'Nguồn lực tài chính' });
export { GRADES };
