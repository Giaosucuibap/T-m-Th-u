/* ============================================================================
 *  KHUNG "CHƯƠNG III ĐÒI GÌ" TRÊN THẺ GÓI (4.31.0) — phần dựng HTML
 *
 *  Câu hỏi khung này trả lời, theo thứ tự người dùng cần: dự một mình được không, hồ sơ đòi hợp đồng tương tự bao nhiêu, loại gì, cấp mấy, từ năm nào; công ty mình có gì đem ra; còn
 *  vướng tiền không. Câu trích nguyên văn, nhân sự, thiết bị nằm trong mục mở thêm để đối chiếu.
 *
 *  Nhận mục đã đọc (lib/runtime-needs.js) và kết quả so (lib/needs-fit.js), trả chuỗi HTML an toàn. Không đụng trình duyệt nên kiểm thử được từng trạng thái.
 * ========================================================================== */
import { judgeNeeds, similarText, STATE } from './needs-fit.js';
import { PROBLEM } from './hsmt-reader.js';
import { moneyShort } from './nl-query.js';
import { icon } from './icons.js';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
/** "21:11 ngày 26/12", giờ Việt Nam. */
const when = (value) => { const at = Date.parse(value || ''); if (!Number.isFinite(at)) return ''; const [, month, day, clock] = new Date(at + 7 * 3_600_000).toISOString().match(/-(\d\d)-(\d\d)T(\d\d:\d\d)/); return `${clock} ngày ${day}/${month}`; };
const low = (text) => text.charAt(0).toLocaleLowerCase('vi-VN') + text.slice(1);

/** Bốn chặng của một lần đọc, để người dùng thấy máy đang ở đâu. */
export const STAGES = Object.freeze([['mo', 'Mở gói thầu trên e-GP'], ['tim', 'Tìm Chương III'], ['chuong', 'Mở Chương III'], ['doc', 'Đọc và so với công ty mình']]);
const VIA = { egp: 'Máy mở e-GP đọc', 'duong-dan': 'Đọc từ đường dẫn anh dán', dan: 'Phần chữ anh dán vào', tep: 'Tệp PDF anh nạp', 'tu-mo': 'Nhớ lại lúc anh tự mở Chương III' };
/** Nhóm để lọc danh sách, xếp theo mức nên xem trước. */
export const GROUPS = Object.freeze([
  { id: 'du', label: 'Đủ hợp đồng tương tự', tone: 'good', verdicts: ['du', 'khong-doi'] }, { id: 'xem', label: 'Phải xem lại', tone: 'warn', verdicts: ['xem', 'thieu-tien', 'thieu', 'thieu-nguoi-may'] },
  { id: 'lien-danh', label: 'Phải liên danh', tone: 'warn', verdicts: ['lien-danh'] }, { id: 'khac-nghe', label: 'Khác nghề', tone: 'bad', verdicts: ['khac-nghe'] }, { id: 'chua', label: 'Chưa so được', tone: 'info', verdicts: ['chua', 'chua-doc'] }
]);
export const groupOf = (verdict) => GROUPS.find((one) => one.verdicts.includes(verdict))?.id || 'chua';

const memo = new WeakMap();
/** Kết quả so của một mục, tính lại khi giá gói hoặc số liệu công ty mình đổi. */
export function judged(entry, { price = 0, own = {} } = {}) {
  if (!entry?.needs) return null; const kept = memo.get(entry); if (kept && kept.own === own && kept.price === price) return kept.result;
  const result = judgeNeeds(entry.needs, { price, own }); memo.set(entry, { own, price, result }); return result;
}
/** Hồ sơ mời thầu đã được sửa đổi sau lần đọc. */
export const isOld = (entry, version) => Boolean(entry?.version && version && entry.version < version);

