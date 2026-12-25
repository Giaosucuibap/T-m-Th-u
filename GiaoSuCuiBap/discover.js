/* ============================================================================
 *  TÌM THEO TỪ GỢI Ý — trang (4.26.0)
 *
 *  "Khi mình tìm theo 1 vài từ gợi ý thì đưa ra từ kế hoạch lựa chọn nhà thầu cho đến gói thầu cũng như dự án có liên quan đến từ đó
 *  ở vị trí tỉnh đó cho phù hợp nhất" (yêu cầu ngày 25/12/2026).
 *
 *  Tệp này chỉ lo ô nhập, nút bấm và nhịp cập nhật. Tìm ở nền (lib/runtime-discover.js), gom và xếp ở lib/discover.js, dựng thẻ ở
 *  lib/discover-view.js. Mở trang thì KHÔNG hỏi e-GP: chỉ hiện lại kết quả lượt trước, chờ người dùng bấm.
 * ========================================================================== */
import { buildProjects, countProjects, filterProjects, sortProjects, readWords, codeIn, MAX_PHRASES } from './lib/discover.js';
import { projectCard, stageTiles, runStages, notesFor, scopeText, stepTable, droppedHtml } from './lib/discover-view.js';
import { nearWords } from './lib/trade-words.js';
import { intended, wordsOf } from './lib/text-match.js';
import { compileKeyword } from './lib/keyword-any.js';
import { TENDER_CATEGORIES, normalizeCategory } from './lib/tender-categories.js';
import { billionInput } from './lib/workspace.js';
import { parseMoney } from './lib/core.js';
import { pageSize, TOUCH } from './lib/device.js';
import { pagedList } from './lib/paged-list.js';
import { enterToSearch } from './lib/enter-search.js';

const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const send = async (type, payload = {}) => { try { return await chrome.runtime.sendMessage({ type, payload }); } catch (error) { return { ok: false, message: `Không kết nối được phần mềm: ${error?.message || error}` }; } };
const store = { get(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }, set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* bị khoá: lần sau chọn lại */ } }, drop(key) { try { localStorage.removeItem(key); } catch { /* như trên */ } } };
const show = (el, on) => { el.hidden = !on; el.classList.toggle('hidden', !on); };

/** Phạm vi lần trước (tỉnh, loại gói, thời gian): mở lại trang là có sẵn. */
const SCOPE = 'gscb_discover_scope';
/** Trang chủ trao từ gợi ý sang (dùng một lần, hết hạn sau 2 phút). */
const HANDOFF = 'gscb_discover_handoff';
/** Mã kế hoạch, mã thông báo mời thầu thì không cần chọn tỉnh. */
const isCode = (words) => { const { plan, notice } = codeIn(words); return Boolean(plan || notice); };
const PRESETS = ['hồ chứa', 'đập', 'kè', 'kênh mương', 'trạm bơm', 'khoan phụt chống thấm', 'cống', 'đường giao thông'];
const VIEW = { stage: '', sort: 'relevance', minPrice: 0, text: '' };

let JOB = null, DATA = null, PROJECTS = [], COUNTS = null;
/** Dự án người dùng đã bấm xem mọi kế hoạch. */
const EXPANDED = new Set();
let revision = null, timer = 0, waits = 0, starting = false, refreshing = false, touched = false, restored = true;
/** Người dùng bấm "Gói đang mời" ở trang chủ: lọc sẵn ô Đang mời thầu. */
let onlyOpen = false;

