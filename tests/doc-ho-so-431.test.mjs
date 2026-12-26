/* 4.31.0 — đọc hồ sơ mời thầu thay người dùng "không cần phải mở vào trang đấu thầu của gói thầu đó" (26/12/2026). Phần nền: mở trang, học đường tắt, xếp hàng, nhường lượt tìm, đường dự
   phòng khi e-GP đổi giao diện; và phần chạy trong trang e-GP: phải đứng ngoài mọi trang nộp hồ sơ dự thầu. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { createHsmtReader, learnRoute, routeUrl, viewerLike, plainUrl, PROBLEM } from '../GiaoSuCuiBap/lib/hsmt-reader.js';
import { createNeedsRuntime, pickFacts, noticeNo, NEEDS_KEPT, GIVE_UP } from '../GiaoSuCuiBap/lib/runtime-needs.js';
import { needsBlock, needsChip, isUnread, needsBar, ownHtml, judged, groupOf, isOld } from '../GiaoSuCuiBap/lib/needs-view.js';
import { chapterPdf, needsFor, scannedPdf } from '../tools/test/mock-hsmt.mjs';

const EXT = new URL('../GiaoSuCuiBap/', import.meta.url), read = (name) => fs.readFileSync(new URL(name, EXT), 'utf8'), E = 'https://muasamcong.mof.gov.vn', wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const uuid = (n) => `9e63d32b-d016-4a3c-86ba-4827f4e7${String(n).padStart(4, '0')}`, no = (n) => `IB260063${String(8000 + n)}`;
const detail = (n) => `${E}/vi/web/guest/contractor-selection?render=detail-v2&type=es-notify-contractor&stepCode=notify-contractor-step-1-tbmt&id=${uuid(n)}&notifyId=${uuid(n)}&processApply=LDT&bidMode=1_MTHS&notifyNo=${no(n)}&planNo=PL2600222570&step=tbmt&bidForm=DTRR`;
const view = (n) => `${E}/egp/contractorfe/viewer?formCode=CHUONG3&id=${uuid(n)}`;
const PDF = chapterPdf(needsFor({ price: 38.4e9, topic: 'hồ chứa', year: 2026 })).toString('base64'), SCAN = scannedPdf().toString('base64');

/** e-GP tối giản: mỗi lần nền mở một địa chỉ thì "trang" tương ứng chào, gửi dữ liệu, đúng thứ tự hsmt-content.js làm. */
function stage({ link = view, doc = () => ({ kind: 'pdf', data: PDF }), chapter = () => true, facts = { 'Tên dự án': 'Sửa chữa hồ chứa', 'Thời gian thực hiện hợp đồng': '300 ngày' }, lose = 0, slowCreate = 0, limits = {}, ...deps } = {}) {
  const data = {}, log = [], open = new Map(), created = new Set(); let runtime = null, next = 100, chain = Promise.resolve();
  const store = { get: async (d) => ({ ...structuredClone(d), ...Object.fromEntries(Object.keys(d).filter((k) => k in data).map((k) => [k, structuredClone(data[k])])) }), set: async (patch) => { Object.assign(data, structuredClone(patch)); } };
  // `lose`: mấy lệnh mở trang đầu bị trình duyệt bỏ qua (tab đứng ở trang trắng). `slowCreate`: trang đã chào mà nền chưa kịp biết số tab.
  const go_ = (id, url) => { log.push(['mở', url]); if (lose > 0) { lose--; open.set(id, 'about:blank'); return; } open.set(id, url); setTimeout(() => void page(id, url), 1); };
  const tabs = { create: async ({ url } = {}) => { const id = ++next; open.set(id, 'about:blank'); if (url && url !== 'about:blank') go_(id, url); if (slowCreate) await wait(slowCreate); return { id }; }, remove: async (id) => { log.push(['đóng', id]); open.delete(id); }, get: async (id) => { if (!open.has(id)) throw new Error('No tab'); return { id, url: open.get(id), status: open.get(id) === 'about:blank' ? 'unloaded' : 'complete' }; }, update: async (id, { url }) => { go_(id, url); return { id }; }, onCreated: { addListener: (fn) => created.add(fn), removeListener: (fn) => created.delete(fn) } };
  const numberOf = (url) => Number((url.match(/4827f4e7(\d{4})/) || [])[1]);
  async function page(id, url) {
    const n = numberOf(url), say = (type, payload) => (open.get(id) === url ? runtime.fromPage(type, { url, ...payload }, { tab: { id } }) : null), hello = await say('HSMT_HELLO', { phase: 'mo-trang' }); if (!hello?.go) return;
    if (!hello.view) { await say('HSMT_FACTS', { facts }); if (hello.factsOnly) return; if (!chapter(n)) { await say('HSMT_STEP', { name: 'khong-thay-chuong-3', detail: 'Chương I' }); return; } await say('HSMT_LINK', { link: link(n) }); return; }
    const got = doc(n); if (got) await say('HSMT_DOC', { no: '', blocks: [], text: '', data: '', from: '/egp/in', ...got });
  }
  runtime = createNeedsRuntime({ store, withLock: (fn) => (chain = chain.then(fn, fn)), tabs, readSettings: async () => ({ capability: { taxCode: '9900000101', liquidAssets: 20e9 } }), readBook: async () => ({ 9900000101: { rows: [{ no: 'IB1', name: 'Sửa chữa hồ chứa Ka La', value: 25e9, at: '2024-01-01', joint: false, codes: ['9900000101'] }], at: '2026-12-01' } }), readContracts: async () => [], limits: { facts: 150, link: 250, doc: 250, more: 40, giveWay: 20, reopen: [60, 90], ...limits }, version: '4.31.0', ...deps });
  const item = (n, more = {}) => ({ no: no(n), version: '00', url: detail(n), ...more }), go = async (...ns) => { const reply = await runtime.enqueue({ items: ns.map((n) => (typeof n === 'number' ? item(n) : n)) }); await runtime.idle(); return reply; }, look = async (...ns) => runtime.view({ nos: ns.map(no) });
  return { runtime, data, log, tabs, open, created, item, go, look, opened: () => log.filter(([what]) => what === 'mở').map(([, url]) => plainUrl(url).split('?')[0].split('/').pop()) };
}

