/* ============================================================================
 *  BIỂU TƯỢNG CỦA APP iOS — 1024×1024, PNG không có kênh trong suốt (App Store từ chối biểu tượng có alpha)
 *
 *  node ios-app/scripts/tao-bieu-tuong.mjs [--logo <tệp ảnh logo công ty>] [--out <tệp png>]
 *
 *  Mặc định: dấu ra-đa của Cùi Bắp (GiaoSuCuiBap/icons/brand-mark.svg) trên nền xanh của phần mềm.
 *  Có --logo: logo công ty đặt giữa nền trắng, dấu ra-đa nhỏ ở góc dưới bên phải.
 *  iOS tự bo góc biểu tượng, nên ảnh phải phủ kín hình vuông.
 *
 *  Vẽ bằng Chromium (Playwright) rồi tự mã hoá lại PNG dạng RGB — không cần thư viện ảnh nào.
 * ========================================================================== */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const arg = (name, def = '') => { const i = process.argv.indexOf(name); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def; };
const OUT = path.resolve(arg('--out', path.join(ROOT, 'ios-app/CuiBap/Resources/Assets.xcassets/AppIcon.appiconset/bieu-tuong-1024.png')));
const LOGO = arg('--logo');
const SIZE = 1024;

/* ---- PNG tối thiểu: đọc ảnh 8 bit RGB/RGBA không xen kẽ, ghi ảnh RGB ---- */
const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
export function decodePng(file) {
  if (file.readUInt32BE(0) !== 0x89504e47) throw new Error('Không phải tệp PNG.');
  let at = 8, width = 0, height = 0, channels = 0;
  const data = [];
  while (at < file.length) {
    const length = file.readUInt32BE(at), type = file.toString('latin1', at + 4, at + 8), body = file.subarray(at + 8, at + 8 + length);
    if (type === 'IHDR') {
      width = body.readUInt32BE(0); height = body.readUInt32BE(4);
      if (body[8] !== 8 || body[12] !== 0 || ![2, 6].includes(body[9])) throw new Error('Chỉ đọc được PNG 8 bit RGB/RGBA không xen kẽ.');
      channels = body[9] === 6 ? 4 : 3;
    } else if (type === 'IDAT') data.push(body);
    at += 12 + length;
  }
  const raw = zlib.inflateSync(Buffer.concat(data)), stride = width * channels, out = Buffer.alloc(height * stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)], line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = out.subarray(y * stride, (y + 1) * stride), prev = y ? out.subarray((y - 1) * stride, y * stride) : null;
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? row[x - channels] : 0, b = prev ? prev[x] : 0, c = prev && x >= channels ? prev[x - channels] : 0;
      let add = 0;
      if (filter === 1) add = a; else if (filter === 2) add = b; else if (filter === 3) add = (a + b) >> 1;
      else if (filter === 4) { const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); add = pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      row[x] = (line[x] + add) & 0xff;
    }
  }
  return { width, height, channels, pixels: out };
}
/** Ghi PNG RGB 8 bit. Điểm ảnh có alpha được trộn lên nền trắng. */
export function encodeRgbPng({ width, height, channels, pixels }) {
  const stride = width * 3, raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * channels, to = y * (stride + 1) + 1 + x * 3, alpha = channels === 4 ? pixels[from + 3] / 255 : 1;
      for (let k = 0; k < 3; k++) raw[to + k] = Math.round(pixels[from + k] * alpha + 255 * (1 - alpha));
    }
  }
  const chunk = (type, body) => { const head = Buffer.alloc(8); head.writeUInt32BE(body.length, 0); head.write(type, 4, 'latin1'); const tail = Buffer.alloc(4); tail.writeUInt32BE(crc32(Buffer.concat([head.subarray(4), body])), 0); return Buffer.concat([head, body, tail]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const mark = fs.readFileSync(path.join(ROOT, 'GiaoSuCuiBap/icons/brand-mark.svg'), 'utf8').replace(/<\?xml[^>]*>/, '');
  const logo = LOGO ? `data:image/${/\.jpe?g$/i.test(LOGO) ? 'jpeg' : 'png'};base64,${fs.readFileSync(path.resolve(LOGO)).toString('base64')}` : '';
  const html = logo
    ? `<body style="margin:0;width:${SIZE}px;height:${SIZE}px;background:#fff;position:relative;overflow:hidden">
        <img src="${logo}" style="position:absolute;left:50%;top:47%;transform:translate(-50%,-50%);max-width:80%;max-height:72%">
        <div style="position:absolute;right:56px;bottom:56px;width:188px;height:188px;border-radius:44px;overflow:hidden;box-shadow:0 8px 28px rgba(6,48,42,.28)">${mark.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</div></body>`
    : `<body style="margin:0;width:${SIZE}px;height:${SIZE}px;background:linear-gradient(135deg,#14564A,#06302A);overflow:hidden">${mark.replace('<svg ', '<svg style="width:100%;height:100%;display:block" ')}</body>`;
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: SIZE, height: SIZE }, deviceScaleFactor: 1 });
    await page.setContent(`<!doctype html><html>${html}</html>`);
    await page.waitForTimeout(300);
    const shot = await page.screenshot({ type: 'png', clip: { x: 0, y: 0, width: SIZE, height: SIZE } });
    const image = decodePng(shot);
    if (image.width !== SIZE || image.height !== SIZE) throw new Error(`Ảnh chụp ${image.width}×${image.height}, cần ${SIZE}×${SIZE}.`);
    const png = encodeRgbPng(image);
    fs.mkdirSync(path.dirname(OUT), { recursive: true });
    fs.writeFileSync(OUT, png);
    const back = decodePng(png);
    console.log(`Đã ghi ${path.relative(ROOT, OUT)} — ${back.width}×${back.height}, ${back.channels === 3 ? 'RGB, không có kênh trong suốt' : 'CÒN ALPHA'}, ${(png.length / 1024).toFixed(0)} KB${logo ? ' (có logo công ty)' : ''}.`);
  } finally { await browser.close(); }
}
