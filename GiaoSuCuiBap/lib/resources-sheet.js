/* ============================================================================
 *  BẢNG KÊ NHÂN SỰ CHỦ CHỐT VÀ THIẾT BỊ THI CÔNG BẰNG EXCEL (4.35.0)
 *
 *  Nối tiếp bảng kê hợp đồng tương tự của bản 4.34.0 (lib/contracts-sheet.js): cùng một tệp Excel, thêm hai trang "Nhân sự chủ chốt" và "Thiết bị thi công".
 *
 *    capabilityBook()       tệp mẫu hoặc tệp xuất: trang hợp đồng, hai trang mới, trang năng lực chung, trang hướng dẫn;
 *    readResourceSheets()   các trang tính đã đọc (lib/xlsx-read.js) → từng người, từng máy, kèm lỗi và điều cần xem lại của từng dòng;
 *    readCapabilityFile()   đọc cả tệp một lượt: hai bảng trên và bảng kê hợp đồng. Trang nào đã nhận là bảng nhân sự hay thiết bị thì không đem đọc thành
 *                           bảng kê hợp đồng nữa (bảng kê hợp đồng có đường lùi "đoán cột theo nội dung", gặp danh sách xe máy có cột năm sản xuất là đoán nhầm).
 *
 *  Cũng như bảng kê hợp đồng: không bắt theo đúng mẫu. Danh sách nhân sự, danh sách xe máy sẵn có của công ty thường đã có "Họ và tên", "Chức danh",
 *  "Tên thiết bị", "Số lượng", "Hạn kiểm định"… nên phần mềm nhận cột theo TÊN CỘT, dòng tiêu đề nằm đâu trong 40 dòng đầu cũng được, cột lạ thì bỏ qua và nói ra.
 *
 *  Tệp thuần tính toán.
 * ========================================================================== */
import { dayOf, numberVN, isNumbering, isTotal, contractsBook, readContractSheets, EXAMPLE_MARK, SHEET_NAME, GUIDE_SHEET, SPARE_ROWS } from './contracts-sheet.js';
import { normalizePerson, normalizeMachine, personKey, machineKey, safePeople, safeMachines, jobsOf, gearOf, measuresOf, degreeOf, degreeLabel, certGradeOf, ownOf, ownLabel, DEGREES, OWNERSHIP, CERT_GRADES, SIZED_GEARS, PEOPLE_MAX, MACHINES_MAX, todayVN } from './resources.js';

const fold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
const flat = (value, max = 240) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const blank = (cell) => cell === '' || cell === null || cell === undefined;
const dmy = (iso) => iso.split('-').reverse().join('/');

