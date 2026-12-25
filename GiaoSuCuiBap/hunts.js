import { initInvestorInput, readInvestorInput } from './investor-input.js';
import { TENDER_CATEGORIES, categoryLabel } from './lib/tender-categories.js';
import { escapeHtml } from './lib/html.js';
import { huntLabel } from './lib/hunts.js';
import { slotLabel, durationLabel } from './lib/station.js';
import { createWardPicker } from './ward-picker.js';
import { attachExcludeNote, attachKeywordNote, attachMustNote, excludeNote } from './lib/exclude-note.js';

const $ = (id) => document.getElementById(id);
initInvestorInput($('investor'));
const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, payload });
const esc = escapeHtml;

/** Trạng thái quét nhanh — nói thật: đang bật, đã kiểm chứng, hay đã tự tắt vì sao. */
export function deltaLine(h) {
  if (!h || h.kind !== 'tbmt' || !h.delta) return '';
  const st = h.deltaState || {};
  const t = (v) => v ? new Date(v).toLocaleString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : 'chưa có';
  if (st.broken) return `<p class="small" style="color:var(--danger,#b42318)"><b>Quét nhanh đã TỰ TẮT:</b> ${esc(st.brokenReason || '')}</p>`;
  return `<p class="muted small">Quét nhanh: ${st.proven ? 'bộ lọc ngày đăng đã được kiểm chứng trên máy này' : 'chưa kiểm chứng — lượt nhanh trả 0 gói sẽ được quét đầy đủ lại ngay'} · quét đầy đủ gần nhất: ${esc(t(st.lastFullAt))} · ${st.fullRuns || 0} lượt đầy đủ, ${st.deltaRuns || 0} lượt nhanh</p>`;
}
/** Bộ săn lưu từ trước 4.26.0 ghi ô "Không chứa từ" viết liền: nay ô đó chỉ loại tên có nguyên cụm, nên gần như không loại gói nào. */
function splitLine(h) {
  const { text, fix } = excludeNote(h.criteria?.excludeKeywords);
  return text ? `<div class="row-warn"><p><b>Ô “Không chứa từ” chưa loại được như ý.</b> ${esc(text)}</p>${fix ? `<button type="button" class="note-fix" data-split="${esc(h.id)}">${esc(fix.label)}</button>` : ''}</div>` : '';
}
const wardPicker=createWardPicker({send,province:$('province'),ward:$('ward'),list:$('ward-list'),hint:$('ward-hint'),investor:$('investor')});
const noteExclude=attachExcludeNote($('excludeKeywords')),noteWords=[attachKeywordNote($('keyword')),attachMustNote($('mustKeywords'))];
$('province').addEventListener('change',()=>{wardPicker.clear();wardPicker.load();});

$('category').innerHTML = TENDER_CATEGORIES.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');

function setNotice(id, message, kind = '') {
  const el = $(id);
  el.textContent = message || '';
  el.className = `notice ${kind}${message ? '' : ' hidden'}`;
}

function formCriteria() {
  const areaCriteria=wardPicker.read();
  return {
    investor: $('investor').value,
    province: $('province').value,
    ...areaCriteria,
    keyword: $('keyword').value,
    mustKeywords: $('mustKeywords').value,
    excludeKeywords: $('excludeKeywords').value,
    minPrice: $('minPrice').value,
    maxPrice: $('maxPrice').value,
    category: $('category').value
  };
}

function fillHunt(h) {
  $('hunt-id').value = h?.id || '';
  $('name').value = h?.name || '';
  $('kind').value = h?.kind || 'tbmt';
  $('enabled').checked = h ? h.enabled !== false : true;
  $('telegram').checked = Boolean(h?.telegram);
  $('delta').checked = Boolean(h?.delta);
  if ($('telegramChatId')) $('telegramChatId').value = h?.telegramChatId || '';
  $('times').value = (h?.times || ['06:05']).join(', ');
  const c = h?.criteria || {};
  wardPicker.set(c.wardIdentities);
  for (const key of ['investor', 'province', 'ward', 'keyword', 'mustKeywords', 'excludeKeywords', 'minPrice', 'maxPrice', 'category']) {
    if ($(key)) $(key).value = c[key] ?? '';
  }
  noteExclude();noteWords.forEach(paint=>paint());
  wardPicker.load();
}

