import { escapeHtml } from './lib/html.js';
import { formatDate } from './lib/core.js';
import { DECISION_STATES } from './lib/decision.js';
const $ = (id) => document.getElementById(id);
const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, payload });
const esc = escapeHtml;
const at = (value) => (Number.isFinite(Date.parse(value || '')) ? formatDate(value) : String(value || ''));
/** Nhật ký ghi bằng mã ngắn; màn hình nói bằng lời. */
const AUDIT_KIND = { decision: 'Quyết định', checklist: 'Checklist', approval: 'Duyệt', watch: 'Theo dõi', delete: 'Xóa', settings: 'Cấu hình', import: 'Nhập dữ liệu' };
const STATE_LABEL = Object.fromEntries(DECISION_STATES.map(({ value, label }) => [value, label]));

async function refresh() {
  const s = await send('GET_STATE');
  $('list').innerHTML = (s.amendmentLog || []).map((r) => `<article class="row-item"><div class="row-main">
    <div class="row-title"><b>${esc(r.bidName || r.notifyNo || r.key)}</b><span class="tag">${esc(r.notifyNo || r.key)}</span></div>
    <p>${esc(r.field)}: <s>${esc(r.before)}</s> → <b>${esc(r.after)}</b></p>
    <p class="muted small">${esc(at(r.at))}</p>
  </div></article>`).join('') || '<p class="muted">Chưa có gói nào đổi hạn nộp, phiên bản hoặc tên.</p>';
  if (s.domRegression) {
    $('dom-box').textContent = s.domRegression.ok === false && s.domRegression.message
      ? s.domRegression.message
      : `DOM: thiếu ${(s.domRegression.miss || []).map((m) => m.group).join(', ') || 'không'} · ${s.domRegression.at || ''}`;
    if (s.domRegression.highlight && $('diff-box')) $('diff-box').innerHTML = s.domRegression.highlight.html || '';
  }
}

async function refreshAudit() {
  const r = await send('FILTER_AUDIT', {
    operator: $('audit-who')?.value,
    from: $('audit-from')?.value,
    to: $('audit-to')?.value,
    key: $('audit-key')?.value
  });
  if ($('audit-list')) {
    $('audit-list').innerHTML = (r.rows || []).slice(0, 80).map((row) =>
      `<div class="row-item"><div class="row-main"><div class="row-title"><b>${esc(row.operator || 'Không ghi tên')}</b><span class="tag">${esc(AUDIT_KIND[row.kind] || row.kind)}</span></div>
      <p>${esc([String(row.detail || '').replace(/^[A-Z][A-Z_]+/, (code) => STATE_LABEL[code] || code), String(row.key || '').split('::')[0]].filter(Boolean).join(' · '))}</p><p class="muted small">${esc(at(row.at))}</p></div></div>`
    ).join('') || '<p class="muted">Chưa có nhật ký.</p>';
  }
}

$('xlsx').onclick = async () => {
  const r = await send('EXPORT_AMENDMENTS');
  $('alert').textContent = r.ok ? `Đã xuất ${r.count} dòng.` : (r.message || 'Không xuất được.');
  $('alert').className = `notice ${r.ok ? 'ok' : 'error'}`;
};

$('dom').onclick = async () => {
  const r = await send('COMPARE_EGP_DOM');
  $('alert').textContent = r.ok
    ? (r.miss?.length ? `Thiếu: ${r.miss.map((m) => m.group).join(', ')}` : 'Tab e-GP khớp các neo DOM đã biết.')
    : (r.message || 'Không đối chiếu được.');
  $('alert').className = `notice ${r.ok && !r.miss?.length ? 'ok' : 'error'}`;
  refresh();
};

$('audit').onclick = async () => {
  const r = await send('EXPORT_AUDIT', {operator:$('audit-who')?.value,from:$('audit-from')?.value,to:$('audit-to')?.value,key:$('audit-key')?.value});
  $('alert').textContent = r.ok ? `Đã xuất ${r.count} dòng nhật ký.` : (r.message || 'Lỗi');
  $('alert').className = `notice ${r.ok ? 'ok' : 'error'}`;
};
$('pack').onclick = () => send('EXPORT_SYNC_PACK');
$('pack-file').onchange = async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    if(file.size>30_000_000)throw new Error('Gói JSON vượt quá 30 MB.');
    const pack = JSON.parse(await file.text());
    const r = await send('IMPORT_SYNC_PACK', { pack });
    $('alert').textContent = r.ok ? `Đã nhập ${r.checklistCount} checklist, ${r.decisionCount} quyết định. ${r.conflicts?.length?`Giữ dữ liệu đang có cho ${r.conflicts.length} mục xung đột.`:''}` : (r.message || 'Lỗi');
    $('alert').className = `notice ${r.ok ? 'ok' : 'error'}`;
  } catch (error) {
    $('alert').textContent = error.message||'Tệp JSON không đọc được.';
    $('alert').className = 'notice error';
  }
};

['audit-who', 'audit-from', 'audit-to', 'audit-key'].forEach((id) => $(id)?.addEventListener('change', refreshAudit));
refresh();
refreshAudit();
