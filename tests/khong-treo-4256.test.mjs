/* ============================================================================
 *  4.25.6 — VÀO TRANG LÀ TREO MÁY, "TỰ CHẠY NGẦM KHI CHƯA CHỌN GÌ"
 *
 *  Lời báo của người dùng (23/12/2026): "khi mình bấm vô 1 lựa chọn kế hoạch lựa chọn nhà thầu thì hay bị
 *  treo lắm vì nó tự chạy ngầm khi chưa chọn tỉnh cũng như ban quản lý dự án và các thông tin khác".
 *
 *  Chạy thử tái hiện được năm chỗ, mỗi chỗ một nhóm bài dưới đây:
 *    1. vừa mở trang đã dựng lại TOÀN BỘ kết quả lượt trước (2.000 kế hoạch: đứng 220 giây trên nhân Safari);
 *    2. vừa mở trang đã mở trang e-GP ở nền; bản Safari còn tải trang e-GP ngay lúc khởi động, và máy có lưu bộ lọc
 *       e-GP thì mở phần mềm là tự quét (hai ô quét tự động bật sẵn, viết cho Chrome trên máy tính);
 *    3. sau một lượt tra kế hoạch thì lần lượt mở tới 200 trang chi tiết (tests/doc-gia-theo-yeu-cau-4256);
 *    4. chọn gợi ý tỉnh bằng phím Enter là khởi động luôn một lượt tra cả tỉnh;
 *    5. bấm "Tra cứu" ngay sau khi chọn tỉnh thì cú bấm mất vì dòng chữ phía trên nút đổi số dòng.
 *  Phần đo bằng trình duyệt thật: tools/test/khong-treo.mjs (Chromium) và tools/test/safari-app.mjs (WebKit).
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { pagedList, pageOf, patchItems, searchable } from '../GiaoSuCuiBap/lib/paged-list.js';
import { sortOrder } from '../GiaoSuCuiBap/lib/table-sort.js';
import { warmWhenChosen } from '../GiaoSuCuiBap/lib/warm-egp.js';
import { enterToSearch } from '../GiaoSuCuiBap/lib/enter-search.js';
import { sameThread, stillViewing, waitForQuiet, autoScanOn } from '../GiaoSuCuiBap/lib/pace.js';
import { createLiveCanaryRuntime, CANARY_ALARM } from '../GiaoSuCuiBap/lib/live-canary.js';
import { createRivalRuntime } from '../GiaoSuCuiBap/lib/runtime-rivals.js';
import { buildSafeBackupState, buildSafeBackupStateInSteps } from '../GiaoSuCuiBap/lib/backup.js';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import { createQueryRuntime } from '../GiaoSuCuiBap/lib/runtime-query.js';
import { createWardPicker } from '../GiaoSuCuiBap/ward-picker.js';

const root = new URL('../', import.meta.url);
const read = (path) => fs.readFileSync(new URL(path, root), 'utf8').replace(/\r\n/g, '\n');
const tick = () => new Promise((resolve) => setImmediate(resolve));

/* ------------------------------------------------ 1. danh sách dài: chỉ dựng phần đang xem */

/** Chỗ chứa danh sách: đếm số lần dựng lại cả khối và số mục bị thay lẻ. */
function box() {
  let html = '';
  const at = { tagName: 'DIV', dataset: {}, children: [], rebuilt: 0, patched: [], scrolled: [],
    get innerHTML() { return html; },
    set innerHTML(value) {
      html = value; at.rebuilt++;
      at.children = [...value.matchAll(/<article>[\s\S]*?<\/article>/g)].map(([text], index) => ({ text, set outerHTML(next) { this.text = next; at.patched.push(index); } }));
    },
    scrollIntoView(options) { at.scrolled.push(options); } };
  return at;
}
function bar() {
  const handlers = [];
  return { className: '', innerHTML: '', contains: () => false, querySelector: () => null, addEventListener: (type, fn) => { if (type === 'click') handlers.push(fn); },
    press(step) { const button = { disabled: new RegExp(`data-go="${step}" disabled`).test(this.innerHTML), dataset: { go: String(step) } }; for (const fn of handlers) fn({ target: { closest: () => button } }); } };
}
const card = (item) => `<article>${item.name}</article>`;
const names = (n, make = (i) => `Kế hoạch ${i + 1}`) => Array.from({ length: n }, (_, i) => ({ name: make(i) }));