/* ------------------------------------------------------------------ từng phần của khung --- */
const MARK = { du: 'check', thieu: 'close', xem: 'info', chua: 'info' };
/** Số tiền đứng riêng cho dễ lướt, phần còn lại của yêu cầu nằm dưới. */
function wantHtml(row, need) {
  const money = Number(need?.value) > 0 ? `<b class="nd-sum">${row.id.startsWith('similar') ? 'từ ' : ''}${esc(moneyShort(need.value))}</b>` : '', rest = row.id.startsWith('similar') ? similarText({ ...need, value: 0 }) : row.id === 'finance' ? 'có sẵn hoặc vay được' : low(row.need.replace(/ từ .*$/, ''));
  return `${money}<span>${esc(rest)}</span>`;
}
function rowsHtml(entry, result) {
  const needOf = (id) => (id.startsWith('similar') ? entry.needs.similar[Number(id.slice(7))] : entry.needs[id]);
  return `<div class="nd-rows" role="table" aria-label="Chương III đòi gì, công ty mình có gì"><div class="nd-row nd-cols" role="row"><span role="columnheader">Yêu cầu</span><span role="columnheader">Hồ sơ đòi</span><span role="columnheader">Công ty mình</span></div>${result.rows.map((row) => `<div class="nd-row" role="row" data-tone="${STATE[row.state].tone}"${row.id.startsWith('similar') ? ' data-main' : ''}><span class="nd-what" role="rowheader">${esc(row.title)}</span><span class="nd-want" role="cell">${wantHtml(row, needOf(row.id))}</span><span class="nd-have" role="cell"><i class="nd-dot" title="${esc(STATE[row.state].label)}">${icon(MARK[row.state], 14)}</i><span>${esc(row.text)}</span></span></div>`).join('')}</div>`;
}
/** Gói này là gì: chỉ kể những điều thẻ gói chưa có. */
export function factsHtml(facts, { project = false } = {}) {
  if (!facts) return ''; const bond = String(facts.bond || '').match(/\d[\d.,]*\d/)?.[0].replace(/[.,]/g, ''), rows = [!project && facts.project ? ['Dự án', facts.project] : null, facts.kind ? ['Loại công trình', facts.kind] : null, facts.days ? ['Thời gian làm', facts.days] : null, facts.bond ? ['Bảo đảm dự thầu', Number(bond) > 1e5 ? moneyShort(Number(bond)) : facts.bond] : null, facts.contract ? ['Hợp đồng', facts.contract] : null].filter(Boolean);
  return rows.length ? `<p class="nd-facts">${rows.map(([label, value]) => `<span><small>${label}</small> ${esc(value)}</span>`).join('')}</p>` : '';
}
const JOINT = { 'phan-viec': 'Từng thành viên liên danh được xét theo phần việc mình nhận làm.', 'du-ca': 'Từng thành viên liên danh phải đủ như nhà thầu độc lập, liên danh không gánh hộ được.' };
const listHtml = (title, rows) => (rows?.length ? `<h4>${title}</h4><ul>${rows.map((one) => `<li><b>${vn(one.count)}</b> ${esc(one.text)}${one.more?.length ? ` <small>${esc(one.more.join('; '))}</small>` : ''}</li>`).join('')}</ul>` : '');
/* 4.35.0 — từng vị trí, từng loại máy hồ sơ đòi, kèm công ty mình có ai, có máy gì (lib/resources.js). Chưa khai danh sách thì chỉ liệt kê như trước. */
const FIT_WORD = { du: 'Đủ', xem: 'Phải xem', thieu: 'Thiếu' };
function fitHtml(title, row, plain) {
  if (!row?.items?.length || row.state === 'chua') return listHtml(title, plain);
  return `<h4>${title}</h4><ul class="nd-fit">${row.items.map((one) => `<li data-fit="${one.state}"><b>${vn(one.count)}</b> ${esc(one.text)}${one.more?.length ? ` <small>${esc(one.more.join('; '))}</small>` : ''}<span class="nd-got"><b>${FIT_WORD[one.state] || ''}</b>${one.have.length ? `: ${esc(one.have.join('; '))}` : ''}${one.note ? `${one.have.length ? '. ' : ': '}${esc(one.note)}` : ''}</span></li>`).join('')}</ul>`;
}
function moreHtml(entry, open, result = null) {
  const { needs } = entry, quotes = [...needs.similar.map((one, i) => [needs.similar.length > 1 ? `Hợp đồng tương tự ${i + 1}` : 'Hợp đồng tương tự', one.quote]), ['Nguồn lực tài chính', needs.finance?.quote], ['Doanh thu', needs.revenue?.quote]].filter(([, quote]) => quote), day = needs.history?.since?.split('-').reverse().join('/');
  const others = [needs.finance ? `Cam kết cấp tín dụng: ${needs.finance.credit === null ? 'xem trong hồ sơ' : needs.finance.credit ? 'phải có' : 'không đòi'}.` : '', JOINT[needs.joint] || '', needs.site ? `Điều kiện hiện trường tương tự: ${needs.site}.` : '', day ? `Không có hợp đồng bỏ dở do lỗi nhà thầu từ ${day}.` : '', needs.worth ? 'Tài sản ròng năm gần nhất phải dương.' : ''].filter(Boolean);
  return `<details class="nd-more" data-nd-more${open ? ' open' : ''}><summary>Câu trích trong hồ sơ${needs.staff?.length || needs.gear?.length ? ', nhân sự, thiết bị' : ''}</summary><div>${quotes.map(([title, quote]) => `<h4>${esc(title)}</h4><blockquote>${esc(quote)}</blockquote>`).join('')}${others.length ? `<h4>Điều kiện khác</h4><ul>${others.map((one) => `<li>${esc(one)}</li>`).join('')}</ul>` : ''}${fitHtml('Nhân sự chủ chốt', result?.rows.find((row) => row.id === 'staff'), needs.staff)}${fitHtml('Thiết bị', result?.rows.find((row) => row.id === 'gear'), needs.gear)}</div></details>`;
}
/** Ba cách đưa Chương III vào khi máy không tự mở được. `read`: gói đã đọc Chương III, ô dán còn dùng để đưa thêm hai bảng nhân sự, thiết bị (4.35.0). */
function manualHtml(no, { draft = '', error = '', sending = false } = {}, read = false) {
  return `<form class="nd-manual" data-nd-form="${esc(no)}"><p>Trên e-GP mở Chương III của gói này, chạm nút chia sẻ rồi Sao chép, dán đường dẫn vào đây. Chép phần chữ của bảng năng lực rồi dán, hoặc nạp tệp PDF lấy từ nút Tải về, cũng được.</p>${read ? '<p>Bản đã đọc chưa có bảng nhân sự chủ chốt, thiết bị thi công mà trên e-GP có: bôi đen cả hai bảng đó (kể cả dòng tiêu đề), chép rồi dán vào đây. Máy ghép thêm vào bản đã đọc, phần hợp đồng tương tự và tiền giữ nguyên.</p>' : ''}<textarea rows="3" aria-label="Đường dẫn hoặc phần chữ của Chương III" placeholder="Dán đường dẫn hoặc phần chữ vào đây"${error ? ' aria-invalid="true"' : ''}>${esc(draft)}</textarea>${error ? `<p class="nd-error" role="alert">${esc(error)}</p>` : ''}<div class="nd-acts"><button type="submit" class="btn sm"${sending ? ' disabled' : ''}>${sending ? 'Đang đọc…' : 'Đọc phần vừa dán'}</button><label class="btn light sm">${icon('download', 15)}Nạp tệp PDF<input type="file" accept="application/pdf,.pdf" data-nd-file hidden></label><button type="button" class="btn light sm" data-nd="manual">Đóng</button></div></form>`;
}

