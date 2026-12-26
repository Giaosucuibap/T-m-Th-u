/* ============================================================================
 *  4.26.0 — SO TỪ KHOÁ: đúng dấu, đúng từ, đúng cụm
 *
 *  Các tên gói dưới đây là tên THẬT, lấy nguyên văn từ Báo Đấu thầu ngày 25/12/2026 (tên doanh nghiệp không ghi vào đây).
 * ========================================================================== */
import test from 'node:test';
import { excludeNote, attachExcludeNote } from '../GiaoSuCuiBap/lib/exclude-note.js';
import assert from 'node:assert/strict';
import { accentKey, plainKey, wordsOf, compileQuery, matchesQuery, matchesExcludeKeywords, excludedBy, splitPhrases, hasPhrase, missingWords, matchLevel, markHtml, planTopic, projectTexts, intended } from '../GiaoSuCuiBap/lib/text-match.js';
import { passesHardFilter, hardFilterReason } from '../GiaoSuCuiBap/lib/hard-filter.js';
import { filterAndSort } from '../GiaoSuCuiBap/lib/decision.js';

/* [tên gói, tên dự án] — 15 gói thủy lợi / công trình nước ở Lâm Đồng. */
export const THUY_LOI = [
  ['Gói thầu số 29 Xây lắp toàn bộ công trình (trừ hạng mục đường dây trung, hạ thế và trạm biến áp phần đầu mối)', 'Dự án Hồ chứa nước Ka Pét, xã Hàm Thạnh, tỉnh Lâm Đồng'],
  ['Gói thầu số 10: Thi công xây dựng và lắp đặt thiết bị', 'Hệ thống kênh mương hồ Đạ Lây, Đạ Sị'],
  ['Gói thầu Thi công xây dựng công trình', "Nâng cấp, cải tạo công trình thủy lợi Đắk D'rông"],
  ['Gói thầu số 33 Thi công xây dựng (T-10)', 'Cải thiện cơ sở hạ tầng nhằm phát triển nông nghiệp tại tỉnh Lâm Đồng (giai đoạn 1)'],
  ['Gói thầu số 4 Thi công xây dựng', 'Sửa chữa, nâng cấp hồ chứa nước Tư Nghĩa, huyện Cát Tiên (tỉnh Lâm Đồng)'],
  ['Gói thầu số 5 Thi công xây dựng công trình', 'Dự án Khắc phục hậu quả thiên tai suối Đa Tam đoạn qua thôn Định An, xã Hiệp An'],
  ['Gói thầu số 16 Xây lắp toàn bộ công trình', 'Kè bảo vệ bờ biển phía Bắc đảo Phú Quý'],
  ['Gói thầu số 2 Xây lắp tràn xả lũ', 'Hồ chứa nước Đạ Lây']
];

test('từ khoá so theo TỪ và theo DẤU: các chữ từng nhận nhầm nay không nhận nữa', () => {
  for (const [word, wrong] of [['kè', 'Tư vấn thiết kế kết cấu kênh dẫn'], ['cống', 'Thi công xây dựng công trình'], ['hồ', 'Hộ dân thôn 3 học nghề cho phụ nữ'],
    ['đập', 'Đào đắp đất nền đường'], ['cừ', 'Khu dân cư Phường 1'], ['cầu', 'Kết cấu mặt đường'], ['tràn', 'Đường Trần Phú'], ['mương', 'Phường Mường Thanh']]) {
    assert.equal(matchesQuery(wrong, word), false, `"${word}" không được nhận: ${wrong}`);
  }
  for (const [word, right] of [['kè', 'Kè chống sạt lở suối Đạ Tẻh'], ['cống', 'Cống tiêu kết hợp đường'], ['hồ', 'Sửa chữa hồ Đan Kia'], ['đập', 'Đập dâng Đạ Nhim'], ['tràn', 'Xây lắp tràn xả lũ']]) {
    assert.equal(matchesQuery(right, word), true, `"${word}" phải nhận: ${right}`);
  }
});

