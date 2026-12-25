/* ============================================================================
 *  KHO CỦA TIỆN ÍCH (chrome.storage.local) TRÊN IndexedDB CỦA SAFARI
 *
 *  Giữ đúng ngữ nghĩa của Chrome: giá trị đi qua JSON, đọc ra là bản sao, mỗi lần ghi
 *  phát onChanged cho mọi khung. Dữ liệu nằm trong IndexedDB của trang muasamcong
 *  trên chính máy này — không gửi đi đâu. Không mở được IndexedDB (duyệt riêng tư
 *  đời cũ) thì chạy tạm trong bộ nhớ và báo rõ là dữ liệu sẽ mất khi đóng tab.
 *
 *  Ba ngăn: `local` (chrome.storage.local của tiện ích), `meta` (việc riêng của lớp vỏ:
 *  báo thức, bản đã cài, tuỳ chọn hiển thị, tình trạng phát hành) và `goi` — các bản của
 *  chính tệp cuibap.js: `js` (bản tải về mới nhất), `dung` (bản đang dùng), `truoc` (bản
 *  trước, để quay về). Dấu trang đọc ngăn `goi`, khoá `js` khi không tải được tệp từ
 *  GitHub; tên kho, tên ngăn và tên khoá vì thế phải khớp với mã dấu trang trong
 *  safari/build.mjs. Việc ghi các bản nằm ở 80-phat-hanh.js.
 * ========================================================================== */
const DB_NAME = 'gscb-safari';

/* ------------------------------------------------------- KHÔNG ĐỂ GIAO DỊCH DỞ KHI TRANG BỊ ẨN (4.25.0)
 * Người dùng chuyển trang thì WebKit cất trang cũ vào bộ đệm Quay lại (back/forward cache): cả trang bị "đông lạnh"
 * nguyên trạng, kể cả một giao dịch IndexedDB chưa xong. Kho thì dùng CHUNG cho mọi trang muasamcong, nên trang kế
 * tiếp đọc hoặc ghi đúng ngăn đó sẽ chờ mãi — người dùng thấy Cùi Bắp đứng ở màn chờ. Bộ thử bắt được lỗi này hai
 * lần ("Hết hạn chờ: phần mềm khởi động"); nguyên nhân được tách riêng bằng thí nghiệm không dùng mã Cùi Bắp
 * (WebKit 2.52, 01/12/2026, 8 lượt mỗi kiểu):
 *     đang ghi một loạt rồi chuyển trang ................ trang sau kẹt 2/8
 *     đang duyệt con trỏ rồi chuyển trang ............... trang sau kẹt GHI 8/8
 *     chốt giao dịch ngay sau khi phát lệnh (commit) .... 0/8, dữ liệu còn đủ
 *     huỷ giao dịch dở lúc trang bị ẩn (pagehide) ....... trang sau đọc được ngay (6/6); chỉ đóng kho thì vẫn kẹt (3/3)
 * Ba lớp chống, đều ở tệp này:
 *   1. Giao dịch nào của lớp vỏ cũng được CHỐT NGAY sau khi phát lệnh: phần còn lại bộ máy lưu trữ của trình duyệt tự
 *      làm nốt, không cần trang còn sống. Đọc cả ngăn dùng getAll thay con trỏ để chốt ngay được.
 *   2. Lúc trang bị ẩn, giao dịch nào còn dở thì HUỶ (giao dịch đã chốt thì lệnh huỷ bị từ chối — đúng ý).
 *   3. Các khung do Cùi Bắp dựng (trang của tiện ích, phần nền — kho lịch sử dùng IndexedDB riêng với giao dịch nhiều
 *      bước, không chốt sớm được) được bọc bằng guardTransactions(): huỷ giao dịch dở lúc trang bị ẩn.
 * commit() có từ Safari 15; máy không có thì còn lớp 2. */
const LIVE_TX = new Set();
function trackTx(tx, live = LIVE_TX) {
  live.add(tx);
  const done = () => live.delete(tx);
  tx.addEventListener('complete', done);
  tx.addEventListener('abort', done);
  return tx;
}
function commitNow(tx) { try { if (typeof tx.commit === 'function') tx.commit(); } catch { /* đã chốt hoặc đã xong */ } }
function abortLive(live) {
  for (const tx of [...live]) { try { tx.abort(); } catch { /* đã chốt hoặc đã xong: bộ máy lưu trữ tự làm nốt */ } }
  live.clear();
}
TOP.addEventListener('pagehide', () => abortLive(LIVE_TX));

/** Bọc IDBDatabase.transaction của MỘT khung do Cùi Bắp dựng: ghi nhớ giao dịch đang dở, huỷ chúng khi trang bị ẩn.
 *  Không đụng tới cửa sổ chính (trang muasamcong) hay các khung chứa trang e-GP — mã của họ, kho của họ. */