/**
 * Khung của một gói.
 * @param {{no:string, version?:string, price?:number, url?:string, project?:boolean}} pack project: thẻ đã ghi tên dự án
 * @param {{entry?:object, own?:object, job?:object, open?:boolean, manual?:object|null}} state job: {running, no, stage, waiting} · manual: ô dán đang mở
 */
export function needsBlock(pack, { entry = null, own = {}, job = {}, open = false, manual = null } = {}) {
  const { no } = pack, line = job.waiting?.indexOf(no) ?? -1, busy = job.running && job.no === no, title = `<span class="nd-title">${icon('contract', 17)}Chương III đòi gì</span>`, wrap = (state, tone, body) => { const html = `${body}${manual ? manualHtml(no, manual, Boolean(entry?.needs)) : ''}`; return `<section class="nd" data-needs="${esc(no)}" data-state="${state}" data-tone="${tone}" data-v="${stampOf(`${state}${tone}${html}`)}" aria-label="Chương III đòi gì">${html}</section>`; };
  if (busy) { const at = STAGES.findIndex(([id]) => id === job.stage); return wrap('busy', 'info', `<div class="nd-top">${title}<button type="button" class="btn light sm" data-nd="stop">Dừng</button></div><ol class="nd-steps">${STAGES.map(([, label], i) => `<li data-state="${i > at ? 'todo' : i < at ? 'done' : 'now'}">${label}</li>`).join('')}</ol>${job.stage === 'doi' ? '<p class="nd-note">Chờ lượt tìm đang chạy xong rồi đọc.</p>' : ''}`); }
  if (line >= 0) return wrap('wait', 'info', `<div class="nd-top">${title}<span class="nd-note">${line || job.running ? `Chờ tới lượt, còn ${vn(line + 1)} gói trước` : 'Sắp đọc'}</span><button type="button" class="btn light sm" data-nd="stop">Bỏ</button></div>`);
  if (!entry || (!entry.needs && !entry.problem)) return wrap('none', 'none', `<div class="nd-top">${title}<span class="nd-note">Hợp đồng tương tự, tiền, nhân sự, thiết bị</span><button type="button" class="btn light sm" data-nd="read">Đọc Chương III</button></div>`);
  if (!entry.needs) return wrap('fail', 'warn', `<div class="nd-top">${title}<button type="button" class="btn light sm" data-nd="read">Đọc lại</button><button type="button" class="btn light sm" data-nd="manual" aria-expanded="${Boolean(manual)}">Dán hoặc nạp tệp</button></div><p class="nd-note">${esc(PROBLEM[entry.problem] || PROBLEM.loi)}${entry.problem === 'khong-co-trang' ? '' : ' Đọc lại, hoặc anh mở Chương III rồi dán vào đây, máy so tiếp phần còn lại. <button type="button" class="nd-link" data-nd="trace">Chép chẩn đoán gửi người bảo trì</button>'}</p>${factsHtml(entry.facts, pack)}`);
  const result = judged(entry, { price: pack.price, own }), { verdict } = result, old = isOld(entry, pack.version);
  return wrap('read', verdict.tone, `<div class="nd-verdict"><span class="nd-face">${icon({ good: 'check', warn: 'info', bad: 'close', info: 'info' }[verdict.tone], 20)}</span><div><h4>${esc(verdict.title)}</h4>${verdict.text ? `<p>${esc(verdict.text)}</p>` : ''}</div></div>${old ? `<p class="nd-old">Hồ sơ mời thầu đã sửa đổi (bản ${esc(pack.version)}), đang hiện bản ${esc(entry.version)}. <button type="button" class="btn light sm" data-nd="read">Đọc bản mới</button></p>` : ''}${rowsHtml(entry, result)}${factsHtml(entry.facts, pack)}<div class="nd-foot">${moreHtml(entry, open, result)}<span class="nd-from">${esc(VIA[entry.via] || '')} ${esc(when(entry.at))}${entry.triedAt ? `, đọc lại lúc ${esc(when(entry.triedAt))} chưa được` : ''} <button type="button" class="nd-link" data-nd="read">Đọc lại</button> <button type="button" class="nd-link" data-nd="manual">Dán hoặc nạp tệp</button></span></div>`);
}
/** Gói chưa đọc, chưa xếp hàng, không có ô dán đang mở: khung chỉ là lời mời bấm. */
export const isUnread = (pack, { entry = null, job = {}, manual = null } = {}) => !manual && !(job.running && job.no === pack.no) && !(job.waiting?.includes(pack.no)) && (!entry || (!entry.needs && !entry.problem));
/**
 * Trang Tìm gói thầu: thẻ thu gọn phải giữ được ba thẻ mỗi màn hình (4.24.1) nên gói chưa đọc không có hàng riêng, chỉ một nút nhỏ đứng cùng hàng nhãn. Bấm rồi thì trang dựng lại thẻ,
 * khung đầy đủ hiện ở chỗ của nó.
 */
