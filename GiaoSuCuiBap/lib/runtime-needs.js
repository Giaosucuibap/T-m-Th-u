/* ============================================================================
 *  HỒ SƠ MỜI THẦU ĐÒI GÌ — phần chạy ở nền (4.31.0)
 *
 *  Xếp hàng đọc Chương III của từng gói (lib/hsmt-reader.js mở trang), bóc yêu cầu (lib/pdf-text.js, lib/chapter3.js), cất vào sổ `hsmtNeeds` theo mã thông báo mời thầu. Đọc rồi thì lần
 *  sau mở ra là thấy ngay, không hỏi e-GP nữa; hồ sơ được sửa đổi (phiên bản mới) thì màn hình mời đọc lại.
 *
 *  CHỈ ĐỌC KHI NGƯỜI DÙNG BẤM. Đang có lượt tìm nào chạy thì chờ; người dùng bấm tìm giữa chừng thì nhường. Ba gói liền không vào được Chương III thì dừng cả hàng và nói ra, không mở
 *  tiếp chục trang vô ích.
 *
 *  Ba đường dự phòng khi máy không tự vào được: dán đường dẫn trang Chương III, dán phần chữ, nạp tệp PDF tải từ e-GP. Trên máy tính, người dùng tự mở Chương III thì máy cũng nhớ hộ.
 * ========================================================================== */
import { readPdf } from './pdf-text.js';
import { readNeeds } from './chapter3.js';
import { createHsmtReader, learnRoute, plainUrl, viewerLike, PROBLEM } from './hsmt-reader.js';
import { isEgpUrl } from './egp-host.js';
import { normalizeCapability } from './capability.js';
import { asksOf } from './needs-fit.js';
import { demandOf } from './resources.js';

export const NEEDS_KEY = 'hsmtNeeds', META_KEY = 'hsmtMeta', TRACE_KEY = 'hsmtTrace', NEEDS_KEPT = 300, QUEUE_MAX = 30, GIVE_UP = 3;
const TRACE_KEPT = 160, YIELDS_MAX = 5;
const fold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/\s+/g, ' ').trim();
export const noticeNo = (value) => String(value ?? '').match(/\bIB\d{6,}\b/i)?.[0].toUpperCase() || '';
const versionOf = (value) => { const digits = String(value ?? '').match(/^\d{1,3}$/)?.[0]; return digits ? digits.padStart(2, '0') : ''; };

/** Những dòng ở trang gói thầu giúp biết gói này là gì. Nhãn của e-GP có khi thêm bớt vài chữ nên so phần đầu. */
const FACT_LABELS = [['project', /^ten du an/], ['kind', /^loai (?:va cap )?cong trinh/], ['place', /^dia diem thuc hien/], ['days', /^thoi gian thuc hien/], ['bond', /^so tien (?:dam bao|bao dam)|^gia tri (?:dam bao|bao dam)/], ['fund', /nguon von/], ['contract', /^loai hop dong/], ['method', /^phuong thuc/], ['lots', /nhieu phan/], ['valid', /^hieu luc ho so/]];
export function pickFacts(raw) {
  const out = {}; for (const [label, value] of Object.entries(raw || {})) { const name = fold(label), hit = FACT_LABELS.find(([key, test]) => !out[key] && test.test(name)); if (hit && String(value).trim()) out[hit[0]] = String(value).trim().slice(0, 300); } return Object.keys(out).length ? out : null;
}
const bytesOf = (base64) => { const raw = atob(base64), out = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out; };
/** Tài liệu không có bảng tiêu chuẩn năng lực nhưng có bảng nhân sự chủ chốt hoặc thiết bị thi công (4.35.0): giữ hai bảng đó để ghép vào bản đã đọc. */
const crewOf = (needs) => (needs.staff.length || needs.gear.length ? { staff: needs.staff, gear: needs.gear, staffCut: Boolean(needs.staffCut), gearCut: Boolean(needs.gearCut) } : null);
/** Tệp hoặc chữ → yêu cầu. Trả {needs} hoặc {needs:null, crew, problem, note}. */
export async function parseDoc({ kind, data = '', blocks = [], text = '' }) {
  if (kind === 'pdf') { const pdf = await readPdf(bytesOf(data)); if (!pdf.ok) return { needs: null, problem: pdf.problem, note: `${pdf.pages || 0} trang` }; const needs = readNeeds(pdf); return needs.ok ? { needs, note: `${pdf.pages} trang` } : { needs: null, crew: crewOf(needs), problem: 'khong-co-muc', note: `${pdf.pages} trang, ${pdf.text.length} chữ` }; }
  const needs = readNeeds({ blocks, text }); return needs.ok ? { needs } : { needs: null, crew: crewOf(needs), problem: 'khong-co-muc', note: `${text.length} chữ` };
}

