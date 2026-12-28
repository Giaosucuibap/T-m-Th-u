/* ============================================================================
 *  4.34.0 — ĐỌC TỆP EXCEL (.xlsx) VÀ .csv NGAY TRÊN MÁY (lib/xlsx-read.js)
 *
 *  Người dùng (27/12/2026): "mình kê khai trên Excel rồi mình upload lên cho bạn được không".
 *
 *  Ba nguồn tệp để thử:
 *    · tests/fixtures/bang-ke-hop-dong-libreoffice.xlsx: LibreOffice 24.2 dựng từ bang-ke-hop-dong.fods (soffice --headless --convert-to xlsx), tức một tệp do
 *      phần mềm văn phòng thật ghi ra: nén deflate, bảng chuỗi dùng chung, kiểu ngày, công thức, ô gộp, trang ẩn;
 *    · tệp do chính phần mềm ghi (lib/xlsx.js): ZIP không nén, chuỗi ghi thẳng trong ô;
 *    · tệp dựng tay ở đây cho các kiểu Excel hay ghi mà LibreOffice không ghi (chữ nhiều đoạn có phiên âm, tiền tố x:, đường dẫn tuyệt đối, lịch 1904…).
 *  CHƯA có tệp nào do Microsoft Excel thật ghi: máy phát triển không có Excel.
 *  Mọi tên hợp đồng, đơn vị, mã số thuế ở đây là bịa.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import zlib from 'node:zlib';
import { readXlsx, readCsv, readTableFile, inflateRaw, isDateFormat, serialDate, FILE_MAX } from '../GiaoSuCuiBap/lib/xlsx-read.js';
import { buildXlsx } from '../GiaoSuCuiBap/lib/xlsx.js';

const fixture = (name) => new Uint8Array(fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url)));
const utf8 = (text) => new TextEncoder().encode(text);

/* ------------------------------------------------------------------ dựng ZIP để thử --- */
const CRC = (() => { const t = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; } return t; })();
const crc32 = (bytes) => { let c = 0xffffffff; for (const b of bytes) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const le = (n, size) => Array.from({ length: size }, (_, i) => (n >>> (8 * i)) & 0xff);
/** ZIP từ {tên: chữ hoặc byte}. `deflate`: nén như Excel · `descriptor`: để trống cỡ ở đầu mục, như các trình ghi theo dòng · `lie`: sửa một số trong mục lục cho sai. */
function zipOf(files, { deflate = true, descriptor = false, lie = null } = {}) {
  const parts = [], central = []; let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = typeof content === 'string' ? utf8(content) : content, packed = deflate ? new Uint8Array(zlib.deflateRawSync(data)) : data, id = utf8(name);
    const meta = { crc: crc32(data), packed: packed.length, size: data.length, ...(lie?.name === name ? lie.fields : {}) };
    const local = Uint8Array.from([...le(0x04034b50, 4), ...le(20, 2), ...le(descriptor ? 8 : 0, 2), ...le(deflate ? 8 : 0, 2), ...le(0, 4), ...le(descriptor ? 0 : meta.crc, 4), ...le(descriptor ? 0 : meta.packed, 4), ...le(descriptor ? 0 : meta.size, 4), ...le(id.length, 2), ...le(0, 2)]);
    const tail = descriptor ? Uint8Array.from([...le(0x08074b50, 4), ...le(meta.crc, 4), ...le(meta.packed, 4), ...le(meta.size, 4)]) : new Uint8Array(0);
    parts.push(local, id, packed, tail);
    central.push(Uint8Array.from([...le(0x02014b50, 4), ...le(20, 2), ...le(20, 2), ...le(descriptor ? 8 : 0, 2), ...le(deflate ? 8 : 0, 2), ...le(0, 4), ...le(meta.crc, 4), ...le(meta.packed, 4), ...le(meta.size, 4), ...le(id.length, 2), ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 2), ...le(0, 4), ...le(offset, 4)]), id);
    offset += local.length + id.length + packed.length + tail.length;
  }
  const dir = central.reduce((sum, part) => sum + part.length, 0), end = Uint8Array.from([...le(0x06054b50, 4), ...le(0, 4), ...le(central.length / 2, 2), ...le(central.length / 2, 2), ...le(dir, 4), ...le(offset, 4), ...le(0, 2)]);
  return Uint8Array.from([...parts, ...central, end].flatMap((part) => [...part]));
}
const MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PKG = 'http://schemas.openxmlformats.org/package/2006/relationships';
/** Một sổ tính tối thiểu. `sheets`: [{name, xml (phần trong sheetData), state}] · `strings`: các mục <si> · `styles`: styles.xml · `workbook`: thuộc tính của workbookPr. */
function book({ sheets, strings = [], styles = '', workbook = '', target = (i) => `worksheets/sheet${i + 1}.xml`, zip = {} }) {
  return zipOf({
    '_rels/.rels': `<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><workbookPr ${workbook}/><sheets>${sheets.map((sheet, i) => `<sheet name="${sheet.name}" sheetId="${i + 1}" ${sheet.state ? `state="${sheet.state}" ` : ''}r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PKG}">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="${target(i)}"/>`).join('')}<Relationship Id="rId90" Type="${REL}/sharedStrings" Target="sharedStrings.xml"/><Relationship Id="rId91" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    'xl/sharedStrings.xml': `<sst xmlns="${MAIN}">${strings.join('')}</sst>`,
    'xl/styles.xml': styles || `<styleSheet xmlns="${MAIN}"><cellXfs count="1"><xf numFmtId="0"/></cellXfs></styleSheet>`,
    ...Object.fromEntries(sheets.map((sheet, i) => [`xl/worksheets/sheet${i + 1}.xml`, `<worksheet xmlns="${MAIN}"><sheetData>${sheet.xml}</sheetData></worksheet>`]))
  }, zip);
}
const rowsOf = (bytes) => { const got = readXlsx(bytes); assert.equal(got.ok, true, got.message); return got.sheets[0].rows; };

