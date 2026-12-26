/* ============================================================================
 *  4.25.0 — KHO DỮ LIỆU KHÔNG BỊ "ĐÔNG LẠNH" KHI CHUYỂN TRANG (bản Safari)
 *
 *  Lỗi thật: người dùng chuyển trang thì WebKit cất trang cũ vào bộ đệm Quay lại, đông lạnh cả giao dịch IndexedDB đang dở;
 *  trang muasamcong kế tiếp đọc / ghi đúng ngăn đó chờ mãi — Cùi Bắp đứng ở màn chờ. Hành vi thật được thử trong nhân
 *  Safari (tools/test/safari-app.mjs, kịch bản "KHO KHÔNG BỊ ĐÔNG LẠNH": tắt bản sửa thì hỏng 2/2 lượt). Tệp này giữ
 *  CẤU TRÚC của bản sửa, để một lần dọn mã không vô tình gỡ mất một trong các lớp chống, và chạy thử các hàm với kho giả.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const storage = read('safari/src/20-storage.js');
const main = read('safari/src/90-main.js');
const ui = read('safari/src/50-ui.js');
const release = read('safari/src/80-phat-hanh.js');

/** Thân của một hàm khai báo ở mức ngoài cùng (từ `function tên(` tới dòng `}` đầu tiên ở cột 0). */
const body = (source, name) => { const start = source.indexOf(`function ${name}(`); assert.ok(start >= 0, `thiếu hàm ${name}`); return source.slice(start, source.indexOf('\n}\n', start) + 2); };

