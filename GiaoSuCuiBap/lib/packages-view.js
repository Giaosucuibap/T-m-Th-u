/* ============================================================================
 *  TÌM THẲNG GÓI THẦU — phần dựng HTML (4.28.0)
 *
 *  Nhận danh sách gói từ lib/packages.js, trả chuỗi HTML an toàn. Không đụng trình duyệt nên kiểm thử được từng thẻ.
 *  Trên cùng là hai khung CHƯA MỞ THẦU và ĐÃ MỞ THẦU, vừa đếm vừa lọc; bên dưới mỗi gói một thẻ.
 * ========================================================================== */
import { PACK_LABEL, SIDE_LABEL, similarAsk, titlesOf } from './packages.js';
import { STAGE_TONE, fitText, day } from './discover-view.js';
import { markHtml } from './text-match.js';
import { formatMoney } from './core.js';
import { moneyShort } from './nl-query.js';
import { deadlineInfo, safeSource } from './workspace.js';
import { buildKhlcntDetailUrl } from './khlcnt.js';
import { icon } from './icons.js';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
const HOUR = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
const hourOf = (value) => { const at = Date.parse(value || ''); return Number.isFinite(at) ? HOUR.format(at) : ''; };
const money = (value) => (Number(value) > 0 ? `<span title="${esc(formatMoney(value))}">${esc(moneyShort(value))}</span>` : '');
export const percent = (value) => `${String(Math.round(Number(value) * 10) / 10).replace('.', ',')}%`;

/* ------------------------------------------------------------------ hai khung lớn --- */
const SIDES = [['chua', ['SOON', 'OPEN'], 'open'], ['da', ['WAIT', 'DONE', 'VOID'], 'done']];
const SIDE_NOTE = { chua: 'còn kịp dự', da: 'xem ai trúng, giá bao nhiêu' };
/** Hai khung CHƯA MỞ, ĐÃ MỞ: bấm cả khung là lọc nhóm, bấm một ô nhỏ là lọc đúng tình trạng đó. Bấm lại thì thôi lọc. */
export function sidePanels(counts, view = {}) {
  const stages = counts?.stages || {};
  return SIDES.map(([side, list, tone]) => {
    const total = counts?.[side] || 0, chosen = view.side === side, whole = chosen && !view.stage;
    const chips = list.filter((stage) => stage !== 'VOID' || stages.VOID || view.stage === 'VOID').map((stage) => `<button type="button" class="pk-chip" data-side="${side}" data-stage="${stage}" data-tone="${STAGE_TONE[stage]}" aria-pressed="${chosen && view.stage === stage}"${stages[stage] || view.stage === stage ? '' : ' disabled'}><b>${vn(stages[stage])}</b> ${esc(PACK_LABEL[stage])}</button>`).join('');
    return `<section class="pk-side" data-tone="${tone}" data-on="${chosen}"><button type="button" class="pk-side-head" data-side="${side}" data-stage="" aria-pressed="${whole}"${total || whole ? '' : ' disabled'}><b>${vn(total)}</b><span>${esc(SIDE_LABEL[side])}<small>${SIDE_NOTE[side]}</small></span></button><div class="pk-chips">${chips}</div></section>`;
  }).join('');
}