/* ------------------------------------------------------------------ các cột của tệp mẫu --- */
export const PEOPLE_SHEET = 'Nhân sự chủ chốt', MACHINES_SHEET = 'Thiết bị thi công';
export const PEOPLE_COLUMNS = Object.freeze([
  { key: 'name', header: 'Họ và tên', type: 'text', width: 26, hint: 'Không bắt buộc. Có ghi thì phần mềm nêu tên người được xếp vào từng vị trí.' },
  { key: 'job', header: 'Chức danh, vị trí đảm nhận', type: 'text', width: 36, hint: 'Bắt buộc. Ghi như khi kê trong hồ sơ dự thầu: Chỉ huy trưởng, Cán bộ kỹ thuật thi công, Cán bộ an toàn lao động, Trắc đạc, Vật tư… Một người đứng được hai vị trí thì ghi cả hai, cách nhau bằng dấu chấm phẩy.' },
  { key: 'degree', header: 'Trình độ', type: 'text', width: 14, options: [...DEGREES].reverse().map((one) => one.label), hint: 'Chọn trong danh sách của ô.' },
  { key: 'major', header: 'Chuyên ngành', type: 'text', width: 26, hint: 'Ví dụ: Kỹ thuật công trình thủy, Xây dựng dân dụng. Phần mềm chỉ ghi lại để anh đối chiếu, không tự so chuyên ngành.' },
  { key: 'cert', header: 'Chứng chỉ hành nghề', type: 'text', width: 44, hint: 'Loại, lĩnh vực và hạng. Ví dụ: Giám sát thi công công trình NN&PTNT hạng II.' },
  { key: 'certGrade', header: 'Hạng chứng chỉ', type: 'text', width: 12, options: CERT_GRADES, hint: 'I, II hoặc III. Để trống thì phần mềm lấy hạng ghi trong ô Chứng chỉ hành nghề.' },
  { key: 'certExpiry', header: 'Ngày hết hạn chứng chỉ', type: 'date', width: 18, hint: 'Ngày/tháng/năm. Chứng chỉ hết hạn thì người đó không được tính cho vị trí đòi chứng chỉ; còn dưới 60 ngày thì phần mềm nhắc.' },
  { key: 'years', header: 'Số năm kinh nghiệm', type: 'integer', width: 14, hint: 'Số năm làm đúng nghề. Hồ sơ đòi "tối thiểu 5 năm" thì phần mềm so với ô này.' },
  { key: 'safetyExpiry', header: 'Hạn chứng nhận an toàn lao động', type: 'date', width: 20, hint: 'Không bắt buộc. Có ghi thì phần mềm nhắc khi sắp hết hạn.' },
  { key: 'busyAt', header: 'Đang ở công trình', type: 'text', width: 30, hint: 'Không bắt buộc. Phần mềm ghi kèm để anh biết người này đang bận ở đâu.' },
  { key: 'note', header: 'Ghi chú', type: 'text', width: 30, hint: 'Không bắt buộc.' }
]);
export const MACHINE_COLUMNS = Object.freeze([
  { key: 'kind', header: 'Loại thiết bị', type: 'text', width: 34, hint: 'Bắt buộc. Ví dụ: Máy đào bánh xích, Ô tô tự đổ, Lu rung, Máy trộn bê tông, Máy khoan phụt.' },
  { key: 'spec', header: 'Thông số chính', type: 'text', width: 26, hint: 'Con số hồ sơ mời thầu hay đòi: dung tích gầu (0,8 m3), tải trọng (10 tấn), thùng trộn (250 lít), công suất (110 CV). Không ghi thì phần mềm chỉ so được theo tên máy.' },
  { key: 'count', header: 'Số lượng', type: 'integer', width: 10, hint: 'Để trống là 1.' },
  { key: 'own', header: 'Sở hữu hay thuê', type: 'text', width: 16, options: OWNERSHIP.map((one) => one.label), hint: 'Máy thuê vẫn được tính; phần mềm nhắc kèm hợp đồng thuê.' },
  { key: 'plate', header: 'Biển số, số máy', type: 'text', width: 18, hint: 'Không bắt buộc. Hai máy cùng loại, cùng thông số thì ghi biển số để phần mềm không gộp làm một.' },
  { key: 'checkExpiry', header: 'Hạn kiểm định', type: 'date', width: 16, hint: 'Ngày/tháng/năm. Hết hạn kiểm định thì máy không được tính; còn dưới 60 ngày thì phần mềm nhắc.' },
  { key: 'busyAt', header: 'Đang ở công trình', type: 'text', width: 30, hint: 'Không bắt buộc.' },
  { key: 'note', header: 'Ghi chú', type: 'text', width: 30, hint: 'Không bắt buộc.' }
]);
const PEOPLE_EXAMPLES = [
  { name: `${EXAMPLE_MARK} Nguyễn Văn A`, job: 'Chỉ huy trưởng', degree: 'Đại học', major: 'Kỹ thuật công trình thủy', cert: 'Giám sát thi công công trình NN&PTNT hạng II', certGrade: 'II', certExpiry: '2028-06-30', years: 12, safetyExpiry: '2027-03-15', busyAt: '', note: '' },
  { name: `${EXAMPLE_MARK} Trần Thị B`, job: 'Cán bộ an toàn lao động', degree: 'Cao đẳng', major: 'Xây dựng', cert: '', certGrade: '', certExpiry: '', years: 6, safetyExpiry: '2027-01-20', busyAt: 'Kè suối Đạ Ròn', note: '' }
];
const MACHINE_EXAMPLES = [
  { kind: `${EXAMPLE_MARK} Máy đào bánh xích`, spec: 'gầu 0,8 m3', count: 2, own: 'Sở hữu', plate: '49XA-0123', checkExpiry: '2027-08-31', busyAt: '', note: '' },
  { kind: `${EXAMPLE_MARK} Ô tô tự đổ`, spec: '10 tấn', count: 3, own: 'Thuê', plate: '', checkExpiry: '2027-02-28', busyAt: '', note: 'Kèm hợp đồng thuê' }
];
const personRow = (one) => ({ name: one.name || '', job: one.job, degree: degreeLabel(one.degree), major: one.major || '', cert: one.cert || '', certGrade: one.certGrade || '', certExpiry: one.certExpiry || '', years: one.years || '', safetyExpiry: one.safetyExpiry || '', busyAt: one.busyAt || '', note: one.note || '' });
const machineRow = (one) => ({ kind: one.kind, spec: one.spec || '', count: one.count || 1, own: ownLabel(one.own), plate: one.plate || '', checkExpiry: one.checkExpiry || '', busyAt: one.busyAt || '', note: one.note || '' });
/**
 * Sổ tính đủ năm trang: hợp đồng tương tự, nhân sự chủ chốt, thiết bị thi công, năng lực chung, hướng dẫn. Chưa có dòng nào ở một trang thì trang đó có hai dòng ví dụ.
 * @param {{contracts?:object[], capability?:object}} input `capability.people`, `capability.machines`: hai danh sách đang lưu
 */
