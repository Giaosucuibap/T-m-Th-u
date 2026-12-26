/* ============================================================================
 *  TÌM THEO TỪ GỢI Ý — phần dựng HTML (4.26.0)
 *
 *  Nhận dữ liệu đã gom ở lib/discover.js, trả chuỗi HTML an toàn. Không đụng trình duyệt nên kiểm thử được từng thẻ.
 *  Mỗi DỰ ÁN là một thẻ: tên dự án → mạch bốn mốc (kế hoạch · mời thầu · đóng thầu · kết quả) → từng kế hoạch và các gói trong đó.
 * ========================================================================== */
import { STAGE_LABEL, STAGE_ORDER, STEP_LABEL, phrasesText, phrasesMissing } from './discover.js';
import { markHtml } from './text-match.js';
import { formatMoney } from './core.js';
import { moneyShort } from './nl-query.js';
import { deadlineInfo, safeSource } from './workspace.js';
import { buildKhlcntDetailUrl } from './khlcnt.js';
import { categoryLabel } from './tender-categories.js';
import { icon } from './icons.js';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
const DAY = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit', year: 'numeric' });
const HOUR = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', hour12: false });
export const day = (value) => { const at = Date.parse(value || ''); return Number.isFinite(at) ? DAY.format(at) : ''; };
const dayHour = (value) => { const at = Date.parse(value || ''); return Number.isFinite(at) ? `${HOUR.format(at)} ngày ${DAY.format(at)}` : ''; };
const money = (value) => (Number(value) > 0 ? `<span title="${esc(formatMoney(value))}">${esc(moneyShort(value))}</span>` : '');
const quoted = (list) => list.map((word) => `“${esc(word)}”`).join(', ');
/** Màu theo giai đoạn: tên lớp dùng chung cho nhãn, chấm và ô lọc. */
export const STAGE_TONE = Object.freeze({ OPEN: 'open', SOON: 'soon', WAIT: 'wait', KNOWN: 'none', DONE: 'done', VOID: 'void' });

/** Vì sao dự án này được coi là phù hợp, nói bằng chính từ người dùng gõ. */
export function fitText(relevance = {}) {
  const word = `“${esc(relevance.phrase || '')}”`;
  if (relevance.code) return /^IB/.test(relevance.phrase) ? 'Đúng mã thông báo mời thầu' : 'Đúng mã kế hoạch';
  if (relevance.accents) return `Khác dấu: e-GP ghi “${esc(relevance.accents)}”`;
  if (relevance.aside) return `Có nhắc tới ${word} trong tên`;
  return { 5: `Có ${word} trong tên dự án`, 4: `Có ${word} trong tên gói thầu`, 3: `Đủ chữ ${word} trong tên dự án`, 2: `Đủ chữ ${word}, tính cả địa điểm và chủ đầu tư`, 1: `Gần đúng, theo ${word}` }[relevance.tier] || '';
}

/** Bốn mốc của gói chính trong dự án. Mốc chưa có dữ liệu thì để trống, không suy đoán ngày. */
export function trackOf(project) {
  const lead = project.lead, plan = project.plans.find((row) => row.planNo === lead?.planNo) || project.plans[0] || null, waiting = project.stages.includes('SOON');
  return [
    { label: 'Kế hoạch', state: plan ? 'done' : 'gap', note: plan ? day(plan.decisionDate) || 'chưa rõ ngày' : 'chưa thấy' },
    { label: 'Mời thầu', state: lead ? 'done' : waiting ? 'next' : 'gap', note: lead ? day(lead.publicDate) || 'đã đăng' : waiting ? 'chưa mời' : 'chưa thấy' },
    { label: 'Đóng thầu', state: !lead ? 'todo' : lead.stage === 'OPEN' ? 'now' : 'done', note: lead ? day(lead.closeDate) || 'chưa rõ ngày' : '' },
    { label: 'Kết quả', state: lead?.stage === 'DONE' ? 'done' : lead?.stage === 'VOID' ? 'void' : lead?.stage === 'WAIT' ? 'next' : 'todo', note: lead?.stage === 'DONE' ? day(lead.awardDate) || 'đã có' : lead?.stage === 'VOID' ? 'huỷ' : lead?.stage === 'WAIT' ? 'đang chờ' : '' }
  ];
}
const trackHtml = (project) => `<ol class="dc-track" aria-label="Tiến trình của gói chính">${trackOf(project).map((step) => `<li data-state="${step.state}"><span class="dc-mark"><b>${step.label}</b> <span>${esc(step.note)}</span></span></li>`).join('')}</ol>`;

