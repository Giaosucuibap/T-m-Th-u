/* ============================================================================
 *  DANH SÁCH DÀI: CHỈ DỰNG PHẦN ĐANG XEM (4.25.6)
 *
 *  LỖI NGƯỜI DÙNG BÁO (23/12/2026): bấm vào "Kế hoạch lựa chọn nhà thầu" là treo máy, dù chưa chọn gì. Vừa
 *  mở trang, phần mềm dựng lại TOÀN BỘ kết quả lượt trước lên màn hình, mỗi kế hoạch một bảng. Đo cùng ngày,
 *  không bấm gì (thời gian màn hình đứng):
 *                                       Chrome 1366×768     nhân Safari cỡ iPad
 *      Kế hoạch, 500 kế hoạch cũ             3,1 giây              6,5 giây
 *      Kế hoạch, 2.000 kế hoạch cũ          16,4 giây             220 giây
 *      Mở thầu, 600 gói cũ                   7,7 giây              75 giây
 *      Trúng thầu, 1.500 gói cũ              6,9 giây             9,8 giây
 *  Trang Tìm gói và Kho gói không bị, vì từ trước đã chia trang.
 *
 *  Mô-đun này làm việc đó một lần cho mọi trang còn lại: giữ đủ danh sách trong bộ nhớ, chỉ dựng một trang
 *  (vài chục mục), có nút chuyển trang, ô lọc nhanh trên CẢ danh sách (thay cho tìm chữ của trình duyệt, vốn
 *  chỉ thấy phần đang dựng) và bấm tiêu đề cột vẫn sắp xếp CẢ danh sách (lib/table-sort.js). Số liệu tổng hợp
 *  và tệp Excel không lấy từ đây nên vẫn tính trên toàn bộ.
 *
 *  Đang tra cứu, dữ liệu đổi mỗi giây: chỉ thay đúng những mục có nội dung khác, để chỗ đang đọc, ô đang chọn
 *  và vị trí cuộn không bị giật.
 * ========================================================================== */
import { foldText } from './core.js';
import { cellText, sortOrder, sortWholeList } from './table-sort.js';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
/** Chữ hiện trong một mục, để lọc: bỏ thẻ HTML, đổi các ký tự đã mã hoá về chữ, bỏ dấu. */
export function searchable(html) {
  const text = String(html ?? '').replace(/<[^>]*>/g, ' ')
    .replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, name) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' }[name]));
  return foldText(text);
}

/** Phần cần dựng của một danh sách: trang `page` (kẹp vào khoảng hợp lệ) với `size` mục. */
export function pageOf(total, page, size) {
  const pages = Math.max(1, Math.ceil(total / size)), at = Math.min(Math.max(1, Math.trunc(Number(page)) || 1), pages);
  const from = (at - 1) * size;
  return { page: at, pages, from, to: Math.min(total, from + size) };
}

/** Thay MỘT mục. Khung gập người dùng đang mở thì mở lại: thẻ của gói sắp đóng thầu đổi chữ "Còn … phút" mỗi phút, không giữ là cứ mỗi phút khung tự gập. */
function swap(host, index, html) {
  const folds = () => Array.from(host.children[index]?.querySelectorAll?.('details') || []), open = folds().map((fold) => fold.open);
  host.children[index].outerHTML = html;
  const now = folds();
  if (now.length === open.length) now.forEach((fold, i) => { if (open[i]) fold.open = true; });
}

/** Thay nội dung `host` bằng các mục `next`; trang vẽ trước đó là `last` thì chỉ đổi mục nào khác chữ. Trả về số mục đã đổi. */
export function patchItems(host, last, next, empty = '') {
  if (last && next.length && last.length === next.length && last.every((html, i) => html === next[i])) return 0;
  if (last && last.length === next.length && next.length && host.children && host.children.length === next.length) {
    const changed = next.flatMap((html, i) => (last[i] === html ? [] : [i]));
    // Đổi quá nửa (sang trang khác) thì dựng lại một lượt cho nhanh; đổi vài mục thì chỉ thay đúng các mục đó.
    if (changed.length * 2 <= next.length || changed.length === 1) { for (const i of changed) swap(host, i, next[i]); return changed.length; }
  }
  if (last && !last.length && !next.length && host.dataset?.empty === empty) return 0;
  host.innerHTML = next.length ? next.join('') : empty;
  if (host.dataset) { if (next.length) delete host.dataset.empty; else host.dataset.empty = empty; }
  return next.length;
}

