/* ============================================================================
 *  LỆNH MẢNG TỔNG QUAN (4.24.0): trang chủ "Hôm nay".
 *  Chỉ đọc. Nền gom sẵn bản tóm tắt vài KB (lib/home-summary.js) để trang chủ không phải nhận cả kho.
 * ========================================================================== */
import { buildHomeSummary } from '../home-summary.js';

export function overviewHandlers({ getState, now = () => Date.now() }) {
  return {
    HOME_SUMMARY: async () => ({ ok: true, ...buildHomeSummary(await getState(), now()) })
  };
}
