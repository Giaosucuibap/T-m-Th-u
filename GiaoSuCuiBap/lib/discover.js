/* ============================================================================
 *  TÌM THEO TỪ GỢI Ý (4.26.0) — từ vài chữ và một tỉnh ra trọn mạch DỰ ÁN → KẾ HOẠCH → GÓI THẦU
 *
 *  Yêu cầu của người dùng (25/12/2026): "khi mình tìm theo 1 vài từ gợi ý thì đưa ra từ kế hoạch lựa chọn nhà thầu cho đến gói
 *  thầu cũng như dự án có liên quan đến từ đó ở vị trí tỉnh đó cho phù hợp nhất".
 *
 *  VÌ SAO PHẢI GHÉP HAI NGUỒN. Tên công trình nằm ở KẾ HOẠCH ("Sửa chữa, nâng cấp hồ chứa nước Tư Nghĩa"), còn thông báo mời thầu
 *  hay chỉ ghi "Gói thầu số 4 Thi công xây dựng". Tìm "hồ chứa" trong thông báo mời thầu thì không bao giờ ra gói đó. Hai bản ghi
 *  nối với nhau bằng mã kế hoạch (PL…): bản ghi mời thầu thật có trường `planNo`
 *  (IB2600455310 · BP2600643669 · PL2600259406, xem lib/core.js).
 *
 *  Các bước hỏi e-GP, bước sau dùng kết quả bước trước:
 *    plans    kế hoạch có từ đó trong tên kế hoạch / dự án / gói (cách hỏi đã chạy thật nhiều bản);
 *    tenders  thông báo mời thầu có từ đó trong tên gói (cách hỏi đã chạy thật);
 *    projects tên dự án của các gói vừa thấy mà chưa biết thuộc kế hoạch nào   ┐ hỏi theo DANH SÁCH MÃ kế hoạch. Cách hỏi này chưa
 *    links    gói mời thầu của các kế hoạch vừa thấy                           ┘ có bằng chứng chạy thật, nên lần nào cũng TỰ KIỂM:
 *             kèm một mã đối chứng chắc chắn có kết quả; e-GP không trả mã đó thì coi là cách hỏi không dùng được;
 *    area     (dự phòng khi links không dùng được) lấy danh sách gói mời thầu của cả tỉnh rồi đối chiếu mã ngay trên máy.
 *
 *  TỪ NGẮN BỊ LẪN. e-GP so KHÔNG dấu: gõ "kè" là trúng chữ "Kế" trong mọi "Kế hoạch lựa chọn nhà thầu…", gõ "cống" là trúng mọi "Thi công".
 *  Đọc 10 trang mới nhất của đống đó thì chỉ được chừng một tháng, kè duyệt từ mấy tháng trước mất hút. Nên mỗi câu hỏi theo từ đi ba nấc:
 *    quick  hỏi không dấu, 2 trang. Đọc hết được thì xong (cụm rõ như "kênh mương" gần như luôn dừng ở đây);
 *    sharp  còn nhiều hơn 2 trang thì hỏi lại CÓ DẤU ('all-1' là lựa chọn sẵn của e-GP nhưng chưa có bằng chứng chạy thật, nên tự kiểm:
 *           đa số kết quả phải đúng dấu, và không được thiếu cái nào mà quick đã thấy);
 *    spread sharp không đạt mà là từ một âm tiết trong nghề thì hỏi thêm các cụm hay gặp ("kè suối", "kè chống sạt lở"…);
 *    full   còn lại thì quay về hỏi không dấu, đọc tới trần. Vẫn chưa hết thì giao diện nói rõ là chưa hết.
 *
 *  GÕ SAO CŨNG RA. Người dùng không viết như máy: "công trình hồ chứa kè lâm đồng" là bốn điều gộp một. Ô nhập được đọc như sau (readWords):
 *    lời dẫn ("công trình", "các gói") bỏ đi; tên tỉnh tách riêng; danh sách quên dấu phẩy thì tách; cụm chỉ cả một loại công trình thì tìm luôn
 *    từ rộng hơn ("kênh mương" → kênh, mương; xem WIDER ở lib/trade-words.js). Hiểu thế nào thì màn hình ghi lại đúng như thế.
 *
 *  Tệp này thuần tính toán: dựng truy vấn, rút gọn bản ghi, chấm mức liên quan, gom dự án. Chạy ở nền lẫn ở trang.
 * ========================================================================== */
import { wordsOf, wordsIn, splitPhrases, intended, matchLevel, planTopic, hasPhrase } from './text-match.js';
import { mainWork, meaningfulWords, spreadWords, widerPhrases, isMuddy, splitWorks, worksInRow, onlyMentions } from './trade-words.js';
import { PROVINCE_NAMES } from './nl-query.js';
import { SPELLINGS, foldName, provinceCore, mergedInto } from './province-names.js';
import { cleanText, parseDate, normalizeCandidate } from './core.js';
import { buildKhlcntQuery, KHLCNT_TYPE } from './khlcnt.js';
import { buildTbmtQuery, normalizeKqlcntRecord, classifyWinningResult } from './kqlcnt.js';
import { categoryField } from './tender-categories.js';

export const MAX_PHRASES = 4;
/** Trần số trang mỗi bước (50 bản ghi một trang). Chạm trần thì giao diện nói rõ là chưa hết. */
export const STEP_PAGES = Object.freeze({ quick: 2, plans: 10, tenders: 6, projects: 2, links: 4, area: 12 });
/** Mỗi lần hỏi theo mã: e-GP nhận một ô từ khoá tối đa 500 ký tự (page-hook.js), mỗi mã 13 ký tự kể cả dấu cách. */
export const CODES_PER_QUERY = 30;
/** Hỏi gói mời thầu của tối đa bấy nhiêu kế hoạch mỗi lượt (sáu câu hỏi). Từ rộng có thể ra vài trăm kế hoạch; phần chưa hỏi tới thì nói rõ. */
export const CODES_PER_RUN = CODES_PER_QUERY * 6;
export const STEP_LABEL = Object.freeze({
  plans: 'Kế hoạch, dự án có từ này', tenders: 'Gói mời thầu có từ này', projects: 'Tên dự án của các gói vừa thấy',
  links: 'Gói mời thầu của các dự án vừa thấy', codes: 'Gói mời thầu của các kế hoạch xếp sau', area: 'Đối chiếu với gói mời thầu của cả tỉnh'
});
const STEPS_BEFORE_RESULT = ['notify-contractor-step-1-tbmt', 'notify-contractor-step-2-kqmt', 'notify-contractor-step-3-dsntdkt'];
const ALL_STEPS = [...STEPS_BEFORE_RESULT, 'notify-contractor-step-4-kqlcnt'];
const NOTICE_TYPE = 'es-notify-contractor', INDEX = 'es-contractor-selection';
export const isPlanCode = (value) => /^PL\d{10}$/.test(String(value || ''));
/** Cả ô chỉ là một mã: {plan: 'PL…'} mã kế hoạch, {notice: 'IB…'} mã thông báo mời thầu. */
export function codeIn(words) {
  const code = (/^\s*((?:PL|IB)\d{10})(?:\s*-\s*\d{2})?\s*$/i.exec(String(words ?? '')) || [])[1]?.toUpperCase() || '';
  return { plan: code.startsWith('PL') ? code : '', notice: code.startsWith('IB') ? code : '' };
}

