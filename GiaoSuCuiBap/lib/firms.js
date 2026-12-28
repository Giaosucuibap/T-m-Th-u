/* ============================================================================
 *  NĂNG LỰC NHÀ THẦU THEO HẠNG MỤC (4.30.0)
 *
 *  Yêu cầu của người dùng (26/12/2026), nói về lượt tìm "hồ chứa, đập, khoan phụt" với "Mọi gói, cả kết quả": "Mình muốn bạn phát triển về chức năng này để đánh
 *  giá năng lực của các nhà thầu tương tự về hạng mục thi công này".
 *
 *  Từ các gói đã có kết quả đúng hạng mục đang tìm → ai đã trúng → từng nhà thầu mạnh tới đâu ở ĐÚNG hạng mục đó, so với gói đang nhắm và so với công ty mình.
 *
 *  HAI MỨC DỮ LIỆU, không trộn lẫn:
 *    tạm tính  chỉ dựa trên các gói vừa tìm thấy: một nhà thầu hiện hai gói có thể thật ra đã làm hai mươi;
 *    đọc đủ    hỏi e-GP theo MÃ SỐ THUẾ (`winningCode`), cách hỏi đã chạy thật ở trang Nhà thầu trúng và Hồ sơ 360: ra mọi gói xây lắp đã trúng trong năm năm, kể cả
 *              gói trúng theo liên danh. Đọc rồi thì nằm trong SỔ trên máy (`firmBook`), lần sau khỏi hỏi lại.
 *
 *  SÁU ĐIỀU e-GP KHÔNG CÔNG BỐ trong danh sách kết quả, nên phần mềm phải nói ra chứ không đoán:
 *    · loại kết cấu, cấp công trình của gói: E-HSMT xét hợp đồng tương tự theo cả hai, nên phần mềm chỉ dám nói "đủ về giá trị", không nói "đủ hợp đồng tương tự";
 *    · phần việc của từng thành viên liên danh: gói liên danh không bao giờ được cộng cho một bên, và không tự nó chứng minh "đủ hợp đồng tương tự";
 *    · gói đã nghiệm thu chưa, nghiệm thu ngày nào: "đã trúng" không phải "đã hoàn thành", gói mới trúng chưa đủ một năm thì ghi rõ là có thể chưa xong. E-HSMT đếm năm theo ngày
 *      nghiệm thu, ở đây chỉ có ngày trúng: gói trúng từ sáu, bảy năm trước mà vừa nghiệm thu thì bị sót, không bao giờ bị tính thừa;
 *    · địa bàn của gói: suy từ chủ đầu tư, không suy được thì để là chưa rõ;
 *    · gói đã dự mà trượt: chỉ biết ở những gói máy này đã đọc biên bản mở thầu;
 *    · hợp đồng làm thầu phụ, hợp đồng với tư nhân: nhà thầu vẫn đem ra chứng minh được, nên phần mềm chỉ nói "chưa thấy đủ", không nói là không đủ.
 *
 *  ĐIỂM là để xếp thứ tự và để biết yếu ở đâu, KHÔNG phải xác suất trúng thầu và không thay việc chấm hồ sơ. Tiêu chí nào chưa có dữ liệu thì bỏ ra khỏi mẫu số,
 *  không tính là 0. Tệp thuần tính toán.
 * ========================================================================== */
import { cleanText } from './core.js';
import { normalizeKqlcntRecord, classifyWinningResult, buildKqlcntDetailUrl, toWinningCode, normalizeTaxCodeForEgp } from './kqlcnt.js';
import { relevanceOf, wideOf, ownerCode, placeOfResult, resultQuery, projectQuery, isPlanCode, nameKey, CODES_PER_QUERY } from './discover.js';
import { kindOf } from './packages.js';
import { isVagueTitle, mainWork } from './trade-words.js';
import { isNamed } from './recall.js';
import { quantile } from './stats.js';
import { moneyShort } from './nl-query.js';

/** Hỏi gộp mấy nhà thầu một câu, mỗi lần bấm đọc tối đa mấy nhà thầu, mỗi câu đọc mấy trang (50 gói một trang). */
export const FIRMS_PER_QUERY = 5, FIRMS_PER_RUN = 20, FIRM_PAGES = 12;
/** Đọc năm năm: E-HSMT xây lắp hỏi hợp đồng tương tự của 3 tới 5 năm gần nhất. Đọc quá một tháng thì mời đọc lại. */
export const READ_YEARS = 5, STALE_DAYS = 30;
/** Sổ trên máy giữ chừng này nhà thầu, mỗi nhà thầu chừng này gói mới nhất. */
export const FIRMS_KEPT = 60, ROWS_KEPT = 150;
/** Giá trị hợp đồng tương tự thường khoảng 50% giá trị xây lắp của gói đang xét, theo các bài hướng dẫn trên Báo Đấu thầu (gần nhất 30/9/2026); chưa mở được bản gốc Thông tư 79/2025/TT-BTC
    để đối chiếu. E-HSMT của từng gói mới là số đúng, nên màn hình cho đổi. */
export const RATIO = 50;
/** Dưới mức này thì gói vừa trúng có thể chưa làm xong: chưa đem ra làm hợp đồng tương tự được. */
export const YOUNG_MONTHS = 12;
/** Gói trúng trong khoảng này được coi là việc đang có trên tay. */
export const BUSY_MONTHS = 18;

const DAY = 86_400_000, VN = 7 * 3_600_000;
/* Mỗi lần xếp, lọc phải đọc lại hàng nghìn mốc ngày: nhớ kết quả, đọc chữ ra ngày một lần thôi. */
const times = new Map();
const at = (value) => { if (!value) return 0; let ms = times.get(value); if (ms === undefined) { ms = Date.parse(value) || 0; if (times.size > 20_000) times.clear(); times.set(value, ms); } return ms; };
const clip = (value, max) => { const text = cleanText(value); return text.length > max ? `${text.slice(0, max - 1)}…` : text; };
const vnYear = (ms) => new Date(ms + VN).getUTCFullYear();
const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
const monthsSince = (value, now) => (at(value) ? (now - at(value)) / (30.44 * DAY) : Infinity);
/** Từ ngày 1 tháng 1 của `years` năm trước, giờ Việt Nam: đúng cách E-HSMT ghi mốc tính hợp đồng tương tự. */
export const sinceOf = (years, now = Date.now()) => Date.UTC(vnYear(now) - years, 0, 1) - VN;
/** "11/2025" */
export const monthYear = (value) => { const ms = at(value); if (!ms) return ''; const day = new Date(ms + VN); return `${day.getUTCMonth() + 1}/${day.getUTCFullYear()}`; };
const JOINT_NAME = /^\s*li[eê]n danh/iu;