/* ------------------------------------------------------------------ đường tắt --- */
test('Đường tắt: học kiểu địa chỉ trang xem hồ sơ từ một gói rồi dựng cho gói khác; có mã lạ không biết lấy từ đâu thì không đoán', () => {
  const route = learnRoute(view(1), detail(1)); assert.equal(routeUrl(route, detail(2)), view(2)); const inPath = learnRoute(`${E}/egp/contractorfe/bid-invitations/view-webform/${uuid(1)}?page=c3`, detail(1)); assert.equal(routeUrl(inPath, detail(7)), `${E}/egp/contractorfe/bid-invitations/view-webform/${uuid(7)}?page=c3`);
  assert.equal(learnRoute(`${E}/egp/contractorfe/viewer?formCode=ALL&id=ffffffff-0000-4a3c-86ba-4827f4e79999`, detail(1)), null, 'mã trong đường dẫn không có ở trang chi tiết'); assert.equal(learnRoute(`${view(1)}&token=eyJhbGciOiJIUzI1NiJ9abcdef0123456789`, detail(1)), null, 'có mã phiên thì không giữ'); assert.equal(learnRoute(`${E}/egp/contractorfe/viewer?formCode=ALL`, detail(1)), null, 'không có mã gói nào'); assert.equal(learnRoute('https://evil.example/egp/viewer?id=1', detail(1)), null);
  assert.equal(routeUrl(route, `${E}/vi/web/guest/contractor-selection?notifyNo=${no(3)}`), '', 'gói thiếu mã thì không dựng'); assert.equal(routeUrl({ path: ['', 'login'], params: [] }, detail(1)), '', 'đường tắt hỏng không đưa đi trang khác'); assert.equal(plainUrl(view(1)), '/egp/contractorfe/viewer?formCode=CHUONG3&id=…', 'ghi chẩn đoán thì che mã');
});

/* ------------------------------------------------------------------ đọc một gói, nhiều gói --- */
test('Đọc gói đầu đi qua trang chi tiết, gói sau mở thẳng bằng đường tắt; dùng một tab nền, xong thì đóng; dữ liệu nằm lại trên máy', async () => {
  const s = stage(); assert.deepEqual(await s.go(1, 2, { ...s.item(3), known: true }), { ok: true, added: 3 }); const v = await s.look(1, 2, 3);
  assert.deepEqual(s.opened(), ['contractor-selection', 'viewer', 'contractor-selection', 'viewer', 'viewer'], 'gói 2 chỉ ghé trang chi tiết lấy tên dự án, gói 3 đã biết tên thì mở thẳng'); assert.deepEqual(v.job, { running: false, no: '', stage: '', done: 3, failed: 0, total: 3, note: '', waiting: [] }); assert.equal(s.open.size, 0, 'tab đọc phải được đóng'); assert.equal(s.created.size, 0, 'thôi nghe cửa sổ mới');
  const [one] = v.entries[no(1)].needs.similar; assert.equal(one.value, 19.2e9); assert.deepEqual(v.entries[no(2)].facts, { project: 'Sửa chữa hồ chứa', days: '300 ngày' }); assert.equal(v.proved, true); assert.equal(v.route, true); assert.deepEqual(Object.keys(s.data.hsmtNeeds).sort(), [no(1), no(2), no(3)]);
  assert.equal((await s.runtime.view({ nos: [], rev: v.rev })).unchanged, true); const mine = (await s.runtime.view({ own: true })).own; assert.deepEqual([mine.taxCode, mine.read, mine.rows.length, mine.cash], ['9900000101', true, 1, 20e9]);
});

