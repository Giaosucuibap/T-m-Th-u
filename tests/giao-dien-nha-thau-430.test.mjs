/* ============================================================================
 *  4.30.0 — CÁCH XEM "NHÀ THẦU": phần dựng HTML và phần nối vào trang
 *
 *  Dữ liệu dựng tay. Khoá: tên lấy từ e-GP không chèn được mã; con số nào cũng có gói dẫn chứng; không có dữ liệu thì nói là không có, không in "NaN", "undefined";
 *  mọi ô, nút mà mã nhắc tới đều có thật trên trang; mở cách xem này không tự hỏi e-GP.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as f from '../GiaoSuCuiBap/lib/firms.js';
import * as v from '../GiaoSuCuiBap/lib/firms-view.js';
import { packageCard, insightHtml } from '../GiaoSuCuiBap/lib/packages-view.js';
import { firmsMessages } from '../GiaoSuCuiBap/lib/firms-cards.js';

const read = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const NOW = Date.parse('2026-12-26T03:00:00Z'), TY = 1e9, A = '5800000001', B = '5800000002', C = '5800000003', ME = '5800000009';
const ago = (months) => new Date(NOW - months * 30.44 * 86_400_000).toISOString(); let seq = 0;
const row = (name, value, months, more = {}) => ({ no: `IB26000${String(++seq).padStart(5, '0')}`, name, plan: '', project: '', investor: 'Ban Quản lý dự án thủy lợi An Bình', owner: 'vnz990000001', price: value === null ? null : value * TY * 1.03, value: value === null ? null : value * TY, cut: 3, at: months === null ? null : ago(months), codes: [A], joint: false, who: 'Công ty A', members: [], bidders: 3, form: 'DTRR', link: { id: 'x', inputResultId: 'kq' }, ...more });
const entry = (code, rows, more = {}) => ({ [code]: { code, name: '', at: new Date(NOW).toISOString(), since: 1, whole: true, short: false, rows, ...more } });
const pack = (award, more = {}) => ({ id: `TB:${award.no}`, stage: 'DONE', side: 'da', aside: false, relevance: { tier: 5 }, name: award.name, project: '', investor: award.investor, owner: award.owner, planNo: '', price: award.price, winningPrice: award.value, cut: award.cut, awardDate: award.at, winner: award.who, winnerCodes: award.codes, bidders: award.bidders, notifyNo: award.no, url: 'https://muasamcong.mof.gov.vn/x', tender: { form: award.form }, ...more });
const assess = (input) => f.assessFirms({ criteria: { phrases: ['hồ chứa', 'đập', 'khoan phụt'], province: 'Tỉnh Lâm Đồng', former: [] }, target: 15 * TY, now: NOW, places: { vnz990000001: ['Tỉnh Lâm Đồng'] }, ...input });
const joint = row('Xây lắp đầu mối hồ chứa Ka Nan', 60, 20, { codes: [B, A], members: ['Công ty A', 'Công ty B'], joint: true, who: 'Liên danh gói thầu số 2', bidders: 2 });
const mineRows = [row('Hồ chứa nước Lạc Sơn', 5, 8, { codes: [ME], who: 'Công ty TNHH Xây lắp An Bình' }), row('Sửa chữa đập Đạ Lô', 6, 30, { codes: [ME, A], members: ['Công ty TNHH Xây lắp An Bình', 'Công ty A'], joint: true })];
const full = assess({ own: ME, packs: [pack(joint)], book: { ...entry(A, [row('Sửa chữa hồ chứa nước Đạ Sọ', 9, 5), row('Nâng cấp đập Đạ Tro', 18, 20), row('Khoan phụt chống thấm hồ Đa Sa', 4, 40), joint, mineRows[1]]), ...entry(B, [joint]), ...entry(C, [row('Hồ chứa nước Đạ Khai', null, null, { codes: [C], who: 'Công ty C', bidders: 0, cut: null })]), ...entry(ME, mineRows) } });
const ctx = (all, more = {}) => ({ all, now: NOW, tops: Object.fromEntries(all.trades.map((phrase) => [phrase, Math.max(0, ...all.firms.map((firm) => firm.trades.find((one) => one.phrase === phrase)?.count || 0))])), ...more });
/* Đường dẫn e-GP ghi chữ "undefined" ở tham số thiếu là đúng quy ước của chính e-GP (lib/kqlcnt.js), nên chỉ soát phần ngoài đường dẫn. */
const clean = (html) => { const found = html.replace(/href="[^"]*"/g, '').match(/.{0,80}(?:undefined|NaN|\[object|\bnull\b).{0,40}/); assert.equal(found && found[0], null); return html; };
const text = (html) => html.replace(/<[^>]*>/g, ' ').replace(/&quot;/g, '"').replace(/\s+/g, ' ').replace(/ ([,.;:)])/g, '$1').trim();