/* ------------------------------------------------------------------ ô nhập --- */
$('category').innerHTML = TENDER_CATEGORIES.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');
const keyOf = (word) => wordsOf(intended(word)).map((w) => w.a).join(' ');
/** Các cụm trong ô, đọc đúng như lúc tìm: quên dấu phẩy, có lời dẫn thì các nút từ mẫu vẫn sáng đúng. */
const typed = () => { const { phrases, skipped } = readWords($('words').value); return [...phrases, ...skipped]; };
function paintPicks() {
  const have = new Set(typed().map(keyOf));
  const chip = (word, on) => `<button type="button" class="chip" data-word="${esc(word)}" aria-pressed="${on}">${esc(word)}</button>`;
  $('presets').innerHTML = `<span>Hay tìm:</span>${PRESETS.map((word) => chip(word, have.has(keyOf(word)))).join('')}`;
  const shown = new Set(PRESETS.map(keyOf)), near = nearWords($('words').value, 8).filter((word) => !shown.has(keyOf(word))).slice(0, 5);
  $('near').hidden = !near.length;
  $('near').innerHTML = near.length ? `<span>Gần nghĩa, bấm để thêm:</span>${near.map((word) => chip(word, false)).join('')}` : '';
}
/** Bấm một từ mẫu: chưa có thì thêm, có rồi thì bỏ. */
function toggleWord(word) {
  const list = typed(), at = list.findIndex((had) => keyOf(had) === keyOf(word));
  if (at >= 0) list.splice(at, 1);
  else if (list.length >= MAX_PHRASES) { say(`Mỗi lượt tìm tối đa ${MAX_PHRASES} cụm từ. Bỏ bớt một cụm rồi thêm.`, 'warn'); return; }
  else list.push(word);
  $('words').value = list.join(', '); touched = true; say(''); paintPicks();
}
for (const id of ['presets', 'near']) $(id).addEventListener('click', (event) => { const word = event.target.closest?.('[data-word]')?.dataset.word; if (word) toggleWord(word); });
let pickTimer = 0;
$('words').addEventListener('input', () => { touched = true; clearTimeout(pickTimer); pickTimer = setTimeout(paintPicks, 160); });
for (const id of ['province', 'category', 'days']) $(id).addEventListener('change', () => { touched = true; });
function fill(c = {}) {
  if (typeof c.words === 'string') $('words').value = c.words;
  if (typeof c.province === 'string') $('province').value = c.province;
  if (c.category !== undefined) $('category').value = normalizeCategory(c.category);
  if (c.days !== undefined && [...$('days').options].some((option) => option.value === String(c.days))) $('days').value = String(c.days);
  paintPicks();
}
function say(text, tone = '') {
  const box = $('alert');
  box.className = `notice ${tone}`; box.textContent = text;
  show(box, Boolean(text));
}

/* ------------------------------------------------------------------ bắt đầu, dừng --- */
async function start({ open = false } = {}) {
  if (starting || JOB?.status === 'RUNNING') return;
  const payload = { words: $('words').value.trim(), province: $('province').value.trim(), category: normalizeCategory($('category').value), days: Number($('days').value) || 0, focusTab: false };
  if (!payload.words) { say('Gõ ít nhất một từ gợi ý, hoặc bấm một từ mẫu ở trên.', 'warn'); $('words').focus(); return; }
  starting = true; $('go').disabled = true; say('');
  store.set(SCOPE, { province: payload.province, category: payload.category, days: payload.days });
  const reply = await send('DISCOVER_START', payload);
  starting = false;
  if (!reply?.ok) {
    $('go').disabled = JOB?.status === 'RUNNING';
    say(reply?.message || 'Chưa bắt đầu tìm được.', 'error');
    if (reply?.field && $(reply.field)) $(reply.field).focus();
    return;
  }
  restored = false; revision = null; EXPANDED.clear(); onlyOpen = open; Object.assign(VIEW, { stage: open ? 'OPEN' : '', text: '' }); $('quick').value = '';
  await refresh();
  // Hiểu ô nhập thế nào thì viết lại đúng như thế ("hồ chứa kè lâm đồng" → "hồ chứa, kè" ở Tỉnh Lâm Đồng). Người dùng đã kịp gõ tiếp thì để yên.
  const asked = JOB?.id === reply.id ? JOB.criteria : null;
  if (asked && $('words').value.trim() === payload.words && $('province').value.trim() === payload.province) {
    $('words').value = asked.words;
    if (asked.province && asked.province !== payload.province) { $('province').value = asked.province; store.set(SCOPE, { province: asked.province, category: payload.category, days: payload.days }); }
    paintPicks();
  }
  // Điện thoại, iPad: đưa phần tiến trình lên đầu màn hình để kết quả hiện ra ngay bên dưới, khỏi phải cuộn tìm.
  $('run').scrollIntoView?.({ block: TOUCH ? 'start' : 'nearest', behavior: 'instant' });
}
$('go').addEventListener('click', () => start());
// Ô từ gợi ý là ô tìm chính nên phím Tìm/Enter là chạy. Ở ô tỉnh, Enter chỉ để chọn gợi ý (lib/enter-search.js).
enterToSearch($('words'), () => start(), { main: true });
$('stop').addEventListener('click', async () => { $('stop').disabled = true; $('stop').textContent = 'Đang dừng…'; await send('CANCEL_DISCOVER'); $('stop').disabled = false; $('stop').textContent = 'Dừng'; await refresh(); });

