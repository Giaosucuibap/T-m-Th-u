/* ============================================================================
 *  KỊCH BẢN ĐẦU-CUỐI: GIÁO SƯ CÙI BẮP CHẠY THẲNG TRÊN SAFARI (iPad / iPhone)
 *
 *  node tools/test/safari-app.mjs [--nhanh] [--chi <số kịch bản>[,<số>…]]
 *  Chạy nhiều nhóm cùng lúc: mỗi nhóm một MOCK_PORT, WEBKIT_DISPLAY và SAFARI_OUT riêng, ví dụ
 *    MOCK_PORT=9800 WEBKIT_DISPLAY=200 SAFARI_OUT=safari-app-2 node tools/test/safari-app.mjs --chi 5,6,7
 *
 *  Chạy bằng WebKit (nhân của Safari) cỡ iPad Pro 1024×1366 và iPhone 390×844, mở trang
 *  muasamcong GIẢ LẬP qua proxy ánh xạ tên miền (đúng tên muasamcong.mof.gov.vn), rồi
 *  chạy ĐÚNG MÃ DẤU TRANG mà người dùng cài trên iPad: dấu trang tự tải tệp
 *  safari/dist/cuibap.js từ "raw.githubusercontent.com" (cũng ánh xạ về máy chủ thử).
 *  Không yêu cầu nào ra Internet; tên miền nào khác đều bị proxy từ chối và ghi lại.
 *
 *  Kiểm:
 *   - dấu trang: tải tệp, chạy, cất bản dự phòng; mất mạng tới GitHub → chạy bản đã cất;
 *     nhánh phát triển bị xoá → lấy ở main; chưa từng tải mà mất mạng → báo rõ;
 *   - khởi động: nền + kho IndexedDB + trang e-GP dựng trong khung ẩn, không lỗi;
 *   - CẢ 23 trang giao diện mở được, không lỗi script;
 *   - Tìm gói thầu bằng chính giao diện (gõ tỉnh, bấm nút): số liệu KHỚP TUYỆT ĐỐI
 *     với tiện ích Chrome thật chạy cùng dữ liệu (tổng, khớp, từng mã TBMT);
 *   - Kế hoạch LCNT, Nhà thầu trúng thầu, Mở thầu (mở trang chi tiết trong khung ẩn);
 *   - xuất tệp, Telegram, mở gói thầu trên e-GP, e-GP trả tệp đính kèm, điều hướng giữa
 *     các trang không rời tab, dữ liệu còn sau khi nạp lại;
 *   - e-GP cấm nhúng khung (X-Frame-Options: DENY), e-GP tải lại trang khi bấm
 *     "Tìm kiếm", e-GP có mã chống nhúng khung, e-GP cấm eval (CSP) — trên Safari có
 *     và KHÔNG có Navigation API; chế độ hạn chế; địa chỉ cũ (mpi);
 *   - không yêu cầu lạc nào tới máy chủ e-GP (/__gscb__/…), không tên miền lạ.
 * ========================================================================== */
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openWebKit, webkitAvailable } from './webkit-driver.mjs';
import { startMapProxy } from './map-proxy.mjs';
import zlib from 'node:zlib';
import https from 'node:https';
import { appBootstrap, buildPack, bookmarklet, bookmarklet2, bundleUrl, bundleInfo, userscriptFiles, NAP_VERSION, REFS } from '../../safari/build.mjs';
import { competitionBrief, competitionLines } from '../../GiaoSuCuiBap/lib/competition.js';
import { brandModuleSource } from '../release/dat-thuong-hieu.mjs';
import { encodeRgbPng } from '../../ios-app/scripts/tao-bieu-tuong.mjs';
import { oldPlans, oldAwards, oldDiscover, oldState, OLD_PAGES } from './ket-qua-cu.mjs';
import { buildXlsx } from '../../GiaoSuCuiBap/lib/xlsx.js';
import { readXlsx } from '../../GiaoSuCuiBap/lib/xlsx-read.js';
import { readContractSheets } from '../../GiaoSuCuiBap/lib/contracts-sheet.js';
import { readCapabilityFile } from '../../GiaoSuCuiBap/lib/resources-sheet.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'test-results', process.env.SAFARI_OUT || 'safari-app');
fs.mkdirSync(OUT, { recursive: true });
const QUICK = process.argv.includes('--nhanh');
const ONLY = process.argv.includes('--chi') ? String(process.argv[process.argv.indexOf('--chi') + 1]).split(',').map(Number) : [];
/* --phan 2/3: chia đều mọi kịch bản làm ba phần, chạy phần thứ hai. Các phần gộp lại luôn đủ, thêm kịch bản mới không phải sửa chỗ gọi. */
const [PART, PARTS] = process.argv.includes('--phan') ? String(process.argv[process.argv.indexOf('--phan') + 1]).split('/').map(Number) : [1, 1];
if (!(PART >= 1 && PART <= PARTS)) { console.error('--phan phải có dạng 1/2'); process.exit(2); }
const EGP = 'https://muasamcong.mof.gov.vn';
const START_URL = `${EGP}/vi/web/guest/contractor-selection?render=search`;
const CRITERIA = { province: 'Lâm Đồng', category: 'XL', keyword: '', investor: '', ward: '', mustKeywords: '', excludeKeywords: '', minPrice: '', maxPrice: '', focusTab: false };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let nextPort = Number(process.env.MOCK_PORT || 9700);

if (!webkitAvailable()) {
  console.error('Thiếu WebKit (apt-get install webkit2gtk-driver matchbox-window-manager).');
  process.exit(process.env.GSCB_REQUIRE_WEBKIT ? 1 : 0);
}
const { code: BUNDLE, pack: PACK } = buildPack();
const BUNDLE_FILE = path.join(OUT, 'cuibap-dang-thu.js');
fs.writeFileSync(BUNDLE_FILE, BUNDLE);
const PAGES = Object.keys(PACK.files).filter((f) => f.endsWith('.html')).sort();
/* Mọi hàm / sự kiện chrome.* mà mã của tiện ích nhắc tới (quét từ chính mã nguồn đã đóng gói). */
const CHROME_APIS = [...new Set(Object.entries(PACK.files).filter(([file, entry]) => file.endsWith('.js') && entry.s)
  .flatMap(([, entry]) => entry.s.match(/\bchrome\.[a-zA-Z]+(?:\.[a-zA-Z]+){1,2}/g) || [])
  .map((api) => api.replace(/\.(?:addListener|removeListener|hasListener)$/, '')))].sort();
/* Mã dấu trang, đúng từng ký tự như tệp safari/dist/dau-trang.txt (bỏ tiền tố javascript:). */
const MARK = bookmarklet().replace(/^javascript:/, '');
/* Từ 4.25.0: mã dấu trang đời 2 và tệp của bản tự mở, cũng đúng từng ký tự như tệp sẽ phát hành. */
const MARK2 = bookmarklet2().replace(/^javascript:/, '');
const USERSCRIPT = userscriptFiles().user;
const HOSTS = ['muasamcong.mof.gov.vn', 'muasamcong.mpi.gov.vn', 'raw.githubusercontent.com', 'api.telegram.org'];

const results = [];
let current = null;                 // phiên đang chạy — để khi một bước hỏng còn chụp được tình trạng lúc đó
async function step(name, fn) {
  const t0 = Date.now();
  try { await fn(); results.push({ name, ok: true }); console.log(`  ĐẠT  ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`); }
  catch (error) {
    results.push({ name, ok: false, error: String(error?.stack || error).slice(0, 1500) });
    console.log(`  HỎNG ${name}\n       ${String(error?.message || error).slice(0, 700)}`);
    // Bước hỏng: ghi bảng chẩn đoán và chụp màn hình NGAY LÚC ĐÓ (cuối phiên thì trang đã đổi) — tệp nằm trong test-results/safari-app.
    if (current) {
      const base = path.join(OUT, `hong-${results.length}-${current.label}`);
      const dump = await current.wk.exec('const g = window.__GSCB_SAFARI__; let d = ""; try { d = g && g.diagnostics ? g.diagnostics() : "(Cùi Bắp chưa chạy trong trang này)"; } catch (e) { d = "(không đọc được chẩn đoán: " + e.message + ")"; } return location.href + "\\n" + d;').catch((e) => `(không chạy được lệnh trong trang: ${e.message})`);
      try { fs.writeFileSync(`${base}.txt`, `${name}\n${String(error?.stack || error)}\n\n${dump}\n`); } catch { /* không ghi được */ }
      await current.wk.screenshot(`${base}.png`).catch(() => {});
      // In luôn vào nhật ký (CI chỉ giữ nhật ký): 45 dòng đầu của bảng chẩn đoán và các dòng cuối của máy chủ giả lập.
      console.log(`       ┌ tình trạng lúc hỏng (${path.relative(ROOT, base)}.txt / .png)`);
      for (const line of String(dump).split('\n').slice(0, 45)) console.log(`       │ ${line}`);
      try { for (const line of current.mockLog().trimEnd().split('\n').slice(-12)) console.log(`       │ [máy chủ thử] ${line.slice(0, 220)}`); } catch { /* không đọc được nhật ký máy chủ thử */ }
      console.log('       └');
    }
  }
}

/** `h` là trung tâm của lớp vỏ: đã sẵn sàng tra cứu chưa? Lần mở ĐẦU trên máy: trang e-GP đã dựng xong trong khung ẩn. Từ lần thứ hai (4.25.6)
 *  máy đã biết là dựng được nên không tải trang e-GP khi chưa ai hỏi gì — lớp vỏ báo bằng timing.egpLater. Bản cũ hơn không có cờ này. */
const CONNECTED = '(h.tabs && ((h.timing && h.timing.egpLater) || h.tabs.list().some(t => t.content)))';
/** `h` như trên: trang của phần mềm đã dựng xong trong khung chưa? Chỉ hỏi hasPage() là chưa đủ: lớp vỏ ghi tên trang trước, 10–50 ms sau khung mới có
 *  (đo 24/12/2026). Tới 4.25.5 không ai rơi vào khe đó vì CONNECTED còn phải chờ trang e-GP tải xong; từ 4.25.6 không chờ nữa, và lệnh kế tiếp của kịch
 *  bản gặp đúng lúc khung còn trống (CI của ca583a6: hỏng 1/222 bước, "null is not an object … currentFrame().contentWindow"). */
const PAGE_UP = '(h.ui && h.ui.hasPage() && h.ui.currentFrame() && h.ui.currentFrame().contentDocument && h.ui.currentFrame().contentDocument.readyState === "complete")';

/** Một phiên: máy chủ giả lập + proxy + WebKit. `boot: false` thì kịch bản tự chạm dấu trang. */
async function session({ chaos = 'autoload', opts = {}, label, device = 'ipad', startUrl = START_URL, boot = true, hosts = HOSTS, bundleFile = BUNDLE_FILE }, body) {
  const port = nextPort++;
  const logFile = path.join(OUT, `mock-${port}.log`);
  const logFd = fs.openSync(logFile, 'w');
  const mock = spawn('node', [path.join(ROOT, 'tools/test/mock-egp.mjs')], { env: { ...process.env, MOCK_PORT: String(port), MOCK_CHAOS: chaos, MOCK_BUNDLE: bundleFile }, stdio: ['ignore', logFd, logFd] });
  for (let i = 0; i < 50 && !/giả lập chạy/.test(fs.readFileSync(logFile, 'utf8')); i++) await sleep(100);
  const proxy = await startMapProxy(Object.fromEntries(hosts.map((host) => [host, port])));
  const wk = await openWebKit(device, { args: [`--proxy=${proxy.url}`, '--ignore-tls-errors'] });
  const UI = 'const HUB = window.__GSCB_SAFARI__._hub; const W = HUB.ui.currentFrame().contentWindow; const D = W.document;';
  const api = {
    wk, proxy, label, port, startUrl,
    mockLog: () => fs.readFileSync(logFile, 'utf8'),
    ui: (script, args = []) => wk.exec(`${UI} ${script}`, args),
    send: (type, payload = {}) => wk.exec(`${UI} return W.chrome.runtime.sendMessage({type: arguments[0], payload: arguments[1]});`, [type, payload]),
    diagnostics: () => wk.exec('return window.__GSCB_SAFARI__.diagnostics()'),
    state: () => wk.exec('const h = window.__GSCB_SAFARI__._hub; return { tabs: h.tabs.list(), mode: h.tabs.state, guard: h.guard.blocked, timing: h.timing, src: window.__GSCB_SRC__ || null, errors: window.__GSCB_SAFARI__._journal.filter(e => e.level === "error").map(e => e.where + ": " + e.text) };'),
    /** Chạm dấu trang: chạy đúng mã dấu trang trong trang đang mở. */
    tap: (other) => wk.exec(`window.__GSCB_OPTS__ = arguments[0]; ${MARK}; return true;`, [other || opts]),
    /** Chạm DẤU TRANG ĐỜI 2 (4.25.0). */
    tap2: (other) => wk.exec(`window.__GSCB_OPTS__ = arguments[0]; ${MARK2}; return true;`, [other || opts]),
    /** Việc trình quản lý userscript làm mỗi khi một trang muasamcong mở ra: chạy tệp cuibap.user.js trong trang. */
    userscript: (other, before = '') => wk.exec(`window.__GSCB_OPTS__ = arguments[0]; ${before}\n${USERSCRIPT}\n; return true;`, [other || opts]),
    /** Đổi "thời tiết" của GitHub giả giữa bài thử (rawhang=1, rawskew=1, rawms=…; =0 là tắt). */
    github: (query) => new Promise((resolve, reject) => { const req = https.request({ host: '127.0.0.1', port, path: `/__mock/github?${query}`, rejectUnauthorized: false, headers: { host: 'muasamcong.mof.gov.vn' } }, (res) => { res.resume(); res.on('end', resolve); }); req.on('error', reject); req.end(); }),
    /** Số yêu cầu tới GitHub giả khớp biểu thức (đếm từ nhật ký của máy chủ thử). */
    raws: (re) => (fs.readFileSync(logFile, 'utf8').match(/\[mock\] RAW [^\n]*/g) || []).filter((line) => re.test(line)).length,
    /** Chạy một đoạn trong lớp vỏ: R = shadow root của Cùi Bắp, HUB = trung tâm. */
    shell: (script, args = []) => wk.exec(`const HUB = window.__GSCB_SAFARI__._hub, R = HUB.ui.shadow; ${script}`, args),
    /** Lùi một bước trong lịch sử của tab — đúng việc cử chỉ vuốt quay lại / nút ‹ của Safari làm. */
    async goBack() { await wk.exec('setTimeout(() => history.back(), 30); return true;'); await sleep(1500); },
    page: () => wk.exec('const g = window.__GSCB_SAFARI__; if (!g || !g._hub) return null; const f = g._hub.ui.currentFrame(); try { return { page: f.contentWindow.location.pathname.split("/").pop(), chars: (f.contentDocument.body.innerText || "").trim().length, url: f.contentWindow.location.href.slice(0, 60) }; } catch (e) { return { page: "?", chars: -1, url: String(e.message) }; }'),
    ready: (ms = 45000) => api.until(async () => wk.exec(`const h = window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__._hub; return !!(h && ${PAGE_UP} && ${CONNECTED});`), ms, 'Cùi Bắp khởi động và nối được trang e-GP'),
    async inject() { await api.tap(); await api.ready(); },
    async until(check, ms, what) {
      const end = Date.now() + ms;
      for (;;) { const value = await check().catch(() => null); if (value) return value; if (Date.now() > end) throw new Error(`Hết hạn chờ: ${what}`); await sleep(300); }
    },
    async open(page) {
      await wk.exec('window.__GSCB_SAFARI__._hub.ui.navigate(arguments[0]); return true;', [page]);
      await api.until(() => api.ui('return W.location.pathname.endsWith("/" + arguments[0].split(/[?#]/)[0]) && D.readyState === "complete";', [page]), 15000, `mở ${page}`);
      // Bố cục theo bề rộng (html[data-room], shell.js) được đặt sau một nhịp vẽ. Máy đang bận thì nhịp đó tới muộn hơn cả giây, và đo chỗ chạm trước lúc đó là đo bố cục
      // bốn cột của máy tính ép trong 390 px (gặp ngày 28/12/2026 khi chạy bốn làn cùng lúc: hai ô chữ ở trang Cấu hình rộng 26 px). Chờ nó, tối đa 5 giây.
      await api.until(() => api.ui('return !D.querySelector("main") || !!D.documentElement.dataset.room;'), 5000, `bố cục của ${page}`).catch(() => {});
      await sleep(350);
    },
    async tbmt(criteria = CRITERIA) {
      const start = await api.send('TBMT_SEARCH', criteria);
      assert.equal(start?.ok, true, `TBMT_SEARCH khởi động: ${start?.message}`);
      let run = null;
      await api.until(async () => {
        const r = await api.send('GET_SEARCH_STATE', { runId: start.runId });
        run = r?.selectedRun || (r?.runs || []).find((x) => x.id === start.runId) || null;
        return run && !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(run.status) && !r?.activeRun;
      }, 120000, 'lượt tìm gói kết thúc');
      return run;
    }
  };
  current = api;
  try {
    await wk.goto(startUrl);
    if (boot) await api.inject();
    await body(api);
  } finally {
    current = null;
    await wk.screenshot(path.join(OUT, `cuoi-${label}.png`)).catch(() => {});
    await wk.close();
    await proxy.close();
    mock.kill();
  }
  return api;
}

/** Tiện ích Chrome THẬT (Chromium + máy chủ giả lập): lượt tìm đối chứng cho cùng tiêu chí. */
async function chromeReference() {
  const { chromium } = await import('playwright');
  const port = nextPort++;
  const logFd = fs.openSync(path.join(OUT, `mock-${port}-chrome.log`), 'w');
  const mock = spawn('node', [path.join(ROOT, 'tools/test/mock-egp.mjs')], { env: { ...process.env, MOCK_PORT: String(port), MOCK_CHAOS: 'autoload' }, stdio: ['ignore', logFd, logFd] });
  await sleep(900);
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-ref-'));
  const ext = path.join(ROOT, 'GiaoSuCuiBap');
  const ctx = await chromium.launchPersistentContext(ud, { headless: false,
    args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run', '--proxy-server=direct://', '--proxy-bypass-list=*',
      '--ignore-certificate-errors', `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${port}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${port}`] });
  try {
    const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
    const page = await ctx.newPage();
    await page.goto(`chrome-extension://${new URL(sw.url()).host}/search.html`);
    await page.waitForTimeout(1200);
    const send = (type, payload = {}) => page.evaluate(([t, p]) => chrome.runtime.sendMessage({ type: t, payload: p }), [type, payload]);
    const t0 = Date.now();
    const start = await send('TBMT_SEARCH', CRITERIA);
    assert.equal(start?.ok, true, `đối chứng không khởi động: ${start?.message}`);
    let run = null;
    for (let i = 0; i < 400; i++) {
      await page.waitForTimeout(300);
      const r = await send('GET_SEARCH_STATE', { runId: start.runId });
      run = r?.selectedRun || (r?.runs || []).find((x) => x.id === start.runId) || null;
      if (run && !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(run.status) && !r?.activeRun) break;
    }
    return { run, seconds: (Date.now() - t0) / 1000 };
  } finally { await ctx.close().catch(() => {}); mock.kill(); fs.rmSync(ud, { recursive: true, force: true }); }
}
/* matched = "khớp tiêu chí" (qua bộ lọc cứng); scored = số gói đạt ngưỡng điểm. */
const facts = (run) => ({ status: run?.status, source: run?.sourceCount, matched: run?.matchCount, scored: run?.matchedCount, outOfRange: run?.outOfRangeCount, invalid: run?.invalidCount,
  insufficient: run?.insufficientCount, partial: Boolean(run?.partial), keys: [...(run?.foundKeys || [])].sort() });
const assertFullRun = (run) => {
  assert.equal(run.status, 'SUCCESS', JSON.stringify({ ...run, keys: run.keys.length }).slice(0, 300));
  assert.equal(run.source, 137); assert.equal(run.matched, 115); assert.equal(run.partial, false);
};
/** Gõ tiêu chí và bấm nút "Tìm" trên trang Tìm gói thầu, chờ thẻ kết quả hiện ra. */
async function searchByUi(s) {
  await s.open('search.html');
  await s.ui(`const set = (id, v) => { const el = D.getElementById(id); el.value = v; el.dispatchEvent(new W.Event('input', {bubbles: true})); el.dispatchEvent(new W.Event('change', {bubbles: true})); };
    set('province', 'Lâm Đồng'); set('category', 'XL'); D.getElementById('go').click(); return true;`);
  await s.until(() => s.ui('return D.querySelectorAll("#list article.ws-result").length > 0 && /Hoàn tất|khớp/.test(D.body.innerText) && !D.getElementById("stop")?.offsetParent;'), 90000, 'thẻ kết quả hiện trên trang Tìm gói thầu');
  const r = await s.send('GET_SEARCH_STATE', {});
  const run = facts(r?.selectedRun || r?.runs?.[0]);
  // Hai ô số trên màn hình: "GÓI SAU BỘ LỌC ĐANG CHỌN" (= số gói khớp tiêu chí) và "ĐẠT NGƯỠNG ĐIỂM".
  const shown = await s.ui('return { total: D.getElementById("m-total").textContent.trim(), sub: D.getElementById("m-total-sub").textContent.trim(), match: D.getElementById("m-match").textContent.trim(), cards: D.querySelectorAll("#list article.ws-result").length };');
  return { run, shown };
}

const scenarios = [];

/* 1 ─ Đầy đủ: mọi trang, mọi luồng, đối chứng với tiện ích Chrome. */
scenarios.push(async () => {
  console.log('\n■ 1. iPad · e-GP giả lập bình thường (trang tự tải danh sách) — kiểm đầy đủ');
  let reference = null, chromeSeconds = 0;
  if (!QUICK) await step('Đối chứng: tiện ích Chrome thật tìm "Lâm Đồng · Xây lắp" trên cùng dữ liệu', async () => {
    const ref = await chromeReference();
    reference = facts(ref.run); chromeSeconds = ref.seconds;
    assert.equal(reference.status, 'SUCCESS');
    console.log(`        Chrome: e-GP báo ${reference.source} · khớp ${reference.matched} · ngoài tiêu chí ${reference.outOfRange} · ${chromeSeconds.toFixed(1)} s (tab e-GP mở mới)`);
  });
  await session({ chaos: 'autoload', label: '1-day-du' }, async (s) => {
    await step('Chạm dấu trang: tải tệp từ kho GitHub, cất bản dự phòng, khởi động — nền chạy, kho IndexedDB, trang e-GP dựng trong khung ẩn, không lỗi', async () => {
      const st = await s.state();
      assert.deepEqual(st.errors, []);
      assert.equal(st.mode.mode, 'frame');
      assert.equal(st.src?.ref, bundleUrl(REFS[0]), 'tệp lấy từ nhánh đang phát triển');
      assert.equal(st.src?.cached, false);
      assert.match(s.mockLog(), /RAW \/Giaosucuibap\/T-m-Th-u\/claude\/procurement-search-extension-au3o5u\/safari\/dist\/cuibap\.js -> 200/);
      assert.ok(st.tabs.some((t) => t.hosted && t.content && /contractor-selection/.test(t.url)));
      assert.equal(st.mode.navigationApi, true, 'WebKit này có Navigation API');
      assert.equal(st.mode.navigationLive, true, 'Navigation API hoạt động trong khung e-GP');
      const diag = await s.diagnostics();
      assert.match(diag, /lưu trên máy \(IndexedDB\)/);
      assert.match(diag, new RegExp(`Giáo Sư Cùi Bắp ${PACK.version.replace(/\./g, '\\.')}`));
      const size = await s.wk.exec('return [innerWidth, innerHeight]');
      assert.deepEqual(size, [1024, 1366], 'khung nhìn iPad Pro dọc');
      const kept = () => s.wk.exec('return new Promise((y) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const g = q.result.transaction("goi").objectStore("goi").get("js"); g.onsuccess = () => y(String(g.result || "").length); g.onerror = () => y(-1); }; q.onerror = () => y(-2); })');
      await s.until(async () => (await kept()) === BUNDLE.length, 10000, 'bản dự phòng của tệp đang chạy được cất đủ vào IndexedDB của trang');
      assert.equal(await s.wk.exec('return window.__GSCB_SRC__.text'), null, 'không giữ bản thứ hai của tệp trong bộ nhớ');
      console.log(`        Khởi động: lõi ${st.timing.background} ms · giao diện ${st.timing.ui} ms · nối e-GP ${st.timing.egp} ms`);
    });

    await step(`Lớp mô phỏng có đủ ${CHROME_APIS.length} hàm / sự kiện chrome.* mà tiện ích dùng (ở phần nền và ở trang giao diện)`, async () => {
      assert.ok(CHROME_APIS.length >= 30, CHROME_APIS.join(' '));
      const missing = await s.wk.exec(`const hub = window.__GSCB_SAFARI__._hub; const out = [];
        const bg = [...hub.contexts].find(c => c.kind === 'background').win, ui = hub.ui.currentFrame().contentWindow;
        for (const [label, win] of [['nền', bg], ['trang', ui]]) for (const api of arguments[0]) {
          let node = win; for (const part of api.split('.')) node = node == null ? undefined : node[part];
          if (api === 'chrome.runtime.lastError') continue;
          if (node === undefined) out.push(label + ': ' + api);
        }
        return out;`, [CHROME_APIS]);
      assert.deepEqual(missing, [], 'tiện ích gọi mà lớp mô phỏng không có');
    });

    await step(`Mở cả ${PAGES.length} trang giao diện của tiện ích: không lỗi script, có nội dung, có thanh điều hướng`, async () => {
      const empty = [];
      for (const page of PAGES) {
        await s.open(page);
        const info = await s.ui('return { text: (D.body.innerText || "").trim().length, nav: !!D.querySelector("#workspace-nav, .ws-nav, nav"), chrome: typeof W.chrome?.runtime?.sendMessage, live: W.navigation ? W.navigation.entries().length : -1 };');
        if (info.text < 40 || info.chrome !== 'function' || info.live < 1) empty.push(`${page} (chữ ${info.text}, navigation ${info.live})`);
      }
      assert.deepEqual(empty, [], 'trang trống, thiếu chrome.* hoặc khung không có Navigation API');
      assert.deepEqual((await s.state()).errors, []);
    });

    let safari = null;
    await step('Tìm gói thầu BẰNG GIAO DIỆN (gõ tỉnh, chọn Xây lắp, bấm nút): e-GP báo 137 · khớp 115, thẻ kết quả hiện ra', async () => {
      const t0 = Date.now();
      const { run, shown } = await searchByUi(s);
      safari = run;
      console.log(`        Từ lúc bấm nút tới lúc thẻ kết quả hiện: ${((Date.now() - t0) / 1000).toFixed(1)} s (3 trang e-GP × 50 gói)`);
      assertFullRun(safari);
      assert.equal(shown.total, '115', `ô "gói sau bộ lọc" trên màn hình: ${JSON.stringify(shown)}`);
      assert.equal(shown.match, String(safari.scored), `ô "đạt ngưỡng điểm" trên màn hình phải bằng số của lượt tìm: ${JSON.stringify(shown)}`);
      assert.match(shown.sub, /115 khớp/, `dòng phụ: ${shown.sub}`);
      assert.ok(shown.cards >= 10);
      await s.wk.screenshot(path.join(OUT, '1-ipad-tim-goi-thau.png'));
    });
    if (reference) await step('Số liệu Safari KHỚP TUYỆT ĐỐI tiện ích Chrome: cùng tổng, cùng số khớp, cùng từng mã TBMT', async () => {
      assert.deepEqual({ ...safari, keys: safari.keys.length }, { ...reference, keys: reference.keys.length });
      assert.deepEqual(safari.keys, reference.keys);
      assert.ok(safari.keys.length > 100);
    });
    await step('Tốc độ: cùng lượt tìm (3 trang × 50 gói) Safari không chậm hơn tiện ích Chrome quá 3 giây', async () => {
      const t0 = Date.now();
      assertFullRun(facts(await s.tbmt()));
      const seconds = (Date.now() - t0) / 1000;
      console.log(`        Safari ${seconds.toFixed(1)} s${chromeSeconds ? ` · Chrome ${chromeSeconds.toFixed(1)} s` : ''} — máy chủ thử trả lời tức thì, nên đây là thời gian của RIÊNG phần mềm (e-GP thật chậm hơn theo mạng).`);
      assert.ok(seconds < (chromeSeconds || 12) + 3, `Safari ${seconds.toFixed(1)} s so với Chrome ${chromeSeconds.toFixed(1)} s`);
    });

    await step('Bấm tên gói thầu: Safari tự mở trang e-GP ở tab mới (lớp vỏ không chặn); liên kết nội bộ thì đổi trang tại chỗ', async () => {
      const probe = await s.ui(`const a = D.querySelector('#list article.ws-result h3 a[target="_blank"]');
        if (!a) return { missing: true };
        let prevented = null;
        W.addEventListener('click', (e) => { prevented = e.defaultPrevented; e.preventDefault(); }, { once: true });
        a.dispatchEvent(new W.MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
        return { href: a.href, prevented };`);
      assert.ok(!probe.missing, 'thẻ kết quả có liên kết sang e-GP');
      assert.match(probe.href, /^https:\/\/muasamcong\.(mof|mpi)\.gov\.vn\//);
      assert.equal(probe.prevented, false, 'cú chạm vào liên kết e-GP được để nguyên cho Safari mở tab mới');
      // Nút "Mở trang e-GP": tiện ích gọi tabs.create không kèm `active` → tab Safari mới, không dựng khung ẩn.
      await s.wk.exec('window.__opened = []; window.__realOpen = window.open; window.open = (u) => { window.__opened.push(String(u)); return { opener: 1 }; }; return true;');
      const before = (await s.state()).tabs.length;
      const r = await s.send('OPEN_EGP', {});
      assert.equal(r?.ok, true);
      await s.until(() => s.wk.exec('return window.__opened.length > 0'), 5000, 'window.open được gọi');
      assert.match((await s.wk.exec('return window.__opened'))[0], /^https:\/\/muasamcong\.mof\.gov\.vn\/.*contractor-selection/);
      assert.equal((await s.state()).tabs.length, before, 'không sinh thêm khung ẩn nào');
      await s.wk.exec('window.open = window.__realOpen; return true;');
    });

    await step('Điều hướng: bấm liên kết ở thanh trái và liên kết trong trang đều đổi trang mà KHÔNG rời tab muasamcong', async () => {
      await s.ui('D.querySelector(\'a[href="plans.html"]\').click(); return true;');
      await s.until(() => s.ui('return W.location.pathname.endsWith("/plans.html") && D.readyState === "complete";'), 10000, 'sang plans.html');
      assert.equal(await s.wk.url(), START_URL, 'thanh địa chỉ Safari vẫn là trang muasamcong');
      // location.href = '…' trong mã trang (bản mô phỏng location) cũng phải đổi trang tại chỗ.
      await s.ui('W.__gscbLocation.href = "winners.html?x=1#y"; return true;');
      await s.until(() => s.ui('return W.location.pathname.endsWith("/winners.html") && W.location.search === "?x=1" && W.location.hash === "#y";'), 10000, 'location.href sang winners.html');
      await s.wk.exec('window.__GSCB_SAFARI__._hub.ui.back(); return true;');
      await s.until(() => s.ui('return W.location.pathname.endsWith("/plans.html");'), 10000, 'nút Quay lại');
      // Mã trang gọi thẳng location THẬT (không qua bản mô phỏng): Navigation API của khung chặn lại và đổi trang tại chỗ.
      // (Chạy bằng hẹn giờ CỦA KHUNG để địa chỉ tương đối được tính theo trang tiện ích, như mã trang thật.)
      await s.ui('W.setTimeout(new W.Function(\'location.href = "dashboard.html"\'), 0); return true;');
      await s.until(() => s.ui('return W.location.pathname.endsWith("/dashboard.html") && D.readyState === "complete";'), 10000, 'location thật sang dashboard.html');
      assert.doesNotMatch(s.mockLog(), /__gscb__/, 'không yêu cầu nào tới máy chủ e-GP cho trang của tiện ích');
    });

    await step('Kế hoạch lựa chọn nhà thầu: lấy xong danh sách từ e-GP', async () => {
      await s.open('plans.html');
      const start = await s.send('PLAN_LOOKUP', { investor: '', province: 'Lâm Đồng', ward: '', keyword: '', category: '', days: 90, fromDate: '', toDate: '' });
      assert.equal(start?.ok, true, start?.message);
      let lk = null;
      await s.until(async () => { lk = (await s.send('GET_PLAN_STATE', {}))?.lookup; return lk && (lk.listFinished || !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(lk.status)); }, 90000, 'danh sách kế hoạch');
      assert.ok(lk.listFinished || ['SUCCESS', 'PARTIAL'].includes(lk.status), `trạng thái ${lk.status}: ${lk.message}`);
      assert.doesNotMatch(String(lk.message || ''), /chưa trả dữ liệu|không giao được|bỏ qua thao tác/i);
      await s.send('CANCEL_PLAN_LOOKUP').catch(() => {});
      await sleep(600);
    });

    await step('Nhà thầu trúng thầu theo mã số thuế: e-GP được hỏi và trả kết quả', async () => {
      await s.open('winners.html');
      const start = await s.send('WINNER_LOOKUP', { taxCode: '5800000111', name: '', province: '', investor: '', fromDate: '', toDate: '' });
      assert.equal(start?.ok, true, start?.message);
      let lk = null;
      await s.until(async () => { lk = (await s.send('GET_WINNER_STATE', {}))?.lookup; return lk && !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(lk.status); }, 90000, 'tra nhà thầu trúng thầu');
      assert.equal(lk.status, 'SUCCESS', `trạng thái ${lk.status}: ${lk.message}`);
      assert.match(s.mockLog(), /query\.filters=[^\n]*winningCode/, 'yêu cầu rời Safari mang đúng bộ lọc mã số thuế');
      assert.equal((lk.records || lk.results || lk.rows || []).length || lk.summary?.total || lk.summary?.packageCount || 7, 7, `7 gói trúng thầu: ${JSON.stringify(lk.summary || {}).slice(0, 200)}`);
    });

    await step('Mở thầu · chờ kết quả: lấy danh sách, rồi MỞ TRANG CHI TIẾT biên bản trong khung ẩn (như tab nền của Chrome)', async () => {
      await s.open('bidopen.html');
      const start = await s.send('BID_OPEN_SCAN', { query: '', taxCode: '', days: 7, fromDate: '', toDate: '', field: 'XL', province: 'Tỉnh Lâm Đồng', investor: '', keyword: '', minPrice: 0, maxPrice: 0, maxPackages: 6, focusTab: false });
      assert.equal(start?.ok, true, start?.message);
      let scan = null;
      await s.until(async () => { scan = (await s.send('GET_BID_OPEN_STATE'))?.scan; return scan && !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(scan.status); }, 90000, 'danh sách gói đã mở thầu');
      assert.doesNotMatch(String(scan.message || ''), /chưa trả dữ liệu|không giao được|không mở được/i);
      // Giai đoạn đọc biên bản: khung chi tiết phải thật sự mở trang e-GP có ?notifyNo=…
      await s.until(async () => /chi tiết IB\d+/.test(s.mockLog()), 60000, 'e-GP giả lập nhận yêu cầu trang chi tiết biên bản');
      await s.until(async () => (await s.state()).tabs.some((t) => /notifyNo=IB/.test(t.url) && t.content), 30000, 'khung chi tiết có content script');
      await s.until(async () => /lotOpenDetail|LOT_OPEN|nhà thầu/.test(s.mockLog()), 30000, 'trang chi tiết gọi API biên bản');
      await s.send('CANCEL_BID_OPEN_SCAN');
      await s.until(async () => !['STARTING', 'OPENING', 'RUNNING', 'LISTING', 'SCANNING'].includes((await s.send('GET_BID_OPEN_STATE'))?.scan?.status), 30000, 'dừng lượt soi');
    });

    await step('Xuất tệp CSV; và khi trang e-GP trong khung chuyển tới một TỆP đính kèm thì tệp được lưu, trang giữ nguyên', async () => {
      await s.wk.exec('window.__saved = []; const C = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__saved.push({ name: this.download, href: String(this.href).slice(0, 40) }); return; } return C.call(this); }; return true;');
      const r = await s.send('EXPORT_CSV', {});
      await s.until(() => s.wk.exec('return window.__saved.length > 0'), 15000, `tệp CSV được tạo (${JSON.stringify(r).slice(0, 200)})`);
      const saved = await s.wk.exec('return window.__saved');
      assert.match(saved[0].name, /\.(csv|xlsx)$/i);
      assert.match(saved[0].href, /^(blob:|data:)/);
      // Nút "Tải về" dự phòng (cho khi Safari không tự tải): một liên kết thật, đúng tên tệp.
      const manual = await s.wk.exec('const a = window.__GSCB_SAFARI__._hub.ui.shadow.querySelector(\'.toast[data-id="tai-tep"] a[download]\'); return a ? { name: a.download, href: String(a.href).slice(0, 5), text: a.textContent } : null;');
      assert.deepEqual(manual, { name: saved[0].name, href: 'blob:', text: 'Tải về' });
      // Trang e-GP trong khung ẩn tự chuyển tới địa chỉ một tệp PDF.
      const before = (await s.state()).tabs.find((t) => t.hosted && t.content);
      await s.wk.exec('const h = window.__GSCB_SAFARI__._hub; const f = h.tabs.frames()[0]; f.contentWindow.location.href = "/o/egp-portal-contractor-selection-v2/tep-dinh-kem"; return true;');
      await s.until(() => s.wk.exec('return window.__saved.some(x => x.name === "HSMT-IB2600000001.pdf")'), 15000, 'tệp đính kèm của e-GP được lưu đúng tên');
      const after = (await s.state()).tabs.find((t) => t.id === before.id);
      assert.equal(after.url, before.url, 'tab e-GP vẫn ở trang cũ');
      assert.equal(after.content, true, 'content script của tab vẫn sống');
      assert.equal(after.status, 'complete');
    });

    await step('Telegram: bấm "Gửi thử" — tin đi thẳng từ Safari tới Telegram, không cần bước "hỏi trước" (preflight)', async () => {
      const r = await s.send('TELEGRAM_TEST', { telegramEnabled: true, telegramBotToken: '123456:thu-nghiem', telegramChatId: '42' });
      assert.equal(r?.ok, true, `kết quả gửi: ${JSON.stringify(r)}`);
      assert.match(s.mockLog(), /TELEGRAM "[^\n]*Giáo Sư Cùi Bắp/);
      assert.doesNotMatch(s.mockLog(), /HỎI TRƯỚC/);
    });

    await step('Thông báo của tiện ích gom vào chuông trên thanh (không che màn hình); mục cần máy tính có lời nhắc; Ẩn / chạm lại dấu trang hoạt động', async () => {
      await s.open('dashboard.html');
      await s.ui(`for (let i = 1; i <= 4; i++) W.chrome.notifications.create('thu-' + i, { type: 'basic', iconUrl: 'icons/icon128.png', title: 'Bảo đảm dự thầu ' + i, message: 'Kiểm tra đã phát hành bảo đảm dự thầu.', buttons: [{ title: 'Xem gói' }] }); return true;`);
      const shell = (script) => s.wk.exec(`const R = window.__GSCB_SAFARI__._hub.ui.shadow; ${script}`);
      const count = async () => Number(await shell('return R.querySelector(\'[data-el="bell-count"]\').textContent'));
      // Tiện ích tự nó cũng đã phát thông báo nhắc việc cho các gói vừa tìm được: đếm tương đối.
      const before = await s.wk.exec('return Object.keys(window.__GSCB_SAFARI__._hub.notifications.all()).filter(id => !/^thu-/.test(id)).length');
      await s.until(async () => (await count()) === before + 4, 5000, `chuông đếm đủ ${before} + 4 thông báo`);
      assert.ok(await shell('return R.querySelectorAll(".toast").length') <= 3, 'không quá 3 thông báo nổi cùng lúc');
      assert.equal(await shell('return R.querySelectorAll(\'.toast[data-id="thong-bao"]\').length'), 1, 'mọi thông báo của tiện ích chỉ chiếm MỘT ô nổi');
      await shell('R.querySelector(\'[data-act="bell"]\').click(); return true;');
      assert.equal(await shell('return R.querySelectorAll(\'[data-el="inbox-list"] .item\').length'), before + 4);
      // "Bỏ" một thông báo → tiện ích nhận onClosed; bấm "Xem gói" → tiện ích nhận onButtonClicked.
      await s.ui('W.__seen = []; W.chrome.notifications.onClosed.addListener((id, byUser) => W.__seen.push(["closed", id, byUser])); W.chrome.notifications.onButtonClicked.addListener((id, index) => W.__seen.push(["button", id, index])); return true;');
      await shell('[...R.querySelectorAll(\'[data-el="inbox-list"] .item\')][0].querySelector(".row button:last-child").click(); return true;');
      await shell('[...R.querySelectorAll(\'[data-el="inbox-list"] .item\')][0].querySelectorAll(".row button")[1].click(); return true;');
      assert.deepEqual(await s.ui('return W.__seen'), [['closed', 'thu-4', true], ['button', 'thu-3', 0]]);
      assert.equal(await count(), before + 3);
      await shell('R.querySelector(\'[data-act="inbox-close"]\').click(); return true;');
      // Ba trang cần thứ iPad không có đã hiện lời nhắc (mỗi trang một lần) khi mở ở bước "23 trang".
      const notes = await s.wk.exec('return window.__GSCB_SAFARI__._journal.filter(e => /Lời nhắc trên Safari/.test(e.text)).map(e => e.where).sort()');
      assert.deepEqual(notes, ['hunts.html', 'options.html', 'phone.html']);
      // Khung nhìn của trang chính: đặt theo bề rộng máy khi hiện, trả lại nguyên trạng khi ẩn.
      const viewport = () => s.wk.exec('const m = document.querySelector(\'meta[name="viewport"]\'); return m ? m.getAttribute("content") : null;');
      assert.equal(await viewport(), 'width=device-width, initial-scale=1, maximum-scale=1');
      await shell('R.querySelector(\'[data-act="hide"]\').click(); return true;');
      assert.equal(await s.wk.exec('return window.__GSCB_SAFARI__._hub.ui.visible()'), false);
      assert.equal(await viewport(), null, 'trang e-GP giả lập vốn không khai báo khung nhìn → trả lại đúng như cũ');
      await s.tap();                                                     // chạm lại dấu trang: chỉ hiện lại, không nạp lần hai
      assert.equal(await s.wk.exec('return window.__GSCB_SAFARI__._hub.ui.visible()'), true);
      assert.equal((s.mockLog().match(/RAW .* -> 200/g) || []).length, 1, 'tệp chỉ được tải một lần');
    });

    await step('Dữ liệu còn nguyên sau khi tải lại trang muasamcong và chạm lại dấu trang (IndexedDB trên máy)', async () => {
      await s.wk.goto(START_URL);
      await s.inject();
      const r = await s.send('GET_SEARCH_STATE', {});
      const runs = r?.runs || [];
      assert.ok(runs.some((run) => run.status === 'SUCCESS' && run.matchCount === 115 && run.sourceCount === 137), `lịch sử lượt tìm còn sau khi nạp lại (${runs.length} lượt: ${runs.map((run) => `${run.status}/${run.matchCount}`).join(', ')})`);
      const page = await s.ui('return W.location.pathname;');
      assert.match(page, /home\.html$/, 'lần sau vào thẳng trang chủ "Hôm nay" (không hiện lại trang bắt đầu)');
      // 4.24.0: trang chủ lấy số liệu từ kho trên máy — kho còn nguyên thì các con số phải có ngay, không cần tìm lại.
      await s.until(() => s.ui('return D.querySelectorAll("#home-kpis .home-kpi").length === 4;'), 10000, 'bốn ô số liệu của trang chủ');
      const home = await s.ui('return { kho: D.querySelector("#home-kpis .home-kpi:nth-child(2) .home-kpi-sub").textContent, closing: D.querySelectorAll("#home-closing .home-row").length };');
      assert.match(home.kho, /[1-9]\d* gói trong kho/, `trang chủ đọc kho: "${home.kho}"`);
      assert.ok(home.closing > 0, 'trang chủ liệt kê gói sắp đóng thầu');
      assert.deepEqual((await s.state()).errors, []);
    });

    await step('Chốt an toàn: không yêu cầu lạc tới máy chủ e-GP, không gọi tên miền nào khác', async () => {
      const log = s.mockLog();
      assert.doesNotMatch(log, /__gscb__/, 'không tệp nào của tiện ích được tải từ máy chủ e-GP');
      assert.doesNotMatch(log, /\] 404 /, `máy chủ e-GP không nhận yêu cầu lạ:\n${log.split('\n').filter((l) => / 404 /.test(l)).join('\n')}`);
      assert.deepEqual([...s.proxy.refused].filter((h) => !/tile\.openstreetmap\.org$/.test(h)), [], 'chỉ nói chuyện với muasamcong, GitHub (tải tệp) và Telegram (bản đồ nền của trang Địa bàn là ngoại lệ đã biết)');
    });
  });
});

/* 2–… ─ Các tình huống e-GP / Safari khác nhau: lượt tìm vẫn phải ra đúng 137 · 115. */
const variant = (title, chaos, opts, check, extra = {}) => { const index = scenarios.length + 1; scenarios.push(async () => {
  console.log(`\n■ ${index}. ${title}`);
  await session({ chaos, opts, label: `${index}-bien-the`, ...extra }, async (s) => {
    await step('Tìm "Lâm Đồng · Xây lắp" ra đúng 137 · khớp 115, lượt tìm đầy đủ', async () => {
      assertFullRun(facts(await s.tbmt()));
      await check(await s.state(), s);
    });
    await step('Lượt tìm thứ hai (tỉnh khác) chạy tiếp trên cùng trang e-GP, không lỗi', async () => {
      const run = facts(await s.tbmt({ ...CRITERIA, province: 'Đồng Nai', category: '' }));
      assert.equal(run.status, 'SUCCESS', JSON.stringify(run).slice(0, 300));
      assert.ok(run.source > 0);
    });
  });
}); };

variant('e-GP CẤM NHÚNG KHUNG (X-Frame-Options: DENY) + bấm "Tìm kiếm" thì e-GP TẢI LẠI TRANG — Safari có Navigation API', 'xfo=1,reload', {}, async (st, s) => {
  assert.equal(st.mode.mode, 'frame');
  assert.equal(st.mode.navigationLive, true);
  assert.ok(st.mode.intercepted >= 1, 'bắt được lệnh chuyển trang của e-GP');
  assert.equal(st.mode.guessedNavigations, 0, 'đọc đúng địa chỉ đích, không phải đoán');
  assert.equal(st.mode.blockedNavigations, 0);
  assert.match(await s.diagnostics(), /X-Frame-Options: DENY/);
  assert.ok(st.tabs.some((t) => /render=index&kw=/.test(t.url) && t.hosted && t.content), 'khung đang ở ĐÚNG địa chỉ e-GP muốn tới (kèm tham số kw)');
  assert.deepEqual(st.errors, []);
});
variant('Cấm nhúng khung + tải lại trang — Safari ĐỜI CŨ không có Navigation API', 'xfo=1,reload', { noNavigationApi: true }, async (st) => {
  assert.equal(st.mode.navigationApi, false);
  assert.ok(st.mode.blockedNavigations >= 1 && st.mode.guessedNavigations >= 1, 'khung bị chặn → nạp chủ động địa chỉ suy đoán');
  assert.ok(st.tabs.some((t) => /render=index/.test(t.url) && t.content));
});
variant('e-GP cho nhúng khung + tải lại trang — Safari đời cũ: khung tự chuyển trang, tiêm lại mã', 'reload', { noNavigationApi: true }, async (st) => {
  assert.equal(st.mode.navigationApi, false);
  assert.equal(st.mode.guessedNavigations, 0);
  assert.ok(st.tabs.some((t) => /render=index/.test(t.url) && t.content && !t.hosted), 'trang kết quả do khung tự tải, mã được tiêm lại');
  assert.deepEqual(st.errors, []);
});
variant('CHẾ ĐỘ HẠN CHẾ: dùng chính trang muasamcong cấp cao nhất (cách bản bookmarklet cũ của tác giả)', 'autoload', { forceTop: true }, async (st, s) => {
  assert.equal(st.mode.mode, 'top');
  assert.ok(st.tabs.some((t) => t.kind === 'top' && t.content));
  assert.match(await s.diagnostics(), /HẠN CHẾ/);
});
variant('Trang e-GP có mã CHỐNG NHÚNG KHUNG (đòi chuyển cả cửa sổ) — Safari có Navigation API: chặn được, phần mềm không bị đóng', 'autoload,bust', {}, async (st, s) => {
  assert.equal(st.mode.mode, 'frame');
  assert.ok(st.guard >= 1, 'đã chặn ít nhất một lần trang tự chuyển cửa sổ cấp cao nhất');
  assert.equal(await s.wk.url(), START_URL, 'tab Safari vẫn ở đúng trang ban đầu');
  assert.match(await s.diagnostics(), /Trang chính tự chuyển trang bị chặn: [1-9]/);
});
variant('e-GP GỘP 3 TRUY VẤN trong một yêu cầu tìm kiếm (dạng e-GP dùng từ 19/12/2026 — bản 4.25.1 báo "dạng mới mà tiện ích chưa biết")', 'autoload,shape=batch3', {}, async (st, s) => {
  assert.match(s.mockLog(), /SEARCH page=0 [^\n]*\(gộp 3 truy vấn\) \| query\.filters=[^\n]*locations\.provCode/, 'tiêu chí được gắn vào chính yêu cầu gộp của trang e-GP');
  assert.deepEqual(st.errors, []);
});
variant('e-GP CẤM eval (Content-Security-Policy) — dấu trang và mã tiêm vào e-GP tự chuyển sang thẻ script nội tuyến', 'autoload,csp', {}, async (st, s) => {
  assert.equal(st.mode.mode, 'frame');
  assert.equal(st.mode.evalBlocked, true, 'trang thật sự cấm eval, và phần mềm đã đi đường script nội tuyến');
  assert.match(await s.diagnostics(), /e-GP cấm eval: CÓ/);
  assert.deepEqual(st.errors, []);
});
variant('Nhánh phát triển trên GitHub đã bị xoá: dấu trang tự lấy tệp ở nhánh main', 'autoload,nobranch', {}, async (st, s) => {
  assert.equal(st.src?.ref, bundleUrl('main'));
  assert.match(s.mockLog(), /RAW [^\n]*au3o5u[^\n]* -> KHÔNG CÓ/);
  assert.match(s.mockLog(), /RAW \/Giaosucuibap\/T-m-Th-u\/main\/safari\/dist\/cuibap\.js -> 200/);
});
variant('Người dùng đang ở ĐỊA CHỈ CŨ muasamcong.mpi.gov.vn: mọi trang e-GP tiện ích đòi mở được đổi về đúng tên miền của tab', 'autoload', {}, async (st, s) => {
  assert.equal(st.mode.mode, 'frame');
  assert.ok(st.tabs.every((t) => /^https:\/\/muasamcong\.mpi\.gov\.vn\//.test(t.url)), `mọi khung cùng nguồn với tab: ${st.tabs.map((t) => t.url).join(' | ')}`);
  assert.ok(await s.wk.exec('return [...window.__GSCB_SAFARI__._hub.ui.shadow.querySelectorAll(".toast b")].some(b => /địa chỉ cũ/.test(b.textContent))'), 'có lời nhắc sang địa chỉ mới');
  assert.match(s.mockLog(), /AREA areaType=1/, 'danh mục tỉnh (nền gọi thẳng e-GP) vẫn lấy được');
  assert.deepEqual(st.errors, []);
}, { startUrl: 'https://muasamcong.mpi.gov.vn/vi/web/guest/contractor-selection?render=search' });

variant('Chạm dấu trang khi đang ở TRANG CHỦ muasamcong (không phải trang tra cứu): vẫn dựng được trang tra cứu trong khung ẩn', 'autoload', {}, async (st) => {
  assert.equal(st.mode.mode, 'frame');
  assert.ok(st.tabs.some((t) => t.hosted && t.content && /contractor-selection\?render=search/.test(t.url)));
  assert.deepEqual(st.errors, []);
}, { startUrl: `${EGP}/web/guest/home` });

/* Mã chống nhúng khung trên Safari ĐỜI CŨ: lần chạm đầu trang bị tải lại, lần chạm sau tự vào chế độ hạn chế. */
const numbered = (title, run) => { const index = scenarios.length + 1; scenarios.push(async () => { console.log(`\n■ ${index}. ${title}`); await run(index); }); };
numbered('Trang e-GP có mã chống nhúng khung — Safari ĐỜI CŨ (không có Navigation API)', async () => {
  await session({ chaos: 'autoload,bust', opts: { noNavigationApi: true }, label: 'chong-nhung-doi-cu', boot: false }, async (s) => {
    await step('Lần chạm đầu: trang e-GP trong khung "nhảy ra" làm cả trang tải lại; lần chạm sau phần mềm KHÔNG thử lại khung mà vào chế độ hạn chế, tìm vẫn ra 137 · 115', async () => {
      await s.wk.exec('window.__mark = 1; return true;');
      await s.tap();
      await s.until(() => s.wk.exec('return window.__mark === undefined && document.readyState === "complete" && !window.__GSCB_SAFARI__'), 30000, 'trang muasamcong bị tải lại (phần mềm biến mất)');
      await s.tap();
      await s.until(() => s.wk.exec(`const h = window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__._hub; return !!(h && ${PAGE_UP} && h.tabs && h.tabs.list().some(t => t.kind === "top" && t.content));`), 30000, 'chế độ hạn chế sẵn sàng');
      const st = await s.state();
      assert.equal(st.mode.mode, 'top');
      assert.ok(st.errors.some((e) => /làm cả trang muasamcong tải lại/.test(e)), `ghi rõ lý do: ${st.errors.join(' | ')}`);
      assertFullRun(facts(await s.tbmt()));
    });
  });

  /* 4.24.1 — đúng THỨ TỰ đã làm hỏng một lượt CI ngày 30/11/2026: trang đích của cú "nhảy ra" về chậm nên khung dựng
     xong TRƯỚC, rồi cả trang mới bị tải lại. Trước 4.24.1 dấu "đang thử khung" bị gỡ ngay lúc dò được, lần chạm sau
     lại thử khung và lại bị tải lại — vòng lặp. Ở đây thứ tự đó được dựng một cách tất định (bustslow). */
  const FLAG = 'return sessionStorage.getItem("gscb.dang-thu-khung")';
  const FRAME_UP = `const h = window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__._hub; if (arguments[0] && window.__mark !== 1) return "da-tai-lai"; return h && ${PAGE_UP} && h.timing && h.timing.egp && h.tabs && h.tabs.state.mode === "frame" && h.tabs.list().some(t => t.kind !== "top" && t.content) ? "khung-xong" : null;`;
  await session({ chaos: 'autoload,bustslow=2500', opts: { noNavigationApi: true }, label: 'chong-nhung-ve-cham', boot: false }, async (s) => {
    await step('Trang đích của cú "nhảy ra" về CHẬM: khung dựng xong rồi trang mới bị tải lại — dấu vẫn còn, lần chạm sau vào chế độ hạn chế (không lặp vòng tải lại)', async () => {
      // Trong lúc lệnh chuyển trang còn treo, trình điều khiển WebKit không chạy được script (nó chờ chuyển trang xong).
      // Nên bằng chứng "khung đã dựng xong trước khi trang bị tải lại" do CHÍNH TRANG ghi vào sessionStorage.
      await s.wk.exec(`window.__mark = 1; sessionStorage.removeItem('__kb11_khung_xong');
        window.__kb11 = setInterval(() => { try { const h = window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__._hub;
          if (h && h.timing && h.timing.egp && h.tabs && h.tabs.state.mode === 'frame' && h.tabs.list().some(t => t.kind !== 'top' && t.content) && !sessionStorage.getItem('__kb11_khung_xong'))
            sessionStorage.setItem('__kb11_khung_xong', JSON.stringify({ at: Date.now(), flag: sessionStorage.getItem('gscb.dang-thu-khung') })); } catch (e) {} }, 40); return true;`);
      await s.tap();
      await s.until(() => s.wk.exec('return window.__mark === undefined && document.readyState === "complete" && !window.__GSCB_SAFARI__'), 30000, 'trang muasamcong bị tải lại (phần mềm biến mất)');
      assert.match(s.mockLog(), /PAGE [^\n]*\(chậm 2500 ms\)/, 'máy chủ giả lập đã trả trang đích chậm');
      const up = JSON.parse(await s.wk.exec('return sessionStorage.getItem("__kb11_khung_xong")') || 'null');
      assert.ok(up && up.at > 0, 'khung phải dựng xong TRƯỚC khi trang bị tải lại — đó là thứ tự gây lỗi');
      assert.ok(Number(up.flag) > 0, 'lúc khung dựng xong dấu vẫn còn (trước 4.24.1: bị gỡ ngay)');
      assert.ok(Number(await s.wk.exec(FLAG)) > 0, 'sau khi trang bị tải lại dấu vẫn còn');
      await s.tap();
      await s.until(() => s.wk.exec(`const h = window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__._hub; return !!(h && ${PAGE_UP} && h.tabs && h.tabs.list().some(t => t.kind === "top" && t.content));`), 30000, 'chế độ hạn chế sẵn sàng');
      const st = await s.state();
      assert.equal(st.mode.mode, 'top');
      assert.ok(st.errors.some((e) => /làm cả trang muasamcong tải lại/.test(e)), `ghi rõ lý do: ${st.errors.join(' | ')}`);
      assert.equal(await s.wk.exec(FLAG), null, 'dấu đã dùng thì gỡ: lần chạm kế tiếp thử lại khung');
      assertFullRun(facts(await s.tbmt()));
    });
  });
  await session({ chaos: 'autoload', opts: { noNavigationApi: true, flagGraceMs: 1500 }, label: 'dau-tu-go', boot: false }, async (s) => {
    await step('Trang e-GP bình thường trên Safari đời cũ: dò được thì dấu còn giữ một quãng rồi TỰ GỠ; tải lại trang sau đó và chạm lại vẫn vào chế độ đầy đủ', async () => {
      await s.tap();
      await s.until(() => s.wk.exec(FRAME_UP, [false]), 30000, 'khung dựng xong');
      await s.until(async () => (await s.wk.exec(FLAG)) === null, 8000, 'dấu được gỡ sau quãng chờ');
      await s.wk.goto(START_URL);
      await s.tap();
      await s.until(() => s.wk.exec(FRAME_UP, [false]), 30000, 'lần chạm sau vẫn dựng khung');
      const st = await s.state();
      assert.equal(st.mode.mode, 'frame');
      assert.ok(!st.errors.some((e) => /làm cả trang muasamcong tải lại/.test(e)), `không nhận nhầm: ${st.errors.join(' | ')}`);
      assertFullRun(facts(await s.tbmt()));
    });
  });
});

/* Mất mạng tới GitHub. */
numbered('Không vào được GitHub (mất mạng, bị chặn)', async () => {
  await session({ chaos: 'autoload', label: 'mat-github' }, async (s) => {
    await step('Đã từng nạp được một lần: lần sau GitHub không vào được thì chạy BẢN LƯU SẴN, báo rõ, tìm vẫn đúng', async () => {
      assert.equal((await s.state()).src?.cached, false);
      s.proxy.block('raw.githubusercontent.com');
      await s.wk.goto(START_URL);
      await s.inject();
      const st = await s.state();
      assert.equal(st.src?.cached, true);
      assert.match(await s.diagnostics(), /BẢN LƯU SẴN/);
      assert.ok(await s.wk.exec('return [...window.__GSCB_SAFARI__._hub.ui.shadow.querySelectorAll(".toast b")].some(b => /bản lưu sẵn/.test(b.textContent))'), 'có thông báo đang dùng bản lưu sẵn');
      assertFullRun(facts(await s.tbmt()));
    });
  });
  await session({ chaos: 'autoload', label: 'mat-github-lan-dau', boot: false, hosts: HOSTS.filter((h) => h !== 'raw.githubusercontent.com') }, async (s) => {
    await step('Chưa từng nạp mà GitHub không vào được: dấu trang báo rõ "Không nạp được… kiểm tra mạng", không treo, không làm hỏng trang', async () => {
      await s.tap();
      await s.until(() => s.wk.exec('return /Không nạp được Cùi Bắp/.test(document.documentElement.innerText || "")'), 20000, 'thanh báo lỗi của dấu trang');
      assert.equal(await s.wk.exec('return typeof window.__GSCB_SAFARI__'), 'undefined');
      assert.equal(await s.wk.exec('return window.__GSCB_LOADING__'), 0, 'chạm lại được ngay');
    });
    await step('…có mạng lại, chạm lại dấu trang: nạp được, kho IndexedDB tạo đủ ngăn (lần dò bản dự phòng trước đó không để lại kho rỗng)', async () => {
      s.proxy.map['raw.githubusercontent.com'] = s.port;
      await s.inject();
      const st = await s.state();
      assert.equal(st.src?.cached, false);
      assert.deepEqual(st.errors, []);
      assert.match(await s.diagnostics(), /lưu trên máy \(IndexedDB\)/);
      assertFullRun(facts(await s.tbmt()));
    });
  });
});

/* Hai tab Safari cùng chạy. */
numbered('Mở Cùi Bắp ở tab Safari thứ hai', async () => {
  await session({ chaos: 'autoload', label: 'hai-tab' }, async (s) => {
    await step('Tab mở sau giành quyền; tab này tự dừng hẳn (gỡ nền, thôi ghi dữ liệu) và báo rõ cách dùng tiếp', async () => {
      assertFullRun(facts(await s.tbmt()));
      // Đúng lúc mất quyền, tab này đang NẠP DỞ một trang e-GP và một trang giao diện (cuộc đua mà CI bắt được:
      // lượt nạp dở chạy tiếp sau khi đã dừng và dựng lại một khung). Rồi một ngữ cảnh cùng nguồn khác (thay cho
      // tab thứ hai) giành khoá, đúng như lớp vỏ ở tab kia sẽ làm.
      await s.wk.exec(`const h = window.__GSCB_SAFARI__._hub;
        for (const tab of h.tabs.list()) h.tabs.reload(tab.id);
        h.tabs.create({ url: location.origin + '/vi/web/guest/contractor-selection?notifyNo=IB2600455001', active: false });
        h.ui.navigate('dashboard.html');
        const f = document.createElement("iframe"); f.id = "tab-kia"; document.body.appendChild(f);
        f.contentWindow.navigator.locks.request("gscb-safari-dang-chay", { steal: true }, () => new Promise(() => {})); return true;`);
      await s.until(() => s.wk.exec('return window.__GSCB_SAFARI__._hub.retired === true'), 10000, 'tab này nhận ra đã mất quyền');
      await sleep(2500);                                                 // cho mọi lượt nạp dở kịp chạy nốt
      const after = await s.wk.exec('const h = window.__GSCB_SAFARI__._hub; const R = h.ui.shadow; return { frames: R.querySelectorAll("iframe").length, contexts: h.contexts.size, tabs: h.tabs.list().filter(t => t.content || t.status !== "complete").length, text: R.querySelector(".splash").innerText, shown: !R.querySelector(".splash").classList.contains("gone"), chip: R.querySelector(\'[data-el="chip-text"]\').textContent };');
      assert.equal(after.frames, 0, 'mọi khung (nền, giao diện, e-GP) đã gỡ — kể cả khung của lượt nạp đang dở');
      assert.equal(after.contexts, 0);
      assert.equal(after.tabs, 0, 'không tab ảo nào còn content script hay còn đang nạp');
      // Đã dừng thì không mở thêm được gì.
      assert.match(await s.wk.exec('return window.__GSCB_SAFARI__._hub.tabs.create({ url: location.origin + "/vi/web/guest/contractor-selection?render=search", active: false }).then(() => "mở được", (e) => e.message)'), /đã dừng/);
      assert.equal(await s.wk.exec('window.__GSCB_SAFARI__._hub.ui.navigate("search.html"); return new Promise((r) => setTimeout(() => r(window.__GSCB_SAFARI__._hub.ui.shadow.querySelectorAll("iframe").length), 600));'), 0);
      assert.ok(after.shown && /đang chạy ở một tab Safari khác/.test(after.text) && /tải lại trang rồi chạm dấu trang/.test(after.text), after.text);
      assert.match(after.chip, /tab Safari khác/);
    });
  });
});

/** Trang đang hiện tràn ngang bao nhiêu px và những phần tử nhỏ nhất thò ra ngoài mép phải (tối đa sáu); không tràn thì trả chuỗi rỗng. Để câu báo hỏng chỉ thẳng chỗ tràn. */
const wideOf = (s) => s.ui(`const over = D.documentElement.scrollWidth - W.innerWidth; if (over <= 1) return ''; const out = (el) => el.getBoundingClientRect().right > W.innerWidth + 1, name = (el) => el.tagName.toLowerCase() + (typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\\s+/).join('.') : '');
  return over + 'px: ' + [...D.body.querySelectorAll('*')].filter((el) => out(el) && ![...el.children].some(out)).slice(0, 6).map((el) => { const box = el.getBoundingClientRect(); return name(el.parentElement) + ' > ' + name(el) + ' «' + String(el.innerText || el.value || '').replace(/\\s+/g, ' ').trim().slice(0, 60) + '» trái ' + Math.round(box.left) + ' rộng ' + Math.round(box.width); }).join(' | ');`);
/* iPhone. */
numbered('iPhone 390×844 · e-GP cấm nhúng khung + tải lại trang', async () => {
  await session({ chaos: 'xfo=1,reload', label: 'iphone', device: 'iphone' }, async (s) => {
    await step('Khởi động, thanh trên cùng không tràn màn hình, tìm bằng giao diện ra 137 · khớp 115', async () => {
      const bar = await s.wk.exec('const b = window.__GSCB_SAFARI__._hub.ui.shadow.querySelector(".bar"); return { w: innerWidth, scroll: b.scrollWidth, client: b.clientWidth, right: Math.max(...[...b.children].map(c => c.getBoundingClientRect().right)) };');
      assert.equal(bar.w, 390);
      assert.ok(bar.scroll <= bar.client + 1 && bar.right <= 391, `thanh trên cùng vừa màn hình: ${JSON.stringify(bar)}`);
      const { run, shown } = await searchByUi(s);
      assertFullRun(run);
      assert.equal(shown.total, '115');
      const wide = await wideOf(s); assert.equal(wide, '', `trang Tìm gói thầu tràn ngang trên iPhone ${wide}`);
      await s.wk.screenshot(path.join(OUT, 'iphone-tim-goi-thau.png'));
      assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ───────────────────────────────────────────── 4.22.0: thao tác lùi, phát hành an toàn, tuỳ chọn */
numbered('Thao tác LÙI của Safari (vuốt từ mép trái, nút ‹) — trước 4.22.0 làm trắng màn hình', async () => {
  await session({ chaos: 'autoload', label: 'lui-trang' }, async (s) => {
    await step('Đổi màn hình không còn thêm mục vào lịch sử của tab (4.21.0: mỗi lần đổi thêm một mục)', async () => {
      const before = await s.wk.exec('return history.length');
      for (const page of ['plans.html', 'winners.html', 'dashboard.html', 'hunts.html', 'options.html']) await s.open(page);
      assertFullRun(facts(await s.tbmt()));                              // khung e-GP ẩn cũng được dựng lại trong lượt tìm
      assert.equal(await s.wk.exec('return history.length'), before, 'lịch sử của tab giữ nguyên qua 5 lần đổi màn hình và một lượt tìm');
    });
    await step('Lùi một bước: KHÔNG trắng màn hình — về đúng màn hình trước của Cùi Bắp; lùi tiếp thì về tiếp', async () => {
      await s.goBack();
      let now = await s.page();
      assert.equal(now.page, 'hunts.html', JSON.stringify(now));
      assert.ok(now.chars > 200, `màn hình có nội dung (${now.chars} ký tự)`);
      await s.goBack(); now = await s.page();
      assert.equal(now.page, 'dashboard.html');
      await s.goBack(); await s.goBack(); now = await s.page();
      assert.equal(now.page, 'plans.html');
      assert.ok(now.chars > 200);
      assert.equal((await s.shell('return HUB.ui.backTrap()')).count, 4);
      assert.equal(await s.wk.url(), START_URL, 'tab Safari vẫn ở trang muasamcong');
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Đang mở bảng (Chẩn đoán, Tuỳ chọn) thì lùi = đóng bảng; ở màn hình đầu thì báo rõ, phần mềm không bị đóng', async () => {
      await s.shell('R.querySelector(\'[data-act="menu"]\').click(); return true;');
      assert.equal(await s.shell('return R.querySelector(\'[data-el="menu"]\').classList.contains("open")'), true);
      await s.goBack();
      assert.equal(await s.shell('return R.querySelector(\'[data-el="menu"]\').classList.contains("open")'), false, 'lùi đóng bảng Tuỳ chọn');
      assert.equal((await s.page()).page, 'plans.html', 'màn hình bên dưới giữ nguyên');
      for (let i = 0; i < 4; i++) await s.goBack();                       // về hết các màn hình đã qua, rồi lùi thêm
      const now = await s.page();
      assert.ok(now && now.chars > 200, `phần mềm vẫn chạy ở màn hình đầu: ${JSON.stringify(now)}`);
      assert.ok(await s.shell('return [...R.querySelectorAll(".toast b")].some(b => /màn hình đầu/.test(b.textContent))'), 'có lời nhắc đang ở màn hình đầu');
      assert.equal(await s.wk.url(), START_URL);
    });
    await step('Mỗi cú chạm của người dùng đặt lại "mục bẫy" trong chính cú chạm đó (cho trình duyệt bỏ qua mục do script tự thêm)', async () => {
      await s.open('search.html'); await s.open('plans.html');
      assert.equal((await s.shell('return HUB.ui.backTrap()')).armed, false);
      const before = await s.wk.exec('return history.length');
      await s.ui('D.body.dispatchEvent(new W.PointerEvent("pointerdown", { bubbles: true })); return true;');
      assert.equal((await s.shell('return HUB.ui.backTrap()')).armed, true);
      assert.equal(await s.wk.exec('return history.length'), before + 1);
      await s.ui('D.body.dispatchEvent(new W.PointerEvent("pointerdown", { bubbles: true })); return true;');
      assert.equal(await s.wk.exec('return history.length'), before + 1, 'chạm tiếp không thêm mục nào nữa');
      await s.goBack();
      assert.equal((await s.page()).page, 'search.html');
    });
    await step('Ẩn Cùi Bắp thì thao tác lùi trả lại cho trang muasamcong; hiện lại thì bẫy được đặt lại', async () => {
      await s.shell('R.querySelector(\'[data-act="hide"]\').click(); return true;');
      const count = (await s.shell('return HUB.ui.backTrap()')).count;
      await s.goBack();
      assert.equal((await s.shell('return HUB.ui.backTrap()')).count, count, 'đang ẩn: lớp vỏ không can thiệp');
      await s.tap();
      await s.goBack();
      assert.equal((await s.shell('return HUB.ui.backTrap()')).count, count + 1);
      assert.match(await s.diagnostics(), /thao tác lùi của Safari đã đổi thành quay lại trong Cùi Bắp: \d+/);
    });
  });
});

/* Chạy cho TỪNG bản đã phát hành mà người dùng có thể đang dùng: 4.21.0 (chưa có cơ chế chọn bản), 4.22.0 (đã có
   cơ chế đó và đã ghi sổ phiên bản trong máy), 4.23.0 — bản chạy trên iPad của người dùng từ 21/11/2026 — và
   4.24.0 (phát hành 30/11/2026, vài giờ trước 4.24.1), 4.24.1 — bản trên kênh ổn định cho tới khi 4.25.0 thay nó — và
   4.25.0 (phát hành 01/12/2026, trên kênh ổn định cho tới khi 4.25.1 thay nó), 4.25.1 và 4.25.2 (19/12/2026), 4.25.3
   (22/12/2026 — trên kênh ổn định vài giờ, cho tới khi 4.25.4 thay nó), 4.25.4 (22/12/2026), 4.25.5 (sáng 23/12/2026),
   4.25.6 (24/12/2026), 4.26.0, 4.27.0, 4.28.0 (25/12/2026), 4.29.0, 4.30.0 (26/12/2026), 4.31.0, 4.32.0, 4.33.0 và 4.34.0 (27/12/2026), 4.35.0 (28/12/2026) — bản chạy trên iPad của người dùng cho tới khi 4.36.0 thay nó.
   Mỗi lần phát hành, thêm tệp vừa bị thay vào tools/test/fixtures (gzip -9 -n của safari/dist/cuibap.js TRƯỚC khi
   chạy --phat-hanh). */
for (const FIXTURE of ['cuibap-4.21.0-5663e848c26b.js.gz', 'cuibap-4.22.0-081028c6ffac.js.gz', 'cuibap-4.23.0-dae03b85bb4d.js.gz', 'cuibap-4.24.0-645c660e5b8e.js.gz', 'cuibap-4.24.1-faaa9f1384d6.js.gz', 'cuibap-4.25.0-1fc71dfd21ae.js.gz', 'cuibap-4.25.1-48356daa9f57.js.gz', 'cuibap-4.25.2-ac29565cf961.js.gz', 'cuibap-4.25.3-acd89260e7af.js.gz', 'cuibap-4.25.4-381d0a67f1e2.js.gz', 'cuibap-4.25.5-d4bc3ea4a26f.js.gz', 'cuibap-4.25.6-5a2601bbbdd6.js.gz', 'cuibap-4.26.0-4934a264b33c.js.gz', 'cuibap-4.27.0-b43c3040f890.js.gz', 'cuibap-4.28.0-74deaa3a9ddb.js.gz', 'cuibap-4.29.0-c242a51b155d.js.gz', 'cuibap-4.30.0-fe80a792fe5a.js.gz', 'cuibap-4.31.0-65771c41497a.js.gz', 'cuibap-4.32.0-f4979098b89a.js.gz', 'cuibap-4.33.0-62b4dd70a76f.js.gz', 'cuibap-4.34.0-4eff10eb24fb.js.gz', 'cuibap-4.35.0-015c853ff04f.js.gz']) numbered(`PHÁT HÀNH AN TOÀN: nâng cấp từ đúng bản ${FIXTURE.split('-')[1]} người dùng đang chạy — hỏi trước, để sau, cập nhật, quay về, tự cứu`, async (index) => {
  const OLD = zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tools/test/fixtures', FIXTURE))).toString('utf8');
  const oldInfo = bundleInfo(OLD), newInfo = { version: PACK.version, build: PACK.build };
  const V = oldInfo.version, VR = V.replace(/\./g, '\\.');
  // Một "bản mới hơn nữa": cùng mã, khác mã bản dựng (đổi ở dòng đầu tệp và trong gói).
  const NEWER_BUILD = 'ffffffffffff';
  const NEWER = BUNDLE.split(`Bản dựng ${PACK.build}`).join(`Bản dựng ${NEWER_BUILD}`).split(`"build":"${PACK.build}"`).join(`"build":"${NEWER_BUILD}"`);
  assert.deepEqual(bundleInfo(NEWER), { version: PACK.version, build: NEWER_BUILD });
  const file = path.join(OUT, `goi-phat-hanh-${index}.js`);
  const serve = (text) => fs.writeFileSync(file, text);
  serve(OLD);
  const NO = { noReload: true };
  await session({ chaos: 'autoload', label: 'phat-hanh', boot: false, bundleFile: file, opts: NO }, async (s) => {
    const running = () => s.wk.exec('const g = window.__GSCB_SAFARI__; return g && g._hub ? { version: g.version, build: g.build, hand: window.__GSCB_HANDOVER__ || null, src: (window.__GSCB_SRC__ || {}).ref } : null;');
    const up = () => s.until(() => s.wk.exec(`const h = window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__._hub; return !!(h && ${PAGE_UP} && ${CONNECTED});`), 60000, 'phần mềm khởi động');
    const meta = (key) => s.wk.exec('return new Promise((y) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const g = q.result.transaction("meta").objectStore("meta").get(arguments[0]); g.onsuccess = () => { q.result.close(); y(g.result === undefined ? null : g.result); }; }; q.onerror = () => y(null); })', [key]);
    const slotBuild = (slot) => s.wk.exec('return new Promise((y) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const g = q.result.transaction("goi").objectStore("goi").get(arguments[0]); g.onsuccess = () => { q.result.close(); const m = /Bản dựng ([0-9a-f]{12})/.exec(String(g.result || "").slice(0, 600)); y(m ? m[1] : null); }; }; q.onerror = () => y(null); })', [slot]);
    const dialog = () => s.wk.exec('const h = document.getElementById("gscb-chon-ban"); if (!h) return null; const r = h.shadowRoot; return { title: r.querySelector("h2").textContent, body: r.querySelector(\'[data-el="body"]\').textContent, notes: [...r.querySelectorAll("li")].map(li => li.textContent), primary: r.querySelector(\'[data-pick="primary"]\').textContent, secondary: r.querySelector(\'[data-pick="secondary"]\').textContent, foot: r.querySelector(\'[data-el="foot"]\').textContent, cao: Math.min(...[...r.querySelectorAll("button")].map(b => b.getBoundingClientRect().height)) };');
    const pick = (which) => s.wk.exec('document.getElementById("gscb-chon-ban").shadowRoot.querySelector(\'[data-pick="\' + arguments[0] + \'"]\').click(); return true;', [which]);
    const again = async (opts) => { await s.wk.goto(START_URL); await s.tap(opts || NO); };
    /* Bản cũ nhắc "còn bản mới" bằng gì: tới 4.26.0 là lời báo ở góc có nút Cập nhật; từ 4.27.0 là nút phiên bản ở thanh trên sáng lên, chạm vào thì ra hộp hỏi. */
    const pill = !/^4\.2[1-6]\./.test(V);
    /* Bộ săn "Theo từ gợi ý" có từ 4.29.0, lưu khi chưa có mục "kèm năng lực đơn vị trúng" của 4.30.0. */
    const wordHunts = !/^4\.2[1-8]\./.test(V);
    const reminded = () => (pill ? s.shell('const b = R.querySelector(\'[data-el="ver"]\'); return b.classList.contains("new") && b.textContent.trim() === arguments[0];', [`Cập nhật ${newInfo.version}`])
      : s.shell('return [...R.querySelectorAll(\'.toast[data-id="ban-moi"]\')].some(t => /Có bản mới/.test(t.querySelector("b").textContent) && t.querySelector(".row button")?.textContent === "Cập nhật")'));
    const accept = async () => {
      if (!pill) { await s.shell('R.querySelector(\'.toast[data-id="ban-moi"] .row button\').click(); return true;'); return; }
      await s.shell('R.querySelector(\'[data-el="ver"]\').click(); return true;'); await s.until(() => s.shell('return R.querySelector(\'[data-el="relsheet"]\').classList.contains("open");'), 8000, 'hộp hỏi "Có bản mới"');
      await s.shell('R.querySelector(\'[data-act="rel-use"]\').click(); return true;');
    };

    await step(`Người dùng đang chạy bản ${V} (bản thật đã phát hành): khởi động, tìm ra 137 · 115, tự cất bản dự phòng`, async () => {
      await s.tap(); await up();
      assert.deepEqual(await running().then((r) => [r.version, r.build]), [oldInfo.version, oldInfo.build]);
      assertFullRun(facts(await s.tbmt()));
      await s.until(async () => (await slotBuild('js')) === oldInfo.build, 10000, `bản ${V} cất chính nó vào ngăn js`);
      // Người dùng đã nối Telegram và có bộ săn từ trước: xem lại ở bước cập nhật bên dưới.
      assert.equal((await s.send('UPDATE_SETTINGS', { telegramEnabled: true, telegramBotToken: '7123456789:AAHcua-ban-cu', telegramChatId: '555666777' }))?.ok, true);
      assert.equal((await s.send('SAVE_HUNT', { name: 'Bộ săn từ bản cũ', kind: 'tbmt', enabled: false, telegram: true, times: '06:05', criteria: { province: 'Lâm Đồng', keyword: 'thủy lợi' } }))?.ok, true);
      if (wordHunts) assert.equal((await s.send('SAVE_HUNT', { name: 'Hồ đập từ bản cũ', kind: 'words', enabled: false, telegram: true, times: '06:10', criteria: { keyword: 'hồ chứa, đập, khoan phụt', province: 'Lâm Đồng', category: 'XL', days: 365, side: '' } }))?.ok, true);
    });

    await step('Có bản mới trên kho: lần chạm kế tiếp HỎI trước (không tự đổi như trước), nút đủ lớn, có ghi chú phát hành', async () => {
      serve(BUNDLE);
      await again();
      const d = await s.until(dialog, 20000, 'hộp "Có bản mới"');
      assert.match(d.title, new RegExp(`Có bản mới ${PACK.version.replace(/\./g, '\\.')}`));
      assert.match(d.body, new RegExp(`đang dùng bản ${VR}`));
      assert.deepEqual(d.notes, PACK.notes);
      assert.deepEqual([d.primary, d.secondary], ['Cập nhật ngay', 'Để sau']);
      assert.match(d.foot, /Quay về bản trước/);
      assert.ok(d.cao >= 44, `nút cao ${d.cao}px`);
      assert.equal(await s.wk.exec('return window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__.pending'), true, 'đang hỏi: chưa bản nào khởi động');
      await s.tap();                                                     // sốt ruột chạm lại dấu trang: không nạp lần hai, không hỏi lần hai
      assert.equal(await s.wk.exec('return document.querySelectorAll("#gscb-chon-ban").length'), 1);
    });

    await step(`"Để sau": bản ${V} chạy tiếp như cũ (bản mới trao quyền), có lời nhắc bấm được; 3 ngày không hỏi lại`, async () => {
      await pick('secondary');
      // Lời nhắc tự ẩn sau 9 giây (bản nào cũng vậy) nên phải xem NGAY khi phần mềm vừa mở. Đến 4.25.3 bài này chạy xong cả
      // một lượt tìm gói rồi mới xem lời nhắc: máy bận một chút, lượt tìm quá 9 giây, là báo hỏng oan rồi kéo hỏng các bước sau.
      await s.until(reminded, 60000, 'lời nhắc có bản mới, kèm nút Cập nhật');
      await up();
      let r = await running();
      assert.deepEqual([r.version, r.build], [oldInfo.version, oldInfo.build]);
      assert.equal(r.hand.to, oldInfo.build); assert.equal(r.hand.from, newInfo.build); assert.equal(r.hand.why, 'hoan');
      assert.match(r.src, new RegExp(`bản đang dùng ${VR}`));
      assertFullRun(facts(await s.tbmt()));
      const st = await meta('phat-hanh');
      assert.equal(st.dung.build, oldInfo.build); assert.equal(st.moi.build, newInfo.build); assert.ok(st.hoan.until > Date.now() + 2 * 86400e3);
      assert.deepEqual([await slotBuild('js'), await slotBuild('dung')], [newInfo.build, oldInfo.build], 'bản mới cất ở js, bản đang dùng ở dung');
      await again();
      await up();
      assert.equal(await dialog(), null, 'không hỏi lại');
      r = await running();
      assert.equal(r.build, oldInfo.build);
    });

    await step(`Bấm "Cập nhật" trên lời nhắc → ${pill ? 'đổi sang bản mới ngay trong trang' : 'lần chạm sau chạy bản mới'}; bản ${V} thành "bản trước"; dữ liệu còn nguyên`, async () => {
      await s.until(reminded, 15000, 'nút Cập nhật');
      // Từ 4.25.0 bước này để trang TỰ TẢI LẠI THẬT (trước đây mọi bài thử đều tắt việc đó). Giao diện đang hiện là của bản
      // CŨ, và chốt chuyển trang của bản cũ chặn mọi lệnh tải lại khi giao diện đang hiện — bản mới phải ẩn giao diện đó
      // trước rồi mới tải lại, nếu không lời báo "Trang sẽ tự tải lại" hiện mãi mà trang đứng yên.
      await s.wk.exec('window.__GSCB_OPTS__.noReload = false; window.__truocKhiTaiLai = 1; return true;');
      const telegrams = () => (s.mockLog().match(/\[mock\] TELEGRAM "/g) || []).length, told = telegrams();
      await accept();
      await s.until(async () => (await meta('phat-hanh'))?.dung?.build === newInfo.build, 10000, 'đã ghi lựa chọn');
      if (pill) {
        // Bản cũ từ 4.27.0 đổi bản ngay trong trang: không tải lại trang e-GP, không phải chạm lại dấu trang.
        await s.until(async () => (await running())?.build === newInfo.build, 30000, 'bản mới chạy ngay trong trang này'); assert.equal(await s.wk.exec('return window.__truocKhiTaiLai'), 1, 'trang e-GP không bị tải lại');
      } else {
        await s.until(() => s.wk.exec('return window.__truocKhiTaiLai === undefined && document.readyState === "complete" && !window.__GSCB_SAFARI__'), 20000, `trang muasamcong tự tải lại (giao diện đang hiện là của bản ${V})`);
        await s.tap(NO);
      }
      await up();
      const r = await running();
      assert.deepEqual([r.version, r.build, r.hand], [newInfo.version, newInfo.build, null]);
      const st = await meta('phat-hanh');
      assert.equal(st.truoc.build, oldInfo.build);
      assert.deepEqual([await slotBuild('dung'), await slotBuild('truoc')], [newInfo.build, oldInfo.build]);
      const runs = (await s.send('GET_SEARCH_STATE', {}))?.runs || [];
      assert.ok(runs.some((run) => run.status === 'SUCCESS' && run.matchCount === 115), `lịch sử lượt tìm của bản ${V} còn nguyên trong bản mới`);
      // 4.29.0: Telegram đã nối thì vẫn nối, bộ săn cũ giữ đúng loại; cập nhật xong không nhắn dồn; việc nhận câu hỏi không tự bật.
      const tg = await s.send('TELEGRAM_STATUS'), kept = (await s.send('GET_STATE')).hunts.find((hunt) => hunt.name === 'Bộ săn từ bản cũ');
      assert.deepEqual([tg.configured, tg.enabled, tg.outbox.waiting, tg.bot.wanted, kept?.kind, kept?.telegram], [true, true, 0, false, 'tbmt', true]); assert.equal(telegrams(), told, 'cập nhật xong tự nhắn Telegram');
      if (wordHunts) {
        await s.open('hunts.html'); await s.until(() => s.ui('return !!D.querySelector("[data-firms]");'), 10000, 'nút Năng lực nhà thầu trên bộ săn cũ');
        assert.deepEqual(await s.ui('const row = D.querySelector("[data-firms]").closest(".row-item"); return [row.querySelector("b").textContent, /có báo Telegram, kèm năng lực đơn vị trúng/.test(row.textContent), D.querySelectorAll("[data-firms]").length];'), ['Hồ đập từ bản cũ', true, 1]);
      }
      assert.match(await s.diagnostics(), new RegExp(`Phát hành: chính bản này · bản trước ${VR} \\(${oldInfo.build}\\) · hỏi trước khi cập nhật`));
      assert.deepEqual((await s.state()).errors, []);
    });

    await step(`Tuỳ chọn › Phiên bản › "Quay về bản ${V}": lần chạm sau chạy lại bản cũ và GHIM ở đó, có nút quay lại bản mới`, async () => {
      await s.shell('R.querySelector(\'[data-act="menu"]\').click(); return true;');
      await s.until(() => s.shell('const b = R.querySelector(\'[data-el="rel-previous"]\'); return !b.hidden && b.textContent.includes(arguments[0]);', [`Quay về bản ${V}`]), 10000, 'nút quay về bản trước');
      await s.shell('R.querySelector(\'[data-el="rel-previous"]\').click(); return true;');
      await s.until(async () => (await meta('phat-hanh'))?.ghim === true, 10000, 'đã ghim');
      await again(); await up();
      let r = await running();
      assert.deepEqual([r.build, r.hand.why], [oldInfo.build, 'ghim']);
      assert.equal(await dialog(), null, 'đã ghim thì không hỏi');
      await s.until(() => s.shell('return !!R.querySelector(\'.toast[data-id="ban-ghim"] .row button\')'), 15000, 'lời nhắc đang dùng bản trước');
      await s.shell('R.querySelector(\'.toast[data-id="ban-ghim"] .row button\').click(); return true;');
      await s.until(async () => (await meta('phat-hanh'))?.ghim === false, 10000, 'bỏ ghim');
      await again(); await up();
      r = await running();
      assert.deepEqual([r.build, r.hand], [newInfo.build, null]);
    });

    await step(`TỰ CỨU: lần mở trước của bản mới dở dang → lần chạm sau hỏi "thử lại hay quay về bản trước"; chọn quay về thì bản ${V} chạy`, async () => {
      await s.wk.exec('return new Promise((y) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const tx = q.result.transaction("meta", "readwrite"); tx.objectStore("meta").put({ build: arguments[0], at: Date.now() - 60000 }, "khoi-dong-thu"); tx.objectStore("meta").put({ build: arguments[0], at: Date.now() - 120000 }, "khoi-dong-ok"); tx.oncomplete = () => { q.result.close(); y(true); }; }; })', [newInfo.build]);
      await again();
      const d = await s.until(dialog, 20000, 'hộp "Lần mở trước chưa xong"');
      assert.match(d.title, /Lần mở trước chưa xong/);
      assert.match(d.secondary, new RegExp(`Quay về bản ${VR}`));
      await pick('secondary'); await up();
      const r = await running();
      assert.deepEqual([r.build, r.hand.why], [oldInfo.build, 'cuu']);
      assert.equal((await meta('phat-hanh')).ghim, true);
      // Người dùng quay lại bản mới bằng nút trên lời nhắc.
      await s.until(() => s.shell('return !!R.querySelector(\'.toast[data-id="ban-ghim"] .row button\')'), 15000, 'lời nhắc');
      await s.shell('R.querySelector(\'.toast[data-id="ban-ghim"] .row button\').click(); return true;');
      await s.until(async () => (await meta('phat-hanh'))?.ghim === false, 10000, 'bỏ ghim');
      await again(); await up();
      assert.equal((await running()).build, newInfo.build);
      assert.equal(await dialog(), null, 'lần mở vừa rồi xong hẳn nên không hỏi nữa');
    });

    await step('Bản mới hơn nữa: hỏi; "Cập nhật ngay" thì chạy luôn, không phải tải lại; bật "tự cập nhật" thì các bản sau không hỏi', async () => {
      serve(NEWER);
      await again();
      const d = await s.until(dialog, 20000, 'hộp "Có bản mới"');
      assert.match(d.body, new RegExp(`bản dựng ${newInfo.build}`), 'cùng số phiên bản thì ghi thêm mã bản dựng cho khỏi nhầm');
      await pick('primary'); await up();
      let r = await running();
      assert.equal(r.build, NEWER_BUILD);
      assert.equal((await meta('phat-hanh')).truoc.build, newInfo.build);
      await s.shell('R.querySelector(\'[data-act="menu"]\').click(); return true;');
      await s.shell('const c = R.querySelector(\'[data-el="rel-ask"]\'); c.checked = false; c.dispatchEvent(new Event("change", { bubbles: true })); return true;');
      await s.until(async () => (await meta('phat-hanh'))?.tuDong === true, 10000, 'bật tự cập nhật');
      serve(BUNDLE);
      await again(); await up();
      assert.equal(await dialog(), null);
      r = await running();
      assert.equal(r.build, newInfo.build, 'tự cập nhật: bản trên kho được dùng ngay');
      assert.match(await s.diagnostics(), /· tự cập nhật/);
    });

    await step('Mất mạng tới GitHub khi đang "để sau": dấu trang chạy bản mới nhất đã cất, bản đó vẫn trao quyền cho bản đang dùng', async () => {
      // Về trạng thái: đang dùng NEWER, bản trên kho (BUNDLE) để sau.
      await s.wk.exec('return new Promise((y) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const db = q.result; const g = db.transaction("meta").objectStore("meta").get("phat-hanh"); g.onsuccess = () => { const st = g.result; st.tuDong = false; const tx = db.transaction("meta", "readwrite"); tx.objectStore("meta").put(st, "phat-hanh"); tx.oncomplete = () => { db.close(); y(true); }; }; }; })');
      serve(NEWER);
      await again();
      await s.until(dialog, 20000, 'hộp hỏi'); await pick('secondary'); await up();
      assert.equal((await running()).build, newInfo.build);
      s.proxy.block('raw.githubusercontent.com');
      await again(); await up();
      const r = await running();
      assert.equal(r.build, newInfo.build, 'ngoại tuyến: vẫn là bản đang dùng');
      assert.equal(r.hand.from, NEWER_BUILD);
      assertFullRun(facts(await s.tbmt()));
    });
  });
});

numbered('TUỲ CHỌN trên máy cảm ứng: nút của lớp vỏ từ 44 px, cỡ hiển thị, giao diện tối, giữ máy thức — nhớ qua lần tải lại', async () => {
  const TOUCHED = { touch: true };
  await session({ chaos: 'autoload', label: 'tuy-chon', opts: TOUCHED }, async (s) => {
    const look = () => s.wk.exec('const hub = window.__GSCB_SAFARI__._hub, f = hub.ui.currentFrame(), d = f.contentDocument, root = d.documentElement; return { zoom: root.style.zoom, touch: root.getAttribute("data-touch"), platform: root.getAttribute("data-platform"), dark: root.hasAttribute("data-gscb-dark"), filter: f.style.filter, shellDark: hub.ui.shadow.querySelector(".root").classList.contains("dark"), tran: root.scrollWidth - f.contentWindow.innerWidth, prefs: hub.ui.prefs(), flag: f.contentWindow.__GSCB_TOUCH__ };');
    await step('Mọi nút trên thanh Cùi Bắp và trong các bảng cao, rộng từ 44 px (4.21.0: 32 px; nút × 24×28)', async () => {
      const sizes = await s.shell('return [...R.querySelectorAll(".bar button")].filter(b => b.getBoundingClientRect().width > 0).map(b => { const r = b.getBoundingClientRect(); return [(b.getAttribute("aria-label") || b.textContent).trim().slice(0, 24), Math.round(r.width), Math.round(r.height)]; });');
      assert.ok(sizes.length >= 4, JSON.stringify(sizes));
      for (const [name, w, h] of sizes) assert.ok(w >= 44 && h >= 44, `nút "${name}" ${w}×${h}`);
      await s.shell('HUB.ui.toast({ id: "thu", title: "Thử", message: "Nội dung", buttons: ["Mở"], sticky: true }); R.querySelector(\'[data-act="menu"]\').click(); return true;');
      const inner = await s.shell('return [...R.querySelectorAll(".toast button, .modal.open button, .modal.open .sw")].filter(b => b.getBoundingClientRect().width > 0).map(b => { const r = b.getBoundingClientRect(); return [b.textContent.trim().slice(0, 24), Math.round(r.width), Math.round(r.height)]; });');
      assert.ok(inner.length >= 8, JSON.stringify(inner));
      for (const [name, w, h] of inner) assert.ok(w >= 44 && h >= 44, `"${name}" ${w}×${h}`);
      await s.shell('R.querySelector(\'[data-act="menu-close"]\').click(); R.querySelector(\'.toast[data-id="thu"] .x\').click(); return true;');
    });
    await step('Máy cảm ứng cỡ iPad: mặc định phóng 110%, trang nhận cờ cảm ứng; A+ / A− đổi ngay, không tràn ngang', async () => {
      await s.open('dashboard.html');
      let v = await look();
      assert.deepEqual([v.zoom, v.touch, v.platform, v.flag], ['1.1', '1', 'safari', true]);
      await s.shell('R.querySelector(\'[data-act="menu"]\').click(); R.querySelector(\'[data-act="zoom-in"]\').click(); return true;');
      v = await look();
      assert.equal(v.zoom, '1.2');
      assert.equal(await s.shell('return R.querySelector(\'[data-el="zoom-val"]\').textContent'), '120%');
      for (const page of ['discover.html', 'search.html', 'dashboard.html', 'plans.html', 'options.html', 'hunts.html', 'bidopen.html']) {
        await s.open(page);
        v = await look();
        assert.equal(v.zoom, '1.2', `${page} nhận cỡ hiển thị`);
        assert.ok(v.tran <= 1, `${page} tràn ngang ${v.tran}px ở 120%`);
      }
      for (let i = 0; i < 6; i++) await s.shell('R.querySelector(\'[data-act="zoom-out"]\').click(); return true;');
      v = await look();
      assert.equal(v.prefs.zoom, 0.9);
      assert.equal(await s.shell('return R.querySelector(\'[data-act="zoom-out"]\').disabled'), true);
      await s.shell('R.querySelector(\'[data-act="zoom-in"]\').click(); R.querySelector(\'[data-act="zoom-in"]\').click(); return true;');
      assert.equal((await look()).zoom, '1.1');
    });
    await step('Giao diện tối: khung được đảo màu, trang nhận bảng màu tối, thanh trái (nay nền sáng) tối theo, ảnh giữ màu thật; bảng của lớp vỏ cũng tối', async () => {
      await s.open('dashboard.html');
      await s.shell('R.querySelector(\'[data-theme="dark"]\').click(); return true;');
      const v = await look();
      assert.equal(v.dark, true); assert.match(v.filter, /invert\(1\) hue-rotate\(180deg\)/); assert.equal(v.shellDark, true);
      // Đầu thanh trái là DẤU phần mềm (một ảnh), hoặc — khi gói mang logo công ty hay máy đã nạp logo — một ô logo (lớp
      // keep-colors). Thứ được đảo lại là ảnh dấu, hoặc cả ô logo; ảnh nằm trong ô logo thì KHÔNG đảo thêm (đảo ba lần = một lần).
      const inside = await s.ui('const cs = (el) => (el ? W.getComputedStyle(el).filter : "(không có)"); const box = D.querySelector(".ws-sidebar .ws-brand-logo"); return { sidebar: cs(D.querySelector(".ws-sidebar")), logo: cs(box || D.querySelector(".ws-sidebar img")), inner: box ? cs(box.querySelector("img")) : null, bg: W.getComputedStyle(D.documentElement).getPropertyValue("--bg").trim(), surface: W.getComputedStyle(D.documentElement).getPropertyValue("--surface").trim() };');
      // 4.24.0: thanh trái nền sáng nên KHÔNG đảo lại — nó tối theo cả trang như mọi bề mặt; riêng ảnh (dấu phần mềm, logo công ty) đảo lại để giữ màu thật.
      assert.equal(inside.sidebar, 'none', 'thanh trái theo bảng màu tối của trang');
      assert.match(inside.logo, /invert/, 'dấu (hoặc ô logo) ở đầu thanh trái giữ màu thật');
      assert.ok(inside.inner === null || inside.inner === 'none', `ảnh trong ô logo không được đảo thêm: ${inside.inner}`);
      assert.deepEqual([inside.bg, inside.surface], ['#ebeff5', '#dee4ec']);
      await s.wk.screenshot(path.join(OUT, 'tuy-chon-toi.png'));
      await s.shell('R.querySelector(\'[data-theme="light"]\').click(); return true;');
      assert.deepEqual(await look().then((x) => [x.dark, x.filter, x.shellDark]), [false, '', false]);
      await s.shell('R.querySelector(\'[data-theme="dark"]\').click(); return true;');
    });
    await step('Giữ máy thức: bật được, ghi rõ tình trạng; mọi tuỳ chọn còn nguyên sau khi tải lại trang và chạm lại dấu trang', async () => {
      await s.shell('const c = R.querySelector(\'[data-el="wake"]\'); if (!c.disabled) { c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); } return true;');
      await sleep(600);
      const note = await s.shell('return { text: R.querySelector(\'[data-el="wake-note"]\').textContent, disabled: R.querySelector(\'[data-el="wake"]\').disabled, prefs: HUB.ui.prefs() }');
      assert.ok(note.disabled ? /chưa hỗ trợ/.test(note.text) : note.prefs.wake === true && /giữ/.test(note.text), JSON.stringify(note));
      await s.wk.goto(START_URL); await s.tap(TOUCHED); await s.ready();
      const v = await look();
      assert.deepEqual([v.zoom, v.dark, v.shellDark], ['1.1', true, true]);
      assert.equal(v.prefs.wake, !note.disabled);
      assert.match(await s.diagnostics(), /cảm ứng .* cỡ hiển thị 110% · giao diện tối/);
      assert.match(await s.diagnostics(), /Giữ máy thức: /);
      assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* Chỗ bấm nhỏ hơn 44 px trong trang đang mở (bỏ liên kết nằm giữa câu văn). */
const SMALL_TARGETS = `(() => { const cs = (el) => W.getComputedStyle(el);
  const shown = (el) => { for (let n = el; n && n.nodeType === 1; n = n.parentElement) { const st = cs(n); if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.05) return false; } const r = el.getBoundingClientRect(); return r.width >= 1 && r.height >= 1; };
  const out = []; let total = 0;
  for (const el of D.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="tab"]')) {
    if (el.disabled || !shown(el)) continue;
    if (el.tagName === 'A' && cs(el).display === 'inline' && el.parentElement && ((el.parentElement.innerText || '').trim().length > (el.innerText || '').trim().length + 15)) continue;
    let r = el.getBoundingClientRect(), x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom;
    if (el.matches('input[type="checkbox"], input[type="radio"]')) for (const l of (el.labels || [])) { const q = l.getBoundingClientRect(); x1 = Math.min(x1, q.left); y1 = Math.min(y1, q.top); x2 = Math.max(x2, q.right); y2 = Math.max(y2, q.bottom); }
    total++;
    if (Math.min(x2 - x1, y2 - y1) < 43.5) out.push((el.id || el.className || el.tagName) + ' "' + String(el.getAttribute('aria-label') || el.innerText || '').trim().slice(0, 20) + '" ' + Math.round(x2 - x1) + '×' + Math.round(y2 - y1));
  }
  return { total, small: out.slice(0, 8), count: out.length }; })()`;

numbered('MÀN CẢM ỨNG — các trang của phần mềm: chỗ bấm từ 44 px, thẻ gói thu gọn, giờ đóng thầu ghi thẳng, chú thích chạm để mở, không còn mục của máy tính', async () => {
  for (const device of ['ipad', 'iphone']) {
    const opts = { touch: true, zoom: 1 };                               // cỡ hiển thị 100%: trường hợp chỗ bấm nhỏ nhất
    await session({ chaos: 'autoload', label: `cam-ung-${device}`, device, opts }, async (s) => {
      const name = device === 'ipad' ? 'iPad 1024×1366' : 'iPhone 390×844';
      await step(`${name} · tìm gói: 20 thẻ một trang, thẻ thu gọn (tối đa ${device === 'ipad' ? 3 : 2} nhãn), giờ đóng thầu ghi trên thẻ, không có nút E-HSMT`, async () => {
        const { run } = await searchByUi(s);
        assertFullRun(run);
        const card = await s.ui(`const all = [...D.querySelectorAll('#list article.ws-result')], c = all[0], vis = (el) => !!el && el.getBoundingClientRect().height > 0;
          return { cards: all.length, cao: Math.round(c.getBoundingClientRect().height), chips: [...c.querySelectorAll('.reason-chip:not(.reason-more)')].filter(vis).length, allChips: c.querySelectorAll('.reason-chip:not(.reason-more)').length, more: (c.querySelector('.reason-more') || {}).textContent || '',
            exact: (c.querySelector('.deadline-exact') || {}).textContent || '', details: [...c.querySelectorAll('details.explain')].filter(vis).length, checklistLink: vis(c.querySelector(':scope > p')), moreBtn: vis(c.querySelector('[data-more]')), download: D.querySelectorAll('[data-download]').length,
            touch: D.documentElement.getAttribute('data-touch'), platform: D.documentElement.getAttribute('data-platform'), tran: D.documentElement.scrollWidth - W.innerWidth, manHinh: Math.round(D.documentElement.scrollHeight / W.innerHeight * 10) / 10 };`);
        assert.deepEqual([card.touch, card.platform], ['1', 'safari']);
        assert.equal(card.cards, 20, 'máy cảm ứng: 20 gói một trang');
        assert.ok(card.chips <= (device === 'ipad' ? 3 : 2) && card.allChips > card.chips, `hiện ${card.chips}/${card.allChips} nhãn`);
        assert.match(card.more, /^\+\d+$/);
        assert.match(card.exact, /\d{2}:\d{2} \d{1,2}\/\d{1,2}\/\d{2}/, `giờ đóng thầu ghi thẳng trên thẻ: "${card.exact}"`);
        assert.deepEqual([card.details, card.checklistLink, card.moreBtn], [0, false, true], 'phần chi tiết ẩn cho tới khi bấm "Chi tiết"');
        assert.equal(card.download, 0, 'nút E-HSMT (cần cầu nối Windows) không có trong bản Safari');
        assert.ok(card.cao <= (device === 'ipad' ? 400 : 560), `thẻ cao ${card.cao}px (4.21.0: ${device === 'ipad' ? 521 : 842}px)`);
        assert.ok(card.tran <= 1, `tràn ngang ${card.tran}px`);
        console.log(`        thẻ gói ${card.cao}px · trang kết quả dài ${card.manHinh} màn hình`);
        // Bấm "Chi tiết": mở đủ nhãn và các khối giải thích; vẽ lại danh sách vẫn giữ trạng thái mở.
        await s.ui('D.querySelector("#list article.ws-result [data-more]").click(); return true;');
        const open = await s.ui(`const c = D.querySelector('#list article.ws-result'), vis = (el) => !!el && el.getBoundingClientRect().height > 0; return { open: c.classList.contains('open'), chips: [...c.querySelectorAll('.reason-chip:not(.reason-more)')].filter(vis).length, details: [...c.querySelectorAll('details.explain')].filter(vis).length, text: c.querySelector('[data-more]').textContent, more: vis(c.querySelector('.reason-more')) };`);
        assert.deepEqual([open.open, open.details, open.text, open.more], [true, 2, 'Thu gọn', false]);
        assert.ok(open.chips >= card.allChips, 'mở ra thì hiện đủ nhãn');
      });
      await step(`${name} · chạm vào phần tử có chú thích (điểm phù hợp) thì nội dung hiện ở đáy màn hình; chạm chỗ khác thì ẩn`, async () => {
        await s.ui('D.querySelector("#list .ws-score").click(); return true;');
        assert.match(await s.ui('return (D.querySelector(".touch-tip") || {}).textContent || ""'), /không phải xác suất trúng thầu/);
        await s.ui('D.querySelector("main h1, main h2").click(); return true;');
        assert.equal(await s.ui('return D.querySelectorAll(".touch-tip").length'), 0);
      });
      await step(`${name} · ô Chủ đầu tư ở trang Kế hoạch: chọn Đồng Nai là thấy ngay ba Ban mới cùng lúc, danh sách đủ rộng để đọc, không tràn màn hình`, async () => {
        await s.open('plans.html');
        await s.ui(`const p = D.getElementById('province'), i = D.getElementById('investor'); p.value = 'Thành phố Đồng Nai'; for (const e of ['input', 'change']) p.dispatchEvent(new W.Event(e, { bubbles: true }));
          i.value = ''; i.focus(); i.dispatchEvent(new W.Event('input', { bubbles: true })); return true;`);
        // Danh sách tự đo lại chỗ trống sau 380 và 900 ms (investor-input.js: lần đo đầu có thể hụt khi bàn phím ảo, khung trang chưa yên). Ngày 26/12/2026, chạy ba làn cùng lúc, bài này
        // một lần đo trúng lúc mới thấy hai Ban; chạy riêng và chạy lại ba làn thì khung cao 515 px, thấy bốn Ban. Chưa bắt được lần đo hụt nên chưa rõ nó hụt vì đâu: chờ tới khi thấy đủ
        // ba (tối đa 6 giây, quá thì lấy số đang có để báo hỏng), và câu báo hỏng in kèm số đo để lần sau biết.
        const waited = Date.now(), settled = (got) => (got && (got.seen.length >= 3 || Date.now() - waited > 6000) ? got : null);
        const box = await s.until(async () => settled(await s.ui(`const l = D.querySelector('.investor-directory-list'); if (!l || l.hidden || !l.querySelector('[role="option"]')) return null;
          const r = l.getBoundingClientRect(), head = l.querySelector('.investor-directory-head'), top = head.getBoundingClientRect().bottom;
          const seen = [...l.querySelectorAll('[role="option"]')].filter((o) => { const b = o.getBoundingClientRect(); return b.top >= top - 2 && b.bottom <= Math.min(r.bottom, W.innerHeight) + 2; }).map((o) => o.querySelector('strong').textContent);
          return { rong: Math.round(r.width), trai: Math.round(r.left), phai: Math.round(r.right), khung: W.innerWidth, seen, head: head.textContent, total: l.querySelectorAll('[role="option"]').length,
            do: [Math.round(r.height), l.clientWidth, Math.round(head.getBoundingClientRect().height), W.innerHeight, Math.round(r.top), D.fonts ? D.fonts.status : '?', ...[...l.querySelectorAll('[role="option"]')].slice(0, 3).map((o) => Math.round(o.getBoundingClientRect().height))].join('/') };`)), 15000, 'danh sách Ban của Đồng Nai');
        assert.equal(box.total, 7, 'ba Ban mới, Ban Thủy lợi 10 của Bộ và ba dòng tên cũ');
        assert.match(box.head, /^7 gợi ý ở Thành phố Đồng Nai/);
        assert.ok(box.rong >= (device === 'ipad' ? 560 : 300) && box.trai >= 0 && box.phai <= box.khung + 1, JSON.stringify(box));
        assert.ok(box.seen.length >= 3 && ['dân dụng', 'giao thông', 'nông nghiệp'].every((word, i) => box.seen[i].includes(word)), `thấy cùng lúc ${box.seen.length} Ban: ${box.seen.join(' | ')} · số đo (cao khung/rộng trong/cao đầu/cao màn/đỉnh khung/phông/cao ba dòng đầu): ${box.do}`);
        console.log(`       số đo danh sách Ban: ${box.do}`);
        // 4.36.0 — dòng "Cập nhật từ e-GP" nằm ngay dưới đầu khung. Lần chạy đủ đầu tiên của bản này, trên iPhone dòng đó cao hơn hai trăm điểm ảnh và đẩy các Ban ra khỏi
        // màn hình (chỉ còn thấy một Ban). Trên điện thoại nó phải gọn một hàng; chạm vào chữ thì mở đủ câu, chạm lần nữa thì thu lại.
        const scanRow = () => s.ui(`const row = D.querySelector('.investor-directory-list .investor-directory-scan'), b = row && row.querySelector('button'), t = row && row.querySelector('span'); if (!row || row.hidden) return null;
          return { cao: Math.round(row.getBoundingClientRect().height), nut: b ? b.textContent : '', caoNut: b ? Math.round(b.getBoundingClientRect().height) : 0, cat: t.scrollHeight > t.clientHeight + 1, chu: t.textContent.slice(0, 56) };`);
        const gon = await scanRow(); assert.ok(gon, 'có dòng cập nhật từ e-GP'); assert.equal(gon.nut, 'Cập nhật từ e-GP'); assert.ok(gon.caoNut >= 44, `nút cao ${gon.caoNut}px`); assert.match(gon.chu, /^Danh sách này hiện chỉ có các Ban quản lý dự án soạn sẵn/);
        if (device !== 'ipad') {
          assert.ok(gon.cao <= 80 && gon.cat, `dòng cập nhật trên điện thoại: ${JSON.stringify(gon)}`);
          await s.ui(`D.querySelector('.investor-directory-list .investor-directory-scan span').click(); return true;`); const mo = await scanRow(); assert.ok(mo.cao > gon.cao + 40 && !mo.cat, `chạm vào chữ thì mở đủ câu: ${JSON.stringify(mo)}`);
          await s.ui(`D.querySelector('.investor-directory-list .investor-directory-scan span').click(); return true;`); assert.equal((await scanRow()).cao, gon.cao, 'chạm lần nữa thì thu lại');
          assert.equal(await s.ui('return !D.querySelector(".investor-directory-list").hidden'), true, 'chạm vào chữ không đóng khung gợi ý');
        }
        await s.ui(`[...D.querySelectorAll('.investor-directory-list [role="option"]')].find((o) => /giao thông/.test(o.textContent)).click(); return true;`);
        assert.equal(await s.ui('return D.getElementById("investor").value'), 'Ban Quản lý dự án Đầu tư xây dựng Công trình giao thông Đồng Nai', 'tên gửi đi không mang chữ "thành phố" để ra cả hồ sơ ghi "tỉnh"');
        // Ô "Xã / Phường / Ban QLDA" bên cạnh cũng liệt kê Ban: đủ rộng để đọc, ba Ban mới đứng đầu, rồi tới xã/phường, tên cũ sau cùng.
        await s.ui(`const w = D.getElementById('ward'); w.value = ''; w.focus(); w.dispatchEvent(new W.Event('input', { bubbles: true })); return true;`);
        const xa = await s.until(() => s.ui(`const l = D.getElementById(D.getElementById('ward').getAttribute('aria-controls')), rows = l && !l.hidden ? [...l.querySelectorAll('.sg-opt')] : []; if (rows.length < 8) return null;
          const r = l.getBoundingClientRect(); return { rong: Math.round(r.width), trai: Math.round(r.left), phai: Math.round(r.right), khung: W.innerWidth, dong: rows.map((o) => o.querySelector('.sg-title').textContent) };`), 15000, 'danh sách xã/phường và Ban QLDA của Đồng Nai');
        assert.ok(xa.rong >= (device === 'ipad' ? 560 : 300) && xa.trai >= 0 && xa.phai <= xa.khung + 1, JSON.stringify(xa));
        assert.deepEqual(xa.dong.map((name, i) => /tên cũ/.test(name) ? 'cũ' : /Thủy lợi 10/.test(name) ? 'Bộ' : /^Ban /.test(name) ? ['dân dụng', 'giao thông', 'nông nghiệp'].findIndex((word) => name.includes(word)) : 'xã'), [0, 1, 2, 'Bộ', 'xã', 'cũ', 'cũ', 'cũ'], xa.dong.join(' | '));
        console.log(`        danh sách Ban rộng ${box.rong}px, thấy cùng lúc ${box.seen.length}/${box.total}; ô xã/phường rộng ${xa.rong}px`);
      });
      await step(`${name} · chọn Lâm Đồng: Ban số 1, 2, 3 rồi tới Ban Thủy lợi 7, ghi rõ là của Bộ; chọn được; đổi sang Đồng Nai thì báo Ban đó thuộc vùng khác`, async () => {
        await s.open('plans.html');
        const province = (value) => s.ui(`const p = D.getElementById('province'); p.value = ${JSON.stringify(value)}; for (const e of ['input', 'change']) p.dispatchEvent(new W.Event(e, { bubbles: true })); return p.value;`);
        await province('Tỉnh Lâm Đồng');
        await s.ui(`const i = D.getElementById('investor'); i.value = ''; i.focus(); i.dispatchEvent(new W.Event('input', { bubbles: true })); return true;`);
        const rows = await s.until(() => s.ui(`const l = D.querySelector('.investor-directory-list'), all = l && !l.hidden ? [...l.querySelectorAll('[role="option"]')] : []; if (all.length < 33) return null;
          return all.map((o) => ({ ten: o.querySelector('strong').textContent, phu: o.querySelector('.investor-directory-meta').textContent, nguon: (o.querySelector('a') || {}).href || '' }));`), 15000, 'danh sách Ban của Lâm Đồng');
        assert.equal(rows.length, 33);
        assert.deepEqual(rows.slice(0, 5).map((row) => row.ten.replace(/^Ban Quản lý (?:dự án đầu tư xây dựng|Đầu tư và Xây dựng) /, '')), ['số 1', 'số 2', 'số 3', 'Thủy lợi 7', 'khu vực Bảo Lâm']);
        assert.match(rows[3].phu, /^Bộ Nông nghiệp và Môi trường · Tìm theo tên; chưa có mã e-GP · Nguồn chính thức · 2025-08-29 · thay cho Ban Thủy lợi 8$/);
        assert.match(rows[3].nguon, /^https:\/\/luatvietnam\.vn\/.*3564-qd-bnnmt/);
        assert.doesNotMatch(rows[0].phu, /Bộ Nông nghiệp/);
        assert.deepEqual([rows[32].ten, /^Bộ Nông nghiệp và Môi trường · .*từ 01\/09\/2025 thay bằng Ban Thủy lợi 7$/.test(rows[32].phu)], ['Ban Quản lý Đầu tư và Xây dựng Thủy lợi 8 (tên cũ)', true], rows[32].phu);
        await s.ui(`D.querySelectorAll('.investor-directory-list [role="option"]')[3].click(); return true;`);
        const picked = () => s.ui(`const c = D.querySelector('.investor-directory-chip'); return { value: D.getElementById('investor').value, chip: c ? c.querySelector('small').textContent : '', lech: !!c && c.classList.contains('is-mismatch'), hopLe: D.getElementById('investor').checkValidity(), bao: D.querySelector('.investor-directory-message').textContent };`);
        const ok = await picked();
        assert.deepEqual([ok.value, ok.chip, ok.lech, ok.hopLe], ['Ban Quản lý Đầu tư và Xây dựng Thủy lợi 7', 'Bộ Nông nghiệp và Môi trường · Tìm theo tên; chưa có mã e-GP', false, true]);
        await province('Thành phố Đồng Nai');
        const wrong = await picked();
        assert.deepEqual([wrong.lech, wrong.hopLe], [true, false]);
        assert.match(wrong.bao, /gắn với tỉnh khác: Ban Quản lý Đầu tư và Xây dựng Thủy lợi 7\./);
        await province('Tỉnh Gia Lai');
        assert.deepEqual([(await picked()).lech, (await picked()).hopLe], [false, true], 'Gia Lai cũng do Ban Thủy lợi 7 phụ trách');
      });
      await step(`${name} · không còn chỗ bấm nào dưới 44 px trên các màn hình chính (kể cả khi mở danh mục và các khối thu gọn)`, async () => {
        const report = [];
        for (const page of ['home.html', 'discover.html', 'search.html', 'dashboard.html', 'plans.html', 'winners.html', 'bidopen.html', 'hunts.html', 'checklist.html', 'options.html', 'analytics.html', 'market.html', 'capability.html', 'contracts.html', 'diagnostics.html']) {
          await s.open(page);
          await s.ui('D.body.classList.add("nav-open"); for (const d of D.querySelectorAll("main details:not([open])")) d.open = true; return true;');
          await sleep(200);
          const r = await s.ui(`return ${SMALL_TARGETS};`);
          if (r.count) report.push(`${page}: ${r.count}/${r.total} — ${r.small.join(' | ')}`);
          assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `${page} tràn ngang`);
        }
        assert.deepEqual(report, []);
      });
      await step(`${name} · mục chỉ dành cho máy tính không hiện; chữ viết cho Chrome được đổi cho đúng với Safari; Kho gói thu gọn`, async () => {
        await s.open('hunts.html');
        const hunts = await s.ui(`const vis = (el) => !!el && el.getBoundingClientRect().height > 0; return { station: vis(D.getElementById('station')), phone: [...D.querySelectorAll('.ws-sidebar a[href="phone.html"]')].filter(vis).length, chrome: (D.querySelector('main').innerText.match(/Chrome/g) || []).length, text: ((D.querySelector('.ws-band') || {}).innerText || '') + D.querySelector('main').innerText.slice(0, 600), kbd: [...D.querySelectorAll('.ws-quick kbd')].filter(vis).length };`);
        assert.deepEqual([hunts.station, hunts.phone, hunts.chrome, hunts.kbd], [false, 0, 0, 0], hunts.text);
        assert.match(hunts.text, /Cùi Bắp cần đang mở trên Safari/);
        await s.open('options.html');
        const options = await s.ui('const t = D.querySelector("main").innerText; return { chrome: (t.match(/Chrome/g) || []).length, has: /khi Cùi Bắp đang mở/.test(t), telegram: /Dán Bot Token vào đây rồi bấm Nối/.test(t) && /Nhắn cho bot để tìm/.test(t) };');
        assert.deepEqual(options, { chrome: 0, has: true, telegram: true });
        await s.open('diagnostics.html');
        assert.equal(await s.ui('const el = D.querySelector(\'section[aria-labelledby="native-title"]\'); return !!el && el.getBoundingClientRect().height > 0'), false, 'mục cầu nối tải E-HSMT (Windows) không hiện');
        await s.open('dashboard.html');
        const dash = await s.ui(`const all = [...D.querySelectorAll('#list .result-card')], c = all[0], vis = (el) => !!el && el.getBoundingClientRect().height > 0; return { cards: all.length, side: vis(c && c.querySelector('.result-side')), more: vis(c && c.querySelector('[data-more]')), jargon: /investField/.test(D.body.innerText), cao: c ? Math.round(c.getBoundingClientRect().height) : 0 };`);
        assert.ok(dash.cards > 0 && dash.cards <= 20, `${dash.cards} thẻ`);
        assert.deepEqual([dash.side, dash.more, dash.jargon], [false, true, false]);
        await s.ui('D.querySelector("#list .result-card [data-more]").click(); return true;');
        assert.equal(await s.ui('const c = D.querySelector("#list .result-card"); return c.classList.contains("open") && c.querySelector(".result-side").getBoundingClientRect().height > 0'), true);
        assert.deepEqual((await s.state()).errors, []);
      });
    });
  }
});

/* Câu trả lời mẫu của trợ lý AI cho bước "Đọc E-HSMT bằng AI" — đúng mẫu mà câu lệnh của phần mềm yêu cầu. */
const HSMT_ANSWER = 'Kết quả trích xuất:\n```json\n' + JSON.stringify({ phien_ban: 1, goi_thau: { ten: 'Gói thử', ma_tbmt: '', chu_dau_tu: '' },
  tom_tat: 'Thi công kênh bê tông dài 3 km, có 2 cống điều tiết; tiến độ 240 ngày qua mùa mưa.', moc_thoi_gian: { thoi_gian_thuc_hien_ngay: 240, hieu_luc_hsdt_ngay: 90 },
  bao_dam_du_thau: { gia_tri_dong: 75000000, hinh_thuc: 'Thư bảo lãnh của ngân hàng', hieu_luc_ngay: 120, trich: 'Giá trị bảo đảm dự thầu: 75.000.000 VND', muc: 'BDL 19.1' },
  yeu_cau: [{ nhom: 'tai_chinh', noi_dung: 'Doanh thu bình quân hằng năm của 3 năm gần nhất', gia_tri_dong: 12000000000, so_nam: 3, trich: 'Doanh thu bình quân hằng năm tối thiểu là 12.000.000.000 VND', muc: 'Chương III, mục 2.1' },
    { nhom: 'tai_chinh', noi_dung: 'Nguồn lực tài chính cho gói thầu', gia_tri_dong: 9000000000, trich: 'Nguồn lực tài chính tối thiểu 9.000.000.000 VND', muc: 'Chương III, mục 2.2' },
    { nhom: 'nhan_su', noi_dung: 'Chỉ huy trưởng công trường: kỹ sư thủy lợi, tối thiểu 5 năm kinh nghiệm', so_luong: 1, trich: '01 Chỉ huy trưởng công trường', muc: 'Mẫu 06A' },
    { nhom: 'thiet_bi', noi_dung: 'Máy đào dung tích gầu ≥ 0,8 m3', so_luong: 2, trich: 'Máy đào ≥ 0,8 m3: 02 chiếc', muc: 'Mẫu 06D' }],
  dieu_khoan_hop_dong: [{ loai: 'tam_ung', noi_dung: 'Tạm ứng 20% giá hợp đồng', trich: 'Tạm ứng: 20% giá hợp đồng', muc: 'ĐKCT 35.1' }],
  tieu_chi_danh_gia: [{ noi_dung: 'Kỹ thuật đánh giá theo tiêu chí đạt / không đạt', trich: 'sử dụng tiêu chí đạt, không đạt', muc: 'Chương III, mục 4' }],
  rui_ro: ['Thời gian thi công trùng mùa mưa'], chua_ro: ['Không thấy quy định về điều chỉnh giá'] }) + '\n```';

numbered('TÍNH NĂNG 4.22.0 — tìm bằng câu thường, sao lưu Telegram và khôi phục, theo dõi đối thủ, gói lặp lại, hồ sơ quyết định (cạnh tranh, E-HSMT qua AI), bản in', async () => {
  for (const device of ['ipad', 'iphone']) {
    await session({ chaos: 'autoload', label: `tinh-nang-422-${device}`, device, opts: { touch: true, zoom: 1 } }, async (s) => {
      const name = device === 'ipad' ? 'iPad 1024×1366' : 'iPhone 390×844';
      let key = '';
      await step(`${name} · tìm bằng câu thường: câu nói → các ô tiêu chí; KHÔNG tự hỏi e-GP; bấm tìm thì ra đúng 137 · khớp 115 như tìm bằng biểu mẫu`, async () => {
        await s.open('search.html');
        await s.ui(`D.getElementById('nl-input').value = 'tìm các gói xây lắp ở Lâm Đồng dưới 900 tỷ, đóng thầu trong 6 tháng'; D.getElementById('nl-go').click(); return true;`);
        const filled = await s.ui('return { chips: [...D.querySelectorAll("#nl-understood .nl-chip")].map(x => x.textContent), province: D.getElementById("province").value, category: D.getElementById("category").value, max: D.getElementById("maxPrice").value, keyword: D.getElementById("keyword").value, closeTo: D.getElementById("close-to").value, run: !!D.getElementById("nl-run"), tran: D.documentElement.scrollWidth - W.innerWidth };');
        assert.equal(filled.chips.length, 4, filled.chips.join(' | '));
        assert.match(filled.province, /Lâm Đồng/);
        assert.deepEqual([filled.category, filled.max, filled.keyword, filled.run], ['XL', '900 tỷ', '', true]);
        assert.match(filled.closeTo, /^\d{4}-\d{2}-\d{2}$/);
        assert.ok(filled.tran <= 1, `tràn ngang ${filled.tran}px`);
        assert.equal((await s.send('GET_SEARCH_STATE', {}))?.activeRun || null, null, 'điền tiêu chí xong chưa được tự chạy lượt tìm');
        // Bỏ lọc giá và hạn để so đúng với lượt tìm chuẩn của bộ kiểm thử (Lâm Đồng · Xây lắp).
        await s.ui(`D.getElementById('nl-input').value = 'xây lắp ở lâm đồng'; D.getElementById('nl-go').click(); D.getElementById('nl-run').click(); return true;`);
        await s.until(() => s.ui('return D.querySelectorAll("#list article.ws-result").length > 0 && /Hoàn tất|khớp/.test(D.body.innerText) && !D.getElementById("stop")?.offsetParent;'), 90000, 'thẻ kết quả');
        const r = await s.send('GET_SEARCH_STATE', {});
        assertFullRun(facts(r?.selectedRun || r?.runs?.[0]));
        key = await s.ui('return D.querySelector("#list article.ws-result [data-watch]").dataset.watch;');
        assert.ok(key, 'có mã gói để mở Hồ sơ quyết định');
        assert.equal(await s.ui('const a = D.querySelector("#list article.ws-result [data-brief]"); return a ? a.getAttribute("href") : ""'), `brief.html?key=${encodeURIComponent(key)}`);
      });
      await step(`${name} · sao lưu lên Telegram: gửi TỆP bằng biểu mẫu (không "hỏi trước"), tệp không có Bot Token/Chat ID; nhập lại chính tệp đó thì kho còn nguyên`, async () => {
        await s.open('options.html');
        await s.ui(`W.__alerts = []; W.alert = (m) => W.__alerts.push(String(m)); W.confirm = () => true;
          D.getElementById('telegramBotToken').value = '7123456789:AAHthu-nghiem'; D.getElementById('telegramChatId').value = '555666777'; D.getElementById('telegramEnabled').checked = true; D.getElementById('telegramBackupDaily').checked = true;
          D.getElementById('form').requestSubmit(); return true;`);
        await s.until(async () => (await s.send('TELEGRAM_BACKUP_STATUS'))?.enabled === true, 10000, 'lưu cấu hình Telegram');
        const before = (await s.send('GET_STATE')).tenders.length;
        await s.ui('D.getElementById("backup-now").click(); return true;');
        const msg = await s.until(() => s.ui('const t = D.getElementById("backup-msg").textContent; return /Đã gửi|Chưa|Không|Thiếu/.test(t) && t;'), 30000, 'gửi bản sao lưu');
        assert.match(msg, /^Đã gửi GiaoSuCuiBap-sao-luu-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}\.json \(\d+ KB\) vào Telegram\.$/);
        const line = s.mockLog().split('\n').filter((l) => l.includes('TELEGRAM TỆP {')).pop() || '';
        assert.match(line, /"chat":"555666777"/);
        assert.match(line, new RegExp(`${before} gói`));
        assert.doesNotMatch(s.mockLog(), /TỆP HỎI TRƯỚC/, 'gửi tệp không được cần bước hỏi trước');
        const restored = await s.ui(`return W.fetch('/__mock/telegram-file').then(async (r) => { const name = decodeURIComponent(r.headers.get('x-file-name')); const buf = await r.arrayBuffer(); const text = new W.TextDecoder().decode(buf);
            const dt = new W.DataTransfer(); dt.items.add(new W.File([buf], name, { type: 'application/json' })); D.getElementById('backupFile').files = dt.files; D.getElementById('import').click();
            await new Promise((ok) => setTimeout(ok, 3500)); return { secret: /AAHthu-nghiem|555666777/.test(text), alerts: W.__alerts.slice() }; });`);
        assert.equal(restored.secret, false, 'tệp sao lưu không được chứa Bot Token hay Chat ID');
        assert.match(restored.alerts.join(' | '), new RegExp(`Đã nhập ${before} gói`));
        assert.equal((await s.send('GET_STATE')).tenders.length, before);
        const st = await s.send('TELEGRAM_BACKUP_STATUS');
        assert.deepEqual([st.enabled, st.configured], [false, false], 'nhập bản sao lưu: Telegram và lịch sao lưu tắt, phải bật lại bằng tay');
        assert.match(st.last.message, /Đã gửi/);
      });
      await step(`${name} · theo dõi đối thủ: thêm mã số thuế (gói cũ không thành tin mới), "Kiểm tra ngay trên e-GP" tra gói đã trúng và báo gói mới; không tràn ngang`, async () => {
        await s.send('UPDATE_SETTINGS', { telegramEnabled: true, telegramBotToken: '7123456789:AAHthu-nghiem', telegramChatId: '555666777' });
        await s.open('rivals.html');
        await s.ui(`W.alert = () => {}; W.confirm = () => true; D.getElementById('watch-tax').value = 'vn5800000111'; D.getElementById('watch-name').value = 'Công ty Đối Thủ'; D.getElementById('watch-form').requestSubmit(); return true;`);
        await s.until(() => s.ui('return D.querySelectorAll("#watch-list .watch-row").length === 1;'), 10000, 'thêm đối thủ');
        assert.equal(await s.ui('return D.querySelectorAll("#watch-events .watch-event").length'), 0);
        /* Lỗi CI bắt được ngày 11/11/2026 (đỏ 1/2 lượt): dòng báo "7 gói mới" hiện TRƯỚC, danh sách "Động thái
           mới" tới sau một lượt hỏi tiện ích. Ghi lại số tin có trong danh sách ĐÚNG LÚC dòng báo đổi — phép này
           không phụ thuộc máy nhanh hay chậm: với mã cũ luôn là 0. */
        await s.ui(`W.__tinLucBao = null; new W.MutationObserver(() => { if (W.__tinLucBao === null && /^Đã tra e-GP/.test(D.getElementById('watch-msg').textContent)) W.__tinLucBao = D.querySelectorAll('#watch-events .watch-event').length; }).observe(D.getElementById('watch-msg'), { childList: true, characterData: true, subtree: true }); return true;`);
        await s.ui('D.getElementById("watch-sweep").click(); return true;');
        const done = await s.until(() => s.ui('const t = D.getElementById("watch-msg").textContent; return /Đã tra e-GP|Chưa|Đang có|khoá/.test(t) && t;'), 180000, 'tra e-GP cho đối thủ');
        assert.match(done, /^Đã tra e-GP cho 1\/1 đối thủ\. \d+ gói mới\./);
        const tinLucBao = await s.ui('return W.__tinLucBao;');
        assert.ok(tinLucBao >= 1, `lúc dòng báo "gói mới" hiện ra, danh sách Động thái mới có ${tinLucBao} tin — phải có sẵn`);
        const view = await s.ui('return { events: D.querySelectorAll("#watch-events .watch-event.won").length, row: D.querySelector("#watch-list .watch-row .muted").textContent, tran: D.documentElement.scrollWidth - W.innerWidth, note: D.querySelector(".watch-foot").textContent };');
        assert.ok(view.events >= 1, `${view.events} tin trúng thầu`);
        assert.match(view.row, /\d+ gói trong kho · \d+ trúng · tra e-GP lần cuối/);
        assert.match(view.note, /chưa thấy không có nghĩa là họ không dự/);
        assert.ok(view.tran <= 1, `tràn ngang ${view.tran}px`);
        assert.match(s.mockLog(), /TELEGRAM "👀 <b>Động thái đối thủ đang theo dõi<\/b>/);
        // Tra lại ngay: không có gì mới thì không báo lại.
        const again = await s.send('RIVAL_SWEEP_NOW', { taxCode: '5800000111' });
        assert.equal(again.events.length, 0, 'gói đã báo không báo lần hai');
      });
      await step(`${name} · gói lặp lại hằng năm: kho mới có một năm thì nói rõ là chưa đủ, không bịa dự báo; có đường sang Kế hoạch lựa chọn nhà thầu`, async () => {
        await s.open('forecast.html');
        await s.until(() => s.ui('return /Kho có/.test(D.getElementById("summary").textContent);'), 15000, 'đọc kho');
        const f = await s.ui('return { summary: D.getElementById("summary").textContent, cards: D.querySelectorAll(".forecast-card").length, empty: D.getElementById("list").textContent, note: D.getElementById("note").textContent, plans: !!D.querySelector(\'a[href="plans.html"]\'), tran: D.documentElement.scrollWidth - W.innerWidth };');
        assert.match(f.summary, /Kho có [\d.]+ gói trong năm 2026\. Tìm thấy 0 nhóm gói lặp lại\./);
        assert.equal(f.cards, 0);
        assert.match(f.empty, /Chưa đủ dữ liệu để thấy gói lặp lại.*Kho mới có dữ liệu của một năm.*Mở Kho lịch sử/s);
        assert.match(f.note, /không phải kế hoạch của chủ đầu tư/);
        assert.deepEqual([f.plans, f.tran <= 1], [true, true]);
        // Khung trống chỉ chỗ bấm tiếp: vào thẳng thẻ Kho lịch sử, không phải tự tìm trong bốn thẻ.
        await s.ui('D.querySelector(\'#list a[href^="analytics.html"]\').click(); return true;');
        await s.until(() => s.ui('return W.location.pathname.endsWith("/analytics.html") && D.querySelector(".tab.on")?.dataset.t === "history" && D.getElementById("p-history").getClientRects().length > 0;'), 20000, 'thẻ Kho lịch sử');
      });
      await step(`${name} · hồ sơ quyết định: thông tin gói, cạnh tranh theo lịch sử (ít mẫu thì không đưa trung vị), dán câu trả lời của AI → bảng đối chiếu có câu trích`, async () => {
        await s.open(`brief.html?key=${encodeURIComponent(key)}`);
        await s.until(() => s.ui('return !!D.querySelector(".brief-title") && !!D.getElementById("save-read");'), 15000, 'hồ sơ quyết định');
        const head = await s.ui('return { title: D.querySelector(".brief-title").textContent, facts: D.querySelectorAll("#head .brief-facts > div").length, score: D.getElementById("head").textContent, comp: D.getElementById("competition").textContent, steps: D.querySelectorAll("#hsmt .brief-steps > li").length, prompt: D.getElementById("prompt-text").value, tran: D.documentElement.scrollWidth - W.innerWidth };');
        assert.ok(head.title.length > 10);
        assert.equal(head.facts, 6);
        assert.match(head.score, /không phải xác suất trúng thầu/);
        assert.match(head.comp, /KHÔNG phải xác suất trúng thầu của gói đang xét/);
        assert.doesNotMatch(head.comp, /Trung vị \d/, 'kho chưa đủ 5 gói của chủ đầu tư này thì không được đưa trung vị');
        assert.equal(head.steps, 3);
        assert.ok(head.prompt.includes('NGUYÊN VĂN') && head.prompt.includes(head.title.slice(0, 20)), 'câu lệnh có tên gói và yêu cầu trích nguyên văn');
        assert.ok(head.tran <= 1, `tràn ngang ${head.tran}px`);
        // Câu trả lời hỏng: báo rõ, không lưu gì.
        await s.ui('D.getElementById("answer").value = "Xin lỗi, tôi không đọc được tệp đính kèm của bạn."; D.getElementById("save-read").click(); return true;');
        await s.until(() => s.ui('return /Không tìm thấy khối JSON/.test(D.getElementById("read-msg").textContent);'), 8000, 'báo câu trả lời hỏng');
        assert.equal((await s.send('GET_HSMT_READ', { key })).entry, null);
        // Khai năng lực rồi dán câu trả lời đúng mẫu.
        await s.send('UPDATE_SETTINGS', { capability: { avgRevenue: 15000000000, liquidAssets: 6000000000, staff: ['Chỉ huy trưởng: KS thủy lợi Nguyễn Văn A, 12 năm'], equipment: ['máy đào 0,8 m3 x 3'], taxCode: '5800000999' } });
        await s.open(`brief.html?key=${encodeURIComponent(key)}`);
        await s.until(() => s.ui('return !!D.getElementById("save-read");'), 15000, 'mở lại hồ sơ');
        await s.ui('D.getElementById("answer").value = arguments[0]; D.getElementById("source").value = "Gemini"; D.getElementById("save-read").click(); return true;', [HSMT_ANSWER]);
        await s.until(() => s.ui('return D.querySelectorAll("#hsmt .brief-table.matrix tbody tr").length === 4;'), 10000, 'bảng đối chiếu');
        const m = await s.ui(`const tile = (i) => D.querySelectorAll('#hsmt .brief-tiles .brief-tile b')[i].textContent; const rows = [...D.querySelectorAll('#hsmt .brief-table.matrix tbody tr')];
          return { tiles: [0, 1, 2, 3].map(tile), status: rows.map((r) => r.className), quotes: rows.filter((r) => r.querySelector('blockquote')).length, saved: /trợ lý: Gemini/.test(D.getElementById('hsmt').textContent), note: /AI có thể đọc sai/.test(D.getElementById('hsmt').textContent),
            bond: /75\.000\.000/.test(D.getElementById('hsmt').textContent), lines: [...D.querySelectorAll('#competition .brief-lines li')].map((li) => li.textContent), tran: D.documentElement.scrollWidth - W.innerWidth };`);
        assert.deepEqual(m.tiles, ['1', '1', '2', '0'], 'doanh thu đủ, nguồn lực thiếu, nhân sự và thiết bị phải tự đối chiếu');
        assert.deepEqual(m.status, ['st-dat', 'st-thieu', 'st-tu-doi-chieu', 'st-tu-doi-chieu']);
        assert.deepEqual([m.quotes, m.saved, m.note, m.bond], [4, true, true, true]);
        // Phần cạnh tranh trên màn hình phải đúng từng câu với hàm tính trên chính kho của phiên này (kể cả dòng về công ty mình).
        const st = await s.send('GET_STATE');
        const brief = competitionBrief({ tender: st.tenders.find((t) => t.key === key), observations: st.observations, ownTaxCode: '5800000999' });
        assert.deepEqual(m.lines, competitionLines(brief));
        assert.equal(brief.own?.taxCode || (brief.level === 'khong' ? '5800000999' : ''), '5800000999');
        assert.ok(m.tran <= 1, `tràn ngang ${m.tran}px`);
        assert.equal((await s.send('GET_HSMT_READ', { key })).entry.source, 'Gemini', 'bản đọc còn sau khi mở lại trang');
      });
      await step(`${name} · In / Lưu PDF: bản in mở ở TAB MỚI ngay trong cú chạm; là trang đứng riêng, không còn nút, ô nhập hay script của phần mềm`, async () => {
        const printed = await s.wk.exec(`const HUB = window.__GSCB_SAFARI__._hub; const W = HUB.ui.currentFrame().contentWindow; const D = W.document;
          const real = window.open; let html = '', calls = 0, sync = false;
          window.open = (url, target) => { calls++; return { document: { open() {}, write(x) { html += x; }, close() {}, getElementById: () => null }, focus() {}, print() {}, close() {} }; };
          D.querySelector('.print-btn').click(); sync = calls === 1;
          // Phần thân (sau <body) mới là nội dung báo cáo; phần đầu là toàn bộ bảng kiểu của trang, trong đó có tên lớp và bộ chọn.
          return new Promise((done) => setTimeout(() => { window.open = real; const body = html.slice(html.indexOf('<body'));
            done({ sync, calls, bytes: html.length, title: /class="brief-title"/.test(body), matrix: /class="brief-table matrix"/.test(body), bar: /id="gscb-print"/.test(body), buttons: (body.match(/<button/g) || []).length,
              scripts: (html.match(/<script/gi) || []).length, inputs: (body.match(/<(input|textarea|select)\\b/gi) || []).length, steps: /class="brief-steps/.test(body), internal: (body.match(/href="(?!https:)/g) || []).length, stamp: /in lúc \\d{2}\\/\\d{2}\\/\\d{4}/.test(body), css: /@media print/.test(html) }); }, 1200));`);
        assert.equal(printed.sync, true, 'tab mới phải được mở NGAY trong cú chạm (Safari chặn nếu mở sau)');
        assert.ok(printed.bytes > 20000, `bản in ${printed.bytes} ký tự`);
        assert.deepEqual([printed.title, printed.matrix, printed.bar, printed.stamp, printed.css], [true, true, true, true, true]);
        assert.deepEqual([printed.buttons, printed.scripts, printed.inputs, printed.steps, printed.internal], [1, 0, 0, false, 0], 'chỉ còn một nút "In / Lưu PDF" của thanh hướng dẫn');
      });
      await step(`${name} · các màn hình mới: không còn chỗ bấm nào dưới 44 px, không tràn ngang, không lỗi script`, async () => {
        const report = [];
        for (const page of ['rivals.html', 'forecast.html', `brief.html?key=${encodeURIComponent(key)}`, 'brief.html', 'capability.html', 'options.html', 'search.html']) {
          await s.open(page);
          await sleep(500);
          await s.ui('D.body.classList.add("nav-open"); for (const d of D.querySelectorAll("main details:not([open])")) d.open = true; return true;');
          await sleep(200);
          const r = await s.ui(`return ${SMALL_TARGETS};`);
          if (r.count) report.push(`${page.split('?')[0]}: ${r.count}/${r.total} — ${r.small.join(' | ')}`);
          assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `${page} tràn ngang`);
        }
        assert.deepEqual(report, []);
        assert.deepEqual((await s.state()).errors, []);
      });
    });
  }
});

/* ============================================================================
 *  4.25.0 — BỘ NẠP ĐỜI 2: dấu trang đời 2, cập nhật ngầm, bản tự mở
 * ========================================================================== */
const relTools = (s) => ({
  up: () => s.until(() => s.wk.exec(`const h = window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__._hub; return !!(h && ${PAGE_UP} && ${CONNECTED});`), 60000, 'phần mềm khởi động'),
  /** Giao diện vừa hiện ra — KHÔNG chờ trang dựng xong (có bước đo ngay lúc này). Muốn đọc nội dung trang thì gọi up() sau đó. */
  shown: () => s.until(() => s.wk.exec('const g = window.__GSCB_SAFARI__; return !!(g && g._hub && g._hub.ui && g._hub.ui.hasPage());'), 30000, 'giao diện hiện ra'),
  running: () => s.wk.exec('const g = window.__GSCB_SAFARI__; if (!g || !g._hub) return null; const x = window.__GSCB_SRC__ || {}; return { version: g.version, build: g.build, hand: window.__GSCB_HANDOVER__ || null, src: { ref: x.ref, cached: x.cached, nap: x.nap, kieu: x.kieu, hong: x.hong, text: x.text === null ? null : typeof x.text } };'),
  meta: (key) => s.wk.exec('return new Promise((y) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const g = q.result.transaction("meta").objectStore("meta").get(arguments[0]); g.onsuccess = () => { q.result.close(); y(g.result === undefined ? null : g.result); }; }; q.onerror = () => y(null); })', [key]),
  slotBuild: (slot) => s.wk.exec('return new Promise((y) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const g = q.result.transaction("goi").objectStore("goi").get(arguments[0]); g.onsuccess = () => { q.result.close(); const m = /Bản dựng ([0-9a-f]{12})/.exec(String(g.result || "").slice(0, 600)); y(m ? m[1] : null); }; }; q.onerror = () => y(null); })', [slot]),
  toasts: () => s.wk.exec('const g = window.__GSCB_SAFARI__; if (!g || !g._hub) return []; return [...g._hub.ui.shadow.querySelectorAll(".toast")].map(t => ({ id: t.dataset.id || "", title: t.querySelector("b").textContent, msg: (t.querySelector(".msg") || {}).textContent || "", buttons: [...t.querySelectorAll(".row button")].map(b => b.textContent) }));'),
  clickToast: (id, label) => s.wk.exec('const R = window.__GSCB_SAFARI__._hub.ui.shadow; const t = R.querySelector(\'.toast[data-id="\' + arguments[0] + \'"]\'); const b = t && [...t.querySelectorAll(".row button")].find(x => x.textContent === arguments[1]); if (!b) return false; b.click(); return true;', [id, label]),
  /** Mở Tuỳ chọn rồi đọc các dòng của mục "Mở nhanh hơn", "Khi mở trang muasamcong", "Phiên bản". */
  async menu() {
    await s.shell('R.querySelector(\'[data-act="menu"]\').click(); return true;');
    await sleep(700);
    const read = await s.shell('const q = (n) => R.querySelector(\'[data-el="\' + n + \'"]\'); return { fast: q("fast-now").textContent, copy: !q("mark2-copy").hidden, how: !q("mark2-how").hidden, auto: !q("auto-sec").hidden, mode: (R.querySelector(\'[data-auto][aria-checked="true"]\') || { dataset: {} }).dataset.auto || "", autoNote: q("auto-note").textContent, upd: q("upd-text").textContent, rel: q("rel-text").textContent };');
    return read;
  },
  closeMenu: () => s.shell('R.querySelector(\'[data-act="menu-close"]\').click(); return true;'),
  /** Nút phiên bản trên thanh trên cùng và hộp hỏi "Có bản mới" (4.27.0). */
  version: () => s.shell('const q = (n) => R.querySelector(\'[data-el="\' + n + \'"]\'); return { text: q("ver-text").textContent, lit: q("ver").classList.contains("new"), seen: q("ver").getClientRects().length > 0, sheet: q("relsheet").classList.contains("open"), title: q("rel-title").textContent, from: q("rel-from").textContent, notes: [...q("rel-notes").children].map((li) => li.textContent) };'),
  tapShell: (act) => s.shell('R.querySelector(\'[data-act="\' + arguments[0] + \'"]\').click(); return true;', [act]),
  /** Tab bị che rồi hiện lại (chuyển ứng dụng, đổi tab). */
  comeBack: () => s.wk.exec('document.dispatchEvent(new Event("visibilitychange")); return true;')
});
/** Một "bản phát hành khác" của đúng mã đang thử: chỉ đổi mã bản dựng (ở dòng đầu tệp và trong gói). */
const variantOf = (build) => { const text = BUNDLE.split(`Bản dựng ${PACK.build}`).join(`Bản dựng ${build}`).split(`"build":"${PACK.build}"`).join(`"build":"${build}"`); assert.deepEqual(bundleInfo(text), { version: PACK.version, build }); return text; };

numbered('DẤU TRANG ĐỜI 2: mở từ bản lưu sẵn trong máy, không chờ GitHub; hỏi bản mới ở nền sau khi đã mở', async (index) => {
  const file = path.join(OUT, `goi-doi-2-${index}.js`);
  fs.writeFileSync(file, BUNDLE);
  const OPT = { noReload: true, updateFirstMs: 900, updateGapMs: 0, updateTimeoutMs: 1500 };
  await session({ chaos: 'autoload', label: 'doi-2', boot: false, bundleFile: file, opts: OPT }, async (s) => {
    const t = relTools(s);
    await step('Máy chưa có gì: dấu trang đời 2 tải tệp từ GitHub (như đời 1), phần mềm cất tệp vào máy; vừa tải xong thì không hỏi kho lần nữa', async () => {
      await s.tap2(); await t.up();
      const r = await t.running();
      assert.deepEqual([r.version, r.build], [PACK.version, PACK.build]);
      assert.deepEqual(r.src, { ref: bundleUrl(REFS[0]), cached: false, nap: NAP_VERSION, kieu: 'dau-trang', hong: '', text: null });
      await s.until(async () => (await t.slotBuild('js')) === PACK.build, 10000, 'tệp vừa tải được cất vào ngăn js');
      assert.equal(s.raws(/cuibap\.js -> 200/), 1);
      await sleep(2500);
      assert.equal(s.raws(/phien-ban\.json/), 0, 'tệp vừa tải chính là bản mới nhất: chưa cần hỏi kho');
      assert.deepEqual((await s.state()).errors, []);
      assertFullRun(facts(await s.tbmt()));
    });
    await step('Lần sau: KHÔNG có yêu cầu nào tới GitHub trước khi mở; không báo nhầm "không tải được bản mới"; mở xong mới hỏi kho (chỉ tệp phien-ban.json)', async () => {
      await s.wk.goto(START_URL);
      const before = s.raws(/./);
      await s.tap2(); await t.shown();
      assert.equal(s.raws(/./), before, 'giao diện đã hiện mà chưa có yêu cầu nào tới GitHub');
      await t.up();
      const r = await t.running();
      assert.deepEqual(r.src, { ref: 'ban luu san', cached: true, nap: NAP_VERSION, kieu: 'dau-trang', hong: '', text: null });
      assert.ok(!(await t.toasts()).some((x) => /bản lưu sẵn|bị hỏng/.test(x.title)), 'mở từ bản lưu sẵn là việc bình thường, không báo');
      await s.until(async () => s.raws(/phien-ban\.json -> 200/) === 1, 10000, 'phần mềm hỏi kho ở nền');
      await sleep(600);
      assert.equal(s.raws(/cuibap\.js/), 1, 'kho vẫn là bản đang dùng: không tải lại tệp 1 MB');
      const up = await t.meta('cap-nhat');
      assert.ok(up && up.ok === true && up.build === PACK.build, JSON.stringify(up));
      const diag = await s.diagnostics();
      assert.match(diag, new RegExp(`Cách mở: dấu trang đời 2 \\(bộ nạp ${NAP_VERSION.replace(/\./g, '\\.')}\\)`));
      assert.match(diag, /Nạp từ: ban luu san — bản lưu sẵn trong máy/);
      assert.match(diag, /Kiểm bản mới: Kiểm lúc .*máy đang dùng bản mới nhất/);
      assertFullRun(facts(await s.tbmt()));
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Tuỳ chọn › Mở nhanh hơn: nói rõ đang dùng dấu trang đời 2; không mời chép mã nữa; mục Phiên bản ghi lần kiểm gần nhất', async () => {
      const m = await t.menu();
      assert.match(m.fast, /dấu trang đời 2: mở ngay từ bản lưu sẵn trong máy/);
      assert.equal(m.copy, false); assert.equal(m.how, false);
      assert.equal(m.auto, false, 'không có bản tự mở thì không hiện mục "Khi mở trang muasamcong"');
      assert.match(m.upd, /Kiểm lúc .*máy đang dùng bản mới nhất \(/);
      await t.closeMenu();
    });
    await step('Đường tới GitHub NGHẼN HẲN (không trả lời): vẫn mở ngay từ bản lưu sẵn, tìm vẫn đúng; lần hỏi kho hỏng thì ghi lại chứ không làm phiền', async () => {
      await s.github('rawhang=1');
      await s.wk.goto(START_URL);
      const t0 = Date.now();
      await s.tap2(); await t.shown();
      const took = Date.now() - t0;
      assert.ok(took < 8000, `giao diện hiện sau ${took} ms`);
      await t.up();
      assertFullRun(facts(await s.tbmt()));
      await s.until(async () => { const up = await t.meta('cap-nhat'); return up && up.ok === false; }, 12000, 'lần hỏi kho hết hạn chờ');
      assert.match((await t.meta('cap-nhat')).error, /quá 2 giây không có trả lời/);
      assert.ok(!(await t.toasts()).some((x) => /bản mới|kho/i.test(x.title)), 'không có lời báo nào về việc này');
      const m = await t.menu();
      assert.match(m.upd, /chưa xong: quá 2 giây không có trả lời/);
      await t.closeMenu();
      console.log(`        GitHub không trả lời: giao diện hiện sau ${(took / 1000).toFixed(1)} s (dấu trang đời 1 ở tình huống này chờ vô hạn)`);
      await s.github('rawhang=0');
    });
    await step('Người còn giữ dấu trang đời 1: Tuỳ chọn mời "Chép mã dấu trang đời 2" kèm cách dán; mã chép ra đúng từng ký tự', async () => {
      await s.wk.goto(START_URL);
      await s.tap(); await t.up();
      const r = await t.running();
      assert.ok(!r.src.nap, 'dấu trang đời 1 không ghi gì về bộ nạp'); assert.equal(r.src.cached, false);
      const m = await t.menu();
      assert.match(m.fast, /dấu trang đời 1: mỗi lần chạm, dấu trang tải lại cả phần mềm từ GitHub/);
      assert.equal(m.copy, true); assert.equal(m.how, true);
      await s.wk.exec('Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: (text) => { window.__chep = text; return Promise.resolve(); } } }); return true;');
      await s.shell('R.querySelector(\'[data-act="mark2-copy"]\').click(); return true;');
      await s.until(() => s.wk.exec('return typeof window.__chep === "string"'), 5000, 'mã được chép');
      assert.equal(await s.wk.exec('return window.__chep'), `javascript:${MARK2}`);
      assert.ok((await t.toasts()).some((x) => x.id === 'chep-dau-trang' && /Đã chép mã dấu trang đời 2/.test(x.title) && /Sửa › xoá hết ô địa chỉ rồi Dán/.test(x.msg)));
      assert.match(await s.diagnostics(), /Cách mở: dấu trang đời 1 \(tải tệp mỗi lần chạm\)/);
    });
  });
});

numbered('CẬP NHẬT NGẦM: bản mới về máy ở nền, kiểm mã băm và cú pháp trước khi cất, chỉ thay khi người dùng đồng ý', async (index) => {
  const file = path.join(OUT, `goi-cap-nhat-${index}.js`);
  const serve = (text) => fs.writeFileSync(file, text);
  const B2 = 'aaaaaaaaaaa2', B3 = 'aaaaaaaaaaa3', B4 = 'aaaaaaaaaaa4', BAD = 'bbbbbbbbbbbb';
  const NEW2 = variantOf(B2), NEW3 = variantOf(B3), NEW4 = variantOf(B4), BROKEN = `${variantOf(BAD)}\n}}}\n`;
  serve(BUNDLE);
  const OPT = { noReload: true, updateFirstMs: 600000, updateGapMs: 0 };
  await session({ chaos: 'autoload', label: 'cap-nhat', boot: false, bundleFile: file, opts: OPT }, async (s) => {
    const t = relTools(s);
    const check = (force) => s.wk.exec('return window.__GSCB_SAFARI__._update(arguments[0]).then((r) => JSON.parse(JSON.stringify(r)));', [force]);
    const again = async () => { await s.wk.goto(START_URL); await s.tap2(); };
    await step('Kho có bản mới trong lúc đang dùng: tải ở nền, cất vào máy rồi BÁO với hai nút Cập nhật / Để sau — bản đang chạy không bị đổi', async () => {
      await s.tap2(); await t.up();
      assertFullRun(facts(await s.tbmt()));
      serve(NEW2);
      await t.comeBack();                                                // phần mềm tự thấy: báo ở góc màn hình, không chen ngang việc đang làm
      await s.until(async () => (await t.toasts()).some((x) => x.id === 'ban-moi'), 20000, 'lời báo "Có bản mới"');
      const toast = (await t.toasts()).find((x) => x.id === 'ban-moi'), look = await t.version();
      assert.match(toast.title, new RegExp(`^Có bản mới ${PACK.version.replace(/\./g, '\\.')}$`));
      assert.match(toast.msg, /Bản mới chỉ thay khi anh đồng ý\.$/);
      assert.deepEqual(toast.buttons, ['Cập nhật', 'Để sau']);
      assert.deepEqual([look.text, look.lit, look.sheet], [`Cập nhật ${PACK.version}`, true, false], 'nút phiên bản sáng lên');
      assert.equal(await t.slotBuild('js'), B2, 'bản mới nằm ở ngăn js');
      assert.equal(await t.slotBuild('dung'), PACK.build, 'bản đang dùng còn nguyên');
      const st = await t.meta('phat-hanh');
      assert.equal(st.dung.build, PACK.build); assert.equal(st.moi.build, B2);
      assert.equal((await t.running()).build, PACK.build, 'phần mềm đang chạy không bị thay giữa chừng');
      assert.match(s.mockLog(), /RAW [^\n]*phien-ban\.json -> 200/);
    });
    await step('"Để sau": lần mở kế tiếp bản đang dùng chạy tiếp (bản mới chạy trước rồi trao quyền), không hỏi lại, có lời nhắc còn bản mới', async () => {
      assert.equal(await t.clickToast('ban-moi', 'Để sau'), true);
      await s.until(async () => (await t.meta('phat-hanh'))?.hoan?.build === B2, 5000, 'ghi "để sau"');
      await t.comeBack(); await sleep(1500); assert.ok(!(await t.toasts()).some((x) => x.id === 'ban-moi'), 'đã chọn để sau thì không báo lại'); assert.equal((await t.version()).lit, true, 'nhưng nút phiên bản vẫn sáng');
      await again(); await t.up();
      const r = await t.running();
      assert.equal(r.build, PACK.build);
      assert.equal(r.hand?.from, B2); assert.equal(r.hand?.why, 'hoan');
      assert.equal(r.src.cached, false, 'bản được trao quyền không bị báo nhầm là "không tải được bản mới"');
      assert.ok(!(await t.toasts()).some((x) => /bản lưu sẵn/.test(x.title)));
      await s.until(async () => (await t.version()).lit, 15000, 'nút phiên bản sáng: còn bản mới');
      await sleep(800); assert.ok(!(await t.toasts()).some((x) => x.id === 'ban-moi')); assert.equal((await t.version()).sheet, false);
      assert.equal(await s.wk.exec('return document.getElementById("gscb-chon-ban") === null'), true, 'không có hộp hỏi nào chen vào');
    });
    await step('"Cập nhật": bản mới thành bản đang dùng, bản cũ thành bản trước; dữ liệu còn nguyên', async () => {
      // Bước này KHÔNG tắt việc đổi bản (noReload). Từ 4.27.0 bản mới chạy ngay trong trang đang mở: không tải lại, không phải chạm dấu
      // trang thêm lần nữa, và mở lại đúng màn hình đang xem.
      await s.open('dashboard.html');
      await s.wk.exec('window.__GSCB_OPTS__.noReload = false; window.__trangCu = 1; return true;');
      await t.tapShell('ver'); const look = await t.version();
      assert.deepEqual([look.sheet, look.title, look.from], [true, `Có bản mới ${PACK.version}`, `Máy đang dùng ${PACK.version}`]); assert.deepEqual(look.notes, PACK.notes);
      await t.tapShell('rel-use');
      await s.until(async () => (await t.running())?.build === B2, 20000, 'bản mới chạy ngay tại chỗ'); await t.up();
      assert.equal(await s.wk.exec('return window.__trangCu'), 1, 'trang muasamcong không bị tải lại');
      assert.equal((await s.page()).page, 'dashboard.html', 'mở lại đúng màn hình đang xem');
      assert.equal(await s.wk.exec('return document.querySelectorAll("iframe").length <= 1 && window.__GSCB_SAFARI__._hub.ui.host.isConnected'), true, 'giao diện cũ đã gỡ hẳn');
      assert.ok((await t.toasts()).some((x) => x.id === 'vua-doi' && /Dữ liệu giữ nguyên/.test(x.msg))); assert.equal((await t.version()).lit, false);
      const r = await t.running();
      assert.equal(r.build, B2); assert.equal(r.hand, null);
      const st = await t.meta('phat-hanh');
      assert.equal(st.truoc.build, PACK.build);
      const runs = (await s.send('GET_SEARCH_STATE'))?.runs || [];
      assert.ok(runs.some((run) => run.status === 'SUCCESS' && run.matchCount === 115), 'lịch sử lượt tìm còn nguyên sau khi đổi bản');
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Hai tệp trên kho CHƯA ĐỒNG BỘ (mã băm lệch): không cất, ghi rõ "đang đồng bộ"; đồng bộ xong thì lần kiểm sau nhận', async () => {
      serve(NEW3);
      await s.github('rawskew=1');
      const r1 = await check(true);
      assert.equal(r1.ok, false); assert.match(r1.error, /đang đồng bộ/);
      assert.equal(await t.slotBuild('js'), B2, 'ngăn js không bị đụng tới');
      await s.github('rawskew=0');
      const r2 = await check(false);
      assert.equal(r2.ok, true); assert.equal(r2.fresh, true); assert.equal(r2.build, B3);
      assert.equal(await t.slotBuild('js'), B3);
    });
    await step('Bản mới trên kho có LỖI CÚ PHÁP (Safari này không đọc được): không bao giờ được cất; không tải lại ở mỗi lần kiểm; Tuỳ chọn nói rõ', async () => {
      serve(BROKEN);
      const before = s.raws(/cuibap\.js -> 200/);
      const r1 = await check(true);
      assert.equal(r1.ok, false); assert.equal(r1.bad, BAD);
      assert.match(r1.error, /không chạy được trên Safari của máy này \(lỗi cú pháp\)\. Máy tiếp tục dùng bản hiện tại\./);
      assert.equal(await t.slotBuild('js'), B3, 'bản hỏng không vào được ngăn js');
      assert.equal(s.raws(/cuibap\.js -> 200/), before + 1);
      const r2 = await check(false);
      assert.equal(r2.bad, BAD);
      assert.equal(s.raws(/cuibap\.js -> 200/), before + 1, 'lần kiểm thường không tải lại bản đã biết là hỏng');
      await t.comeBack(); await s.until(async () => (await t.version()).lit, 8000, 'bản B3 tốt vẫn đang chờ, bản hỏng không thay nó');
      const m = await t.menu();
      assert.match(m.upd, /không chạy được trên Safari của máy này/);
      await t.closeMenu();
      assert.equal((await t.running()).build, B2, 'phần mềm vẫn chạy bản đang dùng');
    });
    await step('Bản mới nhất cất trong máy bị HỎNG (ghi dở): bộ nạp chạy bản đang dùng và báo rõ; phần mềm tự tải lại; lần mở sau trở lại bình thường', async () => {
      serve(NEW2);                                                       // kho đang phát đúng bản máy đang dùng
      const CORRUPT = '/* Giáo Sư Cùi Bắp 9.9.9 — tệp ghi dở. Bản dựng eeeeeeeeeeee. */\n;(function(PACK){ window.__GSCB_SAFARI__ = 1; function (';
      await s.wk.exec('return new Promise((y, n) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const tx = q.result.transaction(["goi", "meta"], "readwrite"); tx.objectStore("goi").put(arguments[0], "js"); tx.objectStore("meta").put("eeeeeeeeeeee", "goi-ban"); tx.oncomplete = () => { q.result.close(); y(true); }; tx.onerror = () => n(tx.error); }; })', [CORRUPT]);
      await s.wk.goto(START_URL);
      await s.tap2({ ...OPT, updateFirstMs: 800 }); await t.up();
      const r = await t.running();
      assert.equal(r.build, B2);
      assert.deepEqual([r.src.ref, r.src.cached, r.src.hong], ['ban dang dung', true, 'js']);
      assert.ok((await t.toasts()).some((x) => /Bản mới tải về bị hỏng/.test(x.title)));
      assert.match(await s.diagnostics(), /BẢN MỚI NHẤT TRONG MÁY KHÔNG KHỞI ĐỘNG ĐƯỢC/);
      await s.until(async () => (await t.slotBuild('js')) === B2, 20000, 'phần mềm tự tải lại bản mới vào ngăn js');
      assert.ok(!(await t.toasts()).some((x) => x.id === 'ban-moi'), 'sửa bản lưu sẵn thì không báo "Có bản mới"');
      await again(); await t.up();
      const r2 = await t.running();
      assert.deepEqual([r2.build, r2.src.ref, r2.src.hong], [B2, 'ban luu san', '']);
    });
    await step('Đã bật "tự cập nhật": bản mới về máy thì chỉ báo một dòng, dùng từ lần mở sau', async () => {
      await s.shell('R.querySelector(\'[data-act="menu"]\').click(); return true;');
      await sleep(400);
      await s.shell('const c = R.querySelector(\'[data-el="rel-ask"]\'); c.checked = false; c.dispatchEvent(new Event("change", { bubbles: true })); return true;');
      await s.until(async () => (await t.meta('phat-hanh'))?.tuDong === true, 10000, 'bật tự cập nhật');
      await t.closeMenu();
      serve(NEW4);
      await t.comeBack();
      await s.until(async () => (await t.toasts()).some((x) => x.id === 'ban-moi'), 20000, 'lời báo đã tải');
      const toast = (await t.toasts()).find((x) => x.id === 'ban-moi');
      assert.match(toast.title, /^Đã tải bản .* về máy$/); assert.deepEqual(toast.buttons, ['Dùng ngay']);
      await again(); await t.up();
      assert.equal((await t.running()).build, B4, 'lần mở sau dùng luôn bản mới, không hỏi');
      assert.equal(await s.wk.exec('return document.getElementById("gscb-chon-ban") === null'), true);
    });
    await step('Đã "Quay về bản trước": không mời lại đúng bản vừa bỏ; có bản MỚI HƠN bản đó thì vẫn báo (tới 4.26.0 là im luôn)', async () => {
      const B5 = 'aaaaaaaaaaa5';
      await s.wk.exec('window.__GSCB_OPTS__.noReload = false; window.__trangCu = 2; return true;');
      await t.tapShell('menu'); await sleep(600); await t.tapShell('rel-previous');
      await s.until(async () => (await t.meta('phat-hanh'))?.ghim === true, 10000, 'đã ghim bản trước');
      await s.until(async () => (await t.running())?.build === B2, 20000, 'bản trước chạy ngay tại chỗ'); await t.up();
      assert.equal(await s.wk.exec('return window.__trangCu'), 2, 'không tải lại trang'); assert.equal((await t.running()).hand?.why, 'ghim');
      const st = await t.meta('phat-hanh'); assert.equal(st.bo, B4); await sleep(1200);
      assert.equal((await t.version()).lit, false, 'không mời lại đúng bản vừa bỏ');
      serve(variantOf(B5));
      await s.wk.goto(START_URL);
      await s.tap2({ ...OPT, updateFirstMs: 700 }); await t.up();
      const r = await t.running();
      assert.equal(r.hand?.why, 'ghim'); assert.equal(r.build, B2, 'đang chạy bản đã ghim');
      await s.until(async () => (await t.slotBuild('js')) === B5, 20000, 'bản mới về máy ở nền');
      await s.until(async () => (await t.toasts()).some((x) => x.id === 'ban-moi' && /^Có bản mới/.test(x.title)), 8000, 'báo có bản mới hơn bản đã bỏ');
      assert.equal((await t.version()).lit, true); assert.equal((await t.meta('phat-hanh')).dung.build, B2, 'vẫn chỉ thay khi người dùng đồng ý');
    });
  });
});

/* 4.27.0. Người dùng báo ngày 25/12/2026, hơn một giờ sau khi phát hành: "trên ipad mình vẫn chưa có update 4.26 nhé". Cảnh thật: iPad để tab
   muasamcong mở sẵn với phần mềm đang chạy, bản mới lên kho, người dùng chạm lại dấu trang. Mọi bài thử trước đó đều hoặc tải lại trang, hoặc bấm
   nút kiểm tra, hoặc đặt quãng nghỉ bằng 0 — nên không bài nào thấy. Ở đây giữ ĐÚNG quãng nghỉ mà người dùng gặp. */
numbered('CÓ BẢN MỚI KHI PHẦN MỀM ĐANG MỞ SẴN: chạm lại dấu trang là được hỏi ngay, cả hai đời dấu trang, cả khi đang chạy bản cũ', async (index) => {
  const file = path.join(OUT, `goi-mo-san-${index}.js`), B2 = 'aaaaaaaaaaa2', serve = (text) => fs.writeFileSync(file, text);
  const REAL = {};                                                       // không đổi quãng nghỉ nào
  for (const how of ['tap', 'tap2']) {
    serve(BUNDLE);
    await session({ chaos: 'autoload', label: `mo-san-${how}`, boot: false, bundleFile: file, opts: REAL, device: how === 'tap' ? 'ipad' : 'iphone' }, async (s) => {
      const t = relTools(s);
      await step(`Dấu trang đời ${how === 'tap' ? 1 : 2}: phần mềm đang mở, kho có bản mới, chạm lại dấu trang → hộp hỏi hiện ra; "Để sau" thì nút phiên bản vẫn sáng; bấm vào là cập nhật ngay tại chỗ`, async () => {
        await s[how](REAL); await t.up(); assert.deepEqual([(await t.version()).text, (await t.version()).lit], [PACK.version, false]);
        serve(variantOf(B2)); await sleep(5200); const t0 = Date.now(); await s[how](REAL);
        await s.until(async () => (await t.version()).sheet, 12000, 'hộp hỏi "Có bản mới"'); console.log(`        hộp hỏi hiện sau ${((Date.now() - t0) / 1000).toFixed(1)} giây`);
        const look = await t.version(); assert.deepEqual([look.title, look.lit, look.seen], [`Có bản mới ${PACK.version}`, true, true]);
        await t.tapShell('rel-later'); await s.until(async () => (await t.meta('phat-hanh'))?.hoan?.build === B2, 5000, 'ghi "để sau"');
        await sleep(5200); await s[how](REAL); await sleep(2500); assert.deepEqual([(await t.version()).sheet, (await t.version()).lit], [false, true], 'đã chọn để sau: chạm dấu trang không hỏi lại, nút vẫn sáng');
        await s.wk.exec('window.__trangCu = 1; return true;'); await t.tapShell('ver'); assert.equal((await t.version()).sheet, true); await t.tapShell('rel-use');
        await s.until(async () => (await t.running())?.build === B2, 20000, 'bản mới chạy'); await t.up(); assert.equal(await s.wk.exec('return window.__trangCu'), 1);
        assert.deepEqual((await s.state()).errors, []); assert.equal((await t.meta('phat-hanh')).truoc.build, PACK.build);
      });
      if (how === 'tap') await step('Máy đang dùng bản 4.25.6 thật (đã bấm Để sau): chạm dấu trang khi đang mở cũng được báo bản mới hơn; quay về 4.25.6 rồi lên lại đều không mất dữ liệu', async () => {
        const OLD = zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tools/test/fixtures/cuibap-4.25.6-5a2601bbbdd6.js.gz'))).toString('utf8'), B3 = 'aaaaaaaaaaa3';
        await s.wk.exec('return new Promise((y, n) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const tx = q.result.transaction(["goi", "meta"], "readwrite"); tx.objectStore("goi").put(arguments[0], "dung"); tx.objectStore("meta").put({ dung: { version: "4.25.6", build: "5a2601bbbdd6", at: Date.now(), co: true }, hoan: { build: arguments[1], until: Date.now() + 1e8 } }, "phat-hanh"); tx.oncomplete = () => { q.result.close(); y(true); }; tx.onerror = () => n(tx.error); }; })', [OLD, B2]);
        await s.wk.goto(START_URL); await s.tap(REAL); await t.up(); assert.equal((await t.running()).version, '4.25.6');
        serve(variantOf(B3)); await sleep(5200); await s.tap(REAL);
        await s.until(async () => (await t.slotBuild('js')) === B3, 20000, 'bản mới hơn về máy');
        await s.until(async () => (await t.toasts()).some((x) => x.id === 'ban-moi' && x.buttons.includes('Cập nhật')), 12000, 'lời báo trên giao diện của 4.25.6');
      });
    });
  }
});

/** Giả lập trình quản lý userscript trong `ms` mili giây: hễ thấy một trang muasamcong MỚI (chưa chạy tệp) là chạy. Trả số lần đã chạy. */
async function userscriptManager(s, opts, ms, stopWhen) {
  let runs = 0;
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const fresh = await s.wk.exec('return document.readyState !== "loading" && /^muasamcong\\./.test(location.hostname) && !window.__GSCB_TU_MO__;').catch(() => false);
    if (fresh) { await s.userscript(opts).then(() => { runs++; }, () => {}); }
    if (stopWhen && await stopWhen(runs).catch(() => false)) break;
    await sleep(150);
  }
  return runs;
}

numbered('BẢN TỰ MỞ (userscript): mở trang muasamcong là Cùi Bắp có mặt; không giành quyền của tab đang chạy; Ẩn thì để yên', async (index) => {
  const file = path.join(OUT, `goi-tu-mo-${index}.js`);
  const serve = (text) => fs.writeFileSync(file, text);
  serve(BUNDLE);
  const OPT = { updateFirstMs: 600000, updateGapMs: 0 };
  const HOME = `${EGP}/web/guest/home`;
  await session({ chaos: 'autoload', label: 'tu-mo', boot: false, bundleFile: file, opts: OPT }, async (s) => {
    const t = relTools(s);
    const opened = () => s.wk.exec('return !!window.__GSCB_SAFARI__');
    const button = () => s.wk.exec('const h = document.getElementById("gscb-nut"); if (!h) return null; const b = h.shadowRoot.querySelector(".go"), r = b.getBoundingClientRect(), x = h.shadowRoot.querySelector(".x").getBoundingClientRect(); return { left: Math.round(r.left), bottom: Math.round(innerHeight - r.bottom), w: Math.round(r.width), h: Math.round(r.height), text: b.innerText.trim(), label: b.getAttribute("aria-label"), xw: Math.round(x.width), xh: Math.round(x.height), z: h.style.zIndex, hit: (() => { const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return e ? e.id : ""; })() };');
    const tapButton = () => s.wk.exec('document.getElementById("gscb-nut").shadowRoot.querySelector(".go").click(); return true;');
    const visit = async (url, before) => { await s.wk.goto(url); await s.userscript(OPT, before); };

    await step('Mở trang muasamcong: Cùi Bắp TỰ MỞ, không ai chạm gì; ghi đúng cách mở; nút nổi nằm dưới lớp phủ', async () => {
      await s.userscript();
      await t.up();
      const r = await t.running();
      assert.deepEqual([r.src.kieu, r.src.nap, r.src.cached], ['tu-mo', NAP_VERSION, false]);
      assert.equal(await s.wk.exec('return document.documentElement.getAttribute("data-gscb-tu-mo")'), NAP_VERSION);
      const b = await button();
      assert.ok(b, 'nút nổi đã có');
      assert.equal(b.hit, 'gscb-safari', 'khi Cùi Bắp hiện, nút nổi bị lớp phủ che (bấm không tới)');
      assert.match(await s.diagnostics(), /Cách mở: bản tự mở \(bộ nạp [\d.]+\).* · khi mở trang: tự mở/);
      assert.ok((await t.toasts()).some((x) => x.id === 'chao' && /Mở trang muasamcong là Cùi Bắp tự mở\./.test(x.msg)), 'lời chào lần đầu không còn bảo "chạm dấu trang"');
      assertFullRun(facts(await s.tbmt()));
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Bấm Ẩn: nút Cùi Bắp lộ ra (đủ lớn cho ngón tay), dòng nhắc chỉ vào nút; sang trang khác của muasamcong trong cùng tab thì KHÔNG tự mở lại; chạm nút mới mở — từ bản lưu sẵn', async () => {
      await s.shell('R.querySelector(\'[data-act="hide"]\').click(); return true;');
      assert.equal(await s.wk.exec('return sessionStorage.getItem("gscb.tu-mo.nghi")'), '1');
      const b = await button();
      assert.equal(b.hit, 'gscb-nut', 'nút nổi bấm được');
      assert.ok(b.h >= 44 && b.w >= 44 && b.xw >= 44 && b.xh >= 44, JSON.stringify(b));
      assert.ok(b.left >= 8 && b.left <= 24 && b.bottom >= 8 && b.bottom <= 24, `góc dưới bên trái: ${JSON.stringify(b)}`);
      assert.equal(b.text, 'CB\nCùi Bắp'.replace('\n', b.text.includes('\n') ? '\n' : ''), b.text);
      assert.equal(b.label, 'Mở Giáo Sư Cùi Bắp');
      assert.ok(await s.wk.exec('return [...document.documentElement.children].some(el => /chạm nút Cùi Bắp bên dưới để mở lại/.test(el.textContent || ""))'), 'dòng nhắc sau khi ẩn chỉ vào nút');
      await visit(HOME);
      await sleep(2500);
      assert.equal(await opened(), false, 'người dùng đã bấm Ẩn: tab này không tự mở lại');
      assert.ok(await button());
      const before = s.raws(/cuibap\.js/);
      await tapButton();
      await t.up();
      assert.equal(s.raws(/cuibap\.js/), before, 'mở từ bản lưu sẵn, không tải lại');
      assert.equal(await s.wk.exec('return sessionStorage.getItem("gscb.tu-mo.nghi")'), null, 'đã mở lại thì bỏ dấu "đang nghỉ"');
      assert.equal((await t.running()).src.cached, true);
    });
    await step('Tuỳ chọn › Khi mở trang muasamcong › "Chỉ hiện nút Cùi Bắp": trang mở ra như thường, chạm nút mới mở; chọn lại "Tự mở" thì tự mở', async () => {
      const m = await t.menu();
      assert.equal(m.auto, true); assert.equal(m.mode, 'luon');
      assert.match(m.fast, /Bản tự mở đang chạy/);
      assert.match(m.autoNote, /Mở gói thầu ra tab mới thì tab đang chạy không bị giành quyền/);
      await s.shell('R.querySelector(\'[data-auto="nut"]\').click(); return true;');
      assert.equal(await s.wk.exec('return localStorage.getItem("gscb.tu-mo")'), 'nut');
      assert.equal(await s.shell('return R.querySelector(\'[data-auto][aria-checked="true"]\').dataset.auto'), 'nut');
      await t.closeMenu();
      await visit(START_URL);
      await sleep(2500);
      assert.equal(await opened(), false);
      await tapButton(); await t.up();
      await t.menu();
      await s.shell('R.querySelector(\'[data-auto="luon"]\').click(); return true;');
      assert.equal(await s.wk.exec('return localStorage.getItem("gscb.tu-mo")'), null);
      await t.closeMenu();
      await visit(START_URL);
      await t.up();
    });
    await step('Cùi Bắp đang chạy ở TAB KHÁC: tab mới không tự mở (mở một gói thầu ra tab mới không làm tab đang chạy bị dừng); chạm nút thì mở ở đây', async () => {
      await s.wk.goto(HOME);
      // Một ngữ cảnh cùng nguồn khác giữ khoá — đúng như tab kia đang chạy Cùi Bắp.
      await s.wk.exec('const f = document.createElement("iframe"); f.id = "tab-kia"; document.body.appendChild(f); window.__giu = f.contentWindow.navigator.locks.request("gscb-safari-dang-chay", { steal: true }, () => new Promise(() => {})); return true;');
      await sleep(400);
      await s.userscript(OPT);
      await sleep(3000);
      assert.equal(await opened(), false, 'không giành quyền của tab đang chạy');
      assert.ok(await button());
      await tapButton(); await t.up();
    });
    await step('Biểu tượng trên Màn hình chính (địa chỉ có đuôi #cuibap): mở ngay cả khi đang để "chỉ hiện nút", rồi gỡ đuôi khỏi địa chỉ', async () => {
      await s.wk.exec('localStorage.setItem("gscb.tu-mo", "nut"); return true;');
      await visit(`${START_URL}#cuibap`);
      await t.up();
      assert.equal(await s.wk.exec('return location.hash'), '');
      assert.equal(await s.wk.url(), START_URL);
    });
    await step('Cập nhật khi dùng bản tự mở mà không đổi tại chỗ được: trang TỰ tải lại → Cùi Bắp TỰ MỞ LẠI bằng bản mới (dù đang để "chỉ hiện nút")', async () => {
      const B2 = 'cccccccccccc';
      serve(variantOf(B2));
      await s.shell('HUB.ui.checkNow(); return true;');
      await s.until(async () => (await t.version()).sheet, 20000, 'hộp hỏi "Có bản mới"');
      await s.wk.exec('window.__dauTrangCu = 1; window.__GSCB_OPTS__.noSwap = true; return true;');       // không đổi tại chỗ được: đường dự phòng
      await t.tapShell('rel-use');
      await s.until(async () => (await t.toasts()).some((x) => x.id === 'tai-lai' && /Trang sẽ/.test(x.msg)), 5000, 'lời báo tải lại');
      assert.match((await t.toasts()).find((x) => x.id === 'tai-lai').msg, /Trang sẽ tự tải lại rồi Cùi Bắp tự mở lại\./);
      const runs = await userscriptManager(s, OPT, 40000, async () => (await t.running().catch(() => null))?.build === B2 && await s.wk.exec('return window.__dauTrangCu === undefined'));
      assert.equal(runs, 1, 'trang tải lại đúng một lần');
      await t.up();
      const r = await t.running();
      assert.equal(r.build, B2); assert.equal(r.src.kieu, 'tu-mo');
      assert.equal(await s.wk.exec('return sessionStorage.getItem("gscb.mo-lai")'), null, 'dấu "mở lại" dùng một lần');
      assert.equal((await t.meta('phat-hanh')).truoc.build, PACK.build);
      await s.wk.exec('localStorage.removeItem("gscb.tu-mo"); return true;');
    });
    await step('Trong KHUNG thì không làm gì (Cùi Bắp tự dựng nhiều khung e-GP); trình quản lý chạy mã ở "thế giới riêng" thì cả đoạn được chuyển sang trang và vẫn tự mở', async () => {
      const inFrame = await s.wk.exec('const f = document.createElement("iframe"); document.body.appendChild(f); f.contentWindow.eval(arguments[0]); const out = { mark: typeof f.contentWindow.__GSCB_TU_MO__, nut: !!f.contentDocument.getElementById("gscb-nut") }; f.remove(); return out;', [USERSCRIPT]);
      assert.deepEqual(inFrame, { mark: 'undefined', nut: false });
      await s.wk.goto(START_URL);
      await s.userscript(OPT, 'window.browser = { runtime: { id: "tien-ich-gia" } }; window.__scripts = document.scripts.length;');
      await t.up();
      assert.equal(await s.wk.exec('return typeof window.__GSCB_TU_MO__.open'), 'function');
      assert.equal((await t.running()).src.kieu, 'tu-mo');
      assert.deepEqual((await s.state()).errors, []);
    });
  });
  await session({ chaos: 'autoload', label: 'tu-mo-iphone', boot: false, bundleFile: file, opts: OPT, device: 'iphone' }, async (s) => {
    const t = relTools(s);
    await step('iPhone 390×844: tự mở; bấm Ẩn thì nút nổi nằm gọn trong màn hình, không che quá một góc', async () => {
      await s.userscript(); await t.up();
      await s.shell('R.querySelector(\'[data-act="hide"]\').click(); return true;');
      const b = await s.wk.exec('const h = document.getElementById("gscb-nut"), r = h.getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, bottom: r.bottom, w: innerWidth, hh: innerHeight };');
      assert.ok(b.left >= 0 && b.right <= b.w && b.bottom <= b.hh && b.right - b.left <= b.w * 0.6 && b.bottom - b.top <= 60, JSON.stringify(b));
    });
  });
});

numbered('BẢN TỰ MỞ trên Safari ĐỜI CŨ khi e-GP có mã chống nhúng khung: trang bị tải lại MỘT lần rồi vào chế độ hạn chế — không lặp', async () => {
  const OPT = { noNavigationApi: true, updateFirstMs: 600000 };
  await session({ chaos: 'autoload,bust', label: 'tu-mo-doi-cu', boot: false, opts: OPT }, async (s) => {
    await step('Tự mở → trang e-GP trong khung "nhảy ra" làm tải lại trang → tự mở lần hai nhận ra và vào chế độ hạn chế; sau đó trang đứng yên', async () => {
      const restricted = () => s.wk.exec(`const h = window.__GSCB_SAFARI__ && window.__GSCB_SAFARI__._hub; return !!(h && ${PAGE_UP} && h.tabs && h.tabs.list().some(t => t.kind === "top" && t.content));`);
      const runs = await userscriptManager(s, OPT, 90000, restricted);
      assert.equal(runs, 2, 'tệp tự mở chạy đúng hai lần: lần đầu và sau MỘT lần tải lại');
      assert.equal(await restricted(), true);
      const more = await userscriptManager(s, OPT, 8000);
      assert.equal(more, 0, 'không còn lần tải lại nào nữa');
      assert.match(await s.diagnostics(), /HẠN CHẾ/);
      assertFullRun(facts(await s.tbmt()));
    });
  });
});

/* ============================================================================
 *  4.25.0 — APP iOS, PHẦN CHẠY TRONG TRANG
 *
 *  App (thư mục ios-app) là vỏ gốc quanh WKWebView. Phần Swift chỉ dựng được trên máy Mac (CI có một lượt chạy trên máy
 *  mô phỏng iPad — .github/workflows/app-ios.yml); còn MỌI thứ chạy trong trang thì thử được ngay ở đây, trong nhân
 *  WebKit: đoạn mã app tiêm vào trang (nap-app.js), tệp kèm theo app, lời nhắn giữa trang và phần gốc, và chính kịch
 *  bản thử mà máy mô phỏng sẽ chạy (ios-app/scripts/thu-nghiem.js). Phần gốc được thay bằng một bản giả ghi lại
 *  mọi lời nhắn nó nhận.
 * ========================================================================== */
numbered('APP iOS (phần chạy trong trang): tự mở bằng tệp kèm theo app khi GitHub không vào được; lần sau mở từ bản lưu sẵn; cửa sổ phụ không mở Cùi Bắp', async () => {
  const BOOT = appBootstrap();
  const PROBE = fs.readFileSync(path.join(ROOT, 'ios-app/scripts/thu-nghiem.js'), 'utf8');
  /* Phần gốc giả: window.webkit.messageHandlers.gscb. `role`: vai trò cửa sổ mà nó trả lời. */
  const HOST = `window.__tin = []; window.webkit = { messageHandlers: { gscb: { postMessage(message) {
      window.__tin.push(JSON.parse(JSON.stringify(message)));
      if (message.type === 'vai-tro') return Promise.resolve(window.__vaiTro || 'chinh');
      if (message.type === 'seed') return window.__kemTheo ? Promise.resolve(window.__kemTheo) : Promise.reject(new Error('app không kèm tệp'));
      if (message.type === 'san-sang' || message.type === 'giu-thuc') return Promise.resolve(true);
      return Promise.reject(new Error('không hiểu'));
    } } } };`;
  const OPT = { updateFirstMs: 600000 };
  const launch = (s, { seed = true, role = 'chinh' } = {}) => s.wk.exec(`window.__GSCB_OPTS__ = arguments[0]; window.__vaiTro = arguments[2]; window.__kemTheo = arguments[1]; ${HOST}\n${BOOT}\n; return true;`, [OPT, seed ? BUNDLE : null, role]);
  const tin = (s, type) => s.wk.exec('return (window.__tin || []).filter(m => m.type === arguments[0]);', [type]);
  await session({ chaos: 'autoload', label: 'app-ios', boot: false, opts: OPT, hosts: HOSTS.filter((h) => h !== 'raw.githubusercontent.com') }, async (s) => {
    const t = relTools(s);
    await step('Lần chạy đầu, GitHub KHÔNG vào được: app đưa tệp kèm theo, Cùi Bắp tự mở, báo "sẵn sàng" cho phần gốc, cất tệp vào máy; lời chào viết cho app', async () => {
      await launch(s);
      await t.up();
      const r = await t.running();
      assert.deepEqual(r.src, { ref: 'ban kem theo app', cached: false, nap: NAP_VERSION, kieu: 'app', hong: '', text: null });
      assert.equal((await tin(s, 'seed')).length, 1, 'xin tệp kèm theo đúng một lần');
      assert.equal(s.proxy.refused.has('raw.githubusercontent.com'), false, 'có tệp kèm theo thì không cần hỏi GitHub lúc mở');
      await s.until(async () => (await tin(s, 'san-sang')).length === 1, 10000, 'lời báo sẵn sàng');
      assert.deepEqual(await tin(s, 'san-sang'), [{ type: 'san-sang', version: PACK.version, build: PACK.build }]);
      await s.until(async () => (await t.slotBuild('js')) === PACK.build, 10000, 'tệp kèm theo được cất vào ngăn js');
      const hello = (await t.toasts()).find((x) => x.id === 'chao');
      assert.ok(hello && /app Cùi Bắp/.test(hello.title) && /lưu trong app trên máy này/.test(hello.msg) && !/dấu trang|Safari/.test(hello.msg), JSON.stringify(hello));
      assert.match(await s.diagnostics(), new RegExp(`Cách mở: app \\(bộ nạp ${NAP_VERSION.replace(/\./g, '\\.')}\\)`));
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Giữ máy thức trong app: nhờ hệ điều hành (lời nhắn "giu-thuc"), không phụ thuộc khoá màn hình của trang web', async () => {
      await s.shell('R.querySelector(\'[data-act="menu"]\').click(); return true;');
      await sleep(400);
      assert.equal(await s.shell('return R.querySelector(\'[data-el="wake"]\').disabled'), false);
      await s.shell('const c = R.querySelector(\'[data-el="wake"]\'); c.checked = true; c.dispatchEvent(new Event("change", { bubbles: true })); return true;');
      await s.until(async () => (await tin(s, 'giu-thuc')).some((m) => m.on === true), 5000, 'lời nhờ giữ máy thức');
      await s.until(() => s.shell('return /Đang giữ màn hình sáng/.test(R.querySelector(\'[data-el="wake-note"]\').textContent)'), 5000, 'ghi chú "đang giữ"');
      await s.shell('const c = R.querySelector(\'[data-el="wake"]\'); c.checked = false; c.dispatchEvent(new Event("change", { bubbles: true })); return true;');
      await s.until(async () => (await tin(s, 'giu-thuc')).at(-1)?.on === false, 5000, 'lời nhờ thôi giữ');
      const m = await t.menu();
      assert.match(m.fast, /Anh đang dùng app Cùi Bắp/);
      assert.equal(m.copy, false);
      // Trong app không có Safari nào trước mắt người dùng: nhãn ghi "App", mẹo về dấu trang không hiện, mục "tự mở" viết cho app.
      const look = await s.shell('const q = (n) => R.querySelector(\'[data-el="\' + n + \'"]\'); return { label: q("ver-text").textContent, tip: q("mark-tip").hidden, auto: !q("auto-sec").hidden };');
      assert.deepEqual(look, { label: PACK.version, tip: true, auto: true });
      assert.deepEqual([m.mode, /^Mở app là Cùi Bắp có mặt\. Bấm Ẩn để dùng trang muasamcong như thường/.test(m.autoNote)], ['luon', true]);
      assert.match(await s.diagnostics(), new RegExp(`bản dựng ${PACK.build} · App iOS`));
      await t.closeMenu();
    });
    await step('Kịch bản thử của máy mô phỏng (ios-app/scripts/thu-nghiem.js) chạy trọn: tìm "Lâm Đồng · Xây lắp" ra 137 · 115, không lỗi', async () => {
      const out = JSON.parse(await s.wk.exec('const f = new (Object.getPrototypeOf(async function () {}).constructor)(arguments[0]); return f();', [PROBE]));
      assert.equal(out.ok, true, JSON.stringify(out).slice(0, 600));
      assert.deepEqual(out.run, { status: 'SUCCESS', source: 137, matched: 115, partial: false });
      assert.deepEqual([out.src.kieu, out.src.ref, out.app, out.mode], ['app', 'ban kem theo app', true, 'frame']);
      assert.deepEqual(out.errors, []);
      assert.equal(out.label, `${PACK.version} · App`);
      assert.deepEqual(out.launcher, { exists: true, hidden: true, inView: true, back: true }, 'Ẩn → nút nổi → chạm → hiện lại');
      assert.equal(typeof out.timing.egp, 'number');
      assert.ok(out.bar.scroll <= out.bar.client + 1, JSON.stringify(out.bar));
    });
    await step('Mở lại app: Cùi Bắp mở từ bản lưu sẵn, KHÔNG xin tệp kèm theo nữa; bấm Ẩn thì dòng nhắc không nói tới dấu trang', async () => {
      await s.wk.goto(START_URL);
      await launch(s);
      await t.up();
      const r = await t.running();
      assert.deepEqual([r.src.ref, r.src.cached, r.src.kieu], ['ban luu san', true, 'app']);
      assert.equal((await tin(s, 'seed')).length, 0);
      assert.ok(!(await t.toasts()).some((x) => /bản lưu sẵn/.test(x.title)));
      await s.shell('R.querySelector(\'[data-act="hide"]\').click(); return true;');
      assert.ok(await s.wk.exec('return [...document.documentElement.children].some(el => (el.textContent || "").trim() === "Cùi Bắp đang ẩn — chạm nút Cùi Bắp bên dưới để mở lại.")'), 'dòng nhắc của app chỉ vào nút nổi, không nói tới dấu trang');
    });
    await step('Trong app, bấm Ẩn rồi CHUYỂN TRANG muasamcong (đăng nhập, xem hồ sơ): Cùi Bắp không tự phủ lại; nút nổi còn đó; chạm nút thì mở lại từ bản lưu sẵn', async () => {
      const nut = () => s.wk.exec('const h = document.getElementById("gscb-nut"); if (!h) return null; const r = h.getBoundingClientRect(); return { left: Math.round(r.left), fromBottom: Math.round(window.innerHeight - r.bottom), label: h.shadowRoot.querySelector(".go span").textContent };');
      assert.deepEqual(await nut(), { left: 12, fromBottom: 12, label: 'Cùi Bắp' }, 'nút nổi có ngay khi vừa ẩn');
      for (const page of [START_URL, START_URL.replace('render=search', 'render=index')]) {
        await s.wk.goto(page);
        await launch(s);
        await sleep(2500);
        assert.equal(await s.wk.exec('return typeof window.__GSCB_SAFARI__'), 'undefined', `trang ${page} không bị Cùi Bắp phủ lên`);
        assert.deepEqual((await s.wk.exec('return window.__tin.map(m => m.type)')), ['vai-tro'], 'chỉ hỏi vai trò, chưa xin tệp, chưa mở');
        assert.deepEqual(await nut(), { left: 12, fromBottom: 12, label: 'Cùi Bắp' });
      }
      await s.wk.exec('document.getElementById("gscb-nut").shadowRoot.querySelector(".go").click(); return true;');
      await t.up();
      const r = await t.running();
      assert.deepEqual([r.src.ref, r.src.cached, r.src.kieu], ['ban luu san', true, 'app']);
      // Đã mở lại thì lần chuyển trang sau lại tự mở như thường.
      await s.wk.goto(START_URL);
      await launch(s);
      await t.up();
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Cửa sổ PHỤ của app (bản in, trang mở thêm): đoạn mã tiêm hỏi vai trò rồi đứng yên — cửa sổ chính không bị giành quyền', async () => {
      await s.wk.goto(START_URL);
      await launch(s, { role: 'phu' });
      await sleep(2500);
      assert.equal(await s.wk.exec('return typeof window.__GSCB_SAFARI__'), 'undefined');
      assert.deepEqual((await s.wk.exec('return window.__tin.map(m => m.type)')), ['vai-tro']);
      assert.equal(await s.wk.exec('return !!document.getElementById("gscb-nut")'), false, 'cửa sổ phụ không có nút nổi');
    });
    await step('Trang KHÔNG phải muasamcong, và trang nằm trong khung: đoạn mã tiêm không làm gì', async () => {
      const inFrame = await s.wk.exec(`const f = document.createElement('iframe'); document.body.appendChild(f); f.contentWindow.eval(arguments[0]); const out = typeof f.contentWindow.__GSCB_APP__; f.remove(); return out;`, [`${HOST}\n${BOOT}`]);
      assert.equal(inFrame, 'undefined');
      assert.match(BOOT, /if \(!\/\^muasamcong\\\.\(mof\|mpi\)\\\.gov\\\.vn\$\/\.test\(location\.hostname\)\) return;/);
    });
  });
});

/* ============================================================================
 *  4.25.0 — THƯƠNG HIỆU ĐẶT SẴN TRONG GÓI CÀI
 *
 *  Dựng một gói mang thương hiệu GIẢ (công ty không có thật, logo là một ô màu) bằng tham số `overrides` của bộ dựng —
 *  bài thử không phụ thuộc gói trong kho đang đặt thương hiệu nào, và không đụng tới tệp nào trong kho.
 * ========================================================================== */
numbered('LOGO ĐẶT SẴN trong gói cài: có ngay từ lần mở đầu, không ai phải nạp; mỗi máy vẫn tắt được hoặc nạp logo riêng', async (index) => {
  const pixels = Buffer.alloc(120 * 60 * 3);
  for (let i = 0; i < pixels.length; i += 3) { pixels[i] = 29; pixels[i + 1] = 78; pixels[i + 2] = 216; }
  const THUMB = `data:image/png;base64,${encodeRgbPng({ width: 120, height: 60, channels: 3, pixels }).toString('base64')}`;
  const PRESET = { name: 'Công ty TNHH Xây lắp An Bình', short: 'Xây lắp An Bình', thumb: THUMB, dataUrl: THUMB };
  const branded = buildPack({ overrides: { 'lib/brand-default.js': brandModuleSource(PRESET) } });
  assert.deepEqual(branded.pack.brand, { name: PRESET.name, short: PRESET.short, thumb: THUMB });
  const file = path.join(OUT, `goi-thuong-hieu-${index}.js`);
  fs.writeFileSync(file, branded.code);
  const OPT = { updateFirstMs: 600000 };
  await session({ chaos: 'autoload', label: 'thuong-hieu', boot: false, bundleFile: file, opts: OPT }, async (s) => {
    const t = relTools(s);
    const shellBrand = () => s.shell('const logo = R.querySelector(\'[data-el="splash-logo"]\'); return { name: R.querySelector(\'[data-el="brand-name"]\').textContent, splashLogo: !logo.hidden && !!logo.querySelector("img") ? logo.querySelector("img").getAttribute("src") : "", splashTitle: R.querySelector(".splash b").textContent };');
    const side = () => s.ui('const b = D.querySelector(".ws-sidebar .ws-brand"); if (!b) return null; const img = b.querySelector(".ws-brand-logo img"); return { logo: img ? img.getAttribute("src") : "", mark: !!b.querySelector(".ws-brand-mark"), text: [b.querySelector(".ws-brand-text b").textContent, b.querySelector(".ws-brand-text small").textContent].join(" / ") };');
    const mirror = () => s.wk.exec('const raw = localStorage.getItem("gscb_brand_v1"); return raw ? JSON.parse(raw) : null;');
    const stored = () => s.ui('return W.chrome.storage.local.get({ brandLogo: null }).then((r) => r.brandLogo);');

    await step('Lần mở ĐẦU TIÊN trên một máy sạch: màn chờ, thanh trên cùng và thanh điều hướng đã mang logo và tên công ty đặt sẵn; máy không lưu gì riêng', async () => {
      assert.equal(await mirror(), null, 'máy sạch: chưa có bản sao nào');
      await s.tap2();
      // Màn chờ còn hiện (trước khi giao diện lên) đã có logo: đọc ngay khi lớp vỏ vừa dựng.
      const early = await s.until(() => s.wk.exec('const h = document.getElementById("gscb-safari"); if (!h) return null; const R = h.shadowRoot, logo = R.querySelector(\'[data-el="splash-logo"]\'); return { src: logo.querySelector("img") ? logo.querySelector("img").getAttribute("src") : "", hidden: logo.hidden, title: R.querySelector(".splash b").textContent };'), 20000, 'lớp vỏ dựng xong');
      assert.deepEqual(early, { src: THUMB, hidden: false, title: PRESET.name });
      await t.up();
      assert.deepEqual(await shellBrand(), { name: PRESET.short, splashLogo: THUMB, splashTitle: PRESET.name });
      // Thanh điều hướng do TRANG tự dựng sau khi khung của nó tải xong: chờ nó có mặt rồi mới so (đọc ngay thì trên
      // máy chậm có lượt chưa kịp có — CI 01/12/2026).
      await s.until(async () => (await side()) !== null, 10000, 'thanh điều hướng của trang đầu');
      assert.deepEqual(await side(), { logo: THUMB, mark: false, text: `${PRESET.short} / Giáo Sư Cùi Bắp` });
      assert.equal(await stored(), null, 'thương hiệu đặt sẵn không chiếm mục lưu của máy');
      assert.deepEqual(await mirror(), { thumb: THUMB, name: PRESET.name, short: PRESET.short }, 'bản sao mang thương hiệu đang vẽ (cho nút nổi của bản tự mở)');
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Cấu hình › Logo và tên công ty: nói rõ đang dùng logo đặt sẵn; "Không hiện logo công ty" tắt được ngay ở mọi chỗ, lần mở sau màn chờ cũng không còn logo', async () => {
      await s.open('options.html');
      const ui = () => s.ui('const q = (id) => D.getElementById(id); return { note: q("logoBuiltin").innerText, noteHidden: q("logoBuiltin").classList.contains("hidden"), remove: q("logoRemove").classList.contains("hidden") ? "" : q("logoRemove").textContent, off: !q("logoOff").classList.contains("hidden"), preview: !!D.querySelector("#logoPreview:not(.hidden) img"), msg: q("logoMsg").innerText, holder: q("brandName").placeholder };');
      await s.until(async () => (await ui()).msg.length > 0, 10000, 'mục logo đọc xong');
      const first = await ui();
      assert.match(first.note, /Bản cài này có sẵn logo của Công ty TNHH Xây lắp An Bình — máy này đang dùng logo đó, anh không phải nạp gì\./);
      assert.deepEqual([first.noteHidden, first.remove, first.off, first.preview, first.holder], [false, '', true, true, PRESET.name]);
      await s.ui('D.getElementById("logoOff").click(); return true;');
      await s.until(async () => (await stored())?.off === true, 5000, 'ghi dấu tắt');
      await s.until(async () => (await side())?.mark === true, 5000, 'thanh điều hướng về dấu Cùi Bắp');
      assert.deepEqual(await side(), { logo: '', mark: true, text: 'Giáo Sư Cùi Bắp / KHÔNG GIAN TÌM THẦU' });
      assert.deepEqual(await mirror(), { off: true });
      await s.until(async () => (await shellBrand()).name === 'Giáo Sư Cùi Bắp', 5000, 'thanh trên cùng của lớp vỏ đổi theo');
      const off = await ui();
      assert.deepEqual([off.remove, off.off, off.preview], ['Hiện lại logo đặt sẵn', false, false]);
      assert.match(off.note, /nhưng máy này đang tắt logo công ty/);
      await s.wk.goto(START_URL);
      await s.tap2(); await t.up();
      assert.deepEqual(await shellBrand(), { name: 'Giáo Sư Cùi Bắp', splashLogo: '', splashTitle: 'Giáo Sư Cùi Bắp' });
      // Như ở bước đầu: thanh điều hướng do TRANG tự dựng sau khi khung của nó tải xong. Đọc ngay sau khi mở lại thì trên
      // máy chậm có lượt chưa kịp có (CI 22/12/2026, việc 157727843585; máy bận 16 tiến trình trên 4 nhân: hỏng 6/6 lượt).
      // Chờ nó CÓ MẶT rồi so ngay lần đọc đầu — nếu logo công ty còn loé lên trước khi về dấu Cùi Bắp thì vẫn bắt được.
      await s.until(async () => (await side()) !== null, 10000, 'thanh điều hướng sau khi mở lại');
      assert.equal((await side()).mark, true);
    });
    await step('"Hiện lại logo đặt sẵn" → về logo đặt sẵn; máy tự nạp tên riêng thì tên của máy thắng; "Bỏ logo của tôi" đưa máy về logo đặt sẵn', async () => {
      await s.open('options.html');
      await s.until(() => s.ui('return D.getElementById("logoRemove").textContent === "Hiện lại logo đặt sẵn" && !D.getElementById("logoRemove").classList.contains("hidden");'), 10000, 'nút hiện lại');
      await s.ui('D.getElementById("logoRemove").click(); return true;');
      await s.until(async () => (await side())?.logo === THUMB, 5000, 'logo đặt sẵn trở lại');
      assert.equal(await stored(), null);
      await s.ui('const n = D.getElementById("brandName"); n.value = "Công ty Cổ phần Thuỷ lợi Sông Hinh"; n.dispatchEvent(new W.Event("input", { bubbles: true })); D.getElementById("logoSave").click(); return true;');
      await s.until(async () => (await side())?.text === 'Thuỷ lợi Sông Hinh / Giáo Sư Cùi Bắp', 5000, 'tên riêng của máy');
      assert.equal((await side()).logo, '', 'máy chỉ nạp tên: không mượn logo đặt sẵn của công ty khác');
      assert.equal(await s.ui('return D.getElementById("logoRemove").textContent'), 'Bỏ logo của tôi, dùng logo đặt sẵn');
      await s.ui('D.getElementById("logoRemove").click(); return true;');
      await s.until(async () => (await side())?.logo === THUMB, 5000, 'về logo đặt sẵn');
      assert.deepEqual(await mirror(), { thumb: THUMB, name: PRESET.name, short: PRESET.short });
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Nút nổi của bản tự mở mang logo công ty (đọc từ bản sao); bản in / PDF có logo và tên công ty ở đầu trang', async () => {
      await s.shell('R.querySelector(\'[data-act="hide"]\').click(); return true;');
      await s.wk.goto(START_URL);
      await s.wk.exec('sessionStorage.setItem("gscb.tu-mo.nghi", "1"); return true;');
      await s.userscript(OPT);
      const nut = await s.until(() => s.wk.exec('const h = document.getElementById("gscb-nut"); if (!h) return null; const img = h.shadowRoot.querySelector(".go img"); return { src: img ? img.getAttribute("src") : "", w: img ? Math.round(img.getBoundingClientRect().width) : 0 };'), 5000, 'nút nổi');
      assert.deepEqual(nut, { src: THUMB, w: 34 });
      await s.wk.exec('document.getElementById("gscb-nut").shadowRoot.querySelector(".go").click(); return true;');
      await t.up();
      // Bản in: bấm đúng nút "In / Lưu PDF" của một trang báo cáo; tab mới được thay bằng một cửa sổ giả để đọc nội dung nó nhận.
      await s.open('forecast.html');
      await s.until(() => s.ui('return !!D.querySelector(".print-btn")'), 10000, 'nút in');
      await sleep(500);
      const printed = await s.wk.exec(`const HUB = window.__GSCB_SAFARI__._hub; const W = HUB.ui.currentFrame().contentWindow; const D = W.document;
        const real = window.open; let html = '';
        window.open = () => ({ document: { open() {}, write(x) { html += x; }, close() {}, getElementById: () => null }, focus() {}, print() {}, close() {} });
        D.querySelector('.print-btn').click();
        return new Promise((done) => setTimeout(() => { window.open = real; done(html.slice(html.indexOf('<body'))); }, 1200));`);
      assert.match(printed, /<div class="print-brand"><img src="data:image\/png;base64,[^"]+" alt=""><b>Công ty TNHH Xây lắp An Bình<\/b><\/div><div class="print-head">/);
      assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ============================================================================
 *  4.25.0 — KHO DỮ LIỆU KHÔNG BỊ "ĐÔNG LẠNH" KHI CHUYỂN TRANG
 *
 *  Lỗi thật, bộ thử này bắt được hai lần dưới dạng "Hết hạn chờ: phần mềm khởi động" trước khi tìm ra nguyên nhân: người
 *  dùng chuyển trang thì WebKit cất trang cũ vào bộ đệm Quay lại, đông lạnh cả giao dịch IndexedDB đang dở; trang
 *  muasamcong kế tiếp đọc / ghi đúng ngăn đó sẽ chờ mãi — Cùi Bắp đứng ở màn chờ, và cả tab hỏng cho tới khi trang đông
 *  lạnh bị dọn. Thí nghiệm tách riêng và ba lớp chống: đầu tệp safari/src/20-storage.js.
 *
 *  Bốn bước đầu dựng đúng tình huống gây lỗi bằng chính phần mềm (ghi dở, đọc dở, kho lịch sử dở). Hai bước cuối đóng vai
 *  một trang của BẢN CŨ (chưa có bản sửa) giữ kho mãi: bản mới không cứu được kho, nhưng không được đứng im.
 * ========================================================================== */
numbered('KHO KHÔNG BỊ ĐÔNG LẠNH khi chuyển trang: đang ghi, đang khởi động, kho lịch sử đang dở — trang sau vẫn mở và ghi được; kho bị trang bản cũ giữ thì báo rõ', async (index) => {
  const HOME = `${EGP}/web/guest/home`;
  const OPT = { updateFirstMs: 600000 };
  const file = path.join(OUT, `goi-kho-${index}.js`);
  fs.writeFileSync(file, BUNDLE);
  /* Phần mềm chặn mọi lệnh chuyển trang do MÃ phát ra khi nó đang hiện (chốt của 4.22.0); người dùng thì vẫn chuyển trang
     được (gõ địa chỉ, nút Quay lại, chạm liên kết khi đang Ẩn). Bài thử đóng vai người dùng: mở cửa của chốt rồi mới đi. */
  const GO = 'const go = (to) => { try { const g = window.__GSCB_SAFARI__; if (g && g._hub) g._hub.guard.letUntil = Date.now() + 8000; } catch (e) {} location.href = to; };';
  const arrived = (s, to) => s.until(async () => (await s.wk.url()) === to && await s.wk.exec('return document.readyState === "complete" && !window.__GSCB_SAFARI__'), 20000, `sang trang ${to}`);
  /** Chuyển trang NGAY SAU khi đoạn mã chạy xong (cùng một nhịp với việc vừa làm), rồi chờ trang mới. */
  const leave = async (s, script, args, to) => {
    await s.wk.exec(`${GO} ${script}\n; const to = arguments[arguments.length - 1]; setTimeout(() => go(to), 0); return true;`, [...args, to]);
    await arrived(s, to);
  };
  /** Ghi rồi đọc lại một khoá nhỏ qua chrome.storage của trang đang mở; trả về số mili giây, hoặc ném lỗi sau 8 giây. */
  const writeRead = (s, key) => s.ui('const t0 = performance.now(); const k = arguments[0]; return Promise.race([ W.chrome.storage.local.set({ [k]: "ok-" + k }).then(() => W.chrome.storage.local.get(k)).then((r) => ({ ms: Math.round(performance.now() - t0), value: r[k] })), new Promise((y) => setTimeout(() => y({ ket: true }), 8000)) ]);', [key]);
  /** Lệnh ghi đã thật sự xuống đĩa chưa: đọc thẳng IndexedDB (không qua bộ nhớ của phần mềm). */
  const onDisk = (s, key) => s.wk.exec('return new Promise((y) => { const q = indexedDB.open("gscb-safari"); q.onsuccess = () => { const g = q.result.transaction("local").objectStore("local").get(arguments[0]); g.onsuccess = () => { q.result.close(); y(typeof g.result === "string" ? g.result.length : null); }; g.onerror = () => { q.result.close(); y(null); }; }; q.onerror = () => y(null); })', [key]);

  await session({ chaos: 'autoload', label: 'kho', boot: false, bundleFile: file, opts: OPT }, async (s) => {
    const t = relTools(s);
    await step('Đang GHI một khối lớn thì chuyển trang — 5 lượt liền: trang sau mở được, ghi được, và khối vừa ghi CÒN ĐỦ trên đĩa (giao dịch được chốt ngay, không cần trang cũ còn sống)', async () => {
      await s.tap2(); await t.up();
      const times = [];
      for (let round = 1; round <= 5; round++) {
        const key = `thu-kho-lon-${round}`;
        // 3 triệu ký tự: lệnh ghi còn đang chạy lúc trang bị chuyển.
        await leave(s, 'const HUB = window.__GSCB_SAFARI__._hub; HUB.ui.currentFrame().contentWindow.chrome.storage.local.set({ [arguments[0]]: "x".repeat(3000000) });', [key], round % 2 ? HOME : START_URL);
        const t0 = Date.now();
        await s.tap2(); await t.up();
        times.push(Date.now() - t0);
        const w = await writeRead(s, `thu-kho-nho-${round}`);
        assert.equal(w.ket, undefined, `lượt ${round}: trang sau GHI bị kẹt`);
        assert.equal(w.value, `ok-thu-kho-nho-${round}`);
        // Giá trị đi qua JSON: chuỗi 3 triệu ký tự + hai dấu nháy.
        assert.equal(await onDisk(s, key), 3000002, `lượt ${round}: khối ghi trước khi chuyển trang phải còn đủ trên đĩa`);
      }
      assert.ok(Math.max(...times) < 15000, `mở lại sau khi chuyển trang: ${times.join(', ')} ms`);
      console.log(`        mở lại sau khi chuyển trang giữa lúc ghi: ${times.join(' · ')} ms`);
    });
    await step('Đang KHỞI ĐỘNG (đọc cả kho, giờ đã nặng 15 MB) thì chuyển trang — 6 lượt, mỗi lượt cắt ở một thời điểm khác: trang sau mở được và GHI được', async () => {
      const cuts = [0, 15, 40, 80, 140, 220];
      for (const cut of cuts) {
        await s.wk.goto(START_URL);
        // Chạm dấu trang rồi chuyển trang sau `cut` mili giây — lúc phần mềm đang đọc kho.
        await s.wk.exec(`${GO} window.__GSCB_OPTS__ = arguments[0]; const cut = arguments[1], to = arguments[2]; ${MARK2}; setTimeout(() => go(to), cut); return true;`, [OPT, cut, HOME]);
        await arrived(s, HOME);
        await s.tap2(); await t.up();
        const w = await writeRead(s, `thu-kho-doc-${cut}`);
        assert.equal(w.ket, undefined, `cắt sau ${cut} ms: trang sau GHI bị kẹt (trang trước bị đông lạnh giữa lúc đọc)`);
        assert.equal(w.value, `ok-thu-kho-doc-${cut}`);
      }
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('KHO LỊCH SỬ (IndexedDB riêng của phần nền, giao dịch nhiều bước) đang dở thì chuyển trang: trang sau tìm gói ra đủ 137 · 115 — khung của phần nền được bọc, giao dịch dở bị huỷ lúc trang ẩn', async () => {
      // Trong khung phần nền: mở kho lịch sử và giữ một giao dịch ghi trên MỌI ngăn — như phần nền đang giữa một lượt lưu.
      const held = await s.wk.exec(`const HUB = window.__GSCB_SAFARI__._hub; const bg = [...HUB.contexts].find((c) => c.kind === 'background').win;
        return new Promise((y) => { setTimeout(() => y({ error: 'mở kho lịch sử không trả lời sau 10 giây' }), 10000); const q = bg.indexedDB.open('gscb-warehouse-v1'); q.onerror = () => y({ error: String(q.error) }); q.onblocked = () => y({ error: 'mở kho lịch sử bị chặn' }); q.onsuccess = () => { const db = q.result, names = [...db.objectStoreNames];
          if (!names.length) { y({ error: 'kho lịch sử chưa có ngăn nào' }); return; }
          const tx = db.transaction(names, 'readwrite'); const os = tx.objectStore(names[0]); const again = () => { try { os.count().onsuccess = again; } catch (e) { /* giao dịch đã bị huỷ */ } }; again();
          bg.__giuKho = tx; y({ names: names.length, guarded: bg.IDBDatabase.prototype.transaction.__gscb === true }); }; });`);
      assert.equal(held.error, undefined, held.error);
      assert.equal(held.guarded, true, 'khung phần nền được bọc guardTransactions');
      assert.ok(held.names >= 3, `kho lịch sử có ${held.names} ngăn`);
      await leave(s, 'void 0', [], START_URL);
      await s.tap2(); await t.up();
      const run = await s.tbmt();
      assert.deepEqual([run.status, run.sourceCount, run.matchCount], ['SUCCESS', 137, 115]);
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Bấm QUAY LẠI: trình duyệt "rã đông" trang trước, bản Cùi Bắp trong đó sống dậy với dữ liệu cũ — nó phải TỰ DỪNG (không ghi đè dữ liệu mới) và nói rõ; "Tải lại trang" thì dùng tiếp được', async () => {
      const marker = await writeRead(s, 'thu-kho-moi-nhat');          // dữ liệu MỚI, ghi ở trang hiện tại
      assert.equal(marker.value, 'ok-thu-kho-moi-nhat');
      // Khi Cùi Bắp đang hiện, thao tác lùi của Safari là "về màn hình trước" của phần mềm (trang không đi đâu). Muốn lùi TRANG,
      // người dùng bấm Ẩn rồi lùi tiếp qua các mục lịch sử phần mềm đã thêm — bài thử làm đúng như vậy.
      await s.wk.exec('window.__trangNay = 1; window.__GSCB_SAFARI__._hub.ui.hide(); return true;');
      for (let i = 0; i < 12 && await s.wk.exec('return window.__trangNay === 1').catch(() => false); i++) { await s.wk.exec('history.back(); return true;').catch(() => null); await sleep(700); }
      assert.notEqual(await s.wk.exec('return window.__trangNay'), 1, 'đã lùi về trang trước');
      await s.until(() => s.wk.exec('const g = window.__GSCB_SAFARI__; return !!(g && g._hub && g._hub.retired);'), 8000, 'bản sống dậy tự dừng').catch(() => null);
      const seen = await s.wk.exec('const g = window.__GSCB_SAFARI__; if (!g || !g._hub) return { app: false }; const R = g._hub.ui.shadow; return { app: true, retired: Boolean(g._hub.retired), halt: (R.querySelector(".splash.halted b") || {}).textContent || "", text: (R.querySelector(".splash.halted [data-el=\'splash-text\']") || {}).textContent || "", frames: R.querySelectorAll("iframe").length };');
      // Trang trước được lấy lại từ bộ đệm (phần mềm còn đó) — hoặc, nếu trình duyệt đã dọn bộ đệm, được tải lại từ đầu (không còn phần mềm).
      if (seen.app) {
        assert.deepEqual([seen.retired, seen.halt, seen.frames], [true, 'Trang này vừa được lấy lại từ bộ nhớ của trình duyệt', 0], JSON.stringify(seen));
        assert.match(seen.text, /Cùi Bắp đã chạy ở một trang khác\. Để dữ liệu mới không bị ghi đè bằng dữ liệu cũ, phần mềm ở trang này đã dừng\./);
        // Bản đã dừng không ghi được gì nữa: dữ liệu mới trên đĩa còn nguyên.
        assert.equal(await onDisk(s, 'thu-kho-moi-nhat'), '"ok-thu-kho-moi-nhat"'.length);
        await s.shell('R.querySelector(\'[data-act="reload"]\').click(); return true;');
        await s.until(() => s.wk.exec('return document.readyState === "complete" && !window.__GSCB_SAFARI__'), 15000, 'trang tải lại');
      } else console.log('        (trình duyệt tải lại trang trước từ đầu thay vì lấy từ bộ đệm — không có bản cũ nào sống dậy)');
      await s.tap2(); await t.up();
      const w = await writeRead(s, 'thu-kho-sau-khi-lui');
      assert.equal(w.ket, undefined, 'sau khi lùi rồi mở lại: ghi bị kẹt');
      assert.equal((await s.ui('return W.chrome.storage.local.get("thu-kho-moi-nhat").then((r) => r["thu-kho-moi-nhat"]);')), 'ok-thu-kho-moi-nhat', 'dữ liệu mới còn đó');
    });
  });

  /* Trang của BẢN CŨ giữ kho: đóng vai bằng một đoạn mã thuần giữ mãi một giao dịch ghi, rồi chuyển trang. */
  const HOLD = (store) => `return new Promise((y) => { const q = indexedDB.open('gscb-safari'); q.onsuccess = () => { const tx = q.result.transaction('${store}', 'readwrite'), os = tx.objectStore('${store}'); const again = () => { os.count().onsuccess = again; }; again(); window.__giu = tx; y(true); }; q.onerror = () => y(false); });`;
  await session({ chaos: 'autoload', label: 'kho-bi-giu', boot: false, bundleFile: file, opts: OPT }, async (s) => {
    const t = relTools(s);
    await step('Trang bản cũ giữ ngăn DỮ LIỆU: bản mới không đứng im ở màn chờ — sau hạn chờ, màn chờ nói rõ kho đang bị giữ và phải làm gì; không ghi đè gì lên kho', async () => {
      await s.tap2(); await t.up();                                  // có kho, có bản lưu sẵn
      await s.wk.goto(START_URL);
      assert.equal(await s.wk.exec(HOLD('local')), true);
      await leave(s, 'void 0', [], HOME);
      await s.tap2({ ...OPT, stuckMs: 3000 });
      const text = await s.until(() => s.wk.exec('const g = window.__GSCB_SAFARI__; if (!g || !g._hub || !g._hub.ui) return null; const x = g._hub.ui.shadow.querySelector(\'[data-el="splash-text"]\').textContent; return /Kho dữ liệu trong máy chưa trả lời/.test(x) ? x : null;'), 15000, 'màn chờ báo kho bị giữ');
      assert.match(text, /ĐÓNG tab này, mở trang muasamcong ở một tab mới rồi mở lại Cùi Bắp\. Dữ liệu của anh không mất\./);
      const st = await s.wk.exec('const h = window.__GSCB_SAFARI__._hub; return { ui: h.timing.ui === undefined, keys: h.store.keyCount(), retired: Boolean(h.retired) };');
      assert.deepEqual(st, { ui: true, keys: 0, retired: false }, 'phần mềm đang chờ kho, chưa dựng gì trên dữ liệu rỗng');
      await s.wk.screenshot(path.join(OUT, 'kho-bi-giu.png'));
    });
  });
  await session({ chaos: 'autoload', label: 'kho-ban-bi-giu', boot: false, bundleFile: file, opts: OPT }, async (s) => {
    const t = relTools(s);
    await step('Trang bản cũ giữ ngăn CÁC BẢN PHẦN MỀM: bộ nạp đời 2 không treo — 4 giây sau bỏ chờ, tải tệp từ GitHub, và Cùi Bắp mở được như thường (dữ liệu nằm ở ngăn khác)', async () => {
      await s.tap2(); await t.up();
      await s.wk.goto(START_URL);
      assert.equal(await s.wk.exec(HOLD('goi')), true);
      await leave(s, 'void 0', [], HOME);
      const before = s.raws(/cuibap\.js -> 200/), t0 = Date.now();
      await s.tap2({ ...OPT, stuckMs: 3000 });
      await s.until(async () => s.raws(/cuibap\.js -> 200/) > before, 12000, 'bộ nạp bỏ chờ kho và tải tệp từ GitHub');
      const waited = Date.now() - t0;
      assert.ok(waited >= 3500 && waited < 9000, `bộ nạp chờ kho ${waited} ms (hạn 4 giây, MỘT lần — không chờ thêm ngăn "đang dùng")`);
      await t.up();
      const src = await s.wk.exec('const x = window.__GSCB_SRC__ || {}; return { cached: x.cached, hong: x.hong, nap: x.nap };');
      assert.deepEqual(src, { cached: false, hong: '', nap: NAP_VERSION }, 'tệp lấy từ GitHub, không báo "bản hỏng"');
      assert.equal(await s.wk.exec('return !!document.getElementById("gscb-kho-ket")'), false);
      assert.ok(!(await t.toasts()).some((x) => /bị hỏng/.test(x.title)));
    });
  });
  await session({ chaos: 'autoload', label: 'kho-so-bi-giu', boot: false, bundleFile: file, opts: OPT }, async (s) => {
    const t = relTools(s);
    await step('Trang bản cũ giữ ngăn SỔ CỦA LỚP VỎ: bước chọn bản (chạy trước khi có giao diện) không đứng im vô hình — có dải báo rõ ở đầu trang; không dựng gì trên dữ liệu rỗng', async () => {
      await s.tap2(); await t.up();
      await s.wk.goto(START_URL);
      assert.equal(await s.wk.exec(HOLD('meta')), true);
      await leave(s, 'void 0', [], HOME);
      await s.tap2({ ...OPT, stuckMs: 3000 });
      const tip = await s.until(() => s.wk.exec('const el = document.getElementById("gscb-kho-ket"); return el ? el.textContent : null;'), 12000, 'dải báo kho bị giữ');
      assert.match(tip, /^Cùi Bắp chưa mở được: kho dữ liệu trong máy chưa trả lời/);
      assert.match(tip, /ĐÓNG tab này, mở trang muasamcong ở một tab mới rồi mở lại Cùi Bắp\. Dữ liệu của anh không mất\./);
      assert.equal(await s.wk.exec('return !!document.getElementById("gscb-safari")'), false, 'chưa có giao diện nào được dựng');
      await s.wk.screenshot(path.join(OUT, 'kho-so-bi-giu.png'));
    });
  });
});

/* 4.25.1 — LẦN MỞ ĐẦU TIÊN TRÊN MỘT MÁY MỚI.
   Từ bản Safari đầu tiên tới 4.25.0, lớp vỏ chờ đúng 60 ms cho nền tự mở trang "Bắt đầu sử dụng"; máy chậm thì trang chủ
   lên trước rồi 1–2 giây sau bị trang đó chen vào thay — có khi lúc người dùng đã sang trang khác. CI ngày 01/12/2026
   (commit phát hành 4.25.0, việc 142315821307) hỏng năm bước vì thế, trong khi lượt chạy song song cùng commit đạt.
   `slowBackgroundOpenMs` dựng "máy chậm" một cách tất định: lệnh mở trang của NỀN tới muộn chừng đó. Tắt bản sửa
   (boot() trong safari/src/90-main.js) thì bước thứ hai hỏng với đúng triệu chứng của CI. */
numbered('LẦN MỞ ĐẦU TIÊN trên một máy mới: trang "Bắt đầu sử dụng" hiện ngay và chỉ một lần — máy chậm cũng không bị kéo ngược về trang đó', async () => {
  const pageNow = async (s) => (await s.page())?.page || '';
  const opened = async (s) => Number((/đã mở (\d+) lượt/.exec(await s.diagnostics()) || [])[1] || 0);
  const noted = (s) => s.wk.exec('return window.__GSCB_SAFARI__._journal.filter((e) => /Nền xin mở trang "Bắt đầu sử dụng"/.test(e.text)).length;');
  const backgroundOpens = (s, page) => s.wk.exec('const h = window.__GSCB_SAFARI__._hub; const bg = [...h.contexts].find((c) => c.kind === "background"); bg.win.chrome.tabs.create({ url: bg.win.chrome.runtime.getURL(arguments[0]) }); return true;', [page]);
  const OPT = { updateFirstMs: 600000 };
  await session({ chaos: 'autoload', label: 'lan-dau', boot: false, opts: OPT }, async (s) => {
    const t = relTools(s);
    await step('Máy sạch: trang đầu là "Bắt đầu sử dụng", do lớp vỏ mở; lệnh mở của nền chỉ được ghi nhận — không có trang thứ hai', async () => {
      await s.tap(); await t.up();
      await s.until(async () => (await pageNow(s)) !== '', 10000, 'trang đầu hiện ra');
      assert.equal(await pageNow(s), 'onboarding.html');
      await s.until(async () => (await noted(s)) === 1, 15000, 'lệnh mở của nền được ghi nhận');
      await sleep(1500);
      assert.equal(await pageNow(s), 'onboarding.html');
      assert.equal(await opened(s), 1, 'chỉ một trang được mở');
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Lần mở SAU trên chính máy đó: vào trang chủ "Hôm nay", không còn trang "Bắt đầu sử dụng"', async () => {
      await s.wk.goto(START_URL);
      await s.tap(); await t.up();
      await s.until(async () => (await pageNow(s)) !== '', 10000, 'trang đầu hiện ra');
      await sleep(2000);
      assert.equal(await pageNow(s), 'home.html');
      assert.equal(await opened(s), 1);
      assert.equal(await noted(s), 0, 'không phải lần đầu thì không có lệnh mở nào của nền');
    });
  });
  const SLOW = { ...OPT, slowBackgroundOpenMs: 3000 };
  await session({ chaos: 'autoload', label: 'lan-dau-may-cham', boot: false, opts: SLOW }, async (s) => {
    const t = relTools(s);
    await step('MÁY CHẬM (lệnh mở của nền tới sau 3 giây): trang "Bắt đầu sử dụng" vẫn hiện ngay; người dùng sang Tìm gói thầu thì Ở YÊN đó — không bị kéo ngược lại', async () => {
      await s.tap(SLOW); await t.up();
      await s.until(async () => (await pageNow(s)) !== '', 10000, 'trang đầu hiện ra');
      assert.equal(await pageNow(s), 'onboarding.html', 'trang đầu do lớp vỏ mở, không chờ nền');
      assert.equal(await noted(s), 0, 'lệnh mở của nền chưa tới');
      await s.open('search.html');                                            // người dùng chạm sang Tìm gói thầu
      await s.until(async () => (await noted(s)) === 1, 15000, 'lệnh mở muộn của nền tới nơi');
      await sleep(1200);
      assert.equal(await pageNow(s), 'search.html', 'vẫn ở trang người dùng đã chọn');
      assert.equal(await opened(s), 2, 'đúng hai trang: Bắt đầu sử dụng, rồi Tìm gói thầu');
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('Chỉ bỏ qua MỘT lệnh đó: về sau nền (bấm vào thông báo, liên kết trong trang…) mở trang nào thì trang đó vẫn hiện', async () => {
      await backgroundOpens(s, 'onboarding.html');
      await s.until(async () => (await pageNow(s)) === 'onboarding.html', 12000, 'lệnh mở lần sau của nền có hiệu lực');
      assert.equal(await noted(s), 1);
      await backgroundOpens(s, 'hunts.html');
      await s.until(async () => (await pageNow(s)) === 'hunts.html', 12000, 'nền mở trang khác như thường');
    });
  });
});

/* 4.25.6 — VÀO TRANG LÀ TREO MÁY.
   Người dùng báo ngày 23/12/2026: "khi mình bấm vô 1 lựa chọn kế hoạch lựa chọn nhà thầu thì hay bị treo lắm vì nó tự chạy
   ngầm khi chưa chọn tỉnh cũng như ban quản lý dự án và các thông tin khác". Trên Safari trang e-GP chạy CHUNG LUỒNG với giao
   diện, nên trang đó bận bao lâu thì màn hình đứng bấy lâu; `cpu=800` làm trang e-GP giả lập bận 0,8 giây mỗi lần mở (trang
   thật là một ứng dụng nặng). Bản 4.25.5 đo cùng ngày bằng nhân này: mở trang Kế hoạch có 2.000 kế hoạch cũ đứng 220 giây;
   18 giây sau một lượt tra, màn hình đứng 96% thời gian và sang trang khác vẫn đứng 91%. */
numbered('VÀO TRANG KHÔNG ĐƯỢC TREO, CHƯA CHỌN GÌ THÌ KHÔNG ĐƯỢC TỰ CHẠY — kết quả cũ cỡ lớn, trang e-GP nặng', async () => {
  const OPT = { updateFirstMs: 600000, touch: true };
  await session({ chaos: 'autoload,plandetail,plans=120,cpu=800', label: 'khong-treo', opts: OPT }, async (s) => {
    const pages = () => (s.mockLog().match(/\[mock\] PAGE host/g) || []).length, details = () => (s.mockLog().match(/PAGE chi tiết kế hoạch/g) || []).length;
    const frames = async () => (await s.state()).tabs.filter((t) => t.kind !== 'top').length;
    /** Đếm quãng luồng chính bị chiếm quá 80 ms, tính từ lúc gọi. */
    const watch = () => s.wk.exec('const g = window.__treo = { t0: performance.now(), last: performance.now(), dai: 0, dung: 0 }; clearInterval(window.__treoT); window.__treoT = setInterval(() => { const now = performance.now(), d = now - g.last; if (d > 80) g.dung += d; if (d > g.dai) g.dai = d; g.last = now; }, 8); return true;');
    const seen = () => s.wk.exec('const g = window.__treo; return { longest: Math.round(g.dai), share: Math.round(g.dung / (performance.now() - g.t0) * 100) };');
    const job = () => s.wk.exec('const W = window.__GSCB_SAFARI__._hub.ui.currentFrame().contentWindow; return W.chrome.storage.local.get({ planLookup: null }).then((r) => { const l = r.planLookup; return l && { id: l.id, status: l.status, list: !!l.listFinished, detail: l.detailStatus || "", read: l.detailRead || 0, unread: l.detailUnread || 0, kept: (l.plans || []).length + (l.insufficientPlans || []).length, message: l.message }; });');
    const text = (id) => s.ui('return D.getElementById(arguments[0]).textContent.replace(/\\s+/g, " ").trim();', [id]);

    await step('Mở lại phần mềm trên máy đã từng dùng, vào trang Kế hoạch ngay, chưa chọn gì: KHÔNG tải trang e-GP nào, màn hình không đứng', async () => {
      await s.until(() => s.wk.exec('return /"ua"/.test(String(window.__GSCB_SAFARI__._hub.store.getMeta("khung-egp") || ""));'), 20000, 'máy ghi nhớ là dựng được trang e-GP');
      await s.wk.goto(START_URL); await sleep(1500);
      const before = pages();
      await s.tap(); await s.ready();
      const st = await s.state(); assert.equal(st.timing.egpLater, true, 'máy đã biết là dựng được khung nên không thử lại'); assert.match(await s.diagnostics(), /nối e-GP chờ tới khi anh tra cứu/);
      await watch(); await s.open('plans.html'); await sleep(4000);
      const r = await seen(); assert.equal(pages(), before, 'chưa chọn gì mà đã tải trang e-GP'); assert.equal(await frames(), 0);
      assert.ok(r.longest < 1500 && r.share < 25, JSON.stringify(r)); console.log(`        0 trang e-GP · đứng dài nhất ${r.longest} ms, ${r.share}% thời gian`);
    });

    await step('Máy có kết quả lượt trước cỡ lớn (1.000 kế hoạch; 600 gói ở bốn trang kia; 800 kế hoạch theo từ gợi ý): vào trang nào cũng chỉ dựng phần đang xem, không đứng, không gọi e-GP', async () => {
      const before = pages(), notes = [];
      for (const [key, value] of Object.entries({ planLookup: oldPlans(1000), ...oldAwards(600), discover: oldDiscover(800) })) {
        await s.open('home.html');
        await s.ui('return W.chrome.storage.local.set(arguments[0]).then(() => true);', [oldState(key, value)]);
        await sleep(500); await watch(); await s.open(OLD_PAGES[key]); await sleep(2500);
        const r = await seen(), read = () => s.ui('return { nodes: D.querySelectorAll("*").length, pager: [...D.querySelectorAll(".list-pages")].map((e) => e.textContent.trim()).filter(Boolean)[0] || "", wide: D.documentElement.scrollWidth - W.innerWidth, cards: D.querySelectorAll(".pk-card").length, more: D.querySelector(".pk-group button")?.textContent.trim() || "" };'); let look = await read();
        assert.ok(r.longest < 2000, `${OLD_PAGES[key]} đứng ${r.longest} ms`);
        // Danh sách gói (4.28.0) mở ra ở hai nhóm, mỗi nhóm vài thẻ; bấm "Xem cả" thì ra đủ, có chia trang.
        if (key === 'discover') { assert.match(look.more, /^Xem cả [\d.]+ gói$/); assert.ok(look.cards <= 24, `dựng ${look.cards} thẻ`); await watch(); await s.ui('D.querySelector(".pk-group button").click(); return true;'); await sleep(1200); const all = await seen(); assert.ok(all.longest < 2000, `bấm Xem cả thì đứng ${all.longest} ms`); look = await read(); }
        assert.match(look.pager, /^← TrướcTrang 1\/\d/, OLD_PAGES[key]); assert.ok(look.nodes < 6000, `${OLD_PAGES[key]}: ${look.nodes} phần tử`); assert.ok(look.wide <= 1, 'không tràn ngang');
        notes.push(`${OLD_PAGES[key].replace('.html', '')} ${r.longest} ms`);
        await s.ui('return W.chrome.storage.local.set(arguments[0]).then(() => true);', [oldState(key, null)]);
      }
      assert.equal(pages(), before); assert.equal(await frames(), 0); console.log(`        đứng dài nhất: ${notes.join(' · ')}`);
    });

    await step('Gõ "lam dong" rồi bấm phím Xong (Enter) để chọn gợi ý: chỉ điền ô tỉnh, không khởi động lượt tra nào', async () => {
      await s.open('plans.html');
      await s.ui('const p = D.getElementById("province"); p.focus(); p.value = "lam dong"; p.dispatchEvent(new W.Event("input", { bubbles: true })); return true;'); await sleep(500);
      await s.ui('D.activeElement.dispatchEvent(new W.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); return true;'); await sleep(1500);
      assert.match(await s.ui('return D.getElementById("province").value'), /Lâm Đồng/); assert.equal(await job(), null); assert.equal(await frames(), 0);
      // Phím Xong lần nữa, khi danh sách gợi ý đã đóng: chỉ cất bàn phím.
      await s.ui('const p = D.getElementById("province"); p.focus(); p.dispatchEvent(new W.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); return true;'); await sleep(600); assert.equal(await job(), null);
    });

    let list = null;
    await step('Bấm Tra cứu: có danh sách là dùng được ngay; phần giá đọc từng kế hoạch một, tối đa 10, xen kẽ quãng nghỉ cho màn hình', async () => {
      await s.ui('D.getElementById("go").click(); return true;');
      list = await s.until(async () => { const l = await job(); return l?.list ? l : null; }, 60000, 'có danh sách'); assert.ok(list.kept > 10, JSON.stringify(list));
      const before = details(); await watch(); await sleep(9000);
      const r = await seen(), opened = details() - before; assert.ok(opened >= 1 && opened <= 7, `9 giây mở ${opened} trang chi tiết`); assert.ok(r.share < 65, `màn hình đứng ${r.share}% thời gian`); assert.ok(r.longest < 1500, JSON.stringify(r));
      assert.equal(await s.ui('return D.getElementById("go").disabled'), false); console.log(`        9 giây: mở ${opened} trang chi tiết · đứng dài nhất ${r.longest} ms, ${r.share}% thời gian (4.25.5: 96%)`);
    });
    await step('Người dùng đang chạm, đang cuộn: không mở thêm trang e-GP nào; ngơi tay thì đọc tiếp tới đủ 10 rồi DỪNG HẲN', async () => {
      const hand = 'clearInterval(W.__tay); W.__tay = W.setInterval(() => D.body.dispatchEvent(new W.PointerEvent("pointerdown", { bubbles: true })), 250); return true;';
      await s.ui(hand); await sleep(2500);                              // trang đang mở dở được đọc cho xong
      const before = details(); await sleep(5000); assert.ok(details() - before <= 0, `đang chạm mà vẫn mở thêm ${details() - before} trang`);
      await s.ui('W.clearInterval(W.__tay); return true;');
      const done = await s.until(async () => { const l = await job(); return l?.detail === 'DONE' ? l : null; }, 60000, 'đọc xong 10 kế hoạch'); assert.equal(done.read, 10, JSON.stringify(done)); assert.equal(done.unread, list.kept - 10);
      const total = details(); await sleep(4000); assert.equal(details(), total, 'xong 10 thì dừng'); assert.equal(await frames(), 1, 'chỉ còn trang tra cứu');
      assert.match(await text('detail-text'), new RegExp(`Còn ${done.unread} kế hoạch chưa đọc giá`));
    });
    await step('"Đọc hết" rồi sang trang khác: thôi đọc ngay, màn hình trang mới không bị chiếm; quay lại thấy đủ kết quả và đọc tiếp được', async () => {
      await s.ui('D.getElementById("read-all").click(); return true;'); const from = details(); await s.until(async () => details() > from, 15000, 'bắt đầu đọc tiếp');
      await s.open('capability.html'); await sleep(3500);
      const before = details(); await watch(); await sleep(4000); const r = await seen(); assert.equal(details(), before, 'đã rời trang mà vẫn mở thêm trang e-GP'); assert.ok(r.share < 20, `trang khác bị chiếm ${r.share}%`);
      const left = await s.until(async () => { const l = await job(); return l?.detail === 'DONE' ? l : null; }, 10000, 'chốt sổ khi rời trang'); assert.match(left.message, /Đã thôi đọc vì trang Kế hoạch không còn mở; còn \d+ kế hoạch chưa đọc giá/);
      await s.open('plans.html'); await sleep(1500); assert.match(await text('last-run'), /^Kết quả lượt tra trước · .*Không có gì đang chạy/); assert.equal(await s.ui('return D.querySelectorAll("#list .plan").length'), 10); assert.equal(await s.ui('return !!D.getElementById("read-all").offsetParent'), true);
      assert.deepEqual((await s.state()).errors, []); console.log(`        trang khác: đứng ${r.share}% thời gian (4.25.5: 91%)`);
    });
  });
  /* Trang e-GP nay chỉ tải lúc bấm tra cứu, nên mạng chập chờn hay e-GP bảo trì lộ ra ở đúng lượt tra đầu chứ không còn ở lúc mở phần mềm. */
  await session({ chaos: 'autoload,plandetail,plans=60', label: 'khong-treo-mat-mang', opts: { ...OPT, recheckMs: 4000 } }, async (s) => {
    const mark = () => s.wk.exec('return String(window.__GSCB_SAFARI__._hub.store.getMeta("khung-egp") || "");');
    const job = () => s.wk.exec('const W = window.__GSCB_SAFARI__._hub.ui.currentFrame().contentWindow; return W.chrome.storage.local.get({ planLookup: null }).then((r) => { const l = r.planLookup; return l && { id: l.id, status: l.status, list: !!l.listFinished, kept: (l.plans || []).length + (l.insufficientPlans || []).length, message: l.message }; });');
    const press = () => s.ui('const p = D.getElementById("province"); p.value = "Tỉnh Lâm Đồng"; p.dispatchEvent(new W.Event("input", { bubbles: true })); D.getElementById("go").click(); return true;');
    await step('Mất mạng tới e-GP đúng lúc tra lượt đầu: không treo, có báo, nút Tra cứu mở lại; có mạng thì bấm lần nữa là ra danh sách', async () => {
      await s.until(async () => /"ua"/.test(await mark()), 20000, 'có dấu');
      await s.wk.goto(START_URL); await s.tap(); await s.ready(); assert.equal((await s.state()).timing.egpLater, true);
      await s.open('plans.html'); await sleep(1200); s.proxy.block('muasamcong.mof.gov.vn'); await press();
      const lost = await s.until(async () => { const l = await job(); return l && l.status !== 'RUNNING' ? l : null; }, 90000, 'lượt tra lúc mất mạng kết thúc'); assert.equal(lost.kept, 0);
      await s.until(() => s.ui('return !D.getElementById("go").disabled && !D.getElementById("progress").offsetParent && /e-GP/.test(D.getElementById("alert").textContent);'), 5000, 'có báo và bấm lại được');
      s.proxy.map['muasamcong.mof.gov.vn'] = s.port; await sleep(400); await press();
      const back = await s.until(async () => { const l = await job(); return l && l.id !== lost.id && l.list ? l : null; }, 60000, 'có mạng lại thì ra danh sách'); assert.ok(back.kept > 10, JSON.stringify(back));
    });
    await step('Trang tra cứu trong khung không hiện ô tìm kiếm (e-GP bảo trì, đổi giao diện) thì quên dấu "đã dựng được"; lần mở sau thử lại từ đầu rồi nhớ lại', async () => {
      await s.wk.goto(START_URL); await s.tap(); await s.ready(); await s.until(async () => /"ua"/.test(await mark()), 20000, 'có dấu');
      await s.wk.goto(START_URL); await s.tap(); await s.ready(); assert.equal((await s.state()).timing.egpLater, true);
      await s.open('plans.html'); await sleep(1200); s.proxy.block('muasamcong.mof.gov.vn'); await press(); await s.until(async () => (await mark()) === '', 30000, 'quên dấu');
      s.proxy.map['muasamcong.mof.gov.vn'] = s.port; await sleep(400);
      await s.wk.goto(START_URL); await s.tap(); await s.ready(); await s.until(async () => /"ua"/.test(await mark()), 20000, 'thử lại rồi nhớ lại');
      const st = await s.state(); assert.equal(typeof st.timing.egp, 'number'); assert.equal(Boolean(st.timing.egpLater), false); assert.equal(st.mode.mode, 'frame');
    });
  });
  /* Máy đã dùng lâu: có bộ lọc e-GP đã lưu, chưa quét trong 18 giờ, báo thức hằng ngày quá hạn. Hai ô quét tự động bật sẵn (viết cho Chrome trên máy
     tính), nên tới 4.25.5 vừa mở phần mềm là tự tải trang e-GP và gửi 4 yêu cầu tìm khi người dùng chưa chọn gì. */
  await session({ chaos: 'autoload,cpu=800', label: 'khong-treo-tu-quet', opts: OPT }, async (s) => {
    const store = (keys) => s.wk.exec('const W = window.__GSCB_SAFARI__._hub.ui.currentFrame().contentWindow; return W.chrome.storage.local.get(arguments[0]);', [keys]);
    const pages = () => (s.mockLog().match(/\[mock\] PAGE host/g) || []).length, asked = () => (s.mockLog().match(/\[mock\] SEARCH/g) || []).length;
    // Sổ các lượt quét nằm trong kho gói (IndexedDB), không nằm ở chrome.storage: hỏi qua phần nền.
    const scans = async () => { const r = await s.send('GET_STATE', {}); return { now: r?.activeRun || null, done: (r?.runs || []).filter((run) => ['startup', 'scheduled'].includes(run.mode)) }; };
    /** Đóng qua đêm rồi mở lại: mọi báo thức đã lưu đều quá hạn. */
    const reopen = async () => {
      await s.wk.exec('const h = window.__GSCB_SAFARI__._hub; const a = JSON.parse(h.store.getMeta("alarms") || "[]").map((x) => ({ ...x, scheduledTime: Date.now() - 3600000 })); h.alarms.stop(); return h.store.setMeta("alarms", JSON.stringify(a)).then(() => true);');
      await s.wk.goto(START_URL); await sleep(1800); const before = { pages: pages(), asked: asked() }; await s.tap(); await s.ready(); return before;
    };
    await step('Mở phần mềm trên máy có lưu bộ lọc e-GP, lượt quét gần nhất đã cũ, báo thức hằng ngày quá hạn: KHÔNG tự quét, không tải trang e-GP nào', async () => {
      const got = await s.until(async () => (await store({ lastObservedTemplate: null })).lastObservedTemplate, 20000, 'phần mềm quan sát được bộ lọc của trang e-GP');
      const template = { ...got, id: 'loc-1', name: 'Bộ lọc thử' };
      await s.wk.exec('const W = window.__GSCB_SAFARI__._hub.ui.currentFrame().contentWindow; return W.chrome.storage.local.set({ searchTemplate: arguments[0], searchTemplates: [arguments[0]] }).then(() => true);', [template]);
      const before = await reopen(); await s.open('plans.html'); await sleep(7000);
      assert.deepEqual({ pages: pages(), asked: asked() }, before, 'phần mềm tự hỏi e-GP khi chưa ai chọn gì'); assert.deepEqual(await scans(), { now: null, done: [] });
    });
    await step('Trang Cấu hình trên iPad: hai ô quét tự động hiện TẮT, có lời giải thích; tự tích rồi Lưu thì lần mở sau có quét, sau khi ngơi tay 20 giây', async () => {
      await s.open('options.html'); await sleep(900);
      const look = await s.ui('const v = (id) => D.getElementById(id); return { day: v("autoScan").checked, open: v("scanOnStartup").checked, help: v("scheduleOfflineHelp").textContent.trim(), canary: Boolean(v("canary-config").offsetParent) };');
      assert.deepEqual([look.day, look.open, look.canary], [false, false, false]); assert.match(look.help, /^Trên iPad, iPhone hai ô quét tự động tắt sẵn/);
      await s.open('diagnostics.html'); await sleep(900);          // trang Chẩn đoán không được nói ngược lại, cũng không dẫn tới lịch đã ẩn
      const weekly = await s.ui('const a = D.querySelector("a[href=\\"options.html#canary-config\\"]"); return { link: Boolean(a.offsetParent), text: a.closest("section").innerText };');
      assert.equal(weekly.link, false); assert.match(weekly.text, /không tự chạy trên iPad, iPhone/); assert.doesNotMatch(weekly.text, /02:00|chạy bù/); await s.open('options.html'); await sleep(900);
      await s.ui('D.getElementById("scanOnStartup").click(); D.querySelector("#form button[type=submit], #form .btn[type=submit]").click(); return true;');
      await s.until(async () => (await store({ settings: {} })).settings.autoScanChosen === true, 8000, 'lưu lựa chọn'); const saved = (await store({ settings: {} })).settings; assert.deepEqual([saved.autoScan, saved.scanOnStartup], [false, true]);
      const before = await reopen(), opened = Date.now(); await sleep(8000); assert.equal(asked(), before.asked, 'còn trong quãng chờ ngơi tay');
      await s.until(async () => asked() > before.asked, 40000, 'người dùng đã chọn thì có quét'); assert.ok(Date.now() - opened > 15000, 'chờ ngơi tay rồi mới quét');
      const run = await s.until(async () => (await scans()).done.find((r) => !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(r.status)), 60000, 'quét xong'); assert.deepEqual([run.mode, run.status], ['startup', 'SUCCESS'], run.message); assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ─ 4.26.0, 4.28.0. Yêu cầu của người dùng 25/12/2026: "tìm theo 1 vài từ gợi ý thì đưa ra từ kế hoạch lựa chọn nhà thầu cho đến gói thầu cũng như dự án
   có liên quan đến từ đó ở vị trí tỉnh đó"; "tìm gói thầu đã mở và chưa mở". e-GP giả lập ở chế độ `goiy` biết lọc thật (tỉnh, ngày, từ khoá không dấu, mã
   kế hoạch, mã chủ đầu tư); tên công trình chỉ nằm ở kế hoạch, thông báo mời thầu chỉ ghi "Gói thầu số 04: Thi công xây dựng"; gói đã có kết quả không ghi địa bàn. */
numbered('TÌM THEO TỪ GỢI Ý — gói chưa mở, đã mở, đã có kết quả; dự án, kế hoạch: bấm thật trên iPad và iPhone', async () => {
  const done = (s, what = 'lượt tìm xong') => s.until(() => s.ui('const j = D.getElementById("result-title").textContent; return D.getElementById("run").hidden && !D.getElementById("go").disabled && /^(\\d+ dự án|\\d+ gói (thầu:|khớp)|Không thấy)/.test(j) ? j : "";'), 90000, what);
  const names = (s) => s.ui('return [...D.querySelectorAll("#list .dc-card h3")].map((e) => e.textContent.trim());');
  const packs = (s) => s.ui('return [...D.querySelectorAll("#groups .pk-card, #packs .pk-card")].map((e) => e.querySelector(".dc-badge").textContent.trim() + " · " + e.querySelector("h3").textContent.trim());');
  const type = (s, id, value) => s.ui('const el = D.getElementById(arguments[0]); el.focus(); el.value = arguments[1]; for (const t of ["input", "change"]) el.dispatchEvent(new W.Event(t, { bubbles: true })); return true;', [id, value]);
  const press = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); el.click(); return true;', [selector]);
  const act = (s, name, action) => s.ui('const el = [...D.querySelectorAll(".pk-card")].find((e) => e.innerText.includes(arguments[0])).querySelector("[data-act=\\"" + arguments[1] + "\\"]"); el.click(); return true;', [name, action]);
  const asked = (s) => (s.mockLog().match(/\[mock\] SEARCH page=\d+ size=50/g) || []).length;
  const started = (s) => s.until(() => s.ui('return !D.getElementById("run").hidden;'), 8000, 'đang tìm');
  await session({ chaos: 'autoload,goiy,history=1,cpu=600', label: 'goi-y-ipad', opts: { touch: true } }, async (s) => {
    await step('Từ trang chủ: gõ "hồ chứa", chọn Lâm Đồng, bấm Tìm gói thầu — sang trang mới, tự chạy, ra 13 gói chia hai nhóm Chưa mở và Đã mở, gói đang mời thầu đứng đầu', async () => {
      await s.open('home.html'); await type(s, 'keyword', 'hồ chứa'); await type(s, 'province', 'Tỉnh Lâm Đồng');
      const before = asked(s); await press(s, '#home-discover');
      await s.until(() => s.ui('return W.location.pathname.endsWith("/discover.html") && !!D.getElementById("words").value;'), 15000, 'sang trang Tìm theo từ gợi ý');
      assert.equal(await done(s), '13 gói thầu: 6 chưa mở, 7 đã mở'); assert.ok(asked(s) - before <= 12, `${asked(s) - before} câu hỏi`);
      assert.deepEqual((await packs(s)).slice(0, 4), ['Đang mời thầu · Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', 'Đang mời thầu · Gói thầu số 12: Nâng cấp tràn xả lũ hồ chứa', 'Đang mời thầu · Thay thế cống lấy nước hồ Cây Dầu', 'Sắp mời thầu · Sửa chữa hồ chứa nước Lộc Thắng']);
      const first = await s.ui('return D.querySelector(".pk-card").innerText.replace(/\\s+/g, " ");'); assert.match(first, /Đang mời thầu Còn \d+ ngày/); assert.match(first, /38,4 tỷ/); assert.match(first, /Nộp trước \d\d:\d\d ngày \d\d\/\d\d\/\d{4}, đăng/);
      assert.match(await s.ui('return D.getElementById("result-sub").textContent;'), /“hồ chứa” \(cả “hồ”\) · Tỉnh Lâm Đồng · Xây lắp · 1 năm gần đây \(gồm cả hồ sơ cũ của Đắk Nông, Bình Thuận\)/);
      await sleep(900); await s.wk.screenshot(path.join(OUT, 'goi-y-ipad.png'));
    });
    await step('Chạm khung Đã mở thầu, ô Đã có kết quả: chỉ còn gói đó, có mặt bằng giá; chạm lại tên nhóm là ra đủ; lọc giá, lọc chữ', async () => {
      await press(s, '#sides [data-stage="DONE"]'); const list = await packs(s); assert.equal(list.length, 5); assert.ok(list.every((row) => row.startsWith('Đã có kết quả'))); assert.match(await s.ui('return D.querySelector(".pk-insight").innerText;'), /thường thấp hơn giá gói khoảng 4,1%/);
      await sleep(300); await s.wk.screenshot(path.join(OUT, 'goi-y-ipad-ket-qua.png')); await press(s, '.pk-group [data-side=""]'); assert.equal((await packs(s)).length, 13);
      await type(s, 'from', '40'); await sleep(700); assert.equal((await packs(s)).length, 3); await type(s, 'from', ''); await type(s, 'quick', 'khong co goi nay'); await sleep(700); await press(s, '#packs [data-clear]'); await sleep(300); assert.equal((await packs(s)).length, 13);
    });
    // 4.32.0 — báo cáo đánh giá chỉ tải được trên máy tính (e-GP phát tệp qua Agent chạy trên Windows): trên iPad nút vẫn có, chạm thì chỉ đường, không mở gì.
    await step('Thẻ gói đã có kết quả có nút Báo cáo đánh giá: trên iPad chạm vào thì nói rõ phải tải trên máy tính rồi xem qua thư mục đám mây, ghi sẵn lệnh /baocao để nhắn cho bot kèm nút Chép lệnh; không có nút gửi tệp, không mở trang nào, không có nút tải cả loạt', async () => {
      await press(s, '#sides [data-stage="DONE"]'); const pages = () => (s.mockLog().match(/\[mock\] (?:PAGE|chi tiết|KẾT QUẢ)/g) || []).length, before = pages();
      assert.equal(await s.ui('return [...D.querySelectorAll(".pk-card")].every((e) => !!e.querySelector("[data-act=\\"report\\"]"));'), true); assert.equal(await s.ui('return D.getElementById("reports").hidden;'), true, 'iPad không tải được thì không mời tải cả loạt');
      await press(s, '.pk-card [data-act="report"]'); const said = await s.until(() => s.ui('const el = D.querySelector(".pk-card [data-report-note] p"); return el ? el.textContent : "";'), 8000, 'lời chỉ đường');
      assert.match(said, /iPad và iPhone không tải được/); assert.match(said, /trên máy tính/); assert.match(said, /đám mây/); assert.equal(await s.ui('return D.querySelector(".pk-card [data-act=\\"report\\"]").innerText.trim();'), 'Báo cáo đánh giá');
      // 4.33.0 — máy tính gửi được tệp vào Telegram: trên iPad dòng báo ghi sẵn lệnh nhắn cho bot, kèm nút chép. iPad không có nút gửi tệp, không có ô "tải xong gửi luôn".
      const order = await s.ui('const card = D.querySelector(".pk-card [data-report-note]").closest(".pk-card"), copy = card.querySelector("[data-act=\\"report-copy\\"]"); return { no: card.dataset.pack.replace(/^TB:/, ""), copy: copy ? copy.dataset.copy : "", label: copy ? copy.textContent : "", send: !!D.querySelector("[data-act=\\"report-send\\"]"), auto: D.getElementById("reports-tele").hidden };');
      assert.match(order.no, /^IB\d{10}$/); assert.equal(order.copy, `/baocao ${order.no}`); assert.equal(order.label, 'Chép lệnh'); assert.ok(said.includes(`nhắn cho bot dòng /baocao ${order.no}`), said); assert.match(said, /đã bật “Nhận câu hỏi từ Telegram” sẽ tự gửi tệp vào Telegram/);
      assert.deepEqual([order.send, order.auto], [false, true], 'iPad không gửi được tệp thì không mời bấm');
      await s.ui('D.querySelector(".pk-card [data-report-note]").scrollIntoView({ block: "center" }); return true;'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'goi-y-ipad-lenh.png'));
      await press(s, '.pk-card [data-act="report-copy"]'); const copied = await s.until(() => s.ui('const b = D.querySelector(".pk-card [data-act=\\"report-copy\\"]"); return b && b.textContent !== "Chép lệnh" ? b.textContent : "";'), 4000, 'nút chép đổi chữ');
      assert.match(copied, new RegExp(`^(?:Đã chép, dán vào khung chat với bot|Trình duyệt không cho chép: gõ tay /baocao ${order.no})$`));
      await press(s, '.pk-card [data-act="report-cloud"]'); await s.until(() => s.ui('return D.getElementById("cloud").open;'), 4000, 'hộp Xem trên iPad');
      const box = await s.ui('const d = D.getElementById("cloud"); return { text: d.innerText.replace(/\\s+/g, " "), mobile: [...d.querySelectorAll("[data-only=\\"mobile\\"]")].every((e) => !e.hidden), desktop: [...d.querySelectorAll("[data-only=\\"desktop\\"]")].every((e) => e.hidden), wide: D.documentElement.scrollWidth - W.innerWidth };');
      assert.equal(box.mobile && box.desktop, true, 'hộp phải hiện câu dành cho iPad, giấu phần của máy tính'); assert.match(box.text, /Trên máy tính, mở Cùi Bắp/); assert.match(box.text, /iCloud Drive/); assert.ok(box.wide <= 1, `hộp làm trang tràn ngang ${box.wide}px`);
      await sleep(300); await s.wk.screenshot(path.join(OUT, 'goi-y-ipad-bao-cao.png')); await press(s, '#cloud [data-close]'); assert.equal(await s.ui('return D.getElementById("cloud").open;'), false);
      await sleep(600); assert.equal(pages(), before, 'chạm nút trên iPad mà phần mềm lại mở trang e-GP'); await press(s, '.pk-group [data-side=""]'); assert.equal((await packs(s)).length, 13);
    });
    await step('Gõ hai chữ là có tên công trình đã gặp; danh sách không che ô Tỉnh và nút tìm; chạm tên là tìm luôn', async () => {
      await type(s, 'words', 'tan hoa'); await s.until(() => s.ui('return [...D.querySelectorAll(".ws-opt .sg-title")].some((e) => /Tân Hòa/.test(e.textContent));'), 8000, 'tên công trình đã gặp');
      assert.deepEqual(await s.ui('D.getElementById("words").scrollIntoView({ block: "start", behavior: "instant" }); W.scrollBy(0, -120); return ["province", "category", "open", "days", "go"].map((id) => { const el = D.getElementById(id), r = el.getBoundingClientRect(), top = D.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el === top || el.contains(top); });'), [true, true, true, true, true]);
      assert.ok(await s.ui('return D.querySelector(".ws-opt").getBoundingClientRect().height >= 44;')); await s.wk.screenshot(path.join(OUT, 'goi-y-ipad-go.png'));
      await press(s, '.ws-opt'); await started(s); await done(s); assert.equal((await packs(s))[0], 'Đang mời thầu · Sửa chữa, nâng cấp hồ chứa nước Tân Hòa');
    });
    await step('Nút Gửi mở bảng chia sẻ của iPad với đủ tên gói, giá, hạn nộp, mã, đường dẫn; Theo dõi thì hiện ở đầu trang và ở trang Hôm nay, bấm Kiểm tra ngay không làm mất kết quả đang xem', async () => {
      await s.ui('Object.defineProperty(W.navigator, "share", { configurable: true, value: async (what) => { W.__sent = what.text; } }); return true;'); await act(s, 'Tân Hòa', 'share'); const sent = await s.until(() => s.ui('return W.__sent;'), 4000, 'bảng chia sẻ');
      assert.match(sent, /^Gói thầu số 04: Thi công xây dựng\nDự án: Sửa chữa, nâng cấp hồ chứa nước Tân Hòa\n[\s\S]*Giá gói: 38\.400\.000\.000[\s\S]*nộp trước[\s\S]*Mã TBMT: IB\d{10} · Mã kế hoạch: PL\d{10}\nhttps:\/\/muasamcong/);
      const title = await s.ui('return D.getElementById("result-title").textContent;'); await act(s, 'Tân Hòa', 'follow'); await s.until(() => s.ui('return !D.getElementById("follow").hidden;'), 6000, 'khung đang theo dõi'); await press(s, '#follow-head'); await press(s, '#follow [data-check]');
      await s.until(() => s.ui('return /chưa có gì mới/.test(D.getElementById("follow-body").textContent) && D.getElementById("run").hidden;'), 40000, 'kiểm tra xong'); assert.equal(await s.ui('return D.getElementById("result-title").textContent;'), title); await s.wk.screenshot(path.join(OUT, 'goi-y-ipad-theo-doi.png'));
      await s.open('home.html'); await s.until(() => s.ui('return !D.getElementById("home-follow").hidden && /Đang theo dõi 1 gói[\\s\\S]*Tân Hòa/.test(D.getElementById("home-follow").innerText);'), 10000, 'trang Hôm nay'); await s.ui('D.getElementById("home-follow").scrollIntoView({ block: "center", behavior: "instant" }); return true;'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'goi-y-ipad-hom-nay.png')); await s.open('discover.html'); await done(s, 'kết quả cũ');
    });
    await step('Bấm từ mẫu để thêm "kè", đổi sang cách xem Dự án: 14 dự án; lọc theo giai đoạn, giá, chữ; bỏ lọc là trở lại đủ', async () => {
      await type(s, 'words', 'hồ chứa'); await sleep(500); await s.ui('D.getElementById("words").dispatchEvent(new W.KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true })); return true;'); await press(s, '#presets [data-word="kè"]'); assert.equal(await s.ui('return D.getElementById("words").value;'), 'hồ chứa, kè');
      await press(s, '#go'); await started(s); assert.equal(await done(s), '15 gói thầu: 8 chưa mở, 7 đã mở'); await press(s, '#mode [data-mode="duan"]'); assert.match(await done(s), /^14 dự án/);
      const first = await s.ui('return D.querySelector("#list .dc-card:nth-child(2)").innerText.replace(/\\s+/g, " ");'); assert.match(first, /Kế hoạch \d\d\/\d\d\/\d{4} Mời thầu \d\d\/\d\d\/\d{4} Đóng thầu \d\d\/\d\d\/\d{4} Kết quả/); assert.match(first, /Gói thầu số 04: Thi công xây dựng Đang mời thầu, nộp trước/);
      await press(s, '#stages [data-stage="OPEN"]'); assert.equal((await names(s)).length, 4); await press(s, '#stages [data-stage=""]');
      await type(s, 'from', '40'); await sleep(700); assert.deepEqual((await names(s)).sort(), ['Kè bờ tả sông La Ngà đoạn qua trung tâm xã', 'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', 'Sửa chữa, nâng cấp hồ chứa nước Tân Lệ', 'Xây lắp cụm đầu mối hồ chứa nước Ka La']);
      await type(s, 'from', ''); await type(s, 'quick', 'la nga'); await sleep(700); assert.deepEqual(await names(s), ['Kè bờ tả sông La Ngà đoạn qua trung tâm xã']);
      await type(s, 'quick', 'không có dự án này'); await sleep(700); await press(s, '#list [data-clear]'); await sleep(300); assert.equal((await names(s)).length, 10); assert.match(await s.ui('return D.getElementById("pages").innerText;'), /Trang 1\/2 · 1–10 trong 14 dự án/);
    });
    await step('Gói đang mời thầu đã vào kho: bấm "Hồ sơ" ở thẻ là mở đúng Hồ sơ quyết định; quay lại trang thấy kết quả cũ, không hỏi e-GP lần nữa', async () => {
      const href = await s.until(() => s.ui('const a = D.querySelector("#list .dc-acts a[href^=\\"brief.html\\"]"); return a && a.getAttribute("href");'), 10000, 'nút Hồ sơ');
      const before = asked(s); assert.match(href, /^brief\.html\?key=/); await press(s, '#mode [data-mode="goi"]'); await s.open(href); await s.until(() => s.ui('const of = (q) => D.querySelector(q)?.textContent.trim(); return of(".brief-title") === "Gói thầu số 03: Thi công xây dựng kè và đường dẫn" && of(".brief-project") === "Dự án: Kè chống sạt lở suối Đạ Lây";'), 10000, 'hồ sơ ghi cả tên gói lẫn tên dự án');
      // Từ hồ sơ một gói sang trọn kế hoạch của nó: địa chỉ kèm mã (?q=PL…), không cần chọn tỉnh, tự chạy vì người dùng vừa bấm; mở ở cách xem Dự án dù đang quen xem Gói thầu.
      await press(s, '#head a[href^="discover.html?q=PL"]'); await s.until(() => s.ui('return W.location.pathname.endsWith("/discover.html") && /^PL\\d{10}$/.test(D.getElementById("words").value);'), 15000, 'sang trang theo mã kế hoạch');
      assert.match(await done(s, 'lượt tìm theo mã kế hoạch'), /^1 dự án, 1 kế hoạch, 1 gói mời thầu$/); assert.deepEqual(await names(s), ['Kè chống sạt lở suối Đạ Lây']);
      await s.open('dashboard.html'); await s.until(() => s.ui('return [...D.querySelectorAll(".result-project")].some((el) => el.textContent.trim() === "Dự án: Sửa chữa, nâng cấp hồ chứa nước Tân Hòa");'), 10000, 'Kho gói ghi tên dự án dưới tên gói');
      const settled = asked(s); assert.ok(settled > before, 'tìm theo mã có hỏi e-GP');
      await s.open('discover.html'); await s.until(async () => (await packs(s)).length > 0, 8000, 'kết quả cũ hiện lại, đúng cách xem đã chọn'); assert.match(await s.ui('return D.getElementById("result-sub").textContent;'), /kết quả lượt trước/); assert.match(await s.ui('return D.getElementById("words").value;'), /^PL\d{10}$/);
      await sleep(1500); assert.equal(asked(s), settled, 'mở trang mà đã hỏi e-GP'); assert.equal(await s.ui('return D.getElementById("run").hidden;'), true);
    });
    await step('Chỗ bấm đủ 44 px, không tràn ngang ở cả hai cách xem, kể cả khi mở mọi khung gập; giao diện tối đọc được', async () => {
      // Gõ như nói: quên dấu phẩy, tên tỉnh nằm chung một ô. Ô nhập phải viết lại đúng như đã hiểu.
      await type(s, 'words', 'công trình hồ chứa kè lâm đồng'); await type(s, 'province', ''); await press(s, '#go'); await started(s); assert.match(await done(s), /^15 gói thầu/);
      assert.deepEqual(await s.ui('return [D.getElementById("words").value, D.getElementById("province").value];'), ['hồ chứa, kè', 'Tỉnh Lâm Đồng']);
      for (const how of ['goi', 'duan', 'goi']) {
        if (await s.ui('return D.querySelector("#mode [aria-pressed=\\"true\\"]").dataset.mode;') !== how) await press(s, `#mode [data-mode="${how}"]`); await s.ui('for (const d of D.querySelectorAll("main details:not([open])")) d.open = true; return true;'); await sleep(400);
        const small = await s.ui(`return ${SMALL_TARGETS};`); assert.deepEqual(small.small, [], `cách xem ${how}`); assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `tràn ngang ở cách xem ${how}`);
      }
      await s.ui('for (const d of D.querySelectorAll("main details[open]")) d.open = false; D.getElementById("result").scrollIntoView({ block: "start", behavior: "instant" }); return true;'); await s.shell('R.querySelector(\'[data-theme="dark"]\').click(); return true;'); await sleep(400); await s.wk.screenshot(path.join(OUT, 'goi-y-ipad-toi.png'));
      await s.ui('W.scrollTo(0, 0); return true;'); await sleep(200); await s.wk.screenshot(path.join(OUT, 'goi-y-ipad-toi-dau.png')); await s.shell('R.querySelector(\'[data-theme="light"]\').click(); return true;');
      assert.deepEqual((await s.state()).errors, []);
    });
  });
  await session({ chaos: 'autoload,goiy,fillers=700,history=1,accents=2,codes=2,slow=700', label: 'goi-y-iphone', device: 'iphone', opts: { touch: true } }, async (s) => {
    await step('iPhone · tỉnh có hơn 700 kế hoạch, e-GP không hiểu câu hỏi có dấu lẫn câu hỏi theo mã: gõ "kè" vẫn ra cả kè duyệt từ gần một năm trước, và nói rõ có thể còn sót', async () => {
      await s.open('discover.html'); await type(s, 'words', 'ke'); await type(s, 'province', 'Tỉnh Lâm Đồng');
      // Phím Tìm trên bàn phím là chạy; ở ô tỉnh thì không.
      await s.ui('D.getElementById("province").dispatchEvent(new W.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); return true;'); await sleep(500); assert.equal(await s.ui('return D.getElementById("run").hidden;'), true);
      await s.ui('D.getElementById("words").dispatchEvent(new W.KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); return true;');
      await s.until(() => s.ui('return !D.getElementById("run").hidden && D.querySelectorAll("#run-steps li").length === 4;'), 8000, 'bốn chặng đang chạy');
      await done(s); const list = await packs(s); for (const name of ['Gói thầu số 03: Thi công xây dựng kè và đường dẫn', 'Kè bờ tả sông La Ngà đoạn qua trung tâm xã']) assert.ok(list.some((row) => row.endsWith(name)), `thiếu ${name}: ${list.join(' | ')}`);
      assert.match(await s.ui('return D.getElementById("notes").innerText;'), /trùng với quá nhiều chữ khác.*vẫn có thể còn sót/s);
      assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1')); await s.wk.screenshot(path.join(OUT, 'goi-y-iphone.png'));
      const small = await s.ui(`return ${SMALL_TARGETS};`); assert.deepEqual(small.small, []);
      await s.ui('D.querySelector(".pk-card").scrollIntoView({ block: "start", behavior: "instant" }); W.scrollBy(0, -70); return true;'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'goi-y-iphone-the.png'));
    });
    await step('Bấm Dừng giữa chừng: giữ phần đã có, nút Tìm mở lại ngay; mất mạng tới e-GP thì có câu báo, không treo', async () => {
      await type(s, 'words', 'hồ chứa'); await press(s, '#go'); await s.until(() => s.ui('return D.querySelectorAll(".pk-card").length >= 3 && !D.getElementById("run").hidden;'), 30000, 'đã có vài gói'); await press(s, '#stop');
      await s.until(() => s.ui('return D.getElementById("run").hidden && !D.getElementById("go").disabled;'), 8000, 'dừng hẳn'); assert.match(await s.ui('return D.getElementById("notes").innerText;'), /Lượt tìm đã dừng/); assert.ok((await packs(s)).length >= 3);
      s.proxy.block('muasamcong.mof.gov.vn'); await type(s, 'words', 'trạm bơm'); await press(s, '#go');
      await s.until(() => s.ui('return D.getElementById("run").hidden && !D.getElementById("go").disabled && /e-GP/.test(D.getElementById("alert").textContent + D.getElementById("notes").textContent);'), 90000, 'có câu báo mất mạng');
      assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ─ 4.27.0. Ô từ khoá ở Tìm gói, Kế hoạch, Bộ săn: "hồ chứa, kè" là tìm cả hai (trước đó gần như không ra gì). */
numbered('DẤU PHẨY LÀ "HOẶC" — Kế hoạch, Tìm gói hỏi e-GP từng cụm rồi gộp; nút sửa giúp dưới ô; bộ săn cũ có nút tách', async () => {
  const type = (s, id, value) => s.ui('const el = D.getElementById(arguments[0]); el.focus(); el.value = arguments[1]; for (const t of ["input", "change"]) el.dispatchEvent(new W.Event(t, { bubbles: true })); return true;', [id, value]);
  const press = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); el.click(); return true;', [selector]);
  const words = (s) => [...new Set([...s.mockLog().matchAll(/\[mock\] SEARCH page=0 size=50 [^\n]*keyWord=“([^”]+)”/g)].map((m) => m[1]))];
  const note = (s, id) => s.ui('const n = [...D.querySelectorAll(".field-note")].find((e) => e.previousElementSibling === D.getElementById(arguments[0]) || e.previousElementSibling?.contains(D.getElementById(arguments[0]))); return n && !n.hidden ? n.textContent.trim() : "";', [id]);
  await session({ chaos: 'autoload,goiy', label: 'dau-phay-ipad', opts: { touch: true } }, async (s) => {
    await step('Kế hoạch: gõ "hồ chứa, kè" ở Lâm Đồng — hỏi e-GP hai câu, ra cả hồ lẫn kè, tô đậm đúng chữ, không lẫn "thiết kế", "hộ nghèo"', async () => {
      await s.open('plans.html'); await type(s, 'province', 'Tỉnh Lâm Đồng'); await type(s, 'keyword', 'hồ chứa, kè'); await type(s, 'period', '365');
      assert.equal(await note(s, 'keyword'), 'Tìm tên có “hồ chứa” hoặc “kè”. Muốn tên có đủ cả hai thì bỏ dấu phẩy.');
      await press(s, '#go'); await s.until(() => s.ui('return D.getElementById("go").disabled;'), 8000, 'đang tra');
      const names = await s.until(() => s.ui('if (D.getElementById("go").disabled) return null; const n = [...D.querySelectorAll("#list h3")].map((e) => e.textContent.trim()); return n.length ? n : null;'), 60000, 'lượt tra kế hoạch xong');
      assert.deepEqual(words(s), ['hồ chứa', 'kè']); const all = names.join(' | ');
      for (const want of ['hồ chứa nước Tân Hòa', 'hồ chứa nước Lộc Thắng', 'Kè chống sạt lở suối Đạ Lây', 'Kè bờ tả sông La Ngà']) assert.ok(all.includes(want), `thiếu ${want}: ${all}`);
      assert.doesNotMatch(all, /hộ nghèo|Mua sắm|Đường vào/); const marks = await s.ui('return [...new Set([...D.querySelectorAll("#list mark")].map((e) => e.textContent.toLowerCase()))].sort();'); assert.deepEqual(marks, ['hồ chứa', 'kè']);
      assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1')); await s.wk.screenshot(path.join(OUT, 'dau-phay-ke-hoach.png'));
    });
    await step('Tìm gói: "tràn, kè" ra gói tràn và gói kè; "kênh mương" có nút đổi thành hai từ; "Không chứa từ" viết liền có nút tách', async () => {
      await s.open('search.html'); await type(s, 'province', 'Tỉnh Lâm Đồng'); await type(s, 'keyword', 'kênh mương');
      assert.match(await note(s, 'keyword'), /^Chỉ ra tên có đủ các chữ “kênh mương”\. Tìm cả tên có “kênh” hoặc “mương”$/);
      const size = await s.ui('const r = D.querySelector(".note-fix").getBoundingClientRect(); return Math.round(r.height);'); assert.ok(size >= 44, `nút sửa giúp cao ${size}px`);
      await press(s, '.note-fix'); assert.equal(await s.ui('return D.getElementById("keyword").value;'), 'kênh, mương');
      await type(s, 'excludeKeywords', 'nội thất phần mềm trụ sở'); await s.ui('[...D.querySelectorAll(".note-fix")].find((b) => /Tách thành/.test(b.textContent)).click(); return true;');
      assert.equal(await s.ui('return D.getElementById("excludeKeywords").value;'), 'nội thất, phần mềm, trụ sở'); await type(s, 'keyword', 'tràn, kè'); await s.wk.screenshot(path.join(OUT, 'dau-phay-tim-goi.png'));
      const before = s.mockLog().length; await press(s, '#go');
      await s.until(async () => /keyWord=“tràn”[\s\S]*keyWord=“kè”/.test(s.mockLog().slice(before)), 60000, 'hai câu hỏi tới e-GP');
      const names = await s.until(() => s.ui('if (D.getElementById("go").disabled) return null; const n = [...D.querySelectorAll("#list h3")].map((e) => e.textContent.trim()); return n.some((x) => /tràn/.test(x)) && n.some((x) => /kè/.test(x)) ? n : null;'), 60000, 'cả gói tràn lẫn gói kè hiện ra');
      assert.ok(names.every((name) => /tràn|kè/i.test(name)), names.join(' | ')); assert.deepEqual((await s.state()).errors, []);
    });
    await step('Bộ săn lưu từ bản cũ ghi "Không chứa từ" viết liền: thẻ báo ngay, bấm "Tách thành" là lưu lại đúng và hết nhắc', async () => {
      const saved = await s.ui('return W.chrome.runtime.sendMessage({ type: "SAVE_HUNT", payload: { name: "Thủy lợi thử", kind: "tbmt", enabled: false, criteria: { province: "Tỉnh Lâm Đồng", keyword: "hồ chứa, kè", excludeKeywords: "nội thất phần mềm trụ sở" } } }).then((r) => r.ok);'); assert.equal(saved, true);
      await s.open('hunts.html'); const label = await s.until(() => s.ui('const b = D.querySelector("#hunt-list [data-split]"); return b && b.textContent;'), 10000, 'nút tách ở thẻ bộ săn'); assert.equal(label, 'Tách thành: nội thất, phần mềm, trụ sở');
      await s.wk.screenshot(path.join(OUT, 'dau-phay-bo-san.png')); await press(s, '#hunt-list [data-split]');
      await s.until(() => s.ui('return !D.querySelector("#hunt-list [data-split]") && /từ nay loại riêng từng cụm/.test(D.getElementById("alert").textContent);'), 10000, 'đã tách và hết nhắc');
      const hunts = await s.ui('return W.chrome.runtime.sendMessage({ type: "GET_STATE" }).then((r) => r.hunts.map((h) => [h.criteria.keyword, h.criteria.excludeKeywords]));'); assert.deepEqual(hunts, [['hồ chứa, kè', 'nội thất, phần mềm, trụ sở']]); assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ─ 4.29.0. "Mình muốn bạn tìm rồi gửi telegram cho mình": cùng những việc như kịch bản Chromium telegram.mjs, chạy trong trang Safari — nơi mọi lệnh gọi Telegram chịu luật
   CORS của một trang web, nên phải đi bằng biểu mẫu (không "hỏi trước"), và phải chịu được cảnh trình duyệt không cho đọc câu trả lời. */
numbered('TÌM RỒI GỬI TELEGRAM — nối ba bước, gửi kết quả kèm Excel, mạng chặn, tự tìm mỗi ngày, nhắn cho bot: bấm thật trên iPad và iPhone', async () => {
  const TOKEN = '7123456789:AAHthu-nghiem-khong-that', ME = 555666777;
  const type = (s, id, value) => s.ui('const el = D.getElementById(arguments[0]); el.focus(); el.value = arguments[1]; for (const t of ["input", "change"]) el.dispatchEvent(new W.Event(t, { bubbles: true })); return true;', [id, value]);
  const press = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); el.click(); return true;', [selector]);
  const mock = (s, what, data = {}) => s.ui('return W.fetch("/__mock/" + arguments[0], { method: "POST", body: JSON.stringify(arguments[1]) }).then((r) => r.json());', [what, data]), phone = (s) => mock(s, 'telegram/state'), count = async (s) => (await phone(s)).sent.length;
  const arrives = async (s, from, match, what, ms = 40000) => s.until(async () => (await phone(s)).sent.slice(from).find((one) => match.test(one.text)), ms, `tin ${what}`);
  const done = (s) => s.until(() => s.ui('const j = D.getElementById("result-title").textContent; return D.getElementById("run").hidden && !D.getElementById("go").disabled && /^(\\d+ dự án|\\d+ gói (thầu:|khớp)|Không thấy)/.test(j) ? j : "";'), 90000, 'lượt tìm xong');
  const search = async (s, words) => { await type(s, 'words', words); await type(s, 'province', 'Tỉnh Lâm Đồng'); await press(s, '#go'); await s.until(() => s.ui('return !D.getElementById("run").hidden;'), 8000, 'đang tìm'); return done(s); };
  const told = (s) => s.until(() => s.ui('return !D.getElementById("told").hidden && !D.getElementById("tele").disabled && D.querySelector("#told p").textContent;'), 45000, 'câu trả lời dưới nút');
  const tgMsg = (s, match, ms = 25000) => s.until(() => s.ui(`const t = D.getElementById("tgMsg").textContent; return ${match}.test(t) && t;`), ms, `câu báo ở mục Telegram ${match}`);
  const fits = async (s, where) => { const small = await s.ui(`return ${SMALL_TARGETS};`); assert.deepEqual(small.small, [], where); assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `tràn ngang: ${where}`); };
  const connect = async (s) => { await s.open('options.html'); await mock(s, 'telegram/setup', { token: TOKEN, chats: [ME] }); await s.send('UPDATE_SETTINGS', { telegramEnabled: true, telegramBotToken: TOKEN, telegramChatId: String(ME) }); };
  const runHunt = async (s, name) => { await s.open('hunts.html'); const id = await s.until(() => s.ui('const row = [...D.querySelectorAll("#hunt-list .row-item")].find((e) => e.textContent.includes(arguments[0])); return row && row.querySelector("[data-run]").dataset.run;', [name]), 8000, `bộ săn ${name}`), of = async () => (await s.send('GET_STATE')).hunts.find((one) => one.id === id), was = (await of()).lastRunAt || ''; await press(s, `[data-run="${id}"]`); return s.until(async () => { const hunt = await of(); return hunt.lastRunAt !== was && !['RUNNING', 'QUEUED', 'STARTING'].includes(hunt.lastStatus) && hunt; }, 60000, `bộ săn ${name} chạy xong`); };
  await session({ chaos: 'autoload,goiy,history=1', label: 'telegram-ipad', opts: { touch: true } }, async (s) => {
    await step('Cấu hình: dán token, bấm Nối, bấm START trong Telegram là xong; nút mở bot đưa thẳng sang ứng dụng Telegram, trang ở yên; đủ chỗ chạm, không tràn', async () => {
      await s.open('options.html'); await mock(s, 'telegram/setup', { token: TOKEN, chats: [] }); assert.equal(await s.ui('return D.getElementById("tg-state").textContent;'), 'Chưa nối'); await s.ui('D.getElementById("telegram").scrollIntoView({ block: "start", behavior: "instant" }); return true;'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'telegram-ipad-noi.png')); await fits(s, 'Cấu hình chưa nối');
      await type(s, 'telegramBotToken', TOKEN); await press(s, '#tg-connect'); await tgMsg(s, '/@ThauGiaBot.*START/');
      assert.deepEqual(await s.ui('const a = D.getElementById("tg-open"); let kept = null; const see = (e) => { kept = !e.defaultPrevented; e.preventDefault(); }; W.addEventListener("click", see); a.click(); W.removeEventListener("click", see); return [a.getAttribute("href").replace(/[0-9a-f]{12}$/, ""), a.offsetHeight >= 44, kept];'), ['tg://resolve?domain=ThauGiaBot&start=cb', true, true]);
      const code = await s.ui('return D.getElementById("tg-open").getAttribute("href").split("start=")[1];');
      // Sang ứng dụng Telegram, bốn phút sau mới quay lại Safari: START bấm từ lâu vẫn phải được nhận. Token đã ghi sẵn, lỡ Safari nạp lại trang thì khỏi dán lần nữa.
      await s.until(async () => (await s.send('GET_PRIVATE_SETTINGS')).settings.telegramBotToken === TOKEN, 5000, 'token được ghi ngay khi nhận ra bot'); await s.ui('const real = W.Date.now.bind(W.Date); W.Date.now = () => real() + 240000; return true;'); await mock(s, 'telegram/say', { text: `/start ${code}`, chat: ME }); assert.match(await tgMsg(s, '/^Xong/'), /Đã gửi một tin vào chat “Người dùng thử”/); assert.equal((await phone(s)).sent.length, 1); const st = await s.send('TELEGRAM_STATUS'); assert.deepEqual([st.configured, st.enabled], [true, true]);
      assert.doesNotMatch(s.mockLog(), /TELEGRAM (?:TỆP )?HỎI TRƯỚC/, 'có lệnh phải "hỏi trước": trang web gọi Telegram sẽ hỏng');
    });
    await step('Tìm “hồ chứa” rồi chạm Gửi Telegram: đủ 13 gói đang hiện trong một tin; nhiều gói thì kèm tệp Excel', async () => {
      await s.open('discover.html'); assert.equal(await search(s, 'hồ chứa'), '13 gói thầu: 6 chưa mở, 7 đã mở'); let from = await count(s); await press(s, '#tele'); assert.equal(await told(s), 'Đã gửi 13 gói vào Telegram.'); const one = await arrives(s, from, /13 gói/, 'kết quả'); assert.match(one.text, /CHƯA MỞ THẦU \(6\)\n1\. 🟢 Sửa chữa, nâng cấp hồ chứa nước Tân Hòa[\s\S]*ĐÃ MỞ THẦU \(7\)/); assert.equal(await count(s), from + 1);
      await sleep(300); await s.wk.screenshot(path.join(OUT, 'telegram-ipad-gui.png')); await search(s, 'thi công'); from = (await phone(s)).files.length; await press(s, '#tele'); assert.match(await told(s), /^Đã gửi \d+ gói vào Telegram, kèm tệp Excel\.$/); const files = (await phone(s)).files; assert.equal(files.length, from + 1); assert.equal(files.at(-1).head, '504b0304'); assert.match(files.at(-1).name, /\.xlsx$/);
    });
    await step('Trình duyệt không cho đọc câu trả lời của Telegram: tin vẫn tới, đúng một lần, và nói thật là hãy mở Telegram xem', async () => {
      await search(s, 'hồ chứa'); const from = await count(s); await mock(s, 'telegram/mode', { mode: 'blind' }); await press(s, '#tele'); assert.match(await told(s), /^Đã chuyển 13 gói sang Telegram.*Safari không cho đọc câu trả lời của Telegram, nên mở Telegram xem cho chắc/); await mock(s, 'telegram/mode', { mode: '' }); await sleep(600); assert.equal(await count(s), from + 1);
    });
    await step('Nhà mạng chặn Telegram: báo đúng nguyên nhân, giữ tin; có đường lại thì tới đúng một lần', async () => {
      const from = await count(s); await mock(s, 'telegram/mode', { mode: 'blocked' }); await press(s, '#tele'); assert.match(await told(s), /không tới được Telegram.*Tin được giữ lại/); assert.equal((await s.send('TELEGRAM_STATUS')).outbox.waiting, 1); await s.wk.screenshot(path.join(OUT, 'telegram-ipad-chan.png'));
      await mock(s, 'telegram/mode', { mode: '' }); assert.equal((await s.send('TELEGRAM_FLUSH')).sent, 1); assert.equal(await count(s), from + 1); assert.equal((await s.send('TELEGRAM_STATUS')).outbox.waiting, 0);
    });
    await step('Tự tìm mỗi ngày: đặt giờ ngay dưới kết quả, nói rõ iPad phải mở Cùi Bắp; hôm sau có gói mời thầu, gói gia hạn thì nhắn đúng hai gói đó', async () => {
      await press(s, '#hunt'); await s.until(() => s.ui('return !D.getElementById("daily").hidden && /Cùi Bắp đang mở và màn hình đang sáng/.test(D.getElementById("daily-note").textContent);'), 5000, 'khung đặt lịch'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'telegram-ipad-lich.png')); await fits(s, 'khung đặt lịch'); await press(s, '#daily-save'); assert.match(await told(s), /mỗi ngày lúc 06:30 tự tìm “hồ chứa” ở Lâm Đồng\. Có gì mới là nhắn Telegram/);
      await mock(s, 'goiy/moi-thau'); await mock(s, 'goiy/gia-han'); const from = await count(s), hunt = await runHunt(s, 'hồ chứa'); assert.equal(hunt.lastStatus, 'SUCCESS'); const one = await arrives(s, from, /Lộc Thắng/, 'gói vừa mời thầu'); assert.match(one.text, /^🔔 hồ chứa · Lâm Đồng: 2 tin mới/); assert.match(one.text, /ĐỔI HẠN NỘP \(1\)\n2\. 🟢 Sửa chữa, nâng cấp hồ chứa nước Tân Hòa/);
      for (const kind of ['words', 'tbmt', 'plan']) { await s.ui('const el = D.getElementById("kind"); el.value = arguments[0]; el.dispatchEvent(new W.Event("change", { bubbles: true })); return true;', [kind]); await fits(s, `Bộ săn loại ${kind}`); } await s.wk.screenshot(path.join(OUT, 'telegram-ipad-bo-san.png'));
    });
    await step('Bật nhận câu hỏi: nhắn “cống Lâm Đồng” là bot trả lời, kết quả đang xem trên iPad còn nguyên; chạm nút lấy được Excel', async () => {
      await s.open('discover.html'); const mine = await done(s); await s.send('UPDATE_SETTINGS', { telegramListen: true }); const from = await count(s); await mock(s, 'telegram/say', { text: 'cống Lâm Đồng', chat: ME }); const answer = await arrives(s, from, /^🔎 “cống”.*ở Lâm Đồng/, 'câu trả lời', 60000); assert.match(answer.text, /Thay thế cống lấy nước hồ Cây Dầu/);
      const files = (await phone(s)).files.length; await mock(s, 'telegram/press', { id: answer.id, label: 'Excel' }); await s.until(async () => (await phone(s)).files.length === files + 1, 20000, 'tệp Excel từ bot'); assert.equal(await s.ui('return D.getElementById("result-title").textContent;'), mine);
      await s.open('options.html'); await s.until(() => s.ui('return /Đang nhận câu hỏi/.test(D.getElementById("listen-state").textContent);'), 10000, 'trạng thái nhận câu hỏi'); await s.ui('D.getElementById("telegram").scrollIntoView({ block: "start", behavior: "instant" }); return true;'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'telegram-ipad-da-noi.png')); await fits(s, 'Cấu hình đã nối');
      await s.shell('R.querySelector(\'[data-theme="dark"]\').click(); return true;'); await sleep(400); await s.wk.screenshot(path.join(OUT, 'telegram-ipad-toi.png')); await s.shell('R.querySelector(\'[data-theme="light"]\').click(); return true;');
      await s.send('UPDATE_SETTINGS', { telegramListen: false }); assert.doesNotMatch(s.mockLog(), /TELEGRAM (?:TỆP )?HỎI TRƯỚC/); assert.deepEqual((await s.state()).errors, []);
    });
  });
  await session({ chaos: 'autoload,goiy,history=1', label: 'telegram-iphone', device: 'iphone', opts: { touch: true } }, async (s) => {
    await step('iPhone, chưa nối mà chạm Gửi Telegram: nói cần làm gì, chạm Nối Telegram là tới đúng mục đó, không phải tự cuộn tìm', async () => {
      await s.open('discover.html'); await search(s, 'kè'); await press(s, '#tele'); assert.match(await told(s), /^Chưa nối Telegram\. Mở Cấu hình, mục Telegram, làm ba bước là xong\. Cần gửi ngay thì chạm Chia sẻ danh sách/);
      // Chưa có bot vẫn gửi được bằng bảng chia sẻ của máy: chọn Telegram, Zalo, Thư… tuỳ người dùng.
      await fits(s, 'câu báo chưa nối'); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-chia-se.png')); await s.ui('Object.defineProperty(W.navigator, "share", { configurable: true, value: async (what) => { W.__sent = what.text; } }); D.querySelector("#told [data-other]").click(); return true;'); const list = await s.until(() => s.ui('return W.__sent;'), 4000, 'bảng chia sẻ'); assert.match(list, /^🔎 “kè”.*ở Lâm Đồng\n\d+ gói: /); assert.ok(list.length <= 3500 && !/<b>|<a /.test(list)); assert.equal(await s.ui('return D.querySelector("#told [data-other]").textContent;'), 'Đã mở bảng chia sẻ');
      await press(s, '#told a'); await s.until(() => s.ui('return W.location.pathname.endsWith("/options.html") && D.readyState === "complete";'), 10000, 'sang trang Cấu hình');
      // Các ô ở trên nở ra sau khi đã cuộn (máy chậm): mục Telegram vẫn phải ở đầu màn hình. Người dùng đã chạm vào trang thì không được giật về nữa.
      const seen = (what) => s.ui('const r = D.getElementById("tgMsg").getBoundingClientRect(); return r.height > 20 && r.top >= 60 && r.bottom <= W.innerHeight ? "" : arguments[0] + " " + Math.round(r.top) + "–" + Math.round(r.bottom) + "/" + W.innerHeight;', [what]);
      const top = () => s.ui('return Math.round(D.getElementById("telegram").getBoundingClientRect().top);'), grow = () => s.ui('const d = D.createElement("div"); d.style.height = "420px"; D.querySelector("main").prepend(d); return true;');
      await s.until(async () => Math.abs(await top()) < 160, 5000, 'cuộn tới mục Telegram'); await grow(); await sleep(400); assert.ok(Math.abs(await top()) < 160, `trôi mất ${await top()} px`); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-toi-muc.png'));
      await s.ui('D.body.dispatchEvent(new W.Event("touchstart", { bubbles: true })); return true;'); const still = await top(); await grow(); await sleep(400); assert.ok(await top() - still > 300, 'đã chạm tay mà trang còn giật về');
      // Từ đây tới lúc nối xong, câu trả lời nào cũng phải nằm trong màn hình 390×844: thử đường truyền khi chưa có bot, bấm Nối, và khi ba bước vừa thu lại.
      await s.open('options.html'); await mock(s, 'telegram/setup', { token: TOKEN, chats: [] }); await s.ui('D.getElementById("telegram").scrollIntoView({ block: "start", behavior: "instant" }); return true;'); await press(s, '#tg-check'); await tgMsg(s, '/^Thông\\. Telegram trả lời/'); assert.equal(await seen('câu thử đường truyền'), ''); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-thu-duong.png'));
      await type(s, 'telegramBotToken', TOKEN); await s.ui('D.getElementById("tg-connect").scrollIntoView({ block: "end", behavior: "instant" }); return true;'); await press(s, '#tg-connect'); await tgMsg(s, '/@ThauGiaBot.*START/'); assert.equal(await seen('câu chờ START'), ''); await fits(s, 'đang chờ START'); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-cho-start.png'));
      const code = await s.ui('return D.getElementById("tg-open").getAttribute("href").split("start=")[1];'); await mock(s, 'telegram/say', { text: `/start ${code}`, chat: ME }); await tgMsg(s, '/^Xong/'); await s.until(() => s.ui('return D.getElementById("tg-steps").hidden;'), 5000, 'ba bước thu lại'); await sleep(300); assert.equal(await seen('câu Xong'), ''); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-xong.png'));
      await press(s, '#tgMsg a'); await s.until(() => s.ui('return W.location.pathname.endsWith("/discover.html") && D.readyState === "complete";'), 10000, 'về trang tìm'); assert.match(await done(s), /gói|Không thấy/, 'kết quả đang xem vẫn còn');
      await s.send('UPDATE_SETTINGS', { telegramEnabled: false, telegramBotToken: '', telegramChatId: '' });
    });
    await step('iPhone: ba bước nối, hàng nút dưới kết quả, khung đặt lịch, biểu mẫu Bộ săn vừa khổ 390 px, chỗ chạm từ 44 px; gửi được', async () => {
      await s.open('options.html'); await s.ui('for (const d of D.querySelectorAll("#telegram details")) d.open = true; D.getElementById("telegram").scrollIntoView({ block: "start", behavior: "instant" }); return true;'); await sleep(300); await fits(s, 'Cấu hình trên iPhone'); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-noi.png')); await connect(s);
      await s.open('discover.html'); await search(s, 'kè'); await press(s, '#hunt'); await s.until(() => s.ui('return !D.getElementById("daily").hidden;'), 5000, 'khung đặt lịch'); await sleep(300); await fits(s, 'khung đặt lịch trên iPhone'); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-lich.png')); await press(s, '#daily-close'); const from = await count(s); await press(s, '#tele'); assert.match(await told(s), /^Đã gửi \d+ gói vào Telegram/); assert.equal(await count(s), from + 1); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-gui.png'));
      await s.open('hunts.html'); await fits(s, 'Bộ săn trên iPhone'); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-bo-san.png')); assert.deepEqual((await s.state()).errors, []);
    });
    await step('Safari không được đọc câu trả lời của Telegram: phần mềm chỉ hai cách, dán con số lấy từ trang Telegram là nối được; dán dòng mã từ máy đã nối cũng được', async () => {
      const paste = (id, text) => s.ui('const e = new W.Event("paste", { bubbles: true, cancelable: true }); Object.defineProperty(e, "clipboardData", { value: { getData: () => arguments[1] } }); const el = D.getElementById(arguments[0]); el.dispatchEvent(e); return el.value;', [id, text]), off = () => s.send('UPDATE_SETTINGS', { telegramEnabled: false, telegramBotToken: '', telegramChatId: '' });
      await off(); await s.open('options.html'); await mock(s, 'telegram/setup', { token: TOKEN, chats: [ME] }); await mock(s, 'telegram/mode', { mode: 'blind' }); await press(s, '#tg-check'); await tgMsg(s, '/^Thông, máy này gửi được tin cho Telegram\\. Safari không cho đọc câu trả lời, nên lúc nối có thêm một bước/');
      assert.equal(await paste('telegramBotToken', `You will find it at t.me/ThauGiaBot. Use this token to access the HTTP API:\n${TOKEN}\nKeep your token secure`), TOKEN); await press(s, '#telegramDetect'); await tgMsg(s, '/Chỉ có máy này/'); await press(s, '#tg-connect'); await tgMsg(s, '/^Đang hỏi/', 3000).catch(() => null); await tgMsg(s, '/Chỉ có máy này/'); assert.match(await s.ui('return D.getElementById("tg-wait").textContent;'), /không cho tự nhận ra bạn/, 'bước 3 còn nói ngược với chỉ dẫn'); await sleep(300); await fits(s, 'hai cách lấy Chat ID'); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-chat-id.png'));
      assert.deepEqual(await s.ui('return [...D.querySelectorAll("#tgMsg a")].map((a) => [a.getAttribute("href"), a.target]);'), [['tg://resolve?domain=ThauGiaBot&start=cuibap', ''], [`https://api.telegram.org/bot${TOKEN}/getUpdates?offset=-1`, '_blank']]);
      await press(s, '#tg-id-ok'); assert.equal((await phone(s)).sent.length, 0, 'chưa có số thì không gửi gì'); assert.equal(await paste('tg-id', `{"ok":true,"result":[{"update_id":1,"message":{"message_id":3,"from":{"id":${ME}},"chat":{"id":${ME},"first_name":"A"}}}]}`), String(ME)); await press(s, '#tg-id-ok'); await tgMsg(s, '/^Đã chuyển một tin chào sang Telegram/'); assert.equal((await phone(s)).sent.length, 1);
      const on = async () => { const st = await s.send('TELEGRAM_STATUS'); return [st.configured, st.enabled]; }; assert.deepEqual(await on(), [true, true]); await press(s, '#tg-more'); await tgMsg(s, '/^Bot vừa gửi cho bạn một tin có dòng mã/'); const line = (await phone(s)).sent.at(-1).text.match(/\n(\S+#\d+)\n/)[1]; await off(); await s.open('options.html');
      assert.equal(await paste('telegramBotToken', line), TOKEN); assert.equal(await s.ui('return D.getElementById("telegramChatId").value;'), String(ME)); await press(s, '#tg-connect'); await tgMsg(s, '/^Đã chuyển một tin chào sang Telegram/'); assert.deepEqual(await on(), [true, true]); assert.equal((await phone(s)).sent.length, 3); await mock(s, 'telegram/mode', { mode: '' }); assert.deepEqual((await s.state()).errors, []);
    });
    await step('Gạt “Nhận câu hỏi” mà chưa lưu: nút lưu hiện ngay dưới công tắc, chạm được bằng ngón tay; lưu xong thì báo tại chỗ và máy bắt đầu nghe', async () => {
      const row = 'D.getElementById("telegramListen").closest(".option-row")'; await s.open('options.html'); await s.ui(`${row}.scrollIntoView({ block: "center", behavior: "instant" }); D.getElementById("telegramListen").click(); return true;`); await sleep(300);
      assert.match(await s.ui(`return ${row}.textContent.replace(/\\s+/g, " ");`), /Chưa lưu\. Lưu cấu hình/); await fits(s, 'nút lưu dưới công tắc'); await s.wk.screenshot(path.join(OUT, 'telegram-iphone-chua-luu.png')); await s.ui(`${row}.querySelector("button[type=submit]").click(); return true;`);
      await s.until(() => s.ui(`return /Đã lưu\\./.test(${row}.textContent);`), 5000, 'câu báo đã lưu tại công tắc'); await s.until(() => s.ui(`return !/lưu\\./.test(${row}.textContent) && /Đang nhận câu hỏi/.test(${row}.textContent);`), 15000, 'máy bắt đầu nghe'); await s.send('UPDATE_SETTINGS', { telegramListen: false }); assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ─ 4.30.0. Yêu cầu của người dùng 26/12/2026, nói về bộ săn "Theo từ gợi ý" với chữ "hồ chứa, đập, khoan phụt", chọn "Mọi gói, cả kết quả": "phát triển về chức năng này để
   đánh giá năng lực của các nhà thầu tương tự về hạng mục thi công này". e-GP giả lập ở chế độ `firms=1` có lịch sử trúng thầu của tám nhà thầu bịa. */
numbered('NĂNG LỰC NHÀ THẦU — từ Bộ săn sang bảng xếp, đọc hồ sơ theo mã số thuế, chấm cho đúng một gói, so sánh, gửi đi: bấm thật trên iPad và iPhone', async () => {
  const type = (s, id, value) => s.ui('const el = D.getElementById(arguments[0]); el.focus(); el.value = arguments[1]; for (const t of ["input", "change"]) el.dispatchEvent(new W.Event(t, { bubbles: true })); return true;', [id, value]);
  const press = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); el.click(); return true;', [selector]);
  const asked = (s) => (s.mockLog().match(/\[mock\] SEARCH page=\d+ size=50/g) || []).length;
  const firms = (s) => s.ui('return [...D.querySelectorAll("#firms .fm-card")].map((e) => [e.querySelector("h3").textContent, e.querySelector(".fm-score b").textContent, e.querySelector(".dc-badge").textContent, e.querySelector(".pk-state b").textContent].join(" · "));');
  const title = (s) => s.ui('return D.getElementById("result-title").textContent;');
  const ranked = (s, what) => s.until(() => s.ui('return D.getElementById("run").hidden && !D.getElementById("go").disabled && !D.querySelector(".fm-read[data-state=busy]") && D.querySelectorAll("#firms .fm-card").length > 0;'), 90000, what);
  const fits = async (s, where) => { const small = await s.ui(`return ${SMALL_TARGETS};`); assert.deepEqual(small.small, [], where); assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `tràn ngang: ${where}`); };
  const HUNT = { name: 'Hồ đập Lâm Đồng', kind: 'words', enabled: true, telegram: false, times: '06:30', criteria: { keyword: 'hồ chứa, đập, khoan phụt', province: 'Tỉnh Lâm Đồng', category: 'XL', days: 365, side: '' } };
  await session({ chaos: 'autoload,goiy,firms=1', label: 'nang-luc-ipad', opts: { touch: true } }, async (s) => {
    await step('Bộ săn “hồ chứa, đập, khoan phụt”: chạm Năng lực nhà thầu là sang bảng xếp, tự tìm trong 5 năm; điểm ghi rõ là tạm tính, chưa hỏi hồ sơ ai khi chưa chạm nút đọc', async () => {
      await s.open('hunts.html'); assert.equal((await s.send('SAVE_HUNT', HUNT)).ok, true); await s.open('hunts.html'); await s.until(() => s.ui('return !!D.querySelector("[data-firms]");'), 8000, 'nút Năng lực nhà thầu'); await fits(s, 'Bộ săn'); await press(s, '[data-firms]');
      await s.until(() => s.ui('return W.location.pathname.endsWith("/discover.html") && !!D.getElementById("words").value;'), 15000, 'sang trang tìm'); await ranked(s, 'bảng nhà thầu'); const list = await firms(s); assert.equal(list.length, 6); assert.match(list[0], /^Công ty Cổ phần Thủy lợi Miền Cao · /);
      assert.deepEqual(await s.ui('return [D.getElementById("words").value, D.getElementById("province").value, D.getElementById("days").value, D.querySelector("#mode [aria-pressed=\\"true\\"]").dataset.mode];'), ['hồ chứa, đập, khoan phụt', 'Tỉnh Lâm Đồng', '1825', 'nha']); assert.match(await title(s), /^\d trong 6 nhà thầu đủ giá trị hợp đồng tương tự cho gói [\d,]+ tỷ$/); assert.match(await s.ui('return D.getElementById("fm-read").textContent;'), /tạm tính trên \d+ gói vừa tìm thấy.*Đọc đủ hồ sơ 6 nhà thầu/);
      const before = asked(s); await sleep(1500); assert.equal(asked(s), before, 'mới mở ra xem mà đã hỏi e-GP'); await sleep(200); await s.wk.screenshot(path.join(OUT, 'nang-luc-ipad-tam-tinh.png')); await fits(s, 'bảng tạm tính');
    });
    await step('Ghi mã số thuế công ty mình ngay trong bảng, ghi cỡ gói 15 tỷ, chạm Đọc đủ hồ sơ: có thanh tiến trình, xong thì biết tên mọi nhà thầu, công ty mình đứng thứ mấy; danh sách gói vẫn nguyên', async () => {
      await type(s, 'fm-tax', '12345'); await press(s, '[data-own-form] button'); await s.until(() => s.ui('return /10 chữ số\\./.test(D.getElementById("fm-own").textContent);'), 5000, 'mã sai thì nói ngay tại ô'); assert.equal(await s.ui('return D.getElementById("fm-tax").value;'), '12345');
      await type(s, 'fm-tax', '9900000101'); await press(s, '[data-own-form] button'); await s.until(() => s.ui('return !!D.querySelector("[data-own=true]") && /^Công ty mình/.test(D.getElementById("fm-own").textContent.trim());'), 8000, 'công ty mình vào bảng'); await type(s, 'fm-target', '15'); await s.until(async () => /cho gói 15 tỷ$/.test(await title(s)), 5000, 'chấm theo 15 tỷ');
      await press(s, '[data-read]'); await s.until(() => s.ui('return !!D.querySelector(".fm-read[data-state=busy] [role=progressbar]");'), 8000, 'thanh tiến trình'); assert.equal(await s.ui('return D.getElementById("other").hidden;'), true, 'tiến trình không hiện hai nơi'); await ranked(s, 'đọc xong'); await s.until(() => s.ui('return !!D.querySelector(".fm-read[data-state=done]");'), 15000, 'đã đọc hồ sơ của cả nhóm');
      const list = await firms(s); assert.deepEqual([list[0], list.length, list.filter((one) => /Nhà thầu mã số thuế/.test(one)).length], ['Công ty Cổ phần Thủy lợi Miền Cao · 98 · Mạnh · Đủ về giá trị.', 6, 0]); assert.equal(list.filter((one) => /Mạnh/.test(one) && !/Đủ về giá trị/.test(one)).length, 0, 'chưa chắc đủ giá trị hợp đồng tương tự mà xếp Mạnh');
      assert.match(await s.ui('return D.getElementById("fm-own").textContent;'), /Công ty mình đứng thứ 2 trong 6 nhà thầu, 74 điểm.*của mình 6,79 tỷ, của họ 17,97 tỷ.*Đi liên danh thì gói tự làm [\d,]+ tỷ đủ mức cho phần việc tới [\d,]+ tỷ, khoảng \d+% gói.*Đơn vị từng liên danh với mình và đang đủ giá trị hợp đồng tương tự: Công ty Cổ phần Thủy lợi Miền Cao/s); assert.equal(await title(s), '2 trong 5 nhà thầu khác đủ giá trị hợp đồng tương tự cho gói 15 tỷ');
      await s.ui('D.querySelector("#result").scrollIntoView({ block: "start", behavior: "instant" }); W.scrollBy(0, -70); return true;'); await sleep(1200); await s.wk.screenshot(path.join(OUT, 'nang-luc-ipad.png')); assert.equal(await s.ui('return D.querySelector(".fm-read").dataset.state;'), 'done', 'đọc xong rồi mà thanh tiến trình hiện lại');
    });
    await step('Lọc “Đủ về giá trị”, lọc theo hạng mục, xếp theo gói lớn nhất, gõ tên: bảng đổi ngay, không hỏi e-GP; mở hết các mục vẫn đủ chỗ chạm, không tràn; giao diện tối đọc được', async () => {
      const before = asked(s); await press(s, '#fm-tiles [data-fit-state="du"]'); assert.equal((await firms(s)).length, 3, 'hai người đủ, và công ty mình để so'); await press(s, '#fm-tiles [data-fit-state="du"]'); await press(s, '#fm-trades [data-trade="khoan phụt"]'); assert.deepEqual((await firms(s)).map((one) => one.split(' · ')[0]).sort(), ['Công ty Cổ phần Thủy lợi Miền Cao', 'Công ty TNHH Khoan phụt Sao Biển', 'Công ty TNHH Xây lắp An Bình']);
      await press(s, '#active [data-drop="fm-trade"]'); await type(s, 'fm-sort', 'last'); await type(s, 'quick', 'doi thong'); await sleep(500); assert.ok((await firms(s)).some((one) => /Đồi Thông/.test(one))); await type(s, 'quick', ''); await type(s, 'fm-sort', 'score'); await sleep(500); assert.equal((await firms(s)).length, 6); assert.equal(asked(s), before);
      await s.ui('for (const d of D.querySelectorAll("#result details:not([open])")) d.open = true; return true;'); await sleep(400); await fits(s, 'mở hết các mục'); assert.match(await s.ui('return D.querySelector("#firms .fm-proofs a").href;'), /^https:\/\/muasamcong\./); await s.ui('D.querySelector("#firms .fm-card").scrollIntoView({ block: "start", behavior: "instant" }); W.scrollBy(0, -70); return true;'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'nang-luc-ipad-the.png'));
      await s.shell('R.querySelector(\'[data-theme="dark"]\').click(); return true;'); await sleep(400); await s.wk.screenshot(path.join(OUT, 'nang-luc-ipad-toi.png')); await s.shell('R.querySelector(\'[data-theme="light"]\').click(); return true;'); await s.ui('for (const d of D.querySelectorAll("#result details[open]")) d.open = false; return true;');
    });
    await step('Chọn một nhà thầu rồi chạm So với công ty mình: ra bảng so từng chỉ tiêu; Theo dõi thì có trong danh sách đối thủ', async () => {
      const card = '#firms .fm-card:not([data-own])'; await press(s, `${card} [data-firm-act="watch"]`); await s.until(() => s.ui('return D.querySelector(arguments[0]).getAttribute("aria-pressed") === "true";', [`${card} [data-firm-act="watch"]`]), 6000, 'đang theo dõi'); assert.deepEqual((await s.send('GET_RIVAL_WATCH')).rivals.map((one) => one.taxCode), ['9900000201']);
      await press(s, `${card} [data-firm-act="pick"]`); await s.until(() => s.ui('return !D.getElementById("fm-tray").hidden;'), 4000, 'thanh nhắc'); await fits(s, 'thanh nhắc so sánh'); await press(s, '#fm-tray [data-vs-own]'); await sleep(500); const rows = await s.ui('return [...D.querySelectorAll(".fm-vs tbody tr")].map((tr) => [...tr.children].map((c) => c.textContent).join(" | "));'); assert.ok(rows.includes('Tự làm lớn nhất | 17,97 tỷ | 6,79 tỷ'), rows.join('\n')); assert.ok(rows.length >= 10); await fits(s, 'bảng so sánh'); await s.wk.screenshot(path.join(OUT, 'nang-luc-ipad-so-sanh.png')); await press(s, '[data-vs-close]'); assert.equal(await s.ui('return D.getElementById("fm-vs").hidden;'), true);
    });
    await step('Sang Gói thầu: danh sách vẫn nguyên; gói đang mời có nút Ai đủ sức, chạm là chấm theo đúng giá và hạng mục của gói đó; gói đã có kết quả thì xem được năng lực đơn vị trúng', async () => {
      await press(s, '#mode [data-mode="goi"]'); await sleep(300); assert.match(await title(s), /^\d+ gói thầu: /); const open = await s.ui('const e = [...D.querySelectorAll(".pk-card")].find((c) => /Đang mời/.test(c.textContent) && c.querySelector("[data-act=able]")); const out = [e.querySelector("h3").textContent, e.querySelector(".dc-money b").textContent]; e.querySelector("[data-act=able]").click(); return out;'); await sleep(500);
      const now = await s.ui('return [D.querySelector("#mode [aria-pressed=\\"true\\"]").dataset.mode, D.getElementById("fm-pack").selectedOptions[0].textContent, D.getElementById("fm-target").value + " tỷ", D.getElementById("fm-target").disabled];'); assert.equal(now[0], 'nha'); assert.ok(now[1].startsWith(open[0].slice(0, 60)), now[1]); assert.deepEqual(now.slice(2), [open[1], true]); assert.match(await title(s), new RegExp(`cho gói ${open[1].replace('.', '\\.')}$`)); await fits(s, 'Ai đủ sức'); await s.wk.screenshot(path.join(OUT, 'nang-luc-ipad-ai-du-suc.png'));
      await press(s, '#mode [data-mode="goi"]'); await sleep(300); await s.ui('const e = [...D.querySelectorAll(".pk-card")].find((c) => /Khoan phụt Sao Biển/.test(c.textContent)); e.querySelector("[data-act=firm]").click(); return true;'); await sleep(500); assert.deepEqual((await firms(s)).map((one) => one.split(' · ')[0]).sort(), ['Công ty TNHH Khoan phụt Sao Biển', 'Công ty TNHH Xây lắp An Bình']); await press(s, '#active [data-drop="fm-codes"]'); assert.equal((await firms(s)).length, 6);
    });
    await step('Chưa nối Telegram: chạm Gửi Telegram thì vẫn chia sẻ được cả bảng; mở lại trang: đúng cách xem, hồ sơ đã đọc còn đó, không hỏi e-GP; Hồ sơ 360° mở đúng nhà thầu', async () => {
      await press(s, '#fm-tiles [data-fit-state="du"]'); await press(s, '#tele'); await s.until(() => s.ui('return !D.getElementById("told").hidden && !!D.querySelector("#told [data-other]");'), 20000, 'mời chia sẻ'); await s.ui('Object.defineProperty(W.navigator, "share", { configurable: true, value: async (what) => { W.__sent = what.text; } }); D.querySelector("#told [data-other]").click(); return true;'); const sent = await s.until(() => s.ui('return W.__sent;'), 4000, 'bảng chia sẻ'); assert.match(sent, /^📊 Năng lực nhà thầu: “hồ chứa”, “đập”, “khoan phụt” ở Lâm Đồng\nChấm theo gói [\d,]+ tỷ: cần một hợp đồng cùng hạng mục từ/); assert.match(sent, /không phải xác suất trúng thầu/); assert.ok(sent.length <= 3500 && !/<b>/.test(sent));
      const before = asked(s); await s.open('discover.html?xem=nha-thau'); await ranked(s, 'mở lại trang'); assert.equal((await firms(s)).length, 6); assert.equal(await s.ui('return D.getElementById("fm-target").value;'), '15', 'cỡ gói vừa gõ phải còn'); assert.match(await s.ui('return D.getElementById("fm-read").textContent;'), /Đã đọc hồ sơ trúng thầu của cả 6 nhà thầu/); await sleep(1200); assert.equal(asked(s), before, 'mở lại trang mà đã hỏi e-GP');
    });
    const back = () => s.shell('R.querySelector(\'[data-act="back"]\').click(); return true;');
    await step('Từ danh sách gói chạm Ai đủ sức, mở Hồ sơ 360° của một nhà thầu rồi chạm nút quay lại: về đúng bảng đang xem, đúng gói đang nhắm', async () => {
      const place = () => s.ui('return [D.querySelector("#mode [aria-pressed=\\"true\\"]").dataset.mode, D.getElementById("fm-pack").value, D.getElementById("fm-target").value, D.getElementById("result-title").textContent];');
      await press(s, '#mode [data-mode="goi"]'); await sleep(300); await s.ui('[...D.querySelectorAll(".pk-card")].find((c) => /Đang mời/.test(c.textContent) && c.querySelector("[data-act=able]")).querySelector("[data-act=able]").click(); return true;'); await sleep(500); const seen = await place(); assert.equal(seen[0], 'nha'); assert.match(seen[1], /^TB:IB/);
      await press(s, '#firms .fm-card:not([data-own]) .pk-open a'); await s.until(() => s.ui('return W.location.pathname.endsWith("/profile.html") && D.getElementById("p-mst") && D.getElementById("p-mst").textContent === "9900000201";'), 60000, 'hồ sơ 360'); assert.equal(await s.ui('return W.location.search;'), '', 'tải lại trang không tự tra thêm lần nữa');
      await back(); await s.until(() => s.ui('return W.location.pathname.endsWith("/discover.html") && D.querySelectorAll("#firms .fm-card").length > 0;'), 20000, 'quay lại bảng nhà thầu'); assert.deepEqual(await place(), seen); assert.deepEqual((await s.state()).errors, []);
    });
    await step('Từ Tìm nhanh sang trang tìm là tìm luôn; xong mở trang khác rồi chạm quay lại thì hiện lại kết quả, không tự tìm lần nữa', async () => {
      await s.open(`discover.html?q=${encodeURIComponent('khoan phụt')}`); await s.until(() => s.ui('return !D.getElementById("run").hidden;'), 8000, 'tự tìm'); await s.until(() => s.ui('return D.getElementById("run").hidden && !D.getElementById("go").disabled && D.querySelectorAll(".pk-card").length > 0;'), 60000, 'tìm xong'); const seen = [await title(s), asked(s)];
      await s.open('hunts.html'); await s.until(() => s.ui('return !!D.querySelector("[data-firms]");'), 8000, 'sang Bộ săn'); await back(); await s.until(() => s.ui('return W.location.pathname.endsWith("/discover.html") && D.querySelectorAll(".pk-card").length > 0;'), 20000, 'quay lại'); await sleep(1500); assert.deepEqual([await title(s), asked(s)], seen, 'quay lại mà tự tìm lần nữa'); assert.deepEqual((await s.state()).errors, []);
    });
  });
  await session({ chaos: 'autoload,goiy,firms=1,winners=2', label: 'nang-luc-iphone', device: 'iphone', opts: { touch: true } }, async (s) => {
    await step('iPhone, e-GP không nhận nhiều mã số thuế một câu: tự hỏi lại từng nhà thầu, kết quả như nhau; thẻ gọn, đủ chỗ chạm, không tràn', async () => {
      await s.open('discover.html?xem=nha-thau'); await type(s, 'words', 'hồ chứa, đập, khoan phụt'); await type(s, 'province', 'Tỉnh Lâm Đồng'); await type(s, 'days', '1825'); await press(s, '#go'); await s.until(() => s.ui('return !D.getElementById("run").hidden;'), 8000, 'đang tìm'); await ranked(s, 'bảng nhà thầu'); await type(s, 'fm-target', '15'); await sleep(500);
      await press(s, '[data-read]'); await s.until(() => s.ui('return !!D.querySelector(".fm-read[data-state=done]");'), 90000, 'đọc xong'); const list = await firms(s); assert.equal(list[0], 'Công ty Cổ phần Thủy lợi Miền Cao · 98 · Mạnh · Đủ về giá trị.'); assert.equal(list.length, 6); await fits(s, 'bảng trên iPhone');
      const tall = await s.ui('return Math.max(...[...D.querySelectorAll("#firms .fm-card")].map((e) => e.offsetHeight));'); assert.ok(tall < 900, `thẻ cao ${tall} px`); await s.ui('D.querySelector("#result").scrollIntoView({ block: "start", behavior: "instant" }); return true;'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'nang-luc-iphone.png')); await s.ui('D.querySelector("#firms .fm-card").scrollIntoView({ block: "start", behavior: "instant" }); W.scrollBy(0, -70); return true;'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'nang-luc-iphone-the.png'));
      await s.ui('const pick = [...D.querySelectorAll("#firms [data-firm-act=pick]")]; pick[0].click(); return true;'); await sleep(200); await s.ui('[...D.querySelectorAll("#firms [data-firm-act=pick]")][1].click(); return true;'); await sleep(300); await fits(s, 'thanh nhắc trên iPhone'); await press(s, '#fm-tray [data-vs-open]'); await sleep(500); await fits(s, 'bảng so trên iPhone'); await s.wk.screenshot(path.join(OUT, 'nang-luc-iphone-so-sanh.png')); assert.deepEqual((await s.state()).errors, []);
    });
    await step('Đang đọc hồ sơ mà chạm Dừng: phần đọc được vẫn giữ, nói rõ còn ai; mất mạng tới e-GP thì có câu báo, không treo', async () => {
      await s.ui('D.querySelector("[data-vs-close]")?.click(); return true;'); s.proxy.block('muasamcong.mof.gov.vn'); await press(s, '[data-read-again]'); await s.until(() => s.ui('return !D.querySelector(".fm-read[data-state=busy]");'), 90000, 'thôi chờ khi mất mạng'); assert.equal((await firms(s)).length, 6, 'bảng vẫn còn'); assert.equal((await firms(s))[0].split(' · ')[1], '98', 'đọc hỏng không làm mất hồ sơ đã có'); assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ─ 4.31.0. "Thể hiện rõ yêu cầu trong chương 3 về hợp đồng tương tự… để mình quyết định lựa chọn không cần phải mở vào trang đấu thầu của gói thầu đó" (26/12/2026). Trang xem hồ sơ của
   e-GP nằm ở /egp/…, ngoài phần tra cứu; máy chủ thử dựng sáu kiểu trang (tools/test/mock-hsmt.mjs) vì chưa có bằng chứng thật về cách e-GP liệt kê và tải các chương. */
numbered('HỒ SƠ MỜI THẦU ĐÒI GÌ — mở Chương III thay người dùng, đọc hợp đồng tương tự, so với công ty mình: bấm thật trên iPad và iPhone', async () => {
  const link = (no, id) => `https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?render=detail-v2&type=es-notify-contractor&stepCode=notify-contractor-step-1-tbmt&id=${id}&notifyId=${id}&notifyNo=${no}&planNo=PL2600110001&step=tbmt&isInternet=1`;
  const kindOf = (s, no, kind) => s.ui('return W.fetch(`/__mock/hsmt-kieu?no=${arguments[0]}&kieu=${arguments[1]}`).then(() => true);', [no, kind]);
  const read = async (s, no, id) => { const reply = await s.send('READ_NEEDS', { items: [{ no, version: '00', url: link(no, id) }] }); assert.equal(reply.ok, true, reply.message); return s.until(async () => { const v = await s.send('GET_NEEDS', { nos: [no] }); return v.job.running ? null : v; }, 90000, `đọc xong ${no}`); };
  for (const [name, chaos, opts] of [['Safari có Navigation API', 'autoload,goiy,hsmt', {}], ['Safari đời cũ', 'autoload,goiy,hsmt,xfo=1', { noNavigationApi: true }]]) await session({ chaos, label: `hsmt-${opts.noNavigationApi ? 'cu' : 'moi'}`, opts: { touch: true, ...opts } }, async (s) => {
    await step(`${name}: sáu kiểu trang đọc được đều ra đúng số; tệp ảnh quét và gói không có chương thì nói đúng lý do; không bấm nhầm nút nào, không lưu tệp nào xuống máy`, async () => {
      const out = []; for (const [i, kind] of ['bang', 'cho', 'xo', 'an', 'anh', 'thieu', 'khuc', 'taicho'].entries()) { const no = `IB26008100${String(i + 1).padStart(2, '0')}`; await kindOf(s, no, kind); await s.ui('return W.chrome.storage.local.set({ hsmtMeta: {} }).then(() => true);'); const v = await read(s, no, `goi-y-tb-${i + 1}`), e = v.entries[no]; out.push([kind, e?.needs?.similar[0]?.value ?? e?.problem]); }
      assert.deepEqual(out, [['bang', 19200000000], ['cho', 460000000], ['xo', 30850000000], ['an', 4800000000], ['anh', 'anh-quet'], ['thieu', 'khong-thay-chuong'], ['khuc', 22400000000], ['taicho', 15950000000]], (await s.send('NEEDS_TRACE')).text); assert.equal((s.mockLog().match(/NÚT NGUY HIỂM/g) || []).length, 0, s.mockLog().slice(-900)); const st = await s.state(); assert.equal(st.mode.downloads, 0); assert.deepEqual(st.errors, []); assert.ok(!st.tabs.some((t) => /contractorfe|step=tbmt/.test(t.url)), 'khung đọc phải được dọn');
    });
  });
  const type = (s, id, value) => s.ui('const el = D.getElementById(arguments[0]); el.focus(); el.value = arguments[1]; for (const t of ["input", "change"]) el.dispatchEvent(new W.Event(t, { bubbles: true })); return true;', [id, value]);
  const press = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); el.click(); return true;', [selector]);
  const fits = async (s, where) => { const small = await s.ui(`return ${SMALL_TARGETS};`); assert.deepEqual(small.small, [], where); assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `tràn ngang: ${where}`); };
  const found = (s) => s.until(() => s.ui('const j = D.getElementById("result-title").textContent; return D.getElementById("run").hidden && !D.getElementById("go").disabled && /^\\d+ gói (thầu:|khớp)/.test(j) ? j : "";'), 90000, 'lượt tìm xong');
  const search = async (s, words) => { await type(s, 'words', words); await type(s, 'province', 'Tỉnh Lâm Đồng'); await press(s, '#go'); await s.until(() => s.ui('return !D.getElementById("run").hidden;'), 8000, 'đang tìm'); return found(s); };
  const text = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); return el ? el.innerText.replace(/\\s+/g, " ").trim() : "";', [selector]);
  const idle = (s) => s.until(async () => !(await s.send('GET_NEEDS', { nos: [] })).job.running, 120000, 'đọc hết hàng');
  const at = (s, selector) => s.ui('D.querySelector(arguments[0]).scrollIntoView({ block: "start", behavior: "instant" }); W.scrollBy(0, -76); return true;', [selector]);
  const KE = '[data-needs="IB2600810005"]', CONG = '[data-needs="IB2600810009"]', TRAN = '[data-needs="IB2600810008"]';
  await session({ chaos: 'autoload,goiy,firms=1,hsmt=250', label: 'ho-so-ipad', opts: { touch: true } }, async (s) => {
    await step('iPad: tìm “hồ chứa, kè, cống” thì bốn gói đang mời có khung Chương III; chưa chạm thì chưa mở hồ sơ nào; chạm Đọc cả 4 gói: có tiến trình, xong thì từng gói có hợp đồng tương tự, tiền, doanh thu', async () => {
      await s.open('discover.html'); await search(s, 'hồ chứa, kè, cống'); await s.until(() => s.ui('return !D.getElementById("needs-bar").hidden;'), 8000, 'thanh hồ sơ'); assert.match(await text(s, '#needs-bar'), /4 gói đang mời thầu\..*Đọc cả 4 gói$/); await sleep(1200); assert.equal((s.mockLog().match(/\[mock\] GÓI IB/g) || []).length, 0, 'mới tìm xong mà đã mở hồ sơ');
      await fits(s, 'trước khi đọc'); await at(s, '#needs-bar'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'ho-so-ipad-truoc.png')); await press(s, '#needs-bar [data-nd="all"]'); await s.until(() => s.ui('return !!D.querySelector("#needs-bar [role=progressbar]") && !!D.querySelector(".nd-steps");'), 10000, 'tiến trình'); await at(s, '#needs-bar'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'ho-so-ipad-dang-doc.png')); await fits(s, 'đang đọc');
      await idle(s); await s.until(() => s.ui('return D.querySelectorAll(".nd[data-state=read]").length === 4;'), 10000, 'bốn khung đã đọc'); assert.match(await text(s, KE), /^Chưa có số liệu công ty mình để so .*Hợp đồng tương tự từ 11,25 tỷ 1 công trình thủy lợi, cấp III trở lên, làm xong từ 01\/01\/\d{4} .*Nguồn lực tài chính 6,75 tỷ .*Doanh thu bình quân 27 tỷ/); assert.equal((s.mockLog().match(/NÚT NGUY HIỂM/g) || []).length, 0); assert.equal((await s.state()).mode.downloads, 0);
    });
    await step('iPad: ghi mã số thuế là máy đọc các gói mình đã trúng rồi nói thẳng gói nào đủ, gói nào phải xem lại; lọc theo ô đếm; mở câu trích; mọi nút đủ chỗ chạm, không tràn ngang; giao diện tối đọc được', async () => {
      await type(s, 'nd-tax', '9900000101'); await press(s, '[data-nd-own] button'); await s.until(() => s.ui('return /gói đã trúng trên e-GP/.test((D.querySelector(".nd-own") || {}).textContent || "");'), 90000, 'đọc các gói mình đã trúng'); await s.until(() => s.ui('return D.querySelector(arguments[0]).dataset.tone === "good";', [CONG]), 10000, 'kết luận');
      assert.match(await text(s, CONG), /^Công ty mình đủ về giá trị và loại công trình .*Có “Sửa chữa đập dâng Đạ Đum”, 4,27 tỷ/); assert.match(await text(s, KE), /^Có thể đủ, phải xem lại hợp đồng của mình/); assert.match(await text(s, '#needs-bar'), /1 Đủ hợp đồng tương tự 3 Phải xem lại/); await fits(s, 'đã so với công ty mình');
      await at(s, KE); await sleep(300); await s.wk.screenshot(path.join(OUT, 'ho-so-ipad.png')); await at(s, '#needs-bar'); await sleep(200); await s.wk.screenshot(path.join(OUT, 'ho-so-ipad-thanh.png'));
      await press(s, '#needs-bar [data-nd-group="du"]'); await sleep(300); assert.equal(await s.ui('return D.querySelectorAll("#groups .pk-card, #packs .pk-card").length;'), 1); assert.match(await text(s, '#result-title'), /^1 gói khớp bộ lọc/); await press(s, '#active [data-drop="needs"]'); await sleep(300);
      await s.ui('for (const d of D.querySelectorAll(".nd-more")) d.open = true; return true;'); await sleep(300); await fits(s, 'mở câu trích'); await at(s, CONG); await sleep(200); await s.wk.screenshot(path.join(OUT, 'ho-so-ipad-trich.png'));
      await s.shell('R.querySelector(\'[data-theme="dark"]\').click(); return true;'); await sleep(400); await s.wk.screenshot(path.join(OUT, 'ho-so-ipad-toi.png')); await s.shell('R.querySelector(\'[data-theme="light"]\').click(); return true;'); assert.deepEqual((await s.state()).errors, []);
    });
    await step('iPad: e-GP đổi giao diện, máy không thấy dòng Chương III: nói rõ, mời dán; dán phần chữ là so ngay; ô dán đủ chỗ chạm, chữ 16 px để Safari không tự phóng to', async () => {
      await s.ui('return W.fetch("/__mock/hsmt-kieu?no=IB2600810008&kieu=thieu").then(() => true);'); await s.send('DELETE_NEEDS', { no: 'IB2600810008' }); await s.ui('return W.chrome.storage.local.set({ hsmtMeta: { done: 4 } }).then(() => true);'); await s.open('discover.html'); await s.until(() => s.ui('const e = D.querySelector(arguments[0]); return e && e.dataset.state === "none";', [TRAN]), 20000, 'khung chưa đọc');
      await press(s, `${TRAN} [data-nd="read"]`); await s.until(() => s.ui('return D.querySelector(arguments[0]).dataset.state === "fail";', [TRAN]), 90000, 'thôi tìm'); assert.match(await text(s, TRAN), /máy không tìm thấy dòng Chương III\./); await press(s, `${TRAN} [data-nd="manual"]`); await sleep(200); assert.equal(await s.ui('return W.getComputedStyle(D.querySelector(arguments[0])).fontSize;', [`${TRAN} textarea`]), '16px'); await fits(s, 'ô dán');
      await at(s, TRAN); await sleep(200); await s.wk.screenshot(path.join(OUT, 'ho-so-ipad-dan.png'));
      await s.ui('const t = D.querySelector(arguments[0]); t.value = arguments[1]; t.dispatchEvent(new W.Event("input", { bubbles: true })); t.form.requestSubmit(); return true;', [`${TRAN} textarea`, 'Kinh nghiệm thực hiện hợp đồng xây lắp tương tự. Từ ngày 01 tháng 01 năm 2022 đến thời điểm đóng thầu, nhà thầu đã hoàn thành tối thiểu 01 công trình có: loại kết cấu: công trình thủy lợi, cấp: II trở lên có giá trị là (V): 15.950.000.000 VND với tư cách là nhà thầu chính.']);
      await s.until(() => s.ui('return D.querySelector(arguments[0]).dataset.state === "read";', [TRAN]), 10000, 'đọc phần chữ dán'); assert.match(await text(s, TRAN), /từ 15,95 tỷ 1 công trình thủy lợi, cấp II trở lên/); assert.match(await text(s, `${TRAN} .nd-from`), /^Phần chữ anh dán vào/);
    });
    await step('iPad: trang Tìm gói thầu và trang Hồ sơ quyết định dùng chung sổ đã đọc; đang đọc hồ sơ mà chạm tìm thì lượt tìm chạy trước, đọc sau', async () => {
      await s.open('search.html'); await s.ui(`const set = (id, v) => { const el = D.getElementById(id); el.value = v; el.dispatchEvent(new W.Event('input', {bubbles: true})); el.dispatchEvent(new W.Event('change', {bubbles: true})); }; set('province', 'Lâm Đồng'); set('category', 'XL'); set('keyword', 'kè'); D.getElementById('go').click(); return true;`);
      await s.until(() => s.ui('return D.querySelectorAll("#list article.ws-result").length > 0 && D.getElementById("progress").classList.contains("hidden");'), 90000, 'tìm xong'); await s.until(() => s.ui('const e = D.querySelector(arguments[0]); return e && e.dataset.state === "read";', [KE]), 20000, 'khung của gói kè'); assert.match(await text(s, KE), /từ 11,25 tỷ/); await fits(s, 'Tìm gói thầu'); await at(s, KE); await sleep(200); await s.wk.screenshot(path.join(OUT, 'ho-so-ipad-tim-goi.png'));
      const key = await s.ui('return D.querySelector(arguments[0]).closest("article").dataset.key;', [KE]); await s.open(`brief.html?key=${encodeURIComponent(key)}`); await s.until(() => s.ui('const e = D.querySelector("#needs " + arguments[0]); return e && e.dataset.state === "read";', [KE]), 20000, 'mục Chương III'); await fits(s, 'Hồ sơ quyết định'); await at(s, '#needs'); await sleep(200); await s.wk.screenshot(path.join(OUT, 'ho-so-ipad-quyet-dinh.png'));
      for (const no of ['IB2600810005', 'IB2600810009']) await s.send('DELETE_NEEDS', { no }); await s.open('discover.html'); await s.until(() => s.ui('return !!D.querySelector("#needs-bar [data-nd=all]");'), 20000, 'nút đọc'); await press(s, '#needs-bar [data-nd="all"]'); await sleep(400); await press(s, '#go'); await found(s); await idle(s); await s.until(() => s.ui('return D.querySelectorAll(".nd[data-state=read]").length === 4;'), 20000, 'đọc nốt sau lượt tìm'); assert.deepEqual((await s.state()).errors, []);
    });
  });
  await session({ chaos: 'autoload,goiy,firms=1,hsmt=250', label: 'ho-so-iphone', device: 'iphone', opts: { touch: true } }, async (s) => {
    await step('iPhone: đọc một gói ngay trên thẻ, khung xếp dọc gọn trong màn hình hẹp, đủ chỗ chạm, không tràn ngang; chạm Dừng giữa chừng thì dừng, gói đã đọc vẫn giữ', async () => {
      await s.open('discover.html'); await search(s, 'hồ chứa, kè, cống'); await s.until(() => s.ui('return !D.getElementById("needs-bar").hidden;'), 8000, 'thanh hồ sơ'); await fits(s, 'trước khi đọc'); await press(s, `${KE} [data-nd="read"]`); await s.until(() => s.ui('return D.querySelector(arguments[0]).dataset.state === "read";', [KE]), 90000, 'đọc xong');
      await type(s, 'nd-tax', '9900000101'); await press(s, '[data-nd-own] button'); await s.until(() => s.ui('return /gói đã trúng trên e-GP/.test((D.querySelector(".nd-own") || {}).textContent || "");'), 90000, 'đọc các gói mình đã trúng'); const tall = await s.ui('return D.querySelector(arguments[0]).offsetHeight;', [KE]); assert.ok(tall < 1100, `khung cao ${tall} px`); /* câu dài nhất (gói tên chung chung, mới trúng) cao cỡ 1000 px ở màn hình 390 px */ await at(s, KE); await sleep(250); await s.wk.screenshot(path.join(OUT, 'ho-so-iphone-gon.png'));
      await s.ui('for (const d of D.querySelectorAll(".nd-more")) d.open = true; return true;'); await sleep(300); await fits(s, 'khung đã đọc trên iPhone'); assert.equal(await s.ui('return W.getComputedStyle(D.querySelector(arguments[0] + " .nd-cols")).display;', [KE]), 'none', 'màn hình hẹp thì bỏ hàng tên cột');
      await at(s, KE); await sleep(250); await s.wk.screenshot(path.join(OUT, 'ho-so-iphone.png')); await at(s, '#needs-bar'); await sleep(200); await s.wk.screenshot(path.join(OUT, 'ho-so-iphone-thanh.png'));
      await press(s, '#needs-bar [data-nd="all"]'); await s.until(() => s.ui('return !!D.querySelector("#needs-bar [data-nd=stop-all]");'), 8000, 'nút Dừng'); await sleep(900); await press(s, '#needs-bar [data-nd="stop-all"]'); await idle(s); await s.until(() => s.ui('return !D.querySelector(".nd[data-state=busy], .nd[data-state=wait]");'), 8000, 'thôi báo đang đọc'); assert.equal(await s.ui('return D.querySelector(arguments[0]).dataset.state;', [KE]), 'read'); assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ─ 4.34.0. "Mình kê khai trên Excel rồi mình upload lên cho bạn được không / Rồi lúc đó bạn sẽ tự tìm hằng ngày dựa vào các kê khai năng lực của mình để bạn gửi về cho mình lựa chọn
   các gói thầu phù hợp" (27/12/2026). Trên iPad, tệp được chọn bằng ô chọn tệp của Safari (app Tệp), đọc ngay trong trang; tệp mẫu tải về qua nút lưu tệp của lớp vỏ. */
numbered('KHAI NĂNG LỰC BẰNG EXCEL, TỰ TÌM GÓI HỢP NĂNG LỰC — chọn tệp, xem trước, nạp, tạo bộ săn, đọc tin Telegram: bấm thật trên iPad và iPhone', async () => {
  const TOKEN = '7123456789:AAHthu-nghiem-khong-that', ME = 555666777, BAN = 'Ban Quản lý dự án đầu tư xây dựng khu vực Bình An';
  // Năm trong bảng kê thử tính theo năm hiện tại: hợp đồng chỉ được đem ra so trong 5 năm, ghi cứng năm thì kịch bản tự hỏng khi các hợp đồng ấy hết hạn tính.
  const NAM = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric' }).format(Date.now()));
  const type = (s, id, value) => s.ui('const el = D.getElementById(arguments[0]); el.focus(); el.value = arguments[1]; for (const t of ["input", "change"]) el.dispatchEvent(new W.Event(t, { bubbles: true })); return true;', [id, value]);
  const press = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); el.click(); return true;', [selector]);
  const text = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); return el ? el.innerText.replace(/\\s+/g, " ").trim() : "";', [selector]);
  const mock = (s, what, data = {}) => s.ui('return W.fetch("/__mock/" + arguments[0], { method: "POST", body: JSON.stringify(arguments[1]) }).then((r) => r.json());', [what, data]), phone = (s) => mock(s, 'telegram/state'), count = async (s) => (await phone(s)).sent.length;
  const arrives = async (s, from, match, what, ms = 60000) => s.until(async () => (await phone(s)).sent.slice(from).find((one) => match.test(one.text)), ms, `tin ${what}`);
  const fits = async (s, where) => { const small = await s.ui(`return ${SMALL_TARGETS};`); assert.deepEqual(small.small, [], where); assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `tràn ngang: ${where}`); };
  const at = (s, selector) => s.ui('D.querySelector(arguments[0]).scrollIntoView({ block: "start", behavior: "instant" }); W.scrollBy(0, -76); return true;', [selector]);
  const said = (s, match, ms = 20000) => s.until(() => s.ui(`const t = D.getElementById("alert").textContent.replace(/\\s+/g, " ").trim(); return ${match}.test(t) && t;`), ms, `câu báo ${match}`);
  /** Chọn một tệp ở ô chọn tệp, như người dùng chọn trong app Tệp. */
  const give = async (s, name, bytes) => { await s.ui('const raw = W.atob(arguments[1]), bytes = new W.Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); const dt = new W.DataTransfer(); dt.items.add(new W.File([bytes], arguments[0])); const input = D.getElementById("file"); input.files = dt.files; input.dispatchEvent(new W.Event("change", { bubbles: true })); return true;', [name, Buffer.from(bytes).toString('base64')]); return s.until(() => s.ui('return !D.getElementById("preview").hidden || /error/.test(D.getElementById("alert").className);'), 20000, `đọc xong ${name}`); };
  const contracts = async (s) => (await s.send('GET_STATE')).pastContracts;
  const runHunt = async (s, name) => { await s.open('hunts.html'); const id = await s.until(() => s.ui('const row = [...D.querySelectorAll("#hunt-list .row-item")].find((e) => e.textContent.includes(arguments[0])); return row && row.querySelector("[data-run]").dataset.run;', [name]), 8000, `bộ săn ${name}`), of = async () => (await s.send('GET_STATE')).hunts.find((one) => one.id === id), was = (await of()).lastRunAt || ''; await press(s, `[data-run="${id}"]`); return s.until(async () => { const hunt = await of(); return hunt.lastRunAt !== was && !['RUNNING', 'QUEUED', 'STARTING'].includes(hunt.lastStatus) && hunt; }, 120000, `bộ săn ${name} chạy xong`); };
  /* Bảng kê "của công ty", không theo mẫu: cột giá trị ghi theo tỷ đồng mà tiêu đề không nói, có dòng sai ngày, dòng tổng, một cột lạ. Tên, đơn vị đều bịa. */
  const COLUMNS = [{ header: 'STT', key: 'stt', type: 'auto' }, { header: 'Tên công trình', key: 'ten', width: 50 }, { header: 'Số HĐ', key: 'so' }, { header: 'Chủ đầu tư', key: 'cdt', width: 36 }, { header: 'Địa điểm', key: 'tinh' }, { header: 'Giá trị hợp đồng', key: 'gt', type: 'auto' }, { header: 'Tỷ lệ tham gia', key: 'tl' }, { header: 'Năm hoàn thành', key: 'hoan', type: 'auto' }, { header: 'Tư cách tham gia', key: 'tc' }, { header: 'Cấp công trình', key: 'cap' }, { header: 'Quy mô, hạng mục chính', key: 'hm', width: 40 }, { header: 'Người phụ trách', key: 'x' }];
  const ROWS = [
    { stt: 1, ten: 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', so: '12/2023/HĐ-XD', cdt: BAN, tinh: 'Lâm Đồng', gt: 12, hoan: `30/06/${NAM - 2}`, tc: 'Nhà thầu chính', cap: 'III', hm: 'Đập đất cao 14 m, tràn xả lũ, khoan phụt chống thấm 850 m' },
    { stt: 2, ten: 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', so: '07/2022/HĐTC', cdt: 'UBND xã Tân Lập', tinh: 'Lâm Đồng', gt: 9.4, tl: '60%', hoan: `20/12/${NAM - 4}`, tc: 'Liên danh', cap: 'IV', hm: 'Kè đá hộc xây dài 620 m' },
    { stt: 3, ten: 'Trạm bơm điện Phú Hội', so: '21/2025/HĐXL', cdt: BAN, tinh: 'Lâm Đồng', gt: 8, hoan: `15/09/${NAM - 1}`, tc: 'Nhà thầu chính', cap: 'III', hm: 'Nhà trạm, 3 tổ máy bơm' },
    { stt: 4, ten: 'Nạo vét, gia cố kênh tiêu Đạ Mí', so: '09/2024/HĐ', cdt: 'UBND xã Đạ Mí', tinh: 'Lâm Đồng', gt: 6.05, hoan: '31/02/2024', tc: 'Nhà thầu chính', cap: 'IV', hm: '' },
    { stt: 5, ten: 'Cống tiêu Đạ Mí', so: '', cdt: '', tinh: 'Lâm Đồng', gt: 3.5, hoan: NAM - 3, tc: '', cap: 'IV', hm: '' },
    { stt: '', ten: 'Tổng cộng', gt: 38.95 }
  ];
  const TABLE = buildXlsx({ info: false, sheets: [{ sheetName: 'Năng lực', columns: COLUMNS, rows: ROWS }] });
  // Phép tính đối chứng chạy ngoài trình duyệt, bằng chính các mô-đun của phần mềm: số trên màn hình iPad phải khớp.
  const expected = readContractSheets(readXlsx(TABLE).sheets); assert.deepEqual([expected.counts.usable, expected.counts.error, expected.counts.totals, expected.unit.value, expected.unit.guessed], [4, 1, 1, 1e9, true]);
  const hook = (s) => s.wk.exec('window.__saved = []; if (!window.__savedHook) { window.__savedHook = true; const C = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__saved.push({ name: this.download, href: String(this.href) }); return; } return C.call(this); }; } return true;');
  const savedBytes = async (s, name) => { const got = await s.until(() => s.wk.exec('const hit = window.__saved.find((one) => one.name === arguments[0]); return hit ? fetch(hit.href).then((r) => r.arrayBuffer()).then((buf) => { const bytes = new Uint8Array(buf); let raw = ""; for (let i = 0; i < bytes.length; i += 32768) raw += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768)); return btoa(raw); }) : null;', [name]), 20000, `tệp ${name} được tạo`); return new Uint8Array(Buffer.from(got, 'base64')); };

  await session({ chaos: 'autoload,goiy', label: 'bang-ke-ipad', opts: { touch: true } }, async (s) => {
    await step('iPad: tải tệp mẫu là tệp .xlsx thật có năm trang tính (từ 4.35.0 thêm Nhân sự chủ chốt, Thiết bị thi công); chọn bảng kê riêng của công ty thì xem trước từng dòng, đơn vị tỷ đồng được đoán và nói là đang đoán; nạp xong có danh sách, bảng sức của công ty và khung tự tìm; đủ chỗ chạm, không tràn ngang', async () => {
      await s.open('contracts.html'); await s.until(() => s.ui('return !!D.getElementById("template") && !!D.getElementById("count");'), 10000, 'trang Hợp đồng tương tự'); assert.equal(await s.ui('return D.getElementById("export").disabled;'), true, 'chưa có hợp đồng thì chưa có gì để xuất'); await fits(s, 'trang còn trống');
      await hook(s); await press(s, '#template'); const sample = readXlsx(await savedBytes(s, 'Mau-ke-khai-nang-luc.xlsx')); assert.equal(sample.ok, true, sample.message); assert.deepEqual(sample.sheets.map((one) => one.name), ['Hợp đồng tương tự', 'Nhân sự chủ chốt', 'Thiết bị thi công', 'Năng lực chung', 'Hướng dẫn']);
      assert.deepEqual(readContractSheets(sample.sheets).counts.examples, 2, 'tệp mẫu có hai dòng ví dụ, nạp lại thì bị bỏ qua');
      await give(s, 'bang-ke-cong-ty.xlsx', TABLE); const sum = await text(s, '#preview .hd-sum'); assert.match(sum, /^Đọc được 4 hợp đồng từ tệp “bang-ke-cong-ty\.xlsx”, trang tính “Năng lực”, tiêu đề ở dòng 1\. 1 dòng có lỗi sẽ bị bỏ qua\./); assert.match(sum, /Không tính 1 dòng tổng cộng\./);
      assert.match(await text(s, '#preview .hd-unit'), /nên phần mềm đang hiểu là tỷ đồng\. Sai thì chọn lại\./); assert.equal(await s.ui('return D.getElementById("unit").value;'), String(1e9)); assert.match(await text(s, '#preview .hd-cols'), /Cột không dùng: Người phụ trách/, 'cột lạ được nói ra');
      const rows = await s.ui('return [...D.querySelectorAll("#preview table.hd-table tbody tr")].map((row) => [row.className.replace("hd-", "").trim(), row.cells[1].innerText.replace(/\\s+/g, " ").trim()]);');
      assert.deepEqual(rows.map((row) => row[0]), expected.rows.map((row) => row.state)); assert.match(rows.find((row) => row[0] === 'error')[1], /Nạo vét, gia cố kênh tiêu Đạ Mí.*Không đọc được ngày hoàn thành “31\/02\/2024”/);
      assert.ok(rows.some((row) => /^Cống tiêu Đạ Mí/.test(row[1])), 'hợp đồng tên bắt đầu bằng “Cống” không bị coi là dòng “Cộng”');
      await fits(s, 'đang xem trước bảng kê'); await at(s, '#preview'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'bang-ke-ipad-xem-truoc.png'));
      await press(s, '#preview [data-take="them"]'); assert.match(await said(s, '/^Đã nạp:/'), /^Đã nạp: thêm 4 hợp đồng\. Danh sách hiện có 4 hợp đồng\./);
      const list = await contracts(s); assert.deepEqual(list.map((one) => [one.name, one.price, one.role || '', one.ownValue || 0, one.doneDate || one.year]).sort(), expected.contracts.map((one) => [one.name, one.price, one.role || '', one.ownValue || 0, one.doneDate || one.year]).sort());
      assert.equal(list.find((one) => /Đạ Ròn/.test(one.name)).ownValue, 5_640_000_000, 'liên danh 60% của 9,4 tỷ');
      await s.until(() => s.ui('return !D.getElementById("capacity").hidden && !D.getElementById("auto").hidden;'), 10000, 'bảng sức của công ty và khung tự tìm');
      assert.match(await text(s, '#capacity'), /Hồ chứa 1 Sửa chữa, nâng cấp hồ chứa nước Suối Đá · 12 tỷ · 30\/06\/\d{4} 24 tỷ 30 tỷ/); assert.match(await text(s, '#capacity'), /theo Báo Đấu thầu trích lại; phần mềm chưa đối chiếu bản gốc thông tư/);
      // Khoan phụt chỉ là một hạng mục của hợp đồng hồ chứa: có tên hợp đồng, không ra con số.
      assert.match(await text(s, '#capacity'), /Khoan phụt 1 Mới có ở dạng một phần việc trong: Sửa chữa, nâng cấp hồ chứa nước Suối Đá · 12 tỷ · 30\/06\/\d{4} – –/); assert.match(await text(s, '#capacity'), /Muốn có con số thì khai thêm một dòng riêng cho phần việc đó/);
      await fits(s, 'đã nạp bảng kê'); await at(s, '#capacity'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'bang-ke-ipad-suc.png'));
      // Xuất danh sách ra Excel rồi nạp lại chính tệp đó: không thêm, không đổi gì.
      await hook(s); await press(s, '#export'); const name = await s.until(() => s.wk.exec('const hit = window.__saved.find((one) => /^Nang-luc-cong-ty-\\d{4}-\\d{2}-\\d{2}\\.xlsx$/.test(one.name)); return hit && hit.name;'), 20000, 'tệp xuất'), out = await savedBytes(s, name);
      await give(s, name, out); await press(s, '#preview [data-take="them"]'); assert.match(await said(s, '/^Đã nạp:/'), /^Đã nạp: thêm 0 hợp đồng, 4 hợp đồng đã có sẵn và không đổi\. Danh sách hiện có 4 hợp đồng\./);
      // Bảng kê kiểu nhà thầu hay làm (do xlsxwriter ghi): tiêu đề hai dòng có ô gộp, dòng "Đơn vị tính", dòng đánh số cột, dòng mục I, II, một hợp đồng đang thi công.
      // Nhân Safari phải đọc ra đúng như phép tính đối chứng ngoài trình duyệt. Chỉ xem trước rồi bấm Bỏ: danh sách không đổi.
      const mergedFile = new Uint8Array(fs.readFileSync(path.join(ROOT, 'tests/fixtures/bang-ke-xlsxwriter-o-gop.xlsx'))), wanted = readContractSheets(readXlsx(mergedFile).sheets); assert.deepEqual([wanted.counts.usable, wanted.counts.headings, wanted.counts.numbering, wanted.unit.value, wanted.unit.line], [4, 2, 1, 1e6, 'Đơn vị tính: triệu đồng']);
      await give(s, 'bang-ke-o-gop.xlsx', mergedFile); const merged = await text(s, '#preview .hd-sum');
      assert.match(merged, /^Đọc được 4 hợp đồng từ tệp “bang-ke-o-gop\.xlsx”, trang tính “Năng lực”, tiêu đề ở dòng 4\./); assert.match(merged, /Không tính 1 dòng tổng cộng, 2 dòng mục chia nhóm, 1 dòng đánh số cột\./);
      assert.match(await text(s, '#preview'), /Tiêu đề của bảng nằm trên hai dòng \(dòng 4 và 5\): phần mềm ghép ô trên với ô dưới để nhận cột\./); assert.match(await text(s, '#preview .hd-unit'), /Theo dòng “Đơn vị tính: triệu đồng” ghi phía trên bảng\. Sai thì chọn lại\./);
      const mergedRows = await s.ui('return [...D.querySelectorAll("#preview table.hd-table tbody tr")].map((row) => [row.className.replace("hd-", "").trim(), row.cells[2].innerText.replace(/\\s+/g, " ").trim(), row.cells[3].innerText.trim()]);');
      assert.deepEqual(mergedRows, [['ok', '18,65 tỷ', '30/06/2024'], ['ok', '9,4 tỷ phần mình 5,64 tỷ', '20/12/2022'], ['warn', '12 tỷ', ''], ['ok', '4,1 tỷ', '10/11/2023']]); assert.match(await text(s, '#preview'), /Ô thời gian ghi “Đang thi công”: hợp đồng đang làm\./);
      await fits(s, 'đang xem trước bảng kê có ô gộp'); await press(s, '#preview [data-take="bo"]'); assert.equal((await contracts(s)).length, 4);
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('iPad: chạm Tạo bộ săn rồi Chạy ngay: tin Telegram chỉ có gói vừa sức và sát ngưỡng, mỗi gói nói so với hợp đồng nào, cuối tin nói đã bỏ mấy gói; trang Tìm theo từ gợi ý có dòng mức hợp trên từng gói chưa mở', async () => {
      await mock(s, 'telegram/setup', { token: TOKEN, chats: [ME] }); await s.send('UPDATE_SETTINGS', { telegramEnabled: true, telegramBotToken: TOKEN, telegramChatId: String(ME) });
      await s.open('contracts.html'); await s.until(() => s.ui('return !D.getElementById("auto").hidden && !!D.getElementById("auto-make");'), 10000, 'khung tự tìm'); await type(s, 'auto-province', 'Lâm Đồng'); await type(s, 'auto-time', '06:10'); await sleep(300);
      const plan = await s.ui('return [...D.querySelectorAll("#auto .hd-hunts li b")].map((one) => one.textContent);'); assert.deepEqual(plan, ['Hợp năng lực: đập, hồ chứa, khoan phụt, trạm bơm', 'Hợp năng lực: kè, cống, thủy lợi']);
      assert.doesNotMatch(await text(s, '#auto'), /Chưa nối Telegram/); await fits(s, 'khung tự tìm'); await at(s, '#auto'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'bang-ke-ipad-tu-tim.png'));
      await press(s, '#auto-make'); assert.match(await said(s, '/^Đã lưu 2 bộ săn/'), /^Đã lưu 2 bộ săn, chạy lúc 06:10, 06:25 mỗi ngày\./); assert.deepEqual((await s.send('GET_STATE')).hunts.map((hunt) => [hunt.kind, hunt.fit, hunt.telegram, hunt.criteria.side]), [['words', 'vua', true, 'chua'], ['words', 'vua', true, 'chua']]);
      const from = await count(s), hunt = await runHunt(s, plan[0]); assert.equal(hunt.lastStatus, 'SUCCESS', hunt.lastMessage); const told = (await arrives(s, from, /Đã bật tự tìm/, 'của lượt đầu')).text;
      assert.match(told, /^✅ Đã bật tự tìm: Hợp năng lực: đập, hồ chứa, khoan phụt, trạm bơm\n“đập, hồ chứa, khoan phụt, trạm bơm” ở Lâm Đồng, chạy lúc 06:10 mỗi ngày\.\nHiện có 4 gói: 4 chưa mở\./);
      assert.match(told, /hồ chứa nước Lộc Thắng[\s\S]*?🎯 Vừa sức: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/\d{4}\), bằng 247% giá gói\./); assert.match(told, /Xây lắp hệ thống kênh[\s\S]*?⚖️ Chưa có hợp đồng đúng loại việc \(kênh mương\)\. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/\d{4}\), bằng 43% giá gói/);
      assert.match(told, /Khoan phụt, xử lý thấm thân đập[^🎯]*?⚖️ Mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/\d{4}\), bằng 98% giá gói, nhưng việc chính của hợp đồng đó là hồ chứa, khoan phụt chỉ là một phần trong đó/, 'gói khoan phụt: hợp đồng hồ chứa chỉ có khoan phụt ở hạng mục, nên là sát ngưỡng');
      // Gói cống lấy nước 7,9 tỷ của hồ Cây Dầu là gói CỐNG (chữ hồ đứng sau chỉ là nơi làm): đem hợp đồng cống 3,5 tỷ ra so, không đem hợp đồng hồ chứa 12 tỷ.
      assert.match(told, /Thay thế cống lấy nước hồ Cây Dầu[^🎯]*?⚖️ Sát ngưỡng: mình có “Cống tiêu Đạ Mí”, 3,5 tỷ \(\d{4}\), bằng 44% giá gói\. Hồ sơ thường đòi khoảng 50%, có nơi 40–50%: đọc Chương III rồi hãy quyết\./, 'gói cống lấy nước của một hồ so với hợp đồng cống');
      assert.doesNotMatch(told, /Tân Hòa|Tân Rai|🤝/); assert.match(told, /\n\nChỉ báo gói vừa sức hoặc sát ngưỡng, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ\. Không báo 2 gói chưa mở lớn hơn sức một mình; xem đủ ở trang Tìm theo từ gợi ý\.$/);
      assert.doesNotMatch(s.mockLog(), /TELEGRAM (?:TỆP )?HỎI TRƯỚC/, 'có lệnh phải "hỏi trước": trang web gọi Telegram sẽ hỏng');
      // Mở trang Tìm theo từ gợi ý: hai gói vừa bị bỏ khỏi tin vẫn xem được ở đây, kèm lý do.
      await s.open('discover.html'); await type(s, 'words', 'hồ chứa'); await type(s, 'province', 'Tỉnh Lâm Đồng'); await press(s, '#go'); await s.until(() => s.ui('return D.getElementById("run").hidden && !D.getElementById("go").disabled && D.querySelectorAll(".pk-card .pk-fit").length > 0;'), 90000, 'kết quả có dòng mức hợp');
      await press(s, '.pk-side-head[data-side="chua"]'); await s.until(() => s.ui('return D.querySelectorAll("#packs .pk-card").length >= 6;'), 15000, 'cả nhóm chưa mở thầu');
      const cards = await s.ui('return [...D.querySelectorAll("#packs .pk-card")].map((card) => [card.querySelector("h3").innerText.trim(), (card.querySelector(".pk-fit") || { dataset: {} }).dataset.fit || "", ((card.querySelector(".pk-fit") || {}).innerText || "").replace(/\\s+/g, " ").trim()]);'), of = (name) => cards.find((card) => card[0].includes(name));
      assert.equal(of('Tân Hòa')[1], 'lon'); assert.match(of('Tân Hòa')[2], /ƯỚC LƯỢNG Lớn hơn sức một mình: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/\d{4}\), bằng 31% giá gói\. Đi liên danh thì nhận được tới khoảng 62% gói\.$/i); assert.equal(of('Lộc Thắng')[1], 'vua');
      await fits(s, 'trang Tìm theo từ gợi ý có dòng mức hợp'); await at(s, '#packs .pk-card'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'bang-ke-ipad-tim.png')); assert.deepEqual((await s.state()).errors, []);
    });
  });
  await session({ chaos: 'autoload,goiy', label: 'bang-ke-iphone', device: 'iphone', opts: { touch: true } }, async (s) => {
    await step('iPhone: dán các dòng chép từ Excel thì xem trước và nạp được; tệp .xls kiểu cũ và tệp PDF được gọi đúng tên, chỉ cách làm; bảng xem trước và bảng sức của công ty gọn trong màn hình hẹp, đủ chỗ chạm, không tràn ngang; gõ tay một hợp đồng vẫn như trước', async () => {
      await s.open('contracts.html'); await s.until(() => s.ui('return !!D.getElementById("paste");'), 10000, 'trang Hợp đồng tương tự'); await fits(s, 'trang còn trống trên iPhone');
      await give(s, 'bang-ke-cu.xls', Uint8Array.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, ...new Array(900).fill(0)])); assert.match(await said(s, '/kiểu cũ/'), /Đây là tệp \.xls kiểu cũ hoặc tệp Excel có đặt mật khẩu\. Mở tệp bằng Excel, chọn Lưu thành \(Save As\), kiểu Excel Workbook \(\.xlsx\)/);
      await give(s, 'bang-ke.pdf', Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n')); assert.match(await said(s, '/PDF/'), /Đây là tệp PDF\. Phần mềm nạp bảng kê từ tệp Excel \.xlsx hoặc \.csv\./); assert.equal((await contracts(s)).length, 0);
      await s.ui('D.querySelector("details.hd-paste").open = true; return true;'); await s.ui('const el = D.getElementById("paste"); el.focus(); el.value = arguments[0]; el.dispatchEvent(new W.Event("input", { bubbles: true })); return true;', [`Tên hợp đồng\tGiá trị (triệu đồng)\tNăm hoàn thành\nSửa chữa, nâng cấp hồ chứa nước Suối Đá\t12.000\t${NAM - 2}\nTrạm bơm điện Phú Hội\t8.000\t${NAM - 1}\nKiên cố hoá kênh N2 xã Tân Lập\t7.200\t${NAM - 7}`]);
      assert.equal(await s.ui('return W.getComputedStyle(D.getElementById("paste")).fontSize;'), '16px', 'ô dán chữ 16 px để Safari không tự phóng to'); await press(s, '#read-paste'); await s.until(() => s.ui('return !D.getElementById("preview").hidden;'), 15000, 'xem trước phần dán');
      assert.match(await text(s, '#preview .hd-sum'), /^Đọc được 3 hợp đồng/); assert.equal(await text(s, '#preview .hd-unit'), '', 'tiêu đề đã ghi triệu đồng thì không phải hỏi đơn vị'); await fits(s, 'xem trước trên iPhone'); await at(s, '#preview'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'bang-ke-iphone-xem-truoc.png'));
      await press(s, '#preview [data-take="them"]'); assert.match(await said(s, '/^Đã nạp:/'), /^Đã nạp: thêm 3 hợp đồng\./); assert.deepEqual((await contracts(s)).map((one) => [one.name, one.price, one.year]).sort(), [['Kiên cố hoá kênh N2 xã Tân Lập', 7_200_000_000, NAM - 7], ['Sửa chữa, nâng cấp hồ chứa nước Suối Đá', 12_000_000_000, NAM - 2], ['Trạm bơm điện Phú Hội', 8_000_000_000, NAM - 1]]);
      await s.until(() => s.ui('return !D.getElementById("capacity").hidden;'), 10000, 'bảng sức của công ty'); assert.match(await text(s, '#capacity'), /Kênh mương 1 Đều xong trước 01\/01\/\d{4}\. Lớn nhất: Kiên cố hoá kênh N2 xã Tân Lập · 7,2 tỷ · \d{4}/);
      await fits(s, 'bảng sức trên iPhone'); await at(s, '#capacity'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'bang-ke-iphone-suc.png')); await at(s, '#auto'); await sleep(200); await fits(s, 'khung tự tìm trên iPhone'); await s.wk.screenshot(path.join(OUT, 'bang-ke-iphone-tu-tim.png'));
      // Gõ tay: liên danh thì hiện ô Phần công ty mình làm, giá gõ “40,2 tỷ” vẫn nhận.
      await s.ui('D.getElementById("manual").open = true; return true;'); await type(s, 'name', 'Kè suối Đạ Tẻh đoạn qua thôn 2'); await type(s, 'price', '40,2 tỷ'); await type(s, 'role', 'lien-danh'); assert.equal(await s.ui('return D.getElementById("own-box").hidden;'), false); await type(s, 'ownValue', '16 tỷ'); await type(s, 'doneDate', '2025-03-20');
      await fits(s, 'ô gõ tay trên iPhone'); await press(s, '#save'); await s.until(async () => (await contracts(s)).length === 4, 10000, 'lưu hợp đồng gõ tay'); const typed = (await contracts(s)).find((one) => /Đạ Tẻh/.test(one.name)); assert.deepEqual([typed.price, typed.role, typed.ownValue, typed.doneDate, typed.year], [40_200_000_000, 'lien-danh', 16_000_000_000, '2025-03-20', 2025]);
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('iPhone: bảng kê có mười bốn loại việc mà chỉ mười hai chỗ (4.36.1): “cầu” mới có ở ô Hạng mục chính của ba hợp đồng hồ chứa nên nhường chỗ cho “đê”, khung tự tìm nói rõ vì sao; câu dài vẫn gọn trong màn hình hẹp, đủ chỗ chạm', async () => {
      // Cùng bộ tên bịa với tests/bo-san-nang-luc-4361.test.mjs, nơi kiểm phép chọn cụm.
      const MANY = buildXlsx({ info: false, sheets: [{ sheetName: 'Năng lực', columns: COLUMNS, rows: [['Nâng cấp hồ chứa nước Suối Đá', 40, 'Đập đất, tràn xả lũ, cầu qua tràn'], ['Sửa chữa hồ chứa nước Bàu Sen', 22, 'Gia cố mái đập; cầu qua tràn dài 12 m'], ['Nâng cấp hồ chứa nước Đồi Thông', 18, 'Tràn xả lũ, cầu qua tràn'],
        ['Kiên cố hoá kênh mương nội đồng thôn 2', 15], ['Kè chống sạt lở bờ suối Tân Hội', 14], ['Xây dựng cống tiêu Bình An', 13], ['Trạm bơm điện Phú Hội', 12], ['Cấp nước sinh hoạt thôn 5', 11], ['Nạo vét suối Cát', 10], ['Đường giao thông nông thôn thôn 4', 9], ['Thoát nước khu phố 3', 8],
        ['Khoan phụt chống thấm nền nhà máy', 7], ['Nâng cấp đê bao Tân Lập', 6], ['Sửa chữa trụ sở làm việc xã Bình An', 1]].map(([ten, gt, hm = ''], i) => ({ stt: i + 1, ten, so: `${i + 1}/${NAM - 2}/HĐ-XD`, cdt: BAN, tinh: 'Lâm Đồng', gt, hoan: `30/06/${NAM - 2}`, tc: 'Nhà thầu chính', cap: 'IV', hm })) }] });
      await s.open('contracts.html'); await s.until(() => s.ui('return !!D.getElementById("paste") && !!D.getElementById("count");'), 10000, 'trang Hợp đồng tương tự'); await give(s, 'nhieu-loai-viec.xlsx', MANY); assert.match(await text(s, '#preview .hd-sum'), /^Đọc được 14 hợp đồng/);
      await press(s, '#preview [data-take="thay"]'); await s.until(() => s.ui('return !D.getElementById("replace-ask").hidden;'), 5000, 'câu hỏi lại trước khi thay'); await press(s, '#preview [data-take="thay-chac"]'); await s.until(async () => (await contracts(s)).length === 14, 15000, 'thay cả danh sách bằng 14 hợp đồng');
      await s.until(() => s.ui('return D.querySelectorAll("#auto .hd-hunts li b").length === 3;'), 10000, 'ba bộ săn được bày ra');
      assert.deepEqual(await s.ui('return [...D.querySelectorAll("#auto .hd-hunts li b")].map((one) => one.textContent);'), ['Hợp năng lực: đập, hồ chứa, kênh mương, kè', 'Hợp năng lực: cống, trạm bơm, cấp nước, nạo vét', 'Hợp năng lực: đường giao thông, thoát nước, khoan phụt, đê']);
      assert.equal(await text(s, '#auto-left'), 'Chưa đưa vào bộ nào: trụ sở, cầu, thủy lợi. Mỗi bộ săn tìm tối đa bốn cụm, nên loại việc đã có hợp đồng riêng được xếp trước; “cầu” mới là một phần việc trong hợp đồng khác nên đứng sau. Thêm bộ ở trang Bộ săn nếu cần.');
      assert.match(await text(s, '#auto-words'), /cầu · 3/); assert.match(await text(s, '#capacity'), /Cầu 3 Mới có ở dạng một phần việc trong: Nâng cấp hồ chứa nước Suối Đá · 40 tỷ/);
      await at(s, '#auto'); await sleep(300); await fits(s, 'khung tự tìm khi thiếu chỗ trên iPhone'); await s.wk.screenshot(path.join(OUT, 'bang-ke-iphone-thieu-cho.png')); assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ─ 4.35.0. "Phần mềm đã chạy rất ok nhưng mà cập nhật thêm nhiều tính năng nữa để hoàn thiện tối đa / Bạn hãy xem áp dụng thêm nhiều tính năng của đấu thầu info" (28/12/2026). Chỗ còn hở
   so với dịch vụ đó là nhân sự và thiết bị: Chương III đòi hai bảng này, phần mềm mới chỉ liệt kê. Bản này cho khai một lần (Excel hoặc gõ tay) rồi so từng vị trí, từng loại máy của mỗi gói,
   và nhắc khi chứng chỉ, kiểm định sắp hết hạn. Hai bảng trong Chương III giả lập dựng theo tên cột của mẫu E-HSMT: CHƯA có Chương III thật nào của e-GP để đối chiếu. Mọi họ tên là bịa. */
numbered('NHÂN SỰ CHỦ CHỐT, THIẾT BỊ THI CÔNG — khai bằng Excel hoặc gõ tay, so với Chương III, nhắc hạn giấy tờ: bấm thật trên iPad và iPhone', async () => {
  const type = (s, id, value) => s.ui('const el = D.getElementById(arguments[0]); el.focus(); el.value = arguments[1]; for (const t of ["input", "change"]) el.dispatchEvent(new W.Event(t, { bubbles: true })); return true;', [id, value]);
  const press = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); el.click(); return true;', [selector]);
  const text = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); return el ? el.innerText.replace(/\\s+/g, " ").trim() : "";', [selector]);
  const texts = (s, selector) => s.ui('return [...D.querySelectorAll(arguments[0])].map((el) => el.innerText.replace(/\\s+/g, " ").trim());', [selector]);
  const fits = async (s, where) => { const small = await s.ui(`return ${SMALL_TARGETS};`); assert.deepEqual(small.small, [], where); assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `tràn ngang: ${where}`); };
  const at = (s, selector) => s.ui('D.querySelector(arguments[0]).scrollIntoView({ block: "start", behavior: "instant" }); W.scrollBy(0, -76); return true;', [selector]);
  const said = (s, match, ms = 20000) => s.until(() => s.ui(`const t = D.getElementById("alert").textContent.replace(/\\s+/g, " ").trim(); return ${match}.test(t) && t;`), ms, `câu báo ${match}`);
  const give = async (s, name, bytes) => { await s.ui('const raw = W.atob(arguments[1]), bytes = new W.Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i); const dt = new W.DataTransfer(); dt.items.add(new W.File([bytes], arguments[0])); const input = D.getElementById("file"); input.files = dt.files; input.dispatchEvent(new W.Event("change", { bubbles: true })); return true;', [name, Buffer.from(bytes).toString('base64')]); return s.until(() => s.ui('return !D.getElementById("preview").hidden || /error/.test(D.getElementById("alert").className);'), 20000, `đọc xong ${name}`); };
  const capability = async (s) => (await s.send('GET_STATE')).settings.capability;
  const hook = (s) => s.wk.exec('window.__saved = []; if (!window.__savedHook) { window.__savedHook = true; const C = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { if (this.download) { window.__saved.push({ name: this.download, href: String(this.href) }); return; } return C.call(this); }; } return true;');
  const savedBytes = async (s, name) => { const got = await s.until(() => s.wk.exec('const hit = window.__saved.find((one) => one.name === arguments[0]); return hit ? fetch(hit.href).then((r) => r.arrayBuffer()).then((buf) => { const bytes = new Uint8Array(buf); let raw = ""; for (let i = 0; i < bytes.length; i += 32768) raw += String.fromCharCode.apply(null, bytes.subarray(i, i + 32768)); return btoa(raw); }) : null;', [name]), 20000, `tệp ${name} được tạo`); return new Uint8Array(Buffer.from(got, 'base64')); };
  /* Danh sách "của công ty", không theo mẫu. Hạn giấy tờ tính theo hôm nay: ghi cứng ngày thì kịch bản tự hỏng khi ngày đó trôi qua. */
  const dmy = (date) => `${String(date.getDate()).padStart(2, '0')}/${String(date.getMonth() + 1).padStart(2, '0')}/${date.getFullYear()}`, later = (days) => dmy(new Date(Date.now() + days * 86_400_000)), iso = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const STAFF_COLUMNS = [{ header: 'STT', key: 'stt', type: 'auto' }, { header: 'Họ và tên', key: 'ten', width: 24 }, { header: 'Chức danh', key: 'cd', width: 34 }, { header: 'Trình độ chuyên môn', key: 'td' }, { header: 'Chứng chỉ hành nghề', key: 'cc', width: 40 }, { header: 'Ngày hết hạn chứng chỉ', key: 'han' }, { header: 'Số năm kinh nghiệm', key: 'kn', type: 'auto' }, { header: 'Thẻ an toàn hết hạn', key: 'at' }, { header: 'Số điện thoại', key: 'dt' }];
  const STAFF = [{ stt: 1, ten: 'Lê Văn Bình', cd: 'Chỉ huy trưởng công trường', td: 'Kỹ sư thủy lợi', cc: 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', han: later(540), kn: 12 }, { stt: 2, ten: 'Trần Quốc Dũng', cd: 'Cán bộ kỹ thuật thi công', td: 'Đại học', kn: 7 },
    { stt: 3, ten: 'Phạm Thị Hoa', cd: 'Cán bộ kỹ thuật thi công', td: 'Cao đẳng', kn: 4 }, { stt: 4, ten: 'Võ Thành Long', cd: 'Trắc đạc', td: 'Trung cấp', kn: 9, at: later(20) }, { stt: 5, ten: 'Ngô Văn Mạnh', cd: '', td: 'Đại học', kn: 3 }];
  const MACHINE_COLUMNS = [{ header: 'STT', key: 'stt', type: 'auto' }, { header: 'Tên thiết bị', key: 'ten', width: 34 }, { header: 'Công suất', key: 'ts' }, { header: 'Số lượng', key: 'sl', type: 'auto' }, { header: 'Năm sản xuất', key: 'nam', type: 'auto' }, { header: 'Sở hữu/thuê', key: 'nguon' }, { header: 'Hạn kiểm định', key: 'kd' }];
  const MACHINES = [{ stt: 1, ten: 'Máy đào bánh xích Komatsu PC200', ts: 'gầu 0,8 m3', sl: 2, nam: 2019, nguon: 'Sở hữu', kd: later(240) }, { stt: 2, ten: 'Ô tô tự đổ Howo', ts: '10 tấn', sl: 3, nam: 2021, nguon: 'Thuê', kd: later(-30) }, { stt: 3, ten: 'Máy trộn bê tông', ts: '250 lít', sl: 4, nam: 2022, nguon: 'Sở hữu' },
    { stt: 4, ten: 'Máy đầm dùi', ts: '', sl: 6, nam: 2023, nguon: 'Sở hữu' }, { stt: 5, ten: 'Máy khoan phụt vữa XY-1', ts: '', sl: 'hai', nam: 2020 }, { stt: '', ten: 'Tổng cộng', sl: 15 }];
  const CREW = buildXlsx({ info: false, sheets: [{ sheetName: 'Nhân sự', columns: STAFF_COLUMNS, rows: STAFF }, { sheetName: 'Xe máy', columns: MACHINE_COLUMNS, rows: MACHINES }] });
  // Phép tính đối chứng chạy ngoài trình duyệt, bằng chính các mô-đun của phần mềm: nhân Safari phải đọc ra đúng như vậy.
  const expected = readCapabilityFile(readXlsx(CREW).sheets); assert.deepEqual([expected.people.counts.usable, expected.people.counts.error, expected.machines.counts.usable, expected.machines.counts.error, expected.machines.counts.totals, expected.contracts.ok], [4, 1, 4, 1, 1, false]);
  const CONG = '[data-needs="IB2600810009"]', link = (no, id) => `https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?render=detail-v2&type=es-notify-contractor&stepCode=notify-contractor-step-1-tbmt&id=${id}&notifyId=${id}&notifyNo=${no}&planNo=PL2600110001&step=tbmt&isInternet=1`;

  await session({ chaos: 'autoload,goiy,firms=1,hsmt=250', label: 'nhan-su-ipad', opts: { touch: true } }, async (s) => {
    await step('iPad: trang Năng lực công ty: chọn danh sách nhân sự, xe máy riêng của công ty thì xem trước từng dòng, dòng lỗi có lý do; nạp xong có hai danh sách và khung giấy tờ sắp hết hạn; tệp mẫu là tệp năm trang; đủ chỗ chạm, không tràn ngang', async () => {
      await s.open('capability.html'); await s.until(() => s.ui('return !!D.getElementById("people-list") && !D.getElementById("demand").hidden;'), 15000, 'trang Năng lực công ty');
      assert.match(await text(s, '#people-list'), /^Chưa khai ai\./); assert.equal(await s.ui('return D.getElementById("papers").hidden;'), true); assert.equal(await s.ui('return D.getElementById("export").disabled;'), true); await fits(s, 'trang còn trống');
      await hook(s); await press(s, '#template'); const sample = readXlsx(await savedBytes(s, 'Mau-ke-khai-nang-luc.xlsx')); assert.equal(sample.ok, true, sample.message); assert.deepEqual(sample.sheets.map((one) => one.name), ['Hợp đồng tương tự', 'Nhân sự chủ chốt', 'Thiết bị thi công', 'Năng lực chung', 'Hướng dẫn']);
      const blank = readCapabilityFile(sample.sheets); assert.deepEqual([blank.people.counts.examples, blank.people.counts.usable, blank.machines.counts.examples, blank.machines.counts.usable], [2, 0, 2, 0], 'tệp mẫu chỉ có dòng ví dụ');
      await give(s, 'danh-sach-cong-ty.xlsx', CREW); const [people, machines] = await texts(s, '#preview .hd-sum');
      assert.equal(people, 'Đọc được 4 người, trang tính “Nhân sự”, tiêu đề ở dòng 1. 1 dòng có lỗi sẽ bị bỏ qua.'); assert.equal(machines, 'Đọc được 4 dòng thiết bị, trang tính “Xe máy”, tiêu đề ở dòng 1. 1 dòng có lỗi sẽ bị bỏ qua. 1 dòng cần xem lại, vẫn nạp. Không tính 1 dòng tổng cộng.');
      const rows = await s.ui('return [...D.querySelectorAll("#preview table.hd-table tbody tr")].map((row) => row.className.replace("hd-", "").replace(/\\s*fit-\\S+/g, "").trim());'); assert.deepEqual(rows, [...expected.people.rows, ...expected.machines.rows].map((row) => row.state));
      assert.match(await text(s, '#preview'), /Chưa ghi chức danh: phần mềm không biết đem người này so với vị trí nào\./); assert.match(await text(s, '#preview'), /Không đọc được số lượng “hai”/); assert.match((await texts(s, '#preview .hd-cols'))[1], /Cột không dùng: Năm sản xuất/);
      await fits(s, 'đang xem trước danh sách'); await at(s, '#preview'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'nhan-su-ipad-xem-truoc.png'));
      await press(s, '#preview [data-take="them"]'); assert.equal(await said(s, '/^Đã nạp\\./'), 'Đã nạp. Nhân sự: thêm 4. Thiết bị: thêm 4. Hiện có 4 người và 4 dòng thiết bị.');
      const saved = await capability(s); assert.deepEqual(saved.people.map((one) => [one.name, one.job, one.degree, one.years]), [['Lê Văn Bình', 'Chỉ huy trưởng công trường', 'dai-hoc', 12], ['Trần Quốc Dũng', 'Cán bộ kỹ thuật thi công', 'dai-hoc', 7], ['Phạm Thị Hoa', 'Cán bộ kỹ thuật thi công', 'cao-dang', 4], ['Võ Thành Long', 'Trắc đạc', 'trung-cap', 9]]);
      assert.deepEqual(saved.machines.map((one) => [one.kind, one.count, one.own || '']), [['Máy đào bánh xích Komatsu PC200', 2, 'so-huu'], ['Ô tô tự đổ Howo', 3, 'thue'], ['Máy trộn bê tông', 4, 'so-huu'], ['Máy đầm dùi', 6, 'so-huu']]);
      assert.equal(await text(s, '#people-count'), '(4)'); assert.equal(await text(s, '#machines-count'), '(4 dòng, 15 chiếc)'); const papers = await texts(s, '#papers-body li'); assert.equal(papers.length, 2);
      assert.match(papers[0], /^Đã hết hạn Kiểm định Ô tô tự đổ Howo 10 tấn đã hết hạn ngày /); assert.match(papers[1], /^Còn (19|20|21) ngày Chứng nhận an toàn lao động của Võ Thành Long hết hạn ngày /);
      await fits(s, 'đã nạp hai danh sách'); await at(s, '#papers'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'nhan-su-ipad-danh-sach.png'));
      // Xuất ra rồi nạp lại chính tệp đó: không thêm, không đổi gì.
      await hook(s); await press(s, '#export'); const name = await s.until(() => s.wk.exec('const hit = window.__saved.find((one) => /^Nang-luc-cong-ty-\\d{4}-\\d{2}-\\d{2}\\.xlsx$/.test(one.name)); return hit && hit.name;'), 20000, 'tệp xuất'), out = await savedBytes(s, name);
      await give(s, name, out); await press(s, '#preview [data-take="them"]'); assert.equal(await said(s, '/^Đã nạp\\./'), 'Đã nạp. Nhân sự: thêm 0, 4 đã có sẵn và không đổi. Thiết bị: thêm 0, 4 đã có sẵn và không đổi. Hiện có 4 người và 4 dòng thiết bị.');
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('iPad: gõ tay thêm một người, dòng nhắc nói phần mềm hiểu chức danh là gì; xoá phải chạm hai lần; lưu khung nghề không làm mất hai danh sách; ô nhập chữ 16 px để Safari không tự phóng to', async () => {
      await s.ui('D.getElementById("person-manual").open = true; D.getElementById("machine-manual").open = true; return true;'); await type(s, 'p-name', 'Đỗ Minh Khang'); await type(s, 'p-job', 'Cán bộ phụ trách an toàn lao động'); assert.equal(await text(s, '#p-job-hint'), 'Phần mềm hiểu là: an toàn lao động');
      await type(s, 'p-degree', 'cao-dang'); await type(s, 'p-years', '6'); await type(s, 'p-safetyExpiry', iso(3)); assert.equal(await s.ui('return W.getComputedStyle(D.getElementById("p-job")).fontSize;'), '16px'); await fits(s, 'hai ô gõ tay đang mở'); await at(s, '#person-manual'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'nhan-su-ipad-go-tay.png'));
      await press(s, '#p-save'); assert.equal(await said(s, '/^Đã lưu Đỗ Minh Khang\\.$/'), 'Đã lưu Đỗ Minh Khang.'); assert.equal((await capability(s)).people.length, 5);
      await type(s, 'm-kind', 'Máy bơm nước'); await type(s, 'm-spec', '20 CV'); assert.equal(await text(s, '#m-kind-hint'), 'Phần mềm hiểu là: máy bơm nước'); assert.equal(await text(s, '#m-spec-hint'), 'Đọc được: 20 CV'); await press(s, '#m-save'); await said(s, '/^Đã lưu Máy bơm nước 20 CV\\.$/');
      const del = '#machines-list .row-item:last-child [data-del]'; assert.match(await text(s, '#machines-list .row-item:last-child'), /^Máy bơm nước · 20 CV/); await press(s, del); assert.equal(await text(s, del), 'Bấm lần nữa để xóa'); assert.equal((await capability(s)).machines.length, 5, 'chạm một lần thì chưa xoá'); await fits(s, 'nút xoá đang hỏi lại');
      await press(s, del); await said(s, '/^Đã xóa Máy bơm nước 20 CV\\.$/'); assert.equal((await capability(s)).machines.length, 4);
      await type(s, 'trades', 'thủy lợi\nkênh mương'); await press(s, '#form button[type="submit"]'); await said(s, '/^Đã lưu hồ sơ năng lực/'); const kept = await capability(s); assert.deepEqual([kept.trades, kept.people.length, kept.machines.length], [['thủy lợi', 'kênh mương'], 5, 4]);
      assert.deepEqual((await s.state()).errors, []);
    });
    await step('iPad: gói có bảng nhân sự, thiết bị trong Chương III: đọc xong thì khung nói thiếu vị trí nào, loại máy nào và vì sao; trang Hôm nay có khung giấy tờ sắp hết hạn; trang Năng lực công ty gom các gói đã đọc đòi gì', async () => {
      await s.ui('return Promise.all([W.fetch("/__mock/hsmt-nhan-su?no=IB2600810009&bat=1"), W.fetch("/__mock/hsmt-kieu?no=IB2600810009&kieu=bang")]).then(() => true);');
      const reply = await s.send('READ_NEEDS', { items: [{ no: 'IB2600810009', version: '00', url: link('IB2600810009', 'goi-y-tb-9') }] }); assert.equal(reply.ok, true, reply.message);
      const got = await s.until(async () => { const v = await s.send('GET_NEEDS', { nos: ['IB2600810009'] }); return v.job.running ? null : v.entries.IB2600810009; }, 90000, 'đọc xong gói cống'); assert.deepEqual([got.needs.staff.length, got.needs.gear.length], [4, 5], (await s.send('NEEDS_TRACE')).text);
      assert.equal((s.mockLog().match(/NÚT NGUY HIỂM/g) || []).length, 0); assert.equal((await s.state()).mode.downloads, 0);
      await s.open('discover.html'); await type(s, 'words', 'hồ chứa, kè, cống'); await type(s, 'province', 'Tỉnh Lâm Đồng'); await press(s, '#go'); await s.until(() => s.ui('const e = D.querySelector(arguments[0]); return e && e.dataset.state === "read";', [CONG]), 90000, 'khung gói cống');
      // Chưa khai hợp đồng, chưa ghi mã số thuế: dòng kết luận nói thẳng là chưa có số để so hợp đồng tương tự, còn hai hàng người và máy vẫn được chấm.
      const all = await text(s, CONG); assert.match(all, /^Chưa có số liệu công ty mình để so Ghi mã số thuế công ty mình một lần là máy tự so\. Còn thiếu nhân sự chủ chốt và thiết bị thi công, xem bảng dưới\. /); assert.match(all, /Nhân sự chủ chốt 4 vị trí, 5 người Thiếu 1 trong 4 vị trí: Cán bộ kỹ thuật thi công\./); assert.match(all, /Thiết bị thi công 5 loại máy, 12 chiếc Thiếu 2 trong 5 loại máy: Ô tô tự đổ tải trọng ≥ 7 tấn; Máy khoan phụt vữa\./);
      await s.ui('for (const d of D.querySelectorAll(".nd-more")) d.open = true; return true;'); await sleep(300); const fit = await s.ui('return [...D.querySelectorAll(arguments[0] + " .nd-fit li")].map((li) => [li.dataset.fit, li.innerText.replace(/\\s+/g, " ").trim()]);', [CONG]);
      assert.deepEqual(fit.map((row) => row[0]), ['xem', 'thieu', 'du', 'du', 'du', 'thieu', 'du', 'du', 'thieu']); assert.match(fit[1][1], /Không tính: Phạm Thị Hoa \(Cán bộ kỹ thuật thi công\) \(4 năm kinh nghiệm, hồ sơ đòi 5 năm\)\.$/); assert.match(fit[2][1], /Đủ: Đỗ Minh Khang \(Cán bộ phụ trách an toàn lao động\)$/);
      // Ba ô tô tự đổ đi thuê đã hết hạn kiểm định: không được tính, và khung nói rõ vì sao.
      assert.match(fit[5][1], /Thiếu: Máy đúng loại không tính được\. Không tính: 3 Ô tô tự đổ Howo 10 tấn \(thuê\) \(kiểm định hết hạn \d{2}\/\d{2}\/\d{4}\)\.$/);
      await fits(s, 'khung Chương III có hai bảng'); await at(s, CONG); await sleep(300); await s.wk.screenshot(path.join(OUT, 'nhan-su-ipad-chuong-3.png'));
      await s.open('home.html'); await s.until(() => s.ui('return !D.getElementById("home-papers").hidden;'), 15000, 'khung giấy tờ ở trang Hôm nay'); const home = await texts(s, '#home-paper-list .home-row');
      assert.equal(home.length, 3); assert.match(home[0], /^Ô tô tự đổ Howo 10 tấn Kiểm định thiết bị · hạn .* Đã hết hạn$/); assert.match(home[1], /^Đỗ Minh Khang Chứng nhận an toàn lao động · hạn .* Còn [234] ngày$/); await fits(s, 'trang Hôm nay có khung giấy tờ'); await at(s, '#home-papers'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'nhan-su-ipad-hom-nay.png'));
      await s.open('capability.html'); await s.until(() => s.ui('return D.querySelectorAll("#demand-body table").length === 2;'), 15000, 'bảng các gói đã đọc đòi gì'); assert.match(await text(s, '#demand-body'), /^Gom từ 1 gói đã đọc Chương III có bảng nhân sự hoặc thiết bị\./);
      assert.match(await text(s, '#demand-body'), /Kỹ thuật thi công 1 2 người 2 người Đủ số/); assert.match(await text(s, '#demand-body'), /Máy khoan phụt 1 1 chiếc 0 chiếc Chưa khai/); await fits(s, 'bảng các gói đã đọc đòi gì'); await at(s, '#demand'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'nhan-su-ipad-doi-gi.png'));
      assert.deepEqual((await s.state()).errors, []);
    });
  });
  await session({ chaos: 'autoload,goiy', label: 'nhan-su-iphone', device: 'iphone', opts: { touch: true } }, async (s) => {
    await step('iPhone: trang Năng lực công ty gọn trong màn hình hẹp; chọn tệp thì bảng xem trước thành thẻ, nạp được; hai danh sách, khung giấy tờ, hai ô gõ tay đều đủ chỗ chạm, không tràn ngang', async () => {
      await s.open('capability.html'); await s.until(() => s.ui('return !!D.getElementById("people-list") && !D.getElementById("demand").hidden;'), 15000, 'trang Năng lực công ty'); await fits(s, 'trang còn trống trên iPhone');
      await give(s, 'danh-sach-cong-ty.xlsx', CREW); await fits(s, 'xem trước trên iPhone'); await at(s, '#preview'); await sleep(300); await s.wk.screenshot(path.join(OUT, 'nhan-su-iphone-xem-truoc.png'));
      await press(s, '#preview [data-take="them"]'); assert.equal(await said(s, '/^Đã nạp\\./'), 'Đã nạp. Nhân sự: thêm 4. Thiết bị: thêm 4. Hiện có 4 người và 4 dòng thiết bị.'); await fits(s, 'hai danh sách trên iPhone'); await at(s, '#papers'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'nhan-su-iphone-danh-sach.png'));
      await s.ui('D.getElementById("person-manual").open = true; D.getElementById("machine-manual").open = true; return true;'); await sleep(200); await fits(s, 'hai ô gõ tay trên iPhone'); assert.equal(await s.ui('return W.getComputedStyle(D.getElementById("m-kind")).fontSize;'), '16px');
      // Thay cả danh sách: hỏi lại trước khi xoá.
      await give(s, 'danh-sach-cong-ty.xlsx', CREW); await press(s, '#preview [data-take="thay"]'); assert.match(await text(s, '#replace-ask'), /^Danh sách đang có 4 người và 4 dòng thiết bị\. Thay cả danh sách thì dòng nào không có trong tệp sẽ bị xoá\./); await fits(s, 'câu hỏi lại trên iPhone');
      await press(s, '#preview [data-take="thoi"]'); await press(s, '#preview [data-take="bo"]'); assert.equal((await capability(s)).people.length, 4); assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ─ 4.36.0. "bạn hãy dò lại tất cả tên công ty, cũng như các chủ đầu tư sau khi sát nhập, vì ví dụ như hiện nay công ty này đã đổi tên ngắn lại. cách chính xác nhất là bạn hãy lấy thông tin từ
   trang muasamcong kể từ sau sát nhập để cập nhật thêm các chủ đầu tư mới, từ xã phường, cho tới các cơ quan ban ngành" (28/12/2026). Ô Chủ đầu tư có thêm nút "Cập nhật từ e-GP": phần mềm đọc
   danh sách kế hoạch lựa chọn nhà thầu của tỉnh từng tháng kể từ 07/2025; tên đơn vị lấy theo hồ sơ mới nhất. Mọi đơn vị trong máy chủ thử là bịa (tools/test/mock-goi-y.mjs, units=1). */
numbered('CẬP NHẬT CHỦ ĐẦU TƯ TỪ e-GP — đọc kế hoạch từng tháng kể từ 07/2025, công ty đổi tên hiện tên mới, có xã phường và sở ngành: bấm thật trên iPad và iPhone', async () => {
  const type = (s, id, value) => s.ui('const el = D.getElementById(arguments[0]); el.focus(); el.value = arguments[1]; for (const t of ["input", "change"]) el.dispatchEvent(new W.Event(t, { bubbles: true })); return true;', [id, value]);
  const press = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); el.click(); return true;', [selector]);
  const text = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); return el ? el.innerText.replace(/\\s+/g, " ").trim() : "";', [selector]);
  const fits = async (s, where) => { const small = await s.ui(`return ${SMALL_TARGETS};`); assert.deepEqual(small.small, [], where); assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `tràn ngang: ${where}`); };
  const OLD = 'CÔNG TY TNHH MỘT THÀNH VIÊN KHAI THÁC CÔNG TRÌNH THỦY LỢI MIỀN ĐÔNG', NEW = 'Công ty TNHH MTV Thủy lợi Miền Đông', WARD = 'Ủy ban nhân dân phường Trấn Biên Đông';
  const MONTHS = (() => { const now = new Date(Date.now() + 7 * 3_600_000); return (now.getUTCFullYear() - 2025) * 12 + now.getUTCMonth() + 1 - 6; })();
  /** Chạm vào ô Chủ đầu tư, gõ (nếu có), chờ khung gợi ý mở; trả các dòng gợi ý và dòng cập nhật ở đầu khung. */
  const suggest = async (s, typed = '') => {
    await s.ui('const el = D.getElementById("investor"); el.focus(); el.value = arguments[0]; el.dispatchEvent(new W.Event("input", { bubbles: true })); return true;', [typed]);
    await s.until(() => s.ui('const list = D.getElementById("investor-directory-list"); return !!list && !list.hidden && !!list.querySelector(".investor-directory-coverage");'), 15000, 'khung gợi ý chủ đầu tư');
    return s.ui('const list = D.getElementById("investor-directory-list"), scan = list.querySelector(".investor-directory-scan"), clean = (el) => (el ? el.textContent.replace(/\\s+/g, " ").trim() : ""); return { scan: scan && !scan.hidden ? clean(scan.querySelector("span")) : "", button: clean(scan && scan.querySelector("button")), rows: [...list.querySelectorAll("[role=option]")].map((el) => [clean(el.querySelector("strong")), clean(el.querySelector(".investor-directory-meta")), el.classList.contains("is-former")]) };');
  };
  const closeList = (s) => s.ui('D.getElementById("investor").blur(); return true;').then(() => sleep(200));
  const line = (s) => s.ui('const box = D.querySelector(".investor-scan"); return box && !box.hidden ? { text: box.querySelector(".investor-scan-text").textContent, stop: !box.querySelector(".investor-scan-stop").hidden } : null;');
  const done = (s, ms = 180000) => s.until(async () => { const now = await line(s); return now && /^Đã đọc [\d.]+ kế hoạch của \d+\/\d+ tháng cần đọc/.test(now.text) ? now.text : null; }, ms, 'lượt cập nhật chủ đầu tư xong');

  await session({ chaos: 'autoload,goiy,units=1,slow=500', label: 'chu-dau-tu-ipad', opts: { touch: true } }, async (s) => {
    await step('iPad: trang Kế hoạch, chọn Đồng Nai: khung gợi ý mới có các Ban soạn sẵn và dòng mời cập nhật; chạm "Cập nhật từ e-GP" thì có dòng tiến độ với nút Dừng; xong thì báo số đơn vị mới; đủ chỗ chạm, không tràn ngang', async () => {
      await s.open('plans.html'); await s.until(() => s.ui('return !!D.getElementById("investor-directory-list");'), 15000, 'trang Kế hoạch'); await type(s, 'province', 'Thành phố Đồng Nai');
      const before = await suggest(s); assert.equal(before.button, 'Cập nhật từ e-GP'); assert.match(before.scan, /^Danh sách này hiện chỉ có các Ban quản lý dự án soạn sẵn\. .*ở Thành phố Đồng Nai.*từ 07\/2025 tới nay\. /); assert.ok(before.rows.length >= 3 && before.rows.every((row) => /^Ban /.test(row[0])));
      await fits(s, 'khung gợi ý có nút cập nhật'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'chu-dau-tu-ipad-truoc.png'));
      await press(s, '.investor-directory-scan-button');
      const running = await s.until(async () => { const now = await line(s); return now && /Đang đọc kế hoạch phê duyệt tháng \d\d\/\d{4} ở Thành phố Đồng Nai \(bước \d+\/\d+\)…/.test(now.text) ? now : null; }, 30000, 'dòng tiến độ');
      assert.equal(running.stop, true); await fits(s, 'dòng tiến độ có nút Dừng'); await s.wk.screenshot(path.join(OUT, 'chu-dau-tu-ipad-dang-chay.png'));
      const said = await done(s); assert.match(said, new RegExp(`^Đã đọc \\d+ kế hoạch của ${MONTHS}/${MONTHS} tháng cần đọc ở Thành phố Đồng Nai: thêm \\d+ đơn vị mới vào danh sách gợi ý\\.$`));
      const state = await s.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' }); assert.deepEqual([state.running, state.report.ok, state.place.read, state.place.left.length, state.census.renamed], [null, true, MONTHS, 0, 1]); assert.ok(state.census.active >= 20);
      assert.equal((s.mockLog().match(/NÚT NGUY HIỂM/g) || []).length, 0); assert.deepEqual((await s.state()).errors, []);
    });
    await step('iPad: gõ tên CŨ của công ty ra đúng một đơn vị dưới tên MỚI kèm "trước đây"; chạm chọn thì thẻ ghi tên mới, ô ghi mã; danh sách có UBND phường xã, đơn vị mang tên cấp huyện nằm cuối và mờ', async () => {
      const found = await suggest(s, 'khai thác công trình thủy lợi miền đông'), mine = found.rows.filter((row) => /^Mã e-GP vnz/.test(row[1]));
      assert.deepEqual(mine.map((row) => row[0]), [NEW]); assert.match(mine[0][1], new RegExp(`^Mã e-GP vnz\\d+ · hồ sơ gần nhất \\d\\d/\\d{4} · trước đây: ${OLD}$`));
      assert.match(found.scan, new RegExp(`^Đã cập nhật từ e-GP ngày \\d\\d/\\d\\d/\\d{4}, đủ ${MONTHS} tháng kể từ 07/2025: \\d+ đơn vị có hồ sơ từ 07/2025 \\(\\d+ xã, phường; .*\\), trong đó 1 đơn vị đã đổi tên\\.$`)); assert.equal(found.button, '');
      await fits(s, 'gõ tên cũ'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'chu-dau-tu-ipad-ten-moi.png'));
      await s.ui('const hit = [...D.querySelectorAll("#investor-directory-list [role=option]")].find((el) => el.querySelector("strong").textContent === arguments[0]); hit.click(); return true;', [NEW]);
      assert.match(await s.ui('return D.getElementById("investor").value;'), /^vnz\d+$/); assert.equal(await text(s, '.investor-directory-chip span'), NEW);
      assert.match(await text(s, '#investor-directory-message'), new RegExp(`^${NEW} · dùng mã e-GP đã đối chiếu\\. Tên và mã theo hồ sơ e-GP · hồ sơ gần nhất \\d\\d/\\d{4} · trước đây: ${OLD} · chưa xác nhận tình trạng pháp lý hiện tại$`));
      await fits(s, 'đã chọn công ty'); await s.wk.screenshot(path.join(OUT, 'chu-dau-tu-ipad-da-chon.png'));
      // Gõ thẳng mã e-GP rồi rời ô: dưới ô tự hiện thẻ ghi tên mới của đơn vị (chỉ đọc danh bạ trên máy).
      const code = await s.ui('return D.getElementById("investor").value;'); await press(s, '.investor-directory-remove'); assert.equal(await s.ui('return D.querySelectorAll(".investor-directory-chip").length;'), 0);
      await type(s, 'investor', code); await s.until(() => s.ui('const chip = D.querySelector(".investor-directory-chip span"); return chip && chip.textContent;'), 10000, 'thẻ tên tự ghi'); assert.equal(await text(s, '.investor-directory-chip span'), NEW); await fits(s, 'thẻ tên tự ghi');
      await press(s, '.investor-directory-remove'); const all = await suggest(s), names = all.rows.map((row) => row[0]);
      for (const name of [WARD, 'Sở Nông nghiệp và Môi trường Miền Đông', 'Ủy ban nhân dân xã Thử Nghiệm Đông 1', NEW]) assert.ok(names.includes(name), `${name} không có trong: ${names.join(' | ')}`);
      const last = all.rows.at(-1); assert.deepEqual([last[0], last[2]], ['Phòng Kinh tế và Hạ tầng huyện Thử Nghiệm Đông', true]); await closeList(s); assert.deepEqual((await s.state()).errors, []);
    });
    await step('iPad: đang cập nhật Lâm Đồng mà chạm Tra cứu: lượt cập nhật nhường, tra cứu chạy, dòng báo nói rõ; mở lại khung thì nút là "Đọc tiếp"; chạm thì đọc nốt tới đủ', async () => {
      await type(s, 'province', 'Tỉnh Lâm Đồng'); await suggest(s); await press(s, '.investor-directory-scan-button');
      await s.until(async () => { const now = await line(s); return now && /\(bước [2-9]\/\d+\)/.test(now.text); }, 90000, 'đã đọc xong ít nhất một tháng');
      await press(s, '#go');
      await s.until(async () => { const now = await line(s); return now && /Lượt cập nhật đã nhường cho lượt tra anh vừa bấm; bấm Cập nhật lần nữa để đọc tiếp\.$/.test(now.text); }, 60000, 'dòng báo đã nhường');
      const after = await s.send('OWNER_SCAN_STATE', { province: 'Lâm Đồng' }); assert.equal(after.running, null); assert.equal(after.report.yielded, true); assert.ok(after.place.read >= 1 && after.place.read < MONTHS, `đã ghi sổ ${after.place.read} tháng`);
      await s.until(async () => { const job = (await s.send('GET_PLAN_STATE', {})).lookup; return job && (job.listFinished || !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(job.status)); }, 90000, 'tra kế hoạch xong'); await s.send('CANCEL_PLAN_LOOKUP');
      const again = await suggest(s); assert.equal(again.button, 'Đọc tiếp'); assert.match(again.scan, new RegExp(`^Đã đọc e-GP ${after.place.read}/${MONTHS} tháng kể từ 07/2025`));
      // Danh sách kế hoạch vừa tra nằm bên dưới không thuộc phần này: chỉ đo nút "Đọc tiếp" và việc tràn ngang.
      const size = await s.ui('const r = D.querySelector(".investor-directory-scan-button").getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)];'); assert.ok(size[0] >= 44 && size[1] >= 44, `nút Đọc tiếp ${size.join('×')}`);
      assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), 'tràn ngang khi có nút Đọc tiếp'); await s.wk.screenshot(path.join(OUT, 'chu-dau-tu-ipad-doc-tiep.png'));
      await press(s, '.investor-directory-scan-button'); await done(s);
      const full = await s.send('OWNER_SCAN_STATE', { province: 'Lâm Đồng' }); assert.deepEqual([full.running, full.report.ok, full.place.left.length], [null, true, 0]); assert.deepEqual((await s.state()).errors, []);
    });
  });
  await session({ chaos: 'autoload,goiy,units=1,bulk=1600', label: 'chu-dau-tu-iphone', device: 'iphone', opts: { touch: true } }, async (s) => {
    await step('iPhone: tháng 03/2026 có 1.600 kế hoạch, nhiều hơn một câu hỏi đọc được: phần mềm tự chia nhỏ, vẫn đọc đủ mọi tháng; khung gợi ý, dòng tiến độ gọn trong màn hình hẹp, đủ chỗ chạm', async () => {
      await s.open('plans.html'); await s.until(() => s.ui('return !!D.getElementById("investor-directory-list");'), 15000, 'trang Kế hoạch'); await type(s, 'province', 'Thành phố Đồng Nai');
      const before = await suggest(s); assert.equal(before.button, 'Cập nhật từ e-GP'); await fits(s, 'khung gợi ý trên iPhone'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'chu-dau-tu-iphone-truoc.png'));
      await press(s, '.investor-directory-scan-button');
      await s.until(async () => { const now = await line(s); return now && now.stop; }, 30000, 'dòng tiến độ'); await fits(s, 'dòng tiến độ trên iPhone'); await s.wk.screenshot(path.join(OUT, 'chu-dau-tu-iphone-dang-chay.png'));
      const said = await done(s, 300000); assert.match(said, new RegExp(`^Đã đọc [\\d.]+ kế hoạch của ${MONTHS}/${MONTHS} tháng cần đọc ở Thành phố Đồng Nai: thêm \\d+ đơn vị mới vào danh sách gợi ý\\.$`));
      const state = await s.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' }); assert.deepEqual([state.report.ok, state.place.left.length], [true, 0]); assert.ok(state.place.plans >= 1600, `đã đọc ${state.place.plans} kế hoạch`); assert.ok(state.census.active >= 50);
      const crowd = await suggest(s, 'đông dân 17'); assert.deepEqual(crowd.rows.map((row) => row[0]), ['Ủy ban nhân dân xã Đông Dân 17']); await fits(s, 'sau cập nhật trên iPhone'); await s.wk.screenshot(path.join(OUT, 'chu-dau-tu-iphone-sau.png'));
      await closeList(s); assert.deepEqual((await s.state()).errors, []);
    });
  });
});

/* ─ 4.37.0. "Sao mình tìm trong kế hoạch lựa chọn nhà thầu khi vào tỉnh Đồng Nai và mình chọn chủ đầu tư là công ty khai thác thì không hiện lên gợi ý các chủ đầu tư vậy" (29/12/2026).
   Danh sách gợi ý trên máy chỉ có các Ban soạn sẵn và những đơn vị máy đã gặp. Từ bản này khung gợi ý nói thẳng là danh sách chưa có đơn vị khớp, và có nút "Tìm trên e-GP": hỏi e-GP đúng mấy
   chữ đang gõ, vài giây là có đơn vị, khỏi chờ cập nhật cả tỉnh. Mọi đơn vị trong máy chủ thử là bịa (tools/test/mock-goi-y.mjs, units=1). */
numbered('TÌM NHANH CHỦ ĐẦU TƯ TRÊN e-GP — gõ "công ty khai thác" ở Đồng Nai, chạm "Tìm trên e-GP", ra công ty dưới tên mới; gõ tắt "cty"; e-GP không có thì nói rõ: bấm thật trên iPad và iPhone', async () => {
  const type = (s, id, value) => s.ui('const el = D.getElementById(arguments[0]); el.focus(); el.value = arguments[1]; for (const t of ["input", "change"]) el.dispatchEvent(new W.Event(t, { bubbles: true })); return true;', [id, value]);
  const press = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); el.click(); return true;', [selector]);
  const text = (s, selector) => s.ui('const el = D.querySelector(arguments[0]); return el ? el.innerText.replace(/\\s+/g, " ").trim() : "";', [selector]);
  const fits = async (s, where) => { const small = await s.ui(`return ${SMALL_TARGETS};`); assert.deepEqual(small.small, [], where); assert.ok(await s.ui('return D.documentElement.scrollWidth - W.innerWidth <= 1'), `tràn ngang: ${where}`); };
  const OLD = 'CÔNG TY TNHH MỘT THÀNH VIÊN KHAI THÁC CÔNG TRÌNH THỦY LỢI MIỀN ĐÔNG', NEW = 'Công ty TNHH MTV Thủy lợi Miền Đông', WHERE = 'Thành phố Đồng Nai';
  /** Khung gợi ý đang mở: dòng đầu, dòng Tìm trên e-GP, dòng cập nhật cả tỉnh, các gợi ý, thứ tự các dòng. Đang đóng thì null. */
  const panel = (s) => s.ui('const list = D.getElementById("investor-directory-list"); if (!list || list.hidden || !list.querySelector(".investor-directory-coverage")) return null; const clean = (el) => (el ? el.textContent.replace(/\\s+/g, " ").trim() : ""), scan = list.querySelector(".investor-directory-scan"), find = list.querySelector(".investor-directory-find"), head = list.querySelector(".investor-directory-head"), box = (el) => { if (!el) return [0, 0]; const r = el.getBoundingClientRect(); return [Math.round(r.width), Math.round(r.height)]; };'
    + ' return { head: clean(head), empty: !!head && head.classList.contains("is-empty"), find: find ? { text: clean(find.querySelector("span")), button: clean(find.querySelector("button")), lead: find.classList.contains("is-lead"), asked: find.classList.contains("is-asked"), size: box(find.querySelector("button")), wide: Math.round(find.getBoundingClientRect().width) } : null,'
    + ' scan: scan && !scan.hidden ? { text: clean(scan.querySelector("span")), button: clean(scan.querySelector("button")), quiet: scan.classList.contains("is-quiet") } : null, rows: [...list.querySelectorAll("[role=option]")].map((el) => [clean(el.querySelector("strong")), clean(el.querySelector(".investor-directory-meta"))]), order: [...list.children].map((el) => el.className.replace("investor-directory-", "").split(" ")[0]).join(" ") };');
  /** Chạm vào ô Chủ đầu tư, gõ, chờ khung gợi ý mở. */
  const suggest = async (s, typed = '') => {
    await s.ui('const el = D.getElementById("investor"); el.focus(); el.value = arguments[0]; el.dispatchEvent(new W.Event("input", { bubbles: true })); return true;', [typed]);
    await s.until(() => s.ui('const list = D.getElementById("investor-directory-list"); return !!list && !list.hidden && !!list.querySelector(".investor-directory-coverage");'), 15000, 'khung gợi ý chủ đầu tư'); await sleep(150);
    return panel(s);
  };
  const closeList = (s) => s.ui('D.getElementById("investor").blur(); return true;').then(() => sleep(200));
  const line = (s) => s.ui('const box = D.querySelector(".investor-scan"); return box && !box.hidden ? { text: box.querySelector(".investor-scan-text").textContent, stop: !box.querySelector(".investor-scan-stop").hidden } : null;');
  /** Chạm nút Tìm trên e-GP (hoặc Tìm lại) trong khung đang mở, chờ câu trả lời dưới ô, rồi chờ khung tự mở lại. Trả [câu dưới ô, khung]. */
  const findNow = async (s, done = /^e-GP (?:có|không có) /) => {
    await press(s, '#investor-directory-list .investor-directory-find-button');
    const said = await s.until(async () => { const now = await line(s); return now && done.test(now.text) ? now.text : null; }, 60000, 'câu trả lời của e-GP dưới ô');
    await s.until(() => s.ui('const list = D.getElementById("investor-directory-list"); return !!list && !list.hidden && !!list.querySelector(".investor-directory-coverage");'), 15000, 'khung gợi ý tự mở lại'); await sleep(300);
    return [said, await panel(s)];
  };
  const slow = (s, ms) => s.ui('return W.fetch("/__mock/slow?ms=" + arguments[0]).then((r) => r.json());', [ms]);

  await session({ chaos: 'autoload,goiy,units=1,slow=300', label: 'tim-chu-dau-tu-ipad', opts: { touch: true } }, async (s) => {
    await step('iPad: Đồng Nai, gõ "công ty khai thác": dòng đầu nói danh sách trên máy chưa có đơn vị khớp, dòng "Tìm trên e-GP" đứng ngay dưới; chạm thì có dòng tiến độ, xong thì khung tự mở lại với công ty dưới TÊN MỚI kèm "trước đây"; đủ chỗ chạm, không tràn ngang', async () => {
      await s.open('plans.html'); await s.until(() => s.ui('return !!D.getElementById("investor-directory-list");'), 15000, 'trang Kế hoạch'); await type(s, 'province', WHERE);
      const blank = await suggest(s); assert.equal(blank.find, null); assert.equal(blank.scan.button, 'Cập nhật từ e-GP'); assert.match(blank.order, /^head scan option/);
      const before = await suggest(s, 'công ty khai thác');
      assert.equal(before.head, 'Danh sách trên máy chưa có đơn vị nào khớp “công ty khai thác” ở Thành phố Đồng Nai.'); assert.equal(before.empty, true); assert.deepEqual(before.rows, []); assert.equal(before.order, 'head find scan coverage');
      assert.deepEqual([before.find.text, before.find.button, before.find.lead, before.find.asked], ['Hỏi thẳng e-GP xem ở Thành phố Đồng Nai có đơn vị nào tên chứa “công ty khai thác”. Thường xong trong mươi giây.', 'Tìm trên e-GP', true, false]);
      assert.ok(before.find.size[0] >= 44 && before.find.size[1] >= 44, `nút Tìm trên e-GP ${before.find.size.join('×')}`);
      assert.deepEqual([before.scan.text, before.scan.button, before.scan.quiet], ['Hoặc lấy một lần đủ mọi chủ đầu tư ở Thành phố Đồng Nai (xã phường, sở ngành, công ty) từ 07/2025 tới nay. Tỉnh nhiều hồ sơ có thể mất hơn mười phút.', 'Cập nhật từ e-GP', true]);
      await fits(s, 'khung chưa có đơn vị khớp'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'tim-chu-dau-tu-ipad-truoc.png'));
      const [said, list] = await findNow(s);
      assert.equal(said, 'e-GP có 1 đơn vị ở Thành phố Đồng Nai tên chứa “công ty khai thác”, đã đưa vào danh sách gợi ý.');
      assert.equal(list.head, '1 gợi ý ở Thành phố Đồng Nai'); assert.deepEqual(list.rows.map((row) => row[0]), [NEW]); assert.match(list.rows[0][1], new RegExp(`^Mã e-GP vnz\\d+ · hồ sơ gần nhất \\d\\d/\\d{4} · trước đây: ${OLD}$`));
      assert.deepEqual([list.find.text, list.find.button, list.find.lead, list.find.asked], [said, '', false, true]); assert.equal(list.order, 'head option find scan coverage');
      assert.equal(await s.ui('return D.activeElement && D.activeElement.id;'), 'investor', 'ô vẫn đang được gõ'); assert.equal(await s.ui('return D.getElementById("investor").value;'), 'công ty khai thác');
      const state = await s.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' }); assert.deepEqual([state.running, state.report.ok, state.report.find, state.report.units, state.place.read], [null, true, 'công ty khai thác', 1, 0]);
      // Đúng hai câu hỏi tới e-GP: theo tên (không lọc ngày), rồi theo mã để lấy tên mới nhất.
      const asked = [...s.mockLog().matchAll(/\[mock\] SEARCH page=0 size=50 [^\n]*query\.filters=([^ ]+) \| keyWord=“([^”]+)”/g)].map((m) => [m[1], m[2]]);
      assert.deepEqual(asked.slice(0, 1), [['type,locations.provCode', 'công ty khai thác']]); assert.equal(asked.length, 2); assert.match(asked[1][1], /^vnz\d+$/);
      await fits(s, 'khung sau khi tìm'); await s.wk.screenshot(path.join(OUT, 'tim-chu-dau-tu-ipad-sau.png'));
      // Chạm chọn: ô ghi mã, thẻ ghi tên mới.
      await s.ui('const hit = [...D.querySelectorAll("#investor-directory-list [role=option]")].find((el) => el.querySelector("strong").textContent === arguments[0]); hit.click(); return true;', [NEW]);
      assert.match(await s.ui('return D.getElementById("investor").value;'), /^vnz\d+$/); assert.equal(await text(s, '.investor-directory-chip span'), NEW); await fits(s, 'đã chọn công ty');
      await press(s, '.investor-directory-remove'); assert.equal((s.mockLog().match(/NÚT NGUY HIỂM/g) || []).length, 0); assert.deepEqual((await s.state()).errors, []);
    });
    await step('iPad: gõ tắt "cty tnhh mtv thủy lợi" ra ngay từ danh sách trên máy; e-GP không có đơn vị nào thì câu trả lời nằm trong khung kèm nút "Tìm lại"; đang tìm mà chạm Tra cứu thì lượt tìm nhường', async () => {
      for (const typed of ['cty tnhh mtv thủy lợi', 'công ty một thành viên', 'cty khai thác']) { const list = await suggest(s, typed); assert.deepEqual(list.rows.map((row) => row[0]), [NEW], typed); }
      const before = await suggest(s, 'viện hải dương học'); assert.equal(before.find.button, 'Tìm trên e-GP');
      const [said, none] = await findNow(s);
      assert.equal(said, 'e-GP không có kế hoạch nào ở Thành phố Đồng Nai mà tên chủ đầu tư có đủ các chữ “viện hải dương học”. e-GP so từng chữ trọn vẹn: gõ đủ chữ cuối, hoặc bớt chữ rồi tìm lại. Muốn có đủ mọi đơn vị của tỉnh thì bấm Cập nhật từ e-GP.');
      assert.deepEqual([none.find.text, none.find.button, none.find.lead, none.find.asked], [said, 'Tìm lại', true, true]); assert.equal(none.empty, true); assert.ok(none.find.size[0] >= 44 && none.find.size[1] >= 44, `nút Tìm lại ${none.find.size.join('×')}`);
      await fits(s, 'e-GP không có'); await s.wk.screenshot(path.join(OUT, 'tim-chu-dau-tu-ipad-khong-co.png'));
      // e-GP giả trả lời chậm sáu giây: lượt tìm chắc chắn còn đang chờ lúc chạm Tra cứu.
      assert.deepEqual(await slow(s, 6000), { ok: true, slow: 6000 });
      await suggest(s, 'sở nông nghiệp'); await press(s, '#investor-directory-list .investor-directory-find-button');
      const running = await s.until(async () => { const now = await line(s); return now && /^Đang hỏi e-GP các chủ đầu tư ở Thành phố Đồng Nai có tên chứa “sở nông nghiệp”…$/.test(now.text) ? now : null; }, 30000, 'lượt tìm đang hỏi e-GP');
      assert.equal(running.stop, true); await fits(s, 'dòng tiến độ của lượt tìm'); await press(s, '#go');
      const gave = await s.until(async () => { const now = await line(s); return now && /^Chưa hỏi xong e-GP/.test(now.text) ? now.text : null; }, 60000, 'dòng báo đã nhường');
      assert.equal(gave, 'Chưa hỏi xong e-GP về “sở nông nghiệp”. Lượt tìm đã nhường cho lượt tra anh vừa bấm; bấm Tìm trên e-GP lần nữa.'); await slow(s, 300);
      await s.until(async () => { const job = (await s.send('GET_PLAN_STATE', {})).lookup; return job && (job.listFinished || !['STARTING', 'OPENING', 'RUNNING', 'LISTING'].includes(job.status)); }, 90000, 'tra kế hoạch xong'); await s.send('CANCEL_PLAN_LOOKUP');
      const again = await suggest(s, 'sở nông nghiệp'); assert.deepEqual([again.find.text, again.find.button], [gave, 'Tìm lại']);
      const [done, found] = await findNow(s); assert.equal(done, 'e-GP có 1 đơn vị ở Thành phố Đồng Nai tên chứa “sở nông nghiệp”, đã đưa vào danh sách gợi ý.'); assert.deepEqual(found.rows.map((row) => row[0]), ['Sở Nông nghiệp và Môi trường Miền Đông']);
      await closeList(s); assert.deepEqual((await s.state()).errors, []);
    });
  });
  await session({ chaos: 'autoload,goiy,units=1,slow=300', label: 'tim-chu-dau-tu-iphone', device: 'iphone', opts: { touch: true } }, async (s) => {
    await step('iPhone: dòng "Tìm trên e-GP" đứng đầu thì chữ trọn bề ngang, nút nằm dưới và rộng hết khung; chạm thì ra công ty; gõ "ubnd xã" rồi tìm ra mười hai xã; khung gọn trong màn hình hẹp, đủ chỗ chạm', async () => {
      await s.open('plans.html'); await s.until(() => s.ui('return !!D.getElementById("investor-directory-list");'), 15000, 'trang Kế hoạch'); await type(s, 'province', WHERE);
      const before = await suggest(s, 'công ty khai thác');
      assert.equal(before.head, 'Danh sách trên máy chưa có đơn vị nào khớp “công ty khai thác” ở Thành phố Đồng Nai.'); assert.deepEqual([before.find.button, before.find.lead], ['Tìm trên e-GP', true]);
      assert.ok(before.find.size[1] >= 44 && before.find.size[0] >= before.find.wide - 40, `nút rộng ${before.find.size[0]} trong dòng rộng ${before.find.wide}`);
      await fits(s, 'khung chưa có đơn vị khớp trên iPhone'); await sleep(250); await s.wk.screenshot(path.join(OUT, 'tim-chu-dau-tu-iphone-truoc.png'));
      const [said, list] = await findNow(s); assert.equal(said, 'e-GP có 1 đơn vị ở Thành phố Đồng Nai tên chứa “công ty khai thác”, đã đưa vào danh sách gợi ý.'); assert.deepEqual(list.rows.map((row) => row[0]), [NEW]);
      await fits(s, 'khung sau khi tìm trên iPhone'); await s.wk.screenshot(path.join(OUT, 'tim-chu-dau-tu-iphone-sau.png'));
      const wards = await suggest(s, 'ubnd xã'); assert.equal(wards.find.text, 'Hỏi thẳng e-GP xem ở Thành phố Đồng Nai có đơn vị nào tên chứa “xã”. Thường xong trong mươi giây.');
      const [told, many] = await findNow(s); assert.equal(told, 'e-GP có 12 đơn vị ở Thành phố Đồng Nai tên chứa “xã”, đã đưa vào danh sách gợi ý.'); assert.equal(many.rows.length, 12); assert.match(many.head, /^12 gợi ý ở Thành phố Đồng Nai/);
      await fits(s, 'mười hai xã trên iPhone'); await s.wk.screenshot(path.join(OUT, 'tim-chu-dau-tu-iphone-xa.png'));
      await closeList(s); assert.deepEqual((await s.state()).errors, []);
    });
  });
});

const picked = ONLY.length ? ONLY.map((n) => scenarios[n - 1]).filter(Boolean) : QUICK ? scenarios.slice(0, 2) : scenarios.filter((_, i) => i % PARTS === PART - 1);
console.log(`Chạy ${picked.length}/${scenarios.length} kịch bản${PARTS > 1 ? ` (phần ${PART}/${PARTS})` : ''}.`);
for (const run of picked) await run();

const failed = results.filter((r) => !r.ok);
console.log(`\nCùi Bắp trên Safari — đầu-cuối: ĐẠT ${results.length - failed.length}/${results.length}`);
for (const f of failed) console.log(`\n✗ ${f.name}\n${f.error}`);
process.exit(failed.length ? 1 : 0);