/** Dòng nói rõ tình trạng của một gói. */
function packState(tender, plan, now, lead = false) {
  if (!tender) {
    // Kế hoạch còn đúng một gói chưa có thông báo mà e-GP ghi "còn gói chưa mời" thì chính là gói này; còn nhiều gói thì chưa biết gói nào.
    const left = (plan?.items || []).filter((item) => !item.tender).length;
    return { tone: plan?.unannounced ? 'soon' : 'none', text: plan?.unannounced ? (left === 1 ? 'Chưa mời thầu' : 'Chưa thấy mời thầu; e-GP ghi kế hoạch còn gói chưa mời') : plan?.unannounced === false ? 'Chưa thấy thông báo; e-GP ghi kế hoạch đã mời thầu hết' : 'Chưa thấy thông báo mời thầu' };
  }
  const tone = STAGE_TONE[tender.stage];
  if (tender.stage === 'OPEN') return { tone, text: tender.closeDate ? `Đang mời thầu, nộp trước ${dayHour(tender.closeDate)}` : 'Đang mời thầu, chưa rõ hạn nộp', due: tender.closeDate && !lead ? deadlineInfo(tender, now) : null };
  if (tender.stage === 'DONE') {
    const cut = Number(tender.price) > 0 && Number(tender.winningPrice) > 0 && tender.winningPrice <= tender.price ? (1 - tender.winningPrice / tender.price) * 100 : null;
    return { tone, text: tender.winner ? `Trúng thầu: ${tender.winner}${Number(tender.winningPrice) > 0 ? `, ${moneyShort(tender.winningPrice)}${cut !== null ? ` (giảm ${String(Math.round(cut * 10) / 10).replace('.', ',')}%)` : ''}` : ''}` : 'Đã có kết quả' };
  }
  if (tender.stage === 'WAIT') return { tone, text: `Đã đóng thầu ${day(tender.closeDate)}, chờ kết quả`.replace('  ', ' ').replace(' ,', ',') };
  return { tone, text: STAGE_LABEL[tender.stage] || '' };
}
function packRow({ name, tender, price, work }, plan, ctx) {
  // Hạn của gói chính đã nằm ở đầu thẻ, không nhắc lại trong dòng.
  const state = packState(tender, plan, ctx.now, Boolean(tender) && tender.key === ctx.lead), url = tender ? safeSource(tender.url) : '', brief = tender && tender.stage === 'OPEN' && (ctx.kept || tender.source === 'kho');
  return `<li class="dc-pack${work ? '' : ' side'}" data-tone="${state.tone}"><div class="grow"><b>${markHtml(name, ctx.words)}</b>`
    + `<small>${state.due ? `<span class="ws-due ${esc(state.due.level)}">${icon('clock', 13)}${esc(state.due.label)}</span>` : ''}<span>${esc(state.text)}</span>${tender ? `<span class="code">${esc(tender.notifyNo)}${tender.version ? `-${esc(tender.version)}` : ''}</span>` : ''}${tender?.source === 'kho' ? '<span class="pill store">Từ kho trên máy</span>' : ''}</small></div>`
    + `<div class="dc-price">${money(price) || '<span class="muted">chưa rõ giá</span>'}</div>`
    + (brief || url ? `<div class="dc-acts">${brief ? `<a class="btn light sm" href="brief.html?key=${encodeURIComponent(tender.key)}">Hồ sơ</a>` : ''}${url ? `<a class="btn light sm" href="${esc(url)}" target="_blank" rel="noopener">Mở e-GP</a>` : ''}</div>` : '') + '</li>';
}
const rankOf = (row) => (row.tender ? STAGE_ORDER.indexOf(row.tender.stage) : 9);
/** Các gói của một kế hoạch: gói chính trước (gói đang mời lên đầu), tối đa `limit`; phần còn lại nằm trong khung gập. */
function packList(rows, plan, ctx, limit = 4) {
  const ordered = rows.map((row, i) => ({ ...row, i })).sort((a, b) => Number(b.work) - Number(a.work) || rankOf(a) - rankOf(b) || a.i - b.i), main = ordered.filter((row) => row.work).slice(0, limit), shown = main.length ? main : ordered.slice(0, 2), rest = ordered.filter((row) => !shown.includes(row));
  const html = (list) => `<ul class="dc-packs">${list.map((row) => packRow(row, plan, ctx)).join('')}</ul>`, side = rest.filter((row) => !row.work).length;
  return html(shown) + (rest.length ? `<details class="dc-more"><summary>${side === rest.length ? `${vn(side)} gói tư vấn, bảo hiểm và gói phụ` : `Xem thêm ${vn(rest.length)} gói`}</summary>${html(rest)}</details>` : '');
}
function planBlock(plan, ctx) {
  const url = plan.sourceId ? safeSource(buildKhlcntDetailUrl({ id: plan.sourceId, planNo: plan.planNo })) : '', count = Math.max(plan.packageCount || 0, plan.items.length);
  const rows = [...plan.items.map((item) => ({ name: item.name, tender: item.tender, work: item.work, price: item.tender?.price ?? plan.onlyPrice })), ...(plan.extra || []).map((tender) => ({ name: tender.name, tender, work: tender.work, price: tender.price }))];
  return `<div class="dc-plan"><div class="dc-plan-head"><span class="dc-plan-name">${icon('plan', 15)}<span>Kế hoạch <b class="code">${esc(plan.planNo)}${plan.version ? `-${esc(plan.version)}` : ''}</b>${plan.decisionDate ? ` · phê duyệt ${esc(day(plan.decisionDate))}` : ''} · ${vn(count)} gói${plan.prices ? `, tổng ${money(plan.prices.total)}` : ''}</span></span>`
    + `<span class="dc-plan-acts">${url ? `<a href="${esc(url)}" target="_blank" rel="noopener">Mở trên e-GP</a>` : ''}${count > 1 && plan.planNo ? `<a href="plans.html?planNo=${encodeURIComponent(plan.planNo)}">Giá từng gói</a>` : ''}</span></div>`
    + (rows.length ? packList(rows, plan, ctx) : '<p class="muted small">Kế hoạch này chưa liệt kê gói thầu trong dữ liệu công khai.</p>') + '</div>';
}

