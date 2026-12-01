/* ============================================================================
 *  ĐẶT THƯƠNG HIỆU SẴN TRONG GÓI CÀI (4.25.0)
 *
 *  node tools/release/dat-thuong-hieu.mjs --logo <tệp ảnh> --ten "<tên công ty>" [--giu-nen-trang] [--bieu-tuong]
 *  node tools/release/dat-thuong-hieu.mjs --go
 *
 *  Ghi GiaoSuCuiBap/lib/brand-default.js: logo và tên công ty có sẵn ngay khi cài — trên máy tính (tiện ích),
 *  trên iPad (bản Safari gói nguyên thư mục tiện ích) và trong app. Mỗi máy vẫn nạp logo khác hoặc tắt được
 *  (Cấu hình › Logo và tên công ty). --go trả tệp về trạng thái "không đặt".
 *
 *  Ảnh đi qua ĐÚNG đường xử lý của trang Cấu hình (lib/brandlogo.js: thu nhỏ, xoá nền trắng; lib/company-brand.js:
 *  cắt lề trống, tạo ảnh nhỏ), chạy trong Chromium — logo đặt sẵn trông y như logo người dùng tự nạp.
 *  --bieu-tuong: dựng luôn biểu tượng app iOS có logo (ios-app/scripts/tao-bieu-tuong.mjs).
 *
 *  LƯU Ý: kho mã này công khai. Đặt thương hiệu là đưa logo và tên công ty vào kho và vào tệp cuibap.js mà mọi
 *  người tải về — chỉ làm khi chủ thương hiệu đã đồng ý.
 * ========================================================================== */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const EXT = path.join(ROOT, 'GiaoSuCuiBap');
const OUT = path.join(EXT, 'lib/brand-default.js');
const arg = (name, def = '') => { const i = process.argv.indexOf(name); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def; };

/** Nội dung tệp lib/brand-default.js cho một thương hiệu (null = không đặt). Giá trị là JSON thuần trên MỘT dòng. */
export function brandModuleSource(brand) {
  const head = fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n');
  const comment = head.slice(0, head.indexOf('export const DEFAULT_BRAND'));
  if (!comment.startsWith('/*')) throw new Error('lib/brand-default.js mất phần ghi chú đầu tệp.');
  if (!brand) return `${comment}export const DEFAULT_BRAND = null;\n`;
  const json = JSON.stringify({ name: brand.name, short: brand.short, thumb: brand.thumb, dataUrl: brand.dataUrl });
  if (/[\n\r]/.test(json)) throw new Error('Thương hiệu chứa ký tự xuống dòng.');
  return `${comment}export const DEFAULT_BRAND = Object.freeze(${json});\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--go')) {
    fs.writeFileSync(OUT, brandModuleSource(null));
    console.log('Đã gỡ thương hiệu đặt sẵn: gói cài không mang logo công ty nào.');
    process.exit(0);
  }
  const logoFile = arg('--logo'), name = arg('--ten');
  if (!logoFile || !name) { console.error('Dùng: node tools/release/dat-thuong-hieu.mjs --logo <tệp ảnh> --ten "<tên công ty>" [--giu-nen-trang] [--bieu-tuong]   |   --go'); process.exit(2); }
  const bytes = fs.readFileSync(path.resolve(logoFile));
  const mime = /\.jpe?g$/i.test(logoFile) ? 'image/jpeg' : /\.webp$/i.test(logoFile) ? 'image/webp' : 'image/png';

  /* Máy chủ tĩnh tạm thời cho thư mục tiện ích (trình duyệt không nạp mô-đun ES từ file://). */
  const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json' };
  const server = http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
    if (rel === '__trong') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); res.end('<!doctype html><meta charset="utf-8"><title>xử lý logo</title>'); return; }
    const file = path.join(EXT, rel);
    if (!file.startsWith(EXT + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { 'content-type': `${TYPES[path.extname(file)] || 'application/octet-stream'}; charset=utf-8` });
    res.end(fs.readFileSync(file));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  let made;
  try {
    const page = await browser.newPage();
    await page.goto(`${base}/__trong`);
    made = await page.evaluate(async ({ b64, type, fileName, companyName, removeWhite }) => {
      const { prepareLogo } = await import('/lib/brandlogo.js');
      const brand = await import('/lib/company-brand.js');
      const blob = await (await fetch(`data:${type};base64,${b64}`)).blob();
      const prepared = await prepareLogo(new File([blob], fileName, { type }), { removeWhite });
      const thumb = await brand.makeThumb(prepared.dataUrl, document);
      // Ảnh cho đầu bản in / PDF: cùng cách cắt lề, cỡ lớn hơn ảnh của khung (in ở 230×72 điểm, màn hình và máy in 3x).
      const print = await brand.makeThumb(prepared.dataUrl, document, { maxW: 760, maxH: 380 });
      const clean = brand.cleanName(companyName);
      const size = async (url) => { const img = new Image(); img.src = url; await img.decode(); return [img.naturalWidth, img.naturalHeight]; };
      return { name: clean, short: brand.shortName(clean), thumb, dataUrl: print || prepared.dataUrl, prepared: prepared.dataUrl,
        info: { goc: [prepared.width, prepared.height], xoaNen: Math.round((prepared.clearedRatio || 0) * 100), nho: await size(thumb), in: await size(print || prepared.dataUrl) } };
    }, { b64: bytes.toString('base64'), type: mime, fileName: path.basename(logoFile), companyName: name, removeWhite: !process.argv.includes('--giu-nen-trang') });
  } finally { await browser.close(); server.close(); }
  if (!made.thumb || !made.dataUrl) throw new Error('Không xử lý được ảnh logo.');
  fs.writeFileSync(OUT, brandModuleSource(made));
  const kb = (text) => `${Math.round(text.length * 0.75 / 1024)} KB`;
  console.log(`Đã đặt thương hiệu sẵn trong gói cài: "${made.name}" (tên gọi ở khung: "${made.short}").`);
  console.log(`  Ảnh sau xử lý ${made.info.goc.join('×')}${made.info.xoaNen ? `, đã xoá ${made.info.xoaNen}% nền trắng` : ''} · ảnh của khung ${made.info.nho.join('×')} (${kb(made.thumb)}) · ảnh của bản in ${made.info.in.join('×')} (${kb(made.dataUrl)}).`);
  if (process.argv.includes('--bieu-tuong')) {
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-logo-')), 'logo.png');
    fs.writeFileSync(tmp, Buffer.from(made.prepared.split(',')[1], 'base64'));
    const icon = spawnSync(process.execPath, [path.join(ROOT, 'ios-app/scripts/tao-bieu-tuong.mjs'), '--logo', tmp], { stdio: 'inherit' });
    fs.rmSync(path.dirname(tmp), { recursive: true, force: true });
    if (icon.status !== 0) process.exit(icon.status || 1);
  }
  console.log('  Tiếp theo: npm test · node safari/build.mjs (bản Safari sẽ mang logo từ lần phát hành kế tiếp).');
}