test('từ đồng âm khác nghĩa: gõ "hồ" là tìm hồ nước; gõ đủ cụm thì tìm đúng cụm', () => {
  assert.equal(matchesQuery('Lập hồ sơ mời thầu', 'hồ'), false);
  assert.equal(matchesQuery('Lập hồ sơ mời thầu', 'hồ sơ'), true);
  assert.equal(matchesQuery('Đường Hồ Chí Minh đoạn qua Lâm Đồng', 'hồ'), false);
  assert.equal(matchesQuery('Đường Hồ Chí Minh đoạn qua Lâm Đồng', 'hồ chí minh'), true);
  assert.equal(matchesQuery('Nâng cấp hồ số 4 xã Đạ Tẻh', 'hồ'), true, 'hồ số 4 không phải hồ sơ');
  assert.equal(matchesQuery('NANG CAP HO SO 4', 'hồ'), true); assert.equal(matchesQuery('LAP HO SO MOI THAU', 'hồ'), false);
  assert.equal(matchesQuery('Đáp ứng yêu cầu kỹ thuật', 'cầu'), false); assert.equal(matchesQuery('Xây dựng cầu Đạ Đờn', 'cầu'), true);
});

test('gõ không dấu vẫn nhận; một từ nghề gõ tắt thì hiểu đúng nghề', () => {
  assert.equal(matchesQuery('Sửa chữa hồ chứa nước Tư Nghĩa', 'ho chua nuoc tu nghia'), true);
  assert.equal(matchesQuery('Đường Trần Phú', 'tran phu'), true, 'có thêm chữ khác thì không đoán thành "tràn"');
  assert.equal(intended('ke'), 'kè'); assert.equal(intended('dap'), 'đập'); assert.equal(intended('kế'), 'kế', 'đã gõ dấu thì giữ nguyên');
  assert.equal(matchesQuery('Tư vấn thiết kế', 'ke'), false); assert.equal(matchesQuery('Kè suối', 'ke'), true);
  assert.equal(matchesQuery('THI CONG KENH MUONG NOI DONG', 'kênh mương'), true, 'tên e-GP ghi không dấu vẫn nhận khi gõ có dấu');
});

test('hai kiểu đặt dấu thanh, chữ dựng rời (NFD) và số liền chữ đều là một', () => {
  assert.equal(accentKey('thuỷ'), accentKey('thủy')); assert.equal(accentKey('hoà'), accentKey('hòa')); assert.equal(accentKey('quý'), accentKey('qúy'));
  assert.notEqual(accentKey('à'), accentKey('a1')); assert.notEqual(accentKey('kè'), accentKey('kế')); assert.equal(plainKey('Đập'), 'dap');
  assert.equal(matchesQuery('Kiên cố hoá kênh'.normalize('NFD'), 'kiên cố hóa'), true);
  assert.equal(matchesQuery('Nâng cấp QL.27 đoạn Km83+000', 'QL27'), true); assert.equal(matchesQuery('Kênh N-1', 'kênh N1'), true); assert.equal(matchesQuery('Kênh N11', 'kênh N1'), false);
  assert.deepEqual(wordsOf('ĐT.725').map((w) => w.p), ['dt', '725']);
});

test('ô "Không chứa từ": hiểu CẢ CỤM, không loại oan gói thủy lợi thật nào', () => {
  // Bản 4.25.6 mất 13/15 với "trụ sở", 14/15 với "cổng" (số đo ngày 25/12/2026).
  for (const word of ['trụ sở', 'cổng', 'nhà văn hóa', 'hộ', 'tư vấn', 'nội thất, phần mềm', 'trường học', 'cây xanh']) {
    for (const [name, project] of THUY_LOI) assert.equal(matchesExcludeKeywords([name, project], word), true, `"${word}" loại oan: ${name}`);
  }
  assert.equal(excludedBy('Xây dựng trụ sở UBND xã', 'nội thất, trụ sở'), 'trụ sở');
  assert.equal(excludedBy(['Gói thầu số 1', 'Xây dựng trụ sở UBND xã'], 'trụ sở'), 'trụ sở', 'loại theo cả tên dự án');
  assert.equal(excludedBy('Kiên cố hóa kênh mương nội đồng', 'nội thất, phần mềm'), '');
  assert.deepEqual(splitPhrases('nội thất, phần mềm; “trụ sở”\nkè | cống'), ['trụ sở', 'nội thất', 'phần mềm', 'kè', 'cống']);
  assert.deepEqual(splitPhrases('thuỷ lợi, thủy lợi, -kè, , '), ['thuỷ lợi', 'kè'], 'bỏ trùng, bỏ dấu trừ thừa, bỏ mục rỗng');
  assert.deepEqual(splitPhrases('nội thất phần mềm'), ['nội thất phần mềm'], 'không có dấu tách thì là MỘT cụm: thà hiện thừa còn hơn mất gói');
});

