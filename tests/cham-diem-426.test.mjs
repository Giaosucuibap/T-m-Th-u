/* ============================================================================
 *  4.26.0 — CHẤM ĐIỂM THEO NGHỀ THỦY LỢI
 *
 *  Tên gói là tên thật lấy từ Báo Đấu thầu ngày 25/12/2026. Cho cùng giá, cùng hạn, cùng chủ đầu tư nên chênh lệch điểm chỉ do CÔNG VIỆC.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreTender, DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import { waterHits, phraseHits, isVagueTitle, nearWords, wantsWater, meaningfulWords, TRADE_GROUPS } from '../GiaoSuCuiBap/lib/trade-words.js';
import { hasPhrase } from '../GiaoSuCuiBap/lib/text-match.js';

const close = new Date(Date.now() + 20 * 86400000).toISOString();
const diem = (bidName, projectName = '', extra = {}, settings = {}) => scoreTender({ notifyNo: 'IB2600000001', bidName, projectName, investField: 'XL', fieldCode: 'XL', location: 'Tỉnh Lâm Đồng',
  investorName: 'Ban Quản lý dự án đầu tư xây dựng số 1', price: 2e10, closeDate: close, ...extra }, { ...DEFAULT_SETTINGS, ...settings });

test('gói thủy lợi đứng trên gói đường, gói đường đứng trên gói đèn (4.25.6 xếp ngược: đèn 70, tràn xả lũ 61)', () => {
  const tran = diem('Gói thầu số 2 Xây lắp tràn xả lũ', 'Hồ chứa nước Đạ Lây').score;
  const duong = diem('Gói thầu Thi công xây dựng', 'Đường giao thông từ xã Nam Đà đi xã Đắk Sắk').score;
  const den = diem('Gói thầu số 06 Thi công lắp đặt mới, sửa chữa, nâng cấp hệ thống chiếu sáng trên địa bàn xã Đức Trọng').score;
  assert.ok(tran > duong && duong > den, `${tran} > ${duong} > ${den}`);
  assert.ok(tran >= DEFAULT_SETTINGS.telegramMinScore, `gói tràn xả lũ phải đủ mức nhắn Telegram: ${tran}`);
  assert.ok(den < DEFAULT_SETTINGS.telegramMinScore, `gói đèn thì không: ${den}`);
  assert.ok(den >= DEFAULT_SETTINGS.reportMinScore, 'nhưng không biến mất khỏi danh sách đạt ngưỡng');
});

test('"thi công công trình" không còn được tính là có cống', () => {
  const plain = diem('Gói thầu số 5 Thi công xây dựng công trình');
  assert.deepEqual(plain.posHits, []); assert.equal(plain.parts.keywords, 0);
  assert.equal(plain.reasons.some((reason) => /cống/i.test(reason)), false);
  assert.deepEqual(diem('Xây dựng cống hộp Km3').posHits, ['cống hộp']);
  assert.deepEqual(phraseHits('Đáp ứng yêu cầu, thi công kênh mương', ['cầu', 'cống', 'kênh', 'kênh mương']), ['kênh mương'], 'cụm dài thay cụm ngắn');
});

test('tên gói chung chung: nói thẳng là chưa biết làm gì; biết tên dự án thì chấm theo dự án', () => {
  for (const name of ['Gói thầu số 4 Thi công xây dựng', 'Gói thầu Thi công xây dựng công trình', 'Gói thầu số 01 Toàn bộ chi phí xây dựng + chi phí dự phòng', 'Gói thầu số 08 Xây lắp + thiết bị', 'GOI THAU SO 5 THI CONG XAY DUNG', ''])
    assert.equal(isVagueTitle(name), true, name);
  for (const name of ['Gói thầu số 2 Xây lắp tràn xả lũ', 'Thi công kè suối Đạ Tẻh', 'Đường giao thông nông thôn']) assert.equal(isVagueTitle(name), false, name);
  const mo = diem('Gói thầu số 4 Thi công xây dựng'), ro = diem('Gói thầu số 4 Thi công xây dựng', 'Sửa chữa, nâng cấp hồ chứa nước Tư Nghĩa');
  assert.equal(mo.vagueTitle, true); assert.ok(mo.reasons.some((reason) => /Tên gói chung chung/.test(reason)));
  assert.equal(ro.vagueTitle, false); assert.ok(ro.score - mo.score >= 13, `${mo.score} → ${ro.score}`); assert.ok(ro.reasons.some((reason) => /Đúng nghề thủy lợi: hồ chứa nước/.test(reason)));
  const chu = diem('Gói thầu số 4 Thi công xây dựng', '', { investorName: 'Công ty TNHH MTV Khai thác công trình thủy lợi' });
  assert.ok(chu.score > mo.score && chu.score < ro.score, 'chủ đầu tư ngành thủy lợi: hơn một chút, không bằng khi biết rõ công trình');
});

test('mỗi từ chỉ tính một lần, trần 22 điểm, thang 0–100 giữ nguyên', () => {
  const many = diem('Kè, kênh mương, cống, đập, tràn, trạm bơm, nạo vét hồ chứa nước, khoan phụt chống thấm');
  assert.equal(many.parts.keywords, 22); assert.ok(many.score <= 100);
  assert.equal(diem('Sửa chữa kênh mương').parts.keywords, 13, 'kênh mương là một công trình, không cộng thêm "kênh", "mương"');
  assert.equal(diem('Xây dựng đường giao thông').parts.keywords, 9);
});

test('công ty nghề khác: Cấu hình không nói tới thủy lợi thì không thiên vị', () => {
  const y = { requirementText: 'Xây dựng trường học, bệnh viện', positiveKeywords: ['trường học', 'bệnh viện'] };
  assert.equal(wantsWater(y), false); assert.equal(wantsWater(DEFAULT_SETTINGS), true);
  assert.ok(diem('Xây dựng trường học', '', {}, y).score > diem('Nâng cấp hồ chứa nước', '', {}, y).score);
  assert.deepEqual(diem('Nâng cấp hồ chứa nước', '', {}, y).posHits, []);
});

test('từ khóa hạn chế và mô tả năng lực cũng so đúng dấu, bỏ chữ gói nào cũng có', () => {
  assert.deepEqual(diem('Kiên cố hóa kênh mương nội đồng').negHits, []); assert.deepEqual(diem('Mua phần mềm quản lý').negHits, ['phần mềm']);
  assert.deepEqual(meaningfulWords('Thi công xây lắp hạ tầng, thủy lợi, kênh tại các tỉnh ưu tiên').map((w) => w.text), ['hạ', 'tầng', 'thủy', 'lợi', 'kênh']);
  assert.deepEqual(diem('Gói thầu số 5 Thi công xây dựng công trình').similarityHits, []);
});

test('từ gần nghĩa gợi ý thêm: đúng nhóm, không lặp từ đã gõ, nhận cả gõ không dấu', () => {
  assert.ok(nearWords('kè').includes('chống sạt lở')); assert.equal(nearWords('kè').includes('kè'), false);
  assert.ok(nearWords('ke').includes('bảo vệ bờ')); assert.ok(nearWords('hồ chứa, đập').every((word) => !['hồ chứa', 'đập'].includes(word)));
  assert.deepEqual(nearWords('trường học'), []); assert.ok(nearWords('kè, kênh, hồ, cống, đê').length <= 5);
  // Bảng từ tự nhất quán: từ nào cũng nhận ra chính nó, và không từ nào nằm trong "thi công xây dựng công trình".
  for (const word of TRADE_GROUPS.flatMap((group) => group.words)) { assert.equal(waterHits(word).length, 1, word); assert.equal(hasPhrase('Gói thầu số 1 Thi công xây dựng công trình, toàn bộ chi phí dự phòng, thiết kế, hồ sơ', word), false, word); }
});
