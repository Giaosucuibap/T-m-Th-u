import { initInvestorInput, readInvestorInput } from './investor-input.js';
import { TENDER_CATEGORIES, categoryLabel } from './lib/tender-categories.js';
import { escapeHtml } from './lib/html.js';
import { huntLabel, huntKind, HUNT_KINDS, HUNT_FITS, fitMode, WORD_DAYS } from './lib/hunts.js';
import { slotLabel, durationLabel } from './lib/station.js';
import { createWardPicker } from './ward-picker.js';
import { billionText } from './lib/workspace.js';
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

/* Mỗi loại bộ săn một biểu mẫu gọn (4.29.0): ô nào không dùng cho loại đang chọn thì cất đi, khỏi điền nhầm. */
$('kind').innerHTML = HUNT_KINDS.map((kind) => `<option value="${esc(kind.value)}">${esc(kind.label)}</option>`).join('');
const KIND_HINT = { words: 'Tìm như trang Tìm theo từ gợi ý: kế hoạch, gói sắp mời, gói đang mời, gói vừa có kết quả. Hợp với hầu hết nhu cầu.', tbmt: 'Chỉ thông báo mời thầu, lọc theo chủ đầu tư, xã và chấm điểm; báo gói mới đạt ngưỡng.', plan: 'Chỉ kế hoạch lựa chọn nhà thầu; báo từng kế hoạch mới.', follow: 'Hỏi e-GP từng gói bạn đang theo dõi; mời thầu, đổi hạn nộp hay có kết quả thì nhắn.' };
const KIND_TELEGRAM = { tbmt: 'Báo Telegram khi có gói mới đạt ngưỡng' };
function paintKind() {
  const kind = $('kind').value; $('kind-hint').textContent = KIND_HINT[kind] || ''; $('telegram-label').textContent = KIND_TELEGRAM[kind] || 'Báo Telegram khi có gì mới';
  for (const box of $('hunt-form').querySelectorAll('[data-for]')) box.hidden = !box.dataset.for.split(' ').includes(kind);
  // Chỉ canh gói chưa mở thì không bao giờ có kết quả để đọc năng lực; không nhắn Telegram thì không có chỗ nào để nói.
  if ($('side').value === 'chua' || !$('telegram').checked) $('firms-box').hidden = true;
  $('words').required = kind === 'words';
}
for (const id of ['side', 'telegram']) $(id).addEventListener('change', paintKind);
/** Bộ săn này có lúc nào báo "đã có kết quả" không? Có thì mới có đơn vị trúng để xem năng lực. Bộ săn tạo từ trước 4.30.0 chưa có mục `firms`: coi như đang bật. */
const tellsWinners = (h) => h?.kind === 'words' && h.criteria?.side !== 'chua';
$('kind').addEventListener('change', () => { paintKind(); if (!$('name').value.trim() && $('kind').value === 'follow') $('name').value = 'Các gói đang theo dõi'; });

$('category').innerHTML = TENDER_CATEGORIES.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');
$('fit').innerHTML = HUNT_FITS.map((mode) => `<option value="${esc(mode.value)}">${esc(mode.label)}</option>`).join('');

function setNotice(id, message, kind = '') {
  const el = $(id);
  el.textContent = message || '';
  el.className = `notice ${kind}${message ? '' : ' hidden'}`;
}

