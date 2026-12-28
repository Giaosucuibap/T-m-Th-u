/* ============================================================================
 *  TRANG CHỦ "HÔM NAY" (4.24.0)
 *
 *  Mở phần mềm là thấy ngay: gói sắp đóng thầu, gói mới ghi nhận, bộ săn — lấy từ dữ liệu đã lưu trên
 *  máy (một lệnh HOME_SUMMARY, vài KB), không gọi e-GP. Ô tìm nhanh và các bộ tìm kiếm đã lưu trao tiêu
 *  chí cho trang Tìm gói thầu rồi chạy luôn, nên từ lúc mở tới lúc có kết quả chỉ còn một chạm.
 * ========================================================================== */
import { formatMoney, formatDate } from './lib/core.js';
import { deadlineInfo, validateCriteria } from './lib/workspace.js';
import { TENDER_CATEGORIES } from './lib/tender-categories.js';
import { icon } from './lib/icons.js';
import { readMirror, loadBrand, watchBrand } from './lib/company-brand.js';
import { warmWhenChosen } from './lib/warm-egp.js';
import { PACK_LABEL } from './lib/packages.js';
import { huntKind } from './lib/hunts.js';

/** Khoá trao tiêu chí cho search.js (dùng một lần, hết hạn sau 2 phút). */
export const HANDOFF = 'gscb_search_handoff';
/** Như trên, cho trang "Tìm theo từ gợi ý" (discover.js); và phạm vi người dùng chọn lần trước ở đó. */
const HANDOFF_WORDS = 'gscb_discover_handoff', SCOPE = 'gscb_discover_scope';
const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, payload });
let summary = null;

/** "5 phút trước", "3 giờ trước", "hôm qua", "2 ngày trước". */
export function ago(at, now = Date.now()) {
  const diff = Number(now) - Number(at);
  if (!Number.isFinite(diff) || at == null) return '';
  if (diff < 90_000) return 'vừa xong';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  const days = Math.floor(hours / 24);
  return days === 1 ? 'hôm qua' : `${days} ngày trước`;
}

/* ---------------------------------------------------------------- thương hiệu --- */
function paintBrand(brand) {
  const box = $('home-logo'), title = $('home-title'), sub = $('home-sub');
  if (brand?.logo || brand?.thumb) {
    box.hidden = false;
    box.innerHTML = `<img src="${esc(brand.logo || brand.thumb)}" alt="${esc(brand.name ? `Logo ${brand.name}` : 'Logo công ty')}" decoding="async">`;
  } else { box.hidden = true; box.innerHTML = ''; }
  if (brand?.name) { title.textContent = brand.name; sub.textContent = 'Hôm nay có gì cần làm? Số liệu lấy từ dữ liệu đã lưu trên máy này, không gọi e-GP.'; }
  else { title.textContent = 'Hôm nay có gì cần làm?'; sub.textContent = 'Số liệu dưới đây lấy từ dữ liệu đã lưu trên máy này, không gọi e-GP.'; }
}

/* ------------------------------------------------------------------- số liệu --- */
function kpi({ href, glyph, tone = '', label, value, sub }) {
  return `<a class="home-kpi ${tone}" href="${href}"><span class="home-kpi-ico">${icon(glyph, 20)}</span><span class="home-kpi-label">${esc(label)}</span><b class="home-kpi-value">${esc(value)}</b><span class="home-kpi-sub">${esc(sub)}</span></a>`;
}
function renderKpis(s) {
  const c = s.counts, next = s.hunts.find((h) => h.next)?.next;
  $('home-kpis').innerHTML = [
    kpi({ href: 'dashboard.html', glyph: 'clock', tone: c.trong3Ngay ? 'urgent' : '', label: 'Đóng thầu trong 7 ngày', value: c.trong7Ngay,
      sub: c.trong3Ngay ? `${c.trong3Ngay} gói trong 3 ngày tới` : (c.trong7Ngay ? 'Chưa có gói nào sát hạn 3 ngày' : 'Không có gói nào sắp đóng') }),
    kpi({ href: 'dashboard.html', glyph: 'archive', label: 'Đang nhận hồ sơ', value: c.dangNhan, sub: `${c.datNguong} gói đạt ngưỡng điểm · ${c.kho} gói trong kho` }),
    kpi({ href: 'search.html', glyph: 'star', tone: c.moi24h ? 'fresh' : '', label: 'Mới trong 24 giờ', value: c.moi24h, sub: c.moi24h ? 'Từ lượt tìm và bộ săn gần đây' : 'Chưa có gói mới ghi nhận' }),
    kpi({ href: 'hunts.html', glyph: 'radar', tone: c.boSanLoi ? 'urgent' : '', label: 'Bộ săn đang bật', value: c.boSanBat,
      sub: c.boSanLoi ? `${c.boSanLoi} bộ đang lỗi — cần xem` : (next ? `Lượt tới ${next.tomorrow ? 'ngày mai ' : ''}${next.time}` : (c.boSanBat ? 'Chưa hẹn giờ chạy' : 'Chưa bật bộ săn nào')) })
  ].join('');
}

