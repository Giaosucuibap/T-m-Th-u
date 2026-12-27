/* ============================================================================
 *  4.33.0 — GỬI TỆP BÁO CÁO ĐÁNH GIÁ VÀO TELEGRAM
 *
 *  Người dùng (27/12/2026): "có, bạn làm thêm gửi tệp báo cáo vào Telegram nhé", sau khi được hỏi rõ là phải thêm cho tiện ích quyền đọc tệp từ Agent của e-GP.
 *
 *  Bài này kiểm bằng đồ giả: Agent giả (một hàm fetch), Telegram giả (tools/test/mock-telegram.mjs), tab giả. Khoá: chỉ đọc đúng một địa chỉ của Agent; tệp quá cỡ thì không nuốt
 *  vào bộ nhớ; Agent tắt hay Telegram không tới được thì dừng chứ không thử tệp sau; việc gửi chạy ở nền và trang hỏi được tiến độ; "tải xong gửi luôn" được nhớ; chưa nối Telegram,
 *  đang khoá, iPad thì nói rõ. Chrome thật với Agent giả và Telegram giả nằm ở tools/test/bao-cao-danh-gia.mjs. Chưa có bài nào chạy với Agent thật hay Telegram thật.
 *  Mọi mã gói, mã tệp, tên đơn vị ở đây là bịa.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { extractAttachments, mergeAttachments, agentDownloadUrl, AGENT_MISSING_MESSAGE } from '../GiaoSuCuiBap/lib/attachments.js';
import { createAgentReader, megabytes, TELEGRAM_FILE_MAX } from '../GiaoSuCuiBap/lib/agent-file.js';
import { createChromeAgent } from '../GiaoSuCuiBap/lib/chrome-agent.js';
import { createReportsRuntime, telegramName, captionOf, botCommand, REPORT_KEY, REPORT_META, NO_TELEGRAM_TEXT, NO_SEND_TEXT, NO_AGENT_TEXT } from '../GiaoSuCuiBap/lib/runtime-reports.js';
import { createTelegramRuntime, KIND_LABEL, telegramError } from '../GiaoSuCuiBap/lib/runtime-telegram.js';
import { readMessage, helpText, BOT_COMMANDS } from '../GiaoSuCuiBap/lib/bot-ask.js';
import { sendingText, resendStep, REMIND_MS } from '../GiaoSuCuiBap/lib/reports-panel.js';
import { createTelegram } from '../tools/test/mock-telegram.mjs';

const read = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8');
const uuid = (n) => `12345678-1234-4234-8234-${String(n).padStart(12, '0')}`;
const NO = 'IB2600810005', NO2 = 'IB2600810006', EGP = 'https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?step=kqlcnt&notifyNo=', ME = '555666777';
/** Tệp PDF bịa nặng `size` byte. */
const pdf = (size, fill = 0x41) => { const bytes = new Uint8Array(size).fill(fill); bytes.set([0x25, 0x50, 0x44, 0x46, 0x2d]); return bytes; };
const reply = (body, { status = 200, type = 'application/pdf', length = null } = {}) => new Response(body, { status, headers: { ...(type ? { 'content-type': type } : {}), ...(length ? { 'content-length': String(length) } : {}) } });
const resultPayload = ({ reports = ['scan0012.pdf'], decision = 'van-ban-so-45.pdf', base = 0 } = {}) => ({ id: uuid(900 + base), ...(decision ? { decisionFileId: uuid(base + 1), decisionFileName: decision } : { decisionFileId: null, decisionFileName: null }),
  evalReportFileInfo: reports.length ? JSON.stringify(reports.map((fileName, i) => ({ fileId: uuid(base + 10 + i), fileName }))) : null });
const stored = (payload, no = NO, at = '2026-12-20T00:00:00.000Z') => ({ [no]: { notifyNo: no, updatedAt: at, resultAt: at, files: mergeAttachments([], extractAttachments(payload)) } });
const ask = { notifyNo: NO, detailUrl: `${EGP}${NO}`, name: 'Gói thầu số 05: Thi công xây dựng kè suối Đạ Tẻh', investor: 'Ban Quản lý dự án An Bình', winner: 'Công ty TNHH Xây lắp An Bình', winningPrice: 12_345_678_000, awardDate: '2026-12-01T09:00:00' };
const pause = (ms = 5) => new Promise((resolve) => setTimeout(resolve, ms));
const until = async (test0, what) => { for (const end = Date.now() + 4000; !(await test0());) { assert.ok(Date.now() < end, `hết hạn chờ ${what}`); await pause(); } };

