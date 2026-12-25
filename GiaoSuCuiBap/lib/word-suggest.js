/* ============================================================================
 *  GỢI Ý NGAY DƯỚI Ô TÌM GÓI THẦU (4.28.0)
 *
 *  Chạm vào ô trống: hiện các lượt vừa tìm, chạm một cái là chạy lại. Đang gõ: hiện tên công trình, tên gói mà máy ĐÃ GẶP có những chữ đó, nên chỉ cần
 *  nhớ một hai chữ là chọn được đúng tên. Quên bật bộ gõ tiếng Việt thì dòng đầu là chữ đã đọc lại ("hoof chuwas" → hồ chứa).
 *  Gợi ý lấy từ dữ liệu trên máy, không hỏi e-GP, không gửi chữ đang gõ đi đâu.
 *
 *  Danh sách nằm NGAY DƯỚI ô nhập và đẩy phần bên dưới xuống, không phải khung thả đè lên: đè lên thì che mất ô Tỉnh và nút Tìm gói thầu, bấm vào đó lại
 *  thành chọn nhầm một gợi ý. Cũng vì vậy mà rời ô nhập thì danh sách vẫn đứng yên: thu lại đúng lúc ngón tay đang chạm ô khác là trang nhảy, chạm trượt.
 * ========================================================================== */
import { markHtml } from './text-match.js';
import { icon } from './icons.js';

const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GLYPH = { recent: 'clock', name: 'flow', fix: 'refresh' };
let serial = 0;

/** HTML của danh sách. `items`: [{kind, text, sub}]. Tách riêng để kiểm thử được. */
export function wordListHtml(items, { id = 'ws', active = -1, typed = '', head = '' } = {}) {
  return `${head ? `<div class="sg-head">${esc(head)}</div>` : ''}${items.map((item, i) => `<div class="sg-opt ws-opt${i === active ? ' is-active' : ''}" role="option" id="${id}-o${i}" data-i="${i}" aria-selected="${i === active}">${icon(GLYPH[item.kind] || 'search', 16)}<span class="grow"><span class="sg-title">${item.kind === 'name' ? markHtml(item.text, [typed]) : esc(item.text)}</span>${item.sub ? `<span class="sg-sub">${esc(item.sub)}</span>` : ''}</span></div>`).join('')}`;
}

/** Hiện tối đa chừng này dòng, để ô Tỉnh và nút tìm vẫn còn trên màn hình. */
export const WORD_ROWS = 4;
/**
 * @param {HTMLInputElement} input
 * @param {{ask: (text:string) => Promise<object[]>, recent: () => object[], pick: (item:object) => void}} options
 */
export function attachWordSuggest(input, { ask, recent, pick }) {
  const id = `ws-${++serial}`, host = input.parentElement, pop = document.createElement('div');
  pop.className = 'ws-pop'; pop.id = id; pop.hidden = true; pop.setAttribute('role', 'listbox'); pop.setAttribute('aria-label', 'Gợi ý từ dữ liệu trên máy');
  input.after(pop);
  for (const [name, value] of Object.entries({ role: 'combobox', 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': id })) input.setAttribute(name, value);
  let items = [], active = -1, open = false, timer = 0, turn = 0, muted = false;

  const paint = () => {
    const typed = input.value.trim();
    pop.innerHTML = wordListHtml(items, { id, active, typed, head: typed ? '' : 'Vừa tìm, chạm để tìm lại' });
    if (active >= 0) input.setAttribute('aria-activedescendant', `${id}-o${active}`); else input.removeAttribute('aria-activedescendant');
  };
  const hide = () => { clearTimeout(timer); turn++; open = false; active = -1; pop.hidden = true; host.removeAttribute('data-hints'); input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  function show(list) {
    // Trả lời về sau khi người dùng đã sang ô khác thì thôi, để trang không nhảy.
    if (document.activeElement !== input) return;
    items = list.slice(0, WORD_ROWS);
    if (!items.length) { hide(); return; }
    active = -1; open = true; pop.hidden = false; host.setAttribute('data-hints', input.value.trim() ? 'names' : 'recent'); input.setAttribute('aria-expanded', 'true'); paint();
  }
  async function refresh() {
    const text = input.value.trim(), mine = ++turn;
    if (!text) { show(recent()); return; }
    if (text.length < 2 || /[,;|]/.test(text)) { hide(); return; }
    const list = await ask(text).catch(() => []);
    if (mine === turn && input.value.trim() === text) show(list);
  }
  const choose = (item) => { hide(); muted = true; pick(item); setTimeout(() => { muted = false; }, 60); };

  input.addEventListener('focus', () => { if (!muted && !input.value.trim()) void refresh(); });
  input.addEventListener('click', () => { if (!open && !input.value.trim()) void refresh(); });
  input.addEventListener('input', () => { if (muted) return; clearTimeout(timer); timer = setTimeout(() => { void refresh(); }, 160); });
  // Trước bộ bắt phím của trang (lib/enter-search.js): đang trỏ vào một dòng thì Enter là chọn dòng đó, không trỏ thì Enter là tìm.
  input.addEventListener('keydown', (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape' && open) { event.preventDefault(); hide(); return; }
    if (event.key === 'Enter') { if (open && active >= 0) { event.preventDefault(); choose(items[active]); } else hide(); return; }
    if (!open || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
    event.preventDefault();
    active = event.key === 'ArrowDown' ? (active + 1) % items.length : active <= 0 ? items.length - 1 : active - 1;
    paint(); pop.querySelector('.is-active')?.scrollIntoView?.({ block: 'nearest' });
  }, true);
  // Giữ con trỏ ở ô nhập khi chạm vào danh sách: bàn phím iPad khỏi thụt xuống giữa chừng làm trượt cú chạm.
  pop.addEventListener('pointerdown', (event) => event.preventDefault());
  pop.addEventListener('mousedown', (event) => event.preventDefault());
  pop.addEventListener('click', (event) => { const row = event.target.closest?.('[data-i]'); if (row) choose(items[Number(row.dataset.i)]); });
  return { hide, refresh };
}
