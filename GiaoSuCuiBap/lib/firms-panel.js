/* ============================================================================
 *  TRANG TÌM THEO TỪ GỢI Ý, CÁCH XEM "NHÀ THẦU" (4.30.0) — ô chọn, nút bấm, nhịp cập nhật
 *
 *  Từ các gói đã có kết quả của lượt tìm → từng nhà thầu mạnh tới đâu ở đúng hạng mục đó. Tính ở lib/firms.js, dựng HTML ở lib/firms-view.js, sổ và việc hỏi e-GP ở nền
 *  (lib/runtime-firms.js). Tệp này giữ điều người dùng đang chọn và vẽ lại khi có gì đổi.
 *
 *  Mở Hồ sơ 360° của một nhà thầu rồi quay lại là việc làm liên tục, nên cỡ gói vừa gõ, gói đang nhắm, cách xếp được nhớ theo LƯỢT TÌM: cùng lượt thì giữ, tìm lượt khác thì bỏ.
 *
 *  Mở cách xem này thì KHÔNG tự hỏi e-GP: chấm tạm trên các gói đang có, kèm nút "Đọc đủ hồ sơ". Người dùng đã từng bị treo máy vì trang tự chạy khi chưa bấm gì (4.25.6).
 * ========================================================================== */
import { assessFirms, tradesOf, packTrades, targetsOf, usualSize, sortFirms, filterFirms, firmName, sinceOf, RATIO, READ_YEARS, FIRMS_PER_RUN, SORT_LABEL } from './firms.js';
import { firmCard, targetOptions, needHtml, readHtml, ownHtml, fitTiles, tradeChips, compareHtml, trayHtml, howHtml, firmsTitle, COMPARE_MAX } from './firms-view.js';
import { titlesOf } from './packages.js';
import { compileKeyword } from './keyword-any.js';
import { pagedList } from './paged-list.js';
import { pageSize } from './device.js';
import { parseMoney } from './core.js';
import { billionInput, billionText } from './workspace.js';

const STORE = 'gscb_firm_view', SAME_SITTING_MS = 30 * 60_000, OPEN_WAIT_MS = 4000;
const FILTERS = { fit: '', trade: '', like: false, text: '', codes: [], from: '' };

/**
 * @param {object} o
 * @param {(id:string)=>Element} o.$ · @param {(type:string, payload?:object)=>Promise<object>} o.send
 * @param {{get:Function, set:Function}} o.store nhớ tỷ lệ, số năm của lần trước
 * @param {()=>void} o.repaint trang vẽ lại (đổi bộ lọc thì tiêu đề, nút lọc trên trang cũng đổi)
 * @param {()=>Promise<void>} o.follow vừa bắt đầu đọc hồ sơ: trang theo dõi tiến trình
 * @param {(text:string, tone?:string)=>void} o.tell câu trả lời cho nút vừa bấm
 */
