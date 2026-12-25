/* ============================================================================
 *  VÀO TRANG KHÔNG ĐƯỢC TREO, CHƯA CHỌN GÌ THÌ KHÔNG ĐƯỢC TỰ CHẠY (4.25.6)
 *
 *  Lời báo của người dùng ngày 23/12/2026: "khi mình bấm vô 1 lựa chọn kế hoạch lựa chọn nhà thầu thì hay bị treo
 *  lắm vì nó tự chạy ngầm khi chưa chọn tỉnh cũng như ban quản lý dự án và các thông tin khác".
 *
 *  Phần 1 — máy đã có kết quả lượt trước cỡ lớn (2.000 kế hoạch, 1.500 gói trúng thầu, 600 biên bản mở thầu…):
 *           mở từng trang, KHÔNG bấm gì, đo quãng màn hình đứng dài nhất và đếm tab e-GP tự mở (phải là 0).
 *           Bản 4.25.5 trên cùng máy: 16.372 ms (Kế hoạch) · 6.915 (Trúng thầu) · 7.737 (Mở thầu) · 2.371 (Địa bàn).
 *  Phần 2 — đi đúng đường người dùng đi ở trang Kế hoạch: chọn tỉnh bằng Enter (chỉ chọn, không tra), bấm Tra cứu,
 *           có danh sách ngay, chỉ tự đọc giá một trang mới nhất, bấm một lượt mới thì phần đọc giá nhường ngay.
 *
 *  Vì sao không điều khiển bằng Playwright như các kịch bản khác: Playwright gắn bộ gỡ lỗi vào MỌI tab vừa mở, tab
 *  đọc giá mở ra liền bị giữ lại, có tab đứng tới hết hạn 30 giây rồi báo "Target crashed" (đo 23/12/2026; cùng lúc
 *  đó Chromium không bị gắn gì đọc xong 20 kế hoạch trong 1,1 giây). Ở đây chỉ nối vào các trang CỦA TIỆN ÍCH qua
 *  cổng gỡ lỗi; tab e-GP chạy y như trên máy người dùng. Chuột và bàn phím là sự kiện thật (Input.dispatch…).
 *
 *  Máy chủ giả lập: MOCK_CHAOS=autoload,plandetail,plans=90 node tools/test/mock-egp.mjs
 *  MOCK_PORT=9443 xvfb-run -a node tools/test/khong-treo.mjs <thư-mục-tiện-ích>
 * ========================================================================== */
import { chromium } from 'playwright';          // chỉ để biết đường dẫn của Chromium
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { oldPlans, oldAwards, oldDiscover, oldState, OLD_PAGES } from './ket-qua-cu.mjs';

const EXT = path.resolve(process.argv[2]), PORT = process.env.MOCK_PORT || 9443;
const LONGEST = Number(process.env.GSCB_LONGEST_MS || 1500);      // quãng đứng dài nhất cho phép (máy CI chậm hơn máy thật vài lần)
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
async function until(check, ms, what) {
  const end = Date.now() + ms;
  for (;;) { const value = await check().catch(() => null); if (value) return value; if (Date.now() > end) throw new Error(`Hết hạn chờ: ${what}`); await sleep(80); }
}

