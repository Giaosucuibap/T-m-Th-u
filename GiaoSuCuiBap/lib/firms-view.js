/* ============================================================================
 *  NĂNG LỰC NHÀ THẦU — phần dựng HTML (4.30.0)
 *
 *  Nhận kết quả của assessFirms (lib/firms.js), trả chuỗi HTML an toàn. Không đụng trình duyệt nên kiểm thử được từng thẻ.
 *  Thứ tự trên màn hình đi theo câu người làm thầu hỏi: chấm cho gói nào → đã đọc đủ hồ sơ chưa → mình đứng đâu → ai đủ, ai chưa đủ → từng nhà thầu, kèm gói dẫn chứng.
 *
 *  Mọi con số đều phải chỉ ra được nó lấy từ gói nào: mỗi thẻ có danh sách gói dẫn chứng, bấm là mở đúng trang kết quả trên e-GP.
 * ========================================================================== */
import { firmName, fitText, monthYear, ownLines, awardUrl, tradeHits, isYoung, compareRows, fitCounts, needsRead, FIT_LABEL, GRADES, PARTS, CAPS, FIRMS_PER_RUN, BUSY_MONTHS } from './firms.js';
import { titlesOf, PACK_LABEL } from './packages.js';
import { percent } from './packages-view.js';
import { day } from './discover-view.js';
import { formatMoney } from './core.js';
import { moneyShort } from './nl-query.js';
import { safeSource } from './workspace.js';
import { icon } from './icons.js';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
const money = (value) => (Number(value) > 0 ? `<span title="${esc(formatMoney(value))}">${esc(moneyShort(value))}</span>` : '');
const point = (value) => String(value).replace('.', ',');
/** Màu theo xếp loại và theo câu "đủ hợp đồng tương tự chưa", dùng lại các gam của trang tìm. */
export const GRADE_TONE = Object.freeze({ manh: 'open', kha: 'soon', vua: 'wait', it: 'none' });
export const FIT_TONE = Object.freeze({ du: 'open', xem: 'wait', thieu: 'void', ro: 'none' });
const FIT_ICON = { du: 'check', xem: 'clock', thieu: 'close', ro: 'info' };
/** Mỗi thẻ hiện sẵn chừng này gói dẫn chứng; còn lại nằm trong tệp Excel. */
export const PROOFS_SHOWN = 12;
export const COMPARE_MAX = 4;

/* ------------------------------------------------------------------ chấm cho gói nào --- */
/** Các lựa chọn của ô "Chấm cho gói": tự ghi giá, rồi từng gói chưa mở thầu có ghi giá trong kết quả. */
export function targetOptions(targets, current = '') {
  const one = (pack) => { const { title } = titlesOf(pack); return `<option value="${esc(pack.id)}"${pack.id === current ? ' selected' : ''}>${esc(title.length > 90 ? `${title.slice(0, 89)}…` : title)} (${Number(pack.price) > 0 ? esc(moneyShort(pack.price)) : 'chưa rõ giá'}, ${esc(pack.stage === 'OPEN' && pack.closeDate ? `nộp trước ${day(pack.closeDate).slice(0, 5)}` : PACK_LABEL[pack.stage].toLocaleLowerCase('vi-VN'))})</option>`; };
  return `<option value="">Không theo gói nào, tự ghi giá</option>${targets.length ? `<optgroup label="Gói chưa mở thầu vừa tìm thấy">${targets.map(one).join('')}</optgroup>` : ''}`;
}
/** Câu nói rõ đang đòi hỏi gì ở một nhà thầu. */
export function needHtml(all, { pack = null, typed = false } = {}) {
  const trades = all.trades.map((phrase) => `“${esc(phrase)}”`).join(' hoặc ');
  if (!all.need) return 'Ghi giá gói đang nhắm để phần mềm biết nhà thầu nào đủ giá trị hợp đồng tương tự. Chưa ghi thì tiêu chí quy mô không chấm.';
  const from = Number(pack?.price) > 0 ? `Gói này giá ${money(all.target)}.` : typed ? '' : `Đang lấy cỡ gói hay gặp trong lượt tìm này, ${money(all.target)}; gõ đúng giá gói bạn nhắm thì chấm sát hơn.`;
  return `${pack && !(Number(pack.price) > 0) ? 'Gói này chưa rõ giá. ' : ''}${from} Nhà thầu cần một hợp đồng ${trades} <b>từ ${money(all.need)}</b>, tính các gói trúng từ ${esc(day(new Date(all.since + 36e5 * 8).toISOString()))}. Tỷ lệ ${all.ratio}% là mức hay gặp, số đúng nằm trong E-HSMT của từng gói. Loại kết cấu, cấp công trình thì e-GP không ghi, phải đối chiếu trong hồ sơ.`.trim();
}