/* ------------------------------------------------------------------ đọc ô "từ gợi ý" --- */
/* Lời dẫn hay gõ kèm. Đòi đủ cả chúng thì mất dự án: tên thật là "Sửa chữa hồ Đa Quý", không có chữ "công trình". */
const LEADS = ['kế hoạch lựa chọn nhà thầu', 'liên quan đến', 'liên quan tới', 'liên quan', 'tìm kiếm', 'tất cả', 'gói thầu', 'công trình', 'hạng mục', 'kế hoạch', 'thi công', 'xây dựng', 'xây lắp', 'dự án', 'tìm', 'xem', 'hãy', 'giúp', 'cho', 'mình', 'tôi', 'các', 'những', 'gói', 'về', 'xây']
  .map((phrase) => wordsOf(phrase));
const sideOf = (words) => (words.every((word) => word.a === word.p) ? 'p' : 'a');
const starts = (words, i, phrase, side) => phrase.every((want, j) => words[i + j]?.[side] === want[side]);
/* Năm gõ ở cuối ("hồ chứa 2026") cũng bỏ: khoảng thời gian đã có ô riêng. */
const YEAR = /(?:\s+(?:trong\s+)?(?:năm|nam))?\s+20[2-4]\d\s*$/iu;
function dropLead(typed) {
  const phrase = wordsOf(typed.replace(YEAR, '')).length ? typed.replace(YEAR, '') : typed, words = wordsOf(phrase), side = sideOf(words); let at = 0;
  for (let hit = true; hit;) { hit = LEADS.find((lead) => starts(words, at, lead, side)); if (hit) at += hit.length; }
  const rest = at && at < words.length ? phrase.slice(words[at].at) : '';
  return rest && meaningfulWords(rest).length ? rest : phrase;
}
/* Tên tỉnh, cả tên cũ trước 1/7/2025. Tên đứng sau những chữ này là tên sông, tên hồ, tên xã… chứ không phải tỉnh: "kè sông Đồng Nai", "hồ Hòa Bình". */
const NAMED = new Set('sông suối hồ đập núi cầu đường phố kênh mương rạch thôn xã phường huyện ấp bản buôn khu chợ trường cảng vịnh đèo trạm cống nước viện ty lộ hẻm đảo biển điện'.split(' ').map((word) => wordsOf(word)[0].p));
const PLACE = ['trên địa bàn tỉnh', 'trên địa bàn', 'khu vực tỉnh', 'khu vực', 'địa bàn', 'thành phố', 'thuộc tỉnh', 'trong tỉnh', 'của tỉnh', 'ở tỉnh', 'tại tỉnh', 'ở', 'tại', 'thuộc', 'trong', 'tỉnh', 'tp'].map((phrase) => wordsOf(phrase));
const PROVINCES = [...PROVINCE_NAMES.map((name) => [name, name]), ...Object.entries(SPELLINGS).flatMap(([name, others]) => others.filter((other) => foldName(other).length > 2 && !/^thu do$/.test(foldName(other))).map((other) => [other, name])), ['Vũng Tàu', 'Bà Rịa - Vũng Tàu']]
  .map(([typed, name]) => ({ words: wordsOf(typed.replace(/^TP\.\s*/, '')), name: name.replace(/^TP\.\s*/, '') })).sort((a, b) => b.words.length - a.words.length);
/** Tách tên tỉnh gõ lẫn trong một cụm: "hồ chứa ở Lâm Đồng" → {text: 'hồ chứa', province: 'Lâm Đồng'}. Không chắc là tỉnh thì để nguyên. */
export function takeProvince(phrase) {
  const text = String(phrase ?? '').normalize('NFC'), words = wordsOf(text);
  for (const { words: name, name: province } of PROVINCES) {
    const at = words.length - name.length, side = sideOf(words.slice(Math.max(0, at)));
    if (at < 0 || !starts(words, at, name, side)) continue;
    const lead = PLACE.find((place) => place.length <= at && starts(words, at - place.length, place, sideOf(words.slice(at - place.length, at))));
    if (!lead && at > 0 && NAMED.has(words[at - 1].p)) continue;
    const cut = at - (lead?.length || 0);
    return { text: cut > 0 ? text.slice(0, words[cut - 1].to).trim() : '', province };
  }
  // Tên tỉnh đứng ĐẦU: "Lâm Đồng hồ chứa". Chỉ nhận khi ngay sau đó là từ gọi công trình ("Điện Biên Phủ" là tên đường).
  for (const { words: name, name: province } of PROVINCES) {
    if (words.length <= name.length || !starts(words, 0, name, sideOf(words.slice(0, name.length)))) continue;
    const rest = text.slice(words[name.length].at).trim(), work = wordsOf(mainWork(rest));
    if (work.length && starts(wordsOf(rest), 0, work, sideOf(wordsOf(rest)))) return { text: rest, province };
  }
  return { text, province: '' };
}
/** Hai cách ghi có cùng chỉ một tỉnh không, tính cả tỉnh đã nhập: "Tỉnh Lâm Đồng" và "Đắk Nông". */
export function sameProvince(a, b) {
  const now = (name) => mergedInto(name)?.intoCore || provinceCore(name);
  return Boolean(now(a)) && now(a) === now(b);
}
/**
 * Đọc ô "từ gợi ý". Dấu phẩy hoặc chữ "hoặc" là "hoặc"; các chữ trong một cụm đều phải có.
 * `phrases`: các cụm sẽ tìm; `skipped`: cụm vượt quá bốn, chưa tìm; `province`: tên tỉnh gõ lẫn (chỉ tách khi `places` bật).
 */
