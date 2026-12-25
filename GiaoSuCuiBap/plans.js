import { initInvestorInput, readInvestorInput } from './investor-input.js';
/* Giáo Sư Cùi Bắp — plans.js
 * Tra cứu KẾ HOẠCH LỰA CHỌN NHÀ THẦU theo chủ đầu tư / tỉnh / xã · phường.
 *
 * Tiêu chí địa bàn/chủ đầu tư gửi đến e-GP; loại gói thầu đối chiếu từng
 * gói trong kế hoạch. Nhóm tư vấn chuyên môn được nhận diện từ tên gói.
 */

import { coverageText } from './lib/match-gate.js';
import { hardFilterReason } from './lib/hard-filter.js';
import { safeSource, billionInput, billionText, validateCriteria } from './lib/workspace.js';
import { markHtml, wordsOf } from './lib/text-match.js';
import { readKeyword, keywordMarks } from './lib/keyword-any.js';
import { attachKeywordNote } from './lib/exclude-note.js';
import { moneyShort, moneyTile } from './lib/nl-query.js';
import { formatMoney, formatDate } from './lib/core.js';
import { icon } from './lib/icons.js';
import { TENDER_CATEGORIES, normalizeCategory, categoryLabel } from './lib/tender-categories.js';
import { createWardPicker } from './ward-picker.js';
import { dedupeKhlcnt, summarizeKhlcnt, khlcntDateRange, isUnreadKhlcntPlan, planPriceFacts, buildKhlcntDetailUrl } from './lib/khlcnt.js';
import { pageSize } from './lib/device.js';
import { pagedList } from './lib/paged-list.js';
import { enterToSearch } from './lib/enter-search.js';

const $ = (id) => document.getElementById(id);
initInvestorInput($('investor'));
const send = async (type, payload = {}) => { try { return await chrome.runtime.sendMessage({ type, payload }); } catch(e) { return {ok:false,message:'Không kết nối được tiện ích: '+e.message}; } };
/** Nhắc ngay dưới ô từ khoá khi chữ đang gõ sẽ bỏ sót ("hồ chứa, kênh mương", "kênh mương"). */
const noteKeyword = attachKeywordNote($('keyword'));
const wardPicker=createWardPicker({send,province:$('province'),ward:$('ward'),list:$('ward-list'),hint:$('ward-hint'),investor:$('investor')});

let POLL = null;
let LOOKUP = null;
let criteriaRestored = false, starting = false, refreshing = false;
let stateRevision = null, renderedView = null;
/* Mỗi lúc chỉ dựng một trang kế hoạch (lib/paged-list.js): dựng cả lượt trước lên màn hình là thứ làm trang này treo máy.
   Cũng là số kế hoạch phần mềm tự đọc giá sau một lượt tra — đúng phần người dùng đang nhìn thấy (bản Safari tối đa 10). */
const PAGE_SIZE = pageSize(20, 10);
let restored = true;                       // kết quả đang hiện là của lượt trước, chưa bấm gì từ lúc mở trang
let unreadKeys = [], unreadPriced = false;                       // các kế hoạch khớp nhưng chưa đọc giá từng gói, mới nhất trước
const dirtyCriteria = new Set();
const planCriteriaFields = ['investor', 'province', 'ward', 'keyword', 'category', 'minPrice', 'period', 'fromDate', 'toDate'];

