/* ============================================================================
 *  TẢI TỆP CỦA e-GP BẰNG CHÍNH CHROME (4.32.0) — khi máy chưa cài cầu nối riêng
 *
 *  Người dùng (27/12/2026) muốn tải báo cáo đánh giá để rút kinh nghiệm làm hồ sơ dự thầu, và ngại phải cài thêm thứ gì ngoài Agent của e-GP đã có sẵn trên máy nộp thầu.
 *
 *  e-GP không phát tệp qua máy chủ web: bấm tên tệp trên trang e-GP là trình duyệt gọi phần mềm hỗ trợ (Agent) ở localhost:1234 (xem đầu tệp lib/attachments.js). Tệp này nhờ
 *  Chrome tải đúng địa chỉ đó bằng `chrome.downloads`, tức đúng việc trình duyệt làm khi người dùng bấm. Không đọc nội dung tệp, không gọi địa chỉ nào khác của Agent, không cần
 *  quyền với localhost (quyền đó, thêm ở 4.33.0, chỉ dùng cho việc gửi tệp vào Telegram: lib/agent-file.js). Tệp nằm trong thư mục Tải xuống của Chrome, thư mục con GiaoSuCuiBap/HoSo, trùng với thư mục mặc định của cầu nối: máy có cầu nối hay không thì tệp vẫn về
 *  một chỗ. Muốn xem trên iPad thì cho thư mục đó đồng bộ lên đám mây (thư mục dam-may/ ở gốc kho).
 *
 *  Chrome không cho xem nội dung tệp vừa tải, nên chỉ soát được những gì Chrome báo: tải xong chưa, bao nhiêu byte, kiểu nội dung. Agent trả một trang báo lỗi thay cho tệp thì xoá
 *  ngay, kẻo người dùng mở ra một tệp PDF hỏng. Máy đã cài cầu nối (lib/native-agent.js) thì nền vẫn dùng cầu nối, vì cầu nối soát được chữ ký đầu tệp.
 *
 *  CHƯA CÓ BẰNG CHỨNG TRÊN MÁY THẬT cho bản này: cách tải bằng `chrome.downloads` từng là cách của tiện ích trước khi có cầu nối, nhưng lần này chưa ai chạy lại với Agent thật.
 *  Vì vậy câu báo lỗi giữ nguyên mã lỗi của Chrome để chẩn đoán.
 * ========================================================================== */
import { agentDownloadUrl, looksLikeFileId, safeDownloadName, AGENT_MISSING_MESSAGE } from './attachments.js';

/** Thư mục con trong thư mục Tải xuống của Chrome. Trùng với nơi cầu nối lưu (native-agent/NativeHost.cs: Downloads\GiaoSuCuiBap\HoSo). */
export const DOWNLOAD_FOLDER = 'GiaoSuCuiBap/HoSo';
/** Agent trả trang báo lỗi: Chrome vẫn ghi thành tệp, nhưng kiểu nội dung là chữ. */
const ERROR_MIME = /^(?:text\/|application\/(?:json|xml|problem\+json))/i, TINY = 200, NAME_MAX = 140;
/**
 * Chrome đang bật "Hỏi vị trí lưu từng tệp trước khi tải xuống": mỗi lượt tải của tiện ích cũng bật một hộp Lưu, dù đã xin `saveAs: false`. Đo trên Chromium 158 (27/12/2026):
 * lượt tải có mã ngay, nhận đủ byte, nhưng đứng ở `in_progress` với `filename` rỗng cho tới khi người dùng bấm Lưu; bấm Huỷ thì thành `USER_CANCELED`. Lượt tải không bị hỏi
 * thì `filename` có ngay từ nhịp đầu, kể cả khi Agent trả thân tệp chậm. Phần mềm không tắt hộp đó được, chỉ nhận ra và nói cách tắt.
 */
export const ASK_ADVICE = 'Chrome đang hỏi chỗ lưu cho từng tệp. Muốn tệp tự vào thư mục HoSo mà không bị hỏi: mở chrome://settings/downloads rồi tắt mục “Hỏi vị trí lưu từng tệp trước khi tải xuống” (Ask where to save each file before downloading).';

