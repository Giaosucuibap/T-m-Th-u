/* 4.31.0 — "Phải đề xuất luôn cho mình thể hiện rõ yêu cầu trong chương 3 về hợp đồng tương tự, để mình xem đây là gói thầu gì mà quyết định đấu hay không" (26/12/2026, kèm ảnh
   gói IB2600638454). Ba tầng: đọc chữ trong PDF (lib/pdf-text.js), bóc yêu cầu (lib/chapter3.js), so với công ty mình (lib/needs-fit.js).
   Ba tệp PDF mẫu in bằng phần mềm thật (Chrome; LibreOffice có kẻ và không kẻ bảng), câu chữ theo Mẫu số 3A, con số BỊA. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readPdf, looksLikePdf } from '../GiaoSuCuiBap/lib/pdf-text.js';
import { readNeeds, money, flat } from '../GiaoSuCuiBap/lib/chapter3.js';
import { judgeNeeds, similarText, classesOf, ownWorks, asksOf } from '../GiaoSuCuiBap/lib/needs-fit.js';
import { chapterPdf, needsFor, scannedPdf } from '../tools/test/mock-hsmt.mjs';

const fixture = (name) => new Uint8Array(fs.readFileSync(new URL(`./fixtures/chuong3-${name}.pdf`, import.meta.url)));
const TY = 1e9, NOW = Date.parse('2026-12-26T05:00:00Z');

/* ------------------------------------------------------------------ đọc PDF, bóc yêu cầu --- */
test('PDF in từ Chrome, từ LibreOffice có kẻ và không kẻ bảng: cùng ra đúng mọi con số, đúng loại, đúng cấp, đúng mốc ngày', async () => {
  for (const name of ['chrome', 'word', 'khong-ke']) {
    const pdf = await readPdf(fixture(name)); assert.equal(pdf.ok, true, name); assert.equal(pdf.pages, 2); const needs = readNeeds(pdf), [one] = needs.similar;
    assert.equal(needs.ok, true); assert.equal(needs.applies, true); assert.equal(needs.similar.length, 1, name);
    assert.deepEqual({ count: one.count, unit: one.unit, structure: one.structure, grade: one.grade, value: one.value, since: one.since, partly: one.partly }, { count: 1, unit: 'công trình', structure: 'công trình giao thông đường bộ', grade: { grade: 'I', rank: 1, up: true }, value: 31_250_000_000, since: '2022-01-01', partly: true }, name);
    assert.equal(needs.finance.value, 18_750_000_000, name); assert.deepEqual([needs.revenue.value, needs.revenue.years], [62_500_000_000, 3], name); assert.equal(needs.joint, 'phan-viec', name); assert.deepEqual(needs.history, { since: '2024-01-01' }, name);
    assert.match(one.quote, /^Từ ngày 01 tháng 01 năm 2022.*31\.250\.000\.000 VND/, 'câu trích phải nguyên văn để đối chiếu'); assert.match(one.role, /^nhà thầu chính/);
  }
});

test('PDF dựng tại chỗ: hai công trình tương tự, bảng ngắt sang trang, tiêu đề lặp lại; ví dụ trong phần Ghi chú không bị nhận nhầm là yêu cầu', async () => {
  const more = [{ structure: 'công trình thủy lợi, kè bờ sông', grade: 'IV', value: 9.75 * TY }], needs = readNeeds(await readPdf(new Uint8Array(chapterPdf({ ...needsFor({ price: 52.1 * TY, topic: 'đường liên xã', year: 2026 }), more }, { pagesBefore: 3 }))));
  assert.deepEqual(needs.similar.map((one) => [one.structure, one.grade.grade, one.value, one.since]), [['công trình giao thông đường bộ', 'II', 26.05 * TY, '2021-01-01'], ['công trình thủy lợi, kè bờ sông', 'IV', 9.75 * TY, '2021-01-01']]);
  assert.ok(!JSON.stringify(needs).includes('1000000000'), 'số ở phần Ghi chú lọt vào'); assert.equal(readNeeds(await readPdf(new Uint8Array(chapterPdf(needsFor({ price: 38.4 * TY, topic: 'hồ chứa' }))))).site, 'thi công trong lòng hồ, mùa mưa bão');
});