test('Tin của trang gói trước tới muộn không được tính cho gói đang đọc; tab khác trên máy không chen vào được', async () => {
  const s = stage({ doc: (n) => (n === 1 ? { kind: 'pdf', data: PDF } : null) }); const running = s.runtime.enqueue({ items: [s.item(1), s.item(2)] }); await running; let tab = 0; for (let i = 0; i < 200 && !(await s.look(1)).entries[no(1)]; i++) { [tab] = s.open.keys(); await wait(2); }
  for (let i = 0; i < 100 && (await s.look(2)).job.no !== no(2); i++) await wait(2);
  assert.equal((await s.runtime.fromPage('HSMT_DOC', { url: view(1), kind: 'pdf', data: PDF, blocks: [], text: '', from: '' }, { tab: { id: tab } })).ignored, true); assert.equal((await s.runtime.fromPage('HSMT_LINK', { url: detail(2), link: view(2) }, { tab: { id: 999 } })).go, false); await s.runtime.idle(); const v = await s.look(2); assert.equal(v.entries[no(2)].needs, null, 'gói 2 không được nhận nhầm hồ sơ gói 1'); assert.equal(v.entries[no(2)].problem, 'khong-co-noi-dung');
});

test('Trình duyệt bỏ qua lệnh mở trang (máy đang bận, tab đứng ở trang trắng): tự mở lại, không chờ hết giờ; trang chào trước khi nền biết số tab thì vẫn được nhận', async () => {
  // Thấy thật ngày 26/12/2026 khi chạy thử có gây tải: 3 trong 10 lần đọc, tab mới đứng ở about:blank, bộ đọc chờ đủ 70 giây rồi báo trang không lên.
  const lost = stage({ lose: 1, limits: { link: 600 } }); await lost.go(1); const kept = (await lost.look(1)).entries[no(1)]; assert.equal(kept.needs?.similar[0].value, 19.2e9, kept.problem); assert.match((await lost.runtime.traceText()).text, /mo-lai-trang: unloaded about:blank/);
  assert.deepEqual(lost.opened(), ['contractor-selection', 'contractor-selection', 'viewer'], 'mở lại đúng một lần'); assert.equal(lost.open.size, 0);
  const twice = stage({ lose: 2, limits: { link: 600 } }); await twice.go(1); assert.equal((await twice.look(1)).entries[no(1)].needs?.similar[0].value, 19.2e9, 'bỏ qua hai lần liền vẫn đọc được'); const never = stage({ lose: 9, limits: { link: 300 } }); await never.go(1); assert.equal((await never.look(1)).entries[no(1)].problem, 'trang-khong-len'); assert.equal(never.opened().length, 3, 'mở lại hai lần là cùng');
  const late = stage({ slowCreate: 40 }); await late.go(1); assert.equal((await late.look(1)).entries[no(1)].needs?.similar[0].value, 19.2e9, 'trang chào trong lúc tab đang được tạo'); assert.ok(!/mo-lai-trang/.test((await late.runtime.traceText()).text), 'trang lên bình thường thì không mở lại');
  // Mạng chậm: trang đang tải (như tab ảo trên iPad, địa chỉ chưa đổi cho tới khi trang mới sẵn sàng) thì không được mở lại, kẻo tải lại từ đầu mãi.
  const slow = stage({ limits: { link: 900, reopen: [30, 60] } }), update = slow.tabs.update, get = slow.tabs.get; let loading = true; slow.tabs.create = async () => ({ id: 77 }); slow.tabs.get = async (id) => (id === 77 ? { id, url: 'about:blank', status: loading ? 'loading' : 'complete' } : get(id)); slow.tabs.update = async (id, props) => { loading = false; slow.open.set(id, 'about:blank'); return update(id, props); };
  const going = slow.runtime.enqueue({ items: [slow.item(1)] }); await wait(200); assert.ok(!/mo-lai-trang/.test((await slow.runtime.traceText()).text), 'đang tải mà đã mở lại'); slow.runtime.cancel(); await going; await slow.runtime.idle();
  assert.equal(stage().runtime.settled(), null, 'không tạo tab thì không bắt tin nào phải chờ');
});
test('Ba gói liền không vào được Chương III thì dừng cả hàng và nói ra; tệp ảnh quét là lỗi riêng của gói đó nên đọc tiếp gói sau', async () => {
  const s = stage({ chapter: () => false }); await s.go(1, 2, 3, 4, 5, 6); const v = await s.look(1, 2, 3, 4); assert.equal(v.job.failed, GIVE_UP); assert.match(v.job.note, /3 gói liền không vào được Chương III/); assert.equal(v.entries[no(4)], undefined); assert.equal(v.entries[no(1)].problem, 'khong-thay-chuong'); assert.equal(v.entries[no(1)].facts.project, 'Sửa chữa hồ chứa', 'tên dự án lấy được vẫn giữ');
  const scan = stage({ doc: (n) => ({ kind: 'pdf', data: n === 5 ? PDF : SCAN }) }), t = Date.now(); await scan.go(1, 2, 3, 4, 5); const w = await scan.look(1, 5); assert.equal(w.entries[no(1)].problem, 'anh-quet'); assert.equal(w.entries[no(5)].needs.similar.length, 1); assert.equal(w.job.failed, 4); assert.ok(Date.now() - t < 1500, 'tệp đã về mà không đọc được chữ thì không chờ hết giờ');
  for (const id of ['khong-thay-chuong', 'anh-quet', 'khong-co-noi-dung', 'mat-khau', 'phong-la', 'hong', 'khong-co-muc', 'trang-khong-len', 'khong-co-trang', 'tab-dong', 'loi']) assert.ok(PROBLEM[id], id);
});