const STAGE = { 'mo-trang': 'mo', 'trang-len': 'mo', 'mo-the': 'tim', bam: 'tim', 'co-dia-chi': 'chuong', 'co-noi-dung': 'doc' };
/** Lỗi do đường vào trang, gói nào cũng vậy; khác với lỗi của riêng một gói (ảnh quét, có mật khẩu). */
const STRUCTURAL = new Set(['trang-khong-len', 'khong-thay-chuong', 'khong-co-noi-dung', 'khong-co-muc']);

/**
 * @param {{store:object, withLock:Function, tabs:object, ready:(stopped:()=>boolean, waiting:()=>void)=>Promise<boolean>, busy?:()=>Promise<boolean>, readSettings:()=>Promise<object>, readBook:()=>Promise<object>, readContracts:()=>Promise<object[]>,
 *   shared?:()=>boolean, version?:string, limits?:object, now?:()=>number}} deps
 *   ready: chờ tới lượt mở trang e-GP, gọi `waiting()` khi còn lượt tra khác đang chạy; false khi `stopped()` · shared: trang e-GP chạy chung luồng với giao diện (Safari) · session: chỗ nhớ tới khi tắt trình duyệt, để dọn tab bỏ lại
 */
export function createNeedsRuntime({ store, withLock, tabs, session = null, ready = async () => true, readSettings, readBook, readContracts, shared = () => false, version = '', limits = {}, now = Date.now }) {
  const boot = Math.random().toString(36).slice(2, 8); let count = 0, book = null;
  const touch = () => { count++; }, stamp = () => new Date(now()).toISOString();
  const read = async () => (book ||= (await store.get({ [NEEDS_KEY]: {} }))[NEEDS_KEY] || {}), meta = async () => (await store.get({ [META_KEY]: {} }))[META_KEY] || {};
  const setMeta = (patch) => withLock(async () => { await store.set({ [META_KEY]: { ...(await meta()), ...patch } }); });
  /** Cất một gói. Sổ đầy thì bỏ những gói đọc lâu nhất. Lần đọc hỏng không xoá yêu cầu đã đọc được trước đó của đúng phiên bản ấy. */
  const put = (no, entry) => withLock(async () => {
    const all = await read(), had = all[no], keep = !entry.needs && had?.needs && (!entry.version || !had.version || had.version === entry.version) ? { needs: had.needs, via: had.via, at: had.at, triedAt: entry.at } : {}, one = { ...entry, facts: entry.facts || had?.facts || null, ...keep };
    const list = Object.entries({ ...all, [no]: one }).sort(([, a], [, b]) => (Date.parse(b.triedAt || b.at) || 0) - (Date.parse(a.triedAt || a.at) || 0)).slice(0, NEEDS_KEPT); book = Object.fromEntries(list); await store.set({ [NEEDS_KEY]: book }); touch(); return one;
  });

  /* ------------------------------------------------------------------ ghi chẩn đoán --- */
  let trace = []; const flush = () => withLock(async () => { if (!trace.length) return; const add = trace; trace = []; const { [TRACE_KEY]: kept = [] } = await store.get({ [TRACE_KEY]: [] }); await store.set({ [TRACE_KEY]: [...(Array.isArray(kept) ? kept : []), ...add].slice(-TRACE_KEPT) }); });
  /** Chữ để người dùng chép gửi người bảo trì. Chỉ có mã gói, đường dẫn đã che mã, tên nút đã bấm: không có dữ liệu công ty. */
  async function traceText() {
    await flush(); const { [TRACE_KEY]: kept = [] } = await store.get({ [TRACE_KEY]: [] }), info = await meta(), clock = (at) => new Date(at + 7 * 3_600_000).toISOString().slice(5, 19).replace('T', ' ');
    return { ok: true, text: [`Đọc hồ sơ mời thầu, bản ${version}, ${shared() ? 'Safari' : 'Chrome'}. Đọc được ${info.done || 0} gói, hỏng ${info.failed || 0} lần. Đường tắt: ${info.route ? info.route.path.map((one) => (typeof one === 'string' ? one : `{${one.from}}`)).join('/') : 'chưa có'}.`, ...kept.map((one) => `${clock(one.at)} ${one.no} ${one.name}${one.detail ? `: ${one.detail}` : ''}`)].join('\n').slice(-30_000) };
  }

  /* ------------------------------------------------------------------ hàng chờ --- */
  let queue = [], job = { running: false, no: '', stage: '', done: 0, failed: 0, total: 0, note: '' }, working = null, yields = 0;
  const set = (patch) => { job = { ...job, ...patch }; touch(); };
  const reader = createHsmtReader({ tabs, parse: parseDoc, limits, now, onTab: (id) => { void session?.set({ hsmtTab: id }).catch(() => {}); }, onStep: (step) => { trace.push(step); if (step.no === job.no && STAGE[step.name] && STAGE[step.name] !== job.stage) set({ stage: STAGE[step.name] }); } });
  async function work() {
    let missed = 0;
    try {
      while (queue.length) {
        const one = queue[0], gone = () => queue[0] !== one; set({ running: true, no: one.no, stage: 'cho' });
        if (!await ready(gone, () => { if (job.stage !== 'doi') set({ stage: 'doi' }); })) { if (gone()) continue; queue.shift(); set({ failed: job.failed + 1 }); continue; } if (gone()) continue;
        const { route = null } = await meta(), got = await reader.read({ no: one.no, url: one.url, route: one.route || route, needFacts: one.needFacts });
        // Nhường: chờ một nhịp cho lượt tìm vừa bấm kịp ghi là đang chạy, rồi `ready` chờ nó xong.
        if (!got.ok && got.problem === 'nhuong' && !gone() && ++yields <= YIELDS_MAX) { set({ stage: 'cho' }); await new Promise((resolve) => setTimeout(resolve, limits.giveWay ?? 1500)); continue; }
        const cancelled = gone(); if (!cancelled) queue.shift(); await settle(one, got, route); await flush().catch(() => {});
        if (cancelled) continue; set(got.ok ? { done: job.done + 1 } : { failed: job.failed + 1 });
        missed = got.ok || !STRUCTURAL.has(got.problem) ? 0 : missed + 1;
        if (missed >= GIVE_UP && queue.length) { set({ note: `${missed} gói liền không vào được Chương III nên máy dừng, không mở thêm.`, total: job.total - queue.length }); queue = []; }
      }
    } finally { working = null; yields = 0; await reader.close(); set({ running: false, no: '', stage: '' }); }
  }
  async function settle(one, got, route) {
    const facts = pickFacts(got.facts), base = { no: one.no, version: one.version, at: stamp(), via: one.link ? 'duong-dan' : 'egp', facts }, info = await meta();
    if (got.ok) { const learnt = got.route || (got.steps.some((step) => step.name === 'duong-tat-khong-ra') ? null : route); await put(one.no, { ...base, needs: got.needs, problem: '' }); await setMeta({ done: (info.done || 0) + 1, route: learnt, routeMissed: 0, lastDone: stamp() }); return; }
    if (['dung', 'nhuong'].includes(got.problem)) return;
    await put(one.no, { ...base, needs: null, problem: got.problem, note: got.note || '' });
    const missed = got.steps.some((step) => step.name === 'duong-tat-khong-ra') ? (info.routeMissed || 0) + 1 : info.routeMissed || 0; await setMeta({ failed: (info.failed || 0) + 1, routeMissed: missed, ...(missed >= GIVE_UP ? { route: null, routeMissed: 0 } : {}) });
  }
  const wake = () => { working ||= work().catch(() => {}); };
  /** Xếp các gói vào hàng. `items`: [{no, version, url, known: đã biết tên dự án chưa}] */
  async function enqueue({ items = [], front = false } = {}) {
    const had = new Set(queue.map((one) => one.no)), add = [];
    for (const raw of Array.isArray(items) ? items : []) { const no = noticeNo(raw?.no), url = String(raw?.url || ''); if (!no || had.has(no) || add.length + queue.length >= QUEUE_MAX) continue; if (!isEgpUrl(url) || !new URL(url).searchParams.get('notifyNo')) { await put(no, { no, version: versionOf(raw.version), at: stamp(), via: '', needs: null, facts: null, problem: 'khong-co-trang', note: '' }); continue; } had.add(no); add.push({ no, version: versionOf(raw.version), url, needFacts: raw.known !== true, link: raw.link === true, route: raw.route || null }); }
    if (!add.length) return { ok: false, message: queue.length >= QUEUE_MAX ? `Mỗi lượt đọc tối đa ${QUEUE_MAX} gói.` : 'Gói này đang được đọc hoặc chưa có trang trên e-GP.' };
    if (!job.running) job = { running: true, no: '', stage: 'cho', done: 0, failed: 0, total: 0, note: '' };
    queue = front && queue.length ? [queue[0], ...add, ...queue.slice(1)] : [...queue, ...add]; set({ total: job.total + add.length }); wake(); return { ok: true, added: add.length };
  }
  function cancel({ no = '' } = {}) {
    const one = noticeNo(no), hit = one ? queue.filter((row) => row.no === one) : [...queue]; if (!hit.length) return { ok: true, stopped: 0 };
    const active = hit.includes(queue[0]); queue = queue.filter((row) => !hit.includes(row)); set({ total: Math.max(job.done + job.failed, job.total - hit.length) }); if (active) reader.stop('dung'); return { ok: true, stopped: hit.length };
  }
  /** Người dùng vừa bấm tìm. Trên Safari trang đang đọc chiếm luồng của giao diện nên nhường ngay, tìm xong đọc lại; trên Chrome gói đang đọc cứ đọc nốt, gói sau mới chờ. */
  const giveWay = () => { if (shared() && reader.isRunning()) reader.stop('nhuong'); };

  /* ------------------------------------------------------------------ đường dự phòng --- */
  const LINK = /^\s*(https:\/\/\S+)\s*$/;
  /** Dán vào thẻ của một gói: đường dẫn trang Chương III, hoặc phần chữ của Chương III. */
  /**
   * 4.35.0 — phần vừa dán hoặc tệp vừa nạp chỉ có bảng nhân sự chủ chốt, bảng thiết bị thi công. Trên e-GP hai bảng này là webform riêng của Hệ thống, có gói không nằm
   * trong trang Chương III. Gói đã đọc Chương III thì ghép hai bảng vào bản đã đọc; chưa đọc thì nói phải đọc trước.
   */
  async function addCrew(no, crew) {
    const had = (await read())[no]; if (!had?.needs) return { ok: false, field: 'text', message: 'Phần vừa đưa vào có bảng nhân sự, thiết bị, nhưng gói này chưa đọc được Chương III. Đọc Chương III trước, rồi đưa hai bảng này vào sau.' };
    // Bảng nào có trong phần vừa đưa vào thì thay bảng đó, kèm luôn dấu "đọc thiếu" của nó (bản dán đủ thì dấu cũ được gỡ); bảng kia giữ nguyên.
    const needs = { ...had.needs }; for (const [list, flag] of [['staff', 'staffCut'], ['gear', 'gearCut']]) if (crew[list].length) { needs[list] = crew[list]; if (crew[flag]) needs[flag] = true; else delete needs[flag]; }
    return { ok: true, crew: { staff: crew.staff.length, gear: crew.gear.length }, entry: await put(no, { ...had, needs }) };
  }
  async function paste({ no: raw = '', version: ver = '', url = '', text = '' } = {}) {
    const no = noticeNo(raw), body = String(text || '').slice(0, 900_000); if (!no) return { ok: false, message: 'Thiếu mã thông báo mời thầu của gói.' }; if (!body.trim()) return { ok: false, field: 'text', message: 'Chưa có gì để đọc. Dán đường dẫn hoặc phần chữ của Chương III.' };
    const link = body.match(LINK)?.[1];
    if (link) {
      if (!isEgpUrl(link)) return { ok: false, field: 'text', message: 'Đường dẫn này không phải của muasamcong.' }; if (new URL(link).searchParams.get('notifyNo')) return noticeNo(new URL(link).searchParams.get('notifyNo')) === no ? enqueue({ items: [{ no, version: ver, url: link, known: false }], front: true }) : { ok: false, field: 'text', message: `Đường dẫn này là của gói ${noticeNo(new URL(link).searchParams.get('notifyNo'))}, không phải gói đang xem.` };
      if (!viewerLike(link)) return { ok: false, field: 'text', message: 'Đường dẫn này không phải trang Chương III. Mở Chương III của gói trên e-GP rồi chép đường dẫn của trang vừa hiện ra.' };
      const route = learnRoute(link, url); if (!route) return { ok: false, field: 'text', message: 'Trong đường dẫn không có mã của gói này nên máy không dám dùng, sợ lấy nhầm hồ sơ gói khác. Dán phần chữ hoặc nạp tệp PDF thay cho đường dẫn.' };
      return enqueue({ items: [{ no, version: ver, url, known: false, link: true, route }], front: true });
    }
    const { needs, crew } = await parseDoc({ kind: 'text', text: body }); if (!needs && crew) return addCrew(no, crew);
    if (!needs) return { ok: false, field: 'text', message: 'Trong phần chữ vừa dán không thấy mục hợp đồng tương tự. Chép cả bảng Tiêu chuẩn đánh giá về năng lực và kinh nghiệm rồi dán lại.' };
    return { ok: true, entry: await put(no, { no, version: versionOf(ver), at: stamp(), via: 'dan', needs, facts: null, problem: '' }) };
  }
  async function file({ no: raw = '', version: ver = '', data = '' } = {}) {
    const no = noticeNo(raw); if (!no) return { ok: false, message: 'Thiếu mã thông báo mời thầu của gói.' }; if (!/^[A-Za-z0-9+/=]{200,}$/.test(String(data).slice(0, 4000))) return { ok: false, message: 'Tệp trống hoặc không đọc được.' };
    const { needs, crew, problem, note } = await parseDoc({ kind: 'pdf', data }); if (!needs && crew) return addCrew(no, crew); if (!needs) return { ok: false, message: `${PROBLEM[problem] || PROBLEM.hong}${problem === 'khong-co-muc' && note ? ` (${note})` : ''}` };
    return { ok: true, entry: await put(no, { no, version: versionOf(ver), at: stamp(), via: 'tep', needs, facts: null, problem: '' }) };
  }
  const remove = ({ no: raw = '' } = {}) => withLock(async () => { const { [noticeNo(raw)]: dropped, ...rest } = await read(); book = rest; await store.set({ [NEEDS_KEY]: rest }); touch(); return { ok: true, removed: Boolean(dropped) }; });
  /** Người dùng tự mở Chương III trên máy tính: nhớ hộ, và học luôn đường tắt. Gói nào thì xem ở trang chi tiết đã mở ra trang này. */
  async function observe(payload, sender) {
    const from = Number.isInteger(sender?.tab?.openerTabId) ? await tabs.get(sender.tab.openerTabId).catch(() => null) : null, detail = from && isEgpUrl(from.url) ? from.url : '', no = noticeNo(payload.no) || (detail ? noticeNo(new URL(detail).searchParams.get('notifyNo')) : ''); if (!no) return { ok: true, ignored: true };
    const got = await parseDoc(payload).catch(() => ({ needs: null })); if (!got.needs) return { ok: true, ignored: true };
    const had = (await read())[no]; await put(no, { no, version: '', at: stamp(), via: 'tu-mo', needs: got.needs, facts: had?.facts || null, problem: '' }); trace.push({ at: now(), no, name: 'nguoi-dung-tu-mo', detail: plainUrl(payload.url) });
    const route = detail ? learnRoute(payload.url, detail) : null, info = await meta(); await setMeta({ seen: (info.seen || 0) + 1, ...(route && !info.route ? { route, routeMissed: 0 } : {}) }); await flush().catch(() => {}); return { ok: true, kept: no };
  }

  /* ------------------------------------------------------------------ dữ liệu cho màn hình --- */
  /** Phần của công ty mình để so: gói đã trúng trên e-GP, hợp đồng tự khai, hai con số tài chính. */
  async function own() {
    const capability = normalizeCapability((await readSettings()).capability), entry = capability.taxCode ? (await readBook())[capability.taxCode] : null, contracts = await readContracts();
    return { taxCode: capability.taxCode, read: Boolean(entry), short: Boolean(entry?.short), at: entry?.at || '', rows: (entry?.rows || []).map(({ no, name, project, value, at, joint }) => ({ no, name, project, value, at, joint })), contracts: contracts.map(({ id, name, price, year, workType, role, ownValue, doneDate, ongoing, grade, works, province }) => ({ id, name, price, year, workType, ...(role ? { role } : {}), ...(ownValue ? { ownValue } : {}), ...(doneDate ? { doneDate } : {}), ...(ongoing ? { ongoing: true } : {}), ...(grade ? { grade } : {}), ...(works ? { works } : {}), ...(province ? { province } : {}) })), cash: capability.liquidAssets, revenue: capability.avgRevenue,
      // 4.35.0 — nhân sự chủ chốt và thiết bị đã khai, để so với hai bảng yêu cầu của Chương III (lib/resources.js)
      people: capability.people || [], machines: capability.machines || [] };
  }
  async function view({ nos = [], rev = '', own: wantOwn = false } = {}) {
    const mark = `${boot}:${count}`; if (rev === mark && !wantOwn) return { ok: true, unchanged: true, rev: mark }; const all = await read(), info = await meta();
    return { ok: true, rev: mark, entries: Object.fromEntries((Array.isArray(nos) ? nos : []).slice(0, 2000).map(noticeNo).filter((no) => all[no]).map((no) => [no, all[no]])), job: { ...job, waiting: queue.slice(job.running ? 1 : 0).map((one) => one.no) }, proved: Boolean(info.done), route: Boolean(info.route), ...(wantOwn ? { own: await own() } : {}) };
  }
  /** Nền của Chrome từng bị tắt khi đang đọc dở: tab đọc còn nằm lại thì đóng. Số tab chỉ có nghĩa trong một lần mở trình duyệt, nên chỉ nhớ ở `session`. */
  async function sweep() { if (!session || job.running) return; const { hsmtTab: id = null } = await session.get({ hsmtTab: null }); if (!Number.isInteger(id) || job.running) return; await session.set({ hsmtTab: null }); await tabs.remove(id).catch(() => {}); }
  /** 4.35.0 — các gói đã đọc Chương III đòi nhân sự gì, máy gì nhiều nhất, và công ty đang có bao nhiêu (lib/resources.js). */
  async function demand() { const capability = normalizeCapability((await readSettings()).capability); return { ok: true, ...demandOf(Object.values(await read()), { people: capability.people, machines: capability.machines }) }; }
  const get = async (no) => (await read())[noticeNo(no)] || null;
  /** Gói nào đã đọc Chương III thì kèm bản gọn `asks`, cho tin Telegram và tệp Excel. */
  async function mark(packs) { const all = await read(); if (!packs.some((pack) => all[pack.notifyNo]?.needs)) return packs; const mine = await own(); return packs.map((pack) => (all[pack.notifyNo]?.needs ? { ...pack, asks: asksOf(all[pack.notifyNo].needs, { price: Number(pack.price) || 0, own: mine, now: now() }) } : pack)); }
  async function clear() { cancel(); book = {}; trace = []; await withLock(() => store.set({ [NEEDS_KEY]: {}, [META_KEY]: {}, [TRACE_KEY]: [] })); touch(); return { ok: true }; }
  const forget = () => { cancel(); book = null; trace = []; touch(); };
  async function fromPage(type, payload, sender) { await reader.settled(); if (reader.owns(sender?.tab?.id)) return reader.accept(type, payload, sender); return type === 'HSMT_DOC' ? observe(payload, sender) : { ok: true, go: false }; }
  return { view, own, demand, get, mark, sweep, enqueue, cancel, paste, file, remove, clear, forget, fromPage, giveWay, traceText, settled: () => reader.settled(), ownsTab: (id) => reader.owns(id), lostTab: (id) => reader.lostTab(id), popup: (tab) => reader.popup(tab), isRunning: () => job.running, idle: () => working || Promise.resolve() };
}
