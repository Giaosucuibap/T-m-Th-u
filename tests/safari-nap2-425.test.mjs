/* 4.25.0 — BỘ NẠP ĐỜI 2 của bản Safari (dấu trang đời 2, bản tự mở, app).
 *
 * Bộ nạp là đoạn mã nằm trong dấu trang trên máy người dùng: đã cài rồi thì không tự đổi được, nên mọi lỗi ở
 * đây là lỗi vĩnh viễn với người đã cài. Bài này chạy CHÍNH đoạn mã do safari/build.mjs sinh ra trong một
 * môi trường giả (cửa sổ, IndexedDB, fetch) và kiểm từng nhánh: có bản lưu sẵn, bản lưu sẵn hỏng, máy chưa
 * có gì, kho không vào được. Phần chạy trong WebKit thật nằm ở tools/test/safari-app.mjs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import { NAP_VERSION, REFS, bundleUrl, bookmarklet, bookmarklet2, buildPack, distFiles, loaderCore, stableStatus, userscriptFiles } from '../safari/build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const sha = (text) => createHash('sha256').update(text).digest('hex');
const URLS = REFS.map((ref) => bundleUrl(ref));

/* Mã băm của bộ nạp theo từng phiên bản. Sửa loaderCore() mà quên tăng NAP_VERSION là bài này hỏng: người dùng
   đang giữ dấu trang đời 2 cũ phải được biết là có bản bộ nạp mới (và hướng dẫn phải ghi rõ). */
const DA_PHAT_HANH = {
  // 2.0.0 CHƯA phát hành khi mã băm này đổi (01/12/2026: thêm hạn chờ 4 giây và chốt giao dịch ngay khi đọc bản lưu sẵn —
  // xem "kho không trả lời" ở dưới). Sau khi 4.25.0 lên kênh ổn định thì dòng này KHÔNG được sửa nữa: thêm dòng mới.
  '2.0.0': '9ce737e71f54b68c5657456ab02be326952b93c5496ee8b3c327d176e1c8eb92'
};

/** Một tệp cuibap.js tí hon: tự ghi vào cửa sổ là đã chạy. `fail` → lỗi cú pháp. */
const fakeBundle = (tag, { fail = false } = {}) => `/* Giáo Sư Cùi Bắp 9.9.9 — thử. Bản dựng ${tag.padEnd(12, '0').slice(0, 12)}. */\n`
  + (fail ? 'function (' : `window.__ran = (window.__ran || []).concat('${tag}'); window.__GSCB_SAFARI__ = { show() { window.__shown = (window.__shown || 0) + 1; }, tag: '${tag}' };`);