test('Đường tắt hỏng (e-GP đổi địa chỉ) thì tự quay lại đi từ trang chi tiết và học đường mới', async () => {
  const moved = (n) => `${E}/egp/contractorfe/new-viewer?id=${uuid(n)}`, s = stage({ link: moved, doc: (n) => (s.log.at(-1)[1].includes('new-viewer') ? { kind: 'pdf', data: PDF } : null) }); s.data.hsmtMeta = { done: 5, route: learnRoute(view(9), detail(9)) };
  await s.go(1, 2); const v = await s.look(1, 2); assert.equal(v.job.done, 2); assert.deepEqual(s.opened(), ['contractor-selection', 'viewer', 'contractor-selection', 'new-viewer', 'contractor-selection', 'new-viewer']); assert.equal(routeUrl(s.data.hsmtMeta.route, detail(3)), moved(3));
});

test('Liên kết tải tệp, liên kết ra ngoài e-GP không bao giờ được mở; đang đọc mà người dùng đóng tab thì dừng gọn', async () => {
  const s = stage({ link: () => `${E}/egp/contractorfe/services/download?fileId=1` }); await s.go(1); assert.deepEqual(s.opened(), ['contractor-selection']); assert.equal((await s.look(1)).entries[no(1)].problem, 'khong-thay-chuong'); const out = stage({ link: () => 'https://example.com/egp/viewer?id=1' }); await out.go(1); assert.deepEqual(out.opened(), ['contractor-selection']);
  const shut = stage({ doc: () => null }); await shut.runtime.enqueue({ items: [shut.item(1)] }); for (let i = 0; i < 100 && !shut.open.size; i++) await wait(2); const [tab] = shut.open.keys(); shut.open.delete(tab); assert.equal(shut.runtime.lostTab(tab), true); assert.equal(shut.runtime.lostTab(555), false); await shut.runtime.idle(); assert.equal((await shut.look(1)).entries[no(1)].problem, 'tab-dong');
});

test('Dừng: bỏ một gói đang chờ, dừng gói đang đọc, dừng cả hàng; đang đọc thì không ghi là hỏng', async () => {
  const s = stage({ doc: () => null }); await s.runtime.enqueue({ items: [s.item(1), s.item(2), s.item(3)] }); await wait(5); assert.equal(s.runtime.cancel({ no: no(2) }).stopped, 1); assert.deepEqual((await s.look(1)).job.waiting, [no(3)]); assert.equal(s.runtime.cancel().stopped, 2); await s.runtime.idle(); const v = await s.look(1, 2, 3); assert.deepEqual(v.entries, {}); assert.equal(v.job.running, false); assert.equal(s.open.size, 0);
  assert.equal((await s.runtime.enqueue({ items: [s.item(1), s.item(1), { no: 'không phải mã', url: detail(4) }, { no: no(5), url: 'https://example.com/' }] })).added, 1); s.runtime.cancel(); await s.runtime.idle(); assert.equal((await s.look(5)).entries[no(5)].problem, 'khong-co-trang');
});

test('Người dùng bấm tìm giữa chừng: Safari nhường ngay rồi đọc lại đúng gói đó; Chrome đọc nốt gói đang dở', async () => {
  let shared = true, slow = true; const s = stage({ shared: () => shared, doc: () => (slow ? null : { kind: 'pdf', data: PDF }) }); await s.runtime.enqueue({ items: [s.item(1)] }); for (let i = 0; i < 100 && s.opened().at(-1) !== 'viewer'; i++) await wait(2); s.runtime.giveWay(); slow = false; await s.runtime.idle(); assert.equal((await s.look(1)).job.done, 1); assert.equal(s.opened().filter((one) => one === 'contractor-selection').length, 2);
  shared = false; const c = stage({ shared: () => shared }); await c.runtime.enqueue({ items: [c.item(1)] }); await wait(2); c.runtime.giveWay(); await c.runtime.idle(); assert.equal(c.opened().filter((one) => one === 'contractor-selection').length, 1);
});