/* ------------------------------------------------------------------ một gói đã trúng --- */
const LINK_KEYS = ['id', 'notifyId', 'inputResultId', 'bidOpenId', 'techReqId', 'bidPreNotifyResultId', 'bidPreOpenId', 'processApply', 'bidMode', 'isInternet', 'caseKHKQ', 'bidForm'];
/** Bản ghi kết quả của e-GP → phần cần để đánh giá, vài trăm byte. Không có người trúng, hoặc thiếu mã số thuế thì null. */
export function compactAward(raw) {
  const r = normalizeKqlcntRecord(raw);
  if (!r || !r.winningTaxCodes.length || classifyWinningResult(r).state !== 'MATCH') return null;
  const link = Object.fromEntries(LINK_KEYS.filter((key) => raw[key] !== undefined && raw[key] !== null && raw[key] !== '').map((key) => [key, String(raw[key]).slice(0, 60)]));
  return { no: r.notifyNo, name: clip(r.bidName, 240), plan: isPlanCode(r.planNo) ? r.planNo : '', project: '', investor: clip(r.investorName || r.procuringEntityName, 160), owner: ownerCode(r.investorCode) || ownerCode(r.procuringEntityCode),
    price: r.priceBasis ?? null, value: r.winningPrice ?? null, cut: r.discountRate ?? null, at: r.decisionDate || r.publicDateKqlcnt || null, codes: r.winningTaxCodes.slice(0, 12), joint: r.isVenture, who: clip(r.winnerName, 160),
    members: r.isVenture ? r.memberNames.slice(0, 12).map((name) => clip(name, 120)) : [], bidders: r.numBidderJoin || 0, form: r.bidForm || '', link };
}
/** Gói vừa tìm thấy ở trang Tìm theo từ gợi ý → cùng hình dạng. */
export function awardOfPack(pack) {
  const codes = (pack.winnerCodes || []).map(normalizeTaxCodeForEgp).filter(Boolean);
  if (pack.stage !== 'DONE' || !codes.length) return null;
  return { no: pack.notifyNo, name: pack.name, plan: pack.planNo || '', project: pack.project || '', investor: pack.investor, owner: pack.owner, price: pack.price ?? null, value: pack.winningPrice ?? null, cut: pack.cut ?? null, at: pack.awardDate || null,
    codes, joint: codes.length > 1 || JOINT_NAME.test(pack.winner || ''), who: pack.winner || '', members: [], bidders: pack.bidders || 0, form: pack.tender?.form || '', link: null, url: pack.url || '', place: pack.unknownPlace ? '' : 'in' };
}
/** Đường dẫn tới đúng trang kết quả của gói trên e-GP, để người dùng tự kiểm chứng. */
export const awardUrl = (award) => award.url || (award.link ? buildKqlcntDetailUrl({ ...award.link, notifyNo: award.no, planNo: award.plan }) : '');

/* ------------------------------------------------------------------ hỏi e-GP --- */
/** Mọi gói xây lắp, hỗn hợp các nhà thầu này đã trúng, kể cả trong liên danh. */
export function firmQuery(codes, { since = 0, until = 0 } = {}) {
  const { index, filters } = resultQuery('', { since, until });
  return { index, filters: [...filters, { fieldName: 'winningCode', searchType: 'in', fieldValues: [...new Set(codes.map(toWinningCode).filter(Boolean))] }, { fieldName: 'investField', searchType: 'in', fieldValues: ['XL', 'HON_HOP'] }] };
}
export const firmTask = (firms, scope) => ({ step: 'firms', mode: 'tbmt', firms, query: firmQuery(firms, scope), maxPages: FIRM_PAGES, purpose: 'results' });
export const firmTasks = (codes, scope) => chunk([...new Set(codes.map(normalizeTaxCodeForEgp).filter(Boolean))].slice(0, FIRMS_PER_RUN), FIRMS_PER_QUERY).map((firms) => firmTask(firms, scope));
/** Gói tên chung chung ("Gói thầu số 04: Thi công xây dựng") thì phải biết tên dự án mới biết là hạng mục gì. Hỏi theo mã kế hoạch, gói lớn trước. */
const NAME_QUERIES = 4;
export function nameTasks(awards, names = {}) {
  const codes = [...new Set((awards || []).filter((award) => award.plan && !names[award.plan] && isVagueTitle(award.name)).sort((a, b) => (Number(b.value) || 0) - (Number(a.value) || 0)).map((award) => award.plan))].slice(0, CODES_PER_QUERY * NAME_QUERIES);
  return chunk(codes, CODES_PER_QUERY).map((list) => ({ step: 'projects', mode: 'khlcnt', codes: list, control: '', query: projectQuery(list), maxPages: 2, purpose: 'results' }));
}

/* ------------------------------------------------------------------ sổ trên máy --- */
/** Sổ đọc từ bộ nhớ: sai dạng thì bỏ mục đó, không làm hỏng cả sổ. */
export function safeBook(raw) {
  const out = {};
  for (const [code, one] of Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {})) {
    if (normalizeTaxCodeForEgp(code) !== code || !one || !Array.isArray(one.rows) || !at(one.at)) continue;
    out[code] = { code, name: String(one.name || ''), at: one.at, since: Number(one.since) || 0, whole: Boolean(one.whole), short: Boolean(one.short), rows: one.rows.filter((row) => row && typeof row.no === 'string' && Array.isArray(row.codes)) };
  }
  return out;
}
/**
 * Ghi kết quả một lượt đọc vào sổ. `unfinished`: mã nào e-GP trả chưa hết (rớt mạng giữa chừng): giữ thêm các gói cũ đã biết và ghi là chưa đủ (`short`) để lần sau mời đọc lại.
 * `whole` false mà không `short` là nhà thầu quá nhiều gói, sổ chỉ giữ phần mới nhất: đọc lại cũng vậy.
 * @returns {object} sổ mới
 */
