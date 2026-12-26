/* ============================================================================
 *  TẢI BÁO CÁO ĐÁNH GIÁ VÀ QUYẾT ĐỊNH PHÊ DUYỆT CỦA GÓI ĐÃ CÓ KẾT QUẢ (4.32.0) — phần chạy ở nền
 *
 *  Người dùng (27/12/2026): "mục đích của mình là tải được các biên bản kết quả để mình gửi xem và rút kinh nghiệm về lập hồ sơ dự thầu do trong các kết quả đều có nguyên nhân rớt
 *  thầu do không đạt… bạn hãy viết cho mình để mình tải trên máy tính cũng được và gửi trên đám mây cho mình".
 *
 *  Việc: mở trang kết quả của gói ở một tab nền để e-GP tự nạp danh sách tệp (thu thụ động, xem lib/attachments.js), lấy đúng các tệp của trang kết quả (quyết định phê duyệt, báo
 *  cáo đánh giá), nhờ bộ tải (cầu nối nếu đã cài, không thì chính Chrome: lib/chrome-agent.js) tải về, ghi sổ gói nào đã tải, tệp nằm ở đâu, rồi viết lại bảng kê Excel đặt
 *  cạnh các tệp. Thư mục chứa tệp đồng bộ lên đám mây thế nào là việc của ứng dụng đồng bộ trên máy (thư mục dam-may/ ở gốc kho); phần mềm không tự gửi tệp đi đâu.
 *
 *  iPad, iPhone: e-GP chỉ phát tệp qua Agent chạy trên Windows, nên ở đó lệnh tải trả lời ngay là không làm được, không mở trang nào.
 * ========================================================================== */
import { isEgpUrl } from './egp-host.js';
import { folderOf, ASK_ADVICE } from './chrome-agent.js';
import { resultFiles, RESULT_STEP } from './attachments.js';
import { buildXlsx, xlsxDataUrl } from './xlsx.js';

export const REPORT_KEY = 'reportBook', REPORT_META = 'reportMeta', REPORTS_KEPT = 400, INDEX_NAME = '00 Danh sách báo cáo đã tải.xlsx';
export const NO_AGENT_TEXT = 'e-GP chỉ phát tệp báo cáo đánh giá qua phần mềm Agent chạy trên máy Windows, nên iPad và iPhone không tải được. Bấm nút này trong Cùi Bắp trên máy tính: tệp vào thư mục GiaoSuCuiBap › HoSo của thư mục Tải xuống. Cho thư mục đó đồng bộ lên đám mây (iCloud Drive, Google Drive, OneDrive) thì mở được trên iPad.';
/** Agent của e-GP không chạy: mã của đường Chrome và của cầu nối. Gặp thì thôi cả loạt, tệp nào cũng hỏng như nhau. */
const AGENT_DOWN = new Set(['AGENT_UNREACHABLE', 'UPSTREAM_UNAVAILABLE']);
const noticeNo = (value) => String(value ?? '').trim().match(/^IB\d{6,}$/i)?.[0].toUpperCase() || '';
const short = (value, most) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, most);
const when = (value) => { const at = Date.parse(value || ''); return Number.isFinite(at) ? new Date(at).toISOString() : ''; };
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
 */
