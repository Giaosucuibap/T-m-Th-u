/* 4.27.0 — iPad CÓ BẢN MỚI MÀ KHÔNG BÁO. Người dùng báo ngày 25/12/2026, hơn một giờ sau khi 4.26.0 lên kho: "trên ipad mình vẫn chưa có
 * update 4.26 nhé". Dựng lại trong nhân Safari bằng đúng tệp 4.25.6 đã phát hành: phần mềm đang mở sẵn thì chạm dấu trang không hỏi kho lần
 * nào; quãng nghỉ 20 phút áp cả cho lần mở lại trang; tab mở sẵn thì 6 giờ mới hỏi; lời báo chỉ hiện một lần; đã quay về bản cũ thì im luôn.
 *
 * Bài này chạy CHÍNH safari/src/80-phat-hanh.js với kho, giờ và giao diện giả. Phần bấm thật nằm ở tools/test/safari-app.mjs, kịch bản
 * "CÓ BẢN MỚI KHI PHẦN MỀM ĐANG MỞ SẴN". */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const SRC = read('safari/src/80-phat-hanh.js');
const A = 'aaaaaaaaaaaa', B = 'bbbbbbbbbbbb', C = 'cccccccccccc';
const tick = async () => { for (let i = 0; i < 30; i++) await Promise.resolve(); };

/** Môi trường giả: sổ phát hành nằm trong `meta`, kho trên mạng trả `remote`. */
function world({ state = {}, meta = {}, remote = A, src = { cached: true, nap: '2.0.0' }, handover = null } = {}) {
  const db = { meta: { 'phat-hanh': state, 'goi-ban': A, ...meta }, goi: {} }, log = { asked: 0, toasts: [], opened: 0, waiting: [], timers: [], intervals: [], shown: 0 }, events = {};
  let now = 1_800_000_000_000;
  const text = (build) => `/* Giáo Sư Cùi Bắp 9.9.9 — thử. Bản dựng ${build}. */ window.__GSCB_SAFARI__ = 1;`;
  const TOP = { __GSCB_SRC__: src, __GSCB_HANDOVER__: handover, crypto: null, Function: class { }, AbortController: class { },
    document: { visibilityState: 'visible', addEventListener: (type, fn) => { events[type] = fn; } }, addEventListener: (type, fn) => { events[type] = fn; }, sessionStorage: { setItem() { } },
    fetch: async (url) => { const manifest = /phien-ban\.json/.test(url); if (manifest) log.asked++; const body = text(log.remote); return { ok: true, status: 200, text: async () => (manifest ? JSON.stringify({ version: '9.9.9', build: log.remote, bytes: Math.max(100_000, 0) + 1, sha256: '0'.repeat(64), ghiChu: ['Một ý.'] }) : body) }; } };
  log.remote = remote;
  const ui = { toast: (t) => log.toasts.push(t), setUpdate() { }, setWaiting: (next) => { log.waiting.push(next && next.build); log.now = next; }, openRelease: () => { log.opened++; } };
  if (handover) TOP.__GSCB_SAFARI__ = { show: () => { log.shown++; } };
  const api = new Function('TOP', 'PACK', 'OPTS', 'hub', 'note', 'idbOpen', 'idbGet', 'idbWrite', 'sleep', 'retire', 'Date', 'setTimeout', 'clearTimeout', 'setInterval', 'AbortController',
    `${SRC}\nloaderSrc = TOP.__GSCB_SRC__; return { waitingRelease, leftRelease, offerUpdate, startUpdateWatch, checkForUpdate, tappedAgain, switchRelease, UPD, bundleInfo };`)(
    TOP, { version: '9.9.9', build: A, urls: ['https://raw.githubusercontent.com/x/y/z/safari/dist/cuibap.js'], notes: [] }, {}, { ui }, () => { },
    async () => ({ close() { } }), async (_, store, key) => structuredClone(db[store][key]), async (_, store, change) => { for (const [key, value] of change.puts || []) db[store][key] = structuredClone(value); },
    () => Promise.resolve(), () => { }, Object.assign(function () { }, { now: () => now }),
    (fn, ms) => { log.timers.push({ fn, ms }); return log.timers.length; }, () => { }, (fn, ms) => { log.intervals.push({ fn, ms }); }, class { constructor() { this.signal = {}; } abort() { } });
  return { api, db, log, ui, TOP, events, pass: (ms) => { now += ms; }, now: () => now };
}
const using = (build, more = {}) => ({ dung: { version: '9.9.8', build, at: 0, co: true }, ...more });
const next = (build) => ({ moi: { version: '9.9.9', build, notes: ['Một ý.'] } });