/* ------------------------------------------------------------------ bộ giải nén --- */
test('Bộ giải nén tự viết cho ra đúng dữ liệu zlib đã nén: khối không nén, bảng mã cố định, bảng mã động', () => {
  let seed = 7; const rnd = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const row = '<row r="12"><c r="A12" s="3" t="s"><v>41</v></c><c r="B12"><v>38400000000</v></c></row>', samples = [new Uint8Array(0), utf8('a'), utf8(row.repeat(400)), Uint8Array.from({ length: 70_000 }, () => Math.floor(rnd() * 256)), new Uint8Array(100_000).fill(9), utf8('Hồ chứa nước Đạ Tẻh, kè, kênh mương. '.repeat(900))];
  for (const data of samples) for (const level of [0, 1, 6, 9]) for (const strategy of [zlib.constants.Z_DEFAULT_STRATEGY, zlib.constants.Z_FIXED, zlib.constants.Z_HUFFMAN_ONLY, zlib.constants.Z_RLE]) {
    const out = inflateRaw(new Uint8Array(zlib.deflateRawSync(data, { level, strategy })), data.length);
    assert.equal(Buffer.compare(Buffer.from(out), Buffer.from(data)), 0, `mức ${level}, chiến lược ${strategy}, ${data.length} byte`);
  }
});
test('Dữ liệu nén bị cắt cụt, hoặc cỡ ghi sai, thì bị từ chối chứ không trả rác và không treo', () => {
  const data = utf8('Kênh N2, đập dâng, trạm bơm. '.repeat(300)), packed = new Uint8Array(zlib.deflateRawSync(data));
  assert.throws(() => inflateRaw(packed.subarray(0, packed.length - 5), data.length), /dữ liệu nén hỏng/);
  assert.throws(() => inflateRaw(packed, data.length - 1), /dữ liệu nén hỏng/, 'ra nhiều hơn cỡ đã ghi: dừng ngay, không ghi tràn');
  assert.throws(() => inflateRaw(packed, data.length + 1), /dữ liệu nén hỏng/);
  assert.throws(() => inflateRaw(Uint8Array.from([0x07]), 10), /dữ liệu nén hỏng/, 'kiểu khối 3 không có trong chuẩn');
  assert.throws(() => inflateRaw(new Uint8Array(0), 0), /dữ liệu nén hỏng/);
});

