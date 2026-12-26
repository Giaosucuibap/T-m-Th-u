/* ============================================================================
 *  TÌM THẲNG GÓI THẦU (4.28.0) — danh sách GÓI, chia CHƯA MỞ THẦU và ĐÃ MỞ THẦU
 *
 *  Yêu cầu ngày 25/12/2026: "ngoài tìm kế hoạch lựa chọn nhà thầu, bạn có thể cho mình thêm tính năng tìm gói thầu luôn… có thêm chức năng tìm gói thầu
 *  đã mở và chưa mở… thì bạn có thể tìm luôn cho mình gói đó sắp chuẩn bị đấu hoặc đã đấu rồi và có kết quả rồi".
 *
 *  Nhận các dự án đã gom ở lib/discover.js rồi trải ra thành từng gói. Một gói có thể đến từ ba nơi:
 *    kế hoạch còn gói chưa có thông báo   → SOON "Sắp mời thầu" (chỉ khi e-GP ghi kế hoạch còn gói chưa mời), không thì KNOWN "Chưa rõ"
 *    thông báo mời thầu                   → OPEN "Đang mời thầu", hoặc WAIT khi đã quá giờ đóng thầu
 *    kết quả lựa chọn nhà thầu            → DONE "Đã có kết quả", VOID "Huỷ thầu"
 *  Gói tư vấn, bảo hiểm của một dự án xây lắp không lẫn vào danh sách: đếm riêng, bấm mới hiện.
 *
 *  Tệp thuần tính toán: chạy ở nền, ở trang và trong bài kiểm.
 * ========================================================================== */
import { scorer, mainOf } from './discover.js';
import { TRADE_GROUPS, phraseHits, isVagueTitle } from './trade-words.js';
import { isProvinceName } from './province-names.js';
import { quantile } from './stats.js';
import { moneyShort } from './nl-query.js';
import { formatMoney } from './core.js';

/** Giai đoạn nào thuộc nhóm nào. KNOWN không thuộc nhóm nào: chưa đủ căn cứ để nói đã mở hay chưa. */
export const SIDE_OF = Object.freeze({ SOON: 'chua', OPEN: 'chua', WAIT: 'da', DONE: 'da', VOID: 'da', KNOWN: '' });
export const SIDE_LABEL = Object.freeze({ chua: 'Chưa mở thầu', da: 'Đã mở thầu' });
export const PACK_STAGES = Object.freeze(['SOON', 'OPEN', 'WAIT', 'DONE', 'VOID', 'KNOWN']);
export const PACK_LABEL = Object.freeze({ SOON: 'Sắp mời thầu', OPEN: 'Đang mời thầu', WAIT: 'Chờ kết quả', DONE: 'Đã có kết quả', VOID: 'Huỷ thầu', KNOWN: 'Chưa rõ đã mời chưa' });

/**
 * Giá của gói chưa có thông báo, suy từ danh sách giá của kế hoạch (e-GP ghi đủ các giá nhưng không nói giá nào của gói nào):
 *   'left'  trừ hết giá của các gói đã có thông báo thì còn đúng một giá cho đúng một gói: chắc chắn là giá của nó;
 *   'max'   trong các gói còn lại chỉ có một gói đúng loại (gói xây lắp giữa các gói tư vấn, bảo hiểm): lấy giá lớn nhất và nói rõ là "gói lớn nhất trong kế hoạch".
 */
export function plannedPrice(plan, item) {
  const values = [...(plan?.prices?.values || [])]; if (!values.length || plan.prices.count !== values.length || values.length !== plan.items.length) return { price: null, how: '' };
  for (const one of [...plan.items.map((row) => row.tender), ...(plan.extra || [])]) { const at = one ? values.findIndex((value) => Math.abs(value - Number(one.price)) < 1) : -1; if (at >= 0) values.splice(at, 1); }
  const left = plan.items.filter((row) => !row.tender);
  if (left.length === 1 && values.length === 1 && left[0] === item) return { price: values[0], how: 'left' };
  return item.work && left.length === values.length && left.filter((row) => row.work).length === 1 ? { price: Math.max(...values), how: 'max' } : { price: null, how: '' };
}
const at = (value) => Date.parse(value || '') || 0;
const VN_YEAR = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' });
const yearOf = (value) => (at(value) ? Number(VN_YEAR.format(at(value))) : 0);
/** Xã, huyện trong dòng địa bàn "Xã Đức Trọng - Tỉnh Lâm Đồng; …"; chỉ ghi tỉnh thì rỗng. */
export function localOf(location) {
  const first = String(location ?? '').split(';')[0].split(/\s+[-–]\s+|,\s*/)[0].trim();
  return first && !isProvinceName(first) ? first : '';
}