test('thẻ nhà thầu: điểm, xếp loại, đủ hay chưa đủ, bốn con số, từng hạng mục, gói dẫn chứng mở đúng trang kết quả trên e-GP', () => {
  const [a] = full.firms, html = clean(v.firmCard(a, ctx(full))), shown = text(html); assert.equal(a.code, A);
  assert.match(html, /style="--diem:\d+" role="img" aria-label="Điểm năng lực \d+ trên 100, Mạnh"/); assert.match(shown, /Đủ về giá trị\. Đã trúng một mình gói 18 tỷ/); assert.match(shown, /Cùng hạng mục 5 gói 3 tự làm, 2 liên danh/); assert.match(shown, /Tự làm lớn nhất 18 tỷ/); assert.match(shown, /hồ chứa 3 đập 2 khoan phụt 1/);
  assert.equal((html.match(/<li><div class="grow"><a href="https:\/\/muasamcong\.mof\.gov\.vn\/[^"]*notifyNo=IB26/g) || []).length, 4, 'gói trong sổ dựng lại được đường dẫn'); assert.match(html, /href="https:\/\/muasamcong\.mof\.gov\.vn\/x"/); assert.match(shown, /Liên danh 2 bên/); assert.match(shown, /Từng liên danh với: Công ty B, Công ty TNHH Xây lắp An Bình\./); assert.match(html, /href="profile\.html\?mst=5800000001"/);
  // Năm tiêu chí, mỗi cái nói rõ lấy số ở đâu; tổng các mục khớp điểm lớn trên thẻ.
  assert.equal((html.match(/<ol class="fm-parts">[\s\S]*?<\/ol>/)[0].match(/<li/g) || []).length, 5); assert.equal(Math.round(a.parts.reduce((sum, part) => sum + part.points, 0)), a.raw); assert.equal(a.raw, a.score);
});
test('chưa chắc đủ hợp đồng tương tự thì điểm bị giữ lại, và thẻ nói rõ vì sao; bằng điểm thì người chắc đủ đứng trước', () => {
  const rows = Array.from({ length: 10 }, (_, i) => row(`Sửa chữa hồ chứa nước số ${i}`, 5, 13 + i)), many = assess({ packs: rows.map((one) => pack(one)) }), [firm] = many.firms;
  assert.deepEqual([firm.fit.state, firm.score, firm.grade.id], ['thieu', f.CAPS.thieu, 'vua']); assert.ok(firm.raw > firm.score); assert.match(text(v.partsHtml(firm)), new RegExp(`Cộng năm mục được ${firm.raw} điểm, nhưng chưa thấy hợp đồng tương tự đủ lớn nên giữ ở 59`));
  const young = assess({ packs: rows.map((one, i) => pack({ ...one, value: 9 * TY, at: ago(1 + i) })) }).firms[0]; assert.deepEqual([young.fit.state, young.score, young.grade.id], ['xem', f.CAPS.xem, 'kha']); assert.match(text(v.partsHtml(young)), /chưa chắc đủ hợp đồng tương tự nên giữ ở 74/);
  // Cùng những gói đó mà đủ lớn, đã qua một năm: không còn trần. Chưa ghi cỡ gói thì cũng không áp trần.
  assert.equal(assess({ packs: rows.map((one) => pack({ ...one, value: 9 * TY })) }).firms[0].grade.id, 'manh'); assert.equal(assess({ target: 0, packs: rows.map((one) => pack(one)) }).firms[0].grade.id, 'manh');
  const tie = f.sortFirms([{ code: '2', score: 63, raw: 70, count: 9, fit: { state: 'xem' } }, { code: '1', score: 63, raw: 63, count: 2, fit: { state: 'du' } }]); assert.deepEqual(tie.map((one) => one.code), ['1', '2']);
});
test('thiếu dữ liệu: không giá, không ngày, không số người dự thì nói là chưa rõ, không in chữ lạ; mục không chấm được ghi "không tính"', () => {
  const c = full.firms.find((firm) => firm.code === C), html = clean(v.firmCard(c, ctx(full))), shown = text(html); assert.match(shown, /Chưa rõ giá\. Có gói cùng hạng mục nhưng e-GP không ghi giá trúng/); assert.match(shown, /Giảm giá Chưa rõ/); assert.match(shown, /chưa rõ giá/); assert.match(shown, /Quy mô không tính/); assert.match(shown, /Thắng khi có cạnh tranh không tính/);
  for (const all of [full, assess({ target: 0, packs: [pack(joint)] }), assess({ packs: [] }), assess({ own: ME, packs: [] })]) { for (const firm of all.firms) clean(v.firmCard(firm, ctx(all))); for (const html1 of [v.needHtml(all), v.readHtml(all), v.ownHtml(all, { hasTax: true }), v.fitTiles(all), v.tradeChips(all), v.howHtml(all), v.firmsTitle(all), v.targetOptions([])]) clean(html1); }
  assert.equal(v.fitTiles(assess({ target: 0, packs: [pack(joint)] })), '', 'chưa ghi cỡ gói thì chưa biết ai đủ'); assert.match(v.needHtml(assess({ target: 0, packs: [pack(joint)] })), /^Ghi giá gói đang nhắm/);
});
test('tên từ e-GP không chèn được mã vào trang, vào tin nhắn', () => {
  const bad = '<img src=x onerror=alert(1)>"', evil = row(`Hồ chứa ${bad}`, 9, 5, { who: `Công ty ${bad}`, investor: `Ban ${bad}`, owner: '' }), all = assess({ packs: [pack(evil, { url: 'javascript:alert(1)' })] }), [firm] = all.firms;
  for (const html of [v.firmCard(firm, ctx(all)), v.compareHtml([firm, firm], all), v.trayHtml([firm]), v.targetOptions([{ id: '"><script>', name: bad, project: '', price: 9e9, stage: 'SOON' }]), v.ownHtml(all, { message: bad }), v.tradeChips({ ...all, trades: [bad, 'b'], firms: all.firms.map((one) => ({ ...one, trades: [] })) })]) { assert.doesNotMatch(html, /<img|<script|javascript:/); }
  assert.doesNotMatch(firmsMessages(all, all.firms).join(''), /<img|javascript:/);
});
test('khung trên đầu: nói đang đòi gì ở nhà thầu, đã đọc hồ sơ tới đâu, công ty mình đứng thứ mấy và ai từng đi cùng đang đủ', () => {
  assert.match(text(v.needHtml(full, { typed: true })), /^Nhà thầu cần một hợp đồng “hồ chứa” hoặc “đập” hoặc “khoan phụt” từ 7,5 tỷ, tính các gói trúng từ 01\/01\/2021\. Tỷ lệ 50% là mức hay gặp, số đúng nằm trong E-HSMT của từng gói\. Loại kết cấu, cấp công trình thì e-GP không ghi, phải đối chiếu trong hồ sơ\.$/); assert.match(text(v.needHtml(full)), /^Đang lấy cỡ gói hay gặp trong lượt tìm này, 15 tỷ/); assert.match(text(v.needHtml(full, { pack: { price: 15 * TY } })), /^Gói này giá 15 tỷ\./); assert.match(text(v.needHtml(full, { pack: { price: null } })), /^Gói này chưa rõ giá\. Đang lấy cỡ gói hay gặp/);
  assert.match(v.readHtml(full), /Đã đọc hồ sơ trúng thầu của cả 4 nhà thầu/); const quick = assess({ packs: [pack(joint), pack(row('Hồ chứa Đạ Bo', 8, 3))] }); assert.match(text(v.readHtml(quick)), /tạm tính trên 2 gói vừa tìm thấy.*Đọc đủ hồ sơ 2 nhà thầu$/); assert.doesNotMatch(v.readHtml(quick, { searching: true }), /data-read/, 'đang tìm thì chưa mời đọc');
  const busy = v.readHtml(quick, { busy: { step: 2, steps: 4, firms: 9 } }); assert.match(busy, /aria-valuenow="25"/); assert.match(busy, /data-read-stop/); assert.match(text(v.readHtml(quick, { report: { left: [A] } })), /Lượt đọc vừa rồi còn 1 nhà thầu chưa xong/); const lots = assess({ packs: Array.from({ length: 27 }, (_, i) => pack(row('Hồ chứa', 5, 3, { codes: [String(5700000000 + i)], who: `Công ty ${i}` }))) }); assert.match(text(v.readHtml(lots)), /Đọc đủ hồ sơ 20 nhà thầu$/, 'mỗi lần tối đa hai mươi');
  const own = text(v.ownHtml(full, { hasTax: true })); assert.match(own, /Công ty mình đứng thứ \d trong 4 nhà thầu/); assert.match(own, /Kém Công ty A nhiều nhất ở mục quy mô: gói tự làm lớn nhất của mình 5 tỷ, của họ 18 tỷ\./); assert.match(own, /Đơn vị từng liên danh với mình và đang đủ giá trị hợp đồng tương tự: Công ty A\./); assert.match(v.ownHtml(full, { hasTax: true }), new RegExp(`data-versus="${A}"`)); assert.match(v.ownHtml(full), /<form class="fm-own" data-own-form>/, 'chưa khai mã số thuế thì có ô để ghi ngay');
});
test('ô lọc đếm không kể công ty mình; tiêu đề trả lời thẳng có mấy người đủ', () => {
  const tiles = [...v.fitTiles(full, 'du').matchAll(/data-fit-state="(\w*)" data-tone="(\w+)" aria-pressed="(\w+)"( disabled)?><b>(\d+)<\/b>/g)].map((m) => [m[1], m[3], Boolean(m[4]), Number(m[5])]); assert.deepEqual(tiles, [['', 'false', false, 3], ['du', 'true', false, 1], ['xem', 'false', false, 1], ['thieu', 'false', true, 0], ['ro', 'false', false, 1]]);
  assert.equal(v.firmsTitle(full), '1 trong 3 nhà thầu khác đủ giá trị hợp đồng tương tự cho gói 15 tỷ'); assert.equal(v.firmsTitle(assess({ target: 200 * TY, packs: [pack(row('Hồ chứa Đạ Bo', 8, 3))] })), '1 nhà thầu, chưa ai chắc đủ giá trị hợp đồng tương tự cho gói 200 tỷ'); assert.equal(v.firmsTitle(assess({ packs: [] })), 'Chưa thấy nhà thầu nào đã trúng gói cùng hạng mục'); assert.match(v.firmsTitle(full, { searching: true }), /đang tìm tiếp$/);
  assert.match(text(v.tradeChips(full, { trade: 'đập' })), /Từng làm: hồ chứa 3 đập 1 khoan phụt 1/);
});
test('so sánh: hai tới bốn nhà thầu, ô hơn được tô; thanh nhắc mời so với công ty mình', () => {
  const [a, b] = full.firms.filter((firm) => !firm.own); assert.equal(v.compareHtml([a], full), ''); const html = clean(v.compareHtml([a, b, full.own], full)); assert.equal((html.match(/<th scope="col"/g) || []).length, 4); assert.match(html, /class="comparison fm-vs"/, 'bảng này không bị đổi thành thẻ trên điện thoại'); assert.match(html, /class="fm-best"/); assert.match(html, /data-own="true"/);
  assert.equal(v.trayHtml([]), ''); assert.match(v.trayHtml([a], { own: full.own }), /data-vs-own>So với công ty mình/); assert.doesNotMatch(v.trayHtml([a], { own: full.own }), /data-vs-open/); assert.match(v.trayHtml([a, b], { own: full.own }), /data-vs-open/); assert.doesNotMatch(v.trayHtml([a, full.own], { own: full.own }), /data-vs-own/); assert.equal(v.trayHtml([a, b], { open: true }), '');
  const picked = v.firmCard(a, ctx(full, { picked: new Set([a.code]), watched: new Set([a.code]) })); assert.match(picked, /data-firm-act="pick" aria-pressed="true"/); assert.match(picked, /data-firm-act="watch" aria-pressed="true"/); assert.match(v.firmCard(b, ctx(full, { picked: new Set(['1', '2', '3', '4']) })), /data-firm-act="pick" aria-pressed="false" disabled/); assert.doesNotMatch(v.firmCard(full.own, ctx(full)), /data-firm-act="watch"/, 'không theo dõi chính mình');
});
test('chấm cho đúng một gói: chỉ so trên hạng mục của gói đó; gói đang mời đứng đầu danh sách chọn', () => {
  const trades = full.every, open = { id: 'TB:1', name: 'Khoan phụt chống thấm thân tuyến kênh', project: '', price: 9 * TY, stage: 'OPEN', side: 'chua', closeDate: ago(-1), aside: false, relevance: { tier: 5 } }, soon = { ...open, id: 'KH:2', name: 'Sửa chữa hồ chứa Đạ Lô', stage: 'SOON', closeDate: null, price: 30 * TY };
  assert.deepEqual(f.packTrades(open, trades), ['khoan phụt']); const only = assess({ packs: [pack(joint)], book: full.firms.length ? entry(A, full.firms[0].same) : {}, only: ['khoan phụt'], target: open.price }); assert.deepEqual([only.trades, only.every, only.firms.map((firm) => [firm.code, firm.count, firm.fit.state])], [['khoan phụt'], trades, [[A, 1, 'thieu']]]);
  assert.deepEqual(assess({ packs: [pack(joint)], only: ['không có'] }).trades, trades, 'gói không khớp hạng mục nào thì so trên tất cả'); assert.deepEqual(f.targetsOf([soon, open, { ...open, id: 'x', price: null }, { ...open, id: 'y', side: 'da' }]).map((one) => one.id), ['TB:1', 'KH:2']); assert.match(v.targetOptions([open], 'TB:1'), /value="TB:1" selected>Khoan phụt chống thấm thân tuyến kênh \(9 tỷ, nộp trước \d\d\/\d\d\)/);
  assert.match(firmsMessages({ ...only, title: open.name }, only.firms)[0], /Chấm cho gói “Khoan phụt chống thấm thân tuyến kênh”, giá 9 tỷ: cần một hợp đồng cùng hạng mục từ 4,5 tỷ/);
});
test('thẻ gói thầu có đường sang năng lực: gói chưa có kết quả thì "Ai đủ sức", gói đã có kết quả thì "Năng lực đơn vị trúng"', () => {
  const base = { id: 'TB:1', name: 'Sửa chữa hồ chứa Đạ Lô', project: '', investor: '', location: '', notifyNo: 'IB2600000001', planNo: '', price: 9e9, winnerCodes: [], relevance: { tier: 5, phrase: 'hồ chứa' }, work: true, cut: null, siblings: 0 }, card = (more) => packageCard({ ...base, ...more }, { criteria: { phrases: ['hồ chứa'] } });
  for (const stage of ['SOON', 'OPEN', 'WAIT']) assert.match(card({ stage }), /data-act="able"/, stage); assert.match(card({ stage: 'DONE', winner: 'A', winnerCodes: [A] }), /data-act="firm"/); assert.doesNotMatch(card({ stage: 'DONE', winner: 'A', winnerCodes: [A] }), /data-act="able"/); assert.doesNotMatch(card({ stage: 'DONE', winner: 'A' }), /data-act="firm"/, 'không có mã số thuế thì không mời'); assert.doesNotMatch(card({ stage: 'OPEN', work: false }), /data-act="able"/, 'gói tư vấn thì không');
  assert.match(insightHtml({ done: 5, priced: 5, median: 3, low: 1, high: 4, most: 5, winners: [] }), /data-firms>Xem năng lực các nhà thầu/);
});
test('trang: đủ ba cách xem, mọi ô mà mã nhắc tới đều có thật; mở cách xem Nhà thầu không tự hỏi e-GP; Bộ săn có đường sang', () => {
  const page = read('discover.html'), panel = read('lib/firms-panel.js'), js = read('discover.js'), ids = new Set([...page.matchAll(/id="([\w-]+)"/g)].map((m) => m[1]));
  for (const [, id] of panel.matchAll(/\$\('([\w-]+)'\)/g)) assert.ok(ids.has(id) || id === 'fm-tax', `thiếu #${id}`); for (const [, id] of panel.matchAll(/put\('([\w-]+)'/g)) assert.ok(ids.has(id), `thiếu #${id}`); assert.deepEqual([...page.matchAll(/data-mode="(\w+)"/g)].map((m) => m[1]), ['goi', 'nha', 'duan']);
  assert.equal((panel.match(/'READ_FIRMS'/g) || []).length, 1, 'một chỗ duy nhất ra lệnh đọc hồ sơ'); assert.match(panel, /async function read\(codes\)[\s\S]{0,400}send\('READ_FIRMS'/); assert.doesNotMatch(panel.slice(panel.indexOf('function paint(state)'), panel.indexOf('function hide()')), /\bread\(/, 'vẽ màn hình thì không đọc'); assert.equal((js.match(/askEgp\(/g) || []).length, 2, 'vẫn chỉ hai chỗ hỏi e-GP: nút tìm và nút kiểm tra ngay');
  for (const [name] of page.matchAll(/(?<=<option value=")\d+(?=">\d+% giá gói)/g)) assert.ok(Number(name) >= 40 && Number(name) <= 80); assert.match(read('hunts.js'), /data-firms=/); assert.match(read('hunts.js'), /days: 1825/); assert.match(read('hunts.html'), /id="firms" type="checkbox" checked/); assert.match(read('profile.js'), /URLSearchParams\(location\.search\)\.get\('mst'\)/);
});
test('chỉ khẳng định điều máy biết: "đủ về giá trị", không phải "đủ hợp đồng tương tự"; loại và cấp công trình được nhắc ở khung chấm, mục cách chấm, tin nhắn', () => {
  assert.equal(f.FIT_LABEL.du, 'Đủ về giá trị'); const how = text(v.howHtml(full)), unknown = v.howHtml(full).split('Sáu điều e-GP không cho biết')[1]; assert.equal((unknown.match(/<li>/g) || []).length, 6, 'nói sáu điều thì phải kể đủ sáu');
  assert.match(how, /Loại kết cấu, cấp công trình của gói\. E-HSMT xét hợp đồng tương tự theo cả hai/); assert.match(how, /E-HSMT đếm năm theo ngày nghiệm thu, bảng này đếm theo ngày trúng/); assert.match(firmsMessages(full, full.firms).at(-1), /chưa xét loại và cấp công trình; dùng để xếp thứ tự, không phải xác suất trúng thầu/);
  for (const html of [...full.firms.map((firm) => v.firmCard(firm, ctx(full))), v.firmsTitle(full), v.fitTiles(full), v.ownHtml(full, { hasTax: true })]) assert.doesNotMatch(text(html), /(?:^|[^a-zà-ỹ])đủ hợp đồng tương tự(?! nên)/i, 'khẳng định đủ hợp đồng tương tự trong khi chưa biết cấp công trình');
});
test('mở hồ sơ rồi quay lại: cách xem nằm trên địa chỉ trang, bảng nhớ theo lượt tìm; liên kết từ nơi khác thì mở cả bảng, không dính bộ lọc cũ', () => {
  const js = read('discover.js'), panel = read('lib/firms-panel.js'), shell = fs.readFileSync(new URL('../safari/src/50-ui.js', import.meta.url), 'utf8'); assert.match(js, /VIEW\.mode === 'nha' \? '\?xem=nha-thau&tiep'/); assert.match(js, /if \(VIEW\.mode === 'nha' && params\.has\('tiep'\)\) FIRMS\.resume\(\);/);
  for (const name of ['hunts.js', 'shell.js', 'rivals.html']) { assert.match(read(name), /discover\.html\?xem=nha-thau['"]/, name); assert.doesNotMatch(read(name), /nha-thau&/, `${name}: mở mới thì thấy cả bảng`); }
  assert.match(panel, /if \(kept\.job !== job\.id\) return;/, 'lượt tìm khác thì không lấy lại cỡ gói cũ'); assert.match(shell, /function navigate\(target\) \{[\s\S]{0,900}settleSpot\(\);\s+\/\/ Cùng trang/, 'bản Safari ghi lại địa chỉ trang đã tự sửa trước khi sang trang khác'); assert.match(shell, /reload\(\) \{ settleSpot\(\); void render\(current\); \}/);
});
