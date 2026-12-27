/* ============================================================================
 *  NÚT "BÁO CÁO ĐÁNH GIÁ" (4.32.0) — trên thẻ gói đã có kết quả, nút tải cả loạt, hộp "Xem trên iPad"
 *
 *  Trang đưa danh sách gói đã có kết quả đang hiện; tệp này hỏi nền gói nào đã tải, ra lệnh tải (cả loạt thì lần lượt từng gói, dừng được) và chỉ thay đúng nút, đúng dòng báo
 *  của thẻ có gì đổi, để chỗ đang đọc không giật. Việc tải nằm ở nền (lib/runtime-reports.js).
 *
 *  4.33.0 — GỬI TỆP VÀO TELEGRAM: gói đã tải có thêm nút Gửi tệp Telegram (gửi rồi thì thành Đã gửi Telegram, bấm hai lần mới gửi lại); ô "tải xong gửi luôn" (nhớ giữa các lần mở) thì tải xong là gửi. Việc gửi chạy ở nền, lệnh được trả lời
 *  ngay; trang hỏi tiến độ mỗi giây rưỡi và cho thấy đang tới tệp nào, vì một tệp vài chục MB có thể mất vài phút.
 *
 *  iPad, iPhone: nút vẫn có, vì đó là chỗ người dùng tìm; bấm thì nói rõ phải bấm trên máy tính và xem qua thư mục đám mây, kèm dòng lệnh nhắn cho bot. Nút tải cả loạt thì ẩn.
 * ========================================================================== */
import { actButton } from './packages-view.js';
import { megabytes } from './agent-file.js';

/** Mỗi lần bấm tải cả loạt lấy tối đa bấy nhiêu gói: mỗi gói phải mở một trang kết quả trên e-GP, vài giây một trang. */
export const BATCH = 20;
/** Bấy nhiêu gói liền mà e-GP không trả lời thì dừng cả loạt. */
const SILENT_MOST = 3;
/** Hỏi tiến độ gửi Telegram cách nhau bấy nhiêu mili giây; hỏi bấy nhiêu lần mà chưa xong (chừng 25 phút) thì trang thôi chờ. */
export const WATCH_MS = 1500, WATCH_MOST = 1000;
/**
 * Bấm vào nút của một gói ĐÃ GỬI Telegram. Chưa nhắc thì nhắc là đã gửi lúc nào; vừa nhắc xong mà đã bấm tiếp (dưới REMIND_MS: bấm đúp theo thói quen) thì bỏ qua, kẻo thành gửi trùng;
 * còn lại là người dùng muốn gửi lại. `remindedAt`: lúc lời nhắc hiện ra, 0 nếu dòng báo đang hiện không phải lời nhắc.
 */
export const REMIND_MS = 1200;
export const resendStep = (remindedAt, now) => (!remindedAt ? 'remind' : now - remindedAt < REMIND_MS ? 'ignore' : 'send');
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PLACE = 'thư mục GiaoSuCuiBap › HoSo trong thư mục Tải xuống';
const clock = (value) => { const at = new Date(value); return Number.isFinite(at.getTime()) ? `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')} ngày ${String(at.getDate()).padStart(2, '0')}/${String(at.getMonth() + 1).padStart(2, '0')}` : ''; };
/** Lượt gửi đang ở bước nào, viết cho người chờ. */
export const sendingText = (state = {}) => (state.state === 'sending' ? `Đang gửi tệp ${state.index}/${state.total} vào Telegram (${megabytes(state.size)}): ${state.file}` : state.state === 'reading' ? `Đang lấy tệp ${state.index}/${state.total} từ phần mềm hỗ trợ e-GP để gửi Telegram: ${state.file}`
  : state.state === 'listing' ? 'Đang xem danh sách tệp của gói để gửi Telegram.' : 'Đang chờ tới lượt gửi vào Telegram.');
const LOST = 'Không rõ kết quả gửi Telegram: phần mềm vừa khởi động lại giữa chừng. Mở Telegram xem tệp đã tới chưa; chưa thì bấm Gửi tệp Telegram lần nữa.';

