/* ============================================================================
 *  THEO DÕI MỘT GÓI, MỘT CÔNG TRÌNH (4.28.0)
 *
 *  Gói sắp mời thầu thì chưa có mã thông báo, nên trước đây không đánh dấu được: phải nhớ rồi tìm lại. Nay bấm "Theo dõi" ngay trên thẻ gói; từ đó bất cứ
 *  lượt tìm nào gặp lại gói này (đã mời thầu, đổi hạn nộp, đã mở thầu, có kết quả) thì máy ghi thành một tin. Nút "Kiểm tra ngay" hỏi e-GP đúng các gói
 *  đang theo dõi. Phần mềm chỉ hỏi e-GP khi người dùng bấm, hoặc theo giờ người dùng đã hẹn ở bộ săn "Các gói đang theo dõi" (4.29.0).
 *
 *  Gói chưa có mã được nhận ra bằng MÃ KẾ HOẠCH cộng với tên gói (hoặc số hiệu gói), giống cách ghép ở lib/discover.js.
 *
 *  Tệp thuần tính toán.
 * ========================================================================== */
import { nameKey, packNumber, tenderStage, ownerCode, isPlanCode, ownerQuery, linkQuery, STEP_PAGES, CODES_PER_QUERY } from './discover.js';
import { stateText, PACK_STAGES, SIDE_OF } from './packages.js';

export const MAX_FOLLOWS = 60;
const FINAL = new Set(['DONE', 'VOID']), RANK = { KNOWN: 0, SOON: 0, OPEN: 1, WAIT: 2, DONE: 3, VOID: 3 };
const text = (value, max) => String(value ?? '').replace(/[\u0000-\u001f]/g, ' ').slice(0, max), number = (value) => (value === null || value === undefined || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));
const stamp = (value) => (Number.isFinite(Date.parse(value || '')) ? String(value).slice(0, 40) : null);
const isNotice = (value) => /^IB\d{10}$/.test(String(value || ''));

/** Danh sách theo dõi đọc từ bộ nhớ hoặc từ tệp sao lưu: chỉ giữ đúng các trường biết, đúng kiểu. */
export function safeFollows(raw) {
  const out = [], seen = new Set();
  for (const row of Array.isArray(raw) ? raw : []) {
    if (!row || typeof row !== 'object') continue;
    const ids = (Array.isArray(row.ids) ? row.ids : []).map((id) => text(id, 80)).filter((id) => /^(?:TB:IB\d{10}|KH:PL\d{10}:\d{1,3})$/.test(id)).slice(0, 3);
    if (!ids.length || ids.some((id) => seen.has(id)) || !text(row.name, 1)) continue;
    ids.forEach((id) => seen.add(id));
    out.push({ ids, notifyNo: isNotice(row.notifyNo) ? row.notifyNo : '', version: text(row.version, 4), planNo: isPlanCode(row.planNo) ? row.planNo : '', planSource: text(row.planSource, 80), name: text(row.name, 400), project: text(row.project, 400), investor: text(row.investor, 200), owner: ownerCode(row.owner), location: text(row.location, 200),
      single: Boolean(row.single), stage: PACK_STAGES.includes(row.stage) ? row.stage : 'KNOWN', step: Math.max(0, Math.min(4, Math.trunc(Number(row.step)) || 0)), sure: row.sure !== false, opened: Boolean(row.opened), price: number(row.price), closeDate: stamp(row.closeDate), publicDate: stamp(row.publicDate), decisionDate: stamp(row.decisionDate), awardDate: stamp(row.awardDate),
      winner: text(row.winner, 200), winningPrice: number(row.winningPrice), cut: number(row.cut), url: /^https:\/\//.test(String(row.url || '')) ? text(row.url, 1600) : '', at: stamp(row.at), checkedAt: stamp(row.checkedAt),
      news: (Array.isArray(row.news) ? row.news : []).filter((one) => one && typeof one === 'object' && text(one.text, 1)).slice(0, 5).map((one) => ({ at: stamp(one.at), stage: PACK_STAGES.includes(one.stage) ? one.stage : 'KNOWN', text: text(one.text, 400), seen: Boolean(one.seen), ...(one.told === false ? { told: false } : {}) })) });
    if (out.length >= MAX_FOLLOWS) break;
  }
  return out;
}
/** Thẻ gói đang hiện → mục theo dõi. */
export function followOf(pack, now = Date.now()) {
  const at = new Date(now).toISOString();
  return safeFollows([{ ids: [pack.id], notifyNo: pack.notifyNo, version: pack.tender?.version, planNo: pack.planNo, planSource: pack.planSource, name: pack.name, project: pack.project, investor: pack.investor, owner: pack.owner, location: pack.location, single: pack.siblings === 0, stage: pack.stage, step: pack.tender?.step || 0, sure: pack.sure, opened: pack.opened,
    price: pack.price, closeDate: pack.closeDate, publicDate: pack.publicDate, decisionDate: pack.decisionDate, awardDate: pack.awardDate, winner: pack.winner, winningPrice: pack.winningPrice, cut: pack.cut, url: pack.url, at, checkedAt: at, news: [] }])[0] || null;
}
/** Giai đoạn lúc này: quá giờ đóng thầu thì là chờ kết quả, dù chưa hỏi lại e-GP. */
export const stageNow = (entry, now = Date.now()) => (entry.stage === 'OPEN' && entry.closeDate && Date.parse(entry.closeDate) <= now ? 'WAIT' : entry.stage);
export const sideNow = (entry, now) => SIDE_OF[stageNow(entry, now)];