/**
 * Trải các dự án thành danh sách gói. Gói cùng dự án mà không dính gì tới từ đang tìm (dự án có gói "kè" và gói "đường nội bộ", đang tìm “kè”) thì không lấy.
 * @param {object[]} projects kết quả của buildProjects
 * @param {object} query tiêu chí của lượt tìm
 */
export function buildPackages(projects, query = {}, now = Date.now()) {
  const score = scorer(query), work = mainOf(query.category), only = Boolean(query.category), out = [];
  for (const project of projects || []) {
    const title = project.named ? project.name : '', size = project.plans.reduce((sum, plan) => sum + plan.items.length + (plan.extra || []).length, 0) + (project.loose || []).length;
    const add = (name, tender, plan, index = 0, left = 0, item = null) => {
      const stage = tender ? tender.stage : plan?.unannounced ? 'SOON' : 'KNOWN', spots = [tender?.location, plan?.location, project.location].filter(Boolean), location = spots.find(localOf) || spots[0] || '', investor = plan?.investor || tender?.investor || project.investor || '';
      const topics = [title, plan?.topic, tender?.project].filter((text, i, list) => text && list.indexOf(text) === i);
      const relevance = score(['goi', plan?.planNo, plan?.version, tender?.notifyNo, tender?.version, index, name, location, investor, title].join('\n'), { project: topics, packages: [name], around: [location, investor].filter(Boolean) }, plan?.planNo || tender?.planNo || '', tender?.notifyNo || '');
      if (!relevance.tier) return;
      const main = tender ? tender.work : work(name), planned = !tender && plan?.onlyPrice === null && item ? plannedPrice(plan, item) : { price: null, how: '' }, price = tender?.price ?? plan?.onlyPrice ?? planned.price;
      const date = stage === 'DONE' || stage === 'VOID' ? tender.awardDate || tender.postedDate || tender.openDate || tender.closeDate || tender.publicDate : stage === 'WAIT' || stage === 'OPEN' ? tender.closeDate || tender.publicDate : plan?.decisionDate || null;
      out.push({ id: tender ? `TB:${tender.notifyNo}` : `KH:${plan.planNo}:${index}`, key: tender?.key || '', name, project: title && title !== name ? title : '', projectId: project.id, siblings: size - 1, investor, owner: plan?.owner || tender?.owner || '', location, local: localOf(location),
        planNo: plan?.planNo || tender?.planNo || '', planVersion: plan?.version || '', planSource: plan?.sourceId || '', decisionDate: plan?.decisionDate || null, tender: tender || null, notifyNo: tender?.notifyNo || '', url: tender?.url || '', stage, side: SIDE_OF[stage],
        // Kế hoạch còn đúng một gói chưa có thông báo mà e-GP ghi "còn gói chưa mời" thì chắc chắn là gói này; còn nhiều gói thì chưa biết gói nào.
        sure: stage !== 'SOON' || left === 1, priceHow: planned.how, opened: Boolean(tender && (tender.step > 1 || (tender.openDate && at(tender.openDate) < now))), price, winner: tender?.winner || '', winnerCodes: tender?.winnerCodes || [], winningPrice: tender?.winningPrice ?? null, cut: cutOf(tender), bidders: tender?.bidders || 0,
        closeDate: tender?.closeDate || null, publicDate: tender?.publicDate || null, awardDate: tender?.awardDate || tender?.postedDate || null, date: date || null, years: [...new Set([plan?.decisionDate, tender?.publicDate, tender?.closeDate, tender?.awardDate].map(yearOf).filter(Boolean))],
        aside: only && !main, work: main, unknownPlace: tender?.place === 'unknown', guessPlace: tender?.place === 'guess', fromStore: tender?.source === 'kho', relevance });
    };
    for (const plan of project.plans) { const left = plan.items.filter((item) => !item.tender).length; plan.items.forEach((item, i) => add(item.name, item.tender, plan, i, left, item)); for (const tender of plan.extra || []) add(tender.name, tender, plan); }
    for (const tender of project.loose || []) add(tender.name, tender, null);
  }
  return sortPackages([...new Map(out.map((pack) => [pack.id, pack])).values()]);
}
/** Tỷ lệ giảm giá (%): số e-GP cho phép tính (so với dự toán, không có thì giá gói); giá trúng cao hơn giá gói thì không tính. */
function cutOf(tender) {
  if (!tender || tender.stage !== 'DONE') return null;
  const own = Number(tender.cut), value = Number.isFinite(own) && tender.cut !== null ? own : Number(tender.price) > 0 && Number(tender.winningPrice) > 0 ? (1 - tender.winningPrice / tender.price) * 100 : NaN;
  return Number.isFinite(value) && value >= 0 && value < 100 ? Math.round(value * 100) / 100 : null;
}

