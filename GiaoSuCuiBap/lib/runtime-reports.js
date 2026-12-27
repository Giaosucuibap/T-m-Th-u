/* ============================================================================
 *  TẢI BÁO CÁO ĐÁNH GIÁ VÀ QUYẾT ĐỊNH PHÊ DUYỆT CỦA GÓI ĐÃ CÓ KẾT QUẢ (4.32.0) — phần chạy ở nền
 *
 *  Người dùng (27/12/2026): "mục đích của mình là tải được các biên bản kết quả để mình gửi xem và rút kinh nghiệm về lập hồ sơ dự thầu do trong các kết quả đều có nguyên nhân rớt
 *  thầu do không đạt… bạn hãy viết cho mình để mình tải trên máy tính cũng được và gửi trên đám mây cho mình".
 *
 *  Việc: mở trang kết quả của gói ở một tab nền để e-GP tự nạp danh sách tệp (thu thụ động, xem lib/attachments.js), lấy đúng các tệp của trang kết quả (quyết định phê duyệt, báo
 *  cáo đánh giá), nhờ bộ tải (cầu nối nếu đã cài, không thì chính Chrome: lib/chrome-agent.js) tải về, ghi sổ gói nào đã tải, tệp nằm ở đâu, rồi viết lại bảng kê Excel đặt
 *  cạnh các tệp. Thư mục chứa tệp đồng bộ lên đám mây thế nào là việc của ứng dụng đồng bộ trên máy (thư mục dam-may/ ở gốc kho).
 *
 *  4.33.0 — GỬI TỆP VÀO TELEGRAM. Người dùng (27/12/2026): "có, bạn làm thêm gửi tệp báo cáo vào Telegram nhé". Chrome không cho tiện ích đọc lại tệp nó vừa tải, nên muốn gửi
 *  thì đọc thẳng tệp đó từ Agent (lib/agent-file.js) rồi gửi cho bot của chính người dùng. Chỉ gửi khi người dùng bấm Gửi tệp Telegram, đã đánh dấu "tải xong gửi luôn", hoặc tự nhắn
 *  lệnh cho bot. Việc gửi chạy ở nền, lệnh của trang được trả lời ngay rồi trang hỏi tiến độ: Chrome cắt một lệnh chạy quá 5 phút, mà tệp vài chục MB trên đường truyền chậm có
 *  thể lâu hơn thế. Trong lúc gửi có nhịp giữ thức: đo trên Chromium 158, không có nhịp thì phần nền bị tắt ở giây thứ 30 và lượt gửi đứt; có nhịp thì lượt 150 giây đi trọn.
 *
 *  iPad, iPhone: e-GP chỉ phát tệp qua Agent chạy trên Windows, nên ở đó lệnh tải và lệnh gửi trả lời ngay là không làm được, không mở trang nào.
 * ========================================================================== */
import { isEgpUrl } from './egp-host.js';
import { folderOf, ASK_ADVICE } from './chrome-agent.js';
import { resultFiles, RESULT_STEP, safeDownloadName } from './attachments.js';
import { megabytes } from './agent-file.js';
import { moneyShort } from './nl-query.js';
import { buildXlsx, xlsxDataUrl } from './xlsx.js';