/* ------------------------------------------------------------------ đọc tệp từ Agent --- */
test('Đọc đúng một địa chỉ của Agent, không cookie, không theo chuyển hướng; trả nguyên nội dung tệp', async () => {
  const seen = [], body = pdf(5000), reader = createAgentReader({ fetchImpl: async (url, init) => { seen.push({ url, init }); return reply(body); } });
  const got = await reader.read(uuid(10));
  assert.deepEqual([got.ok, got.size, got.mime], [true, 5000, 'application/pdf']); assert.deepEqual([...got.bytes], [...body]);
  assert.equal(seen.length, 1); assert.equal(seen[0].url, agentDownloadUrl(uuid(10))); assert.equal(seen[0].url, `http://localhost:1234/api/download/file/browser/public?fileId=${uuid(10)}`);
  const { method, credentials, redirect, cache, signal, ...other } = seen[0].init;
  assert.deepEqual([method, credentials, redirect, cache], ['GET', 'omit', 'manual', 'no-store'], 'không đi theo chuyển hướng (và nhận ra được nó, xem bài dưới)'); assert.ok(signal instanceof AbortSignal); assert.deepEqual(other, {}, 'không gửi kèm đầu trang hay thân nào');
  assert.equal((await reader.read(`  ${uuid(10)} `)).ok, true, 'mã tệp có khoảng trắng thừa vẫn đọc');
});
test('Mã tệp sai thì không gọi Agent; Agent tắt, từ chối, không có tệp, chỉ sang địa chỉ khác, trả trang báo lỗi: mỗi kiểu một câu báo riêng', async () => {
  let calls = 0; const make = (answer) => createAgentReader({ fetchImpl: async () => { calls += 1; return answer(); } });
  for (const bad of ['', 'abc', null, 'https://evil.example/x', `${uuid(1)}/../x`]) assert.deepEqual(await make(() => reply(pdf(5000))).read(bad), { ok: false, code: 'INVALID_FILE_ID', message: 'Mã tệp không hợp lệ.' });
  assert.equal(calls, 0);
  assert.deepEqual(await make(() => { throw new TypeError('Failed to fetch'); }).read(uuid(1)), { ok: false, code: 'AGENT_UNREACHABLE', message: AGENT_MISSING_MESSAGE });
  for (const status of [401, 403]) { const got = await make(() => reply('no', { status, type: 'text/plain' })).read(uuid(1)); assert.equal(got.code, 'AGENT_REFUSED'); assert.match(got.message, new RegExp(`HTTP ${status}`)); }
  for (const status of [404, 500]) { const got = await make(() => reply('{}', { status, type: 'application/json' })).read(uuid(1)); assert.equal(got.code, 'AGENT_NO_FILE'); assert.match(got.message, /Tải lại báo cáo/); }
  // Agent chỉ sang địa chỉ khác: không đi theo, và không gọi nhầm là Agent tắt. Trình duyệt trả một câu trả lời rỗng kiểu "opaqueredirect" (mã 0); Node trả nguyên mã 3xx.
  for (const answer of [() => ({ type: 'opaqueredirect', status: 0, ok: false, headers: new Headers(), body: null }), () => reply('', { status: 302, type: '' }), () => reply('<a href="/x">moved</a>', { status: 307, type: 'text/html' })]) {
    let cut = null; const got = await createAgentReader({ fetchImpl: async (url, init) => { cut = init.signal; return answer(); } }).read(uuid(1));
    assert.equal(got.code, 'AGENT_REDIRECT'); assert.match(got.message, /^Phần mềm hỗ trợ e-GP không đưa tệp mà chỉ sang một địa chỉ khác\. Phần mềm không đi theo địa chỉ đó nên chưa gửi được tệp này\./); assert.notEqual(got.message, AGENT_MISSING_MESSAGE); assert.equal(cut.aborted, true, 'bỏ luôn lượt hỏi');
  }
  const page = await make(() => reply(new Uint8Array(5000).fill(60), { type: 'text/html; charset=utf-8' })).read(uuid(1)); assert.equal(page.code, 'NOT_A_FILE'); assert.match(page.message, /5000 byte, text\/html/);
  assert.equal((await make(() => reply('{"error":"x"}', { type: 'application/json' })).read(uuid(1))).code, 'NOT_A_FILE');
  assert.equal((await make(() => reply(pdf(120))).read(uuid(1))).code, 'NOT_A_FILE', 'ngắn tới mức không thể là tệp');
  const blank = await make(() => reply(pdf(5000), { type: '' })).read(uuid(1)); assert.deepEqual([blank.ok, blank.mime], [true, 'application/octet-stream'], 'Agent không nói kiểu nội dung thì vẫn nhận');
});
test('Tệp quá cỡ Telegram nhận: biết trước thì không đọc, không biết trước thì dừng giữa chừng, không nuốt cả tệp vào bộ nhớ', async () => {
  // Agent báo trước cỡ tệp: dừng ngay, chưa đọc byte nào.
  let pulled = 0, aborted = null; const stream = () => new ReadableStream({ pull(controller) { pulled += 1; controller.enqueue(new Uint8Array(4000).fill(65)); if (pulled >= 6) controller.close(); } });
  const known = await createAgentReader({ limits: { bytes: 10_000 }, fetchImpl: async (url, init) => { aborted = init.signal; return reply(stream(), { length: 24_000 }); } }).read(uuid(1));
  assert.deepEqual([known.ok, known.code, known.size], [false, 'TOO_BIG', 24_000]); assert.equal(aborted.aborted, true, 'cắt luôn lượt tải'); assert.ok(pulled <= 1, `chưa đọc thân tệp (đã kéo ${pulled} khúc)`);
  // Agent không báo cỡ: đọc từng khúc, quá mức là dừng.
  pulled = 0; const blind = await createAgentReader({ limits: { bytes: 10_000 }, fetchImpl: async () => reply(stream()) }).read(uuid(1));
  assert.equal(blind.code, 'TOO_BIG'); assert.ok(pulled <= 4, `dừng ở khúc vượt mức, không đọc hết 6 khúc (đã kéo ${pulled})`); assert.match(blind.message, /^Tệp nặng hơn 10 KB/);
  // Vừa đúng mức thì nhận.
  pulled = 0; const fits = await createAgentReader({ limits: { bytes: 24_000 }, fetchImpl: async () => reply(stream()) }).read(uuid(1)); assert.deepEqual([fits.ok, fits.size], [true, 24_000]);
  // Câu báo theo mức thật: quá 50 MB, và sát 50 MB.
  const real = (length) => createAgentReader({ fetchImpl: async () => reply(pdf(300), { length }) }).read(uuid(1));
  assert.equal(TELEGRAM_FILE_MAX, 49_000_000);
  assert.match((await real(61_200_000)).message, /^Tệp nặng 61,2 MB, quá mức 50 MB mà Telegram nhận\. Xem tệp này trong thư mục HoSo trên máy tính, hoặc qua thư mục đám mây\.$/);
  assert.match((await real(49_500_000)).message, /^Tệp nặng 49,5 MB, sát mức 50 MB mà Telegram nhận nên phần mềm không gửi \(chỉ gửi tệp tới 49 MB cho chắc lọt\)\./);
  assert.equal((await real(49_000_000)).ok, true, 'đúng 49 triệu byte thì chưa bị coi là quá cỡ');
  assert.equal(megabytes(12_400_000), '12,4 MB'); assert.equal(megabytes(200_000), '0,2 MB'); assert.deepEqual([megabytes(99_999), megabytes(1_300), megabytes(200), megabytes(0)], ['100 KB', '1 KB', '1 KB', '0 KB'], 'tệp nhỏ ghi theo KB, không thành “0 MB”');
});
test('Agent đưa tệp chậm quá hạn, hoặc ngắt giữa chừng: nói đúng chuyện đó, không đổ cho Agent tắt', async () => {
  const hang = (url, init) => new Promise((resolve, reject) => init.signal.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }))));
  const slow = await createAgentReader({ limits: { wait: 20 }, fetchImpl: hang }).read(uuid(1)); assert.equal(slow.code, 'AGENT_SLOW'); assert.match(slow.message, /chưa đưa xong tệp/);
  // Đầu trang về kịp, thân tệp thì treo.
  const half = await createAgentReader({ limits: { wait: 20 }, fetchImpl: async (url, init) => reply(new ReadableStream({ start(controller) { controller.enqueue(pdf(1000)); init.signal.addEventListener('abort', () => controller.error(new Error('Aborted'))); } })) }).read(uuid(1));
  assert.equal(half.code, 'AGENT_SLOW');
  const cut = await createAgentReader({ fetchImpl: async () => reply(new ReadableStream({ pull(controller) { controller.error(new Error('ECONNRESET')); } })) }).read(uuid(1));
  assert.equal(cut.code, 'AGENT_CUT'); assert.match(cut.message, /ngắt giữa chừng \(ECONNRESET\)/);
});

