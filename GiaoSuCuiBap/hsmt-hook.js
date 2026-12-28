/*
 * Giáo Sư Cùi Bắp — hsmt-hook.js  (chạy trong MAIN world của trang e-GP, 4.31.0)
 *
 * ĐỌC HỒ SƠ MỜI THẦU. Trên e-GP, bấm một chương của E-HSMT ở trang chi tiết gói thầu thì mở ra một trang riêng ("e-Bidding | LCNT"); trang đó tải về một tệp do máy chủ in ra rồi vẽ lên
 * màn hình. Tệp này chỉ làm hai việc, đều là ĐỌC:
 *   1. Ở trang chi tiết: trong vài giây hsmt-content.js bấm hộ tên chương, giữ lại địa chỉ mà trang định mở, thay vì để bật ra cửa sổ mới.
 *   2. Ở trang xem hồ sơ: chép lại tệp PDF, hoặc phần chữ, mà CHÍNH TRANG vừa tải về.
 * Không tự gọi máy chủ của e-GP, không sửa yêu cầu nào của trang, không đụng mã reCAPTCHA. Không chuyển tiêu đề yêu cầu, cookie hay mã phiên ra ngoài.
 *
 * Phần /egp/ của e-GP còn là nơi nhà thầu đăng nhập để lập và nộp hồ sơ dự thầu. Ở các trang đó tệp này không cài gì cả: chỉ chạy ở trang XEM (địa chỉ có "view" hoặc "formCode") và ở tab do
 * phần mềm tự mở (hsmt-content.js đánh dấu bằng window.name).
 */
