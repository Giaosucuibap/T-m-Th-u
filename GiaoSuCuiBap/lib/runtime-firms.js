/* ============================================================================
 *  NĂNG LỰC NHÀ THẦU — phần chạy ở nền (4.30.0). Phần tính toán nằm ở lib/firms.js.
 *
 *  SỔ NĂNG LỰC `firmBook`: mã số thuế → các gói xây lắp nhà thầu đó đã trúng trong năm năm (tối đa 60 nhà thầu, mỗi nhà thầu 150 gói mới nhất). Ghi một lần khi xong một lượt đọc
 *  (lib/runtime-discover.js, `criteria.firms`), không ghi theo từng trang: trên iPad mỗi lần ghi vài trăm KB là màn hình khựng một nhịp.
 *
 *  ĐỌC BÙ `firmQueue`: bộ săn vừa báo "có kết quả" thì xếp mã số thuế của đơn vị trúng vào hàng, lúc máy rảnh thì đọc rồi nhắn thêm một tin năng lực. Tin "vừa có kết quả" vẫn đi
 *  ngay, không chờ việc này: đọc hồ sơ có thể hỏng, còn tin thì không được mất.
 *
 *  Không máy chủ nào ở giữa: mọi thứ nằm trên máy này, chỉ hỏi e-GP phần ai cũng xem được.
 * ========================================================================== */
import { safeBook, learnFirms, assessFirms, tradesOf, tradeHits, seenFirms, usualSize, FIRMS_PER_RUN, READ_YEARS, RATIO, STALE_DAYS } from './firms.js';
import { normalizeTaxCodeForEgp } from './kqlcnt.js';

export const BOOK_KEY = 'firmBook', QUEUE_KEY = 'firmQueue', FIRM_ALARM = 'gscb-firm-read';
const QUEUE_MAX = 6, TRIES_MAX = 5, WAIT_MS = 60_000, OLD_MS = 2 * 86_400_000;
/** Một tin năng lực kể tối đa chừng này gói; nhiều hơn thì mở trang xem. */
export const WINNERS_MAX = 8;

/**
 * @param {{store:object, withLock:Function, ownTax:()=>Promise<string>, observations:()=>Promise<object[]>, provincesOf:(codes:string[])=>Promise<Map<string,string[]>>, startRead:(payload:object)=>Promise<object>,
 *   shown:()=>Promise<{job:object, packs:object[]}>, alarms:object, onRead?:(entry:object, inputs:object)=>Promise<void>, now?:()=>number}} deps
 *   shown: lượt tìm đang hiện trên màn hình · onRead: đọc bù xong cho một bộ săn (nền dùng để nhắn Telegram)
 */