export const REPORT_KEY = 'reportBook', REPORT_META = 'reportMeta', REPORTS_KEPT = 400, INDEX_NAME = '00 Danh sách báo cáo đã tải.xlsx';
export const NO_AGENT_TEXT = 'e-GP chỉ phát tệp báo cáo đánh giá qua phần mềm Agent chạy trên máy Windows, nên iPad và iPhone không tải được. Bấm nút này trong Cùi Bắp trên máy tính: tệp vào thư mục GiaoSuCuiBap › HoSo của thư mục Tải xuống. Cho thư mục đó đồng bộ lên đám mây (iCloud Drive, Google Drive, OneDrive) thì mở được trên iPad.';
export const NO_TELEGRAM_TEXT = 'Chưa nối Telegram. Mở Cấu hình, mục Telegram, làm ba bước là xong.';
export const NO_SEND_TEXT = 'iPad và iPhone không đọc được tệp từ Agent của e-GP nên không tự gửi được. Bấm Gửi tệp Telegram trong Cùi Bắp trên máy tính; hoặc nhắn lệnh cho bot Telegram, máy tính đang mở Cùi Bắp và đã bật “Nhận câu hỏi từ Telegram” thì tự gửi tệp vào Telegram.';
/** Lệnh nhắn cho bot để máy tính gửi tệp của một gói. */
export const botCommand = (no) => `/baocao ${no}`;
/** Agent của e-GP không chạy: mã của đường Chrome và của cầu nối. Gặp thì thôi cả loạt, tệp nào cũng hỏng như nhau. */
const AGENT_DOWN = new Set(['AGENT_UNREACHABLE', 'UPSTREAM_UNAVAILABLE']);
const noticeNo = (value) => String(value ?? '').trim().match(/^IB\d{6,}$/i)?.[0].toUpperCase() || '';
const short = (value, most) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
const when = (value) => { const at = Date.parse(value || ''); return Number.isFinite(at) ? new Date(at).toISOString() : ''; };
/** Tên tệp gửi lên Telegram: giữ phần đuôi (.pdf, .docx) để iPad biết mở bằng gì. Hàm gửi tệp chỉ lấy 120 ký tự đầu của tên, tên dài mà cắt thẳng là mất đuôi. */
export function telegramName(name) {
  const clean = String(name ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').trim();
  const dot = clean.lastIndexOf('.'), ext = dot > 0 && clean.length - dot <= 6 && /^\.[A-Za-z0-9]+$/.test(clean.slice(dot)) ? clean.slice(dot) : '';
  return `${(ext ? clean.slice(0, dot) : clean).slice(0, 100 - ext.length).trim() || 'tep'}${ext}`;
}
const MIME = { pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  zip: 'application/zip', rar: 'application/vnd.rar', '7z': 'application/x-7z-compressed', png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg' };
/** Kiểu nội dung: Agent nói rõ thì theo Agent, nói chung chung thì theo đuôi tên tệp. */
const mimeOf = (name, said) => (said && said !== 'application/octet-stream' ? said : MIME[String(name).toLowerCase().match(/\.([a-z0-9]+)$/)?.[1]] || 'application/octet-stream');
const HEAD = { BCDG: '📄 Báo cáo đánh giá', QD: '📑 Quyết định phê duyệt kết quả' };
/** Chú thích đi kèm tệp trong Telegram: tệp gì, của gói nào, ai trúng. Về sau tìm trong khung chat theo mã gói hay tên công trình là ra. */
export function captionOf(no, file, info = {}, at = 1, total = 1) {
  const price = moneyShort(info.winningPrice);
  return [`${HEAD[file.kind] || `📎 ${file.label || 'Tệp của trang kết quả'}`} · ${no}${total > 1 ? ` · tệp ${at}/${total}` : ''}`, short(info.name, 300), info.investor ? `Chủ đầu tư: ${short(info.investor, 160)}` : '', info.winner ? `Trúng thầu: ${short(info.winner, 160)}${price ? `, ${price}` : ''}` : ''].filter(Boolean).join('\n');
}
/** Trang kết quả đã được đọc bằng bản này (kể cả khi nó chưa đăng tệp nào): danh sách tệp của nó là đủ, khỏi mở lại trang. */
const seen = (entry) => Boolean(entry.resultAt) || entry.files.some((file) => file.step === RESULT_STEP);

/** Bảng kê đặt cạnh các tệp: trên iPad nhìn là biết tệp nào của gói nào, ai trúng, giá bao nhiêu. */
export function indexBook(entries, stamp) {
  const rows = [...entries].sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0)).map((entry) => ({ at: entry.at, no: entry.no, name: entry.name, investor: entry.investor, winner: entry.winner, winningPrice: Number(entry.winningPrice) > 0 ? Number(entry.winningPrice) : null, awardDate: entry.awardDate || '',
    reports: entry.files.filter((file) => file.kind === 'BCDG').map((file) => file.saved).join('\n'), others: entry.files.filter((file) => file.kind !== 'BCDG').map((file) => file.saved).join('\n'), url: entry.url || '' }));
  return { sheetName: 'Báo cáo đã tải', freezeColumns: 2, orientation: 'landscape', rows,
    columns: [{ header: 'Ngày tải', key: 'at', type: 'datetime', width: 18 }, { header: 'Mã thông báo mời thầu', key: 'no', width: 16 }, { header: 'Tên gói thầu', key: 'name', type: 'note', width: 52 }, { header: 'Chủ đầu tư', key: 'investor', type: 'note', width: 34 },
      { header: 'Đơn vị trúng thầu', key: 'winner', type: 'note', width: 34 }, { header: 'Giá trúng thầu', key: 'winningPrice', type: 'money', width: 20 }, { header: 'Ngày có kết quả', key: 'awardDate', type: 'date', width: 14 },
      { header: 'Tệp báo cáo đánh giá', key: 'reports', type: 'note', width: 46 }, { header: 'Quyết định và tệp khác', key: 'others', type: 'note', width: 46 }, { header: 'Trang kết quả', key: 'url', type: 'url', urlLabel: 'Mở e-GP', width: 14 }],
    exportInfo: { exportedAt: stamp, source: 'Tệp do chủ đầu tư đăng trên Hệ thống mạng đấu thầu quốc gia (e-GP), tải qua phần mềm hỗ trợ của e-GP trên máy này.', scope: 'Các gói đã bấm tải báo cáo đánh giá trong Cùi Bắp trên máy này. Tệp nằm cùng thư mục với bảng kê, tên mở đầu bằng mã thông báo mời thầu.',
      coverage: 'Gói không có tệp báo cáo đánh giá là gói chủ đầu tư chỉ đăng quyết định phê duyệt. Xoá hay dời tệp trong thư mục thì bảng kê không tự biết.' } };
}