/* ------------------------------------------------------------------ tên tệp, chú thích --- */
test('Tên tệp gửi lên Telegram giữ phần đuôi dù tên dài; chú thích nói tệp gì, của gói nào, ai trúng', () => {
  const long = telegramName(`${NO}_BÁO CÁO ĐÁNH GIÁ E-HSDT của tổ chuyên gia ${'(bản đã ký, đóng dấu, quét màu) '.repeat(6)}lần 2 .PDF`);
  assert.ok(long.length <= 100, `tên ${long.length} ký tự`); assert.ok(long.endsWith('.PDF')); assert.ok(long.startsWith(`${NO}_BÁO CÁO ĐÁNH GIÁ`));
  assert.equal(telegramName('BCĐG\u200b gói 05\u00ad .pdf'), 'BCĐG gói 05.pdf', 'bỏ ký tự ẩn và khoảng trắng thừa trước phần đuôi'); assert.equal(telegramName('a/b:c*d?.docx'), 'a-b-c-d-.docx'); assert.equal(telegramName(''), 'tep'); assert.equal(telegramName('x'.repeat(300)).length, 100);
  const caption = captionOf(NO, { kind: 'BCDG', fileName: 'scan0012.pdf' }, ask, 1, 2);
  assert.equal(caption, `📄 Báo cáo đánh giá · ${NO} · tệp 1/2\nGói thầu số 05: Thi công xây dựng kè suối Đạ Tẻh\nChủ đầu tư: Ban Quản lý dự án An Bình\nTrúng thầu: Công ty TNHH Xây lắp An Bình, 12,35 tỷ`);
  assert.equal(captionOf(NO, { kind: 'QD' }, {}, 1, 1), `📑 Quyết định phê duyệt kết quả · ${NO}`); assert.equal(captionOf(NO, { kind: 'KHAC', label: 'Tệp khác' }, {}, 2, 3), `📎 Tệp khác · ${NO} · tệp 2/3`);
  const most = captionOf(NO, { kind: 'BCDG' }, { name: 'n'.repeat(900), investor: 'i'.repeat(900), winner: 'w'.repeat(900), winningPrice: 987_654_321_000 }, 10, 12);
  assert.ok(most.length <= 1000, `chú thích ${most.length} ký tự, Telegram nhận tới 1.024`);
  assert.equal(botCommand(NO), `/baocao ${NO}`);
});

/* ------------------------------------------------------------------ hàm gửi một tệp --- */
function telegramBench({ fetchImpl = null } = {}) {
  const tg = createTelegram({ token: '99:T' }), naps = [], s = { telegramLog: [] };
  const rt = createTelegramRuntime({ getState: async () => s, save: async (patch) => { Object.assign(s, patch); }, withLock: (fn) => fn(), KEYS: { telegramLog: 'telegramLog' }, fetchImpl: fetchImpl || tg.fetch, sleep: async (ms) => { naps.push(ms); } });
  return { tg, rt, naps, s, settings: { telegramBotToken: tg.token, telegramChatId: ME } };
}
test('Gửi một tệp: đủ tên, chú thích, kiểu nội dung, tin được trả lời; quiet thì không ghi nhật ký từng tệp', async () => {
  const { tg, rt, s, settings } = telegramBench(), body = pdf(4000);
  const sent = await rt.sendTelegramDocument(settings, { bytes: body, filename: `${NO}_scan0012.pdf`, mime: 'application/pdf', caption: 'chú thích' }, { kind: 'report', quiet: true, replyTo: 77, timeoutMs: 5000 });
  assert.deepEqual(sent, { ok: true, message: `Đã gửi tệp ${NO}_scan0012.pdf.` }); assert.equal(s.telegramLog.length, 0);
  const [file] = tg.files; assert.deepEqual([file.chat, file.name, file.caption, file.mime, file.replyTo, file.size], [ME, `${NO}_scan0012.pdf`, 'chú thích', 'application/pdf', 77, 4000]); assert.deepEqual([...file.bytes], [...body]);
  await rt.sendTelegramDocument(settings, { bytes: body, filename: 'a.pdf' }, { kind: 'report' }); assert.deepEqual([s.telegramLog.length, s.telegramLog[0].kind, s.telegramLog[0].ok], [1, 'report', true]);
  assert.equal(KIND_LABEL.report, 'Báo cáo đánh giá');
});
test('Telegram bảo gửi chậm lại thì chờ rồi gửi lại; chê tệp quá nặng, mạng chặn, gửi quá hạn thì nói đúng lý do', async () => {
  const { tg, rt, naps, settings } = telegramBench(), file = { bytes: pdf(4000), filename: 'a.pdf' };
  tg.failNext('sendDocument', 429, 'Too Many Requests: retry after 3', { retry_after: 3 });
  assert.equal((await rt.sendTelegramDocument(settings, file, { quiet: true })).ok, true); assert.deepEqual(naps, [4000]); assert.equal(tg.files.length, 1);
  tg.failNext('sendDocument', 429, 'Too Many Requests: retry after 600', { retry_after: 600 });
  const far = await rt.sendTelegramDocument(settings, file, { quiet: true }); assert.deepEqual([far.ok, far.status], [false, 429], 'bảo chờ mười phút thì thôi, không ngồi chờ'); assert.equal(naps.length, 1);
  tg.failNext('sendDocument', 413, 'Request Entity Too Large');
  assert.deepEqual(await rt.sendTelegramDocument(settings, file, { quiet: true }), { ok: false, message: 'Tệp quá nặng: Telegram chỉ nhận tệp tới 50 MB.', status: 413 }); assert.equal(telegramError(413, ''), 'Tệp quá nặng: Telegram chỉ nhận tệp tới 50 MB.');
  tg.setMode('blocked'); const blocked = await rt.sendTelegramDocument(settings, file, { quiet: true }); assert.deepEqual([blocked.ok, blocked.reason], [false, 'blocked']); tg.setMode('');
  const hang = telegramBench({ fetchImpl: (url, init) => new Promise((resolve, reject) => init.signal?.addEventListener('abort', () => reject(Object.assign(new Error('Aborted'), { name: 'AbortError' })))) });
  const late = await hang.rt.sendTelegramDocument(hang.settings, file, { quiet: true, timeoutMs: 30 }); assert.deepEqual([late.ok, late.reason], [false, 'slow']); assert.match(late.message, /đường truyền lên Telegram chậm/);
  assert.deepEqual(await rt.sendTelegramDocument({ telegramBotToken: '', telegramChatId: ME }, file), { ok: false, message: 'Thiếu Bot Token hoặc Chat ID.' });
});

/* ------------------------------------------------------------------ phần chạy ở nền --- */
/**
 * Bàn thử: phần nền báo cáo thật, bộ đọc Agent thật trên một Agent giả, phần gửi Telegram thật trên Telegram giả.
 * `hold.read`, `hold.send`: lời hứa phải xong thì Agent mới trả tệp, Telegram mới nhận tệp (để dừng lượt gửi giữa chừng mà xem tiến độ).
 */
