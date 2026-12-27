/* ============================================================================
 *  4.32.0 — TẢI BÁO CÁO ĐÁNH GIÁ VỀ MÁY TÍNH, XEM TRÊN iPAD QUA THƯ MỤC ĐÁM MÂY
 *
 *  Người dùng (27/12/2026): "mục đích của mình là tải được các biên bản kết quả để mình gửi xem và rút kinh nghiệm về lập hồ sơ dự thầu… bạn hãy viết cho mình để mình tải trên
 *  máy tính cũng được và gửi trên đám mây cho mình".
 *
 *  Bài này kiểm phần tính toán và phần chạy ở nền bằng đồ giả (chrome.downloads giả, tab giả): nhận đúng tệp của trang kết quả, tải bằng Chrome khi chưa có cầu nối, đọc đúng
 *  từng kiểu hỏng, ghi sổ và bảng kê. Chrome thật với Agent giả nằm ở tools/test/bao-cao-danh-gia.mjs. Chưa có bài nào chạy với Agent thật của e-GP.
 *  Mọi mã gói, mã tệp, tên đơn vị ở đây là bịa.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { extractAttachments, classifyAttachment, resultFiles, isResultField, carriesResult, mergeAttachments, agentDownloadUrl, RESULT_STEP } from '../GiaoSuCuiBap/lib/attachments.js';
import { createChromeAgent, chromeName, plainName, whyInterrupted, folderOf, DOWNLOAD_FOLDER, ASK_ADVICE } from '../GiaoSuCuiBap/lib/chrome-agent.js';
import { createReportsRuntime, indexBook, INDEX_NAME, REPORT_KEY, REPORTS_KEPT, NO_AGENT_TEXT } from '../GiaoSuCuiBap/lib/runtime-reports.js';
import { reportsHandlers } from '../GiaoSuCuiBap/lib/handlers/reports.js';
import { packageCard, actButton } from '../GiaoSuCuiBap/lib/packages-view.js';
import { buildXlsx, XLSX_MIME } from '../GiaoSuCuiBap/lib/xlsx.js';

const read = (name) => fs.readFileSync(new URL(`../GiaoSuCuiBap/${name}`, import.meta.url), 'utf8');
const uuid = (n) => `12345678-1234-4234-8234-${String(n).padStart(12, '0')}`;
const NO = 'IB2600810005', EGP = 'https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?step=kqlcnt&notifyNo=';
/** Câu trả lời của trang kết quả, đúng hai tên trường đã thấy ở e-GP thật; tên tệp do chủ đầu tư tự đặt. */
const resultPayload = ({ reports = ['scan0012.pdf'], decision = 'van-ban-so-45.pdf', extra = {} } = {}) => ({ id: uuid(900), notifyNo: NO, bidName: 'Gói thầu số 05: Thi công xây dựng',
  ...(decision ? { decisionFileId: uuid(1), decisionFileName: decision } : {}), evalReportFileInfo: reports.length ? JSON.stringify(reports.map((fileName, i) => ({ fileId: uuid(10 + i), fileName }))) : null, ...extra });
const hsmtPayload = () => ({ data: { fileList: [{ fileId: uuid(50), fileName: 'Chương III - Tiêu chuẩn đánh giá E-HSDT.pdf' }, { fileId: uuid(51), fileName: 'QĐ phê duyệt E-HSMT.pdf' }, { fileId: uuid(52), fileName: 'Bản vẽ thi công.zip' }] } });

/* ------------------------------------------------------------------ nhận đúng tệp của trang kết quả --- */
test('Báo cáo đánh giá nhận theo TRƯỜNG e-GP chở nó, không theo tên tệp do chủ đầu tư tự đặt', () => {
  const files = extractAttachments(resultPayload({ reports: ['scan0012.pdf', 'BC tổ chuyên gia.docx'] }));
  assert.deepEqual(files.map((file) => [file.fileName, file.kind]), [['van-ban-so-45.pdf', 'QD'], ['scan0012.pdf', 'BCDG'], ['BC tổ chuyên gia.docx', 'BCDG']]);
  assert.ok(files.every((file) => file.step === RESULT_STEP), 'mọi tệp trong câu trả lời của trang kết quả đều mang dấu của bước kết quả');
  assert.equal(files.some((file) => file.fileId === uuid(900)), false, 'mã bản ghi kết quả không bị nhận nhầm thành mã tệp');
  assert.equal(classifyAttachment('scan0012.pdf', 'file').kind, 'KHAC', 'cùng tên tệp đó mà không biết thuộc trường nào thì không dám gọi là báo cáo');
  assert.equal(isResultField('evalReportFileInfo'), true); assert.equal(isResultField('decision'), true); assert.equal(isResultField('file'), false);
});
test('Tệp hồ sơ mời thầu của cùng gói không lẫn vào tệp kết quả, dù tên giống báo cáo đánh giá', () => {
  const hsmt = extractAttachments(hsmtPayload());
  assert.equal(hsmt.find((file) => /Chương III/.test(file.fileName)).kind, 'BCDG', 'nhìn tên thì cách phân loại cũ vẫn gọi đây là báo cáo đánh giá: đúng cái bẫy cần tránh');
  assert.ok(hsmt.every((file) => !file.step));
  const all = mergeAttachments(hsmt, extractAttachments(resultPayload()));
  assert.deepEqual(resultFiles(all).map((file) => file.fileName).sort(), ['scan0012.pdf', 'van-ban-so-45.pdf']);
  assert.deepEqual(resultFiles(hsmt), [], 'chưa mở trang kết quả thì chưa có tệp kết quả nào');
});
test('Tệp khác đi cùng câu trả lời kết quả (văn bản huỷ thầu…) cũng thuộc trang kết quả; danh sách lưu từ bản cũ nhận theo tên trường', () => {
  const files = extractAttachments(resultPayload({ extra: { cancelFileAttachId: uuid(3), cancelFileAttachName: 'thong-bao.pdf' } }));
  assert.equal(files.find((file) => file.fileName === 'thong-bao.pdf').step, RESULT_STEP);
  const old = [{ fileId: uuid(1), fileName: 'IB2600810005_QuyetDinhPheDuyetKQLCNT.pdf', kind: 'QD', sourceLabel: 'decision' }, { fileId: uuid(60), fileName: 'E-HSMT.pdf', kind: 'HSMT', sourceLabel: 'file' }];
  assert.deepEqual(resultFiles(old).map((file) => file.fileId), [uuid(1)]);
  assert.deepEqual(resultFiles(null), []);
});
test('Nhận ra câu trả lời của trang kết quả kể cả khi chủ đầu tư chưa đăng tệp nào', () => {
  assert.equal(carriesResult(resultPayload()), true);
  assert.equal(carriesResult({ data: { id: uuid(900), decisionFileId: null, decisionFileName: null, evalReportFileInfo: null } }), true, 'trường có mặt nhưng rỗng: trang đã trả lời, chỉ là chưa đăng tệp');
  assert.deepEqual(extractAttachments({ decisionFileId: null, decisionFileName: null, evalReportFileInfo: null }), []);
  assert.equal(carriesResult(hsmtPayload()), false); assert.equal(carriesResult(null), false); assert.equal(carriesResult('evalReportFileInfo'), false); assert.equal(carriesResult([{ a: [{ evalReportFileInfo: '[]' }] }]), true);
});