export function capabilityBook({ contracts = [], capability = {} } = {}) {
  const book = contractsBook({ contracts, capability }), people = safePeople(capability?.people), machines = safeMachines(capability?.machines), spare = () => Array.from({ length: SPARE_ROWS }, () => ({}));
  const sheet = (sheetName, columns, rows) => ({ sheetName, typedBlanks: true, freezeColumns: 2, columns: columns.map(({ hint, ...column }) => column), rows: [...rows, ...spare()] });
  const [first, ...rest] = book.sheets, guide = rest.find((one) => one.sheetName === GUIDE_SHEET);
  if (guide) guide.rows = [...guide.rows,
    { title: `Trang “${PEOPLE_SHEET}”`, text: `Mỗi người một dòng. Không bắt buộc: không điền thì phần mềm chỉ so hợp đồng tương tự và tài chính như trước. Có điền thì ở khung Chương III đòi gì, từng vị trí hồ sơ đòi được so với danh sách này. Trang “${SHEET_NAME}” và trang này nạp cùng lúc.` },
    ...PEOPLE_COLUMNS.map((column) => ({ title: `Nhân sự: cột “${column.header}”`, text: column.hint })),
    { title: `Trang “${MACHINES_SHEET}”`, text: 'Mỗi loại máy một dòng; nhiều chiếc giống nhau thì ghi số lượng. Không bắt buộc.' },
    ...MACHINE_COLUMNS.map((column) => ({ title: `Thiết bị: cột “${column.header}”`, text: column.hint })),
    { title: 'Danh sách sẵn có', text: 'Công ty đã có danh sách nhân sự, danh sách xe máy riêng thì nạp thẳng tệp đó cũng được: cần cột chức danh (hoặc cột tên thiết bị) và thêm ít nhất một cột nữa.' }];
  return { ...book, sheets: [first, sheet(PEOPLE_SHEET, PEOPLE_COLUMNS, people.length ? people.map(personRow) : PEOPLE_EXAMPLES), sheet(MACHINES_SHEET, MACHINE_COLUMNS, machines.length ? machines.map(machineRow) : MACHINE_EXAMPLES), ...rest] };
}