async function refresh() {
  const s = await send('GET_STATE');
  if (!s?.ok) { setNotice('alert', s?.message || 'Không đọc được trạng thái.', 'error'); return; }
  if (s.schemaHealth && s.schemaHealth.ok === false) {
    setNotice('schema', 'Schema e-GP vừa qua thiếu trường quen thuộc. Kết quả săn có thể thiếu; đối chiếu trực tiếp trên cổng.', 'error');
  } else setNotice('schema', '');
  $('hunt-list').innerHTML = (s.hunts || []).map((h) => `<article class="row-item">
    <div class="row-main">
    <div class="row-title"><b>${esc(h.name)}</b><span class="tag">${esc(h.kind === 'plan' ? 'Kế hoạch' : 'Mời thầu')}</span><span class="tag ${h.enabled ? 'tag-ok' : ''}">${h.enabled ? 'Đang bật' : 'Đang tắt'}</span></div>
    <p>${esc(huntLabel(h))}${h.criteria?.investor?`<br>Chủ đầu tư: ${esc(h.criteria.investor)}`:''}</p>
    <p class="muted small">Chạy lúc ${esc((h.times || []).join(', ') || 'chưa hẹn')} · ${h.telegram ? 'có báo Telegram' : 'không báo Telegram'} · ${h.lastRunAt ? `lần gần nhất ${esc(new Date(h.lastRunAt).toLocaleString('vi-VN'))}: ${esc(h.lastStatus || '')} ${esc(h.lastMessage || '')}` : 'chưa chạy lần nào'}</p>
    ${deltaLine(h)}${splitLine(h)}
    </div>
    <div class="result-links">
      <button type="button" data-edit="${esc(h.id)}">Sửa</button>
      <button type="button" data-run="${esc(h.id)}">Chạy ngay</button>
      ${h.delta && h.deltaState?.broken ? `<button type="button" data-delta-reset="${esc(h.id)}" title="Xóa kết luận cũ và kiểm chứng lại từ đầu">Thử lại quét nhanh</button>` : ''}
      <button type="button" data-del="${esc(h.id)}">Xóa</button>
    </div>
  </article>`).join('') || '<p class="muted">Chưa có bộ săn.</p>';
  $('watch-list').innerHTML = (s.watchedInvestors || []).map((w) => `<div class="row-item">
    <div class="row-main"><b>${esc(w.name)}</b>${w.taxCode ? `<p class="muted small">${esc(w.taxCode)}</p>` : ''}</div>
    <div class="result-links"><button type="button" data-unwatch="${esc(w.id)}">Bỏ theo dõi</button></div>
  </div>`).join('') || '<p class="muted">Chưa theo dõi đơn vị nào.</p>';
  window.__hunts = s.hunts || [];
  await renderStation();
}

