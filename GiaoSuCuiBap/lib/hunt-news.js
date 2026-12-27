/* ============================================================================
 *  CÁI GÌ MỚI SO VỚI LẦN TRƯỚC (4.29.0) — cho bộ săn theo từ gợi ý và bộ săn kế hoạch
 *
 *  Một bộ săn chạy mỗi sáng mà sáng nào cũng gửi lại nguyên danh sách thì ba hôm là người nhận thôi đọc. Nên mỗi bộ săn có một SỔ ĐÃ BÁO: gói nào, lúc đó ở
 *  giai đoạn nào, hạn nộp bao giờ. Lượt sau so với sổ, chỉ báo:
 *    open    gói mới mời thầu (kể cả gói hôm trước còn nằm trong kế hoạch, nay có thông báo)
 *    soon    kế hoạch mới duyệt, chưa mời thầu
 *    due     gói đang mời vừa đổi hạn nộp
 *    result  gói vừa có kết quả
 *    void    gói vừa bị huỷ
 *
 *  Hai chỗ dễ báo nhầm, đã chặn:
 *    · e-GP mỗi hôm trả một danh sách hơi khác nhau. Gói đã có kết quả từ lâu mà hôm nay mới thấy thì ghi sổ, không báo là "vừa có kết quả".
 *    · Gói sắp mời thầu chưa có mã thông báo. Khi được mời, mã đổi từ KH:… sang TB:…, phải nhận ra cùng một gói bằng mã kế hoạch và tên.
 *
 *  Tệp thuần tính toán.
 * ========================================================================== */
import { nameKey } from './discover.js';
import { filterPackages } from './packages.js';

export const MEMORY_KEY = 'huntMemory';
/** Mỗi bộ săn nhớ tối đa chừng này gói; đầy thì bỏ gói lâu không gặp nhất. */
export const REMEMBER_MAX = 500;
const DAY = 86_400_000;
/** Gói lạ đã mở thầu chỉ được coi là tin khi việc xảy ra quanh lần chạy trước tới giờ; nới thêm một tuần vì e-GP đăng kết quả trễ. */
const RECENT_SLACK = 7 * DAY;
/** Kế hoạch lạ: ngày duyệt phải trong khoảng này mới gọi là "kế hoạch mới" khi e-GP không ghi rõ còn gói chưa mời. */
const PLAN_FRESH = 45 * DAY;

export const NEWS_ORDER = Object.freeze(['open', 'due', 'soon', 'result', 'void']);
export const NEWS_LABEL = Object.freeze({ open: 'Mới mời thầu', due: 'Đổi hạn nộp', soon: 'Kế hoạch mới, chưa mời thầu', result: 'Vừa có kết quả', void: 'Huỷ thầu' });

const time = (value) => { const at = Date.parse(value || ''); return Number.isFinite(at) ? at : 0; };
const kin = (pack) => (pack.planNo ? `${pack.planNo}|${nameKey(pack.name).slice(0, 80)}` : '');
/** Một dòng trong sổ: [mã, họ hàng (mã kế hoạch + tên), giai đoạn, hạn nộp, lần gặp gần nhất]. */
const line = (pack, now) => [pack.id, kin(pack), pack.stage, pack.closeDate || '', now];

/** Sổ đọc từ bộ nhớ: sai dạng thì bỏ dòng đó. */
export function safeMemory(raw) {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.items) || !Number.isFinite(raw.at)) return null;
  return { at: raw.at, job: String(raw.job || '').slice(0, 100), runs: Math.max(1, Math.trunc(Number(raw.runs)) || 1), sig: String(raw.sig || '').slice(0, 1000), items: raw.items.filter((row) => Array.isArray(row) && typeof row[0] === 'string' && row[0]).slice(0, REMEMBER_MAX).map((row) => [row[0].slice(0, 90), String(row[1] || '').slice(0, 120), String(row[2] || '').slice(0, 10), String(row[3] || '').slice(0, 40), Number(row[4]) || 0]) };
}
/** Đổi từ khoá, tỉnh, loại gói là đổi hẳn tập gói: sổ cũ không dùng được nữa. Đổi giờ chạy, tên, nơi nhận thì vẫn dùng được. */
export const signatureOf = (hunt) => JSON.stringify([hunt.kind, ...['keyword', 'province', 'category', 'days', 'side', 'minPrice', 'maxPrice', 'investor', 'ward', 'mustKeywords', 'excludeKeywords'].map((key) => String(hunt.criteria?.[key] ?? '')),
  // "Chỉ báo gói vừa sức" (4.34.0) cũng đổi tập gói. Chỉ thêm khi bật: bộ săn đang chạy từ bản trước giữ nguyên chữ ký, không bị coi là bộ săn mới.
  ...(hunt.fit === 'vua' ? ['vua-suc'] : [])]);

/** Gói mà bộ săn này quan tâm: đúng từ (không lấy loại gần đúng), không phải gói tư vấn đi kèm, đúng khoảng giá, đúng nhóm đã chọn. "Chỉ gói chưa mở" gồm cả gói
 *  mới thấy trong kế hoạch mà e-GP chưa cho biết đã mời hay chưa. */
