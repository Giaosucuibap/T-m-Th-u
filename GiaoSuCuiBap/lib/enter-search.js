/* ============================================================================
 *  PHÍM ENTER: KHI NÀO LÀ "TRA CỨU" (4.25.6)
 *
 *  LỖI TÌM RA KHI CHẠY THỬ LỜI BÁO CỦA NGƯỜI DÙNG (23/12/2026: "nó tự chạy ngầm khi chưa chọn tỉnh cũng như
 *  ban quản lý dự án và các thông tin khác"): gõ vài chữ tên tỉnh rồi bấm Enter để CHỌN gợi ý thì trang Kế
 *  hoạch, Trúng thầu và Địa bàn vừa điền ô vừa khởi động luôn một lượt tra cả tỉnh, khi người dùng chưa kịp
 *  chọn Ban quản lý dự án. Trên iPad phím "Xong" của bàn phím cũng là Enter, nên cất bàn phím là chạy.
 *
 *  Quy tắc chung:
 *    - ô chọn từ danh mục (tỉnh, xã/phường, loại gói): Enter chỉ chọn / đóng gợi ý, không bao giờ tra;
 *    - ô gõ tự do: Enter là tra cứu trên máy tính; trên máy cảm ứng chỉ cất bàn phím, muốn tra thì bấm nút;
 *    - ô tìm chính của trang (`main: true`, ví dụ ô mã số thuế nhà thầu): Enter là tra cứu ở mọi máy;
 *    - bộ gõ tiếng Việt đang ghép chữ: chưa tra. Đang trỏ vào một gợi ý thì ô gợi ý tự giữ phím Enter lại để chọn
 *      (lib/suggest.js, investor-input.js), trang không nhận được.
 * ========================================================================== */
import { TOUCH } from './device.js';

export function enterToSearch(input, start, { main = false, touch = TOUCH } = {}) {
  if (!input) return;
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' || event.defaultPrevented || event.isComposing) return;
    if (touch && !main) { input.blur?.(); return; }
    start();
  });
}
