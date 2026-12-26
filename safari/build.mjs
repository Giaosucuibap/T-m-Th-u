/* ============================================================================
 *  DỰNG BẢN CHẠY THẲNG TRÊN SAFARI (iPad / iPhone)
 *
 *  node safari/build.mjs                 xem tình trạng: bản ổn định trong kho so với mã nguồn
 *  node safari/build.mjs --check         (CI) bản ổn định còn nguyên vẹn, dấu trang khớp
 *  node safari/build.mjs --phat-hanh     PHÁT HÀNH: dựng từ mã nguồn hiện tại vào safari/dist
 *  node safari/build.mjs --out <thư-mục> dựng thử vào chỗ khác (không đụng bản ổn định)
 *  node safari/build.mjs --app <thư-mục> [--tu-ma-nguon]  tệp web cho app iOS (xem ios-app/README.md)
 *
 *  Sáu tệp của một bản phát hành: cuibap.js (phần mềm), phien-ban.json (số bản, mã băm), dau-trang.txt (mã dấu trang
 *  đời 1 — tải tệp mỗi lần chạm), dau-trang-2.txt (đời 2 — mở từ bản lưu sẵn trong máy), cuibap.user.js và
 *  cuibap.meta.js (bản tự mở cho ứng dụng Userscripts).
 *
 *  Gói NGUYÊN VĂN tiện ích (thư mục GiaoSuCuiBap) cùng lớp mô phỏng trong safari/src
 *  thành MỘT tệp safari/dist/cuibap.js. Dấu trang (bookmarklet) trên Safari nạp tệp
 *  này vào trang muasamcong đang mở; từ đó toàn bộ tiện ích chạy ngay trong tab đó:
 *    - background.js chạy trong một khung ẩn với `chrome.*` mô phỏng;
 *    - 23 trang giao diện chạy trong khung nhìn thấy;
 *    - page-hook.js + content.js, hsmt-hook.js + hsmt-content.js (KHÔNG sửa một ký tự) tiêm vào trang e-GP thật.
 *
 *  Những gì bộ dựng làm với mã nguồn:
 *    1. Mô-đun ES: đổi `import … from './x.js'` thành tên trần `gscb/x.js`, để import
 *       map trong từng khung trỏ tới blob URL (khung không có địa chỉ thư mục thật).
 *    2. Mô-đun giao diện có điều hướng bằng `location.…`: thêm một dòng cho `location`
 *       trỏ tới bản mô phỏng (`__gscbLocation`) — điều hướng giữa các trang tiện ích
 *       không được rời khỏi tab e-GP.
 *    3. Ảnh chèn bằng innerHTML (`src="icons/…"`): đổi sang `gscb-asset:` để trình
 *       duyệt KHÔNG gửi yêu cầu lạc sang máy chủ e-GP; lớp mô phỏng đổi tiếp sang blob.
 *  Bốn tệp chạy trong trang e-GP được đóng gói đúng từng ký tự.
 *
 *  Ký tự xuống dòng: mọi tệp văn bản được đưa về LF trước khi gói. Kho có 23 tệp của tác
 *  giả lưu kiểu Windows (CRLF), và máy Windows khi lấy mã về còn đổi cả phần còn lại sang
 *  CRLF — không chuẩn hoá thì cùng một mã nguồn mà dựng ở hai máy ra hai tệp khác nhau.
 *
 *  HAI THỨ KHÁC NHAU, CỐ Ý TÁCH RA (từ 4.22.0):
 *    - MÃ NGUỒN (GiaoSuCuiBap + safari/src): thay đổi liên tục trong lúc phát triển. Bài kiểm
 *      đầu-cuối luôn dựng từ mã nguồn rồi chạy bản vừa dựng.
 *    - BẢN ỔN ĐỊNH (safari/dist/cuibap.js): tệp mà dấu trang trên iPad của người dùng tải về.
 *      Chỉ đổi khi chạy --phat-hanh, tức sau khi bản mới đã qua đủ kiểm thử. Trước 4.22.0 hai
 *      thứ này buộc phải trùng nhau ở mọi commit, nên mỗi lần đẩy mã dở dang lên nhánh là
 *      vài phút sau máy người dùng đã chạy mã đó.
 *  --check không còn đòi "tệp trong kho trùng mã nguồn"; nó đòi tệp trong kho ĐÚNG LÀ một bản
 *  đã phát hành (mã băm khớp phien-ban.json, không ai sửa tay) và mã dấu trang không lệch.
 * ========================================================================== */
import { createHash, createPublicKey } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const EXT = path.join(ROOT, 'GiaoSuCuiBap');
const SRC = path.join(ROOT, 'safari', 'src');
const args = process.argv.slice(2);
const opt = (name, def = '') => { const i = args.indexOf(name); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
const OUT = path.resolve(opt('--out', path.join(ROOT, 'safari', 'dist')));
const CHECK = args.includes('--check');
const RELEASE = args.includes('--phat-hanh');

const TEXT = new Set(['.js', '.html', '.css', '.json', '.svg']);
const BINARY = new Set(['.png', '.woff2', '.jpg', '.jpeg', '.gif', '.ico']);
const VERBATIM = new Set(['content.js', 'page-hook.js', 'hsmt-content.js', 'hsmt-hook.js']);
/* Không đưa vào gói: tài liệu, bản bookmarklet cũ của tác giả (đã được bản này thay). */
const SKIP = (rel) => rel.endsWith('.md') || rel.endsWith('.txt') || rel.startsWith('mobile/');

export function walk(dir, base = dir, out = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full, base, out);
    else out.push(path.relative(base, full).split(path.sep).join('/'));
  }
  return out;
}

/** Mã tiện ích Chrome suy từ khoá công khai trong manifest (32 chữ a–p). */
export function extensionIdFromKey(keyBase64) {
  const der = createPublicKey({ key: Buffer.from(keyBase64, 'base64'), format: 'der', type: 'spki' }).export({ format: 'der', type: 'spki' });
  const hex = createHash('sha256').update(der).digest('hex').slice(0, 32);
  return [...hex].map((c) => String.fromCharCode(97 + parseInt(c, 16))).join('');
}

const resolveFrom = (file, spec) => path.posix.normalize(path.posix.join(path.posix.dirname(file), spec));
/** Đưa ký tự xuống dòng về LF (xem phần đầu tệp): bỏ CR đứng trước LF, và CR sót ở cuối tệp. */
export const lf = (text) => text.replace(/\r(?=\n|$)/g, '');