/* ------------------------------------------------------------------ đường dự phòng --- */
test('Dán đường dẫn Chương III của đúng gói: mở thẳng trang đó, học luôn đường tắt cho gói khác; đường dẫn gói khác thì từ chối và nói rõ', async () => {
  const s = stage({ chapter: () => false }); assert.equal((await s.runtime.paste({ no: no(1), version: '00', url: detail(1), text: ` ${view(1)}\n` })).ok, true); await s.runtime.idle(); const v = await s.look(1); assert.equal(v.entries[no(1)].via, 'duong-dan'); assert.equal(v.route, true); await s.go(2); assert.equal((await s.look(2)).entries[no(2)].needs.similar[0].value, 19.2e9, 'gói khác nay tự đọc được dù nút trên trang chi tiết vẫn không thấy');
  assert.match((await s.runtime.paste({ no: no(1), url: detail(1), text: view(2) })).message, /không có mã của gói này/); assert.match((await s.runtime.paste({ no: no(1), url: detail(1), text: detail(2) })).message, new RegExp(`của gói ${no(2)}`)); assert.match((await s.runtime.paste({ no: no(1), url: detail(1), text: 'https://example.com/a' })).message, /không phải của muasamcong/); assert.match((await s.runtime.paste({ no: no(1), url: detail(1), text: `${E}/vi/web/guest/home` })).message, /không phải trang Chương III/);
});

test('Dán chữ, nạp tệp PDF: bóc ngay trên máy, không mở trang nào; dán nhầm thì nói cách làm lại', async () => {
  const s = stage(), text = 'Kinh nghiệm thực hiện hợp đồng xây lắp tương tự Từ ngày 01 tháng 01 năm 2022 đến thời điểm đóng thầu, nhà thầu đã hoàn thành tối thiểu 01 công trình có: loại kết cấu: công trình thủy lợi, cấp: III trở lên có giá trị là (V): 9.500.000.000 VND với tư cách là nhà thầu chính.';
  const pasted = await s.runtime.paste({ no: no(1), version: '00', text }); assert.equal(pasted.entry.needs.similar[0].value, 9.5e9); assert.equal(pasted.entry.via, 'dan'); assert.match((await s.runtime.paste({ no: no(1), text: 'chào anh' })).message, /không thấy mục hợp đồng tương tự/); assert.equal((await s.runtime.paste({ no: no(1), text: '  ' })).ok, false);
  const filed = await s.runtime.file({ no: no(2), version: '00', data: PDF }); assert.equal(filed.entry.needs.similar[0].value, 19.2e9); assert.equal((await s.runtime.file({ no: no(2), data: SCAN })).message, PROBLEM['anh-quet']); assert.equal((await s.runtime.file({ no: no(2), data: '!!' })).ok, false); assert.equal((await s.look(2)).entries[no(2)].needs.similar.length, 1, 'nạp hỏng không xoá bản đã có'); assert.deepEqual(s.log, []);
});

test('Trên máy tính, người dùng tự mở Chương III: nhớ hộ theo trang chi tiết đã mở ra nó, học đường tắt, không bấm gì', async () => {
  const s = stage(); s.open.set(7, detail(1)); const reply = await s.runtime.fromPage('HSMT_DOC', { url: view(1), no: '', kind: 'pdf', data: PDF, blocks: [], text: '', from: 'x' }, { tab: { id: 8, openerTabId: 7 } }); assert.equal(reply.kept, no(1)); const v = await s.look(1); assert.equal(v.entries[no(1)].via, 'tu-mo'); assert.equal(v.route, true); assert.deepEqual(s.log, []);
  assert.equal((await s.runtime.fromPage('HSMT_DOC', { url: view(2), no: '', kind: 'pdf', data: PDF, blocks: [], text: '', from: 'x' }, { tab: { id: 9 } })).ignored, true, 'không biết của gói nào thì bỏ'); assert.equal((await s.runtime.fromPage('HSMT_HELLO', { url: detail(3), phase: 'mo-trang' }, { tab: { id: 9 } })).go, false, 'trang người dùng tự mở thì không bấm hộ');
});

test('Đọc lại hỏng không xoá yêu cầu đã đọc; hồ sơ sửa đổi thì bản cũ không bị coi là bản mới; sổ giữ số gói có hạn', async () => {
  let fail = false; const s = stage({ chapter: () => !fail, doc: () => (fail ? null : { kind: 'pdf', data: PDF }) }); await s.go(1); fail = true; s.data.hsmtMeta = {}; await s.go(1); const kept = (await s.look(1)).entries[no(1)]; assert.equal(kept.needs.similar[0].value, 19.2e9); assert.equal(kept.problem, 'khong-thay-chuong'); assert.ok(kept.triedAt); assert.equal(isOld(kept, '01'), true); assert.equal(isOld(kept, '00'), false); assert.equal(isOld({ version: '' }, '01'), false);
  await s.go({ ...s.item(1), version: '01' }); assert.equal((await s.look(1)).entries[no(1)].needs, null, 'bản sửa đổi chưa đọc được thì không hiện số của bản cũ như thể là mới');
  const many = stage(); many.data.hsmtNeeds = Object.fromEntries(Array.from({ length: NEEDS_KEPT }, (_, i) => [`IB27${String(i).padStart(8, '0')}`, { no: 'x', at: '2026-01-01T00:00:00Z', needs: null }])); await many.go(1); assert.equal(Object.keys(many.data.hsmtNeeds).length, NEEDS_KEPT); assert.ok(many.data.hsmtNeeds[no(1)]);
});

