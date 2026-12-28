import { renderInsufficientRecords } from './insufficient-records.js';
import { initInvestorInput, readInvestorInput } from './investor-input.js';
/* ============================================================================
 *  market.js — giao diện "Soi địa bàn"
 *
 *  Hiển thị quan hệ CHỦ ĐẦU TƯ ↔ NHÀ THẦU trên một xã/phường. Toàn bộ phép
 *  tính nằm ở lib/localmarket.js; tệp này chỉ vẽ.
 *
 *  Nguyên tắc trình bày: mọi tỷ lệ đều đi kèm CỠ MẪU, và chỉ số từ mẫu quá nhỏ
 *  bị làm mờ. Một tỷ lệ 100% từ 2 gói không được trông giống 100% từ 40 gói.
 * ========================================================================== */

import { createWardPicker } from './ward-picker.js';
import { pageSize } from './lib/device.js';
import { pagedTable } from './lib/paged-list.js';
import { enterToSearch } from './lib/enter-search.js';
import { moneyTile } from './lib/nl-query.js';
/** Số dòng mỗi trang của các bảng dài (lib/paged-list.js): một tỉnh có thể ra hàng nghìn cặp chủ đầu tư – nhà thầu. */
const ROWS = pageSize(50, 25);
const $ = (id) => document.getElementById(id);
initInvestorInput($('investor'));
const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, payload });
const wardPicker=createWardPicker({send,province:$('province'),ward:$('ward'),list:$('ward-list'),hint:$('ward-hint'),investor:$('investor')});

let POLL = null;
let SCAN = null;
let scopeRestored = false;
const dirtyScope = new Set();
for(const key of ['investor', 'province', 'ward'])for(const event of ['input','change'])$(key).addEventListener(event,()=>dirtyScope.add(key));
let TAB = 'pairs';