test('Tệp ảnh quét, tệp không phải PDF, tệp cụt, tệp rỗng: nói đúng lý do, không văng lỗi; tệp cụt phần cuối vẫn cố đọc phần đã có', async () => {
  assert.equal((await readPdf(new Uint8Array(scannedPdf()))).problem, 'anh-quet'); assert.equal((await readPdf(new TextEncoder().encode('<html>đăng nhập</html>'))).problem, 'khong-phai-pdf'); assert.equal((await readPdf(new Uint8Array(0))).problem, 'khong-phai-pdf'); assert.equal(looksLikePdf(new Uint8Array(3)), false);
  const whole = chapterPdf(needsFor({ price: 20 * TY })), locked = Buffer.from(whole.toString('latin1').replace('trailer\n<< ', 'trailer\n<< /Encrypt << /Filter /Standard /V 1 >> '), 'latin1'); assert.equal((await readPdf(new Uint8Array(locked))).problem, 'mat-khau');
  // Mất bảng mục lục ở cuối tệp (tải dở): dò từng đối tượng nên vẫn ra.
  const cut = whole.subarray(0, whole.lastIndexOf('xref')); assert.equal(readNeeds(await readPdf(new Uint8Array(cut))).similar[0].value, 10 * TY);
  for (const size of [30, 400, 1500]) { const got = await readPdf(new Uint8Array(whole.subarray(0, size))); assert.equal(got.ok, false); assert.ok(['hong', 'anh-quet', 'phong-la'].includes(got.problem), got.problem); }
});

test('Đang đọc tệp dài thì nhả luồng cho giao diện từng nhịp', async () => {
  let rests = 0; const pdf = await readPdf(new Uint8Array(chapterPdf(needsFor({ price: 20 * TY }), { pagesBefore: 400 })), { maxPages: 500, rest: async () => { rests++; } }); assert.equal(pdf.ok, true); assert.ok(pdf.pages > 400); assert.ok(rests > 0, 'không nhả luồng lần nào');
});

test('Chữ dán vào: câu mẫu, câu liệt kê hạng mục (đăng trên Báo Đấu thầu ngày 24/2/2026), công trình thứ hai, số viết "tỷ đồng", không áp dụng', () => {
  const paste = (text) => readNeeds(text), real = paste('4 Kinh nghiệm thực hiện hợp đồng xây lắp tương tự(9) Từ ngày 01 tháng 01 năm 2021(10) đến thời điểm đóng thầu, nhà thầu đã hoàn thành toàn bộ hoặc hoàn thành phần lớn(11) tối thiểu 01 công trình có: loại kết cấu: công trình thi công xây dựng trong đó có bao gồm tối thiểu các hạng mục/công việc đào đất, đắp đất, kè đá, lát nền, thoát nước, cấp: cấp IV(12) có giá trị là (V): 5.447.227.000(13) VND với tư cách là nhà thầu chính (độc lập hoặc thành viên liên danh), nhà thầu quản lý hoặc nhà thầu phụ.');
  assert.equal(real.similar[0].value, 5_447_227_000); assert.match(real.similar[0].structure, /^công trình thi công xây dựng trong đó có bao gồm tối thiểu các hạng mục\/công việc đào đất/); assert.equal(real.similar[0].grade?.grade, 'IV'); assert.equal(real.similar[0].grade.up, false);
  const two = paste('Kinh nghiệm thực hiện hợp đồng xây lắp tương tự. Từ ngày 01/01/2022 đến thời điểm đóng thầu, nhà thầu đã hoàn thành tối thiểu 02 công trình có: loại kết cấu: đập đất, cấp III trở lên có giá trị là: 12,5 tỷ đồng với tư cách là nhà thầu chính.'); assert.deepEqual([two.similar[0].count, two.similar[0].value, two.similar[0].grade.grade, two.similar[0].since], [2, 12.5 * TY, 'III', '2022-01-01']);
  for (const junk of ['', 'Chào anh, gói này đóng thầu ngày mai.', 'hợp đồng tương tự']) assert.equal(paste(junk).ok, false, junk);
  const none = readNeeds({ blocks: [{ kind: 'row', cells: ['TT', 'Mô tả', 'Yêu cầu', 'Nhà thầu độc lập', 'Tài liệu cần nộp'].map((text, i) => ({ left: i * 100, right: i * 100 + 90, text })) }, { kind: 'row', cells: ['4', 'Kinh nghiệm thực hiện hợp đồng xây lắp tương tự', 'Không áp dụng', 'Không áp dụng', ''].map((text, i) => ({ left: i * 100, right: i * 100 + 90, text })) }] });
  assert.deepEqual([none.ok, none.applies, none.similar.length], [true, false, 0]);
});