test('Kèm yêu cầu vào danh sách gửi đi; xoá dữ liệu thì sạch; bảng chẩn đoán không có mã phiên, không có dữ liệu công ty', async () => {
  const s = stage(); await s.go(1); const [one, two] = await s.runtime.mark([{ notifyNo: no(1), price: 38.4e9 }, { notifyNo: no(2), price: 1 }]); assert.match(one.asks.similar, /^1 công trình thủy lợi, cấp III trở lên, từ 19,2 tỷ/); assert.equal(one.asks.title, 'Công ty mình đủ về giá trị và loại công trình'); assert.equal(two.asks, undefined);
  const { text } = await s.runtime.traceText(); assert.match(text, /bản 4\.31\.0/); assert.match(text, /co-dia-chi: \/egp\/contractorfe\/viewer\?formCode=CHUONG3&id=…/); assert.ok(!text.includes('9900000101') && !text.includes(uuid(1))); await s.runtime.clear(); assert.deepEqual([s.data.hsmtNeeds, s.data.hsmtMeta, s.data.hsmtTrace], [{}, {}, []]); assert.equal((await s.look(1)).proved, false);
  assert.deepEqual(pickFacts({ 'Tên dự án': 'A', 'Loại công trình': 'Thủy lợi', 'Số tiền đảm bảo dự thầu': '300.000.000 VND', 'Lĩnh vực': 'Xây lắp' }), { project: 'A', kind: 'Thủy lợi', bond: '300.000.000 VND' }); assert.equal(pickFacts({}), null); assert.equal(noticeNo(' ib2600638454-00 '), 'IB2600638454');
});

/* ------------------------------------------------------------------ phần chạy trong trang e-GP --- */
/** Cửa sổ giả đủ cho hsmt-hook.js. */
function hookIn(url, name = '') {
  const at = new URL(url), posts = [], listeners = {}, win = { name, addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); }, postMessage: (message) => { posts.push(message); }, open: () => 'mở thật', fetch: async () => ({}), location: at }; class XHR { send() { return 'gửi thật'; } } class Anchor { click() { return 'bấm thật'; } }
  const realUrl = class extends URL { static createObjectURL() { return 'blob:that'; } }, sandbox = { window: win, location: at, document: { addEventListener() {}, removeEventListener() {} }, URL: realUrl, XMLHttpRequest: XHR, HTMLAnchorElement: Anchor, Blob, TextDecoder, setTimeout, clearTimeout, Date, console, atob, Uint8Array, ArrayBuffer }; const before = { open: win.open, fetch: win.fetch, send: XHR.prototype.send, click: Anchor.prototype.click, blob: realUrl.createObjectURL };
  vm.runInNewContext(read('hsmt-hook.js'), sandbox); return { win, posts, listeners, same: { open: win.open === before.open, fetch: win.fetch === before.fetch, send: XHR.prototype.send === before.send, click: Anchor.prototype.click === before.click, blob: realUrl.createObjectURL === before.blob } };
}
test('Trang lập, nộp hồ sơ dự thầu và trang đăng nhập của e-GP: phần mềm không cài gì vào', () => {
  const nothing = { open: true, fetch: true, send: true, click: true, blob: true }; for (const path of ['/egp/contractorfe/bid-submission/create?id=1', '/egp/contractorfe/', '/egp/contractorfe/login?redirect=a', '/egp/contractorfe/bidder/profile']) { const got = hookIn(`${E}${path}`); assert.deepEqual(got.same, nothing, path); assert.equal(got.posts.length, 0, path); }
  const seen = hookIn(view(1)); assert.deepEqual([seen.same.fetch, seen.same.send, seen.same.blob, seen.same.open], [false, false, false, true], 'trang xem hồ sơ: chỉ chép tệp trang vừa tải'); const chosen = hookIn(`${E}/egp/contractorfe/bat-ky`, 'gscb-hsmt'); assert.equal(chosen.same.fetch, false, 'tab do phần mềm mở');
  const page = hookIn(detail(1)); assert.deepEqual(page.same, nothing, 'trang chi tiết: để nguyên cho tới khi được bảo'); page.listeners.message[0]({ source: page.win, data: { source: 'GSCB_HSMT_CONTENT', type: 'WATCH' } }); assert.deepEqual([page.same.open, page.win.fetch === undefined], [true, false]); assert.notEqual(String(page.win.fetch), 'async () => ({})', 'được bảo thì chép cả ở trang chi tiết');
});
test('Trang chi tiết: chỉ trong vài giây được bảo mới giữ địa chỉ trang định mở, xong trả lại nguyên trạng', async () => {
  const page = hookIn(detail(1)), arm = (ms) => page.listeners.message[0]({ source: page.win, data: { source: 'GSCB_HSMT_CONTENT', type: 'ARM', payload: { ms } } }); assert.equal(page.win.open('/x'), 'mở thật'); arm(200); page.win.open(view(1), '_blank'); const late = page.win.open('', '_blank'); late.location.href = view(2); late.location = view(3);
  assert.deepEqual(page.posts.filter((one) => one.type === 'LINK').map((one) => one.payload.url), [view(1), view(2), view(3)]); await wait(260); assert.equal(page.win.open('/x'), 'mở thật'); page.listeners.message[0]({ source: {}, data: { source: 'GSCB_HSMT_CONTENT', type: 'ARM', payload: { ms: 200 } } }); assert.equal(page.win.open('/x'), 'mở thật', 'khung khác không ra lệnh được');
});
test('Ba nơi cùng một điều kiện nhận trang xem hồ sơ; không tệp nào tự gọi máy chủ, đọc cookie hay nút nộp hồ sơ', () => {
  const rule = "/^\\/egp\\/.*view/i.test(location.pathname) || (/^\\/egp\\//.test(location.pathname) && /[?&]formCode=/i.test(location.search))"; for (const file of ['hsmt-hook.js', 'hsmt-content.js']) assert.ok(read(file).includes(rule), file); for (const [url, want] of [[view(1), true], [`${E}/egp/contractorfe/bid-invitations/view-detail/1?type=TBMT`, true], [`${E}/egp/contractorfe/x?formCode=ALL`, true], [`${E}/egp/contractorfe/bid-submission`, false], [`${E}/vi/web/guest/home?formCode=1`, false], ['https://evil.example/egp/viewer', false]]) assert.equal(viewerLike(url), want, url);
  for (const file of ['hsmt-hook.js', 'hsmt-content.js']) { const code = read(file).replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, ''); assert.ok(!/document\.cookie|localStorage|sessionStorage|\.setRequestHeader|new XMLHttpRequest|innerHTML/.test(code), file); assert.ok(!/(?<!\.|real)fetch\(/.test(code.replace('window.fetch = async function (...args)', '')), `${file} tự gọi mạng`); }
  const m = JSON.parse(read('manifest.json')), mine = m.content_scripts.filter((one) => one.js.some((file) => file.startsWith('hsmt-'))); assert.deepEqual(mine.map((one) => [one.js, one.world, one.run_at]), [[['hsmt-hook.js'], 'MAIN', 'document_start'], [['hsmt-content.js'], 'ISOLATED', 'document_start']]); assert.ok(mine.every((one) => one.matches.every((match) => /\/(?:egp\/\*|web\/guest\/contractor-selection\*)$/.test(match))));
});

