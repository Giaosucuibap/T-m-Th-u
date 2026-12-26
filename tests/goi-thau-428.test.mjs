/* ============================================================================
 *  4.28.0 — TÌM THẲNG GÓI THẦU: chưa mở thầu, đã mở thầu, đã có kết quả
 *
 *  "nhiều lúc mình chỉ nhớ 1 vài tên trong công trình hoặc dự án mà không nhớ rõ của ban quản lý dự án hay xã phường nào… bạn có thể tìm luôn cho mình
 *  gói đó sắp chuẩn bị đấu hoặc đã đấu rồi và có kết quả rồi" (25/12/2026).
 *
 *  Chạy nguyên background.js; e-GP là bộ tìm giả biết lọc, bản ghi đã có kết quả KHÔNG ghi địa bàn như e-GP thật.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import * as d from '../GiaoSuCuiBap/lib/discover.js';
import * as p from '../GiaoSuCuiBap/lib/packages.js';
import * as view from '../GiaoSuCuiBap/lib/discover-view.js';
import { safeFollows, followTasks, followRest } from '../GiaoSuCuiBap/lib/follow.js';

const past = createGoiY({ history: true });
/** Danh mục xã của Lâm Đồng, để sẵn trong máy (khỏi hỏi mạng). */
const WARDS = { wardCatalog: Object.fromEntries(['68', '703', '720', '721'].map((code) => [code, { fetchedAt: new Date().toISOString(), rows: code === '68' ? [{ code: '24900', name: 'Xã Đạ Tẻh 2', fold: 'xa da teh 2', status: 1 }] : [] }])) };
const run = async (words, { data = past, codes = 1, accents = 1, owners = 1, awards = 1, start = {}, initial = WARDS, ...rest } = {}) => {
  const h = await background({ search: (query) => data.search(query, { codes, accents, owners, awards }), initial, ...rest });
  const started = await h.send('DISCOVER_START', { words, province: 'Lâm Đồng', category: 'XL', days: 365, results: true, ...start });
  assert.equal(started.ok, true, started.message);
  const job = await h.settled(), projects = d.buildProjects(h.data, job.criteria);
  return { h, job, projects, packs: p.buildPackages(projects, job.criteria) };
};
const steps = (job) => job.steps.map((step) => [step.step, step.kind, step.place].filter(Boolean).join('/'));
const brief = (packs) => packs.map((pack) => [pack.stage, pack.project || pack.name]);

test('gõ "hồ chứa": ra đủ gói sắp mời, đang mời, chờ kết quả, đã có kết quả; gói của tỉnh khác không lọt vào', async () => {
  const { job, packs, h } = await run('hồ chứa');
  assert.equal(job.status, 'SUCCESS', job.message);
  assert.deepEqual(p.countPackages(packs), { all: 13, chua: 6, da: 7, sure: 13, unknownPlace: 0, aside: 3, stages: { SOON: 3, OPEN: 3, WAIT: 2, DONE: 5, VOID: 0, KNOWN: 0 } });
  // Gói trúng trong một năm qua, kế hoạch không còn trong danh sách: chỉ bước hỏi kết quả mới thấy.
  assert.ok(packs.some((pack) => pack.stage === 'DONE' && pack.name === 'Thi công nâng cấp hồ chứa nước Tuyền Lâm' && pack.winner === 'Công ty TNHH Xây lắp An Bình' && pack.cut === 4.1));
  assert.equal(packs.some((pack) => /Đồng Nai|Miền Đông/.test(pack.investor)), false);
  // Bước hỏi kết quả khoanh tỉnh bằng mã chủ đầu tư học được từ chính các kế hoạch vừa thấy, và chỉ lấy bước 4.
  const ask = h.calls.dispatched.find((call) => call.query.filters.some((f) => f.fieldName === 'investorCode')).query, values = (name) => ask.filters.find((f) => f.fieldName === name).fieldValues;
  assert.ok(values('investorCode').includes(past.codeOf('Ban Quản lý dự án thủy lợi An Bình'))); assert.ok(values('investorCode').length <= d.OWNERS_PER_QUERY); assert.deepEqual(values('stepCode'), ['notify-contractor-step-4-kqlcnt']);
  assert.equal(ask.filters.some((f) => f.fieldName === 'locations.provCode'), false, 'bản ghi kết quả không có địa bàn nên lọc theo tỉnh là ra rỗng');
  const posted = ask.filters.find((f) => f.fieldName === 'publicDate'); assert.equal(typeof posted.from, 'number', 'e-GP chỉ nhận mốc thời gian dạng số'); assert.ok(Math.abs(posted.from - (Date.now() - 365 * 86_400_000)) < 60_000);
  assert.equal(job.message, '13 gói thầu: 6 chưa mở, 7 đã mở · 12 dự án.');
});