function bench({ entries = stored(resultPayload()), files = null, settings = {}, shared = false, auto = false, readerLimits = {}, arrive = null, results = null, limits = { polls: 6, poll: 0, page: 10 } } = {}) {
  const tg = createTelegram({ token: '99:T' }), s = { telegramLog: [] }, hold = { read: null, send: null }, data = auto ? { [REPORT_META]: { telegram: true } } : {}, attachments = structuredClone(entries);
  const calls = { tabs: [], closed: [], download: [], index: [], asked: [], awake: 0, rested: 0 }; let clock = Date.parse('2026-12-27T02:00:00Z'), open = 0;
  const store = { async get(defaults) { return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, key in data ? structuredClone(data[key]) : value])); }, async set(patch) { Object.assign(data, structuredClone(patch)); } };
  const agent = { down: false, files: files || { [uuid(1)]: pdf(30_000, 0x51), [uuid(10)]: pdf(170_000, 0x52) }, async fetch(url) {
    const id = new URL(url).searchParams.get('fileId'); calls.asked.push(id); if (hold.read) await hold.read; if (agent.down) throw new TypeError('Failed to fetch');
    const body = agent.files[id]; return body ? reply(body, body.type ? { type: body.type } : {}) : reply('{"error":"not found"}', { status: 404, type: 'application/json' });
  } };
  const telegram = createTelegramRuntime({ getState: async () => s, save: async (patch) => { Object.assign(s, patch); }, withLock: (fn) => fn(), KEYS: { telegramLog: 'telegramLog' }, fetchImpl: tg.fetch, sleep: async () => {} });
  const reader = createAgentReader({ fetchImpl: (url, init) => agent.fetch(url, init), limits: readerLimits }), cfg = { telegramBotToken: tg.token, telegramChatId: ME, telegramEnabled: false, readOnlyMode: false, ...settings };
  const runtime = createReportsRuntime({ store, withLock: (work) => work(), shared: () => shared, now: () => (clock += 1000), limits,
    tabs: { async create(options) { calls.tabs.push(options); open += 1; return { id: calls.tabs.length }; }, async remove(id) { calls.closed.push(id); open -= 1; } }, waitForTab: async () => {},
    known: async (no) => { if (arrive && open > 0) arrive(attachments, no); return { files: attachments[no]?.files || [], resultAt: attachments[no]?.resultAt || '' }; },
    download: async (payload) => { calls.download.push(payload); const list = results ? results(payload) : payload.files.map((file, i) => ({ ...file, ok: true, bytes: 40_000 + i, filename: `C:\\Users\\An Binh\\Downloads\\GiaoSuCuiBap\\HoSo\\${payload.notifyNo}_${file.fileName}`, downloadId: 100 + calls.download.length * 10 + i, pending: false }));
      return { ok: list.every((item) => item.ok), transport: 'chrome', results: list, downloaded: list.filter((item) => item.ok).length, failed: list.filter((item) => !item.ok) }; },
    show: async () => ({ ok: true }), saveIndex: async (name, url) => { calls.index.push({ name, url }); return { ok: true }; },
    readSettings: async () => cfg, readFile: (id) => reader.read(id), logTelegram: (entry) => telegram.logTelegram(entry), awake: () => { calls.awake += 1; return () => { calls.rested += 1; }; },
    sendDocument: async (...args) => { if (hold.send) await hold.send; return telegram.sendTelegramDocument(...args); } });
  return { runtime, tg, agent, calls, data, attachments, cfg, hold, log: () => s.telegramLog };
}