function esc(x) {
  return String(x ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function show(el, on) { el.classList.toggle('hidden', !on); }
$('category').innerHTML = TENDER_CATEGORIES.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');
for (const key of planCriteriaFields) {
  for (const event of ['input', 'change']) $(key).addEventListener(event, () => dirtyCriteria.add(key));
}
function alertBox(html, kind) {
  const box = $('alert');
  box.className = `notice ${kind === 'error' ? 'error' : kind === 'ok' ? 'ok' : ''}`;
  box.textContent = String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  show(box, Boolean(html));
}

function isCapped(lookup) {
  const seen = Number(lookup && lookup.serverCount) || 0;
  const total = Number(lookup && lookup.totalElements) || 0;
  return Boolean(lookup && (lookup.capped || (total > 0 && seen > 0 && seen < total)));
}

/** Từ khoá chỉ có một chữ (kè, cống, hồ…): e-GP so không dấu nên trả về rất nhiều thứ lẫn. */
const loneWord = (criteria) => readKeyword(criteria?.keyword).list.find((phrase) => wordsOf(phrase).length === 1) || '';

function isIncomplete(lookup) {
  return Boolean(lookup && (lookup.status === 'PARTIAL' || lookup.partial || lookup.cancelled || isCapped(lookup)));
}

/* --------------------------------------------------------------------------
 *  Ô CHỌN TỈNH VÀ XÃ/PHƯỜNG
 *
 *  Danh sách lấy từ chính e-GP rồi ghi nhớ (xem lib/areas.js), thay cho bảng
 *  chép cứng trước đây: cả nước có 4.055 xã/phường, chép tay vào mã nguồn thì
 *  vừa phình vừa lạc hậu ngay lần điều chỉnh địa giới kế tiếp.
 *
 *  Danh sách xã/phường của một tỉnh gồm CẢ tên mới và tên huyện/xã cũ, vì hồ
 *  sơ đăng trước 1/7/2025 vẫn ghi tên cũ.
 * ------------------------------------------------------------------------ */

function fillDatalist(id, names) {
  $(id).innerHTML = (names || []).map((n) => `<option value="${esc(n)}">`).join('');
}

async function loadProvinceOptions() {
  const res = await send('AREA_OPTIONS', {});
  if (!res || res.ok === false) {
    $('ward-hint').textContent = 'Danh mục địa bàn chưa tải được; vẫn tra cứu được theo từ khoá hoặc chủ đầu tư.';   // không in lỗi gốc của trình duyệt ("Failed to fetch")
    return;
  }
  fillDatalist('province-list', res.provinces);
  if (!$('province').value.trim()) $('ward-hint').textContent = 'Chọn tỉnh trước; có cả Ban QLDA';
}

async function loadWardOptions() {
  return wardPicker.load();
}

$('province').addEventListener('change',()=>{wardPicker.clear();loadWardOptions();});
$('province').addEventListener('blur', loadWardOptions);
loadProvinceOptions();

/* ------------------------------------------------------------------ */

/* ---------------------------------------------------------------------------
 *  KHOẢNG THỜI GIAN
 *
 *  Người dùng chọn địa bàn rồi vẫn nhận kế hoạch của năm cũ lẫn vào, và mỗi
 *  lượt tra phải xét hàng trăm kế hoạch mới lấy được phần đầu. Khoanh theo
 *  ngày vừa cắt đúng thứ cần, vừa giảm hẳn khối lượng phải tải.
 *
 *  Mốc đối chiếu là NGÀY PHÊ DUYỆT — đúng ngày hiển thị trên mỗi thẻ kết quả.
 * ------------------------------------------------------------------------- */

/** Quy lựa chọn trên giao diện thành tiêu chí gửi xuống tầng nền. */
function dateCriteria() {
  const v = $('period').value;
  if (v === 'custom') {
    return { fromDate: $('fromDate').value, toDate: $('toDate').value, days: 0 };
  }
  return { fromDate: '', toDate: '', days: Number(v) || 0 };
}

/** Hai ô ngày chỉ hiện khi chọn "Tự chọn khoảng ngày". */
function syncDateRange() {
  const custom = $('period').value === 'custom';
  show($('dateRange'), custom);
  show($('dateRange2'), custom);
  if (custom && !$('fromDate').value && !$('toDate').value) {
    const iso = (d) => new Date(d.getTime() + 7 * 3600000).toISOString().slice(0, 10);
    const now = new Date();
    $('toDate').value = iso(now);
    $('fromDate').value = iso(new Date(now.getTime() - 90 * 86400000));
  }
}
$('period').title = 'Khoảng thời gian đối chiếu theo ngày phê duyệt. Kết quả xếp ngày phê duyệt mới nhất trước; ngày đăng tải không thay thế ngày phê duyệt.';
$('period').addEventListener('change', syncDateRange);
syncDateRange();

function dateScopeText(criteria = {}) {
  const range = criteria.dateRange || khlcntDateRange(criteria);
  if (!range) return 'Ngày phê duyệt: không giới hạn · Mới nhất trước.';
  const day = stamp => new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(stamp));
  const from = range.from > -8640000000000000 ? day(range.from) : 'không giới hạn';
  const to = range.to < 8640000000000000 ? day(range.to) : 'không giới hạn';
  return `Ngày phê duyệt: ${from} – ${to} · Mới nhất trước.`;
}

/** Đã có đủ danh sách, đang đọc giá từng gói: việc phụ, không khoá nút Tra cứu — bấm lượt mới thì nền tự nhường. */
const readingPrices = (lookup) => Boolean(lookup && lookup.status === 'RUNNING' && lookup.listFinished);

async function start() {
  if(starting || (LOOKUP?.status==='RUNNING'&&!readingPrices(LOOKUP)))return;
  const areaCriteria=wardPicker.read();
  if(!$('ward').checkValidity()){$('ward').reportValidity();return;}
  if(!readInvestorInput($('investor')))return;
  const minPrice=billionInput($('minPrice').value),price=validateCriteria({keyword:'giá',minPrice});
  if(!price.ok){alertBox(esc(price.message),'error');$('minPrice').focus();return;}
  starting=true;$('go').disabled=true;
  const payload = {
    investor: $('investor').value.trim(),
    province: $('province').value.trim(),
    ...areaCriteria,
    keyword: $('keyword').value.trim(),
    category: normalizeCategory($('category').value), minPrice,
    ...dateCriteria(),
    detailLimit: PAGE_SIZE, detailWhileOpen: true
  };
  alertBox('', null);
  stateRevision = null; renderedView = null; restored = false;
  show($('summary'), false);
  show($('last-run'), false);
  show($('detail-bar'), false);
  plansList.set([], 'dang-tra');
  show($('only-wrap'), false);show($('csv'), false);
  show($('progress'), true);
  $('progress-text').textContent = 'Đang tra cứu kế hoạch trên e-GP theo tiêu chí đã chọn…';

  const res = await send('PLAN_LOOKUP', payload);
  starting=false;$('go').disabled=Boolean(res?.ok);
  if (!res || res.ok === false) {
    show($('progress'), false);
    alertBox(esc((res && res.message) || 'Không bắt đầu được lượt tra cứu.'), 'error');
    return;
  }
  startPolling();
}

function startPolling() { if (POLL) clearInterval(POLL); POLL = setInterval(refresh, 1000); return refresh(); }
function stopPolling() { if (POLL) clearInterval(POLL); POLL = null; }

async function refresh() {
  if(refreshing)return;
  refreshing=true;
  try {
  const state = await send('GET_PLAN_STATE', { revision: stateRevision });
  if (!state || !state.ok) return;
  if (state.unchanged) return;
  stateRevision = state.revision ?? null;
  LOOKUP = state.lookup;
  if (!LOOKUP) { show($('progress'), false); return; }
  // Restore once on reopening. Polling must not undo edits or refill a cleared selector.
  if (!criteriaRestored) {
    criteriaRestored = true;
    const c = LOOKUP.criteria || {};
    if(!dirtyCriteria.has('ward')&&!dirtyCriteria.has('province'))wardPicker.set(c.wardIdentities);
    for (const key of ['investor', 'province', 'ward', 'keyword', 'category']) {
      if (!dirtyCriteria.has(key)) $(key).value = key === 'category' ? normalizeCategory(c[key]) : (c[key] || '');
    }
    noteKeyword();
    if (!dirtyCriteria.has('minPrice')) $('minPrice').value = billionText(c.minPrice);
    if (!['period', 'fromDate', 'toDate'].some((key) => dirtyCriteria.has(key))) {
      $('period').value = c.fromDate || c.toDate ? 'custom' : String(c.days || '');
      $('fromDate').value = c.fromDate || '';
      $('toDate').value = c.toDate || '';
      syncDateRange();
    }
    if ($('province').value) loadWardOptions();
  }

  const running = LOOKUP.status === 'RUNNING', reading = readingPrices(LOOKUP);
  $('go').disabled=starting||(running&&!reading);
  show($('progress'), running&&!reading);
  if (running) {
    if(!POLL)POLL=setInterval(refresh,1000);
    $('progress-text').textContent = `${LOOKUP.huntId?'Bộ săn tự động đang chạy: ':''}${LOOKUP.message || 'Đang tra cứu…'}`;
  } else {
    stopPolling();
    $('stop').disabled = false;
    $('stop').textContent = 'Dừng';
  }

  showLastRun(running);
  if (LOOKUP.status === 'ERROR') {
    show($('detail-bar'), false);
    alertBox(`<b>Không tra cứu được.</b> ${esc(LOOKUP.message || '')}`, 'error');
    return;
  }
  // A message-only poll must not replace cards, reset selection or move focus.
  // Older workers still work: their small plan state is the fallback revision.
  const view = JSON.stringify([LOOKUP.id, stateRevision ?? LOOKUP, $('only').checked]);
  if (view !== renderedView) { render(); renderedView = view; }
  } finally { refreshing=false; }
}

/** Mở trang mà thấy ngay số liệu thì phải biết đó là của lượt nào, và không có gì đang chạy ngầm. */
function showLastRun(running) {
  const at = LOOKUP && (LOOKUP.finishedAt || LOOKUP.startedAt), on = Boolean(restored && !running && at);
  show($('last-run'), on);
  if (!on) return;
  const c = LOOKUP.criteria || {}, scope = [c.category && categoryLabel(c.category), c.investor, c.ward || c.province, c.keyword && `“${c.keyword}”`, Number(c.minPrice) > 0 && `có gói từ ${moneyShort(c.minPrice)}`].filter(Boolean).join(' · ');
  const when = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(at));
  $('last-run').textContent = `Kết quả ${LOOKUP.huntId ? 'của bộ săn tự động' : 'lượt tra trước'}${scope ? ` · ${scope}` : ''} · ${when}. Không có gì đang chạy; bấm Tra cứu để lấy mới.`;
}