test('bản đang chờ: khác bản đang dùng thì mời; "Để sau" có hạn ba ngày; không mời lại đúng bản người dùng vừa bỏ, nhưng bản mới hơn thì mời', () => {
  const { api } = world(), at = 1_000_000, day = 86_400_000;
  assert.equal(api.waitingRelease({}, at), null); assert.equal(api.waitingRelease(using(A), at), null); assert.equal(api.waitingRelease({ ...using(A), ...next(A) }, at), null, 'chính bản đang dùng');
  const w = api.waitingRelease({ ...using(A), ...next(B) }, at); assert.deepEqual([w.build, w.from, w.later, w.auto], [B, '9.9.8', false, false]);
  const later = { ...using(A), ...next(B), hoan: { build: B, until: at + 3 * day } };
  assert.equal(api.waitingRelease(later, at + 2 * day).later, true); assert.equal(api.waitingRelease(later, at + 4 * day).later, false); assert.equal(api.waitingRelease({ ...later, ...next(C) }, at).later, false, '"Để sau" chỉ áp cho đúng bản đó');
  // Đã quay về bản A vì bản B trục trặc.
  const pinned = { ...using(A), ghim: true, bo: B, truoc: { version: '9.9.9', build: B } };
  assert.equal(api.waitingRelease({ ...pinned, ...next(B) }, at), null); assert.equal(api.waitingRelease({ ...pinned, ...next(C) }, at).build, C);
  // Máy ghim từ bản trước 4.27.0 không có `bo`: bản bị bỏ nằm ở `truoc`.
  const old = { ...pinned, bo: undefined }; assert.equal(api.leftRelease(old), B); assert.equal(api.waitingRelease({ ...old, ...next(B) }, at), null); assert.equal(api.waitingRelease({ ...old, ...next(C) }, at).build, C);
  assert.equal(api.waitingRelease({ ...pinned, ...next(C), tuDong: true }, at).auto, false, 'đang ghim thì bản mới hơn cũng phải hỏi, dù đã bật tự cập nhật');
  assert.equal(api.waitingRelease({ ...using(A), ...next(B), tuDong: true }, at).auto, true);
});

test('chạm dấu trang khi phần mềm đang mở: hỏi kho ngay (không còn quãng nghỉ 20 phút) và mở hộp hỏi khi có bản mới', async () => {
  const w = world({ state: { ...using(A), ...next(B) }, meta: { 'goi-ban': B, 'cap-nhat': { at: 1_800_000_000_000 - 60_000, ok: true, build: B } }, remote: B });
  w.api.startUpdateWatch(() => w.ui, () => false); await tick();
  assert.deepEqual([w.log.asked, w.log.now?.build, w.log.opened, w.log.toasts.length], [0, B, 0, 0], 'vừa mở: nút phiên bản sáng ngay, chưa hỏi gì');
  w.api.tappedAgain(); await tick(); assert.deepEqual([w.log.asked, w.log.opened], [1, 1], 'mới kiểm một phút trước vẫn hỏi');
  w.pass(1000); w.api.tappedAgain(); await tick(); assert.deepEqual([w.log.asked, w.log.opened], [1, 1], 'chạm hai lần liền: không hỏi, không mở lần hai');
  w.pass(60_000); w.api.tappedAgain(); await tick(); assert.deepEqual([w.log.asked, w.log.opened], [2, 2]);
});

test('phần mềm tự thấy bản mới thì báo ở góc, không quá nửa giờ một lần; chọn "Để sau" thì thôi báo nhưng nút phiên bản vẫn sáng', async () => {
  const w = world({ state: { ...using(A), ...next(B) } });
  assert.equal((await w.api.offerUpdate(w.ui, 'im')).build, B); assert.equal(w.log.toasts.length, 0);
  await w.api.offerUpdate(w.ui, 'lai'); assert.equal(w.log.toasts.length, 1); assert.deepEqual([w.log.toasts[0].title, w.log.toasts[0].buttons, w.log.toasts[0].sticky], ['Có bản mới 9.9.9', ['Cập nhật', 'Để sau'], true]);
  w.pass(20 * 60_000); await w.api.offerUpdate(w.ui, 'gio'); assert.equal(w.log.toasts.length, 1); w.pass(11 * 60_000); await w.api.offerUpdate(w.ui, 'gio'); assert.equal(w.log.toasts.length, 2);
  w.log.toasts[1].onButton(1); await tick(); assert.equal(w.db.meta['phat-hanh'].hoan.build, B); w.pass(3_600_000); await w.api.offerUpdate(w.ui, 'lai'); await w.api.offerUpdate(w.ui, 'cham');
  assert.deepEqual([w.log.toasts.length, w.log.opened, w.log.now.build], [2, 0, B]); await w.api.offerUpdate(w.ui, 'nut'); assert.equal(w.log.opened, 1, 'tự bấm Kiểm tra thì vẫn hỏi');
  // Đã bật tự cập nhật: một dòng báo, kèm nút dùng ngay.
  const auto = world({ state: { ...using(A), ...next(B), tuDong: true } }); await auto.api.offerUpdate(auto.ui, 'lai'); assert.deepEqual([auto.log.toasts[0].title, auto.log.toasts[0].buttons], ['Đã tải bản 9.9.9 về máy', ['Dùng ngay']]);
  // Không có gì mới: không báo, nút phiên bản tắt.
  const none = world({ state: using(A) }); assert.equal(await none.api.offerUpdate(none.ui, 'cham'), null); assert.deepEqual([none.log.toasts.length, none.log.opened, none.log.waiting], [0, 0, [null]]);
});