export function createFirmsRuntime({ store, withLock, ownTax, observations, provincesOf, startRead, shown, alarms, onRead = async () => {}, now = Date.now }) {
  /* Sổ chỉ đổi ở `learn`, `clear`: giữ bản đọc sẵn trong bộ nhớ để mỗi lần mở trang khỏi đọc lại vài MB. */
  let kept = null;
  const read = async () => (kept ||= safeBook((await store.get({ [BOOK_KEY]: {} }))[BOOK_KEY]));
  async function learn({ codes = [], awards = [], names = {}, since = 0, unfinished = new Set() } = {}) {
    return withLock(async () => { const book = learnFirms(await read(), { codes, awards, names, since, unfinished, at: new Date(now()).toISOString() }); await store.set({ [BOOK_KEY]: book }); kept = book; return { ok: true, read: codes.length - unfinished.size }; });
  }
  /**
   * Mọi thứ cần để đánh giá các nhà thầu của một danh sách gói: phần sổ dính tới hạng mục này, tỉnh của các chủ đầu tư, số liệu từ biên bản mở thầu.
   * Màn hình gửi sẵn `trades`, `codes` (nó đang cầm danh sách gói), nền khỏi phải dựng lại cả danh sách.
   */
  async function inputsFor({ packs = [], criteria = {}, codes = [], trades = tradesOf(criteria, packs) }) {
    const [book, tax, rows] = await Promise.all([read(), ownTax().catch(() => ''), observations().catch(() => [])]), own = normalizeTaxCodeForEgp(tax);
    const wanted = new Set([...codes, ...packs.flatMap((pack) => pack.winnerCodes || []), own].map(normalizeTaxCodeForEgp).filter(Boolean));
    const relevant = Object.fromEntries(Object.entries(book).filter(([code, entry]) => wanted.has(code) || entry.rows.some((row) => tradeHits(row, trades).length > 0)));
    const owners = [...new Set(Object.values(relevant).flatMap((entry) => entry.rows.map((row) => row.owner)).filter(Boolean))], places = owners.length ? Object.fromEntries(await provincesOf(owners).catch(() => new Map())) : {};
    return { own, book: relevant, places, seen: seenFirms(rows, [...new Set([...wanted, ...Object.keys(relevant)])], own) };
  }
  /** Dữ liệu cho màn hình: trang tự chấm (cùng hàm với nền) nên đổi cỡ gói, đổi cách xếp là thấy ngay, không phải hỏi lại. */
  async function view({ trades = null, codes = [] } = {}) {
    const asked = Array.isArray(trades) ? trades.map((phrase) => String(phrase).slice(0, 200)).filter(Boolean).slice(0, 4) : null, { firmReport: report = null } = await store.get({ firmReport: null });
    if (asked) return { ok: true, ...(await inputsFor({ trades: asked, codes: (Array.isArray(codes) ? codes : []).slice(0, 500) })), report };
    const { job, packs } = await shown(); if (!job) return { ok: false, message: 'Chưa có kết quả tìm để đánh giá.' };
    return { ok: true, jobId: job.id, ...(await inputsFor({ packs, criteria: job.criteria })), report };
  }
  /** Đánh giá đúng như màn hình đang hiện. `view`: {target, ratio, years, only, title, fit, trade, like, sort, text}. Dùng cho Telegram, Excel, câu trả lời của bot. */
  async function assess({ packs, criteria, codes = [] }, { target = 0, ratio = RATIO, years = READ_YEARS, only = [] } = {}) {
    return assessFirms({ packs, criteria, only: Array.isArray(only) ? only.map(String) : [], target: Number(target) > 0 ? Number(target) : usualSize(packs), ratio: Number(ratio) || RATIO, years: Number(years) || READ_YEARS, now: now(), ...(await inputsFor({ packs, criteria, codes })) });
  }
  async function start({ codes = [] } = {}) {
    const firms = [...new Set(codes.map(normalizeTaxCodeForEgp).filter(Boolean))].slice(0, FIRMS_PER_RUN);
    return firms.length ? startRead({ firms, focusTab: false }) : { ok: false, message: 'Chưa có mã số thuế nhà thầu nào để đọc.' };
  }
  async function clear() { kept = {}; await store.set({ [BOOK_KEY]: {}, [QUEUE_KEY]: [], firmReport: null }); return { ok: true }; }
  /** Sổ bị thay từ ngoài (đặt lại phần mềm): lần sau đọc lại. */
  const forget = () => { kept = null; };

  /* ------------------------------------------------------------------ đọc bù sau bộ săn --- */
  const queue = async () => { const raw = (await store.get({ [QUEUE_KEY]: [] }))[QUEUE_KEY]; return Array.isArray(raw) ? raw.filter((one) => one && Array.isArray(one.codes) && now() - one.at < OLD_MS) : []; };
  /** Đổi hàng chờ trên bản MỚI NHẤT, trong khoá: mở một lượt đọc mất vài giây, trong lúc đó bộ săn khác có thể vừa xếp thêm việc. */
  const change = (edit) => withLock(async () => { const list = edit(await queue()); await store.set({ [QUEUE_KEY]: list }); return list; });
  /** Hai lượt liền nhau của cùng một bộ săn, lượt trước chưa kịp đọc: gộp lại, gói mới đứng trước. Thay hẳn thì các gói của lượt trước không bao giờ được nhắc tới. */
  const joined = (had, one) => {
    if (!had) return one;
    const packs = one.packs || [], told = new Set(packs.map((pack) => pack.id));
    return { ...one, codes: [...new Set([...one.codes, ...had.codes])].slice(0, FIRMS_PER_RUN), packs: [...packs, ...(had.packs || []).filter((pack) => !told.has(pack.id))].slice(0, WINNERS_MAX) };
  };
  const fresh = (book, code) => Boolean(book[code] && !book[code].short && now() - Date.parse(book[code].at) < STALE_DAYS * 86_400_000);
  /** Xếp việc. `packs`: các gói vừa có kết quả, chỉ giữ phần cần để soạn tin. Mọi mã đều đã đọc gần đây thì soạn tin luôn, khỏi hỏi e-GP. */
  async function enqueue(entry) {
    const codes = [...new Set((entry.codes || []).map(normalizeTaxCodeForEgp).filter(Boolean))].slice(0, FIRMS_PER_RUN); if (!codes.length) return false;
    const book = await read(), left = codes.filter((code) => !fresh(book, code)), one = { ...entry, codes, at: now(), tries: 0 };
    if (!left.length) { await onRead(one); return true; }
    await change((list) => [...list.filter((had) => had.huntId !== entry.huntId), joined(list.find((had) => had.huntId === entry.huntId), one)].slice(-QUEUE_MAX));
    await alarms.create(FIRM_ALARM, { when: now() + 5_000 });
    return true;
  }
  let pumping = null;
  /** Lấy một việc ra làm. Máy đang bận thì một phút sau thử lại; quá năm lần thì soạn tin bằng phần đã có. */
  function pump() { return (pumping ||= next().finally(() => { pumping = null; })); }
  async function next() {
    const [one] = await queue(); if (!one) { await change((list) => list); return; }
    const mine = (had) => had.huntId === one.huntId && had.at === one.at, book = await read(), left = one.codes.filter((code) => !fresh(book, code));
    if (left.length && one.tries < TRIES_MAX) {
      const reply = await startRead({ firms: left, focusTab: false, aside: { kind: 'firms', id: one.huntId || '', label: one.label || '' } }).catch((error) => ({ ok: false, message: String(error?.message || error) }));
      await change((list) => list.map((had) => (mine(had) ? { ...had, tries: had.tries + 1 } : had)));
      // Bắt đầu được thì `settled` lo phần sau; báo thức này chỉ để phòng khi máy tắt giữa chừng.
      await alarms.create(FIRM_ALARM, { when: now() + (reply.ok ? 5 * WAIT_MS : WAIT_MS) }); return;
    }
    const rest = await change((list) => list.filter((had) => !mine(had))); await onRead(one).catch(() => {});
    if (rest.length) await alarms.create(FIRM_ALARM, { when: now() + 5_000 });
  }
  /** Một lượt đọc vừa xong: nếu là đọc bù cho bộ săn thì soạn tin, rồi làm việc kế tiếp. */
  async function settled({ job }) {
    if (job?.aside?.kind !== 'firms' || !(await queue()).length) return;
    await alarms.create(FIRM_ALARM, { when: now() + 2_000 });
  }
  return { learn, view, assess, start, clear, forget, enqueue, pump, settled, inputsFor, read };
}