/* ------------------------------------------------------------------ */

/** Các chữ cần tô đậm trong tên kế hoạch, dự án, gói thầu: đúng những gì người dùng gõ ở ô Từ khoá. */
let markedFor = null, marked = [];
function searchWords() {
  const typed = String(LOOKUP?.criteria?.keyword || '');
  if (typed !== markedFor) { markedFor = typed; marked = keywordMarks(typed); }
  return marked;
}
/** Danh sách e-GP ghi đủ các mức giá nhưng không nói mức nào của gói nào: nói thẳng như vậy, không đoán. */
function listedPrices(p) {
  const values = p.listPrice?.values || [];
  if (values.length < 2) return '';
  const shown = values.slice(0, 12).map((value) => esc(moneyShort(value) || '0 đ')).join(' · ');
  return `<div class="muted small plan-prices">Các mức giá e-GP ghi cho kế hoạch này: ${shown}${values.length > 12 ? ` và ${values.length - 12} mức nữa` : ''}. Muốn biết mức nào của gói nào thì bấm “Đọc giá từng gói”.</div>`;
}

function planCard(p) {
  const pkgs = p.packages || [];
  const unread = isUnreadKhlcntPlan(p, LOOKUP?.criteria);
  const source=safeSource(p.detailUrl);
  const matchedOnly = Boolean(p.categoryFiltered || p.localCriteriaFiltered);
  const insufficient = p.filterState === 'INSUFFICIENT';
  const totalPackages = Number(p.originalPackageCount ?? p.packageCount ?? pkgs.length);
  const knownPrices = pkgs.length > 0 && pkgs.every(pkg => pkg.price !== null && pkg.price !== undefined && Number.isFinite(Number(pkg.price)) && !pkg.priceBindingPending);
  const money = planPriceFacts(p), words = searchWords();
  const packageSummary = unread ? `${totalPackages || pkgs.length} gói`
    : insufficient ? `${pkgs.length}/${totalPackages} gói cần đối chiếu`
      : matchedOnly ? `${pkgs.length}/${totalPackages} gói khớp` : `${p.packageCount} gói`;
  const table = pkgs.length
    ? `<table>
        <thead><tr><th style="width:44px">STT</th><th>${unread ? 'Gói thầu trong kế hoạch' : insufficient ? 'Gói thầu chưa đủ dữ liệu đối chiếu' : matchedOnly ? 'Gói thầu khớp tiêu chí đã chọn' : 'Gói thầu trong kế hoạch'}</th><th style="width:170px">Giá gói thầu</th></tr></thead>
        <tbody>${pkgs.map((g, i) => `
          <tr><td class="num">${i + 1}</td><td>${markHtml(g.name, words)}</td>
          <td class="num">${unread && (g.price == null || g.priceBindingPending) ? '<span class="muted">chưa đọc</span>' : esc(formatMoney(g.price))}</td></tr>`).join('')}</tbody>
       </table>${unread ? listedPrices(p) : ''}`
    : '<div class="muted small" style="padding:10px 13px">Kế hoạch này chưa liệt kê gói thầu trong dữ liệu công khai.</div>';

  // Những con số cần nhìn đầu tiên xếp thành một hàng ô, số đúng từng đồng nằm ở lời nhắc của ô (4.27.0).
  const facts = unread && money.source === 'list'
    ? [['Tổng giá các gói', moneyShort(money.total) || '0 đ', formatMoney(money.total)], ['Gói lớn nhất', moneyShort(money.max) || '0 đ', formatMoney(money.max)]]
    : [[matchedOnly ? 'Giá các gói khớp' : 'Tổng giá các gói', knownPrices ? moneyShort(p.totalPackagePrice) || '0 đ' : 'chưa đủ dữ liệu giá', knownPrices ? formatMoney(p.totalPackagePrice) : '']];
  if (p.investTotal) facts.push(['Tổng mức đầu tư', moneyShort(p.investTotal) || '0 đ', formatMoney(p.investTotal)]);
  facts.push(['Phê duyệt', formatDate(p.decisionDate), ''], ['Gói thầu', packageSummary, '']);
  const kind = [p.planTypeLabel, (p.fields || []).join(', ')].filter(Boolean).join(' · ');
  return `
    <div class="plan">
      <header>
        <div class="plan-top"><span class="code">${esc(p.planNoStand)}</span>${p.hasUnannounced ? '<span class="tag tag-new">Còn gói chưa mời thầu</span>' : ''}${unread ? `<span class="tag tag-unread">${money.source === 'list' ? 'Có tổng giá, chưa đọc từng gói' : 'Chưa đọc giá từng gói'}</span>` : insufficient ? `<span class="tag tag-wait">Chưa đủ dữ liệu: ${esc(hardFilterReason({ reason: p.filterReason, state: p.filterState }))}</span>` : ''}${kind ? `<span class="plan-kind">${esc(kind)}</span>` : ''}</div>
        <h3>${source ? `<a class="link" href="${esc(source)}" target="_blank" rel="noopener">${markHtml(p.name, words)} ↗</a>` : markHtml(p.name, words)}</h3>
        ${p.projectName ? `<div class="muted small plan-line">${icon('archive', 14)}<span>Dự án: ${markHtml(p.projectName, words)}</span></div>` : ''}
        <div class="muted small plan-line">${icon('building', 14)}<span>${esc(p.investorName || '—')}${p.investorCode ? ` (${esc(p.investorCode)})` : ''}</span></div>
        <div class="muted small plan-line">${icon('pin', 14)}<span>${esc(p.location || '—')}</span></div>
        <dl class="plan-facts">${facts.map(([label, value, full]) => `<div${full ? ` title="${esc(full)}"` : ''}><dt>${esc(label)}</dt><dd>${esc(value || '—')}</dd></div>`).join('')}</dl>
        ${p.detailReadError ? `<div class="muted small plan-error">Chi tiết chưa đọc được: ${esc(p.detailReadError)}</div>` : ''}
        ${unread || p.detailReadError ? `<button class="btn light read-one" type="button" data-read="${esc(p.key)}"${LOOKUP?.status === 'RUNNING' ? ' disabled' : ''}>${p.detailReadError ? 'Đọc lại chi tiết' : 'Đọc giá từng gói'}</button>` : ''}
      </header>
      ${table}
    </div>`;
}