/* ------------------------------------------------------------------ nhận cột --- */
/* Thứ tự có nghĩa: "Ngày hết hạn chứng chỉ" phải được nhận trước "Chứng chỉ"; "Hạn kiểm định thiết bị", "Số lượng thiết bị", "Thông số thiết bị" trước "Thiết bị". */
const STT = ['stt', /^(stt|tt|so tt|so thu tu|no)$/];
const PEOPLE_HEAD = [STT,
  // "hạn" phải là một chữ riêng: "Chứng chỉ hành nghề" bỏ dấu ra có "han" nằm trong "hanh".
  ['safetyExpiry', /(?:\bhan\b|hieu luc|\bngay\b).*(?:an toan|atld|huan luyen)|(?:an toan|atld|huan luyen).*(?:\bhan\b|hieu luc|\bhet\b)/],
  ['certExpiry', /(?:\bhan\b|hieu luc|ngay het).*(?:chung chi|cchn)|(?:chung chi|cchn).*(?:\bhan\b|hieu luc|\bhet\b)|^(?:ngay )?het han$|^hieu luc den$|^han su dung$/],
  ['certGrade', /^hang$|hang chung chi|hang cchn/],
  ['cert', /chung chi|cchn/],
  ['years', /so nam|nam kinh nghiem|kinh nghiem|tham nien/],
  ['degree', /trinh do|bang cap|hoc van/],
  ['major', /chuyen nganh|chuyen mon|nganh nghe|^nganh$/],
  ['busyAt', /dang o|dang lam|dang tham gia|hien dang|cong trinh dang/],
  ['note', /ghi chu/],
  // "Vị trí công trình", "Phần việc đảm nhận" là cột của bảng kê hợp đồng, không phải chức danh.
  ['job', /chuc danh|chuc vu|nhiem vu|^vi tri$|vi tri (?:cong viec|cong tac|du kien|bo tri|dam nhan|dam nhiem)|(?:cong viec|vi tri) dam nhan/],
  ['name', /ho va ten|ho ten|^ten$|ten nhan su|ten can bo|^nhan su$/]];
const MACHINE_HEAD = [STT,
  ['checkExpiry', /kiem dinh|dang kiem|het han|hieu luc|han su dung/],
  ['count', /so luong|^sl$|so chiec/],
  ['own', /so huu|thue|nguon goc|hinh thuc huy dong/],
  ['plate', /bien so|bien kiem soat|so khung|so dang ky|so hieu|so may/],
  ['spec', /thong so|cong suat|dac tinh|tinh nang|quy cach|dung tich|tai trong|ma hieu|model|nhan hieu/],
  ['busyAt', /dang o|dang lam|hien dang|cong trinh dang|vi tri hien/],
  ['note', /ghi chu/],
  ['kind', /loai thiet bi|ten thiet bi|thiet bi|may moc|loai may|ten may|phuong tien|loai xe|ten xe/]];
/* Tên cột là chữ ngắn. Dòng của trang Hướng dẫn ("Mỗi loại máy một dòng… ghi số lượng") có đủ chữ để trông như tiêu đề, nên ô dài quá 50 ký tự không được coi là tên cột. */
const keyOfHead = (rules, cell) => { const name = typeof cell === 'string' ? fold(cell) : ''; return name && name.length <= 50 ? rules.find(([, test]) => test.test(name))?.[0] || '' : ''; };
/* Cột riêng của từng bảng. Chỉ có cột chính với "Ghi chú" hay "Đang ở công trình" thì chưa đủ để nói đó là bảng nhân sự hay bảng thiết bị. */
const PEOPLE_CORE = ['name', 'degree', 'major', 'cert', 'certGrade', 'certExpiry', 'years', 'safetyExpiry'], MACHINE_CORE = ['spec', 'count', 'own', 'plate', 'checkExpiry'];
/** Dòng tiêu đề của một bảng: có cột chính (`must`) và ít nhất một cột riêng của bảng đó (`core`); nhiều dòng như vậy thì lấy dòng nhận ra nhiều cột nhất. */
function headOf(sheet, rules, must, core) {
  let best = null;
  for (let i = 0; i < Math.min(sheet.rows.length, 40); i++) {
    const map = {}; sheet.rows[i].forEach((cell, col) => { const key = keyOfHead(rules, cell); if (key && !(key in map)) map[key] = col; });
    const count = Object.keys(map).filter((key) => key !== 'stt').length; if (must in map && core.some((key) => key in map) && (!best || count > best.count)) best = { index: i, map, count };
  }
  return best;
}
/** Trang tính nào là bảng này: trang nhận ra nhiều cột nhất, trang đang hiện được xét trước trang ẩn. */
function pickSheet(sheets, rules, must, core) {
  const usable = (Array.isArray(sheets) ? sheets : []).filter((sheet) => sheet?.rows?.length && fold(sheet.name) !== fold(GUIDE_SHEET)), ordered = [...usable.filter((sheet) => !sheet.hidden), ...usable.filter((sheet) => sheet.hidden)]; let pick = null;
  for (const sheet of ordered) { const head = headOf(sheet, rules, must, core); if (head && (!pick || head.count > pick.head.count)) pick = { sheet, head }; }
  return pick;
}
const pickPeople = (sheets) => pickSheet(sheets, PEOPLE_HEAD, 'job', PEOPLE_CORE), pickMachines = (sheets) => pickSheet(sheets, MACHINE_HEAD, 'kind', MACHINE_CORE);
/** Ô ngày hết hạn → 'YYYY-MM-DD'. Chỉ ghi năm thì hiểu là ngày cuối năm và nói ra. */
function expiryOf(cell, label, errors, warnings) {
  if (blank(cell)) return ''; const got = dayOf(cell);
  if (got.bad) { errors.push(`Không đọc được ${label} “${flat(cell, 30)}” (ghi ngày/tháng/năm, ví dụ 30/06/2028).`); return ''; }
  if (!got.date && got.year) { warnings.push(`Ô ${label} chỉ ghi năm ${got.year}: đang hiểu là 31/12/${got.year}.`); return `${got.year}-12-31`; }
  return got.date;
}
const wholeOf = (cell) => { if (blank(cell)) return 0; const n = typeof cell === 'number' ? cell : numberVN(String(cell).match(/\d[\d.,]*/)?.[0] ?? ''); return Number.isFinite(n) && Number.isInteger(n) && n > 0 ? n : NaN; };
const isExample = (...cells) => cells.some((cell) => { const text = fold(cell); return text.startsWith(fold(EXAMPLE_MARK)) || /^vi du\b/.test(text); });
function finish(pick, rows, counts, max) {
  const { sheet, head } = pick, header = sheet.rows[head.index], good = rows.filter((row) => row.item);
  return { ok: true, sheet: sheet.name, headerLine: sheet.at[head.index], columns: Object.entries(head.map).filter(([key]) => key !== 'stt').sort((a, b) => a[1] - b[1]).map(([key, col]) => ({ key, header: flat(header[col], 80) })),
    unused: header.map((cell, col) => (typeof cell === 'string' && cell.trim() && !Object.values(head.map).includes(col) ? flat(cell, 60) : '')).filter(Boolean), rows, items: good.slice(0, max).map((row) => row.item),
    counts: { ...counts, usable: good.length, over: Math.max(0, good.length - max) }, more: Boolean(sheet.more) };
}

