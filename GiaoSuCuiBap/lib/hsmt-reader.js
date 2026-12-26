/* ============================================================================
 *  MỞ HỒ SƠ MỜI THẦU TRÊN e-GP THAY NGƯỜI DÙNG (4.31.0) — phần điều khiển trang
 *
 *  Đường đi: trang chi tiết gói thầu → thẻ "Hồ sơ mời thầu" → dòng "Chương III" → trang xem hồ sơ ở một địa chỉ khác → tệp PDF trang đó vừa tải. Hai tệp chạy trong trang
 *  (hsmt-content.js, hsmt-hook.js) tìm và chép; tệp này mở trang, chờ, đối chiếu đúng gói rồi giao phần chữ cho bộ bóc.
 *
 *  ĐƯỜNG TẮT. Trang xem hồ sơ của hai gói chỉ khác nhau ở mã gói. Đọc được một gói (hoặc người dùng tự mở Chương III một lần, hay dán đường dẫn vào) là nhớ kiểu địa chỉ,
 *  từ đó mở thẳng: nhanh hơn, và vẫn chạy khi e-GP đổi chỗ các nút ở trang chi tiết.
 *
 *  Một gói một lúc, một tab nền. Chỉ mở trang như người dùng mở, không phát lại yêu cầu nào của e-GP.
 * ========================================================================== */
import { isEgpUrl } from './egp-host.js';