test('lúc nào hỏi kho: vừa mở là hỏi dù mới kiểm xong, tab hiện lại, có mạng lại, nửa giờ một lần khi đang hiện; tab đã nhường quyền thì thôi', async () => {
  const w = world({ state: using(A), meta: { 'cap-nhat': { at: 1_800_000_000_000 - 1000, ok: true, build: A } } }); let retired = false;
  w.api.startUpdateWatch(() => w.ui, () => retired); await tick();
  assert.equal(w.log.timers.length, 1); assert.ok(w.log.timers[0].ms <= 3000, `chờ ${w.log.timers[0].ms} ms`); w.log.timers[0].fn(); await tick(); assert.equal(w.log.asked, 1, 'mở lại trang trong vòng 20 phút vẫn hỏi');
  assert.equal(w.log.intervals.length, 1); assert.ok(w.log.intervals[0].ms <= 30 * 60_000);
  w.events.visibilitychange(); await tick(); assert.equal(w.log.asked, 1, 'vừa hỏi xong thì nghỉ ba phút'); w.pass(4 * 60_000); w.events.visibilitychange(); await tick(); assert.equal(w.log.asked, 2);
  w.pass(4 * 60_000); w.events.online(); await tick(); assert.equal(w.log.asked, 3);
  w.pass(30 * 60_000); w.log.intervals[0].fn(); await tick(); assert.equal(w.log.asked, 4); w.TOP.document.visibilityState = 'hidden'; w.pass(30 * 60_000); w.log.intervals[0].fn(); await tick(); assert.equal(w.log.asked, 4, 'tab đang bị che: để dành');
  retired = true; w.TOP.document.visibilityState = 'visible'; w.api.tappedAgain(); w.events.visibilitychange(); await tick(); assert.equal(w.log.asked, 4);
});

test('kho đã có bản mới nằm sẵn trong máy mà sổ chưa ghi: lần kiểm kế tiếp ghi lại để nút phiên bản sáng lên', async () => {
  const w = world({ state: using(A), meta: { 'goi-ban': B }, remote: B });
  const r = await w.api.checkForUpdate(); assert.equal(r.ok, true); assert.equal(w.db.meta['phat-hanh'].moi.build, B); assert.deepEqual(w.db.meta['phat-hanh'].moi.notes, ['Một ý.']);
});

test('bản cũ đang được trao quyền: dấu trang gọi show() của nó, bản mới nhất mượn cú chạm đó để hỏi kho', async () => {
  const w = world({ state: { ...using(C), ...next(A) }, handover: { from: A, to: C, why: 'hoan' } });
  w.api.startUpdateWatch(() => w.ui, () => false); await tick(); w.TOP.__GSCB_SAFARI__.show(); await tick(); assert.deepEqual([w.log.shown, w.log.asked, w.log.opened], [1, 1, 1]);
});

test('quay về bản trước thì ghi lại bản đã bỏ; lên bản mới nhất thì xoá', async () => {
  const w = world({ state: { ...using(B), truoc: { version: '9.9.7', build: A } } }); const text = (b) => `/* Giáo Sư Cùi Bắp 9.9.9 — thử. Bản dựng ${b}. */ __GSCB_SAFARI__`;
  w.db.goi = { dung: text(B), truoc: text(A), js: text(B) }; const back = await w.api.switchRelease('previous'); assert.deepEqual([back.dung.build, back.ghim, back.bo], [A, true, B]);
  const up = await w.api.switchRelease('newest'); assert.deepEqual([up.dung.build, up.ghim, up.bo], [B, false, '']);
});

test('lớp vỏ: show() của dấu trang hỏi kho, đổi bản tại chỗ chờ ghi xong dữ liệu rồi mới dừng bản cũ, có đường dự phòng tải lại trang', () => {
  const main = read('safari/src/90-main.js'), ui = read('safari/src/50-ui.js');
  assert.match(main, /show: \(\) => \{ hub\.ui\.show\(\); tappedAgain\(\); \}/);
  const swap = SRC.slice(SRC.indexOf('async function swapInPlace'), SRC.indexOf('/** Cho bản vừa chọn chạy'));
  const order = ['hub.store.drain()', "retire('doi-ban')", 'ui.dispose()', 'delete TOP.__GSCB_SAFARI__', 'runBundleText(text)', 'TOP.location.reload()'].map((part) => swap.indexOf(part));
  assert.ok(order.every((at, i) => at > 0 && (i === 0 || at > order[i - 1])), JSON.stringify(order));
  assert.match(SRC, /if \(await swapInPlace\(ui\)\) return;/); assert.match(main, /if \(why === 'doi-ban'\) return;/);
  assert.match(ui, /data-act="ver" data-el="ver"/); assert.match(ui, /Nút phiên bản|nút phiên bản/i);
  assert.doesNotMatch(SRC, /everyMs: 6 \* 3600/); assert.match(ui, /khi anh chạm dấu trang, và nửa giờ một lần/);
});
