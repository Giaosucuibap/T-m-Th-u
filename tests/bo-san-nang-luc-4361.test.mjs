/* ============================================================================
 *  BỘ SĂN THEO NĂNG LỰC KHI CỤM NHIỀU HƠN CHỖ (4.36.1)
 *
 *  Ba bộ săn, mỗi bộ bốn cụm, là mười hai chỗ. Một bảng kê thật cho nhiều loại việc hơn thế, và xếp theo số hợp đồng thì "cầu" (chỉ có ở ô Hạng mục chính của vài hợp đồng
 *  hồ chứa, dạng "cầu qua tràn") chiếm một chỗ trong khi "đê" (có hợp đồng riêng) bị để ngoài. Gói cầu không bao giờ "vừa sức" với công ty ấy, gói đê thì có.
 *  Quy tắc: KHI CỤM NHIỀU HƠN CHỖ, loại việc đã có hợp đồng làm việc chính được chọn trước, loại việc mới có ở dạng một phần đứng sau, rồi tới cụm gọi cả một nhóm.
 *  Đủ chỗ thì thứ tự giữ nguyên như bản trước.
 *
 *  Mọi tên hợp đồng, địa danh, giá trị ở đây là BỊA.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { huntWords, suggestHunts, leftText, capacityOf, HUNT_SETS_MAX } from '../GiaoSuCuiBap/lib/own-fit.js';
import { MAX_PHRASES } from '../GiaoSuCuiBap/lib/discover.js';
import { validateHunt } from '../GiaoSuCuiBap/lib/hunts.js';

const T = (n) => Math.round(n * 1e9), NOW = Date.parse('2026-12-28T03:00:00Z');
const one = (name, ty, more = {}) => ({ id: `c${name.length}-${ty}`, name, price: T(ty), doneDate: '2024-06-30', province: 'Lâm Đồng', ...more });
/* Ba hợp đồng hồ chứa ghi "cầu qua tràn" ở ô Hạng mục chính: cầu có mặt ba lần mà chưa lần nào là việc chính. */
const HO = [one('Nâng cấp hồ chứa nước Suối Đá', 40, { works: 'Đập đất, tràn xả lũ, cầu qua tràn' }), one('Sửa chữa hồ chứa nước Bàu Sen', 22, { works: 'Gia cố mái đập; cầu qua tràn dài 12 m' }), one('Nâng cấp hồ chứa nước Đồi Thông', 18, { works: 'Tràn xả lũ, cầu qua tràn' })];
/* Mười một loại việc khác, mỗi loại một hợp đồng riêng. Đê và trụ sở nhỏ nhất nên đứng cuối khi xếp theo số hợp đồng rồi giá trị. */
const RIENG = [one('Kiên cố hoá kênh mương nội đồng thôn 2', 15), one('Kè chống sạt lở bờ suối Tân Hội', 14), one('Xây dựng cống tiêu Bình An', 13), one('Trạm bơm điện Phú Hội', 12), one('Cấp nước sinh hoạt thôn 5', 11),
  one('Nạo vét suối Cát', 10), one('Đường giao thông nông thôn thôn 4', 9), one('Thoát nước khu phố 3', 8), one('Khoan phụt chống thấm nền nhà máy', 7), one('Nâng cấp đê bao Tân Lập', 6), one('Sửa chữa trụ sở làm việc xã Bình An', 1)];
const DAY = [...HO, ...RIENG];
const keys = (plan) => plan.hunts.map((hunt) => hunt.criteria.keyword);

test('bảng kê có mười bốn loại việc: danh sách cụm vẫn như trước, "cầu" đứng đầu vì có ba hợp đồng nhắc tới (cùng số hợp đồng, cùng giá trị thì theo vần)', () => {
  const words = huntWords(DAY); assert.equal(words.length, 14, words.map((w) => w.phrase).join(', '));
  assert.deepEqual(words.slice(0, 3).map((w) => `${w.phrase}:${w.count}`), ['cầu:3', 'đập:3', 'hồ chứa:3']); assert.deepEqual(Object.keys(words[0]), ['phrase', 'count', 'value'], 'huntWords không lộ thêm trường nào');
  assert.ok(words.findIndex((w) => w.phrase === 'cầu') < words.findIndex((w) => w.phrase === 'đê')); assert.deepEqual(words.slice(-2).map((w) => w.phrase), ['đê', 'trụ sở']);
});