/** Môi trường giả cho bộ nạp. slots: {js, dung}; net: [[trạng thái, thân] | 'treo' | 'đứt'] theo từng địa chỉ. */
function world({ slots = null, net = {}, host = 'muasamcong.mof.gov.vn', evalBlocked = false, stuck = false } = {}) {
  const log = { fetches: [], banners: [], confirms: 0, inline: 0, navigated: '', gets: [], committed: 0, slotTimers: [] };
  const elements = [];
  const document = {
    documentElement: { appendChild(el) { elements.push(el); el.attached = true; if (el.tag === 'script') { log.inline++; vm.runInContext(el.textContent, context); } } },
    createElement(tag) { const el = { tag, style: {}, attached: false, remove() { el.attached = false; }, set textContent(v) { el.text = v; if (tag === 'div') log.banners.push(v); }, get textContent() { return el.text; } }; return el; }
  };
  const indexedDB = {
    open() {
      const req = {};
      queueMicrotask(() => {
        if (!slots) {                                            // kho chưa có: bộ nạp phải huỷ việc tạo mới
          let aborted = false;
          req.transaction = { abort() { aborted = true; } };
          if (req.onupgradeneeded) req.onupgradeneeded();
          assert.equal(aborted, true, 'kho chưa có thì bộ nạp không được tạo kho rỗng');
          if (req.onerror) req.onerror();
          return;
        }
        req.result = {
          close() { log.closed = (log.closed || 0) + 1; },
          // stuck: kho bị một trang khác giữ — lệnh đọc không bao giờ có trả lời.
          transaction(store) { assert.equal(store, 'goi'); return { commit() { log.committed++; }, objectStore() { return { get(key) { log.gets.push(key); const g = {}; if (!stuck) queueMicrotask(() => { g.result = slots[key]; if (g.onsuccess) g.onsuccess(); }); return g; } }; } }; }
        };
        req.onsuccess();
      });
      return req;
    }
  };
  const window = {
    document, indexedDB, location: { hostname: host, set href(v) { log.navigated = v; } },
    confirm() { log.confirms++; return true; },
    // Hai hẹn giờ dài của bộ nạp do bài thử tự bấm: 45 giây (bỏ một lượt tải bị treo) và 4 giây (kho không trả lời).
    setTimeout: (fn, ms) => { if (ms === 45000) { log.abortTimer = fn; return 1; } if (ms === 4000) { log.slotTimers.push(fn); return 2; } return setTimeout(fn, Math.min(ms, 5)); }, clearTimeout() {},
    AbortController: class { constructor() { this.signal = { aborted: false }; } abort() { this.signal.aborted = true; if (this.signal.onabort) this.signal.onabort(); } },
    fetch(url, init) {
      log.fetches.push(url);
      assert.equal(init.cache, 'no-cache');
      const plan = net[url];
      if (plan === 'treo') return new Promise((resolve, reject) => { init.signal.onabort = () => reject(new Error('The operation was aborted.')); queueMicrotask(() => log.abortTimer && log.abortTimer()); });
      if (!plan || plan === 'đứt') return Promise.reject(new TypeError('Load failed'));
      return Promise.resolve({ ok: plan[0] >= 200 && plan[0] < 300, status: plan[0], text: () => Promise.resolve(plan[1]) });
    },
    Promise, Date, Error, String, Object
  };
  window.window = window; window.self = window;
  for (const key of ['document', 'indexedDB', 'location', 'confirm', 'setTimeout', 'clearTimeout', 'AbortController', 'fetch']) Object.defineProperty(window, key, { value: window[key], writable: true, enumerable: true });
  window.eval = undefined;
  const context = vm.createContext(window, evalBlocked ? { codeGeneration: { strings: false, wasm: false } } : {});
  const run = (opts = "{k:'dau-trang'}") => vm.runInContext(`(${loaderCore(URLS)})(${opts})`, context);
  const settle = async () => { for (let i = 0; i < 12; i++) await new Promise((r) => setTimeout(r, 4)); };
  return { window, log, run, settle, elements, context };
}