/** Đếm gói. `aside`: gói tư vấn, bảo hiểm… đi kèm, không tính vào các số khác. `sure`: gói đúng điều đang tìm (không phải gần đúng). */
export function countPackages(packages) {
  const list = (packages || []).filter((pack) => !pack.aside), count = (test) => list.filter(test).length;
  return { all: list.length, chua: count((pack) => pack.side === 'chua'), da: count((pack) => pack.side === 'da'), sure: count((pack) => pack.relevance.tier > 1), unknownPlace: count((pack) => pack.unknownPlace), aside: (packages || []).length - list.length,
    stages: Object.fromEntries(PACK_STAGES.map((stage) => [stage, count((pack) => pack.stage === stage)])) };
}

const RANK = ['OPEN', 'SOON', 'WAIT', 'DONE', 'KNOWN', 'VOID'];
/** Cách xếp: phù hợp nhất (mặc định) · sát hạn nộp · mới nhất · giá lớn nhất. Gói chưa rõ tỉnh luôn đứng sau gói cùng mức. */
export function sortPackages(packages, by = 'relevance') {
  const exact = (pack) => Number(pack.relevance.tier > 1), tail = (a, b) => at(b.date) - at(a.date) || a.id.localeCompare(b.id), closing = (pack) => (pack.stage === 'OPEN' && pack.closeDate ? at(pack.closeDate) : Infinity), close = (a, b) => (closing(a) === closing(b) ? 0 : closing(a) - closing(b));
  const flag = (pick) => (a, b) => Number(Boolean(pick(b))) - Number(Boolean(pick(a)));
  const local = flag((pack) => pack.relevance.local), placed = flag((pack) => !pack.unknownPlace), narrow = flag((pack) => !pack.relevance.wide);
  const orders = {
    relevance: (a, b) => exact(b) - exact(a) || local(a, b) || placed(a, b) || b.relevance.tier - a.relevance.tier || b.relevance.share - a.relevance.share || RANK.indexOf(a.stage) - RANK.indexOf(b.stage) || narrow(a, b) || close(a, b) || tail(a, b),
    closing: (a, b) => close(a, b) || RANK.indexOf(a.stage) - RANK.indexOf(b.stage) || tail(a, b),
    newest: tail,
    price: (a, b) => (Number(b.price) || 0) - (Number(a.price) || 0) || tail(a, b)
  };
  return [...(packages || [])].sort(orders[by] || orders.relevance);
}

