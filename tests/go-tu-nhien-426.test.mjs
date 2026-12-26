/* ============================================================================
 *  4.26.0 — GÕ TỰ NHIÊN VẪN RA ĐỦ (trang "Tìm theo từ gợi ý")
 *
 *  Đo ngày 25/12/2026 trên 3.448 tên dự án khác nhau rút từ Báo Đấu thầu: 117 tên có kênh hoặc mương, chỉ 8 tên có đúng cụm "kênh mương";
 *  52 tên có hồ, chỉ 7 tên có "hồ chứa". Người dùng lại hay gõ đúng hai cụm đó, quên dấu phẩy, gõ luôn tên tỉnh vào cùng một ô.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import * as d from '../GiaoSuCuiBap/lib/discover.js';
import { widerPhrases, isMuddy, splitWorks, nearWords, onlyMentions } from '../GiaoSuCuiBap/lib/trade-words.js';
import { matchesQuery } from '../GiaoSuCuiBap/lib/text-match.js';
import { notesFor, scopeText, fitText, stepTable } from '../GiaoSuCuiBap/lib/discover-view.js';
import { patchItems } from '../GiaoSuCuiBap/lib/paged-list.js';
import { keywordNote, attachKeywordNote } from '../GiaoSuCuiBap/lib/exclude-note.js';
import fs from 'node:fs';

const small = createGoiY(), large = createGoiY({ fillers: 700 });
const run = async (words, { data = small, codes = 1, accents = 1, start = {}, ...rest } = {}) => {
  const h = await background({ search: (query) => data.search(query, { codes, accents }), ...rest });
  const started = await h.send('DISCOVER_START', { words, province: 'Lâm Đồng', category: 'XL', days: 365, ...start });
  assert.equal(started.ok, true, started.message);
  const job = await h.settled();
  return { h, job, projects: d.buildProjects(h.data, job.criteria) };
};
const names = (projects) => projects.map((project) => project.name), notes = ({ job, projects }) => notesFor(job, projects).map((note) => `${note.tone}: ${note.html}`).join('\n');
const read = (words) => { const { phrases, skipped, province } = d.readWords(words, { places: true }); return [phrases.join(' | '), province, ...(skipped.length ? [skipped.join(' | ')] : [])]; };

test('"kênh mương" ra cả dự án chỉ ghi kênh, chỉ ghi mương; không hỏi thừa câu "kênh mương"', async () => {
  const data = createGoiY(), [sample] = data.plans, add = (n, topic) => data.plans.push({ ...structuredClone(sample), id: `km-${n}`, planNo: `PL260088800${n}`, planNoStand: `PL260088800${n}-00`, name: `Kế hoạch lựa chọn nhà thầu ${topic}`, pname: topic, bidName: ['Thi công xây dựng'], bidPrice: [3e9], investField: ['XL'] });
  add(1, 'Nạo vét kênh N2 xã Thử Nghiệm'); add(2, 'Sửa chữa mương thôn 3 xã Thử Nghiệm'); add(3, 'Cầu Mường Thanh'); add(4, 'Lắp đặt kênh truyền hình nội bộ');
  const { h, job, projects } = await run('kênh mương', { data }), found = names(projects);
  for (const name of ['Nạo vét kênh N2 xã Thử Nghiệm', 'Sửa chữa mương thôn 3 xã Thử Nghiệm', 'Kiên cố hóa kênh mương nội đồng xã Quảng Lập', 'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa']) assert.ok(found.includes(name), `thiếu: ${name}`);
  assert.equal(found.some((name) => /Mường|truyền hình/.test(name)), false, 'khác dấu, khác nghĩa thì không nhận');
  assert.deepEqual(h.calls.dispatched.filter((p) => p.query.matchType === 'all-0').map((p) => `${p.mode} ${p.query.keyWord}`), ['khlcnt kênh', 'khlcnt mương', 'tbmt kênh', 'tbmt mương'], 'mọi tên có "kênh mương" đều đã có "kênh"');
  assert.equal(scopeText(job.criteria), '“kênh mương” (cả “kênh”, “mương”) · Tỉnh Lâm Đồng · Xây lắp · kế hoạch 1 năm gần đây', 'màn hình nói rõ đã tìm kèm từ nào');
  assert.match(stepTable(job), /“kênh” <span class="muted">· tìm kèm “kênh mương”/); assert.equal(fitText(projects.find((p) => p.name.startsWith('Nạo vét')).relevance), 'Có “kênh” trong tên dự án');
});

test('cụm nào tìm kèm từ rộng, cụm nào giữ nguyên', () => {
  const cases = { 'hồ chứa': ['hồ'], 'hồ chứa nước': ['hồ'], 'kênh mương': ['kênh', 'mương'], 'hồ đập': ['hồ', 'đập'], 'đường giao thông': ['đường'], 'hồ chứa nước Đạ Tẻh': ['hồ Đạ Tẻh'], 'nạo vét kênh mương': ['nạo vét kênh', 'nạo vét mương'],
    'ho chua nuoc da teh': ['ho da teh'], 'khoan phụt chống thấm': ['khoan phụt', 'chống thấm đập', 'chống thấm hồ'], 'kè': [], 'cống hộp': [], 'trạm bơm': [], 'Kè suối Đạ Tẻh': [], 'hồ sơ chứa': [], 'trường học': [] };
  for (const [phrase, wide] of Object.entries(cases)) assert.deepEqual(widerPhrases(phrase), wide, phrase);
  // Từ rộng mà bỏ dấu ra thì lẫn ("hồ" trùng "hộ") thì vẫn hỏi cụm gốc trước; từ rộng đã rõ thì thôi hỏi cụm gốc.
  assert.equal(isMuddy('hồ'), true); assert.equal(isMuddy('sửa chữa hồ'), true); assert.equal(isMuddy('kênh'), false); assert.equal(isMuddy('hồ Đạ Tẻh'), false);
  const asks = (...phrases) => d.firstTasks(phrases, {}).filter((task) => task.step === 'plans').map((task) => `${task.phrase}${task.wide ? ` ← ${task.wide}` : ''}`);
  assert.deepEqual(asks('hồ chứa', 'kè'), ['hồ chứa', 'hồ ← hồ chứa', 'kè']); assert.deepEqual(asks('hồ chứa nước Đạ Tẻh'), ['hồ Đạ Tẻh ← hồ chứa nước Đạ Tẻh']);
  assert.deepEqual(asks('kênh mương', 'kênh'), ['kênh', 'mương ← kênh mương'], 'từ người dùng đã gõ sẵn thì không coi là tìm kèm'); assert.deepEqual(d.wideOf(['kênh mương', 'kênh']), ['mương']);
});

test('gõ tên hồ đầy đủ "hồ chứa nước Lộc Thắng" vẫn ra hồ ghi gọn hơn', async () => {
  const data = createGoiY(), plan = data.plans.find((row) => /Lộc Thắng/.test(row.pname)); plan.pname = 'Sửa chữa hồ Lộc Thắng'; plan.name = `Kế hoạch lựa chọn nhà thầu ${plan.pname}`;
  const { projects } = await run('hồ chứa nước Lộc Thắng', { data }); assert.equal(projects[0].name, 'Sửa chữa hồ Lộc Thắng'); assert.equal(projects[0].relevance.tier, 5);
  assert.ok(projects.slice(1).every((project) => project.relevance.tier === 1), 'các hồ khác chỉ là gần đúng, đứng sau');
});

test('đọc ô "từ gợi ý": quên dấu phẩy, có lời dẫn, có tên tỉnh, có năm', () => {
  const cases = {
    'hồ chứa kè': ['hồ chứa | kè', ''], 'hồ chứa và kè': ['hồ chứa | kè', ''], 'hồ chứa hoặc kè': ['hồ chứa | kè', ''], 'ho chua ke kenh muong': ['hồ chứa | kè | kênh mương', ''], 'đập/tràn': ['đập | tràn', ''], 'kè + cống - kênh': ['kè | cống | kênh', ''],
    // Ghép theo kiểu [bộ phận][công trình] là MỘT cụm, không tách.
    'đập hồ chứa nước': ['đập hồ chứa nước', ''], 'kè suối': ['kè suối', ''], 'trạm bơm cấp nước': ['trạm bơm cấp nước', ''], 'hồ chứa nước sạch': ['hồ chứa nước sạch', ''], 'Hồ chứa nước Đạ Tẻh và hệ thống kênh': ['Hồ chứa nước Đạ Tẻh và hệ thống kênh', ''],
    'công trình kè': ['kè', ''], 'tìm giúp mình các gói thầu hồ chứa': ['hồ chứa', ''], 'xây dựng kè suối Đạ Tẻh': ['kè suối Đạ Tẻh', ''], 'gói thầu số 4': ['gói thầu số 4', ''], 'dự án': ['dự án', ''], 'hồ chứa năm 2026': ['hồ chứa', ''],
    'hồ chứa lâm đồng': ['hồ chứa', 'Lâm Đồng'], 'ho chua lam dong': ['hồ chứa', 'Lâm Đồng'], 'kè ở tỉnh Đắk Nông': ['kè', 'Đắk Nông'], 'hồ chứa, kè, Lâm Đồng': ['hồ chứa | kè', 'Lâm Đồng'], 'Lâm Đồng hồ chứa': ['hồ chứa', 'Lâm Đồng'], 'kè tphcm': ['kè', 'Hồ Chí Minh'],
    // Tên công trình rồi tới tên tỉnh (4.29.0: nhắn bot "cống Lâm Đồng" từng bị hiểu là một cái tên): là tỉnh, dù gõ không dấu.
    'cống Lâm Đồng': ['cống', 'Lâm Đồng'], 'cong lam dong': ['cống', 'Lâm Đồng'], 'đập, kênh Đồng Nai': ['đập | kênh', 'Đồng Nai'], 'hồ chứa nước Đắk Lắk': ['hồ chứa nước', 'Đắk Lắk'], 'kè biển Cà Mau': ['kè biển', 'Cà Mau'], 'đường Lâm Đồng': ['đường', 'Lâm Đồng'], 'kênh Bình Thuận': ['kênh', 'Bình Thuận'],
    'cầu Đồng Nai': ['cầu Đồng Nai', ''], 'kênh Hòa Bình': ['kênh Hòa Bình', ''], 'xã Bình Thuận': ['xã Bình Thuận', ''], 'cống sông Đồng Nai Lâm Đồng': ['cống sông Đồng Nai', 'Lâm Đồng'],
    // Tên sông, tên hồ, tên đường trùng tên tỉnh: không đoán.
    'kè sông Đồng Nai': ['kè sông Đồng Nai', ''], 'hồ Hòa Bình': ['hồ Hòa Bình', ''], 'đường Điện Biên Phủ': ['đường Điện Biên Phủ', ''], 'Điện Biên Phủ': ['Điện Biên Phủ', ''], 'thủy điện Đồng Nai 5': ['thủy điện Đồng Nai 5', ''],
    'kè, kênh, mương, cống, đập, tràn': ['kè | kênh | mương | cống', '', 'đập | tràn'], 'Lâm Đồng': ['', 'Lâm Đồng'], ', ;': ['', '']
  };
  for (const [words, want] of Object.entries(cases)) assert.deepEqual(read(words), want, words);
  assert.deepEqual(d.readWords('hồ chứa lâm đồng').phrases, ['hồ chứa lâm đồng'], 'không bật thì giữ nguyên tên tỉnh trong cụm');
  assert.deepEqual(splitWorks('kè và nước mắm'), ['kè và nước mắm'], 'có chữ lạ thì không tách');
});

test('quên dấu phẩy: "hồ chứa kè" ra y như "hồ chứa, kè"', async () => {
  const loose = await run('hồ chứa kè'), exact = await run('hồ chứa, kè');
  assert.deepEqual(names(loose.projects), names(exact.projects)); assert.ok(names(loose.projects).includes('Kè chống sạt lở suối Đạ Lây')); assert.equal(loose.job.criteria.words, 'hồ chứa, kè', 'ô nhập được viết lại đúng như đã hiểu');
  assert.match(stepTable(loose.job), /^<p class="small">Đã gõ “hồ chứa kè”, hiểu là “hồ chứa” \(cả “hồ”\) hoặc “kè” ở Tỉnh Lâm Đồng\.<\/p><table>/); assert.match(stepTable(exact.job), /^<table>/, 'hiểu đúng như đã gõ thì khỏi nói');
  // "kè kênh mương" có thể là một cụm nên tìm đủ chữ trước; không ra thì tìm từng công trình, không chỉ một.
  const both = await run('kè kênh mương'); assert.deepEqual(both.job.criteria.relaxed, ['kè', 'kênh mương', 'kênh', 'mương']); assert.ok(both.projects.length >= 4); assert.ok(both.projects.every((project) => project.relevance.tier === 1));
});

test('gõ luôn tên tỉnh vào ô từ gợi ý: ô tỉnh trống thì điền, cùng tỉnh thì thôi đòi chữ đó, khác tỉnh thì không tự đổi mà hỏi lại', async () => {
  const want = names((await run('hồ chứa')).projects);
  for (const [words, province] of [['hồ chứa lâm đồng', ''], ['hồ chứa ở Lâm Đồng', 'Tỉnh Lâm Đồng'], ['ho chua lam dong', 'Lâm Đồng'], ['hồ chứa Đắk Nông', 'Tỉnh Lâm Đồng']]) {
    const { job, projects } = await run(words, { start: { province } }); assert.deepEqual(names(projects), want, `${words} | ${province}`); assert.equal(job.criteria.province, 'Tỉnh Lâm Đồng'); assert.equal(job.criteria.hint, null);
  }
  const other = await run('hồ chứa Đồng Nai', { start: { province: 'Tỉnh Lâm Đồng' } });
  assert.equal(other.job.criteria.province, 'Tỉnh Lâm Đồng'); assert.deepEqual(other.job.criteria.hint, { province: 'Đồng Nai', words: 'hồ chứa' });
  assert.match(notes(other), /Đang tìm trong Tỉnh Lâm Đồng theo ô Tỉnh .*data-set-words="hồ chứa" data-set-province="Đồng Nai">Tìm “hồ chứa” ở Đồng Nai</);
  const h = await background({ search: () => [] }), only = await h.send('DISCOVER_START', { words: 'Lâm Đồng', province: '' });
  assert.deepEqual([only.ok, only.field], [false, 'words']); assert.match(only.message, /Đã hiểu tỉnh Lâm Đồng\. Gõ thêm công trình/); assert.equal(h.calls.dispatched.length, 0);
});

test('ô tỉnh ghi tên cũ "Đắk Nông": tìm trong cả tỉnh mới và nói rõ, không trả về danh sách rỗng', async () => {
  const { h, job, projects } = await run('hồ chứa', { start: { province: 'Đắk Nông' } });
  assert.ok(names(projects).includes('Sửa chữa hồ chứa nước Đắk Re và Đắk Toa'), 'hồ ở Đắk Mil nay ghi Tỉnh Lâm Đồng'); assert.equal(job.criteria.province, 'Tỉnh Lâm Đồng');
  assert.deepEqual([...h.calls.dispatched[0].query.filters.find((f) => f.fieldName === 'locations.provCode').fieldValues].sort(), ['68', '703', '720', '721']);
  assert.match(notes({ job, projects }), /info: Đắk Nông đã nhập vào Tỉnh Lâm Đồng từ 1\/7\/2025, hồ sơ mới không ghi tên cũ nữa\. Phần mềm tìm trong cả Tỉnh Lâm Đồng\./);
  assert.equal(d.sameProvince('Tỉnh Bình Phước', 'Thành phố Đồng Nai'), true); assert.equal(d.sameProvince('Lâm Đồng', 'Đồng Nai'), false); assert.equal(d.sameProvince('', ''), false);
});

test('gõ quá bốn cụm: tìm bốn cụm đầu, nói rõ cụm nào chưa tìm, bấm một nút là tìm tiếp', async () => {
  const done = await run('kè, đập, cống, trạm bơm, hồ chứa, kênh mương'); assert.deepEqual(done.job.criteria.phrases, ['kè', 'đập', 'cống', 'trạm bơm']); assert.deepEqual(done.job.criteria.skipped, ['hồ chứa', 'kênh mương']);
  assert.match(notes(done), /warn: Mỗi lượt tìm tối đa bốn cụm\. Chưa tìm “hồ chứa”, “kênh mương”\. <button [^>]*data-set-words="hồ chứa, kênh mương">Tìm tiếp các cụm này/);
});

test('gõ mã thông báo mời thầu IB…: ra trọn dự án của gói đó; mã không có thì nói không thấy', async () => {
  const notice = small.tenders[0].notifyNo, { h, job, projects } = await run(`${notice}-00`, { start: { province: 'Đồng Nai' } });
  assert.deepEqual(names(projects), ['Sửa chữa, nâng cấp hồ chứa nước Tân Hòa']); assert.equal(projects[0].plans[0].items.filter((item) => item.tender).length, 2, 'cả gói xây lắp lẫn gói giám sát cùng kế hoạch');
  assert.equal(h.calls.dispatched.length, 3); assert.deepEqual([job.steps[0].kept, h.data.tenders.length], [1, 2]); assert.deepEqual(h.calls.dispatched[0].query.filters.some((f) => f.fieldName === 'locations.provCode'), false, 'tìm theo mã thì không lọc tỉnh'); assert.equal(fitText(projects[0].relevance), 'Đúng mã thông báo mời thầu'); assert.equal(scopeText(job.criteria), notice);
  // Gói khác nhắc tới mã này trong tên thì e-GP cũng trả về: không nhận, không đưa vào kho.
  const noisy = createGoiY(); noisy.tenders.find((row) => row.step !== 1 && row.planNo !== noisy.tenders[0].planNo && Date.parse(row.bidCloseDate) > Date.now()).bidName = [`Gói thầu thay thế thông báo ${notice}`];
  const strict = await run(notice, { data: noisy }); assert.deepEqual([strict.job.steps[0].got, strict.job.steps[0].kept, strict.h.data.tenders.length, strict.h.state.tenders.length], [2, 1, 2, 2]);
  const none = await run('IB2699999999'); assert.deepEqual([none.projects.length, none.job.status, none.h.calls.dispatched.length], [0, 'SUCCESS', 1]);
  // Gói không ghi mã kế hoạch: vẫn hiện chính gói đó.
  const data = createGoiY(); data.tenders[0].planNo = ''; const lone = await run(data.tenders[0].notifyNo, { data }); assert.equal(lone.projects.length, 1); assert.equal(lone.projects[0].tenders[0].notifyNo, data.tenders[0].notifyNo);
  assert.deepEqual(d.codeIn(' pl2600259406-01 '), { plan: 'PL2600259406', notice: '' }); assert.deepEqual(d.codeIn('IB2600455310 kè'), { plan: '', notice: '' });
});

test('từ tìm kèm bị lẫn mà e-GP không hiểu câu có dấu: hỏi thêm cụm hay gặp (không hỏi lại cụm gốc), và nói rõ phần nào đã đủ, phần nào có thể sót', async () => {
  const data = createGoiY({ fillers: 700 }); for (const row of data.plans) if (/số \d+$/.test(row.pname)) { row.pname += ' hỗ trợ hộ nghèo'; row.name += ' hỗ trợ hộ nghèo'; }
  const done = await run('hồ chứa', { data, accents: 2 }), spread = done.job.steps.filter((step) => step.kind === 'spread' && step.step === 'plans').map((step) => step.phrase);
  assert.deepEqual(spread, ['hồ nước', 'hồ đập', 'hồ thủy lợi', 'lòng hồ'], '"hồ chứa" đã hỏi rồi thì không hỏi lại');
  assert.deepEqual(done.job.uncovered.filter((row) => row.step === 'plans').map((row) => [row.phrase, row.wide, row.backed]), [['hồ', 'hồ chứa', true]]);
  assert.match(notes(done), /info: Phần mềm tìm kèm “hồ” cho “hồ chứa”, vì nhiều dự án không ghi đủ cụm\. Riêng “hồ” không dấu trùng với nhiều chữ khác: e-GP trả về \d+ kế hoạch, phần mềm đã hỏi thêm “hồ nước”.*Phần ghi đúng “hồ chứa” thì đã đọc hết\./);
  assert.ok(names(done.projects).includes('Sửa chữa, nâng cấp hồ chứa nước Tân Lệ'), 'hồ chứa duyệt từ 300 ngày trước vẫn có');
  // Chính cụm gốc cũng chưa đọc hết thì không được nói là "đã đọc hết".
  const row = (kind, phrase, more) => ({ step: 'plans', kind, phrase, status: 'OK', got: 100, total: 900, capped: true, verdict: '', ...more }), left = d.uncovered({ steps: [row('quick', 'hồ chứa'), row('full', 'hồ chứa', { got: 500 }), row('quick', 'hồ', { wide: 'hồ chứa' }), row('full', 'hồ', { wide: 'hồ chứa', got: 500 })] });
  assert.deepEqual(left.map((item) => [item.phrase, item.wide || '', item.backed ?? null]), [['hồ chứa', '', null], ['hồ', 'hồ chứa', false]]);
  const said = notesFor({ status: 'PARTIAL', criteria: { phrases: ['hồ chứa'] }, steps: [], uncovered: left }, []); assert.deepEqual(said.map((note) => note.tone), ['warn', 'warn']); assert.match(said[1].html, /Mới đọc 500 trong 900 kế hoạch có “hồ”, mới nhất trước\. Chọn khoảng thời gian ngắn hơn/); assert.doesNotMatch(said[1].html, /đã đọc hết/);
  // e-GP hiểu dấu thì đọc được hết, không có câu báo nào.
  const clear = await run('hồ chứa', { data }); assert.equal(clear.job.status, 'SUCCESS'); assert.equal(notes(clear), ''); assert.ok(names(clear.projects).includes('Thay thế cống lấy nước hồ Cây Dầu'));
});

test('chủ đầu tư có chữ "hồ" trong tên: không kéo việc khác vào kết quả, cũng không làm phần mềm tưởng e-GP trả thiếu', async () => {
  const data = createGoiY({ fillers: 700 }); for (const row of data.plans) if (/số \d+$/.test(row.pname)) { row.pname += ' hỗ trợ hộ nghèo'; row.name += ' hỗ trợ hộ nghèo'; row.investorName = 'Trung tâm quản lý hồ Thử Nghiệm'; }
  const { job, projects } = await run('hồ chứa, đường', { data }); assert.equal(job.steps.find((step) => step.kind === 'sharp' && step.phrase === 'hồ' && step.step === 'plans').verdict, 'ok');
  assert.ok(projects.some((project) => project.relevance.phrase === 'hồ')); assert.deepEqual(names(projects).filter((name) => !/hồ|đường/i.test(name)), ['Kè chống sạt lở suối Đạ Lây'], 'từ tìm kèm chỉ xét tên dự án, tên gói (gói kè này có "đường dẫn")');
});

test('"hồ" trong tên xã, tên đường không phải hồ nước; "đường ống", "đường dây" không phải đường', () => {
  for (const name of ['Đầu tư xây dựng xã Vân Hồ', 'Trường Mầm non xã Song Hồ', 'Chỉnh trang phường Tây Hồ', 'Mương tưới xã Hồ Tràm', 'Cải tạo đường Hồ Xuân Hương', 'Xây dựng hồ bơi trường học', 'Đường Hồ Chí Minh']) assert.equal(matchesQuery(name, 'hồ'), false, name);
  for (const name of ['Nạo vét hồ Đa Quý', 'Hồ Bản Mồng', 'Nâng Cấp Hồ Đạ Hàm', 'NÂNG CẤP HỒ ĐẠ HÀM', 'Đường Hồ chứa nước Ka Pét', 'Đường Hồ Chứa Nước Ka Pét', 'Xã Lát, Hồ Suối Vàng', 'Kè thôn 3 Hồ Than Thở', 'Đập Hồ Tà Rục', 'Cải tạo đường hồ Than Thở']) assert.equal(matchesQuery(name, 'hồ'), true, name);
  assert.equal(matchesQuery('Đường dây trung thế', 'đường'), false); assert.equal(matchesQuery('Tuyến đường ống cấp nước', 'đường'), false); assert.equal(matchesQuery('Đường vào khu sản xuất', 'đường'), true); assert.equal(matchesQuery('Đường ống cấp nước', 'đường ống'), true);
  assert.ok(nearWords('đường giao thông').includes('đường bê tông'));
});

test('công trình chính hay chỉ nhắc tới: "Đường dọc kênh" không đứng ngang "Nạo vét kênh"', () => {
  // Tên thật, rút từ Báo Đấu thầu.
  const cases = { 'kênh': [['Nạo vét Kênh N2 (từ kênh Trung Ương đến rạch Cầu Suối)', 'Hệ thống kênh mương hồ Đạ Lây, Đạ Sị', 'Đường giao thông nội đồng kết hợp cứng hóa các tuyến kênh thôn Mỹ Lâm', 'Cải tạo, nâng cấp đường giao thông nội đồng và kênh tưới, tiêu', 'Cải tạo, nâng cấp, kết nối hệ thống giao thông thủy bộ Đường tỉnh 925B và kênh Nàng Mau', 'Nâng cấp hệ thống giao thông kênh mương nội đồng', 'NAO VET KENH N2'],
      ['Đường liên xã cặp kênh 61', 'Cầu bắc qua kênh 79 (ngang UBND xã Hưng Điền)', 'Mở rộng, nâng cấp TL8 (đoạn từ cầu kênh N31A đến ngã tư Tân Quy)', 'Đường Tây kênh Trà Sư (từ kênh An Lạc đến cầu Khuyến Học)']],
    'hồ': [['Nạo vét hồ Đa Quý', 'Khoan phụt chống thấm đập hồ Phước Lợi', 'Thay thế cống lấy nước hồ Cây Dầu', 'Sửa chữa trụ sở, hồ chứa nước'], ['Xây dựng hạ tầng khu dân cư phía Nam hồ Mùa Thu', 'Công viên phường Yên Bái (Khu vực hồ Cung Thiếu Nhi)', 'Đường ven hồ Đắk R’Lon']],
    'kênh mương': [['Kiên cố hóa kênh mương nội đồng'], ['Đường dọc kênh mương thôn 3']], 'trạm bơm': [['Xây dựng nhà trạm bơm Tân Hà'], ['Đường vào trạm bơm Tân Hà']], 'đường': [['Đường vào khu sản xuất', 'Cải tạo cống thoát nước và nền đường các tuyến hẻm', 'Xây dựng kè và đường dẫn'], ['Khu dân cư phía Tây đường Phạm Văn Đồng', 'Hệ thống chiếu sáng các tuyến đường']] };
  for (const [word, [main, aside]] of Object.entries(cases)) { for (const name of main) assert.equal(onlyMentions(name, word), false, `${word} là việc chính: ${name}`); for (const name of aside) assert.equal(onlyMentions(name, word), true, `chỉ nhắc tới ${word}: ${name}`); }
  assert.equal(onlyMentions('Đường vào trường học', 'trường học'), false, 'từ ngoài nghề thì không đoán');
  const level = (project, packages = []) => { const { tier, aside = false } = d.relevance({ project: [project], packages }, ['kênh']); return [tier, aside]; };
  assert.deepEqual(level('Nạo vét kênh N2'), [5, false]); assert.deepEqual(level('Đường dọc kênh 61'), [3, true]); assert.deepEqual(level('Đường dọc kênh 61', ['Gói thầu số 2: Nạo vét kênh 61']), [4, false], 'tên gói nói đúng việc kênh'); assert.deepEqual(level('Đường liên xã', ['Thi công cầu qua kênh 79']), [3, true]);
  const plan = (n, project, extra = {}) => ({ key: `k${n}`, planNo: `PL260000000${n}`, version: '00', project, topic: '', name: '', investor: 'B', location: '', packages: ['Thi công'], packageCount: 1, decisionDate: '2026-12-01T00:00:00Z', fields: [], how: 'words', ...extra });
  const list = d.buildProjects({ plans: [plan(1, 'Đường dọc kênh 61', { unannounced: true }), plan(2, 'Nạo vét kênh N2')], tenders: [] }, { phrases: ['kênh mương'], wide: ['kênh', 'mương'] });
  assert.deepEqual(names(list), ['Nạo vét kênh N2', 'Đường dọc kênh 61'], 'vẫn còn đủ cả hai, việc kênh đứng trước dù dự án đường đang có gói chưa mời'); assert.equal(fitText(list[1].relevance), 'Có nhắc tới “kênh” trong tên');
});

test('xếp hạng: cùng giai đoạn thì tên ghi đúng cụm đứng trước tên chỉ có từ rộng', () => {
  const plan = (n, project, days) => ({ key: `k${n}`, planNo: `PL260000000${n}`, version: '00', project, topic: '', name: '', investor: 'B', location: '', packages: ['Thi công'], packageCount: 1, decisionDate: new Date(Date.now() - days * 864e5).toISOString(), fields: [], how: 'words' });
  const list = d.buildProjects({ plans: [plan(1, 'Nạo vét hồ A', 1), plan(2, 'Sửa chữa hồ chứa B', 90)], tenders: [] }, { phrases: ['hồ chứa'], wide: ['hồ'] });
  assert.deepEqual(names(list), ['Sửa chữa hồ chứa B', 'Nạo vét hồ A']); assert.deepEqual(names(d.sortProjects(list, 'newest')), ['Nạo vét hồ A', 'Sửa chữa hồ chứa B']);
});

test('gom lại nhiều lần thì nhanh mà không cũ: bản ghi đổi chữ, đổi cụm từ là tính lại', () => {
  const tender = { key: 't', notifyNo: 'IB2600000001', version: '00', planNo: '', name: 'Thi công xây dựng', project: '', investor: 'Ban A', location: '', provinceCodes: [], step: 1, closeDate: '2099-01-01T00:00:00Z', how: 'words', source: 'kho' }, ask = (rows, phrases, wide = []) => d.buildProjects({ plans: [], tenders: rows }, { phrases, wide }).length;
  assert.equal(ask([tender], ['đạ tẻh']), 0); assert.equal(ask([{ ...tender, source: 'egp', location: 'Xã Đạ Tẻh - Tỉnh Lâm Đồng' }], ['đạ tẻh']), 1, 'bản e-GP vừa trả có địa điểm'); assert.equal(ask([{ ...tender, investor: 'Xã Đạ Tẻh' }], ['đạ tẻh']), 1);
  assert.equal(ask([{ ...tender, project: 'Nạo vét kênh N2' }], ['kênh mương'], ['kênh', 'mương']), 1); assert.equal(ask([{ ...tender, project: 'Nạo vét kênh N2' }], ['kè']), 0, 'đổi cụm từ');
  // 1.500 kế hoạch: gom lại phải nhanh hơn hẳn lần đầu (đang tìm thì mỗi giây gom một lần).
  const plans = Array.from({ length: 1500 }, (_, i) => ({ key: `k${i}`, planNo: `PL26${String(i).padStart(8, '0')}`, version: '00', project: `${['Nạo vét kênh', 'Đường dọc kênh', 'Sửa chữa hồ', 'Trường học'][i % 4]} số ${i}`, topic: '', name: '', investor: `Ban ${i % 40}`, location: 'Xã A', packages: ['Thi công xây dựng', `Gói thầu số ${i}: Giám sát`], packageCount: 2, decisionDate: '2026-10-01T00:00:00Z', fields: [], how: 'words' })), query = { phrases: ['kênh mương', 'hồ chứa'], wide: ['kênh', 'mương', 'hồ'] };
  const time = () => { const at = performance.now(), found = d.buildProjects({ plans: structuredClone(plans), tenders: [] }, query).length; return [performance.now() - at, found]; }, first = time(), later = [time(), time(), time()];
  assert.equal(first[1], 1125); assert.ok(later.every(([, found]) => found === 1125)); assert.ok(Math.min(...later.map(([ms]) => ms)) < 400, `gom lại 1.500 kế hoạch mất ${later.map(([ms]) => Math.round(ms)).join(', ')} ms`);
});

test('thẻ đổi chữ (đếm ngược từng phút) thì khung gập đang mở vẫn mở', () => {
  const card = (html) => { const folds = [...html.matchAll(/<details/g)].map(() => ({ open: false })); return { html, folds, querySelectorAll: () => folds }; }, host = { dataset: {}, children: [] };
  const item = (html, i) => { const el = card(html); Object.defineProperty(el, 'outerHTML', { set(next) { host.children[i] = item(next, i); } }); return el; };
  Object.defineProperty(host, 'innerHTML', { set() { throw Error('không được dựng lại cả danh sách'); } });
  const a = ['<p>Còn 59 phút</p><details></details><details></details>', '<p>x</p><details></details>', '<p>y</p>'], b = ['<p>Còn 58 phút</p><details></details><details></details>', a[1], a[2]];
  a.forEach((html, i) => { host.children[i] = item(html, i); }); host.children[0].folds[1].open = true;
  assert.equal(patchItems(host, a, b), 1); assert.deepEqual(host.children[0].folds.map((fold) => fold.open), [false, true]); assert.equal(host.children[0].html, b[0]);
  // Danh sách chỉ có một mục cũng thay đúng mục đó, không dựng lại.
  const one = { dataset: {}, children: [card('<details></details>')] }; one.children[0].folds[0].open = true; Object.defineProperty(one.children[0], 'outerHTML', { set(next) { one.children[0] = card(next); } }); Object.defineProperty(one, 'innerHTML', { set() { throw Error('dựng lại'); } });
  assert.equal(patchItems(one, ['<details></details>'], ['<b></b><details></details>']), 1); assert.equal(one.children[0].folds[0].open, true);
});

test('trang Tìm gói, Kế hoạch, Bộ săn: gõ "kênh mương" hoặc quên dấu phẩy thì nhắc ngay dưới ô, kèm nút đổi giúp', () => {
  assert.deepEqual(keywordNote('kênh mương'), { text: 'Chỉ ra tên có đủ các chữ “kênh mương”.', fix: { label: 'Tìm cả tên có “kênh” hoặc “mương”', value: 'kênh, mương' } });
  assert.deepEqual(keywordNote('hồ chứa'), { text: 'Chỉ ra tên có đủ các chữ “hồ chứa”.', fix: { label: 'Tìm mọi tên có “hồ”', value: 'hồ' } });
  assert.deepEqual(keywordNote('hồ chứa kè'), { text: 'Đang đòi tên có đủ mọi chữ “hồ chứa kè”.', fix: { label: 'Tìm “hồ chứa” hoặc “kè”', value: 'hồ chứa, kè' } });
  // Từ 4.27.0 dấu phẩy và chữ "hoặc" ở ô này nghĩa là "hoặc" (tests/dau-phay-427.test.mjs).
  assert.deepEqual(keywordNote('hồ chứa, kênh mương'), { text: 'Tìm tên có “hồ chứa” hoặc “kênh mương”. Muốn tên có đủ cả hai thì bỏ dấu phẩy.' }); assert.deepEqual(keywordNote('kè hoặc cống'), { text: 'Tìm tên có “kè” hoặc “cống”. Muốn tên có đủ cả hai thì bỏ dấu phẩy.' });
  for (const plain of ['', 'kè', 'trường học', 'IB2600455310', 'kè suối Đạ Tẻh']) assert.equal(keywordNote(plain).text, '', plain || '(trống)');
  const placed = [], listeners = {}, had = globalThis.Event; globalThis.Event = class { constructor(type) { this.type = type; } };
  globalThis.document = { createElement: (tag) => ({ tag, on: {}, setAttribute() {}, addEventListener(type, fn) { this.on[type] = fn; }, kids: [], set textContent(text) { this.kids = [text]; }, get textContent() { return this.kids.map((kid) => kid.textContent ?? kid).join(''); }, append(...kids) { this.kids.push(...kids); } }) };
  try {
    const label = { after: (el) => placed.push(el) }, input = { value: '', after() { throw Error('đặt nhầm chỗ'); }, addEventListener: (type, fn) => { listeners[type] = fn; }, dispatchEvent: (event) => listeners[event.type]?.() }, paint = attachKeywordNote(input, { after: label });
    assert.equal(placed[0].hidden, true); input.value = 'kênh mương'; paint(); assert.equal(placed[0].hidden, false); const button = placed[0].kids[2]; assert.deepEqual([button.tag, button.type, button.textContent], ['button', 'button', 'Tìm cả tên có “kênh” hoặc “mương”']);
    // Bấm nút: ô đổi thành hai cụm, trang nhận sự kiện như người dùng gõ, dòng nhắc ghi lại cách hiểu mới.
    button.on.click(); assert.equal(input.value, 'kênh, mương'); assert.equal(placed[0].textContent, 'Tìm tên có “kênh” hoặc “mương”. Muốn tên có đủ cả hai thì bỏ dấu phẩy.');
    input.value = 'kè'; listeners.input(); assert.equal(placed[0].hidden, true); assert.equal(placed[0].kids.length, 1);
  } finally { delete globalThis.document; if (had) globalThis.Event = had; else delete globalThis.Event; }
  const page = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8');
  for (const [name, times] of [['plans.js', 3], ['search.js', 1]]) assert.equal((page(name).match(/noteKeyword\(\);/g) || []).length, times, `${name}: trang tự điền tiêu chí cũ thì lời nhắc phải vẽ lại`);
  assert.match(page('hunts.js'), /noteWords\.forEach\(paint=>paint\(\)\)/); for (const name of ['search.html', 'plans.html', 'hunts.html']) assert.match(page(name), /placeholder="[^"]*VD: hồ chứa, kè"/, `${name}: ví dụ trong ô dạy cách gõ hai cụm`);
});
