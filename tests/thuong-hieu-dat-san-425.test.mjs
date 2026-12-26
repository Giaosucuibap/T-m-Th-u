/* ============================================================================
 *  4.25.0 — THƯƠNG HIỆU ĐẶT SẴN TRONG GÓI CÀI
 *
 *  Gói cài có thể mang sẵn logo và tên công ty (GiaoSuCuiBap/lib/brand-default.js): máy chưa nạp gì thì dùng luôn,
 *  không ai phải vào Cấu hình. Mỗi máy vẫn tự quyết — nạp logo khác, hoặc tắt hẳn. Bài này dùng một thương hiệu
 *  GIẢ (công ty không có thật) truyền qua tham số, nên kết quả không phụ thuộc gói cài hiện đang đặt thương hiệu nào.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import {
  BRAND_KEY, MIRROR_KEY, builtinBrand, isBrandOff, loadBrand, normalizeBrand, readMirror, resolveBrand, watchBrand, writeMirror
} from '../GiaoSuCuiBap/lib/company-brand.js';
import { DEFAULT_BRAND } from '../GiaoSuCuiBap/lib/brand-default.js';
import { buildPack, presetBrand } from '../safari/build.mjs';
import { brandModuleSource } from '../tools/release/dat-thuong-hieu.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), 'utf8').replace(/\r\n/g, '\n');
const PNG = `data:image/png;base64,${'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=='}`;
const PNG2 = PNG.replace('AAAAAEAAAAB', 'AAAAAEAAAAC');
const PRESET = { name: 'Công ty TNHH Xây lắp An Bình', short: 'Xây lắp An Bình', thumb: PNG, dataUrl: PNG2 };
const store = (init = {}) => { const map = new Map(Object.entries(init)); return { getItem: (k) => (map.has(k) ? map.get(k) : null), setItem: (k, v) => map.set(k, String(v)), removeItem: (k) => map.delete(k), map }; };

test('thứ tự: logo máy tự nạp → thương hiệu đặt sẵn → không có; { off: true } tắt hẳn kể cả thương hiệu đặt sẵn', () => {
  const preset = builtinBrand(PRESET);
  assert.deepEqual(preset, { logo: PNG2, thumb: PNG, name: PRESET.name, short: 'Xây lắp An Bình', builtin: true });
  assert.deepEqual(resolveBrand(null, PRESET), preset, 'chưa nạp gì → thương hiệu đặt sẵn');
  assert.deepEqual(resolveBrand(undefined, PRESET), preset);
  assert.deepEqual(resolveBrand({}, PRESET), preset, 'mục lưu rỗng cũng coi như chưa nạp');
  const own = resolveBrand({ dataUrl: PNG2, name: 'Công ty CP Thuỷ lợi Sông Hinh' }, PRESET);
  assert.equal(own.short, 'Thuỷ lợi Sông Hinh');
  assert.equal(own.builtin, undefined, 'logo của máy không mang dấu "đặt sẵn"');
  assert.equal(resolveBrand({ name: 'Công ty TNHH Bình Minh' }, PRESET).logo, '', 'máy chỉ nạp tên: không mượn logo đặt sẵn của công ty khác');
  assert.equal(resolveBrand({ off: true }, PRESET), null);
  assert.equal(resolveBrand({ off: true, dataUrl: PNG, name: 'x' }, PRESET), null, 'dấu tắt thắng mọi thứ khác trong mục lưu');
  assert.equal(isBrandOff({ off: 'true' }), false, 'chỉ đúng giá trị true mới là tắt');
  // Gói không đặt thương hiệu: y như trước 4.25.0.
  assert.equal(resolveBrand(null, null), null);
  assert.equal(builtinBrand(null), null);
  assert.equal(builtinBrand({ name: '', thumb: 'javascript:alert(1)' }), null, 'thương hiệu đặt sẵn cũng phải qua kiểm ảnh');
});

test('bản sao trong localStorage: chưa có → thương hiệu đặt sẵn (vẽ ngay, không nháy); đã tắt → ghi dấu tắt; đổi lại thì gỡ dấu', () => {
  const s = store();
  assert.deepEqual(readMirror(s, PRESET), builtinBrand(PRESET));
  // Thương hiệu đặt sẵn cũng được ghi vào bản sao: lớp vỏ của bản Safari và nút nổi của bản tự mở chỉ đọc bản sao.
  assert.equal(writeMirror(builtinBrand(PRESET), s), 'full');
  assert.deepEqual(JSON.parse(s.getItem(MIRROR_KEY)), { thumb: PNG, name: PRESET.name, short: 'Xây lắp An Bình' });
  assert.equal(writeMirror(null, s, { off: true }), 'off');
  assert.deepEqual(JSON.parse(s.getItem(MIRROR_KEY)), { off: true });
  assert.equal(readMirror(s, PRESET), null, 'đã tắt: trang mở sau không vẽ nháy thương hiệu đặt sẵn');
  assert.equal(writeMirror(null, s), 'removed');
  assert.equal(s.getItem(MIRROR_KEY), null);
  assert.deepEqual(readMirror(s, PRESET), builtinBrand(PRESET));
  assert.equal(readMirror(store({ [MIRROR_KEY]: 'không phải JSON' }), PRESET), null, 'bản sao hỏng: không vẽ gì cho tới khi đọc xong kho');
});

test('đọc kho và nghe thay đổi: ba trạng thái đi đúng tới mọi trang đang mở', async () => {
  const s = store(), listeners = [];
  let stored = null;
  const api = { storage: { local: { get: async () => ({ [BRAND_KEY]: stored }) }, onChanged: { addListener: (fn) => listeners.push(fn) } } };
  assert.equal((await loadBrand(api, s, PRESET)).builtin, true);
  assert.ok(s.getItem(MIRROR_KEY).includes('An Bình'));
  stored = { off: true };
  assert.equal(await loadBrand(api, s, PRESET), null);
  assert.deepEqual(JSON.parse(s.getItem(MIRROR_KEY)), { off: true });
  const seen = [];
  watchBrand((brand) => seen.push(brand), api, s, PRESET);
  listeners[0]({ [BRAND_KEY]: { newValue: { name: 'Công ty TNHH Bình Minh' } } }, 'local');
  assert.equal(seen[0].short, 'Bình Minh');
  listeners[0]({ [BRAND_KEY]: { newValue: undefined } }, 'local');                 // "Bỏ logo của tôi": về thương hiệu đặt sẵn
  assert.equal(seen[1].builtin, true);
  assert.ok(s.getItem(MIRROR_KEY).includes('An Bình'));
  listeners[0]({ [BRAND_KEY]: { newValue: { off: true } } }, 'local');               // "Không hiện logo công ty"
  assert.equal(seen[2], null);
  assert.deepEqual(JSON.parse(s.getItem(MIRROR_KEY)), { off: true });
  // Kho hỏng: dùng bản sao (đang ghi dấu tắt) — không tự bật lại thương hiệu đặt sẵn.
  assert.equal(await loadBrand({ storage: { local: { get: async () => { throw new Error('hỏng'); } } } }, s, PRESET), null);
});

test('tệp lib/brand-default.js đang nằm trong kho đúng dạng; công cụ sinh tệp cho ra đúng dạng mà bản Safari đọc được', () => {
  const current = read('GiaoSuCuiBap/lib/brand-default.js');
  assert.match(current, /^export const DEFAULT_BRAND = (?:null|Object\.freeze\(\{[^\n]*\}\));$/m);
  assert.equal((current.match(/^export /gm) || []).length, 1, 'chỉ một giá trị xuất ra');
  // Giá trị đang đặt (nếu có) phải là một thương hiệu hợp lệ: có tên, ảnh nhỏ và ảnh in đều là ảnh điểm dạng data URL.
  if (DEFAULT_BRAND !== null) {
    const brand = builtinBrand();
    assert.ok(brand && brand.name.length >= 4 && brand.thumb.startsWith('data:image/') && brand.logo.startsWith('data:image/'));
    assert.ok(brand.thumb.length <= 200_000, `ảnh nhỏ ${brand.thumb.length} ký tự — vượt mức của bản sao trong localStorage`);
    assert.deepEqual(presetBrand(current), { name: brand.name, short: DEFAULT_BRAND.short || brand.short, thumb: brand.thumb });
  } else assert.equal(presetBrand(current), null);
  // Công cụ: sinh → đọc lại bằng chính mô-đun và bằng bộ dựng bản Safari.
  const made = brandModuleSource(PRESET);
  assert.ok(made.startsWith('/*') && made.endsWith('});\n'));
  assert.equal(made.slice(0, made.indexOf('export const')), current.slice(0, current.indexOf('export const')), 'giữ nguyên phần ghi chú đầu tệp');
  assert.deepEqual(presetBrand(made), { name: PRESET.name, short: PRESET.short, thumb: PNG });
  const context = vm.createContext({});
  vm.runInContext(made.replace('export const', 'var'), context);
  assert.deepEqual(JSON.parse(JSON.stringify(context.DEFAULT_BRAND)), PRESET);
  assert.match(brandModuleSource(null), /export const DEFAULT_BRAND = null;\n$/);
  assert.throws(() => presetBrand('export const DEFAULT_BRAND = { name: "sửa tay" };'), /không đúng dạng/);
});

test('bản Safari: gói mang bản nhỏ của thương hiệu đặt sẵn cho màn chờ; lớp vỏ theo đúng thứ tự tắt → bản sao → đặt sẵn', () => {
  const branded = buildPack({ overrides: { 'lib/brand-default.js': brandModuleSource(PRESET) } });
  assert.deepEqual(branded.pack.brand, { name: PRESET.name, short: PRESET.short, thumb: PNG });
  assert.notEqual(branded.pack.build, buildPack({ overrides: { 'lib/brand-default.js': brandModuleSource(null) } }).pack.build, 'đổi thương hiệu là đổi mã bản dựng');
  assert.equal(buildPack({ overrides: { 'lib/brand-default.js': brandModuleSource(null) } }).pack.brand, null);
  assert.throws(() => buildPack({ overrides: { 'khong-co.js': '' } }), /không phải một tệp văn bản của tiện ích/);
  // Hàm đọc bản sao của lớp vỏ, chạy thật với ba trạng thái.
  const ui = read('safari/src/50-ui.js');
  const fn = ui.slice(ui.indexOf('function readBrandMirror()'), ui.indexOf('const ICON_BACK'));
  const run = (raw, pack, broken = false) => {
    const context = vm.createContext({ PACK: { brand: pack }, BRAND_MIRROR: 'gscb_brand_v1', TOP: { localStorage: { getItem: () => { if (broken) throw new Error('bị khoá'); return raw; } } } });
    return JSON.parse(JSON.stringify(vm.runInContext(`${fn}; readBrandMirror()`, context)));
  };
  const pack = { name: PRESET.name, short: PRESET.short, thumb: PNG };
  assert.deepEqual(run(null, pack), { thumb: PNG, name: PRESET.name, short: PRESET.short }, 'lần mở đầu trên máy: logo đặt sẵn có ngay ở màn chờ');
  assert.equal(run('{"off":true}', pack), null);
  assert.deepEqual(run(JSON.stringify({ thumb: PNG2, name: 'Công ty CP Sông Hinh', short: 'Sông Hinh' }), pack), { thumb: PNG2, name: 'Công ty CP Sông Hinh', short: 'Sông Hinh' });
  assert.deepEqual(run(null, pack, true), { thumb: PNG, name: PRESET.name, short: PRESET.short }, 'localStorage bị khoá: vẫn có thương hiệu đặt sẵn');
  assert.equal(run(null, null), null, 'gói không đặt thương hiệu: như trước 4.25.0');
  assert.equal(run(null, { name: '', short: '', thumb: 'javascript:alert(1)' }), null);
});

test('trang Cấu hình: ba trạng thái có nút và lời ghi chú riêng; "Lưu" không kế thừa dấu tắt', () => {
  const js = read('GiaoSuCuiBap/options.js'), html = read('GiaoSuCuiBap/options.html');
  assert.match(html, /<p id="logoBuiltin" class="small hidden" role="note"><\/p>/);
  assert.match(html, /<button id="logoOff" class="btn light hidden" type="button">Không hiện logo công ty<\/button>/);
  assert.match(js, /await chrome\.storage\.local\.set\(\{ \[LOGO_KEY\]: \{ off: true, savedAt: Date\.now\(\) \} \}\);/);
  assert.match(js, /const own = logoOwn\(\) \? logoCurrent : null;[^\n]*\n\s+const source = logoPending\?\.dataUrl \|\| own\?\.dataUrl \|\| '';/);
  assert.match(js, /const entry = \{ \.\.\.\(own \|\| \{\}\), name, savedAt: Date\.now\(\) \};/);
  assert.match(js, /\$\('logoRemove'\)\.textContent = off \? 'Hiện lại logo đặt sẵn' : preset \? 'Bỏ logo của tôi, dùng logo đặt sẵn' : 'Gỡ logo và tên';/);
  assert.match(js, /\$\('logoOff'\)\.classList\.toggle\('hidden', !preset \|\| off\);/);
  // Tên công ty đặt sẵn chỉ đi vào trang qua esc() hoặc textContent/placeholder.
  for (const m of js.matchAll(/\$\{([^}]*preset\.name[^}]*)\}/g)) assert.match(m[1], /^esc\(/, `chèn tên công ty vào HTML phải qua esc(): ${m[0]}`);
  assert.equal(normalizeBrand({ name: '<b>x</b>' }).name, '<b>x</b>', 'tên được giữ nguyên văn — nơi vẽ phải tự mã hoá');
});
