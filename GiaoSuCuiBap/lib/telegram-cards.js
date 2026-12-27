/* ============================================================================
 *  SOẠN TIN TELEGRAM (4.29.0) — mỗi gói thầu một thẻ chữ, đọc xong là biết có đáng mở e-GP không
 *
 *  Yêu cầu ngày 25/12/2026: "Mình muốn bạn tìm rồi gửi telegram cho mình, hãy phát triển chức năng đó thật tốt nhé".
 *
 *  Luật của Telegram mà tệp này phải giữ:
 *    · một tin tối đa 4.096 ký tự, tính trên chữ HIỆN RA, không tính thẻ và đường dẫn ẩn (một đường dẫn e-GP dài khoảng 700 ký tự);
 *    · chữ gốc kể cả thẻ cũng có trần (khoảng 32 KB): để dư xa;
 *    · chỉ nhận vài thẻ HTML; ký tự < > & trong tên gói phải thoát, sót một chữ là cả tin bị trả lại.
 *
 *  Không cắt giữa một thẻ gói: hết chỗ thì thẻ đó sang tin kế tiếp. Tiêu đề nhóm luôn đi cùng thẻ đầu tiên của nhóm.
 *
 *  Tệp thuần tính toán: không gọi mạng, không đọc bộ nhớ.
 * ========================================================================== */
import { stateText, titlesOf, SIDE_LABEL, PACK_LABEL } from './packages.js';
import { moneyShort } from './nl-query.js';
import { safeSource, deadlineInfo } from './workspace.js';
import { buildKhlcntDetailUrl, planPriceFacts } from './khlcnt.js';
import { stageNow } from './follow.js';
import { skipText } from './own-fit.js';

/** Chữ hiện ra trong một tin: chừa gần 200 ký tự dưới mức 4.096 cho dòng "tin 2/3" và sai khác cách đếm. */
export const SHOWN_LIMIT = 3900;
/** Chữ gốc kể cả thẻ và đường dẫn. Trần của Telegram khoảng 32 KB, chữ Việt có dấu chiếm 2 tới 3 byte. */
export const RAW_LIMIT = 16_000;