test('mọi giao dịch của lớp vỏ được ghi sổ và CHỐT NGAY sau khi phát lệnh; đọc cả ngăn không còn dùng con trỏ', () => {
  for (const name of ['idbReadAll', 'idbGet', 'idbWrite']) {
    const text = body(storage, name);
    assert.match(text, /trackTx\(db\.transaction\(store, '(readonly|readwrite)'\)\)/, `${name}: giao dịch phải được ghi sổ`);
    assert.equal((text.match(/commitNow\(tx\)/g) || []).length, 1, `${name}: chốt đúng một lần`);
    assert.equal((text.match(/db\.transaction\(/g) || []).length, 1, `${name}: một giao dịch`);
  }
  // Chốt SAU khi đã phát hết lệnh (chốt trước thì lệnh sau bị từ chối).
  const write = body(storage, 'idbWrite');
  assert.ok(write.indexOf('os.put(value, key)') < write.indexOf('commitNow(tx)'));
  const all = body(storage, 'idbReadAll');
  assert.ok(all.indexOf('os.getAllKeys()') >= 0 && all.indexOf('os.getAll()') >= 0 && all.indexOf('os.getAll()') < all.indexOf('commitNow(tx)'));
  assert.doesNotMatch(storage, /openCursor/, 'con trỏ giữ giao dịch sống qua nhiều nhịp: không chốt sớm được');
  // Không nơi nào khác trong lớp vỏ tự mở giao dịch.
  for (const [name, source] of [['50-ui.js', ui], ['80-phat-hanh.js', release], ['90-main.js', main]]) assert.doesNotMatch(source, /\.transaction\(/, `${name} phải đi qua idbGet / idbWrite / idbReadAll`);
});

test('lúc trang bị ẩn: huỷ giao dịch còn dở của lớp vỏ; khung của tiện ích (phần nền, từng trang) được bọc để làm đúng việc đó', () => {
  assert.match(storage, /TOP\.addEventListener\('pagehide', \(\) => abortLive\(LIVE_TX\)\);/);
  const guard = body(storage, 'guardTransactions');
  assert.match(guard, /proto\.transaction = wrapped;/);
  assert.match(guard, /win\.addEventListener\('pagehide', \(\) => abortLive\(live\)\);/);
  assert.match(guard, /proto\.transaction\.__gscb\) return false;/, 'không bọc hai lần');
  // Hai nơi dựng khung của tiện ích đều bọc — và bọc SAU doc.open() (lệnh đó gỡ mọi trình nghe của cửa sổ).
  const bg = main.slice(main.indexOf('function startBackground()'), main.indexOf('doc.close();', main.indexOf('function startBackground()')));
  assert.ok(bg.indexOf('doc.open();') >= 0 && bg.indexOf('doc.open();') < bg.indexOf('guardTransactions(win);'));
  const page = ui.slice(ui.indexOf("ctx = newContext('page', win"), ui.indexOf("win.__GSCB_PLATFORM__ = 'safari';"));
  assert.match(page, /win\.chrome = makeChrome\(ctx\);\s+patchFetch\(win\);\s+guardTransactions\(win\);/);
  assert.equal((`${main}\n${ui}`.match(/guardTransactions\(win\)/g) || []).length, 2);
  // Cửa sổ chính (trang muasamcong) và các khung chứa trang e-GP KHÔNG bị bọc: mã của họ, kho của họ.
  assert.doesNotMatch(`${main}\n${ui}\n${release}`, /guardTransactions\(TOP\)/);
});

test('khởi động không đứng im: quá hạn mà giao diện chưa lên thì màn chờ nói rõ; bước chọn bản (chưa có giao diện) có dải báo riêng', () => {
  const boot = main.slice(main.indexOf('async function boot()'), main.indexOf('/* Chạm dấu trang lần nữa'));
  assert.match(boot, /const stuckTimer = setTimeout\(\(\) => \{\s+if \(hub\.retired \|\| hub\.timing\.ui\) return;/);
  assert.match(boot, /hub\.timing\.ui = Date\.now\(\) - started;\s+clearTimeout\(stuckTimer\);/);
  assert.match(boot, /hub\.ui\.splash\('Kho dữ liệu trong máy chưa trả lời[^']+ĐÓNG tab này, mở trang muasamcong ở một tab mới rồi mở lại Cùi Bắp\. Dữ liệu của anh không mất\.'\);/);
  assert.doesNotMatch(boot.slice(boot.indexOf('const stuckTimer'), boot.indexOf('}, Number.isFinite(OPTS.stuckMs)')), /halt\(|retire\(|freeze\(/, 'chỉ là lời nhắn: kho trả lời muộn thì phần mềm vẫn mở tiếp');
  const entry = main.slice(main.indexOf('/* Chạm dấu trang lần nữa'));
  assert.match(entry, /tip\.id = 'gscb-kho-ket';/);
  assert.match(entry, /chooseRelease\(\)\.then\(\(handedOver\) => \{ started\(\); if \(!handedOver\) return boot\(\); return undefined; \}, \(\) => \{ started\(\); return boot\(\); \}\);/);
});

test('trang được "rã đông" từ bộ đệm Quay lại sau khi Cùi Bắp đã chạy ở trang khác: tự dừng, không ghi đè dữ liệu mới', () => {
  const stamp = body(main, 'stampSession');
  assert.match(stamp, /TOP\.localStorage\.setItem\(SESSION_KEY, id\)/);
  assert.match(stamp, /TOP\.addEventListener\('pageshow', \(event\) => \{\s+if \(!event\.persisted \|\| hub\.retired\) return;/);
  assert.match(stamp, /if \(now !== id\) \{[^}]*retire\('ra-dong'\); \}/);
  const retire = body(main, 'retire');
  assert.ok(retire.indexOf('hub.store?.freeze();') > 0 && retire.indexOf('hub.store?.freeze();') < retire.indexOf("if (why === 'ra-dong')"), 'khoá kho TRƯỚC khi báo');
  const boot = main.slice(main.indexOf('async function boot()'));
  assert.match(boot, /claimSingleInstance\(\);\s+stampSession\(\);/);
});

/* ---- chạy thử ba hàm với một IndexedDB giả: ghi sổ, chốt, huỷ lúc ẩn ---- */
function fakeWorld() {
  const listeners = {}, log = [];
  const TOP = { addEventListener(type, fn) { (listeners[type] = listeners[type] || []).push(fn); } };
  let serial = 0;
  const makeTx = (mode, store) => {
    const tx = { id: ++serial, mode, store, state: 'active', handlers: {}, requests: [],
      addEventListener(type, fn) { (tx.handlers[type] = tx.handlers[type] || []).push(fn); },
      fire(type) { tx.state = type === 'complete' ? 'finished' : 'aborted'; for (const fn of tx.handlers[type] || []) fn(); if (typeof tx[`on${type}`] === 'function') tx[`on${type}`](); },
      commit() { if (tx.state !== 'active') throw new Error('InvalidStateError'); tx.state = 'committing'; log.push(`commit ${tx.id} sau ${tx.requests.length} lệnh`); },
      abort() { if (tx.state !== 'active') throw new Error('InvalidStateError'); log.push(`abort ${tx.id}`); tx.fire('abort'); },
      objectStore() { const req = (kind, result) => { const r = { kind, result }; tx.requests.push(r); if (tx.state !== 'active') throw new Error('TransactionInactiveError'); return r; };
        return { put: (value, key) => req(`put ${key}`), delete: (key) => req(`delete ${key}`), clear: () => req('clear'), get: (key) => req(`get ${key}`, `giá trị của ${key}`), getAllKeys: () => req('getAllKeys', ['a', 'b']), getAll: () => req('getAll', ['"1"', '"2"']) }; } };
    return tx;
  };
  const made = [];
  const db = { transaction(store, mode = 'readonly') { const tx = makeTx(mode, store); made.push(tx); return tx; } };
  const context = vm.createContext({ TOP, Set, Map, Promise, Error, String, console });
  const start = storage.indexOf('const LIVE_TX = new Set();'), end = storage.indexOf('function createStore()');
  vm.runInContext(`${storage.slice(start, end)}\nthis.api = { idbReadAll, idbGet, idbWrite, guardTransactions, LIVE_TX };`, context);
  return { api: context.api, db, made, log, hide: () => { for (const fn of listeners.pagehide || []) fn(); } };
}

test('ghi: phát hết lệnh rồi chốt; đọc cả ngăn: hai lệnh rồi chốt, ghép khoá với giá trị theo thứ tự', async () => {
  const w = fakeWorld();
  const done = w.api.idbWrite(w.db, 'local', { puts: [['k1', 'v1'], ['k2', 'v2']], dels: ['cu'] });
  assert.deepEqual(w.made[0].requests.map((r) => r.kind), ['delete cu', 'put k1', 'put k2']);
  assert.deepEqual(w.log, ['commit 1 sau 3 lệnh']);
  assert.equal(w.api.LIVE_TX.size, 1);
  w.made[0].fire('complete');
  await done;
  assert.equal(w.api.LIVE_TX.size, 0, 'xong thì rời sổ');
  const all = w.api.idbReadAll(w.db, 'local');
  assert.deepEqual(w.made[1].requests.map((r) => r.kind), ['getAllKeys', 'getAll']);
  w.made[1].fire('complete');
  assert.deepEqual([...(await all)], [['a', '"1"'], ['b', '"2"']]);
  const one = w.api.idbGet(w.db, 'goi', 'js');
  assert.equal(w.made[2].state, 'committing');
  w.made[2].requests[0].onsuccess();
  assert.equal(await one, 'giá trị của js');
});

test('trang bị ẩn: giao dịch đã chốt được để yên (bộ máy lưu trữ làm nốt); giao dịch chưa chốt được (máy không có commit) thì bị huỷ, lời hứa kết thúc chứ không treo', async () => {
  const w = fakeWorld();
  const write = w.api.idbWrite(w.db, 'local', { puts: [['k', 'v']] });
  w.hide();
  assert.deepEqual(w.log, ['commit 1 sau 1 lệnh'], 'đã chốt: lệnh huỷ bị từ chối, không có gì bị huỷ');
  w.made[0].fire('complete');
  await write;
  // Máy không có commit(): giao dịch còn "active" lúc trang ẩn → huỷ.
  const old = fakeWorld();
  const original = old.db.transaction;
  old.db.transaction = (...args) => { const tx = original(...args); tx.commit = undefined; return tx; };
  const read = old.api.idbReadAll(old.db, 'local'), get = old.api.idbGet(old.db, 'meta', 'x'), put = old.api.idbWrite(old.db, 'local', { puts: [['k', 'v']] });
  old.hide();
  assert.deepEqual(old.log, ['abort 1', 'abort 2', 'abort 3']);
  await assert.rejects(read, /Lượt đọc kho bị huỷ/);
  assert.equal(await get, undefined);
  await assert.rejects(put, /Giao dịch IndexedDB bị huỷ/);
  assert.equal(old.api.LIVE_TX.size, 0);
});

test('guardTransactions: bọc IDBDatabase.transaction của một khung, huỷ giao dịch dở lúc khung bị ẩn, không bọc hai lần', () => {
  const w = fakeWorld();
  const listeners = [];
  let serial = 0;
  const made = [];
  function IDBDatabase() {}
  IDBDatabase.prototype.transaction = function (stores, mode) { const tx = { id: ++serial, stores, mode, handlers: {}, aborted: false, addEventListener(type, fn) { (tx.handlers[type] = tx.handlers[type] || []).push(fn); }, abort() { tx.aborted = true; for (const fn of tx.handlers.abort || []) fn(); } }; made.push(tx); return tx; };
  const win = { IDBDatabase, addEventListener(type, fn) { listeners.push([type, fn]); } };
  assert.equal(w.api.guardTransactions(win), true);
  assert.equal(w.api.guardTransactions(win), false, 'lần hai không bọc nữa');
  assert.deepEqual(listeners.map(([type]) => type), ['pagehide']);
  const db = new IDBDatabase();
  const a = db.transaction(['runs', 'tenders'], 'readwrite'), b = db.transaction('meta');
  assert.deepEqual([a.stores, a.mode, b.stores], [['runs', 'tenders'], 'readwrite', 'meta'], 'tham số đi thẳng tới hàm gốc');
  for (const fn of b.handlers.complete) fn();                       // b xong trước khi trang ẩn
  listeners[0][1]();
  assert.deepEqual([a.aborted, b.aborted], [true, false]);
  assert.equal(w.api.guardTransactions({}), false, 'cửa sổ không có IndexedDB: bỏ qua, không ném lỗi');
});