test('2.000 kế hoạch: mở trang chỉ dựng 20 mục đầu, phần còn lại nằm trong bộ nhớ và sang trang mới dựng', () => {
  const host = box(), nav = bar(); let built = 0; const shown = [];
  const list = pagedList({ host, nav, size: 20, noun: 'kế hoạch', row: (item) => { built++; return card(item); }, onShow: (items, info) => shown.push(info) });
  list.set(names(2000), 'luot-1');
  assert.equal(built, 20, 'chỉ dựng đúng một trang');
  assert.equal(host.children.length, 20);
  assert.deepEqual(shown[0], { page: 1, pages: 100, from: 0, to: 20, total: 2000, all: 2000 });
  assert.match(nav.innerHTML, /Trang 1\/100 · 1–20 trong 2\.000 kế hoạch/);
  nav.press(1);
  assert.equal(built, 40); assert.equal(list.page, 2); assert.equal(host.children[0].text, '<article>Kế hoạch 21</article>');
  assert.deepEqual(host.scrolled, [{ block: 'start', behavior: 'instant' }], 'sang trang thì nhảy thẳng về đầu danh sách, không cuộn mượt qua phần đã bỏ');
  list.go(999); assert.equal(list.page, 100, 'quá trang cuối thì ở trang cuối');
  nav.press(1); assert.equal(list.page, 100, 'nút Tiếp đã khoá ở trang cuối');
  assert.equal(list.visible.length, 20); assert.equal(list.visible.at(-1).name, 'Kế hoạch 2000');
});

test('đang tra cứu dữ liệu đổi mỗi giây: chỉ thay đúng mục đổi, giữ trang đang xem; lượt tra khác thì về trang 1', () => {
  const host = box(), list = pagedList({ host, nav: bar(), size: 20, noun: 'gói', row: card });
  const first = names(100); list.set(first, 'luot-1'); list.go(3, { scroll: false });
  const rebuilt = host.rebuilt;
  list.set(first.map((item) => ({ ...item })), 'luot-1');
  assert.equal(host.rebuilt, rebuilt, 'dữ liệu y nguyên thì không đụng tới màn hình'); assert.deepEqual(host.patched, []);
  const next = first.map((item, i) => (i === 45 ? { name: 'Đã đọc giá' } : item)); list.set(next, 'luot-1');
  assert.equal(host.rebuilt, rebuilt); assert.deepEqual(host.patched, [5], 'chỉ thay mục thứ 6 của trang 3'); assert.equal(list.page, 3);
  list.set(names(50), 'luot-2'); assert.equal(list.page, 1, 'lượt tra khác thì về đầu');
  list.set(names(7), 'luot-2'); assert.equal(list.visible.length, 7);
  assert.equal(pageOf(0, 5, 20).pages, 1); assert.deepEqual(pageOf(41, 9, 20), { page: 3, pages: 3, from: 40, to: 41 }); assert.equal(pageOf(41, 'x', 20).page, 1);
});

test('lọc nhanh tìm trên CẢ danh sách (không chỉ phần đang dựng), không cần gõ dấu; không có thì nói rõ', () => {
  const host = box(), nav = bar(), list = pagedList({ host, nav, size: 20, noun: 'kế hoạch', row: card, empty: () => 'TRỐNG' });
  list.set(names(500, (i) => (i === 477 ? 'Kè chống sạt lở sông <b>Đồng Nai</b> &amp; kênh' : `Kế hoạch ${i + 1}`)), 'a');
  list.filter('song dong nai');
  assert.equal(host.children.length, 1); assert.match(host.children[0].text, /Đồng Nai/); assert.match(nav.className, /hidden/);
  list.set(names(500, (i) => (i === 3 ? 'Sông Đồng Nai đoạn 2' : `Mục ${i}`)), 'a'); assert.equal(host.children.length, 1, 'đang lọc mà dữ liệu cập nhật: vẫn giữ chữ lọc');
  list.filter('khong co chu nay'); assert.match(host.innerHTML, /Không có kế hoạch nào khớp “khong co chu nay”/);
  list.set(names(500), 'b'); assert.equal(host.children.length, 20, 'lượt tra mới thì bỏ chữ lọc cũ');
  list.set([], 'c'); assert.equal(host.innerHTML, 'TRỐNG');
  assert.equal(searchable('<p title="x">Đập &quot;Đá Bàn&quot;</p>').trim(), 'dap "da ban"');
});

test('danh sách rỗng gọi lại nhiều lần không dựng lại; đổi quá nửa số mục thì dựng một lượt', () => {
  const host = box();
  assert.equal(patchItems(host, null, [], 'trống'), 0); const once = host.rebuilt;
  assert.equal(patchItems(host, [], [], 'trống'), 0); assert.equal(host.rebuilt, once);
  const a = names(6).map(card), b = names(6, (i) => `Khác ${i}`).map(card);
  patchItems(host, [], a); const built = host.rebuilt; patchItems(host, a, b);
  assert.equal(host.rebuilt, built + 1); assert.deepEqual(host.patched, []);
});

