/* ============================================================================
 *  ĐỌC TỆP TỪ AGENT CỦA e-GP ĐỂ GỬI VÀO TELEGRAM (4.33.0)
 *
 *  Người dùng (27/12/2026): "có, bạn làm thêm gửi tệp báo cáo vào Telegram nhé", sau khi được hỏi rõ rằng việc này phải thêm cho tiện ích quyền đọc tệp từ Agent của e-GP.
 *
 *  Chrome tải tệp về đĩa (lib/chrome-agent.js) nhưng không cho tiện ích đọc lại tệp đó. Muốn gửi tệp đi thì phải tự lấy nội dung: hỏi đúng địa chỉ của Agent mà trang e-GP vẫn gọi
 *  (http://localhost:1234/api/download/file/browser/public?fileId=…), lần này bằng `fetch`, nên manifest có thêm quyền với `http://localhost:1234/*`. Đã đo trên Chromium 158: yêu cầu
 *  này không mang đầu trang Origin hay Referer, giống lượt tải thường của Chrome.
 *
 *  Giới hạn tự đặt:
 *    · chỉ đọc đúng một địa chỉ đó, không theo chuyển hướng, không gửi cookie;
 *    · chỉ khi người dùng bấm gửi, đã bật "tải xong gửi luôn", hoặc tự nhắn lệnh cho bot của mình;
 *    · nội dung tệp chỉ nằm trong bộ nhớ trong lúc gửi, không ghi vào kho của tiện ích;
 *    · tệp quá cỡ Telegram nhận thì dừng đọc giữa chừng, không nuốt cả tệp vào bộ nhớ.
 *
 *  CHƯA CÓ BẰNG CHỨNG VỚI AGENT THẬT, như phần tải ở lib/chrome-agent.js: Agent thật trả lời một yêu cầu `fetch` thế nào thì chưa ai đo.
 * ========================================================================== */
import { agentDownloadUrl, looksLikeFileId, AGENT_MISSING_MESSAGE } from './attachments.js';

/**
 * Bot API của Telegram nhận tệp gửi lên bằng biểu mẫu "tới 50 MB". Tài liệu không nói 50 MB là 50 triệu byte hay 50 × 1.024 × 1.024, và biểu mẫu còn thêm vài trăm byte ngoài thân
 * tệp, nên phần mềm dừng ở 49 triệu byte cho chắc lọt. Chưa đo mức thật trên Telegram.
 */
export const TELEGRAM_FILE_MAX = 49_000_000, TELEGRAM_SAYS = 50_000_000;
/** Agent trả trang báo lỗi: kiểu nội dung là chữ, hoặc ngắn tới mức không thể là tệp. Cùng mức với lib/chrome-agent.js. */
const ERROR_MIME = /^(?:text\/|application\/(?:json|xml|problem\+json))/i, TINY = 200;
/** Cỡ tệp viết cho người đọc, theo MB thập phân như cách Telegram nêu giới hạn; tệp dưới 0,1 MB thì ghi theo KB, kẻo thành "0 MB". */
export function megabytes(bytes) {
  const size = Number(bytes) || 0;
  return size < 100_000 ? `${size ? Math.max(1, Math.round(size / 1000)) : 0} KB` : `${(size / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} MB`;
}

/**
 * @param {{fetchImpl?:Function, limits?:{bytes?:number, wait?:number}}} deps `wait`: hết ngần này mili giây mà chưa đọc xong thì thôi
 */
