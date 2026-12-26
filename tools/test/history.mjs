/* ============================================================================
 *  KỊCH BẢN: Kho lịch sử (4.19.0) trên Chromium thật + e-GP giả lập
 *
 *  Lập kế hoạch 2 tháng (chạy ngay), bấm "Chạy lượt kế tiếp ngay" như người
 *  dùng, chờ lượt soi biên bản (chế độ gói đã có kết quả) xong, rồi kiểm:
 *    - lượt do kho chạy mang nhãn "Kho lịch sử · Tháng …" ở trang Mở thầu;
 *    - bảng độ phủ ghi kết quả thật của từng tháng, hàng đợi tiến lên;
 *    - người dùng chen một lượt soi biên bản riêng → mục đang nạp được đánh dấu
 *      bị gián đoạn để thử lại, không ghi đè kết quả người dùng.
 *
 *  node tools/test/history.mjs <thư-mục-tiện-ích>
 * ========================================================================== */
import { chromium } from 'playwright';
import fs from 'node:fs';

/* Trang tiện ích có CSP script-src 'self': page.waitForFunction của Playwright 1.48 (bản CI dùng)
   phải eval chuỗi trong trang và bị chặn. Hỏi lặp bằng page.evaluate (đi qua CDP, không bị CSP chặn). */
async function waitUntil(page, fn, { timeout = 15000, interval = 250 } = {}) {
  const t = Date.now();
  while (Date.now() - t < timeout) {
    if (await page.evaluate(fn).catch(() => false)) return;
    await page.waitForTimeout(interval);
  }
  throw new Error(`Quá ${timeout} ms chờ điều kiện trên trang`);
}

const EXT = process.argv[2], PORT = process.env.MOCK_PORT || 9443;
const UD = fs.mkdtempSync('/tmp/ud-');
const ctx = await chromium.launchPersistentContext(UD, { headless: false,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
    '--proxy-server=direct://','--proxy-bypass-list=*', '--ignore-certificate-errors', `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}`] });
const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const ID = new URL(sw.url()).host;
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('dialog', (d) => d.accept());
await page.goto(`chrome-extension://${ID}/analytics.html`);
await page.click('.tab[data-t="history"]');
await waitUntil(page, () => !/Đang đọc/.test(document.getElementById('h-archive').textContent));
const send = (type, payload = {}) => page.evaluate(([t, p]) => chrome.runtime.sendMessage({ type: t, payload: p }), [type, payload]);
/* Hỏi lặp một lệnh của nền cho tới khi câu trả lời thoả điều kiện; hết hạn thì trả câu trả lời CUỐI, để các phép kiểm
   bên dưới tự nói sai ở đâu. Dùng thay cho "ngủ một quãng cố định rồi đọc":
     một nhịp điều phối của kho (HISTORY_TICK) chỉ GHI trạng thái một lần, ở cuối — sau khi đã ghi kết quả mục vừa xong,
     giữ được tab e-GP (dò tab đang mở; tab bận hoặc đã đóng thì mở tab mới và chờ nó tải) và giao lượt kế tiếp. Việc đó
     mất khoảng 1 giây trên máy rảnh (đo 0,94–1,01 s), 1,1–1,3 s khi máy bận, vài giây khi phải mở tab mới. HISTORY_STATUS
     thì đọc thẳng trạng thái đã ghi, không chờ nhịp đang chạy.
   CI ngày 01/12/2026 (việc 142315848900, commit 2879793): bài này đọc sau đúng 1,5 giây, lúc nhịp chưa ghi xong — thấy
   "mục 1 running, mục 2 pending" rồi báo hỏng; mấy dòng in sau đó của chính lượt ấy cho thấy nhịp đã làm đúng (mục 1
   Xong, mục 2 bị gián đoạn khi người dùng chen). Phần mềm không sai; bài thử chờ sai cách. */
async function poll(type, ok, { timeout = 60000, interval = 300 } = {}) {
  const t = Date.now();
  for (;;) {
    const last = await send(type).catch(() => null);
    if ((last && ok(last)) || Date.now() - t > timeout) return last;
    await page.waitForTimeout(interval);
  }
}
const loi = [];
await page.fill('#hMonths', '2'); await page.selectOption('#hSchedule', 'now'); await page.uncheck('#hWatched');
await page.click('#hStart');
await waitUntil(page, () => document.querySelectorAll('#h-table tbody tr').length === 2, { timeout: 10000 });
/* Lượt này trên máy rảnh mất chừng 205 giây (bốn biên bản chờ hết hạn), nên hạn 240 giây là quá sát: ngày 26/12/2026 máy thử chạy nhiều kịch bản cùng lúc thì bài báo hỏng oan,
   chạy riêng thì bản mới và bản 4.29.0 đều đạt, xong cách nhau chưa tới một giây. */
