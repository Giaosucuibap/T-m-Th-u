/* ============================================================================
 *  KỊCH BẢN: KHAI NĂNG LỰC BẰNG EXCEL, TỰ TÌM GÓI HỢP NĂNG LỰC (4.34.0) — Chromium + tiện ích thật, e-GP và Telegram GIẢ LẬP
 *
 *  Yêu cầu của người dùng ngày 27/12/2026: "mình kê khai trên Excel rồi mình upload lên cho bạn được không / Rồi lúc đó bạn sẽ tự tìm hằng ngày dựa vào các kê khai năng lực
 *  của mình để bạn gửi về cho mình lựa chọn các gói thầu phù hợp".
 *
 *  Bấm chuột trên giao diện thật:
 *    A  KHAI   tải tệp mẫu; nạp bảng kê riêng của công ty (cột khác tên, đơn vị tỷ đồng không ghi, dòng lỗi, dòng trùng, dòng tổng); nạp tệp do LibreOffice ghi (tiêu đề ở dòng 3, ngày
 *              kiểu Excel, trang Năng lực chung); nạp lại không thành hai; dán từ Excel; tệp .xls cũ, PDF, tệp quá lớn; thay cả danh sách; xuất ra rồi nạp lại; gõ tay và sửa.
 *    B  TÌM    bảng sức của công ty khớp phép tính; tạo bộ săn từ bảng kê; bộ săn "chỉ gói vừa sức" bỏ gói lớn hơn sức và nói đã bỏ mấy gói; khai thêm hợp đồng lớn thì gói từng bị
 *              bỏ được báo như gói mới; bộ săn "ghi mức hợp" báo cả gói phải liên danh; chưa khai gì thì nói là chưa khai, không bỏ gói nào.
 *    C  NGƯỜI, MÁY (4.35.0)  trang Năng lực công ty: nạp danh sách nhân sự, xe máy riêng của công ty (dòng lỗi có lý do, dòng tổng không tính), gõ tay thêm, sửa, xoá hai lần bấm;
 *              lưu khung nghề không làm mất hai danh sách và ngược lại; tệp mẫu năm trang, xuất ra rồi nạp lại; thay cả danh sách chỉ đụng bảng có trong tệp; nạp ở trang Hợp đồng
 *              tương tự thì nhân sự, thiết bị cũng vào; giấy tờ sắp hết hạn lên trang Hôm nay và vào bản tin sáng gửi Telegram giả.
 *    D         cửa sổ hẹp không tràn ngang, không lỗi console.
 *  Tệp Excel ở đây do chính phần mềm và LibreOffice ghi: CHƯA có tệp nào do Microsoft Excel thật ghi. Mọi tên hợp đồng, họ tên, đơn vị, mã số thuế là bịa.
 *
 *  MOCK_CHAOS=autoload,goiy node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443)
 *  xvfb-run -a node tools/test/nang-luc-excel.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]
 * ========================================================================== */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const EXT = path.resolve(process.argv[2] || ''), SHOTS = process.argv[3] || '', PORT = process.env.MOCK_PORT || 9443;