export function readWords(words, { places = false } = {}) {
  const found = [], provinces = [], keys = new Set();
  for (const part of splitPhrases(String(words ?? '').normalize('NFC').replace(/(^|\s)(?:hoặc|hoac)(?=\s)/giu, '$1, '))) {
    const { text, province } = places ? takeProvince(part) : { text: part, province: '' };
    if (province && !provinces.includes(province)) provinces.push(province);
    for (const raw of text ? splitWorks(dropLead(text)) : []) {
      const phrase = intended(raw), key = nameKey(phrase);
      if (!wordsOf(phrase).some((word) => word.p.length > 1) || keys.has(key)) continue;
      keys.add(key); found.push(phrase);
    }
  }
  return { phrases: found.slice(0, MAX_PHRASES), skipped: found.slice(MAX_PHRASES), province: provinces.join(', ') };
}
export const phrasesOf = (words) => readWords(words).phrases;
/** Từ rộng hơn tìm kèm cho các cụm này ("kênh mương" → kênh, mương), bỏ những từ người dùng đã gõ sẵn. */
export function wideOf(phrases) {
  const have = new Set((phrases || []).map(nameKey)), out = [];
  for (const word of (phrases || []).flatMap(widerPhrases)) if (!have.has(nameKey(word))) { have.add(nameKey(word)); out.push(word); }
  return out;
}
/** Điều đang tìm, viết cho người đọc: “kênh mương” (cả “kênh”, “mương”) hoặc “kè”. */
export function phrasesText({ phrases = [], wide = [] } = {}) {
  const quoted = (list) => list.map((word) => `“${word}”`).join(', '), known = new Set(wide.map(nameKey));
  return phrases.map((phrase) => { const more = widerPhrases(phrase).filter((word) => known.has(nameKey(word))); return `“${phrase}”${more.length ? ` (cả ${quoted(more)})` : ''}`; }).join(' hoặc ');
}

/* ------------------------------------------------------------------ câu hỏi gửi e-GP --- */
const withSteps = (query, steps) => ({ ...query, filters: query.filters.map((f) => (f.fieldName === 'stepCode' ? { ...f, fieldValues: [...steps] } : f)) });
export const planQuery = (phrase, scope) => buildKhlcntQuery({ keyword: phrase, provinces: scope.provinces, category: scope.category, dateRange: scope.dateRange, fromDate: scope.fromDate, toDate: scope.toDate, days: scope.days });
/** Gói mời thầu có từ đó trong tên, gồm cả gói đã đóng/mở thầu mà chưa có kết quả. */
export const tenderQuery = (phrase, scope) => withSteps(buildTbmtQuery({ keyword: phrase, provinces: scope.provinces, category: scope.category }), STEPS_BEFORE_RESULT);
export const areaQuery = (scope) => withSteps(buildTbmtQuery({ provinces: scope.provinces, category: scope.category }), STEPS_BEFORE_RESULT);
function codeQuery(codes, filters) {
  const list = [...new Set(codes)].filter(isPlanCode).slice(0, CODES_PER_QUERY + 1);
  return { index: INDEX, filters, keyWord: list.join(' '), matchType: 'any-0', matchFields: ['planNo'] };
}
/** Mọi thông báo mời thầu (kể cả đã có kết quả) mang một trong các mã kế hoạch này. */
export const linkQuery = (codes) => codeQuery(codes, [{ fieldName: 'type', searchType: 'in', fieldValues: [NOTICE_TYPE] }, { fieldName: 'stepCode', searchType: 'in', fieldValues: [...ALL_STEPS] }]);
export const projectQuery = (codes) => codeQuery(codes, [{ fieldName: 'type', searchType: 'in', fieldValues: [KHLCNT_TYPE] }]);

/** Một câu hỏi theo từ. `kind`: quick · sharp · spread · full (xem đầu tệp). `of`: với spread, từ người dùng đã gõ. */
export function wordTask(step, phrase, scope, kind = 'quick') {
  const query = step === 'plans' ? planQuery(phrase, scope) : tenderQuery(phrase, scope);
  return { step, mode: step === 'plans' ? 'khlcnt' : 'tbmt', phrase, kind, query: kind === 'sharp' ? { ...query, matchType: 'all-1' } : query, maxPages: ['quick', 'spread'].includes(kind) ? STEP_PAGES.quick : STEP_PAGES[step], purpose: 'results' };
}
/**
 * Các câu hỏi đầu. Kế hoạch trước: tên dự án nằm ở đó. Cụm có từ rộng hơn thì hỏi từ rộng: mọi tên có "kênh mương" đều có "kênh" nên khỏi hỏi riêng. Trừ khi
 * từ rộng hay lẫn ("hồ" không dấu trùng "hộ", "hỗ trợ"): khi đó hỏi cả cụm gốc trước, vì nó rõ và đọc hết được.
 */
export const firstTasks = (phrases, scope) => {
  const asks = [], add = (phrase, wide = '') => { if (!asks.some((had) => nameKey(had.phrase) === nameKey(phrase))) asks.push({ phrase, wide }); };
  for (const phrase of phrases) { const wide = widerPhrases(phrase); if (wide.every(isMuddy)) add(phrase); for (const word of wide) add(word, phrases.some((had) => nameKey(had) === nameKey(word)) ? '' : phrase); }
  return ['plans', 'tenders'].flatMap((step) => asks.map(({ phrase, wide }) => ({ ...wordTask(step, phrase, scope), ...(wide ? { wide } : {}) })));
};

const typedAccents = (phrase) => wordsOf(phrase).some((word) => word.a !== word.p);
/** Các nấc đã hỏi của từng cặp (bước, cụm từ). */
function ladders(job) {
  const map = new Map();
  (job.steps || []).forEach((row, i) => {
    if (!['plans', 'tenders'].includes(row.step) || !row.kind) return;
    const key = `${row.step}|${row.of || row.phrase}`;
    if (!map.has(key)) map.set(key, { step: row.step, phrase: row.of || row.phrase, relaxed: row.relaxed, wide: row.wide || '', spread: [] });
    if (row.kind === 'spread') map.get(key).spread.push({ ...row, index: i }); else map.get(key)[row.kind] = { ...row, index: i };
  });
  return [...map.values()];
}
/**
 * Câu hỏi CÓ DẤU trả lời có tin được không?
 *   'ok'    đa số kết quả đúng dấu và không thiếu cái nào mà lượt không dấu đã thấy;
 *   'same'  e-GP trả đúng bằng số của câu không dấu: nó không phân biệt dấu, phần đọc được cũng là phần của câu không dấu;
 *   'weak'  không trả gì, hoặc trả thiếu, hoặc toàn thứ lẫn: phải hỏi lại không dấu.
 * `proven`: máy này đã từng thấy câu hỏi có dấu chạy đúng, nên "không có bản ghi nào" là không có thật, không phải e-GP không hiểu.
 */