const planNotice = (text) => `<div class="notice" style="margin-top:12px">${text}</div>`;
const plansList = pagedList({ host: $('list'), tools: $('list-tools'), nav: $('list-pages'), size: PAGE_SIZE, noun: 'kế hoạch', row: planCard, onShow: () => detailBar(),
  empty: () => (!LOOKUP || starting ? '' : planNotice($('only').checked ? 'Không có kế hoạch khớp nào còn gói chưa đăng thông báo mời thầu.'
    : LOOKUP.status === 'RUNNING' && !readingPrices(LOOKUP) ? 'Đang chờ kế hoạch khớp tiêu chí…' : 'Chưa có kế hoạch khớp đầy đủ tiêu chí trong dữ liệu đã nhận.')) });
const lackingList = pagedList({ host: $('insufficient-list'), nav: $('insufficient-pages'), size: PAGE_SIZE, noun: 'kế hoạch', row: planCard });
let lacking = [];
/** Nhóm chưa đủ dữ liệu nằm trong một khung gập: mở ra mới dựng. */
function drawLacking() { if ($('insufficient-wrap').open !== false) lackingList.set(lacking, LOOKUP?.id); }
$('insufficient-wrap').addEventListener('toggle', drawLacking);

/* --------------------------------------------------------------------------
 *  GIÁ TỪNG GÓI — đọc theo yêu cầu (4.25.6)
 *
 *  Danh sách của e-GP ghi đủ các mức giá nhưng không nói mức nào của gói nào (4.26.0: tổng giá và gói lớn nhất lấy ngay từ đó).
 *  Giá của đúng từng gói nằm ở trang chi tiết của từng kế hoạch, mỗi trang mất vài giây. Trước đây phần mềm tự mở tới 200 trang
 *  như vậy sau mỗi lượt tra, trên iPad là màn hình đứng nhiều phút. Nay chỉ tự đọc các kế hoạch mới nhất; phần còn lại người dùng
 *  bấm: một kế hoạch, cả trang đang xem, hoặc đọc hết.
 * ------------------------------------------------------------------------ */