/* ------------------------------------------------------------------ nhịp cập nhật --- */
async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    const state = await send('GET_DISCOVER_STATE', { revision });
    if (!state?.ok) return;
    if (!state.unchanged) {
      const first = revision === null;
      revision = state.revision; JOB = state.job; DATA = state.data;
      // Mở lại trang: điền lại đúng điều đã tìm, trừ khi người dùng đã kịp gõ gì đó.
      // Lượt trước tìm theo mã thì không có tỉnh: giữ tỉnh, loại gói đang nhớ.
      if (first && restored && !touched && JOB) fill(isCode(JOB.criteria?.words) ? { words: JOB.criteria.words } : JOB.criteria);
      regroup();
    }
  } finally {
    refreshing = false;
    const running = JOB?.status === 'RUNNING', settling = Boolean(JOB) && !running && !JOB.kept && ['SUCCESS', 'PARTIAL'].includes(JOB.status) && !restored;
    waits = settling ? waits + 1 : 0;
    clearTimeout(timer);
    if (running || (settling && waits < 10)) timer = setTimeout(refresh, 1000);
  }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden && JOB?.status === 'RUNNING') void refresh(); });
/* Đếm ngược hạn nộp tính theo phút; đọc giờ máy, không hỏi nền. */
const minute = setInterval(() => { if (!document.hidden && PROJECTS.length && JOB?.status !== 'RUNNING') regroup(); }, 60_000);
window.addEventListener('pagehide', () => { clearTimeout(timer); clearInterval(minute); });

/* ------------------------------------------------------------------ hiện kết quả --- */
const context = () => ({ words: [...(JOB?.criteria?.phrases || []), ...(JOB?.criteria?.wide || []), ...(JOB?.criteria?.relaxed || [])], kept: Boolean(JOB?.kept), now: Date.now() });
const LIST = pagedList({ host: $('list'), nav: $('pages'), size: pageSize(20, 10), noun: 'dự án', row: (project) => projectCard(project, { ...context(), all: EXPANDED.has(project.id) }), empty: emptyHtml });

