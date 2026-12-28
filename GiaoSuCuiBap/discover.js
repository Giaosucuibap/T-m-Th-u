/* ============================================================================
 *  TÌM THEO TỪ GỢI Ý — trang (4.26.0; tìm thẳng gói thầu từ 4.28.0)
 *
 *  "Khi mình tìm theo 1 vài từ gợi ý thì đưa ra từ kế hoạch lựa chọn nhà thầu cho đến gói thầu cũng như dự án có liên quan đến từ đó
 *  ở vị trí tỉnh đó cho phù hợp nhất" (25/12/2026). "Thêm tính năng tìm gói thầu luôn với… tìm gói thầu đã mở và chưa mở… mình vẫn gõ một vài tên thì
 *  bạn có thể tìm luôn cho mình gói đó sắp chuẩn bị đấu hoặc đã đấu rồi và có kết quả rồi" (cùng ngày).
 *
 *  Một lượt tìm, ba cách xem: GÓI THẦU (mặc định, chia Chưa mở – Đã mở), NHÀ THẦU (ai đã trúng, mạnh tới đâu ở đúng hạng mục này, 4.30.0) và DỰ ÁN, KẾ HOẠCH.
 *
 *  Tệp này chỉ lo ô nhập, nút bấm và nhịp cập nhật. Tìm ở nền (lib/runtime-discover.js); gom, đếm, lọc ở lib/discover.js và lib/packages.js; dựng thẻ ở
 *  lib/discover-view.js và lib/packages-view.js. Cách xem Nhà thầu nằm trọn ở lib/firms-panel.js. Mở trang thì KHÔNG hỏi e-GP: chỉ hiện lại kết quả lượt trước, chờ người dùng bấm.
 * ========================================================================== */
import { buildProjects, countProjects, filterProjects, sortProjects, readWords, readAsk, codeAnywhere, nameKey, MAX_PHRASES } from './lib/discover.js';
import { projectCard, stageTiles, runStages, notesFor, scopeText, stepTable, droppedHtml, STAGE_TONE, day } from './lib/discover-view.js';
import { buildPackages, countPackages, filterPackages, sortPackages, facetsOf, awardInsight, similarAsk, shareText, titlesOf, memoKey, SIDE_LABEL, PACK_LABEL } from './lib/packages.js';
import { packageCard, sidePanels, groupHead, insightHtml, optionsOf, activeChips } from './lib/packages-view.js';
import { followNews, stageNow } from './lib/follow.js';
import { attachWordSuggest } from './lib/word-suggest.js';
import { sendText } from './lib/send-text.js';
import { nearWords } from './lib/trade-words.js';
import { intended, wordsOf } from './lib/text-match.js';
import { compileKeyword } from './lib/keyword-any.js';
import { TENDER_CATEGORIES, normalizeCategory } from './lib/tender-categories.js';
import { billionInput, billionText, safeSource } from './lib/workspace.js';
import { moneyShort } from './lib/nl-query.js';
import { parseMoney } from './lib/core.js';
import { buildKhlcntDetailUrl } from './lib/khlcnt.js';
import { icon } from './lib/icons.js';
import { pageSize, TOUCH, PLATFORM } from './lib/device.js';
import { placedText, tellsWhat } from './lib/telegram-cards.js';
import { pagedList } from './lib/paged-list.js';
import { firmsPanel } from './lib/firms-panel.js';
import { needsPanel } from './lib/needs-panel.js';
import { reportsPanel } from './lib/reports-panel.js';
import { tradesOf, packTrades } from './lib/firms.js';
import { isNamed } from './lib/recall.js';
import { enterToSearch } from './lib/enter-search.js';
import { fitOf, fitWorks, fitTold } from './lib/own-fit.js';

const $ = (id) => document.getElementById(id);
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
const send = async (type, payload = {}) => { try { return await chrome.runtime.sendMessage({ type, payload }); } catch (error) { return { ok: false, message: `Không kết nối được phần mềm: ${error?.message || error}` }; } };
const store = { get(key) { try { return JSON.parse(localStorage.getItem(key) || 'null'); } catch { return null; } }, set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* bị khoá: lần sau chọn lại */ } }, drop(key) { try { localStorage.removeItem(key); } catch { /* như trên */ } } };
/** Một chỗ duy nhất ra lệnh hỏi e-GP: nút Tìm gói thầu và nút Kiểm tra ngay các gói đang theo dõi. */
const askEgp = (payload) => send('DISCOVER_START', payload);
const show = (el, on) => { el.hidden = !on; el.classList.toggle('hidden', !on); };
const STAMP = new Intl.DateTimeFormat('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric' });

/** Phạm vi lần trước (tỉnh, loại gói, thời gian, tình trạng, cách xem): mở lại trang là có sẵn. */
const SCOPE = 'gscb_discover_scope';
/** Trang khác trao từ gợi ý sang (dùng một lần, hết hạn sau 2 phút). */
const HANDOFF = 'gscb_discover_handoff';
/** Các lượt vừa tìm, và những gói đã thấy ở mỗi lượt để lần sau biết gói nào mới. */
const RECENT = 'gscb_discover_recent', RECENT_KEPT = 10, SEEN_KEPT = 300;
/** Mã kế hoạch, mã thông báo mời thầu thì không cần chọn tỉnh. */
const isCode = (words) => { const { plan, notice } = codeAnywhere(words); return Boolean(plan || notice); };
const PRESETS = ['hồ chứa', 'đập', 'kè', 'kênh mương', 'trạm bơm', 'khoan phụt chống thấm', 'cống', 'đường giao thông'];
const NO_FILTER = { side: '', stage: '', minPrice: 0, maxPrice: 0, text: '', owner: '', local: '', year: 0, winner: '', project: '', aside: false };
const VIEW = { mode: 'goi', sort: 'relevance', ...NO_FILTER };
/** Mỗi nhóm hiện trước bấy nhiêu gói khi đang xem cả hai nhóm; chỉ dư vài gói thì hiện luôn, khỏi bắt bấm "Xem cả" để thấy thêm một gói. */
const GROUP_SIZE = pageSize(8, 5), shownOf = (count) => (count <= GROUP_SIZE + 3 ? count : GROUP_SIZE);

let JOB = null, DATA = null, PROJECTS = [], COUNTS = null, PACKS = [], TALLY = null;
/** Dự án người dùng đã bấm xem mọi kế hoạch. */
const EXPANDED = new Set();
let revision = null, timer = 0, waits = 0, starting = false, touched = false, restored = true;
/** Tình trạng chọn sẵn trước khi tìm (ô Tình trạng, nút "Gói đang mời", chữ "đã có kết quả" gõ trong ô): xong mà không có gói nào như vậy thì bỏ lọc và nói rõ. */
let preset = null;
/** Kết quả trước khi bấm "Gói tương tự", để quay lại không phải tìm lần nữa. */
let KEPT = null;
/** Đang hiện lại kết quả cũ trong khi nền giữ lượt tìm mới hơn: tệp Excel lấy từ nền nên khoá lại cho tới lượt tìm kế tiếp. */
let borrowed = false;
let FOLLOWS = [], FRESH = { ids: new Set(), since: '' };
/** Thời gian, tình trạng đã chọn lúc bấm tìm: người dùng có thể đổi ô trong khi đang chạy. */
let sent = null;

/* ------------------------------------------------------------------ ô nhập --- */
$('category').innerHTML = TENDER_CATEGORIES.map((c) => `<option value="${esc(c.value)}">${esc(c.label)}</option>`).join('');
const keyOf = (word) => wordsOf(intended(word)).map((w) => w.a).join(' ');
/** Các cụm trong ô, đọc đúng như lúc tìm: quên dấu phẩy, có lời dẫn thì các nút từ mẫu vẫn sáng đúng. */
const typed = () => { const { phrases, skipped } = readWords(readAsk($('words').value).text); return [...phrases, ...skipped]; };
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
for (const id of ['province', 'category', 'days', 'open']) $(id).addEventListener('change', () => { touched = true; });
function fill(c = {}) {
  if (typeof c.words === 'string') $('words').value = c.words;
  if (typeof c.province === 'string') $('province').value = c.province;
  if (c.category !== undefined) $('category').value = normalizeCategory(c.category);
  if (c.days !== undefined && [...$('days').options].some((option) => option.value === String(c.days))) $('days').value = String(c.days);
  if (typeof c.open === 'string') $('open').value = ['chua', 'da'].includes(c.open) ? c.open : '';
  paintPicks();
}
function say(text, tone = '') {
  const box = $('alert');
  box.className = `notice ${tone}`; box.textContent = text;
  show(box, Boolean(text));
}
/** Cách xem người dùng tự chọn lần trước. Trang khác trao sang thì chỉ đổi cho lần này, không ghi đè. */
const modeOf = (mode) => (['nha', 'duan'].includes(mode) ? mode : 'goi'), modeKept = () => modeOf(store.get(SCOPE)?.mode);
const MODE_NAME = { goi: 'goi-thau', nha: 'nha-thau', duan: 'du-an' };
/**
 * Ghi cách xem đang mở lên địa chỉ trang: mở Hồ sơ 360°, hồ sơ gói rồi quay lại, hay tải lại trang, thì về đúng chỗ đang xem. "tiep" nghĩa là xem tiếp chỗ dở, giữ cả bộ lọc;
 * liên kết ở nơi khác trỏ sang bảng nhà thầu thì không có chữ đó nên thấy cả bảng.
 */