const READ_MOST = 200;
function minutes(count, pace) {
  if (!(pace > 0) || !count) return '';
  const total = count * pace / 60000;
  return total < 1 ? ', chưa tới 1 phút' : `, khoảng ${Math.round(total)} phút`;
}
function detailBar() {
  const reading = readingPrices(LOOKUP), left = unreadKeys.length;
  show($('detail-bar'), Boolean(LOOKUP) && !starting && (reading || (left > 0 && LOOKUP.status !== 'RUNNING')));
  show($('detail-spin'), reading); show($('read-stop'), reading);
  if (reading) {
    const done = (Number(LOOKUP.detailRead) || 0) + (Number(LOOKUP.detailFailed) || 0), total = Number(LOOKUP.detailTotal) || 0;
    const pace = done && LOOKUP.detailStartedAt ? (Date.now() - Date.parse(LOOKUP.detailStartedAt)) / done : 0;
    $('detail-text').textContent = `${LOOKUP.huntId ? 'Bộ săn tự động đang' : 'Đang'} đọc giá từng gói trên e-GP: ${done}/${total} kế hoạch${done ? minutes(total - done, pace).replace(', ', ' · còn ') : ''}. Danh sách đã đủ, bạn cứ xem hoặc tra lượt khác.`;
    $('read-stop').disabled = false;
    show($('read-page'), false); show($('read-all'), false);
    return;
  }
  const known = new Set(unreadKeys), here = plansList.visible.filter((p) => known.has(p.key)).length, most = Math.min(left, READ_MOST), pace = Number(LOOKUP?.detailPace) || 0;
  $('detail-text').textContent = unreadPriced ? `Đã có tổng giá và gói lớn nhất ngay từ danh sách. Còn ${left} kế hoạch chưa đọc giá của đúng từng gói (e-GP để ở trang chi tiết).`
    : `Còn ${left} kế hoạch chưa đọc giá từng gói (e-GP để giá ở trang chi tiết). Chưa cộng vào tổng giá.`;
  show($('read-page'), here > 0 && here < left);
  $('read-page').textContent = `Đọc giá trang này (${here}${minutes(here, pace)})`;
  show($('read-all'), left > 0);
  $('read-all').textContent = `${left > READ_MOST ? `Đọc ${most} kế hoạch mới nhất` : left === here ? 'Đọc giá các kế hoạch này' : 'Đọc hết'} (${most}${minutes(most, pace)})`;
}
let asking = false;
/** Gửi yêu cầu đọc giá; trả true khi nền đã nhận. Chạm hai lần liền thì chỉ gửi một yêu cầu. */
async function readPrices(keys) {
  if (asking || !LOOKUP || !keys.length) return false;
  asking = true; restored = false;
  try {
    const reply = await send('PLAN_DETAIL_MORE', { id: LOOKUP.id, keys });
    if (!reply || reply.ok === false) { alertBox(esc((reply && reply.message) || 'Không bắt đầu đọc được.'), 'error'); return false; }
    await startPolling();
    return true;
  } finally { asking = false; }
}
$('read-page').addEventListener('click', () => { const known = new Set(unreadKeys); void readPrices(plansList.visible.map((p) => p.key).filter((key) => known.has(key))); });
$('read-all').addEventListener('click', () => readPrices(unreadKeys.slice(0, READ_MOST)));
$('read-stop').addEventListener('click', async () => { $('read-stop').disabled = true; await send('PLAN_DETAIL_PAUSE'); await refresh(); });
for (const id of ['list', 'insufficient-list']) $(id).addEventListener('click', async (event) => {
  const button = event.target?.closest?.('[data-read]');
  if (!button || button.disabled) return;
  const label = button.textContent;
  button.disabled = true; button.textContent = 'Đang đọc…';
  // Nền từ chối (đang có lượt khác chạy…) thì danh sách không đổi nên không vẽ lại: tự trả nút về như cũ để còn bấm lại được.
  if (!(await readPrices([button.dataset.read]))) { button.disabled = false; button.textContent = label; }
});

