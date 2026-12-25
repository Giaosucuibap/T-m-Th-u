/* ============================================================================
 *  4.27.0 — BẢNG MÀU (người dùng yêu cầu 25/12/2026: "cho thêm màu sắc thật đẹp … trình bày thật bắt mắt")
 *
 *  Mỗi trang một gam lấy từ cảnh hồ đập Lâm Đồng. Bài này giữ ba điều để về sau thêm màu, thêm trang không làm
 *  hỏng việc đọc: trang nào cũng có gam và khớp với màu của nó trong menu; mọi cặp chữ/nền đạt 4,5:1 ở cả giao
 *  diện sáng lẫn giao diện tối của bản Safari; chữ trên dải màu không rơi vào đoạn sáng của dải.
 *  Phần đo trên trang đang chạy nằm ở tools/test/bang-doc-duoc.mjs.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (name) => fs.readFileSync(new URL(name, root), 'utf8').replace(/\r\n/g, '\n');
const theme = read('GiaoSuCuiBap/theme.css');
const shell = read('GiaoSuCuiBap/shell.js');
const pages = fs.readdirSync(new URL('GiaoSuCuiBap/', root)).filter((f) => f.endsWith('.html')).sort();
const GAMS = ['ho', 'bien', 'tim', 'cam', 'la', 'ngoc', 'hong', 'vang', 'cham', 'da'];

/* ---- tính tương phản theo WCAG 2 ---- */
const rgb = (hex) => { const h = hex.replace('#', ''); const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h; return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)); };
const lum = (c) => { const [r, g, b] = c.map((v) => { const x = Math.min(255, Math.max(0, v)) / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const over = (top, alpha, base) => base.map((v, i) => v * (1 - alpha) + top[i] * alpha);
/* Giao diện tối của bản Safari là bộ lọc invert(1) hue-rotate(180deg) đặt lên cả trang. */
const dark = (c) => { const [r, g, b] = c.map((v) => 1 - v / 255); return [-0.574 * r + 1.43 * g + 0.144 * b, 0.426 * r + 0.43 * g + 0.144 * b, 0.426 * r + 1.43 * g - 0.856 * b].map((v) => Math.min(1, Math.max(0, v)) * 255); };

/* Mỗi gam là một dòng [data-mau="…"]{--m-950:…} trong khối màu. */
const palettes = Object.fromEntries([...theme.matchAll(/\[data-mau="([a-z]+)"\]\{(--m-950[^}]+)\}/g)].map((m) => [m[1], Object.fromEntries([...m[2].matchAll(/--([a-z0-9-]+):([^;}]+)/g)].map((x) => [x[1], x[2].trim()]))]));

test('khối màu có đúng một bản trong theme.css, đủ mười gam, mỗi gam đủ biến', () => {
  assert.equal(theme.split('4.27.0 — BẢNG MÀU').length - 1, 1);
  assert.deepEqual(Object.keys(palettes).sort(), [...GAMS].sort());
  const names = ['m-950', 'm-900', 'm-800', 'm-700', 'm-650', 'm-600', 'm-300', 'm-100', 'm-50', 'm-bg', 'm-line', 'd-50', 'd-100', 'p1', 'p2', 'p3', 'p-on'];
  for (const [gam, value] of Object.entries(palettes)) {
    for (const name of names) assert.match(value[name] || '', /^#[0-9a-f]{6}$/i, `${gam}: --${name}`);
    assert.match(value['m-glow'], /^\d{1,3},\d{1,3},\d{1,3}$/, `${gam}: --m-glow`);
  }
});

test('trang nào cũng ghi sẵn gam trên thẻ <html>, khớp màu của trang đó trong menu; mọi gam nhắc tới đều có thật', () => {
  const table = new Function(`return (${/export const PAGE_COLORS = (\{[\s\S]*?\});/.exec(shell)[1]});`)();
  assert.equal(pages.length, 27);
  for (const page of pages) {
    const html = read(`GiaoSuCuiBap/${page}`);
    const own = /<html\b[^>]*\bdata-mau="([a-z]+)"/.exec(html);
    assert.ok(own, `${page}: thẻ <html> chưa có data-mau (trang sẽ hiện màu ngọc rồi mới đổi)`);
    if (table[page]) assert.equal(own[1], table[page], `${page}: khác màu trong PAGE_COLORS`);
    for (const [, gam] of html.matchAll(/data-mau="([^"]*)"/g)) assert.ok(palettes[gam], `${page}: gam "${gam}" không có trong theme.css`);
  }
  for (const [page, gam] of Object.entries(table)) { assert.ok(pages.includes(page), `PAGE_COLORS nhắc trang không có: ${page}`); assert.ok(palettes[gam], `${page}: gam lạ ${gam}`); }
  // Menu: trang nào có trong thanh điều hướng thì phải có màu riêng, không rơi về màu mặc định.
  const nav = [...shell.matchAll(/\['([a-z]+\.html)(?:[?#][^']*)?', '[a-z-]+', '[^']+'\]/g)].map((m) => m[1]);
  assert.ok(nav.length >= 20, `chỉ thấy ${nav.length} mục menu`);
  for (const href of nav) assert.ok(table[href], `menu có ${href} nhưng PAGE_COLORS thì chưa`);
});

test('chữ trên nền trong giao diện sáng: mọi cặp của cả mười gam đạt 4,5:1', () => {
  const white = '#ffffff';
  const pairs = [['m-700', white], ['m-700', 'm-50'], ['m-700', 'm-bg'], ['m-650', 'm-bg'], ['m-600', white], ['m-800', 'm-50'], ['m-800', 'm-100'], ['m-900', 'm-100'], ['m-950', 'm-100'], ['p-on', 'p1'], ['p-on', 'p2'], [white, 'm-900']];
  for (const [gam, value] of Object.entries(palettes)) for (const [ink, ground] of pairs) {
    const got = contrast(rgb(value[ink] || ink), rgb(value[ground] || ground));
    assert.ok(got >= 4.5, `${gam}: ${ink} trên ${ground} chỉ ${got.toFixed(2)}:1`);
  }
  // Chữ thường, chữ phụ của theme trên nền trang đã nhuộm màu.
  for (const [gam, value] of Object.entries(palettes)) for (const [name, ink] of [['--ink', /--ink:(#[0-9a-f]{6})/i], ['--text-2', /--text-2:(#[0-9a-f]{6})/i], ['--muted', /--muted:(#[0-9a-f]{6})/i]]) {
    const found = ink.exec(theme); assert.ok(found, name); const got = contrast(rgb(found[1]), rgb(value['m-bg']));
    assert.ok(got >= 4.5, `${gam}: ${name} trên nền trang chỉ ${got.toFixed(2)}:1`);
  }
});

test('dải màu đầu trang: phần có câu dẫn chỉ chạy tới --p2; chữ và nút bên phải (trên --p3) có nền riêng nên vẫn đủ 4,5:1', () => {
  assert.match(theme, /--dai:linear-gradient\(90deg,var\(--p1\),var\(--p2\) max\(46%,min\(100%,700px\)\),var\(--p3\)\)/);
  assert.match(theme, /\.ws-lead\{[^}]*max-width:78ch/);
  const chip = /--tren-nen:rgba\(var\(--m-glow\),(\.\d+)\);--tren-nen-2:rgba\(var\(--m-glow\),(\.\d+)\)/.exec(theme); assert.ok(chip, 'thiếu nền của chữ bên phải');
  const light = /html\[data-mau="vang"\]\{--tren-nen:rgba\(255,255,255,(\.\d+)\);--tren-nen-2:rgba\(255,255,255,(\.\d+)\)\}/.exec(theme); assert.ok(light, 'gam vàng chữ nâu cần nền sáng');
  for (const [gam, value] of Object.entries(palettes)) for (const i of [1, 2]) {
    const glow = value['m-glow'].split(',').map(Number);
    const ground = gam === 'vang' ? over([255, 255, 255], Number(light[i]), rgb(value.p3)) : over(glow, Number(chip[i]), rgb(value.p3));
    const got = contrast(rgb(value['p-on']), ground);
    assert.ok(got >= 4.5, `${gam}: chữ bên phải tiêu đề chỉ ${got.toFixed(2)}:1`);
  }
  for (const target of ['.source-link', '.density-toggle']) assert.match(theme, new RegExp(`body\\.workspace>header \\${target}[^{]*\\{[^}]*background:var\\(--tren-nen\\)`), target);
  // --p3 chỉ mang biểu tượng (ô màu 28–40 px) nên cần 3:1.
  for (const [gam, value] of Object.entries(palettes)) assert.ok(contrast(rgb(value['p-on']), rgb(value.p3)) >= 3, `${gam}: biểu tượng trên --p3`);
});

test('cửa sổ nhỏ (popup): hai nút góc phải đọc được, và màu nền của chúng không trùng tên với màu sẵn có của trang', () => {
  // 25/12/2026: nền nút mượn tên --chip, mà popup.html và workspace.css đã có --chip riêng (xanh nhạt) → chữ trắng trên nền nhạt, 1,16:1.
  for (const file of ['popup.html', 'workspace.css', 'app.css']) assert.doesNotMatch(read(`GiaoSuCuiBap/${file}`), /--tren(?:-nen)?(?:-2)?\s*:/, `${file} định nghĩa lại màu của băng tiêu đề`);
  const head = /body:has\(\.popup-launch\)>header\{[^}]*linear-gradient\(90deg,(#[0-9a-f]{6}),(#[0-9a-f]{6}) 60%,(#[0-9a-f]{6})\)/i.exec(theme); assert.ok(head, 'băng đầu popup');
  assert.match(theme, /body:has\(\.popup-launch\)>header \.btn\.ghost\{background:var\(--tren-nen\);color:var\(--tren\)\}/);
  const gam = /<html[^>]*data-mau="([a-z]+)"/.exec(read('GiaoSuCuiBap/popup.html'))[1], alpha = Number(/--tren-nen:rgba\(var\(--m-glow\),(\.\d+)\)/.exec(theme)[1]);
  for (const c of head.slice(2)) { const got = contrast([255, 255, 255], over(palettes[gam]['m-glow'].split(',').map(Number), alpha, rgb(c))); assert.ok(got >= 4.5, `nút trên ${c}: ${got.toFixed(2)}:1`); }
});

test('ô số liệu bốn màu và nút cảnh báo, nút xoá: chữ trắng đạt 4,5:1 ở cả hai đầu dải màu', () => {
  const tiles = [...theme.matchAll(/--t1:(#[0-9a-f]{6});--t2:(#[0-9a-f]{6})/gi)]; assert.ok(tiles.length >= 4, `chỉ thấy ${tiles.length} màu ô số liệu`);
  for (const [, a, b] of tiles) for (const c of [a, b]) assert.ok(contrast([255, 255, 255], rgb(c)) >= 4.5, `ô số liệu ${c}: ${contrast([255, 255, 255], rgb(c)).toFixed(2)}:1`);
  for (const kind of ['warn', 'danger']) {
    const rule = new RegExp(`\\.btn\\.${kind},\\.workspace \\.btn\\.${kind}\\{background-color:(#[0-9a-f]{6});background-image:linear-gradient\\(100deg,(#[0-9a-f]{6}),(#[0-9a-f]{6})\\)`, 'i').exec(theme);
    assert.ok(rule, `.btn.${kind}`); for (const c of rule.slice(1)) assert.ok(contrast([255, 255, 255], rgb(c)) >= 4.5, `.btn.${kind} ${c}`);
  }
});

test('giao diện tối của bản Safari: chữ của cả mười gam vẫn đạt 4,5:1 sau bộ lọc đảo màu', () => {
  const assets = read('safari/src/10-assets.js');
  const tokens = Object.fromEntries([.../SAFARI_DARK_TOKENS = ([\s\S]*?);\n/.exec(assets)[1].matchAll(/--([a-z0-9-]+):(#[0-9a-f]{6}|var\(--[a-z0-9-]+\))/gi)].map((m) => [m[1], m[2]]));
  assert.equal(tokens['m-50'], 'var(--d-50)'); assert.equal(tokens['m-100'], 'var(--d-100)');
  for (const [gam, value] of Object.entries(palettes)) {
    const pairs = [['m-700', tokens.surface], ['m-700', value['d-50']], ['m-800', value['d-50']], ['m-800', value['d-100']], ['m-900', value['d-100']], ['m-650', tokens.bg], ['m-800', tokens['surface-2']]];
    for (const [ink, ground] of pairs) {
      const got = contrast(dark(rgb(value[ink])), dark(rgb(ground)));
      assert.ok(got >= 4.5, `${gam}: ${ink} trên ${ground} trong giao diện tối chỉ ${got.toFixed(2)}:1`);
    }
  }
  // Chữ khớp từ khoá: nền tô phải thấy được trên thẻ (từ 1,6:1) mà chữ trên đó vẫn đọc rõ.
  const mark = /main mark\{background:(#[0-9a-f]{6})\}/.exec(assets)[1], ink = /--ink:(#[0-9a-f]{6})/i.exec(theme)[1];
  assert.ok(contrast(dark(rgb(ink)), dark(rgb(mark))) >= 4.5, 'chữ trên nền tô'); assert.ok(contrast(dark(rgb(mark)), dark(rgb(tokens.surface))) >= 1.6, 'nền tô so với thẻ');
  // Thẻ nào còn viết cứng nền trắng thì phải có trong danh sách bề mặt, không thì đảo ra đen kịt.
  const surfaces = /SAFARI_DARK_SURFACES = \[([\s\S]*?)\];/.exec(assets)[1]; for (const sel of ['.card', '.ws-result', '.pkg', '.plan', '.cand', '.pick']) assert.ok(surfaces.includes(`'${sel}'`), sel);
  // Băng màu, tiêu đề, ô số liệu, ô biểu tượng được đảo lại để giữ màu thật.
  const keep = /SAFARI_KEEP = \[([\s\S]*?)\];/.exec(assets)[1];
  for (const sel of ['.keep-colors', 'body.workspace>header', '.label-icon', '.metrics>*', '.kpis>*', '.popup-launch']) assert.ok(keep.includes(`'${sel}'`), sel);
  assert.match(shell, /band\.className = 'ws-band keep-colors'/); assert.match(shell, /class="nav-ico keep-colors"/);
});

test('hai hình trang trí có trong gói và không gọi mạng', () => {
  for (const name of ['dong-muc.svg', 'ho-dap.svg']) {
    const svg = read(`GiaoSuCuiBap/icons/${name}`); assert.match(svg, /^<svg\b/); assert.doesNotMatch(svg.replace(/xmlns(:\w+)?=(["'])[^"']*\2/g, ''), /https?:|<script|<image|<foreignObject|\bon\w+=/i, name);
    assert.ok(theme.includes(`icons/${name}`), `theme.css không dùng ${name}`);
  }
});