(() => {
  if (window.__GSCB_HSMT__) return;
  const OUT = 'GSCB_HSMT_PAGE', IN = 'GSCB_HSMT_CONTENT', MAX_FILE = 24 * 1024 * 1024, MAX_TEXT = 1_500_000;
  const DETAIL = /\/contractor-selection\/?$/.test(location.pathname), VIEWER = /^\/egp\/.*view/i.test(location.pathname) || (/^\/egp\//.test(location.pathname) && /[?&]formCode=/i.test(location.search));
  if (!DETAIL && !VIEWER && window.name !== 'gscb-hsmt') return;
  window.__GSCB_HSMT__ = true;
  const post = (type, payload, transfer) => { try { window.postMessage({ source: OUT, type, payload }, location.origin, transfer); } catch { /* trang đang đóng */ } };

  /* ------------------------------------------------------------------ giữ địa chỉ trang định mở --- */
  let undo = null, last = '';
  const caught = (value) => { let url; try { url = new URL(String(value), location.href); } catch { return; } if (!/^https?:$/.test(url.protocol) || url.href === last) return; last = url.href; post('LINK', { url: url.href }); };
  const away = (link) => /^https?:/i.test(link.href) && (link.target === '_blank' || new URL(link.href).pathname !== location.pathname);
  function arm(ms) {
    undo?.(); last = '';
    const open = window.open, click = HTMLAnchorElement.prototype.click;
    // Nhiều trang mở cửa sổ trống trước rồi mới gán địa chỉ: đưa cho nó một cửa sổ giả để hứng.
    const fake = function (url) { if (url) caught(url); const place = { assign: caught, replace: caught, get href() { return ''; }, set href(value) { caught(value); } }; return { closed: false, opener: null, focus() {}, blur() {}, close() {}, document: { open() {}, write() {}, close() {}, body: {} }, get location() { return place; }, set location(value) { caught(value); } }; };
    const press = function () { if (away(this) && !this.hasAttribute('download')) { caught(this.href); return undefined; } return click.call(this); };
    const onClick = (event) => { const link = event.target?.closest?.('a[href]'); if (link && away(link)) { event.preventDefault(); caught(link.href); } };
    window.open = fake; HTMLAnchorElement.prototype.click = press; document.addEventListener('click', onClick, true);
    const timer = setTimeout(() => undo?.(), ms);
    undo = () => { clearTimeout(timer); undo = null; if (window.open === fake) window.open = open; if (HTMLAnchorElement.prototype.click === press) HTMLAnchorElement.prototype.click = click; document.removeEventListener('click', onClick, true); };
  }
  /* ------------------------------------------------------------------ chép tệp, chép chữ trang vừa tải --- */
  let watching = false;
  function watch() {
  if (watching) return; watching = true;
  /** Chữ đáng gửi về: có nhắc tới hợp đồng tương tự hoặc năng lực, kinh nghiệm. Bộ bóc ở nền mới quyết định dùng được hay không. */
  const WORTH = /tương\s*tự|năng\s*lực\s*và\s*kinh\s*nghiệm|loại\s*kết\s*cấu/iu;
  const isPdf = (bytes) => { for (let i = 0; i < Math.min(1024, bytes.length - 4); i++) if (bytes[i] === 37 && bytes[i + 1] === 80 && bytes[i + 2] === 68 && bytes[i + 3] === 70) return true; return false; };
  const sent = new Set();
  function sendFile(bytes, from) {
    if (!bytes || bytes.length < 200 || bytes.length > MAX_FILE || !isPdf(bytes)) return false;
    const key = `${bytes.length}:${bytes[bytes.length >> 1]}:${bytes[bytes.length >> 2]}:${bytes[bytes.length >> 3]}`; if (sent.has(key)) return true; sent.add(key);
    const copy = bytes.slice(); post('FILE', { bytes: copy, from }, [copy.buffer]); return true;
  }
  const fromBase64 = (text) => { try { const raw = atob(text), out = new Uint8Array(raw.length); for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i); return out; } catch { return null; } };
  /** Trong câu trả lời JSON: tệp PDF ghi dạng base64, hoặc đoạn chữ, đoạn HTML nói về năng lực. */
  function lookInside(data, from) {
    const texts = []; let nodes = 0, size = 0;
    const walk = (value, depth) => {
      if (value === null || value === undefined || depth > 14 || ++nodes > 60_000) return;
      if (typeof value === 'string') {
        if (value.length > 1000) { const at = value.slice(0, 80).indexOf('JVBERi0'); if (at >= 0) { sendFile(fromBase64(value.slice(at).replace(/[^A-Za-z0-9+/=]/g, '')), from); return; } }
        if (/^\s*[[{]/.test(value) && value.length < MAX_TEXT) { let inner = null; try { inner = JSON.parse(value); } catch { /* chữ thường */ } if (inner && typeof inner === 'object') { walk(inner, depth + 1); return; } }
        if (value.length > 40 && WORTH.test(value) && size < MAX_TEXT) { texts.push(value.slice(0, MAX_TEXT - size)); size += value.length; }
        return;
      }
      if (typeof value === 'object') for (const one of Array.isArray(value) ? value : Object.values(value)) walk(one, depth + 1);
    };
    walk(data, 0); if (texts.length) post('TEXT', { texts, from });
  }
  const parse = (text) => { try { return JSON.parse(text); } catch { return null; } };
  /** Chỉ giữ đường dẫn, bỏ hẳn phần tham số: tham số có thể mang mã phiên. */
  const pathOf = (url) => { try { return new URL(String(url || ''), location.href).pathname.slice(0, 200); } catch { return ''; } };
  function takeText(text, from) { const data = /^\s*[[{"]/.test(text) ? parse(text) : null; if (typeof data === 'string') lookInside([data], from); else if (data) lookInside(data, from); else if (/^\s*JVBERi0/.test(text)) lookInside([text], from); else if (/<table/i.test(text) && WORTH.test(text)) post('TEXT', { texts: [text.slice(0, MAX_TEXT)], from }); }
  function take(bytes, type, url) {
    const from = pathOf(url); if (sendFile(bytes, from) || bytes.length > MAX_FILE || /^(?:image|audio|video|font)\/|javascript|css|wasm/.test(type)) return;
    takeText(new TextDecoder().decode(bytes), from);
  }
  const skip = (url) => /\.(?:js|css|png|jpe?g|svg|gif|woff2?|ttf|ico|map)(?:$|\?)/i.test(String(url || '')) || /recaptcha|google/i.test(String(url || ''));
  /** Trình xem PDF hay tải tệp theo từng khúc (trả lời 206): gom đủ các khúc mới thành tệp. */
  const parts = new Map();
  function takePart(bytes, range, url) {
    const m = /bytes (\d+)-\d+\/(\d+)/.exec(range || ''); if (!m) return; const start = Number(m[1]), total = Number(m[2]), key = pathOf(url); if (!(total > 0) || total > MAX_FILE || start >= total) return;
    const one = parts.get(key)?.total === total ? parts.get(key) : { total, bytes: new Uint8Array(total), have: [] }; parts.set(key, one); one.bytes.set(bytes.subarray(0, total - start), start); one.have.push([start, start + bytes.length]);
    let end = 0; for (const [from, to] of one.have.sort((x, y) => x[0] - y[0])) { if (from > end) return; end = Math.max(end, to); } if (end >= total) { parts.delete(key); sendFile(one.bytes, key); }
  }
  const realFetch = window.fetch;
  if (typeof realFetch === 'function') window.fetch = async function (...args) {
    const response = await realFetch.apply(this, args);
    try { const url = response.url || String(args[0]?.url || args[0]); if (response.ok && !skip(url)) { const type = response.headers.get('content-type') || '', range = response.status === 206 ? response.headers.get('content-range') : ''; response.clone().arrayBuffer().then((buffer) => (response.status === 206 ? takePart(new Uint8Array(buffer), range, url) : take(new Uint8Array(buffer), type, url))).catch(() => {}); } } catch { /* không đọc được thì thôi */ }
    return response;
  };
  const realSend = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (...args) {
    this.addEventListener('load', () => {
      try {
        const url = this.responseURL; if (this.status < 200 || this.status > 299 || skip(url)) return; const type = this.getResponseHeader('content-type') || '', kind = this.responseType, whole = (bytes) => (this.status === 206 ? takePart(bytes, this.getResponseHeader('content-range'), url) : take(bytes, type, url));
        if (kind === 'arraybuffer') whole(new Uint8Array(this.response)); else if (kind === 'blob') this.response?.arrayBuffer().then((buffer) => whole(new Uint8Array(buffer))).catch(() => {});
        else if (kind === 'json') lookInside(this.response, pathOf(url)); else if (kind === '' || kind === 'text') takeText(this.responseText || '', pathOf(url));
      } catch { /* không đọc được thì thôi */ }
    }, { once: true });
    return realSend.apply(this, args);
  };
  // Trang gói tệp vào blob rồi đưa cho khung xem PDF của trình duyệt: không có yêu cầu mạng nào để chép, nên chép ngay lúc tạo địa chỉ blob.
  const realCreate = URL.createObjectURL;
  URL.createObjectURL = function (value) { if (value instanceof Blob && value.size > 200 && value.size < MAX_FILE && !/^(?:image|audio|video|font)\/|javascript|css/.test(value.type)) value.arrayBuffer().then((buffer) => sendFile(new Uint8Array(buffer), 'blob')).catch(() => {}); return realCreate.call(this, value); };
  }
  // Trang chi tiết: để nguyên mọi thứ cho tới khi hsmt-content.js bảo (trang do phần mềm tự mở). Có nơi hiện Chương III ngay tại chỗ, không mở trang mới, nên ở đó cũng phải chép được.
  if (DETAIL) window.addEventListener('message', (event) => { if (event.source !== window || event.data?.source !== IN) return; if (event.data.type === 'ARM') arm(Math.min(20_000, Math.max(200, Number(event.data.payload?.ms) || 0))); else if (event.data.type === 'WATCH') watch(); });
  else watch();
  post('READY', { page: DETAIL ? 'chi-tiet' : 'ho-so' });
})();