/* KẾ HOẠCH BỊ LOẠI (4.26.0): e-GP trả về mà phần mềm xếp ngoài tiêu chí. Cho xem từng cái kèm lý do; mở khung ra mới dựng. */
function drawDropped() {
  const rows = LOOKUP?.droppedPlans || [], total = Number(LOOKUP?.outOfRangeCount) || rows.length, box = $('dropped-wrap');
  show(box, rows.length > 0);
  if (!rows.length) return;
  $('dropped-title').textContent = `${total} kế hoạch e-GP trả về nhưng không khớp tiêu chí: xem vì sao`;
  if (box.open === false) return;
  const groups = new Map();
  for (const row of rows) { const why = hardFilterReason({ reason: row.filterReason, state: 'OUT_OF_RANGE', word: row.filterWord }); groups.set(why, (groups.get(why) || 0) + 1); }
  $('dropped-note').textContent = `Thấy kế hoạch cần tìm nằm ở đây thì bỏ bớt tiêu chí tương ứng rồi tra lại.${total > rows.length ? ` Đang hiện ${rows.length} kế hoạch đầu.` : ''}`;
  $('dropped-reasons').innerHTML = [...groups].sort((a, b) => b[1] - a[1]).map(([why, count]) => `<span class="pill">${esc(why)}: ${count}</span>`).join('');
  $('dropped-list').innerHTML = rows.map((row) => { const url = row.sourceId ? safeSource(buildKhlcntDetailUrl({ id: row.sourceId, planNo: row.planNo })) : '';
    return `<div class="drop-row"><div class="grow">${url ? `<a class="link" href="${esc(url)}" target="_blank" rel="noopener">${esc(row.name)} ↗</a>` : `<b>${esc(row.name)}</b>`}<small class="muted">${esc([row.planNoStand, row.investorName, row.decisionDate && `phê duyệt ${formatDate(row.decisionDate)}`].filter(Boolean).join(' · '))}</small></div><span class="tag tag-drop">${esc(hardFilterReason({ reason: row.filterReason, state: 'OUT_OF_RANGE', word: row.filterWord }))}</span></div>`; }).join('');
}
$('dropped-wrap').addEventListener('toggle', drawDropped);