test('chỉ nhớ tên con suối, công trình đã đấu hơn hai năm trước: tự tìm cả các năm trước, nói rõ gói nào chưa rõ tỉnh', async () => {
  const { job, packs } = await run('suối đạ hàm');
  assert.equal(job.criteria.older, true); assert.deepEqual(job.criteria.relaxed, ['đạ hàm']);
  assert.deepEqual(brief(packs).slice(0, 2), [['DONE', 'Thi công xây dựng kè chống sạt lở suối Đạ Hàm, xã Đạ Tẻh'], ['DONE', 'Thi công kè chống sạt lở suối Đạ Hàm giai đoạn 2']]);
  assert.equal(packs[0].guessPlace, true, 'chủ đầu tư là "xã Đạ Tẻh 2", xã này có trong danh mục của Lâm Đồng'); assert.equal(packs[1].unknownPlace, true, '"Trung tâm… số 7" thì không đoán');
  assert.deepEqual([packs[2].name, packs[2].relevance.tier, packs[2].relevance.missing], ['Sửa chữa hồ chứa nước Đạ Hàm Nhỏ', 1, ['suối']], 'thiếu một chữ thì đứng sau và ghi rõ thiếu chữ nào');
  // Câu hỏi: từ gốc ba câu, hỏi thêm mọi năm theo tên riêng ba câu, rồi nối theo mã kế hoạch. Không hỏi lại "suối đạ hàm" vì mọi tên có cụm đó đều có "đạ hàm".
  assert.deepEqual(steps(job).slice(0, 7), ['plans/quick', 'tenders/quick', 'results/extra/nation', 'plans/older', 'tenders/older', 'results/older/nation', 'projects']);
});

test('tìm hai cụm một lúc: cụm này ra nhiều không che mất cụm kia không ra gì; tìm riêng cụm đó ở mọi năm, vẫn không có thì nói rõ', async () => {
  const notes = ({ job, projects, packs }) => view.notesFor(job, projects, packs).map((note) => note.html.replace(/<[^>]+>/g, '')), only = await run('hồ chứa');
  const two = await run('hồ chứa, suối đạ hàm'), older = two.job.steps.filter((step) => step.kind === 'older');
  assert.deepEqual([...new Set(older.map((step) => step.phrase))], ['đạ hàm'], 'chỉ hỏi lại cụm chưa ra gì'); assert.deepEqual([two.job.criteria.olderFor, two.job.criteria.older], [['suối đạ hàm'], undefined]);
  assert.equal(two.packs.filter((pack) => /Đạ Hàm/.test(pack.name) && pack.stage === 'DONE').length, 3); assert.equal(p.countPackages(two.packs).all, p.countPackages(only.packs).all + 3);
  assert.ok(notes(two).includes('Trong 1 năm gần đây không có gì mang “suối đạ hàm”, nên phần mềm tìm riêng cụm này trong mọi năm.')); assert.equal(notes(two).some((text) => /^Không có gói nào đúng/.test(text)), false);
  // Vẫn không có: nói rõ cụm nào, một câu là đủ. Nhớ sai tên thì gợi ý tên gần giống dù cụm kia ra nhiều.
  const none = await run('hồ chứa, krông pắk hạ'); assert.deepEqual(d.phrasesMissing(none.job, none.packs), ['krông pắk hạ']); assert.deepEqual(notes(none).filter((text) => /krông pắk hạ/.test(text)), ['Không có gói nào đúng “krông pắk hạ”, kể cả các năm trước.']);
  assert.deepEqual(d.phrasesMissing(none.job, none.projects), ['krông pắk hạ'], 'ở cách xem dự án cũng vậy'); assert.deepEqual((await run('hồ chứa, hồ tân hoàn')).job.hints, ['hồ Tân Hòa']);
  // Cụm nào cũng ra thì không hỏi thêm câu nào; một cụm thì không xét kiểu này.
  const both = await run('hồ chứa, kè'); assert.equal(both.job.steps.some((step) => step.kind === 'older'), false); assert.equal(notes(both).some((text) => /không có gì mang|Không có gói nào đúng/.test(text)), false); assert.deepEqual(d.emptyPhrases(only.job), []);
});

