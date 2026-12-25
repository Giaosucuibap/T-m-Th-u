/* ============================================================================
 *  4.25.6 — ĐỌC GIÁ TỪNG GÓI THEO YÊU CẦU
 *
 *  Người dùng báo 23/12/2026: trang Kế hoạch "hay treo máy vì nó tự chạy ngầm". Một trong các nguyên nhân: sau
 *  mỗi lượt tra, phần mềm tự mở lần lượt tới 200 trang chi tiết e-GP, bất kể người dùng làm gì sau đó.
 *
 *  Chạy nguyên tệp background.js với các mô-đun thật; chỉ Chrome là giả. Bản ghi và phản hồi chi tiết nhân từ
 *  bản chụp e-GP thật ngày 05/10/2026 (tests/fixtures). Không mở trình duyệt, không gọi mạng.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import { isUnreadKhlcntPlan, normalizeKhlcntPlan, classifyPlansByCriteria } from '../GiaoSuCuiBap/lib/khlcnt.js';
import { createExportRuntime } from '../GiaoSuCuiBap/lib/runtime-export.js';
import { createPlanDetailReader } from '../GiaoSuCuiBap/lib/plan-detail-reader.js';

const extension = new URL('../GiaoSuCuiBap/', import.meta.url);
const source = fs.readFileSync(new URL('background.js', extension), 'utf8').replace(/\r\n/g, '\n');
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', extension), 'utf8'));
const bindings = {};
for (const match of source.matchAll(/^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/gm)) {
  const exports = await import(new URL(match[2], extension));
  for (const spec of match[1].split(',')) { const [name, local = name] = spec.trim().split(/\s+as\s+/); bindings[local] = exports[name]; }
}
const executable = source.replace(/^import\s*\{[^}]+\}\s*from\s*['"][^'"]+['"];?/gm, '');
const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/egp-plan-detail-PL2600333000-20261005.json', import.meta.url), 'utf8').replace(/^﻿/, ''));
const clone = (value) => structuredClone(value);
const event = () => { const listeners = []; return { listeners, addListener(fn) { listeners.push(fn); }, removeListener(fn) { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); } }; };

/** Kế hoạch thứ `i`: bản ghi danh sách chỉ có TÊN gói (đúng như e-GP), ngày phê duyệt lùi dần để biết đâu là "mới nhất". */
const planNo = (i) => `PL26004${String(10000 + i).slice(-5)}`, planId = (i) => `ke-hoach-${i}`;
const row = (i) => ({ ...clone(fixture.searchRow), id: planId(i), planNo: planNo(i), planNoStand: `${planNo(i)}-00`, decisionDate: `2026-09-${String(28 - (i % 27)).padStart(2, '0')}T08:00:00`, publicDate: `2026-09-${String(28 - (i % 27)).padStart(2, '0')}T09:00:00` });
function receipt(i, url) {
  const data = clone(fixture.data);
  return { url, status: 200, header: { ...data.bidPoBidpPlanProjectDetailView, id: planId(i), planNo: planNo(i), decisionDate: row(i).decisionDate },
    packages: data.bidpPlanDetailToProjectList.map((p, k) => ({ ...p, id: `${planId(i)}-${k}`, bidNo: `BP${i}-${k}`, idPlan: planId(i), planNo: planNo(i) })) };
}