/* ------------------------------------------------------------------ chrome.downloads giả --- */
/** `plan(options, lần thứ)`: trả các trạng thái lần lượt của lượt tải (cái cuối giữ nguyên), hoặc một Error để Chrome từ chối. */
function fakeDownloads(plan) {
  const items = new Map(), calls = { download: [], erase: [], removeFile: [], show: [], folder: 0 }; let seq = 0;
  return { calls, items,
    async download(options) { calls.download.push(options); const steps = plan(options, calls.download.length); if (steps instanceof Error) throw steps; const id = ++seq; items.set(id, [...steps]); return id; },
    async search({ id }) { const steps = items.get(id); if (!steps) return []; return [{ id, ...(steps.length > 1 ? steps.shift() : steps[0]) }]; },
    async erase({ id }) { calls.erase.push(id); items.delete(id); return [id]; }, async removeFile(id) { calls.removeFile.push(id); },
    show(id) { calls.show.push(id); }, showDefaultFolder() { calls.folder += 1; } };
}
const done = (name, extra = {}) => ({ state: 'complete', fileSize: 48_213, mime: 'application/pdf', filename: `C:\\Users\\An Binh\\Downloads\\GiaoSuCuiBap\\HoSo\\${name}`, danger: 'safe', exists: true, ...extra });
const nameOf = (options) => options.filename.split('/').pop();
const agent = (plan, limits = { poll: 0 }) => { const downloads = fakeDownloads(plan); return { downloads, agent: createChromeAgent({ downloads, wait: async () => {}, limits }) }; };
const two = [{ fileId: uuid(1), fileName: 'van-ban-so-45.pdf', kind: 'QD' }, { fileId: uuid(10), fileName: 'scan0012.pdf', kind: 'BCDG' }];