export function judgeSharp({ got = 0, hits = 0, total = null, quickTotal = null, missed = 0, proven = false } = {}) {
  if (total !== null && quickTotal !== null && total > 0 && total === quickTotal) return 'same';
  if (missed > 0) return 'weak';
  return got > 0 ? (hits / got >= 0.6 ? 'ok' : 'weak') : proven && total === 0 ? 'ok' : 'weak';
}
/** Còn câu hỏi theo từ nào phải hỏi thêm một nấc nữa không. */
export function widerTasks(job) {
  const out = [], asked = new Set((job.steps || []).filter((row) => row.kind && row.kind !== 'sharp').map((row) => `${row.step}|${nameKey(row.phrase)}`));
  for (const { step, phrase, relaxed, wide, quick, sharp, spread, full } of ladders(job)) {
    if (!quick?.capped || full || spread.length) continue;
    // Cụm hay gặp nào đã hỏi rồi thì thôi: tìm "hồ chứa" có hỏi kèm "hồ", mà "hồ chứa" cũng là một cụm hay gặp của "hồ".
    const near = spreadWords(phrase).filter((word) => !asked.has(`${step}|${nameKey(word)}`)), add = (words, kind) => out.push(...words.map((word) => { if (kind === 'spread') asked.add(`${step}|${nameKey(word)}`);
      return { ...wordTask(step, word, job.criteria, kind), ...(kind === 'spread' ? { of: phrase } : {}), ...(relaxed ? { relaxed: true } : {}), ...(wide ? { wide } : {}) }; }));
    if (!sharp && typedAccents(phrase) && !job.sharpBroken) add([phrase], 'sharp');
    else if (!sharp || sharp.verdict === 'weak' || (sharp.verdict === 'same' && sharp.capped)) { if (near.length) add(near, 'spread'); else if (!sharp || sharp.verdict === 'weak') add([phrase], 'full'); }
  }
  return out;
}
/** Những câu hỏi mà e-GP còn kết quả chưa đọc hết, để nói thẳng với người dùng. */
export function uncovered(job) {
  const out = [], done = (row) => row?.status === 'OK' && !row.capped, whole = ({ quick, sharp, full }) => done(quick) || done(full) || (done(sharp) && ['ok', 'same'].includes(sharp.verdict)), all = ladders(job);
  for (const ladder of all) {
    const { step, phrase, relaxed, wide, quick, sharp, spread, full } = ladder;
    if (!quick || ['WAIT', 'SKIP'].includes(quick.status) || whole(ladder)) continue;
    // `backed`: từ này chỉ tìm kèm, còn cụm người dùng gõ thì đã đọc hết.
    out.push({ step, phrase, relaxed: Boolean(relaxed), ...(wide ? { wide, backed: all.some((row) => row.step === step && row.phrase === wide && whole(row)) } : {}), total: (full || quick).total, read: Math.max(quick.got || 0, sharp?.got || 0, full?.got || 0), spread: spread.map((row) => row.phrase) });
  }
  for (const row of job.steps || []) if (['links', 'area'].includes(row.step) && row.capped) out.push({ step: row.step, phrase: '', relaxed: false, total: row.total, read: row.got, spread: [] });
  if (job.linked?.total > job.linked?.asked && !job.codesFailed) out.push({ step: 'codes', phrase: '', relaxed: false, total: job.linked.total, read: job.linked.asked, spread: [] });
  return out;
}

/* ------------------------------------------------------------------ rút gọn bản ghi --- */
const clip = (value, max) => { const text = cleanText(value); return text.length > max ? `${text.slice(0, max - 1)}…` : text; };
/** Kế hoạch đã chuẩn hoá (normalizeKhlcntPlan) → phần cần cho trang này, khoảng 1 KB. `how`: 'words' tìm theo từ, 'linked' tìm theo mã. */
export function compactPlan(plan, how = 'words') {
  const bound = (plan.packages || []).length === 1 && Number.isFinite(plan.packages[0].price) ? plan.packages[0].price : null;
  return { key: plan.key, sourceId: plan.sourceId, planNo: plan.planNo, version: plan.version, name: clip(plan.name, 400), project: clip(plan.projectName, 400), topic: clip(plan.planTopic ?? planTopic(plan.name), 400),
    investor: clip(plan.investorName, 200), location: clip(plan.location || (plan.provinces || []).join('; '), 200), decisionDate: plan.decisionDate || null, publicDate: plan.publicDate || null,
    packages: (plan.packages || []).slice(0, 80).map((pkg) => clip(pkg.name, 300)), packageCount: Number(plan.packageCount) || (plan.packages || []).length, onlyPrice: bound,
    prices: plan.listPrice ? { total: plan.listPrice.total, max: plan.listPrice.max, count: plan.listPrice.count, values: plan.listPrice.values.slice(0, 40) } : null,
    investTotal: Number(plan.investTotal) || null, unannounced: plan.hasUnannounced ? true : plan.allAnnounced ? false : null, fields: (plan.fieldCodes || []).slice(0, 6), how };
}
/** Bản ghi mời thầu của e-GP → phần cần cho trang này. */
export function compactTender(raw, how = 'words') {
  const t = normalizeCandidate(raw, { captureType: 'discover' });
  if (!t?.notifyNo) return null;
  const step = Number((/step-(\d)/.exec(String(raw.stepCode || '')) || [])[1]) || 1, award = step === 4 ? normalizeKqlcntRecord(raw) : null;
  return { key: t.key, notifyNo: t.notifyNo, version: t.version, bidNo: t.bidNo, planNo: isPlanCode(t.planNo) ? t.planNo : '', name: clip(t.bidName, 400), project: clip(planTopic(t.projectName), 400),
    price: t.price ?? null, publicDate: t.publicDate || null, closeDate: t.closeDate || null, openDate: parseDate(raw.bidOpenDate) || null, investor: clip(t.investorName || t.procuringEntityName, 200),
    location: clip(t.location, 200), field: t.fieldCode || '', provinceCodes: (t.provinceCodes || []).slice(0, 12), step,
    awarded: award ? classifyWinningResult(award).state === 'MATCH' : null, winner: award ? clip(award.winnerName, 200) : '', winningPrice: award?.winningPrice ?? null, awardDate: award?.decisionDate || null, url: String(t.detailUrl || '').slice(0, 1600), how, source: 'egp' };
}
/** Gói trong kho trên máy → cùng hình dạng. Dùng cho kết quả tức thì trong lúc e-GP chưa trả lời. */
export function storedTender(t) {
  return { key: t.key, notifyNo: t.notifyNo, version: t.version, bidNo: t.bidNo || '', planNo: isPlanCode(t.planNo) ? t.planNo : '', name: clip(t.bidName, 400), project: clip(planTopic(t.projectName), 400), price: t.price ?? null,
    publicDate: t.publicDate || null, closeDate: t.closeDate || null, openDate: null, investor: clip(t.investorName || t.procuringEntityName, 200), location: clip(t.location, 200), field: t.fieldCode || '',
    provinceCodes: (t.provinceCodes || []).slice(0, 12), step: 1, awarded: null, winner: '', winningPrice: null, url: String(t.detailUrl || '').slice(0, 1600), how: 'words', source: 'kho', seenAt: t.lastSeenAt || null };
}

