/* LỆNH MẢNG "BÁO CÁO ĐÁNH GIÁ" (4.32.0). Việc nằm ở lib/runtime-reports.js, nút bấm ở lib/reports-panel.js. */
export function reportsHandlers(reports) {
  return { FETCH_REPORTS: (payload) => reports.fetch(payload), GET_REPORTS: (payload) => reports.view(payload), SHOW_REPORT: (payload) => reports.open(payload), REPORTS_INDEX: () => reports.reindex() };
}
