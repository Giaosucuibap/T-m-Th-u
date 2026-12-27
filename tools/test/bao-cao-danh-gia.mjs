/* ============================================================================
 *  KỊCH BẢN: TẢI BÁO CÁO ĐÁNH GIÁ VỀ MÁY TÍNH (4.32.0) — Chromium + tiện ích thật, e-GP và Agent GIẢ LẬP
 *
 *  Yêu cầu của người dùng ngày 27/12/2026: "mục đích của mình là tải được các biên bản kết quả để mình gửi xem và rút kinh nghiệm về lập hồ sơ dự thầu… bạn hãy viết cho mình
 *  để mình tải trên máy tính cũng được và gửi trên đám mây cho mình".
 *
 *  Trang kết quả và Agent (cổng 1234) ở đây là DỰNG LẠI (tools/test/mock-ket-qua.mjs): Agent thật của e-GP trả lời thế nào chưa có bằng chứng, nên bài này chứng minh phần mềm
 *  và Chrome làm đúng phần của mình, không chứng minh được với Agent thật. Mọi tên, mã, con số là bịa.
 *
 *    PHẦN A  bấm chuột trên giao diện thật: nút trên thẻ gói đã có kết quả, Agent tắt, Agent bật, mở thư mục, tệp bị xoá thì tải lại, gói chỉ có quyết định, trang chưa đăng tệp,
 *            e-GP im lặng ba gói liền thì dừng cả loạt, tệp hỏng một phần, người dùng tự mở trang kết quả rồi bấm nút, tải cả loạt và dừng giữa chừng, mở lại trang,
 *            hộp "Xem trên iPad", cửa sổ hẹp.
 *    PHẦN B  Chrome chạy thẳng, KHÔNG qua Playwright (Playwright tự đổi chỗ lưu và tên của mọi tệp tải về): tệp nằm đúng Tải xuống/GiaoSuCuiBap/HoSo với đúng tên, đúng nội dung;
 *            tên có ký tự ẩn, tên rất dài vẫn lưu được; tải lại thì ghi đè; bảng kê Excel nằm cạnh; Agent tắt thì không để lại gì.
 *    PHẦN C  Chrome chạy thẳng trên máy để bảng mã POSIX: Chrome từ chối tên tệp có dấu, phần mềm thử lại bằng tên không dấu.
 *    PHẦN D  Chrome chạy thẳng, đang bật "Hỏi vị trí lưu từng tệp trước khi tải xuống": mỗi tệp bật một hộp Lưu. Người dùng bấm Huỷ (bài thử huỷ bằng lệnh của Chrome, vì không
 *            bấm được vào hộp thoại của hệ điều hành): nói đúng chuyện đó kèm cách tắt, không bật hộp cho tệp sau, tải cả loạt dừng ở gói đầu, nút mở đúng trang cài đặt.
 *            Nhánh người dùng bấm Lưu chưa thử được trên trình duyệt thật; nó được kiểm bằng chrome.downloads giả ở tests/tai-bao-cao-432.test.mjs.
 *
 *    PHẦN E  (4.33.0, người dùng 27/12/2026: "có, bạn làm thêm gửi tệp báo cáo vào Telegram nhé") gửi tệp vào Telegram GIẢ LẬP: nút Gửi tệp Telegram trên thẻ gói đã tải (gửi rồi thì bấm hai lần mới gửi lại), chưa nối thì
 *            chỉ sang Cấu hình, tệp tới đúng chat đúng nội dung kèm chú thích, Agent được hỏi không kèm Origin, ô "tải xong gửi luôn" nhớ qua lần mở sau, Telegram trả lời chậm
 *            thì lệnh vẫn được trả lời ngay và thẻ cho thấy đang gửi tệp nào, Telegram bị chặn, tệp 60 MB (có và không báo trước cỡ), Agent tắt lúc gửi, tải cả loạt kèm gửi,
 *            nhắn /baocao và bấm 📄 cho bot, và rời hết các trang giữa lượt gửi thì việc gửi vẫn chạy tới cùng.
 *    PHẦN F  (4.33.0) Chrome chạy thẳng: để yên thì Chrome tắt phần nền của tiện ích sau khoảng 30 giây; một lượt gửi 45 giây khi không còn trang nào mở vẫn đi trọn nhờ nhịp giữ thức.
 *            Phải mở Chrome thẳng: Playwright gắn bộ gỡ lỗi vào phần nền, mà phần nền đang bị gỡ lỗi thì Chrome không bao giờ tắt (đã thử: bỏ hẳn nhịp giữ thức, bước tương tự ở phần E vẫn đạt).
 *
 *  MOCK_CHAOS=autoload,goiy,history=1,firms=1,ketqua=150 node tools/test/mock-egp.mjs &   (cổng MOCK_PORT, mặc định 9443; MOCK_LOG để đếm)
 *  xvfb-run -a node tools/test/bao-cao-danh-gia.mjs <thư-mục-tiện-ích> [thư-mục-ảnh]        (cổng 1234 phải đang trống)
 * ========================================================================== */
import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { createAgent, fakePdf, fileIdOf } from './mock-ket-qua.mjs';

const EXT = path.resolve(process.argv[2] || ''), SHOTS = process.argv[3] || '', PORT = process.env.MOCK_PORT || 9443, LOG = process.env.MOCK_LOG || '';
if (!process.argv[2]) { console.error('Thiếu thư mục tiện ích.'); process.exit(2); }
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
/* Ba tên miền của phần mềm trỏ về máy chủ thử; mọi tên khác không phân giải được, nên trình duyệt thử không gọi ra ngoài được dù vô tình. */
const EGP = 'https://muasamcong.mof.gov.vn', RULES = `--host-resolver-rules=MAP muasamcong.mof.gov.vn 127.0.0.1:${PORT}, MAP muasamcong.mpi.gov.vn 127.0.0.1:${PORT}, MAP api.telegram.org 127.0.0.1:${PORT}, MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1`;
/** Chrome mở thẳng không có sẵn các cờ tắt việc nền mà Playwright vẫn thêm: tự thêm, để nó không đi hỏi máy chủ cập nhật. */
const QUIET = ['--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-default-apps', '--metrics-recording-only', '--no-pings', '--no-default-browser-check', '--disable-search-engine-choice-screen', '--disable-client-side-phishing-detection', '--disable-breakpad', '--password-store=basic', '--use-mock-keychain'];
const FLAGS = [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`, '--no-sandbox', '--disable-dev-shm-usage', '--no-first-run', '--proxy-server=direct://', '--proxy-bypass-list=*', '--ignore-certificate-errors', RULES];
const label = (fileId) => `Tep thu cua Giao Su Cui Bap ${fileId}`, agent = createAgent({ label });
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

let passed = 0; const failures = [];
const log = () => (LOG && fs.existsSync(LOG) ? fs.readFileSync(LOG, 'utf8') : ''), times = (re) => (log().match(re) || []).length, visits = (no = 'IB\\d+') => times(new RegExp(`\\[mock\\] KẾT QUẢ ${no}`, 'g'));
/** Mọi chữ trong tệp Excel. */
function bookText(file) {
  const zip = fs.readFileSync(file); let out = '', end = zip.length - 22; while (zip.readUInt32LE(end) !== 0x06054b50) end--;
  for (let i = 0, at = zip.readUInt32LE(end + 16); i < zip.readUInt16LE(end + 10); i++) {
    const method = zip.readUInt16LE(at + 10), size = zip.readUInt32LE(at + 20), nameLength = zip.readUInt16LE(at + 28), local = zip.readUInt32LE(at + 42), start = local + 30 + zip.readUInt16LE(local + 26) + zip.readUInt16LE(local + 28), body = zip.subarray(start, start + size);
    if (/\.xml$/.test(zip.toString('utf8', at + 46, at + 46 + nameLength))) out += (method ? zlib.inflateRawSync(body) : body).toString('utf8'); at += 46 + nameLength + zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
  }
  return out;
}

/* ================================================================== PHẦN A — giao diện thật qua Playwright === */
const UD = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-bao-cao-'));
/* Bảng mã UTF-8 như Windows, để tên tệp có dấu được Chrome nhận ngay; máy để POSIX thì Chrome từ chối tên có dấu, chuyện đó thử riêng ở phần C. */
const UTF8 = { ...process.env, LANG: 'C.UTF-8', LC_ALL: 'C.UTF-8' }, PARTS = process.env.BCDG_PHAN || 'ABCDEF';
const ctx = await chromium.launchPersistentContext(UD, { headless: false, viewport: { width: 1366, height: 860 }, acceptDownloads: true, args: FLAGS, env: UTF8 });
const first = ctx.serviceWorkers()[0] || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
const ID = new URL(first.url()).host, page = await ctx.newPage(), errors = [];
page.on('pageerror', (error) => errors.push(error.message)); page.on('console', (message) => { if (message.type() === 'error') errors.push(message.text()); });

async function until(fn, what, timeout = 30000, arg) {
  for (const t = Date.now(); ;) { const value = await page.evaluate(fn, arg).catch(() => null); if (value) return value; if (Date.now() - t > timeout) throw new Error(`Quá ${timeout} ms chờ: ${what}`); await page.waitForTimeout(120); }
}
const shot = async (name) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${name}.png`), timeout: 8000 }).catch(() => console.log(`       (không chụp được ảnh ${name})`)); };
async function step(name, fn) {
  const t = Date.now();
  try { const note = await fn(); passed++; console.log(`  ĐẠT  ${name}${note ? ` — ${note}` : ''} (${((Date.now() - t) / 1000).toFixed(1)}s)`); }
  catch (error) { failures.push(name); console.log(`  HỎNG ${name}\n       ${String(error?.stack || error?.message || error).split('\n').slice(0, 12).join('\n       ')}`); await shot(`hong-${failures.length}`); }
}
const send = (type, payload = {}) => page.evaluate(([t, p]) => chrome.runtime.sendMessage({ type: t, payload: p }), [type, payload]);
const open = async (name) => { await page.goto(`chrome-extension://${ID}/${name}`); await page.waitForTimeout(500); };
const text = (selector) => page.$eval(selector, (el) => el.innerText.replace(/\s+/g, ' ').trim());
/**
 * Ghi lại những gì nền xin Chrome tải, và thay việc mở thư mục bằng một dòng ghi (máy thử không có trình quản lý tệp). Nền có thể vừa khởi động lại: gắn lại mỗi lần hỏi.
 */