function regroup() {
  PROJECTS = JOB && DATA ? buildProjects(DATA, JOB.criteria) : [];
  COUNTS = countProjects(PROJECTS);
  render();
}
function render() {
  const running = JOB?.status === 'RUNNING';
  $('go').disabled = starting || running;
  show($('run'), running);
  if (running) {
    $('run-text').textContent = JOB.message || 'Đang tìm trên e-GP…';
    $('run-steps').innerHTML = runStages(JOB, DATA).map((step) => `<li data-state="${step.state}"><b>${esc(step.label)}</b>${esc(step.note)}</li>`).join('');
  }
  show($('first'), !JOB);
  // Chưa lấy được gì mà đã lỗi: chỉ cần một câu báo, không vẽ bảng toàn số 0.
  const bare = JOB?.status === 'ERROR' && !PROJECTS.length;
  show($('result'), Boolean(JOB) && !bare && (PROJECTS.length > 0 || !running));
  if (bare) say(JOB.message || 'e-GP chưa trả lời.', 'error');
  if (!JOB || bare) return;
  const at = JOB.finishedAt || JOB.startedAt, when = at ? new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' }).format(new Date(at)) : '';
  $('result-title').textContent = running ? `Đã thấy ${COUNTS.projects} dự án, đang tìm tiếp` : COUNTS.projects ? `${COUNTS.projects} dự án, ${COUNTS.plans} kế hoạch, ${COUNTS.tenders} gói mời thầu` : 'Không thấy dự án nào';
  $('result-sub').textContent = `${scopeText(JOB.criteria)}${JOB.criteria.former?.length ? ` (gồm cả hồ sơ cũ của ${JOB.criteria.former.join(', ')})` : ''}${running || !when ? '' : ` · ${restored ? 'kết quả lượt trước, ' : ''}${when}`}`;
  // Đang tìm thì giữ ô lọc dù chưa có dự án nào; xong mà vẫn không có thì bỏ lọc và nói rõ, không để màn hình trống.
  const none = onlyOpen && !running && !COUNTS.stages.OPEN && PROJECTS.length > 0;
  $('notes').innerHTML = [...(none ? [{ tone: 'info', html: 'Không thấy gói nào đang mời thầu có từ này. Bên dưới là mọi dự án tìm được, kể cả đã đóng thầu.' }] : []), ...notesFor(JOB, PROJECTS)].map((note) => `<div class="notice ${note.tone}">${note.html}</div>`).join('');
  if (VIEW.stage && !COUNTS.stages[VIEW.stage] && !(running && onlyOpen)) VIEW.stage = '';
  $('stages').innerHTML = stageTiles(COUNTS, VIEW.stage);
  show($('tools'), PROJECTS.length > 0); show($('stages'), PROJECTS.length > 0);
  show($('stage-note'), Object.values(COUNTS.stages).reduce((sum, count) => sum + count, 0) > COUNTS.projects);
  const text = VIEW.text.trim();
  const list = sortProjects(filterProjects(PROJECTS, { stage: VIEW.stage, minPrice: VIEW.minPrice, matches: text ? compileKeyword(text, { live: true }) : null }), VIEW.sort);
  LIST.set(list, JSON.stringify([JOB.id, VIEW]));
  const dropped = DATA?.dropped || [], total = Math.max(Number(JOB.droppedCount) || 0, dropped.length);
  show($('dropped'), !running && dropped.length > 0);
  $('dropped-title').textContent = `Đã bỏ ${total.toLocaleString('vi-VN')} dòng e-GP trả về mà không khớp: xem vì sao`;
  if ($('dropped').open) $('dropped-body').innerHTML = droppedHtml(dropped);
  if ($('log').open) $('log-body').innerHTML = stepTable(JOB);
}
function emptyHtml() {
  if (!JOB || JOB.status === 'RUNNING') return '<div class="notice info">Đang chờ e-GP trả lời…</div>';
  if (PROJECTS.length) return `<div class="notice info">Không có dự án nào khớp bộ lọc đang chọn. <button type="button" class="btn light sm" data-clear>Bỏ lọc</button></div>`;
  const c = JOB.criteria, code = c.code || c.notice, tries = [];
  if (!code && c.days) tries.push(['days', '0', 'Tìm mọi thời gian']);
  if (!code && c.category) tries.push(['category', '', 'Tìm mọi loại gói']);
  if (!code && c.province) tries.push(['province', '', 'Tìm cả nước']);
  const near = code ? [] : nearWords(c.words, 4);
  return `<div class="notice info"><b>e-GP không trả về gì khớp với ${esc(scopeText(c))}.</b> ${code ? 'Kiểm tra lại mã đã gõ.' : 'Thử nới một chút:'}`
    + `<div class="dc-try">${tries.map(([field, value, label]) => `<button type="button" class="btn light sm" data-try="${field}" data-value="${value}">${label}</button>`).join('')}${near.map((word) => `<button type="button" class="btn light sm" data-try="words" data-value="${esc(word)}">Tìm “${esc(word)}”</button>`).join('')}</div></div>`;
}
$('list').addEventListener('click', (event) => {
  if (event.target.closest?.('[data-clear]')) { Object.assign(VIEW, { stage: '', minPrice: 0, text: '' }); $('quick').value = ''; $('from').value = ''; render(); return; }
  const more = event.target.closest?.('[data-plans]');
  if (more) {
    const at = [...$('list').children].indexOf(more.closest('.dc-card')), from = more.parentNode.querySelectorAll('.dc-plan').length;
    EXPANDED.add(more.dataset.plans); render();
    $('list').children[at]?.querySelectorAll('.dc-plan')[from]?.querySelector('a,summary')?.focus({ preventScroll: true });   // nút vừa bấm đã mất: bàn phím đứng ở kế hoạch kế tiếp
    return;
  }
  const again = event.target.closest?.('[data-try]');
  if (again) { $(again.dataset.try).value = again.dataset.value; paintPicks(); void start(); }
});
/* Nút nằm trong các câu báo: đổi đúng những ô ghi trong nút rồi tìm lại. */
$('notes').addEventListener('click', (event) => {
  const button = event.target.closest?.('[data-set-words]');
  if (!button || JOB?.status === 'RUNNING') return;
  $('words').value = button.dataset.setWords; if (button.dataset.setProvince) $('province').value = button.dataset.setProvince;
  paintPicks(); void start();
});
$('stages').addEventListener('click', (event) => { const tile = event.target.closest?.('[data-stage]'); if (!tile || tile.disabled) return; onlyOpen = false; VIEW.stage = tile.dataset.stage; render(); $('stages').querySelector(`[data-stage="${VIEW.stage}"]`)?.focus({ preventScroll: true }); });
$('sort').addEventListener('change', () => { VIEW.sort = $('sort').value; render(); });
let filterTimer = 0;
$('quick').addEventListener('input', () => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { VIEW.text = $('quick').value; render(); }, 180); });
$('from').addEventListener('input', () => { clearTimeout(filterTimer); filterTimer = setTimeout(() => {
  const raw = $('from').value.trim(), value = raw ? parseMoney(billionInput(raw)) : 0;
  $('from').setCustomValidity(raw && !(value > 0) ? 'Ghi số tỷ đồng, ví dụ 3 hoặc 0,5' : ''); $('from').reportValidity();
  if (!raw || value > 0) { VIEW.minPrice = value || 0; render(); }
}, 260); });
for (const id of ['dropped', 'log']) $(id).addEventListener('toggle', () => { if ($(id).open) render(); });
$('excel').addEventListener('click', async () => { $('excel').disabled = true; const reply = await send('EXPORT_DISCOVER_XLSX', { ...VIEW }); $('excel').disabled = false; if (reply?.ok === false) say(reply.message || 'Chưa xuất được Excel.', 'error'); });

