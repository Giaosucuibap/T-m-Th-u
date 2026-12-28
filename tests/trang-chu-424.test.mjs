/* ============================================================================
 *  4.24.0 — TRANG CHỦ "HÔM NAY" (lib/home-summary.js, home.js, lệnh HOME_SUMMARY)
 *
 *  Mở phần mềm là thấy gói sắp đóng thầu, gói mới ghi nhận và bộ săn — lấy từ dữ liệu đã có trên máy,
 *  không gọi e-GP. Bài này kiểm hàm tổng hợp (thuần), lệnh ở nền (chỉ đọc) và việc trao tiêu chí
 *  từ ô tìm nhanh sang trang Tìm gói thầu.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildHomeSummary, nextHuntRun, HOME_LIST_LIMIT, HOME_FRESH_DAYS } from '../GiaoSuCuiBap/lib/home-summary.js';
import { overviewHandlers } from '../GiaoSuCuiBap/lib/handlers/overview.js';
import { createMessageRegistry } from '../GiaoSuCuiBap/lib/message-registry.js';
import { PAGE_COMMANDS } from '../GiaoSuCuiBap/lib/handlers/navigation.js';

const read = (...parts) => fs.readFileSync(new URL(`../${parts.join('/')}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const NOW = Date.parse('2026-11-30T03:00:00Z');                       // 10:00 giờ Việt Nam
const DAY = 86_400_000;
const at = (days) => new Date(NOW + days * DAY).toISOString();
const tender = (key, more = {}) => ({ key, notifyNo: `IB26000${key}`, bidName: `Gói ${key}`, price: 1_000_000_000, closeDate: at(10), firstSeenAt: at(-10), score: 60, ...more });

test('đếm: kho, đang theo dõi, đang nhận hồ sơ, trong 3 và 7 ngày, đạt ngưỡng, mới trong 24 giờ', () => {
  const s = buildHomeSummary({ tenders: [
    tender('a', { closeDate: at(1), matched: true, firstSeenAt: at(-0.3) }),
    tender('b', { closeDate: at(3), watchlisted: true }),            // đúng 3 ngày: vẫn tính "trong 3 ngày"
    tender('c', { closeDate: at(6) }),
    tender('d', { closeDate: at(20), matched: true }),
    tender('e', { closeDate: at(-2), watchlisted: true }),           // đã đóng
    tender('f', { notifyNo: '', closeDate: '', firstSeenAt: at(-0.9) }),   // mới ở kế hoạch, chưa có TBMT
    tender('g', { closeDate: 'không phải ngày' }),                   // chưa rõ hạn
    null, 'rác'
  ] }, NOW);
  assert.deepEqual(s.counts, { kho: 7, theoDoi: 2, dangNhan: 4, trong3Ngay: 2, trong7Ngay: 3, datNguong: 2, moi24h: 2, boSanBat: 0, boSanLoi: 0 });
});

test('"Sắp đóng thầu": chỉ gói đang nhận hồ sơ; gói đang theo dõi hoặc đạt ngưỡng đứng trước, rồi gần hạn trước', () => {
  const s = buildHomeSummary({ tenders: [
    tender('xa', { closeDate: at(9), matched: true }),
    tender('gan-khong-lien-quan', { closeDate: at(1) }),
    tender('theo-doi', { closeDate: at(5), watchlisted: true }),
    tender('dat-nguong-gan', { closeDate: at(2), matched: true }),
    tender('da-dong', { closeDate: at(-1), matched: true }),
    tender('ke-hoach', { notifyNo: '', matched: true })
  ] }, NOW);
  assert.deepEqual(s.closing.map((r) => r.key), ['dat-nguong-gan', 'theo-doi', 'xa', 'gan-khong-lien-quan']);
  assert.deepEqual(Object.keys(s.closing[0]).sort(), ['closeDate', 'code', 'investor', 'key', 'location', 'matched', 'name', 'notify', 'pack', 'price', 'score', 'seenAt', 'url', 'watch']);
  // 4.28.0: tên gói chung chung thì hiện tên công trình, tên gói xuống dòng dưới; tên gói đã rõ thì giữ nguyên.
  const named = (bidName) => { const one = buildHomeSummary({ tenders: [tender('t', { bidName, projectName: 'Sửa chữa hồ chứa nước Tân Hòa' })] }, NOW).closing[0]; return [one.name, one.pack]; };
  assert.deepEqual(named('Gói thầu số 02: Thi công xây dựng'), ['Sửa chữa hồ chứa nước Tân Hòa', 'Gói thầu số 02: Thi công xây dựng']); assert.deepEqual(named('Thi công kè suối Đạ Lây'), ['Thi công kè suối Đạ Lây', '']);
});

test('"Mới ghi nhận": trong 3 ngày, mới nhất trước, không tính gói đã đóng; danh sách cắt ở 6 dòng', () => {
  assert.equal(HOME_FRESH_DAYS, 3); assert.equal(HOME_LIST_LIMIT, 6);
  const many = Array.from({ length: 9 }, (_, i) => tender(`m${i}`, { firstSeenAt: at(-(i + 1) * 0.2) }));
  const s = buildHomeSummary({ tenders: [...many,
    tender('cu', { firstSeenAt: at(-4) }),
    tender('moi-nhung-da-dong', { firstSeenAt: at(-0.1), closeDate: at(-0.05) }),
    tender('ke-hoach-moi', { notifyNo: '', firstSeenAt: at(-0.05) })] }, NOW);
  assert.deepEqual(s.fresh.map((r) => r.key), ['ke-hoach-moi', 'm0', 'm1', 'm2', 'm3', 'm4']);
  assert.equal(s.fresh[0].notify, false, 'gói mới ở kế hoạch: trang chủ ghi "Chờ thông báo mời thầu"');
  assert.equal(s.closing.length, 6);
  // Gói thiếu firstSeenAt dùng capturedAt, rồi lastSeenAt.
  const fallback = buildHomeSummary({ tenders: [tender('x', { firstSeenAt: undefined, capturedAt: at(-1) }), tender('y', { firstSeenAt: undefined, lastSeenAt: at(-2) })] }, NOW);
  assert.deepEqual(fallback.fresh.map((r) => r.key), ['x', 'y']);
});

test('bộ săn: bộ đang lỗi lên đầu, đếm bộ đang bật; lượt tới tính theo giờ trên máy', () => {
  const local = new Date(2026, 10, 30, 10, 0, 0).getTime();          // 10:00 theo giờ của máy chạy kiểm thử
  assert.deepEqual(nextHuntRun({ enabled: true, times: ['13:05', '06:05'] }, local), { time: '13:05', tomorrow: false });
  assert.deepEqual(nextHuntRun({ enabled: true, times: ['06:05', '09:59'] }, local), { time: '06:05', tomorrow: true });
  assert.deepEqual(nextHuntRun({ enabled: true, times: ['10:00'] }, local), { time: '10:00', tomorrow: true }, 'đúng phút hiện tại coi như đã qua');
  assert.equal(nextHuntRun({ enabled: false, times: ['13:05'] }, local), null);
  assert.equal(nextHuntRun({ enabled: true, times: [] }, local), null);
  assert.equal(nextHuntRun({ enabled: true, times: ['25:00', 'abc'] }, local), null, 'giờ sai định dạng bị bỏ');
  const s = buildHomeSummary({ hunts: [
    { id: '1', name: 'Kênh mương', enabled: true, times: ['13:05'], lastStatus: 'SUCCESS', lastRunAt: at(-0.2) },
    { id: '2', name: 'Hồ đập', enabled: true, times: ['06:05'], lastStatus: 'TIMEOUT', lastMessage: 'e-GP không trả lời' },
    { id: '3', name: 'Đang tắt', enabled: false, times: ['06:05'], lastStatus: 'ERROR' },
    null] }, local);
  assert.deepEqual(s.hunts.map((h) => [h.name, h.enabled, h.failed]), [['Hồ đập', true, true], ['Kênh mương', true, false], ['Đang tắt', false, false]]);
  assert.deepEqual([s.counts.boSanBat, s.counts.boSanLoi], [2, 1], 'bộ đang tắt mà lần cuối lỗi thì không tính là đang lỗi');
  assert.equal(s.hunts[0].lastMessage, 'e-GP không trả lời');
});

test('không ném lỗi với trạng thái rỗng hay hỏng; cờ đang bận và chỉ đọc lấy đúng chỗ', () => {
  for (const state of [undefined, null, {}, { tenders: 'x', hunts: 7, savedSearches: {}, runs: null }]) {
    const s = buildHomeSummary(state, NOW);
    assert.deepEqual([s.closing, s.fresh, s.hunts, s.savedSearches, s.lastRun, s.busy, s.readOnly], [[], [], [], [], null, false, false]);
  }
  const s = buildHomeSummary({ activeRun: { status: 'RUNNING' }, settings: { readOnlyMode: true }, runs: [{ id: 'r', status: 'SUCCESS', finishedAt: at(-0.1), foundKeys: ['a', 'b', 'c'] }],
    savedSearches: [{ id: 's1', name: 'Hạ tầng · 3–20 tỷ', criteria: { province: 'Lâm Đồng' } }, { id: '', name: 'thiếu mã' }, null] }, NOW);
  assert.deepEqual([s.busy, s.readOnly], [true, true]);
  assert.deepEqual(s.lastRun, { at: at(-0.1), status: 'SUCCESS', found: 3 });
  assert.deepEqual(s.savedSearches, [{ id: 's1', name: 'Hạ tầng · 3–20 tỷ', criteria: { province: 'Lâm Đồng' } }]);
  assert.equal(buildHomeSummary({ activeRun: { status: 'SUCCESS' } }, NOW).busy, false);
});

test('bản tóm tắt nhỏ: kho 2.000 gói vẫn chỉ trả vài KB (trang chủ không nhận cả kho)', () => {
  const tenders = Array.from({ length: 2000 }, (_, i) => tender(`k${i}`, { bidName: 'Thi công xây dựng và cung cấp, lắp đặt thiết bị công trình '.repeat(3), closeDate: at(1 + (i % 30)), firstSeenAt: at(-(i % 5)) }));
  // Lấy lần nhanh nhất trong ba lần: bộ kiểm chạy nhiều tệp cùng lúc, một lần đo có thể trúng lúc máy đang bận việc khác.
  let s, ms = Infinity;
  for (let lan = 0; lan < 3; lan++) { const t0 = performance.now(); s = buildHomeSummary({ tenders }, NOW); ms = Math.min(ms, performance.now() - t0); }
  assert.equal(s.counts.kho, 2000);
  assert.ok(JSON.stringify(s).length < 12_000, `bản tóm tắt ${JSON.stringify(s).length} ký tự`);
  assert.ok(ms < 400, `tổng hợp 2.000 gói mất ${ms.toFixed(0)} ms`);
});

test('lệnh HOME_SUMMARY: đăng ký một chủ, chỉ đọc (không ghi kho), không mở cho content script', async () => {
  let reads = 0;
  const handlers = overviewHandlers({ getState: async () => { reads++; return { tenders: [tender('a', { closeDate: at(1) })] }; }, now: () => NOW });
  assert.deepEqual(Object.keys(handlers), ['HOME_SUMMARY']);
  const registry = createMessageRegistry().register('tong-quan', handlers);
  const out = await registry.dispatch({ type: 'HOME_SUMMARY' }, {});
  assert.equal(out.handled, true);
  assert.equal(out.response.ok, true);
  assert.equal(out.response.now, NOW);
  assert.equal(out.response.closing[0].key, 'a');
  assert.equal(reads, 1);
  const bg = read('GiaoSuCuiBap', 'background.js');
  assert.match(bg, /\.register\('tong-quan',overviewHandlers\(\{getState:\(\.\.\.a\)=>getState\(\.\.\.a\)\}\)\);/);
  const contentSet = bg.match(/const CONTENT_MESSAGE_TYPES=new Set\(\[[^\]]*\]\)/);
  assert.ok(contentSet, 'tìm thấy danh sách lệnh của content script');
  assert.doesNotMatch(contentSet[0], /HOME_SUMMARY/);
  // Tên lệnh không rơi vào nhóm "ghi" của cửa vào chung.
  assert.equal(/^(SAVE_|DELETE_|CLEAR_|SET_|IMPORT_)/.test('HOME_SUMMARY'), false);
  assert.equal(PAGE_COMMANDS.OPEN_HOME, 'home.html');
});

test('trang chủ: một lệnh duy nhất, không gọi tra cứu e-GP; ô tìm nhanh trao tiêu chí một lần cho trang Tìm gói thầu', () => {
  const home = read('GiaoSuCuiBap', 'home.js'), html = read('GiaoSuCuiBap', 'home.html'), search = read('GiaoSuCuiBap', 'search.js');
  const sent = [...home.matchAll(/send\('([A-Z_]+)'/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(sent)].sort(), ['EGP_PREWARM', 'HOME_SUMMARY'], 'trang chủ chỉ biết hai lệnh');
  assert.doesNotMatch(home, /TBMT_SEARCH|PLAN_LOOKUP|fetch\(/);
  // Mở sẵn trang e-GP chỉ nằm trong warmWhenChosen (4.25.6): đã CHỌN một tiêu chí mới gọi — mở trang chủ hay chỉ chạm vào ô thì không.
  assert.equal(home.match(/EGP_PREWARM/g).length, 1);
  assert.match(home, /warmWhenChosen\(\$\('home-search'\), \(\) => \{ Promise\.resolve\(\)\.then\(\(\) => send\('EGP_PREWARM'\)\)\.catch\(\(\) => \{\}\); \}\);/);
  assert.match(home, /export const HANDOFF = 'gscb_search_handoff';/);
  assert.match(home, /const checked = validateCriteria\(criteria\);/);
  assert.match(search, /const HANDOFF='gscb_search_handoff',got=readLocal\(HANDOFF,null\);/);
  assert.match(search, /localStorage\.removeItem\(HANDOFF\)/, 'tiêu chí trao tay chỉ dùng một lần');
  assert.match(search, /Date\.now\(\)-Number\(got\.at\|\|0\)<120000/, 'quá 2 phút thì bỏ');
  assert.match(search, /const checked=validateCriteria\(got\.criteria\|\|\{\}\);\n\s*if\(checked\.ok\)\{fillCriteria\(checked\.criteria\);if\(got\.run\)queueMicrotask\(\(\)=>start\(\)\);\}/);
  // Khung trang: dùng khung chung, ô tỉnh dùng danh sách gợi ý riêng (không dùng datalist của trình duyệt).
  assert.match(html, /<body class="workspace">\n<aside id="workspace-nav" class="ws-sidebar"><\/aside>/);
  assert.match(html, /<input id="province" data-suggest="province"/);
  assert.doesNotMatch(html, /<datalist/);
  for (const id of ['home-title', 'home-logo', 'home-search', 'home-kpis', 'home-closing', 'home-fresh', 'home-hunts', 'home-saved-list']) assert.ok(html.includes(`id="${id}"`), id);
  assert.match(html, /<script type="module" src="shell\.js"><\/script><script type="module" src="home\.js"><\/script>/);
  // Trang chủ không tự mở sẵn tab e-GP (không nằm trong danh sách mở sẵn của khung).
  const prewarm = read('GiaoSuCuiBap', 'shell.js').match(/export const PREWARM_PAGES = \[[^\]]*\];/)[0];
  assert.doesNotMatch(prewarm, /home\.html/);
});

test('bản Safari: mở phần mềm vào trang chủ; Tuỳ chọn cho chọn lại "Tìm gói thầu" và nhớ lựa chọn', () => {
  const main = read('safari', 'src', '90-main.js'), ui = read('safari', 'src', '50-ui.js');
  // Từ 4.25.1 lần đầu trên máy thì lớp vỏ tự mở trang "Bắt đầu sử dụng" (tests/safari-lan-dau-4251.test.mjs); các lần sau
  // vẫn vào trang người dùng chọn làm trang đầu.
  // Từ 4.27.0, vừa đổi bản ngay tại chỗ thì mở lại đúng màn hình đang xem (backTo); còn lại vẫn là trang người dùng chọn.
  assert.match(main, /if \(!hub\.ui\.hasPage\(\)\) hub\.ui\.navigate\(firstRun \? FIRST_RUN_PAGE : backTo \|\| hub\.ui\.startPage\(\)\);/);
  assert.match(ui, /startPage: \(\) => \(prefs\.start === 'search' \? 'search\.html' : 'home\.html'\),/);
  assert.match(ui, /const prefs = \{ zoom: [^}]*start: 'home' \};/);
  assert.match(ui, /if \(\['home', 'search'\]\.includes\(saved\.start\)\) prefs\.start = saved\.start;/);
  assert.match(ui, /<button role="radio" data-start="home">Hôm nay<\/button><button role="radio" data-start="search">Tìm gói thầu<\/button>/);
  assert.match(ui, /Hiển thị thanh Mục ưa thích/, 'Tuỳ chọn có mẹo mở bằng một chạm');
});