/**
 * @param {object} o
 * @param {(type:string, payload?:object)=>Promise<object>} o.send
 * @param {()=>object[]} o.list gói đã có kết quả đang hiện, theo thứ tự trên màn hình: {id, no, url, title, investor, winner, winningPrice, awardDate}
 * @param {Element} [o.button] nút tải cả loạt, có một phần tử `.tx` chứa chữ · @param {HTMLDialogElement} [o.dialog] hộp "Xem trên iPad"
 * @param {HTMLInputElement} [o.auto] ô "tải xong gửi luôn tệp vào Telegram", nằm trong một `label`
 * @param {(text:string, tone?:string, links?:string[], still?:boolean)=>void} [o.tell] chỗ báo của hàng nút phía trên danh sách; `still`: đừng cuộn màn hình tới đó
 * @param {(ms:number)=>Promise<void>} [o.wait] nghỉ giữa hai lần hỏi tiến độ
 */
export function reportsPanel({ send, list, button = null, dialog = null, auto = null, tell = () => {}, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), now = () => Date.now() }) {
  let book = {}, folder = '', canFetch = true, asked = null, asking = false, run = null, tele = { auto: false, ready: false }, hinted = false, adopted = false;
  /**
   * `busy`: gói đang tải. `waiting`: gói của loạt đang chạy, chưa tới lượt. `posting`: gói đang gửi Telegram. `notes`: dòng báo trong thẻ. `mine`: gói tải được từ lúc mở trang, để
   * lượt hỏi nền về muộn không xoá mất.
   */
  const busy = new Set(), waiting = new Set(), posting = new Set(), notes = new Map(), mine = {};
  /** Gói đã gửi rồi mà vừa bấm nút gửi một lần: lần bấm kế tiếp mới gửi lại, để khỏi lỡ tay gửi trùng. */
  const packs = () => list().filter((pack) => pack.no && pack.url), keyNow = () => [...new Set(packs().map((pack) => pack.no))].join();
  /** Gói đã tải đủ. Lần trước còn tệp chưa tải được thì chưa coi là xong: nút vẫn là nút tải, bấm là tải lại. */
  const got = (no) => Boolean(book[no]) && !book[no].partial;
  const about = (pack) => ({ notifyNo: pack.no, detailUrl: pack.url, name: pack.title, investor: pack.investor, winner: pack.winner, winningPrice: pack.winningPrice });
  const ask = (pack, extra = {}) => send('FETCH_REPORTS', { ...about(pack), awardDate: pack.awardDate, ...extra });

  /* ------------------------------------------------------------------ vẽ --- */
  const noteHtml = (note) => `<div class="dc-told notice ${note.tone} pk-told" role="status" data-report-note><p>${esc(note.text)}</p>${note.folder ? '<button type="button" class="btn light sm" data-act="report-folder">Mở thư mục</button>' : ''}${note.cloud ? '<button type="button" class="btn light sm" data-act="report-cloud">Xem trên iPad</button>' : ''}${note.settings ? '<button type="button" class="btn light sm" data-act="report-settings">Mở cài đặt tải xuống</button>' : ''}`
    + `${note.copy ? `<button type="button" class="btn light sm" data-act="report-copy" data-copy="${esc(note.copy)}">Chép lệnh</button>` : ''}${note.connect ? '<a class="btn light sm" href="options.html#telegram">Nối Telegram</a>' : ''}${note.check ? '<a class="btn light sm" href="options.html#telegram">Kiểm tra đường tới Telegram</a>' : ''}</div>`;
  /** Nút gửi Telegram của gói đã tải (chỉ trên máy tính: iPad không đọc được tệp từ Agent). */
  function sendButton(pack) {
    const entry = book[pack.no]; if (!entry || !canFetch) return '';
    if (posting.has(pack.no)) return actButton('report-send', 'send', 'Đang gửi…', ' aria-disabled="true" aria-busy="true"');
    return entry.tele ? actButton('report-send', 'check', 'Đã gửi Telegram', ` data-done title="Đã gửi ${Number(entry.tele.sent) || 0} tệp vào Telegram lúc ${esc(clock(entry.tele.at))}. Bấm hai lần để gửi lại."`) : actButton('report-send', 'send', 'Gửi tệp Telegram', ' title="Gửi quyết định phê duyệt và báo cáo đánh giá của gói này vào Telegram của bạn"');
  }
  /** Nút và dòng báo trên thẻ của một gói: {button, note}. Nút đang bận vẫn nhận tiêu điểm (aria-disabled), để bàn phím không bị hất ra ngoài thẻ. */
  function card(pack) {
    const entry = book[pack.no], note = notes.get(pack.no);
    const [glyph, text, more] = busy.has(pack.no) ? ['download', 'Đang tải…', ' aria-disabled="true" aria-busy="true"'] : waiting.has(pack.no) ? ['clock', 'Chờ tới lượt', ' aria-disabled="true"']
      : got(pack.no) ? ['check', entry.files?.some((file) => file.kind === 'BCDG') ? 'Đã tải báo cáo' : 'Đã tải quyết định', ' data-done title="Mở thư mục có tệp đã tải"']
        : entry ? ['download', 'Tải lại báo cáo', ' title="Lần trước còn tệp chưa tải được. Bấm để tải lại cả gói."'] : ['download', 'Báo cáo đánh giá', ' title="Tải quyết định phê duyệt và báo cáo đánh giá của gói về máy tính"'];
    return { button: actButton('report', glyph, text, more) + sendButton(pack), note: note ? noteHtml(note) : '' };
  }
  /** Thay nút và dòng báo của đúng thẻ đó. */
  function patch(pack) {
    for (const el of document.querySelectorAll(`[data-pack="${CSS.escape(pack.id)}"]`)) {
      const old = el.querySelector('[data-act="report"]'); if (!old) continue;
      const twin = el.querySelector('[data-act="report-send"]'), held = document.activeElement === old ? 'report' : twin && document.activeElement === twin ? 'report-send' : '';
      const { button: html, note } = card(pack);
      twin?.remove(); old.outerHTML = html; if (held) (el.querySelector(`[data-act="${held}"]`) || el.querySelector('[data-act="report"]'))?.focus({ preventScroll: true });
      el.querySelector('[data-report-note]')?.remove(); if (note) el.insertAdjacentHTML('beforeend', note);
    }
    paintButton();
  }
  function paintButton() {
    if (!button) return; const rows = packs(), left = rows.filter((pack) => !got(pack.no)).length;
    button.hidden = !canFetch || !rows.length; const box = auto?.closest('label'); if (box) box.hidden = button.hidden;
    if (button.hidden) return;
    button.querySelector('.tx').textContent = run ? `Dừng tải (đang gói ${run.at}/${run.total})` : left ? `Tải báo cáo đánh giá (${Math.min(left, BATCH)} gói)` : 'Mở thư mục báo cáo';
    button.setAttribute('aria-pressed', String(Boolean(run)));
  }

  /* ------------------------------------------------------------------ hỏi nền --- */
  async function refresh() {
    const nos = [...new Set(packs().map((pack) => pack.no))], wanted = nos.join(); if (asking) return; asking = true;
    const reply = await send('GET_REPORTS', { nos }); asking = false; if (!reply?.ok) return;
    asked = wanted; folder = reply.folder || folder; canFetch = reply.canFetch !== false; tele = { ...tele, ...(reply.telegram || {}) }; if (auto) auto.checked = Boolean(tele.auto);
    const had = new Set(Object.keys(book)); book = { ...(reply.reports || {}), ...mine };
    for (const pack of packs()) if (had.has(pack.no) !== Boolean(book[pack.no])) patch(pack);
    // Mở lại trang giữa lúc một gói đang gửi (bấm từ lần mở trước): theo tiếp cho tới khi xong. Chỉ ở lần hỏi đầu, về sau gói nào đang gửi thì trang này đã tự theo rồi.
    if (!adopted) { adopted = true; for (const pack of packs()) { const state = reply.sends?.[pack.no]; if (state && state.state !== 'done' && !posting.has(pack.no) && !busy.has(pack.no)) void watch(pack); } }
    paintButton(); if (keyNow() !== asked) void refresh();
  }
  /** Trang vừa vẽ xong danh sách: có gói mới thì hỏi nền các gói đó đã tải chưa. */
  function sync() { if (keyNow() !== asked) void refresh(); else paintButton(); }
  function took(pack, reply) {
    // `prompted`: Chrome hỏi chỗ lưu cho từng tệp. Dòng báo có sẵn cách tắt; thêm nút mở đúng trang cài đặt đó.
    if (reply?.ok) {
      mine[pack.no] = book[pack.no] = reply.entry; folder = reply.folder || folder; const off = reply.telegram && !reply.telegram.ok ? reply.telegram : null;
      notes.set(pack.no, { text: `${reply.message}${off ? ` Chưa gửi vào Telegram: ${off.message}` : ''}`, tone: reply.partial || reply.prompted || off ? 'warn' : 'ok', folder: true, cloud: true, settings: Boolean(reply.prompted), connect: Boolean(off?.needsSetup) });
    } else if (reply?.code === 'NO_AGENT') {
      notes.set(pack.no, { text: `${reply.message}${reply.command ? ` Có bot Telegram thì nhắn cho bot dòng ${reply.command}: máy tính đang mở Cùi Bắp và đã bật “Nhận câu hỏi từ Telegram” sẽ tự gửi tệp vào Telegram.` : ''}`, tone: 'info', cloud: true, copy: reply.command || '' });
    } else notes.set(pack.no, { text: reply?.message || 'Chưa tải được báo cáo.', tone: 'warn', settings: Boolean(reply?.prompted) });
  }
  /**
   * Chờ lượt gửi Telegram của một gói chạy xong ở nền, vừa chờ vừa cho thấy đang tới tệp nào. `base`: dòng báo của việc tải vừa xong, giữ nguyên phía trước.
   * Trả câu trả lời cuối của lượt gửi: {ok, partial, sent, total, message, telegramDown, agentDown, needsSetup}.
   */
  async function watch(pack, base = null) {
    posting.add(pack.no);
    const show = (text, tone, more = {}) => { notes.set(pack.no, { ...(base || {}), text: [base?.text, text].filter(Boolean).join(' '), tone: base?.tone === 'warn' ? 'warn' : tone, ...more }); patch(pack); };
    show(sendingText(), 'info'); let reply = null, dead = 0;
    for (let i = 0; i < WATCH_MOST && !reply; i++) {
      await wait(WATCH_MS);
      const seen = await send('GET_REPORTS', { nos: [pack.no] }), state = seen?.sends?.[pack.no];
      if (!seen?.ok) { if (++dead >= 5) reply = { ok: false, code: 'LOST', message: LOST }; continue; }
      dead = 0;
      if (!state) reply = { ok: false, code: 'LOST', message: LOST };
      else if (state.state !== 'done') show(sendingText(state), 'info');
      else { reply = state.reply || { ok: false, message: 'Chưa gửi được vào Telegram.' }; if (seen.reports?.[pack.no]) mine[pack.no] = book[pack.no] = seen.reports[pack.no]; }
    }
    reply ||= { ok: false, code: 'SLOW', message: 'Gửi Telegram lâu quá nên trang thôi chờ. Mở Telegram xem tệp đã tới chưa.' };
    posting.delete(pack.no);
    show(reply.message, reply.ok && !reply.partial ? 'ok' : 'warn', { connect: Boolean(reply.needsSetup), check: Boolean(reply.telegramDown) });
    return reply;
  }
  async function fetchOne(pack, extra = {}) {
    busy.add(pack.no); notes.set(pack.no, { text: `Đang mở trang kết quả của ${pack.no} để lấy danh sách tệp, rồi tải về máy.`, tone: 'info' }); patch(pack);
    const reply = await ask(pack, extra); busy.delete(pack.no); took(pack, reply); patch(pack);
    if (reply?.ok && reply.sending) await watch(pack, notes.get(pack.no));
    return reply;
  }
  /** Bấm Gửi tệp Telegram trên thẻ của gói đã tải. Gói đã gửi rồi thì lần bấm đầu chỉ nhắc là đã gửi lúc nào. */
  async function sendOne(pack) {
    if (posting.has(pack.no) || busy.has(pack.no) || waiting.has(pack.no)) return null;
    if (run) { notes.set(pack.no, { text: 'Đang tải cả loạt. Chờ xong, hoặc bấm Dừng tải ở hàng nút phía trên danh sách.', tone: 'info' }); patch(pack); return null; }
    const sentBefore = book[pack.no]?.tele;
    if (sentBefore) {
      // Lời nhắc gắn với chính dòng báo đang hiện: dòng báo khác chen vào (tải lại, tải cả loạt) thì lần bấm sau lại được nhắc.
      const step = resendStep(notes.get(pack.no)?.remind, now());
      if (step === 'ignore') return null;
      if (step === 'remind') { notes.set(pack.no, { text: `Đã gửi ${Number(sentBefore.sent) || 0} tệp của ${pack.no} vào Telegram lúc ${clock(sentBefore.at)}. Bấm nút lần nữa nếu muốn gửi lại.`, tone: 'info', remind: now() }); patch(pack); return null; }
    }
    posting.add(pack.no); notes.set(pack.no, { text: sendingText(), tone: 'info' }); patch(pack);
    const reply = await send('SEND_REPORTS', about(pack));
    if (!reply?.ok || !reply.sending) { posting.delete(pack.no); notes.set(pack.no, { text: reply?.message || 'Chưa gửi được vào Telegram.', tone: reply?.needsSetup ? 'info' : 'warn', connect: Boolean(reply?.needsSetup) }); patch(pack); return reply; }
    const done = await watch(pack);
    // Gửi tay được rồi mà chưa bật "tải xong gửi luôn": chỉ chỗ bật, một lần mỗi lần mở trang.
    if (done.ok && !tele.auto && auto && !hinted) { hinted = true; const note = notes.get(pack.no); notes.set(pack.no, { ...note, text: `${note.text} Muốn lần sau tải xong là tự gửi thì đánh dấu ô “Tải báo cáo xong thì gửi luôn tệp vào Telegram” phía trên danh sách.` }); patch(pack); }
    return done;
  }
  /** Chép dòng lệnh nhắn cho bot (iPad). */
  async function copy(button0) {
    const text = button0?.dataset?.copy || ''; if (!text) return;
    try { await navigator.clipboard.writeText(text); button0.textContent = 'Đã chép, dán vào khung chat với bot'; } catch { button0.textContent = `Trình duyệt không cho chép: gõ tay ${text}`; }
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
    if (busy.has(pack.no) || waiting.has(pack.no) || posting.has(pack.no)) return;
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
  /** Tải cả loạt: các gói đã có kết quả đang hiện mà chưa tải, lần lượt từng gói. Bấm lần nữa là dừng sau gói đang tải. Đã bật "tải xong gửi luôn" thì gói nào tải xong là gửi, xong mới sang gói sau. */
  async function all() {
    if (run) { run.stop = true; tell('Sẽ dừng sau gói đang tải.', 'info'); return; }
    if (busy.size || posting.size) { tell(busy.size ? 'Đang tải một gói vừa bấm trên thẻ. Chờ xong rồi bấm lại.' : 'Đang gửi một gói vào Telegram. Chờ xong rồi bấm lại.', 'info'); return; }
    const rows = packs().filter((pack) => !got(pack.no)).slice(0, BATCH), rest = packs().filter((pack) => !got(pack.no)).length - rows.length;
    if (!rows.length) { await openFolder(); return; }
    run = { at: 0, total: rows.length, stop: false }; for (const pack of rows) { waiting.add(pack.no); notes.delete(pack.no); patch(pack); }
    const done = [], none = [], failed = []; let halted = '', silent = 0, prompted = false, sent = 0, teleOff = null, unsent = 0;
    for (const pack of rows) {
      if (run.stop) break;
      run.at += 1; waiting.delete(pack.no); busy.add(pack.no); patch(pack); tell(`Đang tải báo cáo gói ${run.at}/${run.total}: ${pack.title || pack.no}`, 'info', [], true);
      // Telegram đã không tới được ở gói trước thì các gói sau chỉ tải về máy, khỏi thử gửi từng gói rồi hỏng y như vậy.
      const reply = await ask(pack, { more: true, ...(teleOff ? { telegram: false } : {}) }); busy.delete(pack.no);
      if (reply?.ok) { mine[pack.no] = book[pack.no] = reply.entry; folder = reply.folder || folder; done.push(reply); if (teleOff) unsent += 1; }
      else { took(pack, reply); (reply?.code === 'NO_FILES' ? none : failed).push(reply); }
      patch(pack);
      if (reply?.ok && reply.telegram && !reply.telegram.ok) teleOff = { ...reply.telegram, message: `Chưa gửi vào Telegram: ${reply.telegram.message}` };
      if (reply?.ok && reply.sending) {
        tell(`Đang gửi vào Telegram tệp của gói ${run.at}/${run.total}: ${pack.title || pack.no}`, 'info', [], true);
        const post = await watch(pack);
        if (post.ok) sent += 1;
        if (post.agentDown) { halted = post.message; break; }
        if (post.telegramDown || post.needsSetup || post.code === 'LOCKED') teleOff = post;
      }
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
      sent ? `Đã gửi tệp của ${sent} gói vào Telegram.` : '', teleOff ? `${teleOff.message}${unsent ? ` ${unsent} gói sau đó chỉ tải về máy, chưa gửi.` : ''}` : '',
      none.length ? `${none.length} gói trang kết quả chưa có tệp.` : '', halted ? `Dừng giữa chừng: ${halted}` : failed.length ? `${failed.length} gói chưa tải được: ${failed[0]?.message || ''}` : '', stopped ? 'Đã dừng theo yêu cầu.' : '', more > 0 && !halted ? `Còn ${more} gói, bấm lần nữa để tải tiếp.` : ''].filter(Boolean);
    tell(parts.join(' '), done.length && !failed.length && !halted && !teleOff ? 'ok' : 'warn', [...(done.length ? ['folder', 'cloud'] : []), ...(prompted ? ['settings'] : []), ...(teleOff?.needsSetup ? ['connect'] : teleOff?.telegramDown ? ['check'] : [])]);
  }
  /** Đánh dấu, bỏ đánh dấu ô "tải xong gửi luôn tệp vào Telegram". */
  async function setAuto(on) {
    const reply = await send('REPORTS_OPTIONS', { telegram: Boolean(on) });
    if (!reply?.ok) { if (auto) auto.checked = Boolean(tele.auto); tell(reply?.message || 'Chưa ghi nhớ được lựa chọn.', 'warn', [], true); return; }
    tele = { ...tele, ...(reply.telegram || {}) }; if (auto) auto.checked = Boolean(tele.auto);
    if (reply.message) tell(reply.message, 'info', reply.needsSetup ? ['connect'] : [], true);
    else tell(tele.auto ? 'Từ giờ tải báo cáo xong là gửi luôn tệp vào Telegram của bạn.' : 'Đã tắt: tải báo cáo xong không tự gửi vào Telegram nữa.', 'ok', [], true);
  }
  auto?.addEventListener('change', () => { void setAuto(auto.checked); });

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

  return { card, sync, refresh, press, all, folder: openFolder, cloud, /** Bấm Gửi Telegram trên thẻ. */ post: sendOne, copy, setAuto, /** Đang tải cả loạt. */ running: () => Boolean(run) };
}