function render() {
  const matched = dedupeKhlcnt(LOOKUP.plans || []);
  const running = LOOKUP.status === 'RUNNING';
  /* Ba nhóm: đã đối chiếu đủ; khớp mọi điều biết được từ danh sách nhưng CHƯA ĐỌC giá từng gói (nằm chung danh sách, có nhãn, không
     cộng vào tổng giá); và thiếu dữ liệu thật (ngày, địa bàn, trang chi tiết đọc không được…) ở khung riêng phía dưới. */
  const have = new Set(matched.map((p) => p.key)), rest = dedupeKhlcnt(LOOKUP.insufficientPlans || []);
  const unread = rest.filter((p) => !have.has(p.key) && isUnreadKhlcntPlan(p, LOOKUP.criteria)), unreadSet = new Set(unread);
  const plans = unread.length ? dedupeKhlcnt([...matched, ...unread]) : matched;
  unreadKeys = unread.map((p) => p.key); unreadPriced = unread.length > 0 && unread.every((p) => p.listPrice);
  // Each acknowledged page is already gated. Show its matching rows and
  // totals immediately while retaining the explicit incomplete coverage.
  const s = LOOKUP.summary || (running || plans.length ? summarizeKhlcnt(matched) : null);
  const shown = unread.length ? summarizeKhlcnt(plans) : s;
  const incomplete = isIncomplete(LOOKUP);
  const category = normalizeCategory(LOOKUP.criteria?.category);
  const matchedOnly = Boolean(category)||(LOOKUP.plans||[]).some(p=>p.localCriteriaFiltered);
  const unknownCategoryNote = matchedOnly && LOOKUP.categoryUnknownPackages
    ? `${LOOKUP.categoryUnknownPackages} gói chưa đủ thông tin để xác định loại, chưa được tính vào kết quả lọc.`
    : '';

  const insufficient=rest.filter((p)=>!unreadSet.has(p));
  show($('insufficient-wrap'),insufficient.length>0);
  $('insufficient-title').textContent=`${insufficient.length} kế hoạch chưa đủ dữ liệu đối chiếu`;
  lacking=insufficient;drawLacking();drawDropped();
  $('csv').disabled=!plans.length;

  /* Bỏ hẳn cảnh báo "không đặt được tiêu chí". Cảnh báo đó có từ thời tiện ích
     điều khiển biểu mẫu e-GP; nay mọi tiêu chí đều đi thẳng vào truy vấn nên
     `applied` luôn rỗng — giữ lại sẽ báo lỗi giả với MỌI lượt tra cứu. */
  const warnings = [dateScopeText(LOOKUP.criteria)];
  if(LOOKUP.legacyPlanDataNotice)warnings.push(esc(LOOKUP.legacyPlanDataNotice));
  // Kế hoạch chưa đọc giá vẫn là kế hoạch khớp: đếm chung với phần khớp, không gọi là "thiếu dữ liệu".
  if(LOOKUP.coverage)warnings.push(esc(unread.length?coverageText({...LOOKUP.coverage,match:(Number(LOOKUP.coverage.match)||0)+unread.length,insufficient:Math.max(0,(Number(LOOKUP.coverage.insufficient)||0)-unread.length)}):LOOKUP.coverage.text||coverageText(LOOKUP.coverage)));
  if(LOOKUP.dateUnknown)warnings.push(`${LOOKUP.dateUnknown} kế hoạch thiếu ngày phê duyệt; chưa tính là khớp khoảng ngày.`);
  if(insufficient.length)warnings.push(`Có ${insufficient.length} kế hoạch chưa đủ dữ liệu trong nhóm riêng phía dưới.`);
  if(!plans.length && LOOKUP.status!=='RUNNING')warnings.push(`Không có kế hoạch khớp đầy đủ tiêu chí trong dữ liệu đã nhận.${(LOOKUP.droppedPlans||[]).length?' Mở khung “kế hoạch e-GP trả về nhưng không khớp” phía dưới để xem vì sao.':' Kiểm tra phần đối soát và nhóm chưa đủ dữ liệu trước khi nới điều kiện.'}`);
  if (unknownCategoryNote) warnings.push(esc(unknownCategoryNote));
  // Đã lấy đủ danh sách, chỉ còn kế hoạch chưa đọc giá: khung "chưa đọc giá" phía dưới nói rõ, không phải "dữ liệu chưa đầy đủ".
  const onlyUnread = unread.length > 0 && LOOKUP.listFinished && LOOKUP.listPartial === false && !Number(LOOKUP.detailFailed) && !insufficient.some((p) => p.detailReadError);
  if (incomplete && !onlyUnread) {
    const detail = LOOKUP.cancelled ? (LOOKUP.listFinished ? 'Đã dừng đọc giá từng gói; danh sách kế hoạch vẫn đủ.' : 'Lượt tra cứu đã dừng giữa chừng.')
      : LOOKUP.legacyPlanDataReviewRequired ? 'Bản lưu cũ cần tra lại để đối chiếu giá từng gói; các giá chưa xác minh không được tính vào kết quả.'
      : Number(LOOKUP.detailFailed) > 0 ? `Có ${LOOKUP.detailFailed} kế hoạch chưa đối chiếu được bảng gói thầu; xem lý do trong từng kế hoạch.`
      : LOOKUP.detailCapped && !isCapped(LOOKUP) ? 'Còn kế hoạch chưa đọc được trang chi tiết.'
      : isCapped(LOOKUP) ? `Mới nhận ${LOOKUP.serverCount || plans.length}/${LOOKUP.totalElements || '?'} kế hoạch do đã chạm giới hạn trang.${loneWord(LOOKUP.criteria) ? ` Bỏ dấu đi thì “${loneWord(LOOKUP.criteria)}” trùng với nhiều chữ khác; trang Tìm theo từ gợi ý hỏi e-GP kỹ hơn cho loại từ này.` : ''}`
      : 'e-GP ngừng trả dữ liệu trước khi lấy hết các trang.';
    warnings.push(`<b>Dữ liệu chưa đầy đủ.</b> ${esc(detail)} Không dùng tổng số và tổng giá trị như toàn bộ phạm vi.`);
  }
  if ((LOOKUP.mismatched || []).length) {
    warnings.push(`<b>${LOOKUP.mismatched.length} kế hoạch</b> e-GP trả về nhưng không khớp hoàn toàn tiêu chí bạn nhập
      (${esc(LOOKUP.mismatched.slice(0, 5).join(', '))}${LOOKUP.mismatched.length > 5 ? '…' : ''}).
      Thường do e-GP tính cả địa bàn trước sáp nhập.`);
  }
  if (LOOKUP.areaDropped) {
    warnings.push(`Đã bỏ <b>${LOOKUP.areaDropped}</b> kế hoạch lệch địa bàn sau khi tải về.`);
  }
  alertBox(warnings.join('<br><br>'), null);

  if (s) {
    show($('summary'), true);
    $('m-plan').textContent = shown.planCount;
    $('m-plan-sub').textContent = running && !readingPrices(LOOKUP) ? 'Đang cập nhật từng trang' : unread.length ? `${matched.length} đã đọc giá, ${unread.length} chưa đọc` : LOOKUP.totalElements ? `trong ${LOOKUP.totalElements} kế hoạch e-GP trả về` : '';
    $('m-pkg-title').textContent = matchedOnly ? 'Số gói khớp tiêu chí' : 'Tổng số gói thầu';
    // Chưa đọc hết từng gói thì lấy giá của danh sách e-GP: có ngay và đủ mọi kế hoạch, nhưng tính cả gói tư vấn, bảo hiểm… nên phải nói rõ.
    const byList = unread.length > 0 && shown.listPriced === shown.planCount && shown.listTotal > 0;
    $('m-val-title').textContent = byList ? 'Tổng giá mọi gói' : matchedOnly ? 'Tổng giá các gói khớp' : 'Tổng giá các gói';
    $('m-pkg').textContent = s.packageCount;
    $('m-pkg-sub').textContent = unread.length ? `trong ${matched.length} kế hoạch đã đọc giá` : matchedOnly
      ? `Trong ${plans.reduce((sum, p) => sum + Number(p.originalPackageCount ?? p.packageCount ?? 0), 0)} gói của các kế hoạch đang khớp`
      : (s.planCount ? `trung bình ${(s.packageCount / s.planCount).toFixed(1)} gói/kế hoạch` : '');
    const total = byList ? shown.listTotal : s.totalValue;
    $('m-val').textContent = moneyTile(total) || formatMoney(total);
    $('m-invest').textContent = byList ? `gói lớn nhất ${moneyShort(shown.listMax)}` : unread.length ? 'chỉ gồm các kế hoạch đã đọc giá' : shown.investTotal ? `tổng mức đầu tư ${moneyTile(shown.investTotal)}` : '';
    // Số đúng từng đồng và cách tính nằm ở một dòng dưới bốn ô (4.27.0): nhồi vào ô thì ô cao gấp đôi mà vẫn khó đọc.
    $('sum-note').textContent = [total ? `Tổng giá đủ từng đồng: ${formatMoney(total)}${byList ? `, lấy từ danh sách e-GP${matchedOnly ? ' nên gồm cả gói không khớp tiêu chí' : ''}` : ''}.` : '', byList && matchedOnly && s.totalValue ? `Riêng các gói khớp đã đọc giá: ${formatMoney(s.totalValue)}.` : '',
      shown.investTotal ? `Tổng mức đầu tư của các dự án này: ${formatMoney(shown.investTotal)}.` : ''].filter(Boolean).join(' ');
    $('m-new').textContent = shown.withUnannounced; $('m-new').classList.toggle('good', shown.withUnannounced > 0);

    const chips = (items) => (items || []).map((x) => `<span class="pill">${esc(x.name)} (${x.count})</span>`).join('') || '<span class="muted small">—</span>';
    $('by-investor').innerHTML = chips(shown.byInvestor);
    $('by-ward').innerHTML = chips(shown.byWard);
  }

  show($('only-wrap'), plans.length>0);show($('csv'), plans.length>0);
  plansList.set($('only').checked ? plans.filter((p) => p.hasUnannounced) : plans, `${LOOKUP.id}|${$('only').checked}`);
}