test('thiếu chỗ: loại việc có hợp đồng riêng vào bộ săn trước, "cầu" mới là một phần việc nên nhường chỗ cho "đê"', () => {
  const plan = suggestHunts(DAY); assert.equal(plan.hunts.length, HUNT_SETS_MAX); assert.ok(plan.hunts.every((hunt) => hunt.criteria.keyword.split(', ').length === MAX_PHRASES));
  const taken = keys(plan).join(', ').split(', '); assert.ok(!taken.includes('cầu'), `cầu không vào bộ nào: ${taken}`); assert.ok(taken.includes('đê'), `đê có chỗ: ${taken}`);
  assert.deepEqual(keys(plan), ['đập, hồ chứa, kênh mương, kè', 'cống, trạm bơm, cấp nước, nạo vét', 'đường giao thông, thoát nước, khoan phụt, đê']);
  assert.deepEqual(plan.left, ['trụ sở', 'cầu']); assert.deepEqual(plan.yielded, ['cầu']); assert.equal(plan.words.length, 14, 'danh sách cụm hiện trên màn hình không mất cụm nào');
  // Bảng sức nói cùng một điều: cầu không ra con số, đê thì có.
  const groups = capacityOf({ contracts: DAY, rows: [] }, { now: NOW }).groups, of = (label) => groups.find((group) => group.label === label);
  assert.equal(of('cầu').best, null); assert.ok(of('cầu').part, 'cầu mới có ở dạng một phần'); assert.equal(of('đê').best.value, T(6)); assert.equal(of('đê').alone, T(12));
});

test('thiếu đúng một chỗ cũng vậy: mười ba cụm thì "cầu" là cụm đứng ngoài, không phải "đê"', () => {
  const plan = suggestHunts([...HO, ...RIENG.slice(0, 10)]); assert.equal(plan.words.length, 13);
  assert.deepEqual(keys(plan), ['đập, hồ chứa, kênh mương, kè', 'cống, trạm bơm, cấp nước, nạo vét', 'đường giao thông, thoát nước, khoan phụt, đê']); assert.deepEqual([plan.left, plan.yielded], [['cầu'], ['cầu']]);
});

test('đủ chỗ thì thứ tự giữ nguyên như bản trước: cụm nào cũng được tìm, không đổi tên bộ săn người dùng đã quen', () => {
  const few = [...HO, ...RIENG.slice(0, 8)], plan = suggestHunts(few); assert.equal(plan.words.length, 11);
  assert.deepEqual(keys(plan), ['cầu, đập, hồ chứa, kênh mương', 'kè, cống, trạm bơm, cấp nước', 'nạo vét, đường giao thông, thoát nước']); assert.deepEqual([plan.left, plan.yielded], [[], []]);
  // Vừa khít mười hai cụm: vẫn chưa thiếu chỗ.
  const exact = suggestHunts([...HO, ...RIENG.slice(0, 9)]); assert.equal(exact.words.length, 12); assert.deepEqual(keys(exact), ['cầu, đập, hồ chứa, kênh mương', 'kè, cống, trạm bơm, cấp nước', 'nạo vét, đường giao thông, thoát nước, khoan phụt']); assert.deepEqual([exact.left, exact.yielded], [[], []]);
  // Người gọi cho thêm bộ: mười bốn cụm vừa bốn bộ, cũng giữ nguyên thứ tự.
  const four = suggestHunts(DAY, { max: 4 }); assert.equal(four.hunts.length, 4); assert.deepEqual(keys(four)[0], 'cầu, đập, hồ chứa, kênh mương'); assert.deepEqual([four.left, four.yielded], [[], []]);
});

test('"cầu" có một hợp đồng riêng thì là loại việc có sức: giữ chỗ theo số hợp đồng', () => {
  const plan = suggestHunts([...DAY, one('Xây dựng cầu dân sinh thôn 6', 5)]); assert.equal(plan.words.length, 14); assert.deepEqual(keys(plan)[0], 'cầu, đập, hồ chứa, kênh mương');
  assert.deepEqual(plan.left, ['đê', 'trụ sở'], 'giờ mười bốn loại việc đều có hợp đồng riêng: hai loại ít và nhỏ nhất ở ngoài, như cách xếp trước nay'); assert.deepEqual(plan.yielded, []);
  // Hợp đồng cầu đứng đầu bảng kê hay cuối bảng kê cũng cho cùng kết quả: hợp đồng ghi "cầu qua tràn" đọc sau không xoá mất điều đã biết.
  const first = suggestHunts([one('Xây dựng cầu dân sinh thôn 6', 5), ...DAY]); assert.deepEqual([keys(first), first.left, first.yielded], [keys(plan), plan.left, plan.yielded]);
});

test('tên hợp đồng không nói loại việc nào thì ô Hạng mục chính là lời tả hợp đồng: loại việc ghi ở đó là việc chính, không phải nhường chỗ', () => {
  const plan = suggestHunts([...DAY.filter((c) => !HO.includes(c)), one('Gói thầu số 3: Thi công xây dựng', 30, { works: 'Cầu bản, đường hai đầu cầu' }), one('Gói thầu số 4: Thi công xây dựng', 28, { works: 'Trường tiểu học 8 phòng' }), one('Gói thầu số 5: Thi công xây dựng', 26, { works: 'Hệ thống chiếu sáng' })]);
  assert.equal(plan.words.length, 14); assert.ok(keys(plan).join(', ').split(', ').includes('cầu')); assert.deepEqual(plan.yielded, []);
});