export function createReportsRuntime({ store, withLock, tabs, waitForTab, known, download, show, saveIndex = null, shared = () => false, now = Date.now, limits = {} }) {
  const max = { page: 40_000, polls: 24, poll: 700, ...limits }, stamp = () => new Date(now()).toISOString(), pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const read = async () => (await store.get({ [REPORT_KEY]: {} }))[REPORT_KEY] || {}, meta = async () => (await store.get({ [REPORT_META]: {} }))[REPORT_META] || {};
  const newest = (all) => Object.values(all).sort((a, b) => (Date.parse(b.at) || 0) - (Date.parse(a.at) || 0));
  /** Mỗi lúc một gói: bấm tải cả loạt cũng chỉ mở một tab nền. */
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
  async function writeIndex(all) {
    if (!saveIndex) return null;
    try { return await saveIndex(INDEX_NAME, xlsxDataUrl(buildXlsx(indexBook(Object.values(all), stamp())))); } catch (error) { return { ok: false, message: String(error?.message || error) }; }
  }
  /**
   * Tải các tệp của trang kết quả của một gói. `name`, `investor`, `winner`… để sổ và bảng kê ghi cho dễ tìm. `again`: đọc lại trang dù đã biết danh sách tệp.
   * `more`: còn gói nữa trong cùng loạt, khoan viết lại bảng kê.
   */
  function fetchReports({ notifyNo: raw = '', detailUrl = '', name = '', investor = '', winner = '', winningPrice = null, awardDate = '', again = false, more = false } = {}) {
    const no = noticeNo(raw); if (!no) return Promise.resolve({ ok: false, code: 'NO_PACK', message: 'Thiếu mã thông báo mời thầu của gói.' });
    if (shared()) return Promise.resolve({ ok: false, code: 'NO_AGENT', notifyNo: no, message: NO_AGENT_TEXT });
    const url = String(detailUrl || '');
    return turn(async () => {
      const { files, opened, answered } = await listFiles(no, url, Boolean(again));
      if (!files.length) return { ok: false, code: 'NO_FILES', notifyNo: no, answered: Boolean(answered), message: answered ? `Trang kết quả của ${no} chưa có tệp quyết định hay báo cáo đánh giá nào: chủ đầu tư chưa đăng.`
        : !isEgpUrl(url) ? `Gói ${no} chưa có đường dẫn trang kết quả trên e-GP.` : `e-GP chưa trả lời khi mở trang kết quả của ${no} (mạng chậm, hoặc trang đòi đăng nhập). Thử lại sau; hoặc bấm Mở e-GP trên thẻ, chờ trang hiện các tệp kết quả, rồi quay lại bấm nút này lần nữa.` };
      const got = await download({ notifyNo: no, files: files.map((file) => ({ ...file, notifyNo: no })) }), results = got.results || [], done = results.filter((item) => item.ok), failed = results.filter((item) => !item.ok);
      const folder = got.folder || folderOf(done.find((item) => item.filename)?.filename), down = failed.some((item) => AGENT_DOWN.has(item.code));
      // Chrome bật hộp hỏi chỗ lưu cho từng tệp: tải được hay không cũng nói cách tắt, và trang dừng việc tải cả loạt.
      const prompted = Boolean(got.prompted) || results.some((item) => item.prompted), ask = prompted ? { prompted: true } : {};
      if (!done.length) return { ok: false, code: down ? 'AGENT_DOWN' : failed[0]?.code || 'FAILED', agentDown: down, notifyNo: no, downloaded: 0, total: files.length, transport: got.transport || '', ...ask, message: `${failed[0]?.message || got.message || 'Chưa tải được tệp nào.'}${prompted ? ` ${ASK_ADVICE}` : ''}` };
      const entry = { no, ...(failed.length ? { partial: true } : {}), name: short(name, 300), investor: short(investor, 200), winner: short(winner, 200), winningPrice: Number(winningPrice) > 0 ? Number(winningPrice) : null, awardDate: when(awardDate), url: isEgpUrl(url) ? url.slice(0, 2000) : '', at: stamp(), folder, transport: got.transport || '',
        files: done.map((item) => ({ fileName: short(item.fileName, 300), saved: String(item.filename || '').split(/[\\/]/).pop() || short(item.fileName, 300), kind: item.kind || 'KHAC', label: item.label || '', bytes: Number(item.bytes) || 0, path: String(item.filename || ''), downloadId: Number.isInteger(item.downloadId) ? item.downloadId : null, pending: Boolean(item.pending) })) };
      const all = await withLock(async () => {
        const kept = Object.fromEntries(newest({ ...(await read()), [no]: entry }).slice(0, REPORTS_KEPT).map((one) => [one.no, one]));
        await store.set({ [REPORT_KEY]: kept, [REPORT_META]: { folder: folder || (await meta()).folder || '', transport: entry.transport, at: entry.at } });
        return kept;
      });
      const index = more ? null : await writeIndex(all), reports = entry.files.filter((file) => file.kind === 'BCDG').length;
      const notes = [failed.length ? `${failed.length} tệp chưa tải được: ${failed[0].message}` : '', reports ? '' : 'Gói này chủ đầu tư chỉ đăng quyết định phê duyệt, không có tệp báo cáo đánh giá.',
        opened && !answered ? 'e-GP chưa trả lời lại trang kết quả, nên đây là các tệp đã biết từ lần mở trước.' : '', entry.files.some((file) => file.pending) ? 'Có tệp lớn Chrome còn đang tải tiếp.' : '', prompted ? ASK_ADVICE : ''].filter(Boolean);
      return { ok: true, partial: failed.length > 0, notifyNo: no, downloaded: done.length, reports, total: files.length, failed: failed.map((item) => ({ file: item.fileName || '', code: item.code || '', message: item.message || '' })), folder, transport: entry.transport, entry, index: index ? Boolean(index.ok) : null, ...ask,
        message: `Đã tải ${done.length}/${files.length} tệp của ${no}${folder ? ` vào ${folder}` : ''}.${notes.length ? ` ${notes.join(' ')}` : ''}` };
    });
  }
  /** Viết lại bảng kê sau một loạt (các lượt trong loạt đều gọi với `more`). */
  const reindex = () => (shared() ? Promise.resolve({ ok: false, code: 'NO_AGENT' }) : turn(async () => { const all = await read(); if (!Object.keys(all).length) return { ok: true, empty: true }; const got = await writeIndex(all); return { ok: Boolean(got?.ok), message: got?.message || '' }; }));
  /** Những gói đã tải, trong số các mã được hỏi. */
  async function view({ nos = [] } = {}) {
    const all = await read(), info = await meta();
    return { ok: true, canFetch: !shared(), folder: info.folder || '', transport: info.transport || '', total: Object.keys(all).length, reports: Object.fromEntries((Array.isArray(nos) ? nos : []).slice(0, 3000).map(noticeNo).filter((no) => all[no]).map((no) => [no, all[no]])) };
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
  return { fetch: fetchReports, reindex, view, open, clear };
}