test('nhớ thừa tên xã, nhớ sai dấu: vẫn ra, và gói đúng xã đứng trước', async () => {
  const { job, packs } = await run('kè suối Đa Hàm xã Đạ Tẻh');
  assert.deepEqual([job.criteria.phrases, job.criteria.locals], [['kè suối Đa Hàm'], ['xã Đạ Tẻh']]);
  assert.equal(packs[0].name, 'Thi công xây dựng kè chống sạt lở suối Đạ Hàm, xã Đạ Tẻh'); assert.deepEqual([packs[0].relevance.tier, packs[0].relevance.local, packs[0].relevance.accents], [2, true, 'Đạ Hàm']);
  assert.equal(packs[1].relevance.local, undefined);
  assert.equal(job.criteria.words, 'kè suối Đa Hàm ở xã Đạ Tẻh', 'ô nhập ghi lại đúng điều đã hiểu, bấm tìm lần nữa ra y như cũ');
  assert.deepEqual(d.readWords(job.criteria.words, { places: true }), { phrases: ['kè suối Đa Hàm'], skipped: [], province: '', locals: ['xã Đạ Tẻh'] });
});

test('quên bật bộ gõ, nhớ kèm giá và năm: đọc lại, tách thành bộ lọc, năm ngoài khoảng đang chọn thì tự mở rộng khoảng', async () => {
  const { job } = await run('ho62 chu71a 40 ty3', { data: past });
  assert.deepEqual(job.criteria.typo, { from: 'ho62 chu71a 40 ty3', to: 'hồ chứa 40 tỷ' }); assert.deepEqual([job.criteria.phrases, job.criteria.view], [['hồ chứa'], { minPrice: 28e9, maxPrice: 52e9 }]);
  const exact = await run('ho62 chu71a', { start: { exact: true } }); assert.equal(exact.job.criteria.typo, null); assert.deepEqual(exact.job.criteria.phrases, ['ho62 chu71a'], 'bấm "tìm đúng chữ đã gõ" thì không sửa hộ');
  const old = await run(`hồ chứa năm ${new Date().getFullYear() - 2}`); assert.equal(old.job.criteria.days, 0); assert.equal(old.job.criteria.dateRange, null); assert.equal(old.job.criteria.view.year, new Date().getFullYear() - 2);
  const h = await background({ initial: WARDS }), empty = await h.send('DISCOVER_START', { words: 'khoảng 15 tỷ đang mời thầu', results: true }); assert.equal(empty.ok, false); assert.match(empty.message, /^Đã hiểu giá khoảng 15 tỷ, đang mời thầu\. Gõ thêm công trình cần tìm/);
});