function pinMode() {
  const want = VIEW.mode === 'nha' ? '?xem=nha-thau&tiep' : VIEW.mode === modeKept() ? '' : `?xem=${MODE_NAME[VIEW.mode]}`;
  if (location.search !== want) try { history.replaceState(null, '', `${location.pathname}${want}`); } catch { /* khung không cho đổi địa chỉ */ }
}
const formNow = () => ({ words: $('words').value.trim(), province: $('province').value.trim(), category: normalizeCategory($('category').value), days: Number($('days').value) || 0, open: $('open').value });

/* ------------------------------------------------------------------ các lượt vừa tìm --- */
const recents = () => { const list = store.get(RECENT); return Array.isArray(list) ? list.filter((row) => row && typeof row === 'object' && typeof row.words === 'string' && row.words) : []; };
const sameAsk = (row, c) => nameKey(row.words) === nameKey(c.words) && nameKey(row.province) === nameKey(c.province || '') && String(row.category || '') === String(c.category || '');
/**
 * Lượt vừa xong: đánh dấu gói MỚI hoặc vừa đổi tình trạng so với lần tìm y như vậy trước đó, rồi ghi lại những gói đã thấy.
 * Mở lại trang (cùng một lượt) thì giữ nguyên các dấu đã đánh.
 */
function remember() {
  if (!JOB || JOB.criteria.follow || !['SUCCESS', 'PARTIAL'].includes(JOB.status) || JOB.cancelled) return;
  const c = JOB.criteria, list = recents(), had = list.find((row) => sameAsk(row, c));
  if (had?.job === JOB.id) { FRESH = { ids: new Set(had.fresh || []), since: had.before || '' }; return; }
  const seen = new Set(had?.seen || []), main = PACKS.filter((pack) => !pack.aside), fresh = had?.seen?.length ? main.filter((pack) => !seen.has(memoKey(pack))).map((pack) => pack.id) : [];
  FRESH = { ids: new Set(fresh), since: fresh.length ? had.at : '' };
  store.set(RECENT, [{ words: c.words, province: c.province || '', category: c.category || '', ...(({ days, open }) => ({ days, open }))(sent?.id === JOB.id ? sent : formNow()), at: JOB.finishedAt, job: JOB.id, all: TALLY?.all || 0, seen: main.slice(0, SEEN_KEPT).map(memoKey), fresh, before: fresh.length ? had.at : '' }, ...list.filter((row) => row !== had)].slice(0, RECENT_KEPT));
}
const recentItem = (row) => ({ kind: 'recent', text: row.words, sub: [row.province.replace(/^(?:Tỉnh|Thành phố)\s+/, '') || 'Cả nước', row.all ? `${vn(row.all)} gói` : '', row.at ? day(row.at) : ''].filter(Boolean).join(' · '), row });
function paintRecent() {
  const list = recents().slice(0, 6); $('recent').hidden = !list.length;
  $('recent').innerHTML = list.length ? `<span>Vừa tìm:</span>${list.map((row, i) => `<button type="button" class="chip" data-recent="${i}">${esc(row.words)}${row.province ? ` · ${esc(row.province.replace(/^(?:Tỉnh|Thành phố)\s+/, ''))}` : ''}</button>`).join('')}` : '';
}
const again = (row) => { fill(row); void start(); };
$('recent').addEventListener('click', (event) => { const row = recents()[Number(event.target.closest?.('[data-recent]')?.dataset.recent)]; if (row) again(row); });
const HINTS = attachWordSuggest($('words'), {
  ask: async (text) => (await send('DISCOVER_SUGGEST', { text }))?.items || [],
  recent: () => (JOB?.status === 'RUNNING' ? [] : recents().slice(0, 6).map(recentItem)),
  pick: (item) => { if (item.row) { again(item.row); return; } $('words').value = item.text; touched = true; paintPicks(); void start(); }
});

/* ------------------------------------------------------------------ bắt đầu, dừng --- */
async function start({ stage = '', exact = false, view = null, keep = false, aim = null } = {}) {
  if (starting || JOB?.status === 'RUNNING') return;
  const payload = { ...formNow(), focusTab: false, exact };
  if (!payload.words) { say('Gõ ít nhất một từ gợi ý, hoặc bấm một từ mẫu ở trên.', 'warn'); $('words').focus(); return; }
  // Chỉ cần gói chưa mở thầu thì khỏi hỏi các gói đã có kết quả: nhanh hơn vài giây. Điều gõ trong ô ("đã có kết quả", "đang mời") thắng ô Tình trạng.
  payload.results = ((exact ? '' : readAsk(payload.words).view?.side) || payload.open) !== 'chua';
  HINTS.hide(); starting = true; $('go').disabled = true; say('');
  const kept = keep && DATA ? { JOB, DATA, FRESH, aim: aim && titlesOf(aim).title, view: { ...VIEW }, form: { ...formNow(), words: JOB?.criteria?.words || '' }, revision } : null;
  store.set(SCOPE, { province: payload.province, category: payload.category, days: payload.days, open: payload.open, mode: modeKept() });
  const reply = await askEgp(payload);
  starting = false;
  if (!reply?.ok) {
    if (JOB) regroup();
    $('go').disabled = JOB?.status === 'RUNNING';
    say(reply?.message || 'Chưa bắt đầu tìm được.', 'error');
    if (reply?.field && $(reply.field)) $(reply.field).focus();
    return;
  }
  KEPT = kept; borrowed = false; restored = false; revision = null; FIRMS.reset({ pack: aim }); if (aim) VIEW.mode = 'nha'; sent = { id: reply.id, days: payload.days, open: payload.open }; EXPANDED.clear(); FRESH = { ids: new Set(), since: '' };
  await refresh();
  const asked = JOB?.id === reply.id ? JOB.criteria : null, said = view || asked?.view || {};
  // Điều gõ kèm trong ô ("khoảng 15 tỷ", "đã có kết quả") thắng ô Tình trạng; ô Tình trạng thắng nút vừa bấm ở trang khác.
  Object.assign(VIEW, NO_FILTER, { side: said.side || payload.open || (stage === 'OPEN' ? 'chua' : ''), stage: said.stage || (said.side || payload.open ? '' : stage), minPrice: said.minPrice || 0, maxPrice: said.maxPrice || 0, year: said.year || 0 });
  preset = VIEW.side || VIEW.stage ? { side: VIEW.side, stage: VIEW.stage } : null;
  $('quick').value = ''; paintPrices(); regroup();
  // Hiểu ô nhập thế nào thì viết lại đúng như thế ("hồ chứa kè lâm đồng" → "hồ chứa, kè" ở Tỉnh Lâm Đồng). Người dùng đã kịp gõ tiếp thì để yên.
  if (asked && $('words').value.trim() === payload.words && $('province').value.trim() === payload.province) {
    $('words').value = asked.words;
    if (asked.province && asked.province !== payload.province) { $('province').value = asked.province; store.set(SCOPE, { province: asked.province, category: payload.category, days: payload.days, open: payload.open, mode: modeKept() }); }
    paintPicks();
  }
  // Điện thoại, iPad: đưa phần tiến trình lên đầu màn hình để kết quả hiện ra ngay bên dưới, khỏi phải cuộn tìm.
  $('run').scrollIntoView?.({ block: TOUCH ? 'start' : 'nearest', behavior: 'instant' });
}
$('go').addEventListener('click', () => start());
// Ô từ gợi ý là ô tìm chính nên phím Tìm/Enter là chạy. Ở ô tỉnh, Enter chỉ để chọn gợi ý (lib/enter-search.js).
enterToSearch($('words'), () => start(), { main: true });
$('stop').addEventListener('click', async () => { $('stop').disabled = true; $('stop').textContent = 'Đang dừng…'; await send('CANCEL_DISCOVER'); $('stop').disabled = false; $('stop').textContent = 'Dừng'; await refresh(); });
// Phím "/" đưa con trỏ vào ô tìm từ bất cứ đâu trên trang, như các trang tìm kiếm lớn.
document.addEventListener('keydown', (event) => {
  if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || event.target.closest?.('input,textarea,select,[contenteditable="true"],dialog')) return;
  event.preventDefault(); $('words').focus(); $('words').select();
});