export const esc = (value) => String(value ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
const clip = (text, max) => { const one = String(text ?? '').replace(/\s+/g, ' ').trim(); return one.length > max ? `${one.slice(0, max - 1).trimEnd()}…` : one; };
/** Bỏ thẻ, trả lại chữ thường: để đếm, và để gửi lại dạng chữ trơn khi Telegram không đọc được thẻ. */
export const plainText = (html) => String(html ?? '').replace(/<[^>]*>/g, '').replace(/&(amp|lt|gt|quot|#39);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" }[name]));
export const shownLength = (html) => plainText(html).length;

/** "Tỉnh Lâm Đồng, Thành phố Đồng Nai" → "Lâm Đồng, Đồng Nai"; trống là "cả nước". */
export const provinceShort = (text) => String(text ?? '').split(/\s*[,;]\s*/).map((name) => name.replace(/^(?:Tỉnh|Thành phố)\s+/u, '')).filter(Boolean).join(', ');
/** “hồ chứa” ở Lâm Đồng · “kè” trên cả nước. */
export const placedText = (what, province) => `${what}${province ? ` ở ${provinceShort(province)}` : ' trên cả nước'}`;

/* ------------------------------------------------------------------ một thẻ --- */
const MARK = Object.freeze({ OPEN: '🟢', SOON: '🟡', KNOWN: '⚪', WAIT: '🔵', DONE: '🏆', VOID: '🔴' });
/** "Xã Đạ Tẻh - Tỉnh Lâm Đồng; Xã Bảo Lâm 1 - …" → "Xã Đạ Tẻh, Lâm Đồng và 1 nơi nữa". */
export function placeShort(location) {
  const spots = String(location ?? '').split(';').map((spot) => spot.replace(/\s+[-–]\s+(?:Tỉnh\s+)?/gu, ', ').trim()).filter(Boolean);
  return spots.length > 1 ? `${spots[0]} và ${spots.length - 1} nơi nữa` : spots[0] || '';
}
/** Đường dẫn e-GP của gói; gói chưa có thông báo thì là đường dẫn của kế hoạch. Chỉ nhận địa chỉ e-GP. */
export function linkOf(pack) {
  if (pack.url) return safeSource(pack.url);
  return pack.planSource ? safeSource(buildKhlcntDetailUrl({ id: pack.planSource, planNo: pack.planNo })) : '';
}
const linked = (text, url) => (url ? `<a href="${esc(url)}">${esc(text)}</a>` : `<b>${esc(text)}</b>`);
/** "còn 4 ngày 6 giờ", chỉ khi gói đang nhận hồ sơ. */
function leftText(pack, now) {
  if (pack.stage !== 'OPEN' || !pack.closeDate) return '';
  const due = deadlineInfo({ notifyNo: '1', closeDate: pack.closeDate }, now);
  return due.level === 'closed' ? '' : due.label.replace(/^Còn/, 'còn');
}
const urgent = (pack, now) => pack.stage === 'OPEN' && pack.closeDate && Date.parse(pack.closeDate) - now < 3 * 86_400_000 && Date.parse(pack.closeDate) > now;

/** Chương III đòi gì (4.31.0), khi gói này đã được đọc: một dòng yêu cầu, một dòng kết luận. */
function asksLines(asks) {
  if (!asks?.similar) return []; const money = asks.finance > 0 ? `. Tiền sẵn có hoặc vay được: ${moneyShort(asks.finance)}` : '';
  return [`📄 Hợp đồng tương tự: ${esc(clip(asks.similar, 300))}${esc(money)}`, asks.title ? `<i>${esc(asks.title)}</i>` : ''];
}
/** Mức hợp với năng lực công ty (4.34.0, lib/own-fit.js), một dòng. Gói đã đọc Chương III thì thôi: hai dòng ở trên đã là kết luận theo hồ sơ. */
const fitLines = (pack) => (pack.fit?.text && !pack.asks?.title ? [`${pack.fit.mark || ''} ${esc(clip(pack.fit.text, 460))}`.trim()] : []);
/**
 * Thẻ của một gói. `index`: số thứ tự (0 thì không ghi) · `note`: dòng nói vì sao gói này được báo, đứng ngay dưới tên.
 */
export function packCard(pack, { now = Date.now(), index = 0, note = '' } = {}) {
  const { title, second, label } = titlesOf(pack), left = leftText(pack, now), price = Number(pack.price) > 0 ? moneyShort(pack.price) : '';
  const cost = pack.stage === 'DONE' && Number(pack.winningPrice) > 0 ? (price ? `Giá gói ${price}` : '') : price ? `${pack.priceHow === 'max' ? 'Gói lớn nhất trong kế hoạch' : 'Giá gói'} <b>${esc(price)}</b>` : 'Chưa rõ giá gói';
  const place = clip(placeShort(pack.location), 110), where = pack.unknownPlace ? 'chưa rõ tỉnh' : place;
  return [
    `${index ? `<b>${index}.</b> ` : ''}${MARK[pack.stage] || ''} ${linked(clip(title, 230), linkOf(pack))}`,
    second ? `<i>${esc(label)}${esc(clip(second, 170))}</i>` : '',
    note ? `<b>${esc(note)}</b>` : '',
    `${esc(stateText(pack))}${left ? ` (${urgent(pack, now) ? '⏰ ' : ''}${esc(left)})` : ''}`,
    [cost, esc(where)].filter(Boolean).join(' · '),
    ...asksLines(pack.asks),
    ...fitLines(pack),
    pack.investor ? esc(clip(pack.investor, 150)) : '',
    [pack.notifyNo, pack.planNo].filter(Boolean).map((code) => `<code>${esc(code)}</code>`).join('  ')
  ].filter(Boolean).join('\n');
}
/** Mục đang theo dõi (lib/follow.js) có cùng các trường với gói, chỉ khác giai đoạn phải tính theo giờ hiện tại. */
export const followCard = (entry, more = {}) => packCard({ ...entry, stage: stageNow(entry, more.now), sure: entry.sure !== false }, more);

/** Thẻ của một kế hoạch lựa chọn nhà thầu (bộ săn kế hoạch). */
export function planCard(plan, { index = 0 } = {}) {
  const money = planPriceFacts(plan), date = Date.parse(plan.decisionDate || plan.publicDate || ''), names = (plan.packages || []).map((pack) => clip(pack.name, 120)).filter(Boolean);
  const name = plan.projectName || plan.name || plan.planNoStand || plan.planNo;
  return [
    `${index ? `<b>${index}.</b> ` : ''}📋 ${linked(clip(name, 230), safeSource(plan.detailUrl) || (plan.id ? safeSource(buildKhlcntDetailUrl(plan)) : ''))}`,
    [Number.isFinite(date) ? `Duyệt ${DAY.format(date)}` : '', names.length ? `${vn(names.length)} gói` : '', Number(money.max) > 0 ? `gói lớn nhất <b>${esc(moneyShort(money.max))}</b>` : ''].filter(Boolean).join(' · '),
    ...names.slice(0, 3).map((one) => `– ${esc(one)}`), names.length > 3 ? `– và ${names.length - 3} gói nữa` : '',
    plan.location ? esc(clip(placeShort(plan.location), 110)) : '',
    plan.investorName ? esc(clip(plan.investorName, 150)) : '',
    plan.planNo || plan.planNoStand ? `<code>${esc(plan.planNo || plan.planNoStand)}</code>` : ''
  ].filter(Boolean).join('\n');
}
const DAY = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
const CLOCK = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', hour12: false });
/** "06:31 ngày 26/12" theo giờ Việt Nam. */
export function clockText(value) {
  const at = typeof value === 'number' ? value : Date.parse(value || ''); if (!Number.isFinite(at)) return '';
  const parts = Object.fromEntries(CLOCK.formatToParts(at).map((part) => [part.type, part.value]));
  return `${parts.hour}:${parts.minute} ngày ${parts.day}/${parts.month}`;
}

/* ------------------------------------------------------------------ ghép thành tin --- */
/**
 * Xếp các khối vào từng tin, không bao giờ cắt giữa một khối. Khối nào tự nó đã quá dài thì cắt theo dòng.
 * @param {string[]} blocks mỗi khối là một thẻ, hoặc tiêu đề nhóm đã dính sẵn thẻ đầu tiên
 */
export function joinBlocks(blocks, { shown = SHOWN_LIMIT, raw = RAW_LIMIT, gap = '\n\n' } = {}) {
  const out = []; let current = '';
  const fits = (text) => shownLength(text) <= shown && text.length <= raw;
  const push = (block) => { const next = current ? `${current}${gap}${block}` : block; if (fits(next)) current = next; else { if (current) out.push(current); current = block; } };
  for (const block of blocks.filter(Boolean)) {
    if (fits(block)) { push(block); continue; }
    for (const line of block.split('\n')) { const text = fits(line) ? line : esc(clip(plainText(line), shown - 1)), next = current ? `${current}\n${text}` : text; if (fits(next)) current = next; else { if (current) out.push(current); current = text; } }
  }
  if (current) out.push(current);
  return out;
}
/** Nhiều tin thì ghi "tin 2/3" ở cuối mỗi tin, để nhận thiếu tin nào là thấy ngay. */
export const numbered = (messages) => (messages.length > 1 ? messages.map((text, i) => `${text}\n\n<i>Tin ${i + 1}/${messages.length}</i>`) : messages);

/**
 * Cả một danh sách gói thành các tin, chia nhóm.
 * @param {{title:string, lines?:string[], groups:{label:string, packs:object[], total?:number, notes?:Map<string,string>}[], foot?:string[], now?:number, from?:number}} what
 *   `title`, `lines`, `foot` là HTML đã thoát ký tự; `total`: số gói của nhóm kể cả phần không hiện.
 */
export function listMessages({ title, lines = [], groups = [], foot = [], now = Date.now(), from = 0 }) {
  let index = from; const blocks = [[title, ...lines].filter(Boolean).join('\n')];
  for (const group of groups) {
    if (!group.packs?.length) continue;
    const total = group.total ?? group.packs.length;
    group.packs.forEach((pack, i) => { index++; const card = packCard(pack, { now, index, note: group.notes?.get(pack.id) || '' }); blocks.push(i ? card : `<b>${esc(group.label.toLocaleUpperCase('vi-VN'))} (${vn(total)})</b>\n${card}`); });
    if (total > group.packs.length) blocks.push(`<i>Còn ${vn(total - group.packs.length)} gói ${esc(group.label.toLowerCase())}.</i>`);
  }
  if (foot.length) blocks.push(foot.join('\n'));
  return numbered(joinBlocks(blocks));
}
/** Chia danh sách thành hai nhóm Chưa mở – Đã mở, mỗi nhóm tối đa `each` gói. Gói chưa rõ đã mời hay chưa đứng cuối. */
export function sideGroups(packs, each = 10) {
  return [['chua', SIDE_LABEL.chua], ['da', SIDE_LABEL.da], ['', PACK_LABEL.KNOWN]].map(([side, label]) => { const rows = packs.filter((pack) => pack.side === side); return { side, label, packs: rows.slice(0, each), total: rows.length }; }).filter((group) => group.total);
}
/** "16 gói: 9 chưa mở, 7 đã mở". */
export function countText(packs) {
  const count = (side) => packs.filter((pack) => pack.side === side).length, parts = [[count('chua'), 'chưa mở'], [count('da'), 'đã mở'], [count(''), 'chưa rõ']].filter(([n]) => n);
  return `${vn(packs.length)} gói${parts.length ? `: ${parts.map(([n, label]) => `${vn(n)} ${label}`).join(', ')}` : ''}`;
}

/* ------------------------------------------------------------------ tin của bộ săn, của gói theo dõi --- */
/** Bộ săn này nhắn khi nào: chỉ theo dõi gói chưa mở thầu thì đừng hứa báo kết quả. */
export const tellsWhat = (side) => (side === 'chua' ? 'có gói mới hoặc đổi hạn nộp' : 'có gói mới, đổi hạn nộp hoặc vừa có kết quả');
/** Một tin liệt kê tối đa chừng này gói; nhiều hơn thì nói còn bao nhiêu và chỉ chỗ xem. */
export const NEWS_MAX = 20;
const DUE_NOTE = (before, pack) => `Hạn cũ ${clockText(before)}, hạn mới ${clockText(pack.closeDate)}`;
/** Bộ săn có xét năng lực công ty (4.34.0): một câu nói máy đang lọc hay ghi gì, và rằng đó là ước lượng. `fit`: {mode, none, skipped} của lib/runtime-hunt.js. */
export function fitNote(fit) {
  if (!fit) return '';
  if (fit.none) return 'Bộ săn này xét năng lực công ty nhưng chưa có hợp đồng tương tự nào được khai, nên chưa chấm được mức hợp. Khai ở trang Năng lực công ty › Hợp đồng tương tự.';
  const skipped = fit.skipped ? ` Không báo ${skipText(fit)}; xem đủ ở trang Tìm theo từ gợi ý.` : '';
  return `${fit.mode === 'vua' ? 'Chỉ báo gói vừa sức hoặc sát ngưỡng' : 'Mỗi gói chưa mở có một dòng mức hợp'}, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ.${skipped}`;
}
/**
 * Tin của một lượt săn theo từ.
 * @param {{hunt:object, news:object[], first:boolean, packs:object[], partial?:boolean, now?:number, labels:object, order:string[], fit?:object|null}} what `news`: xem compareHunt ở lib/hunt-news.js
 */
export function huntMessages({ hunt, news = [], first = false, packs = [], partial = false, now = Date.now(), labels, order, fit = null }) {
  const c = hunt.criteria || {}, scope = placedText(`“${c.keyword || ''}”`, c.province), times = (hunt.times || []).join(', '), fitText = fitNote(fit);
  const foot = [fitText ? `<i>${esc(fitText)}</i>` : '', partial ? '⚠️ Lượt này e-GP trả thiếu vài bước, có thể còn sót.' : ''].filter(Boolean);
  if (first) {
    const groups = sideGroups(packs, 6);
    return listMessages({ title: `✅ <b>Đã bật tự tìm: ${esc(hunt.name)}</b>`, now, groups, foot,
      lines: [`${esc(scope)}${times ? `, chạy lúc ${esc(times)} mỗi ngày` : ''}.`, packs.length ? `Hiện có ${countText(packs)}. Từ lượt sau chỉ nhắn khi ${tellsWhat(hunt.criteria?.side)}.` : 'Hiện chưa có gói nào. Có gói mới là nhắn.'] });
  }
  const shown = news.slice(0, NEWS_MAX), notes = new Map(news.filter((one) => one.type === 'due' && one.before?.closeDate).map((one) => [one.pack.id, DUE_NOTE(one.before.closeDate, one.pack)]));
  const groups = order.map((type) => ({ label: labels[type], packs: shown.filter((one) => one.type === type).map((one) => one.pack), total: news.filter((one) => one.type === type).length, notes }));
  return listMessages({ title: `🔔 <b>${esc(hunt.name)}</b>: ${vn(news.length)} tin mới`, lines: [`<i>${esc(scope)} · ${clockText(now)}</i>`], groups, now, foot });
}
/** Không có gì mới, mà người dùng muốn được báo cả khi như vậy. */
export const quietMessage = ({ hunt, packs = [], partial = false, now = Date.now(), what = 'gói' }) => `✔️ <b>${esc(hunt.name)}</b>\n<i>${clockText(now)}</i>\nĐã tìm xong, không có ${esc(what)} mới. Đang theo ${vn(packs.length)} ${esc(what)}.${partial ? '\n⚠️ Lượt này e-GP trả thiếu vài bước, có thể còn sót.' : ''}`;
/** Bộ săn kế hoạch: danh sách kế hoạch mới. */
export function planMessages({ hunt, news = [], first = false, plans = [], note = '', now = Date.now() }) {
  const list = first ? plans.slice(0, 8) : news.slice(0, NEWS_MAX), total = first ? plans.length : news.length;
  const title = first ? `✅ <b>Đã bật tự tìm: ${esc(hunt.name)}</b>\n${plans.length ? `Hiện có ${vn(plans.length)} kế hoạch. Từ lượt sau chỉ nhắn khi có kế hoạch mới.` : 'Hiện chưa có kế hoạch nào. Có kế hoạch mới là nhắn.'}` : `📋 <b>${esc(hunt.name)}</b>: ${vn(news.length)} kế hoạch mới\n<i>${clockText(now)}</i>`;
  return numbered(joinBlocks([title, ...list.map((plan, i) => planCard(plan, { index: i + 1 })), total > list.length ? `<i>Còn ${vn(total - list.length)} kế hoạch, xem ở trang Kế hoạch.</i>` : '', note ? `<i>${esc(note)}</i>` : '']));
}
/** Các gói đang theo dõi vừa có tin: mỗi gói một thẻ, dòng đậm là điều vừa đổi. `rows`: [{entry, texts}] */
export function followMessages(rows, now = Date.now(), { title: given = '' } = {}) {
  const title = given || (rows.length > 1 ? `🔔 <b>${vn(rows.length)} gói đang theo dõi có tin mới</b>` : '🔔 <b>Gói đang theo dõi có tin mới</b>');
  return numbered(joinBlocks([title, ...rows.map(({ entry, texts }, i) => followCard(entry, { now, index: rows.length > 1 ? i + 1 : 0, note: texts.join('. ') }))]));
}