test('Đọc số tiền và bỏ số chú thích đứng sau: "27.399.465.000(13)" không thành số khác', () => {
  assert.deepEqual([money('27.399.465.000'), money('27,399,465,000'), money('27 399 465 000'), money('27,4', 'tỷ'), money('850', 'triệu'), money('abc'), money('')], [27_399_465_000, 27_399_465_000, 27_399_465_000, 27.4e9, 850e6, 0, 0]);
  assert.equal(flat('có giá trị là (V): 27.399.465.000(13) VND , nhà thầu(2).'), 'có giá trị là (V): 27.399.465.000 VND, nhà thầu.');
});

/* ------------------------------------------------------------------ so với công ty mình --- */
const need = (value, structure = 'công trình thủy lợi', more = {}) => ({ applies: true, similar: [{ count: 1, unit: 'công trình', structure, grade: { grade: 'III', rank: 3, up: true }, value, since: '2021-01-01', role: '', quote: 'câu trích' }], finance: null, revenue: null, joint: 'phan-viec', ...more });
const own = (rows, more = {}) => ({ taxCode: '9900000101', read: true, rows, contracts: [], cash: 0, revenue: 0, ...more });
const DAM = { no: 'IB1', name: 'Sửa chữa đập dâng Đạ Đum', project: '', value: 4.27 * TY, at: '2024-09-01', joint: false };
const verdict = (needs, mine, price = 22.5 * TY) => judgeNeeds(needs, { price, own: mine, now: NOW });

test('Đủ, phải liên danh, khác nghề, thiếu tiền, chưa có số liệu: mỗi tình huống một câu trả lời riêng', () => {
  assert.equal(verdict(need(4 * TY), own([DAM])).verdict.id, 'du'); const joint = verdict(need(11.25 * TY), own([DAM]));
  assert.deepEqual([joint.verdict.id, joint.share, joint.cover], ['lien-danh', 37, 8_325_000_000]); assert.match(joint.verdict.text, /phần việc tới khoảng 37% gói, cỡ 8,3/); assert.equal(verdict(need(11.25 * TY, undefined, { joint: 'du-ca' }), own([DAM])).verdict.text.startsWith('Gói này đòi từng thành viên liên danh phải đủ'), true);
  const other = verdict(need(4 * TY, 'công trình giao thông đường bộ'), own([DAM])); assert.equal(other.verdict.id, 'khac-nghe'); assert.match(other.verdict.title, /giao thông/);
  assert.equal(verdict(need(4 * TY, undefined, { finance: { value: 6 * TY, quote: '' } }), own([DAM], { cash: 2 * TY })).verdict.id, 'thieu-tien'); assert.equal(verdict(need(4 * TY), {}).verdict.id, 'chua'); assert.equal(verdict({ ...need(0), applies: false, similar: [] }, own([DAM])).verdict.id, 'khong-doi'); assert.equal(verdict({ applies: null, similar: [] }, own([DAM])).verdict.id, 'chua-doc');
});

test('Chỉ dám nói "có thể đủ": gói mới trúng chưa đầy năm, gói liên danh, gói tên chung chung; không cộng nhiều gói nhỏ thành một gói lớn', () => {
  const young = verdict(need(4 * TY), own([{ ...DAM, at: '2026-10-01' }])); assert.equal(young.verdict.id, 'xem'); assert.match(young.verdict.text, /chưa đầy một năm/);
  const joint = verdict(need(4 * TY), own([{ ...DAM, joint: true }])); assert.equal(joint.verdict.id, 'xem'); assert.match(joint.verdict.text, /liên danh/); assert.equal(joint.share, 0, 'gói liên danh không cộng cho bên nào');
  const vague = verdict(need(11.25 * TY), own([DAM, { ...DAM, no: 'IB2', name: 'Gói thầu số 5: Thi công xây dựng', value: 30.9 * TY }])); assert.equal(vague.verdict.id, 'xem'); assert.match(vague.verdict.text, /^Có gói đủ giá trị nhưng tên ghi chung chung, mở hợp đồng xem/);
  // Gói tên chung chung mà lại mới trúng: vẫn không được nói "chưa đủ", nhưng phải nói đủ cả hai điều chưa chắc. Có gói tên chung chung đã qua một năm thì chỉ kể gói đó.
  const fresh = verdict(need(11.25 * TY), own([DAM, { ...DAM, no: 'IB6', name: 'Gói thầu số 2: Thi công xây dựng', value: 30.9 * TY, at: '2026-11-20' }])); assert.equal(fresh.verdict.id, 'xem'); assert.match(fresh.verdict.text, /tên ghi chung chung, lại mới trúng chưa đầy một năm: đúng loại công trình này và đã nghiệm thu thì mới được tính\./); assert.match(fresh.rows[0].text, /Còn 1 gói đủ giá trị nhưng tên không nói rõ là công trình gì, lại mới trúng chưa đầy năm, lớn nhất “Gói thầu số 2: Thi công xây dựng”/);
  const mixed = verdict(need(11.25 * TY), own([DAM, { ...DAM, no: 'IB6', name: 'Gói thầu số 2: Thi công xây dựng', value: 30.9 * TY, at: '2026-11-20' }, { ...DAM, no: 'IB7', name: 'Gói thầu số 7: Thi công xây dựng', value: 12 * TY, at: '2023-03-01' }])); assert.match(mixed.rows[0].text, /Còn 1 gói đủ giá trị nhưng tên không nói rõ là công trình gì, lớn nhất “Gói thầu số 7: Thi công xây dựng”/); assert.doesNotMatch(mixed.verdict.text, /mới trúng/);
  assert.equal(verdict(need(8 * TY), own([DAM, { ...DAM, no: 'IB3' }, { ...DAM, no: 'IB4' }])).verdict.id, 'lien-danh', 'ba gói 4,27 tỷ không thành một gói 8 tỷ'); const old = verdict(need(4 * TY), own([{ ...DAM, at: '2020-05-01' }])); assert.equal(old.verdict.id, 'lien-danh', 'gói trước mốc ngày của hồ sơ thì không tính, nhưng không phải khác nghề'); assert.match(old.rows[0].text, /đều trước 01\/01\/2021, hồ sơ không tính/);
});

