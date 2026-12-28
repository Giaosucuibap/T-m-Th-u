/* LỆNH MẢNG "HỒ SƠ MỜI THẦU ĐÒI GÌ" (4.31.0). Việc nằm ở lib/runtime-needs.js, màn hình ở lib/needs-panel.js. */
export function needsHandlers(needs) {
  return { GET_NEEDS: (payload) => needs.view(payload), READ_NEEDS: (payload) => needs.enqueue(payload), CANCEL_NEEDS: (payload) => needs.cancel(payload), PASTE_NEEDS: (payload) => needs.paste(payload), NEEDS_FILE: (payload) => needs.file(payload), DELETE_NEEDS: (payload) => needs.remove(payload), NEEDS_TRACE: () => needs.traceText(),
    // 4.35.0 — bảng "các gói đã đọc đòi gì" ở trang Năng lực công ty
    GET_NEEDS_DEMAND: () => needs.demand() };
}