export function learnFirms(book, { codes = [], awards = [], names = {}, at: when = new Date().toISOString(), since = 0, unfinished = new Set() } = {}) {
  const next = { ...safeBook(book) }, titled = awards.map((award) => (names[award.plan] && names[award.plan] !== award.project ? { ...award, project: clip(names[award.plan], 240) } : award));
  for (const code of codes) {
    const mine = titled.filter((award) => award.codes.includes(code)), had = next[code], short = unfinished.has(code), merged = new Map((short ? had?.rows || [] : []).map((row) => [row.no, row]));
    for (const row of mine) merged.set(row.no, row);
    if (short && !mine.length) continue;          // chưa đọc được gì thì giữ nguyên mục cũ, đừng ghi thành "vừa đọc xong, không có gói nào"
    const rows = [...merged.values()].sort((a, b) => at(b.at) - at(a.at));
    next[code] = { code, name: had?.name || '', at: when, since, whole: !short && rows.length < ROWS_KEPT, short, rows: rows.slice(0, ROWS_KEPT) };
  }
  const known = resolveNames(Object.values(next).flatMap((one) => one.rows), Object.fromEntries(Object.values(next).filter((one) => one.name).map((one) => [one.code, one.name])));
  for (const code of codes) if (next[code]) next[code].name = known.get(code) || next[code].name;
  return Object.fromEntries(Object.entries(next).sort(([, a], [, b]) => at(b.at) - at(a.at)).slice(0, FIRMS_KEPT));
}
/**
 * Tên của từng mã số thuế. e-GP ghi danh sách mã và danh sách tên của một liên danh theo hai thứ tự KHÁC nhau, nên không ghép theo vị trí. Tên chắc chắn lấy từ gói trúng một mình;
 * mã chỉ thấy trong liên danh thì lấy tên có mặt ở MỌI liên danh của nó sau khi bỏ các tên đã biết là của người khác, và chỉ nhận khi còn đúng một tên.
 */
export function resolveNames(rows, given = {}) {
  const known = new Map(Object.entries(given).filter(([, name]) => name)), joint = new Map();
  for (const row of rows || []) {
    if (!row.joint && row.codes.length === 1 && row.who && !known.has(row.codes[0])) known.set(row.codes[0], row.who);
    if (row.joint && row.members?.length) for (const code of row.codes) joint.set(code, [...(joint.get(code) || []), row]);
  }
  for (let round = 0; round < 2; round++) for (const [code, list] of joint) {
    if (known.has(code)) continue;
    let left = null;
    for (const row of list) {
      const others = new Set(row.codes.filter((one) => one !== code).map((one) => nameKey(known.get(one) || '')).filter(Boolean)), mine = row.members.filter((name) => !others.has(nameKey(name)));
      const keys = new Set(mine.map(nameKey)); left = left ? left.filter((name) => keys.has(nameKey(name))) : mine;
    }
    const unique = [...new Map((left || []).map((name) => [nameKey(name), name])).values()];
    if (unique.length === 1) known.set(code, unique[0]);
  }
  return known;
}

/* ------------------------------------------------------------------ đúng hạng mục không --- */
/** Các hạng mục đem ra so. "hồ chứa Đạ Tẻh" là một công trình cụ thể: so năng lực thì so trên loại công trình ("hồ chứa"). Tìm bằng mã thì lấy loại công trình trong tên gói. */
export function tradesOf(criteria = {}, packs = []) {
  const own = (criteria.phrases || []).map((phrase) => (isNamed(phrase) ? mainWork(phrase) || phrase : phrase));
  const list = own.length ? own : (packs || []).filter((pack) => !pack.aside).slice(0, 3).flatMap((pack) => (kindOf(pack.project) || kindOf(pack.name)).split(', '));
  return [...new Map(list.filter(Boolean).map((phrase) => [nameKey(phrase), phrase])).values()].slice(0, 4);
}
const vagueMemo = new WeakMap();
/** Chỉ ghi "Thi công xây dựng", máy cũng chưa biết tên dự án: không nói được là hạng mục gì. */
const isBlankTitle = (row) => { if (row.project) return false; if (!vagueMemo.has(row)) vagueMemo.set(row, isVagueTitle(row.name)); return vagueMemo.get(row); };
const hitsMemo = new WeakMap(), wideMemo = new Map();
const wideFor = (phrase) => { if (!wideMemo.has(phrase)) wideMemo.set(phrase, wideOf([phrase])); return wideMemo.get(phrase); };
/** Gói này thuộc những hạng mục nào trong các hạng mục đang so. Chỉ nhắc tới công trình ("Đường vào hồ chứa Tân Hòa") thì không tính là đã làm công trình đó. */
export function tradeHits(award, trades) {
  const key = trades.join('|'); let memo = hitsMemo.get(award); if (!memo) hitsMemo.set(award, memo = {});
  if (memo.key === key && memo.project === award.project) return memo.hits;
  const texts = { project: award.project ? [award.project] : [], packages: [award.name] };
  const hits = trades.filter((phrase) => { const r = relevanceOf(texts, [phrase], wideFor(phrase)); return r.tier >= 3 && !r.aside; });
  Object.assign(memo, { key, project: award.project, hits }); return hits;
}
/** Gói chưa mở thầu này thuộc những hạng mục nào trong các hạng mục đang so: nhắm gói khoan phụt thì hợp đồng tương tự cũng phải là khoan phụt. */
export const packTrades = (pack, trades) => tradeHits({ name: pack.name || '', project: pack.project || '' }, trades);
/** Các gói chưa mở thầu có ghi giá, để chọn "chấm cho gói nào": gói đang mời đứng trước, sát hạn nhất đứng đầu. */
export function targetsOf(packs, max = 30) {
  const closing = (pack) => (pack.stage === 'OPEN' && at(pack.closeDate) ? at(pack.closeDate) : Infinity);
  return (packs || []).filter((pack) => pack.side === 'chua' && !pack.aside && pack.relevance?.tier > 1 && Number(pack.price) > 0)
    .sort((a, b) => (closing(a) === closing(b) ? 0 : closing(a) - closing(b)) || Number(b.price) - Number(a.price)).slice(0, max);
}

/* ------------------------------------------------------------------ đánh giá --- */
export const GRADES = Object.freeze([{ id: 'manh', label: 'Mạnh', from: 75 }, { id: 'kha', label: 'Khá', from: 60 }, { id: 'vua', label: 'Trung bình', from: 40 }, { id: 'it', label: 'Ít kinh nghiệm', from: 0 }]);
/**
 * Trần điểm theo hợp đồng tương tự. E-HSMT xét mục này đạt hoặc không đạt, thiếu là dừng ngay ở bước năng lực, nên nhiều gói nhỏ không bù được:
 * chắc chắn thiếu thì chưa thể xếp "Khá", chưa chắc đủ (mới trúng, liên danh, không rõ giá) thì chưa thể xếp "Mạnh".
 */
