/* ============================================================================
 *  MỞ SẴN TRANG e-GP — CHỈ KHI NGƯỜI DÙNG ĐÃ CHỌN GÌ ĐÓ (4.25.6)
 *
 *  Từ 4.17.0, vừa mở một màn hình tra cứu là phần mềm mở sẵn trang tra cứu e-GP ở nền để lượt đầu nhanh
 *  hơn. Người dùng thấy ngược lại (23/12/2026): "tự chạy ngầm khi chưa chọn tỉnh cũng như ban quản lý dự án
 *  và các thông tin khác, lúc đó hay bị treo máy".
 *
 *  Nay mở trang thì KHÔNG mở trang e-GP nào. Trên Chrome, khi người dùng đã tự tay chọn hoặc nhập ít nhất một
 *  tiêu chí thì mới mở sẵn (một lần cho mỗi lần mở trang; tắt hẳn được ở Cấu hình). Trên Safari không bao giờ
 *  mở sẵn: trang e-GP ở đó chạy chung luồng với giao diện (xem lib/pace.js), mở lúc người dùng đang chọn là
 *  làm đứng đúng ô họ đang chạm. Nền cũng từ chối lệnh này trên Safari (lib/runtime-query.js).
 * ========================================================================== */
import { PLATFORM } from './device.js';

/** Các ô TIÊU CHÍ của mọi màn hình tra cứu. Ô lọc nhanh, sắp xếp trong kết quả không tính. */
export const CRITERIA = '#words, #investor, #province, #ward, #keyword, #category, #field, #q, #mustKeywords, #excludeKeywords, #minPrice, #maxPrice, #fromDate, #toDate, #fromYear, #toYear';

/**
 * Gắn vào một khung có các ô tiêu chí. Trang tự điền lại tiêu chí của lượt trước không tính là người dùng chọn:
 * phải có một cú chạm hoặc phím bấm thật trong khung trước đã.
 * @param {Element} root
 * @param {() => void} open việc mở sẵn (gửi EGP_PREWARM)
 */
export function warmWhenChosen(root, open, { platform = PLATFORM, delay = 600, later = setTimeout } = {}) {
  if (!root || platform === 'safari') return false;
  let touched = false, done = false;
  const touch = (event) => { if (event.isTrusted) touched = true; };
  root.addEventListener('pointerdown', touch, true);
  root.addEventListener('keydown', touch, true);
  root.addEventListener('change', (event) => {
    const field = event.target;
    if (done || !touched || !field || typeof field.matches !== 'function' || !field.matches(CRITERIA) || !String(field.value || '').trim()) return;
    done = true;
    later(open, delay);
  });
  return true;
}