/** Bản ghi này có phải gói đang theo dõi không? Có mã thông báo thì so mã; chưa có thì so mã kế hoạch và tên hoặc số hiệu gói. */
export function sameFollow(entry, tender) {
  if (entry.notifyNo) return tender.notifyNo === entry.notifyNo;
  if (!entry.planNo || tender.planNo !== entry.planNo) return false;
  const number = packNumber(entry.name);
  return nameKey(tender.name) === nameKey(entry.name) || Boolean(number && packNumber(tender.name) === number) || entry.single;
}
const DAY = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', hour12: false });
const when = (value) => { const parts = Object.fromEntries(DAY.formatToParts(Date.parse(value)).map((part) => [part.type, part.value])); return `${parts.hour}:${parts.minute} ngày ${parts.day}/${parts.month}/${parts.year}`; };
/** Cập nhật một mục theo bản ghi mới gặp. Trả { entry, fresh }: `fresh` là có tin mới. Bản ghi cũ hơn điều đã biết thì bỏ qua. */
export function meetFollow(entry, tender, now = Date.now()) {
  const stage = tenderStage(tender, now), before = stageNow(entry, now), newer = Number(tender.version || 0) > Number(entry.version || 0), older = Boolean(tender.version) && Number(tender.version) < Number(entry.version || 0);
  // Bản đính chính cũ hơn mà không cho biết giai đoạn mới thì bỏ: nếu không, hạn nộp cũ còn nằm trong kho sẽ thành tin "đổi hạn nộp" sai.
  if ((RANK[stage] < RANK[entry.stage] && !newer) || (older && RANK[stage] <= RANK[entry.stage])) return { entry, fresh: false };
  const next = { ...entry, notifyNo: tender.notifyNo, version: tender.version || entry.version, ids: [...new Set([...entry.ids, `TB:${tender.notifyNo}`])].slice(0, 3), stage, step: tender.step || entry.step, sure: true, opened: Boolean(tender.step > 1 || (tender.openDate && Date.parse(tender.openDate) < now)), price: tender.price ?? entry.price,
    closeDate: tender.closeDate || entry.closeDate, publicDate: tender.publicDate || entry.publicDate, awardDate: tender.awardDate || tender.postedDate || entry.awardDate, winner: tender.winner || entry.winner, winningPrice: tender.winningPrice ?? entry.winningPrice, cut: tender.cut ?? entry.cut, url: tender.url || entry.url };
  const moved = Boolean(entry.closeDate && tender.closeDate && Math.abs(Date.parse(entry.closeDate) - Date.parse(tender.closeDate)) > 60_000);
  let said = '';
  if (!entry.notifyNo) said = stage === 'OPEN' ? `Đã mời thầu${tender.closeDate ? `, nộp trước ${when(tender.closeDate)}` : ''}` : stateText({ ...next, cut: next.cut });
  else if (FINAL.has(stage) && !FINAL.has(entry.stage)) said = stateText({ ...next });
  else if (stage === 'OPEN' && moved) said = `Đổi hạn nộp từ ${when(entry.closeDate)} sang ${when(tender.closeDate)}`;
  else if (stage === 'WAIT' && next.opened && !entry.opened && before === 'WAIT') said = 'Đã mở thầu, chờ kết quả';
  if (said) next.news = [{ at: new Date(now).toISOString(), stage, text: said, seen: false, told: false }, ...entry.news].slice(0, 5);
  return { entry: next, fresh: Boolean(said) };
}
/** Đối chiếu cả danh sách với các bản ghi vừa thấy. `asked`: vừa hỏi e-GP đích danh các gói này, nên ghi luôn thời điểm kiểm tra. */
export function refreshFollows(follows, tenders, { now = Date.now(), asked = false } = {}) {
  let news = 0, changed = false; const rows = (tenders || []).filter((tender) => tender?.notifyNo), at = new Date(now).toISOString();
  const out = follows.map((entry) => {
    let next = entry;
    for (const tender of rows) if (sameFollow(next, tender)) { const met = meetFollow(next, tender, now); if (met.fresh) news++; next = met.entry; }
    if (asked || next !== entry) next = { ...next, checkedAt: at };
    if (JSON.stringify(next) !== JSON.stringify(entry)) changed = true;
    return next;
  });
  return { follows: out, news, changed };
}
/** Tin chưa xem, mới nhất trước. */
export const followNews = (follows) => follows.flatMap((entry) => entry.news.filter((one) => !one.seen).map((one) => ({ ...one, id: entry.ids[0], name: entry.project || entry.name, notifyNo: entry.notifyNo, url: entry.url }))).sort((a, b) => Date.parse(b.at || '') - Date.parse(a.at || ''));