test('cụm trong ngoặc kép phải liền nhau và không vắt qua ranh giới tên gói | tên dự án', () => {
  assert.equal(matchesQuery('Trường mầm non, học kỳ 2', '"trường học"'), false); assert.equal(matchesQuery('Thi công trường học', '“trường học”'), true);
  assert.equal(hasPhrase(['Sửa chữa kênh', 'Mương thoát nước'], 'kênh mương'), false);
  assert.deepEqual(missingWords('Kè suối Đạ Tẻh', 'kè suối Đạ Huoai'), ['Huoai']);
});

test('lọc nhanh: chữ đang gõ dở và mẩu mã vẫn nhận, nhưng có dấu thì đúng dấu', () => {
  const rows = [{ key: 'a', bidName: 'Kiên cố hóa kênh mương', notifyNo: 'IB2600455310', score: 1 }, { key: 'b', bidName: 'Gói thầu số 4', projectName: 'Hồ chứa nước Tư Nghĩa', notifyNo: 'IB2600455999', score: 2 }, { key: 'c', bidName: 'Tư vấn thiết kế', notifyNo: 'IB2600111111', score: 3 }];
  const loc = (text) => filterAndSort(rows, { text, sortBy: 'score' }).map((r) => r.key).sort().join('');
  assert.equal(loc('kên'), 'a'); assert.equal(loc('455'), 'ab'); assert.equal(loc('IB26004'), 'ab'); assert.equal(loc('hồ ch'), 'b', 'tìm được theo tên dự án'); assert.equal(loc('kế'), 'c'); assert.equal(loc('kè'), '');
  assert.equal(compileQuery('-', { live: true })('gì cũng được'), true, 'mới gõ dấu trừ thì chưa loại gì');
});

test('tên kế hoạch: bỏ phần khuôn sáo "Kế hoạch lựa chọn nhà thầu…", giữ phần nói về công trình', () => {
  for (const [name, topic] of [
    ['Kế hoạch lựa chọn nhà thầu bổ sung Dự án: Nâng cấp, cải tạo Quốc lộ 27 đoạn Km83+000 đến Km106+000', 'Nâng cấp, cải tạo Quốc lộ 27 đoạn Km83+000 đến Km106+000'],
    ['KHLCNT các gói thầu thuộc dự án: Kè suối Đạ Tẻh', 'Kè suối Đạ Tẻh'], ['Kế hoạch lựa chọn nhà thầu Nhà văn hóa thôn 3', 'Nhà văn hóa thôn 3'],
    ['Phê duyệt điều chỉnh kế hoạch lựa chọn nhà thầu (điều chỉnh lần 2) công trình: Đập dâng Đạ Nhim', 'Đập dâng Đạ Nhim'],
    ['Kế hoạch lựa chọn nhà thầu giai đoạn 2 dự án Hồ Ta Hoét', 'Hồ Ta Hoét'], ['Sửa chữa hồ Đan Kia', 'Sửa chữa hồ Đan Kia'], ['', '']]) assert.equal(planTopic(name), topic);
  // Không bỏ thì gõ "nhà" ra mọi kế hoạch, loại "nhà" thì mất sạch.
  assert.deepEqual(projectTexts({ projectName: 'Kè suối Đạ Tẻh', planName: 'Kế hoạch lựa chọn nhà thầu dự án: Kè suối Đạ Tẻh' }), ['Kè suối Đạ Tẻh']);
  assert.equal(passesHardFilter({ bidName: 'Gói thầu số 1', planName: 'Kế hoạch lựa chọn nhà thầu Kè suối' }, { excludeKeywords: 'nhà, kế hoạch' }).state, 'MATCH');
  const started = performance.now(); planTopic(`Kế hoạch lựa chọn nhà thầu ${'bổ sung điều chỉnh đợt 1 '.repeat(400)}!`); assert.ok(performance.now() - started < 200, 'mẫu tách không được chạy theo cấp số nhân');
});