function formCriteria() {
  if ($('kind').value === 'follow') return {};
  if ($('kind').value === 'words') return { keyword: $('words').value, province: $('province').value, category: $('category').value, minPrice: $('minPrice').value, maxPrice: $('maxPrice').value, days: Number($('days').value), side: $('side').value };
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
  $('kind').value = h?.kind || 'words'; $('side').value = h?.criteria?.side === 'chua' ? 'chua' : ''; $('firms').checked = !tellsWinners(h) || h.firms !== false; $('fit').value = fitMode(h?.fit);
  $('enabled').checked = h ? h.enabled !== false : true;
  $('telegram').checked = h ? Boolean(h.telegram) : true; paintKind();
  $('delta').checked = Boolean(h?.delta);
  if ($('telegramChatId')) $('telegramChatId').value = h?.telegramChatId || '';
  $('times').value = (h?.times || ['06:05']).join(', ');
  const c = h?.criteria || {};
  wardPicker.set(c.wardIdentities);
  for (const key of ['investor', 'province', 'ward', 'keyword', 'mustKeywords', 'excludeKeywords', 'minPrice', 'maxPrice', 'category']) {
    // Khoảng giá đã lưu là số đồng; ô nhập hiện lại theo tỷ cho dễ đọc. Chuỗi người dùng gõ (từ trang khác chuyển sang) thì để nguyên.
    if ($(key)) $(key).value = ['minPrice', 'maxPrice'].includes(key) && typeof c[key] === 'number' ? (c[key] ? (c[key] % 1e6 ? c[key].toLocaleString('vi-VN') : `${billionText(c[key])} tỷ`) : '') : c[key] ?? '';
  }
  $('words').value = h?.kind === 'words' ? c.keyword || '' : ''; $('days').value = String(WORD_DAYS.includes(Number(c.days)) && c.days !== undefined ? c.days : 365);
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
    <div class="row-title"><b>${esc(h.name)}</b><span class="tag">${esc(huntKind(h.kind).short)}</span><span class="tag ${h.enabled ? 'tag-ok' : ''}">${h.enabled ? 'Đang bật' : 'Đang tắt'}</span></div>
    <p>${esc(huntLabel(h))}${h.criteria?.investor?`<br>Chủ đầu tư: ${esc(h.criteria.investor)}`:''}</p>
    <p class="muted small">Chạy lúc ${esc((h.times || []).join(', ') || 'chưa hẹn')} · ${h.telegram ? `có báo Telegram${tellsWinners(h) && h.firms !== false ? ', kèm năng lực đơn vị trúng' : ''}` : 'không báo Telegram'} · ${h.lastRunAt ? `lần gần nhất ${esc(new Date(h.lastRunAt).toLocaleString('vi-VN'))}: ${esc(h.lastStatus || '')} ${esc(h.lastMessage || '')}` : 'chưa chạy lần nào'}</p>
    ${deltaLine(h)}${splitLine(h)}
    </div>
    <div class="result-links">
      ${tellsWinners(h) ? `<button type="button" data-firms="${esc(h.id)}" title="Tìm các gói đã có kết quả của bộ săn này trong 5 năm rồi xếp các nhà thầu đã trúng">Năng lực nhà thầu</button>` : ''}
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
  $('no-telegram').classList.toggle('hidden', !(s.hunts || []).some((h) => h.enabled && h.telegram) || Boolean(s.settings?.telegramEnabled && s.settings?.hasTelegramToken && s.settings?.hasTelegramChat));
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
  if(['tbmt','plan'].includes($('kind').value)){
    if(!$('ward').checkValidity()){$('ward').reportValidity();return;}
    if(!readInvestorInput($('investor')))return;
    criteria.investor=$('investor').value;
  }
  const r = await send('SAVE_HUNT', {
    id: $('hunt-id').value,
    name: $('name').value,
    kind: $('kind').value,
    enabled: $('enabled').checked,
    telegram: $('telegram').checked,
    delta: $('delta').checked && $('kind').value === 'tbmt',
    firms: $('firms').checked,
    fit: $('kind').value === 'words' ? $('fit').value : '',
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
  const firms = e.target.closest('[data-firms]');
  if (firms) { const hunt = (window.__hunts || []).find((h) => h.id === firms.dataset.firms); if (hunt) seeFirms(hunt); return; }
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
    if (hunt) { fillHunt(hunt); $('hunt-form').scrollIntoView({ block: 'start', behavior: 'instant' }); $('name').focus({ preventScroll: true }); }
  }
  if (run) {
    const r = await send('RUN_HUNT', { id: run.dataset.run });
    setNotice('alert', r?.ok ? (r.queued ? r.message : 'Đã bắt đầu lượt săn. Giữ Chrome và tab e-GP.') : (r?.message || 'Không chạy được.'), r?.ok ? 'ok' : 'error');
    await refresh();
    if (r?.ok) void follow(run.dataset.run);
  }
  if (del && confirm('Xóa bộ săn này?')) {
    await send('DELETE_HUNT', { id: del.dataset.del });
    await refresh();
  }
};

/**
 * "Năng lực nhà thầu" của một bộ săn: sang trang Tìm theo từ gợi ý, tìm đúng từ, tỉnh, loại gói của bộ săn trong 5 năm (bằng khoảng E-HSMT hỏi hợp đồng tương tự) rồi mở sẵn
 * cách xem Nhà thầu. Người dùng vừa bấm nên sang đó chạy luôn, cùng cách trao việc với ô tìm ở trang Hôm nay.
 */
function seeFirms(hunt) {
  const c = hunt.criteria || {};
  try { localStorage.setItem('gscb_discover_handoff', JSON.stringify({ at: Date.now(), run: true, mode: 'nha', criteria: { words: c.keyword || '', province: c.province || '', category: c.category || '', days: 1825, open: '' } })); } catch { /* bị khoá: sang trang rồi gõ tay */ }
  location.href = 'discover.html?xem=nha-thau';
}
/** Vừa bấm Chạy ngay: vẽ lại danh sách cho tới khi lượt đó xong, khỏi phải tải lại trang mới biết kết quả. */
async function follow(id) {
  for (let i = 0; i < 60; i++) {
    await new Promise((resolve) => setTimeout(resolve, 2000));
    if (document.hidden) continue;
    await refresh();
    const hunt = (window.__hunts || []).find((h) => h.id === id);
    if (!hunt || !['RUNNING', 'QUEUED'].includes(hunt.lastStatus)) { if (hunt) setNotice('alert', `${hunt.name}: ${hunt.lastMessage || 'đã xong.'}`, ['ERROR', 'TIMEOUT'].includes(hunt.lastStatus) ? 'error' : 'ok'); return; }
  }
}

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
}else fillHunt(null);
refresh();