test('Chrome tải đúng địa chỉ Agent của e-GP, vào thư mục chung với cầu nối, không hỏi chỗ lưu', async () => {
  const { downloads, agent: chrome } = agent((options) => [{ state: 'in_progress' }, { state: 'in_progress' }, done(nameOf(options))]);
  const got = await chrome.downloadAttachments({ notifyNo: NO, files: two });
  assert.equal(got.ok, true); assert.equal(got.downloaded, 2); assert.equal(got.transport, 'chrome');
  assert.equal(got.folder, 'C:\\Users\\An Binh\\Downloads\\GiaoSuCuiBap\\HoSo');
  assert.deepEqual(downloads.calls.download.map((options) => options.url), two.map((file) => agentDownloadUrl(file.fileId)));
  assert.ok(downloads.calls.download.every((options) => options.url.startsWith('http://localhost:1234/api/download/file/browser/public?fileId=')), 'chỉ gọi đúng địa chỉ mà trang e-GP vẫn gọi khi người dùng bấm tên tệp');
  assert.deepEqual(downloads.calls.download.map((options) => options.filename), [`${DOWNLOAD_FOLDER}/${NO}_van-ban-so-45.pdf`, `${DOWNLOAD_FOLDER}/${NO}_scan0012.pdf`]);
  assert.equal(DOWNLOAD_FOLDER, 'GiaoSuCuiBap/HoSo', 'trùng thư mục mặc định của cầu nối (native-agent/NativeHost.cs)');
  assert.ok(downloads.calls.download.every((options) => options.saveAs === false && options.conflictAction === 'overwrite'));
  assert.deepEqual(got.results.map((item) => [item.ok, item.bytes, item.kind, Number.isInteger(item.downloadId), item.pending]), [[true, 48_213, 'QD', true, false], [true, 48_213, 'BCDG', true, false]]);
});
test('Agent không chạy: báo đúng chỗ hỏng kèm mã của Chrome, thôi các tệp còn lại, không để lại dòng lỗi trong danh sách tải xuống', async () => {
  const { downloads, agent: chrome } = agent(() => [{ state: 'interrupted', error: 'NETWORK_FAILED' }]);
  const got = await chrome.downloadAttachments({ notifyNo: NO, files: [...two, { fileId: uuid(11), fileName: 'phu-luc.pdf' }] });
  assert.equal(got.ok, false); assert.equal(got.downloaded, 0); assert.equal(downloads.calls.download.length, 1, 'tệp đầu đã không tới được Agent thì không thử hai tệp sau');
  assert.deepEqual(got.results.map((item) => item.code), ['AGENT_UNREACHABLE', 'SKIPPED', 'SKIPPED']);
  assert.match(got.failed[0].message, /localhost:1234/); assert.match(got.failed[0].message, /NETWORK_FAILED/);
  assert.deepEqual(downloads.calls.erase, [1]);
});
test('Agent trả trang báo lỗi thay cho tệp: xoá ngay, không tính là đã tải', async () => {
  for (const bad of [{ mime: 'text/html', fileSize: 5120 }, { mime: 'application/json', fileSize: 900 }, { mime: 'application/pdf', fileSize: 0 }, { mime: 'application/pdf', fileSize: 120 }]) {
    const { downloads, agent: chrome } = agent((options) => [done(nameOf(options), bad)]);
    const got = await chrome.downloadAttachments({ notifyNo: NO, files: two.slice(0, 1) });
    assert.equal(got.ok, false); assert.equal(got.results[0].code, 'NOT_A_FILE'); assert.match(got.results[0].message, new RegExp(`${bad.fileSize} byte`));
    assert.deepEqual(downloads.calls.removeFile, [1]); assert.deepEqual(downloads.calls.erase, [1]);
  }
});
test('Mỗi kiểu Chrome ngắt lượt tải được gọi đúng tên; tệp hỏng không kéo tệp khác hỏng theo', async () => {
  const cases = { SERVER_FORBIDDEN: 'AGENT_REFUSED', SERVER_UNAUTHORIZED: 'AGENT_REFUSED', SERVER_BAD_CONTENT: 'AGENT_NO_FILE', SERVER_FAILED: 'AGENT_NO_FILE', NETWORK_TIMEOUT: 'AGENT_UNREACHABLE', USER_CANCELED: 'CANCELLED', FILE_NO_SPACE: 'DISK', FILE_ACCESS_DENIED: 'DISK', SOMETHING_NEW: 'INTERRUPTED' };
  for (const [error, code] of Object.entries(cases)) { const why = whyInterrupted(error); assert.equal(why.code, code, error); assert.ok(why.message.includes(error), 'mã của Chrome đi kèm để chẩn đoán'); }
  assert.match(whyInterrupted('').message, /không rõ lý do/);
  const { agent: chrome } = agent((options, nth) => (nth === 1 ? [{ state: 'interrupted', error: 'SERVER_FORBIDDEN' }] : [done(nameOf(options))]));
  const got = await chrome.downloadAttachments({ notifyNo: NO, files: two });
  assert.deepEqual(got.results.map((item) => item.ok), [false, true]); assert.equal(got.ok, false); assert.equal(got.downloaded, 1); assert.equal(got.failed.length, 1);
});
test('Tệp lớn chưa xong, tệp Chrome còn hỏi lại, tên Chrome không nhận, mã tệp sai, quá 100 tệp', async () => {
  let clock = 0; const slow = fakeDownloads(() => [{ state: 'in_progress', filename: 'C:\\dl\\GiaoSuCuiBap\\HoSo\\a.zip' }]);
  const waited = await createChromeAgent({ downloads: slow, wait: async () => { clock += 500; }, now: () => clock, limits: { settle: 2000, poll: 500 } }).downloadAttachments({ notifyNo: NO, files: two.slice(0, 1) });
  assert.equal(waited.ok, true); assert.equal(waited.results[0].pending, true); assert.match(waited.results[0].message, /còn đang tải/); assert.equal(waited.folder, 'C:\\dl\\GiaoSuCuiBap\\HoSo');
  const held = await agent(() => [{ state: 'in_progress', danger: 'uncommon', filename: 'C:\\dl\\x.rar' }]).agent.downloadAttachments({ files: two.slice(0, 1) });
  assert.equal(held.results[0].held, true); assert.match(held.results[0].message, /Giữ/);
  const refused = await agent(() => new Error('Invalid filename')).agent.downloadAttachments({ notifyNo: NO, files: two.slice(0, 1) });
  assert.equal(refused.results[0].code, 'REFUSED'); assert.match(refused.results[0].message, /Invalid filename/);
  const wrong = agent(() => [done('x.pdf')]); const bad = await wrong.agent.downloadAttachments({ files: [{ fileId: 'khong-phai-uuid', fileName: 'a.pdf' }, null] });
  assert.deepEqual(bad.results.map((item) => item.code), ['INVALID_FILE_ID', 'INVALID_FILE_ID']); assert.equal(wrong.downloads.calls.download.length, 0);
  const many = await agent(() => [done('x.pdf')]).agent.downloadAttachments({ files: Array.from({ length: 101 }, (_, i) => ({ fileId: uuid(i), fileName: 'a.pdf' })) });
  assert.equal(many.ok, false); assert.match(many.message, /100 tệp/);
  assert.equal((await agent(() => [done('x.pdf')]).agent.downloadAttachments({ files: [] })).ok, false);
});
test('Tên tệp được làm sạch tới mức Chrome chịu nhận, phần đuôi giữ nguyên', () => {
  assert.equal(chromeName('IB2600810005_BCĐG\u200b gói 05\u00ad .pdf'), 'IB2600810005_BCĐG gói 05.pdf', 'ký tự ẩn và khoảng trắng trước đuôi bị bỏ');
  assert.equal(chromeName('  ..~bao cao.PDF '), 'bao cao.PDF'); assert.equal(chromeName('a/b\\c:d*e?f"g<h>i|j.docx'), 'a-b-c-d-e-f-g-h-i-j.docx');
  assert.equal(chromeName('con.pdf'), '_con.pdf', 'tên dành riêng của Windows'); assert.equal(chromeName(''), 'tep'); assert.equal(chromeName('....'), 'tep');
  const long = chromeName(`IB2600810005_${'Báo cáo đánh giá E-HSDT '.repeat(20)}.pdf`); assert.ok(long.length <= 144 && long.endsWith('.pdf') && !/\s\.pdf$/.test(long), long);
  assert.equal(chromeName('e\u0302\u0301 .pdf'), 'ế.pdf', 'chữ có dấu gõ kiểu tổ hợp được gộp lại');
  assert.equal(chromeName('bao cao.final'), 'bao cao.final'); assert.equal(chromeName('khong duoi'), 'khong duoi');
  assert.equal(folderOf('C:\\Users\\A\\Downloads\\GiaoSuCuiBap\\HoSo\\x.pdf'), 'C:\\Users\\A\\Downloads\\GiaoSuCuiBap\\HoSo'); assert.equal(folderOf('/home/a/dl/x.pdf'), '/home/a/dl'); assert.equal(folderOf(''), '');
});
test('Chrome chê tên có dấu (máy để bảng mã lạ) thì tải lại bằng tên không dấu, không bỏ tệp', async () => {
  assert.equal(plainName('IB2600810005_BCĐG gói 05.pdf'), 'IB2600810005_BCDG goi 05.pdf'); assert.equal(plainName('00 Danh sách báo cáo đã tải.xlsx'), '00 Danh sach bao cao da tai.xlsx'); assert.equal(plainName('報告 số 5.pdf'), '__ so 5.pdf'); assert.equal(plainName('IB2600810005_BCĐG\u200b gói 05\u00ad .pdf'), 'IB2600810005_BCDG goi 05.pdf', 'ký tự ẩn bị bỏ, không thành dấu gạch dưới');
  const picky = (options) => (/[^\x00-\x7f]/.test(options.filename) ? new Error('Invalid filename') : [done(nameOf(options))]);
  const { downloads, agent: chrome } = agent(picky);
  const got = await chrome.downloadAttachments({ notifyNo: NO, files: [{ fileId: uuid(10), fileName: 'BCĐG gói 05.pdf', kind: 'BCDG' }, { fileId: uuid(1), fileName: 'scan0012.pdf', kind: 'QD' }] });
  assert.equal(got.ok, true); assert.deepEqual(downloads.calls.download.map(nameOf), [`${NO}_BCĐG gói 05.pdf`, `${NO}_BCDG goi 05.pdf`, `${NO}_scan0012.pdf`], 'tên có dấu thử trước, bị chê mới đổi; tên không dấu thì một lần là xong');
  assert.equal((await chrome.saveData('00 Danh sách báo cáo đã tải.xlsx', `data:${XLSX_MIME};base64,UEsDBA==`)).ok, true); assert.equal(nameOf(downloads.calls.download.at(-1)), '00 Danh sach bao cao da tai.xlsx');
  const other = agent(() => new Error('Download must be initiated by a user gesture')); const refused = await other.agent.downloadAttachments({ notifyNo: NO, files: [{ fileId: uuid(10), fileName: 'BCĐG.pdf' }] });
  assert.equal(refused.results[0].code, 'REFUSED'); assert.equal(other.downloads.calls.download.length, 1, 'lỗi không phải vì tên tệp thì không thử lại');
});
test('Bảng kê ghi cạnh các tệp rồi rút khỏi danh sách tải xuống; mở thư mục biết tệp còn hay mất', async () => {
  const { downloads, agent: chrome } = agent((options) => [done(nameOf(options), { mime: XLSX_MIME })]);
  const saved = await chrome.saveData('00 Danh sách báo cáo đã tải.xlsx', `data:${XLSX_MIME};base64,UEsDBA==`);
  assert.equal(saved.ok, true); assert.equal(downloads.calls.download[0].filename, `${DOWNLOAD_FOLDER}/00 Danh sách báo cáo đã tải.xlsx`); assert.deepEqual(downloads.calls.erase, [1]); assert.deepEqual(downloads.calls.removeFile, []);
  assert.equal((await chrome.saveData('x.html', 'http://localhost:1234/khac')).ok, false, 'chỉ ghi tệp do phần mềm tự dựng'); assert.equal(downloads.calls.download.length, 1);
  const kept = agent((options) => [done(nameOf(options))]); await kept.agent.downloadAttachments({ notifyNo: NO, files: two.slice(0, 1) });
  assert.deepEqual(await kept.agent.show(1), { ok: true }); assert.deepEqual(kept.downloads.calls.show, [1]);
  kept.downloads.items.set(1, [done('x.pdf', { exists: false })]);
  assert.equal((await kept.agent.show(1)).missing, true); assert.deepEqual(kept.downloads.calls.show, [1], 'tệp đã mất thì không mở gì');
  assert.deepEqual(await kept.agent.show(99), { ok: true, fallback: true }); assert.deepEqual(await kept.agent.show(null), { ok: true, fallback: true }); assert.equal(kept.downloads.calls.folder, 2);
});