/** Mỗi thẻ hiện sẵn bấy nhiêu kế hoạch; có dự án mang hàng chục kế hoạch cùng tên, dựng hết thì trang dài và chậm. */
export const PLANS_SHOWN = 3;
/** Kế hoạch đáng xem trước: có gói đang mời, còn gói chưa mời…; ngang nhau thì giữ thứ tự mới duyệt trước. */
const planRank = (plan) => Math.min(plan.unannounced ? STAGE_ORDER.indexOf('SOON') : 9, ...[...plan.items.map((item) => item.tender), ...(plan.extra || [])].filter(Boolean).map((tender) => STAGE_ORDER.indexOf(tender.stage)));

/** Thẻ của một dự án. `ctx`: {words: cụm từ để tô đậm, kept: gói đã vào kho chưa, now, all: hiện mọi kế hoạch} */
export function projectCard(project, context) {
  const ctx = { ...context, words: [...(context?.words || []), ...(project.relevance.accents ? project.relevance.accents.split(', ') : [])], lead: project.lead?.key || '' };
  const tone = STAGE_TONE[project.stage], due = project.stage === 'OPEN' && project.closing ? deadlineInfo({ notifyNo: '1', closeDate: project.closing }, ctx.now) : null;
  const ordered = project.plans.length > PLANS_SHOWN ? [...project.plans].sort((a, b) => planRank(a) - planRank(b)) : project.plans, shown = ctx.all ? ordered : ordered.slice(0, PLANS_SHOWN), more = ordered.length - shown.length;
  const plans = shown.map((plan) => planBlock(plan, ctx)).join('') + (more ? `<button type="button" class="btn light sm dc-all" data-plans="${esc(project.id)}">Xem thêm ${vn(more)} kế hoạch của dự án này</button>` : ''), loose = project.loose || [];
  const looseHead = project.unknownPlan ? `Thuộc kế hoạch <b class="code">${esc(project.unknownPlan)}</b>, chưa đọc được kế hoạch này` : 'Gói mời thầu chưa rõ thuộc kế hoạch nào';
  return `<article class="dc-card" data-tone="${tone}"><div class="dc-top"><span class="dc-badge" data-tone="${tone}">${esc(STAGE_LABEL[project.stage] || '')}</span>${due ? `<span class="ws-due ${esc(due.level)}">${icon('clock', 14)}${esc(due.label)}</span>` : ''}<span class="dc-fit" data-tier="${project.relevance.tier}">${fitText(project.relevance)}</span></div>`
    + `<div class="dc-head"><div class="grow"><h3>${markHtml(project.name, ctx.words)}</h3><div class="dc-meta">${project.investor ? `<span>${icon('building', 15)}${markHtml(project.investor, project.relevance.tier === 2 ? ctx.words : [])}</span>` : ''}${project.location ? `<span>${icon('pin', 15)}${markHtml(project.location, project.relevance.tier === 2 ? ctx.words : [])}</span>` : ''}</div></div>`
    + `${project.maxPrice ? `<div class="dc-money"><small>${project.tenders.length + project.plans.reduce((sum, plan) => sum + plan.items.length, 0) > 1 ? 'Gói lớn nhất' : 'Giá gói'}</small><b>${money(project.maxPrice)}</b>${project.total && project.total > project.maxPrice ? `<small>cả ${project.plans.length > 1 ? `${project.plans.length} kế hoạch` : 'kế hoạch'} ${money(project.total)}</small>` : ''}</div>` : ''}</div>`
    + trackHtml(project) + plans
    + (loose.length ? `<div class="dc-plan"><div class="dc-plan-head"><span class="dc-plan-name">${icon('plan', 15)}<span>${looseHead}</span></span></div>${packList(loose.map((tender) => ({ name: tender.name, tender, work: tender.work, price: tender.price })), null, ctx)}</div>` : '') + '</article>';
}