/* ------------------------------------------------ Chromium qua cổng gỡ lỗi */
const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-khong-treo-'));
const browser = spawn(chromium.executablePath(), [`--user-data-dir=${UD}`, '--remote-debugging-port=0', `--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run',
  '--no-default-browser-check', '--window-size=1366,860', '--proxy-server=direct://', '--proxy-bypass-list=*', '--ignore-certificate-errors',
  `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}`, 'about:blank'], { stdio: 'ignore' });
const dbg = await until(async () => Number(fs.readFileSync(path.join(UD, 'DevToolsActivePort'), 'utf8').split('\n')[0]), 30000, 'Chromium khởi động');
/** Gọi thẳng cổng gỡ lỗi trên máy này (không qua proxy của môi trường). */
const ask = (method, where) => new Promise((resolve, reject) => {
  const req = http.request({ host: '127.0.0.1', port: dbg, path: where, method, agent: false }, (res) => { let text = ''; res.setEncoding('utf8'); res.on('data', (c) => { text += c; }); res.on('end', () => { try { resolve(JSON.parse(text)); } catch { resolve(text); } }); });
  req.on('error', reject); req.end();
});
const targets = async () => (await ask('GET', '/json/list')).filter((t) => t.type === 'page');
const egpTabs = async () => (await targets()).filter((t) => /muasamcong/.test(t.url)).length;
async function closeEgp() { for (const t of await targets()) if (/muasamcong/.test(t.url)) await ask('GET', `/json/close/${t.id}`); await until(async () => !(await egpTabs()), 5000, 'đóng các tab e-GP'); }

const errors = [];
/** Nối vào một tab của tiện ích. `run` chạy một hàm trong trang (hàm và tham số được gửi dưới dạng chữ, như page.evaluate). */
async function attach(target, name) {
  const ws = new WebSocket(target.webSocketDebuggerUrl), waiting = new Map(); let n = 0;
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error(`không nối được ${name}`)); });
  ws.onmessage = ({ data }) => {
    const m = JSON.parse(data);
    if (m.id) { const w = waiting.get(m.id); waiting.delete(m.id); if (m.error) w?.reject(new Error(m.error.message)); else w?.resolve(m.result); return; }
    if (m.method === 'Runtime.exceptionThrown') errors.push(`${tab.name}: ${m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text}`);
    if (m.method === 'Log.entryAdded' && m.params.entry.level === 'error') errors.push(`${tab.name}: ${m.params.entry.text} ${m.params.entry.url || ''}`);
  };
  const cdp = (method, params = {}) => new Promise((resolve, reject) => { const id = ++n; waiting.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params })); });
  const tab = { name, cdp,
    async run(fn, ...args) {
      const r = await cdp('Runtime.evaluate', { expression: `(${fn})(...${JSON.stringify(args)})`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    /** Nhấp chuột thật vào giữa phần tử; `hold`: giữ nút bao lâu (người thật khoảng 80–150 ms). */
    async click(selector, hold = 60) {
      // Lượt tra trên máy tính đưa tab e-GP lên trước (focusTab, có từ các bản cũ): quay lại tab này như người dùng rồi mới bấm.
      // Bỏ bước này thì Chromium giữ sự kiện chuột của tab đang khuất tới 5 giây.
      await cdp('Page.bringToFront');
      // Thanh báo của Chromium (đang mở cổng gỡ lỗi) hiện / ẩn theo tab làm cửa sổ đổi chiều cao: chờ nó yên rồi mới lấy toạ độ.
      let height = -1; await until(async () => { const now = await tab.run(() => innerHeight), still = now === height; height = now; await sleep(120); return still; }, 5000, 'cửa sổ hết đổi cỡ');
      const at = await until(() => tab.run((s) => { const el = document.querySelector(s); if (!el || !el.offsetParent || el.disabled) return null; el.scrollIntoView({ block: 'center', behavior: 'instant' }); const r = el.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, selector), 10000, `thấy ${selector}`);
      await cdp('Input.dispatchMouseEvent', { type: 'mouseMoved', ...at });
      await cdp('Input.dispatchMouseEvent', { type: 'mousePressed', button: 'left', clickCount: 1, ...at }); await sleep(hold);
      await cdp('Input.dispatchMouseEvent', { type: 'mouseReleased', button: 'left', clickCount: 1, ...at });
    },
    async type(text) { for (const c of text) { await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: c, text: c }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: c }); await sleep(25); } },
    async enter() { const key = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 }; await cdp('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...key }); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', ...key }); },
    async go(page) { tab.name = page; await cdp('Page.navigate', { url: `chrome-extension://${ID}/${page}` }); await until(() => tab.run((p) => location.pathname.endsWith(p) && document.readyState === 'complete', page), 60000, `mở ${page}`); },
    /** Chờ trang hết bận, trả về quãng luồng giao diện bị chiếm dài nhất từ lúc mở. */
    async settled() { await until(() => tab.run(() => performance.now() > 2500 && performance.now() - window.__cuoi > 1500), 120000, 'trang hết bận'); return tab.run(() => Math.round(window.__dai)); } };
  await cdp('Runtime.enable'); await cdp('Log.enable'); await cdp('Page.enable'); await cdp('Page.bringToFront');
  await cdp('Page.addScriptToEvaluateOnNewDocument', { source: `window.__dai = 0; window.__cuoi = 0; new PerformanceObserver((list) => { for (const e of list.getEntries()) { window.__dai = Math.max(window.__dai, e.duration); window.__cuoi = Math.max(window.__cuoi, e.startTime + e.duration); } }).observe({ type: 'longtask', buffered: true });` });
  return tab;
}

const results = [];
async function step(name, fn) {
  const t0 = Date.now();
  try { const note = await fn(); results.push(true); console.log(`  ĐẠT  ${name}${note ? ` — ${note}` : ''} (${((Date.now() - t0) / 1000).toFixed(1)}s)`); }
  catch (error) { results.push(false); console.log(`  HỎNG ${name}\n       ${String(error?.message || error).slice(0, 700)}`); }
}

