/* ============================================================================
 *  4.26.0 — TRANG "TÌM THEO TỪ GỢI Ý": thẻ dự án, câu báo, lối vào từ các trang khác
 *
 *  Phần dựng HTML là hàm thuần (lib/discover-view.js) nên kiểm từng thẻ ở đây; bấm thật trong trình duyệt ở tools/test/tim-goi-y.mjs (Chrome)
 *  và tools/test/safari-app.mjs (nhân Safari).
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as d from '../GiaoSuCuiBap/lib/discover.js';
import * as v from '../GiaoSuCuiBap/lib/discover-view.js';
import { classifyQuery, wordLookupAction } from '../GiaoSuCuiBap/lib/quick-find-core.js';
import { PAGE_COMMANDS } from '../GiaoSuCuiBap/lib/handlers/navigation.js';

const read = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const NOW = Date.parse('2026-12-25T03:00:00Z'), at = (days) => new Date(NOW + days * 86400000).toISOString();
const plan = (planNo, packages, extra = {}) => ({ key: `${planNo}::00`, sourceId: 'id-1', planNo, version: '00', name: 'Kế hoạch lựa chọn nhà thầu', project: 'Sửa chữa hồ chứa nước A', topic: '', investor: 'Ban B', location: 'Tỉnh Lâm Đồng', decisionDate: at(-40), packages, packageCount: packages.length, onlyPrice: null,
  prices: { total: 40e9, max: 38.4e9, count: 2, values: [38.4e9, 1.6e9] }, unannounced: true, fields: ['XL'], how: 'words', ...extra });
const tender = (notifyNo, planNo, name, extra = {}) => ({ key: `${notifyNo}::00`, notifyNo, version: '00', planNo, name, project: '', price: 38.4e9, publicDate: at(-10), closeDate: at(6), investor: 'Ban B', location: 'Tỉnh Lâm Đồng', field: 'XL', step: 1, awarded: null, winner: '', winningPrice: null, awardDate: null,
  url: 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection?id=1', source: 'egp', how: 'linked', ...extra });
const group = (plans, tenders, query = {}) => d.buildProjects({ plans, tenders }, { phrases: ['hồ chứa'], category: 'XL', ...query }, NOW);
const card = (project, extra = {}) => v.projectCard(project, { words: ['hồ chứa'], kept: true, now: NOW, ...extra });
const text = (html) => html.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

test('thẻ dự án kể trọn mạch: tên dự án, bốn mốc, kế hoạch, gói đang mời với hạn và giá', () => {
  const [project] = group([plan('PL2600000001', ['Gói 04: Thi công xây dựng', 'Gói 05: Tư vấn giám sát'])], [tender('IB2600000001', 'PL2600000001', 'Gói 04: Thi công xây dựng')]);
  const html = card(project), words = text(html);
  assert.match(words, /Đang mời thầu Còn 6 ngày Có “hồ chứa” trong tên dự án/);
  assert.match(html, /<h3>Sửa chữa <mark>hồ chứa<\/mark> nước A<\/h3>/);
  assert.match(words, /Gói lớn nhất 38,4 tỷ cả kế hoạch 40 tỷ/);
  assert.match(words, /Kế hoạch 15\/11\/2026 Mời thầu 15\/12\/2026 Đóng thầu 31\/12\/2026 Kết quả/);
  assert.deepEqual([...html.matchAll(/data-state="([a-z]+)"/g)].map((m) => m[1]), ['done', 'done', 'now', 'todo']);
  assert.match(words, /Đang mời thầu, nộp trước 10:00 ngày 31\/12\/2026 IB2600000001-00/);
  assert.equal((words.match(/Còn 6 ngày/g) || []).length, 1, 'hạn của gói chính chỉ nhắc một lần');
  assert.match(html, /href="brief\.html\?key=IB2600000001%3A%3A00"/); assert.match(html, /href="plans\.html\?planNo=PL2600000001"/);
  assert.match(words, /1 gói tư vấn, bảo hiểm và gói phụ/);
  // Gói chưa vào kho thì chưa có hồ sơ để mở.
  assert.doesNotMatch(card(project, { kept: false }), /brief\.html/);
});

test('chữ lạ từ e-GP không thành mã HTML; liên kết ngoài e-GP không hiện', () => {
  const [project] = group([plan('PL2600000001', ['<img src=x onerror=alert(1)>'], { project: 'Hồ chứa "A" <script>alert(1)</script>', investor: '<b>x</b>' })], [tender('IB2600000001', 'PL2600000001', '<img src=x onerror=alert(1)>', { url: 'https://vi-du-xau.example/x' })]);
  const html = card(project);
  assert.doesNotMatch(html, /<script|<img|<b>x<\/b>/); assert.doesNotMatch(html, /vi-du-xau/);
});

test('giai đoạn tính theo gói đúng loại người dùng chọn, không theo gói tư vấn giám sát', () => {
  const plans = [plan('PL2600000001', ['Thi công', 'Tư vấn giám sát'], { unannounced: false })];
  const tenders = [tender('IB2600000001', 'PL2600000001', 'Thi công', { step: 4, closeDate: at(-60), awarded: true, winner: 'Công ty An Bình', winningPrice: 36.48e9, awardDate: at(-20) }), tender('IB2600000002', 'PL2600000001', 'Tư vấn giám sát', { field: 'TV', price: 1e9 })];
  const [forBuilder] = group(plans, tenders), [forConsultant] = group(plans, tenders, { category: 'TV' });
  assert.equal(forBuilder.stage, 'DONE'); assert.equal(forConsultant.stage, 'OPEN'); assert.equal(forConsultant.lead.notifyNo, 'IB2600000002');
  assert.match(text(card(forBuilder)), /Trúng thầu: Công ty An Bình, 36,48 tỷ \(giảm 5%\)/);
});

test('chưa thấy thông báo mời thầu thì nói đúng mức biết được, không kết luận "chưa mời"', () => {
  const say = (packages, unannounced, tenders = []) => text(card(group([plan('PL2600000001', packages, { unannounced })], tenders)[0]));
  assert.match(say(['Thi công'], true), /Thi công Chưa mời thầu/);
  assert.match(say(['Thi công', 'Xây lắp kênh'], true), /Chưa thấy mời thầu; e-GP ghi kế hoạch còn gói chưa mời/);
  assert.match(say(['Thi công'], false), /Chưa thấy thông báo; e-GP ghi kế hoạch đã mời thầu hết/);
  assert.match(say(['Thi công'], null), /Chưa thấy thông báo mời thầu/);
});

test('dự án có hàng chục kế hoạch cùng tên: thẻ chỉ hiện ba kế hoạch đáng xem nhất, bấm mới hiện hết', () => {
  const plans = Array.from({ length: 12 }, (_, i) => ({ ...plan(`PL26000001${String(i).padStart(2, '0')}`, ['Thi công']), decisionDate: new Date(NOW - i * 86_400_000).toISOString() }));
  const [project] = group(plans, [tender('IB2600000001', 'PL2600000109', 'Thi công')]), card = (all) => v.projectCard(project, { words: [], kept: false, now: NOW, all }), codes = (html) => [...html.matchAll(/<b class="code">(PL\d+)/g)].map((m) => m[1]);
  assert.equal(project.plans.length, 12);
  assert.deepEqual(codes(card(false)), ['PL2600000109', 'PL2600000100', 'PL2600000101'], 'kế hoạch có gói đang mời đứng trước dù duyệt sớm hơn');
  assert.match(card(false), /data-plans="[^"]+">Xem thêm 9 kế hoạch của dự án này</); assert.equal(codes(card(true)).length, 12); assert.doesNotMatch(card(true), /data-plans/);
});

test('năm ô giai đoạn: đếm đúng, ô trống thì khoá, giai đoạn hiếm chỉ hiện khi có', () => {
  const list = group([plan('PL2600000001', ['Thi công'])], [tender('IB2600000001', 'PL2600000001', 'Thi công')]), html = v.stageTiles(d.countProjects(list), 'OPEN');
  assert.deepEqual([...html.matchAll(/data-stage="([A-Z]*)"[^>]*aria-pressed="(true|false)"( disabled)?><b>(\d+)<\/b><span>([^<]+)/g)].map((m) => [m[1], m[2], Boolean(m[3]), m[4], m[5]]),
    [['', 'false', false, '1', 'Tất cả dự án'], ['OPEN', 'true', false, '1', 'Đang mời thầu'], ['SOON', 'false', false, '1', 'Còn gói chưa mời thầu'], ['WAIT', 'false', true, '0', 'Đã đóng thầu, chờ kết quả'], ['DONE', 'false', true, '0', 'Đã có kết quả']]);
});

test('câu báo: gần đúng, chưa đọc hết, chưa chắc, dừng giữa chừng đều nói thẳng', () => {
  const c = { phrases: ['kè suối Tà Lài'], relaxed: ['kè'] }, near = [{ relevance: { tier: 1 }, stage: 'SOON' }], say = (job, projects = near) => v.notesFor({ status: 'SUCCESS', criteria: c, steps: [], ...job }, projects).map((note) => `${note.tone}: ${text(note.html)}`);
  assert.deepEqual(say({}), ['info: Không có dự án nào đúng “kè suối Tà Lài”. Bên dưới là 1 dự án gần đúng, tìm theo “kè”.']);
  assert.match(say({ uncovered: [{ step: 'plans', phrase: 'kè', total: 712, read: 100, spread: ['kè suối'] }] })[1], /^warn: Từ “kè” không dấu trùng với quá nhiều chữ khác nên e-GP trả về 712 kế hoạch\..*vẫn có thể còn sót/);
  assert.match(say({ uncovered: [{ step: 'plans', phrase: 'thi công', total: 5000, read: 500, spread: [] }] })[1], /Mới đọc 500 trong 5\.000 kế hoạch có “thi công”, mới nhất trước\./);
  assert.match(say({ steps: [{ step: 'links', status: 'OK', verdict: 'broken' }] }).at(-1), /có thể là đã mời rồi mà phần mềm chưa nối được/);
  assert.equal(say({ steps: [{ step: 'links', status: 'OK', verdict: 'broken' }, { step: 'area', status: 'OK', verdict: '' }] }).length, 1, 'đã đối chiếu cả tỉnh thì thôi');
  // Tìm cả nước mà e-GP không nhận câu hỏi theo mã (báo lỗi, hoặc máy đã nhớ từ trước): không có câu nối gói nào trong bảng, vẫn phải nói.
  for (const flag of ['codesFailed', 'codesBroken']) assert.match(say({ [flag]: true }).at(-1), /có thể là đã mời rồi mà phần mềm chưa nối được/, flag);
  assert.match(say({ status: 'PARTIAL', problem: 'Mất mạng.' })[0], /^warn: Lượt tìm dừng giữa chừng\. Mất mạng\. Bên dưới là phần đã lấy được, chưa phải tất cả\.$/);
  assert.match(say({ steps: [{ step: 'tenders', status: 'PART' }] })[0], /e-GP trả lời thiếu/);
  assert.deepEqual(say({ status: 'ERROR', message: 'Trang e-GP không mở được.' }), ['error: Chưa tìm được. Trang e-GP không mở được.']);
});

test('ba chặng đang chạy và bảng câu hỏi: người dùng thấy phần mềm đang ở đâu, đã hỏi gì', () => {
  const steps = [{ step: 'plans', kind: 'quick', phrase: 'kè', status: 'OK', got: 100, kept: 1, total: 712, capped: true, verdict: '' }, { step: 'tenders', kind: 'quick', phrase: 'kè', status: 'RUN', got: 0, kept: 0, total: null, verdict: '' }, { step: 'plans', kind: 'sharp', phrase: 'kè', status: 'FAIL', got: 0, kept: 0, total: null, verdict: 'weak', why: 'e-GP trả mã 500.' }];
  assert.deepEqual(v.runStages({ status: 'RUNNING', steps: steps.slice(0, 2) }, { plans: [{ how: 'words' }], tenders: [] }).map((row) => row.state), ['done', 'now', 'todo']);
  assert.match(text(v.stepTable({ steps })), /Kế hoạch, dự án có từ này: “kè” 712 100 1 Xong .* · hỏi đúng dấu — 0 0 Lỗi · e-GP không phân biệt dấu ở câu này · e-GP trả mã 500\./);
  assert.equal(v.scopeText({ phrases: ['hồ chứa', 'kè'], province: 'Tỉnh Lâm Đồng', category: 'XL', days: 365 }), '“hồ chứa” hoặc “kè” · Tỉnh Lâm Đồng · Xây lắp · kế hoạch 1 năm gần đây');
  assert.equal(v.scopeText({ phrases: ['kè'], province: '', category: '', days: 0 }), '“kè” · cả nước · mọi thời gian');
});

test('mở trang thì không tự chạy: chỉ chạy khi người dùng vừa bấm tìm ở trang chủ hoặc Tìm nhanh', () => {
  const page = read('discover.js'), html = read('discover.html');
  assert.equal((page.match(/send\('DISCOVER_START'/g) || []).length, 1, 'một chỗ duy nhất gửi lệnh tìm');
  assert.match(page, /const handed = store\.get\(HANDOFF\); store\.drop\(HANDOFF\);/, 'tiêu chí trao tay dùng một lần');
  assert.match(page, /if \(!touched \|\| JOB\?\.status === 'RUNNING'\) return;/);
  assert.match(page, /if \(runs\) void start\(\{ stage: handed\?\.open \? 'OPEN' : '' \}\);/); assert.match(page, /if \(!quietly \|\| JOB\?\.status === 'RUNNING'\) regroup\(\);/, 'sắp chạy lượt mới thì không loé kết quả lượt cũ');
  assert.match(page, /const runs = Boolean\(handed\?\.run \|\| \(query && \(\$\('province'\)\.value\.trim\(\) \|\| isCode\(query\) \|\| readWords\(query, \{ places: true \}\)\.province\)\)\);/, 'chưa chọn tỉnh thì dừng cho người dùng chọn; riêng mã kế hoạch, mã thông báo và câu có sẵn tên tỉnh thì không cần');
  assert.match(read('brief.js'), /href="discover\.html\?q=\$\{plan\}&xem=du-an"/, 'từ hồ sơ một gói sang trọn kế hoạch của nó, mở ở cách xem Dự án');
  assert.match(page, /const asked = JOB\?\.id === reply\.id \? JOB\.criteria : null,/, 'chỉ viết lại ô nhập theo đúng lượt vừa chạy, không theo lượt cũ');
  assert.match(page, /focusTab: false/, 'không giật người dùng sang tab e-GP: kết quả hiện dần ngay tại đây');
  assert.match(page, /enterToSearch\(\$\('words'\), \(\) => start\(\), \{ main: true \}\);/);
  assert.doesNotMatch(html, /<form/, 'không có biểu mẫu: Enter ở ô tỉnh chỉ chọn gợi ý, không vô tình chạy');
  assert.doesNotMatch(html, /<datalist/); assert.match(html, /<input id="province" data-suggest="province"/);
  assert.match(read('lib/warm-egp.js'), /CRITERIA = '#words, /);
});

test('lối vào: trang chủ, Tìm nhanh, cửa sổ bật lên, trang bắt đầu', () => {
  const home = read('home.html'), js = read('home.js');
  assert.ok(home.indexOf('id="home-discover"') < home.indexOf('id="home-go"'), 'phím Enter bấm nút đầu tiên: Tìm gói thầu');
  assert.match(js, /const HANDOFF_WORDS = 'gscb_discover_handoff', SCOPE = 'gscb_discover_scope';/); assert.match(read('discover.js'), /const HANDOFF = 'gscb_discover_handoff';/); assert.match(read('discover.js'), /const SCOPE = 'gscb_discover_scope';/);
  // Có gõ từ thì nút "Gói đang mời" cũng sang trang tìm theo từ (lọc sẵn): trang Tìm gói đòi tên gói có đủ mọi chữ, "hồ chứa, kè" là ra 0 gói.
  assert.match(js, /const open = event\.submitter\?\.id === 'home-go';\s+if \(words\) \{ handWords\(\{ words, province, category, open \}\); return; \}\s+if \(open\) \{ handOff\(\{ province, category, keyword: '' \}\); return; \}/);
  assert.match(js, /run: true, mode: 'goi', \.\.\.\(open \? \{ open: true \} : \{\}\)/, 'nút Tìm gói thầu ở trang chủ luôn ra danh sách gói, dù lần trước đang xem theo dự án');
  assert.deepEqual(wordLookupAction(classifyQuery('hồ chứa')), { href: 'discover.html?q=h%E1%BB%93%20ch%E1%BB%A9a', label: 'Tìm gói thầu, dự án có “hồ chứa”', glyph: 'bulb' });
  assert.equal(wordLookupAction(classifyQuery('IB2600455130')), null); assert.equal(wordLookupAction(classifyQuery('')), null); assert.equal(wordLookupAction(classifyQuery('a')), null);
  assert.equal(PAGE_COMMANDS.OPEN_DISCOVER, 'discover.html'); assert.match(read('popup.js'), /\$\('discover'\)\.addEventListener\('click', \(\) => send\('OPEN_DISCOVER'\)\);/);
  assert.match(read('popup.html'), /id="discover"/); assert.match(read('onboarding.html'), /href="discover\.html"/);
});
