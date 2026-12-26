/* ============================================================================
 *  NHƯỜNG MÀN HÌNH CHO NGƯỜI DÙNG (4.25.6)
 *
 *  LỖI NGƯỜI DÙNG BÁO (23/12/2026): bấm vào "Kế hoạch lựa chọn nhà thầu" thì hay treo máy, vì phần mềm
 *  tự chạy ngầm khi chưa chọn tỉnh, Ban quản lý dự án hay thứ gì khác.
 *
 *  Trên Chrome, trang e-GP phần mềm mở nằm ở tiến trình khác, nên trang đó nặng mấy cũng không làm đứng
 *  giao diện. Trên Safari thì khác: mỗi trang e-GP là một khung nằm NGAY TRONG trang Cùi Bắp, dùng chung một
 *  luồng xử lý với giao diện (safari/src/40-egp.js). Trang e-GP bận bao lâu thì màn hình đứng bấy lâu.
 *  Đo 23/12/2026 (nhân Safari cỡ iPad, trang e-GP giả lập bận 1,2 giây mỗi lần mở): ngay sau một lượt tra kế
 *  hoạch, phần đọc chi tiết chiếm màn hình 96% thời gian, sang trang khác vẫn chiếm 91%.
 *
 *  Vì vậy các việc PHỤ (đọc chi tiết từng kế hoạch, lượt chạy theo giờ hẹn) hỏi mô-đun này trước mỗi lần mở
 *  một trang e-GP: trên Safari chỉ mở khi người dùng đã ngơi tay; trên Chrome không phải chờ gì.
 *
 *  Lớp vỏ Safari đặt sẵn __GSCB_PACE__ vào khung nền (safari/src/90-main.js):
 *      quietFor()  số mili-giây từ lần chạm, gõ, cuộn gần nhất
 *      page()      tên trang của phần mềm đang hiện, ví dụ 'plans.html'
 *      restMs      (tuỳ chọn) quãng nghỉ giữa hai trang e-GP của việc phụ; không có thì dùng REST_MS
 * ========================================================================== */
/** Nghỉ giữa hai trang e-GP của việc phụ. Mở nối đuôi nhau thì trang e-GP chiếm gần kín luồng: người dùng vừa đặt tay lên màn hình
 *  để cuộn là gặp đúng lúc nó bận. */
export const REST_MS = 700;
const pace = () => { const p = globalThis.__GSCB_PACE__; return p && typeof p.quietFor === 'function' ? p : null; };

/** Trang e-GP có chạy chung luồng với giao diện không (bản Safari)? */
export const sameThread = () => Boolean(pace());

/**
 * Quét hằng ngày ('autoScan') và quét bù lúc mở phần mềm ('scanOnStartup') có được TỰ chạy không.
 * Hai ô này bật sẵn vì viết cho Chrome trên máy tính: trang e-GP nằm ở tab nền riêng, không ai thấy phiền. Trên Safari, "lúc mở" là mỗi lần
 * chạm vào Cùi Bắp, và lượt quét chiếm luôn màn hình — máy có lưu bộ lọc e-GP thì vừa mở ra đã tự tải trang e-GP và gửi 4 yêu cầu tìm khi
 * người dùng chưa chọn gì (đo 23/12/2026). Nên ở đó chỉ chạy khi người dùng đã TỰ CHỌN hai ô này trên chính máy ấy (trang Cấu hình ghi
 * autoScanChosen lúc bấm Lưu). `shared`: trang Cấu hình không ở khung nền nên tự truyền vào.
 */
export const autoScanOn = (settings, key = 'autoScan', shared = sameThread()) => Boolean(settings?.[key]) && (!shared || settings.autoScanChosen === true);

/** Người dùng còn đang xem trang `page` không? Trên Chrome không biết được nên coi như còn. */
export function stillViewing(page) {
  const p = pace();
  return !p || typeof p.page !== 'function' || p.page() === page;
}

/**
 * Chờ người dùng ngơi tay `quietMs` mili-giây rồi mới làm việc phụ. Quá `maxMs` thì thôi chờ, để việc đang dở
 * không đứng mãi. `rest: true`: dù không ai chạm cũng nghỉ ít nhất một nhịp. `stop()` trả true thì bỏ chờ ngay.
 * @returns {Promise<number>} số mili-giây đã chờ (Chrome: luôn 0)
 */
export async function waitForQuiet({ quietMs = 1500, rest = false, maxMs = 20_000, stop = () => false, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  if (!pace()) return 0;
  let waited = 0;
  const least = rest ? Number(pace().restMs ?? REST_MS) || 0 : 0;
  while (waited < maxMs && !stop() && pace() && (waited < least || pace().quietFor() < quietMs)) { await sleep(150); waited += 150; }
  return waited;
}