export function createAgentReader({ fetchImpl = (...args) => fetch(...args), limits = {} } = {}) {
  const max = { bytes: TELEGRAM_FILE_MAX, wait: 180_000, ...limits };
  /** `more`: mới đọc tới đó đã quá mức, cỡ thật còn lớn hơn. */
  const tooBig = (size, more = false) => ({ ok: false, code: 'TOO_BIG', size,
    message: `${more ? `Tệp nặng hơn ${megabytes(max.bytes)}: Telegram chỉ nhận tệp tới 50 MB, phần mềm gửi tới ${megabytes(max.bytes)} cho chắc lọt.` : size > TELEGRAM_SAYS ? `Tệp nặng ${megabytes(size)}, quá mức 50 MB mà Telegram nhận.`
      : `Tệp nặng ${megabytes(size)}, sát mức 50 MB mà Telegram nhận nên phần mềm không gửi (chỉ gửi tệp tới ${megabytes(max.bytes)} cho chắc lọt).`} Xem tệp này trong thư mục HoSo trên máy tính, hoặc qua thư mục đám mây.` });
  /** Đọc một tệp của Agent vào bộ nhớ. Không ném lỗi. */
  async function read(fileId) {
    if (!looksLikeFileId(fileId)) return { ok: false, code: 'INVALID_FILE_ID', message: 'Mã tệp không hợp lệ.' };
    const stop = new AbortController(); let late = false; const timer = setTimeout(() => { late = true; stop.abort(); }, max.wait);
    const slow = () => ({ ok: false, code: 'AGENT_SLOW', message: `Phần mềm hỗ trợ e-GP chưa đưa xong tệp sau ${Math.round(max.wait / 1000)} giây. Thử lại sau.` });
    try {
      let response;
      try { response = await fetchImpl(agentDownloadUrl(fileId.trim()), { method: 'GET', cache: 'no-store', credentials: 'omit', redirect: 'manual', signal: stop.signal }); }
      catch { return late ? slow() : { ok: false, code: 'AGENT_UNREACHABLE', message: AGENT_MISSING_MESSAGE }; }
      // Không đi theo chuyển hướng, nhưng phải nhận ra nó: để `redirect: 'error'` thì trình duyệt báo y như Agent tắt, người dùng bị chỉ sai chỗ. Trình duyệt trả một câu trả lời rỗng kiểu
      // "opaqueredirect" (mã 0); Node trả nguyên mã 3xx.
      if (response.type === 'opaqueredirect' || (response.status >= 300 && response.status < 400)) {
        stop.abort();
        return { ok: false, code: 'AGENT_REDIRECT', message: 'Phần mềm hỗ trợ e-GP không đưa tệp mà chỉ sang một địa chỉ khác. Phần mềm không đi theo địa chỉ đó nên chưa gửi được tệp này. Xem tệp trong thư mục HoSo trên máy tính, hoặc qua thư mục đám mây.' };
      }
      if (!response.ok) {
        stop.abort();
        return response.status === 401 || response.status === 403 ? { ok: false, code: 'AGENT_REFUSED', message: `Phần mềm hỗ trợ e-GP từ chối tệp này (HTTP ${response.status}). Gói có thể yêu cầu đăng nhập e-GP mới tải được.` }
          : { ok: false, code: 'AGENT_NO_FILE', message: `Phần mềm hỗ trợ e-GP không trả được tệp (HTTP ${response.status}). Mã tệp có thể đã cũ: bấm Tải lại báo cáo rồi gửi lại.` };
      }
      const mime = String(response.headers?.get?.('content-type') || '').split(';')[0].trim().toLowerCase(), declared = Number(response.headers?.get?.('content-length')) || 0;
      if (declared > max.bytes) { stop.abort(); return tooBig(declared); }
      const chunks = []; let size = 0; const reader = response.body?.getReader?.();
      if (reader) {
        for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > max.bytes) { stop.abort(); return tooBig(size, true); } chunks.push(value); }
      } else { const all = new Uint8Array(await response.arrayBuffer()); size = all.byteLength; if (size > max.bytes) return tooBig(size); chunks.push(all); }
      if (size < TINY || ERROR_MIME.test(mime)) return { ok: false, code: 'NOT_A_FILE', message: `Phần mềm hỗ trợ e-GP trả về một trang báo lỗi thay cho tệp (${size} byte${mime ? `, ${mime}` : ''}). Mã tệp có thể đã cũ: bấm Tải lại báo cáo rồi gửi lại.` };
      const bytes = new Uint8Array(size); let at = 0; for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength; }
      return { ok: true, bytes, size, mime: mime || 'application/octet-stream' };
    } catch (error) {
      return late ? slow() : { ok: false, code: 'AGENT_CUT', message: `Đang đọc tệp thì phần mềm hỗ trợ e-GP ngắt giữa chừng (${String(error?.message || error).slice(0, 120)}). Thử lại.` };
    } finally { clearTimeout(timer); }
  }
  return { read };
}