/* ------------------------------------------------------------------ danh sách --- */
function tenderRow(r, mode, now) {
  const dl = deadlineInfo({ closeDate: r.closeDate, notifyNo: r.notify ? '1' : '' }, now);
  const where = [r.pack, r.investor, r.location].filter(Boolean).join(' · ') || 'Chưa rõ chủ đầu tư';
  const price = r.price === null || r.price === undefined || r.price === '' ? 'Chưa có giá' : formatMoney(r.price);
  const tags = `${r.watch ? '<span class="home-tag">Đang theo dõi</span>' : ''}${r.score ? `<span class="home-tag ${r.matched ? 'good' : ''}" title="Điểm phù hợp theo cấu hình; không phải xác suất trúng thầu">${r.score} điểm</span>` : ''}`;
  const when = mode === 'fresh' ? `<span class="home-when">${esc(ago(r.seenAt, now))}</span>` : (r.closeDate ? `<span class="home-when">đóng ${esc(formatDate(r.closeDate))}</span>` : '');
  return `<a class="home-row" href="brief.html?key=${encodeURIComponent(r.key)}">`
    + `<span class="home-row-main"><b>${esc(r.name)}</b><small>${esc(where)}</small><span class="home-row-meta"><span class="home-price">${esc(price)}</span>${tags}</span></span>`
    + `<span class="home-row-side"><span class="home-due ${esc(dl.level)}">${esc(dl.label)}</span>${when}</span></a>`;
}
function renderLists(s) {
  const now = Date.now();
  $('home-closing').innerHTML = s.closing.length ? s.closing.map((r) => tenderRow(r, 'closing', now)).join('')
    : `<p class="home-empty">${s.counts.kho ? 'Không có gói nào đang nhận hồ sơ trong kho.' : 'Kho chưa có gói nào. Tìm một lượt ở ô phía trên — gói tìm được sẽ hiện ở đây kèm hạn đóng thầu.'}</p>`;
  $('home-fresh').innerHTML = s.fresh.length ? s.fresh.map((r) => tenderRow(r, 'fresh', now)).join('')
    : '<p class="home-empty">Ba ngày qua chưa ghi nhận gói mới. Bật một bộ săn để phần mềm tự tìm theo giờ bạn hẹn.</p>';
}
/** Gói đang theo dõi (4.28.0): tin mới đứng trước. Bấm vào là sang danh sách theo dõi ở trang Tìm theo từ gợi ý, nơi có nút hỏi lại e-GP. */
function followRow(r, now) {
  const due = r.stage === 'OPEN' && r.closeDate ? deadlineInfo({ closeDate: r.closeDate, notifyNo: '1' }, now) : null, tone = due ? due.level : { SOON: 'info', OPEN: 'ok', WAIT: 'warn', DONE: 'done', VOID: 'danger' }[r.stage] || '';
  const facts = [r.sub, r.investor].filter(Boolean).join(' · '), side = r.stage === 'DONE' && r.winner ? r.winner : due ? PACK_LABEL.OPEN : '';
  return `<a class="home-row" href="discover.html?theo-doi"><span class="home-row-main"><b>${esc(r.name)}</b>${facts ? `<small>${esc(facts)}</small>` : ''}${r.news ? `<span class="home-news">${icon('bell', 15)}<span>${esc(r.news)}</span></span>` : ''}</span>`
    + `<span class="home-row-side"><span class="home-due ${esc(tone)}">${esc(due ? due.label : PACK_LABEL[r.stage] || '')}</span>${side ? `<span class="home-when">${esc(side)}</span>` : ''}</span></a>`;
}
function renderFollows(s) {
  const list = Array.isArray(s.followed) ? s.followed : [], now = Date.now();
  $('home-follow').hidden = !list.length; if (!list.length) return;
  $('follow-title').innerHTML = `Đang theo dõi ${s.followCount} gói${s.followNews ? ` <span class="home-tag news">${s.followNews} tin mới</span>` : ''}`;
  $('home-followed').innerHTML = list.map((r) => followRow(r, now)).join('') + (s.followCount > list.length ? `<p class="home-empty">Còn ${s.followCount - list.length} gói nữa ở trang Tìm theo từ gợi ý.</p>` : '');
}
/** Giấy tờ năng lực sắp hết hạn (4.35.0): chứng chỉ hành nghề, chứng nhận an toàn lao động, kiểm định máy. Không có giấy nào tới hạn thì khung không hiện. */
function renderPapers(s) {
  const list = Array.isArray(s.papers) ? s.papers : [];
  $('home-papers').hidden = !list.length; if (!list.length) return;
  $('papers-title').innerHTML = `Giấy tờ năng lực sắp hết hạn${s.paperExpired ? ` <span class="home-tag news">${Number(s.paperExpired)} giấy đã hết hạn</span>` : ''}`;
  $('home-paper-list').innerHTML = list.map((p) => `<a class="home-row" href="capability.html#papers"><span class="home-row-main"><b>${esc(p.label)}</b><small>${esc(`${p.what} · hạn ${String(p.date).split('-').reverse().join('/')}`)}</small></span>`
    + `<span class="home-row-side"><span class="home-due ${p.expired ? 'danger' : p.left <= 7 ? 'warn' : 'info'}">${p.expired ? 'Đã hết hạn' : p.left ? `Còn ${Number(p.left)} ngày` : 'Hôm nay'}</span></span></a>`).join('')
    + (s.paperCount > list.length ? `<p class="home-empty">Còn ${s.paperCount - list.length} giấy nữa ở trang Năng lực công ty.</p>` : '');
}
function huntRow(h) {
  const state = !h.enabled ? ['Đang tắt', 'neutral'] : h.failed ? ['Đang lỗi', 'danger'] : ['Đang bật', 'ok'];
  const next = h.next ? `Lượt tới ${h.next.tomorrow ? 'ngày mai ' : ''}${h.next.time}` : (h.enabled ? 'Chưa hẹn giờ' : '');
  const last = h.lastRunAt ? `Chạy gần nhất ${formatDate(h.lastRunAt)}` : 'Chưa chạy lần nào';
  const note = h.failed && h.lastMessage ? ` · ${h.lastMessage}` : '';
  return `<a class="home-row" href="hunts.html"><span class="home-row-main"><b>${esc(h.name)}</b><small>${esc(`${huntKind(h.kind).short} · ${last}${note}`)}</small></span>`
    + `<span class="home-row-side"><span class="home-due ${state[1]}">${state[0]}</span>${next ? `<span class="home-when">${esc(next)}</span>` : ''}</span></a>`;
}
function renderHunts(s) {
  $('home-hunts').innerHTML = s.hunts.length ? s.hunts.map(huntRow).join('')
    : '<p class="home-empty">Chưa có bộ săn. Bộ săn tự tìm gói mới theo giờ bạn hẹn và báo qua Telegram. <a href="hunts.html">Tạo bộ săn đầu tiên</a></p>';
}
function renderSaved(s) {
  const box = $('home-saved');
  box.hidden = !s.savedSearches.length;
  $('home-saved-list').innerHTML = s.savedSearches.map((item) => `<button type="button" class="chip" data-saved="${esc(item.id)}" title="Chạy ngay bộ tìm kiếm này">${esc(item.name)}</button>`).join('');
}
function render(s) {
  summary = s;
  renderKpis(s); renderFollows(s); renderPapers(s); renderLists(s); renderHunts(s); renderSaved(s);
  const alertBox = $('home-alert');
  if (s.readOnly) { alertBox.className = 'notice warn'; alertBox.textContent = 'Phần mềm đang ở chế độ chỉ đọc: xem được dữ liệu, không chạy tra cứu mới. Tắt ở Cấu hình khi cần tìm.'; }
  else alertBox.className = 'notice hidden';
}
async function load() {
  try {
    const got = await send('HOME_SUMMARY');
    if (!got || got.ok === false) throw new Error(got?.message || 'Không đọc được dữ liệu trên máy.');
    render(got);
  } catch (error) {
    const alertBox = $('home-alert');
    alertBox.className = 'notice error'; alertBox.textContent = `Chưa đọc được dữ liệu: ${error?.message || error}`;
  }
}