/* ------------------------------------------------------------------ đã đọc hồ sơ tới đâu --- */
/**
 * @param {object} all kết quả assessFirms
 * @param {{busy?:object, report?:object, searching?:boolean}} state busy: lượt đọc đang chạy {step, steps, firms, message}
 */
export function readHtml(all, { busy = null, report = null, searching = false } = {}) {
  const left = all.toRead.length, now = Math.min(left, FIRMS_PER_RUN), used = new Set(all.firms.flatMap((firm) => firm.same.map((row) => row.no))).size;
  if (busy) { const share = Math.max(4, Math.round(((Math.max(1, busy.step) - 1) / Math.max(1, busy.steps)) * 100)); return `<div class="fm-read" data-state="busy"><span class="dc-spin" aria-hidden="true"></span><div class="grow"><p><b>Đang đọc hồ sơ trúng thầu của ${vn(busy.firms)} nhà thầu</b>, bước ${vn(busy.step)} trong ${vn(busy.steps)}. Bạn cứ xem tiếp, đọc xong điểm tự cập nhật.</p><div class="fm-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${share}"><i style="width:${share}%"></i></div></div><button type="button" class="btn light sm" data-read-stop>Dừng</button></div>`; }
  if (searching) return '<div class="fm-read"><p class="grow">Đang tìm, danh sách nhà thầu còn thay đổi.</p></div>';
  if (!all.firms.length) return '';
  const missed = report?.left?.filter((code) => all.toRead.includes(code)).length || 0;
  if (!left) return `<div class="fm-read" data-state="done">${icon('check', 20)}<p class="grow"><b>Đã đọc hồ sơ trúng thầu của cả ${vn(all.firms.length)} nhà thầu</b>, tính trên mọi gói xây lắp họ đã trúng trong năm năm.</p><button type="button" class="btn light sm" data-read-again>Đọc lại</button></div>`;
  const head = missed ? `Lượt đọc vừa rồi còn ${vn(missed)} nhà thầu chưa xong.` : all.read ? `Đã đọc hồ sơ ${vn(all.read)} nhà thầu, ${vn(left)} nhà thầu còn tạm tính.` : `Điểm bên dưới mới tạm tính trên ${vn(used)} gói vừa tìm thấy.`;
  return `<div class="fm-read" data-state="ask">${icon('info', 20)}<p class="grow"><b>${head}</b> Bấm đọc để lấy mọi gói xây lắp họ đã trúng trong năm năm, kể cả gói liên danh và gói ngoài lượt tìm này.</p><button type="button" class="btn" data-read>Đọc đủ hồ sơ ${vn(now)} nhà thầu</button></div>`;
}

/* ------------------------------------------------------------------ công ty mình --- */
export function ownHtml(all, { hasTax = false, message = '' } = {}) {
  if (!hasTax) return `<form class="fm-own" data-own-form><div class="grow"><b>Công ty mình đứng đâu trong bảng này?</b><p>Ghi mã số thuế một lần, phần mềm xếp công ty mình vào cùng bảng để so. Số này lưu trên máy bạn, chỉ dùng để hỏi e-GP các gói công ty mình đã trúng.</p>${message ? `<p class="fm-warn" role="alert">${esc(message)}</p>` : ''}</div><div class="fm-own-ask"><label for="fm-tax">Mã số thuế công ty mình</label><div><input id="fm-tax" inputmode="numeric" maxlength="14" autocomplete="off" placeholder="10 chữ số"><button type="submit" class="btn sm">Lưu</button></div></div></form>`;
  const own = all.own; if (!own) return '';
  const top = all.firms.find((firm) => !firm.own), [head, ...lines] = ownLines(all);
  return `<div class="fm-own"><div class="grow"><b>${icon('building', 18)}${esc(head)}</b>${lines.length ? `<ul>${lines.map((line) => `<li>${esc(line)}</li>`).join('')}</ul>` : ''}</div>${own.count && top ? `<button type="button" class="btn light sm" data-versus="${esc(top.code)}">So với ${top.rank < own.rank ? 'người đứng đầu' : 'người đứng sau mình'}</button>` : ''}</div>`;
}