function guardTransactions(win) {
  try {
    const proto = win.IDBDatabase && win.IDBDatabase.prototype;
    if (!proto || typeof proto.transaction !== 'function' || proto.transaction.__gscb) return false;
    const live = new Set(), original = proto.transaction;
    const wrapped = function transaction(...args) {
      const tx = original.apply(this, args);
      try { trackTx(tx, live); } catch { /* không theo dõi được giao dịch này */ }
      return tx;
    };
    wrapped.__gscb = true;
    proto.transaction = wrapped;
    win.addEventListener('pagehide', () => abortLive(live));
    return true;
  } catch { return false; }
}

function idbOpen() {
  return new Promise((resolve) => {
    let request;
    try { request = TOP.indexedDB.open(DB_NAME, 1); } catch { resolve(null); return; }
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const store of ['local', 'meta', 'goi']) if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => resolve(null);
    request.onblocked = () => resolve(null);
  });
}
function idbReadAll(db, store) {
  return new Promise((resolve, reject) => {
    let tx;
    try { tx = trackTx(db.transaction(store, 'readonly')); } catch (error) { reject(error); return; }
    // Hai lệnh, cùng một giao dịch (cùng một ảnh chụp của ngăn), cùng thứ tự khoá — rồi chốt ngay.
    const os = tx.objectStore(store), keys = os.getAllKeys(), values = os.getAll();
    commitNow(tx);
    tx.oncomplete = () => {
      const out = new Map(), names = keys.result || [], items = values.result || [];
      for (let i = 0; i < names.length; i++) out.set(String(names[i]), items[i]);
      resolve(out);
    };
    tx.onabort = () => reject(tx.error || new Error('Lượt đọc kho bị huỷ.'));
  });
}
function idbGet(db, store, key) {
  return new Promise((resolve) => {
    try {
      const tx = trackTx(db.transaction(store, 'readonly'));
      const request = tx.objectStore(store).get(key);
      commitNow(tx);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(undefined);
      tx.onabort = () => resolve(undefined);
    } catch { resolve(undefined); }
  });
}
function idbWrite(db, store, { puts = [], dels = [], clear = false }) {
  return new Promise((resolve, reject) => {
    const tx = trackTx(db.transaction(store, 'readwrite'));
    const os = tx.objectStore(store);
    if (clear) os.clear();
    for (const key of dels) os.delete(key);
    for (const [key, value] of puts) os.put(value, key);
    commitNow(tx);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error('Giao dịch IndexedDB bị huỷ.'));
  });
}