test('Gửi các tệp của một gói đã tải: báo cáo đánh giá trước, quyết định sau, kèm chú thích; ghi sổ là đã gửi; có nhịp giữ thức', async () => {
  const { runtime, tg, agent, calls, data, log } = bench(); await runtime.fetch(ask);
  const done = await runtime.sendNow({ notifyNo: NO });
  assert.deepEqual([done.ok, done.partial, done.sent, done.total, done.bytes, done.notifyNo, done.failed], [true, undefined, 2, 2, 200_000, NO, []]); assert.equal(done.message, `Đã gửi 2 tệp của ${NO} vào Telegram (0,2 MB).`);
  assert.deepEqual(tg.files.map((file) => [file.chat, file.name, file.mime, file.size, file.replyTo]), [[ME, `${NO}_scan0012.pdf`, 'application/pdf', 170_000, null], [ME, `${NO}_van-ban-so-45.pdf`, 'application/pdf', 30_000, null]]);
  assert.deepEqual([...tg.files[0].bytes.subarray(0, 8)], [...agent.files[uuid(10)].subarray(0, 8)], 'đúng nội dung Agent đưa');
  // Gói đã tải thì chú thích lấy tên gói, chủ đầu tư, đơn vị trúng từ sổ, khỏi phải truyền lại.
  assert.equal(tg.files[0].caption, `📄 Báo cáo đánh giá · ${NO} · tệp 1/2\nGói thầu số 05: Thi công xây dựng kè suối Đạ Tẻh\nChủ đầu tư: Ban Quản lý dự án An Bình\nTrúng thầu: Công ty TNHH Xây lắp An Bình, 12,35 tỷ`);
  assert.match(tg.files[1].caption, new RegExp(`^📑 Quyết định phê duyệt kết quả · ${NO} · tệp 2/2\\n`));
  assert.deepEqual(calls.asked, [uuid(10), uuid(1)], 'mỗi tệp hỏi Agent đúng một lần'); assert.deepEqual([calls.awake, calls.rested], [1, 1]); assert.equal(calls.tabs.length, 0, 'đã biết danh sách tệp thì không mở lại trang');
  assert.deepEqual([data[REPORT_KEY][NO].tele.sent, data[REPORT_KEY][NO].tele.total], [2, 2]); assert.match(data[REPORT_KEY][NO].tele.at, /^2026-12-27T/);
  assert.deepEqual(log().map((entry) => [entry.ok, entry.kind, entry.message]), [[true, 'report', `Đã gửi 2 tệp của ${NO} vào Telegram (0,2 MB).`]], 'một dòng nhật ký cho cả gói, không phải mỗi tệp một dòng');
  const view = await runtime.view({ nos: [NO] }); assert.equal(view.sends[NO].state, 'done'); assert.equal(view.sends[NO].reply.sent, 2); assert.equal(view.reports[NO].tele.sent, 2);
  // Tải lại gói đó: sổ vẫn nhớ là đã gửi.
  const again = await runtime.fetch({ ...ask, again: true }); assert.equal(again.entry.tele.sent, 2); assert.equal(data[REPORT_KEY][NO].tele.sent, 2);
});
test('Gói chưa tải về máy vẫn gửi được; chưa đọc trang kết quả thì mở trang ở tab nền; gửi vào chat khác, trả lời đúng tin đã hỏi', async () => {
  const { runtime, tg, calls, data } = bench({ entries: {}, arrive: (attachments) => Object.assign(attachments, stored(resultPayload())) });
  const done = await runtime.sendNow({ ...ask, chatId: '-1001234567890', replyTo: 41 }); tg.start('-1001234567890');
  assert.equal(done.ok, false, 'bot chưa được thêm vào nhóm: Telegram từ chối'); assert.equal(done.telegramDown, true); assert.match(done.message, /^Chưa gửi được tệp nào của IB2600810005 vào Telegram\. Chat ID sai/); assert.equal(calls.asked.length, 1, 'tệp đầu đã hỏng thì không đọc tệp sau');
  const next = await runtime.sendNow({ ...ask, chatId: '-1001234567890', replyTo: 41 });
  assert.equal(next.ok, true); assert.deepEqual(tg.files.map((file) => [file.chat, file.replyTo]), [['-1001234567890', 41], ['-1001234567890', 41]]); assert.match(tg.files[0].caption, /Gói thầu số 05: Thi công xây dựng kè suối Đạ Tẻh/);
  assert.deepEqual([calls.tabs.length, calls.closed.length, calls.tabs[0].url, calls.tabs[0].active], [1, 1, ask.detailUrl, false]); assert.equal(calls.download.length, 0, 'gửi không kéo theo việc tải về máy'); assert.equal(data[REPORT_KEY], undefined, 'chưa tải thì sổ không ghi gì');
});
test('Agent tắt: dừng ngay ở tệp đầu, không gọi Telegram; nhịp giữ thức vẫn dừng', async () => {
  const { runtime, tg, agent, calls, log } = bench(); agent.down = true;
  const done = await runtime.sendNow(ask);
  assert.deepEqual([done.ok, done.code, done.agentDown, done.sent, done.total], [false, 'AGENT_DOWN', true, 0, 2]); assert.equal(done.message, `Chưa gửi được tệp nào của ${NO} vào Telegram. ${AGENT_MISSING_MESSAGE}`);
  assert.equal(calls.asked.length, 1); assert.equal(tg.calls.filter((call) => call.method === 'sendDocument').length, 0); assert.deepEqual([calls.awake, calls.rested], [1, 1]); assert.equal(log()[0].ok, false);
});
test('Một tệp quá nặng, mã tệp đã cũ, hoặc Agent chỉ sang địa chỉ khác thì bỏ qua tệp đó, tệp còn lại vẫn gửi', async () => {
  const big = bench({ readerLimits: { bytes: 100_000 } }), done = await big.runtime.sendNow(ask);
  assert.deepEqual([done.ok, done.partial, done.sent, done.total], [true, true, 1, 2]); assert.deepEqual(done.failed.map((one) => [one.file, one.code]), [['scan0012.pdf', 'TOO_BIG']]);
  assert.match(done.message, /^Đã gửi 1\/2 tệp của IB2600810005 vào Telegram \(30 KB\)\. “scan0012\.pdf”: Tệp nặng/); assert.deepEqual(big.tg.files.map((file) => file.name), [`${NO}_van-ban-so-45.pdf`]);
  const stale = bench({ files: { [uuid(1)]: pdf(30_000) } }), gone = await stale.runtime.sendNow(ask);
  assert.deepEqual([gone.ok, gone.partial, gone.sent], [true, true, 1]); assert.equal(gone.failed[0].code, 'AGENT_NO_FILE'); assert.match(gone.message, /“scan0012\.pdf”: Phần mềm hỗ trợ e-GP không trả được tệp \(HTTP 404\)/);
  // Agent chỉ sang địa chỉ khác cho một tệp: bỏ qua tệp đó; không coi là Agent tắt, nên tệp sau vẫn được hỏi và gửi.
  const moved = bench(), real = moved.agent.fetch; moved.agent.fetch = async (url, init) => (new URL(url).searchParams.get('fileId') === uuid(10) ? { type: 'opaqueredirect', status: 0, ok: false, headers: new Headers(), body: null } : real(url, init));
  const turned = await moved.runtime.sendNow(ask);
  assert.deepEqual([turned.ok, turned.partial, turned.sent, turned.agentDown], [true, true, 1, undefined]); assert.equal(turned.failed[0].code, 'AGENT_REDIRECT'); assert.match(turned.message, /“scan0012\.pdf”: Phần mềm hỗ trợ e-GP không đưa tệp mà chỉ sang một địa chỉ khác\./);
  assert.deepEqual(moved.tg.files.map((file) => file.name), [`${NO}_van-ban-so-45.pdf`]);
  const none = bench({ files: {} }), nothing = await none.runtime.sendNow(ask);
  assert.deepEqual([nothing.ok, nothing.code, nothing.sent], [false, 'AGENT_NO_FILE', 0]); assert.match(nothing.message, /Còn 1 tệp khác cũng chưa gửi được\.$/); assert.equal(none.calls.asked.length, 2, 'lỗi của riêng từng tệp thì vẫn thử tệp sau');
});
test('Telegram không tới được: dừng, không đọc tệp thứ hai; Telegram chê riêng một tệp thì thử tệp sau', async () => {
  const blocked = bench(); blocked.tg.setMode('blocked'); const done = await blocked.runtime.sendNow(ask);
  assert.deepEqual([done.ok, done.code, done.telegramDown, done.reason, done.sent], [false, 'TELEGRAM', true, 'blocked', 0]); assert.equal(done.message, `Chưa gửi được tệp nào của ${NO} vào Telegram. Mạng của máy này không tới được Telegram.`); assert.equal(blocked.calls.asked.length, 1);
  const picky = bench(); picky.tg.failNext('sendDocument', 413, 'Request Entity Too Large'); const part = await picky.runtime.sendNow(ask);
  assert.deepEqual([part.ok, part.partial, part.sent, part.telegramDown], [true, true, 1, undefined]); assert.deepEqual(part.failed.map((one) => one.code), ['TOO_BIG']); assert.equal(picky.calls.asked.length, 2);
  const kicked = bench(); await kicked.runtime.sendNow(ask); kicked.tg.failNext('sendDocument', 403, 'Forbidden: bot was blocked by the user'); const no = await kicked.runtime.sendNow(ask);
  assert.deepEqual([no.ok, no.telegramDown, no.reason], [false, true, '']); assert.match(no.message, /Bạn đã chặn bot này trong Telegram/);
});
test('Chưa nối Telegram, đang khoá chỉnh sửa, iPad, thiếu mã gói: trả lời ngay, không đụng tới Agent', async () => {
  const unlinked = bench({ settings: { telegramChatId: '' } });
  assert.deepEqual(await unlinked.runtime.sendNow(ask), { ok: false, code: 'NO_TELEGRAM', needsSetup: true, notifyNo: NO, message: NO_TELEGRAM_TEXT }); assert.deepEqual(await unlinked.runtime.send(ask), { ok: false, code: 'NO_TELEGRAM', needsSetup: true, notifyNo: NO, message: NO_TELEGRAM_TEXT });
  const locked = bench({ settings: { readOnlyMode: true } }); assert.deepEqual([(await locked.runtime.send(ask)).code, (await locked.runtime.sendNow(ask)).code], ['LOCKED', 'LOCKED']);
  const ipad = bench({ shared: true }); assert.deepEqual(await ipad.runtime.send(ask), { ok: false, code: 'NO_AGENT', notifyNo: NO, message: NO_SEND_TEXT }); assert.match(NO_SEND_TEXT, /Bấm Gửi tệp Telegram trong Cùi Bắp trên máy tính/);
  const pad = await ipad.runtime.fetch(ask); assert.deepEqual([pad.code, pad.message, pad.command], ['NO_AGENT', NO_AGENT_TEXT, `/baocao ${NO}`], 'iPad bấm tải: kèm dòng lệnh nhắn cho bot');
  assert.deepEqual((await ipad.runtime.view({ nos: [NO] })).telegram, { auto: false, ready: false });
  for (const one of [unlinked, locked, ipad]) { assert.equal(one.calls.asked.length, 0); assert.equal(one.calls.awake, 0); assert.equal(one.tg.calls.length, 0); }
  const fine = bench(); assert.equal((await fine.runtime.send({ notifyNo: 'rác' })).code, 'NO_PACK'); assert.equal((await fine.runtime.sendNow({})).code, 'NO_PACK');
  // Thiếu bộ đọc Agent (bản dựng không có phần này) thì nói vậy, không ném lỗi.
  const bare = createReportsRuntime({ store: { get: async (d) => d, set: async () => {} }, withLock: (work) => work(), tabs: {}, waitForTab: async () => {}, known: async () => ({ files: [] }), download: async () => ({}), show: async () => ({}), readSettings: async () => ({ telegramBotToken: 'a', telegramChatId: '1' }) });
  assert.equal((await bare.send(ask)).code, 'UNSUPPORTED');
});
test('Trang kết quả chưa đăng tệp, e-GP im lặng, hoặc gói chưa có đường dẫn: nói đúng lý do, không gửi gì', async () => {
  const empty = bench({ entries: stored(resultPayload({ reports: [], decision: '' })) }), none = await empty.runtime.sendNow({ notifyNo: NO });
  assert.deepEqual([none.ok, none.code, none.answered], [false, 'NO_FILES', true]); assert.match(none.message, /chưa có đường dẫn trang kết quả|chủ đầu tư chưa đăng/);
  const silent = bench({ entries: {} }), quiet = await silent.runtime.sendNow(ask); assert.deepEqual([quiet.code, quiet.answered], ['NO_FILES', false]); assert.match(quiet.message, /e-GP chưa trả lời khi mở trang kết quả/); assert.equal(silent.calls.tabs.length, 1);
  const lost = bench({ entries: {} }), blank = await lost.runtime.sendNow({ notifyNo: NO }); assert.match(blank.message, /chưa có đường dẫn trang kết quả trên e-GP/); assert.equal(lost.calls.tabs.length, 0);
  for (const one of [empty, silent, lost]) { assert.equal(one.tg.files.length, 0); assert.deepEqual([one.calls.awake, one.calls.rested], [1, 1]); }
});
test('Trang bấm Gửi Telegram: lệnh được trả lời ngay, việc gửi chạy ở nền; trang hỏi được đang tới tệp nào; bấm lần nữa trong lúc gửi thì không gửi trùng', async () => {
  const { runtime, tg, hold, calls } = bench(); let letRead, letSend; hold.read = new Promise((resolve) => { letRead = resolve; }); hold.send = new Promise((resolve) => { letSend = resolve; });
  const stateOf = async () => (await runtime.view({ nos: [NO] })).sends[NO];
  assert.equal(await stateOf(), undefined);
  assert.deepEqual(await runtime.send(ask), { ok: true, sending: true, notifyNo: NO });
  await until(async () => (await stateOf())?.state === 'reading', 'đang lấy tệp từ Agent'); let state = await stateOf();
  assert.deepEqual([state.index, state.total, state.file, state.reply], [1, 2, 'scan0012.pdf', null]); assert.equal(sendingText(state), 'Đang lấy tệp 1/2 từ phần mềm hỗ trợ e-GP để gửi Telegram: scan0012.pdf');
  assert.deepEqual(await runtime.send(ask), { ok: true, sending: true, already: true, notifyNo: NO }, 'đang gửi thì không xếp thêm lượt nữa');
  letRead(); hold.read = null; await until(async () => (await stateOf())?.state === 'sending', 'đang gửi lên Telegram'); state = await stateOf();
  assert.deepEqual([state.index, state.total, state.size], [1, 2, 170_000]); assert.equal(sendingText(state), 'Đang gửi tệp 1/2 vào Telegram (0,2 MB): scan0012.pdf'); assert.equal(tg.files.length, 0);
  letSend(); hold.send = null; await until(async () => (await stateOf())?.state === 'done', 'gửi xong'); state = await stateOf();
  assert.deepEqual([state.reply.ok, state.reply.sent, tg.files.length], [true, 2, 2]); assert.deepEqual([calls.awake, calls.rested], [1, 1]);
  assert.equal((await runtime.send(ask)).already, undefined, 'xong rồi thì bấm gửi lại được'); await until(async () => tg.files.length === 4, 'gửi lại');
  assert.equal(sendingText(), 'Đang chờ tới lượt gửi vào Telegram.'); assert.equal(sendingText({ state: 'listing' }), 'Đang xem danh sách tệp của gói để gửi Telegram.');
});
test('Hai gói bấm gửi liền nhau thì gửi lần lượt: xong tệp của gói trước mới tới gói sau', async () => {
  const entries = { ...stored(resultPayload()), ...stored(resultPayload({ base: 100, reports: ['bao-cao-2.pdf'], decision: 'quyet-dinh-2.pdf' }), NO2) };
  const { runtime, tg } = bench({ entries, files: { [uuid(1)]: pdf(30_000), [uuid(10)]: pdf(170_000), [uuid(101)]: pdf(20_000), [uuid(110)]: pdf(60_000) } });
  const [a, b] = await Promise.all([runtime.sendNow({ notifyNo: NO }), runtime.sendNow({ notifyNo: NO2 })]);
  assert.deepEqual([a.sent, b.sent], [2, 2]); assert.deepEqual(tg.files.map((file) => file.name), [`${NO}_scan0012.pdf`, `${NO}_van-ban-so-45.pdf`, `${NO2}_bao-cao-2.pdf`, `${NO2}_quyet-dinh-2.pdf`]);
});
test('Ô "tải xong gửi luôn": nhớ qua các lần tải; tải xong thì gửi ở nền; chưa nối Telegram thì vẫn tải, nói rõ còn thiếu gì; tải cả loạt tắt riêng được', async () => {
  const { runtime, tg, data } = bench();
  assert.deepEqual((await runtime.view({ nos: [] })).telegram, { auto: false, ready: true });
  const off = await runtime.fetch(ask); assert.deepEqual([off.ok, off.sending, off.telegram], [true, undefined, undefined]); await pause(20); assert.equal(tg.files.length, 0, 'chưa đánh dấu thì tải xong không gửi gì');
  assert.deepEqual(await runtime.options({ telegram: true }), { ok: true, telegram: { auto: true, ready: true } });
  const on = await runtime.fetch({ ...ask, again: true }); assert.deepEqual([on.ok, on.sending], [true, true]); assert.match(on.message, /^Đã tải 2\/2 tệp/);
  await until(async () => (await runtime.view({ nos: [NO] })).sends[NO]?.state === 'done', 'gửi sau khi tải'); assert.equal(tg.files.length, 2);
  assert.deepEqual([data[REPORT_META].telegram, typeof data[REPORT_META].folder], [true, 'string'], 'lượt tải ghi thư mục mà không xoá mất lựa chọn'); assert.equal((await runtime.view({ nos: [] })).telegram.auto, true);
  const skip = await runtime.fetch({ ...ask, again: true, telegram: false }); assert.equal(skip.sending, undefined); await pause(20); assert.equal(tg.files.length, 2, 'trang bảo đừng gửi (Telegram vừa hỏng ở gói trước) thì không gửi');
  assert.deepEqual(await runtime.options({ telegram: false }), { ok: true, telegram: { auto: false, ready: true } }); assert.equal((await runtime.fetch({ ...ask, again: true })).sending, undefined);
  assert.deepEqual(await runtime.options({}), { ok: true, telegram: { auto: false, ready: true } }, 'hỏi không kèm lựa chọn thì chỉ đọc');
  // Chưa nối Telegram: vẫn nhớ lựa chọn, vẫn tải, và nói còn thiếu gì.
  const bare = bench({ settings: { telegramBotToken: '' } }), set = await bare.runtime.options({ telegram: true });
  assert.deepEqual([set.ok, set.telegram, set.needsSetup, set.code], [true, { auto: true, ready: false }, true, 'NO_TELEGRAM']); assert.match(set.message, /^Đã ghi nhớ, nhưng chưa gửi được: Chưa nối Telegram\./);
  const got = await bare.runtime.fetch(ask); assert.deepEqual([got.ok, got.downloaded, got.sending, got.telegram], [true, 2, undefined, { ok: false, code: 'NO_TELEGRAM', needsSetup: true, message: NO_TELEGRAM_TEXT }]);
  // Mở trang lần sau: ô vẫn được đánh dấu.
  assert.deepEqual((await bench({ auto: true }).runtime.view({ nos: [] })).telegram, { auto: true, ready: true });
  // Tải hỏng hết thì không gửi gì.
  const broke = bench({ auto: true, results: (payload) => payload.files.map((file) => ({ ...file, ok: false, code: 'DISK', message: 'Không ghi được tệp xuống đĩa.' })) }), bad = await broke.runtime.fetch(ask);
  assert.deepEqual([bad.ok, bad.sending], [false, undefined]); await pause(20); assert.equal(broke.tg.files.length, 0);
});
test('Lệnh tải từ Telegram báo cho bộ tải biết không có ai ở máy; Chrome hỏi chỗ lưu thì huỷ lượt tải ngay chứ không chờ hai phút', async () => {
  const { runtime, calls } = bench(); await runtime.fetch({ ...ask, unattended: true, telegram: false }); assert.equal(calls.download[0].unattended, true); await runtime.fetch({ ...ask, again: true }); assert.equal('unattended' in calls.download[1], false);
  const log = { cancel: [], erase: [], download: [] }; let seq = 0;
  const downloads = { async download(options) { log.download.push(options.filename); return ++seq; }, async search({ id }) { return [{ id, state: 'in_progress', filename: '', bytesReceived: 5000 }]; }, async cancel(id) { log.cancel.push(id); }, async erase({ id }) { log.erase.push(id); } };
  const chrome = createChromeAgent({ downloads, wait: async () => {}, limits: { poll: 0, ask: 0 } });
  const got = await chrome.downloadAttachments({ notifyNo: NO, unattended: true, files: [{ fileId: uuid(10), fileName: 'scan0012.pdf', kind: 'BCDG' }, { fileId: uuid(1), fileName: 'van-ban-so-45.pdf', kind: 'QD' }] });
  assert.deepEqual([got.ok, got.downloaded, got.prompted], [false, 0, true]); assert.deepEqual(got.results.map((item) => item.code), ['ASKING', 'SKIPPED']); assert.match(got.results[0].message, /không có ai ở máy để bấm Lưu/);
  assert.deepEqual([log.cancel, log.erase, log.download.length], [[1], [1], 1], 'huỷ lượt đang treo, không bật thêm hộp cho tệp sau');
});