test('dán nguyên tên gói từ văn bản, dán tin Zalo có mã', async () => {
  const { job, packs } = await run('Gói thầu số 04: Thi công xây dựng công trình Sửa chữa, nâng cấp hồ chứa nước Tân Hòa');
  assert.deepEqual(job.criteria.phrases, ['nâng cấp hồ chứa nước Tân Hòa']); assert.deepEqual(brief(packs)[0], ['OPEN', 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa']);
  const code = past.tenders[0].notifyNo, other = past.tenders[4].notifyNo, zalo = await run(`Anh xem giúp gói ${code}-00 với ${other} nhé, thuộc ${past.plans[0].planNo}`);
  assert.deepEqual([zalo.job.criteria.notice, zalo.job.criteria.skipped], [code, [other, past.plans[0].planNo]]); assert.equal(zalo.packs.some((pack) => pack.notifyNo === code), true);
});

test('từ rộng, tỉnh nhỏ: không đủ mã chủ đầu tư thì hỏi cả nước; chọn "chưa mở thầu" thì không hỏi kết quả', async () => {
  const none = createGoiY({ fillers: 0, history: true }); none.plans.length = 0; none.tenders.splice(0, none.tenders.length, ...none.tenders.filter((row) => /step-4/.test(row.stepCode)));
  // Danh mục có sẵn mới có một mã của Quảng Ngãi: hỏi các đơn vị đã biết, rồi hỏi thêm cả nước; riêng từ rộng "hồ" thì không hỏi cả nước.
  const asked = (job) => job.steps.filter((step) => step.step === 'results').map((step) => `${step.place} ${step.kind} ${step.phrase}`);
  const wide = await run('hồ chứa', { data: none, start: { province: 'Quảng Ngãi' } }); assert.deepEqual(asked(wide.job).slice(0, 3), ['owned quick hồ chứa', 'nation extra hồ chứa', 'owned quick hồ']);
  assert.equal(wide.packs.some((pack) => pack.unknownPlace), false, 'từ chung thì gói không rõ tỉnh bị bỏ'); assert.ok(wide.h.data.dropped.some((row) => row.type === 'far' && row.why === 'Chưa rõ ở tỉnh nào'));
  const few = d.resultTasks({ criteria: { phrases: ['hồ chứa'], provinces: ['51'], locals: [] }, owners: ['vnz990000001'] }); assert.deepEqual(few.map((task) => [task.place, task.phrase]), [['owned', 'hồ chứa'], ['nation', 'hồ chứa'], ['owned', 'hồ']], 'mới biết vài đơn vị thì hỏi thêm cả nước, riêng từ rộng thì không');
  assert.ok(wide.h.data.dropped.some((row) => row.type === 'far' && /^Gói ở Đồng Nai, khác tỉnh đã chọn$/.test(row.why)), 'chủ đầu tư ghi "tỉnh Đồng Nai" thì biết chắc là tỉnh khác');
  const open = await run('hồ chứa', { start: { results: false } }); assert.equal(steps(open.job).some((step) => step.startsWith('results')), false); assert.equal(open.job.counts.packages, undefined);
  // Cả nước: gói nào cũng đúng nơi, không có chuyện "chưa rõ tỉnh".
  const nation = await run('hồ chứa', { start: { province: '' } }); assert.ok(steps(nation.job).includes('results/quick/nation')); assert.equal(nation.packs.some((pack) => pack.unknownPlace), false); assert.ok(nation.packs.some((pack) => pack.investor === 'Ủy ban nhân dân tỉnh Đồng Nai'));
});

test('e-GP không hiểu câu hỏi theo mã kế hoạch: đối chiếu qua các gói của chủ đầu tư, không phải đọc cả tỉnh; bộ lọc đó cũng hỏng thì mới đọc cả tỉnh', async () => {
  const { job, packs } = await run('hồ chứa', { codes: 2 }), kinds = steps(job);
  assert.equal(job.steps.find((step) => step.step === 'links').verdict, 'broken'); assert.ok(kinds.includes('owners')); assert.equal(kinds.includes('area'), false);
  const read = job.steps.find((step) => step.step === 'owners'); assert.equal(read.verdict, 'ok'); assert.ok(read.hits >= 5);
  assert.deepEqual(p.countPackages(packs).stages, { SOON: 3, OPEN: 3, WAIT: 2, DONE: 5, VOID: 0, KNOWN: 0 }, 'nối được đủ như khi e-GP hiểu câu theo mã');
  const both = await run('hồ chứa', { codes: 2, owners: 2 }); assert.equal(both.job.steps.find((step) => step.step === 'owners').verdict, 'ok', 'trả mọi thứ thì vẫn có gói của đúng các đơn vị đó'); assert.ok(both.packs.every((pack) => pack.relevance.tier > 0));
});

test('không thấy gói nào đã có kết quả: hỏi thử một câu để biết "không có" là thật; máy nhớ nên lần sau khỏi hỏi', async () => {
  const none = await run('Krông Pắk Hạ'), probe = none.job.steps.filter((step) => step.step === 'probe');
  assert.deepEqual(probe.map((step) => [step.phrase, step.verdict, step.kept]), [['thi công xây dựng', 'ok', 0]]); assert.equal(none.job.steps.some((step) => step.step === 'awards'), false); assert.equal(d.awardsBlind(none.job), false);
  assert.equal((none.job.uncovered || []).some((row) => row.step === 'awards'), false); assert.equal(none.packs.some((pack) => /^Gói thầu số \d: Thi công xây dựng$/.test(pack.name) && pack.stage === 'DONE' && !pack.project), false, 'gói về từ câu hỏi thử không lẫn vào danh sách');
  const ask = none.h.calls.dispatched.find((call) => call.query.keyWord === 'thi công xây dựng').query; assert.deepEqual(ask.filters.map((f) => f.fieldName), ['type', 'stepCode', 'investField'], 'hỏi cả nước, mọi năm: chắc chắn phải có');
  assert.ok(Date.now() - none.h.state.discoverMemo.awardAt < 60_000); const again = await run('Krông Pắk Hạ', { initial: { ...WARDS, discoverMemo: none.h.state.discoverMemo } }); assert.equal(steps(again.job).includes('probe'), false);
  for (const words of ['hồ chứa', 'hồ chứa Krông Pắk Hạ']) assert.equal(steps((await run(words)).job).includes('probe'), false, 'đã ra gói đúng chữ, kể cả ở lượt tìm nới, thì khỏi hỏi thử');
  assert.equal(d.probeTask({ category: 'HH' }).phrase, 'mua sắm'); assert.equal(d.probeTask({ category: '' }).phrase, 'thi công xây dựng');
});

test('e-GP không tìm được theo chữ ở nhóm đã có kết quả: đọc danh sách kết quả của các chủ đầu tư trong tỉnh rồi tự lọc, và nói rõ', async () => {
  const { job, packs, h } = await run('hồ chứa', { awards: 2 }), kinds = steps(job), good = await run('hồ chứa');
  assert.equal(kinds.filter((step) => step === 'probe').length, 1); assert.equal(job.steps.find((step) => step.step === 'probe').verdict, 'broken'); assert.equal(kinds.filter((step) => step === 'awards').length, 1);
  const done = (list) => list.filter((pack) => pack.stage === 'DONE').map((pack) => pack.notifyNo).sort(); assert.ok(done(packs).length >= 4); assert.deepEqual(done(packs), done(good.packs), 'đủ như khi e-GP tìm được theo chữ');
  const ask = h.calls.dispatched.find((call) => call.queryIndex === job.steps.findIndex((step) => step.step === 'awards')).query; assert.equal('keyWord' in ask, false); assert.deepEqual(ask.filters.map((f) => f.fieldName), ['type', 'stepCode', 'investorCode', 'investField', 'publicDate']);
  assert.equal(job.status, 'PARTIAL'); assert.equal(h.state.discoverMemo?.awardAt, undefined, 'chưa có bằng chứng thì không nhớ là dùng được');
  const notes = view.notesFor(job, [], packs).map((note) => note.html); assert.ok(notes.some((html) => /^e-GP chưa trả lời được câu tìm theo chữ trong nhóm gói đã có kết quả\. Phần mềm đọc \d+ kết quả mới nhất/.test(html)), notes.join(' | '));
  assert.match(view.stepTable(job), /Hỏi thử một câu chắc chắn có kết quả: “thi công xây dựng”.*e-GP không hiểu cách hỏi này/);
  // Cả nước thì không khoanh được theo chủ đầu tư: không đọc mò, nói là có thể thiếu nhiều.
  const wide = await run('hồ chứa', { awards: 2, start: { province: '' } }); assert.equal(steps(wide.job).includes('awards'), false); assert.ok(view.notesFor(wide.job, [], wide.packs).some((note) => /chỉ gồm gói nối được từ kế hoạch, nên có thể thiếu nhiều/.test(note.html)));
});

test('e-GP báo lỗi với câu tìm theo chữ ở nhóm đã có kết quả: không đứt lượt, vẫn nối theo mã kế hoạch và đọc danh sách thay thế', async () => {
  const words = (payload) => { const only = payload.query.filters.find((f) => f.fieldName === 'stepCode')?.fieldValues || []; return only.length === 1 && /step-4/.test(only[0]) && Boolean(payload.query.keyWord); };
  const { job, packs } = await run('hồ chứa', { fail: (payload) => (words(payload) ? 'e-GP trả lỗi 400.' : '') }), kinds = steps(job);
  assert.equal(job.problem || '', '', 'không phải "lượt tìm dừng giữa chừng"'); assert.equal(job.status, 'PARTIAL'); assert.equal(job.awardsFailed, true); assert.ok(kinds.includes('awards') && kinds.includes('links')); assert.equal(job.steps.filter((step) => step.step === 'results').length, 2, 'hai câu liền bị lỗi thì thôi không hỏi kiểu đó nữa');
  assert.ok(packs.filter((pack) => pack.stage === 'DONE').length >= 4);
  // Lỗi một câu rồi câu sau chạy được: không coi là e-GP không hiểu.
  let first = true; const blip = await run('hồ chứa', { fail: (payload) => { if (words(payload) && first) { first = false; return 'Mạng chập chờn.'; } return ''; } }); assert.equal(blip.job.awardsFailed, undefined); assert.equal(blip.job.problem || '', ''); assert.equal(steps(blip.job).includes('awards'), false);
  // Mạng hỏng thật (mọi câu đều lỗi) thì vẫn dừng và báo.
  const dead = await run('hồ chứa', { fail: (payload, index) => (index >= 3 ? 'Mất mạng.' : '') }); assert.match(dead.job.problem, /Mất mạng/);
});

test('danh bạ đơn vị học dần: lượt sau biết sẵn chủ đầu tư của tỉnh, gói của Ban làm nhiều tỉnh thì để là chưa rõ', async () => {
  const first = await run('hồ chứa'); const saved = first.h.state.organizationDirectoryObservations.entries;
  assert.ok(saved.some((row) => row.eGpCode === past.codeOf('Ban Quản lý dự án thủy lợi An Bình') && row.provinceName === 'Tỉnh Lâm Đồng')); assert.ok(saved.length >= 4);
  const second = await run('hồ chứa', { initial: { ...WARDS, organizationDirectoryObservations: first.h.state.organizationDirectoryObservations } });
  assert.deepEqual(p.countPackages(second.packs), p.countPackages(first.packs));
  // Tỉnh đọc từ mã, từ tên chủ đầu tư, từ tên gói, từ tên xã; ngược nhau thì không kết luận.
  const at = (row, more) => d.placeOfResult(row, { wanted: ['Tỉnh Lâm Đồng', 'Bình Thuận'], ...more }).place;
  assert.equal(at({ investor: 'Ban A' }, { seen: ['Tỉnh Lâm Đồng'] }), 'in'); assert.equal(at({ investor: 'Ban A' }, { seen: ['Tỉnh Bình Thuận'] }), 'in'); assert.equal(at({ investor: 'Ban A' }, { seen: ['Tỉnh Đồng Nai'] }), 'out');
  assert.equal(at({ investor: 'Ban Quản lý Đầu tư và Xây dựng Thủy lợi 7', name: 'Thi công kênh' }, { seen: ['Tỉnh Lâm Đồng', 'Tỉnh Ninh Thuận'] }), ''); assert.equal(at({ investor: 'Ban Quản lý Đầu tư và Xây dựng Thủy lợi 7', name: 'Thi công kênh tỉnh Ninh Thuận' }, { seen: ['Tỉnh Lâm Đồng', 'Tỉnh Ninh Thuận'] }), 'out');
  assert.equal(at({ investor: 'Sở Nông nghiệp và Môi trường Lâm Đồng' }), 'in'); assert.equal(at({ investor: 'UBND xã Hòa Bình' }), ''); assert.equal(at({ investor: 'Ban A', name: 'Kè giáp ranh tỉnh Đồng Nai' }, { seen: ['Tỉnh Lâm Đồng'] }), '');
  assert.equal(at({ investor: 'Ủy ban nhân dân xã Quảng Lập' }, { wards: new Set(['quang lap']) }), 'guess'); assert.equal(at({ investor: 'Ủy ban nhân dân xã Quảng Lập' }), '');
});

test('danh sách gói: gói cùng dự án mà không dính tới từ đang tìm thì không lấy; gói tư vấn đếm riêng; còn nhiều gói chưa mời thì không nói chắc gói nào', () => {
  const plan = { key: 'PL2600000001::00', planNo: 'PL2600000001', version: '00', name: 'KH', project: 'Hạ tầng khu tái định cư Thôn Hai', topic: '', investor: 'UBND xã Thử', owner: 'vnz000000001', location: 'Xã Thử - Tỉnh Lâm Đồng', decisionDate: '2026-10-01T00:00:00Z', packages: ['Thi công kè bảo vệ', 'Thi công đường nội bộ', 'Tư vấn giám sát kè bảo vệ'], packageCount: 3, unannounced: true, how: 'words' };
  const query = { phrases: ['kè'], category: 'XL' }, packs = p.buildPackages(d.buildProjects({ plans: [plan], tenders: [] }, query), query);
  assert.deepEqual(packs.map((pack) => [pack.name, pack.stage, pack.sure, pack.aside]), [['Thi công kè bảo vệ', 'SOON', false, false], ['Tư vấn giám sát kè bảo vệ', 'SOON', false, true]]);
  assert.equal(p.countPackages(packs).all, 1); assert.equal(p.filterPackages(packs, { side: 'chua' }).length, 1); assert.equal(p.filterPackages(packs, { side: 'chua', aside: true }).length, 2); assert.equal(packs[0].local, 'Xã Thử');
  assert.match(p.stateText(packs[0]), /^Chưa mời thầu \(e-GP ghi kế hoạch còn gói chưa mời, chưa nói rõ gói nào\), kế hoạch duyệt 01\/10\/2026$/);
  const one = p.buildPackages(d.buildProjects({ plans: [{ ...plan, packages: ['Thi công kè bảo vệ'], packageCount: 1 }], tenders: [] }, query), query); assert.equal(one[0].sure, true); assert.equal(p.stateText(one[0]), 'Chưa mời thầu, kế hoạch duyệt 01/10/2026');
  // e-GP ghi đã mời hết mà chưa nối được thông báo: không xếp vào nhóm nào.
  const known = p.buildPackages(d.buildProjects({ plans: [{ ...plan, unannounced: false }], tenders: [] }, query), query); assert.deepEqual([known[0].stage, known[0].side], ['KNOWN', '']);
});

test('lọc, đếm, xếp, mặt bằng giảm giá, gói tương tự, đoạn chữ gửi đi', async () => {
  const { packs, job } = await run('hồ chứa', { start: { days: 0 } }), done = packs.filter((pack) => pack.stage === 'DONE');
  const insight = p.awardInsight(packs); assert.equal(insight.done, 7); assert.equal(insight.median, 4.1); assert.ok(insight.low < insight.median && insight.high >= insight.median); assert.deepEqual(insight.winners.map((row) => [row.name, row.count]), [['Công ty Cổ phần Thủy lợi Miền Cao', 3], ['Công ty TNHH Xây lắp An Bình', 2]]);
  assert.equal(p.awardInsight(done.slice(0, 4)).median, null, 'dưới năm gói thì không gọi là mặt bằng');
  assert.ok(p.filterPackages(packs, { minPrice: 30e9 }).every((pack) => pack.price >= 30e9)); assert.ok(p.filterPackages(packs, { maxPrice: 10e9 }).every((pack) => pack.price <= 10e9));
  const blank = { ...packs[0], id: 'KH:PL2600000099:0', price: null }; assert.deepEqual([p.filterPackages([blank], { minPrice: 30e9 }).length, p.filterPackages([blank], { maxPrice: 1e9 }).length], [1, 1], 'chưa rõ giá thì giữ, không loại oan');
  const facets = p.facetsOf(packs); assert.equal(facets.owners[0].value, 'Ban Quản lý dự án thủy lợi An Bình'); assert.equal(p.filterPackages(packs, { owner: facets.owners[0].value }).length, facets.owners[0].count);
  const prices = p.sortPackages(packs, 'price').map((pack) => pack.price || 0); assert.deepEqual(prices, [...prices].sort((a, b) => b - a)); assert.equal(p.sortPackages(packs, 'closing')[0].stage, 'OPEN');
  const like = p.similarAsk(packs[0], job.criteria); assert.deepEqual([like.words, like.province, like.view.side, like.view.minPrice, like.view.maxPrice], ['hồ chứa nước', 'Tỉnh Lâm Đồng', 'da', 19.2e9, 76.8e9]);
  const text = p.shareText(packs[0]); assert.match(text, /^Gói thầu số 04: Thi công xây dựng\nDự án: Sửa chữa, nâng cấp hồ chứa nước Tân Hòa\nChủ đầu tư: Ban Quản lý dự án thủy lợi An Bình\nĐịa điểm: Xã Đức Trọng - Tỉnh Lâm Đồng\nGiá gói: 38\.400\.000\.000.*\nĐang mời thầu, nộp trước \d\d:\d\d ngày \d\d\/\d\d\/\d{4}\nMã TBMT: IB\d{10} · Mã kế hoạch: PL\d{10}\nhttps:\/\/muasamcong/);
  assert.match(p.stateText(done.find((pack) => /Tuyền Lâm/.test(pack.name))), /^Đã có kết quả \d\d\/\d\d\/\d{4}: Công ty TNHH Xây lắp An Bình trúng 31,74 tỷ \(giảm 4,1%\)$/);
});

test('"Có phải anh tìm…": nhớ sai một chữ mà máy từng gặp tên đúng thì hỏi lại, không tự đổi', async () => {
  const { job } = await run('hồ tân hoàn', { start: { days: 90 } }); assert.deepEqual(job.hints, ['hồ Tân Hòa'], 'tên này máy vừa gặp trong chính lượt tìm');
  const clear = await run('hồ chứa'); assert.equal(clear.job.hints, undefined);
});

test('mọi câu hỏi của bản này đều qua được cổng kiểm ở trang e-GP: cổng đó từ chối thì e-GP không bao giờ nhận được câu hỏi', async () => {
  const hook = fs.readFileSync(new URL('../GiaoSuCuiBap/page-hook.js', import.meta.url), 'utf8').replace(/\r\n/g, '\n'), from = hook.indexOf('const PLAN_KEYS = new Set('), to = hook.indexOf('function validatedPlan('); assert.ok(from > 0 && to > from);
  const valid = new Function(`${hook.slice(from, to)}\nreturn validQuery;`)(), seen = new Set(), take = (h) => { for (const { query } of h.calls.dispatched) { seen.add(`${query.matchType || 'không từ khoá'} ${query.matchFields || ''}`); assert.equal(valid(query), true, JSON.stringify(query)); } };
  for (const [words, more] of [['hồ chứa', {}], ['suối đạ hàm', {}], ['kè, đập, cống, trạm bơm', { codes: 2 }], ['hồ chứa', { codes: 2, owners: 2, accents: 2 }], ['hồ chứa', { awards: 2 }], ['Krông Pắk Hạ', {}], ['hồ chứa, suối đạ hàm', {}], ['IB2600810001', {}], [past.plans[0].planNo, {}], ['hồ chứa', { start: { province: '' } }]]) take((await run(words, more)).h);
  // Danh sách theo dõi đủ loại, kể cả 60 mục: một câu theo chủ đầu tư, hoặc từng mã, hoặc theo mã kế hoạch.
  const many = Array.from({ length: 60 }, (_, i) => ({ ids: [i % 2 ? `TB:IB26${String(i).padStart(8, '0')}` : `KH:PL26${String(i).padStart(8, '0')}:0`], notifyNo: i % 2 ? `IB26${String(i).padStart(8, '0')}` : '', planNo: `PL26${String(i).padStart(8, '0')}`, name: 'Thi công kè', stage: i % 2 ? 'OPEN' : 'SOON', owner: `vnz${String(i).padStart(9, '0')}` }));
  for (const list of [safeFollows(many), safeFollows(many.map((row) => ({ ...row, owner: '' })))]) for (const { query } of [...followTasks(list), ...followRest(list, []).tasks]) assert.equal(valid(query), true, JSON.stringify(query).slice(0, 300));
  assert.ok(seen.size >= 5, [...seen].join(' | ')); assert.equal(valid({ index: 'es-contractor-selection', filters: [] }), false, 'cổng thật, không phải hàm luôn gật');
});