/* ------------------------------------------------------------------ khung trên thẻ gói --- */
test('Khung trên thẻ: đủ mọi trạng thái, số tiền đứng riêng, có câu trích, thoát mọi ký tự lạ lấy từ e-GP', async () => {
  const s = stage(); await s.go(1); const { entries, own } = await s.runtime.view({ nos: [no(1)], own: true }), entry = entries[no(1)], pack = { no: no(1), version: '00', price: 38.4e9, url: detail(1), project: false }, text = (html) => html.replace(/<svg[\s\S]*?<\/svg>/g, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  const full = needsBlock(pack, { entry, own }); assert.match(full, /data-state="read" data-tone="good"/); assert.match(text(full), /Công ty mình đủ về giá trị và loại công trình/); assert.match(full, /<b class="nd-sum">từ 19,2 tỷ<\/b><span>1 công trình thủy lợi, cấp III trở lên, làm xong từ 01\/01\/2021<\/span>/); assert.match(text(full), /Dự án Sửa chữa hồ chứa/); assert.match(full, /<blockquote>Từ ngày 01 tháng 01 năm 2021/); assert.ok(!needsBlock({ ...pack, project: true }, { entry, own }).includes('Dự án</small>'), 'thẻ đã có tên dự án thì không lặp');
  assert.match(needsBlock(pack), /data-state="none"[\s\S]*data-nd="read"[^>]*>Đọc Chương III/); assert.match(needsBlock(pack, { job: { running: true, no: no(1), stage: 'tim' } }), /<li data-state="done">Mở gói thầu trên e-GP<\/li><li data-state="now">Tìm Chương III/); assert.match(text(needsBlock(pack, { job: { running: true, no: 'x', waiting: ['a', no(1)] } })), /Chờ tới lượt, còn 2 gói trước/); assert.match(text(needsBlock(pack, { entry: { needs: null, problem: 'anh-quet', facts: null } })), /ảnh chụp, máy không đọc được chữ/); assert.match(needsBlock({ ...pack, version: '01' }, { entry, own }), /đã sửa đổi \(bản 01\), đang hiện bản 00/);
  const evil = structuredClone(entry); evil.needs.similar[0].structure = evil.needs.similar[0].quote = '<img src=x onerror=alert(1)>'; evil.facts = { project: '"><script>x</script>', bond: '<b>' }; evil.needs.staff = [{ count: 1, text: '<i>', more: ['<u>'] }]; const html = needsBlock(pack, { entry: evil, own, manual: { draft: '</textarea><script>', error: '<b>' } }); assert.ok(!/<img|<script|<u>|<i>&|onerror=alert\(1\)>/.test(html.replace(/&lt;/g, '')), html.slice(0, 300)); assert.ok(html.includes('&lt;img src=x'));
  const mark = (html_) => html_.match(/data-v="(\w+)"/)[1]; assert.equal(mark(full), mark(needsBlock(pack, { entry, own }))); assert.notEqual(mark(full), mark(needsBlock(pack, { entry, own, open: true }))); assert.equal(judged(entry, { price: 1, own }).verdict.id, 'du'); assert.deepEqual([groupOf('lien-danh'), groupOf('la-hoac')], ['lien-danh', 'chua']);
});
test('Trang Tìm gói thầu: gói chưa đọc chỉ có một nút nhỏ, không thêm hàng vào thẻ thu gọn; đang đọc, đang chờ, đã đọc, đọc hỏng, đang mở ô dán thì là khung đầy đủ', () => {
  const pack = { no: 'IB2600810005', version: '00' }, chip = needsChip({ no: 'IB"><b>' }); assert.match(needsChip(pack), /^<span class="nd-slim" data-needs="IB2600810005" data-state="none"><button type="button" data-nd="read"[^>]*>.*Chương III<\/button><\/span>$/); assert.ok(!chip.includes('<b>'), chip);
  assert.equal(isUnread(pack), true); assert.equal(isUnread(pack, { entry: {} }), true); for (const state of [{ job: { running: true, no: pack.no } }, { job: { running: true, no: 'x', waiting: [pack.no] } }, { entry: { needs: {} } }, { entry: { problem: 'anh-quet' } }, { manual: { draft: '' } }]) assert.equal(isUnread(pack, state), false, JSON.stringify(state));
  // Bộ điều khiển: trang có thẻ thu gọn (`slim`) thì gói chưa đọc không có khung, chỉ có nút; trang khác vẫn là khung như cũ.
  const panel = read('lib/needs-panel.js'); assert.match(panel, /function block\(pack\) \{ return !shown\(pack\) \|\| unread\(pack\) \? '' : needsBlock/); assert.match(panel, /function chip\(pack\) \{ return shown\(pack\) && unread\(pack\) \? needsChip\(pack\) : ''; \}/); assert.match(panel, /if \(slim && el\.classList\.contains\('nd-slim'\) !== !html\) \{ moved = true; continue; \}/);
  assert.match(read('search.js'), /needsPanel\(\{send,slim:true,/); assert.match(read('search.js'), /<div class="reason-chips">\$\{NEEDS\.chip\(needOf\(t\)\)\}\$\{chips\}<\/div>/); assert.ok(!/slim:\s*true/.test(read('discover.js') + read('brief.js')), 'hai trang kia thẻ không thu gọn, giữ khung đầy đủ');
});
test('Thanh trên đầu danh sách: đếm đúng, đọc theo lượt mười gói, đang đọc thì có tiến trình; phần công ty mình thiếu gì hỏi đúng cái đó', () => {
  const base = { total: 12, read: 0, left: 12, job: {}, counts: {}, filter: '', proved: false, auto: false, batch: 10 }; assert.match(needsBar(base), /Đọc 10 gói đầu/); assert.ok(!needsBar(base).includes('data-nd-auto'), 'chưa đọc được gói nào thì chưa mời tự đọc'); assert.match(needsBar({ ...base, left: 7 }), /Đọc cả 7 gói/); assert.match(needsBar({ ...base, read: 11, left: 1, proved: true, counts: { du: 2, 'lien-danh': 9 } }), /Đọc nốt 1 gói[\s\S]*<b>2<\/b> Đủ hợp đồng tương tự[\s\S]*<b>9<\/b> Phải liên danh[\s\S]*data-nd-auto/); assert.equal(needsBar({ ...base, total: 0 }), '');
  const busy = needsBar({ ...base, current: 'Hồ <b>Ka La', job: { running: true, done: 2, failed: 1, total: 9 } }); assert.match(busy, /aria-valuenow="3"/); assert.match(busy, /Đang đọc gói 4 trong 9: Hồ &lt;b&gt;Ka La/); assert.match(needsBar({ ...base, job: { note: '3 gói liền…' } }), /data-nd="trace"/);
  assert.match(ownHtml({ own: {} }), /id="nd-tax"/); assert.match(ownHtml({ own: { taxCode: '9900000101', rows: [] } }), /data-nd="own"/); const done = ownHtml({ own: { taxCode: '9900000101', read: true, rows: [1, 2], contracts: [1], cash: 1 } }); assert.match(done, /2 gói đã trúng trên e-GP, 1 hợp đồng tự khai\./); assert.ok(!done.includes('chưa khai')); assert.match(ownHtml({ own: {}, ownError: 'Mã số thuế phải có 10 chữ số.' }), /role="alert"/);
});
