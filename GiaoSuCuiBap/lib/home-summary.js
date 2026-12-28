/* ============================================================================
 *  TRANG CHỦ "HÔM NAY" (4.24.0) — tổng hợp từ dữ liệu ĐÃ CÓ TRÊN MÁY
 *
 *  Trước 4.24.0 mở phần mềm là vào thẳng biểu mẫu tìm: muốn biết "hôm nay có gì cần làm" phải tìm lại
 *  hoặc vào Kho rồi tự lọc. Trang chủ trả lời ngay ba câu, không gọi e-GP:
 *    - gói nào sắp đóng thầu (gói đang theo dõi hoặc đạt ngưỡng điểm đứng trước);
 *    - mấy ngày nay có gói nào mới ghi nhận;
 *    - bộ săn nào đang chạy, lượt tới lúc mấy giờ, bộ nào đang lỗi.
 *  Hàm ở đây là hàm thuần (trạng thái + thời điểm → bản tóm tắt nhỏ) để nền trả cho trang một gói
 *  dữ liệu vài KB thay vì cả kho, và để kiểm thử được không cần Chrome.
 * ========================================================================== */
import { parseDate, bidStatus, cleanText } from './core.js';
import { safeFollows, followNews, stageNow } from './follow.js';
import { isVagueTitle } from './trade-words.js';
import { huntKind } from './hunts.js';
import { papersDue } from './resources.js';

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
export const HOME_LIST_LIMIT = 6;
export const HOME_FRESH_DAYS = 3;

const stamp = (value) => { const iso = parseDate(value); const t = iso ? Date.parse(iso) : NaN; return Number.isFinite(t) ? t : null; };
const firstSeen = (t) => stamp(t.firstSeenAt) ?? stamp(t.capturedAt) ?? stamp(t.lastSeenAt);
const score = (value) => { const n = Number(value); return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : 0; };

/** Bản gọn của một gói: đúng các trường trang chủ vẽ. */
function row(t) {
  // Gói tên chung chung ("Gói thầu số 02: Thi công xây dựng") thì đưa tên công trình lên, tên gói xuống dòng dưới (4.28.0).
  const bid = cleanText(t.bidName), project = cleanText(t.projectName), lead = project && project !== bid && isVagueTitle(bid) ? project : '';
  return {
    key: String(t.key || ''),
    name: lead || bid || 'Gói chưa có tên',
    pack: lead ? bid : '',
    code: cleanText(t.displayCode || t.notifyNo || t.bidNo || ''),
    notify: Boolean(cleanText(t.notifyNo)),
    price: t.price ?? null,
    closeDate: t.closeDate || '',
    investor: cleanText(t.investorName || t.procuringEntityName || ''),
    location: cleanText(t.location || ''),
    score: score(t.score),
    matched: Boolean(t.matched),
    watch: Boolean(t.watchlisted),
    url: String(t.detailUrl || ''),
    seenAt: firstSeen(t)
  };
}

/**
 * Lượt chạy kế tiếp của một bộ săn theo GIỜ TRÊN MÁY (bộ săn hẹn giờ theo đồng hồ của máy).
 * Trả { time: 'HH:MM', tomorrow } hoặc null khi bộ săn tắt / không hẹn giờ.
 */
export function nextHuntRun(hunt, now = Date.now()) {
  if (!hunt || !hunt.enabled) return null;
  const times = (Array.isArray(hunt.times) ? hunt.times : [])
    .map((value) => /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(value)))
    .filter(Boolean)
    .map((m) => ({ time: m[0], minute: Number(m[1]) * 60 + Number(m[2]) }))
    .sort((a, b) => a.minute - b.minute);
  if (!times.length) return null;
  const d = new Date(now);
  const current = d.getHours() * 60 + d.getMinutes();
  const today = times.find((entry) => entry.minute > current);
  return today ? { time: today.time, tomorrow: false } : { time: times[0].time, tomorrow: true };
}

const FAILED = new Set(['ERROR', 'TIMEOUT']);
/* Các trạng thái "đang chạy" của một lượt tra cứu (trùng danh sách ở các trang tra cứu). */
const BUSY = new Set(['STARTING', 'OPENING', 'RUNNING', 'LISTING']);

/**
 * state: trạng thái đầy đủ ở nền (tenders, hunts, savedSearches, runs, settings).
 * Trả về bản tóm tắt cho trang chủ. Không bao giờ ném lỗi vì dữ liệu thiếu trường.
 */