/* ------------------------------------------------------------------ nhắn cho bot --- */
test('Bot hiểu lệnh xin báo cáo: /baocao kèm mã, câu thường có mã; thiếu mã thì câu thường vẫn là điều cần tìm', () => {
  const me = { username: 'ThauGiaBot' };
  for (const text of [`/baocao ${NO}`, `/bc ${NO.toLowerCase()} nhé`, `/bcdg@ThauGiaBot gói ${NO}`, `báo cáo đánh giá ${NO}`, `gửi báo cáo ${NO}`, `tải bcđg gói ${NO} giúp`, `xin file báo cáo đánh giá gói ${NO}`, `gửi cho anh báo cáo đánh giá ${NO}`]) assert.deepEqual(readMessage(text, me), { cmd: 'reports', code: NO }, text);
  assert.deepEqual(readMessage('/baocao', me), { cmd: 'reports', code: '' }); assert.deepEqual(readMessage('/baocao PL2600110003', me), { cmd: 'reports', code: '' }, 'mã kế hoạch không phải mã gói');
  assert.equal(readMessage('báo cáo đánh giá tác động môi trường hồ chứa', me).cmd, 'search', 'tên một gói tư vấn, không phải lệnh');
  assert.equal(readMessage(NO, me).cmd, 'search', 'dán riêng mã thì vẫn là tìm gói'); assert.equal(readMessage(`gói ${NO} có báo cáo đánh giá chưa`, me).cmd, 'search');
  assert.equal(readMessage(`báo cáo đánh giá ${NO}`, { ...me, group: true }), null, 'trong nhóm chỉ nhận lệnh có dấu /'); assert.deepEqual(readMessage(`/baocao ${NO}`, { ...me, group: true }), { cmd: 'reports', code: NO });
  assert.equal(readMessage(`/baocao@BotKhac ${NO}`, me), null);
  assert.ok(BOT_COMMANDS.some((one) => one.command === 'baocao')); assert.ok(BOT_COMMANDS.every((one) => /^[a-z0-9_]{1,32}$/.test(one.command) && one.description.length >= 1 && one.description.length <= 256));
  assert.match(helpText({}), /\/baocao IB2600123456: gửi tệp báo cáo đánh giá của gói đã có kết quả/);
});