/* ------------------------------------------------------------------ khởi động --- */
const remembered = store.get(SCOPE);
fill({ category: 'XL', ...(remembered && typeof remembered === 'object' ? { province: String(remembered.province || ''), category: remembered.category, days: remembered.days } : {}) });
/* Từ trang chủ (ô tìm nhanh) hoặc Tìm nhanh Ctrl K: người dùng vừa bấm tìm ở đó nên sang đây là chạy luôn. */
const handed = store.get(HANDOFF); store.drop(HANDOFF);
const query = new URLSearchParams(location.search).get('q');
if (handed && Date.now() - Number(handed.at || 0) < 120_000) { touched = true; fill(handed.criteria || {}); }
else if (query) { touched = true; fill({ words: query.slice(0, 300) }); try { history.replaceState(null, '', location.pathname); } catch { /* khung không cho đổi địa chỉ */ } }
void send('RECONCILE_LOOKUPS').then(refresh).then(() => {
  if (!touched || JOB?.status === 'RUNNING') return;
  // Chưa biết tỉnh thì dừng lại cho người dùng chọn, không tự tìm cả nước.
  if (handed?.run || (query && ($('province').value.trim() || isCode(query) || readWords(query, { places: true }).province))) void start({ open: Boolean(handed?.open) });
  else if (query) { say('Chọn tỉnh (hoặc để trống để tìm cả nước) rồi bấm Tìm dự án.', ''); $('province').focus(); }
});