/** Lọc ngay trên kết quả đã có, không hỏi lại e-GP. Gói chưa rõ giá, chưa rõ năm thì GIỮ: bỏ đi là kết luận từ chỗ không có dữ liệu. */
export function filterPackages(packages, { side = '', stage = '', minPrice = 0, maxPrice = 0, owner = '', local = '', year = 0, winner = '', aside = false, matches = null } = {}) {
  const min = Number(minPrice) || 0, max = Number(maxPrice) || 0;
  return (packages || []).filter((pack) => (aside || !pack.aside) && (!side || pack.side === side) && (!stage || pack.stage === stage)
    && (!(min > 0) || pack.price === null || pack.price >= min) && (!(max > 0) || pack.price === null || pack.price <= max)
    && (!owner || pack.investor === owner) && (!local || pack.local === local) && (!winner || pack.winner === winner) && (!year || !pack.years.length || pack.years.includes(Number(year)))
    && (!matches || matches([pack.name, pack.project, pack.investor, pack.location, pack.notifyNo, pack.planNo, pack.winner])));
}
/** Các lựa chọn lọc rút ra từ chính kết quả, kèm số gói: chủ đầu tư, xã huyện, năm. Chỉ một lựa chọn thì khỏi hiện. */
export function facetsOf(packages) {
  const list = (packages || []).filter((pack) => !pack.aside), tally = (pick) => { const map = new Map(); for (const pack of list) for (const value of [].concat(pick(pack)).filter(Boolean)) map.set(value, (map.get(value) || 0) + 1); return [...map].map(([value, count]) => ({ value, count })); };
  const byCount = (a, b) => b.count - a.count || String(a.value).localeCompare(String(b.value), 'vi'), many = (rows) => (rows.length > 1 ? rows : []);
  return { owners: many(tally((pack) => pack.investor).sort(byCount)), locals: many(tally((pack) => pack.local).sort((a, b) => String(a.value).localeCompare(String(b.value), 'vi'))), years: many(tally((pack) => pack.years).sort((a, b) => b.value - a.value)) };
}

/* ------------------------------------------------------------------ mặt bằng giảm giá --- */
/** Dưới mức này thì chỉ liệt kê, không gọi là "thường". */
export const INSIGHT_MIN = 5;
/**
 * Từ các gói đã có kết quả đang hiện: giảm giá ở giữa, khoảng thường gặp (một nửa số gói nằm trong đó), ai hay trúng. Ít hơn 5 gói có đủ giá thì `median` là null.
 */
export function awardInsight(packages) {
  const done = (packages || []).filter((pack) => pack.stage === 'DONE' && !pack.aside), cuts = done.map((pack) => pack.cut).filter((value) => value !== null).sort((a, b) => a - b), names = new Map();
  // Tên liên danh ("Liên danh Gói thầu số 14") không cho biết ai: không xếp hạng.
  for (const pack of done) if (pack.winner && !/^liên danh/iu.test(pack.winner.normalize('NFC'))) names.set(pack.winner, (names.get(pack.winner) || 0) + 1);
  const enough = cuts.length >= INSIGHT_MIN, round = (value) => Math.round(value * 10) / 10;
  return { done: done.length, priced: cuts.length, median: enough ? round(quantile(cuts, 0.5)) : null, low: enough ? round(quantile(cuts, 0.25)) : null, high: enough ? round(quantile(cuts, 0.75)) : null, most: cuts.length ? cuts[cuts.length - 1] : null,
    winners: [...names].map(([name, count]) => ({ name, count })).filter((row) => row.count > 1).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'vi')).slice(0, 3) };
}
/* Loại việc ngoài nghề nước mà công ty hạ tầng hay làm. Trong một nhóm, cụm dài đứng trước. */
const OTHER_KINDS = [['đường giao thông', 'đường'], ['cầu'], ['thoát nước'], ['san nền'], ['chiếu sáng'], ['vỉa hè'], ['khu tái định cư', 'khu dân cư'], ['trường mầm non', 'trường tiểu học', 'trường trung học cơ sở', 'trường học', 'trường'], ['nhà văn hóa'], ['trụ sở'], ['trạm y tế']];
/**
 * Loại công trình của một tên, tối đa hai cụm. Việc đứng TRƯỚC là việc chính: "Khoan phụt chống thấm đập hồ Phước Lợi" → "khoan phụt, chống thấm" (đập, hồ là chỗ làm);
 * "Thay thế cống lấy nước hồ Cây Dầu" → "cống lấy nước".
 */