/* ------------------------------------------------------------------ đọc bảng nhân sự --- */
/**
 * @returns {null | {ok:true, sheet:string, headerLine:number, columns:{key:string, header:string}[], unused:string[], rows:{line:number, state:'ok'|'warn'|'error', name:string, item:object|null, errors:string[], warnings:string[]}[],
 *   items:object[], counts:object, more:boolean}} null khi tệp không có bảng nhân sự
 */
export function readPeopleSheet(sheets, { now = Date.now() } = {}) {
  const pick = pickPeople(sheets); if (!pick) return null;
  const { sheet, head } = pick, { map } = head, has = (key) => key in map, cellOf = (row, key) => (has(key) ? row[map[key]] : undefined), today = todayVN(now), seen = new Map(), rows = [], counts = { ok: 0, warn: 0, error: 0, examples: 0, totals: 0, blanks: 0, duplicates: 0, numbering: 0 };
  const headJob = fold(sheet.rows[head.index][map.job]);
  for (const [i, row] of sheet.rows.slice(head.index + 1).entries()) {
    const line = sheet.at[head.index + 1 + i] ?? head.index + 2 + i, name = flat(cellOf(row, 'name'), 80), job = flat(cellOf(row, 'job'), 120);
    if (isNumbering(row) || (job && fold(job) === headJob)) { counts.numbering++; continue; }
    if (!name && !job) { counts.blanks++; continue; }
    if (isExample(name, job)) { counts.examples++; continue; }
    if (isTotal(name || job) && !(name && job)) { counts.totals++; continue; }   // dòng "Tổng cộng" cuối bảng
    const errors = [], warnings = [], raw = { name, job };
    if (!job) errors.push('Chưa ghi chức danh: phần mềm không biết đem người này so với vị trí nào.');
    else if (job.length < 3 && !jobsOf(job).length) errors.push(`Chức danh “${job}” quá ngắn.`);
    else if (!jobsOf(job).length) warnings.push('Phần mềm không nhận ra chức danh này trong danh sách chức danh hay gặp: vẫn lưu, và chỉ so được khi hồ sơ ghi gần đúng những chữ này.');
    if (has('degree')) { const cell = cellOf(row, 'degree'); raw.degree = degreeOf(cell); if (!blank(cell) && !raw.degree) warnings.push(`Không nhận ra trình độ “${flat(cell, 40)}” (ghi Sau đại học, Đại học, Cao đẳng hoặc Trung cấp).`); if (!has('major') && !blank(cell) && fold(cell).split(' ').length > 2) raw.major = flat(cell, 120); }
    if (has('major')) raw.major = flat(cellOf(row, 'major'), 120);
    if (has('cert')) raw.cert = flat(cellOf(row, 'cert'), 200);
    if (has('certGrade')) { const cell = cellOf(row, 'certGrade'); raw.certGrade = blank(cell) ? '' : certGradeOf(`hạng ${flat(cell, 20).replace(/^hạng\s*/iu, '')}`); if (!blank(cell) && !raw.certGrade) warnings.push(`Không nhận ra hạng chứng chỉ “${flat(cell, 20)}” (ghi I, II hoặc III).`); }
    if (has('certExpiry')) raw.certExpiry = expiryOf(cellOf(row, 'certExpiry'), 'ngày hết hạn chứng chỉ', errors, warnings);
    if (has('safetyExpiry')) raw.safetyExpiry = expiryOf(cellOf(row, 'safetyExpiry'), 'hạn chứng nhận an toàn', errors, warnings);
    if (has('years')) { const n = wholeOf(cellOf(row, 'years')); if (Number.isNaN(n) || n > 60) warnings.push(`Không đọc được số năm kinh nghiệm “${flat(cellOf(row, 'years'), 20)}”, đang bỏ trống.`); else raw.years = n; }
    for (const key of ['busyAt', 'note']) if (has(key)) raw[key] = flat(cellOf(row, key), key === 'note' ? 200 : 120);
    if (raw.certExpiry && raw.certExpiry < today) warnings.push(`Chứng chỉ đã hết hạn ngày ${dmy(raw.certExpiry)}: người này không được tính cho vị trí đòi chứng chỉ.`);
    else if ((raw.cert || raw.certGrade) && has('certExpiry') && !raw.certExpiry && !errors.length) warnings.push('Có chứng chỉ mà chưa ghi ngày hết hạn: phần mềm không nhắc được khi sắp hết hạn.');
    const item = errors.length ? null : normalizePerson(raw), key = item ? personKey(item) : '';
    if (!errors.length && !item) errors.push('Dòng này không thành một người hợp lệ.');
    if (key && seen.has(key)) { counts.duplicates++; errors.push(`Trùng với dòng ${seen.get(key)} (cùng họ tên và chức danh): chỉ lấy dòng trên.`); } else if (key) seen.set(key, line);
    const state = errors.length ? 'error' : warnings.length ? 'warn' : 'ok'; counts[state]++;
    rows.push({ line, state, name: name || job, item: errors.length ? null : raw, errors, warnings });
  }
  return finish(pick, rows, counts, PEOPLE_MAX);
}

