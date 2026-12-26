/* ============================================================================
 *  NÚT "BÁO CÁO ĐÁNH GIÁ" (4.32.0) — trên thẻ gói đã có kết quả, nút tải cả loạt, hộp "Xem trên iPad"
 *
 *  Trang đưa danh sách gói đã có kết quả đang hiện; tệp này hỏi nền gói nào đã tải, ra lệnh tải (cả loạt thì lần lượt từng gói, dừng được) và chỉ thay đúng nút, đúng dòng báo
 *  của thẻ có gì đổi, để chỗ đang đọc không giật. Việc tải nằm ở nền (lib/runtime-reports.js).
 *
 *  iPad, iPhone: nút vẫn có, vì đó là chỗ người dùng tìm; bấm thì nói rõ phải bấm trên máy tính và xem qua thư mục đám mây. Nút tải cả loạt thì ẩn.
 * ========================================================================== */
import { actButton } from './packages-view.js';

/** Mỗi lần bấm tải cả loạt lấy tối đa bấy nhiêu gói: mỗi gói phải mở một trang kết quả trên e-GP, vài giây một trang. */
export const BATCH = 20;
/** Bấy nhiêu gói liền mà e-GP không trả lời thì dừng cả loạt. */
const SILENT_MOST = 3;
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PLACE = 'thư mục GiaoSuCuiBap › HoSo trong thư mục Tải xuống';

/**
 * @param {object} o
 * @param {(type:string, payload?:object)=>Promise<object>} o.send
 * @param {()=>object[]} o.list gói đã có kết quả đang hiện, theo thứ tự trên màn hình: {id, no, url, title, investor, winner, winningPrice, awardDate}
 * @param {Element} [o.button] nút tải cả loạt, có một phần tử `.tx` chứa chữ · @param {HTMLDialogElement} [o.dialog] hộp "Xem trên iPad"
 * @param {(text:string, tone?:string, links?:string[], still?:boolean)=>void} [o.tell] chỗ báo của hàng nút phía trên danh sách; `still`: đừng cuộn màn hình tới đó
 */