export function wantedPacks(packs, criteria = {}) {
  return filterPackages(packs, { minPrice: criteria.minPrice, maxPrice: criteria.maxPrice }).filter((pack) => pack.relevance?.tier > 1 && (criteria.side !== 'chua' || pack.side !== 'da'));
}

/**
 * So các gói vừa tìm với sổ. Trả { first, news: [{type, pack, before}], memory }.
 * `first`: chưa có sổ (bộ săn mới, hoặc vừa đổi tiêu chí): không gọi gì là mới, chỉ ghi sổ.
 * @param {object[]} packs gói đã lọc bằng wantedPacks · `job`: mã lượt, để một lượt không bao giờ được báo hai lần
 */
export function compareHunt(raw, packs, { now = Date.now(), job = '', sig = '' } = {}) {
  const had = safeMemory(raw), usable = had && had.sig === sig ? had : null, news = [];
  if (usable && job && usable.job === job) return { first: false, repeated: true, news: [], memory: usable };
  const byId = new Map((usable?.items || []).map((row) => [row[0], row])), byKin = new Map((usable?.items || []).filter((row) => row[1]).map((row) => [row[1], row])), gone = new Set();
  for (const pack of usable ? packs : []) {
    const row = byId.get(pack.id) || byKin.get(kin(pack)), type = row ? changeOf(row, pack) : arrivalOf(pack, usable.at, now);
    if (row && row[0] !== pack.id) gone.add(row[0]);
    if (type) news.push({ type, pack, before: row ? { stage: row[2], closeDate: row[3] } : null });
  }
  const items = new Map((usable?.items || []).filter((row) => !gone.has(row[0])).map((row) => [row[0], row]));
  for (const pack of packs) items.set(pack.id, line(pack, now));
  const kept = [...items.values()].sort((a, b) => b[4] - a[4]).slice(0, REMEMBER_MAX);
  news.sort((a, b) => NEWS_ORDER.indexOf(a.type) - NEWS_ORDER.indexOf(b.type) || time(a.pack.closeDate) - time(b.pack.closeDate));
  return { first: !usable, news, memory: { at: now, job, sig, runs: (usable?.runs || 0) + 1, items: kept } };
}
/** Gói đã có trong sổ: đổi gì thì báo. */
function changeOf([, , stage, due], pack) {
  if (pack.stage === 'OPEN') return stage === 'OPEN' ? (due && pack.closeDate && Math.abs(time(due) - time(pack.closeDate)) > 60_000 ? 'due' : '') : ['SOON', 'KNOWN'].includes(stage) ? 'open' : '';
  if (pack.stage === 'DONE') return stage === 'DONE' ? '' : 'result';
  if (pack.stage === 'VOID') return stage === 'VOID' ? '' : 'void';
  return '';
}
/** Gói chưa từng thấy. Còn kịp dự thì luôn báo; đã xong rồi thì chỉ báo khi vừa mới xong. */
function arrivalOf(pack, since, now) {
  if (pack.stage === 'OPEN') return 'open';
  if (pack.stage === 'SOON') return 'soon';
  if (pack.stage === 'KNOWN') return time(pack.decisionDate) >= Math.max(since - RECENT_SLACK, now - PLAN_FRESH) ? 'soon' : '';
  const recent = time(pack.date || pack.awardDate || pack.closeDate) >= since - RECENT_SLACK;
  return recent ? { DONE: 'result', VOID: 'void' }[pack.stage] || '' : '';
}

/** Bộ săn kế hoạch: kế hoạch nào chưa từng thấy. Cùng một sổ, mỗi dòng là một mã kế hoạch. */
export function comparePlans(raw, plans, { now = Date.now(), job = '', sig = '' } = {}) {
  const had = safeMemory(raw), usable = had && had.sig === sig ? had : null;
  if (usable && job && usable.job === job) return { first: false, repeated: true, news: [], memory: usable };
  const keyOf = (plan) => `PL:${plan.planNo || plan.planNoStand || plan.key}`, known = new Set((usable?.items || []).map((row) => row[0]));
  const items = new Map((usable?.items || []).map((row) => [row[0], row]));
  for (const plan of plans) items.set(keyOf(plan), [keyOf(plan), '', 'KNOWN', '', now]);
  return { first: !usable, news: usable ? plans.filter((plan) => !known.has(keyOf(plan))) : [], memory: { at: now, job, sig, runs: (usable?.runs || 0) + 1, items: [...items.values()].sort((a, b) => b[4] - a[4]).slice(0, REMEMBER_MAX) } };
}

/** "2 gói mới mời thầu, 1 gói đổi hạn nộp" — cho dòng trạng thái của bộ săn và cho thông báo trên máy. */
export function newsText(news) {
  const say = { open: 'gói mới mời thầu', due: 'gói đổi hạn nộp', soon: 'gói mới trong kế hoạch', result: 'gói vừa có kết quả', void: 'gói bị huỷ' };
  return NEWS_ORDER.map((type) => [news.filter((one) => one.type === type).length, say[type]]).filter(([n]) => n).map(([n, label]) => `${n} ${label}`).join(', ');
}