/* ------------------------------------------------------------------ mức liên quan --- */
/** Các chữ của một kế hoạch / gói, tách theo chỗ đứng: tên dự án nói đúng công trình nhất, rồi tới tên gói, rồi địa điểm và chủ đầu tư. */
export const planTexts = (plan) => ({ project: [plan.project, plan.topic].filter(Boolean), packages: plan.packages || [], around: [plan.location, plan.investor].filter(Boolean) });
export const tenderTexts = (tender) => ({ project: [tender.project].filter(Boolean), packages: [tender.name], around: [tender.location, tender.investor].filter(Boolean) });
/**
 * Mức liên quan với các cụm từ: 5 nguyên cụm nằm trong tên dự án · 4 nguyên cụm trong tên một gói · 3 đủ mọi chữ trong tên dự án, hoặc chỉ nhắc tới
 * công trình đó (`aside`: "Đường dọc kênh 61" khi tìm kênh) · 2 đủ mọi chữ nhưng rải ở tên gói, địa điểm, chủ đầu tư · 0 thiếu chữ (`share` = phần chữ tìm thấy).
 */
export function relevance({ project = [], packages = [], around = [] }, phrases) {
  let best = { tier: 0, share: 0, phrase: '' };
  for (const phrase of phrases || []) {
    const inProject = project.length ? matchLevel(project, phrase) : { level: 0, share: 0 }, says = (list) => list.filter((name) => hasPhrase(name, phrase)), about = (list) => list.some((name) => !onlyMentions(name, phrase));
    const titles = inProject.level === 3 ? says(project) : [], packs = titles.length && about(titles) ? [] : says(packages), aside = !about(titles) && !about(packs) && titles.length + packs.length > 0;
    let tier = titles.length && about(titles) ? 5 : packs.length && about(packs) ? 4 : aside || inProject.level === 2 ? 3 : 0, share = 1;
    if (!tier) { const all = matchLevel([...project, ...packages, ...around], phrase); tier = all.level >= 2 ? 2 : 0; share = all.share; }
    if (tier > best.tier || (tier === best.tier && share > best.share)) best = { tier, share, phrase, ...(tier === 3 && aside ? { aside: true } : {}) };
  }
  return best;
}
export const TIER_LABEL = Object.freeze({ 5: 'Đúng cụm trong tên dự án', 4: 'Đúng cụm trong tên gói', 3: 'Đủ chữ trong tên dự án', 2: 'Đủ chữ, tính cả địa điểm và chủ đầu tư', 1: 'Gần đúng', 0: '' });

/** Mức liên quan kể cả từ rộng hơn: "Nạo vét kênh N2" khi tìm “kênh mương”. Từ rộng chỉ xét trong tên dự án, tên gói, không xét địa chỉ, chủ đầu tư. */
export function relevanceOf(texts, phrases, wide = []) {
  const exact = relevance(texts, phrases);
  if (exact.tier === 5 || !wide.length) return exact;
  const near = relevance({ project: texts.project, packages: texts.packages }, wide);
  return near.tier > exact.tier ? { ...near, wide: true } : exact;
}
/**
 * Không ra gì thì NỚI: giữ từ gọi công trình ("kè suối Đạ Tẻh" → "kè"), để những dự án kè nằm ở xã Đạ Tẻh mà tên không ghi xã vẫn
 * hiện. Cụm gồm toàn từ công trình ("kè kênh mương") thì tìm từng từ. Không có từ công trình thì bỏ các chữ gói nào cũng có. Không nới được nữa thì mảng rỗng.
 */
export function relaxPhrases(phrase) {
  const words = wordsOf(phrase), row = worksInRow(phrase), hit = mainWork(phrase);
  if (row.length > 1) return row;
  if (hit && wordsOf(hit).length < words.length) return [hit];
  const strong = meaningfulWords(phrase).map((word) => word.text);
  return strong.length && strong.length < words.length ? [strong.join(' ')] : [];
}

/* ------------------------------------------------------------------ gom dự án --- */
const keysSeen = new Map();
/** Khoá so tên: chữ thường, đúng dấu, bỏ dấu câu. Đang tìm thì cả danh sách được gom lại mỗi giây nên nhớ lại khoá đã tính. */
function nameKey(value) {
  const text = String(value ?? ''); let key = keysSeen.get(text);
  if (key === undefined) { key = wordsIn(text).map((word) => word.a).join(' ').slice(0, 300); if (keysSeen.size >= 20000) keysSeen.clear(); keysSeen.set(text, key); }
  return key;
}
/** Mức liên quan của từng bản ghi trong lượt đang xem: cụm từ không đổi thì không tính lại. Khoá gồm MỌI chữ được xét: bản trong kho thiếu địa điểm, bản e-GP vừa trả thì có. */
let scored = { sign: '', map: new Map() };
/** Gói làm công trình (phân biệt với tư vấn, bảo hiểm…) — để xếp thứ tự và để biết giai đoạn CHÍNH của dự án, không dùng để loại gói nào. */
export function isWorkPackage(name) {
  if (/(?:tư vấn|giám sát|thẩm tra|thẩm định|kiểm toán|bảo hiểm|khảo sát|thiết kế|quan trắc|quản lý dự án|đánh giá|lập |rà phá|kiểm định)/iu.test(String(name || '').normalize('NFC'))) return false;
  return true;
}
/** Số hiệu gói ở đầu tên: "Gói thầu số 04: Thi công…" → '4', "Số 17 - Thi công…" → '17', "Gói thầu XL-01: …" → 'xl1'. Không có thì rỗng. */
export function packNumber(name) {
  const [, letters = '', digits = ''] = /^\s*(?:gói(?:\s+thầu)?\s+(?:số\s*:?\s*)?|số\s*)(?:([a-z]{1,3})[-.\s]?)?0*(\d{1,3})(?![\d.,]*\d)/iu.exec(String(name || '').normalize('NFC')) || [];
  return digits ? `${letters.toLowerCase()}${digits}` : '';
}
/** Giai đoạn của một thông báo mời thầu. */
export function tenderStage(tender, now = Date.now()) {
  if (tender.step === 4) return tender.awarded === false ? 'VOID' : 'DONE';
  const close = tender.closeDate ? Date.parse(tender.closeDate) : NaN;
  if (Number.isFinite(close)) return close > now ? 'OPEN' : 'WAIT';
  return tender.step > 1 ? 'WAIT' : 'OPEN';
}
export const STAGE_LABEL = Object.freeze({ OPEN: 'Đang mời thầu', SOON: 'Còn gói chưa mời thầu', WAIT: 'Đã đóng thầu, chờ kết quả', KNOWN: 'Chưa thấy thông báo mời thầu', DONE: 'Đã có kết quả', VOID: 'Huỷ hoặc không chọn được nhà thầu' });
export const STAGE_ORDER = Object.freeze(['OPEN', 'SOON', 'WAIT', 'KNOWN', 'DONE', 'VOID']);