/* ------------------------------------------------------------------ Chrome đang bật "hỏi vị trí lưu từng tệp" --- */
/** Bộ tải với đồng hồ giả: mỗi lần chờ là đúng bấy nhiêu mili giây. */
const timed = (plan, limits = {}) => { let clock = 0; const downloads = fakeDownloads(plan); return { downloads, agent: createChromeAgent({ downloads, wait: async (ms) => { clock += ms; }, now: () => clock, limits: { settle: 120_000, poll: 400, ...limits } }) }; };
/** Đúng những gì đo được trên Chromium 158 khi hộp Lưu của Chrome đang mở: đã nhận đủ byte, vẫn `in_progress`, chưa có tên tệp đích. */
const blank = { state: 'in_progress', filename: '', bytesReceived: 48_213, totalBytes: 48_213, danger: 'safe' };

test('Chrome hỏi chỗ lưu từng tệp: người dùng bấm Lưu thì tệp vẫn về, kèm lời chỉ cách tắt; lượt tải thường chưa kịp có tên tệp trong một hai nhịp thì không coi là bị hỏi', async () => {
  // Tám nhịp 400 ms chưa có tên tệp đích (hơn 3 giây), rồi người dùng bấm Lưu, vào một thư mục khác thư mục phần mềm xin.
  const { agent: chrome } = timed((options) => [...Array(8).fill(blank), done(nameOf(options), { filename: `D:\\Ho so thau\\${nameOf(options)}` })]);
  const got = await chrome.downloadAttachments({ notifyNo: NO, files: two });
  assert.equal(got.ok, true); assert.equal(got.downloaded, 2); assert.equal(got.prompted, true); assert.equal(got.folder, 'D:\\Ho so thau', 'thư mục báo ra phải là thư mục người dùng chọn trong hộp Lưu');
  assert.ok(got.message.endsWith(ASK_ADVICE)); assert.match(ASK_ADVICE, /chrome:\/\/settings\/downloads/); assert.match(ASK_ADVICE, /Hỏi vị trí lưu từng tệp trước khi tải xuống/); assert.match(ASK_ADVICE, /Ask where to save each file before downloading/);
  assert.deepEqual(got.results.map((item) => [item.ok, item.prompted, item.pending]), [[true, true, false], [true, true, false]]);
  const quick = await timed((options) => [blank, blank, { state: 'in_progress', filename: `C:\\dl\\GiaoSuCuiBap\\HoSo\\${nameOf(options)}` }, done(nameOf(options))]).agent.downloadAttachments({ notifyNo: NO, files: two });
  assert.equal(quick.ok, true); assert.equal(quick.prompted, undefined); assert.doesNotMatch(quick.message, /hỏi chỗ lưu/);
  // Tên tệp đích mất rồi lại có (không phải hộp Lưu): đồng hồ đếm lại từ đầu, không cộng dồn.
  const flicker = await timed((options) => [blank, blank, blank, { state: 'in_progress', filename: 'C:\\dl\\a.pdf' }, blank, blank, blank, done(nameOf(options))]).agent.downloadAttachments({ notifyNo: NO, files: two.slice(0, 1) });
  assert.equal(flicker.prompted, undefined);
});
test('Bị hỏi chỗ lưu mà bấm Huỷ, hoặc không trả lời: nói đúng chuyện đó, không bật thêm hộp cho các tệp sau, không báo nhầm là tệp lớn', async () => {
  const cancelled = timed(() => [...Array(8).fill(blank), { state: 'interrupted', error: 'USER_CANCELED', filename: '' }]);
  const no = await cancelled.agent.downloadAttachments({ notifyNo: NO, files: [...two, { fileId: uuid(11), fileName: 'phu-luc.pdf' }] });
  assert.equal(no.ok, false); assert.equal(no.prompted, true); assert.deepEqual(no.results.map((item) => item.code), ['CANCELLED', 'SKIPPED', 'SKIPPED']);
  assert.equal(cancelled.downloads.calls.download.length, 1, 'đã bấm Huỷ mà còn bật hộp cho tệp sau'); assert.match(no.failed[0].message, /^Đã bấm Huỷ ở hộp hỏi chỗ lưu của Chrome, tệp chưa được lưu\.$/); assert.match(no.failed[1].message, /Chrome đang hỏi chỗ lưu của tệp trước/);
  assert.ok(no.message.endsWith(ASK_ADVICE)); assert.deepEqual(cancelled.downloads.calls.erase, [1]);
  // Huỷ một lượt tải KHÔNG bị hỏi (bấm dấu X ở ô tải xuống của Chrome): vẫn là câu cũ, và tệp sau vẫn được thử.
  const plain = timed((options, nth) => (nth === 1 ? [{ state: 'in_progress', filename: 'C:\\dl\\a.pdf' }, { state: 'interrupted', error: 'USER_CANCELED' }] : [done(nameOf(options))]));
  const other = await plain.agent.downloadAttachments({ notifyNo: NO, files: two });
  assert.deepEqual(other.results.map((item) => item.code || 'ok'), ['CANCELLED', 'ok']); assert.equal(other.prompted, undefined); assert.match(other.failed[0].message, /^Lượt tải bị huỷ \(USER_CANCELED\)\.$/);
  // Không ai trả lời hộp Lưu cho tới hết hạn chờ.
  const silent = timed(() => [blank], { settle: 6_000 }), idle = await silent.agent.downloadAttachments({ notifyNo: NO, files: two });
  assert.equal(idle.ok, false); assert.equal(idle.prompted, true); assert.deepEqual(idle.results.map((item) => [item.code, item.pending]), [['ASKING', false], ['SKIPPED', undefined]]);
  assert.match(idle.failed[0].message, /chưa được trả lời/); assert.doesNotMatch(idle.message, /Tệp lớn/); assert.equal(silent.downloads.calls.download.length, 1);
  assert.deepEqual(silent.downloads.calls.erase, [], 'hộp Lưu còn mở: để nguyên lượt tải, người dùng bấm Lưu sau vẫn được');
  // Tệp lớn thật (đã có tên tệp đích) hết hạn chờ thì vẫn là "còn đang tải", không phải bị hỏi.
  const big = await timed(() => [{ state: 'in_progress', filename: 'C:\\dl\\GiaoSuCuiBap\\HoSo\\a.zip' }], { settle: 6_000 }).agent.downloadAttachments({ notifyNo: NO, files: two.slice(0, 1) });
  assert.deepEqual([big.ok, big.results[0].pending, big.prompted], [true, true, undefined]); assert.match(big.results[0].message, /còn đang tải/);
  // Bảng kê là một lượt tải như mọi tệp, cũng bị hỏi.
  const sheet = await timed(() => [...Array(8).fill(blank), done('00.xlsx')]).agent.saveData(INDEX_NAME, 'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,UEs=');
  assert.deepEqual([sheet.ok, sheet.prompted], [true, true]);
});