/** Năm ô giai đoạn, vừa là số liệu vừa là bộ lọc. Hai giai đoạn hiếm chỉ hiện khi có. */
export function stageTiles(counts, active = '') {
  const tiles = [['', 'Tất cả dự án', counts?.projects || 0, 'all'], ...['OPEN', 'SOON', 'WAIT', 'DONE', 'KNOWN', 'VOID'].map((stage) => [stage, STAGE_LABEL[stage], counts?.stages?.[stage] || 0, STAGE_TONE[stage]])].filter(([stage, , count]) => !['KNOWN', 'VOID'].includes(stage) || count > 0);
  return tiles.map(([stage, label, count, tone]) => `<button type="button" class="dc-stage" data-stage="${stage}" data-tone="${tone}" aria-pressed="${stage === active}"${count || !stage || stage === active ? '' : ' disabled'}><b>${vn(count)}</b><span>${esc(label)}</span></button>`).join('');
}

/** Các chặng của một lượt tìm, để người dùng biết phần mềm đang làm tới đâu. */
export function runStages(job, data) {
  const steps = job?.steps || [], running = job?.status === 'RUNNING';
  const group = (names, label, found) => {
    const rows = steps.filter((step) => names.includes(step.step)), busy = rows.some((row) => row.status === 'RUN'), waiting = rows.some((row) => row.status === 'WAIT');
    const state = busy ? 'now' : !rows.length || (waiting && running) ? (running ? 'todo' : 'skip') : 'done';
    return { label, state, note: state === 'todo' ? 'chờ tới lượt' : state === 'skip' ? 'không cần' : found };
  };
  const linked = (data?.tenders || []).filter((row) => row.how === 'linked').length;
  return [group(['plans'], 'Kế hoạch và dự án', `${vn((data?.plans || []).filter((row) => row.how === 'words').length)} kế hoạch khớp`), group(['tenders'], 'Thông báo mời thầu', `${vn((data?.tenders || []).filter((row) => row.how === 'words').length)} gói khớp`),
    ...(job?.results ? [group(['results', 'probe', 'awards'], 'Gói đã có kết quả', `${vn((data?.tenders || []).filter((row) => row.step === 4).length)} gói đã có kết quả`)] : []),
    group(['projects', 'links', 'owners', 'area'], 'Nối gói với dự án', `${vn(linked)} gói nối thêm được`)];
}