const newest = (a, b) => (Date.parse(b || '') || 0) - (Date.parse(a || '') || 0);
/** Mỗi mã kế hoạch giữ phiên bản mới nhất; bản tìm theo từ thắng bản tìm theo mã. */
function latestPlans(plans) {
  const map = new Map();
  for (const plan of plans || []) {
    const had = map.get(plan.planNo);
    if (!had || Number(plan.version) > Number(had.version) || (Number(plan.version) === Number(had.version) && had.how !== 'words' && plan.how === 'words')) map.set(plan.planNo, { ...plan, how: had?.how === 'words' ? 'words' : plan.how });
  }
  return [...map.values()];
}
/** Mỗi mã TBMT giữ phiên bản mới nhất; bản e-GP vừa trả thắng bản trong kho. */
function latestTenders(tenders) {
  const map = new Map();
  for (const tender of tenders || []) {
    const had = map.get(tender.notifyNo), better = !had || Number(tender.version) > Number(had.version)
      || (Number(tender.version) === Number(had.version) && ((had.source === 'kho' && tender.source !== 'kho') || (tender.source === had.source && tender.step > had.step)));
    if (better) map.set(tender.notifyNo, { ...tender, planNo: tender.planNo || had?.planNo || '', how: had?.how === 'words' ? 'words' : tender.how });
  }
  return [...map.values()];
}

/**
 * Gom kế hoạch và gói mời thầu thành DỰ ÁN, xếp theo mức liên quan.
 * @param {{plans?: object[], tenders?: object[]}} data bản ghi rút gọn
 * @param {{phrases: string[], wide?: string[], relaxed?: string[], code?: string, notice?: string, category?: string}} query các cụm từ; `wide` là từ rộng hơn tìm kèm; `relaxed` là cụm đã nới khi không đủ kết quả; `code`, `notice` khi tìm thẳng một mã
 */
export function buildProjects(data, query, now = Date.now()) {
  const phrases = query.phrases || [], wide = query.wide || [], relaxed = query.relaxed || [], groups = new Map(), byPlan = new Map();
  const score = (texts, planNo, notifyNo = '') => { if (query.code || query.notice) return (query.code && planNo === query.code) || (query.notice && notifyNo === query.notice) ? { tier: 5, share: 1, phrase: query.notice || query.code, code: true } : { tier: 0, share: 0, phrase: '' }; const exact = relevanceOf(texts, phrases, wide); if (exact.tier || !relaxed.length) return exact; const near = relevance(texts, relaxed); return near.tier ? { tier: 1, share: Math.max(exact.share, 0.01), phrase: near.phrase } : exact; };
  const sign = JSON.stringify([phrases, wide, relaxed, query.code, query.notice]);
  if (scored.sign !== sign || scored.map.size > 20000) scored = { sign, map: new Map() };
  const known = (key, compute) => { let hit = scored.map.get(key); if (!hit) scored.map.set(key, hit = compute()); return hit; };
  /* Gói CHÍNH là gói đúng loại người dùng chọn (không chọn thì là gói xây lắp): dự án có gói xây lắp đã xong mà gói giám sát đang mời thì
     với nhà thầu xây lắp đó là dự án đã có kết quả, không phải "đang mời thầu". */
  const field = categoryField(query.category || ''), isMain = (name, own = '') => (field ? (own ? own === field : field === 'XL' ? isWorkPackage(name) : field === 'TV' ? !isWorkPackage(name) : true) : own ? own === 'XL' : isWorkPackage(name));
  const groupFor = (key, seed) => { if (!groups.has(key)) groups.set(key, { id: key, name: '', named: false, investor: '', location: '', plans: [], tenders: [], ...seed }); return groups.get(key); };

  for (const plan of latestPlans(data.plans)) {
    // Cùng tên dự án VÀ cùng chủ đầu tư mới là một dự án: "Sửa chữa kênh mương năm 2026" có ở nhiều xã.
    const title = plan.project || plan.topic, key = title ? `${nameKey(title)}|${nameKey(plan.investor)}` : `KH:${plan.planNo}`;
    const group = groupFor(key, { name: title || plan.name, named: Boolean(title), investor: plan.investor, location: plan.location });
    if (!group.location) group.location = plan.location;
    group.plans.push({ ...plan, relevance: known([plan.planNo, plan.version, plan.project, plan.topic, plan.location, plan.investor, plan.packages.length].join('\n'), () => score(planTexts(plan), plan.planNo)), items: plan.packages.map((name) => ({ name, key: nameKey(name), work: isMain(name), tender: null })) });
    byPlan.set(plan.planNo, group);
  }
  for (const tender of latestTenders(data.tenders)) {
    const row = { ...tender, stage: tenderStage(tender, now), work: isMain(tender.name, tender.field), key: tender.key, nameKey: nameKey(tender.name) };
    let group = row.planNo ? byPlan.get(row.planNo) : null;
    if (group) {
      const plan = group.plans.find((p) => p.planNo === row.planNo), free = plan.items.filter((item) => !item.tender);
      // Danh sách kế hoạch không ghi mã gói (BP…) nên ghép theo tên, hoặc theo số hiệu gói: trong một kế hoạch, "gói số 04" chỉ có một.
      const number = packNumber(tender.name), numbered = number ? plan.items.filter((item) => packNumber(item.name) === number) : [];
      const same = free.find((item) => item.key === row.nameKey) || (plan.items.length === 1 && free[0]) || (numbered.length === 1 && !numbered[0].tender && numbered[0]) || null;
      if (same) { same.tender = row; same.work = row.work; } else (plan.extra ||= []).push(row);
    } else if (row.project) {
      group = groupFor(`${nameKey(row.project)}|${nameKey(row.investor)}`, { name: row.project, named: true, investor: row.investor, location: row.location });
      (group.loose ||= []).push(row);
    } else {
      // Chưa biết dự án: các gói cùng mã kế hoạch đứng chung, còn lại mỗi gói một thẻ.
      const key = row.planNo ? `KH:${row.planNo}` : `TB:${row.notifyNo}`;
      group = groupFor(key, { name: row.name, investor: row.investor, location: row.location, unknownPlan: row.planNo || '' });
      (group.loose ||= []).push(row);
    }
    const project = tender.project || (group.named ? group.name : '');
    group.tenders.push({ ...row, relevance: known([tender.notifyNo, tender.version, tender.name, project, tender.location, tender.investor, tender.planNo].join('\n'), () => score(tenderTexts({ ...tender, project }), tender.planNo, tender.notifyNo)) });
  }

  const out = [];
  for (const group of groups.values()) {
    const best = [...group.plans, ...group.tenders].map((row) => row.relevance).reduce((a, b) => (b.tier > a.tier || (b.tier === a.tier && (b.share > a.share || (b.share === a.share && a.wide && !b.wide))) ? b : a), { tier: 0, share: 0, phrase: '' });
    if (!best.tier) continue;                                             // e-GP so không dấu nên trả cả "hộ", "kế"… khi tìm "hồ", "kè"
    group.plans.sort((a, b) => newest(a.decisionDate, b.decisionDate));
    const main = group.tenders.some((tender) => tender.work) ? group.tenders.filter((tender) => tender.work) : group.tenders, stages = new Set(main.map((tender) => tender.stage));
    if (group.plans.some((plan) => plan.unannounced)) stages.add('SOON');
    if (group.plans.length && !stages.size) stages.add('KNOWN');
    const stage = STAGE_ORDER.find((name) => stages.has(name)) || 'KNOWN';
    const closing = main.filter((tender) => tender.stage === 'OPEN' && tender.closeDate).map((tender) => tender.closeDate).sort()[0] || null;
    const listed = group.plans.filter((plan) => plan.prices), prices = [...listed.map((plan) => plan.prices.max), ...group.tenders.map((tender) => tender.price)].filter((value) => Number(value) > 0);
    const dates = [...group.plans.map((plan) => plan.decisionDate), ...group.tenders.map((tender) => tender.publicDate)].filter(Boolean).sort((a, b) => newest(a, b));
    const lead = [...main].sort((a, b) => STAGE_ORDER.indexOf(a.stage) - STAGE_ORDER.indexOf(b.stage) || (Number(b.price) || 0) - (Number(a.price) || 0) || newest(a.publicDate, b.publicDate))[0] || null;
    out.push({ ...group, lead, relevance: best, stage, stages: STAGE_ORDER.filter((name) => stages.has(name)), closing, date: dates[0] || null, maxPrice: prices.length ? Math.max(...prices) : null,
      total: listed.length && listed.length === group.plans.length ? listed.reduce((sum, plan) => sum + plan.prices.total, 0) : null,
      investTotal: Math.max(0, ...group.plans.map((plan) => plan.investTotal || 0)) || null, fromStore: group.tenders.length > 0 && !group.plans.length && group.tenders.every((tender) => tender.source === 'kho') });
  }
  return sortProjects(out, 'relevance');
}