/* ------------------------------------------------------------------ nhịp cập nhật --- */
/** Trang khác vừa trao từ khoá sang và sắp chạy ngay: khoan hiện kết quả của lượt trước, kẻo loé lên một danh sách chẳng liên quan. */
let quietly = false;
let checking = false, filled = false;
/** Lượt của bộ săn hoặc của câu hỏi nhắn từ Telegram đang chạy (4.29.0). Kết quả đang xem vẫn nguyên; bấm tìm thì lượt đó tự nhường. */
let OTHER = null;
/**
 * Cập nhật từ nền. Đang có lượt cập nhật khác thì chờ nó xong rồi hỏi thêm một lượt: tới 4.30.0 trường hợp đó trả về ngay, nên trang mở đúng lúc đang có lượt tìm thì không viết lại ô chữ cho
 * có dấu, và nút đọc hồ sơ có thể đứng mãi ở "Đang đọc…".
 */
let refreshing = null, nextRefresh = null;
function refresh() { return refreshing ? (nextRefresh ||= refreshing.then(() => { nextRefresh = null; return refresh(); })) : (refreshing = update().catch(() => {}).finally(() => { refreshing = null; })); }
async function update() {
  const ran = JOB?.status === 'RUNNING';
  try {
    const state = await send('GET_DISCOVER_STATE', { revision, have: JOB?.id || '' });
    if (!state?.ok) return;
    if (!state.unchanged) {
      const busy = OTHER; revision = state.revision; OTHER = state.other && state.other.kind !== 'follow' ? state.other : null; paintOther(); if (busy && !OTHER && busy.kind !== 'firms') void loadFollows();
      if (state.other?.kind === 'follow') { checking = true; paintRun({ status: 'RUNNING', message: state.other.message, criteria: { follow: true } }); return; }
      if (state.same) return;
      const checked = checking; checking = false;
      // Đang xem lại kết quả cũ hơn (nút "Quay lại kết quả trước"): nền giữ lượt khác, đừng để lượt đó đè lên màn hình.
      if (borrowed) { if (checked) await loadFollows(true); render(); return; }
      JOB = state.job; DATA = state.data;
      // Mở lại trang: điền lại đúng điều đã tìm, trừ khi người dùng đã kịp gõ gì đó.
      // Lượt trước tìm theo mã thì không có tỉnh: giữ tỉnh, loại gói đang nhớ.
      if (!filled && restored && !touched && JOB) { filled = true; fill(isCode(JOB.criteria?.words) ? { words: JOB.criteria.words } : { ...JOB.criteria, open: undefined }); Object.assign(VIEW, pickView(JOB.criteria?.view)); paintPrices(); }
      if (!quietly || JOB?.status === 'RUNNING') regroup();
      if (ran && ['SUCCESS', 'PARTIAL'].includes(JOB?.status) && !JOB.cancelled) void NEEDS.searched();
      if (checked) await loadFollows(true);
    }
  } finally {
    const running = JOB?.status === 'RUNNING' || checking, settling = Boolean(JOB) && !running && !JOB.kept && ['SUCCESS', 'PARTIAL'].includes(JOB.status) && !restored;
    waits = settling ? waits + 1 : 0;
    clearTimeout(timer);
    if (running || OTHER || (settling && waits < 10)) timer = setTimeout(refresh, 1000);
    else if (waits) void loadFollows();
  }
}
function paintOther() {
  const reading = OTHER?.kind === 'firms'; FIRMS.progress(reading ? OTHER : null);
  // Đang xem Nhà thầu thì tiến trình đọc hồ sơ nằm ngay trong khung chấm điểm, khỏi lặp lại ở đây.
  $('other').hidden = !OTHER || (reading && VIEW.mode === 'nha'); if (!OTHER) return;
  const what = OTHER.kind === 'units' ? `Đang cập nhật chủ đầu tư ở ${OTHER.label} từ e-GP` : OTHER.kind === 'bot' ? `Đang trả lời câu nhắn từ Telegram “${OTHER.label}”` : reading ? (OTHER.label ? `Bộ săn “${OTHER.label}” vừa thấy kết quả, đang đọc hồ sơ đơn vị trúng` : 'Đang đọc hồ sơ nhà thầu') : `Bộ săn “${OTHER.label}” đang chạy`;
  $('other-text').textContent = `${what}. ${OTHER.message || ''} Cứ bấm tìm nếu cần, lượt này tự nhường.`;
}
$('other-stop').addEventListener('click', async () => { $('other-stop').disabled = true; await send('CANCEL_DISCOVER'); $('other-stop').disabled = false; await refresh(); });
const pickView = (view = {}) => ({ side: view.side || '', stage: view.stage || '', minPrice: view.minPrice || 0, maxPrice: view.maxPrice || 0, year: view.year || 0 });
document.addEventListener('visibilitychange', () => { if (!document.hidden && (checking || OTHER || JOB?.status === 'RUNNING')) void refresh(); if (!document.hidden) void loadOwn(); });
/* Đếm ngược hạn nộp tính theo phút; đọc giờ máy, không hỏi nền. */
const minute = setInterval(() => { if (!document.hidden && PROJECTS.length && JOB?.status !== 'RUNNING' && VIEW.mode !== 'nha') regroup(); }, 60_000);
window.addEventListener('pagehide', () => { clearTimeout(timer); clearInterval(minute); });

/* ------------------------------------------------------------------ hiện kết quả --- */
const context = () => ({ words: [...(JOB?.criteria?.phrases || []), ...(JOB?.criteria?.wide || []), ...(JOB?.criteria?.relaxed || [])], kept: Boolean(JOB?.kept), now: Date.now(), criteria: JOB?.criteria || {}, fresh: FRESH.ids, followed: new Set(FOLLOWS.flatMap((entry) => entry.ids)), needs: (pack) => NEEDS.block(needOf(pack)), fit: fitFor, report: (pack) => (awarded(pack) ? REPORTS.card(reportOf(pack)) : null) });
/* HỒ SƠ MỜI THẦU ĐÒI GÌ (4.31.0): khung Chương III trên thẻ gói đang mời, thanh đọc nhiều gói ở trên danh sách. */
let AIMED = []; const needMemo = new WeakMap();
/* 4.34.0: mức hợp của từng gói chưa mở với hợp đồng tương tự công ty đã khai. Số liệu công ty lấy một lần khi mở trang và mỗi lần quay lại trang (có thể vừa khai thêm ở thẻ khác). */
let OWN = null, OWN_WORKS = [], fitMemo = new WeakMap();
const fitFor = (pack) => { if (!OWN_WORKS.length || pack.side === 'da') return null; if (!fitMemo.has(pack)) fitMemo.set(pack, fitOf(pack, OWN, { works: OWN_WORKS })); const fit = fitMemo.get(pack); return fitTold(fit) ? fit : null; };
async function loadOwn() {
  const reply = await send('GET_NEEDS', { own: true }).catch(() => null); if (!reply?.ok || !reply.own) return;
  const stamp = JSON.stringify([reply.own.contracts, reply.own.rows?.length]); if (stamp === loadOwn.stamp) return; loadOwn.stamp = stamp;
  OWN = reply.own; OWN_WORKS = fitWorks(OWN); fitMemo = new WeakMap(); if (PACKS.length && VIEW.mode === 'goi') render();
}
const needOf = (pack) => { if (!needMemo.has(pack)) needMemo.set(pack, { no: pack.notifyNo, version: String(pack.key || '').split('::')[1] || '', url: pack.url ? safeSource(pack.url) : '', price: Number(pack.price) || 0, title: titlesOf(pack).title, project: Boolean(pack.project), open: pack.stage === 'OPEN' }); return needMemo.get(pack); };
const NEEDS = needsPanel({ send, store, bar: $('needs-bar'), list: () => (VIEW.mode === 'goi' ? AIMED : []), repaint: () => render(), tell: (text, tone) => tell(text, tone) });
/* BÁO CÁO ĐÁNH GIÁ (4.32.0): nút trên thẻ gói đã có kết quả, nút tải cả loạt ở hàng công cụ. Máy tính tải qua phần mềm hỗ trợ của e-GP; iPad chỉ được chỉ đường. */
let AWARDED = []; const reportMemo = new WeakMap(), awarded = (pack) => pack.stage === 'DONE' && Boolean(pack.url && pack.notifyNo);
const reportOf = (pack) => { if (!reportMemo.has(pack)) reportMemo.set(pack, { id: pack.id, no: pack.notifyNo, url: safeSource(pack.url), title: titlesOf(pack).title, investor: pack.investor, winner: pack.winner, winningPrice: pack.winningPrice, awardDate: pack.awardDate }); return reportMemo.get(pack); };
const REPORTS = reportsPanel({ send, list: () => (VIEW.mode === 'goi' ? AWARDED : []), button: $('reports'), dialog: $('cloud'), auto: $('reports-auto'), tell: (text, tone, links, still) => tell(text, tone, links, still) });
const LIST = pagedList({ host: $('list'), nav: $('pages'), size: pageSize(20, 10), noun: 'dự án', row: (project) => projectCard(project, { ...context(), all: EXPANDED.has(project.id) }), empty: emptyHtml });
const FIRMS = firmsPanel({ $, send, store, repaint: () => render(), follow: async () => { revision = null; await refresh(); }, tell: (text, tone) => tell(text, tone) });
const PACK_LIST = pagedList({ host: $('packs'), nav: $('pack-pages'), size: pageSize(20, 10), noun: 'gói thầu', row: (pack) => packageCard(pack, context()), empty: emptyHtml });