export function reportsPanel({ send, list, button = null, dialog = null, tell = () => {} }) {
  let book = {}, folder = '', canFetch = true, asked = null, asking = false, run = null;
  /** `busy`: gói đang tải. `waiting`: gói của loạt đang chạy, chưa tới lượt. `notes`: dòng báo trong thẻ. `mine`: gói tải được từ lúc mở trang, để lượt hỏi nền về muộn không xoá mất. */
  const busy = new Set(), waiting = new Set(), notes = new Map(), mine = {};
  const packs = () => list().filter((pack) => pack.no && pack.url), keyNow = () => [...new Set(packs().map((pack) => pack.no))].join();
  /** Gói đã tải đủ. Lần trước còn tệp chưa tải được thì chưa coi là xong: nút vẫn là nút tải, bấm là tải lại. */
  const got = (no) => Boolean(book[no]) && !book[no].partial;
  const ask = (pack, extra = {}) => send('FETCH_REPORTS', { notifyNo: pack.no, detailUrl: pack.url, name: pack.title, investor: pack.investor, winner: pack.winner, winningPrice: pack.winningPrice, awardDate: pack.awardDate, ...extra });

  /* ------------------------------------------------------------------ vẽ --- */
  const noteHtml = (note) => `<div class="dc-told notice ${note.tone} pk-told" role="status" data-report-note><p>${esc(note.text)}</p>${note.folder ? '<button type="button" class="btn light sm" data-act="report-folder">Mở thư mục</button>' : ''}${note.cloud ? '<button type="button" class="btn light sm" data-act="report-cloud">Xem trên iPad</button>' : ''}${note.settings ? '<button type="button" class="btn light sm" data-act="report-settings">Mở cài đặt tải xuống</button>' : ''}</div>`;
  /** Nút và dòng báo trên thẻ của một gói: {button, note}. Nút đang bận vẫn nhận tiêu điểm (aria-disabled), để bàn phím không bị hất ra ngoài thẻ. */
  function card(pack) {
    const entry = book[pack.no], note = notes.get(pack.no);
    const [glyph, text, more] = busy.has(pack.no) ? ['download', 'Đang tải…', ' aria-disabled="true" aria-busy="true"'] : waiting.has(pack.no) ? ['clock', 'Chờ tới lượt', ' aria-disabled="true"']
      : got(pack.no) ? ['check', entry.files?.some((file) => file.kind === 'BCDG') ? 'Đã tải báo cáo' : 'Đã tải quyết định', ' data-done title="Mở thư mục có tệp đã tải"']
        : entry ? ['download', 'Tải lại báo cáo', ' title="Lần trước còn tệp chưa tải được. Bấm để tải lại cả gói."'] : ['download', 'Báo cáo đánh giá', ' title="Tải quyết định phê duyệt và báo cáo đánh giá của gói về máy tính"'];
    return { button: actButton('report', glyph, text, more), note: note ? noteHtml(note) : '' };
  }
  /** Thay nút và dòng báo của đúng thẻ đó. */
  function patch(pack) {
    for (const el of document.querySelectorAll(`[data-pack="${CSS.escape(pack.id)}"]`)) {
      const old = el.querySelector('[data-act="report"]'); if (!old) continue;
      const { button: html, note } = card(pack), held = document.activeElement === old;
      old.outerHTML = html; if (held) el.querySelector('[data-act="report"]')?.focus({ preventScroll: true });
      el.querySelector('[data-report-note]')?.remove(); if (note) el.insertAdjacentHTML('beforeend', note);
    }
    paintButton();
  }
  function paintButton() {
    if (!button) return; const rows = packs(), left = rows.filter((pack) => !got(pack.no)).length;
    button.hidden = !canFetch || !rows.length; if (button.hidden) return;
    button.querySelector('.tx').textContent = run ? `Dừng tải (đang gói ${run.at}/${run.total})` : left ? `Tải báo cáo đánh giá (${Math.min(left, BATCH)} gói)` : 'Mở thư mục báo cáo';
    button.setAttribute('aria-pressed', String(Boolean(run)));
  }

  /* ------------------------------------------------------------------ hỏi nền --- */
  async function refresh() {
    const nos = [...new Set(packs().map((pack) => pack.no))], wanted = nos.join(); if (asking) return; asking = true;
    const reply = await send('GET_REPORTS', { nos }); asking = false; if (!reply?.ok) return;
    asked = wanted; folder = reply.folder || folder; canFetch = reply.canFetch !== false;
    const had = new Set(Object.keys(book)); book = { ...(reply.reports || {}), ...mine };
    for (const pack of packs()) if (had.has(pack.no) !== Boolean(book[pack.no])) patch(pack);
    paintButton(); if (keyNow() !== asked) void refresh();
  }
  /** Trang vừa vẽ xong danh sách: có gói mới thì hỏi nền các gói đó đã tải chưa. */
  function sync() { if (keyNow() !== asked) void refresh(); else paintButton(); }
  function took(pack, reply) {
    // `prompted`: Chrome hỏi chỗ lưu cho từng tệp. Dòng báo có sẵn cách tắt; thêm nút mở đúng trang cài đặt đó.
    if (reply?.ok) { mine[pack.no] = book[pack.no] = reply.entry; folder = reply.folder || folder; notes.set(pack.no, { text: reply.message, tone: reply.partial || reply.prompted ? 'warn' : 'ok', folder: true, cloud: true, settings: Boolean(reply.prompted) }); }
    else notes.set(pack.no, { text: reply?.message || 'Chưa tải được báo cáo.', tone: reply?.code === 'NO_AGENT' ? 'info' : 'warn', cloud: reply?.code === 'NO_AGENT', settings: Boolean(reply?.prompted) });
  }
  async function fetchOne(pack, extra = {}) {
    busy.add(pack.no); notes.set(pack.no, { text: `Đang mở trang kết quả của ${pack.no} để lấy danh sách tệp, rồi tải về máy.`, tone: 'info' }); patch(pack);
    const reply = await ask(pack, extra); busy.delete(pack.no); took(pack, reply); patch(pack); return reply;
  }
  /** Mở thư mục có tệp của gói. Tệp đã bị xoá hay dời khỏi chỗ đã lưu thì tải lại. */
  async function openOne(pack) {
    const reply = await send('SHOW_REPORT', { notifyNo: pack.no });
    if (reply?.code === 'MISSING') { delete book[pack.no]; delete mine[pack.no]; await fetchOne(pack, { again: true }); return; }
    notes.set(pack.no, reply?.ok ? { text: reply.fallback ? `Chrome vừa mở thư mục Tải xuống. Tệp của ${pack.no} nằm trong ${reply.folder || PLACE}.` : `Đã mở thư mục, trỏ sẵn vào tệp của ${pack.no}.`, tone: 'ok', cloud: true } : { text: reply?.message || 'Chưa mở được thư mục.', tone: 'warn' });
    patch(pack);
  }
  /** Bấm nút trên thẻ: chưa tải thì tải, tải rồi thì mở thư mục. */
  async function press(pack) {
    if (busy.has(pack.no) || waiting.has(pack.no)) return;
    if (run) { notes.set(pack.no, { text: 'Đang tải cả loạt. Chờ xong, hoặc bấm Dừng tải ở hàng nút phía trên danh sách.', tone: 'info' }); patch(pack); return; }
    if (got(pack.no)) await openOne(pack); else await fetchOne(pack);
  }
  /** Mở thư mục: của một gói, hoặc của lượt tải gần nhất. */
  async function openFolder(pack = null) {
    if (pack && book[pack.no]) { await openOne(pack); return; }
    const reply = await send('SHOW_REPORT', {});
    if (reply?.ok) tell(reply.fallback ? `Chrome vừa mở thư mục Tải xuống. Báo cáo nằm trong ${reply.folder || PLACE}.` : 'Đã mở thư mục có các báo cáo đã tải.', 'ok', ['cloud']);
    else tell(reply?.message || 'Chưa mở được thư mục.', 'warn');
  }
  /** Tải cả loạt: các gói đã có kết quả đang hiện mà chưa tải, lần lượt từng gói. Bấm lần nữa là dừng sau gói đang tải. */
  async function all() {
    if (run) { run.stop = true; tell('Sẽ dừng sau gói đang tải.', 'info'); return; }
    if (busy.size) { tell('Đang tải một gói vừa bấm trên thẻ. Chờ xong rồi bấm lại.', 'info'); return; }
    const rows = packs().filter((pack) => !got(pack.no)).slice(0, BATCH), rest = packs().filter((pack) => !got(pack.no)).length - rows.length;
    if (!rows.length) { await openFolder(); return; }
    run = { at: 0, total: rows.length, stop: false }; for (const pack of rows) { waiting.add(pack.no); notes.delete(pack.no); patch(pack); }
    const done = [], none = [], failed = []; let halted = '', silent = 0, prompted = false;
    for (const pack of rows) {
      if (run.stop) break;
      run.at += 1; waiting.delete(pack.no); busy.add(pack.no); patch(pack); tell(`Đang tải báo cáo gói ${run.at}/${run.total}: ${pack.title || pack.no}`, 'info', [], true);
      const reply = await ask(pack, { more: true }); busy.delete(pack.no);
      if (reply?.ok) { mine[pack.no] = book[pack.no] = reply.entry; folder = reply.folder || folder; done.push(reply); }
      else { took(pack, reply); (reply?.code === 'NO_FILES' ? none : failed).push(reply); }
      patch(pack);
      // Chrome hỏi chỗ lưu cho từng tệp: cả loạt sẽ là hàng chục hộp Lưu. Dừng ở gói này, chỉ cách tắt.
      if (reply?.prompted) { prompted = true; halted = 'Chrome đang hỏi chỗ lưu cho từng tệp, tải cả loạt sẽ phải bấm Lưu hàng chục lần. Mở chrome://settings/downloads, tắt mục “Hỏi vị trí lưu từng tệp trước khi tải xuống” rồi bấm lại.'; break; }
      // Agent không chạy, phần mềm đang khoá, e-GP đổi cấu trúc: gói sau cũng hỏng y như vậy, thôi luôn.
      if (!reply?.ok && reply?.code !== 'NO_FILES' && (reply?.agentDown || !reply?.code)) { halted = reply?.message || 'Chưa tải được.'; break; }
      // e-GP im lặng ba gói liền (mỗi gói chờ tới gần một phút): dừng, kẻo cả loạt mất hàng chục phút mà không được gì.
      silent = reply?.code === 'NO_FILES' && reply.answered === false ? silent + 1 : 0;
      if (silent >= SILENT_MOST) { halted = 'e-GP không trả lời ba gói liền. Thử lại sau ít phút.'; break; }
    }
    const stopped = run.stop, left = rows.filter((pack) => waiting.has(pack.no)); run = null; for (const pack of left) { waiting.delete(pack.no); patch(pack); }
    if (done.length) await send('REPORTS_INDEX');
    paintButton();
    const withReport = done.filter((reply) => reply.reports > 0).length, more = rest + left.length;
    const parts = [done.length ? `Đã tải tệp của ${done.length}/${rows.length} gói vào ${folder || PLACE}: ${withReport} gói có báo cáo đánh giá${done.length > withReport ? `, ${done.length - withReport} gói chủ đầu tư chỉ đăng quyết định phê duyệt` : ''}.` : 'Chưa tải được gói nào.',
      none.length ? `${none.length} gói trang kết quả chưa có tệp.` : '', halted ? `Dừng giữa chừng: ${halted}` : failed.length ? `${failed.length} gói chưa tải được: ${failed[0]?.message || ''}` : '', stopped ? 'Đã dừng theo yêu cầu.' : '', more > 0 && !halted ? `Còn ${more} gói, bấm lần nữa để tải tiếp.` : ''].filter(Boolean);
    tell(parts.join(' '), done.length && !failed.length && !halted ? 'ok' : 'warn', [...(done.length ? ['folder', 'cloud'] : []), ...(prompted ? ['settings'] : [])]);
  }

  /* ------------------------------------------------------------------ hộp "Xem trên iPad" --- */
  function cloud() {
    if (!dialog) return;
    for (const el of dialog.querySelectorAll('[data-cloud-folder]')) el.textContent = folder || PLACE;
    for (const el of dialog.querySelectorAll('[data-only]')) el.hidden = (el.dataset.only === 'desktop') !== canFetch;
    if (!dialog.open) dialog.showModal();
  }
  dialog?.addEventListener('click', (event) => {
    // Bấm ra ngoài hộp (phần nền mờ) thì đóng; bấm vào lề trong của hộp thì không.
    const box = dialog.getBoundingClientRect(), outside = event.target === dialog && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
    if (outside || event.target.closest?.('[data-close]')) { dialog.close(); return; }
    if (event.target.closest?.('[data-cloud-open]')) void openFolder();
  });

  return { card, sync, refresh, press, all, folder: openFolder, cloud, /** Đang tải cả loạt. */ running: () => Boolean(run) };
}