/* ------------------------------------------------------------------ thẻ gói --- */
/** Dòng tình trạng: việc cần biết nhất của gói lúc này. Trả {glyph, html}. */
export function stateLine(pack) {
  if (pack.stage === 'OPEN') return { glyph: 'clock', html: pack.closeDate ? `Nộp trước <b>${esc(hourOf(pack.closeDate))} ngày ${esc(day(pack.closeDate))}</b>${pack.publicDate ? `, đăng ${esc(day(pack.publicDate))}` : ''}` : 'e-GP chưa ghi hạn nộp' };
  if (pack.stage === 'WAIT') return { glyph: 'clock', html: `${pack.opened ? 'Đã mở thầu' : 'Đã đóng thầu'}${pack.closeDate ? ` <b>${esc(day(pack.closeDate))}</b>` : ''}, chưa có kết quả` };
  if (pack.stage === 'DONE') return { glyph: 'trophy', html: pack.winner ? `<b>${esc(pack.winner)}</b> trúng thầu${pack.awardDate ? ` ngày ${esc(day(pack.awardDate))}` : ''}${pack.bidders > 1 ? `, ${vn(pack.bidders)} nhà thầu dự` : ''}` : 'Đã có kết quả, e-GP chưa ghi tên đơn vị trúng' };
  if (pack.stage === 'VOID') return { glyph: 'info', html: 'Huỷ thầu hoặc không chọn được nhà thầu' };
  const when = pack.decisionDate ? `Kế hoạch duyệt <b>${esc(day(pack.decisionDate))}</b>` : 'Có trong kế hoạch';
  if (pack.stage === 'SOON') return { glyph: 'calendar', html: `${when}, ${pack.sure ? 'chưa mời thầu' : 'e-GP ghi kế hoạch còn gói chưa mời, chưa nói rõ gói nào'}` };
  return { glyph: 'calendar', html: `${when}, chưa thấy thông báo mời thầu` };
}
function priceBox(pack) {
  if (pack.stage === 'DONE' && Number(pack.winningPrice) > 0) return `<div class="dc-money"><small>Giá trúng thầu</small><b>${money(pack.winningPrice)}</b>${pack.cut !== null ? `<small>giảm ${percent(pack.cut)}${Number(pack.price) > 0 ? ` so với ${money(pack.price)}` : ''}</small>` : Number(pack.price) > 0 ? `<small>giá gói ${money(pack.price)}</small>` : ''}</div>`;
  return Number(pack.price) > 0 ? `<div class="dc-money"><small>${pack.priceHow === 'max' ? 'Gói lớn nhất trong kế hoạch' : 'Giá gói thầu'}</small><b>${money(pack.price)}</b></div>` : '<div class="dc-money pk-unknown"><small>Chưa rõ giá gói này</small></div>';
}
/** Vì sao gói này có mặt: kèm chữ còn thiếu, dấu khác, nơi chốn đúng. */
export function whyText(relevance = {}, locals = []) {
  const near = relevance.tier === 1 && relevance.missing?.length ? `Gần đúng, thiếu chữ ${relevance.missing.slice(0, 3).map((word) => `“${esc(word)}”`).join(', ')}` : fitText(relevance);
  return `${near}${relevance.local && locals.length ? `, đúng ${esc(locals[0])}` : ''}`;
}
/**
 * Thẻ của một gói. `ctx`: {words cụm để tô đậm, kept gói đã vào kho chưa, now, fresh: Set gói mới so với lần tìm trước, followed: Set gói đang theo dõi, criteria, needs: khung Chương III đòi gì,
 * report: nút tải báo cáo đánh giá của gói đã có kết quả, trả {button, note} hoặc null (4.32.0), fit: mức hợp với năng lực công ty {state, tone, mark, text} hoặc null (4.34.0)}
 */