test('cổng tiêu chí: tìm "hồ chứa" ra cả ba hồ thật mà gói xây lắp chỉ tên "Gói thầu số…"; nói rõ vì chữ nào khi loại', () => {
  const found = THUY_LOI.filter(([bidName, projectName]) => passesHardFilter({ bidName, projectName }, { keyword: 'hồ chứa' }).ok).map((r) => r[1]);
  assert.deepEqual(found, ['Dự án Hồ chứa nước Ka Pét, xã Hàm Thạnh, tỉnh Lâm Đồng', 'Sửa chữa, nâng cấp hồ chứa nước Tư Nghĩa, huyện Cát Tiên (tỉnh Lâm Đồng)', 'Hồ chứa nước Đạ Lây']);
  const out = passesHardFilter({ bidName: 'Gói thầu số 1', projectName: 'Xây dựng trụ sở UBND xã' }, { excludeKeywords: 'nội thất, trụ sở' });
  assert.equal(out.state, 'OUT_OF_RANGE'); assert.equal(out.word, 'trụ sở'); assert.equal(hardFilterReason(out), 'Có từ loại trừ “trụ sở”');
  assert.equal(hardFilterReason(passesHardFilter({ bidName: 'Đường giao thông' }, { keyword: 'kè suối' })), 'Tên gói và tên dự án không có “kè suối”');
  assert.equal(hardFilterReason(passesHardFilter({ bidName: 'Kè sông' }, { mustKeywords: 'kè suối' })), 'Thiếu từ bắt buộc “suối”');
  assert.equal(hardFilterReason({ reason: 'exclude', state: 'OUT_OF_RANGE' }), 'Có từ khóa loại trừ', 'lượt cũ chưa lưu chữ thì giữ câu chung');
  assert.equal(passesHardFilter({ projectName: 'Kè suối' }, { keyword: 'kè' }).state, 'INSUFFICIENT', 'chưa có tên gói thì vẫn là thiếu dữ liệu, không kết luận khớp');
  assert.equal(passesHardFilter({ projectName: 'Xây trụ sở' }, { excludeKeywords: 'trụ sở' }).state, 'OUT_OF_RANGE');
});

test('mức liên quan và tô đậm chỗ khớp (an toàn với chữ lạ)', () => {
  assert.equal(matchLevel('Sửa chữa hồ chứa nước', 'hồ chứa').level, 3); assert.equal(matchLevel('Kè chống sạt lở suối Đạ Tẻh', 'kè suối').level, 2);
  assert.deepEqual(matchLevel('Kè sông Đa Nhim', 'kè suối'), { level: 1, share: 0.5 }); assert.equal(matchLevel('Đường', 'kè').level, 0);
  assert.equal(markHtml('Kè suối <Đạ Tẻh> & kè sông', 'kè'), '<mark>Kè</mark> suối &lt;Đạ Tẻh&gt; &amp; <mark>kè</mark> sông');
  assert.equal(markHtml('Hồ chứa nước', ['hồ chứa', 'chứa nước']), '<mark>Hồ chứa</mark><mark> nước</mark>', 'hai cụm gối nhau không lồng thẻ');
  assert.equal(markHtml('<script>', []), '&lt;script&gt;');
});

test('ô "Không chứa từ" viết liền nhiều cụm (tiêu chí lưu từ bản cũ): nói rõ đang loại nguyên cụm, có dấu phẩy thì thôi nhắc', () => {
  assert.deepEqual(excludeNote('nội thất phần mềm'), { text: 'Đang loại nguyên cụm “nội thất phần mềm”. Muốn loại riêng từng cụm thì thêm dấu phẩy ở giữa.', fix: { label: 'Tách thành: nội thất, phần mềm', value: 'nội thất, phần mềm' } });
  for (const fine of ['', '  ', 'nội thất', 'nhà văn hóa', 'nội thất, phần mềm', '"nội thất" "phần mềm"', null, undefined]) assert.equal(excludeNote(fine).text, '', String(fine));
  const listeners = {}, notes = [];
  globalThis.document = { createElement: () => ({ setAttribute() {}, addEventListener() {}, append() {}, className: '', textContent: '', hidden: false }) };
  try {
    const input = { value: '', after: (el) => notes.push(el), addEventListener: (type, fn) => { listeners[type] = fn; } }, paint = attachExcludeNote(input);
    assert.equal(notes[0].hidden, true); input.value = 'nội thất phần mềm'; paint(); assert.deepEqual([notes[0].hidden, /thêm dấu phẩy/.test(notes[0].textContent)], [false, true]);
    input.value = 'nội thất, phần mềm'; listeners.input(); assert.equal(notes[0].hidden, true);
  } finally { delete globalThis.document; }
  assert.doesNotThrow(() => attachExcludeNote(null)());
});
