/* ============================================================================
 *  4.27.0 — DẤU PHẨY LÀ "HOẶC" Ở Ô TỪ KHOÁ; NÚT TÁCH GIÚP Ở Ô "KHÔNG CHỨA TỪ"
 *
 *  Tới 4.26.0 chỉ trang "Tìm theo từ gợi ý" hiểu "hồ chứa, kè" là tìm cả hai. Tìm gói, Kế hoạch, Bộ săn, Biên bản mở thầu đòi tên có
 *  đủ mọi chữ nên gần như không ra gì. Bài này giữ: cách đọc ô (dấu phẩy nào là "hoặc", dấu nào không), câu hỏi gửi e-GP (mỗi cụm một
 *  câu, vì e-GP không công bố cú pháp "hoặc"), bộ lọc tại máy và tệp Excel cùng một cách đọc, và dòng nhắc nói đúng điều sẽ tìm.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { readKeyword, keywordScopes, keywordLimit, serverKeyword, compileKeyword, matchesKeyword, missingKeyword, keywordMarks, isRecordCode, MAX_KEYWORDS } from '../GiaoSuCuiBap/lib/keyword-any.js';
import { investorScopes, lookupBatch, batchCoverage, batchStep } from '../GiaoSuCuiBap/lib/investor-query-plan.js';
import { buildTbmtQuery, buildTbmtQueries } from '../GiaoSuCuiBap/lib/kqlcnt.js';
import { buildKhlcntQueries, classifyPlansByCriteria } from '../GiaoSuCuiBap/lib/khlcnt.js';
import { buildBbmtQuery } from '../GiaoSuCuiBap/lib/bbmt.js';
import { passesHardFilter, hardFilterReason } from '../GiaoSuCuiBap/lib/hard-filter.js';
import { matchesAdditionalKeyword, validateCriteria } from '../GiaoSuCuiBap/lib/workspace.js';
import { filterAndSort } from '../GiaoSuCuiBap/lib/decision.js';
import { safeHunts } from '../GiaoSuCuiBap/lib/hunts.js';
import { excludeNote, keywordNote, mustNote } from '../GiaoSuCuiBap/lib/exclude-note.js';
import { splitRun } from '../GiaoSuCuiBap/lib/trade-words.js';
import { isProvinceName } from '../GiaoSuCuiBap/lib/province-names.js';
import { parseNaturalQuery } from '../GiaoSuCuiBap/lib/nl-query.js';

const read = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const scopes = (text) => readKeyword(text).list;

test('dấu phẩy, chấm phẩy, gạch đứng, xuống dòng, chữ "hoặc": mỗi cụm một lựa chọn; gõ không dấu vẫn hiểu; trùng thì bỏ', () => {
  for (const text of ['hồ chứa, kè', 'hồ chứa;kè', 'hồ chứa | kè', 'hồ chứa\nkè', 'hồ chứa hoặc kè', 'ho chua hoac ke', 'hồ chứa, kè, Kè', ' hồ  chứa ,, kè , ']) assert.deepEqual(scopes(text), ['hồ chứa', 'kè'], text);
  assert.deepEqual(scopes('hồ chứa'), ['hồ chứa']); assert.deepEqual(scopes('kênh mương nội đồng'), ['kênh mương nội đồng']);
  for (const empty of ['', '  ', ',', ', ;', null, undefined]) assert.deepEqual(scopes(empty), [], String(empty));
});

test('không phải dấu phẩy nào cũng là "hoặc": tên dự án dán vào, chữ chung, nơi chốn, số thập phân, ngoặc kép', () => {
  const same = (text, parts) => { const { list, split } = readKeyword(text); assert.equal(list.length, 1, text); assert.equal(split, false, text); for (const part of parts) assert.ok(list[0].includes(part), `${text} → ${list[0]}`); };
  same('Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', ['Sửa chữa', 'nâng cấp hồ chứa nước Tân Hòa']);
  same('Gói thầu số 03: Thi công xây dựng kè, cống và đường vận hành', ['Gói thầu số 03: Thi công xây dựng kè, cống và đường vận hành']);
  same('Kè chống sạt lở suối Đạ Lây, xã Đạ Huoai', ['Kè chống sạt lở suối Đạ Lây', 'xã Đạ Huoai']);
  same('kè, sửa chữa', ['kè', 'sửa chữa']); same('kè, ở huyện Đơn Dương', ['kè', 'huyện Đơn Dương']); same('đường 1,5 km', ['đường 1,5 km']); same('"hồ chứa" "kè"', ['"hồ chứa" "kè"']);
  assert.doesNotMatch(scopes('kè, ở huyện Đơn Dương')[0], /ở /, 'chữ "ở" không có trong tên gói nên không được đòi');
  // "xả lũ" không phải "xã Lũ"; chữ chung trong ngoặc kép thì là một lựa chọn như mọi cụm.
  assert.deepEqual(scopes('kè, xả lũ'), ['kè', 'xả lũ']); assert.deepEqual(scopes('ke, xa lu'), ['kè', 'xa lu']); assert.deepEqual(scopes('"thiết bị", bơm'), ['"thiết bị"', 'bơm']);
  // Chỉ có chữ chung, hoặc chỉ có nơi chốn: chính chúng là các lựa chọn. Nhiều công trình ở nhiều xã thì đủ mọi cặp.
  assert.deepEqual(scopes('sửa chữa, nâng cấp'), ['sửa chữa', 'nâng cấp']); assert.deepEqual(scopes('xã Đạ Huoai, xã Đạ Tẻh'), ['xã Đạ Huoai', 'xã Đạ Tẻh']);
  assert.deepEqual(scopes('kè, hồ chứa, xã Đạ Huoai, xã Đạ Tẻh'), ['kè xã Đạ Huoai', 'kè xã Đạ Tẻh', 'hồ chứa xã Đạ Huoai', 'hồ chứa xã Đạ Tẻh']);
  // Mẩu "-loại" gõ ở cụm nào cũng loại khỏi cả lượt.
  assert.deepEqual(scopes('kè, hồ chứa -trụ'), ['kè -trụ', 'hồ chứa -trụ']);
  for (const name of ['Lâm Đồng', 'tỉnh Lâm Đồng', 'Đắk Nông', 'TP Huế', 'Vũng Tàu', 'ha noi']) assert.equal(isProvinceName(name), true, name); for (const name of ['Đạ Huoai', 'Đồng', 'kè', '']) assert.equal(isProvinceName(name), false, name);
});

test('e-GP nhận mỗi câu hỏi một cụm, kết quả gộp lại; có chủ đầu tư thì mỗi chủ đầu tư một câu như trước', () => {
  const words = (queries) => queries.map((query) => query.keyWord);
  assert.deepEqual(words(investorScopes({ keyword: 'hồ chứa, kè', provinces: ['68', '703'] }).map(buildTbmtQuery)), ['hồ chứa', 'kè']);
  assert.deepEqual(words(buildTbmtQueries({ keyword: 'hồ chứa, kè' })), ['hồ chứa', 'kè']); assert.deepEqual(words(buildKhlcntQueries({ keyword: 'hồ chứa, kè, xã Đạ Huoai', provinces: ['68'] })), ['hồ chứa xã Đạ Huoai', 'kè xã Đạ Huoai']);
  assert.deepEqual(words(investorScopes({ keyword: 'kè; cống', investor: '' }).map(buildBbmtQuery)), ['kè', 'cống']);
  const owners = investorScopes({ keyword: 'hồ chứa, kè', investor: 'Ban A; Ban B' }); assert.deepEqual(owners.map((scope) => [scope.investor, scope.keyword]), [['Ban A', 'hồ chứa, kè'], ['Ban B', 'hồ chứa, kè']]); assert.deepEqual(words(owners.map(buildTbmtQuery)), ['Ban A', 'Ban B']);
  // Một cụm, hoặc không có từ khoá: đúng một câu, y như bản trước.
  assert.deepEqual(investorScopes({ keyword: 'kè suối' }), [{ keyword: 'kè suối', investor: '' }]); assert.deepEqual(investorScopes({ category: 'XL' }).map((scope) => scope.keyword), ['']); assert.deepEqual(keywordScopes(''), ['']); assert.equal('keyWord' in buildTbmtQuery({ keyword: '' }), false);
  assert.ok(words(buildTbmtQueries({ keyword: 'hồ chứa, kè' })).every((word) => !/[,;|]/.test(word)), 'không tự đặt cú pháp "hoặc" cho e-GP');
});

test('chữ gửi cho e-GP bỏ ngoặc kép và mẩu "-loại": gửi nguyên thì e-GP đòi tên phải có chữ đó', () => {
  for (const [typed, sent] of [['kè -trụ', 'kè'], ['kè -"nhà ở" suối', 'kè suối'], ['“hồ chứa” kè', 'hồ chứa kè'], ['Km0 - Km5', 'Km0 - Km5'], ['PL2600012345-00', 'PL2600012345-00'], ['  kênh   mương ', 'kênh mương'], ['', ''], [null, '']]) assert.equal(serverKeyword(typed), sent, String(typed));
  assert.equal(buildTbmtQuery({ keyword: 'kè -trụ' }).keyWord, 'kè'); assert.equal(buildKhlcntQueries({ keyword: '"trạm bơm"' })[0].keyWord, 'trạm bơm');
});

test('bộ lọc tại máy nhận gói có một trong các cụm, nói rõ thiếu gì; dán nhiều mã TBMT thì so với số hiệu', () => {
  const gate = (record, keyword, more = {}) => passesHardFilter({ notifyNo: 'IB2600000001', investorName: 'Ban A', ...record }, { keyword, dateFields: false, ...more });
  assert.equal(gate({ bidName: 'Thi công kè suối Đạ Lây' }, 'hồ chứa, kè').ok, true); assert.equal(gate({ bidName: 'Gói thầu số 4 Thi công xây dựng', projectName: 'Nâng cấp hồ chứa nước Ka La' }, 'kè, hồ chứa').ok, true, 'tên dự án cũng được xét');
  const out = gate({ bidName: 'Xây dựng trường học' }, 'hồ chứa, kè'); assert.equal(out.ok, false); assert.equal(hardFilterReason(out), 'Tên gói và tên dự án không có “hồ chứa” hoặc “kè”');
  assert.equal(hardFilterReason(gate({ bidName: 'Kè suối' }, 'kè hồ')), 'Tên gói và tên dự án không có “hồ”'); assert.equal(gate({ bidName: 'Kè suối Đạ Lây' }, 'kè, xã Đạ Huoai').ok, false); assert.equal(gate({ bidName: 'Kè suối, xã Đạ Huoai' }, 'kè, xã Đạ Huoai').ok, true);
  assert.equal(gate({ bidName: 'Kè suối và trụ sở' }, 'kè, hồ chứa -trụ').ok, false); assert.equal(gate({ bidName: 'Đường A', notifyNo: 'IB2600012345' }, 'IB2600012345, IB2600012346').ok, true); assert.equal(gate({ bidName: 'Đường A' }, 'IB2600012345, IB2600012346').ok, false);
  assert.equal(gate({ bidName: 'Kè B' }, 'IB2600012345, kè').ok, true); assert.equal(gate({ bidName: 'Đường A', notifyNo: 'IB2600012345' }, 'IB2600012345').ok, true); assert.equal(gate({}, 'hồ chứa, kè').state, 'INSUFFICIENT');
  assert.equal(matchesAdditionalKeyword({ bidName: 'Kè suối' }, { investor: 'Ban A', keyword: 'hồ chứa, kè' }), true); assert.equal(matchesAdditionalKeyword({ bidName: 'Đường' }, { investor: 'Ban A', keyword: 'hồ chứa, kè' }), false);
  // Ô "Phải có từ" thì vẫn đòi đủ.
  assert.equal(gate({ bidName: 'Kè suối' }, '', { mustKeywords: 'kè, suối' }).ok, true); assert.equal(gate({ bidName: 'Kè suối' }, '', { mustKeywords: 'kè, hồ' }).ok, false);
  assert.equal(isRecordCode('IB2600012345-01'), true); assert.equal(isRecordCode('kè'), false);
});

test('kế hoạch: giữ kế hoạch có gói hoặc dự án khớp một trong các cụm', () => {
  const plan = (planNo, name, packages) => ({ planNo, name, planName: name, decisionDate: '2026-11-01', packages: packages.map((one) => ({ name: one, price: 5e9 })) });
  const { match, outOfRange } = classifyPlansByCriteria([plan('PL1', 'Kế hoạch lựa chọn nhà thầu dự án Nâng cấp hồ Ka La', ['Gói thầu số 4 Thi công xây dựng']), plan('PL2', 'Kế hoạch lựa chọn nhà thầu dự án Kè suối', ['Thi công kè']), plan('PL3', 'Kế hoạch lựa chọn nhà thầu dự án Trường học', ['Xây dựng trường'])], { keyword: 'hồ, kè', dateFields: false });
  assert.deepEqual(match.map((row) => row.planNo), ['PL1', 'PL2']); assert.deepEqual(outOfRange.map((row) => row.planNo), ['PL3']);
});

test('ô lọc nhanh: dấu phẩy là "hoặc", gõ dở cụm sau không làm mất kết quả, danh sách và tệp Excel cùng một bộ so', () => {
  const live = (query, text) => compileKeyword(query, { live: true })(text);
  assert.equal(live('kè, hồ', 'Hồ chứa Ka La'), true); assert.equal(live('kè, hồ', 'Kè suối'), true); assert.equal(live('kè, hồ', 'Đường A'), false);
  for (const typing of ['kè', 'kè,', 'kè, ', 'kè, h', 'kè, hồ', 'kè, hồ c', 'kè, hồ chứa']) assert.equal(live(typing, 'Kè suối'), true, typing);
  assert.equal(live('', 'gì cũng được'), true); assert.equal(live('-', 'gì cũng được'), true);
  const rows = [{ key: 'a', bidName: 'Kè suối', score: 50 }, { key: 'b', bidName: 'Hồ Ka La', score: 40 }, { key: 'c', bidName: 'Đường A', score: 90 }]; assert.deepEqual(filterAndSort(rows, { text: 'kè, hồ' }).map((row) => row.key).sort(), ['a', 'b']);
  for (const file of ['popup.js', 'checklist.js', 'discover.js', 'lib/decision.js', 'lib/runtime-export.js']) assert.match(read(file), /compileKeyword\([^)]*\)?[^;\n]*live: ?true/, file);
  assert.deepEqual(keywordMarks('ho chua, ke, xã Đạ Huoai'), ['hồ chứa', 'kè', 'xã Đạ Huoai']); assert.deepEqual(keywordMarks('IB2600012345'), []);
  assert.equal(missingKeyword(['Đường'], 'kè, hồ, đập, cống, tràn'), 'kè” hoặc “hồ” hoặc “đập” hoặc “cống”, “…');
});

test('quá nhiều cụm thì báo và chưa hỏi e-GP; bộ săn đã lưu không vì thế mà biến mất', () => {
  const many = Array.from({ length: MAX_KEYWORDS + 1 }, (_, i) => `kè số hiệu A${i}`).join(', ');
  assert.match(keywordLimit(many), /đang có 11 cụm, mỗi lượt nhận nhiều nhất 10/); assert.equal(keywordLimit('kè, hồ'), ''); assert.equal(keywordNote(many).bad, true);
  assert.equal(validateCriteria({ keyword: many }).ok, true); assert.equal(safeHunts([{ id: 'h1', name: 'Bộ săn', criteria: { keyword: many } }]).length, 1);
  const background = read('background.js'); assert.equal((background.match(/keywordLimit\((?:criteria\.|scope\.)?keyword\)/g) || []).length, 3, 'Tìm gói, Kế hoạch, Biên bản mở thầu đều chặn');
});

test('tiến độ và độ phủ nói đúng đang hỏi điều gì, không gọi cụm từ khoá là "chủ đầu tư"', () => {
  const batch = (criteria) => lookupBatch(criteria, buildKhlcntQueries(criteria), 'khlcnt', 0);
  const job = { queryBatch: batch({ keyword: 'hồ chứa, kè' }), qi: 1 }; assert.equal(batchStep(job), 'từ khoá “kè” (2/2)'); assert.equal(batchStep({ queryBatch: batch({ investor: 'Ban A; Ban B' }), qi: 0 }), 'chủ đầu tư “Ban A” (1/2)');
  assert.equal(batchStep({ queryBatch: batch({ provinces: ['68'] }), qi: 0 }), 'theo tiêu chí đã chọn'); assert.equal(batchStep(null), '');
  const receipt = { serverTotal: 3, totalPages: 1, pagesRead: 1, fetched: 3, done: true, complete: true };
  assert.match(batchCoverage(job, { 0: receipt, 1: receipt }).text, /Đã xong 2\/2 cụm từ khoá/); assert.match(batchCoverage({ queryBatch: batch({ investor: 'Ban A; Ban B' }) }, { 0: receipt }).text, /Đã xong 1\/2 mục chủ đầu tư/);
});

test('dòng nhắc dưới ô ghi đúng điều sẽ tìm', () => {
  const said = (text) => keywordNote(text).text;
  assert.equal(said('kè, cống, đập'), 'Tìm tên có “kè”, “cống” hoặc “đập”. Muốn tên có đủ cả các cụm này thì bỏ dấu phẩy.'); assert.equal(said('kè, xã Đạ Huoai'), 'Tìm tên có “kè”, và phải có “xã Đạ Huoai”.'); assert.equal(said('kè, cống, sửa chữa'), 'Tìm tên có “kè” hoặc “cống”, và phải có “sửa chữa”.');
  assert.match(said('kè, Lâm Đồng'), /“Lâm Đồng” là tên tỉnh: chọn ở ô Tỉnh thì đủ hơn/); assert.equal(said('IB2600012345, IB2600012346'), 'Tìm 2 hồ sơ theo mã.'); assert.equal(said('Sửa chữa, nâng cấp hồ chứa nước Tân Hòa'), '');
  assert.equal(mustNote('kè, cống').text, 'Tên phải có đủ “kè” và “cống”.'); assert.equal(mustNote('kè').text, '');
});

test('ô "Không chứa từ" viết liền: nút tách giúp theo các cụm hay gặp; không chắc thì chỉ nhắc, không đoán', () => {
  for (const [typed, parts] of [['nội thất phần mềm trụ sở', ['nội thất', 'phần mềm', 'trụ sở']], ['noi that phan mem', ['noi that', 'phan mem']], ['tư vấn giám sát khảo sát thiết kế', ['tư vấn giám sát', 'khảo sát', 'thiết kế']], ['trường mầm non trạm y tế xã', ['trường mầm non', 'trạm y tế xã']], ['nhà văn hóa thôn Đạ Nha', ['nhà văn hóa thôn Đạ Nha']], ['xây dựng nông thôn mới nâng cao', ['xây dựng nông thôn mới nâng cao']], ['nhà văn hóa', ['nhà văn hóa']], ['', ['']]]) assert.deepEqual(splitRun(typed), parts, typed);
  assert.deepEqual(excludeNote('nội thất, phần mềm trụ sở trường học'), { text: 'Cụm “phần mềm trụ sở trường học” đang viết liền nên chỉ loại tên có nguyên cụm đó.', fix: { label: 'Tách thành: nội thất, phần mềm, trụ sở, trường học', value: 'nội thất, phần mềm, trụ sở, trường học' } });
  assert.equal(excludeNote('nhà văn hóa thôn Đạ Nha').fix, undefined);
  // Tách xong thì loại đúng như ý: gói nội thất và gói phần mềm đều ra ngoài, gói kè thì ở lại.
  const { value } = excludeNote('nội thất phần mềm').fix, gate = (bidName, excludeKeywords) => passesHardFilter({ bidName }, { excludeKeywords, dateFields: false }).ok;
  assert.equal(gate('Mua sắm nội thất trụ sở', 'nội thất phần mềm'), true); assert.equal(gate('Mua sắm nội thất trụ sở', value), false); assert.equal(gate('Nâng cấp phần mềm', value), false); assert.equal(gate('Kè suối, phần thân kè', value), true);
});

test('danh sách bộ săn: bộ săn cũ ghi viết liền thì có lời nhắc và nút tách ngay tại thẻ, lưu qua đường thường', () => {
  const js = read('hunts.js'); assert.match(js, /\$\{deltaLine\(h\)\}\$\{splitLine\(h\)\}/); assert.match(js, /send\('SAVE_HUNT', \{ \.\.\.hunt, criteria: \{ \.\.\.hunt\.criteria, excludeKeywords: fix\.value \} \}\)/);
  const splitLine = new Function('excludeNote', 'esc', `${/function splitLine\(h\) \{[\s\S]*?\n\}/.exec(js)[0]} return splitLine;`)(excludeNote, (x) => String(x).replace(/</g, '&lt;').replace(/"/g, '&quot;'));
  const html = splitLine({ id: 'h"1', criteria: { excludeKeywords: 'nội thất phần mềm trụ sở' } }); assert.match(html, /data-split="h&quot;1">Tách thành: nội thất, phần mềm, trụ sở<\/button>/); assert.doesNotMatch(splitLine({ id: 'x', criteria: { excludeKeywords: '<b>một hai ba bốn' } }), /<b>một/);
  for (const fine of [{}, { criteria: {} }, { criteria: { excludeKeywords: 'nội thất, phần mềm' } }]) assert.equal(splitLine({ id: 'a', ...fine }), '');
});

test('ô câu thường: dấu phẩy và chữ "hoặc" giữa hai cụm được giữ lại; "chưa đóng thầu" là hạn chứ không phải từ khoá', () => {
  const q = (text) => parseNaturalQuery(text, { now: Date.parse('2026-11-11T03:00:00Z') });
  assert.equal(q('tìm gói kè, hồ chứa ở Lâm Đồng trên 5 tỷ').criteria.keyword, 'kè, hồ chứa'); assert.equal(q('kè hoặc hồ chứa ở Lâm Đồng').criteria.keyword, 'kè, hồ chứa'); assert.equal(q('gói kè ở Lâm Đồng, chống sạt lở').criteria.keyword, 'kè, chống sạt lở');
  const full = q('tìm cho tôi kè, cống, và đập ở lâm đồng, giá trên 3 tỷ, chưa đóng thầu'); assert.deepEqual(full.criteria, { minPrice: 3e9, province: 'Lâm Đồng', keyword: 'kè, cống, đập' }); assert.deepEqual(full.view, { closeFrom: '2026-11-11' }); assert.ok(full.understood.some((item) => item.text === 'Từ khoá: kè hoặc cống hoặc đập'));
  assert.deepEqual(q('kè còn hạn ở Lâm Đồng').view, { closeFrom: '2026-11-11' }); assert.equal(q('sửa chữa cửa cống ở lâm đồng').criteria.keyword, 'sửa chữa cửa cống');
});