/**
 * @param {object} deps
 * @param {{get:Function, set:Function}} deps.store · @param {Function} deps.withLock
 * @param {object} deps.tabs `chrome.tabs` · @param {(tabId:number, ms:number)=>Promise<void>} deps.waitForTab
 * @param {(no:string)=>Promise<{files:object[], resultAt:string}>} deps.known các tệp đã thu của một gói; `resultAt`: lúc trang kết quả trả lời gần nhất
 * @param {(payload:object)=>Promise<object>} deps.download bộ tải: {ok, results, downloaded, failed, folder, transport, message}
 * @param {(downloadId:number|null)=>Promise<object>} deps.show mở thư mục có tệp · @param {(name:string, dataUrl:string)=>Promise<object>} [deps.saveIndex] ghi bảng kê
 * @param {()=>boolean} [deps.shared] đang chạy trên Safari
 * @param {()=>Promise<object>} [deps.readSettings] cấu hình, để biết đã nối Telegram chưa · @param {(fileId:string)=>Promise<object>} [deps.readFile] đọc một tệp từ Agent (lib/agent-file.js)
 * @param {(settings:object, file:object, opts:object)=>Promise<object>} [deps.sendDocument] gửi một tệp vào Telegram · @param {(entry:object)=>Promise<void>} [deps.logTelegram] nhật ký gửi
 * @param {()=>()=>void} [deps.awake] bắt đầu nhịp giữ phần nền thức, trả về hàm dừng nhịp
 */