/** Cách xếp: liên quan nhất (mặc định) · sát hạn nộp · mới nhất · giá lớn nhất. Luôn có thứ tự phụ để hai lần xếp ra như nhau. */
export function sortProjects(projects, by = 'relevance') {
  const rank = (p) => STAGE_ORDER.indexOf(p.stage), date = (a, b) => newest(a.date, b.date), tail = (a, b) => date(a, b) || String(a.id).localeCompare(String(b.id), 'vi');
  const close = (p) => (p.closing ? Date.parse(p.closing) : Infinity);
  const orders = {
    relevance: (a, b) => b.relevance.tier - a.relevance.tier || b.relevance.share - a.relevance.share || rank(a) - rank(b) || Number(Boolean(a.relevance.wide)) - Number(Boolean(b.relevance.wide)) || (a.stage === 'OPEN' ? close(a) - close(b) || 0 : 0) || tail(a, b),
    closing: (a, b) => (close(a) === close(b) ? 0 : close(a) - close(b)) || rank(a) - rank(b) || tail(a, b),
    newest: tail,
    price: (a, b) => (Number(b.maxPrice) || 0) - (Number(a.maxPrice) || 0) || tail(a, b)
  };
  return [...projects].sort(orders[by] || orders.relevance);
}

/** Lọc ngay trên kết quả đã có: giai đoạn, giá từ, chữ trong ô lọc nhanh. Không hỏi lại e-GP. */
export function filterProjects(projects, { stage = '', minPrice = 0, matches = null } = {}) {
  const min = Number(minPrice) || 0;
  return (projects || []).filter((project) => {
    if (stage && !project.stages.includes(stage)) return false;
    // Dự án chưa rõ giá thì GIỮ: bỏ đi là kết luận từ chỗ không có dữ liệu.
    if (min > 0 && project.maxPrice !== null && project.maxPrice < min) return false;
    return !matches || matches([project.name, project.investor, project.location, ...project.plans.flatMap((plan) => [plan.planNo, plan.name, ...plan.packages]), ...project.tenders.flatMap((tender) => [tender.notifyNo, tender.name])]);
  });
}
export function countProjects(projects) {
  const list = projects || [], count = (stage) => list.filter((project) => project.stages.includes(stage)).length, tenders = list.flatMap((project) => project.tenders);
  return { projects: list.length, plans: list.reduce((sum, project) => sum + project.plans.length, 0), tenders: tenders.length, openTenders: tenders.filter((tender) => tender.stage === 'OPEN').length,
    stages: Object.fromEntries(STAGE_ORDER.map((stage) => [stage, count(stage)])) };
}

/* ------------------------------------------------------------------ nối gói với kế hoạch --- */
/**
 * Kế hoạch còn chỗ chưa rõ: chưa thấy thông báo nào, CÒN GÓI chưa nối được với thông báo, hoặc mới chỉ có bản cũ trong kho trên máy.
 * Thấy một gói rồi mà thôi hỏi thì gói anh em tên chung chung bị ghi nhầm là "Chưa thấy thông báo mời thầu". `main`: chỉ xét gói chính.
 */
function unsettled(plan, main) {
  const fresh = (tender) => Boolean(tender) && tender.source !== 'kho', items = main && plan.items.some((item) => item.work) ? plan.items.filter((item) => item.work) : plan.items;
  return items.length ? items.some((item) => !fresh(item.tender)) : !(plan.extra || []).some(fresh);
}
/** Các mã kế hoạch cần hỏi gói mời thầu, liên quan nhất và mới nhất trước. */
export function codesToLink(projects, { main = false } = {}) {
  return projects.flatMap((project) => project.plans.filter((plan) => plan.relevance.tier > 0 && isPlanCode(plan.planNo) && unsettled(plan, main)))
    .sort((a, b) => b.relevance.tier - a.relevance.tier || newest(a.decisionDate, b.decisionDate)).map((plan) => plan.planNo);
}
/** Các mã kế hoạch của gói đã thấy mà chưa biết tên dự án. */
export function codesToName(projects, limit = CODES_PER_QUERY) {
  return [...new Set(projects.filter((project) => !project.named && project.relevance.tier > 0).flatMap((project) => project.tenders.map((tender) => tender.planNo)).filter(isPlanCode))].slice(0, limit);
}
/**
 * Phán xét một lần hỏi theo mã. `control`: mã chắc chắn phải có trong câu trả lời (`controlSeen`: có thấy không); `hits`: số bản ghi mang
 * đúng mã đã hỏi; `got`: tổng bản ghi e-GP trả.
 *   'ok'       e-GP trả đúng mã đã hỏi;
 *   'broken'   thiếu mã đối chứng, hoặc trả toàn bản ghi không liên quan: cách hỏi này không dùng được, KHÔNG được kết luận "chưa mời thầu";
 *   'doubt'    không có mã đối chứng, e-GP không trả gì, mà trong các mã đã hỏi có kế hoạch e-GP ghi là đã đăng hết các gói (`announced`): đáng ngờ;
 *   'unproven' không có mã đối chứng và e-GP không trả gì: chưa biết.
 */