export function needsChip(pack) {
  return `<span class="nd-slim" data-needs="${esc(pack.no)}" data-state="none"><button type="button" data-nd="read" title="Mở Chương III của gói này trên e-GP, đọc yêu cầu hợp đồng tương tự">${icon('contract', 14)}Chương III</button></span>`;
}
/** Dấu của một đoạn HTML: khác dấu mới vẽ lại, để chỗ đang đọc, đang gõ không bị giật. */
function stampOf(text) { let hash = 5381; for (let i = 0; i < text.length; i++) hash = ((hash << 5) + hash + text.charCodeAt(i)) | 0; return (hash >>> 0).toString(36); }

/* ------------------------------------------------------------------ thanh trên đầu danh sách --- */
/**
 * @param {{total:number, read:number, left:number, job:object, current?:string, counts:object, filter:string, proved:boolean, auto:boolean, batch:number}} s
 *   total: gói đang mời trong danh sách · left: chưa đọc · current: tên gói đang đọc · batch: mỗi lần bấm đọc mấy gói
 */
export function needsBar(s) {
  if (!s.total && !s.job.running) return ''; const { job } = s, all = Math.max(1, job.total || 1), done = Math.min(all, (job.done || 0) + (job.failed || 0));
  const head = `<div class="nd-bar-head">${icon('contract', 20)}<div class="grow"><b>Hồ sơ mời thầu đòi gì</b><span>${job.running ? `Đang đọc gói ${vn(Math.min(all, done + 1))} trong ${vn(all)}${s.current ? `: ${esc(s.current)}` : ''}` : s.read ? `Đã đọc ${vn(s.read)} trong ${vn(s.total)} gói đang mời thầu` : `${vn(s.total)} gói đang mời thầu. Máy mở Chương III từng gói, lấy yêu cầu hợp đồng tương tự rồi so với công ty mình.`}</span></div>${job.running ? '<button type="button" class="btn light sm" data-nd="stop-all">Dừng</button>' : s.left ? `<button type="button" class="btn sm" data-nd="all">${s.left > s.batch ? `Đọc ${vn(s.batch)} gói đầu` : s.left === 1 ? 'Đọc nốt 1 gói' : `Đọc cả ${vn(s.left)} gói`}</button>` : ''}</div>`;
  const track = job.running ? `<div class="nd-track" role="progressbar" aria-valuemin="0" aria-valuemax="${all}" aria-valuenow="${done}" aria-label="Đang đọc hồ sơ mời thầu"><i style="width:${Math.max(4, Math.round((done / all) * 100))}%"></i></div>` : '';
  const chips = s.read ? `<div class="nd-chips" role="group" aria-label="Lọc theo khả năng dự thầu">${GROUPS.filter((one) => s.counts[one.id] || s.filter === one.id).map((one) => `<button type="button" class="pk-chip nd-chip" data-nd-group="${one.id}" data-tone="${one.tone}" aria-pressed="${s.filter === one.id}"><b>${vn(s.counts[one.id])}</b> ${one.label}</button>`).join('')}</div>` : '';
  const auto = s.proved && !job.running ? `<label class="nd-auto"><input type="checkbox" data-nd-auto${s.auto ? ' checked' : ''}> Tìm xong tự đọc 5 gói đầu</label>` : '';
  return `${head}${track}${job.note ? `<p class="nd-old">${esc(job.note)} <button type="button" class="btn light sm" data-nd="trace">Chép chẩn đoán</button></p>` : ''}${chips || auto ? `<div class="nd-line">${chips}${auto}</div>` : ''}`;
}
/** Công ty mình lấy gì ra so. Thiếu gì thì hỏi đúng cái đó. */
export function ownHtml({ own = {}, ownBusy = false, ownError = '', ownOpen = false }) {
  if (ownBusy) return '<p class="nd-own">Đang đọc các gói công ty mình đã trúng trên e-GP…</p>';
  if (!own.taxCode || ownOpen) return `<form class="nd-own" data-nd-own><label for="nd-tax">Mã số thuế công ty mình, để so với các gói đã trúng</label><input id="nd-tax" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="10 chữ số" value="${esc(own.taxCode || '')}"${ownError ? ' aria-invalid="true"' : ''}><button type="submit" class="btn light sm">Lưu và so</button>${ownError ? `<span class="nd-error" role="alert">${esc(ownError)}</span>` : ''}</form>`;
  const money = own.cash > 0 || own.revenue > 0;
  return `<p class="nd-own"><span>Công ty mình ${esc(own.taxCode)}: ${own.read ? `${vn(own.rows.length)} gói đã trúng trên e-GP` : 'chưa đọc các gói đã trúng'}${own.contracts?.length ? `, ${vn(own.contracts.length)} hợp đồng tự khai` : ''}${money ? '' : ', chưa khai vốn và doanh thu'}.</span>${own.read ? '' : '<button type="button" class="btn light sm" data-nd="own">Đọc các gói mình đã trúng</button>'}${ownError ? `<span class="nd-error" role="alert">${esc(ownError)}</span>` : ''}<button type="button" class="nd-link" data-nd="own-tax">Đổi mã số thuế</button><a class="nd-link" href="capability.html">${money ? 'Sửa' : 'Khai'} vốn, doanh thu</a>${own.contracts?.length ? '' : '<a class="nd-link" href="contracts.html">Khai hợp đồng ngoài e-GP</a>'}</p>`;
}

/* ------------------------------------------------------------------ chữ để gửi đi, để xuất Excel --- */
/** Vài dòng chữ thường: gửi Zalo, Telegram. Chưa đọc thì rỗng. */
export function needsLines(entry, { price = 0, own = {} } = {}) {
  const result = judged(entry, { price, own }); if (!result) return []; const compared = own?.taxCode || own?.contracts?.length;
  return [...result.rows.map((row) => `${row.title}: ${row.need}`), ...(entry.needs.applies === false ? ['Không đòi hợp đồng tương tự'] : []), ...(compared && !['chua', 'chua-doc'].includes(result.verdict.id) ? [`Công ty mình: ${low(result.verdict.title)}. ${result.verdict.text}`.trim()] : [])];
}
