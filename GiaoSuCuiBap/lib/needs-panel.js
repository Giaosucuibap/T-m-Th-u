/* ============================================================================
 *  KHUNG "CHƯƠNG III ĐÒI GÌ" (4.31.0) — nút bấm và nhịp cập nhật, dùng chung cho Tìm gói, Tìm theo từ gợi ý, Hồ sơ quyết định
 *
 *  Trang đưa danh sách gói và chỗ đặt thanh trên đầu; tệp này hỏi nền, vẽ lại ĐÚNG khung có gì đổi (không dựng lại cả danh sách, để chỗ đang đọc không giật), nhận nút bấm.
 *  Không tự mở trang e-GP nào khi người dùng chưa bấm; "Tìm xong tự đọc 5 gói đầu" chỉ mời bật sau khi máy này đã đọc được ít nhất một gói.
 * ========================================================================== */
import { needsBlock, needsChip, isUnread, needsBar, ownHtml, judged, groupOf, isOld, needsLines, GROUPS } from './needs-view.js';
import { sendText } from './send-text.js';

const AUTO = 'gscb_needs_auto', BATCH = 10, AUTO_BATCH = 5, POLL_MS = 900, FILE_MAX = 24 * 1024 * 1024;

/**
 * @param {object} o
 * @param {(type:string, payload?:object)=>Promise<object>} o.send
 * @param {()=>object[]} o.list gói theo thứ tự đang hiện: {no, version, url, price, title, project: thẻ đã có tên dự án, open: còn nhận hồ sơ}
 * @param {Element} [o.bar] chỗ đặt thanh trên đầu danh sách · @param {Element} [o.ownBox] chỗ đặt riêng phần công ty mình (trang một gói)
 * @param {()=>void} [o.repaint] trang vẽ lại danh sách khi đổi bộ lọc · @param {(text:string, tone?:string)=>void} [o.tell]
 * @param {{get:Function, set:Function}} [o.store] nhớ ô tự đọc trên máy này
 * @param {boolean} [o.slim] thẻ của trang không có chỗ cho một hàng riêng: gói chưa đọc chỉ có nút nhỏ (`chip`), đọc rồi mới có khung (`block`); đổi qua lại thì trang dựng lại danh sách
 */
