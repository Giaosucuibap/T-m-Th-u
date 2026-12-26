/* ============================================================================
 *  THEO DÕI GÓI THẦU — phần chạy ở nền (4.28.0). Phần tính toán nằm ở lib/follow.js.
 *
 *  Một mẩu lưu trữ: `follows` (tối đa 60 mục, vài chục KB). Hai đường cập nhật:
 *    observe   mọi hồ sơ máy vừa lưu ở bất kỳ trang nào (Tìm gói, bộ săn, Trúng thầu, Soi địa bàn…) được đối chiếu với danh sách;
 *    learn     kết quả của lượt tìm theo từ gợi ý, và của nút "Kiểm tra ngay" (lib/runtime-discover.js gọi).
 * ========================================================================== */
import { safeFollows, followOf, refreshFollows, followNews, takeUntold, MAX_FOLLOWS } from './follow.js';
import { storedTender } from './discover.js';
import { classifyWinningResult } from './kqlcnt.js';

/** Gói đã có kết quả ở các trang tra cứu khác → cùng hình dạng với bản ghi của lượt tìm theo từ. */
const resultRow = (row) => ({ notifyNo: row.notifyNo, version: row.version || '', planNo: row.planNo || '', name: row.bidName || '', step: 4, awarded: classifyWinningResult(row).state === 'MATCH', winner: row.winnerName || '', winningPrice: row.winningPrice ?? null, price: row.priceBasis ?? null, cut: row.discountRate ?? null,
  closeDate: row.bidCloseDate || null, publicDate: null, openDate: row.bidOpenDate || null, awardDate: row.decisionDate || row.publicDateKqlcnt || null, url: row.detailUrl || '' });

/** `onNews`: gọi sau khi vừa ghi được tin mới (nền dùng để nhắn Telegram); không chờ, không được ném lỗi. */
export function createFollowRuntime({ store, withLock, now = Date.now, onNews = () => {} }) {
  const KEY = 'follows';
  /* Nhớ sẵn các mã đang theo dõi: mỗi lần lưu kho gọi `observe`, không theo dõi gì thì phải thoát ngay, khỏi đọc bộ nhớ. */
  let codes = null;
  const table = (rows, code) => new Map(rows.map((entry) => [entry[code], Date.parse(entry.checkedAt || '') || 0]).filter(([value]) => value));
  const index = (follows) => { codes = { notices: table(follows, 'notifyNo'), plans: table(follows.filter((entry) => !entry.notifyNo), 'planNo') }; return follows; };
  const read = async () => index(safeFollows((await store.get({ [KEY]: [] }))[KEY]));
  const write = async (follows) => { await store.set({ [KEY]: index(follows) }); };
  /* Hồ sơ trong kho mà lần cuối gặp còn trước lần kiểm tra gói này thì là chuyện cũ, không phải tin. */
  const wanted = (row) => { const since = row?.notifyNo ? codes.notices.get(row.notifyNo) ?? codes.plans.get(row.planNo) : undefined; return since !== undefined && !(Date.parse(row.lastSeenAt || '') < since); };

  /** `report`: kết quả lần bấm "Kiểm tra ngay" gần nhất (runtime-discover ghi). */
  async function list() { const follows = await read(), { followReport: report = null } = await store.get({ followReport: null }); return { ok: true, follows, news: followNews(follows).length, max: MAX_FOLLOWS, report }; }
  /** Bấm Theo dõi / Bỏ theo dõi. `pack` là thẻ gói đang hiện; bỏ thì chỉ cần `id`. */
  async function set({ pack = null, id = '', on = true } = {}) {
    return withLock(async () => {
      const follows = await read(), key = String(id || pack?.id || ''), at = follows.findIndex((entry) => entry.ids.includes(key));
      if (!on) { if (at >= 0) { follows.splice(at, 1); await write(follows); } return { ok: true, follows, message: 'Đã bỏ theo dõi.' }; }
      if (at >= 0) return { ok: true, follows, message: 'Gói này đang được theo dõi.' };
      if (follows.length >= MAX_FOLLOWS) return { ok: false, follows, message: `Theo dõi tối đa ${MAX_FOLLOWS} gói. Bỏ bớt gói đã có kết quả rồi thêm.` };
      const entry = pack && typeof pack === 'object' ? followOf(pack, now()) : null;
      if (!entry) return { ok: false, follows, message: 'Gói này thiếu mã nên chưa theo dõi được.' };
      const next = [entry, ...follows]; await write(next);
      return { ok: true, follows: next, message: 'Đã theo dõi. Có thông báo mời thầu, đổi hạn nộp hay kết quả thì phần mềm báo ở đây và ở trang Hôm nay.' };
    });
  }
  async function clearNews() {
    return withLock(async () => { const follows = await read(); if (follows.some((entry) => entry.news.some((one) => !one.seen))) await write(follows.map((entry) => ({ ...entry, news: entry.news.map((one) => ({ ...one, seen: true })) }))); return { ok: true, follows: await read() }; });
  }
  /** Đối chiếu với các bản ghi đã rút gọn (compactTender). `asked`: vừa hỏi e-GP đích danh. Trả số tin mới. */
  async function learn(tenders, { asked = false } = {}) {
    if (!codes) await read();
    if (!codes.notices.size && !codes.plans.size) return 0;
    const rows = (tenders || []).filter(wanted);
    if (!rows.length && !asked) return 0;
    return withLock(async () => { const seen = refreshFollows(await read(), rows, { now: now(), asked }); if (seen.changed) await write(seen.follows); return seen.news; }).then((news) => { if (news) void Promise.resolve().then(onNews).catch(() => {}); return news; });
  }
  /** Các tin chưa nhắn đi, đánh dấu luôn là đã nhắn. `keep(rows)` ghi tin vào sổ chờ gửi trước khi dấu được lưu: tắt máy giữa chừng thì thà nhắn hai lần còn hơn mất tin. */
  async function handOver(keep) {
    return withLock(async () => { const taken = takeUntold(await read(), now()); if (taken.rows.length) await keep(taken.rows); if (taken.follows !== undefined) await write(taken.follows); return taken.rows.length; });
  }
  /** Gọi sau mỗi lần lưu kho. Không chờ và không ném lỗi: việc theo dõi không được làm hỏng việc lưu. */
  async function observe(patch) {
    if (!codes) await read();
    if (!codes.notices.size && !codes.plans.size) return;
    const rows = (Array.isArray(patch.tenders) ? patch.tenders : []).filter(wanted).map(storedTender);
    for (const key of ['winnerLookup', 'areaScan', 'investorScan']) for (const row of patch[key]?.packages || []) if (wanted(row)) rows.push(resultRow(row));
    if (rows.length) await learn(rows);
  }
  /** Danh sách bị thay từ ngoài (khôi phục sao lưu, xoá dữ liệu): lần sau đọc lại. */
  const forget = () => { codes = null; };
  return { list, set, clearNews, learn, observe, forget, read, handOver, handlers: { FOLLOW_LIST: list, SET_FOLLOW: set, CLEAR_FOLLOW_NEWS: clearNews } };
}