export function createReportsRuntime({ store, withLock, tabs, waitForTab, known, download, show, saveIndex = null, shared = () => false, now = Date.now, limits = {},
  readSettings = async () => ({}), readFile = null, sendDocument = null, logTelegram = async () => {}, awake = () => () => {} }) {
  const max = { page: 40_000, polls: 24, poll: 700, upload: 600_000, ...limits }, stamp = () => new Date(now()).toISOString(), pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const read = async () => (await store.get({ [REPORT_KEY]: {} }))[REPORT_KEY] || {}, meta = async () => (await store.get({ [REPORT_META]: {} }))[REPORT_META] || {};
  const newest = (all) => Object.values(all).sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
  /** Mỗi lúc một gói: bấm tải cả loạt cũng chỉ mở một tab nền. Việc đọc tệp từ Agent để gửi Telegram cũng xếp chung hàng này, để Agent không bị hỏi hai việc một lúc. */
  let line = Promise.resolve(); const turn = (work) => { const next = line.then(work, work); line = next.catch(() => {}); return next; };

  /** Các tệp của trang kết quả. Chưa đọc trang đó bằng bản này (hoặc `again`) thì mở ở tab nền, chờ e-GP tự gọi rồi đóng. */
  async function listFiles(no, url, again) {
    let entry = await known(no);
    // Đã đọc trang kết quả và có tệp: tải luôn. Lần trước trang chưa đăng tệp nào thì xem lại, biết đâu chủ đầu tư vừa đăng.
    if ((seen(entry) && resultFiles(entry.files).length && !again) || !isEgpUrl(url)) return { files: resultFiles(entry.files), opened: false, answered: seen(entry) };
    const before = entry.resultAt || '', fresh = () => (before || again ? (entry.resultAt || '') !== before : seen(entry)), tab = await tabs.create({ url, active: false });
    try {
      await Promise.resolve(waitForTab(tab.id, max.page)).catch(() => {});
      for (let i = 0; i < max.polls && !fresh(); i++) { await pause(max.poll); entry = await known(no); }
    } finally { await Promise.resolve().then(() => tabs.remove(tab.id)).catch(() => {}); }
    return { files: resultFiles(entry.files), opened: true, answered: fresh() };
  }
  /** Không có tệp nào để tải hay gửi: nói đúng vì sao. */
  const noFiles = (no, url, answered) => ({ ok: false, code: 'NO_FILES', notifyNo: no, answered: Boolean(answered), message: answered ? `Trang kết quả của ${no} chưa có tệp quyết định hay báo cáo đánh giá nào: chủ đầu tư chưa đăng.`
    : !isEgpUrl(url) ? `Gói ${no} chưa có đường dẫn trang kết quả trên e-GP.` : `e-GP chưa trả lời khi mở trang kết quả của ${no} (mạng chậm, hoặc trang đòi đăng nhập). Thử lại sau; hoặc bấm Mở e-GP trên thẻ, chờ trang hiện các tệp kết quả, rồi quay lại bấm nút này lần nữa.` });
  async function writeIndex(all) {
    if (!saveIndex) return null;
    try { return await saveIndex(INDEX_NAME, xlsxDataUrl(buildXlsx(indexBook(Object.values(all), stamp())))); } catch (error) { return { ok: false, message: String(error?.message || error) }; }
  }

  /* ------------------------------------------------------------------ gửi tệp vào Telegram (4.33.0) --- */
  const linked = (s) => Boolean(String(s?.telegramBotToken || '').trim() && String(s?.telegramChatId || '').trim());
  /** Gửi tệp vào Telegram được không; không thì vì sao. Được thì kèm cấu hình vừa đọc. */
  async function ready() {
    if (shared()) return { ok: false, code: 'NO_AGENT', message: NO_SEND_TEXT };
    if (!readFile || !sendDocument) return { ok: false, code: 'UNSUPPORTED', message: 'Bản này chưa gửi được tệp vào Telegram.' };
    const settings = await readSettings();
    if (settings?.readOnlyMode) return { ok: false, code: 'LOCKED', message: 'Đang khóa chỉnh sửa và tự động hóa. Mở Cấu hình để tắt chế độ chỉ xem.' };
    return linked(settings) ? { ok: true, settings } : { ok: false, code: 'NO_TELEGRAM', needsSetup: true, message: NO_TELEGRAM_TEXT };
  }
  /**
   * Lượt gửi đang chạy hoặc vừa xong của từng gói, để trang hỏi tiến độ (view): {state: 'waiting'|'listing'|'reading'|'sending'|'done', index, total, file, size, at, reply}. Chỉ nằm trong bộ
   * nhớ: phần nền bị tắt thì mất, trang hỏi không thấy sẽ nói là không rõ kết quả.
   */
  const sends = new Map(), SENDS_KEPT = 60;
  function mark(no, patch) { const next = { ...(sends.get(no) || {}), ...patch, at: now() }; sends.delete(no); sends.set(no, next); while (sends.size > SENDS_KEPT) sends.delete(sends.keys().next().value); }
  const posting = (no) => { const state = sends.get(no)?.state; return Boolean(state && state !== 'done'); };
  /** Mỗi lúc gửi một gói lên Telegram. */
  let post = Promise.resolve(); const postLine = (work) => { const next = post.then(work, work); post = next.catch(() => {}); return next; };
  /** Tệp nặng thì chờ lâu hơn: 120 giây, cộng một giây cho mỗi 100 KB (tính cho đường lên chừng 0,8 Mbps), không quá `max.upload`. */
  const uploadWait = (size) => Math.min(max.upload, 120_000 + Math.ceil(Number(size) / 100_000) * 1000);

  /** Đọc từng tệp của trang kết quả từ Agent rồi gửi. Agent tắt hoặc Telegram không tới được thì dừng, các tệp sau cũng sẽ hỏng y như vậy; tệp quá nặng thì bỏ qua tệp đó. */
  async function deliver(no, { detailUrl = '', chatId = '', replyTo = 0, name = '', investor = '', winner = '', winningPrice = null }, settings) {
    const rest = awake();
    try {
      mark(no, { state: 'listing' });
      const book = (await read())[no], url = String(detailUrl || book?.url || ''), { files, answered } = await turn(() => listFiles(no, url, false));
      if (!files.length) return noFiles(no, url, answered);
      const info = { name: name || book?.name || '', investor: investor || book?.investor || '', winner: winner || book?.winner || '', winningPrice: Number(winningPrice) > 0 ? Number(winningPrice) : book?.winningPrice };
      const done = [], failed = []; let halt = null, down = false, blind = false;
      for (const [i, file] of files.entries()) {
        mark(no, { state: 'reading', index: i + 1, total: files.length, file: file.fileName, size: 0 });
        const got = await turn(() => readFile(file.fileId));
        if (!got?.ok) {
          failed.push({ file: file.fileName, code: got?.code || 'FAILED', message: got?.message || 'Không đọc được tệp từ phần mềm hỗ trợ e-GP.' });
          if (got?.code === 'AGENT_UNREACHABLE') { down = true; break; }
          continue;
        }
        mark(no, { state: 'sending', index: i + 1, total: files.length, file: file.fileName, size: got.size });
        const sent = await sendDocument(settings, { bytes: got.bytes, filename: telegramName(safeDownloadName(no, file)), mime: mimeOf(file.fileName, got.mime), caption: captionOf(no, file, info, i + 1, files.length) },
          { ...(chatId ? { chatId } : {}), ...(replyTo ? { replyTo } : {}), kind: 'report', quiet: true, timeoutMs: uploadWait(got.size) });
        if (sent?.ok) { done.push({ file: file.fileName, kind: file.kind || 'KHAC', size: got.size }); blind = blind || Boolean(sent.blind); continue; }
        failed.push({ file: file.fileName, code: sent?.status === 413 ? 'TOO_BIG' : 'TELEGRAM', message: sent?.message || 'Telegram không nhận tệp.' });
        // Telegram chê riêng tệp này quá nặng thì thử tệp sau; còn lại (mạng chặn, token sai, bot bị chặn) thì tệp nào cũng hỏng như nhau.
        if (sent?.status !== 413) { halt = sent || {}; break; }
      }
      const bytes = done.reduce((sum, one) => sum + one.size, 0), left = files.length - done.length - failed.length, first = failed[0];
      // Lỗi của riêng một tệp (quá nặng, mã tệp cũ) thì ghi tên tệp; Agent tắt hay Telegram không tới được là chuyện chung, khỏi ghi.
      const why = first ? `${first.code === 'TELEGRAM' || down ? '' : `“${short(first.file, 80)}”: `}${first.message}${failed.length > 1 && !halt && !down ? ` Còn ${failed.length - 1} tệp khác cũng chưa gửi được.` : ''}` : '';
      if (done.length && book) await withLock(async () => { const all = await read(); if (all[no]) await store.set({ [REPORT_KEY]: { ...all, [no]: { ...all[no], tele: { at: stamp(), sent: done.length, total: files.length } } } }); });
      const message = !done.length ? `Chưa gửi được tệp nào của ${no} vào Telegram. ${why}` : `Đã gửi ${done.length === files.length ? `${done.length} tệp` : `${done.length}/${files.length} tệp`} của ${no} vào Telegram (${megabytes(bytes)}).${blind ? ' Trình duyệt không cho đọc câu trả lời của Telegram, nên mở Telegram xem cho chắc.' : ''}${why ? ` ${why}` : ''}${left > 0 ? ` Còn ${left} tệp chưa thử.` : ''}`;
      await Promise.resolve(logTelegram({ ok: done.length > 0 && !failed.length, kind: 'report', message: message.slice(0, 400) })).catch(() => {});
      return { ok: done.length > 0, ...(done.length && done.length < files.length ? { partial: true } : {}), ...(!done.length ? { code: down ? 'AGENT_DOWN' : failed[0]?.code || 'FAILED' } : {}), ...(down ? { agentDown: true } : {}), ...(halt ? { telegramDown: true, reason: halt.reason || '' } : {}),
        notifyNo: no, sent: done.length, total: files.length, bytes, failed, message };
    } finally { rest(); }
  }
  /** Xếp hàng một lượt gửi, ghi tiến độ, không bao giờ ném lỗi. */
  function run(no, payload, settings) {
    mark(no, { state: 'waiting', index: 0, total: 0, file: '', size: 0, reply: null });
    return postLine(() => deliver(no, payload, settings)).then((reply) => reply, (error) => ({ ok: false, code: 'FAILED', notifyNo: no, sent: 0, message: `Chưa gửi được tệp của ${no} vào Telegram: ${String(error?.message || error).slice(0, 200)}` }))
      .then((reply) => { mark(no, { state: 'done', reply }); return reply; });
  }
  /**
   * Gửi các tệp của trang kết quả của một gói vào Telegram, chờ tới khi xong mới trả lời. Dùng cho bot (không có lệnh nào của trang đang chờ nên không vướng mức 5 phút).
   * `chatId`, `replyTo`: gửi vào chat nào, trả lời tin nào; bỏ trống thì vào chat đã khai trong Cấu hình.
   */
  async function sendNow(payload = {}) {
    const no = noticeNo(payload.notifyNo); if (!no) return { ok: false, code: 'NO_PACK', message: 'Thiếu mã thông báo mời thầu của gói.' };
    const can = await ready(); if (!can.ok) return { ok: false, code: can.code, ...(can.needsSetup ? { needsSetup: true } : {}), notifyNo: no, message: can.message };
    return run(no, payload, can.settings);
  }
  /** Trang bấm Gửi tệp Telegram: soát nhanh, trả lời ngay, việc gửi chạy tiếp ở nền. Trang hỏi tiến độ bằng view(). */
  async function send(payload = {}) {
    const no = noticeNo(payload.notifyNo); if (!no) return { ok: false, code: 'NO_PACK', message: 'Thiếu mã thông báo mời thầu của gói.' };
    if (posting(no)) return { ok: true, sending: true, already: true, notifyNo: no };
    const can = await ready(); if (!can.ok) return { ok: false, code: can.code, ...(can.needsSetup ? { needsSetup: true } : {}), notifyNo: no, message: can.message };
    void run(no, payload, can.settings);
    return { ok: true, sending: true, notifyNo: no };
  }
  /** Bật, tắt "tải xong gửi luôn tệp vào Telegram". Bật khi chưa nối Telegram vẫn nhớ, và nói luôn là còn thiếu gì. */
  async function options({ telegram } = {}) {
    if (typeof telegram === 'boolean') await withLock(async () => store.set({ [REPORT_META]: { ...(await meta()), telegram } }));
    const info = await meta(), can = info.telegram ? await ready() : { ok: true };
    return { ok: true, telegram: { auto: Boolean(info.telegram), ready: can.ok }, ...(can.ok ? {} : { needsSetup: Boolean(can.needsSetup), code: can.code, message: `Đã ghi nhớ, nhưng chưa gửi được: ${can.message}` }) };
  }

  /* ------------------------------------------------------------------ tải về máy --- */
  /**
   * Tải các tệp của trang kết quả của một gói. `name`, `investor`, `winner`… để sổ và bảng kê ghi cho dễ tìm. `again`: đọc lại trang dù đã biết danh sách tệp.
   * `more`: còn gói nữa trong cùng loạt, khoan viết lại bảng kê. `telegram`: false là không gửi Telegram dù đã bật "tải xong gửi luôn"; bỏ trống thì theo công tắc đó.
   * `unattended`: không có ai ngồi trước máy (lệnh từ Telegram), Chrome hỏi chỗ lưu thì thôi chứ đừng chờ.
   */
  function fetchReports({ notifyNo: raw = '', detailUrl = '', name = '', investor = '', winner = '', winningPrice = null, awardDate = '', again = false, more = false, telegram, unattended = false } = {}) {
    const no = noticeNo(raw); if (!no) return Promise.resolve({ ok: false, code: 'NO_PACK', message: 'Thiếu mã thông báo mời thầu của gói.' });
    if (shared()) return Promise.resolve({ ok: false, code: 'NO_AGENT', notifyNo: no, message: NO_AGENT_TEXT, command: botCommand(no) });
    const url = String(detailUrl || '');
    return turn(async () => {
      const { files, opened, answered } = await listFiles(no, url, Boolean(again));
      if (!files.length) return noFiles(no, url, answered);
      const got = await download({ notifyNo: no, ...(unattended ? { unattended: true } : {}), files: files.map((file) => ({ ...file, notifyNo: no })) }), results = got.results || [], done = results.filter((item) => item.ok), failed = results.filter((item) => !item.ok);
      const folder = got.folder || folderOf(done.find((item) => item.filename)?.filename), down = failed.some((item) => AGENT_DOWN.has(item.code));
      // Chrome bật hộp hỏi chỗ lưu cho từng tệp: tải được hay không cũng nói cách tắt, và trang dừng việc tải cả loạt.
      const prompted = Boolean(got.prompted) || results.some((item) => item.prompted), ask = prompted ? { prompted: true } : {};
      if (!done.length) return { ok: false, code: down ? 'AGENT_DOWN' : failed[0]?.code || 'FAILED', agentDown: down, notifyNo: no, downloaded: 0, total: files.length, transport: got.transport || '', ...ask, message: `${failed[0]?.message || got.message || 'Chưa tải được tệp nào.'}${prompted ? ` ${ASK_ADVICE}` : ''}` };
      const entry = { no, ...(failed.length ? { partial: true } : {}), name: short(name, 300), investor: short(investor, 200), winner: short(winner, 200), winningPrice: Number(winningPrice) > 0 ? Number(winningPrice) : null, awardDate: when(awardDate), url: isEgpUrl(url) ? url.slice(0, 2000) : '', at: stamp(), folder, transport: got.transport || '',
        files: done.map((item) => ({ fileName: short(item.fileName, 300), saved: String(item.filename || '').split(/[\\/]/).pop() || short(item.fileName, 300), kind: item.kind || 'KHAC', label: item.label || '', bytes: Number(item.bytes) || 0, path: String(item.filename || ''), downloadId: Number.isInteger(item.downloadId) ? item.downloadId : null, pending: Boolean(item.pending) })) };
      let auto = false;
      const all = await withLock(async () => {
        const before = await read(), info = await meta(); auto = telegram === undefined ? Boolean(info.telegram) : Boolean(telegram);
        // Tải lại một gói đã gửi Telegram thì vẫn nhớ là đã gửi.
        const kept = Object.fromEntries(newest({ ...before, [no]: { ...entry, ...(before[no]?.tele ? { tele: before[no].tele } : {}) } }).slice(0, REPORTS_KEPT).map((one) => [one.no, one]));
        await store.set({ [REPORT_KEY]: kept, [REPORT_META]: { ...info, folder: folder || info.folder || '', transport: entry.transport, at: entry.at } });
        return kept;
      });
      const index = more ? null : await writeIndex(all), reports = entry.files.filter((file) => file.kind === 'BCDG').length;
      const notes = [failed.length ? `${failed.length} tệp chưa tải được: ${failed[0].message}` : '', reports ? '' : 'Gói này chủ đầu tư chỉ đăng quyết định phê duyệt, không có tệp báo cáo đánh giá.',
        opened && !answered ? 'e-GP chưa trả lời lại trang kết quả, nên đây là các tệp đã biết từ lần mở trước.' : '', entry.files.some((file) => file.pending) ? 'Có tệp lớn Chrome còn đang tải tiếp.' : '', prompted ? ASK_ADVICE : ''].filter(Boolean);
      // Đã bật "tải xong gửi luôn": bắt đầu gửi ở nền rồi trả lời ngay. Chưa nối Telegram thì nói, không coi lượt tải là hỏng.
      let tele = {};
      if (auto) { const can = await ready(); if (can.ok) { void run(no, { detailUrl: url, name, investor, winner, winningPrice }, can.settings); tele = { sending: true }; } else tele = { telegram: { ok: false, code: can.code, ...(can.needsSetup ? { needsSetup: true } : {}), message: can.message } }; }
      return { ok: true, partial: failed.length > 0, notifyNo: no, downloaded: done.length, reports, total: files.length, failed: failed.map((item) => ({ file: item.fileName || '', code: item.code || '', message: item.message || '' })), folder, transport: entry.transport, entry: all[no], index: index ? Boolean(index.ok) : null, ...ask, ...tele,
        message: `Đã tải ${done.length}/${files.length} tệp của ${no}${folder ? ` vào ${folder}` : ''}.${notes.length ? ` ${notes.join(' ')}` : ''}` };
    });
  }
  /** Viết lại bảng kê sau một loạt (các lượt trong loạt đều gọi với `more`). */
  const reindex = () => (shared() ? Promise.resolve({ ok: false, code: 'NO_AGENT' }) : turn(async () => { const all = await read(); if (!Object.keys(all).length) return { ok: true, empty: true }; const got = await writeIndex(all); return { ok: Boolean(got?.ok), message: got?.message || '' }; }));
  /** Những gói đã tải, trong số các mã được hỏi; kèm tiến độ các lượt gửi Telegram của những gói đó và tình trạng công tắc "tải xong gửi luôn". */
  async function view({ nos = [] } = {}) {
    const all = await read(), info = await meta(), asked = (Array.isArray(nos) ? nos : []).slice(0, 3000).map(noticeNo).filter(Boolean), can = shared() ? { ok: false } : await ready();
    return { ok: true, canFetch: !shared(), folder: info.folder || '', transport: info.transport || '', total: Object.keys(all).length, reports: Object.fromEntries(asked.filter((no) => all[no]).map((no) => [no, all[no]])),
      telegram: { auto: Boolean(info.telegram), ready: can.ok }, sends: Object.fromEntries(asked.filter((no) => sends.has(no)).map((no) => [no, sends.get(no)])) };
  }
  /** Mở thư mục có tệp của một gói; không nói gói nào thì mở thư mục của lượt tải gần nhất. Tệp không còn trên đĩa thì trả `missing` để trang mời tải lại. */
  async function open({ notifyNo = '' } = {}) {
    if (shared()) return { ok: false, code: 'NO_AGENT', message: NO_AGENT_TEXT };
    const all = await read(), no = noticeNo(notifyNo), entry = no ? all[no] : newest(all)[0];
    if (!entry) return { ok: false, code: 'NONE', message: 'Chưa tải báo cáo nào trên máy này.' };
    const got = await show(entry.files.find((file) => Number.isInteger(file.downloadId))?.downloadId ?? null);
    return { ...got, code: got.missing ? 'MISSING' : got.code || '', notifyNo: entry.no, folder: entry.folder || '' };
  }
  const clear = () => withLock(() => store.set({ [REPORT_KEY]: {}, [REPORT_META]: {} }));
  return { fetch: fetchReports, reindex, view, open, clear, send, sendNow, options };
}