/** Chrome ngắt lượt tải: nói đúng chỗ hỏng thay vì đổ hết cho Agent. Mã của Chrome đi kèm để chẩn đoán. */
export function whyInterrupted(error) {
  const code = String(error || ''), tail = code ? ` (${code})` : '';
  if (/NETWORK_FAILED|NETWORK_INVALID_REQUEST|NETWORK_DISCONNECTED|NETWORK_TIMEOUT|CONNECTION/i.test(code)) return { code: 'AGENT_UNREACHABLE', message: `${AGENT_MISSING_MESSAGE}${tail}` };
  if (/SERVER_FORBIDDEN|SERVER_UNAUTHORIZED/i.test(code)) return { code: 'AGENT_REFUSED', message: `Phần mềm hỗ trợ e-GP từ chối tệp này${tail}. Gói có thể yêu cầu đăng nhập e-GP mới tải được.` };
  if (/SERVER_BAD_CONTENT|SERVER_NO_RANGE|SERVER_FAILED|SERVER_CONTENT_LENGTH_MISMATCH|SERVER_CERT_PROBLEM|SERVER_UNREACHABLE/i.test(code)) return { code: 'AGENT_NO_FILE', message: `Phần mềm hỗ trợ e-GP không trả được tệp${tail}. Mã tệp có thể đã cũ: mở trang gói trên e-GP rồi tải lại.` };
  if (/USER_CANCELED|USER_SHUTDOWN|CRASH/i.test(code)) return { code: 'CANCELLED', message: `Lượt tải bị huỷ${tail}.` };
  if (/FILE_/i.test(code)) return { code: 'DISK', message: `Không ghi được tệp xuống đĩa${tail}. Tệp cũ đang mở thì đóng lại, rồi kiểm tra thư mục Tải xuống.` };
  return { code: 'INTERRUPTED', message: `Tải bị ngắt${tail || ' (không rõ lý do)'}.` };
}
/** Thư mục chứa một tệp, theo đường dẫn Chrome trả về (Windows dùng dấu \). */
export const folderOf = (path) => String(path || '').replace(/[\\/][^\\/]*$/, '');
/**
 * Tên tệp mà Chrome chịu nhận. Chrome từ chối cả lượt tải nếu tên có ký tự điều khiển, ký tự ẩn (dấu nối không độ rộng hay lẫn trong tên chép từ Word), hoặc mở đầu, kết thúc bằng
 * dấu chấm, dấu ngã, khoảng trắng; tên quá dài thì Windows không ghi được. Phần đuôi (.pdf, .zip…) giữ nguyên.
 */