export const CAPS = Object.freeze({ thieu: 59, xem: 74, ro: 74 });
export const FIT_LABEL = Object.freeze({ du: 'Đủ về giá trị', xem: 'Cần xem thêm', thieu: 'Chưa thấy đủ', ro: 'Chưa rõ giá' });
export const PARTS = Object.freeze({ kn: ['Kinh nghiệm', 35], qm: ['Quy mô', 30], gd: ['Gần đây', 10], db: ['Quen địa bàn', 10], ct: ['Thắng khi có cạnh tranh', 15] });
const largest = (rows) => rows.reduce((best, row) => (Number(row.value) > 0 && (!best || row.value > best.value) ? row : best), null);
/** Trúng đã qua một năm: nhiều khả năng đã làm xong. Không ghi ngày thì không dám nói. */
const aged = (row, now) => at(row.at) > 0 && monthsSince(row.at, now) >= YOUNG_MONTHS;
/** Vừa trúng chưa đầy một năm: có thể còn đang thi công. */
export const isYoung = (row, now = Date.now()) => at(row.at) > 0 && monthsSince(row.at, now) < YOUNG_MONTHS;
const sum = (rows) => rows.reduce((total, row) => total + (Number(row.value) > 0 ? Number(row.value) : 0), 0);
function tally(rows, pick) {
  const map = new Map();
  for (const row of rows) for (const [key, name] of pick(row)) { if (!key) continue; const had = map.get(key) || { key, name, count: 0 }; had.count++; if (!had.name) had.name = name; map.set(key, had); }
  return [...map.values()].sort((a, b) => b.count - a.count || String(a.name).localeCompare(String(b.name), 'vi'));
}

/**
 * Đủ giá trị hợp đồng tương tự cho gói đang nhắm chưa? `need`: giá trị một hợp đồng cùng hạng mục phải có. Chỉ xét giá trị: loại kết cấu, cấp công trình thì e-GP không ghi.
 *   du    đã trúng MỘT MÌNH gói từ mức đó trở lên, và đã qua một năm
 *   xem   có gói đủ lớn nhưng mới trúng (`young`), hoặc là gói liên danh (`joint`): phải hỏi thêm mới biết
 *   thieu chưa có gói nào đủ lớn · ro có gói đúng hạng mục nhưng e-GP không ghi giá
 */
export function fitOf(same, need, now = Date.now()) {
  if (!(need > 0)) return null;
  const solo = same.filter((row) => !row.joint), done = largest(solo.filter((row) => aged(row, now))), any = largest(solo), group = largest(same.filter((row) => row.joint));
  if (done?.value >= need) return { state: 'du', why: 'solo', award: done };
  if (any?.value >= need) return { state: 'xem', why: 'young', award: any };
  if (group?.value >= need) return { state: 'xem', why: 'joint', award: group };
  if (same.length && !any && !group) return { state: 'ro', why: 'noprice', award: null };
  return { state: 'thieu', why: same.length ? 'short' : 'none', award: any || group };
}

/**
 * Chấm năm tiêu chí, tổng 100. Tiêu chí không có dữ liệu thì `points` là null và bỏ ra khỏi mẫu số.
 *   kn 35  số gói cùng hạng mục, gói liên danh tính một nửa; từ 8 gói là đủ điểm. Gói thứ hai đáng giá hơn gói thứ bảy nên không tăng đều
 *   qm 30  gói tự làm lớn nhất so với mức hợp đồng tương tự phải có. Đạt mức: đủ điểm, mới trúng chưa qua một năm: 24. Chưa đạt thì giảm nhanh. Liên danh cao nhất 15
 *   gd 10  gói gần nhất cách đây bao lâu · db 10  số gói ở đúng tỉnh đang tìm
 *   ct 15  phần gói thắng khi có từ hai nhà thầu dự; dưới ba gói thì mẫu quá nhỏ, chia cho ba
 * `raw` là tổng trước khi áp trần (CAPS), dùng để phân hơn thua giữa những người cùng chạm trần.
 */
export function scoreOf({ solo, joint, bestSolo, bestDone = bestSolo, bestJoint, last, here, open }, { need = 0, placed = false, fit = null, now = Date.now() } = {}) {
  const parts = [], add = (id, points, note) => parts.push({ id, label: PARTS[id][0], max: PARTS[id][1], points: points === null ? null : Math.round(points * 10) / 10, note });
  const x = solo + joint * 0.5, count = solo + joint, months = monthsSince(last, now);
  add('kn', 35 * Math.min(1, Math.log2(1 + x) / Math.log2(9)), count ? `${count} gói cùng hạng mục${!joint ? ', đều tự làm' : !solo ? ', đều là liên danh (tính một nửa)' : `: ${solo} tự làm, ${joint} liên danh (tính một nửa)`}` : 'Chưa trúng gói nào cùng hạng mục');
  if (need > 0) {
    const own = Number(bestSolo?.value) || 0, done = Number(bestDone?.value) || 0, group = Number(bestJoint?.value) || 0, short = (value) => 20 * Math.min(1, value / need) ** 1.5;
    add('qm', own || group || !count ? (done >= need ? 30 : own >= need ? 24 : Math.max(short(own), 15 * Math.min(1, group / need) ** 1.5)) : null,
      own || group ? [own ? `tự làm lớn nhất ${moneyShort(own)}${own >= need && done < need ? ', mới trúng' : ''}` : 'chưa tự làm gói nào có giá', group ? `liên danh lớn nhất ${moneyShort(group)}` : '', `cần ${moneyShort(need)}`].filter(Boolean).join(', ') : count ? 'e-GP không ghi giá trúng' : `cần một gói từ ${moneyShort(need)}`);
  } else add('qm', null, 'chưa ghi cỡ gói đang nhắm');
  add('gd', months <= 12 ? 10 : months <= 24 ? 7 : months <= 36 ? 4 : months <= 60 ? 2 : 0, last ? `gói gần nhất ${monthYear(last)}` : 'chưa có gói nào');
  if (placed) add('db', here.known ? [0, 4, 6, 8, 9][here.count] ?? 10 : count ? null : 0, here.known ? `${here.count} trong ${here.known} gói biết nơi làm là ở tỉnh này` : count ? 'chưa biết các gói của họ ở tỉnh nào' : 'chưa có gói nào ở tỉnh này');
  add('ct', open.known ? 15 * (open.many / Math.max(3, open.known)) : count ? null : 0, open.known ? `${open.many} trong ${open.known} gói có từ hai nhà thầu dự` : count ? 'e-GP không ghi số nhà thầu dự' : 'chưa có gói nào');
  const known = parts.filter((part) => part.points !== null), max = known.reduce((total, part) => total + part.max, 0), raw = max ? Math.round((known.reduce((got, part) => got + part.points, 0) / max) * 100) : 0, total = Math.min(raw, CAPS[fit?.state] ?? 100);
  return { total, raw, parts, grade: GRADES.find((grade) => total >= grade.from) };
}