/* ------------------------------------------------------------------ phần chạy ở nền --- */
function bench({ entries = {}, arrive = null, results = null, shared = false, limits = { polls: 6, poll: 0, page: 10 } } = {}) {
  const data = {}, attachments = structuredClone(entries), calls = { tabs: [], closed: [], download: [], index: [], show: [] }; let clock = Date.parse('2026-12-27T02:00:00Z'), open = 0, most = 0, asked = 0;
  const store = { async get(defaults) { return Object.fromEntries(Object.entries(defaults).map(([key, value]) => [key, key in data ? structuredClone(data[key]) : value])); }, async set(patch) { Object.assign(data, structuredClone(patch)); } };
  const runtime = createReportsRuntime({ store, withLock: (work) => work(), shared: () => shared, now: () => (clock += 1000), limits,
    tabs: { async create(options) { calls.tabs.push(options); open += 1; most = Math.max(most, open); return { id: calls.tabs.length }; }, async remove(id) { calls.closed.push(id); open -= 1; } }, waitForTab: async () => {},
    known: async (no) => { asked += 1; if (arrive && open > 0) arrive(attachments, no, asked); return { files: attachments[no]?.files || [], resultAt: attachments[no]?.resultAt || '' }; },
    download: async (payload) => { calls.download.push(payload); const list = results ? results(payload) : payload.files.map((file, i) => ({ ...file, ok: true, bytes: 40_000 + i, filename: `C:\\Users\\An Binh\\Downloads\\GiaoSuCuiBap\\HoSo\\${payload.notifyNo}_${file.fileName}`, downloadId: 100 + calls.download.length * 10 + i, pending: false }));
      return { ok: list.every((item) => item.ok), transport: 'chrome', results: list, downloaded: list.filter((item) => item.ok).length, failed: list.filter((item) => !item.ok) }; },
    show: async (id) => { calls.show.push(id); return id === 404 ? { ok: false, missing: true, message: 'Tệp không còn ở chỗ đã lưu.' } : { ok: true }; }, saveIndex: async (name, url) => { calls.index.push({ name, url }); return { ok: true }; } });
  return { runtime, calls, data, attachments, most: () => most };
}
const stored = (payload, at = '2026-12-20T00:00:00.000Z') => ({ [NO]: { notifyNo: NO, updatedAt: at, resultAt: at, files: mergeAttachments([], extractAttachments(payload)) } });
const ask = { notifyNo: NO, detailUrl: `${EGP}${NO}`, name: 'Gói thầu số 05: Thi công xây dựng kè suối Đạ Tẻh', investor: 'Ban Quản lý dự án An Bình', winner: 'Công ty TNHH Xây lắp An Bình', winningPrice: 12_345_678_000, awardDate: '2026-12-01T09:00:00' };