/** Trang xem hồ sơ, đúng điều kiện hsmt-hook.js dùng để tự cài: bài kiểm bắt hai nơi giống nhau. */
export function viewerLike(value) {
  try { const url = new URL(value); return isEgpUrl(url.href) && (/^\/egp\/.*view/i.test(url.pathname) || (/^\/egp\//.test(url.pathname) && /[?&]formCode=/i.test(url.search))); } catch { return false; }
}
/** Liên kết tải tệp về máy: mở ra là trình duyệt lưu tệp, không phải trang để đọc. */
const isDownload = (value) => /\.(?:pdf|docx?|xlsx?|zip|rar|7z)(?:$|[?#])|download|localhost/i.test(value);
/** Giá trị ngắn, không chứa dãy số dài hay mã dài: "CHUONG3", "TBMT", "1_MTHS". Mã gói, mã phiên thì không lọt. */
const isPlain = (value) => value.length <= 30 && !/\d{4}|[0-9a-f]{8}-|[=+/%]/i.test(value);
const idsOf = (detailUrl) => { try { return [...new URL(detailUrl).searchParams].filter(([, value]) => value.length > 5 && value !== 'undefined'); } catch { return []; } };

/** So địa chỉ trang xem hồ sơ với địa chỉ trang chi tiết của cùng gói: chỗ nào là mã gói, chỗ nào cố định. Còn một mã lạ không biết lấy từ đâu thì thôi, không đoán. */
export function learnRoute(link, detailUrl) {
  if (!viewerLike(link)) return null; const to = new URL(link), known = idsOf(detailUrl), from = (name, value) => { const hits = known.filter(([, one]) => one === value); return hits.find(([key]) => key === name)?.[0] || hits.find(([key]) => key === 'notifyId')?.[0] || hits[0]?.[0] || ''; };
  let own = 0; const params = [], path = [], identity = (key) => { if (/^(?:id|notifyId|notifyNo)$/.test(key)) own++; return key; };
  for (const [name, value] of to.searchParams) { const key = from(name, value); if (key) params.push({ name, from: identity(key) }); else if (isPlain(value)) params.push({ name, value }); else return null; }
  for (const part of to.pathname.split('/')) { const key = from('', part); if (key) path.push({ from: identity(key) }); else if (isPlain(part)) path.push(part); else return null; }
  return own ? { path, params } : null;
}
/** Địa chỉ trang xem hồ sơ của một gói khác, dựng từ kiểu đã học. Thiếu mã thì trả rỗng. */
export function routeUrl(route, detailUrl) {
  if (!route || !Array.isArray(route.path) || !Array.isArray(route.params)) return ''; const known = new Map(idsOf(detailUrl)); let missing = false;
  const take = (one) => { if (typeof one === 'string') return one; const value = known.get(one?.from); if (!value) missing = true; return value || ''; };
  try { const url = new URL(detailUrl), out = new URL(route.path.map(take).join('/'), url.origin); for (const one of route.params) out.searchParams.append(one.name, 'from' in one ? take(one) : one.value); return missing || !viewerLike(out.href) ? '' : out.href; } catch { return ''; }
}
/** Địa chỉ để ghi chẩn đoán: giữ đường dẫn và tên tham số, giá trị nào giống mã thì che. */
export function plainUrl(value) {
  try { const url = new URL(value); return `${url.pathname}${[...url.searchParams].map(([name, one], i) => `${i ? '&' : '?'}${name}=${isPlain(one) ? one : '…'}`).join('')}`.slice(0, 400); } catch { return ''; }
}

/** Câu trả lời JSON của e-GP: tên các mục cấp đầu, và những đoạn chữ có nhắc hợp đồng tương tự. */
function wordsIn(data) {
  const names = new Set(), texts = []; let nodes = 0, size = 0;
  const walk = (value, depth) => { if (value === null || value === undefined || depth > 12 || ++nodes > 40_000) return; if (typeof value === 'string') { if (value.length > 60 && size < 900_000 && /tương\s*tự/iu.test(value)) { texts.push(value.replace(/<[^>]+>/g, ' ')); size += value.length; } return; } if (typeof value !== 'object') return; if (depth < 2 && !Array.isArray(value)) for (const key of Object.keys(value)) if (names.size < 40) names.add(key.slice(0, 40)); for (const one of Array.isArray(value) ? value : Object.values(value)) walk(one, depth + 1); };
  walk(data, 0); return { names: [...names], texts };
}

export const PROBLEM = Object.freeze({
  'khong-co-trang': 'Gói này chưa có đường dẫn trang chi tiết trên e-GP.', 'trang-khong-len': 'Trang gói thầu trên e-GP lên chậm quá, chưa đọc được.', 'khong-thay-chuong': 'Vào được trang gói thầu nhưng máy không tìm thấy dòng Chương III.',
  'khong-co-noi-dung': 'Mở được Chương III nhưng máy chưa lấy được nội dung.', 'khong-co-muc': 'Đọc được hồ sơ nhưng không thấy mục hợp đồng tương tự.', 'anh-quet': 'Chương III là ảnh chụp, máy không đọc được chữ.', 'mat-khau': 'Tệp Chương III có đặt mật khẩu.', 'phong-la': 'Tệp Chương III dùng phông chữ lạ, máy đọc không ra chữ.',
  hong: 'Tệp Chương III bị hỏng hoặc tải chưa hết.', 'khong-phai-pdf': 'Tệp này không phải PDF.', dung: 'Đã dừng đọc.', 'tab-dong': 'Tab đang đọc bị đóng giữa chừng.', nhuong: 'Đang nhường cho lượt tìm anh vừa bấm.', loi: 'Gặp lỗi khi đọc hồ sơ.'
});
const STUCK = new Set(['khong-thay-chuong-3', 'bam-khong-mo']);
/** Tệp đã về mà không đọc được chữ: chờ thêm một lát xem trang có tải tệp khác không, rồi thôi, khỏi chờ hết giờ. */
const DEAD = new Set(['anh-quet', 'mat-khau', 'phong-la']);

/**
 * @param {{tabs:object, parse:(doc:object)=>Promise<{needs:object|null, problem:string, note?:string}>, onStep?:(step:object)=>void, limits?:object, now?:()=>number}} deps
 *   parse: chữ hoặc tệp trang vừa tải → yêu cầu đã bóc (lib/runtime-needs.js) · onTab: tab đang giữ (null khi đã trả), để lần sau dọn nếu nền bị tắt giữa chừng
 */
export function createHsmtReader({ tabs, parse, onStep = () => {}, onTab = () => {}, limits = {}, now = Date.now }) {
  const max = { facts: 25_000, link: 70_000, doc: 50_000, beat: 15_000, more: 5_000, reopen: [2_500, 6_000], ...limits };
  let tabId = null, cur = null, making = null;
  const step = (name, detail = '') => { const one = { at: now(), no: cur?.no || '', name, detail: String(detail || '').slice(0, 400) }; cur?.steps.push(one); try { onStep(one); } catch { /* ghi chẩn đoán hỏng không được làm hỏng việc đọc */ } };
  const owns = (id) => Number.isInteger(id) && id === tabId;
  /** Tin của trang trước tới muộn không được tính cho gói đang đọc: địa chỉ trang gửi phải mang một mã của gói này. */
  const mine = (href) => { const text = String(href || ''); return cur.ids.some((id) => text.includes(id)) || (Boolean(cur.opened) && text.split('#')[0] === cur.opened.split('#')[0]); };
  const signal = (event) => { const waiter = cur?.waiter; if (waiter && waiter.wants(event)) waiter.finish(event); };
  function until(kinds, ms) {
    const wants = (event) => kinds.includes(event.kind) || event.kind === 'end', kept = cur.events.find(wants); if (kept) return Promise.resolve(kept);
    const job = cur; return new Promise((resolve) => { const timer = setTimeout(() => finish({ kind: 'timeout' }), ms), finish = (event) => { clearTimeout(timer); if (job.waiter?.finish === finish) job.waiter = null; resolve(event); }; job.waiter = { wants, finish }; });
  }
  const raise = (kind, more = {}) => { if (!cur) return; const event = { kind, ...more }; if (cur.waiter?.wants(event)) signal(event); else cur.events.push(event); };
  /** Chờ nội dung Chương III ở trang xem hồ sơ. */
  async function waitDoc() { const got = await until(['doc', 'dead'], max.doc); return got.kind === 'dead' ? until(['doc'], max.more) : got; }
  async function open(url, viewing = false) {
    const job = cur; job.events = job.events.filter((event) => event.kind === 'end'); job.opened = url; job.link = ''; job.viewing = viewing; job.weak = ''; job.arrived = false;
    if (job.ended) return; step('mo-trang', plainUrl(url));
    // Tab mới thì mở thẳng địa chỉ cần đọc. Mở trang trắng trước rồi mới chuyển địa chỉ thì lúc máy bận Chrome có khi bỏ qua lệnh chuyển: tab đứng ở about:blank cho tới hết giờ chờ
    // (3 trong 10 lần thử có gây tải, 26/12/2026). Tin của trang có thể tới trước khi biết số tab, nên `settled` cho nền chờ.
    if (tabId === null) { making = (async () => { tabId = (await tabs.create({ url, active: false })).id; onTab(tabId); })(); try { await making; } finally { making = null; } } else await tabs.update(tabId, { url, active: false });
    void watch(job, url).catch(() => {});
  }
  /** Trang chưa báo là đã lên mà tab cũng không ở địa chỉ vừa mở: ra lệnh mở lại, nhiều nhất hai lần. */
  async function watch(job, url) {
    for (const ms of max.reopen) {
      await new Promise((resolve) => { setTimeout(resolve, ms)?.unref?.(); }); const here = () => cur === job && !job.ended && job.opened === url && !job.arrived && tabId !== null; if (!here()) return;
      const tab = await tabs.get(tabId).catch(() => null); if (!tab || !here()) return; const at = String(tab.pendingUrl || tab.url || '');
      if (tab.status === 'loading' || at.split('#')[0] === url.split('#')[0]) continue;                     // đang tải, hoặc đã đứng đúng trang đó: chờ tiếp (mạng chậm thì không mở lại, kẻo tải lại từ đầu)
      step('mo-lai-trang', `${tab.status || '?'} ${isEgpUrl(at) ? plainUrl(at) : at.slice(0, 40)}`); await tabs.update(tabId, { url, active: false }).catch(() => {});
    }
  }
  /**
   * Đọc một gói. `route`: kiểu địa chỉ đã học. `needFacts`: chưa biết tên dự án thì ghé trang chi tiết trước.
   * @returns {Promise<{ok:boolean, needs?:object, facts?:object|null, link?:string, route?:object|null, problem?:string, note?:string, steps:object[]}>}
   */
  async function read({ no, url, route = null, needFacts = true }) {
    if (cur) return { ok: false, problem: 'loi', steps: [] }; if (!isEgpUrl(url)) return { ok: false, problem: 'khong-co-trang', steps: [] };
    const job = cur = { no, url, ids: [...new Set([no, ...idsOf(url).filter(([name]) => /^(?:id|notifyId|notifyNo)$/.test(name)).map(([, value]) => value)].filter(Boolean))], events: [], steps: [], waiter: null, opened: '', viewing: false, link: '', facts: null, good: null, weak: '', note: '', factsOnly: false, ended: '' };
    // Vừa giữ cho nền của Chrome không ngủ giữa chừng, vừa biết ngay khi người dùng đóng tab.
    const beat = setInterval(() => { if (tabId !== null) tabs.get(tabId).catch(() => stop('tab-dong')); }, max.beat), give = (problem) => ({ ok: false, problem: job.ended || problem, facts: job.facts, link: job.link, note: job.note, steps: job.steps });
    const good = (event, link) => ({ ok: true, needs: event.needs, facts: job.facts, link, route: learnRoute(link, url), note: job.note, steps: job.steps }), opened = (tab) => { void popup(tab).catch(() => {}); };
    tabs.onCreated?.addListener?.(opened);
    try {
      const direct = routeUrl(route, url);
      if (direct) {
        if (needFacts) { job.factsOnly = true; await open(url); await until(['facts'], max.facts); job.factsOnly = false; if (job.ended) return give(); }
        await open(direct, true); const got = await waitDoc(); if (got.kind === 'doc') return good(got, direct); if (job.ended || DEAD.has(job.weak)) return give(job.weak); step('duong-tat-khong-ra', job.weak);
      }
      await open(url); const got = await until(['link', 'doc', 'stuck'], max.link); if (got.kind === 'doc') return good(got, ''); if (job.ended) return give();
      if (got.kind !== 'link') return give(got.kind === 'stuck' || job.facts ? 'khong-thay-chuong' : 'trang-khong-len');
      const { link } = got; await open(link, true); job.link = link; const doc = await waitDoc(); return doc.kind === 'doc' ? good(doc, link) : give(job.weak || 'khong-co-noi-dung');
    } catch (error) { step('loi', error?.message || error); return give('loi'); } finally { clearInterval(beat); tabs.onCreated?.removeListener?.(opened); if (cur === job) cur = null; }
  }
  /** Tin từ trang e-GP ở tab của bộ đọc. Trả lời cho trang: có phải bấm hộ không, đã đủ chưa. */
  async function accept(type, payload, sender) {
    if (!cur || !owns(sender?.tab?.id)) return { ok: true, go: false }; const job = cur;
    if (!mine(payload.url)) return { ok: true, go: false, ignored: true };
    if (type === 'HSMT_HELLO') { if (payload.phase === 'mo-trang') { job.arrived = true; step('trang-len', plainUrl(payload.url)); } return { ok: true, go: true, view: job.viewing, factsOnly: job.factsOnly, enough: Boolean(job.link || job.good || job.ended) }; }
    if (type === 'HSMT_STEP') { step(payload.name, payload.detail); if (STUCK.has(payload.name)) raise('stuck'); return { ok: true }; }
    if (type === 'HSMT_FACTS') { job.facts = payload.facts; raise('facts'); return { ok: true }; }
    if (type === 'HSMT_LINK') {
      const { link } = payload; if (job.link || job.viewing || !isEgpUrl(link) || link.split('#')[0] === job.opened.split('#')[0]) return { ok: true, ignored: true };
      if (isDownload(link)) { step('lien-ket-tai-tep', plainUrl(link)); return { ok: true, ignored: true }; }
      job.link = link; step('co-dia-chi', plainUrl(link)); raise('link', { link }); return { ok: true };
    }
    // Trang chi tiết tự hỏi e-GP phần hồ sơ mời thầu: trong câu trả lời có khi có sẵn chữ của Chương III, và tên các mục trong đó giúp chẩn đoán khi không vào được trang xem.
    if (type === 'EGP_ATTACHMENTS') { const { names, texts } = wordsIn(payload.payload); step('cau-tra-loi-ho-so', names.join(' ')); if (!texts.length) return { ok: true }; type = 'HSMT_DOC'; payload = { kind: 'text', data: '', blocks: [], text: texts.join('\n'), from: 'cau-tra-loi' }; }
    if (type === 'HSMT_DOC') {
      if (job.good) return { ok: true, ignored: true }; step('co-noi-dung', `${payload.kind}, ${payload.kind === 'pdf' ? `${Math.round((payload.data.length * 3) / 4096)} KB` : `${payload.text.length} chữ`}, ${payload.from}`);
      const got = await parse(payload).catch((error) => ({ needs: null, problem: 'loi', note: String(error?.message || error) })); if (cur !== job || job.good) return { ok: true, ignored: true };
      if (got.note) job.note = got.note; if (got.needs) { job.good = got.needs; raise('doc', { needs: got.needs }); } else { job.weak = got.problem || job.weak; step('chua-dung-muc', `${got.problem}${got.note ? `, ${got.note}` : ''}`); if (DEAD.has(got.problem)) raise('dead'); }
      return { ok: true };
    }
    return { ok: true };
  }
  function stop(reason = 'dung') { if (!cur || cur.ended) return false; cur.ended = reason; step(reason); const waiter = cur.waiter; if (waiter) waiter.finish({ kind: 'end' }); else cur.events.push({ kind: 'end' }); return true; }
  /** Xong cả hàng thì dọn tab. */
  async function close() { const id = tabId; tabId = null; if (id !== null) { onTab(null); await tabs.remove(id).catch(() => {}); } }
  /** Trang mở cửa sổ mới mà bộ giữ địa chỉ không bắt được: lấy địa chỉ của cửa sổ đó rồi đóng nó lại. */
  async function popup(tab) {
    if (!cur || !owns(tab?.openerTabId)) return false; let url = tab.pendingUrl || tab.url || '';
    for (let i = 0; i < 20 && !/^https?:/.test(url); i++) { await new Promise((resolve) => setTimeout(resolve, 150)); const now_ = await tabs.get(tab.id).catch(() => null); if (!now_) return false; url = now_.pendingUrl || now_.url || ''; }
    await tabs.remove(tab.id).catch(() => {}); if (cur && isEgpUrl(url)) await accept('HSMT_LINK', { url: cur.opened, link: url }, { tab: { id: tabId } }); return true;
  }
  return { read, accept, stop, close, popup, owns, /** Đang tạo tab thì chờ biết số tab rồi mới phân loại tin của trang. */ settled: () => making?.catch(() => {}) || null, isRunning: () => Boolean(cur), tabId: () => tabId, lostTab: (id) => { if (!owns(id)) return false; tabId = null; onTab(null); stop('tab-dong'); return true; } };
}