/**
 * Đánh giá các nhà thầu.
 * @param {{packs:object[], book?:object, criteria?:object, target?:number, ratio?:number, years?:number, own?:string, places?:object, seen?:object, now?:number}} input
 *   packs: gói đang có trên màn hình (lib/packages.js) · book: sổ đã đọc · target: giá gói đang nhắm (đồng) · ratio: hợp đồng tương tự tối thiểu bằng bao nhiêu phần trăm ·
 *   only: chỉ so trên những hạng mục này (nhắm một gói cụ thể); để trống là mọi hạng mục của lượt tìm ·
 *   places: mã chủ đầu tư → các tỉnh máy đã gặp chủ đầu tư đó · seen: mã số thuế → số liệu từ biên bản mở thầu đã đọc trên máy
 */
export function assessFirms({ packs = [], book = {}, criteria = {}, only = [], target = 0, ratio = RATIO, years = READ_YEARS, own = '', places = {}, seen = {}, now = Date.now() }) {
  const every = tradesOf(criteria, packs), picked = every.filter((phrase) => (only || []).includes(phrase)), trades = picked.length ? picked : every, need = target > 0 ? (target * ratio) / 100 : 0, since = sinceOf(years, now), mine = normalizeTaxCodeForEgp(own);
  const wanted = [...String(criteria.province || '').split(/\s*[,;]\s*/).filter(Boolean), ...(criteria.former || [])], placed = wanted.length > 0;
  const found = packs.filter((pack) => !pack.aside && pack.relevance?.tier > 1).map(awardOfPack).filter(Boolean), firms = new Map();
  const nameless = packs.filter((pack) => pack.stage === 'DONE' && !pack.aside && pack.relevance?.tier > 1 && !(pack.winnerCodes || []).length).length;
  for (const award of found) for (const code of award.codes) firms.set(code, { from: 'search', extra: [...(firms.get(code)?.extra || []), award] });
  // Nhà thầu đã có trong sổ mà lượt tìm này không gặp (trúng từ mấy năm trước): từng làm đúng hạng mục, đúng tỉnh thì cũng đưa vào.
  for (const code of Object.keys(book)) if (!firms.has(code)) firms.set(code, { from: 'book', extra: [] });
  if (mine && !firms.has(mine)) firms.set(mine, { from: 'own', extra: [] });
  const names = resolveNames([...found, ...Object.values(book).flatMap((one) => one.rows)], Object.fromEntries([...Object.values(seen).filter((one) => one.name).map((one) => [one.code, one.name]), ...Object.values(book).filter((one) => one.name).map((one) => [one.code, one.name])]));
  // Chủ đầu tư nào vừa có gói tìm thấy trong tỉnh thì các gói khác của họ cũng coi như ở tỉnh này, trừ khi danh bạ cho biết họ còn làm ở tỉnh khác.
  const local = new Set(packs.filter((pack) => pack.owner && !pack.unknownPlace).map((pack) => pack.owner));
  const whereOf = (row) => (row.place ? row.place : placeOfResult({ investor: row.investor, name: `${row.name} ${row.project}` }, { wanted, seen: places[row.owner]?.length ? places[row.owner] : local.has(row.owner) ? wanted.slice(0, 1) : [] }).place);
  const out = [];
  for (const [code, { from, extra }] of firms) {
    const entry = book[code], rows = new Map((entry?.rows || []).map((row) => [row.no, row]));
    for (const row of extra) { const had = rows.get(row.no); rows.set(row.no, had ? { ...had, project: had.project || row.project, place: row.place, url: row.url || '' } : row); }
    const all = [...rows.values()].filter((row) => !at(row.at) || at(row.at) >= since), same = all.filter((row) => tradeHits(row, trades).length > 0).sort((a, b) => at(b.at) - at(a.at)), isOwn = code === mine;
    const spots = placed ? same.map(whereOf) : [], here = { count: spots.filter((one) => one === 'in' || one === 'guess').length, known: spots.filter(Boolean).length };
    if (!isOwn && (!same.length || (from === 'book' && placed && !here.count))) continue;
    const tradesHit = same.map((row) => tradeHits(row, trades)), solo = same.filter((row) => !row.joint), joint = same.filter((row) => row.joint), cuts = same.map((row) => row.cut).filter((cut) => Number.isFinite(cut) && cut >= 0 && cut < 100), known = same.filter((row) => row.bidders > 0);
    const facts = { solo: solo.length, joint: joint.length, bestSolo: largest(solo), bestDone: largest(solo.filter((row) => aged(row, now))), bestJoint: largest(joint), last: same[0]?.at || null, here, open: { known: known.length, many: known.filter((row) => row.bidders > 1).length } };
    const recent = all.filter((row) => monthsSince(row.at, now) <= BUSY_MONTHS), fit = fitOf(same, need, now), score = scoreOf(facts, { need, placed, fit, now });
    out.push({ code, name: names.get(code) || entry?.name || '', own: isOwn, from, read: entry ? { at: entry.at, whole: entry.whole, short: Boolean(entry.short), stale: now - at(entry.at) > STALE_DAYS * DAY } : null, same, count: same.length, ...facts,
      soloValue: sum(solo), jointValue: sum(joint), trades: trades.map((phrase) => ({ phrase, count: tradesHit.filter((hits) => hits.includes(phrase)).length })),
      years: tally(same.filter((row) => at(row.at)), (row) => [[String(vnYear(at(row.at))), String(vnYear(at(row.at)))]]).map(({ name, count }) => ({ year: Number(name), count })).sort((a, b) => b.year - a.year),
      owners: tally(same, (row) => [[row.owner || nameKey(row.investor), row.investor]]).map(({ name, count }) => ({ name, count })),
      partners: tally(joint, (row) => row.codes.filter((one) => one !== code).map((one) => [one, names.get(one) || `MST ${one}`])).map(({ key, name, count }) => ({ code: key, name, count })),
      cut: cuts.length ? { n: cuts.length, median: Math.round(quantile(cuts, 0.5) * 10) / 10, low: Math.min(...cuts), high: Math.max(...cuts) } : null,
      direct: same.filter((row) => ['CDT', 'CDTRG'].includes(row.form)).length, all: { count: all.length, solo: all.filter((row) => !row.joint).length, soloValue: sum(all.filter((row) => !row.joint)) }, share: entry && all.length ? Math.round((same.length / all.length) * 100) : null,
      busy: { count: recent.length, soloValue: sum(recent.filter((row) => !row.joint)), joint: recent.filter((row) => row.joint).length }, vague: entry ? all.filter(isBlankTitle).length : 0,
      seen: seen[code] || null, fit, score: score.total, raw: score.raw, parts: score.parts, grade: score.grade });
  }
  const list = sortFirms(out, 'score'), me = list.find((firm) => firm.own) || null;
  list.forEach((firm, i) => { firm.rank = i + 1; });
  for (const firm of list) firm.like = Boolean(me && !firm.own && alike(firm, me));
  for (const firm of list) firm.remarks = remarksOf(firm, list, { need, trades, placed });
  return { trades, every, need, target, ratio, years, since, placed, firms: list, own: me, nameless, toRead: codesToRead(list), read: list.filter((firm) => !needsRead(firm)).length };
}
/** Ngang cỡ công ty mình: gói tự làm lớn nhất cùng hạng mục hơn kém nhau không quá hai lần. */
function alike(firm, me) {
  const a = Number(firm.bestSolo?.value) || 0, b = Number(me.bestSolo?.value) || 0;
  return a > 0 && b > 0 && a / b <= 2 && b / a <= 2;
}
/** Đọc ai trước: công ty mình, rồi người có nhiều gói cùng hạng mục. Ai đọc xong trong vòng một tháng thì thôi. */
export const needsRead = (firm) => !firm.read || firm.read.stale || firm.read.short;
function codesToRead(list) {
  return [...list].filter(needsRead).sort((a, b) => Number(b.own) - Number(a.own) || b.count - a.count || b.soloValue - a.soloValue).map((firm) => firm.code);
}