function esc(x) {
  return String(x ?? '').replace(/[&<>"']/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function show(el, on) { el.classList.toggle('hidden', !on); }
function money(v) {
  return Number.isFinite(Number(v)) && Number(v) > 0
    ? Number(v).toLocaleString('vi-VN') + ' đ' : '—';
}
function pct(v) {
  return v === null || v === undefined ? '—' : String(v).replace('.', ',') + '%';
}
function alertBox(html, kind) {
  const box = $('alert');
  box.className = `notice ${kind === 'error' ? 'error' : kind === 'ok' ? 'ok' : ''}`;
  box.textContent = String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  show(box, Boolean(html));
}

function isIncomplete(scan) {
  return Boolean(scan && (scan.status === 'PARTIAL' || scan.partial || scan.cancelled || scan.capped));
}

function incompleteBanner(scan) {
  if (!isIncomplete(scan)) return '';
  const reason = scan.capped
    ? 'Lượt tra cứu đã chạm giới hạn số trang.'
    : scan.cancelled
      ? 'Lượt tra cứu đã dừng giữa chừng.'
      : 'e-GP ngừng trả dữ liệu trước khi lấy hết các trang.';
  return `<b>Dữ liệu chưa đầy đủ.</b> ${reason} Các tỷ lệ và tín hiệu chỉ phản ánh phần dữ liệu đã nhận.`;
}

/* --------------------------------------------------------------------------
 *  Ô CHỌN ĐỊA BÀN — dùng chung nguồn với trang Kế hoạch LCNT
 * ------------------------------------------------------------------------ */

function fillDatalist(id, names) {
  $(id).innerHTML = (names || []).map((n) => `<option value="${esc(n)}">`).join('');
}

async function loadProvinces() {
  const res = await send('AREA_OPTIONS', {});
  if (!res || res.ok === false) {
    $('ward-hint').textContent = 'Danh mục địa bàn chưa tải được; vẫn soi được theo chủ đầu tư.';   // không in lỗi gốc của trình duyệt ("Failed to fetch")
    return;
  }
  fillDatalist('province-list', res.provinces);
  if (!$('province').value.trim()) $('ward-hint').textContent = 'Chọn tỉnh trước; có cả Ban QLDA';
}

async function loadWards() {
  return wardPicker.load();
}


/* --------------------------------------------------------------------------
 *  BỘ LỌC — tất cả đều do e-GP lọc phía máy chủ
 *
 *  Điểm quan trọng: mọi tiêu chí dưới đây đi thẳng vào truy vấn gửi lên e-GP,
 *  không phải lọc sau khi tải về. Nhờ vậy thu hẹp phạm vi làm lượt tra cứu
 *  NHANH THẬT chứ không chỉ hiện ít dòng hơn.
 * ------------------------------------------------------------------------ */

/** Năm sớm nhất còn dữ liệu trên e-GP. Trước mốc này gần như không có KQLCNT. */
const FIRST_YEAR = 2018;

function fillYears() {
  const now = new Date().getFullYear();
  const opts = ['<option value="">Không giới hạn</option>'];
  for (let y = now; y >= FIRST_YEAR; y--) opts.push(`<option value="${y}">${y}</option>`);
  $('fromYear').innerHTML = opts.join('');
  $('toYear').innerHTML = opts.join('');
}

const checked = (id) =>
  [...document.querySelectorAll(`#${id} input:checked`)].map((x) => x.value);

function readFilters() {
  return {
    fromYear: $('fromYear').value,
    toYear: $('toYear').value,
    minPrice: $('minPrice').value,
    maxPrice: $('maxPrice').value,
    online: $('online').value,
    fields: checked('fields'),
    forms: checked('forms')
  };
}

/** Mô tả bộ lọc đang bật, để người dùng thấy phạm vi mình vừa chọn. */
function describeFilters(f) {
  const bits = [];
  if (f.fromYear || f.toYear) bits.push(`năm ${f.fromYear || FIRST_YEAR}–${f.toYear || new Date().getFullYear()}`);
  if (f.minPrice || f.maxPrice) {
    const m = (v) => (v ? Number(v).toLocaleString('vi-VN') + ' đ' : '∞');
    bits.push(`giá ${m(f.minPrice)} – ${m(f.maxPrice)}`);
  }
  if (f.fields.length) bits.push(`${f.fields.length} lĩnh vực`);
  if (f.forms.length) bits.push(`${f.forms.length} hình thức`);
  if (f.online === '1') bits.push('qua mạng');
  if (f.online === '0') bits.push('không qua mạng');
  return bits.length ? `Bộ lọc bổ sung: ${bits.join(' · ')}` : 'Chưa dùng bộ lọc bổ sung.';
}

function refreshFilterNote() {
  $('filter-note').textContent = describeFilters(readFilters());
}

function clearFilters() {
  for (const id of ['fromYear', 'toYear', 'minPrice', 'maxPrice', 'online']) $(id).value = '';
  for (const x of document.querySelectorAll('.checks input')) x.checked = false;
  refreshFilterNote();
}

/* --------------------------------------------------------------------------
 *  CHẠY
 * ------------------------------------------------------------------------ */

async function start() {
  const areaCriteria=wardPicker.read();
  if(!$('ward').checkValidity()){$('ward').reportValidity();return;}
  if(!readInvestorInput($('investor')))return;
  const payload = { investor:$('investor').value, ...areaCriteria, province: $('province').value.trim(), ...readFilters() };
  alertBox('', null);
  renderInsufficientRecords($('insufficient-records'),null);
  show($('result'), false);
  show($('progress'), true);
  $('progress-text').textContent = 'Đang hỏi e-GP các gói thầu trên địa bàn này…';

  const res = await send('AREA_SCAN', payload);
  if (!res || res.ok === false) {
    show($('progress'), false);
    alertBox(esc((res && res.message) || 'Không bắt đầu được lượt soi.'), 'error');
    return;
  }
  startPolling();
}

function startPolling() {
  clearInterval(POLL);
  POLL = setInterval(refresh, 900);
}

let seenRevision = null;
async function refresh() {
  // Một lượt lớn nặng hơn chục MB. Hỏi mã phiên bản (vài chục byte) trước, có đổi mới đọc cả khối.
  const { areaScanViewRevision: revision } = await chrome.storage.local.get({ areaScanViewRevision: null });
  if (revision && revision === seenRevision) return;
  const state = await chrome.storage.local.get({ areaScan: null });
  seenRevision = revision;
  const scan = state.areaScan;
  renderInsufficientRecords($('insufficient-records'),scan);
  if (!scan) { show($('progress'), false); return; }
  SCAN = scan;
  if(!scopeRestored){
    scopeRestored=true;const c=scan.criteria||{};
    for(const key of ['investor', 'province', 'ward'])if(!dirtyScope.has(key))$(key).value=c[key]||'';
    if(!dirtyScope.has('ward')&&!dirtyScope.has('province'))wardPicker.set(c.wardIdentities);
  }


  if (scan.status === 'RUNNING') {
    show($('progress'), true);
    $('progress-text').textContent = scan.message || 'Đang tra cứu…';
    // Nếu chưa theo dõi thì bật ngay. Thiếu bước này, một lượt đang chạy thật
    // sẽ hiện thanh tiến trình ĐỨNG YÊN mãi, vì trang chỉ đọc trạng thái đúng
    // một lần lúc mở.
    if (!POLL) startPolling();
    return;
  }

  clearInterval(POLL);
  POLL = null;
  show($('progress'), false);

  if (scan.status === 'ERROR') { alertBox(esc(scan.message), 'error'); return; }
  if (!scan.summary) {
    alertBox(isIncomplete(scan) ? incompleteBanner(scan) : esc(scan.message), isIncomplete(scan) ? 'error' : null);
    return;
  }

  alertBox(incompleteBanner(scan), isIncomplete(scan) ? 'error' : null);
  render(scan);
}

/* --------------------------------------------------------------------------
 *  VẼ
 * ------------------------------------------------------------------------ */

function render(scan) {
  const s = scan.summary;
  show($('result'), true);

  $('m-contractor').textContent = s.contractorCount;
  $('m-contractor-sub').textContent = `${s.packageCount} gói đã có kết quả`;
  $('m-investor').textContent = s.investorCount;
  $('m-investor-sub').textContent = scan.criteria.investor ? `Khớp: ${scan.criteria.investor}` : `Trong phạm vi ${scan.criteria.ward || scan.criteria.province || 'đã chọn'}`;
  $('m-value').textContent = moneyTile(s.totalValue) || money(s.totalValue);
  $('m-years').textContent = [Number(s.totalValue) > 0 ? money(s.totalValue) : '', s.years.length
    ? `${s.years[0]} – ${s.years[s.years.length - 1]}` : ''].filter(Boolean).join(' · ') || '—';

  const c = s.concentration;
  $('m-hhi').textContent = c.value === null ? '—' : `${c.level}`;
  $('m-hhi-sub').textContent = c.value === null ? 'chưa đủ gói độc lập' : `HHI ${c.value.toLocaleString('vi-VN')}, chỉ tính gói độc lập`;
  $('m-hhi').title = c.value === null ? 'Liên danh không được tính vào HHI'
    : `HHI ${c.value.toLocaleString('vi-VN')} trên ${c.n} nhà thầu; chỉ tính giá trị trúng độc lập, loại liên danh`;

  $('signals').innerHTML = s.signals.length
    ? s.signals.map((x) => `<div class="signal">${esc(x.text)}
        <span class="muted small"> (cỡ mẫu ${x.n})</span></div>`).join('')
    : isIncomplete(scan)
      ? `<div class="notice">Chưa thể kết luận về mức tập trung vì lượt lấy dữ liệu chưa đầy đủ.</div>`
      : `<div class="notice ok">Không thấy dấu hiệu tập trung nào vượt ngưỡng
          trên cỡ mẫu hiện có.</div>`;

  $('disclaimer').textContent = scan.disclaimer || '';
  $('scope-note').textContent = scan.scopeNote || '';
  drawPanel();
}

function drawPanel() {
  if (TAB === 'pricing') return drawPricing();
  const s = SCAN && SCAN.summary;
  if (!s) return;
  if (TAB === 'pairs') return drawPairs(s);
  if (TAB === 'contractors') return drawContractors(s);
  return drawInvestors(s);
}

/** Cỡ mẫu nhỏ thì làm mờ, kèm chú thích — không để người đọc tin quá mức. */
const weak = (reliable) => (reliable ? '' : ' class="weak" title="Cỡ mẫu nhỏ, chưa đủ tin"');

function drawPairs(s) {
  pagedTable($('panel'), {
    items: s.pairs, size: ROWS, noun: 'cặp',
    before: `<div class="muted small" style="margin-bottom:10px">
      Mỗi dòng là một cặp <b>chủ đầu tư – nhà thầu</b>, sắp theo số gói trúng.
      Cột "Tỷ trọng" cho biết cặp đó chiếm bao nhiêu phần trăm số gói của chủ đầu tư ấy.
    </div>`,
    head: `<tr>
        <th>Chủ đầu tư</th><th>Nhà thầu</th><th class="num">Số gói</th>
        <th class="num">Tỷ trọng</th><th class="num">Giá trị trúng</th>
        <th class="num">Giảm giá</th><th>Năm</th>
      </tr>`,
    row: (p) => `
        <tr>
          <td>${esc(p.investorName)}</td>
          <td>${esc(p.contractorName || '(e-GP không ghi tên)')}
              <span class="sub code">${esc(p.taxCode)}</span></td>
          <td class="num"><b>${p.packages}</b></td>
          <td class="num"${weak(p.shareOfInvestor.reliable)}>${esc(p.shareOfInvestor.text)}
              <span class="sub">/${p.shareOfInvestor.n} gói</span></td>
          <td class="num">${money(p.soloValue)}
              ${p.ventureValue > 0 ? `<span class="sub">+ ${money(p.ventureValue)} liên danh</span>` : ''}</td>
          <td class="num"${weak(p.discount.reliable)}>${pct(p.discount.median)}
              <span class="sub">n=${p.discount.n}</span></td>
          <td>${esc((p.years || []).join(', '))}</td>
        </tr>`,
    after: `<div class="muted small" style="margin-top:10px">
      Giá trị gói <b>liên danh</b> để riêng, không cộng vào giá trị trúng độc lập:
      e-GP không công bố tỷ lệ góp vốn nên không thể quy giá trị cả gói cho một thành viên.
    </div>`
  });
}

function drawContractors(s) {
  pagedTable($('panel'), {
    items: s.contractors, size: ROWS, noun: 'nhà thầu',
    head: `<tr>
        <th>Nhà thầu</th><th class="num">Số gói</th><th class="num">Độc lập / Liên danh</th>
        <th class="num">Giá trị trúng</th><th class="num">Giảm giá trung vị</th>
        <th class="num">Số CĐT</th><th>Năm</th>
      </tr>`,
    row: (c) => `
        <tr>
          <td>${esc(c.name || '(e-GP không ghi tên)')}
              <span class="sub code">${esc(c.taxCode)}</span></td>
          <td class="num"><b>${c.packages}</b></td>
          <td class="num">${c.soloCount} / ${c.ventureCount}</td>
          <td class="num">${money(c.soloValue)}
              ${c.ventureValue > 0 ? `<span class="sub">+ ${money(c.ventureValue)} liên danh</span>` : ''}</td>
          <td class="num"${weak(c.discount.reliable)}>${pct(c.discount.median)}
              <span class="sub">n=${c.discount.n}</span></td>
          <td class="num">${c.investorCount}</td>
          <td>${c.firstYear ? `${c.firstYear}–${c.lastYear}` : '—'}</td>
        </tr>`
  });
}

function drawInvestors(s) {
  pagedTable($('panel'), {
    items: s.investors, size: ROWS, noun: 'chủ đầu tư',
    head: `<tr>
        <th>Chủ đầu tư</th><th class="num">Số gói</th><th class="num">Số nhà thầu</th>
        <th class="num">Tổng giá trị</th><th>Nhà thầu trúng nhiều nhất</th>
        <th class="num">Tỷ trọng</th><th>Mức tập trung</th>
      </tr>`,
    row: (i) => `
        <tr>
          <td>${esc(i.investorName)}</td>
          <td class="num"><b>${i.packages}</b></td>
          <td class="num">${i.contractorCount}</td>
          <td class="num">${money(i.totalValue)}</td>
          <td>${i.topContractor ? esc(i.topContractor.name || i.topContractor.taxCode) : '—'}</td>
          <td class="num"${weak(i.topShare.reliable)}>${esc(i.topShare.text)}</td>
          <td>${i.concentration.value === null ? '—'
              : `<span class="tag ${i.concentration.value > 2500 ? 'tag-hot' : 'tag-ok'}">${esc(i.concentration.level)}</span>
                 <span class="sub">HHI ${i.concentration.value.toLocaleString('vi-VN')} · chỉ gói độc lập</span>`}</td>
        </tr>`,
    after: `<div class="muted small" style="margin-top:10px">
      <b>Mức tập trung (HHI)</b> chỉ đo giá trị <b>trúng độc lập</b> dồn vào bao nhiêu nhà thầu;
      toàn bộ gói liên danh bị loại vì e-GP không công bố tỷ lệ góp của từng thành viên.
      Dưới 1.500 là phân tán, trên 2.500 là tập trung cao. Đây là thước đo thống kê,
      không phải kết luận về hành vi.
    </div>`
  });
}

/* --------------------------------------------------------------------------
 *  TAB GIÁ THỊ TRƯỜNG
 *
 *  Mọi phép tính nằm ở lib/pricing.js. Ở đây chỉ vẽ, và giữ đúng ba nguyên tắc
 *  của module đó: không đưa ra "giá nên bỏ", luôn hiện cỡ mẫu, và không dựng
 *  khoảng tham khảo từ mẫu quá nhỏ.
 * ------------------------------------------------------------------------ */

/** Bảng thống kê giảm giá của một nhóm. */
function priceTable(title, rows, note) {
  if (!rows || !rows.length) return '';
  return `
    <h3 style="margin:18px 0 8px;font-size:16px">${esc(title)}</h3>
    ${note ? `<div class="muted small" style="margin-bottom:8px">${esc(note)}</div>` : ''}
    <table>
      <thead><tr>
        <th>Phân theo</th><th class="num">Số gói</th><th class="num">Giảm ít nhất</th>
        <th class="num">25%</th><th class="num">Trung vị</th><th class="num">75%</th>
        <th class="num">Giảm nhiều nhất</th><th class="num">Tổng giá trị trúng</th>
      </tr></thead>
      <tbody>${rows.map((x) => `
        <tr${x.discount.reliable ? '' : ' class="weak" title="Dưới 5 gói — chỉ tham khảo"'}>
          <td>${esc(x.label)}</td>
          <td class="num"><b>${x.n}</b></td>
          <td class="num">${pct(x.discount.min)}</td>
          <td class="num">${pct(x.discount.q1)}</td>
          <td class="num"><b>${pct(x.discount.median)}</b></td>
          <td class="num">${pct(x.discount.q3)}</td>
          <td class="num">${pct(x.discount.max)}</td>
          <td class="num">${money(x.totalValue)}</td>
        </tr>`).join('')}
      </tbody>
    </table>`;
}

/** Ô nhập giá gói thầu của người dùng + khoảng tham khảo suy ra. */
function askBar(pricing) {
  const fields = pricing.byField.map((x) => `<option value="${esc(x.key)}">${esc(x.label)} (${x.n})</option>`).join('');
  const forms = pricing.byForm.map((x) => `<option value="${esc(x.key)}">${esc(x.label)} (${x.n})</option>`).join('');
  return `
    <div class="card" style="background:#f8fafc;margin-bottom:6px">
      <div class="askbar">
        <div>
          <label for="myPrice">Giá gói thầu của bạn (đồng)</label>
          <input id="myPrice" type="number" min="0" step="1000000" placeholder="VD: 5000000000">
        </div>
        <div>
          <label for="myField">Lĩnh vực</label>
          <select id="myField"><option value="">Tất cả</option>${fields}</select>
        </div>
        <div>
          <label for="myForm">Hình thức</label>
          <select id="myForm"><option value="">Tất cả</option>${forms}</select>
        </div>
        <div>
          <label style="display:flex;align-items:center;gap:6px;font-weight:600;white-space:nowrap">
            <input id="sameBand" type="checkbox" style="width:auto" checked> Cùng khoảng giá
          </label>
        </div>
      </div>
      <div id="refout" style="margin-top:12px"></div>
    </div>`;
}

function drawReference(res) {
  const box = $('refout');
  if (!box) return;
  const r = res.reference;

  if (!r.n) {
    box.innerHTML = `<div class="notice">Không có gói nào khớp tiêu chí đã chọn để đối chiếu.
      Thử bỏ dấu "Cùng khoảng giá", hoặc chọn "Tất cả" ở Lĩnh vực / Hình thức.</div>`;
    return;
  }

  if (!r.reference) {
    // Có dữ liệu nhưng chưa đủ điều kiện dựng khoảng: nói rõ thiếu gì.
    const why = !res.target.price
      ? 'Hãy nhập giá gói thầu của bạn để suy ra khoảng tham khảo.'
      : `Chỉ có ${r.n} gói khớp — dưới 5 gói thì chưa dựng được khoảng tham khảo đáng tin.`;
    box.innerHTML = `<div class="notice">
      ${esc(why)}<br>
      <span class="muted small">Mức giảm của ${r.n} gói khớp: trung vị ${pct(r.discount.median)},
      thấp nhất ${pct(r.discount.min)}, cao nhất ${pct(r.discount.max)}.</span></div>`;
    return;
  }

  box.innerHTML = `
    <div class="refbox">
      <div><div class="k">Giảm ít (25% số gói)</div>
        <div class="v">${money(r.reference.high)}</div>
        <div class="k">giảm ${pct(r.reference.highRate)}</div></div>
      <div class="refmid"><div class="k">Mặt bằng phổ biến (trung vị)</div>
        <div class="v">${money(r.reference.mid)}</div>
        <div class="k">giảm ${pct(r.reference.midRate)}</div></div>
      <div><div class="k">Giảm sâu (25% số gói)</div>
        <div class="v">${money(r.reference.low)}</div>
        <div class="k">giảm ${pct(r.reference.lowRate)}</div></div>
    </div>
    <div class="muted small">
      Dựng từ <b>${r.n} gói tương tự</b> đã công bố kết quả.
      Công thức: ${esc(r.reference.formula)}.
      Nửa giữa thị trường (25%–75%) nằm trong khoảng
      <b>${money(r.reference.low)} – ${money(r.reference.high)}</b>.
    </div>`;
}

async function refreshReference() {
  if (!$('myPrice')) return;
  const res = await send('PRICE_REFERENCE', {
    price: $('myPrice').value,
    field: $('myField').value,
    form: $('myForm').value,
    sameBand: $('sameBand').checked
  });
  if (!res || res.ok === false) {
    $('refout').innerHTML = `<div class="notice error">${esc((res && res.message) || 'Không tính được.')}</div>`;
    return;
  }
  drawReference(res);
}

function drawPricing() {
  const p = SCAN && SCAN.pricing;
  if (!p) {
    $('panel').innerHTML = '<div class="notice">Lượt soi này chưa có dữ liệu giá. Hãy chạy lại.</div>';
    return;
  }

  const skipped = p.skippedCount
    ? `<div class="muted small" style="margin-top:6px">Đã loại ${p.skippedCount} gói thiếu giá gói thầu
       hoặc giá trúng — không quy về 0 để tránh kéo tụt mặt bằng.</div>`
    : '';

  $('panel').innerHTML = `
    ${askBar(p)}
    <div class="row space" style="margin-top:14px">
      <div><b>Mặt bằng chung:</b> ${p.overall.n} gói có đủ giá,
        giảm trung vị <b>${pct(p.overall.median)}</b>
        (nửa giữa ${pct(p.overall.q1)} – ${pct(p.overall.q3)})</div>
    </div>
    ${skipped}
    ${priceTable('Theo khoảng giá gói thầu', p.byBand,
      'Gói to và gói nhỏ giảm giá khác nhau, nên phải xem theo từng khoảng.')}
    ${priceTable('Theo hình thức lựa chọn nhà thầu', p.byForm,
      'Chênh lệch giữa các hình thức thường rất rõ — chỉ định thầu gần như không giảm giá, '
      + 'còn đấu thầu rộng rãi giảm sâu hơn. Trộn chung sẽ ra con số không dùng được.')}
    ${priceTable('Theo lĩnh vực', p.byField)}
    ${priceTable('Theo năm phê duyệt', p.byYear, 'Xem mặt bằng đang siết lại hay nới ra theo thời gian.')}
    <div class="caveat" style="margin-top:16px">
      <b>Đọc bảng này thế nào cho đúng</b>
      <div style="margin-top:6px">${esc(SCAN.pricingDisclaimer || '')}</div>
      <div style="margin-top:10px">${esc(SCAN.pricingMethod || '')}</div>
    </div>`;

  for (const id of ['myPrice', 'myField', 'myForm', 'sameBand']) {
    const el = $(id);
    if (el) el.addEventListener(id === 'myPrice' ? 'input' : 'change', refreshReference);
  }
  refreshReference();
}

/* --------------------------------------------------------------------------
 *  SỰ KIỆN
 * ------------------------------------------------------------------------ */

$('go').addEventListener('click', start);
enterToSearch($('investor'), start);    // ô tỉnh, xã/phường: Enter chỉ chọn gợi ý (lib/enter-search.js)
$('province').addEventListener('change',()=>{wardPicker.clear();loadWards();});
$('province').addEventListener('blur', loadWards);
$('stop').addEventListener('click', async () => {
  // Phải gọi ĐÚNG lệnh của tính năng này. Trước đây gọi CANCEL_ACTIVE_RUN —
  // lệnh đó chỉ dừng lượt tìm TBMT, nên bấm Dừng ở đây không có tác dụng gì.
  $('stop').disabled = true;
  $('stop').textContent = 'Đang dừng…';
  clearInterval(POLL);
  POLL = null;
  await send('CANCEL_AREA_SCAN');
  // Không chờ tab báo về: đọc lại trạng thái ngay, background đã chốt sổ rồi.
  await refresh();
  $('stop').disabled = false;
  $('stop').textContent = 'Dừng';
});
$('xlsx').addEventListener('click', async () => {
  const res = await send('EXPORT_AREA_XLSX', {});
  if (res && res.ok === false) alertBox(esc(res.message || 'Không xuất được tệp.'), 'error');
});
for (const b of document.querySelectorAll('.tabs button')) {
  b.addEventListener('click', () => {
    TAB = b.dataset.tab;
    for (const x of document.querySelectorAll('.tabs button')) x.classList.toggle('on', x === b);
    drawPanel();
  });
}

for (const id of ['fromYear', 'toYear', 'minPrice', 'maxPrice', 'online']) {
  $(id).addEventListener('change', refreshFilterNote);
}
for (const x of document.querySelectorAll('.checks input')) {
  x.addEventListener('change', refreshFilterNote);
}
$('clear').addEventListener('click', clearFilters);

/* Khi mở trang: DỌN các lượt còn kẹt "đang chạy" từ phiên trước rồi mới đọc
   trạng thái. Không dọn thì trang vẽ lại thanh tiến trình của một lượt đã
   chết từ đời nào — trông như phần mềm tự động chạy. */
let heatMap = null, heatRows = [], mapEnabled = false;
function toggleHeatMap() {
  if (mapEnabled) {
    mapEnabled = false;
    heatMap?.stop();heatMap?.remove();heatMap = null;
    show($('heat-map'), false);
    $('toggle-map').textContent = 'Bật nền bản đồ';
    $('toggle-map').setAttribute('aria-pressed','false');
    $('heat-detail').textContent = 'Nền bản đồ đang tắt. Không tải thêm ảnh từ OpenStreetMap.';
    return;
  }
  const mapped = heatRows.filter(r => r.mapped);
  if (!window.L || !mapped.length) return;
  mapEnabled = true;
  show($('heat-map'),true);
  $('toggle-map').textContent = 'Tắt nền bản đồ';
  $('toggle-map').setAttribute('aria-pressed','true');
  $('heat-detail').textContent = 'Nền bản đồ đã bật. Chọn một điểm tỉnh để xem các gói đã lưu.';
  heatMap = window.L.map('heat-map',{zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false}).setView([12.2,108.4],6);
  // This is the only tile-layer creation path, entered by the user's button.
  const tiles=window.L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',maxZoom:12});
  tiles.on('tileerror',()=>{if(mapEnabled)$('heat-detail').textContent='Nền bản đồ chưa tải được. Bảng số liệu bên dưới vẫn xem được.';});
  tiles.addTo(heatMap);
  for(const r of mapped){
    const marker=window.L.circleMarker([r.lat,r.lng],{radius:6+r.heat*10,color:'#0f766e',fillOpacity:0.5});
    marker.on('click',()=>{$('heat-detail').innerHTML=`<b>${esc(r.label)} · điểm tỉnh gần đúng</b><br>`+(r.tenders||[]).map(t=>`${esc(t.notifyNo||'')} · ${esc(t.bidName||'')}`).join('<br>')+(r.count>r.tenders.length?`<br>Hiển thị ${r.tenders.length}/${r.count} gói; số đếm bao gồm cả nhóm.`:'');});
    const tooltip=document.createElement('span');tooltip.textContent=`${r.label} · ${r.count} gói · điểm tỉnh gần đúng`;
    marker.bindTooltip(tooltip);marker.addTo(heatMap);
  }
  heatMap.fitBounds(mapped.map(r=>[r.lat,r.lng]),{padding:[25,25],maxZoom:7,animate:false});
}
$('toggle-map').addEventListener('click',toggleHeatMap);
window.addEventListener('pagehide',()=>{mapEnabled=false;heatMap?.stop();heatMap?.remove();heatMap=null;});
async function renderHeat() {
  try {
    const { districtHeat } = await import('./lib/heatmap.js');
    const s = await send('GET_STATE');
    if (!s?.ok) throw new Error(s?.message || 'Chưa đọc được kho gói.');
    const rows = districtHeat(s.tenders || [], s.areas || []);
    const box = $('heat-list');
    if (!box) return;
    box.innerHTML = rows.map((r) => `<div class="heat-row"><div class="heat-line"><b>${esc(r.label)}</b><span>${r.count} gói · <span title="${esc(money(r.value))}">${esc(moneyTile(r.value) || money(r.value))}</span>${r.knownPrices < r.count ? ` (${r.knownPrices}/${r.count} gói có giá)` : ''}${r.mapped ? '' : ' · chưa có điểm trên bản đồ'}</span></div><div class="meter"><i style="width:${Math.round(r.heat*100)}%"></i></div></div>`).join('') || 'Kho gói còn trống.';
    heatRows=rows;
    $('toggle-map').disabled=!rows.some(r=>r.mapped)||!window.L;
    $('heat-detail').textContent=rows.some(r=>r.mapped)?'':'Chưa có gói với tọa độ tỉnh xác định; không đặt điểm suy đoán.';
  } catch (error) { $('heat-list').textContent = error?.message || 'Chưa vẽ được bảng địa bàn.'; }
}

(async () => {
  fillYears();
  refreshFilterNote();
  loadProvinces();
  await send('RECONCILE_LOOKUPS');
  await refresh();
  await renderHeat();
})();