/* ------------------------------------------------------------------ nối vào phần mềm --- */
test('Nền: thêm đúng một quyền với cổng của Agent; chỉ một tệp gọi fetch tới Agent; gửi tệp có nhịp giữ thức; đang khoá thì không gửi', () => {
  const bg = read('background.js'), manifest = JSON.parse(read('manifest.json'));
  assert.deepEqual(manifest.host_permissions, ['https://muasamcong.mof.gov.vn/*', 'https://muasamcong.mpi.gov.vn/*', 'https://api.telegram.org/*', 'http://localhost:1234/*']);
  assert.match(bg, /const agentReader=createAgentReader\(\);/); assert.match(bg, /function keepAwake\(\)\{\s*const beat=setInterval\(\(\)=>\{try\{chrome\.runtime\.getPlatformInfo\?\.\(/);
  assert.match(bg, /readSettings,readFile:id=>agentReader\.read\(id\),sendDocument:\(\.\.\.a\)=>telegramRuntime\.sendTelegramDocument\(\.\.\.a\),logTelegram:entry=>telegramRuntime\.logTelegram\(entry\),awake:keepAwake\}\);/);
  assert.match(bg, /WRITE_TYPES=new Set\(\[[^\]]*'SEND_REPORTS','REPORTS_OPTIONS'/); assert.match(bg, /reports:\{fetch:payload=>reportsRuntime\.fetch\(payload\),sendNow:payload=>reportsRuntime\.sendNow\(payload\)/);
  // Cả tiện ích chỉ có lib/agent-file.js đọc nội dung tệp của Agent; lib/chrome-agent.js vẫn chỉ nhờ Chrome tải.
  const libs = fs.readdirSync(new URL('../GiaoSuCuiBap/lib/', import.meta.url)).filter((name) => name.endsWith('.js')), users = libs.filter((name) => /agentDownloadUrl\(/.test(read(`lib/${name}`)) && name !== 'attachments.js').sort();
  assert.deepEqual(users, ['agent-file.js', 'chrome-agent.js']); assert.doesNotMatch(read('lib/chrome-agent.js'), /\bfetch\(/); assert.equal((read('lib/agent-file.js').match(/fetchImpl\(/g) || []).length, 1, 'bộ đọc Agent gọi mạng đúng một chỗ');
  // Địa chỉ nội bộ duy nhất có trong mã chạy là cổng 1234 của Agent, khai ở một chỗ (lib/attachments.js).
  const code = (file) => read(file).replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, ''), local = /https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\]|0\.0\.0\.0)[^'"`\s]*/g;
  const found = [...libs.map((name) => `lib/${name}`), 'background.js', 'discover.js', 'content.js', 'page-hook.js', 'options.js'].flatMap((file) => (code(file).match(local) || []).map((url) => `${file} ${url}`));
  assert.deepEqual(found, ['lib/attachments.js http://localhost:1234']);
});
test('Gói đã gửi: bấm lần đầu chỉ nhắc; bấm đúp theo thói quen không thành gửi lại; chờ hơn một giây rồi bấm mới gửi lại; dòng báo khác chen vào thì lần sau lại nhắc', () => {
  assert.equal(REMIND_MS, 1200);
  assert.deepEqual([resendStep(0, 5000), resendStep(undefined, 5000), resendStep(5000, 5150), resendStep(5000, 6199), resendStep(5000, 6200), resendStep(5000, 90_000)], ['remind', 'remind', 'ignore', 'ignore', 'send', 'send']);
  const panel = read('lib/reports-panel.js');
  // Lời nhắc sống cùng dòng báo đang hiện (không có sổ riêng nhớ "đã nhắc"): dòng báo nào khác thay vào cũng làm mất dấu, nên lần bấm sau lại được nhắc.
  // Giữa các dòng dùng \s+ chứ không dùng \n: trên Windows tệp được lấy về với kiểu xuống dòng CRLF.
  assert.match(panel, /const step = resendStep\(notes\.get\(pack\.no\)\?\.remind, now\(\)\);\s+if \(step === 'ignore'\) return null;\s+if \(step === 'remind'\) \{ notes\.set\(pack\.no, \{ text: `Đã gửi [^`]+Bấm nút lần nữa nếu muốn gửi lại\.`, tone: 'info', remind: now\(\) \}\); patch\(pack\); return null; \}/);
  assert.equal((panel.match(/remind:/g) || []).length, 1, 'chỉ lời nhắc mới mang dấu remind'); assert.doesNotMatch(panel, /\bagain\.(?:add|has|delete)\(/);
});
test('Trang tìm: gói đã tải có nút Gửi tệp Telegram, gửi rồi thì bấm hai lần mới gửi lại; có ô "tải xong gửi luôn"; trang chính sách bảo mật nói rõ việc gửi tệp', () => {
  const html = read('discover.html'), page = read('discover.js'), panel = read('lib/reports-panel.js'), privacy = read('privacy.html');
  assert.match(html, /<label id="reports-tele" class="dc-auto" hidden><input id="reports-auto" type="checkbox"><span>Tải báo cáo xong thì gửi luôn tệp vào Telegram<\/span><\/label>/);
  assert.match(page, /auto: \$\('reports-auto'\)/); assert.match(page, /'report-send': \(one\) => REPORTS\.post\(reportOf\(one\)\)/); assert.match(page, /'report-copy': \(one, button\) => REPORTS\.copy\(button\)/);
  assert.match(panel, /actButton\('report-send', 'send', 'Gửi tệp Telegram'/); assert.match(panel, /actButton\('report-send', 'check', 'Đã gửi Telegram'/); assert.match(panel, /Bấm nút lần nữa nếu muốn gửi lại\./); assert.match(panel, /send\('SEND_REPORTS', about\(pack\)\)/); assert.match(panel, /send\('REPORTS_OPTIONS', \{ telegram: Boolean\(on\) \}\)/);
  assert.match(privacy, /localhost:1234/); assert.match(privacy, /gửi (?:các )?tệp (?:đó|báo cáo)[^<]*Telegram/i);
});