/* Bằng điểm thì người chắc đủ hợp đồng tương tự đứng trước người còn phải xem thêm. */
const FIT_RANK = { du: 3, xem: 2, ro: 1, thieu: 0 };
const SORTS = {
  score: (a, b) => b.score - a.score || (FIT_RANK[b.fit?.state] || 0) - (FIT_RANK[a.fit?.state] || 0) || (b.raw || 0) - (a.raw || 0) || b.count - a.count || (Number(b.bestSolo?.value) || 0) - (Number(a.bestSolo?.value) || 0),
  count: (a, b) => b.count - a.count || b.score - a.score,
  best: (a, b) => (Number(b.bestSolo?.value) || 0) - (Number(a.bestSolo?.value) || 0) || (Number(b.bestJoint?.value) || 0) - (Number(a.bestJoint?.value) || 0),
  last: (a, b) => at(b.last) - at(a.last) || b.score - a.score
};
export const SORT_LABEL = Object.freeze({ score: 'Điểm năng lực', count: 'Số gói cùng hạng mục', best: 'Gói tự làm lớn nhất', last: 'Trúng gần đây nhất' });
export const sortFirms = (list, by = 'score') => [...(list || [])].sort((a, b) => (SORTS[by] || SORTS.score)(a, b) || a.code.localeCompare(b.code));
/** Lọc trên danh sách đã đánh giá. `trade`: chỉ người từng làm đúng hạng mục đó · `codes`: chỉ các mã số thuế này. Công ty mình luôn giữ lại để có cái so. */
export function filterFirms(list, { fit = '', trade = '', like = false, codes = [], matches = null } = {}) {
  return (list || []).filter((firm) => (!codes?.length || codes.includes(firm.code) || firm.own) && (!fit || firm.fit?.state === fit || firm.own) && (!trade || firm.own || firm.trades.some((one) => one.phrase === trade && one.count > 0)) && (!like || firm.like || firm.own)
    && (!matches || matches([firm.name, firm.code, ...firm.partners.map((one) => one.name)])));
}
export const fitCounts = (list) => Object.fromEntries(Object.keys(FIT_LABEL).map((state) => [state, (list || []).filter((firm) => !firm.own && firm.fit?.state === state).length]));

/**
 * Nhà thầu này đã DỰ những gì, theo các biên bản mở thầu máy này từng đọc. e-GP không cho hỏi "nhà thầu X đã dự gói nào", nên đây chỉ là phần nhìn thấy được, luôn kèm số biên bản.
 *   joined số gói có tên họ · won, lost trong các gói đó, gói nào đã biết kết quả · met số lần cùng dự với công ty mình · cheaper trong đó họ chào thấp hơn mình mấy lần
 */
export function seenFirms(observations, codes, own = '') {
  const wanted = new Set(codes), decided = new Set(), won = new Set(), opened = new Map(), ours = new Map(), price = (row) => Number(row.finalPrice ?? row.bidPrice) || 0;
  for (const row of observations || []) {
    const code = normalizeTaxCodeForEgp(row?.taxCode), no = row?.notifyNo; if (!no) continue;
    if (row.won === true) { decided.add(no); if (code) won.add(`${code}|${no}`); }
    if (row.source !== 'bbmt' || !code) continue;
    if (code === own) ours.set(no, price(row));
    if (wanted.has(code)) { const mine = opened.get(code) || { name: '', rows: new Map() }; mine.rows.set(no, price(row)); if (!row.isVenture && String(row.contractorName || '').length > mine.name.length) mine.name = String(row.contractorName).slice(0, 160); opened.set(code, mine); }
  }
  return Object.fromEntries([...opened].map(([code, { name, rows }]) => { const all = [...rows.keys()], met = code === own ? [] : all.filter((no) => ours.has(no));
    return [code, { code, name, joined: all.length, won: all.filter((no) => won.has(`${code}|${no}`)).length, lost: all.filter((no) => decided.has(no) && !won.has(`${code}|${no}`)).length, met: met.length, cheaper: met.filter((no) => rows.get(no) > 0 && ours.get(no) > 0 && rows.get(no) < ours.get(no)).length }]; }));
}