function regroup() {
  const running = JOB?.status === 'RUNNING';
  PROJECTS = JOB && DATA ? buildProjects(DATA, JOB.criteria) : [];
  COUNTS = countProjects(PROJECTS);
  PACKS = buildPackages(PROJECTS, JOB?.criteria || {}); TALLY = countPackages(PACKS);
  if (JOB && !running) remember();
  render();
}
/** Bộ lọc đang chọn, dạng dùng được cho filterPackages. */
const packView = (skip = {}) => { const text = VIEW.text.trim(); return { ...VIEW, matches: text ? compileKeyword(text, { live: true }) : null, ...skip }; };
/** Các điều đang lọc ngoài nhóm và tình trạng, để hiện thành nút bỏ được. */
function chipsNow() {
  if (VIEW.mode === 'nha') return FIRMS.chips();
  const out = [], price = VIEW.minPrice && VIEW.maxPrice ? `Giá ${moneyShort(VIEW.minPrice)} đến ${moneyShort(VIEW.maxPrice)}` : VIEW.minPrice ? `Giá từ ${moneyShort(VIEW.minPrice)}` : VIEW.maxPrice ? `Giá đến ${moneyShort(VIEW.maxPrice)}` : '';
  if (price) out.push({ key: 'price', label: price });
  if (VIEW.mode === 'duan') return VIEW.project ? [...out, { key: 'project', label: PROJECTS.find((project) => project.id === VIEW.project)?.name || 'Một dự án' }] : out;
  if (VIEW.stage === 'KNOWN') out.push({ key: 'stage', label: PACK_LABEL.KNOWN });
  if (VIEW.year) out.push({ key: 'year', label: `Năm ${VIEW.year}` });
  if (VIEW.owner) out.push({ key: 'owner', label: VIEW.owner });
  if (VIEW.local) out.push({ key: 'local', label: VIEW.local });
  if (VIEW.winner) out.push({ key: 'winner', label: `${VIEW.winner} trúng` });
  if (NEEDS.filtering()) out.push({ key: 'needs', label: `Chương III: ${NEEDS.filterLabel()}` });
  return out;
}
function paintPrices() { for (const [id, key] of [['from', 'minPrice'], ['to', 'maxPrice']]) $(id).value = VIEW[key] ? billionText(VIEW[key]) : ''; }
function paintRun(job) {
  show($('run'), job?.status === 'RUNNING');
  if (job?.status !== 'RUNNING') return;
  $('run-text').textContent = job.message || 'Đang tìm trên e-GP…';
  $('run-steps').hidden = Boolean(job.criteria?.follow);
  if (!job.criteria?.follow) $('run-steps').innerHTML = runStages(job, DATA).map((step) => `<li data-state="${step.state}"><b>${esc(step.label)}</b>${esc(step.note)}</li>`).join('');
  $('go').disabled = true;
}
function render() {
  const running = JOB?.status === 'RUNNING', goi = VIEW.mode === 'goi', nha = VIEW.mode === 'nha'; pinMode();
  $('go').disabled = starting || running || checking;
  if (!checking) paintRun(JOB);
  show($('first'), !JOB); if (!JOB) paintRecent();
  // Chưa lấy được gì mà đã lỗi: chỉ cần một câu báo, không vẽ bảng toàn số 0.
  const bare = JOB?.status === 'ERROR' && !PROJECTS.length;
  show($('result'), Boolean(JOB) && !bare && (PROJECTS.length > 0 || !running));
  show($('back'), Boolean(KEPT) && !running); if (KEPT) $('back-text').innerHTML = `${KEPT.aim ? `Đang xem ai đủ sức làm gói “${esc(KEPT.aim)}”, dựa trên các gói tương tự đã có kết quả` : 'Đang xem gói tương tự'}. Kết quả tìm “${esc(KEPT.JOB?.criteria?.words || '')}” vẫn còn.`;
  paintOther(); if (!nha || !JOB) FIRMS.hide();
  if (bare) say(JOB.message || 'e-GP chưa trả lời.', 'error');
  if (!JOB || bare) return;
  const c = JOB.criteria, at = JOB.finishedAt || JOB.startedAt, when = at ? STAMP.format(new Date(at)) : '';
  // Đang tìm thì giữ ô lọc dù chưa có gì; xong mà vẫn không có thì bỏ lọc và nói rõ, không để màn hình trống.
  const wanted = preset && !running && PACKS.length ? preset : null, none = wanted && !filterPackages(PACKS, { ...wanted, aside: true }).length ? wanted : null;
  if (none) { VIEW.side = ''; VIEW.stage = ''; preset.none = none.none || (none.stage ? PACK_LABEL[none.stage].toLowerCase() : SIDE_LABEL[none.side].toLowerCase()); preset.side = ''; preset.stage = ''; }
  // Hai khung và tiêu đề cùng đếm trên phần còn lại sau khi lọc giá, năm, chủ đầu tư, chữ: mọi con số trên màn hình khớp nhau.
  const seen = goi ? countPackages(filterPackages(PACKS, packView({ side: '', stage: '', aside: true })).filter((pack) => NEEDS.keeps(needOf(pack)))) : null;
  $('mode-goi').textContent = vn(TALLY.all); $('mode-duan').textContent = vn(COUNTS.projects);
  for (const button of $('mode').children) button.setAttribute('aria-pressed', String(button.dataset.mode === VIEW.mode));
  for (const [name, off] of [['.only-goi', !goi], ['.only-nha', !nha], ['.not-nha', nha]]) for (const el of document.querySelectorAll(name)) el.hidden = off;
  $('result-title').textContent = nha ? FIRMS.paint({ job: JOB, packs: PACKS, searching: running }) : goi ? (running ? `Đã thấy ${vn(TALLY.all)} gói thầu, đang tìm tiếp` : seen.all < TALLY.all ? `${vn(seen.all)} gói khớp bộ lọc, trong ${vn(TALLY.all)} gói tìm được` : TALLY.all ? `${vn(TALLY.all)} gói thầu: ${vn(TALLY.chua)} chưa mở, ${vn(TALLY.da)} đã mở${TALLY.stages.KNOWN ? `, ${vn(TALLY.stages.KNOWN)} chưa rõ` : ''}` : 'Không thấy gói thầu nào')
    : running ? `Đã thấy ${COUNTS.projects} dự án, đang tìm tiếp` : COUNTS.projects ? `${COUNTS.projects} dự án, ${COUNTS.plans} kế hoạch, ${COUNTS.tenders} gói mời thầu` : 'Không thấy dự án nào';
  $('mode-nha').textContent = vn(FIRMS.count(PACKS));
  $('result-sub').textContent = `${scopeText(c)}${c.former?.length ? ` (gồm cả hồ sơ cũ của ${c.former.join(', ')})` : ''}${running || !when ? '' : ` · ${restored ? 'kết quả lượt trước, ' : ''}${when}`}`;
  const extra = [];
  if (!running && preset?.none) extra.push({ tone: 'info', html: `Không thấy gói nào ${esc(preset.none)} có từ này. Bên dưới là mọi gói tìm được.` });
  if (goi && !running && FRESH.ids.size) extra.push({ tone: 'ok', html: `So với lần tìm ${esc(STAMP.format(new Date(FRESH.since)))}, có ${vn(FRESH.ids.size)} gói mới hoặc vừa đổi tình trạng, đánh dấu <span class="pill pk-new">Mới</span>.` });
  // Kết quả do bản trước 4.28.0 tìm (chưa có `results`) hiện lại sau khi cập nhật: thiếu hẳn nhóm đã có kết quả, không nói thì tưởng là không có.
  if ((goi || nha) && !running && c.results !== true && !c.code && !c.notice && c.days !== undefined) extra.push({ tone: 'info', html: `${c.results === false ? 'Lượt này chỉ hỏi gói chưa mở thầu.' : 'Kết quả này tìm bằng bản trước, chưa hỏi các gói đã có kết quả.'} <button type="button" class="btn light sm" data-everything>${c.results === false ? 'Tìm cả gói đã mở thầu' : 'Tìm lại cho đủ'}</button>` });
  if (nha && !running && c.results === true && c.days > 0 && c.days < 1825 && !c.older && !c.code && !c.notice) extra.push({ tone: 'info', html: `Lượt này chỉ lấy gói trong ${c.days >= 365 ? `${Math.round(c.days / 365)} năm` : `${Math.round(c.days / 30)} tháng`} gần đây. Nhà thầu trúng cùng hạng mục từ trước đó thì chưa có trong bảng. <button type="button" class="btn light sm" data-five-years>Tìm lại trong 5 năm</button>` });
  // Các câu cùng loại gom vào một khung, để kết quả không bị đẩy xuống tận cuối màn hình.
  const notes = [...extra, ...notesFor(JOB, PROJECTS, goi || nha ? PACKS : null)];
  $('notes').innerHTML = ['error', 'warn', 'ok', 'info'].map((tone) => { const same = notes.filter((note) => note.tone === tone); return same.length ? `<div class="notice ${tone}">${same.map((note) => `<p>${note.html}</p>`).join('')}</div>` : ''; }).join('');
  document.body.toggleAttribute('data-found', PROJECTS.length > 0);
  show($('tools'), PROJECTS.length > 0); show($('more'), PROJECTS.length > 0 && !nha);
  $('quick').placeholder = nha ? 'Tên nhà thầu, mã số thuế, đơn vị liên danh…' : 'Tên hồ, tên xã, chủ đầu tư, nhà thầu, mã…';
  $('active').innerHTML = activeChips(chipsNow());
  // Tìm bằng mã thì không có gì để tự tìm lại: muốn canh một gói thì bấm Theo dõi trên thẻ của nó.
  show($('hunt'), Boolean(c.phrases?.length) && !c.code && !c.notice); if ($('hunt').hidden) openDaily(false); else if (!$('daily').hidden) paintDaily();
  for (const id of ['tele', 'hunt']) $(id).disabled = borrowed || running;
  $('more-head').textContent = goi ? 'Lọc thêm theo giá, chủ đầu tư, xã, năm' : 'Lọc thêm theo giá';
  $('excel').disabled = borrowed; $('excel').title = borrowed ? 'Đang xem lại kết quả trước. Bấm Tìm gói thầu lần nữa rồi xuất.' : '';
  $('firms').hidden = !nha; $('firm-pages').hidden = !nha;
  if (goi) renderPacks(running, seen); else if (nha) renderFirms(); else renderProjects();
  if (goi && !running) NEEDS.sync(); else $('needs-bar').hidden = true;
  if (goi) REPORTS.sync(); else { $('reports').hidden = true; $('reports-tele').hidden = true; }
  const dropped = DATA?.dropped || [], total = Math.max(Number(JOB.droppedCount) || 0, dropped.length);
  show($('dropped'), !running && dropped.length > 0);
  $('dropped-title').textContent = `Đã bỏ ${total.toLocaleString('vi-VN')} dòng e-GP trả về mà không khớp: xem vì sao`;
  if ($('dropped').open) $('dropped-body').innerHTML = droppedHtml(dropped);
  if ($('log').open) $('log-body').innerHTML = stepTable(JOB);
}
/** Cách xem Nhà thầu tự vẽ phần của nó; ở đây chỉ cất phần của hai cách xem kia. */
function renderFirms() {
  for (const id of ['sides', 'groups', 'packs', 'pack-pages', 'aside', 'list', 'pages']) $(id).hidden = true;
  show($('stages'), false); show($('stage-note'), false); PACK_LIST.clear(); LIST.clear(); paintGroups('');
}
function renderProjects() {
  for (const id of ['sides', 'groups', 'packs', 'pack-pages', 'aside']) $(id).hidden = true;
  PACK_LIST.clear(); paintGroups(''); $('list').hidden = false; $('pages').hidden = false;
  if (VIEW.stage && !COUNTS.stages[VIEW.stage] && JOB.status !== 'RUNNING') VIEW.stage = '';
  $('stages').innerHTML = stageTiles(COUNTS, VIEW.stage);
  show($('stages'), PROJECTS.length > 0);
  show($('stage-note'), Object.values(COUNTS.stages).reduce((sum, count) => sum + count, 0) > COUNTS.projects);
  const text = VIEW.text.trim();
  const list = sortProjects(filterProjects(VIEW.project ? PROJECTS.filter((project) => project.id === VIEW.project) : PROJECTS, { stage: VIEW.stage, minPrice: VIEW.minPrice, matches: text ? compileKeyword(text, { live: true }) : null }), VIEW.sort);
  LIST.set(list, JSON.stringify([JOB.id, VIEW.mode, VIEW.stage, VIEW.sort, VIEW.minPrice, VIEW.text, VIEW.project]));
}
/** Phần tiêu đề nhóm (và thẻ khi xem cả hai nhóm). Chữ không đổi thì không dựng lại, để đang đọc không bị giật. */
let grouped = null;
function paintGroups(html) { $('groups').hidden = !html; if (html === grouped) return; grouped = html; $('groups').innerHTML = html; }
function renderPacks(running, seen) {
  show($('stages'), false); show($('stage-note'), false); $('list').hidden = true; $('pages').hidden = true; LIST.clear();
  $('sides').hidden = !PACKS.length; $('sides').innerHTML = sidePanels(seen, VIEW);
  // Các ô chọn đếm trên phần còn lại sau khi áp các bộ lọc khác, để con số trong ô luôn đúng với danh sách sẽ hiện ra.
  const facets = { owner: facetsOf(filterPackages(PACKS, packView({ owner: '' }))).owners, local: facetsOf(filterPackages(PACKS, packView({ local: '' }))).locals, year: facetsOf(filterPackages(PACKS, packView({ year: 0 }))).years };
  for (const [id, all] of [['owner', 'Mọi chủ đầu tư'], ['local', 'Mọi nơi'], ['year', 'Mọi năm']]) {
    const current = VIEW[id], rows = facets[id].some((row) => String(row.value) === String(current)) || !current ? facets[id] : [{ value: current, count: 0 }, ...facets[id]];
    $(id).innerHTML = optionsOf(rows, all, current || ''); $(id).disabled = !rows.length;
  }
  const every = sortPackages(filterPackages(PACKS, packView()), VIEW.sort); AIMED = every.map(needOf); const list = every.filter((pack) => NEEDS.keeps(needOf(pack))); AWARDED = list.filter(awarded).map(reportOf); const both = !VIEW.side && !VIEW.stage && VIEW.sort === 'relevance' && list.length > 0;
  // Mặt bằng giá đứng ngay đầu nhóm Đã mở thầu, tính trên đúng các gói đang lọc.
  const done = list.filter((pack) => pack.stage === 'DONE'), insight = running ? '' : insightHtml(awardInsight(done), done.length < TALLY.stages.DONE ? 'của các gói đang lọc' : '');
  $('packs').hidden = both; $('pack-pages').hidden = both;
  if (both) {
    PACK_LIST.clear();
    // Đang xem cả hai nhóm: mỗi nhóm vài gói đứng đầu, bấm là mở cả nhóm.
    const ctx = context(), html = ['chua', 'da', ''].map((side) => { const rows = list.filter((pack) => pack.side === side); return rows.length ? groupHead(side, rows.length, shownOf(rows.length)) + (side === 'da' ? insight : '') + rows.slice(0, shownOf(rows.length)).map((pack) => packageCard(pack, ctx)).join('') : ''; }).join('');
    paintGroups(html);
  } else {
    // Đang xem một nhóm: tên nhóm ở trên cùng, kèm đường quay ra cả hai.
    paintGroups((VIEW.side || VIEW.stage === 'KNOWN' ? groupHead(VIEW.side, list.length, list.length, VIEW.stage) : '') + (VIEW.side === 'da' ? insight : ''));
    PACK_LIST.set(list, JSON.stringify([JOB.id, VIEW, NEEDS.filtering()])); }
  const hidden = VIEW.aside ? 0 : filterPackages(PACKS, packView({ aside: true })).length - list.length;
  $('aside').hidden = running || !(hidden > 0 || VIEW.aside);
  $('aside').innerHTML = VIEW.aside ? 'Đang hiện cả gói tư vấn, bảo hiểm đi kèm. <button type="button" class="btn light sm" data-aside="">Ẩn đi</button>' : `Còn ${vn(hidden)} gói tư vấn, bảo hiểm và gói phụ của các dự án này. <button type="button" class="btn light sm" data-aside="1">Hiện cả các gói đó</button>`;
}
function emptyHtml() {
  if (!JOB || JOB.status === 'RUNNING') return '<div class="notice info">Đang chờ e-GP trả lời…</div>';
  if (VIEW.mode === 'goi' ? PACKS.length : PROJECTS.length) return `<div class="notice info">Không có ${VIEW.mode === 'goi' ? 'gói' : 'dự án'} nào khớp bộ lọc đang chọn. <button type="button" class="btn light sm" data-clear>Bỏ lọc</button></div>`;
  const c = JOB.criteria, code = c.code || c.notice, tries = [];
  if (!code && c.days && !c.older) tries.push(['days', '0', 'Tìm mọi thời gian']);
  if (!code && c.category) tries.push(['category', '', 'Tìm mọi loại gói']);
  if (!code && c.province) tries.push(['province', '', 'Tìm cả nước']);
  const near = code ? [] : nearWords(c.words, 4), elsewhere = (DATA?.dropped || []).filter((row) => ['far', 'near'].includes(row.type)).slice(0, 5);
  return `<div class="notice info"><b>e-GP không trả về gì khớp với ${esc(scopeText(c))}.</b> ${code ? 'Kiểm tra lại mã đã gõ.' : 'Thử nới một chút:'}`
    + `<div class="dc-try">${tries.map(([field, value, label]) => `<button type="button" class="btn light sm" data-try="${field}" data-value="${value}">${label}</button>`).join('')}${near.map((word) => `<button type="button" class="btn light sm" data-try="words" data-value="${esc(word)}">Tìm “${esc(word)}”</button>`).join('')}</div>`
    + `${elsewhere.length ? `<p>Có ${vn(elsewhere.length)} hồ sơ đúng chữ nhưng ngoài phạm vi đang chọn:</p><ul>${elsewhere.map((row) => `<li>${esc(row.project || row.name)} <span class="muted">(${esc(row.why)})</span></li>`).join('')}</ul>` : ''}</div>`;
}

