/* ============================================================================
 *  GỬI MỘT ĐOẠN CHỮ CHO NGƯỜI KHÁC (4.28.0)
 *
 *  iPad, iPhone: mở bảng chia sẻ của máy, chọn Zalo, Tin nhắn hay Thư. Máy tính: chép sẵn, chỉ còn dán vào Zalo.
 *  Phần mềm không tự gửi gì đi đâu: người dùng chọn nơi nhận.
 * ========================================================================== */
import { TOUCH } from './device.js';

/** Chép bằng cách cũ, cho trình duyệt không cho trang dùng bộ nhớ tạm. */
function copyOldWay(text, doc) {
  const box = doc.createElement('textarea'); box.value = text; box.setAttribute('readonly', ''); box.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:1px;opacity:0';
  doc.body.append(box);
  try { box.focus({ preventScroll: true }); box.select(); box.setSelectionRange(0, text.length); return doc.execCommand('copy'); } catch { return false; } finally { box.remove(); }
}
/**
 * Trả 'shared' đã mở bảng chia sẻ · 'copied' đã chép · 'cancel' người dùng đóng bảng chia sẻ · '' không làm được cách nào.
 */
export async function sendText(text, { nav = globalThis.navigator, doc = globalThis.document, touch = TOUCH } = {}) {
  if (touch && typeof nav?.share === 'function') {
    try { await nav.share({ text }); return 'shared'; } catch (error) { if (error?.name === 'AbortError') return 'cancel'; }
  }
  try { await nav.clipboard.writeText(text); return 'copied'; } catch { /* thử cách cũ */ }
  return copyOldWay(text, doc) ? 'copied' : '';
}