/* ----------------------------------------------------------------- tìm nhanh --- */
function handOff(criteria, run = true) {
  const checked = validateCriteria(criteria);
  if (!checked.ok) {
    const alertBox = $('home-alert');
    alertBox.className = 'notice error'; alertBox.textContent = checked.message || 'Tiêu chí chưa hợp lệ.';
    return false;
  }
  try { localStorage.setItem(HANDOFF, JSON.stringify({ criteria: checked.criteria, run: Boolean(run), at: Date.now() })); } catch { /* localStorage bị khoá: sang trang tìm, người dùng nhập lại */ }
  location.href = 'search.html';
  return true;
}

/** Từ gợi ý → trang tìm gói thầu, dự án; sang đó là chạy luôn vì người dùng vừa bấm tìm. `open`: chỉ cần gói đang mời thầu. */
function handWords({ words, province, category, open = false }) {
  const stamp = { criteria: { words, province: province.trim(), category }, run: true, mode: 'goi', ...(open ? { open: true } : {}), at: Date.now() };
  try { localStorage.setItem(HANDOFF_WORDS, JSON.stringify(stamp)); } catch { /* localStorage bị khoá: truyền qua địa chỉ */ location.href = `discover.html?q=${encodeURIComponent(words)}`; return; }
  location.href = 'discover.html';
}