async function worker() {
  const sw = ctx.serviceWorkers().find((one) => one.url().endsWith('/background.js')) || await ctx.waitForEvent('serviceworker', { timeout: 15000 });
  await sw.evaluate(() => {
    if (globalThis.__asked) return; globalThis.__asked = []; globalThis.__shown = [];
    const real = chrome.downloads.download.bind(chrome.downloads);
    chrome.downloads.download = async (options, ...rest) => {
      const row = { url: String(options.url).slice(0, 120), filename: options.filename, saveAs: options.saveAs, conflictAction: options.conflictAction }; globalThis.__asked.push(row);
      try { row.id = await real(options, ...rest); return row.id; } catch (error) { row.error = String(error?.message || error); throw error; }
    };
    chrome.downloads.show = (id) => { globalThis.__shown.push(id); }; chrome.downloads.showDefaultFolder = () => { globalThis.__shown.push('thu-muc'); };
  });
  return sw;
}
/** Những lượt Chrome đã NHẬN tải kể từ lần hỏi trước (lượt bị Chrome từ chối vì tên tệp thì bỏ qua: phần mềm tự thử lại bằng tên khác). */
const asked = async () => (await (await worker()).evaluate(() => globalThis.__asked.splice(0))).filter((row) => !row.error), shown = async () => (await worker()).evaluate(() => globalThis.__shown.splice(0));
/** Các lượt tải Chrome còn giữ trong danh sách. */
const downloads = () => page.evaluate(() => chrome.downloads.search({}));
const kind = (no, name) => page.evaluate(([n, k]) => fetch(`https://muasamcong.mof.gov.vn/__mock/ket-qua-kieu?no=${n}&kieu=${k}`).then(() => true), [no, name]);
const done = () => until(() => { const title = document.getElementById('result-title').textContent; return document.getElementById('run').hidden && !document.getElementById('go').disabled && /^\d+ gói (thầu:|khớp)/.test(title) ? title : ''; }, 'lượt tìm xong', 60000);
const card = (no) => `[data-pack="TB:${no}"]`, button = (no) => `${card(no)} [data-act="report"]`, face = (no) => page.$eval(button(no), (el) => el.innerText.trim());
const note = (no) => page.$eval(card(no), (el) => el.querySelector('[data-report-note]')?.innerText.replace(/\s+/g, ' ').trim() || '');
/** Chờ dòng báo trong thẻ khớp mẫu rồi trả về nguyên câu. */
const told = (no, pattern, timeout = 40000) => until(([sel, source]) => { const el = document.querySelector(sel)?.querySelector('[data-report-note] p'); return el && new RegExp(source).test(el.textContent) ? el.textContent : ''; }, `dòng báo của ${no} khớp ${pattern}`, timeout, [card(no), pattern.source]);
const press = async (no) => { await page.click(button(no)); };
const tabs = () => ctx.pages().length;
const wide = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (let i = 0; i < 40 && !ctx.pages().some((tab) => /onboarding\.html/.test(tab.url())); i++) await page.waitForTimeout(250);
for (const tab of ctx.pages()) if (tab !== page && /onboarding\.html/.test(tab.url())) await tab.close();
await page.bringToFront();
const search = async (words) => { await page.fill('#words', words); await page.fill('#province', 'Tỉnh Lâm Đồng'); await page.keyboard.press('Escape'); await page.click('#go'); await until(() => !document.getElementById('run').hidden, 'đang tìm', 8000); return done(); };
/** Các gói đã có kết quả đang hiện, theo thứ tự trên màn hình. */
const awarded = () => page.$$eval('#groups .pk-card, #packs .pk-card', (list) => list.filter((el) => el.querySelector('[data-act="report"]')).map((el) => el.dataset.pack.replace(/^TB:/, '')));
let P = [], base = 0;