function createStore() {
  const memory = new Map();          // khoá → chuỗi JSON
  const meta = new Map();            // dữ liệu riêng của lớp vỏ (báo thức, bản đã cài)
  const watchers = new Set();        // {win, event} của từng khung đang nghe onChanged
  let db = null, chain = Promise.resolve(), lastWriteError = '', frozen = false;

  async function init() {
    db = await idbOpen();
    if (!db) { note('error', 'kho', 'Không mở được IndexedDB — dữ liệu chỉ nằm trong bộ nhớ của tab này.'); return; }
    try {
      for (const [key, value] of await idbReadAll(db, 'local')) if (typeof value === 'string') memory.set(key, value);
      for (const [key, value] of await idbReadAll(db, 'meta')) meta.set(key, value);
    } catch (error) { note('error', 'kho', error); }
    // Xin Safari giữ dữ liệu lâu dài (không bắt buộc được cấp).
    // Kết quả (được hứa giữ hay không) hiện ở bảng Chẩn đoán; Safari tự quyết theo mức độ dùng trang.
    try { TOP.navigator.storage?.persist?.().then((granted) => { hub.timing.persisted = Boolean(granted); }, () => {}); } catch { /* không hỗ trợ */ }
  }

  function persist(store, change) {
    if (!db || frozen) return Promise.resolve();
    chain = chain.then(() => idbWrite(db, store, change)).catch((error) => {
      lastWriteError = String(error?.message || error);
      note('error', 'kho', `Không ghi được dữ liệu xuống máy: ${lastWriteError}`);
    });
    return chain;
  }

  function wantedKeys(keys) {
    if (keys === undefined || keys === null) return { names: [...memory.keys()], defaults: null };
    if (typeof keys === 'string') return { names: [keys], defaults: null };
    if (Array.isArray(keys)) return { names: keys.map(String), defaults: null };
    if (typeof keys === 'object') return { names: Object.keys(keys), defaults: keys };
    throw new TypeError('Tham số khoá của storage không hợp lệ.');
  }

  function read(win, keys) {
    const { names, defaults } = wantedKeys(keys);
    const out = new win.Object();
    for (const name of names) {
      if (memory.has(name)) out[name] = win.JSON.parse(memory.get(name));
      else if (defaults && defaults[name] !== undefined) out[name] = cloneInto(win, defaults[name]);
    }
    return out;
  }

  /** Giá trị cũ / mới của một khoá: chỉ dựng lại khi có người đọc tới (4.25.6). Trang nào cũng nghe thay đổi của kho (logo công ty),
   *  mà mỗi lần ghi một lượt tra cứu là vài MB: dựng sẵn cả hai giá trị cho người chỉ hỏi tên khoá là làm đứng màn hình vô ích. */
  function lazyValue(change, prop, text, win) {
    Object.defineProperty(change, prop, { configurable: true, enumerable: true, get() {
      const value = win.JSON.parse(text);
      Object.defineProperty(change, prop, { value, writable: true, configurable: true, enumerable: true });
      return value;
    } });
  }
  function announce(changes) {
    const names = Object.keys(changes);
    if (!names.length) return;
    for (const watcher of [...watchers]) {
      if (!watcher.event.hasListeners()) continue;
      let copy;
      try {
        copy = new watcher.win.Object();
        for (const name of names) {
          const change = new watcher.win.Object();
          if (changes[name].oldText !== undefined) lazyValue(change, 'oldValue', changes[name].oldText, watcher.win);
          if (changes[name].newText !== undefined) lazyValue(change, 'newValue', changes[name].newText, watcher.win);
          copy[name] = change;
        }
      } catch { watchers.delete(watcher); continue; }   // khung đã bị huỷ
      watcher.event._fire(copy, 'local');
    }
  }

  function write(items) {
    if (!items || typeof items !== 'object') return Promise.reject(new TypeError('storage.set cần một đối tượng.'));
    const changes = {}, puts = [];
    for (const name of Object.keys(items)) {
      const text = JSON.stringify(items[name]);
      if (text === undefined) continue;
      const old = memory.get(name);
      if (old === text) continue;
      memory.set(name, text);
      puts.push([name, text]);
      changes[name] = { oldText: old, newText: text };
    }
    return persist('local', { puts }).then(() => announce(changes));
  }

  function remove(keys) {
    const names = typeof keys === 'string' ? [keys] : Array.isArray(keys) ? keys.map(String) : [];
    const changes = {}, dels = [];
    for (const name of names) {
      if (!memory.has(name)) continue;
      changes[name] = { oldText: memory.get(name), newText: undefined };
      memory.delete(name);
      dels.push(name);
    }
    return persist('local', { dels }).then(() => announce(changes));
  }

  function clear() {
    const changes = {};
    for (const [name, text] of memory) changes[name] = { oldText: text, newText: undefined };
    memory.clear();
    return persist('local', { clear: true }).then(() => announce(changes));
  }

  function bytes(keys) {
    const { names } = wantedKeys(keys);
    let total = 0;
    for (const name of names) if (memory.has(name)) total += name.length + memory.get(name).length;
    return total;
  }

  /** Vùng storage cho một khung (`win`): trả Promise, và vẫn gọi callback nếu mã cũ truyền vào. */
  function areaFor(win) {
    const done = (promise, callback) => {
      if (typeof callback === 'function') { promise.then((value) => callback(value), (error) => { note('error', 'kho', error); callback(); }); return undefined; }
      return promise;
    };
    return {
      QUOTA_BYTES: 10 * 1024 * 1024 * 1024,
      get(keys, callback) { if (typeof keys === 'function') { callback = keys; keys = null; } return done(Promise.resolve().then(() => read(win, keys)), callback); },
      set(items, callback) { return done(write(items), callback); },
      remove(keys, callback) { return done(remove(keys), callback); },
      clear(callback) { return done(clear(), callback); },
      getBytesInUse(keys, callback) { if (typeof keys === 'function') { callback = keys; keys = null; } return done(Promise.resolve().then(() => bytes(keys)), callback); },
      setAccessLevel() { return Promise.resolve(); }
    };
  }

  return {
    init, areaFor, watchers,
    isPersistent: () => Boolean(db) && !lastWriteError,
    writeError: () => lastWriteError,
    keyCount: () => memory.size,
    totalBytes: () => bytes(null),
    /** Tab này đã nhường quyền cho tab khác: thôi ghi xuống máy. */
    freeze() { frozen = true; },
    /** Chờ mọi lượt ghi đang xếp hàng xuống hết máy (4.27.0, đổi bản tại chỗ: bản mới phải đọc được dữ liệu mới nhất). */
    async drain() { for (let last = null; last !== chain;) { last = chain; await last; } },
    getMeta: (key) => meta.get(key),
    setMeta(key, value) { meta.set(key, value); return persist('meta', { puts: [[key, value]] }); }
  };
}