/* ------------------------------------------------------------------ tệp do LibreOffice ghi --- */
test('Tệp .xlsx do LibreOffice ghi: đọc đủ ba trang tính, chữ có dấu và ký tự &, <, >, số tiền, ngày, công thức, trang ẩn', () => {
  const got = readTableFile(fixture('bang-ke-hop-dong-libreoffice.xlsx'), 'bang-ke.xlsx');
  assert.equal(got.ok, true, got.message);
  assert.deepEqual(got.sheets.map((sheet) => [sheet.name, sheet.hidden, sheet.rows.length]), [['Hợp đồng tương tự', false, 5], ['Năng lực chung', false, 2], ['Nháp', true, 1]]);
  const [sheet, general] = got.sheets;
  assert.deepEqual(sheet.at, [1, 3, 4, 5, 6], 'dòng 2 để trống trên Excel: số dòng của các dòng sau vẫn đúng như trên Excel');
  assert.deepEqual(sheet.rows[0], ['DANH SÁCH HỢP ĐỒNG TƯƠNG TỰ ĐÃ THỰC HIỆN'], 'ô gộp chín cột chỉ có chữ ở ô đầu');
  assert.deepEqual(sheet.rows[1], ['STT', 'Tên hợp đồng / công trình', 'Số hợp đồng', 'Chủ đầu tư', 'Giá trị hợp đồng (đồng)', 'Ngày ký', 'Ngày hoàn thành', 'Vai trò', 'Ghi chú']);
  assert.deepEqual(sheet.rows[2], [1, 'Sửa chữa, nâng cấp hồ chứa nước Đạ Tẻh & kênh chính <N1>', '12/2022/HĐ-XD', 'Ban QLDA đầu tư xây dựng các công trình NN&PTNT tỉnh Lâm Đồng', 38400000000, '2022-03-15', '2023-11-30', 'Nhà thầu độc lập', 'Dòng một\nDòng hai']);
  assert.deepEqual(sheet.rows[3], [2, 'Kè chống sạt lở bờ sông Đồng Nai đoạn qua xã Cát Tiên', '05/2021/HĐTC', 'UBND xã Cát Tiên', 9812345678.5, '20/5/2021', 2022, 'Liên danh'], 'ngày gõ thành chữ thì giữ là chữ; năm 2022 là số, không bị coi là ngày; ô trống cuối dòng bị bỏ');
  assert.deepEqual(sheet.rows[4], ['Tổng', '', '', '', 48212345678.5], 'ô công thức: lấy giá trị Excel đã lưu sẵn, không tính lại');
  assert.deepEqual(general.rows, [['Mã số thuế', '5800123456'], ['Doanh thu bình quân 3 năm', 52000000000]], 'mã số thuế gõ dạng chữ thì giữ nguyên, không thành số');
});

/* ------------------------------------------------------------------ tệp do chính phần mềm ghi --- */
test('Tệp do chính phần mềm xuất ra (ZIP không nén, chuỗi ghi thẳng trong ô) thì đọc lại được đúng từng ô', () => {
  const bytes = buildXlsx({ sheetName: 'Hợp đồng', columns: [{ header: 'Tên', key: 'name', type: 'text' }, { header: 'Giá trị', key: 'price', type: 'money' }, { header: 'Ngày xong', key: 'done', type: 'date' }, { header: 'Tỷ lệ', key: 'share', type: 'percent' }],
    rows: [{ name: 'Kênh N2 <đoạn 1> & "cống"', price: 12_500_000_000, done: '2024-06-30', share: 60 }, { name: '=SUM(A1:A2)', price: '', done: '', share: '' }] });
  const got = readXlsx(bytes);
  assert.equal(got.ok, true, got.message);
  assert.deepEqual(got.sheets[0].rows, [['Tên', 'Giá trị', 'Ngày xong', 'Tỷ lệ'], ['Kênh N2 <đoạn 1> & "cống"', 12_500_000_000, '2024-06-30', 0.6], ['=SUM(A1:A2)']], 'ô phần trăm Excel lưu 0,6; chữ trông như công thức vẫn là chữ');
  assert.equal(got.sheets.at(-1).name, 'Thông tin xuất');
});