test('bộ nạp đời 2 giữ đủ ràng buộc của một địa chỉ javascript: — một dòng, chỉ ASCII, không %, #, nháy kép', () => {
  const core = loaderCore();
  assert.doesNotMatch(core, /[%#"\n\r]/);
  assert.doesNotMatch(core, /[^\x20-\x7e]/);
  assert.ok(core.startsWith('function(O){') && core.endsWith('}'));
  assert.doesNotThrow(() => new Function(`return ${core}`));
  const mark = bookmarklet2();
  assert.ok(mark.startsWith('javascript:void(function(O){') && mark.endsWith("})({k:'dau-trang'})"));
  assert.ok(mark.length < 4000, `dấu trang đời 2 dài ${mark.length} ký tự`);
  for (const url of URLS) assert.ok(mark.includes(`'${url}'`), `có địa chỉ ${url}`);
});

test('dấu trang đời 1 KHÔNG đổi một ký tự (đang nằm trên máy người dùng)', () => {
  assert.equal(`${bookmarklet()}\n`, read('safari/dist/dau-trang.txt'));
  assert.equal(sha(bookmarklet()), 'a4958b0c1e2ef2a5a9d2b6a7db478b3776b2f085c700eee4d4f7dbc15ca412f7');
});

test('sửa mã bộ nạp thì phải tăng NAP_VERSION (mã băm của từng phiên bản được ghim)', () => {
  assert.match(NAP_VERSION, /^\d+\.\d+\.\d+$/);
  assert.equal(sha(loaderCore(URLS)), DA_PHAT_HANH[NAP_VERSION], `mã bộ nạp của ${NAP_VERSION} đã đổi — tăng NAP_VERSION trong safari/build.mjs rồi thêm dòng mới vào DA_PHAT_HANH`);
});

test('kho KHÔNG TRẢ LỜI (một trang muasamcong khác đang giữ): sau 4 giây bỏ qua cả hai bản lưu sẵn và tải từ GitHub; lượt đọc được chốt ngay', async () => {
  const w = world({ slots: { js: fakeBundle('moi'), dung: fakeBundle('cu') }, stuck: true, net: { [URLS[0]]: [200, fakeBundle('tai')] } });
  w.run();
  await w.settle();
  assert.deepEqual(w.log.gets, ['js'], 'mới hỏi bản ở ngăn js');
  assert.equal(w.log.committed, 1, 'giao dịch đọc được chốt ngay sau khi phát lệnh');
  assert.equal(w.window.__ran, undefined, 'chưa có gì chạy: đang chờ kho');
  assert.deepEqual(w.log.fetches, []);
  assert.equal(w.log.slotTimers.length, 1);
  w.log.slotTimers[0]();                                          // hết 4 giây
  await w.settle();
  assert.deepEqual(w.log.gets, ['js'], 'KHÔNG hỏi tiếp ngăn dung: cùng một ngăn, cùng bị giữ');
  assert.deepEqual(w.log.fetches, [URLS[0]]);
  assert.deepEqual(Array.from(w.window.__ran || []), ['tai']);
  const src = w.window.__GSCB_SRC__;
  assert.deepEqual([src.ref, src.cached, src.hong, typeof src.text], [URLS[0], false, '', 'string'], 'tệp vừa tải được đưa cho phần mềm cất; không báo "bản hỏng"');
});

test('kho trả lời kịp: hẹn giờ 4 giây đến sau không đổi được gì (không chạy hai lần, không tải thêm)', async () => {
  const w = world({ slots: { js: fakeBundle('moi'), dung: fakeBundle('cu') } });
  w.run();
  await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['moi']);
  for (const fire of w.log.slotTimers) fire();
  await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['moi']);
  assert.deepEqual(w.log.fetches, []);
  assert.equal(w.log.committed, 1);
});

test('có bản lưu sẵn: chạy NGAY bản ở ngăn js, không hỏi GitHub', async () => {
  const w = world({ slots: { js: fakeBundle('moi'), dung: fakeBundle('cu') } });
  w.run();
  await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['moi']);
  assert.deepEqual(w.log.fetches, [], 'không có yêu cầu mạng nào');
  const src = w.window.__GSCB_SRC__;
  assert.equal(src.cached, true); assert.equal(src.text, null); assert.equal(src.nap, NAP_VERSION); assert.equal(src.kieu, 'dau-trang'); assert.equal(src.hong, '');
  assert.equal(typeof src.ms, 'number');
  assert.equal(w.window.__GSCB_LOADING__, 0);
  assert.ok(w.elements.every((el) => !el.attached), 'thanh "Đang mở…" đã gỡ');
  assert.ok(w.log.closed >= 1, 'đóng kết nối tới kho sau khi đọc');
});

test('chạm lần nữa khi đang chạy: chỉ hiện lại, không nạp gì thêm', async () => {
  const w = world({ slots: { js: fakeBundle('moi') } });
  w.run(); await w.settle();
  w.run(); await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['moi']);
  assert.equal(w.window.__shown, 1);
});

test('bản ở ngăn js HỎNG (lỗi cú pháp): chạy bản đang dùng và đánh dấu để phần mềm tự tải lại', async () => {
  const w = world({ slots: { js: fakeBundle('hong', { fail: true }), dung: fakeBundle('cu') } });
  w.run();
  await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['cu']);
  assert.equal(w.window.__GSCB_SRC__.hong, 'js');
  assert.equal(w.window.__GSCB_SRC__.cached, true);
  assert.deepEqual(w.log.fetches, []);
});

