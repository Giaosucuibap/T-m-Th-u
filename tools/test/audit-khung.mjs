/* ============================================================================
 *  PHÉP ĐO "KHUNG KHÔNG DÍNH NHAU" — chạy NGAY TRONG TRANG (4.27.0)
 *
 *  Hai khung xếp trên dưới phải hở nhau. Lỗi hay gặp: khoảng hở do một dòng nằm GIỮA hai khung tạo ra (tìm kiếm đã
 *  lưu, báo lỗi, tiến độ…); dòng ấy ẩn đi là hai khung dính liền. Máy có sẵn dữ liệu thì không thấy, máy mới cài thì
 *  thấy ngay — nên chụp ảnh một trạng thái là không đủ. Hàm này thử MỌI cặp khối có thể đứng cạnh nhau: hiện hai khối
 *  lên, ẩn các khối tắt được ở giữa, đo khoảng hở rồi trả nguyên trạng.
 *
 *  Dùng: `await page.evaluate(gluedBoxes, MIN_GAP)` → [{ a, b, gap, between }]. Xem tools/test/ui-shots.mjs.
 * ========================================================================== */
export const MIN_GAP = 6;

/** Cặp không bao giờ cùng hiện như phép thử giả định, kèm lý do. Thêm vào đây phải nói được vì sao. */
export const NEVER_ADJACENT = {
  'analytics.html': [/^section#p-/, /^section#p-/, 'mỗi lúc chỉ một thẻ của trang được mở'],
  'contractors.html': [/^div\.card$/, /^div#results/, '#summary và #results luôn bật, tắt cùng nhau']
};

export function gluedBoxes(minGap) {
  const main = document.querySelector('main'); if (!main) return [];
  const out = [];
  const name = (el) => `${el.tagName.toLowerCase()}${el.id ? `#${el.id}` : ''}${[...el.classList].filter((c) => c !== 'hidden').slice(0, 2).map((c) => `.${c}`).join('')}`;
  const css = (el) => getComputedStyle(el);
  const byFlag = (el) => el.hidden || el.classList.contains('hidden');   // khối do mã bật tắt
  const gone = (el) => byFlag(el) || css(el).display === 'none';
  const clear = (c) => c === 'transparent' || /,\s*0\)$/.test(c);
  const framed = (el, side) => { const s = css(el); return (parseFloat(s[`border${side}Width`]) > 0 && s[`border${side}Style`] !== 'none' && !clear(s[`border${side}Color`])) || !clear(s.backgroundColor) || s.backgroundImage !== 'none' || s.boxShadow !== 'none'; };
  const inFlow = (el) => !['SCRIPT', 'STYLE', 'TEMPLATE', 'DIALOG', 'DATALIST'].includes(el.tagName) && !['absolute', 'fixed'].includes(css(el).position);
  /** Khung thật ở mép dưới / mép trên của một khối bọc không viền. */
  const edge = (el, side, deep = 0) => {
    if (framed(el, side)) return el; if (deep > 3) return null;
    const kids = [...el.children].filter((k) => inFlow(k) && !gone(k) && k.getBoundingClientRect().height > 0);
    return kids.length ? edge(side === 'Bottom' ? kids[kids.length - 1] : kids[0], side, deep + 1) : null;
  };
  const show = (el) => {
    const was = { hidden: el.hidden, cls: el.getAttribute('class') }; el.hidden = false; if (was.cls !== null) el.classList.remove('hidden');
    let stub = null; if (!el.textContent.trim() && !el.querySelector('input,select,button,img,svg')) { stub = document.createElement('i'); stub.textContent = 'thử'; el.append(stub); }
    return () => { stub?.remove(); if (was.cls !== null) el.setAttribute('class', was.cls); el.hidden = was.hidden; };
  };
  const hide = (el) => { const was = el.getAttribute('style'); el.style.setProperty('display', 'none', 'important'); return () => (was === null ? el.removeAttribute('style') : el.setAttribute('style', was)); };
  const scan = (box, deep) => {
    const kids = [...box.children].filter(inFlow);
    for (let i = 0; i < kids.length; i++) for (let j = i + 1; j < kids.length; j++) {
      const mid = kids.slice(i + 1, j); if (mid.some((m) => !gone(m))) break;   // có khối luôn hiện ở giữa
      const undo = [show(kids[i]), show(kids[j]), ...mid.map(hide)];
      const up = edge(kids[i], 'Bottom'), down = edge(kids[j], 'Top');
      if (up && down) {
        const a = up.getBoundingClientRect(), b = down.getBoundingClientRect(), gap = Math.round((b.top - a.bottom) * 10) / 10;
        const stacked = Math.min(a.right, b.right) - Math.max(a.left, b.left) > 40 && b.top > a.top + 2;
        if (a.height > 1 && b.height > 1 && stacked && gap < minGap && gap > -24) out.push({ a: name(kids[i]), b: name(kids[j]), gap, between: mid.map(name).join(' ') });
      }
      undo.reverse().forEach((f) => f());
    }
    // Vào tiếp các khối bọc không viền (section, div): bên trong chúng cũng là các khung xếp chồng. Trong một khung có viền thì các phần dính nhau là cố ý.
    if (deep < 3) for (const k of kids) { const undo = byFlag(k) ? show(k) : null; if (css(k).display !== 'none' && !framed(k, 'Top') && !['TABLE', 'UL', 'OL'].includes(k.tagName)) scan(k, deep + 1); undo?.(); }
  };
  scan(main, 0);
  return out;
}

/** Lọc các cặp đã biết là không cùng hiện; trả về câu báo gọn cho từng chỗ còn lại. */
export function describeGlued(page, found) {
  const [a, b] = NEVER_ADJACENT[page] || [];
  return (found || []).filter((f) => !(a && a.test(f.a) && b.test(f.b))).map((f) => `${page}: ${f.a} dính ${f.b} (hở ${f.gap}px${f.between ? `, khi ẩn ${f.between}` : ''})`);
}