/** Tin chưa nhắn đi (4.29.0): `told: false` chỉ có ở tin ghi từ bản này trở đi, nên nâng cấp xong không nhắn lại tin cũ. Tin quá ba ngày thì thôi. */
const TELL_WITHIN = 3 * 86_400_000;
/** Lấy các tin chưa nhắn và đánh dấu đã nhắn. Trả { rows: [{entry, texts}], follows }. */
export function takeUntold(follows, now = Date.now()) {
  const rows = []; let changed = false;
  const next = follows.map((entry) => {
    const fresh = entry.news.filter((one) => one.told === false); if (!fresh.length) return entry;
    changed = true; const texts = fresh.filter((one) => now - Date.parse(one.at || '') <= TELL_WITHIN).map((one) => one.text).reverse();
    if (texts.length) rows.push({ entry, texts });
    return { ...entry, news: entry.news.map(({ told, ...one }) => one) };
  });
  return { rows, follows: changed ? next : follows };
}

/* ------------------------------------------------------------------ hỏi e-GP --- */
/** Gói còn có thể thay đổi. Đã có kết quả hoặc đã huỷ thì thôi hỏi. */
export const liveFollows = (follows) => follows.filter((entry) => !FINAL.has(entry.stage));
/** Hỏi đích danh từng mã khi câu gộp không thấy, tối đa chừng này mã một lượt. */
export const FOLLOW_ONE_BY_ONE = 12;
const exactTask = (entry) => ({ step: 'follow', kind: 'one', mode: 'tbmt', phrase: entry.notifyNo, query: { index: 'es-contractor-selection', filters: [{ fieldName: 'type', searchType: 'in', fieldValues: ['es-notify-contractor'] }], keyWord: entry.notifyNo, matchType: 'exact', matchFields: ['notifyNo'] }, maxPages: 1, purpose: 'results' });
/** Gói sắp mời chưa có mã thông báo: hỏi các thông báo mang mã kế hoạch của nó. e-GP nhận danh sách mã hay không thì chưa có bằng chứng, nên đây là đường thứ hai, sau câu hỏi theo chủ đầu tư. */
const planTask = (entries) => { const codes = [...new Set(entries.filter((entry) => !entry.notifyNo).map((entry) => entry.planNo).filter(Boolean))].slice(0, CODES_PER_QUERY); return codes.length ? [{ step: 'follow', kind: 'plans', mode: 'tbmt', phrase: '', codes, query: codes.length > 1 ? linkQuery(codes) : { ...linkQuery(codes), matchType: 'exact' }, maxPages: STEP_PAGES.links, purpose: 'results' }] : []; };
/** Câu đầu: mọi gói gần đây của các chủ đầu tư đang theo dõi (một câu cho cả danh sách). Không biết mã chủ đầu tư nào thì hỏi theo mã gói, mã kế hoạch. */
export function followTasks(follows) {
  const live = liveFollows(follows), owners = [...new Set(live.map((entry) => entry.owner).filter(Boolean))];
  if (owners.length) return [{ step: 'follow', kind: 'owners', mode: 'tbmt', phrase: '', owners: owners.length, query: ownerQuery(owners, {}), maxPages: STEP_PAGES.results, purpose: 'results' }];
  return [...live.filter((entry) => entry.notifyNo).slice(0, FOLLOW_ONE_BY_ONE).map(exactTask), ...planTask(live)];
}
/** Gói mà câu gộp chưa thấy: có mã thì hỏi đích danh, gói đã quá hạn nộp trước vì dễ có kết quả nhất; chưa có mã thì hỏi theo mã kế hoạch. `left`: số gói chưa hỏi tới trong lượt này. */
export function followRest(follows, tenders, now = Date.now()) {
  const unmet = liveFollows(follows).filter((entry) => !(tenders || []).some((tender) => sameFollow(entry, tender))), coded = unmet.filter((entry) => entry.notifyNo).sort((a, b) => Number(stageNow(b, now) === 'WAIT') - Number(stageNow(a, now) === 'WAIT'));
  return { tasks: [...coded.slice(0, FOLLOW_ONE_BY_ONE).map(exactTask), ...planTask(unmet)], left: Math.max(0, coded.length - FOLLOW_ONE_BY_ONE) };
}