test('Đã biết danh sách tệp của trang kết quả thì tải luôn, không mở trang nào; ghi sổ và viết bảng kê', async () => {
  const { runtime, calls, data } = bench({ entries: { [NO]: { resultAt: '2026-12-20T00:00:00.000Z', files: mergeAttachments(extractAttachments(hsmtPayload()), extractAttachments(resultPayload())) } } });
  const got = await runtime.fetch(ask);
  assert.equal(got.ok, true); assert.equal(got.downloaded, 2); assert.equal(got.reports, 1); assert.equal(got.partial, false); assert.equal(calls.tabs.length, 0);
  assert.deepEqual(calls.download[0].files.map((file) => file.fileName).sort(), ['scan0012.pdf', 'van-ban-so-45.pdf'], 'ba tệp hồ sơ mời thầu của cùng gói không bị tải theo');
  assert.ok(calls.download[0].files.every((file) => file.notifyNo === NO));
  assert.match(got.message, /Đã tải 2\/2 tệp của IB2600810005 vào C:\\Users\\An Binh\\Downloads\\GiaoSuCuiBap\\HoSo\./);
  const entry = data[REPORT_KEY][NO];
  assert.deepEqual([entry.name, entry.investor, entry.winner, entry.winningPrice, entry.folder, entry.transport], [ask.name, ask.investor, ask.winner, ask.winningPrice, 'C:\\Users\\An Binh\\Downloads\\GiaoSuCuiBap\\HoSo', 'chrome']);
  assert.deepEqual(entry.files.map((file) => [file.kind, file.saved]).sort(), [['BCDG', `${NO}_scan0012.pdf`], ['QD', `${NO}_van-ban-so-45.pdf`]]);
  assert.equal(calls.index.length, 1); assert.equal(calls.index[0].name, INDEX_NAME); assert.ok(calls.index[0].url.startsWith(`data:${XLSX_MIME};base64,UEsDB`), 'bảng kê là tệp Excel thật');
  assert.equal(got.index, true);
});
test('Chưa biết thì mở trang kết quả ở tab nền, chờ e-GP tự nạp danh sách tệp, rồi đóng tab', async () => {
  const { runtime, calls } = bench({ arrive: (attachments, no, asked) => { if (asked >= 4) Object.assign(attachments, stored(resultPayload(), '2026-12-27T02:00:05.000Z')); } });
  const got = await runtime.fetch(ask);
  assert.equal(got.ok, true); assert.equal(got.downloaded, 2);
  assert.deepEqual(calls.tabs, [{ url: ask.detailUrl, active: false }], 'tab mở ở nền, không giật màn hình'); assert.deepEqual(calls.closed, [1]);
});
test('e-GP không trả lời, hoặc trang kết quả chưa đăng tệp: hai chuyện khác nhau, nói rõ từng chuyện; không tải gì, vẫn đóng tab', async () => {
  const { runtime, calls, data } = bench();
  const got = await runtime.fetch(ask);
  assert.deepEqual([got.ok, got.code, got.answered], [false, 'NO_FILES', false]); assert.match(got.message, /e-GP chưa trả lời khi mở trang kết quả của IB2600810005/); assert.match(got.message, /Mở e-GP/);
  assert.equal(calls.download.length, 0); assert.deepEqual(calls.closed, [1]); assert.equal(data[REPORT_KEY], undefined);
  const empty = bench({ arrive: (attachments, no, asked) => { if (asked >= 3) attachments[no] = { resultAt: '2026-12-27T02:00:03.000Z', files: [] }; } }); const bare = await empty.runtime.fetch(ask);
  assert.deepEqual([bare.code, bare.answered], ['NO_FILES', true]); assert.match(bare.message, /chưa có tệp quyết định hay báo cáo đánh giá nào: chủ đầu tư chưa đăng/); assert.deepEqual(empty.calls.closed, [1]);
  // Lần trước chưa đăng tệp thì lần này xem lại trang, không trả lời bằng trí nhớ.
  const later = bench({ entries: { [NO]: { resultAt: '2026-12-01T00:00:00.000Z', files: [] } }, arrive: (attachments) => { Object.assign(attachments, stored(resultPayload(), '2026-12-27T02:00:04.000Z')); } });
  assert.equal((await later.runtime.fetch(ask)).downloaded, 2); assert.equal(later.calls.tabs.length, 1);
  const only = bench({ entries: { [NO]: { updatedAt: 'x', files: extractAttachments(hsmtPayload()) } } }); const none = await only.runtime.fetch(ask);
  assert.equal(none.code, 'NO_FILES', 'chỉ có tệp hồ sơ mời thầu thì không lấy tệp nào thay cho báo cáo'); assert.equal(only.calls.tabs.length, 1);
  const noUrl = await bench().runtime.fetch({ ...ask, detailUrl: '' }); assert.equal(noUrl.code, 'NO_FILES'); assert.match(noUrl.message, /chưa có đường dẫn trang kết quả/);
  const evil = bench(); const refused = await evil.runtime.fetch({ ...ask, detailUrl: 'https://example.com/?notifyNo=IB2600810005' }); assert.equal(refused.code, 'NO_FILES'); assert.equal(evil.calls.tabs.length, 0, 'chỉ mở trang của e-GP');
  assert.equal((await bench().runtime.fetch({ notifyNo: 'khong-phai-ma' })).code, 'NO_PACK');
});
test('iPad, iPhone: trả lời ngay là phải tải trên máy tính, không mở trang, không gọi bộ tải', async () => {
  const { runtime, calls } = bench({ shared: true, entries: stored(resultPayload()) });
  const got = await runtime.fetch(ask);
  assert.deepEqual([got.ok, got.code, got.message], [false, 'NO_AGENT', NO_AGENT_TEXT]); assert.match(NO_AGENT_TEXT, /máy tính/); assert.match(NO_AGENT_TEXT, /đám mây/);
  assert.equal(calls.tabs.length + calls.download.length + calls.index.length, 0);
  assert.equal((await runtime.open({ notifyNo: NO })).code, 'NO_AGENT'); assert.equal((await runtime.view({ nos: [NO] })).canFetch, false); assert.equal((await runtime.reindex()).ok, false);
});
test('Agent không chạy thì không ghi sổ và báo để dừng cả loạt; tải được một phần thì ghi phần đã có', async () => {
  for (const code of ['AGENT_UNREACHABLE', 'UPSTREAM_UNAVAILABLE']) {
    const down = bench({ entries: stored(resultPayload()), results: (payload) => payload.files.map((file) => ({ ...file, ok: false, code, message: 'Không liên lạc được với phần mềm hỗ trợ e-GP trên máy (localhost:1234).' })) });
    const got = await down.runtime.fetch(ask);
    assert.deepEqual([got.ok, got.code, got.agentDown, got.downloaded], [false, 'AGENT_DOWN', true, 0]); assert.match(got.message, /localhost:1234/); assert.equal(down.data[REPORT_KEY], undefined); assert.equal(down.calls.index.length, 0);
  }
  const half = bench({ entries: stored(resultPayload()), results: (payload) => payload.files.map((file, i) => (i ? { ...file, ok: false, code: 'AGENT_NO_FILE', message: 'Phần mềm hỗ trợ e-GP không trả được tệp (SERVER_FAILED).' } : { ...file, ok: true, bytes: 9000, filename: `D:\\Tai ve\\GiaoSuCuiBap\\HoSo\\${NO}_${file.fileName}`, downloadId: 7 })) });
  const got = await half.runtime.fetch(ask);
  assert.deepEqual([got.ok, got.partial, got.downloaded, got.total, got.failed.length], [true, true, 1, 2, 1]); assert.match(got.message, /1 tệp chưa tải được: .*SERVER_FAILED/); assert.equal(half.data[REPORT_KEY][NO].files.length, 1);
  const other = bench({ entries: stored(resultPayload()), results: (payload) => payload.files.map((file) => ({ ...file, ok: false, code: 'AGENT_REFUSED', message: 'Phần mềm hỗ trợ e-GP từ chối tệp này (SERVER_FORBIDDEN).' })) });
  const refused = await other.runtime.fetch(ask); assert.deepEqual([refused.ok, refused.code, refused.agentDown], [false, 'AGENT_REFUSED', false]);
});
test('Chrome hỏi chỗ lưu từng tệp: tải được thì vẫn ghi sổ, câu báo kèm cách tắt và cờ `prompted` để trang dừng việc tải cả loạt; bấm Huỷ thì không ghi sổ', async () => {
  const saved = bench({ entries: stored(resultPayload()), results: (payload) => payload.files.map((file, i) => ({ ...file, ok: true, prompted: true, bytes: 9000 + i, filename: `D:\\Ho so thau\\${NO}_${file.fileName}`, downloadId: 20 + i, pending: false })) });
  const got = await saved.runtime.fetch(ask);
  assert.deepEqual([got.ok, got.prompted, got.downloaded, got.folder], [true, true, 2, 'D:\\Ho so thau']); assert.ok(got.message.endsWith(ASK_ADVICE)); assert.match(got.message, /^Đã tải 2\/2 tệp của IB2600810005 vào D:\\Ho so thau\./);
  assert.equal(saved.data[REPORT_KEY][NO].folder, 'D:\\Ho so thau'); assert.equal(saved.calls.index.length, 1);
  const cancelled = bench({ entries: stored(resultPayload()), results: (payload) => payload.files.map((file, i) => ({ ...file, ok: false, ...(i ? { code: 'SKIPPED', message: 'Chưa thử vì Chrome đang hỏi chỗ lưu của tệp trước.' } : { code: 'CANCELLED', prompted: true, message: 'Đã bấm Huỷ ở hộp hỏi chỗ lưu của Chrome, tệp chưa được lưu.' }) })) });
  const no = await cancelled.runtime.fetch(ask);
  assert.deepEqual([no.ok, no.code, no.prompted, no.agentDown], [false, 'CANCELLED', true, false]); assert.equal(no.message, `Đã bấm Huỷ ở hộp hỏi chỗ lưu của Chrome, tệp chưa được lưu. ${ASK_ADVICE}`);
  assert.equal(cancelled.data[REPORT_KEY], undefined); assert.equal(cancelled.calls.index.length, 0);
  const usual = await bench({ entries: stored(resultPayload()) }).runtime.fetch(ask); assert.equal(usual.prompted, undefined); assert.doesNotMatch(usual.message, /hỏi chỗ lưu/);
});
test('Gói chỉ đăng quyết định phê duyệt: tải quyết định và nói rõ là không có báo cáo đánh giá', async () => {
  const { runtime } = bench({ entries: stored(resultPayload({ reports: [] })) });
  const got = await runtime.fetch(ask);
  assert.deepEqual([got.ok, got.downloaded, got.reports], [true, 1, 0]); assert.match(got.message, /chỉ đăng quyết định phê duyệt, không có tệp báo cáo đánh giá/);
});
test('Danh sách lưu từ bản cũ thì đọc lại trang kết quả; e-GP không trả lời thì tải các tệp đã biết và nói rõ', async () => {
  const old = { [NO]: { updatedAt: '2026-11-01T00:00:00.000Z', files: [{ fileId: uuid(1), fileName: `${NO}_QuyetDinhPheDuyetKQLCNT.pdf`, kind: 'QD', label: 'Quyết định phê duyệt', sourceLabel: 'decision' }, { fileId: uuid(10), fileName: 'scan0012.pdf', kind: 'KHAC', label: 'Tệp khác', sourceLabel: 'file' }] } };
  const fresh = bench({ entries: old, arrive: (attachments) => { attachments[NO] = { resultAt: '2026-12-27T02:00:09.000Z', files: mergeAttachments(attachments[NO].files, extractAttachments(resultPayload({ decision: `${NO}_QuyetDinhPheDuyetKQLCNT.pdf` }))) }; } });
  const got = await fresh.runtime.fetch(ask);
  assert.equal(fresh.calls.tabs.length, 1, 'bản cũ không biết scan0012.pdf là báo cáo đánh giá: phải đọc lại'); assert.deepEqual([got.downloaded, got.reports], [2, 1]);
  const silent = bench({ entries: old }); const kept = await silent.runtime.fetch(ask);
  assert.deepEqual([kept.ok, kept.downloaded, kept.reports], [true, 1, 0]); assert.match(kept.message, /e-GP chưa trả lời lại trang kết quả/); assert.deepEqual(silent.calls.closed, [1]);
});
test('Tải lại (`again`) thì đọc lại trang dù đã biết danh sách; hai lượt bấm liền nhau không mở hai tab cùng lúc', async () => {
  const again = bench({ entries: stored(resultPayload()), arrive: (attachments, no, asked) => { if (asked >= 3) attachments[NO] = { ...attachments[NO], resultAt: '2026-12-27T03:00:00.000Z' }; } });
  const got = await again.runtime.fetch({ ...ask, again: true }); assert.equal(again.calls.tabs.length, 1); assert.equal(got.ok, true); assert.doesNotMatch(got.message, /chưa trả lời lại/);
  const line = bench({ arrive: (attachments, no) => { attachments[no] = { resultAt: 'moi', files: extractAttachments({ ...resultPayload(), notifyNo: no }) }; } });
  const [a, b] = await Promise.all([line.runtime.fetch(ask), line.runtime.fetch({ ...ask, notifyNo: 'IB2600810006', detailUrl: `${EGP}IB2600810006` })]);
  assert.equal(a.ok && b.ok, true); assert.equal(line.calls.tabs.length, 2); assert.equal(line.most(), 1, 'mỗi lúc chỉ một tab nền');
});
test('Cả loạt: khoan viết bảng kê tới gói cuối; sổ giữ tối đa 400 gói, gói mới nhất đứng đầu bảng kê', async () => {
  const { runtime, calls, data } = bench({ arrive: (attachments, no) => { attachments[no] = { resultAt: 'moi', files: extractAttachments({ ...resultPayload(), notifyNo: no }) }; } });
  for (let i = 0; i < 3; i++) { const no = `IB26008200${String(i).padStart(2, '0')}`; assert.equal((await runtime.fetch({ ...ask, notifyNo: no, detailUrl: `${EGP}${no}`, more: true })).index, null); }
  assert.equal(calls.index.length, 0); assert.deepEqual(await runtime.reindex(), { ok: true, message: '' }); assert.equal(calls.index.length, 1);
  data[REPORT_KEY] = Object.fromEntries(Array.from({ length: REPORTS_KEPT + 5 }, (_, i) => { const no = `IB27${String(i).padStart(8, '0')}`; return [no, { no, name: `Gói ${i}`, at: new Date(Date.parse('2026-01-01T00:00:00Z') + i * 60_000).toISOString(), files: [] }]; }));
  await runtime.fetch(ask);
  const kept = Object.keys(data[REPORT_KEY]); assert.equal(kept.length, REPORTS_KEPT); assert.ok(kept.includes(NO)); assert.equal(kept.includes('IB2700000000'), false, 'gói tải lâu nhất bị bỏ khỏi sổ');
  const book = indexBook(Object.values(data[REPORT_KEY]), '2026-12-27T02:00:00.000Z');
  assert.equal(book.rows[0].no, NO); assert.equal(book.rows[0].winningPrice, ask.winningPrice); assert.match(book.rows[0].reports, /scan0012\.pdf/); assert.match(book.rows[0].others, /van-ban-so-45\.pdf/); assert.equal(book.rows[0].url, ask.detailUrl);
  assert.ok(buildXlsx(book).length > 2000);
  assert.deepEqual(await bench().runtime.reindex(), { ok: true, empty: true });
});
test('Xem gói nào đã tải, mở thư mục; tệp đã mất thì báo để trang mời tải lại', async () => {
  const { runtime, calls, data } = bench({ entries: stored(resultPayload()) });
  assert.deepEqual(await runtime.open({ notifyNo: NO }), { ok: false, code: 'NONE', message: 'Chưa tải báo cáo nào trên máy này.' });
  await runtime.fetch(ask);
  const view = await runtime.view({ nos: [NO, 'IB2600810099', 'rác'] });
  assert.deepEqual([view.ok, view.canFetch, view.total, Object.keys(view.reports), view.folder], [true, true, 1, [NO], 'C:\\Users\\An Binh\\Downloads\\GiaoSuCuiBap\\HoSo']);
  const opened = await runtime.open({ notifyNo: NO }); assert.equal(opened.ok, true); assert.equal(opened.folder, view.folder); assert.equal(calls.show.length, 1); assert.ok(Number.isInteger(calls.show[0]));
  assert.equal((await runtime.open({})).notifyNo, NO, 'không nói gói nào thì mở thư mục của lượt tải gần nhất');
  data[REPORT_KEY][NO].files[0].downloadId = 404; for (const file of data[REPORT_KEY][NO].files.slice(1)) file.downloadId = null;
  const gone = await runtime.open({ notifyNo: NO }); assert.deepEqual([gone.ok, gone.code], [false, 'MISSING']);
  await runtime.clear(); assert.equal((await runtime.view({ nos: [NO] })).total, 0);
});
test('Sáu lệnh của mảng báo cáo đánh giá đi đúng việc (4.33.0 thêm gửi Telegram và công tắc tải xong gửi luôn)', async () => {
  const seen = [], handlers = reportsHandlers({ fetch: (p) => seen.push(['fetch', p]), view: (p) => seen.push(['view', p]), open: (p) => seen.push(['open', p]), reindex: () => seen.push(['reindex']), send: (p) => seen.push(['send', p]), options: (p) => seen.push(['options', p]) });
  assert.deepEqual(Object.keys(handlers).sort(), ['FETCH_REPORTS', 'GET_REPORTS', 'REPORTS_INDEX', 'REPORTS_OPTIONS', 'SEND_REPORTS', 'SHOW_REPORT']);
  handlers.FETCH_REPORTS(1); handlers.GET_REPORTS(2); handlers.SHOW_REPORT(3); handlers.REPORTS_INDEX(4); handlers.SEND_REPORTS(5); handlers.REPORTS_OPTIONS(6);
  assert.deepEqual(seen, [['fetch', 1], ['view', 2], ['open', 3], ['reindex'], ['send', 5], ['options', 6]]);
});