/* -------------------------------------------------------------------- khởi động --- */
$('home-date').textContent = new Intl.DateTimeFormat('vi-VN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
$('category').innerHTML = TENDER_CATEGORIES.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');
// Điền sẵn tỉnh và loại gói đã chọn lần trước; chỉ điền, không chạy gì.
try { const last = JSON.parse(localStorage.getItem(SCOPE) || 'null') || {}; $('province').value = String(last.province || ''); $('category').value = last.category ?? 'XL'; } catch { $('category').value = 'XL'; }
paintBrand(readMirror());
loadBrand().then(paintBrand);
watchBrand(paintBrand);
$('home-search').addEventListener('submit', (event) => {
  event.preventDefault();
  const province = $('province').value, category = $('category').value, words = $('keyword').value.trim();
  /* Hai nút: "Tìm gói thầu" (cũng là phím Enter) và "Gói đang mời". Có gõ từ thì cả hai sang trang tìm theo từ, nút sau lọc sẵn gói đang mời: trang Tìm gói đòi tên gói
     có ĐỦ mọi chữ, gõ "hồ chứa, kè" là ra 0 gói. Không gõ từ thì "Gói đang mời" mở trang Tìm gói với tỉnh và loại đã chọn; "Tìm gói thầu" thì nhắc. */
  const open = event.submitter?.id === 'home-go';
  if (words) { handWords({ words, province, category, open }); return; }
  if (open) { handOff({ province, category, keyword: '' }); return; }
  const alertBox = $('home-alert');
  alertBox.className = 'notice warn'; alertBox.textContent = 'Gõ ít nhất một từ gợi ý, ví dụ hồ chứa hoặc kè. Muốn xem mọi gói đang mời thầu của tỉnh thì bấm “Gói đang mời”.';
  $('keyword').focus();
});
$('home-saved-list').addEventListener('click', (event) => {
  const id = event.target.closest?.('[data-saved]')?.dataset.saved;
  const item = id && summary?.savedSearches.find((entry) => entry.id === id);
  if (item) handOff(item.criteria);
});
/* Đã chọn tỉnh, loại gói hay từ khoá ở ô tìm nhanh nghĩa là sắp tìm: mở sẵn trang tra cứu e-GP ở nền để lượt đầu không phải chờ
   e-GP tải. Từ 4.25.6 chỉ chạm vào ô thì chưa mở gì, và bản Safari không bao giờ mở sẵn (lib/warm-egp.js). Tắt được ở Cấu hình. */
warmWhenChosen($('home-search'), () => { Promise.resolve().then(() => send('EGP_PREWARM')).catch(() => {}); });
load();
document.addEventListener('visibilitychange', () => { if (!document.hidden) load(); });
/* Đếm ngược tính theo phút: vẽ lại mỗi phút từ bản tóm tắt đang có, không hỏi nền. */
const tick = setInterval(() => { if (!document.hidden && summary) { renderFollows(summary); renderLists(summary); } }, 60_000);
window.addEventListener('pagehide', () => clearInterval(tick));
