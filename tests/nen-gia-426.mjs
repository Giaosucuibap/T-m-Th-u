/* Khung chạy NGUYÊN tệp background.js với các mô-đun thật, Chrome là giả, e-GP là bộ tìm giả biết lọc (tools/test/mock-goi-y.mjs).
 * Dùng chung cho các bài kiểm của 4.26.0. Không mở trình duyệt, không gọi mạng. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { webcrypto } from 'node:crypto';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';

/* Các mô-đun thật (lib/areas.js…) dùng `fetch` của Node chứ không phải của khung giả: chặn ở ĐÂY thì không bài nào lỡ gọi ra mạng được. */
const botServers = new Map();          // Telegram giả đang chạy, theo token (4.29.0): tools/test/mock-telegram.mjs
let agentNow = null;                   // Agent giả của e-GP (4.33.0): {fetch(url, init) → Response}. Bài nào truyền `agent` thì lệnh gọi http://localhost:1234 của bài đó tới đây.
globalThis.fetch = async (url, init) => {
  const [, token] = decodeURIComponent(String(url)).match(/^https:\/\/api\.telegram\.org\/bot([^/]+)\//) || [], server = token === '0' ? [...botServers.values()].at(-1) : token ? botServers.get(token) : null;   // bot0: phép thử "có tới được Telegram không"
  if (server) return server.fetch(String(url), init);
  if (agentNow && String(url).startsWith('http://localhost:1234/')) return agentNow.fetch(String(url), init);
  throw Error(`Kiểm thử không được gọi mạng: ${String(url).slice(0, 80)}`);
};

const extension = new URL('../GiaoSuCuiBap/', import.meta.url);
export const source = fs.readFileSync(new URL('background.js', extension), 'utf8').replace(/\r\n/g, '\n');
const manifest = JSON.parse(fs.readFileSync(new URL('manifest.json', extension), 'utf8'));
const bindings = {};
for (const match of source.matchAll(/^import\s*\{([^}]+)\}\s*from\s*['"]([^'"]+)['"];?/gm)) {
  const exports = await import(new URL(match[2], extension));
  for (const spec of match[1].split(',')) { const [name, local = name] = spec.trim().split(/\s+as\s+/); bindings[local] = exports[name]; }
}
const executable = source.replace(/^import\s*\{[^}]+\}\s*from\s*['"][^'"]+['"];?/gm, '');
const clone = (value) => (value === undefined ? undefined : structuredClone(value));
const event = () => { const listeners = []; return { listeners, addListener(fn) { listeners.push(fn); }, removeListener(fn) { const i = listeners.indexOf(fn); if (i >= 0) listeners.splice(i, 1); } }; };
const foldName = (name) => name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
const province = (code, name, status = 1) => ({ code, name, fold: foldName(name), status, current: status === 1 });
export const PROVINCES = [province('68', 'Tỉnh Lâm Đồng'), province('75', 'Thành phố Đồng Nai'), province('51', 'Tỉnh Quảng Ngãi'), province('703', 'Tỉnh Lâm Đồng', 0), province('720', 'Tỉnh Đắk Nông', 0), province('721', 'Tỉnh Bình Thuận', 0)];

/**
 * @param {{search?:(query:object,payload:object)=>object[], fail?:(payload:object,index:number)=>string|undefined, hold?:(payload:object,index:number)=>boolean, lose?:(payload:object,index:number)=>boolean|'schema', detail?:(url:URL)=>object, initial?:object, pageSize?:number}} options
 *   telegram: Telegram giả (createTelegram); không có thì mọi lệnh gọi Telegram đều bị chặn như mọi lệnh gọi mạng khác;
 *   page: (url) => câu trả lời mà trang chi tiết gói tự gọi khi được mở (expose/contractor-input-result/get), hoặc null khi trang im lặng: có thì mỗi tab mở tới e-GP gửi về nền đúng tin
 *   EGP_ATTACHMENTS như content.js vẫn gửi (4.33.0);
 *   agent: Agent giả của e-GP ({fetch}); có thì chrome.downloads giả hỏi nó để biết tệp tải về nặng bao nhiêu, kiểu gì · askSave: Chrome đang bật "hỏi vị trí lưu từng tệp" (4.33.0);
 *   search: e-GP giả; fail: trả câu báo lỗi thì lượt hỏi đó hỏng; hold: true thì KHÔNG trả lời (e-GP im lặng); lose: true thì trang cuối về mà không xác nhận được là đã đủ (e-GP đổi tổng số giữa chừng), 'schema' thì báo có bản ghi sai cấu trúc; detail: nội dung trang chi tiết kế hoạch.
 */