test('Gói đòi hai công trình tương tự: thiếu một là chưa đủ, phần việc liên danh tính theo công trình yếu nhất; hợp đồng tự khai ngoài e-GP cũng được đem ra so', () => {
  const both = { ...need(4 * TY), similar: [need(4 * TY).similar[0], need(10 * TY, 'công trình giao thông đường bộ').similar[0]] }, half = verdict(both, own([DAM, { ...DAM, no: 'IB5', name: 'Nâng cấp đường liên xã', value: 5 * TY }]));
  assert.equal(half.verdict.id, 'lien-danh'); assert.equal(half.share, 50); assert.equal(half.rows.filter((row) => row.id.startsWith('similar')).length, 2);
  const told = verdict(need(20 * TY), own([], { contracts: [{ id: 'a', name: 'Nâng cấp hồ chứa nước (vốn ngoài e-GP)', price: 25 * TY, year: 2023, workType: 'thuy-loi' }] })); assert.equal(told.verdict.id, 'du'); assert.equal(ownWorks({ contracts: [{ id: 'a', name: 'X', price: 1, year: 2023, workType: 'thuy-loi' }] })[0].classes[0], 'thuyloi');
});

test('Nhận loại công trình theo ĐÚNG DẤU: "đắp đất" không phải "đập", "thi công" không phải "cống"; hồ sơ chỉ liệt kê việc thì không kết luận khác nghề', () => {
  assert.deepEqual([classesOf('Đào đắp đất, thi công san lấp'), classesOf('Sửa chữa đập đất'), classesOf('Xây dựng cống qua đường liên xã'), classesOf('Trường tiểu học số 2'), classesOf('Kè chống sạt lở và đường dẫn')], [[], ['thuyloi'], ['giaothong'], ['dandung'], ['thuyloi', 'giaothong']]);
  const listed = verdict(need(4 * TY, 'công trình có bao gồm các hạng mục đào đất, đắp đất, kè đá, lát nền, thoát nước'), own([{ ...DAM, name: 'Nâng cấp đường liên xã', value: 6 * TY }])); assert.notEqual(listed.verdict.id, 'khac-nghe');
});

test('Câu yêu cầu gọn để đọc, bản ghi vào Telegram và Excel; thiếu số liệu công ty mình thì không kèm câu kết luận nào', () => {
  assert.equal(similarText(need(27_399_465_000, 'công trình giao thông đường bộ').similar[0]), '1 công trình giao thông đường bộ, cấp III trở lên, từ 27,4 tỷ, làm xong từ 01/01/2021'); assert.equal(similarText({ ...need(5 * TY).similar[0], structure: 'đập đất', grade: null, since: '' }), '1 công trình đập đất, từ 5 tỷ');
  const asks = asksOf(need(11.25 * TY, undefined, { finance: { value: 6.75 * TY, quote: '' } }), { price: 22.5 * TY, own: own([DAM]), now: NOW }); assert.deepEqual([asks.value, asks.finance, asks.title], [11.25 * TY, 6.75 * TY, 'Dự một mình chưa đủ hợp đồng tương tự']); assert.equal(asksOf(need(1), { own: {} }).verdict, ''); assert.equal(asksOf(null), null);
});