async function waitScan(ms = 420000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const s = (await send('GET_BID_OPEN_STATE'))?.scan;
    if (s && !['STARTING', 'OPENING', 'RUNNING', 'LISTING', 'SCANNING'].includes(s.status)) return s;
    await page.waitForTimeout(1000);
  }
  return null;
}
await page.click('#hTick');
const first = (await poll('GET_BID_OPEN_STATE', (r) => r.scan?.origin === 'history', { timeout: 30000 }))?.scan;
console.log('Lượt 1:', first?.status, '·', first?.message);
if (first?.origin !== 'history' || !/^Tháng \d{2}\/\d{4}$/.test(first?.historyLabel || '')) loi.push(`lượt do kho chạy không mang nhãn: ${first?.origin} ${first?.historyLabel}`);
// Trang Mở thầu phải hiện nhãn — người dùng mở trang sáng hôm sau không hiểu nhầm là lượt mình bấm.
const bo = await ctx.newPage();
await bo.goto(`chrome-extension://${ID}/bidopen.html`);
let label = '';
for (const until = Date.now() + 15000; Date.now() < until && !/Kho lịch sử/.test(label);) {
  await bo.waitForTimeout(300);
  label = await bo.evaluate(() => `${document.getElementById('progress-text')?.textContent || ''} ${document.getElementById('result-status')?.textContent || ''}`).catch(() => '');
}
if (!/Kho lịch sử/.test(label)) loi.push(`trang Mở thầu không ghi nhãn Kho lịch sử: "${label.slice(0, 160)}"`);
await bo.close();
if (first?.mode !== 'loss') loi.push(`lượt kho phải đọc gói ĐÃ CÓ KẾT QUẢ (mode loss), đang là ${first?.mode}`);
const done1 = await waitScan();
console.log('Lượt 1 xong:', done1?.status, '·', String(done1?.message || '').slice(0, 160));
await page.click('#hTick');
// Chờ nhịp GHI XONG: mục 1 rời "running" (đã có kết quả) và mục 2 rời "pending" (đã được giao, hoặc không giao được).
let st = await poll('HISTORY_STATUS', (r) => r.state?.items?.[0]?.status !== 'running' && r.state?.items?.[1]?.status !== 'pending');
const it0 = st.state.items[0], it1 = st.state.items[1];
console.log('Mục 1:', it0.status, JSON.stringify(it0.outcome));
console.log('Mục 2:', it1.status);
if (it0.status !== 'done' && it0.status !== 'error') loi.push(`mục 1 chưa được ghi kết quả (${it0.status})`);
if (!it0.outcome || typeof it0.outcome.packages !== 'number') loi.push('mục 1 không có số liệu độ phủ');
if (it1.status !== 'running') loi.push(`mục 2 chưa bắt đầu (${it1.status})`);
// Người dùng chen lượt riêng: dừng lượt kho, bấm soi biên bản của mình.
await send('CANCEL_BID_OPEN_SCAN');
await page.waitForTimeout(1500);
const own = await send('BID_OPEN_SCAN', { query: '', taxCode: '', days: 9, fromDate: '', toDate: '', field: 'XL', province: 'Tỉnh Lâm Đồng', investor: '', keyword: '', minPrice: 0, maxPrice: 0, maxPackages: 2, focusTab: false });
if (!own?.ok) loi.push(`không chạy được lượt riêng của người dùng: ${own?.message}`);
await page.click('#hTick');
st = await poll('HISTORY_STATUS', (r) => r.state?.items?.[1]?.status !== 'running', { timeout: 30000 });
console.log('Mục 2 sau khi người dùng chen:', st.state.items[1].status, '·', st.state.items[1].outcome?.note || '');
if (st.state.items[1].status !== 'interrupted') loi.push(`mục 2 phải bị đánh dấu gián đoạn để thử lại (đang là ${st.state.items[1].status})`);
const ownNow = (await send('GET_BID_OPEN_STATE'))?.scan;
if (ownNow?.origin === 'history') loi.push('kho lịch sử đã chạy đè lên lượt của người dùng');
const rows = await page.evaluate(() => [...document.querySelectorAll('#h-table tbody tr')].map((r) => r.innerText.replace(/\s+/g, ' ')));
for (const r of rows) console.log('  ', r);
if (errors.length) loi.push(`lỗi trang: ${errors.join(' | ')}`);
await send('HISTORY_PAUSE', { paused: true });
await ctx.close();
if (loi.length) { console.log(`\nKHÔNG ĐẠT:\n- ${loi.join('\n- ')}`); process.exit(1); }
console.log('\nĐẠT: kho lịch sử nạp từng tháng bằng luồng đọc biên bản thật, ghi độ phủ, nhường lượt của người dùng.');