test('hồ chứa và đập là một loại việc: hợp đồng hồ chứa làm cho cả hai cụm có sức; cụm gọi cả một nhóm vẫn đứng sau cùng', () => {
  const plan = suggestHunts([...DAY, one('Công trình thủy lợi Bình An', 50, { workType: 'thuy-loi' }), one('Hạ tầng kỹ thuật điểm dân cư thôn 7', 45)]);
  assert.deepEqual(keys(plan)[0], 'đập, hồ chứa, kênh mương, kè'); assert.deepEqual(plan.left, ['trụ sở', 'cầu', 'thủy lợi', 'hạ tầng kỹ thuật'], 'loại việc có hợp đồng riêng, rồi loại việc mới là một phần, rồi cụm gọi cả nhóm; không cụm nào lặp');
  assert.deepEqual(plan.yielded, ['cầu']); assert.equal(new Set([...keys(plan).join(', ').split(', '), ...plan.left]).size, plan.words.length, 'mỗi cụm có mặt đúng một lần');
});

test('loại việc mới là một phần mà đằng nào cũng không có chỗ thì không gọi là nhường chỗ', () => {
  // Cầu chỉ được nhắc một lần, trong ô Hạng mục chính của một hợp đồng nạo vét nhỏ: xếp theo số hợp đồng rồi giá trị thì nó đã đứng thứ mười ba, ngoài mười hai chỗ.
  const day = [one('Nâng cấp hồ chứa nước Suối Đá', 40), one('Sửa chữa hồ chứa nước Bàu Sen', 22), ...RIENG, one('Nạo vét mương tiêu thôn 9', 0.5, { works: 'Nạo vét 300 m, làm cầu bản' })];
  const words = huntWords(day).map((w) => w.phrase); assert.equal(words.length, 13, words.join(', ')); assert.equal(words.at(-1), 'cầu'); const plan = suggestHunts(day);
  assert.deepEqual(plan.left, ['cầu']); assert.deepEqual(plan.yielded, []); assert.equal(leftText(plan), 'Chưa đưa vào bộ nào: cầu. Mỗi bộ săn tìm tối đa bốn cụm; thêm bộ ở trang Bộ săn nếu cần.');
});

test('câu trên màn hình: có cụm nhường chỗ thì nói vì sao; không thì như trước; không còn cụm nào thì không nói gì', () => {
  assert.equal(leftText(suggestHunts(DAY)), 'Chưa đưa vào bộ nào: trụ sở, cầu. Mỗi bộ săn tìm tối đa bốn cụm, nên loại việc đã có hợp đồng riêng được xếp trước; “cầu” mới là một phần việc trong hợp đồng khác nên đứng sau. Thêm bộ ở trang Bộ săn nếu cần.');
  assert.equal(leftText(suggestHunts([...DAY, one('Xây dựng cầu dân sinh thôn 6', 5)])), 'Chưa đưa vào bộ nào: đê, trụ sở. Mỗi bộ săn tìm tối đa bốn cụm; thêm bộ ở trang Bộ săn nếu cần.');
  assert.equal(leftText(suggestHunts([...HO, ...RIENG.slice(0, 8)])), ''); assert.equal(leftText(), ''); assert.equal(leftText({ left: ['đê'] }), 'Chưa đưa vào bộ nào: đê. Mỗi bộ săn tìm tối đa bốn cụm; thêm bộ ở trang Bộ săn nếu cần.');
});

test('bộ săn gợi ý khi thiếu chỗ vẫn đi qua bộ soát của trang Bộ săn mà không bị sửa gì; giờ chạy, tỉnh, chế độ như người dùng chọn', () => {
  const plan = suggestHunts(DAY, { province: 'Lâm Đồng', time: '06:10', fit: 'ghi', telegram: false });
  assert.deepEqual(plan.hunts.map((hunt) => [hunt.times[0], hunt.fit, hunt.telegram, hunt.criteria.province]), [['06:10', 'ghi', false, 'Lâm Đồng'], ['06:25', 'ghi', false, 'Lâm Đồng'], ['06:40', 'ghi', false, 'Lâm Đồng']]);
  for (const hunt of plan.hunts) { const ok = validateHunt(hunt); assert.equal(ok.ok, true, ok.message); assert.deepEqual([ok.hunt.fit, ok.hunt.criteria.keyword, ok.hunt.criteria.side, ok.hunt.name], [hunt.fit, hunt.criteria.keyword, 'chua', hunt.name]); assert.ok(hunt.name.length <= 70); }
  assert.deepEqual(suggestHunts(DAY, { max: 0 }).hunts, []); assert.deepEqual(suggestHunts(DAY, { max: 0 }).yielded, [], 'không có chỗ nào thì không có gì để nhường');
});