/* ------------------------------------------------------------------ ô lọc --- */
/** Các ô "đủ, cần xem, chưa đủ", vừa đếm vừa lọc. Chưa ghi cỡ gói thì chưa biết ai đủ: không hiện. */
export function fitTiles(all, active = '') {
  if (!all.need) return '';
  const others = all.firms.filter((firm) => !firm.own), counts = fitCounts(all.firms), tile = (id, label, count, tone) => `<button type="button" class="dc-stage" data-fit-state="${id}" data-tone="${tone}" aria-pressed="${active === id}"${count || active === id || !id ? '' : ' disabled'}><b>${vn(count)}</b><span>${esc(label)}</span></button>`;
  return tile('', all.own ? 'Tất cả nhà thầu khác' : 'Tất cả nhà thầu', others.length, 'all') + Object.keys(FIT_LABEL).filter((state) => state !== 'ro' || counts.ro || active === 'ro').map((state) => tile(state, FIT_LABEL[state], counts[state], FIT_TONE[state])).join('');
}
/** Lọc theo từng hạng mục, và chỉ xem người ngang cỡ công ty mình. */
export function tradeChips(all, view = {}) {
  const others = all.firms.filter((firm) => !firm.own), like = others.filter((firm) => firm.like).length, chip = (attr, label, on) => `<button type="button" class="chip" ${attr} aria-pressed="${on}">${label}</button>`;
  const trades = all.trades.length > 1 ? `<span>Từng làm:</span>${all.trades.map((phrase) => chip(`data-trade="${esc(phrase)}"`, `${esc(phrase)} <b>${vn(others.filter((firm) => firm.trades.some((one) => one.phrase === phrase && one.count)).length)}</b>`, view.trade === phrase)).join('')}` : '';
  return `${trades}${like || view.like ? chip('data-like', `Ngang cỡ công ty mình <b>${vn(like)}</b>`, Boolean(view.like)) : ''}`;
}