export function chromeName(name) {
  const clean = String(name ?? '').normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/[\\/:*?"<>|]+/g, '-').replace(/\s+/g, ' ').replace(/^[\s.~]+|[\s.~]+$/g, '');
  const dot = clean.lastIndexOf('.'), ext = dot > 0 && clean.length - dot <= 6 && /^\.[A-Za-z0-9]+$/.test(clean.slice(dot)) ? clean.slice(dot) : '';
  const stem = (ext ? clean.slice(0, dot) : clean).slice(0, NAME_MAX).replace(/[\s.~]+$/g, '') || 'tep';
  return `${/^(?:con|prn|aux|nul|com\d|lpt\d)$/i.test(stem) ? '_' : ''}${stem}${ext}`;
}
/** Cùng tên đó, bỏ dấu, chỉ còn chữ La-tinh. Làm sạch trước (bỏ ký tự ẩn) rồi mới bỏ dấu, kẻo ký tự ẩn thành dấu gạch dưới. */
export const plainName = (name) => chromeName(chromeName(name).normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').replace(/[^\x20-\x7e]/g, '_'));

/**
 * @param {{downloads:object, wait?:(ms:number)=>Promise<void>, now?:()=>number, limits?:{settle?:number, poll?:number}}} deps downloads: `chrome.downloads`
 */
export function createChromeAgent({ downloads, wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)), now = Date.now, limits = {} }) {
  const max = { settle: 120_000, poll: 400, ask: 2_000, ...limits }, quiet = (work) => Promise.resolve().then(work).catch(() => {});
  /**
   * Chờ một lượt tải ngã ngũ. Quá hạn mà Chrome vẫn đang tải thì trả `pending`: Chrome tải tiếp, không coi là hỏng.
   * `prompted`: Chrome đã bật hộp hỏi chỗ lưu cho lượt này (đang tải mà quá `ask` mili giây vẫn chưa có tên tệp đích).
   * `unattended` (4.33.0): lệnh đến từ Telegram, không có ai ngồi trước máy để bấm Lưu. Chrome hỏi chỗ lưu thì huỷ lượt tải ngay, khỏi chờ hai phút và để hộp treo trên màn hình.
   */
  async function settle(id, { unattended = false } = {}) {
    let blank = null, prompted = false; const mark = () => (prompted ? { prompted: true } : {});
    for (const end = now() + max.settle; ;) {
      const [item] = await downloads.search({ id }); if (!item) return { ok: false, code: 'LOST', message: 'Chrome không tìm thấy lượt tải.' };
      if (item.state === 'complete') return { ok: true, bytes: Number(item.fileSize) || 0, filename: item.filename || '', mime: item.mime || '', ...mark() };
      // Lượt hỏng để lại một dòng "Không tải được" trong danh sách tải xuống của Chrome: xoá dòng đó, lỗi đã báo ở phần mềm rồi.
      if (item.state === 'interrupted') {
        await quiet(() => downloads.erase({ id })); const why = whyInterrupted(item.error);
        return { ok: false, ...why, ...(prompted && why.code === 'CANCELLED' ? { message: 'Đã bấm Huỷ ở hộp hỏi chỗ lưu của Chrome, tệp chưa được lưu.' } : {}), ...mark() };
      }
      // Chrome coi tệp là loại cần hỏi lại (nén, lạ): chờ người dùng bấm "Giữ" ở ô tải xuống.
      if (item.danger && !['safe', 'accepted'].includes(item.danger)) return { ok: true, pending: true, held: true, filename: item.filename || '', message: 'Chrome đang hỏi có giữ tệp này không: bấm Giữ ở ô tải xuống của Chrome.', ...mark() };
      if (item.filename) blank = null; else { blank ??= now(); if (now() - blank >= max.ask) prompted = true; }
      if (prompted && unattended && !item.filename) {
        await quiet(() => downloads.cancel(id)); await quiet(() => downloads.erase({ id }));
        return { ok: false, code: 'ASKING', prompted: true, message: 'Chrome đang hỏi chỗ lưu cho từng tệp mà không có ai ở máy để bấm Lưu, nên tệp chưa được lưu vào máy tính.' };
      }
      if (now() >= end) {
        return prompted && !item.filename ? { ok: false, code: 'ASKING', prompted: true, message: 'Chrome đang hỏi chỗ lưu cho tệp này mà chưa được trả lời. Tìm hộp lưu tệp của Chrome (có thể nằm sau cửa sổ khác) rồi bấm Lưu.' }
          : { ok: true, pending: true, filename: item.filename || '', message: 'Tệp lớn, Chrome còn đang tải.', ...mark() };
      }
      await wait(max.poll);
    }
  }
  /**
   * Xin Chrome tải. Chrome chê tên tệp thì thử lại bằng tên không dấu: đã gặp thật khi chạy thử, Chrome trên máy Linux để bảng mã POSIX từ chối mọi tên có dấu tiếng Việt
   * ("Invalid filename"). Windows không vướng chuyện này, nhưng một tên tệp lạ không nên làm mất cả tệp.
   */
  async function start(url, name) {
    const ask = (file) => downloads.download({ url, filename: `${DOWNLOAD_FOLDER}/${file}`, conflictAction: 'overwrite', saveAs: false }), full = chromeName(name), plain = plainName(name);
    try {
      let id; try { id = await ask(full); } catch (error) { if (plain === full || !/filename/i.test(String(error?.message || error))) throw error; id = await ask(plain); }
      return Number.isInteger(id) ? { id } : { message: 'Chrome không nhận lượt tải.' };
    } catch (error) { return { message: `Chrome không nhận lượt tải: ${String(error?.message || error).slice(0, 160)}` }; }
  }
  async function one(file, notifyNo, unattended = false) {
    const { id, message } = await start(agentDownloadUrl(file.fileId.trim()), safeDownloadName(notifyNo, file)); if (id === undefined) return { ok: false, code: 'REFUSED', message };
    const got = await settle(id, { unattended });
    if (got.ok && !got.pending && (got.bytes < TINY || ERROR_MIME.test(got.mime))) {
      await quiet(() => downloads.removeFile(id)); await quiet(() => downloads.erase({ id }));
      return { ok: false, code: 'NOT_A_FILE', message: `Phần mềm hỗ trợ e-GP trả về một trang báo lỗi thay cho tệp (${got.bytes} byte${got.mime ? `, ${got.mime}` : ''}). Mã tệp có thể đã cũ: mở trang gói trên e-GP rồi tải lại.` };
    }
    return { ...got, downloadId: id, pending: Boolean(got.pending) };
  }
  /** Cùng hình dạng trả lời với cầu nối (lib/native-agent.js), thêm `folder`: thư mục thật trên đĩa mà Chrome đã lưu. */
  async function downloadAttachments(payload = {}) {
    const files = Array.isArray(payload.files) ? payload.files : (Array.isArray(payload.attachments) ? payload.attachments : []);
    if (files.length > 100) return { ok: false, transport: 'chrome', downloaded: 0, failed: [], results: [], message: 'Mỗi lượt tải tối đa 100 tệp. Hãy chia thành các lượt nhỏ hơn.' };
    const results = [];
    for (const file of files) {
      if (!looksLikeFileId(file?.fileId)) { results.push({ ...file, ok: false, code: 'INVALID_FILE_ID', message: 'Mã tệp không hợp lệ.' }); continue; }
      results.push({ ...file, ...(await one(file, file.notifyNo || payload.notifyNo || '', Boolean(payload.unattended))) });
      // Agent không chạy thì tệp nào cũng hỏng như nhau: thôi, khỏi để Chrome báo lỗi chục lần.
      if (results.at(-1).code === 'AGENT_UNREACHABLE') { for (const rest of files.slice(results.length)) results.push({ ...rest, ok: false, code: 'SKIPPED', message: 'Chưa thử vì không liên lạc được phần mềm hỗ trợ e-GP.' }); break; }
      // Chrome hỏi chỗ lưu mà người dùng bấm Huỷ hoặc không trả lời: đừng bật thêm hộp cho các tệp sau.
      if (results.at(-1).prompted && !results.at(-1).ok) { for (const rest of files.slice(results.length)) results.push({ ...rest, ok: false, code: 'SKIPPED', message: 'Chưa thử vì Chrome đang hỏi chỗ lưu của tệp trước.' }); break; }
    }
    const done = results.filter((item) => item.ok), failed = results.filter((item) => !item.ok).map((item) => ({ file: item.fileName || item.fileId || '', code: item.code || '', message: item.message })), where = folderOf(done.find((item) => item.filename)?.filename);
    const prompted = results.some((item) => item.prompted);
    return { ok: results.length > 0 && !failed.length, transport: 'chrome', results, downloaded: done.length, failed, folder: where, ...(prompted ? { prompted: true } : {}),
      message: results.length ? `Đã tải ${done.length}/${results.length} tệp${where ? ` vào ${where}` : ''}.${failed.length ? ` ${failed[0].message}` : ''}${prompted ? ` ${ASK_ADVICE}` : ''}` : 'Không có tệp đính kèm để tải.' };
  }
  /** Ghi một tệp do phần mềm tự dựng (bảng kê các báo cáo đã tải, dạng `data:`) vào cùng thư mục. Xong thì xoá dòng của nó khỏi danh sách tải xuống của Chrome; tệp vẫn còn trên đĩa. */
  async function saveData(name, dataUrl) {
    if (!/^data:[a-z0-9.+/-]+;base64,/i.test(String(dataUrl))) return { ok: false, code: 'REFUSED', message: 'Chỉ ghi được tệp do phần mềm tự dựng.' };
    const { id, message } = await start(dataUrl, name); if (id === undefined) return { ok: false, code: 'REFUSED', message };
    const got = await settle(id); if (got.ok && !got.pending) await quiet(() => downloads.erase({ id }));
    return got;
  }
  /**
   * Mở thư mục, trỏ sẵn vào tệp. Trả `missing` khi Chrome báo tệp không còn trên đĩa (đã xoá, đã dời); lượt tải đã bị xoá khỏi danh sách của Chrome (hoặc tệp do cầu nối
   * lưu, Chrome không biết) thì mở thư mục Tải xuống.
   */
  async function show(id) {
    try {
      let [item] = Number.isInteger(id) ? await downloads.search({ id }) : [];
      // Chrome không tự canh tệp bị xoá: lần hỏi đầu mới khiến nó đi xem tệp còn không, hỏi lại sau một nhịp mới có câu trả lời đúng.
      if (item && item.exists !== false) { await wait(250); [item] = await downloads.search({ id }); }
      if (item && item.exists === false) return { ok: false, missing: true, message: 'Tệp không còn ở chỗ đã lưu.' };
      if (item) { await downloads.show(id); return { ok: true }; }
    } catch { /* rơi xuống mở thư mục chung */ }
    try { await downloads.showDefaultFolder(); return { ok: true, fallback: true }; } catch (error) { return { ok: false, message: `Chrome không mở được thư mục Tải xuống: ${String(error?.message || error).slice(0, 160)}` }; }
  }
  return { downloadAttachments, saveData, settle, show };
}