/**
 * @param {object} o
 * @param {Element} o.host  chỗ chứa các mục: một <div>, hoặc <tbody> của một bảng
 * @param {Element} o.nav   phần tử rỗng đặt SAU danh sách: nút chuyển trang
 * @param {Element} [o.tools] phần tử rỗng đặt TRƯỚC danh sách: ô lọc nhanh
 * @param {number} o.size   số mục mỗi trang
 * @param {string} o.noun   tên một mục: 'kế hoạch', 'gói', 'nhà thầu'…
 * @param {(item, index:number) => string} o.row  HTML của một mục — đúng MỘT phần tử gốc
 * @param {() => string} [o.empty]  HTML khi không có mục nào
 * @param {(items, info) => void} [o.onShow] gọi sau mỗi lần dựng: các mục đang hiện và {page, pages, from, to, total, all}
 */
export function pagedList({ host, nav, tools = null, size, noun = 'mục', row, empty = () => '', onShow = () => {} }) {
  let id, items = [], view = [], page = 1, query = '', sort = null, last = null, input = null, timer = 0, hay = new Map(), parsed = null;
  const isTable = String(host.tagName || '').toUpperCase() === 'TBODY';

  function textOf(item, index) {
    if (!hay.has(item)) hay.set(item, searchable(row(item, index)));
    return hay.get(item);
  }
  function arrange() {
    let list = items;
    if (sort) { const order = sortOrder(columnTexts(sort.index), sort.direction).order; list = order.map((i) => items[i]); }
    const words = foldText(query).split(/\s+/).filter(Boolean);
    view = words.length ? list.filter((item, i) => { const text = textOf(item, i); return words.every((word) => text.includes(word)); }) : list;
  }
  /** Chữ của một cột ở MỌI dòng, đọc y như đọc từ bảng trên màn hình (dựng trong <template>: không tải ảnh, không dàn trang). */
  function columnTexts(index) {
    if (!parsed || parsed.items !== items) {
      const box = host.ownerDocument.createElement('template');
      box.innerHTML = `<table><tbody>${items.map(row).join('')}</tbody></table>`;
      parsed = { items, rows: Array.from(box.content.querySelector('table').rows) };
    }
    return parsed.rows.map((tr) => (tr.cells[index] ? cellText(tr.cells[index]) : ''));
  }

  function paint() {
    const at = pageOf(view.length, page, size);
    page = at.page;
    const part = view.slice(at.from, at.to), html = part.map((item, i) => row(item, at.from + i));
    patchItems(host, last, html, query && items.length ? `<div class="notice">Không có ${esc(noun)} nào khớp “${esc(query)}”. Xoá bớt chữ trong ô lọc để xem lại.</div>` : empty());
    last = html;
    const info = { ...at, total: view.length, all: items.length };
    paintNav(info); paintTools(info);
    onShow(part, info);
  }
  function paintNav({ page: at, pages, from, to, total }) {
    if (!nav) return;
    const held = typeof document === 'object' && nav.contains?.(document.activeElement) ? document.activeElement.dataset?.go : '';
    nav.className = `pagination list-pages${pages > 1 ? '' : ' hidden'}`;
    nav.innerHTML = pages > 1
      ? `<button type="button" class="btn light" data-go="-1"${at <= 1 ? ' disabled' : ''}>← Trước</button>`
        + `<span aria-live="polite">Trang ${vn(at)}/${vn(pages)} · ${vn(from + 1)}–${vn(to)} trong ${vn(total)} ${esc(noun)}</span>`
        + `<button type="button" class="btn light" data-go="1"${at >= pages ? ' disabled' : ''}>Tiếp →</button>` : '';
    if (held) nav.querySelector(`[data-go="${held}"]:not([disabled])`)?.focus?.({ preventScroll: true });
  }
  function paintTools({ total, all }) {
    if (!tools) return;
    // Danh sách ngắn (vừa một trang) thì mắt thấy hết, không cần ô lọc.
    const on = all > size || Boolean(query);
    tools.className = `list-tools${on ? '' : ' hidden'}`;
    if (on && !input && typeof tools.querySelector === 'function') {
      tools.innerHTML = `<input type="search" data-list-filter autocomplete="off" enterkeyhint="search" placeholder="Lọc nhanh trong ${esc(noun)}…" aria-label="Lọc nhanh trong danh sách ${esc(noun)}"><span class="muted small" data-list-count aria-live="polite"></span>`;
      input = tools.querySelector('[data-list-filter]');
      input?.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(() => filter(input.value), 180); });
    }
    const count = typeof tools.querySelector === 'function' ? tools.querySelector('[data-list-count]') : null;
    if (count) count.textContent = query ? `${vn(total)}/${vn(all)} ${noun} khớp chữ đang lọc` : `${vn(all)} ${noun}`;
  }

  function filter(value) {
    const next = String(value || '').trim();
    if (next === query) return;
    query = next; page = 1; arrange(); paint();
  }
  function go(next, { scroll = true } = {}) {
    page = next; paint();
    // Về đầu danh sách, chừa chỗ cho thanh tiêu đề dính ở trên (scroll-margin-top trong theme.css). Nhảy thẳng: giao diện đặt
    // cuộn mượt cho cả trang, mà cuộn mượt qua cả chục màn hình thì phần giữa chừng trắng xoá gần một giây.
    if (scroll) (tools && !/\bhidden\b/.test(tools.className) ? tools : isTable ? host.closest('table') || host : host).scrollIntoView?.({ block: 'start', behavior: 'instant' });
  }
  nav?.addEventListener?.('click', (event) => {
    const button = event.target?.closest?.('[data-go]');
    if (button && !button.disabled) go(page + Number(button.dataset.go));
  });
  if (isTable) {
    const table = host.closest('table');
    if (table) sortWholeList(table, { texts: columnTexts, apply(index, direction) { sort = { index, direction }; page = 1; arrange(); paint(); } });
  }

  return {
    /** Đặt danh sách mới. `key` là mã của lượt tra: khác lượt trước thì về trang 1 và bỏ chữ đang lọc, cùng lượt thì giữ nguyên chỗ đang xem. */
    set(list, key) {
      if (key !== id) { id = key; page = 1; query = ''; sort = null; if (input) input.value = ''; }
      items = Array.isArray(list) ? list : [];
      hay = new Map(); parsed = null;
      arrange(); paint();
    },
    /** Dựng lại trang đang xem (nội dung mục phụ thuộc trạng thái bên ngoài, ví dụ nút bị khoá khi đang chạy). */
    repaint() { hay = new Map(); parsed = null; paint(); },
    /** Cất danh sách đi khi trang đổi cách xem. Xoá thẳng phần HTML bên ngoài mô-đun này thì lần đặt sau, nếu lại trống, câu "không có mục nào" không hiện ra nữa. */
    clear() { id = undefined; items = []; view = []; last = null; page = 1; hay = new Map(); parsed = null; host.innerHTML = ''; if (host.dataset) delete host.dataset.empty; paintNav({ page: 1, pages: 1, from: 0, to: 0, total: 0 }); },
    go, filter,
    get page() { return page; },
    get visible() { const at = pageOf(view.length, page, size); return view.slice(at.from, at.to); }
  };
}

/** Bảng dài dựng bằng mã (trang Địa bàn, Hồ sơ chủ đầu tư): phần chữ phía trên, hàng tiêu đề, các dòng chia trang, phần chữ phía dưới. */
export function pagedTable(panel, { before = '', head, after = '', items, ...options }) {
  panel.innerHTML = `${before}<div class="list-tools hidden"></div><table><thead>${head}</thead><tbody></tbody></table><div class="pagination list-pages hidden"></div>${after}`;
  const list = pagedList({ ...options, host: panel.querySelector('tbody'), nav: panel.querySelector('.list-pages'), tools: panel.querySelector('.list-tools') });
  list.set(items, 1);
  return list;
}