const opened = [];
// Bài nào để dở một trang chưa trả lời thì dừng nó lại: hẹn giờ 30 giây của trang đó giữ cả tiến trình thử không cho kết thúc.
test.afterEach(async () => { for (const h of opened.splice(0)) await h.send('PLAN_DETAIL_PAUSE'); });
async function harness({ automatic = true, initial } = {}) {
  let state = clone(initial || { settings: { ...DEFAULT_SETTINGS, readOnlyMode: false }, provinceCatalog: { fetchedAt: new Date().toISOString(),
    provinces: [{ code: '68', name: 'Tỉnh Lâm Đồng', fold: 'tinh lam dong' }, { code: '703', name: 'Tỉnh Lâm Đồng', fold: 'tinh lam dong' }], wardsByProvince: {} } });
  const calls = { created: [], details: [], removed: [], dispatched: [] };
  const alarms = new Map(), tabs = new Map([[77, { id: 77, status: 'complete', url: 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection' }]]);
  let nextTab = 200, emit;
  const runtime = { id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', getURL: (p) => `chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/${p}`, getManifest: () => clone(manifest), onMessage: event(), onInstalled: event(), onStartup: event() };
  const answer = (id, url) => { const i = Number(new URL(url).searchParams.get('id').split('-').pop()); void emit('KHLCNT_DETAIL', receipt(i, url), id, url); };
  const chrome = { runtime,
    storage: { local: { async get(keys) {
      if (keys == null) return clone(state); if (typeof keys === 'string') return clone({ [keys]: state[keys] });
      if (Array.isArray(keys)) return clone(Object.fromEntries(keys.map((k) => [k, state[k]])));
      return clone(Object.fromEntries(Object.entries(keys).map(([k, fallback]) => [k, Object.hasOwn(state, k) ? state[k] : fallback])));
    }, async set(patch) { state = { ...state, ...clone(patch) }; }, async remove(keys) { for (const k of [].concat(keys)) delete state[k]; }, async clear() { state = {}; }, async setAccessLevel() {} } },
    alarms: { onAlarm: event(), async create(name, value) { alarms.set(name, { name, ...clone(value) }); }, async clear(name) { return alarms.delete(name); }, async get(name) { return clone(alarms.get(name)); }, async getAll() { return clone([...alarms.values()]); } },
    notifications: { onClicked: event(), onButtonClicked: event(), async create() {} }, downloads: { async download() { throw Error('Downloads disabled'); } }, commands: { onCommand: event() },
    tabs: { onRemoved: event(), onUpdated: event(), async query() { return clone([...tabs.values()].filter((t) => t.url.startsWith('https://muasamcong.mpi.gov.vn/'))); },
      async get(id) { if (!tabs.has(id)) throw Error('No tab'); return clone(tabs.get(id)); },
      async create(args) { const tab = { id: ++nextTab, status: 'complete', ...clone(args) }; tabs.set(tab.id, tab); calls.created.push(clone(tab)); return clone(tab); },
      async update(id, args) {
        if (!tabs.has(id)) throw Error(`No tab with id: ${id}.`);
        const tab = { ...tabs.get(id), ...clone(args) }; tabs.set(id, tab);
        if (/step=khlcnt/.test(args.url || '')) { calls.details.push({ tab: id, plan: new URL(args.url).searchParams.get('planNo'), url: args.url }); if (automatic) queueMicrotask(() => answer(id, args.url)); }
        return clone(tab);
      },
      async remove(id) { if (!tabs.delete(id)) return; calls.removed.push(id); for (const fn of chrome.tabs.onRemoved.listeners) fn(id, {}); }, async sendMessage() { return { ok: true }; } } };
  const context = vm.createContext({ ...bindings, chrome, console, Date, URL, URLSearchParams, TextEncoder, TextDecoder, AbortController, Blob, setTimeout, clearTimeout, setInterval, clearInterval, structuredClone, crypto: webcrypto,
    btoa: (v) => Buffer.from(v, 'binary').toString('base64'), atob: (v) => Buffer.from(v, 'base64').toString('binary'), fetch: async () => { throw Error('All network disabled'); },
    __egress: async (tabId, payload) => { calls.dispatched.push(clone({ tabId, payload })); return { ok: true }; } });
  vm.runInContext(`${executable}\nensureEgpSearchTab=async()=>({id:77,status:"complete"});dispatchLookupToTab=__egress;globalThis.__flush=async()=>{await storageQueue;};globalThis.__reading=()=>planDetailReader.isRunning();`, context);
  async function send(type, payload = {}, tabId = null, url = '') {
    const sender = tabId == null ? { id: runtime.id, url: runtime.getURL('plans.html') } : { id: runtime.id, url: url || tabs.get(tabId)?.url, tab: { id: tabId, url: url || tabs.get(tabId)?.url } };
    return new Promise((resolve) => runtime.onMessage.listeners[0]({ type, payload: clone(payload) }, sender, (value) => resolve(clone(value))));
  }
  emit = send;
  await new Promise((resolve) => setImmediate(resolve)); await context.__flush();
  const h = { send, calls, alarms, tabs, answer, chrome, reading: () => context.__reading(), get state() { return clone(state); }, get plan() { return clone(state.planLookup); },
    async wait(predicate, what = 'trạng thái mong đợi') { const until = Date.now() + 4000; while (!predicate()) { assert.ok(Date.now() < until, `hết hạn chờ ${what}: ${JSON.stringify({ st: state.planLookup?.status, ct: state.planLookup?.detailStatus, m: state.planLookup?.message })}`); await new Promise((r) => setTimeout(r, 2)); } await context.__flush(); } };
  opened.push(h);
  return h;
}
/** Một lượt tra kế hoạch trả về `n` kế hoạch, tới lúc bắt đầu đọc chi tiết. */
async function lookup(h, n, payload = {}, { partial = false } = {}) {
  const started = await h.send('PLAN_LOOKUP', { province: 'Lâm Đồng', fromDate: '2026-07-07', toDate: '2026-10-05', ...payload });
  assert.equal(started.ok, true, started.message);
  const id = h.plan.id, records = Array.from({ length: n }, (_, i) => row(i)), total = partial ? n + 5 : n;
  assert.equal((await h.send('KQLCNT_RESULTS', { planId: id, mode: 'khlcnt', queryIndex: 0, pageIndex: 0, totalElements: total, totalPages: 1, records }, 77)).ok, true);
  assert.equal((await h.send('KQLCNT_RESULTS', { planId: id, mode: 'khlcnt', queryIndex: 0, pageIndex: 1, totalElements: total, totalPages: 1, records: [], done: true, partial }, 77)).ok, true);
  await h.send('KQLCNT_DONE', { planId: id, mode: 'khlcnt', queryIndex: 0, ok: true, partial }, 77);
  return id;
}

test('một lượt người dùng bấm chỉ tự đọc các kế hoạch mới nhất trong mức trang xin; danh sách vẫn đủ, phần còn lại ghi rõ là CHƯA ĐỌC GIÁ', async () => {
  const h = await harness();
  await lookup(h, 25, { detailLimit: 4 });
  await h.wait(() => h.plan.detailStatus === 'DONE', 'đọc xong đợt đầu');
  const plan = h.plan;
  assert.equal(h.calls.details.length, 4, 'mở đúng 4 trang chi tiết, không phải cả 25');
  assert.deepEqual(h.calls.details.map((d) => d.plan).sort(), [0, 1, 2, 3].map(planNo), 'đọc các kế hoạch phê duyệt mới nhất trước');
  assert.equal(plan.plans.length, 4);
  assert.equal(plan.insufficientPlans.length, 21);
  assert.equal(plan.detailUnread, 21);
  assert.equal(plan.status, 'PARTIAL', 'còn kế hoạch chưa đọc giá thì tổng giá chưa phải của cả phạm vi');
  assert.equal(plan.coverage.complete, true, 'DANH SÁCH đã lấy đủ');
  assert.equal(plan.listPartial, false);
  assert.match(plan.message, /Còn 21 kế hoạch chưa đọc giá từng gói\./);
  assert.ok(plan.insufficientPlans.every((p) => isUnreadKhlcntPlan(p, plan.criteria)), 'cả 21 kế hoạch đều là "khớp, chưa đọc giá"');
  assert.equal(h.calls.removed.length, 2, 'đóng đúng hai tab của phần đọc chi tiết');
  assert.equal(h.tabs.has(77), true, 'tab danh sách giữ nguyên');
});

test('không xin mức nào (bộ săn theo giờ hẹn): giữ mức cũ 200, danh sách nhỏ được đọc hết và kết thúc THÀNH CÔNG', async () => {
  const h = await harness();
  await lookup(h, 6);
  await h.wait(() => h.plan.detailStatus === 'DONE');
  assert.equal(h.calls.details.length, 6);
  assert.equal(h.plan.status, 'SUCCESS');
  assert.equal(h.plan.detailUnread, 0);
  assert.match(source, /const PLAN_DETAIL_MAX=200;/);
});

test('đọc thêm theo yêu cầu: chỉ đọc đúng kế hoạch được chọn; đọc hết thì lượt tra thành ĐẦY ĐỦ', async () => {
  const h = await harness(), id = await lookup(h, 9, { detailLimit: 3 });
  await h.wait(() => h.plan.detailStatus === 'DONE');
  const before = h.calls.details.length, waiting = h.plan.insufficientPlans.map((p) => p.key);
  assert.equal(waiting.length, 6);
  assert.deepEqual(await h.send('PLAN_DETAIL_MORE', { id, keys: [waiting[4]] }), { ok: true, total: 1 });
  await h.wait(() => h.plan.status !== 'RUNNING' && h.plan.insufficientPlans.length === 5, 'đọc một kế hoạch');
  assert.equal(h.calls.details.length, before + 1);
  assert.equal(`${h.calls.details.at(-1).plan}::00`, waiting[4]);
  assert.deepEqual(await h.send('PLAN_DETAIL_MORE', { id, keys: waiting }), { ok: true, total: 5 });
  await h.wait(() => h.plan.status !== 'RUNNING' && h.plan.insufficientPlans.length === 0, 'đọc hết');
  assert.equal(h.plan.status, 'SUCCESS');
  assert.equal(h.plan.partial, false);
  assert.equal(h.plan.plans.length, 9);
  assert.equal(h.plan.summary.packageCount, 9 * 6);
  assert.ok(h.plan.detailPace >= 0);
  // Mã lượt sai (người dùng vừa tra lượt khác ở nơi khác) hoặc không chọn gì: không đọc, có lời giải thích.
  assert.equal((await h.send('PLAN_DETAIL_MORE', { id: 'luot-khac', keys: waiting })).ok, false);
  assert.equal((await h.send('PLAN_DETAIL_MORE', { id, keys: [] })).ok, false);
});

test('câu báo lúc vừa có danh sách đếm đúng số kế hoạch người dùng đang thấy, không phải số bản ghi e-GP trả về', async () => {
  // e-GP có lúc trả cả kế hoạch ngoài tỉnh đã chọn; phần mềm loại chúng ngay. Câu báo mà đếm cả phần đã loại thì lệch với danh sách trên màn hình.
  const h = await harness({ automatic: false }), started = await h.send('PLAN_LOOKUP', { province: 'Lâm Đồng', fromDate: '2026-07-07', toDate: '2026-10-05', detailLimit: 2 });
  assert.equal(started.ok, true, started.message);
  const away = [5, 6, 7].map((i) => ({ ...row(i), locations: [{ provCode: '75', provName: 'Tỉnh Đồng Nai' }] })), records = [...[0, 1, 2, 3, 4].map(row), ...away], id = h.plan.id;
  for (const page of [{ pageIndex: 0, records }, { pageIndex: 1, records: [], done: true }]) assert.equal((await h.send('KQLCNT_RESULTS', { planId: id, mode: 'khlcnt', queryIndex: 0, totalElements: 8, totalPages: 1, ...page }, 77)).ok, true);
  assert.equal(h.plan.serverCount, 8); assert.equal(h.plan.insufficientPlans.length, 5);
  assert.equal(h.plan.message, 'Đã có danh sách 5 kế hoạch. Đang đọc giá từng gói của 2 kế hoạch gần đây nhất...');
});

test('đọc thêm giá trên kết quả của BỘ SĂN không phải một lượt săn mới: sổ của bộ săn giữ nguyên, không nhắn Telegram lần hai', async () => {
  const h = await harness(), saved = await h.send('SAVE_HUNT', { name: 'Kế hoạch Lâm Đồng', kind: 'plan', enabled: false, telegram: true, criteria: { province: 'Lâm Đồng' } });
  assert.equal(saved.ok, true, saved.message);
  const hunt = () => h.state.hunts[0], id = await lookup(h, 7, { huntId: h.state.hunts[0].id, detailLimit: 3 });
  await h.wait(() => h.plan.detailStatus === 'DONE' && hunt().lastCompletedJobId === id, 'lượt săn ghi sổ');
  const noted = hunt(); assert.equal(noted.lastStatus, 'PARTIAL');
  assert.deepEqual(await h.send('PLAN_DETAIL_MORE', { id, keys: h.plan.insufficientPlans.map((p) => p.key) }), { ok: true, total: 4 });
  await h.wait(() => h.plan.status === 'SUCCESS', 'đọc hết'); await new Promise((resolve) => setTimeout(resolve, 30));
  assert.deepEqual(hunt(), noted);
});

test('bộ đọc tự đóng tab của mình khi xong thì không bị hiểu là người dùng đóng; người dùng đóng giữa chừng thì có', async () => {
  const seen = []; let reader = null, next = 1;
  const plan = (i) => ({ key: planNo(i), planNo: planNo(i), sourceId: planId(i), version: '00', detailUrl: `https://muasamcong.mpi.gov.vn/web/guest/contractor-selection?id=${planId(i)}&planNo=${planNo(i)}&type=es-plan-project-p&step=khlcnt` });
  reader = createPlanDetailReader({ tabs: { create: async () => ({ id: next++ }),
    update: async (id, { url }) => { seen.push(['đang đọc', reader.ownsTab(id), reader.lostTab(id)]); const i = Number(new URL(url).searchParams.get('id').split('-').pop()); queueMicrotask(() => reader.accept(receipt(i, url), id, url)); },
    remove: async (id) => { seen.push(['tự dọn', reader.ownsTab(id), reader.lostTab(id)]); } } });
  assert.equal((await reader.run('a', [plan(1), plan(2)], async () => ({ ok: true }))).readCount, 2);
  assert.deepEqual(seen, [['đang đọc', true, true], ['đang đọc', true, true], ['tự dọn', true, false], ['tự dọn', true, false]]);
  assert.equal(reader.lostTab(1), false);
});

test('danh sách lấy CHƯA ĐỦ thì đọc hết giá vẫn là chưa đầy đủ', async () => {
  const h = await harness(), id = await lookup(h, 4, { detailLimit: 2 }, { partial: true });
  await h.wait(() => h.plan.detailStatus === 'DONE');
  assert.equal(h.plan.listPartial, true);
  await h.send('PLAN_DETAIL_MORE', { id, keys: h.plan.insufficientPlans.map((p) => p.key) });
  await h.wait(() => h.plan.status !== 'RUNNING' && h.plan.insufficientPlans.length === 0);
  assert.equal(h.plan.status, 'PARTIAL');
  assert.equal(h.plan.coverage.complete, false);
});

test('Dừng đọc: giữ phần đã có, không coi là lượt tra bị huỷ, đọc tiếp được', async () => {
  const h = await harness({ automatic: false }), id = await lookup(h, 8, { detailLimit: 5 });
  await h.wait(() => h.calls.details.length === 2, 'hai trang đầu');
  h.answer(h.calls.details[0].tab, h.calls.details[0].url);
  await h.wait(() => h.plan.plans.length === 1, 'trang đầu đọc xong');
  assert.deepEqual(await h.send('PLAN_DETAIL_PAUSE'), { ok: true, paused: true });
  const plan = h.plan;
  assert.equal(plan.status, 'PARTIAL');
  assert.equal(plan.cancelled, false);
  assert.equal(plan.plans.length, 1);
  assert.equal(plan.detailUnread, 7);
  assert.equal(h.reading(), false, 'dừng hẳn: không còn trang nào đang đọc');
  assert.equal([...h.tabs.keys()].length, 1, 'đóng hết tab chi tiết');
  assert.equal((await h.send('PLAN_DETAIL_MORE', { id, keys: [plan.insufficientPlans[0].key] })).ok, true);
  assert.deepEqual(await h.send('PLAN_DETAIL_PAUSE'), { ok: true, paused: true });
  assert.deepEqual(await h.send('PLAN_DETAIL_PAUSE'), { ok: true, paused: false }, 'không có gì đang đọc thì không đụng gì');
});

test('người dùng bấm một lượt tra mới trong lúc đang đọc giá: phần đọc giá nhường ngay, lượt mới chạy luôn', async () => {
  const h = await harness({ automatic: false }), first = await lookup(h, 8, { detailLimit: 5 });
  await h.wait(() => h.calls.details.length === 2);
  assert.equal(h.plan.status, 'RUNNING');
  const next = await h.send('PLAN_LOOKUP', { province: 'Lâm Đồng', keyword: 'hồ chứa nước', detailLimit: 5 });
  assert.equal(next.ok, true, next.message);
  assert.notEqual(h.plan.id, first);
  assert.equal(h.plan.criteria.keyword, 'hồ chứa nước');
  // Lượt "Tìm gói thầu" cũng không bị chặn.
  const other = await harness({ automatic: false }); await lookup(other, 8, { detailLimit: 5 });
  await other.wait(() => other.calls.details.length === 2);
  const search = await other.send('TBMT_SEARCH', { province: 'Lâm Đồng', focusTab: false });
  assert.equal(search.ok, true, search.message);
  assert.equal(other.plan.status, 'PARTIAL'); assert.equal(other.plan.detailUnread, 8);
  // Còn phần DANH SÁCH đang lấy dở thì vẫn được bảo vệ như trước: không cho lượt thứ hai chen vào.
  const busy = await harness(); assert.equal((await busy.send('PLAN_LOOKUP', { province: 'Lâm Đồng' })).ok, true);
  assert.equal((await busy.send('PLAN_LOOKUP', { province: 'Lâm Đồng', keyword: 'kênh' })).ok, false);
});

test('đóng tab: đóng tab chi tiết là "thôi đọc" (không đánh dấu cả loạt là lỗi); đóng tab danh sách khi danh sách đã xong thì không ảnh hưởng', async () => {
  const h = await harness({ automatic: false }); await lookup(h, 8, { detailLimit: 6 });
  await h.wait(() => h.calls.details.length === 2);
  await h.chrome.tabs.remove(77);
  await new Promise((r) => setTimeout(r, 30));
  assert.equal(h.plan.status, 'RUNNING', 'đóng tab danh sách: vẫn đọc tiếp');
  await h.chrome.tabs.remove(h.calls.details[0].tab);
  await h.wait(() => h.plan.status !== 'RUNNING', 'đóng tab chi tiết');
  assert.equal(h.plan.detailFailed, 0);
  assert.equal(h.plan.insufficientPlans.filter((p) => p.detailReadError).length, 0);
  assert.equal(h.plan.detailUnread, 8);
  // Mở lại trang (dọn lượt kẹt) không được chốt nhầm một đợt đang đọc thật.
  const again = await harness({ automatic: false }); await lookup(again, 6, { detailLimit: 6 });
  await again.wait(() => again.calls.details.length === 2); await again.chrome.tabs.remove(77);
  await again.send('RECONCILE_LOOKUPS');
  assert.equal(again.plan.status, 'RUNNING');
});

test('bản Safari: đọc từng trang một, tối đa 10 kế hoạch tự đọc, chờ người dùng ngơi tay, rời trang Kế hoạch là thôi', async (t) => {
  let page = 'plans.html', quiet = 10_000;
  globalThis.__GSCB_PACE__ = { quietFor: () => quiet, page: () => page, restMs: 0 };   // không nghỉ giữa hai trang: bài chạy nhanh
  t.after(() => { delete globalThis.__GSCB_PACE__; });
  const h = await harness({ automatic: false }); await lookup(h, 30, { detailLimit: 20, detailWhileOpen: true });
  await h.wait(() => h.calls.details.length === 1);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(h.calls.details.length, 1, 'chỉ một trang chi tiết mỗi lúc');
  assert.equal(h.plan.detailTotal, 10);
  quiet = 0;                                                  // người dùng đang cuộn, đang gõ
  h.answer(h.calls.details[0].tab, h.calls.details[0].url);
  await h.wait(() => h.plan.plans.length === 1);
  await new Promise((r) => setTimeout(r, 250));
  assert.equal(h.calls.details.length, 1, 'đang bấm thì chưa mở trang kế tiếp');
  quiet = 10_000;
  await h.wait(() => h.calls.details.length === 2, 'ngơi tay rồi mới đọc tiếp');
  page = 'search.html';                                       // người dùng sang trang khác
  h.answer(h.calls.details[1].tab, h.calls.details[1].url);
  await h.wait(() => h.plan.status !== 'RUNNING', 'rời trang thì chốt sổ');
  assert.equal(h.calls.details.length, 2);
  assert.equal(h.plan.plans.length, 2);
  assert.match(h.plan.message, /Đã thôi đọc vì trang Kế hoạch không còn mở; còn 28 kế hoạch chưa đọc giá từng gói\./);
});

test('bản Safari: bấm Dừng lúc phần đọc giá đang chờ ngơi tay rồi tra lượt khác NGAY — không bị từ chối vì "đang có lượt khác chạy"', async (t) => {
  // Lỗi bộ kịch bản Safari bắt được ngày 23/12/2026: bộ đọc còn chờ (tới một phút) nên vẫn giữ chỗ dù lượt tra đã dừng.
  globalThis.__GSCB_PACE__ = { quietFor: () => 0, page: () => 'plans.html', restMs: 700 };      // người dùng chạm liên tục: bộ đọc cứ chờ
  t.after(() => { delete globalThis.__GSCB_PACE__; });
  for (const stop of ['CANCEL_PLAN_LOOKUP', 'PLAN_DETAIL_PAUSE', null]) {
    const h = await harness({ automatic: false }); await lookup(h, 12, { detailLimit: 10, detailWhileOpen: true });
    await h.wait(() => h.reading() && h.plan.detailStatus === 'READING', 'phần đọc giá bắt đầu'); await new Promise((r) => setTimeout(r, 40));
    assert.equal(h.calls.details.length, 0, 'đang chờ, chưa mở trang nào');
    if (stop) assert.equal((await h.send(stop)).ok, true);
    const began = Date.now(), next = await h.send('WINNER_LOOKUP', { taxCode: '5800000111' });
    assert.equal(next.ok, true, `${stop || 'bấm thẳng lượt mới'}: ${next.message}`); assert.ok(Date.now() - began < 1500, `${Date.now() - began} ms`);
    assert.equal(h.reading(), false); assert.equal(h.plan.insufficientPlans.length, 12, 'danh sách kế hoạch vẫn còn'); assert.equal(h.tabs.size, 1, 'đã đóng tab của phần đọc giá');
  }
});

test('mở phần mềm trên iPad không tự quét e-GP dù máy có lưu bộ lọc và lượt quét gần nhất đã cũ; tự chọn ở Cấu hình thì chạy; Chrome như trước', async (t) => {
  // Đo 23/12/2026 (nhân Safari, 4.25.5): chỉ mở phần mềm, chưa chọn gì, đã tự tải trang e-GP và gửi 4 yêu cầu tìm.
  t.after(() => { delete globalThis.__GSCB_PACE__; });
  const template = { id: 'loc-1', name: 'Bộ lọc', url: 'https://muasamcong.mpi.gov.vn/o/egp-portal-contractor-selection-v2/services/smart/search', method: 'POST', body: '[{"pageSize":10,"pageNumber":0,"query":[]}]' };
  for (const [name, safari, settings, expected] of [['Safari, chưa ai chọn', true, {}, false], ['Safari, đã tự chọn', true, { autoScanChosen: true }, true], ['Chrome', false, {}, true]]) {
    if (safari) globalThis.__GSCB_PACE__ = { quietFor: () => 1e9, page: () => 'home.html', restMs: 0 }; else delete globalThis.__GSCB_PACE__;
    for (const how of ['startup', 'daily']) {
      const h = await harness({ initial: { settings: { ...DEFAULT_SETTINGS, ...settings }, searchTemplate: template, searchTemplates: [template], runs: [], provinceCatalog: { fetchedAt: new Date().toISOString(), provinces: [], wardsByProvince: {} } } });
      if (how === 'startup') for (const fn of h.chrome.runtime.onStartup.listeners) await fn(); else for (const fn of h.chrome.alarms.onAlarm.listeners) await fn({ name: 'gscb-daily' });
      await new Promise((resolve) => setTimeout(resolve, 60));
      assert.equal(Boolean(h.state.activeRun || (h.state.runs || []).length), expected, `${name} — ${how === 'startup' ? 'lúc mở' : 'báo thức hằng ngày'}`);
      if (how === 'startup') assert.equal(h.alarms.has('gscb-daily'), expected, `${name}: báo thức hằng ngày`);
    }
  }
});

test('kế hoạch CHƯA ĐỌC GIÁ khác kế hoạch THIẾU DỮ LIỆU', () => {
  const criteria = { province: 'Tỉnh Lâm Đồng', provinces: ['68', '703'], fromDate: '2026-07-07', toDate: '2026-10-05' };
  const classify = (record, extra = {}) => { const c = classifyPlansByCriteria([normalizeKhlcntPlan(record)], { ...criteria, ...extra }); return { plan: c.insufficient[0] || c.match[0] || c.outOfRange[0], criteria: { ...criteria, ...extra } }; };
  const unread = (record, extra) => { const { plan, criteria: c } = classify(record, extra); return isUnreadKhlcntPlan(plan, c); };
  assert.equal(unread(row(1)), true, 'chỉ thiếu giá từng gói');
  assert.equal(unread(row(1), { category: 'XL' }), true, 'e-GP ghi kế hoạch có gói Xây lắp, chưa biết gói nào: vẫn là chưa đọc');
  assert.equal(unread(row(1), { category: 'HH' }), false, 'kế hoạch không có lĩnh vực Hàng hoá');
  // 4.26.0: danh sách e-GP ghi đủ các mức giá, nên biết ngay kế hoạch CÓ gói trong khoảng hay không; không ghi thì vẫn chưa thể nói là khớp.
  assert.equal(unread(row(1), { minPrice: 1e9 }), true, 'danh sách cho thấy có gói từ 1 tỷ: khớp, chỉ chưa biết là gói nào');
  assert.equal(classify(row(1), { minPrice: 1e12 }).plan.filterState, 'OUT_OF_RANGE', 'không gói nào từ 1.000 tỷ: loại ngay, khỏi mở trang chi tiết');
  assert.equal(unread({ ...row(1), bidPrice: [1e9] }, { minPrice: 1e9 }), false, 'số giá khác số gói thì không dùng danh sách để kết luận');
  assert.equal(unread({ ...row(1), decisionDate: null }), false, 'thiếu ngày phê duyệt là thiếu dữ liệu thật');
  assert.equal(unread({ ...row(1), locations: [] }), false, 'thiếu địa bàn là thiếu dữ liệu thật');
  const { plan } = classify(row(1));
  assert.equal(isUnreadKhlcntPlan({ ...plan, detailReadError: 'e-GP không trả lời' }, criteria), false, 'đã đọc mà hỏng thì nằm ở nhóm riêng kèm lý do');
  assert.equal(isUnreadKhlcntPlan({ ...plan, sourceId: '' }, criteria), false, 'không có đường tới trang chi tiết');
  assert.equal(isUnreadKhlcntPlan(null), false);
});

test('Excel có cả kế hoạch chưa đọc giá: đủ tên gói, cột giá trống, ghi rõ; tổng giá không bị cộng khống', async () => {
  const h = await harness(); await lookup(h, 5, { detailLimit: 2 });
  await h.wait(() => h.plan.detailStatus === 'DONE');
  const outputs = [], runtime = createExportRuntime({ getState: async () => clone({ planLookup: h.plan }), stamp: () => 'thu', numOrNull: (v) => (v == null || v === '' ? null : Number(v)), downloadXlsx: async (name, spec) => { outputs.push(spec); return 1; } });
  await runtime.exportPlansCsv({});
  const sheet = outputs[0].sheets.find((s) => s.sheetName === 'Kế hoạch LCNT'), blank = sheet.rows.filter((r) => r.packagePrice === null);
  assert.equal(new Set(sheet.rows.map((r) => r.planNoStand)).size, 5, 'đủ 5 kế hoạch như trên màn hình');
  assert.equal(sheet.rows.length, 5 * 6);
  assert.equal(blank.length, 3 * 6);
  assert.ok(blank.every((r) => /Chưa đọc giá từng gói/.test(r.note)));
  assert.ok(sheet.rows.filter((r) => r.packagePrice !== null).every((r) => !/Chưa đọc/.test(r.note)));
  assert.ok(outputs[0].exportInfo.notes.some((note) => /^3 kế hoạch chưa đọc giá của đúng từng gói/.test(note)));
  // 4.26.0: chưa đọc trang chi tiết thì tổng giá và gói lớn nhất vẫn có, lấy từ các mức giá của danh sách (bản chụp thật PL2600333000).
  assert.ok(sheet.rows.every((r) => r.planTotal === 755_279_980_854 && r.planMax === 744_649_682_068));
});