test('ngăn js trống, còn bản đang dùng: chạy bản đang dùng, không đánh dấu hỏng', async () => {
  const w = world({ slots: { dung: fakeBundle('cu') } });
  w.run(); await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['cu']);
  assert.equal(w.window.__GSCB_SRC__.hong, '');
});

test('máy chưa có gì: tải từ GitHub như đời 1, đưa nguyên văn tệp cho phần mềm cất', async () => {
  const text = fakeBundle('tai');
  const w = world({ net: { [URLS[0]]: [200, text] } });
  w.run(); await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['tai']);
  assert.deepEqual(w.log.fetches, [URLS[0]]);
  assert.equal(w.window.__GSCB_SRC__.cached, false);
  assert.equal(w.window.__GSCB_SRC__.text, text);
  assert.equal(w.window.__GSCB_SRC__.ref, URLS[0]);
});

test('nhánh phát triển đã bị xoá (404): lấy tệp ở nhánh kế', async () => {
  const w = world({ net: { [URLS[0]]: [404, '404: Not Found'], [URLS[1]]: [200, fakeBundle('main')] } });
  w.run(); await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['main']);
  assert.deepEqual(w.log.fetches, URLS);
  assert.equal(w.window.__GSCB_SRC__.ref, URLS[1]);
});

test('cả hai bản lưu sẵn đều hỏng: tải lại từ GitHub', async () => {
  const w = world({ slots: { js: fakeBundle('a', { fail: true }), dung: fakeBundle('b', { fail: true }) }, net: { [URLS[0]]: [200, fakeBundle('tai')] } });
  w.run(); await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['tai']);
});

test('máy chưa có gì và GitHub không vào được: báo rõ, chạm lại được ngay', async () => {
  const w = world({ net: { [URLS[0]]: 'đứt' } });
  w.run(); await w.settle();
  assert.equal(w.window.__GSCB_SAFARI__, undefined);
  assert.equal(w.window.__GSCB_LOADING__, 0);
  assert.match(w.log.banners.at(-1), /Không nạp được Cùi Bắp \(Load failed\)\. Kiểm tra mạng rồi mở lại\./);
});

test('GitHub nhận kết nối rồi im lặng: sau 45 giây tự bỏ và báo (đời 1 thì treo vô hạn)', async () => {
  const w = world({ net: { [URLS[0]]: 'treo' } });
  w.run(); await w.settle();
  assert.equal(w.window.__GSCB_SAFARI__, undefined);
  assert.match(w.log.banners.at(-1), /Không nạp được Cùi Bắp/);
  assert.equal(w.window.__GSCB_LOADING__, 0);
});

test('tệp tải về không phải của Cùi Bắp: không chạy', async () => {
  const w = world({ net: { [URLS[0]]: [200, '<html>trang chặn của nhà mạng</html>'] } });
  w.run(); await w.settle();
  assert.equal(w.window.__ran, undefined);
  assert.match(w.log.banners.at(-1), /tep hong/);
});

test('app: máy chưa có gì thì dùng bản kèm theo app TRƯỚC khi hỏi GitHub; ghi đúng cách mở', async () => {
  const w = world({ net: { [URLS[0]]: [200, fakeBundle('mang')] } });
  w.window.__seed = () => Promise.resolve(fakeBundle('kem'));
  w.run("{k:'app',seed:window.__seed}"); await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['kem']);
  assert.deepEqual(w.log.fetches, []);
  assert.equal(w.window.__GSCB_SRC__.kieu, 'app');
  assert.equal(w.window.__GSCB_SRC__.cached, false, 'tệp kèm theo app được đưa cho phần mềm cất vào kho');
  // Bản kèm theo không đọc được → vẫn còn đường tải từ GitHub.
  const w2 = world({ net: { [URLS[0]]: [200, fakeBundle('mang')] } });
  w2.window.__seed = () => Promise.reject(new Error('không có'));
  w2.run("{k:'app',seed:window.__seed}"); await w2.settle();
  assert.deepEqual(Array.from(w2.window.__ran || []), ['mang']);
});