/* ------------------------------------------------------------------ bấm trên kết quả --- */
const clearFilters = () => { NEEDS.clearFilter(); Object.assign(VIEW, NO_FILTER); preset = null; $('quick').value = ''; paintPrices(); };
const packOf = (event) => { const id = event.target.closest?.('[data-pack]')?.dataset.pack; return id ? PACKS.find((pack) => pack.id === id) : null; };
function onResult(event) {
  if (event.target.closest?.('[data-clear]')) { clearFilters(); render(); return; }
  const more = event.target.closest?.('[data-plans]');
  if (more) {
    const at = [...$('list').children].indexOf(more.closest('.dc-card')), from = more.parentNode.querySelectorAll('.dc-plan').length;
    EXPANDED.add(more.dataset.plans); render();
    $('list').children[at]?.querySelectorAll('.dc-plan')[from]?.querySelector('a,summary')?.focus({ preventScroll: true });   // nút vừa bấm đã mất: bàn phím đứng ở kế hoạch kế tiếp
    return;
  }
  const next = event.target.closest?.('[data-try]');
  if (next) { $(next.dataset.try).value = next.dataset.value; paintPicks(); void start(); return; }
  const group = event.target.closest?.('.pk-group [data-side]');
  if (group) { Object.assign(VIEW, { side: group.dataset.side, stage: group.dataset.stage }); render(); $('sides').scrollIntoView?.({ block: 'start', behavior: 'instant' }); return; }
  if (event.target.closest?.('[data-firms]')) { toFirms(() => FIRMS.clear()); return; }
  const winner = event.target.closest?.('[data-winner]')?.dataset.winner;
  if (winner) { Object.assign(VIEW, { winner, side: 'da', stage: 'DONE' }); render(); $('active').scrollIntoView?.({ block: 'start', behavior: 'instant' }); return; }
  const act = event.target.closest?.('[data-act]'), pack = act && packOf(event);
  if (pack) void { follow: toggleFollow, similar: findSimilar, project: openProject, share: shareOne, able: whoCan, firm: (one) => toFirms(() => FIRMS.onlyWinners(one)),
    report: (one) => REPORTS.press(reportOf(one)), 'report-folder': (one) => REPORTS.folder(reportOf(one)), 'report-cloud': () => REPORTS.cloud(), 'report-settings': () => downloadSettings(),
    'report-send': (one) => REPORTS.post(reportOf(one)), 'report-copy': (one, button) => REPORTS.copy(button) }[act.dataset.act]?.(pack, act);
}
/** Sang cách xem Nhà thầu. `aim`: việc phải làm trước khi vẽ (chấm cho gói nào, chỉ xem đơn vị nào). */
function toFirms(aim) {
  Object.assign(VIEW, NO_FILTER, { mode: 'nha' }); preset = null; $('quick').value = ''; FIRMS.find(''); paintPrices(); aim(); render(); void FIRMS.loadWatched();
  $('result').scrollIntoView?.({ block: 'start', behavior: 'instant' });
}
/**
 * "Ai đủ sức làm gói này". Lượt đang có tìm theo loại công trình và đã gồm các gói có kết quả thì chấm luôn. Tìm theo tên riêng ("kè suối Đạ Hàm") thì chỉ thấy vài gói của
 * chính công trình đó: hỏi thêm các gói cùng loại rồi mới chấm, kết quả đang xem giữ lại để quay về.
 */