const what = { plans: 'kế hoạch', tenders: 'gói mời thầu', results: 'gói đã có kết quả' };
/** Những điều phải nói thẳng về lượt tìm: gần đúng, chưa đọc hết, chưa chắc, dừng giữa chừng. Trả [{tone, html}]. */
export function notesFor(job, projects, packs = null) {
  const out = [], c = job?.criteria || {}, running = job?.status === 'RUNNING';
  if (!job) return out;
  if (job.status === 'ERROR') return [{ tone: 'error', html: `<b>Chưa tìm được.</b> ${esc(job.message || 'e-GP chưa trả lời.')}` }];
  if (job.problem) out.push({ tone: 'warn', html: `<b>Lượt tìm dừng giữa chừng.</b> ${esc(job.problem)} Bên dưới là phần đã lấy được, chưa phải tất cả.` });
  else if (job.cancelled) out.push({ tone: 'warn', html: 'Lượt tìm đã dừng. Bên dưới là phần đã lấy được, chưa phải tất cả.' });
  if (!running && !job.problem && (job.steps || []).some((step) => step.status === 'PART' || (step.status === 'FAIL' && step.kind !== 'sharp'))) out.push({ tone: 'warn', html: 'Có câu hỏi e-GP trả lời thiếu nên danh sách có thể chưa đủ. Xem mục “Phần mềm đã hỏi e-GP những gì” ở cuối trang, hoặc bấm tìm lần nữa.' });
  // Hiểu ô nhập thế nào thì nói ra: tỉnh đã nhập, tên tỉnh gõ lẫn mà khác ô Tỉnh, cụm vượt quá bốn.
  const again = (label, fields) => ` <button type="button" class="btn light sm"${Object.entries(fields).map(([field, value]) => ` data-set-${field}="${esc(value)}"`).join('')}>${esc(label)}</button>`;
  // 4.28.0: đọc lại chữ gõ khi quên bật bộ gõ, và những điều đã tách thành bộ lọc, đều phải nói ra và có đường quay lại.
  if (c.typo) out.push({ tone: 'info', html: `Có vẻ bộ gõ tiếng Việt chưa bật: đọc “${esc(c.typo.from)}” là “${esc(c.typo.to)}”. <button type="button" class="btn light sm" data-set-words="${esc(c.typo.from)}" data-exact="1">Tìm đúng chữ đã gõ</button>` });
  if (job.hints?.length && !running) out.push({ tone: 'info', html: `Có phải bạn tìm:${job.hints.map((words) => again(words, { words })).join('')}` });
  for (const { old, into } of c.joined || []) out.push({ tone: 'info', html: `${esc(old)} đã nhập vào ${esc(into)} từ 1/7/2025, hồ sơ mới không ghi tên cũ nữa. Phần mềm tìm trong cả ${esc(into)}.` });
  if (c.hint) out.push({ tone: 'info', html: `Đang tìm trong ${esc(c.province)} theo ô Tỉnh / thành phố. Nếu cần tìm ở ${esc(c.hint.province)}:${again(`Tìm “${c.hint.words}” ở ${c.hint.province}`, { words: c.hint.words, province: c.hint.province })}` });
  if (c.skipped?.length && (c.code || c.notice)) out.push({ tone: 'info', html: `Đoạn chữ có nhiều mã, đang xem ${esc(c.notice || c.code)}. Các mã khác:${c.skipped.slice(0, 6).map((code) => again(code, { words: code })).join('')}` });
  else if (c.skipped?.length) out.push({ tone: 'warn', html: `Mỗi lượt tìm tối đa bốn cụm. Chưa tìm ${quoted(c.skipped)}.${running ? '' : again(c.skipped.length > 1 ? 'Tìm tiếp các cụm này' : `Tìm tiếp “${c.skipped[0]}”`, { words: c.skipped.join(', ') })}` });
  const listed = packs ? packs.filter((pack) => !pack.aside) : projects, noun = packs ? 'gói' : 'dự án', exact = listed.filter((row) => row.relevance.tier > 1).length, near = listed.length - exact;
  if (c.older && !running && listed.length) out.push({ tone: 'info', html: `Trong ${spanText(c.days)} có quá ít kết quả nên phần mềm tìm luôn cả các năm trước.` });
  // Tìm nhiều cụm: cụm nào phải tìm riêng ở các năm trước, cụm nào vẫn không có gì, đều nói ra. Im lặng thì người dùng tưởng cụm đó đã tìm kỹ.
  if (!running && !job.problem && !job.cancelled && listed.length) {
    const none = phrasesMissing(job, packs || projects), found = (c.olderFor || []).filter((phrase) => !none.includes(phrase));
    if (found.length) out.push({ tone: 'info', html: `Trong ${spanText(c.days)} không có gì mang ${quoted(found)}, nên phần mềm tìm riêng ${found.length > 1 ? 'các cụm này' : 'cụm này'} trong mọi năm.` });
    if (none.length) out.push({ tone: 'info', html: `Không có ${noun} nào đúng ${quoted(none)}${c.older || c.olderFor?.length || !c.days ? ', kể cả các năm trước' : ''}.` });
  }
  if (packs && !running) { const lost = listed.filter((pack) => pack.unknownPlace).length; if (lost) out.push({ tone: 'info', html: `Có ${vn(lost)} gói chưa rõ ở tỉnh nào: bản ghi kết quả trên e-GP không ghi địa bàn, máy lại chưa gặp chủ đầu tư đó. Các gói này xếp sau và có nhãn “Chưa rõ tỉnh”.` }); }
  if (c.relaxed?.length && near && !running) out.push({ tone: 'info', html: exact ? `Có ${vn(exact)} ${noun} đúng ${quoted(c.phrases)}. Thêm ${vn(near)} ${noun} gần đúng, tìm theo ${quoted(c.relaxed)}, xếp phía sau.` : `Không có ${noun} nào đúng ${quoted(c.phrases)}. Bên dưới là ${vn(near)} ${noun} gần đúng, tìm theo ${quoted(c.relaxed)}.` });
  if (!running) for (const row of job.uncovered || []) {
    const total = row.total ? `${vn(row.total)} ` : '';
    if (row.step === 'codes') out.push({ tone: 'warn', html: `Có ${vn(row.total)} kế hoạch khớp, phần mềm mới hỏi gói mời thầu của ${vn(row.read)} kế hoạch liên quan nhất và mới nhất. Ở các kế hoạch còn lại, “Chưa thấy thông báo mời thầu” nghĩa là chưa hỏi tới. Gõ rõ hơn hoặc chọn khoảng thời gian ngắn hơn để lấy đủ.` });
    else if (row.step === 'results') { if (!row.wide) out.push({ tone: 'info', html: `Có ${row.total ? `${vn(row.total)} ` : 'rất nhiều '}gói đã có kết quả mang chữ “${esc(row.phrase)}”, phần mềm lấy ${vn(row.read)} gói mới nhất. Cần gói cũ hơn thì gõ rõ hơn, hoặc gõ kèm năm, ví dụ “${esc(row.phrase)} ${new Date().getFullYear() - 1}”.` }); }
    else if (row.step === 'awards') out.push({ tone: 'warn', html: `e-GP chưa trả lời được câu tìm theo chữ trong nhóm gói đã có kết quả. ${row.read ? `Phần mềm đọc ${vn(row.read)} kết quả mới nhất của các chủ đầu tư trong tỉnh rồi tự lọc, nên gói cũ hơn có thể còn sót.` : 'Nhóm “Đã có kết quả” chỉ gồm gói nối được từ kế hoạch, nên có thể thiếu nhiều.'}` });
    else if (['links', 'owners', 'area'].includes(row.step)) out.push({ tone: 'warn', html: `Mới đối chiếu ${vn(row.read)}${row.total ? ` trong ${vn(row.total)}` : ''} thông báo mời thầu${row.step === 'area' ? ' của tỉnh' : ''}, mới nhất trước. Gói đăng đã lâu có thể chưa được nối vào dự án.` });
    else if (row.wide) out.push({ tone: row.backed ? 'info' : 'warn', html: `Phần mềm tìm kèm “${esc(row.phrase)}” cho “${esc(row.wide)}”, vì nhiều dự án không ghi đủ cụm. ${row.spread?.length ? `Riêng “${esc(row.phrase)}” không dấu trùng với nhiều chữ khác: e-GP trả về ${total}${what[row.step]}, phần mềm đã hỏi thêm ${quoted(row.spread)} nhưng vẫn có thể còn sót.` : `Mới đọc ${vn(row.read)}${row.total ? ` trong ${vn(row.total)}` : ''} ${what[row.step]} có “${esc(row.phrase)}”, mới nhất trước.`}${row.backed ? ` Phần ghi đúng “${esc(row.wide)}” thì đã đọc hết.` : ' Chọn khoảng thời gian ngắn hơn hoặc gõ rõ hơn để lấy đủ.'}` });
    else if (row.spread?.length) out.push({ tone: 'warn', html: `Từ “${esc(row.phrase)}” không dấu trùng với quá nhiều chữ khác nên e-GP trả về ${total}${what[row.step]}. Phần mềm đã hỏi thêm ${quoted(row.spread)}, nhưng vẫn có thể còn sót. Gõ rõ hơn một chút (thêm tên công trình, tên suối, tên hồ) thì chắc chắn hơn.` });
    else out.push({ tone: 'warn', html: `Mới đọc ${vn(row.read)}${row.total ? ` trong ${vn(row.total)}` : ''} ${what[row.step]} có “${esc(row.phrase)}”, mới nhất trước. Chọn khoảng thời gian ngắn hơn hoặc gõ rõ hơn để lấy đủ.` });
  }
  const links = (job.steps || []).filter((step) => step.step === 'links'), area = (job.steps || []).some((step) => step.step === 'area' && step.status === 'OK');
  if (!running && (job.codesFailed || job.codesBroken || links.some((step) => step.verdict && step.verdict !== 'ok')) && !area && projects.some((project) => ['KNOWN', 'SOON'].includes(project.stage))) out.push({ tone: 'info', html: 'e-GP chưa trả lời chắc chắn câu hỏi theo mã kế hoạch. Chỗ ghi “Chưa thấy thông báo mời thầu” có thể là đã mời rồi mà phần mềm chưa nối được: mở kế hoạch trên e-GP để xem cho chắc.' });
  return out;
}