/* ------------------------------------------------------------------ thẻ nhà thầu --- */
const ring = (firm) => `<div class="fm-score" style="--diem:${firm.score}" role="img" aria-label="Điểm năng lực ${firm.score} trên 100, ${esc(firm.grade.label)}"><b>${firm.score}</b><small>điểm</small></div>`;
function readPill(firm) {
  if (!firm.read) return '<span class="pill fm-rough" title="Mới dựa trên các gói vừa tìm thấy, chưa đọc hồ sơ theo mã số thuế">Tạm tính</span>';
  if (firm.read.short) return '<span class="pill fm-rough">Đọc chưa hết</span>';
  return `<span class="pill${firm.read.stale ? ' fm-rough' : ' ok'}">${firm.read.stale ? 'Hồ sơ đọc từ' : 'Đã đọc hồ sơ'} ${esc(day(firm.read.at))}</span>`;
}
const fact = (label, value, note = '') => `<div><dt>${label}</dt><dd>${value}</dd>${note ? `<dd class="fm-note">${note}</dd>` : ''}</div>`;
function factsHtml(firm) {
  const role = !firm.count ? '' : !firm.joint ? 'đều tự làm' : !firm.solo ? 'đều là liên danh' : `${firm.solo} tự làm, ${firm.joint} liên danh`;
  const cut = firm.cut, many = cut && cut.n >= 3;
  return `<dl class="fm-facts">${fact('Cùng hạng mục', `${vn(firm.count)} gói`, role)}`
    + fact('Tự làm lớn nhất', Number(firm.bestSolo?.value) > 0 ? money(firm.bestSolo.value) : 'Chưa có', Number(firm.bestSolo?.value) > 0 ? esc(monthYear(firm.bestSolo.at)) : Number(firm.bestJoint?.value) > 0 ? `liên danh lớn nhất ${money(firm.bestJoint.value)}` : '')
    + fact('Gói gần nhất', firm.last ? esc(monthYear(firm.last)) : 'Chưa có', firm.read && firm.busy.count ? `<span title="Mọi gói xây lắp đã trúng, kể cả hạng mục khác">${vn(firm.busy.count)} gói trong ${BUSY_MONTHS} tháng</span>` : '')
    + fact(many ? 'Thường giảm giá' : 'Giảm giá', cut ? percent(cut.median) : 'Chưa rõ', !cut ? '' : many ? `từ ${percent(cut.low)} đến ${percent(cut.high)}` : `mới có ${cut.n} gói đủ giá`) + '</dl>';
}
/** Mỗi hạng mục một thanh, dài theo người làm nhiều nhất nhóm. */
function tradesHtml(firm, tops = {}) {
  if (firm.trades.length < 2 || !firm.count) return '';
  return `<ul class="fm-trades" aria-label="Số gói theo từng hạng mục">${firm.trades.map(({ phrase, count }) => `<li data-none="${!count}"><span>${esc(phrase)}</span><i><u style="width:${count ? Math.max(6, Math.round((count / Math.max(1, tops[phrase] || count)) * 100)) : 0}%"></u></i><b>${vn(count)}</b></li>`).join('')}</ul>`;
}
const notesHtml = (firm) => (firm.remarks.good.length || firm.remarks.weak.length ? `<ul class="fm-notes">${firm.remarks.good.map((text) => `<li data-kind="good">${icon('check', 16)}<span>${esc(text)}</span></li>`).join('')}${firm.remarks.weak.map((text) => `<li data-kind="weak">${icon('info', 16)}<span>${esc(text)}</span></li>`).join('')}</ul>` : '');
/** Năm tiêu chí, mỗi tiêu chí một thanh và một câu nói rõ con số lấy từ đâu. */
export function partsHtml(firm) {
  return `<ol class="fm-parts">${firm.parts.map((part) => `<li${part.points === null ? ' data-none="true"' : ''}><div><b>${esc(part.label)}</b><span>${part.points === null ? 'không tính' : `${point(part.points)} / ${part.max}`}</span></div><i><u style="width:${part.points === null ? 0 : Math.round((part.points / part.max) * 100)}%"></u></i><small>${esc(part.note)}</small></li>`).join('')}</ol>${firm.raw > firm.score ? `<p>Cộng năm mục được ${firm.raw} điểm, nhưng ${firm.fit.state === 'thieu' ? 'chưa thấy hợp đồng tương tự đủ lớn' : 'chưa chắc đủ hợp đồng tương tự'} nên giữ ở ${firm.score}. E-HSMT xét mục này đạt hoặc không đạt, nhiều gói nhỏ không bù được.</p>` : ''}`;
}
function proofRow(row, firm, all, now) {
  const { title, second } = titlesOf(row), url = safeSource(awardUrl(row)), names = row.joint ? row.codes.filter((code) => code !== firm.code).map((code) => firm.partners.find((one) => one.code === code)?.name).filter(Boolean) : [];
  const tags = [row.joint ? `<span class="pill fm-joint">Liên danh${row.codes.length > 1 ? ` ${row.codes.length} bên` : ''}</span>` : '', isYoung(row, now) ? '<span class="pill fm-rough" title="Trúng chưa đầy một năm, có thể chưa nghiệm thu xong">Mới trúng</span>' : ''].join('');
  const facts = [all.trades.length > 1 ? tradeHits(row, all.trades).map(esc).join(', ') : '', esc(row.investor || ''), row.bidders > 1 ? `${vn(row.bidders)} nhà thầu dự` : row.bidders === 1 ? 'chỉ một nhà thầu dự' : '', names.length ? `cùng ${names.map(esc).join(', ')}` : ''].filter(Boolean);
  return `<li><div class="grow">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(title)}</a>` : `<b>${esc(title)}</b>`}${second ? `<small>${esc(second)}</small>` : ''}<small>${tags}${facts.join(' · ')}</small></div><div class="fm-value"><b>${money(row.value) || 'chưa rõ giá'}</b><small>${esc(monthYear(row.at))}${row.cut !== null && Number.isFinite(row.cut) ? `, giảm ${percent(row.cut)}` : ''}</small></div></li>`;
}
/** Gói dẫn chứng, rồi các mối quen: chủ đầu tư, đơn vị liên danh, số biên bản mở thầu đã thấy tên. */
export function proofsHtml(firm, all, now = Date.now()) {
  const more = firm.same.length - PROOFS_SHOWN, names = (list, max = 4) => list.slice(0, max).map((one) => `${esc(one.name)}${one.count > 1 ? ` (${vn(one.count)})` : ''}`).join(', ') + (list.length > max ? ` và ${vn(list.length - max)} nơi khác` : '');
  const lines = [firm.owners.length ? `<p><b>Chủ đầu tư đã giao việc:</b> ${names(firm.owners)}.</p>` : '', firm.partners.length ? `<p><b>Từng liên danh với:</b> ${names(firm.partners)}.</p>` : '',
    firm.seen ? `<p><b>Theo các biên bản mở thầu máy này đã đọc:</b> dự ${vn(firm.seen.joined)} gói, trúng ${vn(firm.seen.won)}, trượt ${vn(firm.seen.lost)}${firm.seen.met ? `; cùng dự với công ty mình ${vn(firm.seen.met)} gói${firm.seen.cheaper ? `, chào thấp hơn mình ${vn(firm.seen.cheaper)} lần` : ''}` : ''}.</p>` : '',
    firm.vague ? `<p class="muted">Còn ${vn(firm.vague)} gói chỉ ghi “Thi công xây dựng”, máy chưa biết là công trình gì nên không tính.</p>` : ''].filter(Boolean).join('');
  return `<ul class="fm-proofs">${firm.same.slice(0, PROOFS_SHOWN).map((row) => proofRow(row, firm, all, now)).join('')}</ul>${more > 0 ? `<p class="muted">Còn ${vn(more)} gói nữa, có đủ trong tệp Excel.</p>` : ''}${lines}`;
}
/**
 * Thẻ của một nhà thầu.
 * @param {object} ctx {all, tops: hạng mục → số gói nhiều nhất nhóm, picked: Set mã đang chọn để so, watched: Set mã đang theo dõi, busy: đang đọc hồ sơ, now}
 */
export function firmCard(firm, ctx) {
  const { all, now = Date.now() } = ctx, tone = firm.own ? 'all' : GRADE_TONE[firm.grade.id], picked = Boolean(ctx.picked?.has(firm.code)), watched = Boolean(ctx.watched?.has(firm.code)), full = !picked && (ctx.picked?.size || 0) >= COMPARE_MAX;
  const act = (name, glyph, text, more = '') => `<button type="button" class="pk-act" data-firm-act="${name}"${more}>${icon(glyph, 16)}<span>${text}</span></button>`;
  const line = [`<span class="code">${esc(firm.code)}</span>`, firm.read && firm.all.count ? `${vn(firm.all.count)} gói xây lắp đã trúng trong ${all.years} năm${firm.share !== null && firm.count ? `, ${firm.share}% là hạng mục này` : ''}` : '', all.placed && firm.here.known ? `${vn(firm.here.count)} gói ở tỉnh này` : '', firm.from === 'book' ? 'lấy từ hồ sơ đã đọc trước đó' : ''].filter(Boolean).join(' · ');
  return `<article class="pk-card fm-card" data-tone="${tone}" data-firm="${esc(firm.code)}"${firm.own ? ' data-own="true"' : ''}><div class="fm-head"><div data-tone="${GRADE_TONE[firm.grade.id]}">${ring(firm)}</div><div class="grow"><div class="dc-top"><span class="dc-badge" data-tone="${GRADE_TONE[firm.grade.id]}">${esc(firm.grade.label)}</span>${firm.own ? '<span class="pill fm-mine">Công ty mình</span>' : firm.like ? '<span class="pill">Ngang cỡ mình</span>' : ''}${readPill(firm)}<span class="dc-fit">Thứ ${vn(firm.rank)} trong ${vn(all.firms.length)}</span></div><h3>${esc(firmName(firm))}</h3><p class="fm-line">${line}</p></div></div>`
    + (firm.fit ? `<p class="pk-state" data-tone="${FIT_TONE[firm.fit.state]}">${icon(FIT_ICON[firm.fit.state], 17)}<span><b>${esc(FIT_LABEL[firm.fit.state])}.</b> ${esc(fitText(firm, all.need))}</span></p>` : '')
    + factsHtml(firm) + tradesHtml(firm, ctx.tops) + notesHtml(firm)
    + `<div class="fm-folds">${firm.same.length ? `<details class="fm-fold"><summary>${vn(firm.same.length)} gói dẫn chứng</summary><div>${proofsHtml(firm, all, now)}</div></details>` : ''}<details class="fm-fold"><summary>Vì sao ${firm.score} điểm</summary><div>${partsHtml(firm)}</div></details></div>`
    + `<div class="pk-foot"><span class="pk-acts">${act('pick', 'compare', picked ? 'Đang chọn để so' : 'So sánh', ` aria-pressed="${picked}"${full ? ' disabled title="So tối đa bốn nhà thầu một lần"' : ''}`)}${firm.own ? '' : act('watch', 'bell', watched ? 'Đang theo dõi' : 'Theo dõi', ` aria-pressed="${watched}"`)}${needsRead(firm) ? act('read', 'refresh', 'Đọc hồ sơ', ctx.busy ? ' disabled' : '') : ''}</span><span class="pk-open"><a class="btn light sm" href="profile.html?mst=${encodeURIComponent(firm.code)}">Hồ sơ 360°</a></span></div></article>`;
}

/* ------------------------------------------------------------------ so sánh --- */
export function compareHtml(firms, all) {
  if (firms.length < 2) return '';
  const rows = compareRows(firms, all), head = (firm) => `<th scope="col"${firm.own ? ' data-own="true"' : ''}>${esc(firmName(firm))}<small>${firm.own ? 'Công ty mình' : `Thứ ${vn(firm.rank)}${firm.read ? '' : ', tạm tính'}`}</small></th>`;
  return `<div class="fm-vs-head"><h3>${icon('compare', 19)}So sánh ${firms.length} nhà thầu</h3><button type="button" class="btn light sm" data-vs-close>Đóng</button></div><table class="comparison fm-vs"><thead><tr><th scope="col">Chỉ tiêu</th>${firms.map(head).join('')}</tr></thead><tbody>${rows.map((row) => `<tr><th scope="row">${esc(row.label)}</th>${row.cells.map((cell, i) => `<td${row.best.includes(i) ? ' class="fm-best"' : ''}>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table><p class="muted small">Ô tô màu là bên hơn ở chỉ tiêu đó. Giá trị gói liên danh là của cả liên danh, e-GP không ghi phần việc từng bên.</p>`;
}
/** Thanh dưới màn hình khi đã chọn ít nhất một nhà thầu để so. */
export function trayHtml(firms, { open = false, own = null } = {}) {
  if (!firms.length || open) return '';
  const versus = own?.count && !firms.some((firm) => firm.own) && firms.length < COMPARE_MAX;
  return `<p>${firms.length === 1 ? `Đã chọn <b>${esc(firmName(firms[0]))}</b>. Chọn thêm nhà thầu nữa để so.` : `Đã chọn <b>${firms.length} nhà thầu</b> để so.`}</p><button type="button" class="btn light sm" data-vs-clear>Bỏ chọn</button>${versus ? `<button type="button" class="btn ${firms.length > 1 ? 'light ' : ''}sm" data-vs-own>${firms.length > 1 ? 'Thêm công ty mình' : 'So với công ty mình'}</button>` : ''}${firms.length > 1 ? '<button type="button" class="btn sm" data-vs-open>So sánh</button>' : ''}`;
}

/* ------------------------------------------------------------------ nói rõ cách chấm --- */
export function howHtml(all) {
  const say = { kn: 'Số gói cùng hạng mục đã trúng, gói liên danh tính một nửa. Từ 8 gói là đủ điểm.', qm: 'Gói tự làm lớn nhất so với mức hợp đồng tương tự phải có. Mới trúng chưa qua một năm thì tối đa 24 điểm, chỉ có gói liên danh thì tối đa 15 điểm.', gd: 'Gói gần nhất trong 12 tháng được 10 điểm, 24 tháng 7 điểm, 36 tháng 4 điểm, 60 tháng 2 điểm.', db: 'Số gói cùng hạng mục ở đúng tỉnh đang tìm. Tìm cả nước thì không chấm mục này.', ct: 'Phần gói thắng khi có từ hai nhà thầu dự. Gói chỉ có một nhà thầu dự hoặc chỉ định thầu thì không nói lên sức cạnh tranh.' };
  return `<ul>${Object.entries(PARTS).map(([id, [label, max]]) => `<li><b>${esc(label)}, ${max} điểm.</b> ${say[id]}</li>`).join('')}</ul><p>Xếp loại: ${GRADES.map((grade) => `${esc(grade.label)}${grade.from ? ` từ ${grade.from}` : ` dưới ${GRADES[GRADES.length - 2].from}`} điểm`).join(', ')}. Mục nào không có dữ liệu thì bỏ ra khỏi mẫu số, không tính là 0.</p><p>Hợp đồng tương tự là mục E-HSMT xét đạt hoặc không đạt, nên có trần: chưa thấy đủ thì không quá ${CAPS.thieu} điểm, còn phải xem thêm thì không quá ${CAPS.xem} điểm, dù trúng nhiều gói nhỏ tới đâu.</p>`
    + '<p><b>Điểm để xếp thứ tự, không phải xác suất trúng thầu</b> và không thay việc chấm hồ sơ. Sáu điều e-GP không cho biết trong danh sách kết quả:</p>'
    + '<ul><li>Loại kết cấu, cấp công trình của gói. E-HSMT xét hợp đồng tương tự theo cả hai, nên đủ về giá trị chưa chắc đã được tính.</li><li>Phần việc của từng bên trong liên danh, nên giá trị gói liên danh không cộng cho ai.</li><li>Gói đã nghiệm thu hay chưa, nghiệm thu ngày nào: “đã trúng” chưa phải “đã hoàn thành”. E-HSMT đếm năm theo ngày nghiệm thu, bảng này đếm theo ngày trúng.</li><li>Địa bàn của gói: phần mềm suy từ chủ đầu tư, không suy được thì ghi là chưa rõ.</li><li>Gói đã dự mà trượt: chỉ biết ở những gói máy này đã đọc biên bản mở thầu.</li><li>Hợp đồng làm thầu phụ, hợp đồng với tư nhân: nhà thầu vẫn đem ra chứng minh được, nên “chưa thấy đủ” không có nghĩa là họ không đủ.</li></ul>'
    + (all?.nameless ? `<p class="muted">Có ${vn(all.nameless)} gói đã có kết quả nhưng e-GP không ghi mã số thuế đơn vị trúng, không đưa vào bảng này được.</p>` : '');
}
/** Câu trả lời đặt ngay trên tiêu đề kết quả. */
export function firmsTitle(all, { searching = false } = {}) {
  const others = all.firms.filter((firm) => !firm.own), count = others.length, fit = fitCounts(all.firms), whom = `nhà thầu${all.own ? ' khác' : ''}`;
  if (searching) return count ? `Đã thấy ${vn(count)} nhà thầu, đang tìm tiếp` : 'Đang tìm nhà thầu đã trúng';
  if (!count) return 'Chưa thấy nhà thầu nào đã trúng gói cùng hạng mục';
  if (!all.need) return `${vn(count)} ${whom} đã trúng gói cùng hạng mục`;
  return fit.du ? `${vn(fit.du)} trong ${vn(count)} ${whom} đủ giá trị hợp đồng tương tự cho gói ${moneyShort(all.target)}` : `${vn(count)} ${whom}, chưa ai chắc đủ giá trị hợp đồng tương tự cho gói ${moneyShort(all.target)}`;
}
