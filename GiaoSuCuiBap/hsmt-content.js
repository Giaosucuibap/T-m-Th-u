/*
 * Giáo Sư Cùi Bắp — hsmt-content.js  (cầu nối giữa trang e-GP và phần nền cho việc đọc hồ sơ mời thầu, 4.31.0)
 *
 * Trang nào phần mềm tự mở để đọc thì nền trả lời "go"; trang người dùng tự mở thì chỉ đứng nhìn: thấy Chương III là nhớ hộ, không bấm gì.
 *   Trang chi tiết gói thầu   mở thẻ "Hồ sơ mời thầu", tìm dòng "Chương III", bấm hộ đúng dòng đó rồi báo địa chỉ trang xem hồ sơ cho nền.
 *   Trang xem hồ sơ           chuyển tệp PDF (hsmt-hook.js chép được) về nền; trang vẽ bằng bảng HTML thì đọc thẳng bảng trên trang.
 * Tìm theo CHỮ nhìn thấy, không theo tên lớp CSS: e-GP đổi giao diện thì chữ "Hồ sơ mời thầu", "Chương III" vẫn còn. Không bao giờ bấm nút tải về, nộp, đăng ký, đăng nhập.
 */
(() => {
  const PAGE = 'GSCB_HSMT_PAGE', CONTENT = 'GSCB_HSMT_CONTENT', FLAG = 'gscb-hsmt', DETAIL = /\/contractor-selection\/?$/.test(location.pathname);
  const VIEWER = /^\/egp\/.*view/i.test(location.pathname) || (/^\/egp\//.test(location.pathname) && /[?&]formCode=/i.test(location.search));
  if (!DETAIL && !VIEWER && window.name !== FLAG) return;
  /** Địa chỉ lúc trang vừa mở: ứng dụng của e-GP có thể tự đổi địa chỉ sau đó, nền vẫn phải nhận ra đúng trang mình đã mở. */
  const AT = location.href, send = (type, payload) => chrome.runtime.sendMessage({ type, payload: { url: AT, ...payload } }).catch(() => null);
  const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const clean = (value) => String(value ?? '').replace(/\s+/g, ' ').trim();
  const fold = (value) => clean(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase();
  let stopped = false; window.addEventListener('pagehide', () => { stopped = true; }, { once: true });
  const step = (name, detail = '') => send('HSMT_STEP', { name, detail: clean(detail).slice(0, 300) });

  /* ------------------------------------------------------------------ bảng HTML → cùng hình dạng với bảng đọc từ PDF --- */
  function blocksOf(root) {
    const out = [];
    for (const table of root.querySelectorAll('table')) {
      if (table.querySelector('table')) continue; const grid = [];
      [...table.rows].forEach((row, r) => {
        grid[r] ||= []; let c = 0; const cells = [];
        for (const cell of row.cells) {
          while (grid[r][c]) c++;
          for (let y = 0; y < (cell.rowSpan || 1) && y < 60; y++) for (let x = 0; x < (cell.colSpan || 1) && x < 30; x++) (grid[r + y] ||= [])[c + x] = true;
          const text = String(cell.innerText || cell.textContent || '').replace(/[ \t\u00a0]+/g, ' ').trim(); if (text) cells.push({ left: c * 100, right: (c + (cell.colSpan || 1)) * 100, text: text.slice(0, 20_000) }); c += cell.colSpan || 1;
        }
        if (cells.length) out.push({ kind: 'row', page: 1, cells });
      });
      if (out.length > 3000) break;
    }
    return out;
  }
  const textOf = (root) => String(root.innerText || root.textContent || '').slice(0, 600_000);
  /** Gói nào: mã nằm ở địa chỉ trang chi tiết; trang xem hồ sơ thì có khi ghi trong phần đầu của trang. */
  const noticeOf = () => (new URLSearchParams(location.search).get('notifyNo') || '').match(/IB\d{6,}/i)?.[0]?.toUpperCase() || clean(document.body?.innerText?.slice(0, 6000)).match(/\bIB\d{8,}\b/)?.[0] || '';
  const sendPage = (root, from) => send('HSMT_DOC', { no: noticeOf(), kind: 'text', blocks: blocksOf(root).slice(0, 3000), text: textOf(root), from });

  /* ------------------------------------------------------------------ chuyển dữ liệu của trang về nền --- */
  const toBase64 = (bytes) => { let raw = ''; for (let i = 0; i < bytes.length; i += 32_768) raw += String.fromCharCode.apply(null, bytes.subarray(i, i + 32_768)); return btoa(raw); };
  window.addEventListener('message', (event) => {
    if (event.source !== window || event.data?.source !== PAGE) return; const { type, payload = {} } = event.data, from = String(payload.from || '').slice(0, 200);
    if (type === 'LINK') { void send('HSMT_LINK', { link: String(payload.url || '').slice(0, 2000) }); return; }
    if (type === 'FILE' && ArrayBuffer.isView(payload.bytes)) { void send('HSMT_DOC', { no: noticeOf(), kind: 'pdf', data: toBase64(payload.bytes), from }); return; }
    if (type === 'TEXT' && Array.isArray(payload.texts)) {
      const blocks = [], texts = [];
      for (const text of payload.texts.slice(0, 200)) { if (/<[a-z][^>]*>/i.test(text)) { const page = new DOMParser().parseFromString(text, 'text/html'); blocks.push(...blocksOf(page.body)); texts.push(textOf(page.body)); } else texts.push(String(text)); }
      void send('HSMT_DOC', { no: noticeOf(), kind: 'text', blocks: blocks.slice(0, 3000), text: texts.join('\n').slice(0, 900_000), from });
    }
  });

  /* ------------------------------------------------------------------ trang chi tiết: vài dòng cho biết gói này là gì --- */
  /** Nhãn và giá trị ở phần thông tin chung nằm cạnh nhau (.infomation__content__title). */
  function factsOf() {
    const out = {}; for (const label of document.querySelectorAll('.infomation__content__title')) { const key = clean(label.innerText || label.textContent).replace(/\s*[*:]+$/, ''), value = clean(label.nextElementSibling?.innerText || label.nextElementSibling?.textContent); if (key && value && key.length < 90 && Object.keys(out).length < 60) out[key] ||= value.slice(0, 400); }
    return out;
  }

  /* ------------------------------------------------------------------ trang chi tiết: tìm tới Chương III --- */
  const shown = (el) => { if (!el?.isConnected) return false; const style = getComputedStyle(el); return style.display !== 'none' && style.visibility !== 'hidden' && (el.offsetWidth > 0 || el.getClientRects().length > 0); };
  const labelOf = (el) => clean(el.innerText || el.textContent || el.getAttribute?.('aria-label') || el.getAttribute?.('title') || '');
  /** Phần tử NHỎ NHẤT mang chữ khớp `test`. */
  function smallest(test, max = 160) {
    const fits = (el) => { const text = labelOf(el); return text && text.length <= max && test.test(fold(text)); }, out = [];
    for (const el of document.body.querySelectorAll('a,button,li,td,th,span,div,p,h1,h2,h3,h4,h5,h6,label,strong,b,[role=tab]')) { if (!fits(el) || [...el.children].some(fits)) continue; out.push(el); if (out.length > 80) break; } return out;
  }
  async function waitFor(find, ms) { for (const end = Date.now() + ms; Date.now() < end && !stopped;) { const got = find(); if (got) return got; await pause(250); } return null; }
  const press = (el) => { for (const type of ['mousedown', 'mouseup']) el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true })); if (typeof el.click === 'function') el.click(); else el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); };
  /** Không bao giờ bấm: nút làm thay đổi hồ sơ, tài khoản, và nút tải tệp về máy. */
  const DANGER = /nop (?:ho so|thau|e-?hsdt)|dang ky|dang nhap|dang xuat|xoa|huy bo|rut (?:ho so|thau)|thanh toan|mua (?:ho so|e-?hsmt)|tai (?:ve|xuong|tat ca|file|tep)|download/;
  const risky = (el) => DANGER.test(fold(labelOf(el))) || /download|tai-?ve/i.test(`${el.getAttribute?.('class') || ''} ${el.getAttribute?.('title') || ''} ${el.getAttribute?.('src') || ''}`);
  const TAB = /^(?:e-?)?(?:hsmt|ho so moi thau)(?:\W.{0,20})?$/, GOALS = [/nang luc.{0,12}kinh nghiem/, /\bchuong (?:iii|3)\b/, /tieu chuan danh gia/];
  const tabs = () => smallest(TAB, 60).filter((el) => shown(el) && !risky(el)).sort((a, b) => Number(Boolean(b.closest('a,button,[role=tab],li'))) - Number(Boolean(a.closest('a,button,[role=tab],li'))) || labelOf(a).length - labelOf(b).length);
  const pressed = new WeakSet();
  /** Những chỗ có thể bấm quanh một dòng: thẻ bấm được bọc nó, chính nó, rồi các nút và biểu tượng cùng hàng. */
  function targetsOf(node) {
    const row = node.closest('tr,li,[class*=row],[class*=item]') || node.parentElement || node, around = labelOf(row).length < 400 ? row.querySelectorAll('a,button,[role=button],[onclick],[class*=icon],i,svg,img') : [];
    return [...new Set([node.closest('a,button,[role=button],[onclick]'), node, ...around])].filter((el) => el && !pressed.has(el) && !risky(el));
  }
  /** Chỗ nên bấm kế tiếp: dòng nói thẳng "năng lực và kinh nghiệm" trước, rồi "Chương III", rồi "Tiêu chuẩn đánh giá". Bấm xong danh sách có thể xổ thêm mục con nên mỗi lần đều tìm lại. */
  function nextTarget() { for (const goal of GOALS) for (const node of smallest(goal).filter(shown)) { const [target] = targetsOf(node); if (target) return { node, target }; } return null; }
  /** Nền đã nhận được địa chỉ hoặc nội dung thì thôi bấm. */
  const enough = async () => (await send('HSMT_HELLO', { phase: 'con-can' }))?.enough === true;
  const inline = () => { const text = document.body.textContent || ''; return /hợp\s+đồng\s+(?:xây\s+lắp\s+)?tương\s+tự/iu.test(text) && /loại\s+kết\s+cấu|có\s+giá\s+trị\s+là/iu.test(text); };
  async function findChapter() {
    const tab = await waitFor(() => tabs()[0], 20_000);
    if (tab) { press(tab.closest('a,button,[role=tab]') || tab); void step('mo-the', labelOf(tab)); await pause(400); } else void step('khong-thay-the', smallest(/ho so|hsmt|chuong/, 60).slice(0, 10).map(labelOf).join(' | '));
    if (!await waitFor(nextTarget, tab ? 15_000 : 3_000)) { void step('khong-thay-chuong-3', smallest(/chuong|webform|bieu mau|danh gia|hsmt/, 90).slice(0, 12).map(labelOf).join(' | ')); return; }
    for (let count = 0; count < 12 && !stopped; count++) {
      const next = nextTarget(); if (!next) break; pressed.add(next.target); void step('bam', `${labelOf(next.node).slice(0, 80)} · ${next.target.tagName.toLowerCase()}`);
      window.postMessage({ source: CONTENT, type: 'ARM', payload: { ms: 9000 } }, location.origin); await pause(40); press(next.target);
      for (let wait = 0; wait < 4 && !stopped; wait++) { await pause(400); if (await enough()) return; }
      if (inline()) { void sendPage(document.body, 'trang-chi-tiet'); return; }                    // có nơi hiện nội dung ngay tại chỗ, không mở trang mới
    }
    // Có trang hỏi máy chủ xong mới mở Chương III: chờ thêm một lát rồi mới chịu.
    for (let wait = 0; wait < 12 && !stopped; wait++) { await pause(500); if (await enough()) return; if (inline()) { void sendPage(document.body, 'trang-chi-tiet'); return; } }
    if (!stopped) void step('bam-khong-mo', smallest(/chuong|bieu mau|danh gia/, 90).filter(shown).slice(0, 10).map(labelOf).join(' | '));
  }

  /* ------------------------------------------------------------------ trang xem hồ sơ vẽ bằng HTML --- */
  async function readPage() {
    let size = 0; for (let i = 0; i < 60 && !stopped; i++) {
      await pause(700); const roots = [document.body, ...[...document.querySelectorAll('iframe')].map((frame) => { try { return frame.contentDocument?.body; } catch { return null; } })].filter(Boolean), root = roots.find((one) => /tương\s+tự/iu.test(one.textContent || ''));
      if (!root) continue; const length = (root.textContent || '').length; if (length !== size) { size = length; continue; }          // chữ còn đang đổ ra thì chờ thêm một nhịp
      void sendPage(root, 'trang'); return;
    }
    const frames = [...document.querySelectorAll('iframe,embed,object')].map((el) => { try { return new URL(el.src || el.data || '', location.href).pathname.slice(0, 80); } catch { return '?'; } });
    if (!stopped) void step('trang-khong-co-chu', `${document.querySelectorAll('canvas').length} hình vẽ, ${document.querySelectorAll('table').length} bảng, ${frames.length} khung ${frames.slice(0, 3).join(' ')} · ${clean(document.title).slice(0, 60)}`);
  }

  async function begin() {
    const reply = await send('HSMT_HELLO', { phase: 'mo-trang' }); if (stopped) return;
    if (!DETAIL || reply?.view) { void readPage(); return; }
    if (!reply?.go) return;
    window.postMessage({ source: CONTENT, type: 'WATCH' }, location.origin);
    window.name = FLAG;                                       // trang kế tiếp mở trong chính tab này là trang của phần mềm (hsmt-hook.js đọc dấu này)
    const facts = await waitFor(() => { const got = factsOf(); return Object.keys(got).length > 3 ? got : null; }, 15_000); if (stopped) return;
    if (facts) await send('HSMT_FACTS', { facts }); else void step('khong-thay-thong-tin-chung', clean(document.title).slice(0, 80));
    if (!reply.factsOnly) await findChapter();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => void begin(), { once: true }); else void begin();
})();