/* ------------------------------------------------------------------ đọc bảng thiết bị --- */
/** @returns như readPeopleSheet; null khi tệp không có bảng thiết bị */
export function readMachineSheet(sheets, { now = Date.now() } = {}) {
  const pick = pickMachines(sheets); if (!pick) return null;
  const { sheet, head } = pick, { map } = head, has = (key) => key in map, cellOf = (row, key) => (has(key) ? row[map[key]] : undefined), today = todayVN(now), seen = new Map(), rows = [], counts = { ok: 0, warn: 0, error: 0, examples: 0, totals: 0, blanks: 0, duplicates: 0, numbering: 0 };
  const headKind = fold(sheet.rows[head.index][map.kind]);
  for (const [i, row] of sheet.rows.slice(head.index + 1).entries()) {
    const line = sheet.at[head.index + 1 + i] ?? head.index + 2 + i, kind = flat(cellOf(row, 'kind'), 120);
    if (isNumbering(row) || (kind && fold(kind) === headKind)) { counts.numbering++; continue; }
    if (!kind) { counts.blanks++; continue; }
    if (isExample(kind)) { counts.examples++; continue; }
    // Dòng "Tổng cộng" cuối bảng, có khi kèm tổng số lượng. Chỉ coi là dòng tổng khi các ô mô tả máy đều trống: một máy tên bắt đầu bằng chữ "Tổng" vẫn có thông số, biển số.
    if (isTotal(kind) && !['spec', 'own', 'plate', 'checkExpiry'].some((key) => !blank(cellOf(row, key)))) { counts.totals++; continue; }
    const errors = [], warnings = [], raw = { kind };
    if (kind.length < 2) errors.push('Tên thiết bị quá ngắn.');
    if (has('spec')) raw.spec = flat(cellOf(row, 'spec'), 160);
    if (has('count')) { const n = wholeOf(cellOf(row, 'count')); if (Number.isNaN(n) || n > 999) errors.push(`Không đọc được số lượng “${flat(cellOf(row, 'count'), 20)}” (ghi số nguyên từ 1).`); else raw.count = n || 1; }
    if (has('own')) { const cell = cellOf(row, 'own'); raw.own = ownOf(cell); if (!blank(cell) && !raw.own) warnings.push(`Không nhận ra “${flat(cell, 30)}” là sở hữu hay thuê, đang bỏ trống.`); }
    if (has('plate')) raw.plate = flat(cellOf(row, 'plate'), 60);
    if (has('checkExpiry')) raw.checkExpiry = expiryOf(cellOf(row, 'checkExpiry'), 'hạn kiểm định', errors, warnings);
    for (const key of ['busyAt', 'note']) if (has(key)) raw[key] = flat(cellOf(row, key), key === 'note' ? 200 : 120);
    const type = gearOf(kind);
    if (!type && !errors.length) warnings.push('Phần mềm không nhận ra loại máy này trong danh sách máy hay gặp: vẫn lưu, và chỉ so được khi hồ sơ ghi gần đúng những chữ này.');
    else if (SIZED_GEARS.includes(type) && !measuresOf(`${kind} ${raw.spec || ''}`).length && !errors.length) warnings.push('Chưa ghi công suất hay tải trọng: hồ sơ đòi “từ 0,8 m3”, “từ 7 tấn” thì phần mềm chưa so chắc được.');
    if (raw.checkExpiry && raw.checkExpiry < today) warnings.push(`Kiểm định đã hết hạn ngày ${dmy(raw.checkExpiry)}: máy này không được tính.`);
    const item = errors.length ? null : normalizeMachine(raw), key = item ? machineKey(item) : '';
    if (!errors.length && !item) errors.push('Dòng này không thành một thiết bị hợp lệ.');
    if (key && seen.has(key)) { counts.duplicates++; errors.push(`Trùng với dòng ${seen.get(key)} (cùng loại, thông số và biển số): chỉ lấy dòng trên. Hai máy giống nhau thì ghi số lượng 2, hoặc ghi biển số từng máy.`); } else if (key) seen.set(key, line);
    const state = errors.length ? 'error' : warnings.length ? 'warn' : 'ok'; counts[state]++;
    rows.push({ line, state, name: [kind, raw.spec].filter(Boolean).join(' '), item: errors.length ? null : raw, errors, warnings });
  }
  return finish(pick, rows, counts, MACHINES_MAX);
}
/** Đọc cả hai bảng từ một tệp. Bảng nào tệp không có thì là null. */
export const readResourceSheets = (sheets, options) => ({ people: readPeopleSheet(sheets, options), machines: readMachineSheet(sheets, options) });
/**
 * Đọc cả tệp một lượt, cho cả trang Năng lực công ty lẫn trang Hợp đồng tương tự: nạp ở trang nào thì cả tệp cũng vào đủ.
 * @param {object[]} sheets các trang tính đã đọc (lib/xlsx-read.js)
 * @param {{unit?:number, now?:number}} [options] `unit`: đơn vị tiền người dùng chọn cho bảng kê hợp đồng
 * @returns {{people:object|null, machines:object|null, contracts:object}} `contracts`: kết quả của readContractSheets trên các trang CÒN LẠI (ok false khi tệp không có bảng kê)
 */
export function readCapabilityFile(sheets, { unit = 0, now = Date.now() } = {}) {
  const list = Array.isArray(sheets) ? sheets : [], taken = [pickPeople(list)?.sheet, pickMachines(list)?.sheet];
  return { ...readResourceSheets(list, { now }), contracts: readContractSheets(list.filter((sheet) => !taken.includes(sheet)), { unit, now }) };
}