export async function background({ search = () => [], fail = () => '', hold = () => false, lose = () => false, detail = null, initial = {}, telegram = null, agent = null, askSave = false, page = null } = {}) {
  if (telegram) botServers.set(telegram.token, telegram);
  agentNow = agent;
  let state = clone({ settings: { ...DEFAULT_SETTINGS, readOnlyMode: false }, provinceCatalog: { fetchedAt: new Date().toISOString(), provinces: PROVINCES, wardsByProvince: {} }, ...initial });
  const calls = { dispatched: [], details: [], notifications: [], told: [], downloads: [], sets: [], cancelled: [], shown: [], opened: [], acquired: [] }, alarms = new Map(), errors = [], saved = new Map(); let nextDownload = 0;
  /**
   * chrome.downloads giả (4.33.0 làm đủ để lib/chrome-agent.js chạy được): tệp của Agent thì hỏi Agent giả để biết nặng bao nhiêu, kiểu gì; tệp `data:` thì coi như ghi xong ngay.
   * `askSave`: lượt tải của Agent đứng ở in_progress, chưa có tên tệp đích, y như khi Chrome bật hộp hỏi chỗ lưu.
   */
  const downloads = { async download(args) {
    calls.downloads.push(clone(args)); const id = ++nextDownload, url = String(args.url || ''), fromAgent = url.startsWith('http://localhost:1234/');
    let item = { id, state: 'complete', filename: `C:\\Users\\An Binh\\Downloads\\${String(args.filename || 'tep').replaceAll('/', '\\')}`, fileSize: url.startsWith('data:') ? Math.round(url.length * 0.75) : 0, mime: (url.match(/^data:([^;,]+)/) || [])[1] || '', exists: true, danger: 'safe' };
    if (fromAgent && agent) {
      try { const res = await agent.fetch(url, {}), size = (await res.arrayBuffer()).byteLength; item = res.ok ? { ...item, fileSize: size, mime: String(res.headers.get('content-type') || '').split(';')[0] } : { ...item, state: 'interrupted', error: res.status === 403 ? 'SERVER_FORBIDDEN' : 'SERVER_BAD_CONTENT', filename: '' }; }
      catch { item = { ...item, state: 'interrupted', error: 'NETWORK_FAILED', filename: '' }; }
    }
    if (askSave && fromAgent && item.state === 'complete') item = { ...item, state: 'in_progress', filename: '' };
    saved.set(id, item); return id;
  }, async search({ id }) { return saved.has(id) ? [clone(saved.get(id))] : []; }, async erase({ id }) { saved.delete(id); return [id]; }, async removeFile(id) { if (saved.has(id)) saved.get(id).exists = false; },
  async cancel(id) { calls.cancelled.push(id); if (saved.has(id)) Object.assign(saved.get(id), { state: 'interrupted', error: 'USER_CANCELED' }); }, async show(id) { calls.shown.push(id); }, async showDefaultFolder() { calls.shown.push(null); } };
  const tabs = new Map([[77, { id: 77, status: 'complete', url: 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection' }]]);
  let nextTab = 200;
  const runtime = { id: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa', getURL: (p) => `chrome-extension://aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa/${p}`, getManifest: () => clone(manifest), onMessage: event(), onInstalled: event(), onStartup: event() };
  const chrome = { runtime,
    storage: { local: { async get(keys) {
      if (keys == null) return clone(state); if (typeof keys === 'string') return clone({ [keys]: state[keys] });
      if (Array.isArray(keys)) return clone(Object.fromEntries(keys.map((k) => [k, state[k]])));
      return clone(Object.fromEntries(Object.entries(keys).map(([k, fallback]) => [k, Object.hasOwn(state, k) ? state[k] : fallback])));
    }, async set(patch) { calls.sets.push(Object.keys(patch)); state = { ...state, ...clone(patch) }; }, async remove(keys) { for (const k of [].concat(keys)) delete state[k]; }, async clear() { state = {}; }, async setAccessLevel() {} } },
    alarms: { onAlarm: event(), async create(name, value) { alarms.set(name, { name, ...clone(value) }); }, async clear(name) { return alarms.delete(name); }, async get(name) { return clone(alarms.get(name)); }, async getAll() { return clone([...alarms.values()]); }, async clearAll() { alarms.clear(); } },
    notifications: { onClicked: event(), onButtonClicked: event(), async create(...args) { calls.notifications.push(args); } }, downloads, commands: { onCommand: event() },
    tabs: { onRemoved: event(), onUpdated: event(), async query() { return clone([...tabs.values()].filter((t) => t.url.startsWith('https://muasamcong.mpi.gov.vn/'))); },
      async get(id) { if (!tabs.has(id)) throw Error('No tab'); return clone(tabs.get(id)); },
      async create(args) { const tab = { id: ++nextTab, status: 'complete', ...clone(args) }; tabs.set(tab.id, tab); calls.opened.push(String(args.url || ''));
        const answer = page && /^https:\/\/muasamcong\./.test(args.url || '') ? page(args.url) : null; if (answer) setImmediate(() => { send('EGP_ATTACHMENTS', { url: args.url, payload: answer }, tab.id, args.url).catch((error) => errors.push(error)); });
        return clone(tab); },
      async update(id, args) { if (!tabs.has(id)) throw Error(`No tab with id: ${id}.`); const tab = { ...tabs.get(id), ...clone(args) }; tabs.set(id, tab);
        if (detail && /step=khlcnt/.test(args.url || '')) { const url = new URL(args.url); calls.details.push(url.searchParams.get('planNo')); queueMicrotask(() => { send('KHLCNT_DETAIL', { url: args.url, ...detail(url) }, id, args.url).catch((error) => errors.push(error)); }); }
        return clone(tab); },
      async remove(id) { if (tabs.delete(id)) for (const fn of chrome.tabs.onRemoved.listeners) await fn(id, {}); },
      async sendMessage(id, message) { calls.told.push(clone({ id, message })); return { ok: true }; } } };
  async function send(type, payload = {}, tabId = null, url = '') {
    const sender = tabId == null ? { id: runtime.id, url: runtime.getURL('discover.html') } : { id: runtime.id, url: url || tabs.get(tabId)?.url, tab: { id: tabId, url: url || tabs.get(tabId)?.url } };
    return new Promise((resolve) => runtime.onMessage.listeners[0]({ type, payload: clone(payload) }, sender, (value) => resolve(clone(value))));
  }
  /** Tab e-GP: nhận một lượt hỏi, trả từng trang 50 bản ghi rồi báo xong, đúng trình tự của content.js. */
  async function serve(tabId, payload, index) {
    const base = { planId: payload.id, mode: payload.mode, queryIndex: payload.queryIndex }, problem = fail(payload, index);
    if (hold(payload, index)) return;
    if (problem) { await send('KQLCNT_DONE', { ...base, ok: false, message: problem }, tabId); return; }
    const rows = search(payload.query, payload), size = payload.pageSize || 50, pages = Math.ceil(rows.length / size), read = Math.min(pages, payload.maxPages || pages), totals = { totalElements: rows.length, totalPages: pages };
    for (let page = 0; page < read; page++) { const reply = await send('KQLCNT_RESULTS', { ...base, pageIndex: page, ...totals, records: clone(rows.slice(page * size, (page + 1) * size)) }, tabId); if (!reply?.ok) return; }
    const lost = lose(payload, index) ? 'Tổng số trên e-GP đổi trong lúc đọc.' : '';
    const last = await send('KQLCNT_RESULTS', { ...base, pageIndex: read, ...(lost ? { totalElements: null, totalPages: null } : totals), ...(lose(payload, index) === 'schema' ? { ...totals, schemaIssue: true, failureReason: 'Có bản ghi e-GP sai cấu trúc.' } : {}), records: [], done: true, ...(pages > read ? { capped: true } : {}) }, tabId);
    if (last?.ok && lost) { await send('KQLCNT_DONE', { ...base, ok: false, message: lost }, tabId); return; }
    if (last?.ok) await send('KQLCNT_DONE', { ...base, ok: true, ...(pages > read ? { partial: true, capped: true } : {}) }, tabId);
  }
  const context = vm.createContext({ ...bindings, chrome, console, Date, URL, URLSearchParams, TextEncoder, TextDecoder, AbortController, Blob, setTimeout, clearTimeout, setInterval, clearInterval, structuredClone, crypto: webcrypto,
    btoa: (v) => Buffer.from(v, 'binary').toString('base64'), atob: (v) => Buffer.from(v, 'base64').toString('binary'), fetch: async () => { throw Error('All network disabled'); },
    __acquired: (active) => { calls.acquired.push(Boolean(active)); },
    __egress: async (tabId, payload) => { const index = calls.dispatched.push(clone({ tabId, ...payload })) - 1; setImmediate(() => { serve(tabId, clone(payload), index).catch((error) => errors.push(error)); }); return { ok: true }; } });
  vm.runInContext(`${executable}\nensureEgpSearchTab=async(active)=>{__acquired(active);return {id:77,status:"complete"};};dispatchLookupToTab=__egress;globalThis.__flush=async()=>{await storageQueue;};globalThis.__forget=()=>pendingKqlcntDoneByTab.clear();`, context);
  await new Promise((resolve) => setImmediate(resolve)); await context.__flush();
  /** Báo thức tới giờ. */
  const alarm = async (name) => { for (const fn of chrome.alarms.onAlarm.listeners) await fn({ name }); };
  return { send, serve, calls, alarms, alarm, tabs, chrome, forget: () => context.__forget(), get state() { return clone(state); }, set: (patch) => { state = { ...state, ...clone(patch) }; }, get job() { return clone(state.discover); }, get data() { return clone(state.discoverData); },
    async wait(predicate, what = 'trạng thái mong đợi', ms = 8000) { const until = Date.now() + ms; while (!predicate()) { if (errors.length) throw errors[0]; assert.ok(Date.now() < until, `hết hạn chờ ${what}: ${JSON.stringify({ st: state.discover?.status, qi: state.discover?.qi, m: state.discover?.message, asked: calls.dispatched.length })}`); await new Promise((resolve) => setTimeout(resolve, 5)); } if (errors.length) throw errors[0]; },
    async settled() { await this.wait(() => state.discover && state.discover.status !== 'RUNNING' && (state.discover.kept || !['SUCCESS', 'PARTIAL'].includes(state.discover.status)), 'lượt tìm kết thúc'); await context.__flush(); return clone(state.discover); } };
}