/** Một nút trong hàng việc của thẻ. Dùng chung với lib/reports-panel.js, nơi thay riêng nút của mình khi trạng thái đổi. */
export const actButton = (name, glyph, text, more = '') => `<button type="button" class="pk-act" data-act="${name}"${more}>${icon(glyph, 16)}<span>${text}</span></button>`;
export function packageCard(pack, ctx = {}) {
  const tone = STAGE_TONE[pack.stage], due = pack.stage === 'OPEN' && pack.closeDate ? deadlineInfo({ notifyNo: '1', closeDate: pack.closeDate }, ctx.now) : null, { title, second, label } = titlesOf(pack), state = stateLine(pack), words = [...(ctx.words || []), ...(pack.relevance.accents ? pack.relevance.accents.split(', ') : [])];
  const url = pack.url ? safeSource(pack.url) : pack.planSource ? safeSource(buildKhlcntDetailUrl({ id: pack.planSource, planNo: pack.planNo })) : '', brief = pack.key && pack.stage === 'OPEN' && (ctx.kept || pack.fromStore), on = Boolean(ctx.followed?.has(pack.id)), around = pack.relevance.tier === 2 ? words : ctx.criteria?.locals || [];
  const tags = [ctx.fresh?.has(pack.id) ? '<span class="pill pk-new">Mới</span>' : '', pack.unknownPlace ? '<span class="pill pk-doubt" title="Bản ghi kết quả của e-GP không ghi địa bàn, máy chưa gặp chủ đầu tư này ở tỉnh nào">Chưa rõ tỉnh</span>' : '', pack.fromStore ? '<span class="pill store">Từ kho trên máy</span>' : ''].join('');
  const act = actButton, report = ctx.report ? ctx.report(pack) : null, needs = ctx.needs ? ctx.needs(pack) : '';
  // 4.34.0: mức hợp ước lượng theo hợp đồng đã khai (lib/own-fit.js). Gói đã đọc Chương III thì khung bên dưới đã có kết luận của hồ sơ, không lặp thêm ước lượng.
  const fit = ctx.fit && !needs.includes('data-state="read"') ? ctx.fit(pack) : null;
  return `<article class="pk-card" data-tone="${tone}" data-pack="${esc(pack.id)}"><div class="dc-top"><span class="dc-badge">${esc(PACK_LABEL[pack.stage])}</span>${due ? `<span class="ws-due ${esc(due.level)}">${icon('clock', 14)}${esc(due.label)}</span>` : ''}${tags}<span class="dc-fit" data-tier="${pack.relevance.tier}">${whyText(pack.relevance, ctx.criteria?.locals)}</span></div>`
    + `<div class="dc-head"><div class="grow"><h3>${markHtml(title, words)}</h3>${second ? `<p class="pk-second">${label}${markHtml(second, words)}</p>` : ''}</div>${priceBox(pack)}</div>`
    + `<p class="pk-state">${icon(state.glyph, 17)}<span>${state.html}</span></p>`
    + `<div class="dc-meta">${pack.investor ? `<span>${icon('building', 15)}<span>${markHtml(pack.investor, around)}</span></span>` : ''}${pack.location ? `<span>${icon('pin', 15)}<span>${markHtml(pack.location, around)}${pack.guessPlace ? ' (theo tên chủ đầu tư)' : ''}</span></span>` : pack.guessPlace ? `<span>${icon('pin', 15)}<span>Đúng tỉnh, theo tên chủ đầu tư</span></span>` : ''}<span class="pk-codes">${pack.notifyNo ? `<span class="code">${esc(pack.notifyNo)}</span>` : ''}${pack.planNo ? `<span class="code">${esc(pack.planNo)}</span>` : ''}</span></div>`
    + (fit ? `<p class="pk-fit" data-tone="${esc(fit.tone)}" data-fit="${esc(fit.state)}"><span class="pk-fit-mark" aria-hidden="true">${esc(fit.mark)}</span><span><span class="pk-fit-tag">Ước lượng</span> ${esc(fit.text)}</span></p>` : '')
    + needs
    + `<div class="pk-foot"><span class="pk-acts">`
    + act('follow', 'bell', on ? 'Đang theo dõi' : 'Theo dõi', ` aria-pressed="${on}"`) + (similarAsk(pack, ctx.criteria || {}) ? act('similar', 'compare', 'Gói tương tự') + (['SOON', 'OPEN', 'WAIT'].includes(pack.stage) && pack.work ? act('able', 'chart', 'Ai đủ sức') : '') : '') + (pack.stage === 'DONE' && pack.work && pack.winnerCodes.length ? act('firm', 'chart', 'Năng lực đơn vị trúng') : '') + (report?.button || '') + (pack.siblings > 0 && pack.project ? act('project', 'flow', 'Cả dự án') : '') + act('share', 'external', 'Gửi')
    + `</span><span class="pk-open">${brief ? `<a class="btn light sm" href="brief.html?key=${encodeURIComponent(pack.key)}">Hồ sơ</a>` : ''}${url ? `<a class="btn light sm" href="${esc(url)}" target="_blank" rel="noopener">${pack.url ? 'Mở e-GP' : 'Mở kế hoạch'}</a>` : ''}</span></div>${report?.note || ''}</article>`;
}