function whoCan(pack) {
  const c = JOB.criteria, ready = c.results === true && c.phrases?.length > 0 && !c.phrases.some(isNamed) && packTrades(pack, tradesOf(c, PACKS)).length > 0 && FIRMS.count(PACKS) >= 3;
  if (ready) { toFirms(() => FIRMS.aimAt(pack)); return; }
  const ask = similarAsk(pack, c); if (!ask) return;
  const form = formNow(); fill({ ...ask, open: 'da' });
  void start({ keep: true, aim: pack }).then(() => { if (KEPT) KEPT.form = { ...form, words: KEPT.form.words }; });
}
for (const id of ['list', 'packs', 'groups']) $(id).addEventListener('click', onResult);
async function toggleFollow(pack, button) {
  const on = !FOLLOWS.some((entry) => entry.ids.includes(pack.id));
  button.disabled = true; const reply = await send('SET_FOLLOW', { on, id: pack.id, pack: on ? pack : null }); button.disabled = false;
  if (!reply?.ok) { say(reply?.message || 'Chưa lưu được.', 'error'); return; }
  FOLLOWS = reply.follows; paintFollows(); render();
  for (const id of ['groups', 'packs']) $(id).querySelector(`[data-pack="${CSS.escape(pack.id)}"] [data-act="follow"]`)?.focus({ preventScroll: true });
}
/** Gói tương tự đã có kết quả: một lượt tìm mới, giữ kết quả đang xem để quay lại. */
function findSimilar(pack) {
  const ask = similarAsk(pack, JOB.criteria); if (!ask) return;
  const form = formNow(); fill({ ...ask, open: 'da' });
  void start({ view: ask.view, keep: true }).then(() => { if (KEPT) KEPT.form = { ...form, words: KEPT.form.words }; });
}
function openProject(pack) {
  Object.assign(VIEW, NO_FILTER, { mode: 'duan', project: pack.projectId }); preset = null; $('quick').value = ''; paintPrices(); render();
  $('tools').scrollIntoView?.({ block: 'start', behavior: 'instant' });
}
async function shareOne(pack, button) {
  const how = await sendText([shareText(pack), ...NEEDS.lines(needOf(pack))].join('\n')), label = button.querySelector('span');
  if (how === 'copied') { label.textContent = 'Đã chép, dán vào Zalo'; setTimeout(() => { label.textContent = 'Gửi'; }, 2600); }
  else if (!how) say('Trình duyệt không cho chép. Mở e-GP rồi chép đường dẫn của gói.', 'warn');
}
$('back-go').addEventListener('click', () => {
  if (!KEPT) return;
  ({ JOB, DATA, FRESH } = KEPT); Object.assign(VIEW, KEPT.view); fill(KEPT.form); $('quick').value = VIEW.text; paintPrices();
  KEPT = null; preset = null; borrowed = true; FIRMS.reset(); regroup(); $('result').scrollIntoView?.({ block: 'start', behavior: 'instant' });
});
/* Nút nằm trong các câu báo: đổi đúng những ô ghi trong nút rồi tìm lại. */
$('notes').addEventListener('click', (event) => {
  if (JOB?.status === 'RUNNING') return;
  if (event.target.closest?.('[data-everything]')) { $('open').value = ''; void start(); return; }
  if (event.target.closest?.('[data-five-years]')) { $('days').value = '1825'; if ($('open').value === 'chua') $('open').value = ''; void start(); return; }
  const button = event.target.closest?.('[data-set-words]');
  if (!button) return;
  $('words').value = button.dataset.setWords; if (button.dataset.setProvince) $('province').value = button.dataset.setProvince;
  paintPicks(); void start({ exact: Boolean(button.dataset.exact) });
});
$('mode').addEventListener('click', (event) => {
  const mode = event.target.closest?.('[data-mode]')?.dataset.mode; if (!mode || mode === VIEW.mode) return;
  Object.assign(VIEW, { mode, side: '', stage: '', text: '', project: '' }); $('quick').value = ''; FIRMS.find(''); FIRMS.clear(); preset = null; tell('');
  store.set(SCOPE, { ...(store.get(SCOPE) || {}), mode }); render(); if (mode === 'nha') void FIRMS.loadWatched();
});
$('sides').addEventListener('click', (event) => {
  const tile = event.target.closest?.('[data-side][data-stage]'); if (!tile || tile.disabled) return;
  const { side, stage } = tile.dataset, same = VIEW.side === side && VIEW.stage === stage;
  Object.assign(VIEW, same ? { side: '', stage: '' } : { side, stage }); preset = null; render();
  $('sides').querySelector(`[data-side="${side}"][data-stage="${stage}"]`)?.focus({ preventScroll: true });
});
$('stages').addEventListener('click', (event) => { const tile = event.target.closest?.('[data-stage]'); if (!tile || tile.disabled) return; preset = null; VIEW.stage = tile.dataset.stage; render(); $('stages').querySelector(`[data-stage="${VIEW.stage}"]`)?.focus({ preventScroll: true }); });
$('active').addEventListener('click', (event) => {
  const key = event.target.closest?.('[data-drop]')?.dataset.drop; if (!key) return;
  if (VIEW.mode === 'nha') { FIRMS.drop(key); render(); return; }
  if (key === '*' || key === 'needs') NEEDS.clearFilter();
  if (key === 'needs') { render(); return; }
  if (key === '*') Object.assign(VIEW, { minPrice: 0, maxPrice: 0, year: 0, owner: '', local: '', winner: '', project: '', stage: VIEW.stage === 'KNOWN' ? '' : VIEW.stage }); else if (key === 'price') Object.assign(VIEW, { minPrice: 0, maxPrice: 0 }); else VIEW[key] = key === 'year' ? 0 : '';
  paintPrices(); render();
});
$('aside').addEventListener('click', (event) => { const button = event.target.closest?.('[data-aside]'); if (button) { VIEW.aside = Boolean(button.dataset.aside); render(); } });
$('sort').addEventListener('change', () => { VIEW.sort = $('sort').value; render(); });
for (const id of ['owner', 'local', 'year']) $(id).addEventListener('change', () => { VIEW[id] = id === 'year' ? Number($(id).value) || 0 : $(id).value; render(); });
let filterTimer = 0;
$('quick').addEventListener('input', () => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { if (VIEW.mode === 'nha') FIRMS.find($('quick').value); else VIEW.text = $('quick').value; render(); }, 180); });
for (const [id, key] of [['from', 'minPrice'], ['to', 'maxPrice']]) $(id).addEventListener('input', () => { clearTimeout(filterTimer); filterTimer = setTimeout(() => {
  const raw = $(id).value.trim(), value = raw ? parseMoney(billionInput(raw)) : 0;
  $(id).setCustomValidity(raw && !(value > 0) ? 'Ghi số tỷ đồng, ví dụ 3 hoặc 0,5' : ''); $(id).reportValidity();
  if (!raw || value > 0) { VIEW[key] = value || 0; render(); }
}, 260); });
for (const id of ['dropped', 'log']) $(id).addEventListener('toggle', () => { if ($(id).open) render(); });
$('reports').addEventListener('click', () => { void REPORTS.all(); });
$('excel').addEventListener('click', async () => { $('excel').disabled = true; const reply = await (VIEW.mode === 'nha' ? send('EXPORT_FIRMS_XLSX', FIRMS.view()) : send('EXPORT_DISCOVER_XLSX', { ...VIEW })); $('excel').disabled = borrowed; if (reply?.ok === false) say(reply.message || 'Chưa xuất được Excel.', 'error'); });