/* ---------------- Trạm săn (4.19.0) ---------------- */
const LOG_KIND = { missed: 'Lỡ giờ', catchup: 'Chạy bù', skipped: 'Bỏ chạy bù' };
async function backgroundGranted() {
  try { return await chrome.permissions.contains({ permissions: ['background'] }); } catch { return null; }
}
async function renderStation() {
  const bg = await backgroundGranted();
  $('bg-toggle').textContent = bg ? 'Tắt chạy nền' : 'Bật chạy nền';
  $('bg-state').textContent = bg == null ? 'Chrome này không hỗ trợ chạy nền cho tiện ích.' : bg ? 'Đang BẬT — đóng cửa sổ Chrome thì bộ săn vẫn chạy.' : 'Đang tắt — đóng Chrome là bộ săn dừng.';
  const r = await send('STATION_STATUS').catch(() => null);
  if (!r?.ok) { setNotice('station-status', r?.message || 'Không đọc được trạng thái trạm săn.', 'error'); return; }
  const st = r.station || {};
  const parts = [];
  parts.push(st.lastAliveAt ? `Hoạt động gần nhất: ${new Date(st.lastAliveAt).toLocaleString('vi-VN')}.` : 'Chưa có nhịp hoạt động nào được ghi.');
  parts.push(st.offlineCount ? `7 ngày qua Chrome/máy không chạy ${st.offlineCount} lần, tổng ${durationLabel(st.offlineMs)}.` : '7 ngày qua chưa ghi nhận lần Chrome/máy ngừng chạy.');
  parts.push(`Lỡ giờ ${st.missed || 0} lượt · đã chạy bù ${st.caughtUp || 0}${st.skipped ? ` · ${st.skipped} lượt không cần chạy bù` : ''}.`);
  if (st.pending?.length) parts.push(`Đang chờ chạy bù: ${st.pending.map((p) => `${p.name || p.huntId} (${p.time})`).join(', ')}.`);
  if (r.readOnly) parts.push('Đang bật khóa chỉnh sửa và tự động hóa — bộ săn không chạy.');
  setNotice('station-status', parts.join(' '), r.readOnly || (!bg && (r.huntTimes || []).length) ? 'warn' : 'ok');
  const times = r.huntTimes || [];
  $('wake-line').textContent = times.length ? times.join(',') : '— (chưa có bộ săn nào đang bật)';
  $('wake-copy').disabled = !times.length;
  $('wake-note').textContent = times.length ? `Máy sẽ được đánh thức lúc ${r.wakeTimes.join(', ')} (sớm 3 phút) và Chrome tự mở chạy nền khi anh đăng nhập Windows. Đổi giờ săn thì chạy lại bước này.` : '';
  $('station-log').innerHTML = (st.log || []).length ? `<table><thead><tr><th>Lúc</th><th>Việc</th><th>Bộ săn</th><th>Giờ hẹn</th><th>Ghi chú</th></tr></thead><tbody>${st.log.map((e) => `<tr><td>${esc(new Date(e.at).toLocaleString('vi-VN'))}</td><td>${esc(LOG_KIND[e.kind] || e.kind)}</td><td>${esc(e.name || e.huntId)}</td><td>${e.slot ? esc(slotLabel(e.slot)) : ''}</td><td>${esc(e.note || '')}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Chưa có lượt nào bị lỡ giờ.</p>';
}
$('bg-toggle').onclick = async () => {
  const on = await backgroundGranted();
  try {
    const ok = on ? await chrome.permissions.remove({ permissions: ['background'] }) : await chrome.permissions.request({ permissions: ['background'] });
    if (!on && !ok) setNotice('alert', 'Chưa bật chạy nền (anh đã bấm Từ chối).', 'error');
    else setNotice('alert', on ? 'Đã tắt chạy nền. Đóng Chrome thì bộ săn dừng; lượt lỡ sẽ chạy bù khi mở lại.' : 'Đã bật chạy nền. Chrome cần bật "Tiếp tục chạy ứng dụng nền khi đóng Google Chrome" trong Cài đặt › Hệ thống (mặc định đã bật).', 'ok');
  } catch (error) { setNotice('alert', `Chrome không cho đổi quyền chạy nền: ${error?.message || error}`, 'error'); }
  await renderStation();
};
$('wake-copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('wake-line').textContent.trim()); setNotice('alert', 'Đã chép giờ săn. Dán vào cửa sổ BAT-TRAM-SAN rồi nhấn Enter.', 'ok'); }
  catch { setNotice('alert', 'Không chép được; hãy gõ tay dòng giờ săn.', 'error'); }
};

$('hunt-form').onsubmit = async (e) => {
  e.preventDefault();
  const criteria=formCriteria();
  if(!$('ward').checkValidity()){$('ward').reportValidity();return;}
  if(!readInvestorInput($('investor')))return;
  criteria.investor=$('investor').value;
  const r = await send('SAVE_HUNT', {
    id: $('hunt-id').value,
    name: $('name').value,
    kind: $('kind').value,
    enabled: $('enabled').checked,
    telegram: $('telegram').checked,
    delta: $('delta').checked && $('kind').value === 'tbmt',
    telegramChatId: $('telegramChatId') ? $('telegramChatId').value : '',
    times: $('times').value,
    criteria
  });
  if (!r?.ok) { setNotice('alert', r?.message || 'Chưa lưu được bộ săn.', 'error'); return; }
  setNotice('alert', 'Đã lưu bộ săn và đăng ký lịch Chrome.', 'ok');
  fillHunt(null);
  await refresh();
};

