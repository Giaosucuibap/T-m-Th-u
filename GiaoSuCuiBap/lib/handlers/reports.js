/* LỆNH MẢNG "BÁO CÁO ĐÁNH GIÁ" (4.32.0; gửi tệp vào Telegram ở 4.33.0). Việc nằm ở lib/runtime-reports.js, nút bấm ở lib/reports-panel.js. */
export function reportsHandlers(reports) {
  return { FETCH_REPORTS: (payload) => reports.fetch(payload), GET_REPORTS: (payload) => reports.view(payload), SHOW_REPORT: (payload) => reports.open(payload), REPORTS_INDEX: () => reports.reindex(),
    SEND_REPORTS: (payload) => reports.send(payload), REPORTS_OPTIONS: (payload) => reports.options(payload) };
}