export function judgeCodeReply({ control = '', controlSeen = false, hits = 0, got = 0, announced = false } = {}) {
  if (control) return controlSeen ? 'ok' : 'broken';
  return hits > 0 ? 'ok' : got > 0 ? 'broken' : announced ? 'doubt' : 'unproven';
}
/** Chốt các bước khi lượt kết thúc: bước đang chạy là hỏng, dừng, hoặc xong; bước chưa tới thì ghi là chưa làm. */
export function closeSteps(steps, { failedAt = -1, stopped = false } = {}) {
  return (steps || []).map((row, i) => (row.status === 'RUN' ? { ...row, status: i === failedAt ? 'FAIL' : stopped ? 'STOP' : row.got || row.total === 0 ? 'OK' : 'SKIP' } : row.status === 'WAIT' ? { ...row, status: 'SKIP' } : row));
}
/** Hỏi đích danh từng mã khi hỏi gộp không ra tên dự án: cách hỏi này đã chạy thật (canary), mỗi mã một lượt nên chỉ hỏi vài mã. */
export const NAMES_ONE_BY_ONE = 4;

/* ------------------------------------------------------------------ bước tiếp theo --- */
/** Dưới mức này thì tìm nới thêm một lượt (relaxPhrases). */
export const ENOUGH_PROJECTS = 3;
const chunk = (list, size) => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size));
/**
 * Hết việc trong hàng đợi thì hỏi tiếp gì? Trả { tasks, relaxed?, phase } — không còn gì để hỏi thì `tasks` rỗng.
 * Mỗi việc nới / nối chỉ làm MỘT lần trong một lượt (job.phase), nên lượt nào cũng kết thúc.
 */
export function nextTasks(job, data, now = Date.now()) {
  const c = job.criteria, phase = job.phase || 'words', projects = buildProjects(data, c, now);
  // Gõ mã thông báo mời thầu (IB…): thấy gói rồi thì lấy trọn kế hoạch của nó.
  if (c.notice && phase === 'words') { const planNo = (data.tenders || []).find((tender) => tender.notifyNo === c.notice)?.planNo; return isPlanCode(planNo) ? { phase: 'end', code: planNo, tasks: codeTasks(planNo) } : { phase: 'end', tasks: [] }; }
  if (c.code || c.notice) return { phase: 'end', tasks: [] };
  if (phase === 'words' || phase === 'relaxed') { const wider = widerTasks(job); if (wider.length) return { phase, tasks: wider }; }
  if (phase === 'words') {
    const had = new Set((job.steps || []).map((row) => nameKey(row.phrase))), works = projects.length < ENOUGH_PROJECTS ? [...new Set(c.phrases.flatMap(relaxPhrases))] : [];
    const tasks = firstTasks(works, c).filter((task) => !had.has(nameKey(task.phrase))).map(({ wide, ...task }) => ({ ...task, relaxed: true }));
    if (tasks.length) return { phase: 'relaxed', relaxed: [...new Set([...works, ...wideOf(works)])].filter((word) => !c.phrases.includes(word)), tasks };
  }
  if (phase === 'words' || phase === 'relaxed') {
    const names = codesToName(projects), known = [...new Set((data.tenders || []).map((tender) => tender.planNo).filter(isPlanCode))];
    if (job.codesBroken) return { phase: 'codes', tasks: [...oneByOne(projects), ...(codesToLink(projects, { main: true }).length && c.provinces?.length ? [areaTask(c)] : [])] };
    // Gói thấy qua tên mà chưa biết kế hoạch: hỏi luôn các gói cùng mã kế hoạch với nó.
    const all = [...new Set([...names, ...codesToLink(projects)])], links = all.slice(0, CODES_PER_RUN);
    const control = known[0] || (isPlanCode(job.controlCode) ? job.controlCode : ''), tasks = [];
    if (names.length) tasks.push({ step: 'projects', mode: 'khlcnt', codes: names, control: '', query: projectQuery(names), maxPages: STEP_PAGES.projects, purpose: 'results' });
    for (const codes of chunk(links, CODES_PER_QUERY)) tasks.push({ step: 'links', mode: 'tbmt', codes, control, query: linkQuery(control ? [...codes, control] : codes), maxPages: STEP_PAGES.links, purpose: 'results' });
    return { phase: 'codes', tasks, linked: { asked: links.length, total: all.length } };
  }
  if (phase === 'codes') {
    const steps = job.steps || [], broken = job.codesFailed || steps.some((step) => step.step === 'links' && ['broken', 'doubt'].includes(step.verdict)), silent = job.codesFailed || steps.some((step) => step.step === 'projects' && step.kind !== 'one' && !step.hits);
    return { phase: 'area', tasks: [...(silent ? oneByOne(projects) : []), ...(broken && c.provinces?.length && codesToLink(projects, { main: true }).length ? [areaTask(c)] : [])] };
  }
  return { phase: 'end', tasks: [] };
}
const oneByOne = (projects) => codesToName(projects, NAMES_ONE_BY_ONE).map((code) => ({ step: 'projects', kind: 'one', mode: 'khlcnt', codes: [code], control: '', query: { ...projectQuery([code]), matchType: 'exact' }, maxPages: 1, purpose: 'results' }));
const areaTask = (scope) => ({ step: 'area', mode: 'tbmt', query: areaQuery(scope), maxPages: STEP_PAGES.area, purpose: 'results' });

/** Tìm thẳng một mã thông báo mời thầu: ô tìm của e-GP nhận mã này. Có gói rồi mới biết mã kế hoạch để hỏi tiếp (nextTasks). */
export function noticeTasks(notice) {
  return [{ step: 'tenders', mode: 'tbmt', phrase: notice, query: withSteps(buildTbmtQuery({ keyword: notice }), ALL_STEPS), maxPages: 1, purpose: 'results' }];
}
/** Tìm thẳng một mã kế hoạch: xem kế hoạch đó và mọi gói đã mời thầu của nó. */
export function codeTasks(code) {
  return [{ step: 'plans', mode: 'khlcnt', phrase: code, codes: [code], query: { ...projectQuery([code]), matchType: 'exact' }, maxPages: 1, purpose: 'results' },
    { step: 'links', mode: 'tbmt', codes: [code], control: '', query: { ...linkQuery([code]), matchType: 'exact' }, maxPages: STEP_PAGES.links, purpose: 'results' }];
}
