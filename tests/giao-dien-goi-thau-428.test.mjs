/* ============================================================================
 *  4.28.0 — GIAO DIỆN TÌM THẲNG GÓI THẦU: hai khung Chưa mở – Đã mở, thẻ gói, gợi ý khi gõ, tệp Excel, lối vào từ các trang khác
 *
 *  Phần dựng HTML là hàm thuần (lib/packages-view.js, lib/word-suggest.js) nên kiểm từng mẩu ở đây; bấm thật trong trình duyệt ở tools/test/tim-goi-y.mjs
 *  (Chrome) và tools/test/safari-app.mjs (nhân Safari).
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import { createExportRuntime } from '../GiaoSuCuiBap/lib/runtime-export.js';
import { buildXlsx } from '../GiaoSuCuiBap/lib/xlsx.js';
import * as d from '../GiaoSuCuiBap/lib/discover.js';
import * as p from '../GiaoSuCuiBap/lib/packages.js';
import * as v from '../GiaoSuCuiBap/lib/packages-view.js';
import { pagedList } from '../GiaoSuCuiBap/lib/paged-list.js';
import { wordListHtml } from '../GiaoSuCuiBap/lib/word-suggest.js';
import { sendText } from '../GiaoSuCuiBap/lib/send-text.js';

const read = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const NOW = Date.parse('2026-12-25T03:00:00Z'), at = (days) => new Date(NOW + days * 86_400_000).toISOString();
const pack = (more = {}) => ({ id: 'TB:IB2600000001', key: 'IB2600000001::00', name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa hồ chứa nước Tân Hòa', projectId: 'da-1', siblings: 2, investor: 'Ban Quản lý dự án thủy lợi An Bình', owner: 'vnz990000001', location: 'Xã Đức Trọng - Tỉnh Lâm Đồng', local: 'Xã Đức Trọng', planNo: 'PL2600000001', planVersion: '00', planSource: 'id-1',
  decisionDate: at(-40), tender: {}, notifyNo: 'IB2600000001', url: 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection?id=1', stage: 'OPEN', side: 'chua', sure: true, priceHow: '', opened: false, price: 38.4e9, winner: '', winnerCodes: [], winningPrice: null, cut: null, bidders: 0, closeDate: at(6), publicDate: at(-10), awardDate: null, date: at(6), years: [2026], aside: false, work: true,
  unknownPlace: false, guessPlace: false, fromStore: false, relevance: { tier: 5, share: 1, phrase: 'hồ chứa' }, ...more });

test('hai khung Chưa mở, Đã mở: vừa đếm vừa lọc, tình trạng không có gói nào thì không bấm được', () => {
  const html = v.sidePanels({ chua: 6, da: 5, stages: { SOON: 3, OPEN: 3, WAIT: 0, DONE: 5, VOID: 0 } }, { side: 'da', stage: 'DONE' });
  assert.match(html, /data-side="chua" data-stage="" aria-pressed="false"><b>6<\/b><span>Chưa mở thầu<small>còn kịp dự/); assert.match(html, /data-side="da" data-stage="DONE" data-tone="done" aria-pressed="true"><b>5<\/b> Đã có kết quả/);
  assert.match(html, /data-stage="WAIT" data-tone="wait" aria-pressed="false" disabled><b>0<\/b> Chờ kết quả/); assert.doesNotMatch(html, /Huỷ thầu/, 'không có gói huỷ thì khỏi hiện ô đó'); assert.match(v.sidePanels({ chua: 0, da: 1, stages: { VOID: 1 } }), /Huỷ thầu/);
  assert.match(v.sidePanels({ chua: 0, da: 0, stages: {} }), /data-side="chua" data-stage="" aria-pressed="false" disabled/);
});

test('thẻ gói: tên người dùng nhớ được đứng đầu, một dòng tình trạng, đúng nút cho từng lúc', () => {
  const html = v.packageCard(pack(), { words: ['hồ chứa'], kept: true, now: NOW, criteria: { province: 'Tỉnh Lâm Đồng', category: 'XL' }, fresh: new Set(['TB:IB2600000001']), followed: new Set() });
  assert.match(html, /<h3>Sửa chữa <mark>hồ chứa<\/mark> nước Tân Hòa<\/h3><p class="pk-second">Gói thầu số 04: Thi công xây dựng<\/p>/, 'tên gói chung chung thì tên dự án lên đầu');
  assert.match(html, /Còn 6 ngày/); assert.match(html, /Nộp trước <b>\d\d:\d\d ngày 31\/12\/2026<\/b>/); assert.match(html, /<b><span title="38\.400\.000\.000[^"]*">38,4 tỷ<\/span><\/b>/); assert.match(html, /<span class="pill pk-new">Mới<\/span>/);
  for (const act of ['follow', 'similar', 'project', 'share']) assert.match(html, new RegExp(`data-act="${act}"`)); assert.match(html, /href="brief\.html\?key=IB2600000001%3A%3A00">Hồ sơ/); assert.match(html, /target="_blank" rel="noopener">Mở e-GP/);
  const soon = v.packageCard(pack({ id: 'KH:PL2600000001:0', key: '', tender: null, notifyNo: '', url: '', stage: 'SOON', sure: false, priceHow: 'max', siblings: 0 }), { kept: true, now: NOW, followed: new Set(['KH:PL2600000001:0']) });
  assert.match(soon, /Gói lớn nhất trong kế hoạch/); assert.match(soon, /e-GP ghi kế hoạch còn gói chưa mời, chưa nói rõ gói nào/); assert.match(soon, />Mở kế hoạch</); assert.match(soon, /aria-pressed="true">.*Đang theo dõi/); assert.doesNotMatch(soon, /Hồ sơ<|data-act="project"/);
  const done = v.packageCard(pack({ stage: 'DONE', side: 'da', winner: 'Công ty TNHH Xây lắp An Bình', winningPrice: 36.86e9, cut: 4, bidders: 3, awardDate: at(-3), closeDate: at(-30), unknownPlace: true, location: '' }), { now: NOW });
  assert.match(done, /<b>Công ty TNHH Xây lắp An Bình<\/b> trúng thầu ngày 22\/12\/2026, 3 nhà thầu dự/); assert.match(done, /Giá trúng thầu.*36,86 tỷ.*giảm 4% so với/); assert.match(done, /Chưa rõ tỉnh/); assert.doesNotMatch(done, /Hồ sơ<|Còn \d/);
});

test('thẻ gói không tin chữ nào từ e-GP, và nói rõ vì sao gói này có mặt', () => {
  const bad = '<img src=x onerror=alert(1)>', html = v.packageCard(pack({ name: bad, project: bad, investor: bad, location: bad, winner: bad, stage: 'DONE', notifyNo: bad, planNo: bad, url: 'javascript:alert(1)', id: '"><script>' }), { words: [bad], now: NOW });
  assert.doesNotMatch(html, /<img|<script|javascript:/); assert.doesNotMatch(v.optionsOf([{ value: bad, count: 1 }], 'Mọi nơi'), /<img/); assert.doesNotMatch(v.activeChips([{ key: 'owner', label: bad }]), /<img/); assert.doesNotMatch(v.insightHtml({ done: 5, priced: 5, median: 2, low: 1, high: 3, most: 4, winners: [{ name: bad, count: 2 }] }), /<img/); assert.doesNotMatch(wordListHtml([{ kind: 'name', text: bad, sub: bad }], { typed: bad }), /<img/);
  assert.equal(v.whyText({ tier: 1, share: 0.5, phrase: 'suối đạ hàm', missing: ['suối'] }), 'Gần đúng, thiếu chữ “suối”'); assert.match(v.whyText({ tier: 2, share: 1, phrase: 'kè suối Đa Hàm', accents: 'Đạ Hàm', local: true }, ['xã Đạ Tẻh']), /^Khác dấu: e-GP ghi “Đạ Hàm”, đúng xã Đạ Tẻh$/);
});

test('mặt bằng giá: dưới ba gói thì không hiện, dưới năm gói thì không gọi là "thường"; tiêu đề nhóm và nút bỏ lọc', () => {
  const base = { done: 7, priced: 7, median: 4.1, low: 2.4, high: 6.2, most: 7.5, winners: [{ name: 'Công ty B', count: 3 }] };
  assert.equal(v.insightHtml({ ...base, priced: 2 }), ''); assert.match(v.insightHtml({ ...base, priced: 4, median: null, low: null, high: null }), /Mới có 4 gói đủ giá để so, giảm nhiều nhất 7,5%\. Từ năm gói trở lên/);
  assert.match(v.insightHtml(base), /thấp hơn giá gói khoảng <b>4,1%<\/b>\. Một nửa số gói giảm từ 2,4% đến 6,2%/); assert.match(v.insightHtml(base), /data-winner="Công ty B">Công ty B <b>3 gói<\/b>/);
  assert.match(v.groupHead('da', 21, 8), /Đã mở thầu <span>21 gói<\/span><\/h3><button[^>]*data-side="da" data-stage="">Xem cả 21 gói/); assert.match(v.groupHead('da', 5, 5, 'DONE'), /Đã có kết quả <span>5 gói.*Xem cả hai nhóm/); assert.doesNotMatch(v.groupHead('chua', 3, 3), /<button/);
  assert.equal(v.activeChips([]), ''); assert.doesNotMatch(v.activeChips([{ key: 'year', label: 'Năm 2025' }]), /Bỏ hết/); assert.match(v.activeChips([{ key: 'year', label: 'Năm 2025' }, { key: 'price', label: 'Giá đến 20 tỷ' }]), /data-drop="\*">Bỏ hết/);
});

test('gợi ý khi đang gõ: tên máy đã gặp, đọc lại chữ khi quên bộ gõ; không hỏi e-GP', async () => {
  const data = createGoiY(), h = await background({ search: (query) => data.search(query), initial: { tenders: [{ key: 'IB2600000009::00', notifyNo: 'IB2600000009', bidName: 'Gói thầu số 02: Thi công xây dựng', projectName: 'Kè chống sạt lở sông Đồng Nai đoạn qua thị trấn Đạm Ri', investorName: 'Ban Quản lý dự án thủy lợi An Bình' }], planNames: { PL2500000001: 'Nâng cấp hồ chứa nước Đạ Nar' } } });
  const ask = async (text) => (await h.send('DISCOVER_SUGGEST', { text })).items;
  assert.deepEqual(await ask('hồ đạ n'), [{ kind: 'name', text: 'Nâng cấp hồ chứa nước Đạ Nar', sub: '' }]); assert.deepEqual(await ask('song dong nai'), [{ kind: 'name', text: 'Kè chống sạt lở sông Đồng Nai đoạn qua thị trấn Đạm Ri', sub: 'Ban Quản lý dự án thủy lợi An Bình' }], 'gõ không dấu cũng ra; tên gói chung chung thì không gợi ý');
  assert.deepEqual((await ask('hoof chuwas')).map((item) => [item.kind, item.text]), [['fix', 'hồ chứa'], ['name', 'Nâng cấp hồ chứa nước Đạ Nar']]); assert.deepEqual(await ask('k'), []); assert.deepEqual(await ask('IB2600000009'), []); assert.equal(h.calls.dispatched.length, 0);
  const html = wordListHtml([{ kind: 'recent', text: 'hồ chứa', sub: 'Lâm Đồng · 13 gói' }, { kind: 'name', text: 'Kè suối A', sub: '' }], { active: 1, typed: 'kè', head: 'Vừa tìm, chạm để tìm lại' });
  assert.match(html, /class="sg-head">Vừa tìm/); assert.match(html, /is-active" role="option"[^>]*aria-selected="true"/); assert.match(html, /<mark>Kè<\/mark> suối A/); assert.match(read('theme.css'), /\.sg-opt\.ws-opt\{flex-direction:row;/, 'biểu tượng nằm cạnh tên, không chiếm một dòng riêng'); assert.match(read('theme.css'), /\.ws-pop\{margin-top:10px;overflow:hidden;/, 'nằm trong dòng chảy của trang, không đè lên ô Tỉnh và nút tìm'); assert.doesNotMatch(read('lib/word-suggest.js'), /addEventListener\('blur'/, 'đang chạm ô khác mà danh sách thu lại là trang nhảy, chạm trượt');
});

test('gửi cho người khác: iPad mở bảng chia sẻ, máy tính chép sẵn, đóng bảng chia sẻ thì thôi', async () => {
  const sent = [], ok = { share: async ({ text }) => { sent.push(text); }, clipboard: { writeText: async (text) => { sent.push(`chép ${text}`); } } }, doc = {};
  assert.equal(await sendText('a', { nav: ok, doc, touch: true }), 'shared'); assert.equal(await sendText('b', { nav: ok, doc, touch: false }), 'copied'); assert.deepEqual(sent, ['a', 'chép b']);
  assert.equal(await sendText('c', { nav: { ...ok, share: async () => { throw Object.assign(Error('x'), { name: 'AbortError' }); } }, doc, touch: true }), 'cancel'); assert.equal(sent.length, 2, 'người dùng đóng bảng chia sẻ thì không lẳng lặng chép thay');
  assert.equal(await sendText('d', { nav: { ...ok, share: async () => { throw Error('không cho'); } }, doc, touch: true }), 'copied');
  const box = { style: {}, setAttribute() {}, focus() {}, select() {}, setSelectionRange() {}, remove() { box.gone = true; } }; assert.equal(await sendText('e', { nav: {}, doc: { createElement: () => box, body: { append() {} }, execCommand: () => true }, touch: false }), 'copied'); assert.equal(box.gone, true);
});

test('trang tìm: đủ khung, khung ẩn là ẩn hẳn, một lượt tìm hai cách xem', () => {
  const html = read('discover.html'), js = read('discover.js'), ids = [...js.matchAll(/\$\('([a-z-]+)'\)/g)].map((match) => match[1]);
  for (const id of new Set(ids)) assert.ok(html.includes(`id="${id}"`), `thiếu ô #${id}`);
  assert.match(html, /<button[^>]*data-mode="goi"[^>]*>[\s\S]*?<button[^>]*data-mode="duan"/); assert.match(html, /<option value="">Mọi tình trạng<\/option><option value="chua">Chưa mở thầu<\/option><option value="da">Đã mở thầu/);
  for (const name of ['.pk-sides', '.pk-chips', '.dc-mode']) assert.ok(html.includes(name), name); // Khối nào tự đặt display thì phải nói rõ "hidden là ẩn", nếu không thì khung trống vẫn chiếm chỗ.
  const off = html.match(/((?:[^\s{}]+\[hidden\],?)+)\{display:none\}/g).join(' '); for (const name of ['.dc-back', '.dc-mode', '.pk-sides', '.pk-aside', '.pk-filters>div', '.dc-steps', '.dc-picks']) assert.ok(off.includes(`${name}[hidden]`), name);
  assert.match(js, /payload\.results = \(\(exact \? '' : readAsk\(payload\.words\)\.view\?\.side\) \|\| payload\.open\) !== 'chua';/, 'chỉ cần gói chưa mở thì khỏi hỏi các gói đã có kết quả; chữ gõ trong ô thắng ô Tình trạng');
  assert.deepEqual(['hồ chứa đã có kết quả', 'hồ chứa đang mời thầu', 'hồ chứa', 'hồ chứa sắp mời thầu', 'kè đã đấu thầu'].map((words) => d.readAsk(words).view.side || ''), ['da', 'chua', '', 'chua', 'da']); assert.match(js, /mode: modeKept\(\) \}\);\s+const reply/, 'trang khác trao sang thì không ghi đè cách xem người dùng đã chọn');
  assert.match(js, /const MODE_NAME = \{ goi: 'goi-thau', nha: 'nha-thau', duan: 'du-an' \};/); assert.match(js, /VIEW\.mode = Object\.keys\(MODE_NAME\)\.find\(\(mode\) => MODE_NAME\[mode\] === params\.get\('xem'\)\) \|\| VIEW\.mode;/); assert.match(js, /send\('EXPORT_DISCOVER_XLSX', \{ \.\.\.VIEW \}\)/);
});

test('đổi qua lại hai cách xem rồi lọc không ra gói nào: câu "không có gói nào" vẫn hiện, không để khung trống', () => {
  const host = { tagName: 'DIV', innerHTML: '', dataset: {}, children: [] }, nav = { className: '', innerHTML: '', addEventListener() {} }, list = pagedList({ host, nav, size: 2, row: (item) => `<p>${item}</p>`, empty: () => '<div>Không có gói nào</div>' });
  list.set([], 1); assert.match(host.innerHTML, /Không có gói nào/); list.clear(); assert.equal(host.innerHTML, ''); list.set([], 2); assert.match(host.innerHTML, /Không có gói nào/, 'cất đi rồi đặt lại rỗng vẫn phải nói');
  list.set(['a', 'b', 'c'], 3); assert.match(nav.innerHTML, /Trang 1\/2/); list.clear(); assert.deepEqual([host.innerHTML, nav.innerHTML, 'empty' in host.dataset], ['', '', false]);
  assert.doesNotMatch(read('discover.js'), /\$\('(?:list|packs)'\)\.innerHTML = ''/, 'chỉ mô-đun danh sách được xoá phần của nó');
});

test('lối vào: trang Hôm nay có gói đang theo dõi, trang Tìm gói trao từ khoá sang, cửa sổ nhỏ nói đúng việc', () => {
  const home = read('home.html'), js = read('home.js'), search = read('search.js');
  assert.match(home, /id="home-follow" class="card home-list home-follow" aria-labelledby="follow-title" hidden/, 'chưa theo dõi gì thì không chiếm chỗ'); assert.match(home, /href="discover\.html\?theo-doi"/); assert.match(home, /<\/span>Tìm gói thầu<\/button>/);
  assert.match(js, /renderFollows\(s\);/); assert.match(js, /\$\('home-follow'\)\.hidden = !list\.length;/); assert.match(read('discover.js'), /wantsFollow = params\.has\('theo-doi'\)/);
  assert.match(read('search.html'), /<a href="discover\.html" data-to-words>tìm theo từ gợi ý<\/a>/); assert.match(search, /writeLocal\('gscb_discover_handoff',\{criteria:\{words,province:provinces\[0\]\|\|'',category:\$\('category'\)\.value\},run:Boolean\(words\)&&provinces\.length<2,mode:'goi',at:Date\.now\(\)\}\);/);
  assert.match(read('popup.html'), /Nhớ vài chữ là ra gói thầu: sắp mời, đang mời, đã mở, đã có kết quả/);
});

/** Xuất Excel từ đúng trạng thái đang có. */
async function exported(state, view = {}) {
  const output = [], runtime = createExportRuntime({ getState: async () => state, downloadXlsx: async (filename, spec) => { output.push({ filename, spec }); }, stamp: () => '20261225', numOrNull: (value) => (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value)), chrome: { storage: { local: { get: async (keys) => Object.fromEntries(Object.keys(keys).map((key) => [key, state[key] ?? keys[key]])) } } } });
  await runtime.exportDiscoverXlsx(view); return output[0];
}
test('xuất Excel ở cách xem Gói thầu: mỗi gói một dòng, đúng thứ tự và bộ lọc trên màn hình, có trang mặt bằng giá', async () => {
  const data = createGoiY({ history: true }), h = await background({ search: (query) => data.search(query), initial: { wardCatalog: Object.fromEntries(['68', '703', '720', '721'].map((code) => [code, { fetchedAt: new Date().toISOString(), rows: [] }])) } });
  await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, results: true }); await h.settled();
  const { filename, spec } = await exported(h.state, { mode: 'goi', sort: 'relevance' }), [list, facts] = spec.sheets;
  assert.match(filename, /^GiaoSuCuiBap\/Tim-goi-thau-/); assert.equal(list.rows.length, 13); assert.deepEqual([...new Set(list.rows.map((row) => row.side))], ['Chưa mở thầu', 'Đã mở thầu']);
  assert.deepEqual([list.rows[0].stage, list.rows[0].project, list.rows[0].packagePrice, list.rows[0].planNo], ['Đang mời thầu', 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', 38.4e9, `${data.plans[0].planNo}-00`]);
  const won = list.rows.find((row) => /Tuyền Lâm/.test(row.packageName)); assert.deepEqual([won.stage, won.winner, won.cut], ['Đã có kết quả', 'Công ty TNHH Xây lắp An Bình', 4.1]); assert.equal(list.columns.find((column) => column.key === 'cut').type, 'percent');
  const value = (label) => facts.rows.find((row) => row.label.startsWith(label))?.value; assert.deepEqual([value('Gói chưa mở thầu'), value('Gói đã mở thầu'), value('Gói đã có kết quả, đủ giá')], [6, 7, 5]); assert.ok(value('Mức giảm giá ở giữa') > 0);
  assert.match(spec.exportInfo.scope, /^13 gói thầu tìm theo “hồ chứa”.* ở Tỉnh Lâm Đồng\.$/);
  const done = await exported(h.state, { mode: 'goi', side: 'da', stage: 'DONE', owner: 'Ban Quản lý dự án thủy lợi An Bình', sort: 'price' }); assert.ok(done.spec.sheets[0].rows.length > 0 && done.spec.sheets[0].rows.every((row) => row.stage === 'Đã có kết quả' && row.investorName === 'Ban Quản lý dự án thủy lợi An Bình')); assert.match(done.spec.exportInfo.scope, /chỉ nhóm Đã mở thầu, chỉ gói Đã có kết quả/);
  await assert.rejects(exported(h.state, { mode: 'goi', text: 'không có gói này' }), /Chưa có gói thầu nào/);
  // Tệp thật dựng được, và cách xem Dự án vẫn xuất như trước (kể cả khi đang mở riêng một dự án).
  assert.ok(buildXlsx(spec).length > 5000); const one = d.buildProjects(h.data, h.job.criteria)[0]; assert.equal((await exported(h.state, { mode: 'duan', project: one.id })).spec.sheets[1].rows.length, 1);
});