/* ------------------------------------------------------------------ các kiểu Excel hay ghi --- */
test('Chuỗi dùng chung nhiều đoạn định dạng thì nối lại, phần phiên âm bị bỏ, ký tự điều khiển kiểu _x000D_ không lọt vào', () => {
  const rows = rowsOf(book({ strings: ['<si><r><rPr><b/></rPr><t>Hồ chứa </t></r><r><t xml:space="preserve">nước Đạ Tẻh</t></r><rPh sb="0" eb="2"><t>PHIÊN ÂM</t></rPh></si>', '<si><t>Dòng 1_x000D_\nDòng 2_x0007_</t></si>', '<si><t/></si>', '<si><t>A &amp; B &#272;&#x1EA1;</t></si>'],
    sheets: [{ name: 'S', xml: '<row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="s"><v>2</v></c><c r="D1" t="s"><v>3</v></c><c r="E1" t="s"><v>99</v></c></row>' }] }));
  assert.deepEqual(rows, [['Hồ chứa nước Đạ Tẻh', 'Dòng 1\nDòng 2', '', 'A & B Đạ']], 'số thứ tự chuỗi vượt bảng (99) thành ô trống, không ném lỗi');
});
test('Ngày: kiểu dựng sẵn 14, kiểu tự đặt dd/mm/yyyy, kiểu có mã vùng; số thường, số tiền, phần trăm không bị coi là ngày', () => {
  const styles = `<styleSheet xmlns="${MAIN}"><numFmts count="4"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/><numFmt numFmtId="165" formatCode="#,##0&quot; đ&quot;"/><numFmt numFmtId="166" formatCode="[$-409]d\\-mmm\\-yy;@"/><numFmt numFmtId="167" formatCode="General"/></numFmts>`
    + '<cellXfs count="7"><xf numFmtId="0"/><xf numFmtId="14"/><xf numFmtId="164"/><xf numFmtId="165"/><xf numFmtId="166"><alignment horizontal="center"/></xf><xf numFmtId="10"/><xf numFmtId="167"/></cellXfs></styleSheet>';
  const rows = rowsOf(book({ styles, sheets: [{ name: 'S', xml: '<row r="1"><c r="A1" s="1"><v>45000</v></c><c r="B1" s="2"><v>45291.75</v></c><c r="C1" s="3"><v>45000</v></c><c r="D1" s="4"><v>44562</v></c><c r="E1" s="5"><v>0.6</v></c><c r="F1"><v>2023</v></c><c r="G1" s="6"><v>45000</v></c><c r="H1" t="d"><v>2024-02-29T00:00:00</v></c></row>' }] }));
  assert.deepEqual(rows, [['2023-03-15', '2023-12-31', 45000, '2022-01-01', 0.6, 2023, 45000, '2024-02-29']]);
  assert.equal(isDateFormat('#,##0" đ";[Red]-#,##0" đ"'), false); assert.equal(isDateFormat('0.00E+00'), false); assert.equal(isDateFormat('General'), false); assert.equal(isDateFormat('@'), false);
  assert.equal(isDateFormat('[h]:mm:ss'), true); assert.equal(isDateFormat('dd"/"mm"/"yyyy'), true); assert.equal(isDateFormat('yyyy\\-mm\\-dd'), true);
  assert.equal(serialDate(61), '1900-03-01'); assert.equal(serialDate(0), ''); assert.equal(serialDate(-5), ''); assert.equal(serialDate('abc'), '');
});
test('Sổ tính theo lịch 1904 của máy Mac đời cũ: ngày lệch 1.462 ngày được cộng lại', () => {
  const styles = `<styleSheet xmlns="${MAIN}"><cellXfs count="2"><xf numFmtId="0"/><xf numFmtId="14"/></cellXfs></styleSheet>`, cell = '<row r="1"><c r="A1" s="1"><v>43538</v></c></row>';
  assert.deepEqual(rowsOf(book({ styles, workbook: 'date1904="1"', sheets: [{ name: 'S', xml: cell }] })), [['2023-03-15']]);
  assert.deepEqual(rowsOf(book({ styles, sheets: [{ name: 'S', xml: cell }] })), [['2019-03-14']], 'cùng con số đó ở lịch 1900 là sớm hơn 1.462 ngày');
});
test('Ô chuỗi ghi thẳng, ô công thức ra chữ, ô đúng sai, ô lỗi; ô thiếu toạ độ thì xếp nối tiếp; cột bỏ cách thì để trống', () => {
  const rows = rowsOf(book({ sheets: [{ name: 'S', xml: '<row r="2"><c r="A2" t="inlineStr"><is><t>ghi thẳng</t></is></c><c r="C2" t="str"><f>A2&amp;"x"</f><v>ghi thẳngx</v></c><c r="D2" t="b"><v>1</v></c><c r="E2" t="e"><v>#N/A</v></c><c r="F2"><v>1.5E3</v></c></row><row><c><v>1</v></c><c><v>2</v></c></row><row r="9"/>' }] }));
  assert.deepEqual(rows, [['ghi thẳng', '', 'ghi thẳngx', 'TRUE', '', 1500], [1, 2]]);
  const got = readXlsx(book({ sheets: [{ name: 'S', xml: '<row r="2"><c r="B2"><v>7</v></c></row><row><c><v>8</v></c></row>' }] }));
  assert.deepEqual(got.sheets[0].at, [2, 3], 'dòng không ghi số thì là dòng kế tiếp');
});
test('Tệp của trình ghi khác: thẻ có tiền tố x:, đường dẫn trang tính tuyệt đối, tên tệp viết hoa khác đi, cỡ để ở cuối mục', () => {
  const sheet = '<x:worksheet xmlns:x="' + MAIN + '"><x:sheetData><x:row r="1"><x:c r="A1" t="s"><x:v>0</x:v></x:c><x:c r="B1"><x:v>12</x:v></x:c></x:row></x:sheetData></x:worksheet>';
  const bytes = zipOf({
    '_rels/.rels': `<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="/xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<x:workbook xmlns:x="${MAIN}" xmlns:r="${REL}"><x:sheets><x:sheet name="Bảng kê" sheetId="1" r:id="rId3"/></x:sheets></x:workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PKG}"><Relationship Id="rId3" Type="${REL}/worksheet" Target="/xl/worksheets/Sheet1.xml"/><Relationship Id="rId4" Type="${REL}/sharedStrings" Target="SharedStrings.xml"/></Relationships>`,
    'xl/SharedStrings.xml': `<x:sst xmlns:x="${MAIN}"><x:si><x:t>Trạm bơm</x:t></x:si></x:sst>`, 'xl/worksheets/Sheet1.xml': sheet
  }, { descriptor: true });
  const got = readXlsx(bytes);
  assert.equal(got.ok, true, got.message); assert.deepEqual(got.sheets.map((one) => [one.name, one.rows]), [['Bảng kê', [['Trạm bơm', 12]]]]);
  assert.deepEqual(rowsOf(zipOf({ 'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>`, 'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`, 'xl/worksheets/sheet1.xml': `<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1"><v>5</v></c></row></sheetData></worksheet>` }, { deflate: false })),
    [[5]], 'thiếu _rels/.rels, thiếu bảng chuỗi, thiếu styles.xml vẫn đọc được');
});
test('Trang tính quá dài bị cắt ở 5.000 dòng và nói rõ là đã cắt; cột thứ 61 trở đi bị bỏ', () => {
  const xml = Array.from({ length: 5003 }, (_, i) => `<row r="${i + 1}"><c r="A${i + 1}"><v>${i + 1}</v></c><c r="BI${i + 1}"><v>9</v></c></row>`).join('');
  const got = readXlsx(book({ sheets: [{ name: 'Dài', xml }] }));
  assert.equal(got.sheets[0].rows.length, 5000); assert.equal(got.sheets[0].more, true); assert.deepEqual(got.sheets[0].rows[4999], [5000], 'cột BI là cột 61');
  assert.equal(readXlsx(book({ sheets: [{ name: 'Ngắn', xml: '<row r="1"><c r="A1"><v>1</v></c></row>' }] })).sheets[0].more, false);
});

/* ------------------------------------------------------------------ tệp không đọc được --- */
test('Tệp .xls kiểu cũ hoặc tệp có mật khẩu: nói rõ và chỉ cách Lưu thành .xlsx', () => {
  const ole = Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, ...new Array(600).fill(0)]);
  for (const got of [readXlsx(ole), readTableFile(ole, 'bang-ke.xls'), readTableFile(ole, 'bang-ke.xlsx')]) { assert.equal(got.ok, false); assert.equal(got.problem, 'xls-cu'); assert.match(got.message, /\.xls kiểu cũ hoặc tệp Excel có đặt mật khẩu/); assert.match(got.message, /Lưu thành \(Save As\), kiểu Excel Workbook \(\.xlsx\)/); }
});
test('Tệp không phải Excel: PDF, tệp Word, tệp .ods, tệp nhị phân lạ, tệp rỗng, tệp quá lớn đều được gọi đúng tên', () => {
  assert.match(readTableFile(utf8('%PDF-1.7\n…'), 'a.pdf').message, /Đây là tệp PDF/);
  assert.match(readTableFile(zipOf({ 'word/document.xml': '<w:document/>' }), 'a.docx').message, /không có sổ tính Excel bên trong/);
  assert.match(readTableFile(zipOf({ 'content.xml': '<office:document-content/>', mimetype: 'application/vnd.oasis.opendocument.spreadsheet' }), 'a.ods').message, /tệp \.ods của LibreOffice/);
  assert.equal(readTableFile(Uint8Array.from([1, 2, 0, 0, 5, 6, 7, 8, 9]), 'a.bin').ok, false);
  assert.match(readTableFile(utf8('không phải zip'), 'a.xlsx').message, /mang đuôi \.xlsx nhưng bên trong không phải sổ tính/);
  assert.equal(readTableFile(new Uint8Array(0), 'a.xlsx').problem, 'rong');
  const big = new Uint8Array(FILE_MAX + 1); big[0] = 0x50; big[1] = 0x4b;
  assert.equal(readXlsx(big).problem, 'qua-lon'); assert.match(readXlsx(big).message, /chỉ đọc tệp tới 8 MB/);
});
test('Tệp .xlsx hỏng: bị cắt cụt, sai mã kiểm, khai cỡ khổng lồ (bom nén), bị khoá từng phần đều bị từ chối bằng một câu, không ném lỗi', () => {
  const good = book({ sheets: [{ name: 'S', xml: '<row r="1"><c r="A1"><v>1</v></c></row>' }] });
  assert.equal(readXlsx(good).ok, true);
  const cut = readXlsx(good.subarray(0, good.length - 40)); assert.equal(cut.ok, false); assert.equal(cut.problem, 'hong'); assert.match(cut.message, /bị hỏng hoặc bị cắt cụt/);
  const files = { 'xl/workbook.xml': `<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets><sheet name="S" sheetId="1" r:id="rId1"/></sheets></workbook>`, 'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PKG}"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>`, 'xl/worksheets/sheet1.xml': `<worksheet xmlns="${MAIN}"><sheetData><row r="1"><c r="A1"><v>5</v></c></row></sheetData></worksheet>` };
  for (const [fields, why] of [[{ crc: 1 }, /không khớp mã kiểm/], [{ size: 3_000_000_000 }, /quá lớn/], [{ size: 20 }, /dữ liệu nén hỏng|không khớp mã kiểm/], [{ packed: 9_000_000 }, /bị cụt/]]) {
    const got = readXlsx(zipOf(files, { lie: { name: 'xl/worksheets/sheet1.xml', fields } }));
    assert.equal(got.ok, false, JSON.stringify(fields)); assert.match(got.message, why);
  }
  const flipped = good.slice(); for (let i = 60; i < flipped.length - 400; i += 97) flipped[i] ^= 0x55;
  assert.equal(readXlsx(flipped).ok, false, 'lật bit rải rác trong tệp: không đọc ra dữ liệu sai');
});

/* ------------------------------------------------------------------ .csv và chữ dán từ Excel --- */
test('.csv của Excel tiếng Việt (ngăn bằng chấm phẩy, có BOM), của Excel tiếng Anh (dấu phẩy), dòng sep=, ô trong ngoặc kép có xuống dòng và dấu ngăn', () => {
  const vi = readCsv(utf8('\ufeffTên hợp đồng;Giá trị;Năm\r\n"Kênh N2; đoạn 1";"38.400.000.000";2023\r\n"Hồ ""Đạ Tẻh""\nnâng cấp";12,5 tỷ;2022\r\n\r\n'));
  assert.equal(vi.ok, true); assert.deepEqual(vi.sheets[0].rows, [['Tên hợp đồng', 'Giá trị', 'Năm'], ['Kênh N2; đoạn 1', '38.400.000.000', '2023'], ['Hồ "Đạ Tẻh"\nnâng cấp', '12,5 tỷ', '2022']]);
  assert.deepEqual(vi.sheets[0].at, [1, 2, 3]);
  assert.deepEqual(readCsv(utf8('Tên,Giá trị\n"Kè, đoạn 2",5000000000\n')).sheets[0].rows, [['Tên', 'Giá trị'], ['Kè, đoạn 2', '5000000000']]);
  const hinted = readCsv(utf8('sep=|\nTên|Giá, trị\nKè|5\n')); assert.deepEqual(hinted.sheets[0].rows, [['Tên', 'Giá, trị'], ['Kè', '5']]); assert.deepEqual(hinted.sheets[0].at, [2, 3]);
  assert.equal(readCsv(utf8('\n\n')).problem, 'rong');
});
test('Chữ chép từ Excel rồi dán (cột cách nhau bằng tab), tệp Unicode Text của Excel (UTF-16), tệp mã Windows-1258', () => {
  assert.deepEqual(readCsv('Tên\tGiá trị\tNăm\nĐập dâng Đạ Nhim\t7.200.000.000\t2021').sheets[0].rows, [['Tên', 'Giá trị', 'Năm'], ['Đập dâng Đạ Nhim', '7.200.000.000', '2021']]);
  const wide = Uint8Array.from([0xff, 0xfe, ...[...'Tên\tNăm\r\nKè\t2020'].flatMap((ch) => [ch.charCodeAt(0) & 0xff, ch.charCodeAt(0) >> 8])]);
  assert.deepEqual(readTableFile(wide, 'bang.txt').sheets[0].rows, [['Tên', 'Năm'], ['Kè', '2020']]);
  // "Kè;2020" theo Windows-1258: chữ è là byte 0xE8, không phải UTF-8 hợp lệ.
  assert.deepEqual(readTableFile(Uint8Array.from([0x4b, 0xe8, 0x3b, 0x32, 0x30, 0x32, 0x30]), 'bang.csv').sheets[0].rows, [['Kè', '2020']]);
});