export function firmsPanel({ $, send, store, repaint, follow, tell }) {
  const kept = store.get(STORE) || {}, V = { ...FILTERS, ratio: [40, 50, 60, 70, 80].includes(Number(kept.ratio)) ? Number(kept.ratio) : RATIO, years: Number(kept.years) === 3 ? 3 : READ_YEARS, target: 0, pack: '', sort: 'score' };
  let job = null, packs = [], searching = false, on = false;
  let info = null, asked = '', serial = 0, opening = 0, busy = null, all = null, made = null, aim = null, ownMessage = '', watched = new Set(), comparing = false;
  const picked = new Set(), drawn = new Map(); let resumed = false, sameSitting = false, written = '';
  $('fm-ratio').value = String(V.ratio); $('fm-years').value = String(V.years);
  /** Chữ không đổi thì không dựng lại: ô đang gõ, danh sách đang mở không bị giật. */
  const put = (id, html, hidden = !html) => { const el = $(id); el.hidden = hidden; if (drawn.get(id) !== html) { drawn.set(id, html); el.innerHTML = html; } };
  const LIST = pagedList({ host: $('firms'), nav: $('firm-pages'), size: pageSize(15, 8), noun: 'nhà thầu', row: (firm) => firmCard(firm, context()), empty: emptyHtml });

  /* ------------------------------------------------------------------ dữ liệu --- */
  const targets = () => { const list = targetsOf(packs); return aim && !list.some((pack) => pack.id === aim.id) ? [aim, ...list] : list; };
  const chosen = () => (V.pack ? targets().find((pack) => pack.id === V.pack) || null : null);
  /** Hỏi nền phần sổ dính tới các nhà thầu này. Đang tìm thì khoan: danh sách đổi mỗi giây, xong lượt hỏi một lần cho đủ. */
  async function load(force = false) {
    const trades = tradesOf(job?.criteria || {}, packs), key = JSON.stringify([job?.id, trades]); if (!job || searching || (!force && key === asked)) return;
    asked = key; const mine = ++serial; opening = info || made ? 0 : Date.now();
    // Sổ mở lâu quá thì hiện bảng tạm tính trước, sổ về sau thì tự chấm lại.
    const slow = setTimeout(() => { if (mine === serial && opening) { opening = 0; if (on) repaint(); } }, OPEN_WAIT_MS);
    const reply = await send('GET_FIRMS', { trades, codes: [...new Set(packs.flatMap((pack) => pack.winnerCodes || []))] });
    clearTimeout(slow); if (mine !== serial) return; opening = 0;
    if (reply?.ok) info = reply; else tell(reply?.message || 'Chưa lấy được sổ năng lực nhà thầu.', 'warn');
    if (on) repaint();
  }
  async function loadWatched() { const reply = await send('GET_RIVAL_WATCH'); if (reply?.ok) { watched = new Set((reply.rivals || []).map((one) => one.taxCode)); if (on) paintList(); } }
  /** Chấm lại khi danh sách gói, sổ hoặc cỡ gói đổi; đổi bộ lọc, cách xếp thì dùng lại kết quả đã chấm. */
  function assess() {
    const pack = chosen(), every = tradesOf(job?.criteria || {}, packs), only = pack ? packTrades(pack, every) : [], target = Number(pack?.price) > 0 ? Number(pack.price) : V.target || usualSize(packs), key = JSON.stringify([target, V.ratio, V.years, only, Math.floor(Date.now() / 3_600_000)]);
    if (made && made.packs === packs && made.info === info && made.key === key) return all;
    all = assessFirms({ packs, book: searching ? {} : info?.book || {}, criteria: job?.criteria || {}, only, target, ratio: V.ratio, years: V.years, own: info?.own || '', places: info?.places || {}, seen: info?.seen || {} });
    if (!all.need) V.fit = '';          // chưa ghi cỡ gói thì các ô "đủ, cần xem" không hiện: đừng để bộ lọc cũ giấu mất danh sách
    made = { packs, info, key }; for (const code of [...picked]) if (!all.firms.some((firm) => firm.code === code)) picked.delete(code);
    if (V.trade && !all.trades.includes(V.trade)) V.trade = '';
    return all;
  }
  const listed = () => sortFirms(filterFirms(all.firms, { ...V, matches: V.text.trim() ? compileKeyword(V.text.trim(), { live: true }) : null }), V.sort);
  const context = () => ({ all, picked, watched, busy: Boolean(busy) || searching, tops: Object.fromEntries(all.trades.map((phrase) => [phrase, Math.max(0, ...all.firms.map((firm) => firm.trades.find((one) => one.phrase === phrase)?.count || 0))])) });

  /** Nhớ điều đang chọn của lượt tìm này. Ghi mỗi khi có gì đổi, chữ y như lần trước thì thôi. */
  function keep() {
    const state = { ratio: V.ratio, years: V.years, job: job?.id || '', target: V.target, sort: V.sort, pack: V.pack, aim: aim && { id: aim.id, name: aim.name, project: aim.project, price: aim.price, stage: aim.stage, closeDate: aim.closeDate }, fit: V.fit, trade: V.trade, like: V.like, codes: V.codes, from: V.from }, text = JSON.stringify(state);
    if (text !== written) { written = text; store.set(STORE, { ...state, at: Date.now() }); }
  }
  /** Lần vẽ đầu sau khi mở trang: vẫn lượt tìm đó thì lấy lại cỡ gói, cách xếp, gói đang nhắm; quay lại trong nửa giờ thì lấy cả bộ lọc đang bấm. */
  function takeBack() {
    if (resumed || !job) return; resumed = true; if (kept.job !== job.id) return;
    if (Number(kept.target) > 0) { V.target = Number(kept.target); $('fm-target').value = billionText(V.target); }
    if (SORT_LABEL[kept.sort]) { V.sort = kept.sort; $('fm-sort').value = V.sort; }
    if (V.pack || V.codes.length) return;          // vừa bấm "Ai đủ sức", "Năng lực đơn vị trúng" ở thẻ gói: theo nút vừa bấm
    if (kept.aim?.id && kept.aim.id === kept.pack) aim = kept.aim;
    if (targets().some((pack) => pack.id === kept.pack)) V.pack = kept.pack;
    if (sameSitting && Date.now() - Number(kept.at) < SAME_SITTING_MS) Object.assign(V, { fit: String(kept.fit || ''), trade: String(kept.trade || ''), like: Boolean(kept.like), codes: Array.isArray(kept.codes) ? kept.codes : [], from: String(kept.from || '') });
  }

  /* ------------------------------------------------------------------ vẽ --- */
  function emptyHtml() {
    if (opening) return '<div class="notice info">Đang mở sổ năng lực trên máy…</div>';
    if (searching) return '<div class="notice info">Đang chờ e-GP trả lời…</div>';
    if (all?.firms.length) return '<div class="notice info">Không có nhà thầu nào khớp bộ lọc đang chọn. <button type="button" class="btn light sm" data-firms-clear>Bỏ lọc</button></div>';
    return '<div class="notice info"><b>Chưa có nhà thầu nào để đánh giá.</b> Các gói vừa tìm chưa gói nào có kết quả kèm mã số thuế đơn vị trúng. Thử chọn “Mọi thời gian”, để trống ô tỉnh, hoặc gõ tên loại công trình (hồ chứa, đập, khoan phụt) thay cho tên riêng.</div>';
  }
  const paintList = () => { if (all && !opening) LIST.set(listed(), JSON.stringify([job?.id, V.fit, V.trade, V.like, V.text, V.codes, V.sort])); };
  function paintCompare() {
    const firms = [...picked].map((code) => all.firms.find((firm) => firm.code === code)).filter(Boolean); if (firms.length < 2) comparing = false;
    put('fm-vs', comparing ? compareHtml(firms, all) : ''); put('fm-tray', trayHtml(firms, { open: comparing, own: all.own }));
  }
  /** Vẽ cả phần này. Trả về tiêu đề cho trang. */
  function paint(state) {
    ({ job, packs, searching } = state); on = true; takeBack(); void load();
    // Mở trang lần đầu: chờ sổ trên máy (thường chưa tới nửa giây) rồi mới hiện, khỏi thấy điểm tạm tính nhảy sang điểm thật.
    if (opening) { for (const id of ['fm-need', 'fm-read', 'fm-own', 'fm-tiles', 'fm-trades', 'fm-vs', 'fm-tray']) put(id, ''); $('fm-how').hidden = true; LIST.set([], 'mo-so'); return 'Đang mở bảng năng lực nhà thầu'; }
    assess(); keep();
    const pack = chosen(), options = targetOptions(targets(), V.pack);
    if (drawn.get('fm-pack') !== options) { drawn.set('fm-pack', options); $('fm-pack').innerHTML = options; }
    $('fm-pack').value = V.pack; $('fm-pack-box').hidden = !targets().length && !V.pack;
    const price = $('fm-target'), auto = usualSize(packs); price.disabled = Number(pack?.price) > 0; if (price.disabled) price.value = billionText(Math.round(pack.price / 1e7) * 1e7); else if (!V.target && document.activeElement !== price) price.value = '';
    price.placeholder = auto ? `Hay gặp: ${billionText(auto)}` : 'VD: 15';
    put('fm-need', all.firms.length ? needHtml(all, { pack, typed: V.target > 0 }) : ''); put('fm-read', readHtml(all, { busy, report: info?.report || null, searching }));
    put('fm-own', searching || !info || !all.firms.some((firm) => !firm.own) ? '' : ownHtml(all, { hasTax: Boolean(info.own), message: ownMessage }));
    put('fm-tiles', all.firms.some((firm) => !firm.own) ? fitTiles(all, V.fit) : ''); put('fm-trades', all.firms.some((firm) => !firm.own) ? tradeChips(all, V) : '');
    put('fm-how-body', howHtml(all), false); $('fm-how').hidden = !all.firms.length;
    paintCompare(); paintList();
    return firmsTitle(all, { searching });
  }
  function hide() { on = false; for (const id of ['fm-vs', 'fm-tray']) $(id).hidden = true; }

  /* ------------------------------------------------------------------ đọc hồ sơ --- */
  async function read(codes) {
    const list = codes.slice(0, FIRMS_PER_RUN); if (!list.length || busy) return;
    busy = { step: 1, steps: 1, firms: list.length, message: 'Đang mở e-GP…' }; put('fm-read', readHtml(all, { busy })); paintList();
    const reply = await send('READ_FIRMS', { codes: list });
    if (!reply?.ok) { busy = null; repaint(); tell(reply?.message || 'Chưa đọc được hồ sơ nhà thầu.', 'warn'); return; }
    await follow();
  }
  /** Tiến trình do trang báo về mỗi giây; null là không có lượt đọc nào đang chạy. */
  function progress(other) {
    const was = Boolean(busy); busy = other; if (!on || !all) return;
    if (other) { put('fm-read', readHtml(all, { busy: other })); if (!was) paintList(); } else if (was) void load(true).then(() => { if (on) repaint(); });
  }
  /** Ai cần đọc trước: người đang hiện, rồi tới phần còn lại. */
  const queue = () => { const shown = new Set(listed().map((firm) => firm.code)); return [...all.toRead.filter((code) => shown.has(code)), ...(V.codes.length ? [] : all.toRead.filter((code) => !shown.has(code)))]; };

  /* ------------------------------------------------------------------ bấm, chọn --- */
  $('fm-pack').addEventListener('change', () => { V.pack = $('fm-pack').value; repaint(); });
  $('fm-ratio').addEventListener('change', () => { V.ratio = Number($('fm-ratio').value) || RATIO; repaint(); });
  $('fm-years').addEventListener('change', () => { V.years = Number($('fm-years').value) || READ_YEARS; repaint(); });
  $('fm-sort').addEventListener('change', () => { V.sort = $('fm-sort').value; repaint(); });
  let timer = 0;
  $('fm-target').addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => {
    const box = $('fm-target'), raw = box.value.trim(), value = raw ? parseMoney(billionInput(raw)) : 0;
    box.setCustomValidity(raw && !(value > 0) ? 'Ghi số tỷ đồng, ví dụ 15 hoặc 7,5' : ''); box.reportValidity();
    if (!raw || value > 0) { V.target = value || 0; repaint(); }
  }, 300); });
  $('fm-read').addEventListener('click', async (event) => {
    if (event.target.closest?.('[data-read-stop]')) { event.target.closest('[data-read-stop]').disabled = true; await send('CANCEL_DISCOVER'); await follow(); return; }
    if (event.target.closest?.('[data-read]')) { tell(''); await read(queue()); return; }
    if (event.target.closest?.('[data-read-again]')) { tell(''); await read([...all.firms].sort((a, b) => Date.parse(a.read?.at || 0) - Date.parse(b.read?.at || 0)).map((firm) => firm.code)); }
  });
  $('fm-own').addEventListener('submit', async (event) => {
    event.preventDefault(); const box = $('fm-tax'), reply = await send('SAVE_OWN_TAX', { taxCode: box.value });
    ownMessage = reply?.ok ? '' : reply?.message || 'Chưa lưu được.';
    if (!reply?.ok) { const typed = box.value; repaint(); $('fm-tax').value = typed; $('fm-tax').focus(); return; }
    await load(true); repaint();
  });
  $('fm-own').addEventListener('click', (event) => { const code = event.target.closest?.('[data-versus]')?.dataset.versus; if (!code || !all.own) return; picked.clear(); picked.add(all.own.code); picked.add(code); openCompare(); });
  $('fm-tiles').addEventListener('click', (event) => { const tile = event.target.closest?.('[data-fit-state]'); if (!tile || tile.disabled) return; const state = tile.dataset.fitState; V.fit = V.fit === state ? '' : state; repaint(); $('fm-tiles').querySelector(`[data-fit-state="${V.fit}"]`)?.focus({ preventScroll: true }); });
  $('fm-trades').addEventListener('click', (event) => {
    const chip = event.target.closest?.('.chip'); if (!chip) return;
    if (chip.hasAttribute('data-like')) V.like = !V.like; else V.trade = V.trade === chip.dataset.trade ? '' : chip.dataset.trade;
    repaint();
  });
  $('firms').addEventListener('click', async (event) => {
    if (event.target.closest?.('[data-firms-clear]')) { clear(); repaint(); return; }
    const button = event.target.closest?.('[data-firm-act]'), code = button?.closest('[data-firm]')?.dataset.firm, firm = code && all.firms.find((one) => one.code === code); if (!firm) return;
    const act = button.dataset.firmAct, back = () => $('firms').querySelector(`[data-firm="${code}"] [data-firm-act="${act}"]`)?.focus({ preventScroll: true });
    if (act === 'pick') { if (picked.has(code)) picked.delete(code); else if (picked.size < COMPARE_MAX) picked.add(code); paintCompare(); paintList(); back(); }
    if (act === 'read') { tell(''); await read([code]); }
    if (act === 'watch') {
      button.disabled = true; const reply = await send(watched.has(code) ? 'DELETE_RIVAL_WATCH' : 'SAVE_RIVAL_WATCH', { taxCode: code, name: firmName(firm) }); button.disabled = false;
      if (!reply?.ok) { tell(reply?.message || 'Chưa lưu được.', 'warn'); return; }
      watched = new Set((reply.rivals || []).map((one) => one.taxCode)); paintList(); back();
    }
  });
  function openCompare() { comparing = true; paintCompare(); paintList(); $('fm-vs').scrollIntoView?.({ block: 'start', behavior: 'instant' }); }
  $('fm-tray').addEventListener('click', (event) => {
    if (event.target.closest?.('[data-vs-own]')) { picked.add(all.own.code); openCompare(); return; }
    if (event.target.closest?.('[data-vs-open]')) openCompare(); else if (event.target.closest?.('[data-vs-clear]')) { picked.clear(); paintCompare(); paintList(); }
  });
  $('fm-vs').addEventListener('click', (event) => { if (event.target.closest?.('[data-vs-close]')) { comparing = false; picked.clear(); paintCompare(); paintList(); } });

  /* ------------------------------------------------------------------ cho trang dùng --- */
  const clear = () => Object.assign(V, FILTERS, { codes: [] });
  return {
    paint, hide, progress, loadWatched, clear,
    /** Trang mở thẳng ra cách xem này (quay lại từ Hồ sơ 360°, tải lại trang): lần vẽ tới lấy lại cả bộ lọc. */
    resume() { sameSitting = true; },
    /** Lượt tìm mới, hoặc đổi sang kết quả khác: bỏ bộ lọc, gói đang nhắm và các nhà thầu đang chọn so. */
    reset({ pack = null } = {}) { clear(); picked.clear(); comparing = false; resumed = true; aim = pack; V.pack = pack?.id || ''; V.target = 0; $('fm-target').value = ''; asked = ''; info = info ? { ...info, book: {} } : null; },
    /** Chấm cho đúng một gói chưa mở thầu ("Ai đủ sức"). */
    aimAt(pack) { clear(); aim = pack; V.pack = pack.id; },
    /** Chỉ xem đơn vị trúng một gói. */
    onlyWinners(pack) { clear(); aim = null; V.pack = ''; V.codes = [...pack.winnerCodes]; V.from = titlesOf(pack).title; },
    find(text) { V.text = text; },
    chips() { return [V.codes.length ? { key: 'fm-codes', label: `Đơn vị trúng “${V.from.length > 60 ? `${V.from.slice(0, 59)}…` : V.from}”` } : null, V.like ? { key: 'fm-like', label: 'Ngang cỡ công ty mình' } : null, V.trade ? { key: 'fm-trade', label: `Từng làm ${V.trade}` } : null].filter(Boolean); },
    drop(key) { if (key === '*') { V.codes = []; V.like = false; V.trade = ''; } else if (key === 'fm-codes') V.codes = []; else if (key === 'fm-like') V.like = false; else if (key === 'fm-trade') V.trade = ''; },
    /** Số trên nút "Nhà thầu". Đã chấm rồi thì đúng số nhà thầu trong bảng; chưa thì đếm người trúng các gói đang có, trong số năm đang xét. */
    count(list) {
      if (made?.packs === list) return all.firms.length;
      const since = sinceOf(V.years); return new Set(list.filter((pack) => pack.stage === 'DONE' && !pack.aside && pack.relevance?.tier > 1 && (!pack.awardDate || Date.parse(pack.awardDate) >= since)).flatMap((pack) => pack.winnerCodes || [])).size;
    },
    /** Đúng danh sách đang hiện, để nền soạn tin Telegram, tệp Excel. */
    view() { const pack = chosen(); return { target: all?.target || 0, ratio: V.ratio, years: V.years, only: pack ? all?.trades || [] : [], title: pack ? titlesOf(pack).title : '', fit: V.fit, trade: V.trade, like: V.like, codes: V.codes, text: V.text, sort: V.sort }; },
    get reading() { return Boolean(busy); }
  };
}