let ID = '';
try {
  // Lần cài đầu, tiện ích tự mở trang "Bắt đầu sử dụng": lấy mã tiện ích và dùng luôn tab đó.
  const welcome = await until(async () => (await targets()).find((t) => /^chrome-extension:\/\/[a-p]{32}\/onboarding\.html/.test(t.url)), 30000, 'tiện ích mở trang Bắt đầu sử dụng');
  ID = new URL(welcome.url).host;
  await sleep(1200);
  const tab = await attach(welcome, 'onboarding.html');

  /* ---------------------------------------------------------------- Phần 1 */
  console.log('\n■ Mở trang khi máy đã có kết quả lượt trước cỡ lớn — không bấm gì');
  for (const [key, value] of Object.entries({ planLookup: oldPlans(2000), ...oldAwards(1500), discover: oldDiscover(1500) })) {
    const page = OLD_PAGES[key];
    await step(`${page}: ${(value.plans || value.packages).length} mục cũ`, async () => {
      await tab.go('options.html');
      await tab.run((patch) => chrome.storage.local.set({ onboardingDone: true, ...patch }), oldState(key, value));
      await closeEgp();
      await tab.go(page);
      const longest = await tab.settled(), opened = await egpTabs();
      const look = () => tab.run(() => ({ nodes: document.querySelectorAll('*').length, pager: [...document.querySelectorAll('.list-pages')].map((el) => el.textContent.trim()).filter(Boolean)[0] || '', cards: document.querySelectorAll('.pk-card').length, said: document.getElementById('notes')?.innerText || '', more: document.querySelector('.pk-group button')?.textContent.trim() || '' }));
      let seen = await look();
      assert.equal(opened, 0, `${opened} tab e-GP tự mở khi chưa chọn gì`);
      assert.ok(longest <= LONGEST, `màn hình đứng ${longest} ms (cho phép ${LONGEST})`);
      if (key === 'discover') {
        // Danh sách gói (4.28.0) mở ra ở hai nhóm, mỗi nhóm vài thẻ; bấm "Xem cả" thì ra đủ, có chia trang và cũng không được đứng lâu.
        assert.match(seen.said, /Kết quả này tìm bằng bản trước, chưa hỏi các gói đã có kết quả\.\s+Tìm lại cho đủ/, 'kết quả của bản cũ phải nói rõ là chưa đủ'); assert.match(seen.more, /^Xem cả [\d.]+ gói$/); assert.ok(seen.cards <= 33, `dựng ${seen.cards} thẻ`); await tab.run(() => { window.__dai = 0; document.querySelector('.pk-group button').click(); }); await sleep(900);
        seen = await look(); const after = await tab.run(() => Math.round(window.__dai)); assert.ok(after <= LONGEST, `bấm Xem cả thì màn hình đứng ${after} ms`);
      }
      assert.match(seen.pager, /^← TrướcTrang 1\/\d/, 'danh sách dài phải chia trang');
      assert.ok(seen.nodes < 6000, `${seen.nodes} phần tử trên trang`);
      return `đứng dài nhất ${longest} ms · ${seen.nodes} phần tử · 0 tab e-GP`;
    });
    await tab.run((patch) => chrome.storage.local.set(patch), oldState(key, null));
  }

  /* ---------------------------------------------------------------- Phần 2 */
  console.log('\n■ Trang Kế hoạch: đi đúng đường người dùng đi');
  await tab.go('plans.html');
  const job = () => tab.run(async () => {
    const l = (await chrome.storage.local.get({ planLookup: null })).planLookup;
    return l && { id: l.id, status: l.status, list: Boolean(l.listFinished), detail: l.detailStatus || '', read: l.detailRead || 0, unread: l.detailUnread || 0, kept: (l.plans || []).length + (l.insufficientPlans || []).length, message: l.message, at: Date.parse(l.startedAt) };
  });
  const text = (id) => tab.run((name) => document.getElementById(name).textContent.replace(/\s+/g, ' ').trim(), id);
  const shown = (id) => tab.run((name) => Boolean(document.getElementById(name).offsetParent), id);

  await step('Vừa mở trang và chạm vào ô tỉnh: chưa có tab e-GP nào', async () => {
    await sleep(2000); assert.equal(await egpTabs(), 0);
    await tab.click('#province'); await sleep(900); assert.equal(await egpTabs(), 0); assert.equal(await job(), null);
  });
  await step('Gõ "lam dong" rồi Enter: chỉ CHỌN tỉnh, không khởi động lượt tra nào', async () => {
    await tab.type('lam dong'); await sleep(350); await tab.enter(); await sleep(1600);
    const chosen = await tab.run(() => document.getElementById('province').value);
    assert.match(chosen, /Lâm Đồng/); assert.equal(await job(), null, 'Enter để chọn gợi ý không được là lệnh tra cứu');
    return `ô tỉnh: ${chosen}`;
  });
  let first = null;
  await step('Bấm "Tra cứu" ngay khi con trỏ còn ở ô tỉnh (giữ chuột 120 ms như người thật): cú bấm không bị mất, có danh sách', async () => {
    await tab.click('#province'); await tab.click('#go', 120);
    await until(job, 5000, 'lượt tra bắt đầu');
    first = await until(async () => { const l = await job(); return l?.list ? l : null; }, 60000, 'lấy xong danh sách');
    assert.ok(first.kept > 20, JSON.stringify(first));
    await until(() => tab.run(() => document.querySelectorAll('#list .plan').length === 20), 5000, 'màn hình dựng một trang 20 kế hoạch');
    // Trang hỏi nền mỗi giây một lần: trong một nhịp đó nút Tra cứu phải mở khoá, dù phần đọc giá còn đang chạy.
    await until(() => tab.run(() => !document.getElementById('go').disabled), 2500, 'có danh sách rồi thì nút Tra cứu dùng được ngay');
    return `${first.kept} kế hoạch, màn hình dựng 20`;
  });
  await step('Tự đọc giá đúng một trang (20 kế hoạch mới nhất) rồi dừng; phần còn lại nói rõ là chưa đọc', async () => {
    const t0 = Date.now(), done = await until(async () => { const l = await job(); return l?.detail === 'DONE' && await shown('read-all') ? l : null; }, 60000, 'đọc xong trang đầu');
    const seconds = ((Date.now() - t0) / 1000).toFixed(1);
    assert.equal(done.read, 20, JSON.stringify(done)); assert.equal(done.unread, first.kept - 20);
    await sleep(2500); assert.equal((await job()).read, 20, 'không tự đọc tiếp'); assert.equal(await egpTabs(), 1, 'các tab chi tiết đã đóng, chỉ còn tab tra cứu');
    const note = await text('detail-text'); assert.match(note, new RegExp(`${done.unread}`)); return `${seconds} giây · "${note}"`;
  });
  await step('"Đọc hết" đang chạy mà bấm một lượt tra mới: phần đọc giá nhường ngay, lượt mới chạy luôn', async () => {
    await tab.click('#read-all'); await until(async () => /READING|PENDING/.test((await job()).detail), 5000, 'bắt đầu đọc tiếp');
    await tab.click('#go'); const t0 = Date.now(), during = await job();
    const next = during.id !== first.id ? during : await until(async () => { const l = await job(); return l && l.id !== first.id ? l : null; }, 5000, 'lượt mới bắt đầu'), wait = Date.now() - t0;
    const list = await until(async () => { const l = await job(); return l?.id === next.id && l.list ? l : null; }, 60000, 'lượt mới có danh sách');
    assert.ok(wait < 2000, `lượt mới phải chờ ${wait} ms`);
    return `lượt mới chạy sau ${wait} ms kể từ cú bấm · ${list.kept} kế hoạch`;
  });
  await step('Mở lại trang: hiện kết quả lượt trước, ghi rõ không có gì đang chạy, không mở thêm tab e-GP', async () => {
    await until(async () => (await job()).status !== 'RUNNING', 30000, 'lượt vừa rồi xong');
    await closeEgp(); await tab.go('home.html'); await tab.go('plans.html');
    const longest = await tab.settled(), note = await text('last-run');
    assert.equal(await shown('last-run'), true); assert.match(note, /^Kết quả lượt tra trước · .*Không có gì đang chạy/); assert.equal(await egpTabs(), 0); assert.ok(longest <= LONGEST, `${longest} ms`);
    return `"${note}"`;
  });
  await step('Suốt các bước trên không có lỗi script nào', async () => { assert.deepEqual(errors, []); });
} catch (error) {
  results.push(false); console.log(`  HỎNG kịch bản dừng giữa chừng: ${String(error?.stack || error).slice(0, 900)}`);
} finally {
  const gone = new Promise((resolve) => browser.once('exit', resolve)); browser.kill(); await Promise.race([gone, sleep(5000)]);
  // Tiến trình con của Chromium còn ghi vào hồ sơ tạm một lúc sau khi tiến trình chính đã tắt (ENOTEMPTY). maxRetries của rmSync không chữa được: nó chỉ
  // thử lại việc xoá thư mục, không xoá tệp vừa sinh thêm. Dọn lại từ đầu, và dọn không hết thì cũng không được làm đỏ bài đo.
  for (let i = 0; i < 12; i++) { try { fs.rmSync(UD, { recursive: true, force: true }); break; } catch { await sleep(250); } }
}
const failed = results.filter((ok) => !ok).length;
console.log(`\nVào trang không treo, chưa chọn gì thì không tự chạy: ĐẠT ${results.length - failed}/${results.length}`);
process.exit(failed ? 1 : 0);