test('không phải trang muasamcong: hỏi rồi mở trang tra cứu, không nạp gì', async () => {
  const w = world({ host: 'www.google.com', slots: { js: fakeBundle('moi') } });
  w.run(); await w.settle();
  assert.equal(w.log.confirms, 1);
  assert.match(w.log.navigated, /^https:\/\/muasamcong\.mof\.gov\.vn\/vi\/web\/guest\/contractor-selection\?render=search$/);
  assert.equal(w.window.__ran, undefined);
});

test('trang cấm eval: bộ nạp chuyển sang thẻ script nội tuyến', async () => {
  const w = world({ slots: { js: fakeBundle('moi') }, evalBlocked: true });
  w.run(); await w.settle();
  assert.deepEqual(Array.from(w.window.__ran || []), ['moi']);
  assert.equal(w.log.inline, 1);
});

test('bản tự mở: khối khai báo đúng chuẩn của ứng dụng Userscripts; tệp .meta.js chỉ có khối khai báo', () => {
  const { user, meta } = userscriptFiles();
  const field = (name) => [...user.matchAll(new RegExp(`^// @${name}\\s+(.+)$`, 'gm'))].map((m) => m[1].trim());
  assert.ok(user.startsWith('// ==UserScript==\n'));
  assert.deepEqual(field('match'), ['https://muasamcong.mof.gov.vn/*', 'https://muasamcong.mpi.gov.vn/*']);
  assert.deepEqual(field('version'), [NAP_VERSION]);
  assert.deepEqual(field('inject-into'), ['auto']);
  assert.deepEqual(field('grant'), ['none']);
  assert.match(user, /^\/\/ @noframes$/m);
  assert.match(field('name')[0], /^[\x20-\x7e]+$/, 'tên chỉ ASCII: ứng dụng dùng tên này làm tên tệp');
  assert.match(field('updateURL')[0], /^https:\/\/raw\.githubusercontent\.com\/.+\/safari\/dist\/cuibap\.meta\.js$/);
  assert.match(field('downloadURL')[0], /^https:\/\/raw\.githubusercontent\.com\/.+\/safari\/dist\/cuibap\.user\.js$/);
  assert.equal(meta, `${user.slice(0, user.indexOf('// ==/UserScript==') + '// ==/UserScript=='.length)}\n`);
  assert.doesNotThrow(() => new Function(user), 'tệp .user.js đúng cú pháp');
  assert.ok(user.includes(loaderCore()), 'dùng đúng bộ nạp đời 2, không có bản chép tay nào khác');
  // Không chạy trong khung, không giành quyền của tab đang chạy, không gửi gì ra ngoài.
  assert.match(user, /if \(w\.top !== w\) return;/);
  assert.match(user, /navigator\.locks\.query\(\)/);
  assert.equal((user.match(/https?:\/\/[^\s'"]+/g) || []).filter((u) => !/^https:\/\/(?:raw\.githubusercontent\.com\/Giaosucuibap\/T-m-Th-u\/|github\.com\/Giaosucuibap\/T-m-Th-u|muasamcong\.(?:mof|mpi)\.gov\.vn\/)/.test(u)).length, 0, 'không có địa chỉ lạ nào trong tệp');
});

test('bản phát hành có sáu tệp; phien-ban.json ghi mã băm của ba tệp mới; gói mang địa chỉ kho và mã dấu trang đời 2', () => {
  const { files, pack } = distFiles();
  assert.deepEqual(files.map(([name]) => name), ['cuibap.js', 'phien-ban.json', 'dau-trang.txt', 'dau-trang-2.txt', 'cuibap.user.js', 'cuibap.meta.js']);
  const meta = JSON.parse(files[1][1]);
  assert.equal(meta.nap, NAP_VERSION);
  for (const [name, text] of files.slice(3)) assert.equal(meta.tep[name], sha(text), name);
  assert.equal(files[3][1], `${bookmarklet2()}\n`);
  assert.deepEqual(pack.urls, URLS);
  assert.equal(pack.mark2, bookmarklet2());
  assert.equal(pack.nap, NAP_VERSION);
  // Hai lần dựng cùng mã nguồn cho cùng một tệp (dấu vân tay không chứa ngày giờ).
  assert.equal(buildPack().pack.build, pack.build);
});

test('--check: tệp của bản tự mở / dấu trang đời 2 trong bản ổn định bị sửa tay thì báo; bản ổn định cũ chưa có các tệp đó thì không đòi', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-nap2-'));
  try {
    for (const [name, text] of distFiles().files) fs.writeFileSync(path.join(dir, name), text);
    assert.deepEqual(stableStatus(dir).problems, []);
    fs.appendFileSync(path.join(dir, 'cuibap.user.js'), '\n// sửa tay\n');
    assert.ok(stableStatus(dir).problems.some((p) => /cuibap\.user\.js không khớp mã băm/.test(p)));
    fs.rmSync(path.join(dir, 'dau-trang-2.txt'));
    assert.ok(stableStatus(dir).problems.some((p) => /thiếu tệp dau-trang-2\.txt/.test(p)));
    // Bản ổn định dựng trước 4.25.0: phien-ban.json không có mục `tep` → không đòi ba tệp mới.
    const meta = JSON.parse(fs.readFileSync(path.join(dir, 'phien-ban.json'), 'utf8'));
    delete meta.tep; delete meta.nap;
    fs.writeFileSync(path.join(dir, 'phien-ban.json'), `${JSON.stringify(meta, null, 2)}\n`);
    assert.deepEqual(stableStatus(dir).problems, []);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

test('phần mềm: mở từ bản lưu sẵn bằng bộ nạp đời 2 không bị báo là "không tải được bản mới"', () => {
  const main = read('safari/src/90-main.js'), rel = read('safari/src/80-phat-hanh.js');
  assert.match(main, /if \(TOP\.__GSCB_SRC__\?\.cached && !TOP\.__GSCB_SRC__\.nap\) hub\.ui\.toast\(\{ title: 'Đang dùng bản lưu sẵn trên máy'/);
  assert.match(rel, /cached: Boolean\(src\.cached\) && !src\.nap/, 'bản cũ được trao quyền cũng không báo nhầm');
  // Bản được trao quyền không tự hỏi kho; bản trao quyền lo việc đó.
  assert.match(main, /if \(!TOP\.__GSCB_HANDOVER__\) startUpdateWatch\(/);
  assert.match(rel, /startUpdateWatch\(\(\) => hubOther\.ui/);
});

test('cập nhật ngầm: chỉ cất bản mới sau khi khớp số bản, số byte, mã băm VÀ Safari này đọc được cú pháp', () => {
  const rel = read('safari/src/80-phat-hanh.js');
  const body = rel.slice(rel.indexOf('async function runUpdateCheck'), rel.indexOf('/** "Để sau"'));
  const verify = body.indexOf('info.build !== manifest.build'), syntax = body.indexOf('parsesHere(text) === false'), store = body.indexOf("puts: [[REL.newest, text]]");
  assert.ok(verify > 0 && syntax > verify && store > syntax, 'thứ tự: kiểm tệp → kiểm cú pháp → mới cất');
  assert.match(body, /bytes\.length !== manifest\.bytes \|\| \(hash && hash !== manifest\.sha256\)/);
  assert.match(rel, /function parsesHere\(text\) \{\n {2}try \{ new TOP\.Function\(text\); return true; \}/);
  // Bản mới về máy vẫn chỉ thay khi người dùng đồng ý.
  assert.match(rel, /buttons: \['Cập nhật', 'Để sau'\]/);
  assert.doesNotMatch(body, /REL\.use, text/, 'cập nhật ngầm không bao giờ tự đổi bản đang dùng');
});