console.log('■ PHẦN A — bấm trên giao diện');
if (PARTS.includes('A')) {
await step('Tìm “hồ chứa, kè, cống”: thẻ gói đã có kết quả có nút Báo cáo đánh giá, thẻ khác thì không; có nút tải cả loạt; chưa bấm thì chưa mở trang nào, chưa gọi Agent', async () => {
  await open('discover.html'); await worker(); await search('hồ chứa, kè, cống');
  await page.click('#sides [data-side="da"][data-stage="DONE"]'); await until(() => !document.getElementById('reports').hidden, 'nút tải cả loạt', 8000);
  P = await awarded(); assert.ok(P.length >= 7, `cần ít nhất 7 gói đã có kết quả để thử, mới có ${P.length}`);
  const stages = await page.$$eval('.pk-card', (list) => list.map((el) => [el.querySelector('.dc-badge').textContent, Boolean(el.querySelector('[data-act="report"]'))]));
  assert.ok(stages.every(([badge, has]) => has === /Đã có kết quả/.test(badge)), `nút nằm sai thẻ: ${JSON.stringify(stages.filter(([badge, has]) => has !== /Đã có kết quả/.test(badge)))}`);
  assert.equal(await face(P[0]), 'Báo cáo đánh giá'); const all = await text('#reports'); assert.match(all, /^Tải báo cáo đánh giá \(\d+ gói\)$/);
  await page.waitForTimeout(800); assert.equal(visits(), 0, 'mới tìm xong mà đã mở trang kết quả'); assert.equal(agent.log.length, 0); base = tabs();
  await shot('a1-the-goi'); return `${P.length} gói đã có kết quả trên trang này; nút cả loạt: “${all}”`;
});
await step('Agent của e-GP chưa chạy: nói rõ không liên lạc được localhost:1234 kèm mã của Chrome; nút trở lại như cũ; không để lại dòng lỗi nào trong danh sách tải xuống', async () => {
  await press(P[0]); const said = await told(P[0], /Không liên lạc được với phần mềm hỗ trợ e-GP/);
  assert.match(said, /localhost:1234/); assert.match(said, /\((?:NETWORK|SERVER)_[A-Z_]+\)/, 'thiếu mã lỗi của Chrome'); assert.equal(await face(P[0]), 'Báo cáo đánh giá');
  assert.deepEqual((await downloads()).filter((one) => one.state !== 'complete').map((one) => one.error), []); assert.equal(tabs(), base, 'tab nền chưa đóng'); assert.equal(visits(P[0]), 1);
  assert.equal((await send('GET_REPORTS', { nos: P })).total, 0, 'chưa tải được mà đã ghi sổ');
  return said.match(/\(([A-Z_]+)\)/)[1];
});
await agent.start();
await step('Bật Agent rồi bấm lại: tải quyết định và báo cáo đánh giá, đúng địa chỉ, đúng tên, đúng nội dung; không mở lại trang kết quả; kèm bảng kê Excel', async () => {
  await asked(); await press(P[0]); const said = await told(P[0], /Đã tải 2\/2 tệp/); assert.equal(await face(P[0]), 'Đã tải báo cáo');
  assert.match(said, new RegExp(`^Đã tải 2/2 tệp của ${P[0]} vào .+\\.$`)); assert.equal(visits(P[0]), 1, 'danh sách tệp đã biết mà vẫn mở lại trang'); assert.equal(tabs(), base);
  assert.deepEqual(agent.log.map((one) => one.fileId).sort(), [fileIdOf(P[0], 1), fileIdOf(P[0], 2)]); assert.ok(agent.log.every((one) => one.method === 'GET' && one.path === '/api/download/file/browser/public'));
  const wanted = await asked(), names = wanted.map((one) => one.filename);
  assert.deepEqual(names.filter((name) => /\.pdf$/.test(name)).sort(), [`GiaoSuCuiBap/HoSo/${P[0]}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`, `GiaoSuCuiBap/HoSo/${P[0]}_scan0012.pdf`]);
  assert.ok(names.includes('GiaoSuCuiBap/HoSo/00 Danh sách báo cáo đã tải.xlsx'), `thiếu bảng kê: ${names}`); assert.ok(wanted.every((one) => one.saveAs === false && one.conflictAction === 'overwrite'));
  const items = (await downloads()).filter((one) => /localhost:1234/.test(one.url)); assert.equal(items.length, 2);
  for (const item of items) { assert.equal(item.state, 'complete'); assert.equal(item.mime, 'application/pdf'); assert.ok(fs.readFileSync(item.filename).equals(fakePdf(label(new URL(item.url).searchParams.get('fileId')))), 'nội dung tệp trên đĩa khác tệp Agent đưa'); }
  assert.equal((await downloads()).some((one) => /^data:/.test(one.url)), false, 'bảng kê còn nằm lại trong danh sách tải xuống');
  await shot('a3-da-tai'); return `Chrome gửi Agent: Origin “${agent.log[0].origin}”, Referer “${agent.log[0].referer}”`;
});
await step('Bấm nút đã tải: mở thư mục, trỏ vào tệp; xoá tệp trên đĩa rồi bấm lại thì tự tải lại và đọc lại trang kết quả', async () => {
  await shown(); await press(P[0]); await told(P[0], /Đã mở thư mục, trỏ sẵn vào tệp/); const [id] = await shown(); assert.ok(Number.isInteger(id), `không mở thư mục theo lượt tải: ${id}`);
  for (const item of (await downloads()).filter((one) => /localhost:1234/.test(one.url))) fs.unlinkSync(item.filename);
  // Chrome chỉ đi xem tệp còn hay mất mỗi 10 giây một lần (giới hạn của chrome.downloads.search), nên bấm ngay sau khi xoá thì nó chưa biết.
  await page.waitForTimeout(10_500);
  const before = agent.log.length; await press(P[0]); await told(P[0], /Đã tải 2\/2 tệp/, 60000);
  assert.equal(agent.log.length, before + 2); assert.equal(visits(P[0]), 2, 'tải lại thì phải đọc lại trang kết quả'); assert.equal(await face(P[0]), 'Đã tải báo cáo'); assert.equal(tabs(), base);
});
await step('Gói chỉ đăng quyết định phê duyệt: tải quyết định, nói rõ không có báo cáo đánh giá', async () => {
  await kind(P[1], 'qd'); const before = agent.log.length; await press(P[1]); const said = await told(P[1], /Đã tải 1\/1 tệp/);
  assert.match(said, /chỉ đăng quyết định phê duyệt, không có tệp báo cáo đánh giá/); assert.equal(await face(P[1]), 'Đã tải quyết định'); assert.equal(agent.log.length, before + 1); assert.equal(agent.log.at(-1).fileId, fileIdOf(P[1], 1));
});
await step('Trang kết quả chưa đăng tệp nào: nói đúng như vậy, trong vài giây, không gọi Agent', async () => {
  await kind(P[2], 'trong'); const before = agent.log.length, t = Date.now(); await press(P[2]); const said = await told(P[2], /chưa có tệp quyết định hay báo cáo đánh giá nào/);
  assert.ok(Date.now() - t < 9000, `mất ${Date.now() - t} ms mới nói`); assert.equal(await face(P[2]), 'Báo cáo đánh giá'); assert.equal(agent.log.length, before); assert.equal(tabs(), base); return said;
});
await step('e-GP không trả lời: nói rõ ở từng thẻ, đóng tab nền, không gọi Agent; ba gói liền như vậy thì dừng cả loạt, các gói sau trở lại như cũ', async () => {
  for (const no of [P[2], P[3], P[4]]) await kind(no, 'im'); const before = agent.log.length, seen = visits(); await page.click('#reports');
  const said = await until(() => { const text = document.getElementById('told').textContent; return /Dừng giữa chừng/.test(text) ? text : ''; }, 'dừng cả loạt', 120000);
  assert.match(said, /^Chưa tải được gói nào\..*Dừng giữa chừng: e-GP không trả lời ba gói liền\./); assert.equal(visits() - seen, 3, 'phải dừng ở đúng gói thứ ba'); assert.equal(agent.log.length, before); assert.equal(tabs(), base, 'còn tab nền chưa đóng');
  for (const no of [P[2], P[3], P[4]]) { assert.match(await note(no), /e-GP chưa trả lời khi mở trang kết quả .*Mở e-GP/); assert.equal(await face(no), 'Báo cáo đánh giá'); }
  const faces = await page.$$eval('[data-act="report"]', (list) => list.map((el) => el.innerText.trim())); assert.equal(faces.includes('Chờ tới lượt') || faces.includes('Đang tải…'), false, `còn thẻ kẹt ở trạng thái chờ: ${faces}`);
  assert.match(await text('#reports'), /^Tải báo cáo đánh giá \(\d+ gói\)$/);
});
await step('Agent trả trang báo lỗi cho một tệp: tệp đó không được tính, nút thành “Tải lại báo cáo”; tệp hồ sơ mời thầu trùng tên không bị tải theo; bấm lại thì đủ', async () => {
  await kind(P[4], 'lan'); agent.modes.set(fileIdOf(P[4], 2), 'html'); const before = agent.log.length; await press(P[4]); const said = await told(P[4], /Đã tải 1\/2 tệp/);
  assert.match(said, /1 tệp chưa tải được: .*trang báo lỗi thay cho tệp/); assert.equal(await face(P[4]), 'Tải lại báo cáo');
  const got = agent.log.slice(before).map((one) => one.fileId); assert.deepEqual(got.sort(), [fileIdOf(P[4], 1), fileIdOf(P[4], 2)], 'Agent bị gọi cho tệp hồ sơ mời thầu');
  assert.equal((await downloads()).filter((one) => new URL(one.url).searchParams.get('fileId') === fileIdOf(P[4], 2)).length, 0, 'trang báo lỗi còn nằm lại như một tệp đã tải');
  agent.modes.clear(); await press(P[4]); await told(P[4], /Đã tải 2\/2 tệp/); assert.equal(await face(P[4]), 'Đã tải báo cáo'); assert.equal(tabs(), base);
});
await step('Người dùng tự mở trang kết quả trên e-GP rồi quay lại bấm nút: phần mềm đã ghi được danh sách tệp, tải ngay, không mở thêm trang nào', async () => {
  // Đường dự phòng ghi trong câu báo "e-GP chưa trả lời…": bấm Mở e-GP trên thẻ, chờ trang hiện các tệp, quay lại bấm nút.
  await kind(P[3], 'du'); const href = await page.getAttribute(`${card(P[3])} .pk-open a[target="_blank"]`, 'href'), mine = await ctx.newPage(); await mine.goto(href);
  for (const t = Date.now(); ;) { const got = await send('GET_ATTACHMENTS', { notifyNo: P[3] }); if (got?.entry?.resultAt && got.entry.files?.length >= 2) break; assert.ok(Date.now() - t < 20000, 'trang người dùng tự mở không được ghi danh sách tệp'); await page.waitForTimeout(200); }
  await mine.close(); await page.bringToFront(); const seen = visits(P[3]), before = agent.log.length; await press(P[3]); const said = await told(P[3], /Đã tải 2\/2 tệp/);
  assert.equal(visits(P[3]), seen, 'danh sách tệp đã có mà vẫn mở trang kết quả'); assert.equal(agent.log.length, before + 2); assert.equal(await face(P[3]), 'Đã tải báo cáo'); assert.equal(tabs(), base); return said.slice(0, 60);
});
await step('Tải cả loạt: lần lượt từng gói, dừng được giữa chừng, bấm lần nữa thì tải tiếp các gói còn lại; mỗi loạt viết bảng kê một lần', async () => {
  await kind(P[2], 'du'); await asked();
  const left = (await awarded()).length - 4, label0 = await text('#reports'); assert.equal(label0, `Tải báo cáo đánh giá (${Math.min(left, 20)} gói)`);
  await page.click('#reports'); await until(() => /Đang tải báo cáo gói 2\//.test(document.getElementById('told').textContent), 'tới gói thứ hai', 40000);
  assert.match(await text('#reports'), /^Dừng tải \(đang gói \d+\/\d+\)$/); assert.ok((await page.$$eval('[data-act="report"]', (list) => list.map((el) => el.innerText.trim()))).includes('Chờ tới lượt'));
  await page.click('#reports'); const halted = await until(() => { const said = document.getElementById('told').textContent; return /Đã dừng theo yêu cầu/.test(said) ? said : ''; }, 'dừng', 40000);
  assert.match(halted, /^Đã tải tệp của [23]\/\d+ gói vào .+: \d+ gói có báo cáo đánh giá/); assert.match(halted, /Còn \d+ gói, bấm lần nữa để tải tiếp\./);
  const index1 = (await asked()).filter((one) => /\.xlsx$/.test(one.filename)).length; assert.equal(index1, 1, 'mỗi loạt viết bảng kê đúng một lần');
  await page.click('#reports'); const finished = await until(() => { const said = document.getElementById('told').textContent; return /^Đã tải tệp của \d+\/\d+ gói/.test(said) && !/Đã dừng/.test(said) ? said : ''; }, 'tải hết', 120000);
  assert.doesNotMatch(finished, /chưa tải được|Dừng giữa chừng/); assert.equal(await text('#reports'), 'Mở thư mục báo cáo');
  const faces = await page.$$eval('[data-act="report"]', (list) => list.map((el) => el.innerText.trim())); assert.ok(faces.every((one) => /^Đã tải (báo cáo|quyết định)$/.test(one)), `còn gói chưa tải: ${faces}`);
  assert.equal(tabs(), base, 'còn tab nền chưa đóng'); await shot('a8-ca-loat'); return finished.slice(0, 150);
});
await step('Mở lại trang: các gói đã tải vẫn đánh dấu, không hỏi e-GP, không gọi Agent; nút cả loạt mở thư mục', async () => {
  const seen = visits(), calls = agent.log.length; await open('discover.html'); await done(); await page.click('#sides [data-side="da"][data-stage="DONE"]');
  await until((sel) => /^Đã tải/.test(document.querySelector(sel)?.innerText || ''), 'dấu đã tải hiện lại', 10000, button(P[0]));
  assert.equal(await text('#reports'), 'Mở thư mục báo cáo'); assert.equal(visits(), seen); assert.equal(agent.log.length, calls);
  await shown(); await page.click('#reports'); await until(() => /Đã mở thư mục có các báo cáo đã tải|Chrome vừa mở thư mục Tải xuống/.test(document.getElementById('told').textContent), 'mở thư mục', 8000); assert.equal((await shown()).length, 1);
});
await step('Hộp “Xem trên iPad”: ghi thư mục đang chứa tệp và ba cách đưa lên đám mây; đóng được bằng nút và phím Esc', async () => {
  await page.click('#told [data-cloud]'); await until(() => document.getElementById('cloud').open, 'hộp mở', 5000);
  const said = await text('#cloud'); for (const word of ['Google Drive', 'iCloud Drive', 'OneDrive', 'NOI-THU-MUC-DAM-MAY.bat', '00 Danh sách báo cáo đã tải.xlsx']) assert.ok(said.includes(word), `thiếu “${word}”`);
  assert.ok((await text('#cloud [data-cloud-folder]')).length > 5); assert.equal(await page.$eval('#cloud [data-only="mobile"]', (el) => el.hidden), true, 'câu dành cho iPad hiện trên máy tính');
  await shot('a10-hop-ipad'); await page.click('#cloud [data-close]'); assert.equal(await page.$eval('#cloud', (el) => el.open), false);
  await page.click('#told [data-cloud]'); await page.keyboard.press('Escape'); assert.equal(await page.$eval('#cloud', (el) => el.open), false);
});
await step('Cửa sổ hẹp 400 px: bốn nút công cụ và dòng báo trong thẻ không làm trang tràn ngang', async () => {
  await press(P[0]); await told(P[0], /Đã mở thư mục/); await page.setViewportSize({ width: 400, height: 800 });
  let over = 0; for (const t = Date.now(); ;) { await page.evaluate(() => new Promise((next) => { requestAnimationFrame(() => requestAnimationFrame(next)); setTimeout(next, 1500); })); over = await wide(); if (over <= 1 || Date.now() - t > 4000) break; }
  assert.ok(over <= 1, `tràn ngang ${over}px`); await page.$eval(card(P[0]), (el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(600); await shot('a11-hep'); await page.setViewportSize({ width: 1366, height: 860 });
});
await step('Suốt phần A trang không báo lỗi nào', async () => { assert.deepEqual(errors.filter((line) => !/ERR_CONNECTION_REFUSED|net::ERR_/.test(line)), []); });
} else await agent.start();

/* ================================================================== PHẦN E — gửi tệp vào Telegram (4.33.0) === */
console.log('■ PHẦN E — gửi tệp báo cáo vào Telegram (Telegram giả lập)');
if (PARTS.includes('E')) {
const TOKEN = '424242:THU-GUI-BAO-CAO', ME = 555666777;
const mock = (what, data = {}) => page.evaluate(async ([url, body]) => (await fetch(url, { method: 'POST', body: JSON.stringify(body) })).json(), [`${EGP}/__mock/${what}`, data]);
/** Những gì bot giả đã nhận. */
const phone = async () => { const state = await mock('telegram/state', { token: TOKEN }); for (const file of state.files) file.caption = file.caption.replace(/\r\n/g, '\n'); return state; };   // trình duyệt gửi biểu mẫu thì đổi xuống dòng thành CRLF
const sendBtn = (no) => `${card(no)} [data-act="report-send"]`, sendFace = (no) => page.$eval(sendBtn(no), (el) => el.innerText.trim()), has = (selector) => page.$(selector).then(Boolean);
const sha = (no, n) => crypto.createHash('sha256').update(fakePdf(label(fileIdOf(no, n)))).digest('hex').slice(0, 16), size = (no, n) => fakePdf(label(fileIdOf(no, n))).length;
/** Dòng báo chung phía trên danh sách. */
const top = (pattern, timeout = 20000) => until((source) => { const said = document.querySelector('#told p')?.textContent || ''; return new RegExp(source).test(said) ? said : ''; }, `dòng báo chung khớp ${pattern}`, timeout, pattern.source);
/** Tải một gói bằng nút trên thẻ, chờ tới khi dòng báo khớp. */
const fetchOne = async (no, pattern = /Đã tải 2\/2 tệp/) => { await press(no); return told(no, pattern, 60000); };
/** Bấm nút gửi của một gói ĐÃ gửi rồi: lần đầu chỉ nhắc đã gửi lúc nào; chờ hơn 1,2 giây rồi bấm lần hai mới gửi lại (bấm tiếp ngay thì bị bỏ qua, xem bước "lỡ tay"). */
const resend = async (no) => { await page.click(sendBtn(no)); const said = await told(no, /Bấm nút lần nữa nếu muốn gửi lại\./); assert.match(said, new RegExp(`^Đã gửi \\d tệp của ${no} vào Telegram lúc \\d\\d:\\d\\d ngày \\d\\d/\\d\\d\\. Bấm nút lần nữa nếu muốn gửi lại\\.$`)); await page.waitForTimeout(1300); await page.click(sendBtn(no)); return said; };
let Q = [];
if (!agent.running()) await agent.start();
await mock('telegram/setup', { token: TOKEN, chats: [ME] });

await step('Chưa nối Telegram: gói đã tải có nút Gửi tệp Telegram và ô “tải xong gửi luôn”; bấm thì chỉ sang Cấu hình, không đọc tệp nào từ Agent', async () => {
  await page.setViewportSize({ width: 1366, height: 860 }); await open('discover.html'); await worker(); await search('trường tiểu học, trạm y tế, san nền, chỉnh trang đô thị');
  await page.click('#sides [data-side="da"][data-stage="DONE"]'); await until(() => !document.getElementById('reports').hidden, 'nút tải cả loạt', 8000);
  Q = await awarded(); assert.ok(Q.length >= 11, `cần ít nhất 11 gói đã có kết quả để thử, mới có ${Q.length}`);
  assert.equal(await has(sendBtn(Q[0])), false, 'chưa tải thì chưa có nút gửi'); assert.deepEqual([await page.isVisible('#reports-tele'), await page.isChecked('#reports-auto')], [true, false]);
  assert.equal(await text('#reports-tele'), 'Tải báo cáo xong thì gửi luôn tệp vào Telegram');
  const got = await fetchOne(Q[0]); assert.doesNotMatch(got, /Telegram/); assert.equal(await sendFace(Q[0]), 'Gửi tệp Telegram');
  const calls = agent.log.length; await page.click(sendBtn(Q[0])); const said = await told(Q[0], /Chưa nối Telegram/);
  assert.equal(said, 'Chưa nối Telegram. Mở Cấu hình, mục Telegram, làm ba bước là xong.'); assert.equal(await page.$eval(`${card(Q[0])} [data-report-note] a`, (el) => `${el.textContent} ${el.getAttribute('href')}`), 'Nối Telegram options.html#telegram');
  assert.equal(agent.log.length, calls, 'chưa nối mà đã đọc tệp từ Agent'); assert.equal((await phone()).files.length, 0);
  // Đánh dấu ô khi chưa nối: vẫn nhớ, và nói còn thiếu gì.
  await page.click('#reports-auto'); const hint = await top(/Đã ghi nhớ, nhưng chưa gửi được: Chưa nối Telegram/); assert.equal(await has('#told a[href="options.html#telegram"]'), true); await page.click('#reports-auto'); await top(/Đã tắt/);
  await shot('e1-chua-noi'); return `${Q.length} gói đã có kết quả; ${hint.slice(0, 70)}`;
});
await step('Đã nối Telegram, bấm Gửi tệp Telegram: hai tệp tới đúng chat, đúng tên, đúng nội dung, kèm chú thích; Agent được hỏi không kèm Origin; công tắc gửi tự động đang tắt vẫn gửi; lỡ tay bấm lại, kể cả bấm đúp, thì không gửi trùng', async () => {
  assert.equal((await send('UPDATE_SETTINGS', { telegramBotToken: TOKEN, telegramChatId: String(ME), telegramEnabled: false })).ok, true); await asked();
  const calls = agent.log.length; await page.click(sendBtn(Q[0])); const said = await told(Q[0], /Đã gửi 2 tệp của/);
  assert.match(said, new RegExp(`^Đã gửi 2 tệp của ${Q[0]} vào Telegram \\([\\d,]+ (?:KB|MB)\\)\\. Muốn lần sau tải xong là tự gửi thì đánh dấu ô “Tải báo cáo xong thì gửi luôn tệp vào Telegram” phía trên danh sách\\.$`));
  const { files } = await phone(); assert.deepEqual(files.map((file) => [file.chat, file.name, file.size, file.sha, file.head, file.mime]), [[String(ME), `${Q[0]}_scan0012.pdf`, size(Q[0], 2), sha(Q[0], 2), '25504446', 'application/pdf'], [String(ME), `${Q[0]}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`, size(Q[0], 1), sha(Q[0], 1), '25504446', 'application/pdf']]);
  assert.match(files[0].caption, new RegExp(`^📄 Báo cáo đánh giá · ${Q[0]} · tệp 1/2\\n.+\\nChủ đầu tư: .+\\nTrúng thầu: .+, [\\d,]+ (tỷ|triệu)$`)); assert.match(files[1].caption, new RegExp(`^📑 Quyết định phê duyệt kết quả · ${Q[0]} · tệp 2/2\\n`));
  // Hai lần đọc để gửi, đúng địa chỉ của Agent. Phần nền của tiện ích gọi nên không có Origin, không có Referer (đo trên Chromium 158; bài này chạy lại phép đo đó mỗi lần).
  const reads = agent.log.slice(calls); assert.deepEqual(reads.map((one) => [one.method, one.path, one.fileId, one.origin, one.referer]), [['GET', '/api/download/file/browser/public', fileIdOf(Q[0], 2), '', ''], ['GET', '/api/download/file/browser/public', fileIdOf(Q[0], 1), '', '']]);
  assert.deepEqual(await asked(), [], 'gửi không kéo theo lượt tải nào về máy'); assert.equal(await sendFace(Q[0]), 'Đã gửi Telegram'); assert.match(await page.$eval(sendBtn(Q[0]), (el) => el.title), /^Đã gửi 2 tệp vào Telegram lúc \d\d:\d\d ngày \d\d\/\d\d\. Bấm hai lần để gửi lại\.$/);
  // Lỡ tay bấm vào nút của gói đã gửi: chỉ nhắc là đã gửi. Bấm đúp theo thói quen, rồi bấm thêm một lần ngay sau lời nhắc, cũng không thành gửi trùng.
  await page.dblclick(sendBtn(Q[0])); await told(Q[0], /Bấm nút lần nữa nếu muốn gửi lại\./); await page.click(sendBtn(Q[0])); await page.waitForTimeout(700); assert.equal((await phone()).files.length, 2, 'bấm đúp mà đã gửi lại');
  assert.match(await text(`${card(Q[0])} [data-report-note] p`), /Bấm nút lần nữa nếu muốn gửi lại\.$/, 'lời nhắc phải còn nguyên, không chuyển sang đang gửi');
  assert.equal((await send('GET_REPORTS', { nos: [Q[0]] })).reports[Q[0]].tele.sent, 2); await shot('e2-da-gui'); return said.slice(0, 80);
});
await step('Đánh dấu ô “tải xong gửi luôn”: gói tải xong là tệp tự vào Telegram; mở lại trang ô vẫn được đánh dấu', async () => {
  await page.click('#reports-auto'); await top(/^Từ giờ tải báo cáo xong là gửi luôn tệp vào Telegram của bạn\.$/);
  const said = await fetchOne(Q[1], /Đã gửi 2 tệp của/); assert.match(said, new RegExp(`^Đã tải 2/2 tệp của ${Q[1]} vào .+\\. Đã gửi 2 tệp của ${Q[1]} vào Telegram \\([\\d,]+ (?:KB|MB)\\)\\.$`));
  assert.deepEqual((await phone()).files.slice(2).map((file) => [file.name, file.sha]), [[`${Q[1]}_scan0012.pdf`, sha(Q[1], 2)], [`${Q[1]}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`, sha(Q[1], 1)]]);
  assert.equal(await sendFace(Q[1]), 'Đã gửi Telegram'); assert.equal(await page.$eval(`${card(Q[1])} [data-report-note]`, (el) => el.className.includes(' ok ')), true);
  await open('discover.html'); await done(); await page.click('#sides [data-side="da"][data-stage="DONE"]'); await until((sel) => /^Đã tải/.test(document.querySelector(sel)?.innerText || ''), 'dấu đã tải', 10000, button(Q[1]));
  assert.equal(await page.isChecked('#reports-auto'), true); assert.deepEqual([await sendFace(Q[0]), await sendFace(Q[1])], ['Đã gửi Telegram', 'Đã gửi Telegram']);
});
await step('Telegram nhận tệp chậm (3 giây mỗi tệp): lệnh gửi được trả lời ngay, thẻ cho thấy đang gửi tệp nào, nút đứng yên; xong thì báo đủ', async () => {
  await mock('telegram/mode', { mode: 'cham=3000' }); const before = (await phone()).files.length;
  const t = Date.now(), reply = await send('SEND_REPORTS', { notifyNo: Q[1] }), took = Date.now() - t; assert.deepEqual([reply.ok, reply.sending], [true, true]); assert.ok(took < 1500, `lệnh gửi mất ${took} ms mới trả lời`);
  assert.equal((await send('SEND_REPORTS', { notifyNo: Q[1] })).already, true, 'đang gửi mà bấm nữa thì không xếp thêm lượt');
  await resend(Q[0]); const going = await told(Q[0], /Đang (?:gửi tệp \d\/2 vào Telegram|chờ tới lượt gửi|lấy tệp \d\/2|xem danh sách tệp)/);
  assert.deepEqual(await page.$eval(sendBtn(Q[0]), (el) => [el.innerText.trim(), el.getAttribute('aria-disabled')]), ['Đang gửi…', 'true']);
  const seen = await told(Q[0], /Đang gửi tệp \d\/2 vào Telegram \([\d,]+ (?:KB|MB)\): /, 30000); await shot('e4-dang-gui');
  const said = await told(Q[0], /Đã gửi 2 tệp của/, 60000); await mock('telegram/mode', { mode: '' });
  assert.equal((await phone()).files.length, before + 4, 'mỗi gói đúng hai tệp, không trùng'); assert.equal(await sendFace(Q[0]), 'Đã gửi Telegram'); return `trả lời sau ${took} ms; “${going.slice(0, 50)}” → “${seen.slice(0, 60)}” → “${said.slice(0, 40)}”`;
});
await step('Mạng chặn Telegram: tệp vẫn tải về máy, nói rõ là chưa gửi được, có nút kiểm tra đường tới Telegram; thông lại thì gửi được', async () => {
  await mock('telegram/mode', { mode: 'blocked' }); const before = (await phone()).files.length;
  const said = await fetchOne(Q[2], /Chưa gửi được tệp nào/); assert.match(said, new RegExp(`^Đã tải 2/2 tệp của ${Q[2]} vào .+\\. Chưa gửi được tệp nào của ${Q[2]} vào Telegram\\. Mạng của máy này không tới được Telegram\\.$`));
  assert.equal(await page.$eval(`${card(Q[2])} [data-report-note] a`, (el) => el.textContent), 'Kiểm tra đường tới Telegram'); assert.equal(await face(Q[2]), 'Đã tải báo cáo'); assert.equal(await sendFace(Q[2]), 'Gửi tệp Telegram');
  await mock('telegram/mode', { mode: '' }); assert.equal((await phone()).files.length, before);
  await page.click(sendBtn(Q[2])); await told(Q[2], /Đã gửi 2 tệp của/); assert.equal((await phone()).files.length, before + 2); return said.slice(-90);
});
await step('Tệp báo cáo 60 MB: không gửi tệp đó, nói rõ nặng bao nhiêu và xem ở đâu; quyết định vẫn gửi. Agent không báo trước cỡ tệp thì dừng đọc ở 49 MB', async () => {
  agent.modes.set(fileIdOf(Q[3], 2), 'big'); const before = (await phone()).files.length;
  const said = await fetchOne(Q[3], /Đã gửi 1\/2 tệp của/); assert.match(said, new RegExp(`Đã gửi 1/2 tệp của ${Q[3]} vào Telegram \\([\\d,]+ (?:KB|MB)\\)\\. “scan0012\\.pdf”: Tệp nặng 60 MB, quá mức 50 MB mà Telegram nhận\\. Xem tệp này trong thư mục HoSo trên máy tính, hoặc qua thư mục đám mây\\.$`));
  assert.deepEqual((await phone()).files.slice(before).map((file) => file.name), [`${Q[3]}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`]); assert.equal(await page.$eval(`${card(Q[3])} [data-report-note]`, (el) => el.className.includes(' warn ')), true);
  agent.modes.set(fileIdOf(Q[4], 2), 'bigblind'); const blind = await fetchOne(Q[4], /Đã gửi 1\/2 tệp của/); assert.match(blind, /“scan0012\.pdf”: Tệp nặng hơn 49 MB: Telegram chỉ nhận tệp tới 50 MB, phần mềm gửi tới 49 MB cho chắc lọt\./);
  assert.equal((await phone()).files.length, before + 2); agent.modes.clear(); return said.slice(-150);
});
await step('Agent tắt lúc gửi (tệp đã tải từ trước): nói đúng chuyện đó, không gửi gì; bật lại thì gửi được. Agent chỉ sang địa chỉ khác: không đi theo, không gọi nhầm là Agent tắt', async () => {
  await agent.stop(); const before = (await phone()).files.length; await resend(Q[0]); const said = await told(Q[0], /Chưa gửi được tệp nào/);
  assert.match(said, new RegExp(`^Chưa gửi được tệp nào của ${Q[0]} vào Telegram\\. Không liên lạc được với phần mềm hỗ trợ e-GP trên máy \\(localhost:1234\\)`)); assert.equal((await phone()).files.length, before);
  await agent.start(); await resend(Q[0]); await told(Q[0], /Đã gửi 2 tệp của/); assert.equal((await phone()).files.length, before + 2);
  agent.modes.set(fileIdOf(Q[0], 2), '302'); const calls = agent.log.length; await resend(Q[0]); const moved = await told(Q[0], /Đã gửi 1\/2 tệp của/);
  assert.match(moved, /“scan0012\.pdf”: Phần mềm hỗ trợ e-GP không đưa tệp mà chỉ sang một địa chỉ khác\. Phần mềm không đi theo địa chỉ đó nên chưa gửi được tệp này\./); assert.equal((await phone()).files.length, before + 3);
  assert.deepEqual(agent.log.slice(calls).map((one) => one.path), ['/api/download/file/browser/public', '/api/download/file/browser/public'], 'không có yêu cầu nào tới địa chỉ được chỉ sang'); agent.modes.clear(); return moved.slice(-170);
});
await step('Tải cả loạt khi đã bật gửi luôn: gói nào tải xong thì gửi gói đó rồi mới sang gói sau; dừng được; Telegram hỏng giữa chừng thì các gói sau chỉ tải về máy', async () => {
  const left = Q.length - 5, before = (await phone()).files.length; assert.equal(await text('#reports'), `Tải báo cáo đánh giá (${left} gói)`);
  await page.click('#reports'); await top(/(?:Đang tải báo cáo|Đang gửi vào Telegram tệp của) gói 3\//, 90000); await page.click('#reports');
  const halted = await top(/Đã dừng theo yêu cầu/, 60000); assert.match(halted, /^Đã tải tệp của 3\/\d+ gói vào .+ Đã gửi tệp của 3 gói vào Telegram\./);
  const first = (await phone()).files.slice(before).map((file) => file.name); assert.deepEqual(first, [Q[5], Q[6], Q[7]].flatMap((no) => [`${no}_scan0012.pdf`, `${no}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`]), 'tệp của từng gói đi liền nhau, theo đúng thứ tự tải');
  for (const no of [Q[5], Q[6], Q[7]]) assert.match(await note(no), /^Đã gửi 2 tệp của/);
  await mock('telegram/mode', { mode: 'blocked' }); await page.click('#reports');
  const finished = await top(/^Đã tải tệp của \d+\/\d+ gói.*chỉ tải về máy, chưa gửi\./, 120000); await mock('telegram/mode', { mode: '' });
  assert.match(finished, new RegExp(`^Đã tải tệp của ${left - 3}/${left - 3} gói vào .+\\. Chưa gửi được tệp nào của ${Q[8]} vào Telegram\\. Mạng của máy này không tới được Telegram\\. ${left - 4} gói sau đó chỉ tải về máy, chưa gửi\\.$`));
  assert.equal(await page.$eval('#told a', (el) => el.textContent), 'Kiểm tra đường tới Telegram'); assert.equal((await phone()).files.length, before + 6); assert.equal(await text('#reports'), 'Mở thư mục báo cáo');
  assert.equal(tabs(), base || tabs(), 'còn tab nền chưa đóng'); await shot('e8-ca-loat'); return finished.slice(0, 200);
});
await step('Nhắn cho bot “/baocao IB…”, và bấm 📄 dưới một gói đã có kết quả: máy tải rồi gửi tệp vào Telegram, báo xong kèm chỗ lưu trên máy', async () => {
  assert.equal((await send('UPDATE_SETTINGS', { telegramEnabled: true, telegramListen: true })).ok, true); await until(async () => (await chrome.runtime.sendMessage({ type: 'TELEGRAM_STATUS' })).bot.state === 'listening', 'bot đang nghe', 20000);
  let before = await phone(); await mock('telegram/say', { token: TOKEN, text: `/baocao ${Q[9]}` });
  let after = before; for (const t = Date.now(); !after.sent.slice(before.sent.length).some((one) => /^✅/.test(one.text));) { assert.ok(Date.now() - t < 60000, `chưa thấy câu báo xong: ${after.sent.slice(before.sent.length).map((one) => one.text.slice(0, 60)).join(' / ')}`); await pause(400); after = await phone(); }
  const done1 = after.sent.slice(before.sent.length).find((one) => /^✅/.test(one.text)); assert.match(done1.text, new RegExp(`^✅ Đã gửi 2 tệp của ${Q[9]} vào Telegram \\([\\d,]+ (?:KB|MB)\\)\\.\\nTệp cũng nằm trên máy tính, thư mục .+\\.$`));
  assert.deepEqual(after.files.slice(before.files.length).map((file) => [file.name, file.sha]), [[`${Q[9]}_scan0012.pdf`, sha(Q[9], 2)], [`${Q[9]}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`, sha(Q[9], 1)]]);
  before = after; await mock('telegram/say', { token: TOKEN, text: '/ketqua trạm y tế' });
  let list = null; for (const t = Date.now(); !list;) { assert.ok(Date.now() - t < 60000, 'chưa thấy danh sách gói'); await pause(400); list = (await phone()).sent.slice(before.sent.length).find((one) => /^🔎/.test(one.text)); }
  assert.match(list.text, /📄 kèm số để nhận tệp báo cáo đánh giá/); const row = list.buttons.find((one) => one[0].text.startsWith('📄')); assert.ok(row, 'thiếu hàng nút 📄');
  await mock('telegram/press', { token: TOKEN, id: list.id, label: row[0].text });
  for (const t = Date.now(); ;) { after = await phone(); if (after.sent.slice(before.sent.length).some((one) => /^✅/.test(one.text))) break; assert.ok(Date.now() - t < 60000, 'bấm 📄 mà chưa thấy báo xong'); await pause(400); }
  assert.equal(after.files.length, before.files.length + 2); assert.match(after.files.at(-2).caption, /^📄 Báo cáo đánh giá · IB\d+ · tệp 1\/2\n/);
  assert.equal((await send('UPDATE_SETTINGS', { telegramListen: false })).ok, true); return done1.text.replace(/\n/g, ' ').slice(0, 130);
});
await step('Cửa sổ hẹp 400 px: thẻ có thêm nút gửi tệp và ô “tải xong gửi luôn” vẫn không tràn ngang', async () => {
  await page.setViewportSize({ width: 400, height: 800 });
  let over = 0; for (const t = Date.now(); ;) { await page.evaluate(() => new Promise((next) => { requestAnimationFrame(() => requestAnimationFrame(next)); setTimeout(next, 1500); })); over = await wide(); if (over <= 1 || Date.now() - t > 4000) break; }
  assert.ok(over <= 1, `tràn ngang ${over}px`); assert.equal(await page.isVisible('#reports-tele'), true); await page.$eval(card(Q[0]), (el) => el.scrollIntoView({ block: 'center', behavior: 'instant' })); await page.waitForTimeout(500); await shot('e10-hep'); await page.setViewportSize({ width: 1366, height: 860 });
});
await step('Rời hết các trang của phần mềm giữa lượt gửi (Telegram 8 giây mới nhận xong tệp): việc gửi vẫn chạy tới cùng, tệp tới và sổ vẫn ghi', async () => {
  // Một gói chưa đụng tới, trang kết quả chỉ có quyết định: đúng một tệp. Chuyện Chrome tắt phần nền đang rảnh thì thử ở phần F: dưới Playwright phần nền không bao giờ bị tắt.
  const LONG = 'IB2600810038'; await kind(LONG, 'qd'); await send('REPORTS_OPTIONS', { telegram: false });
  const got = await send('FETCH_REPORTS', { notifyNo: LONG, detailUrl: `${EGP}/vi/web/guest/contractor-selection?step=kqlcnt&notifyNo=${LONG}`, name: 'Gói thử lượt gửi dài' }); assert.deepEqual([got.ok, got.downloaded, got.sending], [true, 1, undefined]);
  const before = (await phone()).files.length; await mock('telegram/mode', { mode: 'cham=8000' }); assert.equal((await send('SEND_REPORTS', { notifyNo: LONG })).sending, true);
  // Rời khỏi trang của tiện ích: không còn ai hỏi tiến độ, không còn tin nhắn nào đánh thức phần nền.
  await page.goto('about:blank'); for (const tab of ctx.pages().filter((one) => one !== page)) await tab.close();
  await pause(11000);
  await page.goto(`chrome-extension://${ID}/discover.html`); await page.waitForTimeout(500); await mock('telegram/mode', { mode: '' });
  const files = (await phone()).files.slice(before); assert.deepEqual(files.map((file) => [file.name, file.sha]), [[`${LONG}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`, sha(LONG, 1)]], 'rời trang thì việc gửi dừng theo');
  const entry = (await send('GET_REPORTS', { nos: [LONG] })).reports[LONG]; assert.deepEqual([entry.tele.sent, entry.tele.total], [1, 1], 'gửi xong mà sổ không ghi');
});
await step('Suốt phần E trang không báo lỗi nào', async () => { assert.deepEqual(errors.filter((line) => !/ERR_CONNECTION_REFUSED|ERR_CONNECTION_CLOSED|ERR_EMPTY_RESPONSE|net::ERR_/.test(line)), []); });
}
await ctx.close();

/* ================================================================== PHẦN B — Chrome chạy thẳng, tệp rơi đúng chỗ trên đĩa === */
const pack = (n, extra = {}) => ({ notifyNo: `IB26008100${n}`, detailUrl: `${EGP}/vi/web/guest/contractor-selection?step=kqlcnt&notifyNo=IB26008100${n}`, name: `Gói thầu số ${n}: Thi công xây dựng hồ chứa nước Đạ Tẻh`, investor: 'Ban Quản lý dự án thủy lợi An Bình', winner: 'Công ty TNHH Xây lắp An Bình', winningPrice: 9_210_000_000, awardDate: '2026-12-01T09:00:00', ...extra });
/**
 * Mở Chrome thẳng với bảng mã `lang`, thư mục Tải xuống riêng, rồi giao cho `work` các hàm: tell (gửi lệnh cho nền từ một trang của tiện ích), run (chạy mã trong trang đó),
 * setKind (đổi kiểu trang kết quả của một gói), home (thư mục GiaoSuCuiBap/HoSo thật trên đĩa), listed (các tệp đang có trong đó).
 */
async function direct(lang, work, { ask = false } = {}) {
  const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-bao-cao-b-')), dl = path.join(ud, 'Tai xuong'), home = path.join(dl, 'GiaoSuCuiBap', 'HoSo'); let socket = null;
  fs.mkdirSync(path.join(ud, 'Default'), { recursive: true }); fs.mkdirSync(dl, { recursive: true });
  // `ask`: mục "Hỏi vị trí lưu từng tệp trước khi tải xuống" trong cài đặt Tải xuống của Chrome.
  fs.writeFileSync(path.join(ud, 'Default', 'Preferences'), JSON.stringify({ download: { default_directory: dl, prompt_for_download: ask, directory_upgrade: true } }));
  const chrome = spawn(chromium.executablePath(), [`--user-data-dir=${ud}`, '--remote-debugging-port=0', ...QUIET, ...FLAGS, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], env: { ...process.env, LANG: lang, LC_ALL: lang } });
  let noise = ''; chrome.stderr.on('data', (chunk) => { noise = (noise + chunk).slice(-3000); }); let gone = null; chrome.on('exit', (code, signal) => { gone = `${code ?? signal}`; });
  try {
    let port = ''; for (let i = 0; i < 300 && !port && gone === null; i++) { await pause(100); try { [port] = fs.readFileSync(path.join(ud, 'DevToolsActivePort'), 'utf8').split('\n'); } catch { /* chưa mở xong */ } }
    assert.ok(port, `Chrome không mở cổng gỡ lỗi${gone === null ? '' : ` (đã thoát: ${gone})`}: ${noise.split('\n').filter((line) => !/dbus/.test(line)).slice(-6).join(' ¦ ')}`);
    const http = async (pathname, init) => (await fetch(`http://127.0.0.1:${port}${pathname}`, init)).json();
    // Chrome có sẵn vài tiện ích của riêng nó, cũng chạy nền: chờ đúng tiện ích đang thử (mã cố định theo khoá trong manifest, đã biết ở phần A).
    let alive = false; for (let i = 0; i < 150 && !alive; i++) { alive = (await http('/json/list').catch(() => [])).some((one) => one.url === `chrome-extension://${ID}/background.js`); if (!alive) await pause(100); }
    assert.ok(alive, 'tiện ích chưa chạy trong Chrome mở thẳng');
    const target = await http('/json/new?about:blank', { method: 'PUT' });
    socket = new WebSocket(target.webSocketDebuggerUrl); await new Promise((resolve, reject) => { socket.addEventListener('open', resolve, { once: true }); socket.addEventListener('error', () => reject(new Error('không nối được cổng gỡ lỗi')), { once: true }); });
    let seq = 0; const waiting = new Map(); socket.addEventListener('message', (event) => { const reply = JSON.parse(event.data); waiting.get(reply.id)?.(reply); waiting.delete(reply.id); });
    const call = (method, params) => new Promise((resolve) => { const n = ++seq; waiting.set(n, resolve); socket.send(JSON.stringify({ id: n, method, params })); });
    const run = async (expression) => { const reply = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }); if (reply.error || reply.result?.exceptionDetails) throw new Error(JSON.stringify(reply.error || reply.result.exceptionDetails).slice(0, 600)); return reply.result.result.value; };
    // Cổng gỡ lỗi không cho mở thẳng trang của tiện ích: mở trang trắng rồi chuyển tới, như người dùng gõ địa chỉ.
    await call('Page.navigate', { url: `chrome-extension://${ID}/privacy.html` });
    let ready = false; for (let i = 0; i < 100 && !ready; i++) { ready = await run('typeof chrome !== "undefined" && Boolean(chrome.runtime?.id)').catch(() => false); if (!ready) await pause(100); }
    assert.ok(ready, `trang mở thẳng không phải trang của tiện ích: ${await run('location.href').catch(() => '?')}`);
    await work({ run, call, home, targets: () => http('/json/list'), close: (id) => fetch(`http://127.0.0.1:${port}/json/close/${id}`).then(() => true, () => false), tell: (type, payload = {}) => run(`chrome.runtime.sendMessage(${JSON.stringify({ type, payload })})`), listed: () => (fs.existsSync(home) ? fs.readdirSync(home).sort() : []),
      /** Gọi từ trong Chrome, nơi đã tin chứng chỉ của máy chủ thử. */
      setKind: (no, name) => run(`fetch(${JSON.stringify(`${EGP}/__mock/ket-qua-kieu?no=${no}&kieu=${name}`)}).then(() => true)`) });
  } catch (error) { failures.push(`Mở Chrome thẳng (${lang})`); console.log(`  HỎNG Mở Chrome thẳng (${lang})\n       ${String(error?.stack || error).split('\n').slice(0, 6).join('\n       ')}`); }
  finally { try { socket?.close(); } catch { /* đã đóng */ } chrome.kill(); }
}
/** Bước của phần B không có trang Playwright để chụp ảnh. */
const stepB = async (name, fn) => { const t = Date.now(); try { const said = await fn(); passed++; console.log(`  ĐẠT  ${name}${said ? ` — ${said}` : ''} (${((Date.now() - t) / 1000).toFixed(1)}s)`); } catch (error) { failures.push(name); console.log(`  HỎNG ${name}\n       ${String(error?.stack || error?.message || error).split('\n').slice(0, 12).join('\n       ')}`); } };

console.log('■ PHẦN B — Chrome không qua Playwright, bảng mã UTF-8 (như Windows): tệp trên đĩa');
if (PARTS.includes('B')) await direct('C.UTF-8', async ({ tell, run, setKind, home, listed }) => {
  await stepB('Tệp nằm đúng Tải xuống/GiaoSuCuiBap/HoSo, tên mở đầu bằng mã gói, nội dung y như Agent đưa; tên có ký tự ẩn và tên rất dài vẫn lưu được', async () => {
    const one = pack('01'); await setKind(one.notifyNo, 'hai'); agent.log.length = 0;
    const got = await tell('FETCH_REPORTS', one); assert.equal(got.ok, true, got.message); assert.deepEqual([got.downloaded, got.total, got.reports, got.transport], [3, 3, 2, 'chrome'], JSON.stringify(got.failed));
    assert.equal(got.folder, home, 'thư mục báo cho người dùng không phải thư mục thật'); const files = listed().filter((name) => name.startsWith(one.notifyNo));
    assert.equal(files.length, 3, `trên đĩa: ${listed().join(' | ')}`); assert.ok(files.includes(`${one.notifyNo}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`)); assert.ok(files.includes(`${one.notifyNo}_BCĐG gói 05.pdf`), 'tên có ký tự ẩn chưa được làm sạch');
    const long = files.find((name) => /BÁO CÁO ĐÁNH GIÁ E-HSDT/.test(name)); assert.ok(long && long.length <= 144 && /\.pdf$/i.test(long), `tên dài: ${long}`);   // Chrome tự đổi đuôi .PDF thành .pdf cho khớp kiểu nội dung
    for (const entry of got.entry.files) { const made = fs.readFileSync(entry.path), sent = agent.log.map((one_) => fakePdf(label(one_.fileId))).find((body) => body.equals(made)); assert.ok(sent, `${entry.saved}: nội dung không khớp tệp nào Agent đã đưa`); assert.equal(path.dirname(entry.path), home); }
    return files.map((name) => (name.length > 60 ? `${name.slice(0, 57)}…` : name)).join(' | ');
  });
  await stepB('Bảng kê Excel nằm cạnh các tệp: mã gói, tên gói, chủ đầu tư, đơn vị trúng, tên tệp', async () => {
    const file = path.join(home, '00 Danh sách báo cáo đã tải.xlsx'); assert.ok(fs.existsSync(file), `trên đĩa: ${listed().join(' | ')}`);
    const words = bookText(file); for (const word of ['IB2600810001', 'Gói thầu số 01: Thi công xây dựng hồ chứa nước Đạ Tẻh', 'Ban Quản lý dự án thủy lợi An Bình', 'Công ty TNHH Xây lắp An Bình', 'BCĐG gói 05.pdf', 'QuyetDinhPheDuyetKQLCNT']) assert.ok(words.includes(word), `bảng kê thiếu “${word}”`);
    assert.ok(words.includes('9210000000'), 'giá trúng thầu phải là số');
  });
  await stepB('Tải lại cùng gói thì ghi đè, không sinh tệp “(1)”; thêm gói thứ hai thì bảng kê có cả hai', async () => {
    const before = listed(); const again = await tell('FETCH_REPORTS', { ...pack('01'), again: true }); assert.equal(again.ok, true, again.message); assert.deepEqual(listed(), before);
    const two = pack('02'); await setKind(two.notifyNo, 'du'); const got = await tell('FETCH_REPORTS', two); assert.equal(got.ok, true, got.message);
    assert.ok(listed().includes(`${two.notifyNo}_scan0012.pdf`)); const words = bookText(path.join(home, '00 Danh sách báo cáo đã tải.xlsx')); assert.ok(words.includes('IB2600810001') && words.includes('IB2600810002'));
    assert.equal(listed().filter((name) => /\(\d+\)/.test(name)).length, 0); return `${listed().length} tệp trong thư mục`;
  });
  await stepB('Agent tắt: báo đúng, không để lại tệp dở hay dòng lỗi nào; lệnh xem sổ vẫn trả lời', async () => {
    await agent.stop(); const before = listed(), three = pack('03'); await setKind(three.notifyNo, 'du');
    const got = await tell('FETCH_REPORTS', three); assert.deepEqual([got.ok, got.code, got.agentDown], [false, 'AGENT_DOWN', true]); assert.match(got.message, /localhost:1234/);
    await pause(400); assert.deepEqual(listed(), before, 'còn tệp dở trong thư mục'); assert.deepEqual(await run('chrome.downloads.search({}).then((list) => list.filter((one) => one.state !== "complete").map((one) => one.error))'), []);
    const view = await tell('GET_REPORTS', { nos: ['IB2600810001', 'IB2600810002', 'IB2600810003'] }); assert.deepEqual([view.total, Object.keys(view.reports).sort(), view.canFetch, view.folder], [2, ['IB2600810001', 'IB2600810002'], true, home]);
    return got.message.match(/\(([A-Z_]+)\)/)?.[1] || '';
  });
});
console.log('■ PHẦN C — Chrome trên máy để bảng mã POSIX: nó từ chối tên tệp có dấu');
if (!agent.running()) await agent.start();
if (PARTS.includes('C')) await direct('C', async ({ tell, setKind, home, listed }) => {
  await stepB('Chrome chê tên có dấu thì tệp vẫn về, bằng tên không dấu; bảng kê cũng vậy', async () => {
    const one = pack('04'); await setKind(one.notifyNo, 'hai'); const got = await tell('FETCH_REPORTS', one); assert.equal(got.ok, true, got.message); assert.deepEqual([got.downloaded, got.total, got.reports], [3, 3, 2], JSON.stringify(got.failed));
    const files = listed(); assert.ok(files.includes(`${one.notifyNo}_BCDG goi 05.pdf`), `trên đĩa: ${files.join(' | ')}`); assert.ok(files.includes('00 Danh sach bao cao da tai.xlsx'), `trên đĩa: ${files.join(' | ')}`);
    assert.ok(files.every((name) => !/[^\x20-\x7e]/.test(name))); assert.equal(got.folder, home); return files.map((name) => (name.length > 50 ? `${name.slice(0, 47)}…` : name)).join(' | ');
  });
});
console.log('■ PHẦN D — Chrome đang bật “Hỏi vị trí lưu từng tệp trước khi tải xuống”: mỗi tệp bật một hộp Lưu');
if (!agent.running()) await agent.start();
if (PARTS.includes('D')) await direct('C.UTF-8', async ({ tell, run, call, targets, listed }) => {
  const wait = async (expression, what, ms = 40000) => { for (const t = Date.now(); ;) { const value = await run(expression).catch(() => null); if (value) return value; if (Date.now() - t > ms) throw new Error(`Quá ${ms} ms chờ: ${what}`); await pause(150); } };
  /**
   * Việc của người dùng bấm Huỷ ở hộp Lưu. Bài thử không bấm được vào hộp thoại của hệ điều hành, nên chờ tới khi có một lượt tải đứng yên chưa có tên tệp đích quá 2,6 giây
   * (dấu hiệu hộp Lưu đang mở, đo ngày 27/12/2026) rồi huỷ lượt đó bằng lệnh của Chrome. Trả về số byte đã nhận lúc đó.
   */
  const cancelWhenAsked = () => run(`(async () => { for (let i = 0; i < 200; i++) { const [it] = (await chrome.downloads.search({ state: 'in_progress' })).filter((one) => !one.filename);
    if (it) { await new Promise((next) => setTimeout(next, 2600)); const [still] = await chrome.downloads.search({ id: it.id }); if (still && still.state === 'in_progress' && !still.filename) { await chrome.downloads.cancel(it.id); return { got: still.bytesReceived, total: still.totalBytes }; } }
    await new Promise((next) => setTimeout(next, 150)); } return null; })()`);
  await stepB('Lệnh tải: Chrome hỏi chỗ lưu, người dùng bấm Huỷ. Nói đúng chuyện đó kèm cách tắt, không bật hộp cho tệp thứ hai, không ghi sổ, không để lại gì', async () => {
    const one = pack('05'); await run(`fetch(${JSON.stringify(`${EGP}/__mock/ket-qua-kieu?no=${one.notifyNo}&kieu=du`)}).then(() => true)`); const before = agent.log.length;
    const [got, asked] = await Promise.all([tell('FETCH_REPORTS', one), cancelWhenAsked()]);
    assert.ok(asked, 'không thấy lượt tải nào đứng chờ hộp Lưu'); assert.equal(asked.got, asked.total, 'lúc hộp Lưu mở, Chrome đã nhận đủ byte của tệp');
    assert.deepEqual([got.ok, got.code, got.prompted], [false, 'CANCELLED', true], got.message); assert.match(got.message, /^Đã bấm Huỷ ở hộp hỏi chỗ lưu của Chrome, tệp chưa được lưu\. Chrome đang hỏi chỗ lưu cho từng tệp\./); assert.match(got.message, /chrome:\/\/settings\/downloads/);
    assert.equal(agent.log.length, before + 1, 'tệp thứ hai vẫn bị xin tải dù tệp đầu đã bị huỷ ở hộp Lưu'); await pause(400);
    assert.deepEqual(listed().filter((name) => name.startsWith(one.notifyNo)), []); assert.deepEqual(await run('chrome.downloads.search({}).then((list) => list.map((item) => item.state))'), []);
    assert.equal((await tell('GET_REPORTS', { nos: [one.notifyNo] })).total, 0); return `hộp Lưu mở khi Chrome đã nhận ${asked.got}/${asked.total} byte`;
  });
  await stepB('Trên trang: tải cả loạt dừng ngay ở gói đầu, nói rõ vì Chrome hỏi chỗ lưu; thẻ và dòng báo chung đều có nút Mở cài đặt tải xuống; nút đó mở đúng trang cài đặt của Chrome', async () => {
    await run('location.assign("discover.html"), true'); await wait('document.readyState === "complete" && Boolean(document.getElementById("go")) && location.pathname.endsWith("/discover.html")', 'trang Tìm theo từ gợi ý'); await pause(600);
    const type = async (selector, words) => { await run(`(() => { const el = document.querySelector(${JSON.stringify(selector)}); el.focus(); el.select(); return true; })()`); await call('Input.insertText', { text: words }); await pause(120); };
    await type('#words', 'hồ chứa, kè, cống'); await type('#province', 'Tỉnh Lâm Đồng'); for (const kind of ['keyDown', 'keyUp']) await call('Input.dispatchKeyEvent', { type: kind, key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
    await run('document.getElementById("go").click(), true'); await wait('(() => { const title = document.getElementById("result-title").textContent; return document.getElementById("run").hidden && !document.getElementById("go").disabled && /^\\d+ gói (thầu:|khớp)/.test(title); })()', 'lượt tìm xong', 90000);
    await run(`document.querySelector('#sides [data-side="da"][data-stage="DONE"]').click(), true`); await wait('!document.getElementById("reports").hidden', 'nút tải cả loạt', 10000);
    const first = await run(`[...document.querySelectorAll('#groups .pk-card, #packs .pk-card')].find((el) => el.querySelector('[data-act="report"]')).dataset.pack.replace(/^TB:/, '')`), seen = visits(), calls = agent.log.length;
    await run('document.getElementById("reports").click(), true'); const asked = await cancelWhenAsked(); assert.ok(asked, 'không thấy lượt tải nào đứng chờ hộp Lưu');
    const said = await wait('(() => { const text = document.getElementById("told").textContent; return /Dừng giữa chừng/.test(text) ? text : ""; })()', 'dừng cả loạt', 60000);
    assert.match(said, /^Chưa tải được gói nào\..*Dừng giữa chừng: Chrome đang hỏi chỗ lưu cho từng tệp/); assert.match(said, /Hỏi vị trí lưu từng tệp trước khi tải xuống/);
    assert.equal(visits() - seen, 1, 'bị hỏi chỗ lưu mà vẫn mở trang kết quả của gói sau'); assert.equal(agent.log.length - calls, 1);
    const card = `[data-pack="TB:${first}"]`, note = await run(`document.querySelector('${card} [data-report-note] p').textContent`); assert.match(note, /^Đã bấm Huỷ ở hộp hỏi chỗ lưu của Chrome/);
    assert.equal(await run(`Boolean(document.querySelector('${card} [data-act="report-settings"]')) && Boolean(document.querySelector('#told [data-settings]'))`), true, 'thiếu nút mở cài đặt tải xuống');
    const faces = await run(`[...document.querySelectorAll('[data-act="report"]')].map((el) => el.innerText.trim())`); assert.ok(faces.every((face) => face === 'Báo cáo đánh giá'), `còn thẻ kẹt: ${faces}`);
    assert.match(await run('document.getElementById("reports").innerText.trim()'), /^Tải báo cáo đánh giá \(\d+ gói\)$/);
    await run(`document.querySelector('#told [data-settings]').click(), true`); let opened = '';
    for (let i = 0; i < 40 && !opened; i++) { opened = (await targets()).map((one) => one.url).find((url) => url.startsWith('chrome://settings/downloads')) || ''; if (!opened) await pause(150); }
    assert.ok(opened, `không mở trang cài đặt: ${(await targets()).map((one) => one.url).join(' | ')}`); return opened;
  });
}, { ask: true });

/* ================================================================== PHẦN F — Chrome chạy thẳng: lượt gửi dài hơn mức Chrome tắt phần nền đang rảnh === */
/*
 * Vì sao phải mở Chrome thẳng: Playwright gắn bộ gỡ lỗi vào phần nền, mà phần nền đang bị gỡ lỗi thì Chrome không bao giờ tắt. Đã thử ngày 27/12/2026: bỏ hẳn nhịp giữ thức khỏi background.js,
 * bước "Telegram 40 giây mới nhận xong" của phần E vẫn đạt. Ở đây bài thử chỉ nối vào một TRANG, và biết phần nền còn sống hay không qua danh sách đích của cổng gỡ lỗi (đọc danh sách
 * thì không gắn vào đâu cả).
 */
console.log('■ PHẦN F — Chrome không qua Playwright: lượt gửi dài hơn 30 giây, là mức Chrome tắt phần nền đang rảnh');
if (!agent.running()) await agent.start();
if (PARTS.includes('F')) await direct('C.UTF-8', async ({ tell, run, call, targets, close, setKind }) => {
  const TOKEN = '464646:THU-GIU-THUC', ME = 555666777, one = pack('06'), SLOW = 45000, mine = `chrome-extension://${ID}/`;
  const mock = (what, data = {}) => run(`fetch(${JSON.stringify(`${EGP}/__mock/${what}`)}, { method: 'POST', body: ${JSON.stringify(JSON.stringify(data))} }).then((reply) => reply.json())`);
  const alive = async () => (await targets()).some((target) => target.url === `${mine}background.js`);
  /** Đưa trang đang điều khiển ra khỏi tiện ích, và đóng mọi trang khác của tiện ích (trang chào lúc mới cài): không còn ai nhắn cho phần nền. */
  const leave = async () => { await call('Page.navigate', { url: 'about:blank' }); await pause(300); for (const target of await targets()) if (target.type === 'page' && target.url.startsWith(mine)) await close(target.id); };
  const back = async () => { await call('Page.navigate', { url: `${mine}privacy.html` }); for (let i = 0; i < 100; i++) { if (await run('typeof chrome !== "undefined" && Boolean(chrome.runtime?.id) && document.readyState === "complete"').catch(() => false)) return; await pause(100); } throw new Error('không quay lại được trang của tiện ích'); };
  await stepB('Để yên, không trang nào của phần mềm mở: Chrome tắt phần nền (không có điều này thì phép thử bên dưới vô nghĩa)', async () => {
    let after = 0; for (const t = Date.now(); Date.now() - t < 90000 && !after;) { await leave(); await pause(2500); if (!(await alive())) after = Date.now() - t; }
    assert.ok(after, 'để yên 90 giây mà phần nền vẫn sống: Chrome này không tắt phần nền, không thử được nhịp giữ thức'); return `tắt sau khoảng ${Math.round(after / 1000)} giây`;
  });
  await stepB(`Gửi một tệp mà Telegram ${SLOW / 1000} giây mới nhận xong, không còn trang nào của phần mềm mở: phần nền thức suốt lượt gửi, tệp tới, sổ ghi đã gửi`, async () => {
    await back(); await mock('telegram/setup', { token: TOKEN, chats: [ME] });
    assert.equal((await tell('UPDATE_SETTINGS', { telegramBotToken: TOKEN, telegramChatId: String(ME), telegramEnabled: false })).ok, true);
    await setKind(one.notifyNo, 'qd'); const got = await tell('FETCH_REPORTS', { ...one, telegram: false }); assert.deepEqual([got.ok, got.downloaded, got.sending], [true, 1, undefined], got.message);
    await mock('telegram/mode', { mode: `cham=${SLOW}` }); assert.equal((await tell('SEND_REPORTS', { notifyNo: one.notifyNo })).sending, true);
    await leave(); const beat = []; for (const t = Date.now(); Date.now() - t < SLOW + 7000;) { await pause(3000); beat.push((await alive()) ? 1 : 0); }
    await back(); await mock('telegram/mode', { mode: '' }); const view = await tell('GET_REPORTS', { nos: [one.notifyNo] }), state = await mock('telegram/state', { token: TOKEN });
    assert.ok(beat.every(Boolean), `Chrome đã tắt phần nền giữa lượt gửi (xem mỗi 3 giây, 1 là còn sống: ${beat.join('')})`);
    assert.deepEqual(state.files.map((file) => file.name), [`${one.notifyNo}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`], 'tệp không tới Telegram');
    assert.deepEqual([view.sends[one.notifyNo]?.state, view.sends[one.notifyNo]?.reply?.ok, view.reports[one.notifyNo]?.tele?.sent], ['done', true, 1], 'phần nền không còn nhớ lượt gửi, hoặc sổ không ghi: nó đã bị tắt giữa chừng');
    return `phần nền, xem mỗi 3 giây: ${beat.join('')}`;
  });
  await stepB('Nhắn “/baocao IB…” cho bot sau khi máy để yên 40 giây, không trang nào của phần mềm mở: máy vẫn nghe, tìm gói theo mã, tải tệp, gửi vào Telegram và báo xong', async () => {
    // Gói này có trong kết quả tìm của máy chủ thử và đã có kết quả lựa chọn nhà thầu (bot phải tự tìm ra nó theo mã).
    const two = { notifyNo: 'IB2600810013' }; await back(); await setKind(two.notifyNo, 'du'); assert.equal((await tell('UPDATE_SETTINGS', { telegramEnabled: true, telegramListen: true })).ok, true);
    for (let i = 0; (await tell('TELEGRAM_STATUS')).bot?.state !== 'listening'; i++) { assert.ok(i < 80, 'bot chưa vào thế nghe'); await pause(250); }
    await leave(); const idle = []; for (const t = Date.now(); Date.now() - t < 40000;) { await pause(4000); idle.push((await alive()) ? 1 : 0); }
    // Trang Chính sách bảo mật chỉ là chỗ đứng để gọi máy chủ thử; nó không nhắn gì cho phần nền.
    await back(); const before = await mock('telegram/state', { token: TOKEN }); await mock('telegram/say', { token: TOKEN, text: `/baocao ${two.notifyNo}` });
    let after = before, done = null;
    for (const t = Date.now(); !done;) { assert.ok(Date.now() - t < 150000, `chưa thấy câu báo xong: ${after.sent.slice(before.sent.length).map((one_) => one_.text.slice(0, 70)).join(' / ')}`); await pause(2000); after = await mock('telegram/state', { token: TOKEN }); done = after.sent.slice(before.sent.length).find((one_) => /^✅/.test(one_.text)); }
    assert.match(done.text, new RegExp(`^✅ Đã gửi 2 tệp của ${two.notifyNo} vào Telegram`)); assert.deepEqual(after.files.slice(before.files.length).map((file) => file.name), [`${two.notifyNo}_scan0012.pdf`, `${two.notifyNo}_QuyetDinhPheDuyetKQLCNT_27_12_2026.pdf`]);
    assert.equal((await tell('UPDATE_SETTINGS', { telegramListen: false })).ok, true); return `lúc để yên, xem mỗi 4 giây: ${idle.join('')}; ${done.text.replace(/\n/g, ' ').slice(0, 100)}`;
  });
});
await agent.stop();
console.log(failures.length ? `\nHỎNG ${failures.length}/${passed + failures.length} bước: ${failures.join(' · ')}` : `\nĐẠT ${passed}/${passed} bước.`);
process.exit(failures.length ? 1 : 0);