/** Đổi import tương đối thành tên trần `gscb/<đường dẫn>`; trả về {code, deps}. */
export function rewriteImports(file, code, exists) {
  const deps = [];
  const swap = (spec) => {
    const target = resolveFrom(file, spec);
    if (!exists(target)) throw new Error(`${file}: import "${spec}" → không có tệp ${target}`);
    deps.push(target);
    return `gscb/${target}`;
  };
  const out = code
    .replace(/(\bfrom\s*)(['"])(\.{1,2}\/[^'"\n]+)\2/g, (m, a, q, spec) => `${a}${q}${swap(spec)}${q}`)
    .replace(/(\bimport\s*)(['"])(\.{1,2}\/[^'"\n]+)\2/g, (m, a, q, spec) => `${a}${q}${swap(spec)}${q}`)
    .replace(/(\bimport\s*\(\s*)(['"])(\.{1,2}\/[^'"\n]+)\2(\s*\))/g, (m, a, q, spec, z) => `${a}${q}${swap(spec)}${q}${z}`);
  return { code: out, deps };
}

const USES_LOCATION = /(?<![.\w$])location\.(?:href|assign|replace|reload|search|hash|pathname)\b/;
const DECLARES_LOCATION = /(?:^|[;{}\n])\s*(?:export\s+)?(?:const|let|var|function|class)\s+location\b|import\s*\{[^}]*\blocation\b[^}]*\}/;
const LOCATION_SHIM = 'const location=globalThis.__gscbLocation||globalThis.location;';

/** Ghi chú phát hành (safari/ghi-chu-phat-hanh.txt): mỗi dòng một ý, hiện trong hộp "Có bản mới". */
export function releaseNotes() {
  const file = path.join(ROOT, 'safari', 'ghi-chu-phat-hanh.txt');
  if (!fs.existsSync(file)) return [];
  return lf(fs.readFileSync(file, 'utf8')).split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#')).slice(0, 8).map((line) => line.slice(0, 160));
}

/** `overrides`: { 'đường/dẫn/tệp.js': nội dung } — thay nội dung vài tệp văn bản khi dựng (bài thử dùng để dựng một gói
 *  mang thương hiệu đặt sẵn GIẢ mà không đụng tới tệp trong kho). Bản phát hành không bao giờ dùng tham số này. */
export function buildPack({ overrides = {} } = {}) {
  const manifest = JSON.parse(fs.readFileSync(path.join(EXT, 'manifest.json'), 'utf8'));
  const all = walk(EXT).filter((rel) => !SKIP(rel) && (TEXT.has(path.extname(rel)) || BINARY.has(path.extname(rel))));
  const have = new Set(all);
  for (const rel of Object.keys(overrides)) if (!have.has(rel) || !TEXT.has(path.extname(rel))) throw new Error(`overrides: ${rel} không phải một tệp văn bản của tiện ích.`);
  const read = (rel) => lf(Object.prototype.hasOwnProperty.call(overrides, rel) ? String(overrides[rel]) : fs.readFileSync(path.join(EXT, rel), 'utf8'));

  // Tệp nào là mô-đun ES: được thẻ <script type="module"> gọi, hoặc tự có import/export.
  const modules = new Set(['background.js']);
  const classic = new Set();
  for (const rel of all.filter((f) => f.endsWith('.html'))) {
    for (const tag of read(rel).match(/<script\b[^>]*>/gi) || []) {
      const src = (tag.match(/\bsrc="([^"]+)"/i) || [])[1];
      if (!src || /^[a-z]+:/i.test(src)) continue;
      const target = resolveFrom(rel, src);
      if (!have.has(target)) throw new Error(`${rel}: <script src="${src}"> → không có tệp ${target}`);
      (/\btype="module"/i.test(tag) ? modules : classic).add(target);
    }
  }
  for (const rel of all.filter((f) => f.endsWith('.js') && !VERBATIM.has(f))) {
    if (/^\s*(?:import\b[^(]|export\b)/m.test(read(rel))) modules.add(rel);
  }
  for (const rel of classic) if (modules.has(rel)) throw new Error(`${rel} vừa là mô-đun vừa là script thường.`);

  const files = {};
  const stats = { modules: 0, classic: 0, html: 0, css: 0, binary: 0, locationShim: [], assetRefs: 0 };
  for (const rel of all) {
    const ext = path.extname(rel);
    if (BINARY.has(ext)) { files[rel] = { b: fs.readFileSync(path.join(EXT, rel)).toString('base64') }; stats.binary++; continue; }
    let text = read(rel);
    if (ext === '.js' && VERBATIM.has(rel)) { files[rel] = { s: text }; continue; }
    if (ext === '.js') {
      // Ảnh chèn bằng innerHTML: không để trình duyệt gửi yêu cầu sang máy chủ e-GP.
      text = text.replace(/(\bsrc=)(["'])((?:icons|vendor|fonts)\/[^"'$\s]+)\2/g, (m, a, q, p) => {
        if (!have.has(p)) return m;
        stats.assetRefs++;
        return `${a}${q}gscb-asset:${p}${q}`;
      });
      if (modules.has(rel)) {
        text = rewriteImports(rel, text, (p) => have.has(p)).code;
        if (USES_LOCATION.test(text)) {
          if (DECLARES_LOCATION.test(text)) throw new Error(`${rel} tự khai báo "location" ở cấp cao nhất — không gắn được bản mô phỏng.`);
          text = LOCATION_SHIM + text;
          stats.locationShim.push(rel);
        }
        files[rel] = { s: text, m: 1 };
        stats.modules++;
      } else { files[rel] = { s: text }; stats.classic++; }
      continue;
    }
    if (ext === '.html') stats.html++;
    if (ext === '.css') stats.css++;
    files[rel] = { s: text };
  }

  const id = extensionIdFromKey(manifest.key);
  const shell = fs.readdirSync(SRC).filter((f) => f.endsWith('.js')).sort().map((f) => `/* ---- safari/src/${f} ---- */\n${lf(fs.readFileSync(path.join(SRC, f), 'utf8'))}`).join('\n');
  // Dấu vân tay của NỘI DUNG (không có ngày giờ): hai lần dựng cùng mã nguồn cho cùng một tệp.
  const notes = releaseNotes();
  // Từ 4.25.0 gói còn mang: địa chỉ của chính nó trên kho (để tự hỏi bản mới ở nền) và mã dấu trang đời 2 (để nút
  // "Chép mã dấu trang đời 2" trong Tuỳ chọn có thứ mà chép). Cả hai đi vào dấu vân tay.
  const urls = REFS.map((ref) => bundleUrl(ref));
  const mark2 = bookmarklet2(urls);
  // Thương hiệu đặt sẵn trong gói cài (GiaoSuCuiBap/lib/brand-default.js): lớp vỏ cần bản nhỏ của nó (ảnh nhỏ + tên) để
  // màn chờ có logo ngay ở LẦN MỞ ĐẦU TIÊN trên một máy, trước khi trang nào của tiện ích kịp ghi bản sao vào localStorage.
  const brand = presetBrand(files['lib/brand-default.js'] ? files['lib/brand-default.js'].s : '');
  const digest = createHash('sha256').update(JSON.stringify(files)).update(shell).update(JSON.stringify(notes)).update(JSON.stringify([NAP_VERSION, urls, mark2])).digest('hex');
  const pack = { version: manifest.version, build: digest.slice(0, 12), notes, nap: NAP_VERSION, urls, mark2, brand, id, manifest, files };
  const banner = `/* Giáo Sư Cùi Bắp ${manifest.version} — bản chạy thẳng trên Safari (iPad/iPhone). Bản dựng ${pack.build}.\n`
    + ' * TỆP SINH TỰ ĐỘNG bởi safari/build.mjs — đừng sửa tay. Mã nguồn: thư mục GiaoSuCuiBap và safari/src. */\n';
  const code = `${banner};(function(PACK){\n"use strict";\n${shell}\n})(${JSON.stringify(pack)});\n`;
  return { code, pack, stats, digest };
}

/**
 * Đọc thương hiệu đặt sẵn từ MÃ NGUỒN của lib/brand-default.js (tệp sinh tự động, giá trị là null hoặc một đối tượng
 * JSON thuần trong Object.freeze(…)). Trả { name, short, thumb } hoặc null. Sai dạng thì báo lỗi ngay lúc dựng.
 */
export function presetBrand(source) {
  const m = /export const DEFAULT_BRAND = (null|Object\.freeze\((\{[^\n]*\})\));/.exec(String(source || ''));
  if (!m) { if (source) throw new Error('lib/brand-default.js không đúng dạng do tools/release/dat-thuong-hieu.mjs sinh ra.'); return null; }
  if (m[1] === 'null') return null;
  const value = JSON.parse(m[2]);
  const ok = (url) => typeof url === 'string' && url.length <= 400000 && /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(url);
  const name = String(value.name || '').slice(0, 80), short = String(value.short || name).slice(0, 80), thumb = ok(value.thumb) ? value.thumb : '';
  return name || thumb ? { name, short, thumb } : null;
}

/* Kho và nhánh mà dấu trang tải tệp về. Thử lần lượt: nhánh đang phát triển trước (bản mới
   nhất), không còn nhánh đó (đã gộp rồi xoá) thì lấy ở `main`. */
export const REPO = 'Giaosucuibap/T-m-Th-u';
export const REFS = ['claude/procurement-search-extension-au3o5u', 'main'];
export const bundleUrl = (ref, repo = REPO) => `https://raw.githubusercontent.com/${repo}/${ref}/safari/dist/cuibap.js`;

/** Chuỗi JS chỉ gồm ký tự ASCII (chữ có dấu thành \uXXXX) — Safari lưu dấu trang không làm hỏng được. */
const ascii = (text) => `'${[...text].map((ch) => (ch === "'" || ch === '\\' ? `\\${ch}` : ch.charCodeAt(0) > 126 ? `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}` : ch)).join('')}'`;

/**
 * Mã của dấu trang (bookmarklet). Việc nó làm, theo thứ tự:
 *   1. Cùi Bắp đang chạy trong tab này rồi → chỉ hiện lại.
 *   2. Không phải trang muasamcong → hỏi rồi mở trang đó (mở xong chạm lại dấu trang).
 *   3. Tải safari/dist/cuibap.js từ kho GitHub (luôn hỏi bản mới). Không tải được (mất mạng,
 *      GitHub không vào được) thì chạy BẢN DỰ PHÒNG mà lần chạy trước đã cất vào IndexedDB
 *      của trang muasamcong (kho gscb-safari, ngăn goi, khoá js — xem safari/src/20-storage.js).
 *   4. Chạy tệp đó ngay trong trang muasamcong.
 * RÀNG BUỘC: một dòng, chỉ ASCII, không có ký tự %, # và dấu nháy kép — ba ký tự đó có
 * nghĩa riêng trong một địa chỉ javascript: và có thể bị Safari đổi khi lưu dấu trang.
 */
export function bookmarklet(urls = REFS.map((ref) => bundleUrl(ref))) {
  const loading = ascii('Đang nạp Giáo Sư Cùi Bắp…');
  const ask = ascii('Cùi Bắp chạy trên trang muasamcong. Bấm OK để mở trang đó; mở xong thì chạm lại dấu trang này.');
  const failed = ascii('Không nạp được Cùi Bắp (');
  const retry = ascii('). Kiểm tra mạng rồi chạm lại dấu trang.');
  const blocked = ascii('Trang này không cho chạy Cùi Bắp: ');
  const code = `(function(){var w=window,d=document,U=[${urls.map((u) => `'${u}'`).join(',')}];`
    + 'if(w.__GSCB_SAFARI__){w.__GSCB_SAFARI__.show();return}'
    + `if(!/^muasamcong\\.(mof|mpi)\\.gov\\.vn$/.test(location.hostname)){if(confirm(${ask}))location.href='https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?render=search';return}`
    + 'if(w.__GSCB_LOADING__)return;w.__GSCB_LOADING__=1;'
    + `var b=d.createElement('div');b.style.cssText='position:fixed;left:0;right:0;top:0;z-index:2147483647;background:rgb(15,118,110);color:white;font:600 16px -apple-system,system-ui,sans-serif;padding:14px 16px;text-align:center';b.textContent=${loading};d.documentElement.appendChild(b);`
    + `function bad(e){w.__GSCB_LOADING__=0;b.style.background='rgb(185,28,28)';b.textContent=${failed}+(e&&e.message||e)+${retry};setTimeout(function(){b.remove()},9000)}`
    // Chạy tệp: eval trước; trang cấm eval (CSP) thì thử thẻ script nội tuyến.
    + 'function run(t,u,c){b.remove();w.__GSCB_LOADING__=0;w.__GSCB_SRC__={ref:u,cached:!!c,text:c?null:t};'
    + `try{(0,eval)(t)}catch(e){if(w.__GSCB_SAFARI__)throw e;var s=d.createElement('script');s.textContent=t;d.documentElement.appendChild(s);s.remove();if(!w.__GSCB_SAFARI__)alert(${blocked}+e.message)}}`
    // Bản dự phòng: mở kho mà KHÔNG tạo mới (kho chưa có thì huỷ ngay, để lớp vỏ tự tạo đủ ngăn sau).
    + "function old(){return new Promise(function(y,n){try{var q=indexedDB.open('gscb-safari');q.onupgradeneeded=function(){q.transaction.abort()};q.onerror=function(){n(q.error)};"
    + "q.onsuccess=function(){try{var g=q.result.transaction('goi').objectStore('goi').get('js');g.onsuccess=function(){y(g.result||null)};g.onerror=function(){n(g.error)}}catch(e){n(e)}}}catch(e){n(e)}})}"
    + "function net(i){return fetch(U[i],{cache:'no-cache'}).then(function(r){if(!r.ok){if(i+1<U.length)return net(i+1);throw new Error('HTTP '+r.status)}"
    + "return r.text().then(function(t){if(t.indexOf('__GSCB_SAFARI__')<0)throw new Error('tep hong');return[t,U[i]]})})}"
    + "net(0).then(function(x){run(x[0],x[1])},function(e){old().then(function(t){if(t)run(t,'ban luu san',1);else bad(e)},function(){bad(e)})})"
    + '})()';
  if (/[%#"\n]/.test(code) || /[^\x20-\x7e]/.test(code)) throw new Error('Mã dấu trang chứa ký tự không an toàn cho địa chỉ javascript:.');
  return `javascript:void${code}`;
}

/* ============================================================================
 *  BỘ NẠP ĐỜI 2 (4.25.0) — mở từ bản lưu sẵn trong máy, không chờ GitHub
 *
 *  Dấu trang đời 1 (hàm bookmarklet ở trên) tải tệp cuibap.js từ GitHub ở MỖI lần chạm rồi mới chạy;
 *  mạng tới GitHub chậm hay nghẽn thì người dùng ngồi chờ, dù bản cần dùng đã nằm sẵn trong máy.
 *  Bộ nạp đời 2 làm ngược lại:
 *
 *    1. Chạy ngay bản lưu sẵn trong IndexedDB của trang muasamcong (ngăn `goi`, khoá `js` — bản mới
 *       nhất đã tải về; chính bản đó quyết định có hỏi "Có bản mới" hay trao quyền cho bản đang dùng,
 *       y như trước — xem safari/src/80-phat-hanh.js).
 *    2. Bản ở khoá `js` không khởi động được (tệp hỏng, cú pháp Safari này không đọc được) → chạy
 *       bản đang dùng ở khoá `dung`, và đánh dấu để phần mềm tự tải lại bản mới. Kho không trả lời
 *       trong 4 giây (bị một trang muasamcong khác giữ) → bỏ qua cả hai, sang bước 3.
 *    3. Máy chưa có bản nào → bản kèm theo app (nếu chạy trong app) → tải từ GitHub như đời 1,
 *       có hạn chờ 45 giây thay vì treo vô hạn.
 *
 *  Việc hỏi GitHub có bản mới không được chuyển cho chính phần mềm, làm ở nền SAU khi đã mở xong.
 *
 *  Cùng một đoạn mã dùng cho ba cách mở: dấu trang đời 2 (người dùng chạm), bản tự mở (userscript
 *  chạy mỗi khi trang muasamcong mở) và app. Vì nó nằm cả trong một địa chỉ javascript: nên giữ
 *  RÀNG BUỘC của dấu trang: một dòng, chỉ ASCII, không có ký tự %, # và dấu nháy kép.
 *
 *  loaderCore() trả về MÃ NGUỒN của một biểu thức hàm `function(O){…}`:
 *    O.k    — cách mở, ghi vào chẩn đoán: 'dau-trang' | 'tu-mo' | 'app';
 *    O.seed — (app) hàm trả về Promise<chuỗi>: tệp cuibap.js kèm theo app.
 * ========================================================================== */
/** Phiên bản của bộ nạp đời 2. CHỈ tăng khi mã do loaderCore() sinh ra thay đổi (tests/safari-nap2-425.test.mjs
 *  ghim mã băm của từng phiên bản): dấu trang đã cài trên máy người dùng không tự đổi được. */
export const NAP_VERSION = '2.0.0';

export function loaderCore(urls = REFS.map((ref) => bundleUrl(ref))) {
  const loading = ascii('Đang mở Giáo Sư Cùi Bắp…');
  const ask = ascii('Cùi Bắp chạy trên trang muasamcong. Bấm OK để mở trang đó; mở xong thì chạm lại dấu trang này.');
  const failed = ascii('Không nạp được Cùi Bắp (');
  const retry = ascii('). Kiểm tra mạng rồi mở lại.');
  const blocked = ascii('trang này không cho chạy mã của Cùi Bắp');
  const code = `function(O){var w=window,d=document,N='__GSCB_SAFARI__',T=Date.now(),U=[${urls.map((u) => `'${u}'`).join(',')}];O=O||{};`
    + 'if(w[N]){w[N].show();return}'
    + `if(!/^muasamcong\\.(mof|mpi)\\.gov\\.vn$/.test(location.hostname)){if(confirm(${ask}))location.href='https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?render=search';return}`
    + 'if(w.__GSCB_LOADING__)return;w.__GSCB_LOADING__=1;'
    + `var b=d.createElement('div');b.style.cssText='position:fixed;left:0;right:0;top:0;z-index:2147483647;background:rgb(15,118,110);color:white;font:600 16px -apple-system,system-ui,sans-serif;padding:14px 16px;text-align:center';b.textContent=${loading};d.documentElement.appendChild(b);`
    + 'function fin(){w.__GSCB_LOADING__=0;b.remove()}'
    + `function bad(e){w.__GSCB_LOADING__=0;b.style.background='rgb(185,28,28)';b.textContent=${failed}+(e&&e.message||e)+${retry};setTimeout(function(){b.remove()},9000)}`
    // Chạy một tệp cuibap.js: eval trước; trang cấm eval (CSP) thì thẻ script nội tuyến. Trả true khi phần mềm đã vào chỗ.
    + `function go(t,u,c,h){if(typeof t!='string'||t.indexOf(N)<0)return false;w.__GSCB_SRC__={ref:u,cached:!!c,text:c?null:t,nap:'${NAP_VERSION}',kieu:O.k||'dau-trang',hong:h||'',ms:Date.now()-T};`
    + "try{(0,eval)(t)}catch(e){if(!w[N]){var s=d.createElement('script');s.textContent=t;d.documentElement.appendChild(s);s.remove()}}return !!w[N]}"
    // Đọc một bản đã cất: mở kho mà KHÔNG tạo mới (kho chưa có thì huỷ ngay, để lớp vỏ tự tạo đủ ngăn sau). Giao dịch đọc được
    // CHỐT NGAY, để không nằm dở nếu người dùng chuyển trang giữa chừng. Có hạn chờ 4 giây: một trang muasamcong mở trước đó bị
    // trình duyệt "đông lạnh" giữa lúc đang ghi có thể giữ kho mãi (xem đầu tệp safari/src/20-storage.js) — quá hạn thì trả 0,
    // nghĩa là "kho không trả lời": bỏ qua cả hai bản lưu sẵn (cùng một ngăn) và đi tiếp tới tệp kèm theo app / GitHub.
    + "function slot(k){return new Promise(function(y){setTimeout(function(){y(0)},4000);try{var q=indexedDB.open('gscb-safari');q.onupgradeneeded=function(){q.transaction.abort()};q.onerror=function(){y(null)};"
    + "q.onsuccess=function(){var D=q.result;try{var x=D.transaction('goi'),g=x.objectStore('goi').get(k);try{x.commit()}catch(e){}g.onsuccess=function(){y(g.result||null);D.close()};g.onerror=function(){y(null);D.close()}}catch(e){y(null);D.close()}}}catch(e){y(null)}})}"
    + "function net(i){var A=new AbortController(),X=setTimeout(function(){A.abort()},45000);return fetch(U[i],{cache:'no-cache',signal:A.signal}).then(function(r){if(!r.ok){clearTimeout(X);if(i+1<U.length)return net(i+1);throw new Error('HTTP '+r.status)}"
    + "return r.text().then(function(t){clearTimeout(X);if(t.indexOf(N)<0)throw new Error('tep hong');return[t,U[i]]})},function(e){clearTimeout(X);throw e})}"
    + "slot('js').then(function(t){if(go(t,'ban luu san',1))return 1;if(t===0)return 0;return slot('dung').then(function(v){return v&&v!==t&&go(v,'ban dang dung',1,t?'js':'')?1:0})})"
    + ".then(function(k){if(k)return fin();var p=O.seed?O.seed().then(function(t){return go(t,'ban kem theo app',0)},function(){return false}):Promise.resolve(false);"
    + `return p.then(function(k){if(k)return fin();return net(0).then(function(x){if(go(x[0],x[1],0))fin();else bad(new Error(${blocked}))})})}).catch(bad)}`;
  if (/[%#"\n]/.test(code) || /[^\x20-\x7e]/.test(code)) throw new Error('Mã bộ nạp đời 2 chứa ký tự không an toàn cho địa chỉ javascript:.');
  return code;
}

/** Mã của DẤU TRANG ĐỜI 2: bộ nạp đời 2, chạy khi người dùng chạm. */
export function bookmarklet2(urls = REFS.map((ref) => bundleUrl(ref))) {
  return `javascript:void(${loaderCore(urls)})({k:'dau-trang'})`;
}

/* ============================================================================
 *  BẢN TỰ MỞ (4.25.0) — một userscript cho ứng dụng Userscripts của Safari (iPad, iPhone, Mac)
 *
 *  Trình quản lý userscript chạy đoạn mã này MỖI KHI một trang muasamcong mở ra — thay cho cú chạm
 *  dấu trang. Đoạn mã chỉ làm ba việc, rồi giao hết cho bộ nạp đời 2:
 *    - đặt một nút "Cùi Bắp" nhỏ ở góc dưới bên trái trang (mở lại sau khi bấm Ẩn);
 *    - tự mở Cùi Bắp nếu người dùng để chế độ "tự mở" (mặc định) — nhưng KHÔNG giành khi Cùi Bắp đang
 *      chạy ở một tab khác (mở một gói thầu ra tab mới thì tab cũ không bị dừng), và không mở lại
 *      trong tab mà người dùng vừa bấm Ẩn;
 *    - mở ngay khi địa chỉ có đuôi #cuibap (biểu tượng trên Màn hình chính) hoặc khi phần mềm vừa tự
 *      tải lại trang để đổi bản.
 *  Không gửi gì đi đâu; lựa chọn "tự mở / chỉ hiện nút" nằm trong localStorage của trang muasamcong
 *  và đổi ở Tuỳ chọn của Cùi Bắp.
 *
 *  userscriptFiles() trả về { user, meta }: tệp cài (.user.js) và tệp để trình quản lý hỏi bản mới
 *  (.meta.js — chỉ có khối khai báo).
 * ========================================================================== */
/* ============================================================================
 *  NÚT NỔI + TỰ MỞ — phần dùng chung của bản tự mở (userscript) và app iOS
 *
 *  launcherMain(urls, kind) trả về MÃ NGUỒN của `function main(startHref, extra) {…}` chạy trong trang muasamcong:
 *    - đặt nút "Cùi Bắp" ở góc dưới bên trái (mở lại sau khi bấm Ẩn);
 *    - tự mở Cùi Bắp theo lựa chọn của người dùng ("tự mở" — mặc định — hoặc "chỉ hiện nút"), nhưng KHÔNG giành khi
 *      Cùi Bắp đang chạy ở một tab khác, và không mở lại trong tab / cửa sổ mà người dùng vừa bấm Ẩn — để họ dùng
 *      trang muasamcong (đăng nhập, tải hồ sơ) mà không bị phần mềm phủ lên sau mỗi lần chuyển trang;
 *    - mở ngay khi địa chỉ có đuôi #cuibap, hoặc khi phần mềm vừa tự tải lại trang để đổi bản.
 *  kind: 'tu-mo' | 'app' — cách mở ghi vào chẩn đoán.
 * ========================================================================== */
function launcherMain(urls, kind) {
  if (kind !== 'tu-mo' && kind !== 'app') throw new Error(`Cách mở lạ: ${kind}`);
  return `  /* Phần chạy TRONG trang muasamcong: nút nổi + tự mở. Là một hàm tự đủ (không dùng biến bên ngoài) để khi trình quản lý
     userscript chạy mã ở "thế giới riêng" của tiện ích, cả hàm được chuyển nguyên văn sang trang.
     extra.seed — (app) hàm trả Promise<chuỗi>: tệp cuibap.js kèm theo app. */
  function main(startHref, extra) {
    var w = window, d = document;
    if (w.top !== w) return;                       // không chạy trong khung: Cùi Bắp tự dựng nhiều khung e-GP
    if (w.__GSCB_TU_MO__) return;                  // trang này đã có rồi
    var KEY = { policy: 'gscb.tu-mo', rest: 'gscb.tu-mo.nghi', again: 'gscb.mo-lai', brand: 'gscb_brand_v1' };
    var LOCK = 'gscb-safari-dang-chay';
    var nap = ${loaderCore(urls)};
    var read = function (store, key) { try { return w[store].getItem(key); } catch (e) { return null; } };
    var drop = function (store, key) { try { w[store].removeItem(key); } catch (e) { /* bị khoá */ } };
    /** 'luon' = tự mở (mặc định); 'nut' = chỉ hiện nút. Đổi ở Tuỳ chọn của Cùi Bắp. */
    var policy = function () { return read('localStorage', KEY.policy) === 'nut' ? 'nut' : 'luon'; };
    var open = function () { var o = { k: '${kind}' }; if (extra && typeof extra.seed === 'function') o.seed = extra.seed; nap(o); };
    w.__GSCB_TU_MO__ = { nap: '${NAP_VERSION}', open: open, policy: policy };
    try { d.documentElement.setAttribute('data-gscb-tu-mo', '${NAP_VERSION}'); } catch (e) { /* trang chưa có gốc */ }

    /* Nút nổi. Nằm NGAY DƯỚI lớp phủ của Cùi Bắp (z-index nhỏ hơn 1): khi phần mềm hiện thì nút bị che,
       khi bấm Ẩn thì nút lộ ra — không cần hai bên báo cho nhau. */
    function button() {
      if (d.getElementById('gscb-nut')) return;
      var host = d.createElement('div');
      host.id = 'gscb-nut';
      host.style.cssText = 'position:fixed;left:12px;bottom:12px;z-index:2147483646;margin:0;padding:0;border:0;background:none';
      var root = host.attachShadow ? host.attachShadow({ mode: 'open' }) : host;
      var style = d.createElement('style');
      style.textContent = ':host{all:initial}'
        + '.w{display:flex;align-items:center;gap:2px;font:600 15px/1 -apple-system,BlinkMacSystemFont,system-ui,sans-serif;-webkit-tap-highlight-color:transparent}'
        + 'button{font:inherit;cursor:pointer;border:0;margin:0}'
        + '.go{display:inline-flex;align-items:center;gap:9px;min-height:48px;padding:6px 16px 6px 8px;border-radius:999px;background:rgb(15,118,110);color:white;box-shadow:0 6px 20px rgba(2,32,29,.35)}'
        + '.go:active{filter:brightness(.9)}'
        + '.go img,.go i{flex:none;width:34px;height:34px;border-radius:50%;background:white;object-fit:contain}'
        + '.go i{display:inline-flex;align-items:center;justify-content:center;font:700 13px/1 -apple-system,system-ui,sans-serif;font-style:normal;color:rgb(15,118,110)}'
        + '.x{width:44px;height:44px;border-radius:50%;background:rgba(15,23,42,.55);color:white;font-size:20px;line-height:1;opacity:.8}'
        + '@media (prefers-reduced-motion:no-preference){.w{animation:gscb-len .25s ease-out}}@keyframes gscb-len{from{transform:translateY(12px);opacity:0}}';
      var wrap = d.createElement('div'); wrap.className = 'w';
      var go = d.createElement('button'); go.type = 'button'; go.className = 'go'; go.setAttribute('aria-label', 'Mở Giáo Sư Cùi Bắp');
      // Logo công ty (bản sao nhỏ mà Cùi Bắp cất trong localStorage) nếu có; không thì hai chữ CB.
      var thumb = '';
      try { var saved = JSON.parse(read('localStorage', KEY.brand) || 'null'); if (saved && typeof saved.thumb === 'string' && saved.thumb.length < 400000 && /^data:image\\/(?:png|jpeg|webp);base64,[A-Za-z0-9+\\/]+=*$/.test(saved.thumb)) thumb = saved.thumb; } catch (e) { /* không có logo */ }
      var mark;
      if (thumb) { mark = d.createElement('img'); mark.alt = ''; mark.src = thumb; } else { mark = d.createElement('i'); mark.textContent = 'CB'; }
      var label = d.createElement('span'); label.textContent = 'Cùi Bắp';
      go.appendChild(mark); go.appendChild(label);
      go.addEventListener('click', function () { drop('sessionStorage', KEY.rest); open(); });
      var x = d.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Giấu nút Cùi Bắp cho tới lần mở trang sau');
      x.addEventListener('click', function () { host.remove(); });
      wrap.appendChild(go); wrap.appendChild(x);
      root.appendChild(style); root.appendChild(wrap);
      d.documentElement.appendChild(host);
    }

    /** Cùi Bắp có đang chạy ở một tab khác không (tab đang chạy giữ khoá Web Locks này). */
    function heldElsewhere() {
      try {
        if (!w.navigator.locks || typeof w.navigator.locks.query !== 'function') return Promise.resolve(false);
        // Có hạn chờ: trình duyệt mà không trả lời câu hỏi này thì coi như không ai giữ — thà mở còn hơn đứng im.
        return new Promise(function (done) {
          var timer = setTimeout(function () { done(false); }, 1500);
          w.navigator.locks.query().then(function (all) { clearTimeout(timer); done((all.held || []).some(function (l) { return l.name === LOCK; })); }, function () { clearTimeout(timer); done(false); });
        });
      } catch (e) { return Promise.resolve(false); }
    }
    function whenVisible(run) {
      if (d.visibilityState !== 'hidden') { run(); return; }
      var once = function () { if (d.visibilityState === 'hidden') return; d.removeEventListener('visibilitychange', once); run(); };
      d.addEventListener('visibilitychange', once);
    }

    function start() {
      button();
      // 1) Phần mềm vừa tự tải lại trang để đổi bản (dấu có hạn 2 phút, dùng một lần).
      var again = Number(read('sessionStorage', KEY.again)) || 0;
      drop('sessionStorage', KEY.again);
      var must = again > 0 && Date.now() - again < 120000;
      // 2) Địa chỉ có đuôi #cuibap (biểu tượng trên Màn hình chính): mở, rồi gỡ đuôi để tải lại trang không mở lần nữa.
      var hash = '';
      try { hash = new URL(startHref).hash; } catch (e) { hash = w.location.hash; }
      if (/^#cuibap$/i.test(hash)) {
        must = true;
        try { if (/^#cuibap$/i.test(w.location.hash)) w.history.replaceState(w.history.state, '', w.location.pathname + w.location.search); } catch (e) { /* trang cấm ghi lịch sử */ }
      }
      if (!must && (policy() !== 'luon' || read('sessionStorage', KEY.rest))) return;
      whenVisible(function () {
        if (w.__GSCB_SAFARI__) return;
        if (must) { drop('sessionStorage', KEY.rest); open(); return; }
        heldElsewhere().then(function (held) { if (!held && !w.__GSCB_SAFARI__) open(); });
      });
    }
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', start); else start();
  }`;
}

export const userscriptUrl = (ref, file = 'cuibap.user.js', repo = REPO) => `https://raw.githubusercontent.com/${repo}/${ref}/safari/dist/${file}`;

export function userscriptFiles(urls = REFS.map((ref) => bundleUrl(ref)), ref = REFS[0]) {
  const header = [
    '// ==UserScript==',
    '// @name         Giao Su Cui Bap',
    '// @namespace    https://github.com/Giaosucuibap/T-m-Th-u',
    `// @version      ${NAP_VERSION}`,
    '// @description  Mở trang muasamcong là Giáo Sư Cùi Bắp tự mở, hoặc hiện nút Cùi Bắp ở góc trang. Chạy từ bản lưu sẵn trong máy; dữ liệu không gửi đi đâu.',
    '// @match        https://muasamcong.mof.gov.vn/*',
    '// @match        https://muasamcong.mpi.gov.vn/*',
    '// @inject-into  auto',
    '// @run-at       document-start',
    '// @noframes',
    '// @grant        none',
    `// @updateURL    ${userscriptUrl(ref, 'cuibap.meta.js')}`,
    `// @downloadURL  ${userscriptUrl(ref, 'cuibap.user.js')}`,
    '// ==/UserScript=='
  ].join('\n');
  const body = `
/* Giáo Sư Cùi Bắp — bản tự mở (bộ nạp đời ${NAP_VERSION}). TỆP SINH TỰ ĐỘNG bởi safari/build.mjs — đừng sửa tay.
   Việc tệp này làm được viết ở đầu hàm userscriptFiles() của safari/build.mjs trong kho mã. */
(function () {
  'use strict';

${launcherMain(urls, 'tu-mo')}

  /* Trình quản lý userscript có thể chạy mã ở "thế giới riêng" của tiện ích (khi trang chặn chèn mã). Cùi Bắp phải chạy
     TRONG trang (nó tiêm mã vào các khung e-GP), nên khi đó chuyển cả hàm main sang trang bằng một thẻ script. */
  var isolated = false;
  try { isolated = typeof browser === 'object' && !!browser && !!browser.runtime && typeof browser.runtime.id === 'string'; } catch (e) { /* không phải */ }
  if (!isolated) { try { isolated = typeof chrome === 'object' && !!chrome && !!chrome.runtime && typeof chrome.runtime.id === 'string'; } catch (e) { /* không phải */ } }
  if (!isolated) { main(location.href); return; }
  var hop = function () {
    var s = document.createElement('script');
    s.textContent = '(' + main.toString() + ')(' + JSON.stringify(location.href) + ')';
    (document.head || document.documentElement).appendChild(s);
    s.remove();
    if (document.documentElement.getAttribute('data-gscb-tu-mo')) return;
    // Trang chặn cả thẻ script nội tuyến: bản tự mở không làm được gì ở đây — nói rõ, một lần mỗi tab.
    try {
      if (sessionStorage.getItem('gscb.tu-mo.chan')) return;
      sessionStorage.setItem('gscb.tu-mo.chan', '1');
      var tip = document.createElement('div');
      tip.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483646;background:rgb(120,53,15);color:white;font:600 15px/1.4 -apple-system,system-ui,sans-serif;padding:12px 16px;border-radius:12px';
      tip.textContent = 'Trang này chặn bản tự mở của Cùi Bắp. Hãy chạm dấu trang Cùi Bắp như trước.';
      document.documentElement.appendChild(tip);
      setTimeout(function () { tip.remove(); }, 9000);
    } catch (e) { /* không báo được */ }
  };
  if (document.documentElement) hop(); else document.addEventListener('DOMContentLoaded', hop);
})();
`;
  return { user: `${header}\n${body}`, meta: `${header}\n` };
}

/* ============================================================================
 *  APP iOS (4.25.0) — đoạn mã app tiêm vào mỗi trang muasamcong
 *
 *  App (thư mục ios-app) là một vỏ gốc quanh WKWebView — cùng nhân với Safari — mở trang muasamcong rồi chạy
 *  ĐÚNG tệp cuibap.js của bản Safari trong đó. Đoạn mã dưới đây được app tiêm vào cuối mỗi trang (khung chính):
 *    - chỉ chạy trên trang muasamcong và chỉ ở CỬA SỔ CHÍNH của app (cửa sổ phụ — bản in, trang mở thêm — thì không);
 *    - gọi bộ nạp đời 2 với cách mở 'app'; máy chưa có bản lưu sẵn thì xin app TỆP KÈM THEO (cuibap.js nằm trong
 *      gói app) trước khi nghĩ tới GitHub — app mở được ngay cả khi GitHub không vào được ở lần chạy đầu.
 *  Nói chuyện với phần gốc của app qua window.webkit.messageHandlers.gscb (app chỉ nhận tin từ khung chính của
 *  trang muasamcong): 'vai-tro' → 'chinh' | 'phu'; 'seed' → nội dung cuibap.js; 'san-sang'; 'giu-thuc'.
 * ========================================================================== */
export function appBootstrap(urls = REFS.map((ref) => bundleUrl(ref))) {
  return `/* Giáo Sư Cùi Bắp — đoạn mã app iOS tiêm vào trang muasamcong (bộ nạp đời ${NAP_VERSION}). TỆP SINH TỰ ĐỘNG bởi safari/build.mjs. */
(function () {
  'use strict';
  if (window.top !== window) return;
  if (!/^muasamcong\\.(mof|mpi)\\.gov\\.vn$/.test(location.hostname)) return;
  if (window.__GSCB_APP__) return;
  var host = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.gscb;
  if (!host || typeof host.postMessage !== 'function') return;
  /** Hỏi phần gốc của app; trả Promise. */
  var ask = function (type, more) { var message = more || {}; message.type = type; try { return Promise.resolve(host.postMessage(message)); } catch (e) { return Promise.reject(e); } };
  window.__GSCB_APP__ = { nap: '${NAP_VERSION}', ask: ask };

${launcherMain(urls, 'app')}

  // Chỉ CỬA SỔ CHÍNH của app mới mở Cùi Bắp; cửa sổ phụ (bản in, trang mở thêm) để yên.
  ask('vai-tro').then(function (role) {
    if (role !== 'chinh') return;
    main(location.href, { seed: function () { return ask('seed'); } });
  }, function () { /* phần gốc không trả lời: để yên trang muasamcong */ });
})();
`;
}

/** Các tệp của safari/dist, dựng từ mã nguồn hiện tại: [tên, nội dung]. Thứ tự ba tệp đầu là cố định (cuibap.js,
 *  phien-ban.json, dau-trang.txt); từ 4.25.0 thêm mã dấu trang đời 2 và hai tệp của bản tự mở. */
export function distFiles() {
  const { code, pack, stats } = buildPack();
  const sha = (text) => createHash('sha256').update(text).digest('hex');
  const script = userscriptFiles();
  const extra = [['dau-trang-2.txt', `${pack.mark2}\n`], ['cuibap.user.js', script.user], ['cuibap.meta.js', script.meta]];
  const meta = `${JSON.stringify({ version: pack.version, build: pack.build, bytes: Buffer.byteLength(code), sha256: sha(code), ghiChu: pack.notes,
    nap: NAP_VERSION, tep: Object.fromEntries(extra.map(([name, text]) => [name, sha(text)])) }, null, 2)}\n`;
  return { pack, stats, files: [['cuibap.js', code], ['phien-ban.json', meta], ['dau-trang.txt', `${bookmarklet()}\n`], ...extra] };
}

/** Phiên bản và mã bản dựng ghi ở dòng đầu của một tệp cuibap.js (lớp vỏ cũng đọc đúng dòng này). */
export function bundleInfo(text) {
  const m = /Giáo Sư Cùi Bắp (\d+\.\d+\.\d+)[^\n]*?Bản dựng ([0-9a-f]{12})/.exec(String(text || '').slice(0, 600));
  return m ? { version: m[1], build: m[2] } : null;
}

/**
 * Tình trạng BẢN ỔN ĐỊNH trong `dir` (mặc định safari/dist):
 *   problems — điều làm hỏng việc phát hành (tệp thiếu, bị sửa tay, dấu trang lệch);
 *   inSync   — bản ổn định chính là bản dựng của mã nguồn hiện tại (vừa phát hành, hoặc mã chưa đổi).
 */
export function stableStatus(dir = path.join(ROOT, 'safari', 'dist')) {
  const problems = [];
  const fresh = distFiles();
  const freshCode = fresh.files[0][1];
  const source = { version: fresh.pack.version, build: fresh.pack.build, sha256: createHash('sha256').update(freshCode).digest('hex') };
  const file = (name) => path.join(dir, name);
  let stable = null;
  for (const name of ['cuibap.js', 'phien-ban.json', 'dau-trang.txt']) if (!fs.existsSync(file(name))) problems.push(`thiếu tệp ${name}`);
  if (!problems.length) {
    const code = lf(fs.readFileSync(file('cuibap.js'), 'utf8'));
    let meta = {};
    try { meta = JSON.parse(fs.readFileSync(file('phien-ban.json'), 'utf8')); } catch (error) { problems.push(`phien-ban.json không đọc được: ${error.message}`); }
    const sha256 = createHash('sha256').update(code).digest('hex');
    const info = bundleInfo(code);
    stable = { version: meta.version, build: meta.build, sha256, bytes: Buffer.byteLength(code) };
    if (meta.sha256 !== sha256) problems.push('cuibap.js không khớp mã băm ghi trong phien-ban.json (tệp bị sửa tay hoặc ghi dở)');
    if (meta.bytes !== stable.bytes) problems.push(`cuibap.js dài ${stable.bytes} byte, phien-ban.json ghi ${meta.bytes}`);
    if (!info || info.version !== meta.version || info.build !== meta.build) problems.push('dòng đầu của cuibap.js không ghi đúng phiên bản / bản dựng trong phien-ban.json');
    if (!code.includes('__GSCB_SAFARI__')) problems.push('cuibap.js không phải tệp của Cùi Bắp');
    if (lf(fs.readFileSync(file('dau-trang.txt'), 'utf8')) !== fresh.files[2][1]) problems.push('dau-trang.txt lệch mã dấu trang hiện tại (dấu trang đã cài trên máy người dùng không tự đổi được — đừng sửa bookmarklet() nếu không thật cần)');
    // Từ 4.25.0: bản ổn định còn có mã dấu trang đời 2 và bản tự mở. Chúng là TỆP ĐÃ PHÁT HÀNH (mã nguồn bộ nạp được
    // phép đi trước), nên chỉ đòi đúng mã băm ghi trong phien-ban.json — không ai sửa tay, không ghi dở.
    for (const [name, want] of Object.entries(meta.tep || {})) {
      if (!fs.existsSync(file(name))) { problems.push(`thiếu tệp ${name} (phien-ban.json có ghi)`); continue; }
      if (createHash('sha256').update(lf(fs.readFileSync(file(name), 'utf8'))).digest('hex') !== want) problems.push(`${name} không khớp mã băm ghi trong phien-ban.json`);
    }
  }
  return { problems, stable, source, inSync: Boolean(stable) && stable.sha256 === source.sha256 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const explicitOut = args.includes('--out');
  if (args.includes('--app')) {
    // Tệp web cho app iOS: đoạn mã tiêm (nap-app.js) và TỆP KÈM THEO cuibap.js. Mặc định kèm BẢN ỔN ĐỊNH trong kho
    // (thứ người dùng nhận qua TestFlight); --tu-ma-nguon kèm bản dựng từ mã nguồn hiện tại (để CI thử chính mã đang sửa).
    const dir = path.resolve(opt('--app'));
    fs.mkdirSync(dir, { recursive: true });
    const fromSource = args.includes('--tu-ma-nguon');
    const code = fromSource ? distFiles().files[0][1] : lf(fs.readFileSync(path.join(ROOT, 'safari', 'dist', 'cuibap.js'), 'utf8'));
    const info = bundleInfo(code);
    if (!info) throw new Error('Tệp cuibap.js để kèm theo app không phải tệp của Cùi Bắp.');
    fs.writeFileSync(path.join(dir, 'cuibap.js'), code);
    fs.writeFileSync(path.join(dir, 'nap-app.js'), appBootstrap());
    fs.writeFileSync(path.join(dir, 'kem-theo.json'), `${JSON.stringify({ version: info.version, build: info.build, nguon: fromSource ? 'mã nguồn hiện tại' : 'bản ổn định trong kho', nap: NAP_VERSION }, null, 2)}\n`);
    console.log(`Đã ghi tệp web cho app iOS vào ${path.relative(ROOT, dir)}: cuibap.js ${info.version} (${info.build}, ${fromSource ? 'dựng từ mã nguồn' : 'bản ổn định'}), nap-app.js (bộ nạp ${NAP_VERSION}).`);
  } else if (RELEASE || explicitOut) {
    const { pack, stats, files } = distFiles();
    fs.mkdirSync(OUT, { recursive: true });
    for (const [name, text] of files) fs.writeFileSync(path.join(OUT, name), text);
    const code = files[0][1];
    console.log(`${RELEASE ? 'ĐÃ PHÁT HÀNH' : 'Đã dựng thử'} ${path.relative(ROOT, path.join(OUT, 'cuibap.js'))} — ${(Buffer.byteLength(code) / 1024 / 1024).toFixed(2)} MB, phiên bản ${pack.version}, bản dựng ${pack.build}, mã tiện ích ${pack.id}`);
    console.log(`  ${stats.modules} mô-đun · ${stats.classic} script thường · ${stats.html} trang · ${stats.css} css · ${stats.binary} tệp nhị phân · ${stats.assetRefs} ảnh chèn động · location mô phỏng: ${stats.locationShim.join(', ') || '(không)'}`);
    if (RELEASE) console.log('  Dấu trang trên máy người dùng sẽ thấy bản này ở lần chạm kế tiếp (sau khi đẩy lên nhánh) và HỎI trước khi đổi.');
  } else {
    const status = stableStatus(OUT);
    const s = status.stable;
    console.log(`Bản ổn định trong kho: ${s ? `${s.version} · bản dựng ${s.build} · ${(s.bytes / 1024 / 1024).toFixed(2)} MB` : '(chưa có)'}`);
    console.log(`Mã nguồn hiện tại:     ${status.source.version} · bản dựng ${status.source.build}`);
    console.log(status.inSync ? 'Hai bên trùng nhau: bản ổn định chính là bản dựng của mã nguồn này.' : 'Mã nguồn đã đi trước bản ổn định (bình thường khi đang phát triển). Phát hành: node safari/build.mjs --phat-hanh');
    if (status.problems.length) { console.error(`BẢN ỔN ĐỊNH CÓ VẤN ĐỀ:\n  - ${status.problems.join('\n  - ')}`); if (CHECK) process.exit(1); }
    else if (CHECK) console.log('Bản ổn định nguyên vẹn; mã dấu trang khớp.');
  }
}