if (!process.argv[2]) { console.error('Thiếu thư mục tiện ích.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const lib = (name) => import(pathToFileURL(path.join(EXT, 'lib', name)).href);
const { buildXlsx } = await lib('xlsx.js'), { readXlsx } = await lib('xlsx-read.js'), { readContractSheets } = await lib('contracts-sheet.js'), { capacityOf, suggestHunts, leftText, fitOf } = await lib('own-fit.js'), { moneyShort } = await lib('nl-query.js');
const TOKEN = '7123456789:AAHtoken-cua-kich-ban-khong-that', ME = 555666777, EGP = 'https://muasamcong.mof.gov.vn';
const FIXTURE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'tests', 'fixtures', 'bang-ke-hop-dong-libreoffice.xlsx');
/** Bảng kê kiểu nhà thầu hay làm, do xlsxwriter ghi: tiêu đề hai dòng có ô gộp, dòng "Đơn vị tính", dòng đánh số cột, dòng mục I, II, một hợp đồng đang thi công. */
const MERGED = path.join(path.dirname(FIXTURE), 'bang-ke-xlsxwriter-o-gop.xlsx');

/* ------------------------------------------------------------------ các tệp đem nạp --- */
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-bang-ke-'));
const write = (name, bytes) => { const file = path.join(TMP, name); fs.writeFileSync(file, bytes); return file; };
const BAN = 'Ban Quản lý dự án đầu tư xây dựng khu vực Bình An';
/* NĂM TRONG BẢNG KÊ THỬ TÍNH THEO NĂM HIỆN TẠI. Hợp đồng chỉ được đem ra so trong 5 năm (lib/own-fit.js): ghi cứng "2022" thì bài kiểm tự hỏng từ 01/01/2028,
   khi hợp đồng kè hết hạn tính. Kênh N2 luôn nằm ngoài mốc 5 năm, các hợp đồng còn lại luôn nằm trong. Phép tính theo năm cố định nằm ở tests/vua-suc-434.test.mjs. */
const NAM = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(Date.now()));
const Y_HO = NAM - 2, Y_KE = NAM - 4, Y_KENH = NAM - 7, Y_BOM = NAM - 1, Y_DUONG = NAM - 3, Y_LON = NAM - 1;
/** Bảng kê "của công ty": không theo mẫu. Cột giá trị ghi theo tỷ đồng mà tiêu đề không nói; có dòng sai ngày, dòng trùng, dòng không đọc được tiền, dòng tổng, một cột lạ. */
const COMPANY = [
  { stt: 1, ten: 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', so: '12/2023/HĐ-XD', cdt: BAN, tinh: 'Lâm Đồng', gt: 18.65, hoan: `30/06/${Y_HO}`, tc: 'Nhà thầu chính', cap: 'III', hm: 'Đập đất cao 14 m, tràn xả lũ, khoan phụt chống thấm 850 m' },
  { stt: 2, ten: 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', so: '07/2022/HĐTC', cdt: 'UBND xã Tân Lập', tinh: 'Lâm Đồng', gt: 9.4, tl: '60%', hoan: `20/12/${Y_KE}`, tc: 'Liên danh', cap: 'IV', hm: 'Kè đá hộc xây dài 620 m' },
  { stt: 3, ten: 'Kiên cố hoá kênh N2 xã Tân Lập', so: '03/2019/HĐ', cdt: 'UBND xã Tân Lập', tinh: 'Đắk Lắk', gt: 7.2, hoan: Y_KENH, tc: '', cap: 'IV', hm: 'Kênh bê tông dài 3,2 km' },
  { stt: 4, ten: 'Trạm bơm điện Phú Hội', so: '21/2025/HĐXL', cdt: BAN, tinh: 'Lâm Đồng', gt: 12, hoan: `15/09/${Y_BOM}`, tc: 'Nhà thầu chính', cap: 'III', hm: 'Nhà trạm, 3 tổ máy, kênh dẫn 400 m' },
  { stt: 5, ten: 'Nạo vét, gia cố kênh tiêu Đạ Mí', so: '09/2024/HĐ', cdt: 'UBND xã Đạ Mí', tinh: 'Lâm Đồng', gt: 6.05, hoan: '31/02/2024', tc: 'Nhà thầu chính', cap: 'IV', hm: '' },
  { stt: 6, ten: 'Đường giao thông nông thôn thôn 4 xã Tân Lập', so: '15/2023/HĐ', cdt: 'UBND xã Tân Lập', tinh: 'Lâm Đồng', gt: 4.1, hoan: `10/11/${Y_DUONG}`, tc: 'Thầu phụ', cap: 'IV', hm: 'Mặt đường bê tông xi măng dài 2,1 km' },
  { stt: 7, ten: 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', so: '12/2023/HĐ-XD', cdt: BAN, tinh: 'Lâm Đồng', gt: 18.65, hoan: `30/06/${Y_HO}`, tc: 'Nhà thầu chính', cap: 'III', hm: '' },
  { stt: 8, ten: 'Khoan phụt chống thấm đập Đạ Tô Tôn', so: '', cdt: 'Công ty TNHH MTV Khai thác công trình thủy lợi Nam Sơn', tinh: 'Lâm Đồng', gt: 'ba tỷ', hoan: '2023', tc: 'Nhà thầu chính', cap: '', hm: '' },
  { stt: '', ten: 'Tổng cộng', gt: 76.05 }
];
const COMPANY_COLUMNS = [{ header: 'STT', key: 'stt', type: 'auto' }, { header: 'Tên công trình', key: 'ten', width: 50 }, { header: 'Số HĐ', key: 'so' }, { header: 'Chủ đầu tư', key: 'cdt', width: 36 }, { header: 'Địa điểm', key: 'tinh' }, { header: 'Giá trị hợp đồng', key: 'gt', type: 'auto' },
  { header: 'Tỷ lệ tham gia', key: 'tl' }, { header: 'Năm hoàn thành', key: 'hoan', type: 'auto' }, { header: 'Tư cách tham gia', key: 'tc' }, { header: 'Cấp công trình', key: 'cap' }, { header: 'Quy mô, hạng mục chính', key: 'hm', width: 40 }, { header: 'Người phụ trách', key: 'x' }];
const companyFile = (name, rows) => write(name, buildXlsx({ info: false, sheets: [{ sheetName: 'Năng lực', columns: COMPANY_COLUMNS, rows }] }));
const FILES = {
  company: companyFile('bang-ke-cong-ty.xlsx', COMPANY),
  changed: companyFile('bang-ke-cong-ty-sua.xlsx', COMPANY.map((row) => (row.stt === 4 ? { ...row, gt: 12.5 } : row))),
  one: companyFile('mot-hop-dong.xlsx', COMPANY.filter((row) => row.stt === 4)),
  // Bảng kê cho phần B: hồ chứa 12 tỷ là hợp đồng lớn nhất còn tính.
  hunt: companyFile('bang-ke-san.xlsx', COMPANY.filter((row) => [1, 2, 3, 4, 6].includes(row.stt)).map((row) => (row.stt === 1 ? { ...row, gt: 12 } : row.stt === 4 ? { ...row, gt: 8, hm: 'Nhà trạm, 3 tổ máy bơm' } : row))),
  big: companyFile('them-hop-dong-lon.xlsx', [{ stt: 1, ten: 'Nâng cấp hồ chứa nước Đạ Quyn', so: '30/2025/HĐ-XD', cdt: BAN, tinh: 'Lâm Đồng', gt: 45, hoan: `20/05/${Y_LON}`, tc: 'Nhà thầu chính', cap: 'II', hm: 'Đập đất, tràn xả lũ' }]),
  xls: write('bang-ke-cu.xls', Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, ...new Array(900).fill(0)])),
  pdf: write('bang-ke.pdf', Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n')),
  huge: write('rat-nang.xlsx', (() => { const bytes = Buffer.alloc(8 * 1024 * 1024 + 10); bytes[0] = 0x50; bytes[1] = 0x4b; return bytes; })())
};

/* Danh sách nhân sự, xe máy "của công ty" (4.35.0): không theo mẫu, có cột lạ, dòng thiếu chức danh, dòng trùng, ngày sai, số lượng ghi bằng chữ, dòng tổng. Hạn giấy tờ tính theo
   HÔM NAY (ghi cứng ngày thì kịch bản tự hỏng khi ngày đó trôi qua). Phép tính theo ngày cố định nằm ở tests/nhan-su-thiet-bi-435.test.mjs và tests/nang-luc-excel-435.test.mjs. */
const dmy = (date) => `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`, later = (days) => dmy(new Date(Date.now() + days * 86_400_000));
const STAFF = [
  { stt: 1, ten: 'Lê Văn Bình', cd: 'Chỉ huy trưởng công trường', td: 'Kỹ sư thủy lợi', cc: 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', han: later(540), kn: 12, at: later(400) },
  { stt: 2, ten: 'Trần Quốc Dũng', cd: 'Cán bộ kỹ thuật thi công', td: 'Đại học', kn: 7 },
  { stt: 3, ten: 'Phạm Thị Hoa', cd: 'Cán bộ kỹ thuật thi công; cán bộ khối lượng', td: 'Cao đẳng xây dựng', kn: 5 },
  { stt: 4, ten: 'Đỗ Minh Khang', cd: 'Cán bộ phụ trách an toàn lao động', td: 'Cao đẳng', kn: 6, at: later(20) },
  { stt: 5, ten: 'Võ Thành Long', cd: 'Trắc đạc', td: 'Trung cấp', kn: 'chín năm' },
  { stt: 6, ten: 'Ngô Văn Mạnh', cd: '', td: 'Đại học', kn: 3 },
  { stt: 7, ten: 'Lê Văn Bình', cd: 'Chỉ huy trưởng công trường', td: '', kn: '' },
  { stt: 8, ten: 'Hồ Sỹ Nam', cd: 'Thủ kho', td: '', han: '31/02/2027', kn: 2 }
];
const STAFF_COLUMNS = [{ header: 'STT', key: 'stt', type: 'auto' }, { header: 'Họ và tên', key: 'ten', width: 24 }, { header: 'Chức danh', key: 'cd', width: 34 }, { header: 'Trình độ chuyên môn', key: 'td' }, { header: 'Chứng chỉ hành nghề', key: 'cc', width: 40 },
  { header: 'Ngày hết hạn chứng chỉ', key: 'han' }, { header: 'Số năm kinh nghiệm', key: 'kn', type: 'auto' }, { header: 'Thẻ an toàn hết hạn', key: 'at' }, { header: 'Số điện thoại', key: 'dt' }];
const MACHINES = [
  { stt: 1, ten: 'Máy đào bánh xích Komatsu PC200', ts: 'gầu 0,8 m3', sl: 2, nam: 2019, nguon: 'Sở hữu', kd: later(240) },
  { stt: 2, ten: 'Ô tô tự đổ Howo', ts: '10 tấn', sl: 3, nam: 2021, nguon: 'Thuê', kd: later(-30) },
  { stt: 3, ten: 'Lu rung Sakai', ts: '', sl: 1, nam: 2018, nguon: 'Sở hữu' },
  { stt: 4, ten: 'Máy trộn bê tông', ts: '250 lít', sl: 4, nam: 2022, nguon: 'của công ty' },
  { stt: 5, ten: 'Máy khoan phụt vữa XY-1', ts: '', sl: 'hai', nam: 2020 },
  { stt: '', ten: 'Tổng cộng', sl: 10 }
];
const MACHINE_COLUMNS = [{ header: 'STT', key: 'stt', type: 'auto' }, { header: 'Tên thiết bị', key: 'ten', width: 34 }, { header: 'Công suất', key: 'ts' }, { header: 'Số lượng', key: 'sl', type: 'auto' }, { header: 'Năm sản xuất', key: 'nam', type: 'auto' }, { header: 'Sở hữu/thuê', key: 'nguon' }, { header: 'Hạn kiểm định', key: 'kd' }];
const staffSheet = (rows) => ({ sheetName: 'Nhân sự', columns: STAFF_COLUMNS, rows }), machineSheet = (rows) => ({ sheetName: 'Xe máy', columns: MACHINE_COLUMNS, rows });
Object.assign(FILES, {
  crew: write('danh-sach-cong-ty.xlsx', buildXlsx({ info: false, sheets: [staffSheet(STAFF), machineSheet(MACHINES)] })),
  staffOnly: write('chi-nhan-su.xlsx', buildXlsx({ info: false, sheets: [staffSheet([{ stt: 1, ten: 'Bùi Anh Tú', cd: 'Đội trưởng thi công', td: 'Trung cấp', kn: 15 }])] })),
  // Một tệp đủ cả ba bảng, như sổ năng lực của một công ty.
  all: write('nang-luc-day-du.xlsx', buildXlsx({ info: false, sheets: [{ sheetName: 'Năng lực', columns: COMPANY_COLUMNS, rows: COMPANY.filter((row) => row.stt === 4) }, staffSheet([{ stt: 1, ten: 'Cao Thị Yến', cd: 'Cán bộ thí nghiệm', td: 'Cao đẳng', kn: 4 }, { stt: 2, ten: 'Chưa có chức danh', cd: '' }]), machineSheet([{ stt: 1, ten: 'Máy đầm cóc', sl: 5, nguon: 'Sở hữu' }])] }))
});

/* Bảng kê nhiều loại việc hơn số chỗ trong ba bộ săn (4.36.1): ba hợp đồng hồ chứa ghi "cầu qua tràn" ở ô hạng mục chính, mười một loại việc khác mỗi loại một hợp đồng riêng.
   Cùng bộ tên bịa với tests/bo-san-nang-luc-4361.test.mjs, nơi kiểm phép chọn cụm. */
const MANY = [['Nâng cấp hồ chứa nước Suối Đá', 40, 'Đập đất, tràn xả lũ, cầu qua tràn'], ['Sửa chữa hồ chứa nước Bàu Sen', 22, 'Gia cố mái đập; cầu qua tràn dài 12 m'], ['Nâng cấp hồ chứa nước Đồi Thông', 18, 'Tràn xả lũ, cầu qua tràn'],
  ['Kiên cố hoá kênh mương nội đồng thôn 2', 15], ['Kè chống sạt lở bờ suối Tân Hội', 14], ['Xây dựng cống tiêu Bình An', 13], ['Trạm bơm điện Phú Hội', 12], ['Cấp nước sinh hoạt thôn 5', 11], ['Nạo vét suối Cát', 10],
  ['Đường giao thông nông thôn thôn 4', 9], ['Thoát nước khu phố 3', 8], ['Khoan phụt chống thấm nền nhà máy', 7], ['Nâng cấp đê bao Tân Lập', 6], ['Sửa chữa trụ sở làm việc xã Bình An', 1]]
  .map(([ten, gt, hm = ''], i) => ({ stt: i + 1, ten, so: `${i + 1}/${Y_HO}/HĐ-XD`, cdt: BAN, tinh: 'Lâm Đồng', gt, hoan: `30/06/${Y_HO}`, tc: 'Nhà thầu chính', cap: 'IV', hm }));
FILES.many = companyFile('nhieu-loai-viec.xlsx', MANY);

const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-nang-luc-'));
const ctx = await chromium.launchPersistentContext(UD, { headless: false, viewport: { width: 1366, height: 860 }, acceptDownloads: true,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run', '--proxy-server=direct://', '--proxy-bypass-list=*', '--ignore-certificate-errors',
    `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}, MAP api.telegram.org 127.0.0.1:${PORT}`] });
const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const ID = new URL(sw.url()).host, page = await ctx.newPage(), errors = [];
page.on('pageerror', (error) => errors.push(error.message)); page.on('console', (message) => { if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text()); });

async function until(fn, what, timeout = 30000, arg) {
  for (const t = Date.now(); ;) { const value = await page.evaluate(fn, arg).catch(() => null); if (value) return value; if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ: ${what}`); await page.waitForTimeout(120); }
}
let passed = 0; const failures = [];
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), timeout: 8000 }).catch(() => console.log(`       (không chụp được ảnh ${name})`)); };
async function step(name, fn) {
  const t = Date.now();
  try { const note = await fn(); passed++; console.log(`  ĐẠT  ${name}${note ? ` — ${note}` : ''} (${((Date.now() - t) / 1000).toFixed(1)}s)`); }
  catch (error) { failures.push(name); console.log(`  HỎNG ${name}\n       ${String(error?.message || error).split('\n').slice(0, 16).join('\n       ')}`); await shot(`hong-${failures.length}`); }
}
const send = (type, payload = {}) => page.evaluate(([t, p]) => chrome.runtime.sendMessage({ type: t, payload: p }), [type, payload]);
const open = async (name) => { await page.goto(`chrome-extension://${ID}/${name}`); await page.waitForTimeout(500); };
const text = (selector) => page.$eval(selector, (el) => el.innerText.replace(/\s+/g, ' ').trim());
const mock = (what, data = {}) => page.evaluate(async ([url, body]) => (await fetch(url, { method: 'POST', body: JSON.stringify(body) })).json(), [`${EGP}/__mock/${what}`, data]);
const phone = async () => mock('telegram/state'), count = async () => (await phone()).sent.length;
async function arrives(from, match, what, timeout = 60000) {
  for (const t = Date.now(); ;) {
    const got = await phone(), found = got.sent.slice(from).filter((one) => match.test(one.text));
    if (found.length) { await page.waitForTimeout(700); return (await phone()).sent.slice(from).map((one) => one.text).join('\n\n'); }
    if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ tin ${what}. Đã nhận: ${JSON.stringify(got.sent.slice(from).map((one) => one.text.slice(0, 200)))}`);
    await page.waitForTimeout(200);
  }
}
const contracts = async () => (await send('GET_STATE')).pastContracts, hunts = async () => (await send('GET_STATE')).hunts;
/** Ghi nguyên văn một tin Telegram ra thư mục ảnh, để đọc lại đúng như người nhận thấy. */
const keep = (name, told) => { if (SHOTS) fs.writeFileSync(path.join(SHOTS, `${name}.txt`), told); return told; };
const wide = () => page.evaluate(() => {
  const over = document.documentElement.scrollWidth - window.innerWidth, room = document.documentElement.dataset.room; if (over <= 1) return { over, room, who: '' };
  const out = (el) => el.getBoundingClientRect().right > window.innerWidth + 1, name = (el) => `${el.tagName.toLowerCase()}${typeof el.className === 'string' && el.className.trim() ? `.${el.className.trim().split(/\s+/).join('.')}` : ''}`;
  return { over, room, who: [...document.body.querySelectorAll('*')].filter((el) => out(el) && ![...el.children].some(out)).slice(0, 6).map((el) => `${name(el.parentElement)} > ${name(el)} «${String(el.innerText || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 60)}»`).join(' | ') };
});
async function fits(width, height) {
  await page.setViewportSize({ width, height }); let got;
  for (const t = Date.now(); ;) { await page.evaluate(() => new Promise((next) => { requestAnimationFrame(() => requestAnimationFrame(next)); setTimeout(next, 1500); })); await page.waitForTimeout(80); got = await wide(); if (got.over <= 1 || Date.now() - t > 4000) break; }
  assert.ok(got.over <= 1, `${width}px tràn ngang ${got.over}px (data-room=${got.room}): ${got.who}`);
}
/** Các tệp Excel Chrome đã tải xong, mới nhất trước. */
const sheets = () => page.evaluate(async () => (await chrome.downloads.search({ orderBy: ['-startTime'], limit: 20 })).filter((one) => one.state === 'complete' && /spreadsheetml/.test(one.mime)).map((one) => one.filename));
async function download(button) { const had = (await sheets()).length; await page.click(button); let list = []; for (let i = 0; i < 80 && list.length <= had; i++) { await page.waitForTimeout(250); list = await sheets(); } assert.ok(list.length > had, 'không thấy tệp Excel nào được tải về'); return list[0]; }
/** Chọn một tệp ở nút "Chọn tệp Excel để nạp" rồi chờ khung xem trước (hoặc câu báo lỗi). */
async function pick(file) { await page.setInputFiles('#file', file); await until(() => !document.getElementById('preview').hidden || /error/.test(document.getElementById('alert').className), 'đọc xong tệp', 15000); }
const said = () => text('#alert');
/** Bấm một nút của khung xem trước rồi chờ câu "Đã nạp…". */
async function take(how) { await page.click(`#preview [data-take="${how}"]`); await until(() => /^Đã nạp:/.test(document.getElementById('alert').textContent), 'câu báo đã nạp', 15000); return said(); }
const previewRows = () => page.$$eval('#preview table.hd-table tbody tr', (rows) => rows.map((row) => ({ state: row.className.replace('hd-', '').replace(/\s*fit-\S+/g, '').trim(), cells: [...row.cells].map((cell) => cell.innerText.replace(/\s+/g, ' ').trim()) })));
const texts = (selector) => page.$$eval(selector, (els) => els.map((el) => el.innerText.replace(/\s+/g, ' ').trim()));
/** Trang Năng lực công ty (4.35.0): hồ sơ đang lưu; bấm một nút của khung xem trước rồi chờ câu "Đã nạp."; chờ một câu báo. */
const capability = async () => (await send('GET_STATE')).settings.capability, crewRows = (list) => texts(`#${list} .row-item .row-main`);
async function takeCrew(how) { await page.click(`#preview [data-take="${how}"]`); await until(() => /^Đã nạp\./.test(document.getElementById('alert').textContent), 'câu báo đã nạp nhân sự, thiết bị', 15000); return said(); }
const told = async (pattern, what) => { await until((source) => new RegExp(source).test(document.getElementById('alert').textContent), what, 10000, pattern.source); return said(); };
const items = () => page.$$eval('#list .row-item', (rows) => rows.map((row) => row.querySelector('.row-main').innerText.replace(/\s+/g, ' ').trim()));
async function runHunt(name) {
  await open('hunts.html'); const row = page.locator('#hunt-list .row-item', { hasText: name }); await row.waitFor({ timeout: 8000 });
  const id = await row.locator('[data-run]').getAttribute('data-run'), was = (await hunts()).find((one) => one.id === id)?.lastRunAt || '';
  await row.locator('[data-run]').click();
  await until(async ([key, before]) => { const state = await chrome.runtime.sendMessage({ type: 'GET_STATE' }), hunt = state.hunts.find((one) => one.id === key); return hunt && hunt.lastRunAt !== before && !['RUNNING', 'QUEUED', 'STARTING'].includes(hunt.lastStatus); }, `bộ săn “${name}” chạy xong`, 90000, [id, was]);
  return (await hunts()).find((one) => one.id === id);
}

for (let i = 0; i < 40 && !ctx.pages().some((tab) => /onboarding\.html/.test(tab.url())); i++) await page.waitForTimeout(250);
for (const tab of ctx.pages()) if (tab !== page && /onboarding\.html/.test(tab.url())) await tab.close();
await page.bringToFront();

console.log('■ PHẦN A — khai hợp đồng tương tự bằng Excel');
await step('Chưa khai gì: danh sách trống, nút Xuất bị khoá, chưa có bảng sức của công ty và khung tự tìm', async () => {
  await open('contracts.html'); assert.match(await text('#list'), /Chưa có hợp đồng nào\. Nạp bảng kê từ Excel/); assert.equal(await page.isDisabled('#export'), true);
  assert.equal(await page.isVisible('#capacity'), false); assert.equal(await page.isVisible('#auto'), false); assert.equal(await page.isVisible('#preview'), false); await shot('a1-trong');
});
await step('Tải tệp mẫu: là tệp .xlsx thật có năm trang tính (từ 4.35.0 thêm Nhân sự chủ chốt, Thiết bị thi công), hai dòng ví dụ, ô chọn sẵn loại, cấp, vai trò; nạp chính tệp mẫu chưa điền thì không có hợp đồng nào và nút Thêm bị khoá', async () => {
  const file = await download('#template'); assert.match(await said(), /^Đã tạo tệp mẫu Mau-ke-khai-nang-luc\.xlsx/);
  const bytes = new Uint8Array(fs.readFileSync(file)), book = readXlsx(bytes); assert.equal(book.ok, true, book.message);
  assert.deepEqual(book.sheets.map((sheet) => sheet.name), ['Hợp đồng tương tự', 'Nhân sự chủ chốt', 'Thiết bị thi công', 'Năng lực chung', 'Hướng dẫn']); assert.equal(book.sheets[0].rows.length, 3, 'tiêu đề và hai dòng ví dụ; các dòng trống kẻ sẵn không tính');
  assert.deepEqual(book.sheets[0].rows[0], ['Tên hợp đồng / công trình', 'Số hợp đồng', 'Chủ đầu tư', 'Tỉnh / thành phố', 'Loại công trình', 'Cấp công trình', 'Vai trò', 'Giá trị hợp đồng (đồng)', 'Phần công ty mình làm (đồng)', 'Ngày ký', 'Ngày hoàn thành', 'Hạng mục chính, quy mô', 'Ghi chú']);
  const raw = Buffer.from(bytes).toString('latin1'); assert.match(raw, /<dataValidations count="3">/); assert.match(raw, /<dataValidation type="list"[^>]*sqref="G2:G203"/, 'ô chọn vai trò phủ cả 200 dòng trống');
  const named = write('Mau-ke-khai-nang-luc.xlsx', bytes);   // dưới Playwright, Chrome lưu tệp tải về bằng một tên ngẫu nhiên: chép ra đúng tên rồi mới nạp
  await pick(named); assert.match(await text('#preview .hd-sum'), /^Không đọc được hợp đồng nào từ tệp “Mau-ke-khai-nang-luc\.xlsx”.*Không tính 2 dòng ví dụ\./); assert.equal(await page.isDisabled('#preview [data-take="them"]'), true);
  assert.equal(await page.$('#take-crew'), null, 'hai trang nhân sự, thiết bị của tệp mẫu chỉ có dòng ví dụ: không mời nạp gì');
  await page.click('#preview [data-take="bo"]'); assert.equal(await page.isVisible('#preview'), false); assert.equal((await contracts()).length, 0);
});
await step('Nạp bảng kê riêng của công ty: nhận cột theo tên, đoán đơn vị tỷ đồng và nói là đang đoán, đổi đơn vị thì đọc lại; dòng sai ngày, dòng trùng, dòng không đọc được tiền bị bỏ kèm lý do; dòng tổng không tính', async () => {
  await pick(FILES.company); const sum = await text('#preview .hd-sum');
  assert.match(sum, /^Đọc được 5 hợp đồng từ tệp “bang-ke-cong-ty\.xlsx”, trang tính “Năng lực”, tiêu đề ở dòng 1\. 3 dòng có lỗi sẽ bị bỏ qua\..*Không tính 1 dòng tổng cộng\./);
  assert.match(await text('#preview .hd-cols'), /^Cột nhận ra: Tên công trình Số HĐ Chủ đầu tư Địa điểm Giá trị hợp đồng Tỷ lệ tham gia Năm hoàn thành Tư cách tham gia Cấp công trình Quy mô, hạng mục chính · Cột không dùng: Người phụ trách$/, 'cột STT không phải cột dữ liệu, cũng không bị kể là cột lạ');
  assert.equal(await page.inputValue('#unit'), '1000000000'); assert.match(await text('#preview .hd-unit'), /Tiêu đề cột không ghi đơn vị mà số nào cũng nhỏ, nên phần mềm đang hiểu là tỷ đồng\. Sai thì chọn lại\./);
  let rows = await previewRows(); assert.deepEqual(rows.map((row) => row.state), ['ok', 'ok', 'ok', 'ok', 'error', 'ok', 'error', 'error']);
  assert.deepEqual(rows[1].cells, ['3', 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3 07/2022/HĐTC · UBND xã Tân Lập', '9,4 tỷ phần mình 5,64 tỷ', `20/12/${Y_KE}`, 'Kè bờ cấp IV Thành viên liên danh', 'Đọc được']);
  assert.deepEqual(rows[2].cells.slice(2, 5), ['7,2 tỷ', String(Y_KENH), 'Thủy lợi cấp IV'], 'ô Năm hoàn thành chỉ ghi năm');
  assert.match(rows[4].cells[1], /Không đọc được ngày hoàn thành “31\/02\/2024”/); assert.match(rows[6].cells[1], /Trùng với dòng 2 \(cùng tên và số hợp đồng\): chỉ lấy dòng trên\./); assert.match(rows[7].cells[1], /Không đọc được giá trị hợp đồng “ba tỷ”/);
  await shot('a3-xem-truoc');
  await page.selectOption('#unit', '1000000'); await until(() => /Đơn vị anh vừa chọn/.test(document.querySelector('#preview .hd-unit')?.textContent || ''), 'đọc lại theo triệu đồng', 8000); rows = await previewRows();
  assert.equal(rows[0].cells[2], '18,65 triệu'); await page.selectOption('#unit', '1000000000'); await until(() => /18,65 tỷ/.test(document.querySelector('#preview tbody tr td:nth-child(3)')?.textContent || ''), 'đọc lại theo tỷ đồng', 8000);
  assert.equal(await take('them'), 'Đã nạp: thêm 5 hợp đồng. Danh sách hiện có 5 hợp đồng.'); assert.equal(await page.isVisible('#preview'), false);
  const saved = await contracts(), ke = saved.find((one) => /Đạ Ròn/.test(one.name)); assert.equal(saved.length, 5);
  assert.deepEqual({ ...ke, id: '', updatedAt: '' }, { id: '', name: 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', workType: 'ke-bo', price: 9_400_000_000, year: Y_KE, province: 'Lâm Đồng', note: '', windowYears: null, updatedAt: '', gates: { similar: 'chua', staff: 'chua', equip: 'chua', finance: 'chua' },
    owner: 'UBND xã Tân Lập', contractNo: '07/2022/HĐTC', doneDate: `${Y_KE}-12-20`, role: 'lien-danh', ownValue: 5_640_000_000, grade: 'IV', works: 'Kè đá hộc xây dài 620 m' });
  const list = await items(); assert.equal(list.length, 5);
  assert.equal(list.find((one) => /Đạ Ròn/.test(one)), `Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3 Kè bờ cấp IV Thành viên liên danh 9.400.000.000 đ (phần mình 5.640.000.000 đ) · hoàn thành 20/12/${Y_KE} · Lâm Đồng · UBND xã Tân Lập Số 07/2022/HĐTC · Hạng mục: Kè đá hộc xây dài 620 m`);
  assert.match(list.find((one) => /kênh N2/.test(one)), /năm \d{4} · Đắk Lắk.*Hoàn thành trước \d{4}: nhiều hồ sơ không còn tính/); assert.match(list.find((one) => /thôn 4/.test(one)), /Giao thông cấp IV Nhà thầu phụ 4\.100\.000\.000 đ/);
  assert.equal(await text('#count'), '(5)'); await shot('a3-da-nap');
});
await step('Nạp tệp do LibreOffice ghi: tiêu đề ở dòng 3 dưới một ô gộp, ngày kiểu Excel, trang Năng lực chung cập nhật luôn mã số thuế và doanh thu; liên danh chưa ghi phần mình làm thì được nhắc', async () => {
  await pick(FIXTURE); assert.match(await text('#preview .hd-sum'), /^Đọc được 2 hợp đồng từ tệp “bang-ke-hop-dong-libreoffice\.xlsx”, trang tính “Hợp đồng tương tự”, tiêu đề ở dòng 3\. 1 dòng cần xem lại, vẫn nạp\. Không tính 1 dòng tổng cộng\./);
  assert.equal(await page.isVisible('#unit'), false, 'tiêu đề cột đã ghi (đồng): không hỏi đơn vị');
  assert.match(await text('#preview .hd-general'), /Cập nhật luôn trang Năng lực công ty: Mã số thuế 5800123456 · Doanh thu bình quân 52 tỷ/);
  const rows = await previewRows(); assert.deepEqual(rows.map((row) => row.state), ['ok', 'warn']); assert.deepEqual(rows[0].cells.slice(0, 5), ['4', 'Sửa chữa, nâng cấp hồ chứa nước Đạ Tẻh & kênh chính <N1> 12/2022/HĐ-XD · Ban QLDA đầu tư xây dựng các công trình NN&PTNT tỉnh Lâm Đồng', '38,4 tỷ', '30/11/2023', 'Thủy lợi']);
  assert.match(rows[1].cells[1], /Liên danh mà chưa ghi phần công ty mình làm/);
  assert.equal(await take('them'), 'Đã nạp: thêm 2 hợp đồng. Danh sách hiện có 7 hợp đồng. Đã cập nhật trang Năng lực công ty.');
  const state = await send('GET_STATE'); assert.equal(state.settings.capability.taxCode, '5800123456'); assert.equal(state.settings.capability.avgRevenue, 52_000_000_000);
  assert.equal(state.pastContracts.find((one) => /Đạ Tẻh/.test(one.name)).doneDate, '2023-11-30'); assert.equal(state.pastContracts.find((one) => /Cát Tiên/.test(one.name)).signedDate, '2021-05-20', 'ngày gõ thành chữ 20/5/2021');
});
await step('Nạp lại đúng tệp cũ không thành hai lần; tệp sửa một con số thì chỉ hợp đồng đó được cập nhật', async () => {
  await pick(FILES.company); assert.equal(await take('them'), 'Đã nạp: thêm 0 hợp đồng, 5 hợp đồng đã có sẵn và không đổi. Danh sách hiện có 7 hợp đồng.');
  await pick(FILES.changed); assert.equal(await take('them'), 'Đã nạp: thêm 0 hợp đồng, cập nhật 1, 4 hợp đồng đã có sẵn và không đổi. Danh sách hiện có 7 hợp đồng.');
  assert.equal((await contracts()).find((one) => /Phú Hội/.test(one.name)).price, 12_500_000_000);
});
await step('Dán các dòng chép từ Excel: có dòng tiêu đề thì nhận cột và đơn vị triệu đồng; không có tiêu đề thì đoán cột và nói là đang đoán', async () => {
  await page.click('.hd-paste summary'); await page.fill('#paste', 'Tên gói thầu\tGiá trị (triệu đồng)\tNăm\nSửa chữa đập dâng Đạ Kho\t3.700\t2023'); await page.click('#read-paste');
  await until(() => !document.getElementById('preview').hidden, 'xem trước phần dán', 8000); assert.match(await text('#preview .hd-sum'), /^Đọc được 1 hợp đồng từ phần vừa dán, tiêu đề ở dòng 1\./);
  assert.deepEqual((await previewRows())[0].cells.slice(1, 4), ['Sửa chữa đập dâng Đạ Kho', '3,7 tỷ', '2023']); assert.match(await take('them'), /^Đã nạp: thêm 1 hợp đồng\. Danh sách hiện có 8 hợp đồng\./); assert.equal(await page.inputValue('#paste'), '');
  await page.fill('#paste', 'Nạo vét suối Đạ Bri đoạn qua xã Lộc An\t2.450.000.000\t2024\nGia cố kênh tiêu Tân Hà\t1.900.000.000\t2025'); await page.click('#read-paste'); await until(() => !document.getElementById('preview').hidden, 'xem trước phần dán', 8000);
  assert.match(await text('#preview'), /Không thấy dòng tiêu đề, phần mềm đang đoán cột theo nội dung/); assert.deepEqual((await previewRows()).map((row) => row.cells.slice(1, 4)), [['Nạo vét suối Đạ Bri đoạn qua xã Lộc An', '2,45 tỷ', '2024'], ['Gia cố kênh tiêu Tân Hà', '1,9 tỷ', '2025']]);
  assert.match(await take('them'), /^Đã nạp: thêm 2 hợp đồng\. Danh sách hiện có 10 hợp đồng\./);
  await page.fill('#paste', ''); await page.click('#read-paste'); assert.match(await said(), /^Chưa dán gì/);
});
await step('Tệp không đọc được: .xls kiểu cũ, PDF, tệp trên 8 MB đều được gọi đúng tên và chỉ cách làm; danh sách không đổi', async () => {
  for (const [file, match] of [[FILES.xls, /Đây là tệp \.xls kiểu cũ hoặc tệp Excel có đặt mật khẩu\. Mở tệp bằng Excel, chọn Lưu thành \(Save As\), kiểu Excel Workbook \(\.xlsx\)/], [FILES.pdf, /Đây là tệp PDF\. Phần mềm nạp bảng kê từ tệp Excel \.xlsx hoặc \.csv\./], [FILES.huge, /Tệp “rat-nang\.xlsx” nặng 8,0 MB, phần mềm chỉ đọc tệp tới 8 MB/]]) {
    await page.setInputFiles('#file', file); await until((source) => new RegExp(source).test(document.getElementById('alert').textContent), `câu báo cho ${path.basename(file)}`, 15000, match.source);
    assert.match(await page.getAttribute('#alert', 'class'), /error/); assert.equal(await page.isVisible('#preview'), false);
  }
  assert.equal((await contracts()).length, 10);
});
await step('Thay cả danh sách: hỏi lại trước khi xoá, bấm Thôi thì giữ nguyên, đồng ý thì danh sách chỉ còn hợp đồng trong tệp', async () => {
  await pick(FILES.one); await page.click('#preview [data-take="thay"]'); assert.match(await text('#replace-ask'), /^Danh sách đang có 10 hợp đồng\. Thay cả danh sách thì hợp đồng nào không có trong tệp sẽ bị xoá\. Thay bằng 1 hợp đồng trong tệp Thôi$/); await shot('a8-hoi-lai');
  await page.click('#preview [data-take="thoi"]'); assert.equal(await page.isVisible('#replace-ask'), false); assert.equal((await contracts()).length, 10);
  await page.click('#preview [data-take="thay"]'); assert.equal(await take('thay-chac'), 'Đã nạp: thêm 0 hợp đồng, cập nhật 1, xoá 9 hợp đồng không có trong tệp. Danh sách hiện có 1 hợp đồng.');
  assert.deepEqual((await contracts()).map((one) => [one.name, one.price]), [['Trạm bơm điện Phú Hội', 12_000_000_000]]);
  await pick(FILES.company); await take('them'); await pick(FIXTURE); await page.uncheck('#take-general'); await take('them'); assert.equal((await contracts()).length, 7);
});
await step('Xuất danh sách ra Excel rồi nạp lại chính tệp đó: đọc lại đúng từng hợp đồng, không thêm, không đổi gì', async () => {
  const file = await download('#export'); assert.match(await said(), /^Đã xuất 7 hợp đồng ra Excel/);
  const book = readXlsx(new Uint8Array(fs.readFileSync(file))), got = readContractSheets(book.sheets), saved = await contracts(), same = (one) => [one.name, one.workType, one.price, one.ownValue || 0, one.role || '', one.doneDate || '', one.year, one.grade || '', one.owner || '', one.contractNo || '', one.province, one.works || '', one.signedDate || ''].join(' | ');
  assert.equal(got.ok, true, got.message); assert.deepEqual(got.rows.map((row) => same(row.contract)).sort(), saved.map(same).sort());
  assert.deepEqual(got.general, { taxCode: '5800123456', avgRevenue: 52_000_000_000 });
  await pick(write('Hop-dong-tuong-tu.xlsx', fs.readFileSync(file))); assert.equal(await page.isVisible('#unit'), false); await page.uncheck('#take-general'); assert.equal(await take('them'), 'Đã nạp: thêm 0 hợp đồng, 7 hợp đồng đã có sẵn và không đổi. Danh sách hiện có 7 hợp đồng.');
});
await step('Gõ tay một hợp đồng liên danh: giá gõ “40,2 tỷ” vẫn nhận, ô Phần công ty mình làm chỉ hiện khi chọn liên danh; Sửa rồi lưu lại không thành hai dòng; số tiền gõ sai thì báo, không lưu', async () => {
  await page.click('#manual summary'); await page.fill('#name', 'Nâng cấp hồ chứa nước Đạ Quyn'); await page.selectOption('#grade', 'II'); await page.fill('#price', 'bốn mươi tỷ'); await page.click('#save');
  assert.match(await said(), /^Không đọc được số tiền ở ô Giá hợp đồng/); assert.equal((await contracts()).length, 7);
  await page.fill('#price', '40,2 tỷ'); assert.equal(await page.isVisible('#own-box'), false); await page.selectOption('#role', 'lien-danh'); assert.equal(await page.isVisible('#own-box'), true); await page.fill('#ownValue', '24.120.000.000'); await page.fill('#doneDate', `${Y_LON}-05-20`); await page.fill('#works', 'Đập đất, tràn xả lũ');
  await page.click('#save'); await until(() => document.getElementById('alert').textContent === 'Đã lưu.', 'lưu xong', 8000);
  // Trang báo “Đã lưu.” rồi mới hỏi lại nền để vẽ danh sách: phải chờ dòng mới hiện ra, đọc ngay thì trên máy đang bận còn thấy 7 dòng (đã gặp ngày 28/12/2026).
  await until(() => document.querySelectorAll('#list .row-item').length === 8, 'hợp đồng vừa gõ hiện trong danh sách', 8000);
  let list = await items(); assert.equal(list.length, 8); assert.match(list.find((one) => /Đạ Quyn/.test(one)), /^Nâng cấp hồ chứa nước Đạ Quyn Thủy lợi cấp II Thành viên liên danh 40\.200\.000\.000 đ \(phần mình 24\.120\.000\.000 đ\) · hoàn thành 20\/05\/\d{4} Hạng mục: Đập đất, tràn xả lũ$/);
  await page.locator('#list .row-item', { hasText: 'Đạ Quyn' }).locator('[data-edit]').click(); assert.equal(await page.inputValue('#name'), 'Nâng cấp hồ chứa nước Đạ Quyn'); assert.equal(await page.inputValue('#ownValue'), '24120000000'); assert.equal(await text('#save'), 'Lưu thay đổi');
  await page.selectOption('#role', ''); assert.equal(await page.isVisible('#own-box'), false); await page.click('#save'); await until(() => [...document.querySelectorAll('#list .row-item')].some((row) => /Đạ Quyn/.test(row.textContent) && !/liên danh/.test(row.textContent)), 'lưu thay đổi xong', 8000);
  list = await items(); assert.equal(list.length, 8, 'sửa rồi lưu không thành hai dòng'); assert.match(list.find((one) => /Đạ Quyn/.test(one)), /^Nâng cấp hồ chứa nước Đạ Quyn Thủy lợi cấp II 40\.200\.000\.000 đ · hoàn thành 20\/05\/\d{4}/);
  await page.locator('#list .row-item', { hasText: 'Đạ Quyn' }).locator('[data-del]').click(); await until(() => document.querySelectorAll('#list .row-item').length === 7, 'xoá xong', 8000);
});
await step('Bảng kê kiểu nhà thầu hay làm: tiêu đề hai dòng có ô gộp được ghép lại, đơn vị lấy theo dòng “Đơn vị tính”, dòng đánh số cột và hai dòng mục I, II không thành hợp đồng; hợp đồng “Đang thi công” không làm ra con số ở bảng sức, sửa lại ghi ngày hoàn thành thì có', async () => {
  await pick(MERGED); const head = await text('#preview .hd-sum');
  assert.match(head, /^Đọc được 4 hợp đồng từ tệp “bang-ke-xlsxwriter-o-gop\.xlsx”, trang tính “Năng lực”, tiêu đề ở dòng 4\./); assert.match(head, /1 dòng cần xem lại, vẫn nạp\. Không tính 1 dòng tổng cộng, 2 dòng mục chia nhóm, 1 dòng đánh số cột\./);
  assert.match(await text('#preview'), /Tiêu đề của bảng nằm trên hai dòng \(dòng 4 và 5\): phần mềm ghép ô trên với ô dưới để nhận cột\./);
  assert.match(await text('#preview .hd-cols'), /Giá trị hợp đồng: Tổng giá trị.*Giá trị hợp đồng: Phần nhà thầu thực hiện.*Thời gian thực hiện: Hoàn thành.*Cột không dùng: Thời gian thực hiện: Khởi công/s);
  assert.equal(await page.inputValue('#unit'), '1000000'); assert.match(await text('#preview .hd-unit'), /Theo dòng “Đơn vị tính: triệu đồng” ghi phía trên bảng\. Sai thì chọn lại\./);
  const rows = await previewRows(); assert.deepEqual(rows.map((row) => [row.cells[0], row.state, row.cells[2], row.cells[3]]), [['8', 'ok', '18,65 tỷ', '30/06/2024'], ['9', 'ok', '9,4 tỷ phần mình 5,64 tỷ', '20/12/2022'], ['10', 'warn', '12 tỷ', ''], ['12', 'ok', '4,1 tỷ', '10/11/2023']]);
  assert.match(rows[2].cells[1], /Ô thời gian ghi “Đang thi công”: hợp đồng đang làm\. Hồ sơ thường chỉ tính hợp đồng đã xong, nên chưa lấy hợp đồng này để báo gói vừa sức\./); assert.match(rows[1].cells[4], /Thành viên liên danh/); await shot('a10-o-gop');
  await page.click('#preview [data-take="thay"]'); await take('thay-chac'); const saved = await contracts(); assert.deepEqual(saved.map((one) => [one.name, one.price, one.ownValue || 0, one.ongoing || false]).sort(), [['Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', 9_400_000_000, 5_640_000_000, false], ['Sửa chữa, nâng cấp hồ chứa nước Suối Đá', 18_650_000_000, 0, false], ['Trạm bơm điện Phú Hội', 12_000_000_000, 0, true], ['Đường giao thông nông thôn thôn 4 xã Tân Lập', 4_100_000_000, 0, false]].sort());
  // Danh sách và bảng sức: hợp đồng đang thi công được nói rõ, và loại việc trạm bơm chưa có con số.
  const pump = () => page.$$eval('#capacity table.hd-table tbody tr', (list) => list.map((row) => [...row.cells].map((cell) => cell.innerText.replace(/\s+/g, ' ').trim())).find((row) => row[0] === 'Trạm bơm'));
  assert.match((await items()).find((one) => /Phú Hội/.test(one)), /^Trạm bơm điện Phú Hội Thủy lợi 12\.000\.000\.000 đ · đang thi công · .*Đang thi công: hồ sơ thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn, nên chưa lấy hợp đồng này để báo gói vừa sức\./);
  assert.deepEqual((await pump()).slice(1), ['1', 'Mới có hợp đồng chưa xong: Trạm bơm điện Phú Hội · 12 tỷ · đang thi công', '–', '–']);
  assert.match(await text('#capacity'), /Dòng ghi “mới có hợp đồng chưa xong” chưa có con số: hồ sơ mời thầu thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn\. Hợp đồng xong rồi thì sửa lại, ghi ngày hoàn thành và bỏ dấu chọn Đang thi công\./); await shot('a11-dang-thi-cong');
  // Sửa bằng ô gõ tay: ô chọn Đang thi công đang được đánh dấu; bỏ dấu, ghi ngày hoàn thành thì hợp đồng được tính.
  await page.locator('#list .row-item', { hasText: 'Phú Hội' }).locator('[data-edit]').click(); assert.equal(await page.isChecked('#ongoing'), true); assert.equal(await page.isDisabled('#doneDate'), true, 'đang thi công thì ô ngày hoàn thành bị khoá');
  await page.uncheck('#ongoing'); assert.equal(await page.isDisabled('#doneDate'), false); await page.fill('#doneDate', `${new Date().getFullYear() - 1}-09-15`); await page.click('#save'); await until(() => [...document.querySelectorAll('#list .row-item')].some((row) => /Phú Hội/.test(row.textContent) && /hoàn thành 15\/09\//.test(row.textContent)), 'lưu ngày hoàn thành xong', 8000);
  assert.equal((await contracts()).find((one) => /Phú Hội/.test(one.name)).ongoing, undefined); assert.deepEqual((await pump()).slice(3), ['24 tỷ', '30 tỷ']); assert.doesNotMatch(await text('#capacity'), /mới có hợp đồng chưa xong/);
  // Và ngược lại: đánh dấu Đang thi công thì ngày hoàn thành bị bỏ, hợp đồng lại không được tính.
  await page.locator('#list .row-item', { hasText: 'Phú Hội' }).locator('[data-edit]').click(); assert.equal(await page.isChecked('#ongoing'), false); await page.check('#ongoing'); assert.equal(await page.isDisabled('#doneDate'), true); await page.click('#save');
  await until(() => [...document.querySelectorAll('#list .row-item')].some((row) => /Phú Hội/.test(row.textContent) && /đang thi công/.test(row.textContent)), 'lưu Đang thi công xong', 8000);
  const again = (await contracts()).find((one) => /Phú Hội/.test(one.name)); assert.deepEqual([again.ongoing, again.doneDate], [true, undefined]); assert.deepEqual((await pump()).slice(3), ['–', '–']);
});

console.log('■ PHẦN B — sức của công ty, tự tìm gói hợp năng lực');
let PLAN = null;
await step('Bảng “Sức của công ty” khớp phép tính trên bảng kê: hợp đồng lớn nhất còn tính của từng loại việc, giá gói dự một mình được; hợp đồng cũ và hợp đồng liên danh được nói rõ', async () => {
  await pick(FILES.hunt); await page.click('#preview [data-take="thay"]'); await take('thay-chac'); assert.equal((await contracts()).length, 5);
  const own = (await send('GET_NEEDS', { own: true })).own, capacity = capacityOf(own); assert.equal(own.contracts.length, 5);
  const rows = await page.$$eval('#capacity table.hd-table tbody tr', (list) => list.map((row) => [...row.cells].map((cell) => cell.innerText.replace(/\s+/g, ' ').trim())));
  assert.deepEqual(rows.map((row) => [row[0], row[1], row[3], row[4]]), capacity.groups.map((one) => [one.label[0].toLocaleUpperCase('vi-VN') + one.label.slice(1), String(one.count), one.best ? moneyShort(one.alone) : '–', one.best ? moneyShort(one.near) : '–']));
  const by = Object.fromEntries(rows.map((row) => [row[0], row]));
  assert.deepEqual(by['Hồ chứa'].slice(1), ['1', `Sửa chữa, nâng cấp hồ chứa nước Suối Đá · 12 tỷ · 30/06/${Y_HO}`, '24 tỷ', '30 tỷ']); assert.deepEqual(by['Kè'].slice(1), ['1', `Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3 · 5,64 tỷ · 20/12/${Y_KE}`, '11,28 tỷ', '14,1 tỷ'], 'liên danh: tính phần mình làm');
  assert.match(by['Kênh mương'][2], /^Đều xong trước 01\/01\/\d{4}\. Lớn nhất: Kiên cố hoá kênh N2 xã Tân Lập · 7,2 tỷ · \d{4}$/); assert.equal(by['Kênh mương'][3], '–');
  // Đập là thân của hồ nên vẫn có con số. Khoan phụt chỉ ghi ở ô Hạng mục chính của hợp đồng hồ chứa: nêu tên hợp đồng, KHÔNG ra con số, và có câu chỉ cách khai để có số.
  assert.deepEqual(by['Đập'].slice(1), by['Hồ chứa'].slice(1)); assert.deepEqual(by['Khoan phụt'].slice(1), ['1', `Mới có ở dạng một phần việc trong: Sửa chữa, nâng cấp hồ chứa nước Suối Đá · 12 tỷ · 30/06/${Y_HO}`, '–', '–']);
  assert.match(await text('#capacity'), /Dòng ghi “mới có ở dạng một phần việc” chưa có con số: loại việc đó nằm trong một hợp đồng mà việc chính là loại khác, và bảng kê không ghi phần đó bao nhiêu tiền\. Muốn có con số thì khai thêm một dòng riêng cho phần việc đó, ghi đúng giá trị của nó\./);
  assert.match(await text('#capacity'), /Tính trên 5 hợp đồng tự khai\. Chỉ tính hợp đồng hoàn thành từ 01\/01\/\d{4} \(5 năm gần đây\); hợp đồng liên danh tính theo phần công ty mình làm\./);
  assert.match(await text('#capacity'), /khoảng 50% giá trị phần xây lắp của gói, có nơi 40%–50% \(ghi chú 13 của Mẫu 3A kèm Thông tư 79\/2025\/TT-BTC, theo Báo Đấu thầu trích lại; phần mềm chưa đối chiếu bản gốc thông tư\)/); await shot('b1-suc');
});
await step('Tạo bộ săn từ bảng kê: các cụm rút từ tên và hạng mục chính của hợp đồng, bốn cụm một bộ, tỉnh lấy từ nơi đã làm; bấm lần nữa là cập nhật chứ không thành bốn bộ', async () => {
  PLAN = suggestHunts(await contracts(), { province: 'Lâm Đồng', time: '06:10' });
  assert.deepEqual(PLAN.hunts.map((hunt) => hunt.criteria.keyword), ['đập, hồ chứa, khoan phụt, trạm bơm', 'kênh mương, kè, đường giao thông, thủy lợi']);
  assert.equal(await page.inputValue('#auto-province'), 'Lâm Đồng, Đắk Lắk', 'tỉnh làm nhiều đứng trước');
  // Gõ từng phím như người dùng: khung không được vẽ lại ô đang gõ (con trỏ nhảy mất), chỉ danh sách bộ săn bên dưới đổi theo.
  await page.click('#auto-province'); await page.keyboard.press('Control+A'); await page.keyboard.type('Lâm Đồng'); assert.equal(await page.evaluate(() => document.activeElement.id), 'auto-province', 'đang gõ mà mất con trỏ');
  await page.keyboard.press('Tab'); assert.equal(await page.evaluate(() => document.activeElement.id), 'auto-time', 'bấm Tab phải sang ô giờ'); await page.keyboard.press('Control+A'); await page.keyboard.type('06:10');
  await until(() => /06:25 mỗi ngày · Lâm Đồng/.test(document.querySelector('#auto .hd-hunts')?.textContent || ''), 'danh sách bộ săn đổi theo', 8000);
  await page.keyboard.press('Control+A'); await page.keyboard.type('25:99'); await page.keyboard.press('Tab'); assert.equal(await page.inputValue('#auto-time'), '06:10', 'giờ gõ sai dạng thì trả về giờ cũ');
  assert.deepEqual(await page.$$eval('#auto .hd-hunts li b', (list) => list.map((one) => one.textContent)), PLAN.hunts.map((hunt) => hunt.name)); assert.match(await text('#auto'), /Chưa nối Telegram nên bộ săn vẫn chạy nhưng chưa nhắn được/); assert.equal(await text('#auto-make'), 'Tạo 2 bộ săn');
  await page.click('#auto-make'); await until(() => /^Đã lưu 2 bộ săn/.test(document.getElementById('alert').textContent), 'lưu bộ săn', 15000); assert.equal(await said(), 'Đã lưu 2 bộ săn, chạy lúc 06:10, 06:25 mỗi ngày. Muốn xem ngay thì mở trang Bộ săn, bấm Chạy ngay.');
  let saved = await hunts(); assert.deepEqual(saved.map((hunt) => [hunt.name, hunt.kind, hunt.fit, hunt.telegram, hunt.times.join(), hunt.criteria.keyword, hunt.criteria.side, hunt.criteria.category, hunt.criteria.days]).sort(), PLAN.hunts.map((hunt) => [hunt.name, 'words', 'vua', true, hunt.times.join(), hunt.criteria.keyword, 'chua', 'XL', 365]).sort());
  assert.match(saved[0].criteria.province, /Lâm Đồng/); assert.equal(await text('#auto-make'), 'Cập nhật 2 bộ săn'); assert.match(await text('#auto .hd-hunts'), /đã có, sẽ cập nhật/);
  await page.click('#auto-make'); await until(() => /^Đã lưu 2 bộ săn/.test(document.getElementById('alert').textContent), 'lưu bộ săn', 15000); saved = await hunts(); assert.equal(saved.length, 2); await shot('b2-tu-tim');
});
await step('Trang Bộ săn: bộ vừa tạo ghi rõ “chỉ gói vừa sức công ty”; sửa bộ săn thấy ô Xét năng lực công ty, đổi sang “ghi mức hợp” thì lưu đúng', async () => {
  await open('hunts.html'); const first = page.locator('#hunt-list .row-item', { hasText: PLAN.hunts[0].name }), second = page.locator('#hunt-list .row-item', { hasText: PLAN.hunts[1].name });
  assert.match(await first.innerText(), /“đập, hồ chứa, khoan phụt, trạm bơm” · .*Lâm Đồng · chỉ gói chưa mở thầu · chỉ gói vừa sức công ty/);
  await second.locator('[data-edit]').click(); assert.equal(await page.inputValue('#fit'), 'vua'); assert.deepEqual(await page.$$eval('#fit option', (list) => list.map((one) => one.textContent)), ['Không xét năng lực công ty', 'Ghi mức hợp với năng lực vào từng gói', 'Chỉ báo gói vừa sức công ty mình']);
  await page.selectOption('#fit', 'ghi'); await page.click('#hunt-form button[type="submit"]'); await until(() => /Đã lưu bộ săn/.test(document.getElementById('alert').textContent), 'lưu bộ săn', 10000);
  assert.equal((await hunts()).find((hunt) => hunt.name === PLAN.hunts[1].name).fit, 'ghi'); assert.match(await second.innerText(), /ghi mức hợp năng lực/);
  await page.selectOption('#kind', 'tbmt'); assert.equal(await page.isVisible('#fit'), false, 'chỉ bộ săn theo từ gợi ý mới có ô này');
});
const own = async () => (await send('GET_NEEDS', { own: true })).own;
await step('Bộ săn “chỉ gói vừa sức”: tin đầu chỉ có gói vừa sức và sát ngưỡng, mỗi gói một dòng nói so với hợp đồng nào; gói lớn hơn sức không có trong tin, và tin nói đã bỏ mấy gói', async () => {
  await mock('telegram/setup', { token: TOKEN, chats: [ME] }); assert.equal((await send('UPDATE_SETTINGS', { telegramEnabled: true, telegramBotToken: TOKEN, telegramChatId: String(ME) })).ok, true);
  const from = await count(), hunt = await runHunt(PLAN.hunts[0].name); assert.equal(hunt.lastStatus, 'SUCCESS', hunt.lastMessage);
  const told = keep('tin-b4-luot-dau', await arrives(from, /Đã bật tự tìm/, 'của lượt đầu'));
  // Telegram giả giữ cả hai: `text` là chữ người nhận thấy (đã bỏ thẻ), `html` là nguyên văn phần mềm gửi.
  const sent = (await phone()).sent.slice(from), html = sent.map((one) => one.html).join('\n\n');
  assert.match(told, /^✅ Đã bật tự tìm: Hợp năng lực: đập, hồ chứa, khoan phụt, trạm bơm\n“đập, hồ chứa, khoan phụt, trạm bơm” ở Lâm Đồng, chạy lúc 06:10 mỗi ngày\.\nHiện có 4 gói: 4 chưa mở\./); assert.match(html, /^✅ <b>Đã bật tự tìm: Hợp năng lực: đập, hồ chứa, khoan phụt, trạm bơm<\/b>/);
  assert.match(told, /\n\nChỉ báo gói vừa sức hoặc sát ngưỡng, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ\. Không báo 2 gói chưa mở lớn hơn sức một mình; xem đủ ở trang Tìm theo từ gợi ý\.$/); assert.match(html, /<i>Chỉ báo gói vừa sức hoặc sát ngưỡng, [^<]+<\/i>$/, 'câu chú thích in nghiêng, đứng cuối tin');
  // Hợp đồng hồ chứa lớn nhất còn tính là 12 tỷ: gói hồ chứa 4,85 tỷ vừa sức; gói cống 7,9 tỷ, gói khoan phụt 12,2 tỷ và gói kênh 27,3 tỷ của hồ Sông Lúa sát ngưỡng; gói 38,4 tỷ và 31,9 tỷ lớn hơn sức.
  assert.match(told, /hồ chứa nước Lộc Thắng[\s\S]*?🎯 Vừa sức: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/\d{4}\), bằng 247% giá gói\./);
  // Gói khoan phụt 12,2 tỷ: khoan phụt chỉ là một hạng mục của hợp đồng hồ chứa 12 tỷ. Cả hợp đồng thì bằng 98%, nhưng phần khoan phụt bao nhiêu tiền thì bảng kê không ghi: sát ngưỡng, KHÔNG phải vừa sức.
  const drill = told.slice(told.indexOf('Khoan phụt, xử lý thấm thân đập')).split('\n\n')[0];
  assert.match(drill, /\n⚖️ Mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/\d{4}\), bằng 98% giá gói, nhưng việc chính của hợp đồng đó là hồ chứa, khoan phụt chỉ là một phần trong đó: hồ sơ chỉ tính riêng phần khoan phụt thì có thể không đủ\. Đọc Chương III rồi hãy quyết\.\n/); assert.doesNotMatch(drill, /🎯/);
  // Gói cống lấy nước 7,9 tỷ của hồ Cây Dầu là gói CỐNG: chữ "hồ" đứng sau chỉ nói cống nằm ở đâu. Mình chưa có hợp đồng cống, hợp đồng hồ chứa 12 tỷ là khác loại việc: sát ngưỡng, không phải vừa sức.
  const sluice = told.slice(told.indexOf('Thay thế cống lấy nước hồ Cây Dầu')).split('\n\n')[0];
  assert.match(sluice, /\n⚖️ Chưa có hợp đồng đúng loại việc \(cống\)\. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/\d{4}\), bằng 151% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu\.\n/); assert.doesNotMatch(sluice, /🎯/);
  // Gói kênh 27,3 tỷ của dự án hồ Sông Lúa là gói KÊNH: hợp đồng kênh của mình xong năm 2019 đã quá hạn tính, hợp đồng hồ chứa 12 tỷ (43%) chỉ là khác loại việc.
  assert.match(told, /Xây lắp hệ thống kênh[\s\S]*?⚖️ Hợp đồng đúng loại việc \(kênh mương\) của mình đều xong trước \d{4}\. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/\d{4}\), bằng 43% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu\./);
  assert.doesNotMatch(told, /Tân Hòa|Tân Rai|Nâng cấp tràn xả lũ/, 'gói 38,4 tỷ và 31,9 tỷ lớn hơn sức: không có trong tin'); assert.doesNotMatch(told, /🤝|Lớn hơn sức/);
  assert.match(hunt.lastMessage, /Lượt đầu, đã ghi sổ để lượt sau chỉ báo gói mới, đã nhắn Telegram\. Không báo 2 gói chưa mở lớn hơn sức một mình\./);
  // Phép tính trên màn hình và trong tin là một: chấm lại bằng đúng dữ liệu công ty.
  const mine = await own(), fit = fitOf({ name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', price: 38_400_000_000 }, mine); assert.equal(fit.state, 'lon'); assert.equal(Math.floor(fit.ratio * 100), 31);
  return hunt.lastMessage;
});
await step('Khai thêm một hợp đồng hồ chứa 45 tỷ: lượt sau báo đúng hai gói từng bị bỏ như gói mới, nay vừa sức; gói đã báo không lặp lại', async () => {
  await open('contracts.html'); await pick(FILES.big); assert.match(await take('them'), /^Đã nạp: thêm 1 hợp đồng\. Danh sách hiện có 6 hợp đồng\./);
  assert.equal((await page.$$eval('#capacity table.hd-table tbody tr', (list) => list.map((row) => row.innerText.replace(/\s+/g, ' ').trim()))).find((row) => /^Hồ chứa/.test(row)), `Hồ chứa 2 Nâng cấp hồ chứa nước Đạ Quyn · 45 tỷ · 20/05/${Y_LON} 90 tỷ 112,5 tỷ`);
  const from = await count(), hunt = await runHunt(PLAN.hunts[0].name); assert.equal(hunt.lastStatus, 'SUCCESS', hunt.lastMessage);
  const told = keep('tin-b5-khai-them', await arrives(from, /tin mới/, 'các gói nay vừa sức'));
  assert.match(told, /^🔔 Hợp năng lực: đập, hồ chứa, khoan phụt, trạm bơm: 2 tin mới\n/); assert.match(told, /\nMỚI MỜI THẦU \(2\)\n/);
  assert.match(told, /hồ chứa nước Tân Hòa[\s\S]*?🎯 Vừa sức: mình có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ \(5\/\d{4}\), bằng 117% giá gói\./); assert.match(told, /Nâng cấp tràn xả lũ hồ chứa[\s\S]*?🎯 Vừa sức: mình có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ \(5\/\d{4}\), bằng 141% giá gói\./);
  assert.doesNotMatch(told, /Lộc Thắng|Khoan phụt, xử lý thấm|Xây lắp hệ thống kênh/, 'gói đã báo ở lượt đầu không lặp lại'); assert.doesNotMatch(told, /Không báo \d+ gói/, 'không còn gói nào bị bỏ');
  const again = await count(), quiet = await runHunt(PLAN.hunts[0].name); assert.equal(quiet.lastStatus, 'SUCCESS'); await page.waitForTimeout(1500); assert.equal(await count(), again, 'chạy lại ngay, không có gì mới thì không nhắn');
});
await step('Trang Tìm theo từ gợi ý: mỗi gói chưa mở có một dòng mức hợp ghi rõ là ước lượng và so với hợp đồng nào; gói đã mở thầu thì không có; xoá hợp đồng lớn đi rồi quay lại trang, dòng đó đổi theo', async () => {
  await open('discover.html'); await page.fill('#words', 'hồ chứa'); await page.fill('#province', 'Tỉnh Lâm Đồng'); await page.keyboard.press('Escape'); await page.click('#go');
  await until(() => document.querySelectorAll('.pk-card').length >= 4 && document.getElementById('run').hidden && !document.getElementById('go').disabled, 'kết quả tìm', 60000);
  const cards = () => page.$$eval('.pk-card', (list) => list.map((card) => ({ title: card.querySelector('h3').innerText.trim(), badge: card.querySelector('.dc-badge').innerText.trim(), fit: card.querySelector('.pk-fit')?.dataset.fit || '', tone: card.querySelector('.pk-fit')?.dataset.tone || '', text: card.querySelector('.pk-fit')?.innerText.replace(/\s+/g, ' ').trim() || '' })));
  await until(() => document.querySelectorAll('.pk-fit').length > 0, 'dòng mức hợp trên thẻ gói', 15000);
  // Đang xem cả hai nhóm (mỗi nhóm vài gói đứng đầu): gói đã mở thầu không có dòng mức hợp.
  let list = await cards(); const of = (name) => list.find((card) => card.title.includes(name)); const opened = list.filter((one) => /^Đã |^Chờ kết quả/.test(one.badge)); assert.ok(opened.length >= 1, JSON.stringify(list.map((card) => card.badge)));
  for (const card of opened) assert.equal(card.fit, '', `gói đã mở thầu không chấm: ${card.title}`);
  // Mở cả nhóm Chưa mở thầu để thấy đủ sáu gói.
  await page.click('.pk-side-head[data-side="chua"]'); await until(() => document.querySelectorAll('#packs .pk-card').length >= 6, 'cả nhóm chưa mở thầu', 15000); list = await cards(); assert.equal(list.length, 6, JSON.stringify(list.map((card) => card.title)));
  // Sáu hợp đồng đang khai, lớn nhất là hồ chứa Đạ Quyn 45 tỷ.
  assert.deepEqual([of('Tân Hòa').fit, of('Tân Hòa').tone], ['vua', 'good']); assert.match(of('Tân Hòa').text, /^🎯 ƯỚC LƯỢNG Vừa sức: mình có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ \(5\/\d{4}\), bằng 117% giá gói\.$/i);
  assert.equal(of('Lộc Thắng').fit, 'vua'); assert.equal(list.filter((card) => card.fit).length, 6, 'sáu gói chưa mở, gói nào cũng có điều để nói');
  // Ảnh chụp đúng vùng danh sách gói (trang dài, ảnh cả màn hình chỉ thấy khung tìm).
  const shotCards = async (name) => { if (SHOTS) await page.locator('#packs').screenshot({ path: path.join(SHOTS, `${name}.png`), timeout: 8000 }).catch(() => console.log(`       (không chụp được ảnh ${name})`)); };
  await shotCards('b5b-tim-goi-y'); for (const [width, height] of [[1366, 860], [400, 800]]) await fits(width, height); await shotCards('b5b-tim-goi-y-400'); await page.setViewportSize({ width: 1366, height: 860 });
  // Xoá hợp đồng 45 tỷ ở phần nền (như vừa sửa ở thẻ khác), quay lại thẻ này: gói Tân Hòa thành "lớn hơn sức", không cần tìm lại.
  const big = (await contracts()).find((one) => /Đạ Quyn/.test(one.name)); assert.equal((await send('DELETE_CONTRACT', { id: big.id })).ok, true);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
  await until(() => [...document.querySelectorAll('.pk-card')].find((card) => card.querySelector('h3').innerText.includes('Tân Hòa'))?.querySelector('.pk-fit')?.dataset.fit === 'lon', 'dòng mức hợp đổi theo bảng kê', 15000);
  list = await cards(); assert.deepEqual([of('Tân Hòa').fit, of('Tân Hòa').tone], ['lon', 'warn']); assert.match(of('Tân Hòa').text, /Lớn hơn sức một mình: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/\d{4}\), bằng 31% giá gói\. Đi liên danh thì nhận được tới khoảng 62% gói\.$/);
  // Khai lại để các bước sau chạy với đủ sáu hợp đồng.
  await open('contracts.html'); await pick(FILES.big); assert.match(await take('them'), /^Đã nạp: thêm 1 hợp đồng\. Danh sách hiện có 6 hợp đồng\./);
});
await step('Bộ săn “ghi mức hợp”: gói nào cũng báo, gói lớn hơn sức ghi rõ đi liên danh nhận được tới bao nhiêu phần trăm; gói kè so với hợp đồng kè trước, hợp đồng hồ chứa chỉ là “khác loại việc”', async () => {
  const from = await count(), hunt = await runHunt(PLAN.hunts[1].name); assert.equal(hunt.lastStatus, 'SUCCESS', hunt.lastMessage);
  const told = keep('tin-b6-ghi-muc-hop', await arrives(from, /Đã bật tự tìm/, 'của bộ săn thứ hai'));
  assert.match(told, /\n\nMỗi gói chưa mở có một dòng mức hợp, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ\.$/); assert.doesNotMatch(told, /Không báo \d+ gói/);
  // Kè Đạ Lây 22,5 tỷ: hợp đồng kè của mình (phần liên danh 5,64 tỷ) mới 25%; hợp đồng hồ chứa 45 tỷ đủ cỡ nhưng khác loại việc.
  assert.match(told, /Thi công xây dựng kè và đường dẫn[\s\S]*?⚖️ Đúng loại việc \(kè\) mình có “Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3”, 5,64 tỷ \(12\/\d{4}\), bằng 25% giá gói\. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ \(5\/\d{4}\), bằng 200% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu\./);
  // Gói kênh: hợp đồng kênh của mình đã quá hạn tính, chỉ có hợp đồng hồ chứa là khác loại việc.
  assert.match(told, /Kênh tưới khu số \d+[\s\S]*?⚖️ Hợp đồng đúng loại việc \(kênh mương\) của mình đều xong trước \d{4}\. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ \(5\/\d{4}\), bằng \d+% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu\./);
  // Đường liên xã 52,1 tỷ: hợp đồng đường của mình 4,1 tỷ, bằng 7%.
  assert.match(told, /đường giao thông liên xã Hòa Ninh[\s\S]*?🤝 Lớn hơn sức một mình: mình có “Đường giao thông nông thôn thôn 4 xã Tân Lập”, 4,1 tỷ \(11\/\d{4}\), bằng 7% giá gói\. Đi liên danh thì nhận được tới khoảng 15% gói\./);
  return hunt.lastMessage;
});
await step('Chưa khai hợp đồng nào mà bật xét năng lực: tin nói rõ là chưa khai nên chưa chấm được, và không bỏ gói nào', async () => {
  for (const one of await contracts()) await send('DELETE_CONTRACT', { id: one.id }); assert.equal((await contracts()).length, 0);
  assert.equal((await send('UPDATE_SETTINGS', { capability: {} })).ok, true);
  const saved = await send('SAVE_HUNT', { name: 'Chưa khai gì', kind: 'words', enabled: true, telegram: true, times: ['07:00'], fit: 'vua', criteria: { keyword: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, side: 'chua' } }); assert.equal(saved.ok, true, saved.message);
  const from = await count(), hunt = await runHunt('Chưa khai gì'); assert.equal(hunt.lastStatus, 'SUCCESS', hunt.lastMessage); const told = keep('tin-b7-chua-khai', await arrives(from, /Đã bật tự tìm: Chưa khai gì/, 'của bộ săn chưa có bảng kê'));
  assert.match(told, /Bộ săn này xét năng lực công ty nhưng chưa có hợp đồng tương tự nào được khai, nên chưa chấm được mức hợp\. Khai ở trang Năng lực công ty › Hợp đồng tương tự\./);
  assert.match(told, /Tân Hòa/, 'chưa khai gì thì không bỏ gói nào'); assert.doesNotMatch(told, /🎯|⚖️|🤝/); assert.match(hunt.lastMessage, /Chưa khai hợp đồng tương tự nên chưa chấm được mức hợp\./);
  await open('contracts.html'); assert.equal(await page.isVisible('#capacity'), false); assert.equal(await page.isVisible('#auto'), false);
});

console.log('■ PHẦN C — nhân sự chủ chốt, thiết bị thi công (4.35.0)');
await step('Trang Năng lực công ty khi chưa khai người, máy: hai danh sách trống kèm lời chỉ cách khai, khung giấy tờ chưa hiện, nút Xuất bị khoá; bảng “các gói đã đọc” nói là chưa có gói nào', async () => {
  await open('capability.html'); await until(() => !document.getElementById('demand').hidden, 'khung các gói đã đọc', 8000);
  assert.match(await text('#people-list'), /^Chưa khai ai\. Nạp danh sách từ Excel ở khung trên/); assert.match(await text('#machines-list'), /^Chưa khai thiết bị nào\./); assert.equal(await page.isVisible('#papers'), false); assert.equal(await page.isVisible('#preview'), false);
  assert.equal(await page.isDisabled('#export'), true, 'chưa có hợp đồng, người, máy nào thì không có gì để xuất'); assert.match(await text('#demand-body'), /^Chưa có gói nào được đọc Chương III mà có bảng nhân sự, thiết bị\./); await shot('c1-trong');
});
await step('Nạp danh sách riêng của công ty: hai trang “Nhân sự”, “Xe máy” được nhận theo tên cột, cột lạ nói ra; dòng thiếu chức danh, dòng trùng, ngày sai, số lượng ghi bằng chữ bị bỏ kèm lý do; dòng tổng không phải máy', async () => {
  await pick(FILES.crew); const [people, machines] = await texts('#preview .hd-sum'), [peopleCols, machineCols] = await texts('#preview .hd-cols');
  assert.equal(people, 'Đọc được 5 người, trang tính “Nhân sự”, tiêu đề ở dòng 1. 3 dòng có lỗi sẽ bị bỏ qua. 1 dòng cần xem lại, vẫn nạp.'); assert.equal(machines, 'Đọc được 4 dòng thiết bị, trang tính “Xe máy”, tiêu đề ở dòng 1. 1 dòng có lỗi sẽ bị bỏ qua. 2 dòng cần xem lại, vẫn nạp. Không tính 1 dòng tổng cộng.');
  assert.equal(peopleCols, 'Cột nhận ra: Họ và tên Chức danh Trình độ chuyên môn Chứng chỉ hành nghề Ngày hết hạn chứng chỉ Số năm kinh nghiệm Thẻ an toàn hết hạn · Cột không dùng: Số điện thoại'); assert.equal(machineCols, 'Cột nhận ra: Tên thiết bị Công suất Số lượng Sở hữu/thuê Hạn kiểm định · Cột không dùng: Năm sản xuất');
  const rows = await previewRows(); assert.deepEqual(rows.map((row) => row.state), ['ok', 'ok', 'ok', 'ok', 'warn', 'error', 'error', 'error', 'ok', 'warn', 'warn', 'ok', 'error']);
  assert.deepEqual(rows[0].cells.slice(0, 3), ['2', 'Lê Văn Bình Chỉ huy trưởng công trường', 'Đại học Chứng chỉ hạng II 12 năm']); assert.match(rows[4].cells[1], /Không đọc được số năm kinh nghiệm “chín năm”, đang bỏ trống\./); assert.match(rows[5].cells[1], /Chưa ghi chức danh: phần mềm không biết đem người này so với vị trí nào\./);
  assert.match(rows[6].cells[1], /Trùng với dòng 2 \(cùng họ tên và chức danh\): chỉ lấy dòng trên\./); assert.match(rows[7].cells[1], /Không đọc được ngày hết hạn chứng chỉ “31\/02\/2027”/);
  assert.deepEqual(rows[8].cells.slice(1, 4), ['Máy đào bánh xích Komatsu PC200 gầu 0,8 m3', '2', 'Máy đào Sở hữu']); assert.match(rows[9].cells[1], /Kiểm định đã hết hạn ngày \d\d\/\d\d\/\d{4}: máy này không được tính\./); assert.match(rows[10].cells[1], /Chưa ghi công suất hay tải trọng/); assert.match(rows[12].cells[1], /Không đọc được số lượng “hai”/);
  assert.equal(await page.$('#take-contracts'), null, 'tệp không có bảng kê hợp đồng'); assert.equal(await page.$('#preview [data-take="thay"]'), null, 'chưa có gì để thay'); assert.equal(await text('#preview [data-take="them"]'), 'Thêm vào danh sách (5 người, 4 dòng thiết bị)'); await shot('c2-xem-truoc');
  assert.equal(await takeCrew('them'), 'Đã nạp. Nhân sự: thêm 5. Thiết bị: thêm 4. Hiện có 5 người và 4 dòng thiết bị.'); assert.equal(await page.isVisible('#preview'), false);
  const saved = await capability(); assert.deepEqual([saved.people.length, saved.machines.length], [5, 4]);
  assert.deepEqual({ ...saved.people[0], id: '', certExpiry: '', safetyExpiry: '' }, { id: '', job: 'Chỉ huy trưởng công trường', name: 'Lê Văn Bình', degree: 'dai-hoc', major: 'Kỹ sư thủy lợi', cert: 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', certGrade: 'II', certExpiry: '', years: 12, safetyExpiry: '' });
  assert.deepEqual(saved.machines.map((one) => [one.kind, one.spec || '', one.count, one.own || '']), [['Máy đào bánh xích Komatsu PC200', 'gầu 0,8 m3', 2, 'so-huu'], ['Ô tô tự đổ Howo', '10 tấn', 3, 'thue'], ['Lu rung Sakai', '', 1, 'so-huu'], ['Máy trộn bê tông', '250 lít', 4, 'so-huu']]);
});
await step('Hai danh sách sau khi nạp: mỗi người kèm chức danh phần mềm hiểu, trình độ, hạng chứng chỉ; mỗi máy kèm loại, số chiếc, sở hữu hay thuê; khung giấy tờ kê giấy đã hết hạn và giấy còn dưới 60 ngày', async () => {
  const people = await crewRows('people-list'), machines = await crewRows('machines-list'); assert.equal(await text('#people-count'), '(5)'); assert.equal(await text('#machines-count'), '(4 dòng, 10 chiếc)');
  assert.match(people[0], /^Lê Văn Bình Chỉ huy trưởng Đại học Chứng chỉ hạng II Chỉ huy trưởng công trường · Kỹ sư thủy lợi · 12 năm kinh nghiệm Chứng chỉ: Giám sát thi công xây dựng công trình NN&PTNT hạng II · hạn chứng chỉ \d\d\/\d\d\/\d{4} · an toàn lao động tới \d\d\/\d\d\/\d{4}$/);
  assert.match(people[2], /^Phạm Thị Hoa Khối lượng, thanh toán Kỹ thuật thi công Cao đẳng /); assert.match(people[3], /Chứng nhận an toàn lao động hết hạn ngày \d\d\/\d\d\/\d{4}, còn (19|20|21) ngày\.$/); assert.equal(people[4], 'Võ Thành Long Trắc đạc Trung cấp Trắc đạc');
  assert.match(machines[0], /^Máy đào bánh xích Komatsu PC200 · gầu 0,8 m3 Máy đào 2 chiếc Sở hữu kiểm định tới /); assert.match(machines[1], /^Ô tô tự đổ Howo · 10 tấn Ô tô tự đổ 3 chiếc Thuê .*Kiểm định đã hết hạn ngày \d\d\/\d\d\/\d{4}\.$/); assert.match(machines[2], /Chưa ghi công suất hay tải trọng/);
  assert.equal(await page.isVisible('#papers'), true); const papers = await texts('#papers-body li');
  assert.equal(papers.length, 2); assert.match(papers[0], /^Đã hết hạn Kiểm định Ô tô tự đổ Howo 10 tấn đã hết hạn ngày /); assert.match(papers[1], /^Còn (19|20|21) ngày Chứng nhận an toàn lao động của Đỗ Minh Khang hết hạn ngày /);
  assert.match(await text('#papers-body'), /^1 giấy đã hết hạn, 1 giấy hết hạn trong 60 ngày tới\./); assert.equal(await page.isDisabled('#export'), false); await shot('c3-da-nap');
});
await step('Gõ tay: dòng nhắc cho biết phần mềm hiểu chức danh, loại máy, con số là gì; thêm, báo trùng, sửa đúng dòng; xoá phải bấm hai lần', async () => {
  await page.click('#person-manual > summary'); await page.fill('#p-name', 'Bùi Anh Tú'); await page.fill('#p-job', 'Kỹ sư trắc đạc'); assert.equal(await text('#p-job-hint'), 'Phần mềm hiểu là: trắc đạc'); await page.fill('#p-job', 'Quản đốc'); assert.equal(await text('#p-job-hint'), 'Chưa nhận ra chức danh này trong danh sách hay gặp; vẫn lưu được');
  await page.fill('#p-job', ''); await page.click('#p-save'); assert.match(await told(/^Chưa ghi chức danh\./, 'báo thiếu chức danh'), /mới biết đem người này so với vị trí nào/);
  await page.fill('#p-job', 'Kỹ sư trắc đạc'); await page.selectOption('#p-degree', 'dai-hoc'); await page.fill('#p-years', '8'); await page.fill('#p-cert', 'Khảo sát địa hình hạng III'); await page.fill('#p-certExpiry', new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)); await page.click('#p-save');
  assert.equal(await told(/^Đã lưu Bùi Anh Tú\.$/, 'lưu người mới'), 'Đã lưu Bùi Anh Tú.'); assert.equal(await page.inputValue('#p-name'), '', 'lưu xong thì ô nhập trống lại'); assert.equal((await capability()).people.length, 6);
  assert.equal((await capability()).people.at(-1).certGrade, 'III', 'hạng lấy từ ô chứng chỉ');
  await page.fill('#p-name', 'Bùi Anh Tú'); await page.fill('#p-job', 'Kỹ sư trắc đạc'); await page.click('#p-save'); assert.match(await told(/trùng họ tên và chức danh/, 'báo trùng'), /^Đã có một người trùng họ tên và chức danh trong danh sách\./); assert.equal((await capability()).people.length, 6); await page.click('#p-reset');
  const row = page.locator('#people-list .row-item', { hasText: 'Bùi Anh Tú' }); await row.locator('[data-edit]').click(); assert.equal(await page.inputValue('#p-years'), '8'); assert.equal(await text('#p-save'), 'Lưu thay đổi'); await page.fill('#p-years', '9'); await page.click('#p-save'); await told(/^Đã lưu Bùi Anh Tú\.$/, 'lưu sửa');
  assert.match(await row.innerText(), /9 năm kinh nghiệm/); assert.equal((await capability()).people.length, 6, 'sửa không thành hai người');
  await page.click('#machine-manual > summary'); await page.fill('#m-kind', 'Máy đầm dùi'); await page.fill('#m-spec', '1,5 kW'); assert.equal(await text('#m-kind-hint'), 'Phần mềm hiểu là: máy đầm'); assert.equal(await text('#m-spec-hint'), 'Đọc được: 1,5 kW');
  await page.fill('#m-count', '0'); await page.click('#m-save'); await told(/^Số lượng ghi số nguyên từ 1 tới 999\.$/, 'báo số lượng sai'); await page.fill('#m-count', '6'); await page.selectOption('#m-own', 'so-huu'); await page.click('#m-save'); await told(/^Đã lưu Máy đầm dùi 1,5 kW\.$/, 'lưu máy');
  const machine = page.locator('#machines-list .row-item', { hasText: 'Máy đầm dùi' }); assert.match(await machine.innerText(), /6 chiếc/); await machine.locator('[data-del]').click(); assert.equal(await machine.locator('[data-del]').innerText(), 'Bấm lần nữa để xóa'); assert.equal((await capability()).machines.length, 5, 'bấm một lần thì chưa xoá');
  await machine.locator('[data-del]').click(); await told(/^Đã xóa Máy đầm dùi 1,5 kW\.$/, 'xoá máy'); assert.equal((await capability()).machines.length, 4); await shot('c4-go-tay');
});
await step('Lưu khung nghề và cỡ gói: hai danh sách còn nguyên; thêm một người khi đang gõ dở ở khung nghề thì chữ đang gõ không bị xoá', async () => {
  await page.fill('#notes', 'đang gõ dở, chưa bấm lưu'); await page.fill('#p-name', 'Cao Văn Sơn'); await page.fill('#p-job', 'Cán bộ vật tư'); await page.click('#p-save'); await told(/^Đã lưu Cao Văn Sơn\.$/, 'lưu người');
  assert.equal(await page.inputValue('#notes'), 'đang gõ dở, chưa bấm lưu', 'sửa danh sách không điền lại các ô của khung nghề'); assert.equal((await capability()).notes, '', 'và cũng không lưu hộ chữ đang gõ dở');
  await page.fill('#trades', 'thủy lợi\nkênh mương'); await page.fill('#taxCode', '5800000999'); await page.click('#form button[type="submit"]'); await told(/^Đã lưu hồ sơ năng lực và chấm lại các gói đang lưu\.$/, 'lưu khung nghề');
  const saved = await capability(); assert.deepEqual([saved.trades, saved.taxCode, saved.notes, saved.people.length, saved.machines.length], [['thủy lợi', 'kênh mương'], '5800000999', 'đang gõ dở, chưa bấm lưu', 7, 4]);
});
await step('Tải tệp mẫu từ trang Năng lực công ty: cùng tệp năm trang; xuất ra Excel rồi nạp lại chính tệp đó thì không người nào, máy nào bị thêm hay đổi', async () => {
  const sample = readXlsx(new Uint8Array(fs.readFileSync(await download('#template')))); assert.match(await said(), /^Đã tạo tệp mẫu Mau-ke-khai-nang-luc\.xlsx\. Điền trang “Nhân sự chủ chốt” và “Thiết bị thi công”/);
  assert.deepEqual(sample.sheets.map((sheet) => [sheet.name, sheet.rows.length]).slice(0, 4), [['Hợp đồng tương tự', 3], ['Nhân sự chủ chốt', 3], ['Thiết bị thi công', 3], ['Năng lực chung', 4]]); assert.ok(!JSON.stringify(sample.sheets).includes('Lê Văn Bình'), 'tệp mẫu không lộ danh sách của công ty');
  const bytes = new Uint8Array(fs.readFileSync(await download('#export'))), book = readXlsx(bytes); assert.equal(await said(), 'Đã xuất ra Excel: 0 hợp đồng tương tự, 7 người, 4 dòng thiết bị. Sửa trong tệp rồi nạp lại được: dòng trùng thì cập nhật, dòng mới thì thêm.');
  assert.deepEqual(book.sheets.map((sheet) => [sheet.name, sheet.rows.length]).slice(0, 3), [['Hợp đồng tương tự', 3], ['Nhân sự chủ chốt', 8], ['Thiết bị thi công', 5]]); assert.equal(book.sheets[1].rows[1][0], 'Lê Văn Bình');
  await pick(write('Nang-luc-cong-ty.xlsx', bytes)); const [people, machines] = await texts('#preview .hd-sum'); assert.match(people, /^Đọc được 7 người, trang tính “Nhân sự chủ chốt”, tiêu đề ở dòng 1\./); assert.match(machines, /^Đọc được 4 dòng thiết bị, trang tính “Thiết bị thi công”, tiêu đề ở dòng 1\./);
  assert.match(await text('#preview .hd-general'), /Cập nhật luôn số liệu chung: Mã số thuế 5800000999/); assert.equal(await page.$('#take-contracts'), null, 'trang Hợp đồng tương tự của tệp xuất chỉ có dòng ví dụ');
  assert.equal(await takeCrew('them'), 'Đã nạp. Nhân sự: thêm 0, 7 đã có sẵn và không đổi. Thiết bị: thêm 0, 4 đã có sẵn và không đổi. Hiện có 7 người và 4 dòng thiết bị. Đã cập nhật số liệu chung.');
});
await step('Thay cả danh sách bằng một tệp chỉ có nhân sự: hỏi lại trước khi xoá và nói rõ danh sách thiết bị không bị đụng; bấm Thôi thì giữ nguyên; đồng ý thì chỉ còn người trong tệp, máy còn đủ', async () => {
  await pick(FILES.staffOnly); assert.match(await text('#preview'), /Tệp không có bảng thiết bị: danh sách thiết bị đang lưu giữ nguyên\./); assert.equal(await page.isVisible('#replace-ask'), false);
  await page.click('#preview [data-take="thay"]'); assert.equal(await text('#replace-ask'), 'Danh sách đang có 7 người. Thay cả danh sách thì dòng nào không có trong tệp sẽ bị xoá; danh sách thiết bị không đụng tới vì tệp không có bảng đó. Thay bằng 1 người trong tệp Thôi');
  await page.click('#preview [data-take="thoi"]'); assert.equal(await page.isVisible('#replace-ask'), false); assert.equal((await capability()).people.length, 7);
  await page.click('#preview [data-take="thay"]'); assert.equal(await takeCrew('thay-chac'), 'Đã nạp. Nhân sự: thêm 1, xoá 7 không có trong tệp. Hiện có 1 người và 4 dòng thiết bị.');
  const saved = await capability(); assert.deepEqual([saved.people.map((one) => one.name), saved.machines.length, saved.taxCode], [['Bùi Anh Tú'], 4, '5800000999']);
  await pick(FILES.crew); assert.equal(await takeCrew('them'), 'Đã nạp. Nhân sự: thêm 5. Thiết bị: thêm 0, 4 đã có sẵn và không đổi. Hiện có 6 người và 4 dòng thiết bị.');
});
await step('Nạp ở trang Hợp đồng tương tự: tệp chỉ có nhân sự thì không báo lỗi mà mời nạp vào Năng lực công ty; tệp đủ ba bảng thì một lần bấm vào đủ hợp đồng, người và máy', async () => {
  await open('contracts.html'); await pick(FILES.staffOnly);
  assert.equal(await text('#preview .hd-sum'), 'Tệp “chi-nhan-su.xlsx” không có bảng kê hợp đồng tương tự. Có 1 nhân sự chủ chốt: hai danh sách này nằm ở trang Năng lực công ty.'); assert.equal(/error/.test(await page.getAttribute('#alert', 'class')), false);
  await page.click('#preview [data-take="nhan-su"]'); assert.equal(await told(/^Đã cập nhật trang Năng lực công ty\./, 'nạp nhân sự từ trang hợp đồng'), 'Đã cập nhật trang Năng lực công ty. Nhân sự: thêm 0, 1 đã có sẵn.'); assert.equal(await page.isVisible('#preview'), false);
  await pick(FILES.all); assert.match(await text('#preview .hd-sum'), /^Đọc được 1 hợp đồng từ tệp “nang-luc-day-du\.xlsx”, trang tính “Năng lực”/);
  assert.match(await text('#preview'), /Nạp luôn 1 nhân sự chủ chốt và 1 dòng thiết bị có trong tệp vào trang Năng lực công ty \(thêm mới, cập nhật dòng trùng\)/); assert.match(await text('#preview'), /Bảng nhân sự, thiết bị có 1 dòng lỗi sẽ bị bỏ qua\. Muốn xem từng dòng thì nạp tệp này ở trang Năng lực công ty\./); assert.equal(await page.isChecked('#take-crew'), true);
  await shot('c8-ba-bang'); assert.equal(await take('them'), 'Đã nạp: thêm 1 hợp đồng. Danh sách hiện có 1 hợp đồng. Đã cập nhật trang Năng lực công ty. Nhân sự: thêm 1. Thiết bị: thêm 1.');
  const saved = await capability(); assert.deepEqual([(await contracts()).length, saved.people.length, saved.machines.length, saved.people[0].name, saved.machines[0].kind], [1, 7, 5, 'Cao Thị Yến', 'Máy đầm cóc']);
  // Bỏ dấu chọn thì chỉ hợp đồng được nạp.
  await pick(FILES.all); await page.uncheck('#take-crew'); assert.equal(await take('them'), 'Đã nạp: thêm 0 hợp đồng, 1 hợp đồng đã có sẵn và không đổi. Danh sách hiện có 1 hợp đồng.');
});
await step('Giấy tờ sắp hết hạn lên trang Hôm nay, bấm vào là tới trang Năng lực công ty; bản tin sáng gửi Telegram có mục giấy tờ năng lực tới hạn', async () => {
  // Bùi Anh Tú (gõ tay ở trên, chứng chỉ còn 3 ngày) đã bị xoá khi thay cả danh sách: khai lại một giấy sắp tới hạn để bản tin của ngày nào cũng có.
  const soon = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10), had = await capability(); assert.equal((await send('UPDATE_SETTINGS', { capability: { ...had, people: [...had.people, { name: 'Mai Xuân Phúc', job: 'Chỉ huy trưởng', cert: 'Giám sát hạng III', certExpiry: soon }] } })).ok, true);
  await open('home.html'); await until(() => !document.getElementById('home-papers').hidden, 'khung giấy tờ ở trang Hôm nay', 8000); const rows = await texts('#home-paper-list .home-row');
  assert.match(await text('#papers-title'), /^Giấy tờ năng lực sắp hết hạn 1 giấy đã hết hạn$/); assert.equal(rows.length, 3); assert.match(rows[0], /^Ô tô tự đổ Howo 10 tấn Kiểm định thiết bị · hạn \d\d\/\d\d\/\d{4} Đã hết hạn$/); assert.match(rows[1], /^Mai Xuân Phúc Chứng chỉ hành nghề · hạn \d\d\/\d\d\/\d{4} Còn [234] ngày$/); assert.match(rows[2], /^Đỗ Minh Khang Chứng nhận an toàn lao động · hạn .* Còn (19|20|21) ngày$/);
  assert.equal(await page.getAttribute('#home-paper-list .home-row', 'href'), 'capability.html#papers'); await shot('c9-hom-nay');
  const from = await count(), sent = await send('MORNING_BULLETIN_SEND'); assert.equal(sent.ok, true, sent.message); const bulletin = keep('tin-c9-ban-tin', await arrives(from, /Bản tin sáng/, 'bản tin sáng'));
  assert.match(bulletin, /Giấy tờ năng lực tới hạn: \d+/); assert.match(bulletin, /🟠 Chứng chỉ hành nghề của Mai Xuân Phúc hết hạn ngày \d\d\/\d\d\/\d{4}, còn [234] ngày/); assert.match(bulletin, /Giấy tờ năng lực tới hạn[\s\S]*3\. Tình trạng/, 'mục giấy tờ đứng trước mục Tình trạng');
});

console.log('■ PHẦN D — cửa sổ hẹp, lỗi console');
await step('Năm cỡ cửa sổ không tràn ngang khi đang xem trước một tệp, có bảng sức của công ty và khung tự tìm; trang Năng lực công ty cũng vậy khi đang xem trước và mở hai ô gõ tay; không lỗi console', async () => {
  await open('contracts.html'); await pick(FILES.company); await take('them'); await pick(FILES.changed); await page.click('#manual summary');
  for (const [width, height] of [[1920, 1080], [1366, 768], [1024, 768], [720, 900], [400, 800]]) { await fits(width, height); await shot(`c-${width}`); await page.evaluate(() => document.getElementById('capacity').scrollIntoView({ block: 'start' })); await shot(`c-${width}-suc`); await page.evaluate(() => window.scrollTo(0, 0)); }
  await page.setViewportSize({ width: 1366, height: 860 }); await open('capability.html'); await pick(FILES.crew); await page.click('#person-manual > summary'); await page.click('#machine-manual > summary');
  for (const [width, height] of [[1920, 1080], [1366, 768], [1024, 768], [720, 900], [400, 800]]) { await fits(width, height); await shot(`d-nang-luc-${width}`); }
  assert.deepEqual(errors, []);
});

console.log('■ PHẦN E — bảng kê có nhiều loại việc hơn số chỗ trong ba bộ săn (4.36.1)');
await step('Mười bốn loại việc, mười hai chỗ: “cầu” mới có ở ô Hạng mục chính của ba hợp đồng hồ chứa nên nhường chỗ cho “đê”; khung tự tìm nói rõ vì sao; bấm tạo thì ba bộ săn lưu đúng các cụm đã bày; không tràn ngang', async () => {
  errors.length = 0; await page.setViewportSize({ width: 1366, height: 860 }); await open('contracts.html'); await pick(FILES.many); await page.click('#preview [data-take="thay"]'); await take('thay-chac'); assert.equal((await contracts()).length, 14);
  await until(() => document.querySelectorAll('#auto .hd-hunts li b').length === 3, 'ba bộ săn được bày ra', 8000);
  const plan = suggestHunts(await contracts(), { province: await page.inputValue('#auto-province'), time: await page.inputValue('#auto-time') }), shown = await page.$$eval('#auto .hd-hunts li b', (list) => list.map((one) => one.textContent));
  assert.deepEqual(shown, plan.hunts.map((hunt) => hunt.name)); assert.deepEqual(shown, ['Hợp năng lực: đập, hồ chứa, kênh mương, kè', 'Hợp năng lực: cống, trạm bơm, cấp nước, nạo vét', 'Hợp năng lực: đường giao thông, thoát nước, khoan phụt, đê']);
  assert.match(await text('#auto-words'), /cầu · 3/, 'cụm “cầu” vẫn được kể trong những gì phần mềm thấy ở bảng kê'); assert.equal(await text('#auto-left'), leftText(plan));
  assert.equal(await text('#auto-left'), 'Chưa đưa vào bộ nào: trụ sở, cầu, thủy lợi. Mỗi bộ săn tìm tối đa bốn cụm, nên loại việc đã có hợp đồng riêng được xếp trước; “cầu” mới là một phần việc trong hợp đồng khác nên đứng sau. Thêm bộ ở trang Bộ săn nếu cần.');
  // Bảng sức nói cùng một điều: cầu chưa có con số, đê thì có.
  assert.match(await text('#capacity'), /Cầu 3 Mới có ở dạng một phần việc trong: Nâng cấp hồ chứa nước Suối Đá · 40 tỷ · 30\/06\/\d{4} – –/); assert.match(await text('#capacity'), /Đê 1 Nâng cấp đê bao Tân Lập · 6 tỷ · 30\/06\/\d{4} 12 tỷ 15 tỷ/);
  assert.equal(await text('#auto-make'), 'Tạo 3 bộ săn'); await page.click('#auto-make'); await until(() => /^Đã lưu 3 bộ săn/.test(document.getElementById('alert').textContent), 'lưu ba bộ săn', 15000);
  const saved = (await hunts()).map((hunt) => hunt.criteria.keyword); for (const hunt of plan.hunts) assert.ok(saved.includes(hunt.criteria.keyword), `đã lưu “${hunt.criteria.keyword}”`);
  assert.ok(!saved.some((keyword) => keyword.split(', ').includes('cầu')), 'không bộ săn nào tìm chữ “cầu”'); assert.equal(await text('#auto-make'), 'Cập nhật 3 bộ săn');
  await page.evaluate(() => document.getElementById('auto').scrollIntoView({ block: 'start' })); await shot('e-thieu-cho'); for (const [width, height] of [[1366, 768], [720, 900], [400, 800]]) await fits(width, height);
  await page.evaluate(() => document.getElementById('auto').scrollIntoView({ block: 'start' })); await shot('e-thieu-cho-400'); await page.setViewportSize({ width: 1366, height: 860 }); assert.deepEqual(errors, []);
});

console.log(`\nKhai năng lực bằng Excel (hợp đồng tương tự, nhân sự, thiết bị), tự tìm gói hợp năng lực: ĐẠT ${passed}/${passed + failures.length}`); await ctx.close(); process.exit(failures.length ? 1 : 0);