/* ------------------------------------------------------------------ nói bằng lời --- */
export const firmName = (firm) => firm.name || `Nhà thầu mã số thuế ${firm.code}`;
/** Một câu: đủ hay chưa đủ cho gói đang nhắm, vì sao. */
export function fitText(firm, need) {
  const { state, why, award } = firm.fit || {}, value = award ? moneyShort(award.value) : '', when = award?.at ? ` (${monthYear(award.at)})` : '', own = Number(firm.bestSolo?.value) > 0 ? ` Tự làm lớn nhất ${moneyShort(firm.bestSolo.value)}.` : ' Chưa thấy gói nào tự làm.';
  if (!state) return '';
  if (state === 'du') return `Đã trúng một mình gói ${value}${when}, cần từ ${moneyShort(need)}.`;
  if (why === 'young') return `Trúng một mình gói ${value}${when}, đủ mức ${moneyShort(need)} nhưng có thể chưa nghiệm thu xong.`;
  if (why === 'joint') return `Gói lớn nhất ${value}${when} là liên danh, e-GP không ghi phần việc từng bên.${own}`;
  if (state === 'ro') return 'Có gói cùng hạng mục nhưng e-GP không ghi giá trúng.';
  return why === 'none' ? 'Chưa trúng gói nào cùng hạng mục trong khoảng đang xét.' : `Lớn nhất mới ${value}${award.joint ? ', lại là liên danh' : ''}${when}, cần từ ${moneyShort(need)}.`;
}
/** Điểm mạnh, điểm phải để ý, rút thẳng từ số đếm. Mỗi bên tối đa ba câu. */
export function remarksOf(firm, group, { trades = [], placed = false } = {}) {
  const good = [], weak = [], others = group.filter((one) => one !== firm && one.count), count = (one, phrase) => one.trades.find((row) => row.phrase === phrase)?.count || 0;
  if (trades.length > 1) for (const { phrase, count: n } of firm.trades) if (n > 1 && others.every((one) => count(one, phrase) < n)) good.push(`Làm “${phrase}” nhiều nhất nhóm: ${n} gói`);
  if (firm.count > 1 && !good.length && others.length && others.every((one) => one.count < firm.count)) good.push(`Trúng nhiều gói cùng hạng mục nhất: ${firm.count} gói`);
  if (Number(firm.bestSolo?.value) > 0 && others.length && others.every((one) => (Number(one.bestSolo?.value) || 0) < firm.bestSolo.value)) good.push(`Có gói tự làm lớn nhất nhóm: ${moneyShort(firm.bestSolo.value)}`);
  if (firm.open.known >= 3 && firm.open.many === firm.open.known) good.push(`Cả ${firm.open.known} gói đều thắng khi có đối thủ`);
  if (firm.share !== null && firm.share >= 60 && firm.count >= 3) good.push(`Chuyên hạng mục này: ${firm.share}% số gói xây lắp đã trúng`);
  if (firm.count && !firm.solo) weak.push(firm.count === 1 ? 'Chỉ có một gói, lại là liên danh' : `Cả ${firm.count} gói đều là liên danh, chưa thấy tự làm`);
  if (trades.length > 1 && firm.count) { const none = firm.trades.filter((one) => !one.count).map((one) => `“${one.phrase}”`); if (none.length) weak.push(`Chưa thấy gói ${none.join(', ')}`); }
  if (firm.open.known >= 3 && firm.open.many * 2 < firm.open.known) weak.push(`${firm.open.known - firm.open.many} trong ${firm.open.known} gói chỉ có một nhà thầu dự`);
  if (firm.busy.count >= 5 && firm.read) weak.push(`Đang ôm nhiều việc: ${firm.busy.count} gói trúng trong ${BUSY_MONTHS} tháng qua`);
  if (placed && firm.here.known && !firm.here.count) weak.push('Chưa thấy làm ở tỉnh này');
  return { good: good.slice(0, 3), weak: weak.slice(0, 3) };
}
/* Mình thua người đứng đầu ở đâu, nói bằng hai con số đặt cạnh nhau. */
const GAPS = {
  kn: (me, top) => `mình ${me.count} gói cùng hạng mục, họ ${top.count} gói`,
  qm: (me, top) => `${Number(me.bestSolo?.value) > 0 ? `gói tự làm lớn nhất của mình ${moneyShort(me.bestSolo.value)}` : 'mình chưa có gói nào tự làm'}, ${Number(top.bestSolo?.value) > 0 ? `của họ ${moneyShort(top.bestSolo.value)}` : 'họ cũng chưa có'}`,
  gd: (me, top) => `gói gần nhất của mình ${monthYear(me.last)}, của họ ${monthYear(top.last)}`,
  db: (me, top) => `mình ${me.here.count} gói ở tỉnh này, họ ${top.here.count} gói`,
  ct: (me, top) => `mình ${me.open.many} trong ${me.open.known} gói thắng khi có đối thủ, họ ${top.open.many} trong ${top.open.known} gói`
};
/** Đơn vị từng liên danh với mình mà đang đủ giá trị hợp đồng tương tự: khi mình còn thiếu thì đây là chỗ hỏi trước. */
export const helpers = ({ own, firms }) => (own && own.fit && own.fit.state !== 'du' ? firms.filter((firm) => firm.fit?.state === 'du' && own.partners.some((one) => one.code === firm.code)) : []);
/**
 * Một mình chưa đủ thì đi liên danh nhận được bao nhiêu phần gói: E-HSMT xây lắp xét hợp đồng tương tự của từng thành viên liên danh "tương đương với phần công việc đảm nhận".
 * Lấy gói tự làm lớn nhất đã qua một năm; chưa có thì lấy gói mới trúng và nói rõ là phải xong đã. `later`: có gói mới trúng còn lớn hơn, nghiệm thu rồi thì nhận được nhiều hơn
 * (gói đó xong hay chưa thì chính công ty mới biết).
 * @returns {{award:object, cover:number, share:number, sure:boolean, later:{award:object, cover:number, share:number}|null}|null} cover: phần việc đủ mức, đồng · share: phần trăm gói đang nhắm
 */
