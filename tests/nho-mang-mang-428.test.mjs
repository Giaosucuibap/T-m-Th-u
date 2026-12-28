/* ============================================================================
 *  4.28.0 — NHỚ MANG MÁNG VẪN RA: quên bật bộ gõ, thừa chữ, sai dấu, sai chữ, gõ kèm giá – năm – tình trạng
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fixTyping, fromTelex, fromVni, isSyllable } from '../GiaoSuCuiBap/lib/typing-fix.js';
import * as r from '../GiaoSuCuiBap/lib/recall.js';
import * as d from '../GiaoSuCuiBap/lib/discover.js';
import { PROVINCE_NAMES } from '../GiaoSuCuiBap/lib/nl-query.js';
import { ORGANIZATION_DIRECTORY } from '../GiaoSuCuiBap/lib/organization-directory-data.js';

test('quên bật Unikey: đọc được cả Telex lẫn VNI, mọi kiểu bỏ dấu, tên đất Tây Nguyên, giữ chữ hoa', () => {
  const cases = { 'hoof chuwas': 'hồ chứa', 'hoof chuaws': 'hồ chứa', 'ho62 chu71a': 'hồ chứa', kef: 'kè', 'kef suoois Ddaj Tehr': 'kè suối Đạ Tẻh', 'ke2 suo61i d9a5 te3h': 'kè suối đạ tẻh', ddaapj: 'đập', d9a65p: 'đập', 'coongs hoopj': 'cống hộp', 'keenh muwowng': 'kênh mương',
    'tramj bowm': 'trạm bơm', 'tra5m bo7m': 'trạm bơm', 'dduowngf giao thoong': 'đường giao thông', 'khoan phutj choongs thaams': 'khoan phụt chống thấm', 'thuyr lowij': 'thủy lợi', 'suwar chuwax hoof chuwas nuwowcs Taan Hoaf': 'sửa chữa hồ chứa nước Tân Hòa',
    'giengs khoan': 'giếng khoan', 'Ddaf Lajt': 'Đà Lạt', 'Ddawks Lawks': 'Đắk Lắk', 'Ddawsk Lawsk': 'Đắk Lắk', 'Ddaj Huoai': 'Đạ Huoai', 'HOOF CHUWAS': 'HỒ CHỨA', 'quoocs looj': 'quốc lộ', 'khu ta1i d9inh5 cu7': 'khu tái định cư', 'ho62 chu71a N1': 'hồ chứa N1' };
  for (const [typed, want] of Object.entries(cases)) assert.deepEqual(fixTyping(typed), { text: want, from: typed }, typed);
});

test('gõ không dấu, số hiệu, chữ tiếng Anh, mã hồ sơ: không bị đổi nhầm', () => {
  for (const typed of ['ho chua', 'ke', 'ke2', 'ke2 ben suoi', 'N1', 'kenh N1', 'QL27', 'DT725', 'thon4', 'ap3', 'THCS', 'BTXM', 'box culvert', 'box', 'gas', 'cos san nen', 'resort', 'PL2600110001', 'IB2600810001, IB2600810002', 'ho xuan huong 2', 'kênh mương', 'hồ chuwas', '', '15 ty']) assert.equal(fixTyping(typed).from, '', typed);
  // Mọi tên đơn vị trong danh mục và mọi tên tỉnh, viết không dấu: không chữ nào bị đọc thành Telex.
  const plain = (text) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D'), names = [...ORGANIZATION_DIRECTORY.entries.flatMap((entry) => [entry.name || entry.legalName, ...(entry.formerNames || [])]), ...PROVINCE_NAMES].filter(Boolean);
  assert.ok(names.length > 700); assert.deepEqual(names.map(plain).filter((name) => fixTyping(name).from), []);
  assert.equal(isSyllable('hoof'), false); assert.equal(isSyllable('kenh'), true); assert.equal(fromTelex('chua'), '', 'không có phím dấu thì không phải Telex'); assert.equal(fromVni('n1'), '');
});

test('tách tên riêng khỏi từ nghề và chữ chung', () => {
  const runs = (text) => r.nameRuns(text).map((run) => run.map((word) => word.text).join(' '));
  assert.deepEqual(runs('kè suối Đạ Hàm xã Đạ Tẻh'), ['Đạ Hàm', 'Đạ Tẻh']); assert.deepEqual(runs('nâng cấp hồ chứa nước Đắk Re và Đắk Toa'), ['Đắk Re', 'Đắk Toa']); assert.deepEqual(runs('trường tiểu học Nguyễn Văn Trỗi'), ['Nguyễn Văn Trỗi']); assert.deepEqual(runs('xã Bảo Lâm 1'), ['Bảo Lâm 1']);
  assert.deepEqual(runs('kenh n2 xa quang lap'), ['quang lap'], 'gõ không dấu: "lap" ở đây là tên, không phải "lắp"'); for (const text of ['hồ chứa', 'kênh mương', 'thi công xây dựng', 'cống hộp', 'đường BTXM']) assert.deepEqual(runs(text), [], text);
  assert.deepEqual(r.namePieces('kè suối Đạ Hàm xã Đạ Tẻh'), ['Đạ Hàm', 'Đạ Tẻh']); assert.deepEqual(r.namePieces('sửa chữa hồ Nghĩa'), ['hồ Nghĩa']); assert.deepEqual(r.namePieces('Đạ Hàm Đạ Tẻh'), ['Đạ Hàm', 'Đạ Tẻh']); assert.deepEqual(r.namePieces('Đạ Hàm'), [], 'chính nó rồi thì khỏi hỏi lại');
  assert.equal(r.isNamed('hồ Nghĩa'), true); assert.equal(r.isNamed('kênh mương'), false); assert.equal(r.isBare('Sửa chữa, nâng cấp'), true); assert.equal(r.isKindOnly('kè suối'), true);
});

test('khớp một phần: tên riêng nặng hơn chữ chung, nói rõ thiếu chữ nào; khác dấu, khác một chữ thì gần hơn hẳn chữ lạ', () => {
  const share = (text, phrase) => r.recallShare([text], phrase);
  const right = share('Kè chống sạt lở suối Đạ Hàm', 'kè suối Đạ Hàm xã Đạ Tẻh'), other = share('Kè chống sạt lở suối Đạ Lây', 'kè suối Đạ Hàm xã Đạ Tẻh'); assert.ok(right.share > other.share); assert.deepEqual(right.missing, ['Tẻh']);
  assert.ok(share('Kè suối Đạ Hàm', 'kè suối đạ hàn').share > share('Kè suối Đạ Lây', 'kè suối đạ hàn').share, 'nhớ sai một chữ cái vẫn đứng trên');
  assert.deepEqual(share('Sửa chữa hồ Đa Quý', 'hồ Đa Quy'), { share: 0.924, missing: [], accents: true });
  assert.equal(share('Kè bờ tả sông La Ngà', 'kè suối Tà Lài').accents, false, '"tả" trùng "Tà" một chữ là tình cờ'); assert.deepEqual(r.recallShare([], 'hồ'), { share: 0, missing: [], accents: false });
});

test('sai dấu ở tên riêng vẫn nhận và ghi lại đúng chữ của e-GP; từ nghề thì vẫn phải đúng dấu', () => {
  assert.equal(r.otherAccents(['Sửa chữa hồ Đa Quý'], 'hồ Đa Quy'), 'hồ Đa Quý'); assert.equal(r.otherAccents(['Nạo vét hồ Đạ Hàm'], 'hồ đa hàm'), 'hồ Đạ Hàm'); assert.equal(r.otherAccents(['Kè chống sạt lở suối Đạ Hàm'], 'kè suối Đa Hàm'), 'Đạ Hàm');
  for (const [text, phrase] of [['Thi công hợp phần 2', 'cống hộp'], ['Kế hoạch suối Đạ Hàm', 'kè Đạ Hàm'], ['Sửa chữa hồ Đa Quý', 'ho da quy'], ['Hộ nghèo xã Tân Hòa', 'hồ Tân Hoa'], ['Đường Tân Hòa', 'hồ Tân Hoa']]) assert.equal(r.otherAccents([text], phrase), '', `${text} ⟵ ${phrase}`);
  assert.deepEqual(d.relevance({ project: ['Sửa chữa hồ Đa Quý'] }, ['hồ Đa Quy']), { tier: 2, share: 1, phrase: 'hồ Đa Quy', accents: 'hồ Đa Quý' });
});

test('"Có phải anh tìm": chỉ gợi ý tên máy đã gặp, gõ đúng rồi thì im', () => {
  const names = r.gatherNames(['Kè chống sạt lở suối Đạ Hàm', 'Nâng cấp hồ chứa nước Đạ Tẻh', 'Hồ chứa nước Tân Rai', 'Kênh Đạ Đờn', 'Nâng cấp hồ chứa nước Đạ Tẻh (bổ sung)']);
  assert.deepEqual(r.nearNames('kè đạ hàn', names), ['kè Đạ Hàm']); assert.deepEqual(r.nearNames('hồ đạ tẻ', names), ['hồ Đạ Tẻh']); assert.deepEqual(r.nearNames('hồ tân dai', names), ['hồ Tân Rai'], 'r và d đọc như nhau ở nhiều nơi'); assert.deepEqual(r.nearNames('hồ đạ đơn', names), [], 'chỉ sai dấu thì đã nhận rồi'); assert.deepEqual(r.nearNames('hồ chứa', names), []);
});

test('chữ viết tắt: tìm cả cách viết đủ; số hiệu đường thì không đụng tới', () => {
  assert.equal(r.spelledOut('đường BTXM thôn 4'), 'đường bê tông xi măng thôn 4'); assert.equal(r.spelledOut('hệ thống HTKT khu TĐC'), 'hệ thống hạ tầng kỹ thuật khu tái định cư'); assert.equal(r.spelledOut('TL 725'), ''); assert.equal(r.spelledOut('hồ chứa'), '');
  assert.deepEqual(d.wideOf(['đường BTXM']), ['đường bê tông xi măng']); assert.deepEqual(d.firstTasks(['đường BTXM'], { provinces: [] }).filter((task) => task.step === 'plans').map((task) => [task.phrase, task.wide || '']), [['đường BTXM', ''], ['đường bê tông xi măng', 'đường BTXM']]);
  assert.equal(d.phrasesText({ phrases: ['đường BTXM'], wide: ['đường bê tông xi măng'] }), '“đường BTXM” (cả “đường bê tông xi măng”)');
});

test('điều nhớ kèm thành bộ lọc: giá, năm, tình trạng; tên công trình không bị cắt nhầm', () => {
  const read = (text) => { const { text: rest, view, said } = r.readRemembered(text, { now: Date.parse('2026-12-25T03:00:00Z') }); return [rest, view, said.map((one) => one.label).join(' · ')]; }, ty = 1e9;
  const cases = [['hồ chứa khoảng 15 tỷ', 'hồ chứa', { minPrice: 10.5 * ty, maxPrice: 19.5 * ty }, 'giá khoảng 15 tỷ'], ['kè dưới 20 tỷ', 'kè', { minPrice: 0, maxPrice: 20 * ty }, 'giá đến 20 tỷ'], ['kênh mương từ 3 đến 10 tỷ năm 2025', 'kênh mương', { minPrice: 3 * ty, maxPrice: 10 * ty, year: 2025 }, 'giá từ 3 tỷ đến 10 tỷ · năm 2025'],
    ['hồ chứa, giá trên 12,5 tỷ', 'hồ chứa', { minPrice: 12.5 * ty, maxPrice: 0 }, 'giá từ 12,5 tỷ'], ['hồ chứa 3-5 tỷ đã có kết quả', 'hồ chứa', { minPrice: 3 * ty, maxPrice: 5 * ty, side: 'da', stage: 'DONE' }, 'giá từ 3 tỷ đến 5 tỷ · đã có kết quả'], ['kè suối đạ hàm sắp mời thầu', 'kè suối đạ hàm', { side: 'chua', stage: 'SOON' }, 'sắp mời thầu'],
    ['hồ chứa đang mời', 'hồ chứa', { side: 'chua', stage: 'OPEN' }, 'đang mời thầu'], ['ke dap da mo thau', 'ke dap', { side: 'da', stage: '' }, 'đã mở thầu'], ['kè chưa đấu', 'kè', { side: 'chua', stage: '' }, 'chưa mở thầu'], ['ai trúng gói kè Đạ Lây', 'gói kè Đạ Lây', { side: 'da', stage: 'DONE' }, 'đã có kết quả'], ['kè 800 triệu', 'kè', { minPrice: 0.56 * ty, maxPrice: 1.04 * ty }, 'giá khoảng 800 triệu']];
  for (const [typed, rest, view, said] of cases) assert.deepEqual(read(typed), [rest, view, said], typed);
  for (const typed of ['công ty cổ phần', 'đập đá dầu tiếng', 'sắp đầu tư hồ chứa', 'sap dau tu ho chua', 'kênh mương giai đoạn 2021-2025', 'đường 2 tỷ lệ', 'hồ chứa', 'cụm đầu mối', 'nghĩa trang liệt sĩ', 'kè đã xuống cấp']) assert.deepEqual(read(typed), [typed, {}, ''], typed);
  assert.deepEqual(r.codesIn('Gói IB2600455310-00, pl2600333000; KHLCNT PL2600333000 (IB26004553109 sai)'), ['IB2600455310', 'PL2600333000']);
});

test('nơi chốn gõ kèm tách khỏi tên công trình; "liên xã", "xả lũ" thì không', () => {
  const read = (text) => { const { phrases, locals, province } = d.readWords(text, { places: true }); return [phrases, locals, province]; };
  assert.deepEqual(read('kè suối Đạ Hàm xã Đạ Tẻh'), [['kè suối Đạ Hàm'], ['xã Đạ Tẻh'], '']); assert.deepEqual(read('kè, xã Đạ Tẻh'), [['kè'], ['xã Đạ Tẻh'], '']); assert.deepEqual(read('kè suối ở huyện Đơn Dương, Lâm Đồng'), [['kè suối'], ['huyện Đơn Dương'], 'Lâm Đồng']);
  assert.deepEqual(read('UBND xã Quảng Lập'), [['UBND xã Quảng Lập'], [], '']); for (const text of ['đường liên xã Hòa Ninh', 'tràn xả lũ', 'gói thầu số 4', 'xả lũ hồ Đạ Tẻh']) assert.deepEqual(read(text), [[text], [], ''], text);
  // Cụm trần ("kè") ở một xã: hỏi câu có cả tên xã trước, rồi mới hỏi cụm rộng.
  assert.deepEqual(d.firstTasks(['kè'], { provinces: [], locals: ['xã Đạ Tẻh'] }).filter((task) => task.step === 'plans').map((task) => task.phrase), ['kè Đạ Tẻh', 'kè']);
  assert.deepEqual(read('Sửa chữa, nâng cấp hồ chứa nước Tân Hòa'), [['nâng cấp hồ chứa nước Tân Hòa'], [], '']); assert.deepEqual(read('sửa chữa, nâng cấp'), [['sửa chữa', 'nâng cấp'], [], '']);
});

test('các tệp mới là phần tính toán thuần: không đụng mạng, bộ nhớ, giao diện', () => {
  for (const file of ['typing-fix.js', 'recall.js', 'packages.js']) assert.doesNotMatch(fs.readFileSync(new URL(`../GiaoSuCuiBap/lib/${file}`, import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, ''), /\b(?:chrome|document|window|localStorage|fetch)\s*[.(]/, file);
});