test('bấm tiêu đề cột vẫn sắp xếp CẢ danh sách: số tiền theo giá trị, ô trống luôn ở cuối', () => {
  const texts = ['2.500.000.000 ₫', '', '900.000.000 ₫', '—', '10.000.000.000 ₫'];
  const up = sortOrder(texts, 1).order, down = sortOrder(texts, -1).order;
  assert.deepEqual(up.slice(0, 3), [2, 0, 4]); assert.deepEqual(down.slice(0, 3), [4, 0, 2]);
  assert.deepEqual([...up.slice(3)].sort(), [1, 3]); assert.deepEqual([...down.slice(3)].sort(), [1, 3]);
  assert.equal(sortOrder(texts).direction, -1, 'chạm lần đầu vào cột số: lớn nhất lên trước');
});

test('không trang nào còn dựng cả danh sách kết quả: năm trang có kết quả cũ đều chia trang', () => {
  for (const [page, calls] of [['plans.js', 2], ['winners.js', 1], ['bidopen.js', 2], ['market.js', 3], ['investor.js', 2]]) {
    const source = read(`GiaoSuCuiBap/${page}`);
    assert.equal((source.match(/\bpaged(?:List|Table)\(/g) || []).length, calls, page);
  }
  // Kế hoạch: 20 mục mỗi trang trên máy tính, 10 khi dùng ngón tay; mức đọc giá tự động bằng đúng một trang.
  assert.match(read('GiaoSuCuiBap/plans.js'), /const PAGE_SIZE ?= ?pageSize\(20, ?10\)/);
  assert.match(read('GiaoSuCuiBap/plans.js'), /detailLimit: ?PAGE_SIZE/);
  assert.match(read('GiaoSuCuiBap/bidopen.js'), /const PAGE_SIZE ?= ?pageSize\(20, ?10\)/);
});

/* ------------------------------------------------ 2. chưa chọn gì thì không gọi e-GP */

function form() {
  const handlers = {};
  return { addEventListener: (type, fn) => { (handlers[type] ||= []).push(fn); }, listening: () => Object.keys(handlers).length,
    fire(type, event = {}) { for (const fn of handlers[type] || []) fn(event); } };
}
const field = (id, value) => ({ value, matches: (selector) => selector.split(',').some((part) => part.trim() === `#${id}`) });

test('mở trang, chạm vào ô, trang tự điền lại tiêu chí cũ: đều KHÔNG mở e-GP; tự tay chọn tỉnh thì mở đúng một lần', () => {
  const main = form(); let opened = 0; const waits = [];
  assert.equal(warmWhenChosen(main, () => { opened++; }, { platform: 'chrome', later: (fn, ms) => { waits.push(ms); fn(); } }), true);
  main.fire('change', { target: field('province', 'Lâm Đồng') });                                  // trang tự điền: chưa có cú chạm nào
  main.fire('pointerdown', { isTrusted: false }); main.fire('change', { target: field('province', 'Lâm Đồng') });   // sự kiện do mã sinh ra
  assert.equal(opened, 0);
  main.fire('pointerdown', { isTrusted: true }); assert.equal(opened, 0, 'chỉ chạm vào ô thì chưa mở');
  main.fire('change', { target: field('province', '  ') }); main.fire('change', { target: field('list-filter', 'kè') }); main.fire('change', { target: null });
  assert.equal(opened, 0, 'ô bị xoá trống, ô lọc nhanh trong kết quả: không tính là chọn tiêu chí');
  main.fire('change', { target: field('province', 'Đồng Nai') }); main.fire('change', { target: field('investor', 'Ban QLDA') });
  assert.equal(opened, 1, 'một lần cho mỗi lần mở trang'); assert.deepEqual(waits, [600]);
});

test('bản Safari không bao giờ mở sẵn: giao diện không gắn gì, và nền từ chối cả khi có trang khác gọi', async () => {
  const main = form(); let opened = 0;
  assert.equal(warmWhenChosen(main, () => { opened++; }, { platform: 'safari' }), false);
  assert.equal(main.listening(), 0); assert.equal(warmWhenChosen(null, () => {}, { platform: 'chrome' }), false);
  const created = [];
  const runtime = createQueryRuntime({ getState: async () => ({ settings: {} }), cryptoApi: webcrypto, now: Date.now, sleep: async () => {},
    tabs: { query: async () => [], create: async (args) => { created.push(args); return { id: 5, ...args }; }, update: async (id) => ({ id }) },
    sendToTab: async () => ({ ok: true }), waitForTab: async () => {}, routeResults: async () => ({ ok: true }), routeDone: async () => ({ ok: true }), markCacheHit: async () => {} });
  try {
    globalThis.__GSCB_PACE__ = { quietFor: () => 0, page: () => 'plans.html' };
    const refused = await runtime.prewarm(); assert.equal(refused.warmed, false); assert.equal(refused.reason, 'same-thread'); assert.deepEqual(created, []);
  } finally { delete globalThis.__GSCB_PACE__; }
  assert.equal((await runtime.prewarm()).warmed, true, 'trên Chrome vẫn mở sẵn được'); assert.equal(created.length, 1);
});

test('mọi chỗ gửi lệnh mở sẵn đều nằm trong warmWhenChosen; không trang nào gửi lúc nạp', () => {
  const files = fs.readdirSync(new URL('GiaoSuCuiBap/', root)).filter((name) => name.endsWith('.js') && name !== 'background.js');
  const senders = files.filter((name) => read(`GiaoSuCuiBap/${name}`).includes('EGP_PREWARM'));
  assert.deepEqual(senders.sort(), ['home.js', 'shell.js']);
  for (const name of senders) {
    const lines = read(`GiaoSuCuiBap/${name}`).split('\n').filter((line) => line.includes('EGP_PREWARM'));
    assert.equal(lines.length, 1, name); assert.match(lines[0], /\bwarmWhenChosen\(/, name);
  }
});

/** Chạy đúng hai hàm frameKnownGood / rememberFrame của safari/src/90-main.js với một kho giả. */
function frameMemory({ nav = true, opts = {}, ua = 'Safari 26', host = 'muasamcong.mpi.gov.vn' } = {}) {
  const main = read('safari/src/90-main.js'), from = main.indexOf("const FRAME_OK = 'khung-egp'"), to = main.indexOf('/** Thử dựng trang tra cứu e-GP trong khung ẩn.');
  assert.ok(from > 0 && to > from);
  const meta = new Map(), top = { navigator: { userAgent: ua }, location: { hostname: host } };
  const context = vm.createContext({ NAV_API: nav, OPTS: opts, TOP: top, Date, hub: { store: { getMeta: (key) => meta.get(key), setMeta: async (key, value) => { meta.set(key, value); } } } });
  vm.runInContext(`${main.slice(from, to)}\nglobalThis.known = frameKnownGood; globalThis.remember = rememberFrame;`, context);
  return { known: () => context.known(), remember: (ok) => context.remember(ok), meta, top, opts };
}

test('bản Safari: máy đã dựng được trang e-GP thì lần mở sau không tải trang đó nữa; đổi máy, đổi bản Safari, quá 30 ngày hay vừa hỏng thì thử lại', () => {
  const m = frameMemory(); assert.equal(m.known(), false, 'lần đầu trên máy: phải thử');
  m.remember(false); assert.equal(m.meta.size, 0, 'chưa có dấu mà hỏng thì không ghi gì');
  m.remember(true); assert.equal(m.known(), true);
  m.top.navigator.userAgent = 'Safari 27'; assert.equal(m.known(), false, 'Safari lên đời: thử lại'); m.top.navigator.userAgent = 'Safari 26';
  m.top.location.hostname = 'muasamcong.mof.gov.vn'; assert.equal(m.known(), false, 'địa chỉ khác: thử lại'); m.top.location.hostname = 'muasamcong.mpi.gov.vn';
  assert.equal(m.known(), true); m.remember(false); assert.equal(m.known(), false, 'một lần tải hỏng là quên ngay');
  m.meta.set('khung-egp', JSON.stringify({ ua: 'Safari 26', host: 'muasamcong.mpi.gov.vn', at: Date.now() - 31 * 86_400_000 })); assert.equal(m.known(), false, 'quá 30 ngày');
  m.meta.set('khung-egp', JSON.stringify({ ua: 'Safari 26', host: 'muasamcong.mpi.gov.vn', at: Date.now() + 86_400_000 })); assert.equal(m.known(), false, 'đồng hồ máy lùi lại');
  m.meta.set('khung-egp', '{hỏng'); assert.equal(m.known(), false);
  for (const o of [{ nav: false }, { opts: { probeAlways: true } }, { opts: { forceTop: true } }]) { const x = frameMemory(o); x.remember(true); assert.equal(x.known(), false, JSON.stringify(o)); }
});

test('bản Safari: phiên bỏ phép thử lúc mở thì soi lại ở trang e-GP đầu tiên — không trang nào hiện ô tìm kiếm thì quên dấu', async () => {
  const main = read('safari/src/90-main.js'), from = main.indexOf("const FRAME_OK = 'khung-egp'"), to = main.indexOf('/** Thử dựng trang tra cứu e-GP trong khung ẩn.');
  for (const [name, answers, kept] of [['ô tìm kiếm hiện sau vài nhịp', [null, { ok: true, searchView: false }, { ok: true, searchView: true }], true], ['đang ở bảng kết quả', [{ ok: true, resultsView: true }], true],
    ['trang e-GP báo lỗi', [{ ok: true, searchView: true, pageError: '502' }], false], ['trang trống', [null], false]]) {
    const meta = new Map([['khung-egp', 'dấu cũ']]), notes = []; let now = 0, asked = 0;
    const context = vm.createContext({ NAV_API: true, OPTS: {}, TOP: {}, Date: { now: () => now }, sleep: async (ms) => { now += ms; }, note: (...a) => notes.push(a.at(-1)),
      routeMessage: async (_, message) => { assert.equal(message.type, 'KQLCNT_PROBE'); const answer = answers[Math.min(asked++, answers.length - 1)]; if (!answer) throw new Error('chưa có ai nghe'); return answer; },
      hub: { retired: false, contexts: new Set([{ kind: 'background' }, { kind: 'content', tabId: 100 }]), store: { getMeta: (key) => meta.get(key), setMeta: async (key, value) => { meta.set(key, value); } } } });
    vm.runInContext(`${main.slice(from, to)}\nrecheckFirstFrame({}); globalThis.check = hub.frameCheck;`, context);
    context.check(); assert.equal(context.hub.frameCheck, null, 'chỉ soi một lần mỗi phiên');
    for (let i = 0; i < 300; i++) await Promise.resolve(); await tick();
    assert.equal(meta.get('khung-egp'), kept ? 'dấu cũ' : '', name); assert.equal(notes.length, kept ? 0 : 1, name);
    if (!kept) assert.ok(now >= 20_000, 'chờ đủ hạn rồi mới kết luận');
  }
  assert.match(read('safari/src/40-egp.js'), /if \(rec\.kind !== 'top'\) hub\.frameCheck\?\.\(\);/);
});

test('bản Safari: khởi động hỏi dấu đó TRƯỚC khi thử khung, và trang tra cứu tải hỏng ở đâu cũng xoá dấu', () => {
  const main = read('safari/src/90-main.js'), boot = main.slice(main.indexOf('async function boot() {'));
  assert.ok(boot.indexOf('if (frameKnownGood())') > 0 && boot.indexOf('if (frameKnownGood())') < boot.indexOf('await chooseMode(background)'));
  assert.match(boot, /if \(frameKnownGood\(\)\) \{[^\n]*\n\s*hub\.timing\.egpLater = true;\n\s*recheckFirstFrame\(background\);[\s\S]{0,260}?return;\n\s*\}/);
  assert.match(boot, /rememberFrame\(mode\.ok\);/);
  assert.equal((read('safari/src/40-egp.js').match(/rememberFrame\(false\)/g) || []).length, 2);
});

test('quét tự động: Chrome theo Cấu hình như cũ; bản Safari tắt cho tới khi người dùng TỰ CHỌN trên chính máy đó', () => {
  assert.equal(DEFAULT_SETTINGS.autoScan, true); assert.equal(DEFAULT_SETTINGS.scanOnStartup, true); assert.equal(DEFAULT_SETTINGS.autoScanChosen, false);
  for (const key of ['autoScan', 'scanOnStartup']) {
    assert.equal(autoScanOn(DEFAULT_SETTINGS, key, false), true, 'Chrome: bật sẵn như trước'); assert.equal(autoScanOn({ ...DEFAULT_SETTINGS, [key]: false }, key, false), false);
    assert.equal(autoScanOn(DEFAULT_SETTINGS, key, true), false, 'Safari: chưa ai chọn thì không tự chạy');
    assert.equal(autoScanOn({ ...DEFAULT_SETTINGS, autoScanChosen: true }, key, true), true); assert.equal(autoScanOn({ ...DEFAULT_SETTINGS, autoScanChosen: true, [key]: false }, key, true), false);
    assert.equal(autoScanOn(undefined, key, true), false);
  }
  // Trang Cấu hình trên Safari hiện đúng thứ đang chạy, và bấm Lưu là tự chọn. Mọi chỗ tự quét trong phần nền đều hỏi hàm này.
  const options = read('GiaoSuCuiBap/options.js'), background = read('GiaoSuCuiBap/background.js');
  assert.match(options, /for \(const id of \['autoScan', 'scanOnStartup'\]\) \$\(id\)\.checked = autoScanOn\(s, id, PLATFORM === 'safari'\);/);
  assert.match(options, /if \(PLATFORM === 'safari'\) p\.autoScanChosen = true;/);
  assert.doesNotMatch(background, /settings\.(?:autoScan|scanOnStartup)\b/, 'không chỗ nào đọc thẳng hai ô này');
  assert.equal((background.match(/startScan\('(?:scheduled|startup)'\)/g) || []).length, 2);
  assert.match(background, /if\(alarm\.name===DAILY_ALARM\)\{if\(autoScanOn\(\(await readSafetyState\(\)\)\.settings\)\)await startScan\('scheduled'\);\}/);
});

test('phép kiểm tra e-GP hằng tuần không tự chạy trên bản Safari — kể cả lượt lỡ giờ lúc mở phần mềm ban đêm; bấm tay vẫn chạy', async () => {
  const night = Date.parse('2026-12-22T18:30:00.000Z');                                 // 01:30 sáng thứ Tư giờ Việt Nam: trong khung 0–5 giờ
  for (const safari of [true, false]) {
    const alarms = new Map([[CANARY_ALARM, { when: 1 }]]); let state = { settings: {}, canaryConfig: {}, liveCanary: { status: 'UNKNOWN', cases: [], nextRunAt: '2026-12-20T19:00:00.000Z' } }, loaded = 0;
    const runtime = createLiveCanaryRuntime({ automatic: () => !safari, getState: async () => structuredClone(state), save: async (patch) => { state = { ...state, ...structuredClone(patch) }; }, now: () => night, version: '0',
      alarms: { create: async (name, value) => { alarms.set(name, value); }, clear: async (name) => alarms.delete(name) }, loadCases: async () => { loaded++; throw new Error('dừng ở đây là đủ biết đã bắt đầu chạy'); },
      runProbe: async () => ({}), readOpening: async () => null, fetchProvinces: async () => [], stopScans: async () => {}, sourceDigest: async () => 'x', notify: async () => ({ ok: false }) });
    await runtime.hydrate(); for (let i = 0; i < 5; i++) await tick();
    assert.equal(loaded, safari ? 0 : 1, safari ? 'Safari: mở phần mềm không tự kiểm tra' : 'Chrome: chạy bù như cũ');
    if (!safari) continue;
    assert.equal(alarms.has(CANARY_ALARM), false, 'báo thức cũ bị gỡ'); assert.equal(state.liveCanary.nextRunAt, null, 'không ghi một lịch đã bỏ');
    alarms.set(CANARY_ALARM, { when: 1 }); assert.equal(await runtime.onAlarm({ name: CANARY_ALARM }), true); assert.equal(loaded, 0); assert.equal(alarms.has(CANARY_ALARM), false);
    await runtime.run({ trigger: 'manual', wait: true }); assert.equal(loaded, 1, 'người dùng bấm thì chạy');
  }
  assert.match(read('GiaoSuCuiBap/background.js'), /createLiveCanaryRuntime\(\{automatic:\(\)=>!sameThread\(\),/);
  assert.match(read('GiaoSuCuiBap/diagnostics.js'), /PLATFORM==='safari'\?'không tự chạy trên iPad, iPhone — bấm nút dưới đây khi cần':'chưa xác định'/, 'trang Chẩn đoán nói rõ vì sao không có lịch');
});

test('theo dõi đối thủ: lượt TỰ chạy chờ ngơi tay trước MỖI đối thủ rồi mới xét có ai đang tra; người dùng bấm "Tra e-GP" thì không chờ', async () => {
  for (const force of [false, true]) {
    const order = []; let state = { settings: {}, observations: [], watchedRivals: [{ taxCode: '5800000111', name: 'A' }, { taxCode: '5800000222', name: 'B' }], rivalWatch: null }, started = 0;
    const runtime = createRivalRuntime({ getState: async () => state, save: async (patch) => { state = { ...state, ...patch }; }, withLock: async (fn) => fn(), KEYS: { watchedRivals: 'watchedRivals', rivalWatch: 'rivalWatch' },
      sendTelegram: async () => ({ ok: true }), escapeHtml: String, quiet: async () => { order.push('chờ'); }, blocked: async () => { order.push('xét'); return false; },
      startWinnerLookup: async ({ taxCode }) => { order.push(taxCode); return { ok: true, lookup: { id: `lk-${++started}` } }; }, readLookup: async () => ({ id: `lk-${started}`, status: 'SUCCESS', packages: [] }), sleep: async () => {}, pollMs: 0, maxPolls: 3 });
    assert.equal((await runtime.sweep({ force })).checked, 2);
    assert.deepEqual(order, force ? ['xét', '5800000111', 'xét', '5800000222'] : ['chờ', 'xét', '5800000111', 'chờ', 'xét', '5800000222']);
  }
  assert.match(read('GiaoSuCuiBap/background.js'), /quiet:\(\)=>waitForQuiet\(\{quietMs:20_000,maxMs:600_000\}\),\n\s*notify:/);
});

test('sao lưu Telegram: lúc mở phần mềm chờ ngơi tay; đóng gói từng cụm có nhường luồng mà tệp giống hệt từng ký tự', async () => {
  assert.match(read('GiaoSuCuiBap/background.js'), /void waitForQuiet\(\{quietMs:5_000,maxMs:600_000\}\)\.then\(\(\)=>backupRuntime\.run\(\)\)\.catch\(\(\)=>\{\}\);/);
  assert.match(read('GiaoSuCuiBap/lib/runtime-export.js'), /const exportState=await buildSafeBackupStateInSteps\(s,cleanTemplates,DEFAULT_SETTINGS\);/);
  const tenders = Array.from({ length: 1050 }, (_, i) => ({ key: `IB25${String(i).padStart(8, '0')}`, notifyNo: `IB25${String(i).padStart(8, '0')}`, bidName: `Gói ${i}`, bidPrice: i * 1e6, token: 'bí mật' }));
  const participations = Array.from({ length: 900 }, (_, i) => ({ key: `IB25${i}`, notifyNo: `IB25${i}`, taxCode: '5800000111', contractorName: `Nhà thầu ${i}` }));
  for (const state of [{ tenders, participations, settings: { ...DEFAULT_SETTINGS }, runs: [], hunts: [], savedSearches: [] }, { tenders: null, participations: 'hỏng' }, {}, undefined]) {
    let yielded = 0; const whole = JSON.stringify(buildSafeBackupState(state, {}, DEFAULT_SETTINGS)), steps = JSON.stringify(await buildSafeBackupStateInSteps(state, {}, DEFAULT_SETTINGS, { breathe: async () => { yielded++; } }));
    assert.equal(steps, whole); assert.equal(yielded, state?.tenders?.length ? 2 + 2 + 1 : 1);
  }
});

/* ------------------------------------------------ 3. việc phụ chờ người dùng ngơi tay (Safari) */

test('waitForQuiet: Chrome không chờ; Safari chờ tới khi ngơi tay đủ lâu, có hạn, và bỏ chờ ngay khi có lệnh dừng', async () => {
  let now = 0; const sleep = async (ms) => { now += ms; };
  assert.equal(sameThread(), false); assert.equal(stillViewing('plans.html'), true); assert.equal(await waitForQuiet({ sleep }), 0); assert.equal(now, 0);
  let touchedAt = 0, page = 'plans.html';
  globalThis.__GSCB_PACE__ = { quietFor: () => now - touchedAt, page: () => page };
  try {
    assert.equal(sameThread(), true); assert.equal(stillViewing('plans.html'), true); page = 'search.html'; assert.equal(stillViewing('plans.html'), false);
    assert.equal(await waitForQuiet({ sleep }), 1500, 'vừa chạm xong: chờ đủ 1,5 giây');
    assert.equal(await waitForQuiet({ sleep }), 0, 'đã ngơi tay sẵn thì làm ngay');
    assert.equal(await waitForQuiet({ sleep, rest: true }), 750, 'việc phụ thì nghỉ một nhịp giữa hai trang e-GP, dù không ai chạm');
    assert.equal(await waitForQuiet({ sleep: async (ms) => { now += ms; if (now % 600 === 0) touchedAt = now; }, rest: true, maxMs: 3000 }), 3000, 'chạm lại trong lúc nghỉ thì chờ tiếp');
    touchedAt = -1e9;
    touchedAt = now;
    assert.equal(await waitForQuiet({ sleep: async (ms) => { now += ms; touchedAt = now; }, maxMs: 6000 }), 6000, 'chạm liên tục thì chờ có hạn, việc đang dở không đứng mãi');
    touchedAt = now; let stop = false; const waited = await waitForQuiet({ sleep: async (ms) => { now += ms; stop = true; }, stop: () => stop }); assert.equal(waited, 150);
  } finally { delete globalThis.__GSCB_PACE__; }
});

test('bản Safari báo cho nền biết lần chạm gần nhất và trang đang xem; mọi khung giao diện đều ghi nhận chạm, gõ, cuộn', () => {
  const main = read('safari/src/90-main.js'), ui = read('safari/src/50-ui.js');
  assert.match(main, /win\.__GSCB_PACE__ = \{ quietFor: \(\) => Date\.now\(\) - hub\.touchedAt, page: \(\) => hub\.ui\?\.currentPage\?\.\(\) \|\| '' \};/);
  for (const type of ['pointerdown', 'touchmove', 'wheel', 'scroll', 'keydown', 'input']) assert.match(ui, new RegExp(`for \\(const type of \\[[^\\]]*'${type}'[^\\]]*\\]\\) win\\.addEventListener\\(type, touched`));
  assert.match(ui, /function navigate\(target\) \{[\s\S]{0,160}touched\(\);/, 'đổi trang cũng là thao tác');
});

/* ------------------------------------------------ 4. Enter để chọn gợi ý không phải là lệnh tra */

test('phím Enter: máy tính thì tra ở ô gõ tự do; máy cảm ứng chỉ cất bàn phím; ô gợi ý đã giữ phím hoặc đang ghép chữ thì thôi', () => {
  const press = (options, event) => {
    let started = 0, blurred = 0, handler = null;
    enterToSearch({ addEventListener: (type, fn) => { if (type === 'keydown') handler = fn; }, blur: () => { blurred++; } }, () => { started++; }, options);
    handler({ key: 'Enter', ...event }); return { started, blurred };
  };
  assert.deepEqual(press({ touch: false }), { started: 1, blurred: 0 });
  assert.deepEqual(press({ touch: true }), { started: 0, blurred: 1 }, 'iPad: phím "Xong" chỉ cất bàn phím');
  assert.deepEqual(press({ touch: true, main: true }), { started: 1, blurred: 0 }, 'ô tìm chính của trang');
  for (const event of [{ defaultPrevented: true }, { isComposing: true }, { key: 'a' }]) assert.deepEqual(press({ touch: false }, event), { started: 0, blurred: 0 });
  assert.doesNotThrow(() => enterToSearch(null, () => {}));
});

test('ô chọn tỉnh, xã/phường, loại gói không bao giờ khởi động lượt tra bằng Enter ở trang nào', () => {
  for (const page of ['plans.js', 'winners.js', 'market.js', 'bidopen.js', 'investor.js']) {
    const source = read(`GiaoSuCuiBap/${page}`);
    const wired = [...source.matchAll(/enterToSearch\(\$\('([a-zA-Z]+)'\)/g)].map((match) => match[1]);
    for (const id of ['province', 'ward', 'category', 'field']) assert.ok(!wired.includes(id), `${page}: ô ${id}`);
    // Không còn chỗ nào tự bắt Enter theo kiểu cũ (gắn thẳng vào ô rồi gọi hàm tra).
    assert.doesNotMatch(source, /addEventListener\('keydown', ?\(?e(?:vent)?\)? ?=> ?\{? ?if ?\(e(?:vent)?\.key ?===? ?'Enter'\) ?(?:start|scan|lookup|run|submit|discover)/, page);
  }
  // Ô gợi ý bắt Enter TRƯỚC (pha capture) và giữ lại, nên trang không nhận được cú Enter dùng để chọn gợi ý.
  const suggest = read('GiaoSuCuiBap/lib/suggest.js'), guard = suggest.slice(suggest.indexOf("host.addEventListener('keydown'"));
  assert.match(guard, /^host\.addEventListener\('keydown', \(event\) => \{\n\s*if \(event\.target !== input \|\| event\.key !== 'Enter'[^\n]*return;\n\s*event\.preventDefault\(\); event\.stopPropagation\(\);[\s\S]{0,300}?\n\s*\}, true\);/);
});

/* ------------------------------------------------ 5. ô xã/phường: nút "Tra cứu" không xê dịch dưới ngón tay */

function wardForm(send) {
  const make = (value = '') => ({ value, addEventListener() {}, setCustomValidity() {}, dispatchEvent() {} });
  const province = make(), ward = make(), hint = { textContent: '', title: '', log: [] };
  const list = { innerHTML: '' };
  const watched = new Proxy(hint, { set(target, key, value) { if (key === 'textContent') target.log.push(value); target[key] = value; return true; } });
  return { province, ward, hint, list, picker: createWardPicker({ send, province, ward, list, hint: watched, investor: make() }) };
}

test('rời ô tỉnh lần nữa không tải lại danh mục của cùng tỉnh; trả lời nhanh thì không nháy câu "Đang lấy…"', async () => {
  const asked = []; let ok = true;
  const f = wardForm(async (type, payload) => { asked.push(payload.province); return ok ? { ok: true, wardIdentities: [{ code: '1', parentCode: '75', name: 'Xã A', current: true }], organizationOptions: [], organizationCoverage: { text: 'rà soát 2026-12-22' } } : { ok: false, message: 'HTTP 503' }; });
  f.province.value = 'Đồng Nai'; await f.picker.load(); await f.picker.load(); await f.picker.load();
  assert.deepEqual(asked, ['Đồng Nai']);
  assert.deepEqual(f.hint.log, ['1 xã/phường · 0 Ban QLDA (rà soát 22/12/2026). Chọn Ban thì tên Ban vào ô Chủ đầu tư.'], 'một câu duy nhất, không nháy');
  ok = false; f.province.value = 'Lâm Đồng'; await f.picker.load(); assert.match(f.hint.textContent, /HTTP 503/);
  ok = true; await f.picker.load(); assert.deepEqual(asked, ['Đồng Nai', 'Lâm Đồng', 'Lâm Đồng'], 'lấy hỏng thì lần rời ô sau được thử lại');
  f.province.value = ''; await f.picker.load(); assert.match(f.hint.textContent, /^Chọn tỉnh trước/);
  f.province.value = 'Lâm Đồng'; await f.picker.load(); assert.equal(asked.length, 4, 'xoá rồi chọn lại thì lấy lại');
});

test('danh mục về chậm thì có báo "Đang lấy…"; đổi tỉnh giữa chừng thì câu trả lời cũ bị bỏ', async () => {
  let release; const gate = new Promise((resolve) => { release = resolve; });
  const f = wardForm(async (type, payload) => { if (payload.province === 'Cà Mau') await gate; return { ok: true, wardIdentities: [], organizationOptions: [] }; });
  f.province.value = 'Cà Mau'; const slow = f.picker.load();
  await new Promise((resolve) => setTimeout(resolve, 330)); assert.match(f.hint.textContent, /^Đang lấy danh mục/);
  f.province.value = 'An Giang'; await f.picker.load(); const settled = f.hint.textContent; assert.match(settled, /^0 xã\/phường · 0 Ban QLDA\./);
  release(); await slow; await tick(); assert.equal(f.hint.textContent, settled);
});