export function buildHomeSummary(state = {}, now = Date.now(), { limit = HOME_LIST_LIMIT } = {}) {
  const tenders = Array.isArray(state?.tenders) ? state.tenders : [];
  const counts = { kho: 0, theoDoi: 0, dangNhan: 0, trong3Ngay: 0, trong7Ngay: 0, datNguong: 0, moi24h: 0, boSanBat: 0, boSanLoi: 0 };
  const open = [], fresh = [];
  for (const t of tenders) {
    if (!t || typeof t !== 'object') continue;
    counts.kho++;
    if (t.watchlisted) counts.theoDoi++;
    const status = bidStatus(t, now);
    const seen = firstSeen(t);
    const age = seen === null ? null : now - seen;
    if (age !== null && age >= -HOUR && age <= DAY) counts.moi24h++;
    if (status === 'OPEN') {
      const left = stamp(t.closeDate) - now;
      counts.dangNhan++;
      if (left <= 3 * DAY) counts.trong3Ngay++;
      if (left <= 7 * DAY) counts.trong7Ngay++;
      if (t.matched) counts.datNguong++;
      open.push(t);
    }
    if (status !== 'CLOSED' && age !== null && age >= -HOUR && age <= HOME_FRESH_DAYS * DAY) fresh.push(t);
  }
  // Sắp đóng thầu: gói đang theo dõi hoặc đạt ngưỡng đứng trước; trong mỗi nhóm, gần hạn trước.
  const mine = (t) => (t.watchlisted || t.matched ? 0 : 1);
  open.sort((a, b) => mine(a) - mine(b) || stamp(a.closeDate) - stamp(b.closeDate) || String(a.key).localeCompare(String(b.key)));
  // Mới ghi nhận: mới nhất trước; cùng lúc thì điểm cao trước.
  fresh.sort((a, b) => firstSeen(b) - firstSeen(a) || score(b.score) - score(a.score) || String(a.key).localeCompare(String(b.key)));

  const hunts = (Array.isArray(state?.hunts) ? state.hunts : []).filter((h) => h && typeof h === 'object').map((h) => {
    const enabled = Boolean(h.enabled), failed = enabled && FAILED.has(String(h.lastStatus || ''));
    if (enabled) counts.boSanBat++;
    if (failed) counts.boSanLoi++;
    return {
      id: String(h.id || ''), name: cleanText(h.name) || 'Bộ săn', kind: huntKind(h.kind).value, enabled, failed,
      times: (Array.isArray(h.times) ? h.times : []).slice(0, 6).map(String),
      lastRunAt: h.lastRunAt || '', lastStatus: String(h.lastStatus || ''), lastMessage: cleanText(h.lastMessage).slice(0, 160),
      next: nextHuntRun(h, now)
    };
  });
  // Bộ đang lỗi lên đầu, rồi bộ đang bật, rồi theo tên.
  hunts.sort((a, b) => Number(b.failed) - Number(a.failed) || Number(b.enabled) - Number(a.enabled) || a.name.localeCompare(b.name, 'vi'));

  // Gói đang theo dõi (4.28.0): tin chưa xem trước, rồi gói đang mời sát hạn nộp, rồi gói sắp mời.
  const follows = safeFollows(state?.follows), order = { OPEN: 0, SOON: 1, KNOWN: 2, WAIT: 3, DONE: 4, VOID: 5 }, news = followNews(follows);
  const followed = follows.map((entry) => ({ id: entry.ids[0], name: entry.project || entry.name, sub: entry.project ? entry.name : '', investor: entry.investor, stage: stageNow(entry, now), closeDate: entry.closeDate || '', winner: entry.winner, news: entry.news.find((one) => !one.seen)?.text || '', url: entry.url }))
    .sort((a, b) => Number(Boolean(b.news)) - Number(Boolean(a.news)) || order[a.stage] - order[b.stage] || (a.stage === 'OPEN' ? (stamp(a.closeDate) ?? Infinity) - (stamp(b.closeDate) ?? Infinity) : 0));

  // Giấy tờ năng lực đã hết hạn hoặc còn dưới 60 ngày (4.35.0): chứng chỉ hành nghề, chứng nhận an toàn lao động, kiểm định máy khai ở trang Năng lực công ty.
  const capability = state?.settings?.capability, papers = papersDue({ people: capability?.people, machines: capability?.machines }, now);
  const run = (Array.isArray(state?.runs) ? state.runs : []).find((r) => r && typeof r === 'object') || null;
  return {
    now,
    counts,
    papers: papers.slice(0, limit), paperCount: papers.length, paperExpired: papers.filter((one) => one.expired).length,
    closing: open.slice(0, limit).map(row),
    fresh: fresh.slice(0, limit).map(row),
    hunts: hunts.slice(0, 5),
    followed: followed.slice(0, limit), followCount: follows.length, followNews: news.length,
    savedSearches: (Array.isArray(state?.savedSearches) ? state.savedSearches : []).slice(0, 8)
      .filter((s) => s && typeof s === 'object' && s.id && s.name)
      .map((s) => ({ id: String(s.id), name: cleanText(s.name).slice(0, 70), criteria: s.criteria && typeof s.criteria === 'object' ? s.criteria : {} })),
    lastRun: run ? { at: run.finishedAt || run.startedAt || '', status: String(run.status || ''), found: Array.isArray(run.foundKeys) ? run.foundKeys.length : 0 } : null,
    busy: Boolean(state?.activeRun && BUSY.has(String(state.activeRun.status || ''))),
    readOnly: Boolean(state?.settings?.readOnlyMode)
  };
}
