/* KỊCH BẢN THỬ CHẠY TRONG TRANG — chỉ có trong bản dựng để thử trên máy mô phỏng (chuan-bi.mjs --thu).
 * App gọi đoạn này bằng callAsyncJavaScript sau khi Cùi Bắp báo sẵn sàng; nó là THÂN của một hàm async và trả về
 * một chuỗi JSON. Việc nó làm: chờ Cùi Bắp nối được trang e-GP (giả lập), chạy đúng lượt tìm "Lâm Đồng · Xây lắp"
 * mà bộ thử WebKit vẫn chạy (kết quả đúng là e-GP báo 137, khớp 115), rồi thu thập những gì cần đối chiếu. */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (check, ms, what) => {
  const end = Date.now() + ms;
  for (;;) {
    let value = null;
    try { value = await check(); } catch (error) { /* thử lại */ }
    if (value) return value;
    if (Date.now() > end) throw new Error('Hết hạn chờ: ' + what);
    await sleep(250);
  }
};
const out = { ok: false, at: new Date().toISOString(), ua: navigator.userAgent, viewport: [innerWidth, innerHeight], touch: navigator.maxTouchPoints };
try {
  const app = await until(() => (window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__._hub && window.__GSCB_SAFARI__._hub.ui && window.__GSCB_SAFARI__._hub.ui.hasPage() ? window.__GSCB_SAFARI__ : null), 60000, 'giao diện của Cùi Bắp');
  const hub = app._hub;
  out.version = app.version; out.build = app.build;
  const src = window.__GSCB_SRC__ || {};
  out.src = { ref: src.ref, cached: Boolean(src.cached), nap: src.nap, kieu: src.kieu, hong: src.hong || '', ms: src.ms };
  out.app = Boolean(window.__GSCB_APP__);
  // 4.25.6: máy đã từng dựng được trang e-GP thì lần mở sau KHÔNG tải trang đó cho tới khi có lượt tra cứu (egpLater).
  await until(() => hub.tabs && (hub.timing.egpLater || hub.tabs.list().some((tab) => tab.content)), 120000, 'nối được trang e-GP');
  const later = Boolean(hub.timing.egpLater);
  if (later) await sleep(3000);            // để yên ba giây như người dùng đang chọn tiêu chí, rồi đếm trang e-GP tự mở (phải là 0)
  out.idle = hub.tabs.list().filter((tab) => tab.kind !== 'top').length;
  out.mode = hub.tabs.state.mode;
  out.navigationApi = Boolean(hub.tabs.state.navigationApi);
  out.navigationLive = hub.tabs.state.navigationLive;
  // Mốc "nối e-GP" được ghi ngay sau khi trang e-GP đầu tiên vào chỗ: chờ nó một nhịp rồi mới đọc.
  if (!later) try { await until(() => typeof hub.timing.egp === 'number', 15000, 'mốc nối e-GP'); } catch (late) { /* để trống */ }
  out.timing = { background: hub.timing.background, ui: hub.timing.ui, egp: hub.timing.egp, egpLater: later, persisted: hub.timing.persisted };
  const frame = hub.ui.currentFrame().contentWindow;
  out.page = frame.location.pathname.split('/').pop();
  const send = (type, payload) => frame.chrome.runtime.sendMessage({ type, payload: payload || {} });
  const start = await send('TBMT_SEARCH', { province: 'Lâm Đồng', category: 'XL', keyword: '', investor: '', ward: '', mustKeywords: '', excludeKeywords: '', minPrice: '', maxPrice: '', focusTab: false });
  if (!start || !start.ok) throw new Error('TBMT_SEARCH không khởi động: ' + (start && start.message));
  const run = await until(async () => {
    const state = await send('GET_SEARCH_STATE', { runId: start.runId });
    const found = (state && (state.selectedRun || (state.runs || []).find((item) => item.id === start.runId))) || null;
    return found && !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(found.status) && !state.activeRun ? found : null;
  }, 180000, 'lượt tìm gói kết thúc');
  out.run = { status: run.status, source: run.sourceCount, matched: run.matchCount, partial: Boolean(run.partial) };
  // Màn chờ của Cùi Bắp đã gỡ chưa, thanh trên cùng có vừa màn hình không.
  const bar = hub.ui.shadow.querySelector('.bar');
  out.bar = { scroll: bar.scrollWidth, client: bar.clientWidth };
  out.wake = await window.__GSCB_APP__.ask('giu-thuc', { on: false });
  out.label = hub.ui.shadow.querySelector('[data-el="ver-text"]').textContent + (window.__GSCB_APP__ ? ' · App' : ' · Safari');
  // Ẩn rồi quay lại bằng NÚT NỔI — trong app không có dấu trang, đây là đường quay về.
  hub.ui.hide();
  await sleep(400);
  const nut = document.getElementById('gscb-nut');
  const box = nut ? nut.getBoundingClientRect() : null;
  out.launcher = { exists: Boolean(nut), hidden: !hub.ui.visible(), inView: Boolean(box && box.width >= 44 && box.left >= 0 && box.bottom <= innerHeight + 1), back: false };
  if (nut) {
    nut.shadowRoot.querySelector('.go').click();
    await until(() => hub.ui.visible(), 8000, 'Cùi Bắp hiện lại sau khi chạm nút nổi');
    out.launcher.back = true;
  }
  out.errors = app._journal.filter((entry) => entry.level === 'error').map((entry) => entry.where + ': ' + entry.text);
  out.diagnostics = app.diagnostics().split('\n').slice(0, 26);
  out.ok = true;
} catch (error) {
  out.error = String((error && error.message) || error);
  try { out.diagnostics = window.__GSCB_SAFARI__.diagnostics().split('\n').slice(0, 60); } catch (inner) { out.diagnostics = ['(Cùi Bắp chưa chạy trong trang: ' + String(inner && inner.message) + ')', 'Trang: ' + location.href, 'Chữ trên trang: ' + String(document.body && document.body.innerText || '').slice(0, 300)]; }
}
return JSON.stringify(out);