const SPANS = { 90: '3 tháng gần đây', 180: '6 tháng gần đây', 365: '1 năm gần đây', 730: '2 năm gần đây', 1825: '5 năm gần đây' };
const spanText = (days) => SPANS[days] || `${vn(days)} ngày gần đây`;
/** Tóm tắt điều đang tìm, một dòng: “hồ chứa” · Tỉnh Lâm Đồng · Xây lắp · kế hoạch 12 tháng gần đây. */
export function scopeText(criteria = {}) {
  const span = !criteria.days || criteria.older ? 'mọi thời gian' : `${criteria.results ? '' : 'kế hoạch '}${spanText(criteria.days)}`;
  const code = criteria.notice || criteria.code;
  return [code || phrasesText(criteria), code ? '' : criteria.locals?.length ? `ưu tiên ${criteria.locals.join(', ')}` : '', code ? '' : criteria.province || 'cả nước', !code && criteria.category && categoryLabel(criteria.category), code ? '' : span].filter(Boolean).join(' · ');
}

/** Bảng các câu đã hỏi e-GP: để người dùng (và người hỗ trợ) thấy đúng việc đã làm. */
export function stepTable(job) {
  const kind = { sharp: 'hỏi đúng dấu', spread: 'cụm hay gặp', full: 'đọc tiếp', older: 'mọi năm', extra: 'cả nước' }, place = { owned: 'các chủ đầu tư của tỉnh' }, state = { OK: 'Xong', FAIL: 'Lỗi', PART: 'Nhận thiếu', STOP: 'Đã dừng', SKIP: 'Chưa làm', RUN: 'Đang hỏi', WAIT: 'Chờ' };
  const verdict = { ok: 'Tin được', broken: 'e-GP không hiểu cách hỏi này', doubt: 'Chưa chắc', unproven: 'Chưa chắc', weak: 'e-GP không phân biệt dấu ở câu này', same: 'e-GP không phân biệt dấu ở câu này' };
  // Chữ người dùng gõ khác với cách hiểu ("công trình hồ chứa kè lâm đồng" → hồ chứa, kè): ghi cả hai để thấy phần mềm hiểu đúng chưa.
  const c = job?.criteria || {}, read = c.typed && c.typed !== c.words ? `<p class="small">Đã gõ “${esc(c.typed)}”, hiểu là ${esc(phrasesText(c) || c.words)}${c.province ? ` ở ${esc(c.province)}` : ''}.</p>` : '';
  return `${read}<table><thead><tr><th>Câu hỏi gửi e-GP</th><th>e-GP báo có</th><th>Đã đọc</th><th>Giữ lại</th><th>Tình trạng</th></tr></thead><tbody>${(job?.steps || []).map((row) => `<tr><td>${esc(STEP_LABEL[row.step] || row.step)}${row.phrase ? `: “${esc(row.phrase)}”` : row.codes ? ` (${vn(row.codes)} ${row.step === 'owners' ? 'mã đơn vị' : 'mã kế hoạch'})` : ''}${kind[row.kind] ? ` <span class="muted">· ${kind[row.kind]}</span>` : ''}${place[row.place] ? ` <span class="muted">· ${place[row.place]}</span>` : ''}${row.wide && row.kind === 'quick' ? ` <span class="muted">· tìm kèm “${esc(row.wide)}”</span>` : ''}</td><td class="num">${row.total === null || row.total === undefined ? '—' : vn(row.total)}</td><td class="num">${vn(row.got)}</td><td class="num">${vn(row.kept)}</td><td>${esc([state[row.status] || row.status, verdict[row.verdict], row.capped && row.kind !== 'quick' ? 'còn chưa đọc hết' : '', row.why].filter(Boolean).join(' · '))}</td></tr>`).join('')}</tbody></table>`;
}

/** Bản ghi e-GP trả về mà không khớp, gom theo lý do. Đúng từ mà khác tỉnh, thời gian, loại gói đứng trước; trùng chữ không dấu đứng sau. */
export function droppedHtml(list = []) {
  const rows = [...list].sort((a, b) => Number(a.type === 'noise') - Number(b.type === 'noise')), reasons = new Map();
  for (const row of rows) reasons.set(row.why, (reasons.get(row.why) || 0) + 1);
  return `<div class="chips">${[...reasons].sort((a, b) => b[1] - a[1]).map(([why, count]) => `<span class="pill">${esc(why)}: ${vn(count)}</span>`).join('')}</div><div class="drop-rows">${rows.map((row) => `<div class="drop-row"><div class="grow"><b>${esc(row.name)}</b><small class="muted">${esc([row.code, row.project && row.project !== row.name ? row.project : '', row.investor].filter(Boolean).join(' · '))}</small></div><span class="tag tag-drop">${esc(row.why)}</span></div>`).join('')}</div>`;
}