export function jointShare(firm, { target, ratio }) {
  if (!firm?.fit || firm.fit.state === 'du' || !(target > 0)) return null;
  const part = (award) => { const cover = ((Number(award?.value) || 0) * 100) / ratio, share = Math.floor((cover / target) * 100); return share >= 1 && share < 100 ? { award, cover, share } : null; };
  const done = part(firm.bestDone), best = part(firm.bestSolo), one = done || (Number(firm.bestDone?.value) > 0 ? null : best); if (!one) return null;
  return { ...one, sure: one === done, later: done && best && best.cover > done.cover ? best : null };
}
/** So công ty mình với cả nhóm, mỗi ý một câu: đứng thứ mấy · đủ hay chưa · thua người đứng đầu nhiều nhất ở đâu · đi liên danh thì nhận được cỡ nào · ai từng đi cùng đang đủ. */
export function ownLines({ own, firms, need, target, ratio }) {
  if (!own) return [];
  if (!own.count) return [`Công ty mình chưa trúng gói nào cùng hạng mục trong khoảng đang xét${own.read ? '' : ' (chưa đọc hồ sơ công ty mình)'}.`];
  const top = firms.find((firm) => !firm.own), theirs = (part) => top?.parts.find((one) => one.id === part.id), worst = own.parts.filter((part) => part.points !== null && Number.isFinite(theirs(part)?.points)).map((part) => ({ part, gap: (theirs(part).points - part.points) / part.max })).sort((a, b) => b.gap - a.gap)[0];
  const help = helpers({ own, firms }), part = jointShare(own, { target, ratio });
  return [`Công ty mình đứng thứ ${own.rank} trong ${firms.length} nhà thầu, ${own.score} điểm.`, need ? fitText(own, need) : '',
    worst?.gap > 0.15 && top.rank < own.rank ? `Kém ${firmName(top)} nhiều nhất ở mục ${worst.part.label.toLocaleLowerCase('vi-VN')}: ${GAPS[worst.part.id](own, top)}.` : '',
    part ? `Đi liên danh thì gói tự làm ${moneyShort(part.award.value)} đủ mức cho phần việc tới ${moneyShort(part.cover)}, khoảng ${part.share}% gói${part.sure ? '' : ', khi gói đó làm xong'}${part.later ? `; gói ${moneyShort(part.later.award.value)} (${monthYear(part.later.award.at)}) nghiệm thu rồi thì tới ${moneyShort(part.later.cover)}, khoảng ${part.later.share}% gói` : ''}. E-HSMT thường xét từng thành viên theo phần việc đảm nhận, đọc lại mục này trong hồ sơ của gói.` : '',
    help.length ? `Đơn vị từng liên danh với mình và đang đủ giá trị hợp đồng tương tự: ${help.slice(0, 3).map(firmName).join(', ')}.` : ''].filter(Boolean);
}
export const ownText = (all) => ownLines(all).join(' ');
/** Bảng so sánh vài nhà thầu: mỗi dòng một chỉ tiêu, `best` là vị trí các ô tốt nhất (chỉ đánh dấu khi có hơn kém). */
export function compareRows(firms, { need = 0, trades = [], placed = false } = {}) {
  const rows = [], line = (label, pick, text, better = 'high') => {
    const values = firms.map(pick), known = values.filter((value) => Number.isFinite(value)), top = known.length > 1 ? (better === 'low' ? Math.min(...known) : Math.max(...known)) : NaN;
    rows.push({ label, cells: firms.map((firm, i) => text(firm, values[i])), best: better && known.some((value) => value !== top) ? values.flatMap((value, i) => (value === top ? [i] : [])) : [] });
  };
  const money = (value) => (Number(value) > 0 ? moneyShort(value) : 'Không có');
  line('Điểm năng lực', (firm) => firm.score, (firm) => `${firm.score} · ${firm.grade.label}`);
  if (need) line(`Hợp đồng tương tự từ ${moneyShort(need)}`, (firm) => FIT_RANK[firm.fit?.state], (firm) => FIT_LABEL[firm.fit?.state] || '');
  line('Gói cùng hạng mục', (firm) => firm.count, (firm) => (!firm.count ? 'Chưa có' : !firm.joint ? `${firm.count} gói, đều tự làm` : !firm.solo ? `${firm.count} gói, đều liên danh` : `${firm.count} gói: ${firm.solo} tự làm, ${firm.joint} liên danh`));
  for (const phrase of trades.length > 1 ? trades : []) line(`Riêng “${phrase}”`, (firm) => firm.trades.find((one) => one.phrase === phrase)?.count || 0, (firm, value) => (value ? `${value} gói` : 'Chưa có'));
  line('Tự làm lớn nhất', (firm) => Number(firm.bestSolo?.value) || 0, (firm) => money(firm.bestSolo?.value));
  line('Liên danh lớn nhất', () => NaN, (firm) => (firm.bestJoint ? `${money(firm.bestJoint.value)} (cả liên danh)` : 'Không có'), '');
  line('Tổng giá trị tự làm', (firm) => firm.soloValue, (firm) => money(firm.soloValue));
  line('Gói gần nhất', (firm) => at(firm.last), (firm) => monthYear(firm.last) || 'Chưa có');
  if (placed) line('Đã làm ở tỉnh này', (firm) => (firm.here.known ? firm.here.count : NaN), (firm) => (firm.here.known ? `${firm.here.count} gói` : 'Chưa rõ'));
  line('Thắng khi có đối thủ', (firm) => (firm.open.known ? firm.open.many / firm.open.known : NaN), (firm) => (firm.open.known ? `${firm.open.many}/${firm.open.known} gói` : 'Chưa rõ'));
  line('Thường giảm giá', () => NaN, (firm) => (firm.cut ? `${String(firm.cut.median).replace('.', ',')}% (${firm.cut.n} gói)` : 'Chưa rõ'), '');
  line(`Trúng ${BUSY_MONTHS} tháng qua`, () => NaN, (firm) => (firm.read ? `${firm.busy.count} gói xây lắp` : 'Chưa đọc hồ sơ'), '');
  return rows;
}
/** Cỡ gói để chấm khi người dùng chưa ghi: giá ở giữa của các gói xây lắp vừa tìm thấy, làm tròn nửa tỷ. */
export function usualSize(packs) {
  const prices = (packs || []).filter((pack) => !pack.aside && pack.relevance?.tier > 1 && Number(pack.price) > 0).map((pack) => Number(pack.price)), middle = prices.length ? quantile(prices, 0.5) : 0;
  return middle >= 5e8 ? Math.round(middle / 5e8) * 5e8 : middle > 0 ? Math.round(middle / 1e8) * 1e8 : 0;
}