export function kindOf(name) {
  const text = String(name || '').normalize('NFC').toLowerCase(), at = (word) => text.indexOf(word); let best = null;
  for (const words of [...TRADE_GROUPS.map((group) => group.words), ...OTHER_KINDS]) {
    const hits = phraseHits(name, words).filter((word) => at(word) >= 0).sort((a, b) => at(a) - at(b));
    if (hits.length && (!best || at(hits[0]) < at(best[0]))) best = hits;
  }
  return best ? best.slice(0, 2).join(', ') : '';
}
/** Lượt tìm "gói tương tự đã có kết quả": cùng loại công trình, giá từ một nửa tới gấp đôi, ở cùng tỉnh. Không nhận ra loại công trình thì null. */
export function similarAsk(pack, criteria = {}) {
  const kind = kindOf(pack.project) || kindOf(pack.name) || kindOf(pack.relevance?.phrase || '');
  if (!kind) return null;
  const price = Number(pack.price) || 0, round = (value) => Math.round(value / 1e8) * 1e8;
  return { words: kind, province: criteria.province || '', category: criteria.category || '', days: 0, view: { side: 'da', stage: 'DONE', ...(price > 0 ? { minPrice: round(price / 2), maxPrice: round(price * 2) } : {}) } };
}

/* ------------------------------------------------------------------ gửi cho người khác --- */
/** Tên đọc trước và dòng phụ. Tên gói chung chung ("Gói thầu số 04: Thi công xây dựng") thì đưa tên dự án lên, vì đó mới là thứ người dùng nhớ. */
export function titlesOf(pack) {
  const vague = Boolean(pack.project) && isVagueTitle(pack.name);
  return vague ? { title: pack.project, second: pack.name, label: '' } : { title: pack.name, second: pack.project, label: pack.project ? 'Dự án: ' : '' };
}
const STAMP = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hour12: false });
const DAY = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
const hourDay = (value) => { const parts = Object.fromEntries(STAMP.formatToParts(at(value)).map((part) => [part.type, part.value])); return `${parts.hour}:${parts.minute} ngày ${parts.day}/${parts.month}/${parts.year}`; };
/** Một câu nói rõ tình trạng gói, dùng cho tin gửi đi và cho tệp Excel. */
export function stateText(pack) {
  const percent = pack.cut !== null ? ` (giảm ${String(Math.round(pack.cut * 10) / 10).replace('.', ',')}%)` : '';
  if (pack.stage === 'OPEN') return pack.closeDate ? `Đang mời thầu, nộp trước ${hourDay(pack.closeDate)}` : 'Đang mời thầu, chưa rõ hạn nộp';
  if (pack.stage === 'WAIT') return `${pack.opened ? 'Đã mở thầu' : 'Đã đóng thầu'}${pack.closeDate ? ` ${DAY.format(at(pack.closeDate))}` : ''}, chờ kết quả`;
  if (pack.stage === 'DONE') return pack.winner ? `Đã có kết quả${pack.awardDate ? ` ${DAY.format(at(pack.awardDate))}` : ''}: ${pack.winner} trúng${Number(pack.winningPrice) > 0 ? ` ${moneyShort(pack.winningPrice)}${percent}` : ''}` : 'Đã có kết quả, e-GP chưa ghi tên đơn vị trúng';
  if (pack.stage === 'VOID') return 'Huỷ thầu hoặc không chọn được nhà thầu';
  if (pack.stage === 'SOON') return `Chưa mời thầu${pack.sure ? '' : ' (e-GP ghi kế hoạch còn gói chưa mời, chưa nói rõ gói nào)'}${pack.decisionDate ? `, kế hoạch duyệt ${DAY.format(at(pack.decisionDate))}` : ''}`;
  return 'Chưa thấy thông báo mời thầu';
}
/** Đoạn chữ gửi Zalo, thư: đủ để người nhận tra lại được gói đó. */
export function shareText(pack) {
  return [pack.name, pack.project && `Dự án: ${pack.project}`, pack.investor && `Chủ đầu tư: ${pack.investor}`, pack.location && `Địa điểm: ${pack.location}`, Number(pack.price) > 0 && `${pack.priceHow === 'max' ? 'Giá gói lớn nhất trong kế hoạch' : 'Giá gói'}: ${formatMoney(pack.price)}`, stateText(pack),
    [pack.notifyNo && `Mã TBMT: ${pack.notifyNo}`, pack.planNo && `Mã kế hoạch: ${pack.planNo}`].filter(Boolean).join(' · '), pack.url].filter(Boolean).join('\n');
}
/** Khoá nhận ra cùng một gói giữa hai lượt tìm, kể cả khi gói vừa chuyển từ kế hoạch sang mời thầu. */
export const memoKey = (pack) => `${pack.id}|${pack.stage}`;