/* ------------------------------------------------------------------ */

$('go').addEventListener('click', start);
$('only').addEventListener('change', render);
$('stop').addEventListener('click', async () => {
  $('stop').disabled = true;
  $('stop').textContent = 'Đang dừng…';
  await send('CANCEL_PLAN_LOOKUP');
});
$('reset').addEventListener('click', async () => {
  criteriaRestored = true;
  ['investor', 'province', 'ward', 'keyword', 'category', 'minPrice', 'fromDate', 'toDate'].forEach((id) => { $(id).value = ''; dirtyCriteria.add(id); }); noteKeyword();
  $('period').value='';dirtyCriteria.add('period');syncDateRange();
  wardPicker.clear();
  $('ward-hint').textContent = 'Chọn tỉnh trước; có cả Ban QLDA';
  stopPolling();
  await send('CANCEL_PLAN_LOOKUP');
  await send('CLEAR_PLAN_LOOKUP');
  show($('progress'), false);
  show($('summary'), false);
  show($('only-wrap'), false);show($('csv'), false);show($('last-run'), false);
  LOOKUP=null;unreadKeys=[];plansList.set([],'xoa');stateRevision=null;renderedView=null;$('go').disabled=false;show($('insufficient-wrap'),false);show($('dropped-wrap'),false);
  alertBox('', null);
});
$('csv').addEventListener('click', async () => {
  const r = await send('EXPORT_PLANS_CSV',{onlyUnannounced:$('only').checked});
  if (r && r.ok === false) alertBox(esc(r.message || 'Không xuất được CSV.'), 'error');
});
// Enter chỉ tra cứu ở hai ô gõ tự do; ở ô tỉnh, xã/phường, loại gói thì Enter là chọn gợi ý (lib/enter-search.js).
for (const id of ['investor', 'keyword', 'minPrice']) enterToSearch($(id), start);

/* Dọn các lượt còn kẹt "đang chạy" từ phiên trước trước khi vẽ trạng thái.
   Không dọn thì trang hiện thanh tiến trình của một lượt đã chết —
   trông như phần mềm tự động chạy (xem reconcileStaleLookups). */
function openFromQuery(){
  const raw=String(new URLSearchParams(location.search).get('planNo')||'').trim();
  if(!/^PL\d{6,}(?:-\d{2})?$/i.test(raw))return false;
  criteriaRestored=true;
  for(const key of ['investor','province','ward','category','minPrice','fromDate','toDate']){$(key).value='';dirtyCriteria.add(key);}
  $('keyword').value=raw.toUpperCase();noteKeyword();$('period').value='';dirtyCriteria.add('keyword');dirtyCriteria.add('period');syncDateRange();
  void start();return true;
}
send('RECONCILE_LOOKUPS').then(()=>{if(!openFromQuery())refresh();}).catch(()=>{if(!openFromQuery())refresh();});