/* ------------------------------------------------------------------ nối vào phần mềm --- */
test('Nền: chưa cài cầu nối thì nhờ Chrome tải, có cầu nối thì dùng cầu nối; iPad không thử gì; việc tải không đụng tới quyền với localhost', () => {
  const bg = read('background.js'), manifest = JSON.parse(read('manifest.json'));
  assert.match(bg, /async function downloadAttachments\(payload=\{\}\)\{\s*if\(sameThread\(\)\)return \{ok:false,code:'NO_AGENT'/);
  assert.match(bg, /const bridge=await nativeAgent\.agentStatus\(\);\s*if\(!bridge\.installed\)return chromeAgent\.downloadAttachments\(payload\);/);
  assert.match(bg, /messageRegistry\.register\('bao-cao-danh-gia',reportsHandlers\(reportsRuntime\)\)/);
  assert.match(bg, /WRITE_TYPES=new Set\(\[[^\]]*'FETCH_REPORTS','REPORTS_INDEX','SEND_REPORTS','REPORTS_OPTIONS'/, 'đang khoá chỉnh sửa thì không tải, không gửi');
  assert.doesNotMatch(bg, /confirmDownload/, 'hàm soát lượt tải cũ không còn ai gọi đã được bỏ');
  // 4.33.0: người dùng đồng ý (27/12/2026) thêm quyền đọc tệp từ Agent để gửi vào Telegram. Đúng một địa chỉ, đúng cổng của Agent; việc tải về máy vẫn không dùng tới quyền này.
  assert.deepEqual(manifest.host_permissions.filter((host) => /localhost|127\.0\.0\.1|\[::1\]/.test(host)), ['http://localhost:1234/*']);
  assert.ok(manifest.permissions.includes('downloads')); assert.equal(manifest.permissions.includes('downloads.open'), false);
  const lib = read('lib/chrome-agent.js'); assert.doesNotMatch(lib, /\bfetch\(/, 'không đọc nội dung tệp, không gọi địa chỉ nào khác của Agent'); assert.equal((lib.match(/agentDownloadUrl\(/g) || []).length, 1);
});
test('Thẻ gói đã có kết quả có nút Báo cáo đánh giá; trang có nút tải cả loạt và hộp chỉ cách xem trên iPad', () => {
  const pack = { id: `TB:${NO}`, stage: 'DONE', side: 'da', name: 'Gói thầu số 05', notifyNo: NO, url: `${EGP}${NO}`, relevance: { tier: 3 }, winner: 'Công ty TNHH Xây lắp An Bình', winnerCodes: [], winningPrice: 1, price: 2, cut: null, bidders: 3, siblings: 0 };
  const button = actButton('report', 'download', 'Báo cáo đánh giá'), note = '<div class="dc-told notice ok pk-told" data-report-note><p>Đã tải 2/2 tệp</p></div>';
  const html = packageCard(pack, { report: () => ({ button, note }) });
  assert.ok(html.includes(button)); assert.ok(html.endsWith(`${note}</article>`), 'dòng báo nằm ngay trong thẻ vừa bấm');
  assert.doesNotMatch(packageCard(pack, {}), /data-act="report"/); assert.doesNotMatch(packageCard(pack, { report: () => null }), /data-act="report"/);
  const page = read('discover.html'), js = read('discover.js');
  assert.match(page, /<button id="reports"[^>]* hidden>/, 'nút tải cả loạt ẩn cho tới khi biết máy này tải được và có gói đã có kết quả');
  assert.match(page, /<dialog id="cloud"/); for (const word of ['Google Drive', 'iCloud Drive', 'OneDrive', 'NOI-THU-MUC-DAM-MAY.bat', '00 Danh sách báo cáo đã tải.xlsx']) assert.ok(page.includes(word), word);
  assert.match(js, /awarded = \(pack\) => pack\.stage === 'DONE' && Boolean\(pack\.url && pack\.notifyNo\)/, 'chỉ gói đã có kết quả, có trang trên e-GP');
  assert.match(js, /report: \(one\) => REPORTS\.press\(reportOf\(one\)\)/);
  // Chrome hỏi chỗ lưu từng tệp: dòng báo có nút mở đúng trang cài đặt, và việc tải cả loạt dừng ngay ở gói đầu.
  const panel = read('lib/reports-panel.js');
  assert.match(panel, /data-act="report-settings">Mở cài đặt tải xuống</); assert.match(panel, /if \(reply\?\.prompted\) \{ prompted = true; halted = /);
  assert.match(js, /'report-settings': \(\) => downloadSettings\(\)/); assert.match(js, /chrome\.tabs\.create\(\{ url: 'chrome:\/\/settings\/downloads' \}\)/); assert.match(js, /\[data-settings\]/);
});