/* ------------------------------------------------------------------ tiêu đề nhóm, mặt bằng giá, bộ lọc --- */
/** Đầu mỗi nhóm: tên nhóm, số gói, nút xem hết. Đang lọc một nhóm (`stage` khác undefined) thì nút là đường quay ra cả hai nhóm. */
export function groupHead(side, total, shown, stage) {
  const alone = stage !== undefined, name = alone && stage ? PACK_LABEL[stage] : side ? SIDE_LABEL[side] : PACK_LABEL.KNOWN;
  const button = alone ? '<button type="button" class="btn light sm" data-side="" data-stage="">Xem cả hai nhóm</button>' : total > shown ? `<button type="button" class="btn light sm" data-side="${side}" data-stage="${side ? '' : 'KNOWN'}">Xem cả ${vn(total)} gói</button>` : '';
  return `<div class="pk-group" data-tone="${alone && stage ? STAGE_TONE[stage] : side === 'chua' ? 'open' : side === 'da' ? 'done' : 'none'}"><h3>${esc(name)} <span>${vn(total)} gói</span></h3>${button}</div>`;
}
/** Mặt bằng giảm giá của các gói đã có kết quả đang hiện: một câu và một thanh. Ít hơn ba gói có giá thì thôi. */
export function insightHtml(insight, label = '') {
  if (!insight || insight.priced < 3) return '';
  const top = Math.max(5, Math.ceil(insight.most || 0)), at = (value) => Math.round((value / top) * 1000) / 10, winners = insight.winners.map((row) => `<button type="button" class="pk-winner" data-winner="${esc(row.name)}">${esc(row.name)} <b>${vn(row.count)} gói</b></button>`).join('');
  return `<section class="pk-insight" aria-label="Mặt bằng giá trúng thầu"><div class="pk-insight-text"><h3>${icon('chart', 18)}Mặt bằng giá trúng thầu${label ? ` <span>${esc(label)}</span>` : ''}</h3>`
    + (insight.median === null ? `<p>Mới có ${vn(insight.priced)} gói đủ giá để so, giảm nhiều nhất ${percent(insight.most)}. Từ năm gói trở lên phần mềm mới tính mức thường gặp.</p>`
      : `<p>Giá trúng thường thấp hơn giá gói khoảng <b>${percent(insight.median)}</b>. Một nửa số gói giảm từ ${percent(insight.low)} đến ${percent(insight.high)}, gói giảm nhiều nhất ${percent(insight.most)}. Tính trên ${vn(insight.priced)} gói đã có kết quả.</p>`) + '</div>'
    + (insight.median === null ? '' : `<div class="pk-bar" role="img" aria-label="Thanh từ 0 đến ${top}%: khoảng thường gặp ${percent(insight.low)} đến ${percent(insight.high)}, ở giữa ${percent(insight.median)}"><i style="left:${at(insight.low)}%;width:${Math.max(1.5, at(insight.high) - at(insight.low))}%"></i><u style="left:${at(insight.median)}%"></u><span>0%</span><span>${top}%</span></div>`)
    + `<div class="pk-winners">${winners ? `<span>Trúng nhiều nhất:</span>${winners}` : ''}<button type="button" class="btn light sm" data-firms>Xem năng lực các nhà thầu</button></div></section>`;
}
/** Ô chọn lọc theo chủ đầu tư, xã, năm. `rows` rỗng thì ô ẩn. */
export const optionsOf = (rows, all, current = '') => `<option value="">${esc(all)}</option>${rows.map((row) => `<option value="${esc(row.value)}"${String(row.value) === String(current) ? ' selected' : ''}>${esc(row.value)} (${vn(row.count)})</option>`).join('')}`;
/** Các điều đang lọc, mỗi điều một nút bỏ. `chips`: [{key, label}]. */
export const activeChips = (chips) => (chips.length ? `<span>Đang lọc:</span>${chips.map((chip) => `<button type="button" class="chip" data-drop="${esc(chip.key)}" title="Bỏ điều kiện này">${esc(chip.label)} <span aria-hidden="true">×</span></button>`).join('')}${chips.length > 1 ? '<button type="button" class="pk-clear" data-drop="*">Bỏ hết</button>' : ''}` : '');