$('reset-hunt').onclick = () => fillHunt(null);

$('hunt-list').onclick = async (e) => {
  const edit = e.target.closest('[data-edit]');
  const run = e.target.closest('[data-run]');
  const del = e.target.closest('[data-del]');
  const resetDelta = e.target.closest('[data-delta-reset]');
  const split = e.target.closest('[data-split]');
  if (split) {
    const hunt = (window.__hunts || []).find((h) => h.id === split.dataset.split), fix = hunt && excludeNote(hunt.criteria?.excludeKeywords).fix;
    if (fix) {
      const r = await send('SAVE_HUNT', { ...hunt, criteria: { ...hunt.criteria, excludeKeywords: fix.value } });
      setNotice('alert', r?.ok ? `Bộ săn “${hunt.name}” từ nay loại riêng từng cụm: ${fix.value}.` : (r?.message || 'Không lưu được.'), r?.ok ? 'ok' : 'error');
      await refresh();
    }
  }
  if (resetDelta) {
    const hunt = (window.__hunts || []).find((h) => h.id === resetDelta.dataset.deltaReset);
    if (hunt) {
      const r = await send('SAVE_HUNT', { ...hunt, resetDelta: true });
      setNotice('alert', r?.ok ? 'Đã xóa kết luận cũ. Lượt tới sẽ quét đầy đủ rồi kiểm chứng lại quét nhanh.' : (r?.message || 'Không lưu được.'), r?.ok ? 'ok' : 'error');
      await refresh();
    }
  }
  if (edit) {
    const hunt = (window.__hunts || []).find((h) => h.id === edit.dataset.edit);
    if (hunt) fillHunt(hunt);
  }
  if (run) {
    const r = await send('RUN_HUNT', { id: run.dataset.run });
    setNotice('alert', r?.ok ? 'Đã bắt đầu lượt săn. Giữ Chrome và tab e-GP.' : (r?.message || 'Không chạy được.'), r?.ok ? 'ok' : 'error');
    await refresh();
  }
  if (del && confirm('Xóa bộ săn này?')) {
    await send('DELETE_HUNT', { id: del.dataset.del });
    await refresh();
  }
};

$('save-watch').onclick = async () => {
  const r = await send('SAVE_WATCH', { name: $('watch-name').value, taxCode: $('watch-tax').value });
  if (!r?.ok) { setNotice('alert', r?.message || 'Không lưu được đơn vị.', 'error'); return; }
  $('watch-name').value = '';
  $('watch-tax').value = '';
  await refresh();
};

$('watch-list').onclick = async (e) => {
  const btn = e.target.closest('[data-unwatch]');
  if (!btn) return;
  await send('DELETE_WATCH', { id: btn.dataset.unwatch });
  await refresh();
};

send('AREA_OPTIONS').then((r) => {
  if (r?.ok) $('province-list').innerHTML = (r.provinces || []).map((n) => `<option value="${esc(n)}">`).join('');
}).catch(() => {});

const incomingCriteria=new URL(location.href).searchParams.get('criteria');
if(incomingCriteria){
  try{const c=JSON.parse(incomingCriteria);if(c&&typeof c==='object'&&!Array.isArray(c)){
    fillHunt({name:[c.keyword,c.province,c.category].filter(Boolean).join(' · ').slice(0,70)||'Bộ săn từ lượt tìm',kind:'tbmt',enabled:false,telegram:false,criteria:c});
    setNotice('alert','Đã điền tiêu chí từ bước Tìm. Kiểm tra thời gian chạy, bật bộ săn khi cần và bấm Lưu để tạo lịch.');
  }}catch{setNotice('alert','Không đọc được tiêu chí chuyển sang. Hãy nhập lại trước khi lưu.','error');}
}
refresh();