/* ------------------------------------------------------------------ gửi Telegram, đặt lịch tự tìm (4.29.0) --- */
let STATUS = null;
const loadStatus = async () => { const reply = await send('TELEGRAM_STATUS'); STATUS = reply?.ok ? reply : null; return STATUS; };
const LINKS = { connect: '<a class="btn light sm" href="options.html#telegram">Nối Telegram</a>', check: '<a class="btn light sm" href="options.html#telegram">Kiểm tra đường tới Telegram</a>', hunts: '<a class="btn light sm" href="hunts.html">Xem ở trang Bộ săn</a>',
  other: `<button type="button" class="btn light sm" data-other>${TOUCH ? 'Chia sẻ danh sách' : 'Chép danh sách'}</button>`,
  folder: '<button type="button" class="btn light sm" data-folder>Mở thư mục</button>', cloud: '<button type="button" class="btn light sm" data-cloud>Xem trên iPad</button>',
  settings: '<button type="button" class="btn light sm" data-settings>Mở cài đặt tải xuống</button>' };
/** Mở trang cài đặt Tải xuống của Chrome, nơi có mục "Hỏi vị trí lưu từng tệp trước khi tải xuống" (4.32.0: mục đó bật thì mỗi tệp báo cáo bật một hộp Lưu). */
function downloadSettings() { Promise.resolve().then(() => chrome.tabs.create({ url: 'chrome://settings/downloads' })).catch(() => tell('Mở một tab mới của Chrome, gõ chrome://settings/downloads vào thanh địa chỉ.', 'info')); }
/** Danh sách đang hiện, soạn sẵn thành chữ. Có sẵn thì bảng chia sẻ của iPad mới mở được ngay trong cú chạm. */
let SHARE = '';
/** Câu trả lời cho ba nút trên hàng công cụ hiện ngay dưới nút, không phải cuộn lên đầu trang mới thấy. */
function tell(text, tone = 'info', links = [], still = false) { const box = $('told'); box.className = `dc-told notice ${tone}${links.length > 1 ? ' wide' : ''}`; box.innerHTML = `<p>${esc(text)}</p>${links.map((name) => LINKS[name]).join('')}`; box.hidden = !text; if (text && !still) box.scrollIntoView?.({ block: 'nearest', behavior: 'instant' }); }
$('tele').addEventListener('click', async () => {
  const label = $('tele').querySelector('.tx'), nha = VIEW.mode === 'nha', view = nha ? FIRMS.view() : { ...VIEW, ...(VIEW.mode === 'duan' ? { side: '', aside: false } : {}) }; $('tele').disabled = true; label.textContent = 'Đang gửi…'; tell('');
  const text = send(nha ? 'FIRMS_SHARE_TEXT' : 'DISCOVER_SHARE_TEXT', view).then((one) => { SHARE = one?.text || ''; }), how = TOUCH ? 'chạm Chia sẻ danh sách rồi chọn Telegram hoặc Zalo' : 'bấm Chép danh sách rồi dán vào Telegram hoặc Zalo'; let over = false;
  // Mạng chặn Telegram thường im lặng cả chục giây. Năm giây chưa xong là chỉ luôn đường khác, trong lúc vẫn thử tiếp.
  const slow = setTimeout(async () => { await text; if (!over && SHARE) tell(`Vẫn đang gửi, Telegram trả lời chậm hoặc mạng này chặn. Cần ngay thì ${how}.`, 'info', ['other']); }, 5000);
  const reply = await send(nha ? 'FIRMS_TO_TELEGRAM' : 'DISCOVER_TO_TELEGRAM', view); over = true; clearTimeout(slow); await text;
  $('tele').disabled = borrowed; label.textContent = 'Gửi Telegram';
  if (reply?.ok) { tell(reply.message, 'ok'); return; }
  // Chỉ mời kiểm tra đường truyền khi lỗi là ở khâu gửi; danh sách trống hay đang khoá chỉnh sửa thì không liên quan.
  tell(`${reply?.message || 'Chưa gửi được.'}${SHARE ? ` Cần gửi ngay thì ${how}.` : ''}`, reply?.needsSetup ? 'info' : 'warn', [reply?.needsSetup ? 'connect' : reply?.reason !== undefined ? 'check' : '', SHARE ? 'other' : ''].filter(Boolean));
});
$('told').addEventListener('click', async (event) => {
  if (event.target.closest?.('[data-folder]')) { void REPORTS.folder(); return; }
  if (event.target.closest?.('[data-cloud]')) { REPORTS.cloud(); return; }
  if (event.target.closest?.('[data-settings]')) { downloadSettings(); return; }
  const button = event.target.closest?.('[data-other]'); if (!button) return; const done = await sendText(SHARE);
  if (done !== 'cancel') button.textContent = done === 'shared' ? 'Đã mở bảng chia sẻ' : done === 'copied' ? 'Đã chép, dán vào Telegram hoặc Zalo' : 'Trình duyệt không cho chép';
});
function paintDaily() {
  const c = JOB?.criteria || {}, price = VIEW.minPrice && VIEW.maxPrice ? `, giá ${moneyShort(VIEW.minPrice)} đến ${moneyShort(VIEW.maxPrice)}` : VIEW.minPrice ? `, giá từ ${moneyShort(VIEW.minPrice)}` : VIEW.maxPrice ? `, giá đến ${moneyShort(VIEW.maxPrice)}` : '';
  $('daily-title').textContent = `Tự tìm ${placedText(`“${(c.phrases || []).join(', ')}”`, c.province)}${price} mỗi ngày`;
  $('daily-what').textContent = `Đến giờ, phần mềm tìm lại đúng như vừa rồi và chỉ nhắn khi ${tellsWhat($('daily-open').checked ? 'chua' : '')}. Các gói đang hiện coi như bạn đã biết.`;
  $('daily-note').textContent = `${PLATFORM === 'safari' ? 'Trên iPad, iPhone lịch chỉ chạy khi Cùi Bắp đang mở và màn hình đang sáng' : 'Máy phải đang bật và Chrome đang chạy, không cần mở cửa sổ này'}; lỡ giờ thì chạy bù khi mở lại.${STATUS && !(STATUS.configured && STATUS.enabled) ? ' Chưa bật Telegram: lịch vẫn chạy nhưng kết quả chỉ nằm trong phần mềm.' : ''}`;
}
const paintDailyFirms = () => { $('daily-firms-box').hidden = $('daily-open').checked; };
function openDaily(on) { $('daily').hidden = !on; $('hunt').setAttribute('aria-expanded', String(on)); if (on) paintDaily(); }
$('hunt').addEventListener('click', async () => { const on = $('daily').hidden; tell(''); openDaily(on); if (!on) return; $('daily-open').checked = JOB?.criteria?.results === false || VIEW.side === 'chua'; paintDailyFirms(); await loadStatus(); paintDaily(); $('daily').scrollIntoView?.({ block: 'nearest', behavior: 'instant' }); });
$('daily-open').addEventListener('change', () => { paintDailyFirms(); paintDaily(); });
$('daily-close').addEventListener('click', () => { openDaily(false); $('hunt').focus(); });
$('daily-save').addEventListener('click', async () => {
  const times = [$('daily-1').value, $('daily-2').value].filter(Boolean).join(','); if (!times) { $('daily-1').focus(); return; }
  $('daily-save').disabled = true; const reply = await send('SAVE_DISCOVER_DAILY', { times, onlyOpen: $('daily-open').checked, firms: $('daily-firms').checked, minPrice: VIEW.minPrice, maxPrice: VIEW.maxPrice }); $('daily-save').disabled = false;
  if (!reply?.ok) { tell(reply?.message || 'Chưa đặt được lịch.', 'warn'); return; }
  openDaily(false); tell(reply.telegram ? `${reply.message} Có gì mới là nhắn Telegram.` : `${reply.message} Telegram chưa bật nên có gói mới cũng chưa nhắn được.`, reply.telegram ? 'ok' : 'warn', reply.telegram ? ['hunts'] : ['connect', 'hunts']);
});