export function needsPanel({ send, list, bar = null, ownBox = null, repaint = () => {}, tell = () => {}, store = { get: () => null, set() {} }, slim = false }) {
  const opened = new Set(), manual = new Map(); let entries = {}, own = {}, job = {}, rev = '', proved = false, asked = null, filter = '', timer = 0, busyOwn = false, ownError = '', ownOpen = false, ready = false, asking = false;
  const packs = () => list().filter((pack) => pack.no), packOf = (no) => packs().find((pack) => pack.no === no) || null;
  const stateOf = (no) => ({ entry: entries[no] || null, own, job, open: opened.has(no), manual: manual.get(no) || null });

  /* ------------------------------------------------------------------ vẽ --- */
  /** Khung của một gói. Gói đã đóng thầu thì chỉ hiện khi đã đọc từ trước. */
  const shown = (pack) => Boolean(pack?.no) && (pack.open || Boolean(entries[pack.no]?.needs)), unread = (pack) => slim && isUnread(pack, stateOf(pack.no));
  function block(pack) { return !shown(pack) || unread(pack) ? '' : needsBlock(pack, stateOf(pack.no)); }
  /** Nút nhỏ của gói chưa đọc, cho trang có thẻ thu gọn. */
  function chip(pack) { return shown(pack) && unread(pack) ? needsChip(pack) : ''; }
  /** Thay chữ của một chỗ mà ô đang gõ, nút đang đứng không mất. */
  function swap(host, html, whole = false) {
    const held = host.contains(document.activeElement) ? document.activeElement : null, key = held && (held.id ? `#${held.id}` : held.matches('textarea') ? 'textarea' : held.dataset.nd ? `[data-nd="${held.dataset.nd}"]` : held.dataset.ndGroup ? `[data-nd-group="${held.dataset.ndGroup}"]` : held.matches('summary') ? 'summary' : ''), caret = held && 'selectionStart' in held ? [held.selectionStart, held.selectionEnd] : null;
    let next = host; if (whole) { const box = document.createElement('template'); box.innerHTML = html; next = box.content.firstElementChild; host.replaceWith(next); } else host.innerHTML = html;
    if (key) { const back = next.querySelector(key); back?.focus?.({ preventScroll: true }); if (caret && back?.setSelectionRange) try { back.setSelectionRange(...caret); } catch { /* ô số không cho đặt con trỏ */ } }
  }
  /** Trang sắp dựng lại cả danh sách: ô dán đang gõ dở vẫn được giữ con trỏ. */
  function around(host, paint) {
    const held = document.activeElement?.closest?.('[data-needs]') && host.contains(document.activeElement) ? document.activeElement : null, no = held?.closest('[data-needs]').dataset.needs, caret = held && 'selectionStart' in held ? [held.selectionStart, held.selectionEnd] : null; paint(); if (!held) return;
    const back = host.querySelector(`[data-needs="${no}"] ${held.matches('textarea') ? 'textarea' : `[data-nd="${held.dataset.nd || ''}"]`}`) || host.querySelector(`[data-needs="${no}"] button`); back?.focus?.({ preventScroll: true }); if (caret && back?.setSelectionRange) back.setSelectionRange(...caret);
  }
  /** Chỉ thay các khung có gì đổi. */
  function patch() {
    const known = new Map(packs().map((pack) => [pack.no, pack]));
    let moved = false;
    for (const el of document.querySelectorAll('[data-needs]')) {
      const pack = known.get(el.dataset.needs); if (!pack) continue; const html = block(pack);
      // Nút nhỏ thành khung, hoặc khung trở lại nút nhỏ: hai thứ nằm ở hai chỗ khác nhau của thẻ, để trang dựng lại.
      if (slim && el.classList.contains('nd-slim') !== !html) { moved = true; continue; }
      if (html && !html.includes(`data-v="${el.dataset.v}"`)) swap(el, html, true);
    }
    if (moved) repaint(); paintBar();
  }
  const waiting = (pack) => pack.open && pack.url && !entries[pack.no]?.needs && !(job.running && (job.no === pack.no || job.waiting?.includes(pack.no)));
  const groupName = (pack) => { const entry = entries[pack.no]; return entry?.needs ? groupOf(judged(entry, { price: pack.price, own }).verdict.id) : ''; };
  /** Phần công ty mình có ô gõ nên đứng riêng một chỗ: thanh tiến trình đổi mỗi vài giây không đụng tới ô đang gõ. */
  const mineBox = ownBox || (bar ? document.createElement('div') : null), barBox = bar ? document.createElement('div') : null; bar?.replaceChildren(barBox, mineBox);
  let drawnBar = null, drawnOwn = null;
  function paintBar() {
    if (mineBox) { const html = packs().some((pack) => entries[pack.no]?.needs) || ownOpen ? ownHtml({ own, ownBusy: busyOwn, ownError, ownOpen }) : ''; mineBox.hidden = !html; if (html !== drawnOwn) { drawnOwn = html; swap(mineBox, html); } }
    if (!bar) return; const rows = packs(), open = rows.filter((pack) => pack.open), counts = {}; for (const pack of rows) { const name = groupName(pack); if (name) counts[name] = (counts[name] || 0) + 1; }
    const html = needsBar({ total: open.length, read: Object.values(counts).reduce((sum, n) => sum + n, 0), left: open.filter(waiting).length, job, current: job.no ? packOf(job.no)?.title || job.no : '', counts, filter, proved, auto: Boolean(store.get(AUTO)), batch: BATCH });
    bar.hidden = !html || !ready; if (html !== drawnBar) { drawnBar = html; swap(barBox, html); }
  }

  /* ------------------------------------------------------------------ hỏi nền --- */
  /** Danh sách đổi thì hỏi các gói đó đã đọc chưa. `fresh`: lấy lại cả số liệu công ty mình. */
  async function refresh(fresh = false) {
    clearTimeout(timer); const nos = [...new Set(packs().map((pack) => pack.no))], key = nos.join(); if (!nos.length) { asked = key; paintBar(); return; } if (asking) { timer = setTimeout(() => refresh(fresh), 200); return; }
    const all = fresh || asked === null; asking = true; const reply = await send('GET_NEEDS', { nos, rev: asked === key ? rev : '', own: all }); asking = false; if (!reply?.ok) return;
    asked = key; ready = true; const was = filter && JSON.stringify(entries), changed = !reply.unchanged;
    if (changed) { rev = reply.rev; entries = reply.entries || {}; job = reply.job || {}; proved = Boolean(reply.proved); if (reply.own) { own = reply.own; if (busyOwn && own.read) busyOwn = false; } }
    if (changed) { if (filter && was !== JSON.stringify(entries)) { if (!packs().some((pack) => groupName(pack) === filter)) filter = ''; repaint(); } patch(); }
    if (job.running) timer = setTimeout(refresh, POLL_MS); else if (busyOwn) timer = setTimeout(() => refresh(true), 2000);
  }
  /** Trang vừa vẽ xong danh sách: hỏi thêm nếu có gói mới. */
  function sync() { const key = [...new Set(packs().map((pack) => pack.no))].join(); if (key !== asked) void refresh(); else paintBar(); }
  async function read(rows) {
    const items = rows.filter((pack) => pack.url).map(({ no, version, url, project }) => ({ no, version, url, known: Boolean(project && entries[no]?.facts) })); if (!items.length) { tell('Gói này chưa có đường dẫn trang chi tiết trên e-GP.', 'warn'); return; }
    const reply = await send('READ_NEEDS', { items }); if (!reply?.ok) tell(reply?.message || 'Chưa đọc được.', 'warn'); await refresh();
  }
  /** Vừa tìm xong một lượt: người dùng đã bật ô tự đọc thì đọc vài gói đầu. */
  async function searched() { await refresh(); if (store.get(AUTO) && proved && !job.running) { const rows = packs().filter(waiting).filter((pack) => !entries[pack.no]).slice(0, AUTO_BATCH); if (rows.length) await read(rows); } }

  /* ------------------------------------------------------------------ công ty mình --- */
  async function readOwn() {
    if (!own.taxCode) return; busyOwn = true; ownError = ''; paintBar(); const reply = await send('READ_FIRMS', { codes: [own.taxCode] });
    if (!reply?.ok) { busyOwn = false; ownError = reply?.message || 'Chưa đọc được các gói đã trúng.'; paintBar(); return; }
    const until = Date.now() + 180_000; clearTimeout(timer); timer = setTimeout(async function wait() { await refresh(true); if (busyOwn && Date.now() > until) { busyOwn = false; ownError = 'e-GP trả lời chậm quá. Bấm đọc lại sau.'; paintBar(); } }, 1500);
  }
  async function saveTax(value) {
    const reply = await send('SAVE_OWN_TAX', { taxCode: value }); if (!reply?.ok) { ownError = reply?.message || 'Mã số thuế chưa đúng.'; ownOpen = true; paintBar(); return; }
    ownError = ''; ownOpen = false; await refresh(true); if (!own.read) await readOwn();
  }

  /* ------------------------------------------------------------------ dán, nạp tệp --- */
  const setManual = (no, patchWith) => { if (patchWith) manual.set(no, { ...(manual.get(no) || {}), ...patchWith }); else manual.delete(no); patch(); };
  async function took(no, reply) { if (reply?.ok) { manual.delete(no); await refresh(); patch(); } else setManual(no, { sending: false, error: reply?.message || 'Chưa đọc được phần này.' }); }
  async function paste(pack, text) { setManual(pack.no, { draft: text, sending: true, error: '' }); await took(pack.no, await send('PASTE_NEEDS', { no: pack.no, version: pack.version, url: pack.url, text })); }
  async function file(pack, chosen) {
    if (!chosen) return; if (chosen.size > FILE_MAX) { setManual(pack.no, { error: 'Tệp lớn hơn 24 MB. Chép phần chữ của bảng năng lực rồi dán thay cho tệp.' }); return; } setManual(pack.no, { sending: true, error: '' });
    const bytes = new Uint8Array(await chosen.arrayBuffer()); let raw = ''; for (let i = 0; i < bytes.length; i += 32_768) raw += String.fromCharCode.apply(null, bytes.subarray(i, i + 32_768)); await took(pack.no, await send('NEEDS_FILE', { no: pack.no, version: pack.version, name: chosen.name, data: btoa(raw) }));
  }

  /* ------------------------------------------------------------------ nút bấm --- */
  const holder = (event) => event.target.closest?.('[data-needs]')?.dataset.needs || '';
  document.addEventListener('click', async (event) => {
    const chip = event.target.closest?.('[data-nd-group]'); if (chip) { filter = filter === chip.dataset.ndGroup ? '' : chip.dataset.ndGroup; repaint(); paintBar(); return; }
    const button = event.target.closest?.('[data-nd]'); if (!button) return; const no = holder(event), pack = no && packOf(no), act = button.dataset.nd;
    if (act === 'read' && pack) await read([pack]); else if (act === 'all') await read(packs().filter(waiting).slice(0, BATCH));
    else if (act === 'stop') { await send('CANCEL_NEEDS', { no }); await refresh(); } else if (act === 'stop-all') { button.disabled = true; await send('CANCEL_NEEDS'); await refresh(); }
    else if (act === 'manual' && pack) { setManual(no, manual.has(no) ? null : { draft: '' }); document.querySelector(`[data-needs="${no}"] textarea`)?.focus?.({ preventScroll: true }); }
    else if (act === 'own') await readOwn(); else if (act === 'own-tax') { ownOpen = !ownOpen; ownError = ''; paintBar(); document.getElementById('nd-tax')?.focus?.({ preventScroll: true }); }
    else if (act === 'trace') { const reply = await send('NEEDS_TRACE'), how = await sendText(reply?.text || ''); tell(how === 'copied' ? 'Đã chép chẩn đoán. Dán vào khung trò chuyện để gửi người bảo trì.' : how === 'shared' ? 'Đã mở bảng chia sẻ.' : 'Máy không cho chép. Chụp màn hình thanh này rồi gửi giúp.', how ? 'ok' : 'warn'); }
  });
  document.addEventListener('submit', (event) => {
    const form = event.target.closest?.('[data-nd-form],[data-nd-own]'); if (!form) return; event.preventDefault();
    if ('ndOwn' in form.dataset) { void saveTax(form.querySelector('input').value); return; } const pack = packOf(form.dataset.ndForm); if (pack) void paste(pack, form.querySelector('textarea').value);
  });
  document.addEventListener('input', (event) => { const no = holder(event); if (no && event.target.matches('textarea') && manual.has(no)) manual.get(no).draft = event.target.value; });
  document.addEventListener('change', (event) => { if (event.target.matches?.('[data-nd-file]')) { const pack = packOf(holder(event)), [chosen] = event.target.files || []; if (pack) void file(pack, chosen); } else if (event.target.matches?.('[data-nd-auto]')) store.set(AUTO, event.target.checked); });
  document.addEventListener('toggle', (event) => { if (!event.target.matches?.('[data-nd-more]')) return; const no = holder(event); if (event.target.open) opened.add(no); else opened.delete(no); }, true);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && asked) void refresh(); });
  window.addEventListener('pagehide', () => clearTimeout(timer));

  return { block, chip, sync, refresh, searched, around, /** Bộ lọc theo khả năng dự thầu đang bấm. */ keeps: (pack) => !filter || groupName(pack) === filter, filtering: () => Boolean(filter), filterLabel: () => GROUPS.find((one) => one.id === filter)?.label.toLocaleLowerCase('vi-VN') || '', clearFilter: () => { filter = ''; paintBar(); }, lines: (pack) => needsLines(entries[pack.no], { price: pack.price, own }), isOld: (pack) => isOld(entries[pack.no], pack.version) };
}