/* ------------------------------------------------------------------ đang theo dõi --- */
async function loadFollows(report = false) {
  const reply = await send('FOLLOW_LIST'); if (reply?.ok) { FOLLOWS = reply.follows || []; paintFollows(report ? reply.report : null); if (JOB && !checking && !quietly) render(); }
}
function paintFollows(report = null) {
  const news = followNews(FOLLOWS), now = Date.now(), order = { OPEN: 0, SOON: 1, KNOWN: 2, WAIT: 3, DONE: 4, VOID: 5 };
  $('follow').hidden = !FOLLOWS.length; if (!FOLLOWS.length) return;
  const checked = FOLLOWS.map((entry) => entry.checkedAt).filter(Boolean).sort()[0];
  $('follow-head').innerHTML = `${icon('bell', 19)}<span>Đang theo dõi ${vn(FOLLOWS.length)} gói</span>${news.length ? `<span class="pill pk-new">${vn(news.length)} tin mới</span>` : `<small>${checked ? `kiểm tra lần cuối ${esc(STAMP.format(new Date(checked)))}` : ''}</small>`}`;
  const rows = [...FOLLOWS].sort((a, b) => Number(b.news.some((one) => !one.seen)) - Number(a.news.some((one) => !one.seen)) || order[stageNow(a, now)] - order[stageNow(b, now)]);
  const auto = STATUS?.followDaily, tells = STATUS?.configured && STATUS?.enabled;
  $('follow-body').innerHTML = `<div class="fw-tools"><button type="button" class="btn sm" data-check>Kiểm tra ngay trên e-GP</button><span class="fw-auto"><label><input type="checkbox" data-auto${auto ? ' checked' : ''}>Tự kiểm tra mỗi ngày lúc</label><input type="time" data-auto-time value="${esc(auto?.times?.[0] || '07:00')}" aria-label="Giờ tự kiểm tra các gói đang theo dõi"></span><span>${report?.message ? esc(report.message) : tells ? 'Mời thầu, đổi hạn nộp, có kết quả hay sắp hết hạn nộp đều nhắn Telegram.' : 'Có tin mới thì hiện ở đây. <a href="options.html#telegram">Nối Telegram</a> để được nhắn.'}</span></div>`
    + rows.map((entry) => { const stage = stageNow(entry, now), url = entry.url ? safeSource(entry.url) : entry.planSource ? safeSource(buildKhlcntDetailUrl({ id: entry.planSource, planNo: entry.planNo })) : '', fresh = entry.news.filter((one) => !one.seen);
      return `<div class="fw-row" data-tone="${STAGE_TONE[stage]}"><div class="grow"><b>${esc(entry.project || entry.name)}</b><small>${esc([entry.project ? entry.name : '', PACK_LABEL[stage], stage === 'OPEN' && entry.closeDate ? `nộp trước ${STAMP.format(new Date(entry.closeDate))}` : '', stage === 'DONE' && entry.winner ? `${entry.winner} trúng` : '', entry.investor].filter(Boolean).join(' · '))}</small>${fresh.map((one) => `<div class="fw-news">${icon('bell', 16)}<span>${esc(one.text)}</span></div>`).join('')}</div>`
        + `<div class="fw-acts">${url ? `<a class="btn light sm" href="${esc(url)}" target="_blank" rel="noopener">${entry.url ? 'Mở e-GP' : 'Mở kế hoạch'}</a>` : ''}<button type="button" class="btn light sm" data-drop-follow="${esc(entry.ids[0])}">Bỏ</button></div></div>`; }).join('');
  if (report?.news) $('follow').open = true;
}
$('follow').addEventListener('click', async (event) => {
  const drop = event.target.closest?.('[data-drop-follow]'), check = event.target.closest?.('[data-check]');
  if (drop) { const reply = await send('SET_FOLLOW', { on: false, id: drop.dataset.dropFollow }); if (reply?.ok) { FOLLOWS = reply.follows; paintFollows(); if (JOB) render(); } }
  if (check && !starting && JOB?.status !== 'RUNNING' && !checking) {
    check.disabled = true; say(''); const reply = await askEgp({ follow: true, focusTab: false });
    if (!reply?.ok) { check.disabled = false; say(reply?.message || 'Chưa kiểm tra được.', 'warn'); return; }
    checking = true; revision = null; await refresh();
  }
});
$('follow').addEventListener('change', async (event) => {
  const box = event.target.closest?.('[data-auto]'), clock = event.target.closest?.('[data-auto-time]'), on = $('follow').querySelector('[data-auto]')?.checked;
  if (!box && !(clock && on && clock.value)) return;
  const reply = await send('SAVE_FOLLOW_DAILY', { on, times: $('follow').querySelector('[data-auto-time]').value || '07:00' }); await loadStatus(); paintFollows({ message: reply?.message || 'Chưa lưu được.' });
});
// Mở mục này ra xem là coi như đã đọc tin; đóng lại thì bỏ dấu "tin mới".
$('follow').addEventListener('toggle', () => { if (!$('follow').open && FOLLOWS.some((entry) => entry.news.some((one) => !one.seen))) void send('CLEAR_FOLLOW_NEWS').then((reply) => { if (reply?.ok) { FOLLOWS = reply.follows; paintFollows(); } }); });

/* ------------------------------------------------------------------ khởi động --- */
const remembered = store.get(SCOPE);
fill({ category: 'XL', ...(remembered && typeof remembered === 'object' ? { province: String(remembered.province || ''), category: remembered.category, days: remembered.days, open: String(remembered.open || '') } : {}) });
VIEW.mode = modeKept();
$('more').open = store.get('gscb_discover_more') ?? !TOUCH;
$('more').addEventListener('toggle', () => store.set('gscb_discover_more', $('more').open));
/* Từ trang chủ (ô tìm nhanh), trang Tìm gói hoặc Tìm nhanh Ctrl K: người dùng vừa bấm tìm ở đó nên sang đây là chạy luôn. */
const handed = store.get(HANDOFF); store.drop(HANDOFF);
const params = new URLSearchParams(location.search), query = params.get('q'), wantsFollow = params.has('theo-doi');
VIEW.mode = Object.keys(MODE_NAME).find((mode) => MODE_NAME[mode] === params.get('xem')) || VIEW.mode;
if (handed && Date.now() - Number(handed.at || 0) < 120_000) { touched = true; if (handed.mode) VIEW.mode = modeOf(handed.mode); fill({ open: '', ...(handed.criteria || {}) }); }
else if (query) { touched = true; fill({ words: query.slice(0, 500) }); }
if (VIEW.mode === 'nha' && params.has('tiep')) FIRMS.resume();
pinMode();
/** Chạy luôn khi vừa mở trang? Chưa biết tỉnh thì dừng lại cho người dùng chọn, không tự tìm cả nước. */
const runs = Boolean(handed?.run || (query && ($('province').value.trim() || isCode(query) || readWords(query, { places: true }).province))); quietly = runs;
void loadOwn();
void send('RECONCILE_LOOKUPS').then(refresh).then(async () => {
  await loadStatus(); await loadFollows(); if (VIEW.mode === 'nha') void FIRMS.loadWatched(); quietly = false; if (wantsFollow) { $('follow').open = true; $('follow').scrollIntoView?.({ block: 'start', behavior: 'instant' }); }
  if (!touched || JOB?.status === 'RUNNING') return;
  if (runs) void start({ stage: handed?.open ? 'OPEN' : '' });
  else if (query) { say('Chọn tỉnh (hoặc để trống để tìm cả nước) rồi bấm Tìm gói thầu.', ''); $('province').focus(); }
});
