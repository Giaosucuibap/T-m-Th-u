/* ============================================================================
 *  THƯƠNG HIỆU CÔNG TY (4.24.0) — logo và tên công ty của NGƯỜI DÙNG trong khung phần mềm
 *
 *  Mục nạp logo đã có ở Cấu hình từ lâu (khoá lưu `brandLogo`), nhưng logo chỉ làm hình chìm phía
 *  sau trang, và từ 4.18.0 hình chìm bị tắt hẳn vì làm giảm tương phản chữ. Tức là nạp logo xong
 *  không thấy logo ở đâu. Từ 4.24.0 logo và tên công ty hiện ở chỗ nhìn thấy được: đầu thanh điều
 *  hướng, cửa sổ bật lên, trang chủ, đầu bản in / PDF, màn chờ của bản Safari.
 *
 *  - Lưu TRÊN MÁY (chrome.storage.local, khoá `brandLogo`), không nằm trong sao lưu hay tệp chẩn đoán.
 *  - TỪ 4.25.0 gói cài có thể mang một THƯƠNG HIỆU ĐẶT SẴN (lib/brand-default.js): máy chưa nạp gì thì
 *    dùng thương hiệu đó, khỏi phải nạp tay. Thứ tự: logo máy đó tự nạp → thương hiệu đặt sẵn → không có.
 *    Người dùng tắt hẳn được: mục lưu là { off: true } (Cấu hình › "Không hiện logo công ty").
 *  - Một bản sao nhỏ trong localStorage để vẽ NGAY khi mở trang. Đọc chrome.storage là bất đồng bộ;
 *    không có bản sao thì đầu thanh điều hướng nháy từ dấu mặc định sang logo ở mỗi lần chuyển trang.
 *  - Chỉ nhận ảnh điểm dạng data URL (PNG, JPEG, WEBP). Không nhận SVG hay đường dẫn ngoài.
 * ========================================================================== */

import { DEFAULT_BRAND } from './brand-default.js';

export const BRAND_KEY = 'brandLogo';
export const MIRROR_KEY = 'gscb_brand_v1';
/** Bản sao trong localStorage không vượt mức này (ký tự). Trong bản Safari, localStorage là của trang muasamcong. */
export const MIRROR_MAX = 200_000;
/** Ảnh nhỏ dùng trong khung: đủ nét cho màn hình 2x–3x ở cỡ hiển thị 104×52. */
export const THUMB_MAX_W = 420;
export const THUMB_MAX_H = 210;
export const NAME_MAX = 80;

const LOGO_URL = /^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/;

/** Chỉ ảnh điểm dạng data URL, không quá ~4,5 MB. */
export function isLogoUrl(value) {
  return typeof value === 'string' && value.length > 60 && value.length <= 6_000_000 && LOGO_URL.test(value);
}

/** Tên công ty: bỏ ký tự điều khiển, gộp khoảng trắng, cắt ở 80 ký tự. */
export function cleanName(value) {
  return String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

/* Bỏ phần loại hình doanh nghiệp ở đầu tên để còn tên gọi: thanh điều hướng chỉ rộng chừng 240 px.
   "Công ty TNHH Xây lắp An Bình" → "Xây lắp An Bình". Không đoán gì thêm: tên không bắt đầu bằng
   loại hình thì giữ nguyên. */
const LEGAL_FORM = /^(?:công\s*ty|cty|cong\s*ty)\.?\s*(?:trách\s+nhiệm\s+hữu\s+hạn|tnhh|cổ\s+phần|cp|hợp\s+danh)?\s*(?:một\s+thành\s+viên|hai\s+thành\s+viên\s+trở\s+lên|mtv|1\s*tv|2\s*tv)?\s+/i;
export function shortName(name) {
  const full = cleanName(name);
  const cut = full.replace(LEGAL_FORM, '').trim();
  return cut.length >= 2 ? cut : full;
}

/**
 * Mục lưu → thông tin dùng để vẽ. Trả null khi không có cả logo lẫn tên.
 * `logo`: ảnh đầy đủ (bản in); `thumb`: ảnh nhỏ cho khung (thiếu thì dùng ảnh đầy đủ).
 */
export function normalizeBrand(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const logo = isLogoUrl(entry.dataUrl) ? entry.dataUrl : '';
  const thumb = isLogoUrl(entry.thumb) ? entry.thumb : '';
  const name = cleanName(entry.name);
  if (!logo && !thumb && !name) return null;
  return { logo: logo || thumb, thumb: thumb || logo, name, short: shortName(name) };
}

/** Thương hiệu đặt sẵn trong gói cài (lib/brand-default.js); gói không đặt thì null. `preset` cho biết nguồn gốc. */
export function builtinBrand(preset = DEFAULT_BRAND) {
  const brand = normalizeBrand(preset);
  return brand ? { ...brand, builtin: true } : null;
}

/** Người dùng đã chọn "Không hiện logo công ty" trên máy này. */
export const isBrandOff = (entry) => Boolean(entry && typeof entry === 'object' && entry.off === true);

/**
 * Mục lưu `brandLogo` → thương hiệu THẬT SỰ được vẽ:
 *   đã tắt ({ off: true })      → null;
 *   máy này tự nạp logo / tên   → thương hiệu của máy;
 *   chưa nạp gì                 → thương hiệu đặt sẵn trong gói cài (nếu có).
 */
export function resolveBrand(entry, preset = DEFAULT_BRAND) {
  if (isBrandOff(entry)) return null;
  return normalizeBrand(entry) || builtinBrand(preset);
}

/** Đọc bản sao trong localStorage (đồng bộ). Chưa có bản sao → thương hiệu đặt sẵn; đã tắt hoặc hỏng → null. */
export function readMirror(storage = globalThis.localStorage, preset = DEFAULT_BRAND) {
  try {
    const raw = storage.getItem(MIRROR_KEY);
    if (!raw) return builtinBrand(preset);
    const saved = JSON.parse(raw);
    if (saved && saved.off === true) return null;
    return normalizeBrand({ thumb: saved.thumb, name: saved.name });
  } catch { return null; }
}

/**
 * Ghi bản sao của thương hiệu ĐANG ĐƯỢC VẼ (kể cả thương hiệu đặt sẵn — lớp vỏ của bản Safari và nút nổi của bản tự mở
 * chỉ đọc được bản sao này). `off`: người dùng đã tắt logo → ghi dấu tắt, để trang mở sau không vẽ nháy thương hiệu
 * đặt sẵn. Ảnh quá lớn thì chỉ ghi tên (logo vẫn hiện sau khi đọc xong chrome.storage).
 */
export function writeMirror(brand, storage = globalThis.localStorage, { off = false } = {}) {
  try {
    if (!brand) {
      if (off) { storage.setItem(MIRROR_KEY, JSON.stringify({ off: true })); return 'off'; }
      storage.removeItem(MIRROR_KEY);
      return 'removed';
    }
    const thumb = brand.thumb && brand.thumb.length <= MIRROR_MAX ? brand.thumb : '';
    // `short` để lớp vỏ của bản Safari (không nạp được mô-đun này) hiện tên gọi mà không phải tính lại.
    storage.setItem(MIRROR_KEY, JSON.stringify({ thumb, name: brand.name || '', short: brand.short || shortName(brand.name) }));
    return thumb || !brand.thumb ? 'full' : 'name-only';
  } catch { return 'failed'; }
}

/** Đọc từ chrome.storage, cập nhật bản sao. Không bao giờ ném lỗi. */
export async function loadBrand(api = globalThis.chrome, storage = globalThis.localStorage, preset = DEFAULT_BRAND) {
  try {
    const got = await api.storage.local.get({ [BRAND_KEY]: null });
    const brand = resolveBrand(got[BRAND_KEY], preset);
    writeMirror(brand, storage, { off: isBrandOff(got[BRAND_KEY]) });
    return brand;
  } catch { return readMirror(storage, preset); }
}

/** Gọi `callback(brand)` mỗi khi logo / tên đổi ở trang Cấu hình (mọi tab đang mở cập nhật ngay). */
export function watchBrand(callback, api = globalThis.chrome, storage = globalThis.localStorage, preset = DEFAULT_BRAND) {
  try {
    api.storage.onChanged.addListener((changes, area) => {
      if (area !== 'local' || !changes[BRAND_KEY]) return;
      const brand = resolveBrand(changes[BRAND_KEY].newValue, preset);
      writeMirror(brand, storage, { off: isBrandOff(changes[BRAND_KEY].newValue) });
      callback(brand);
    });
  } catch { /* trang không có chrome.storage */ }
}

/** Cỡ ảnh nhỏ giữ nguyên tỉ lệ, không phóng to ảnh vốn đã nhỏ. */
export function thumbSize(width, height, maxW = THUMB_MAX_W, maxH = THUMB_MAX_H) {
  const w = Math.max(1, Number(width) || 1), h = Math.max(1, Number(height) || 1);
  const k = Math.min(1, maxW / w, maxH / h);
  return { width: Math.max(1, Math.round(w * k)), height: Math.max(1, Math.round(h * k)) };
}

/* Vùng có nội dung của ảnh (bỏ viền trong suốt hoặc trắng quanh logo). Logo thường được lưu với lề rộng;
   để nguyên thì logo hiện nhỏ xíu giữa một ô trống. `data`: RGBA của canvas. Trả {x, y, w, h}. */
export function contentBox(data, width, height, { alphaMin = 24, whiteMin = 244 } = {}) {
  let minX = width, minY = height, maxX = -1, maxY = -1;
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    for (let x = 0; x < width; x++) {
      const o = row + x * 4;
      if (data[o + 3] < alphaMin) continue;
      if (data[o] >= whiteMin && data[o + 1] >= whiteMin && data[o + 2] >= whiteMin) continue;
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
    }
  }
  if (maxX < 0) return { x: 0, y: 0, w: width, h: height };
  return { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
}

/**
 * Ảnh nhỏ cho khung từ ảnh logo đã xử lý: cắt lề trống, thu về tối đa 420×210 (hoặc cỡ khác qua `maxW`, `maxH`), xuất PNG.
 * Chạy trong trang (cần <canvas>). Hỏng thì trả chuỗi rỗng — nơi gọi dùng ảnh đầy đủ.
 */
export async function makeThumb(dataUrl, doc = globalThis.document, { maxW = THUMB_MAX_W, maxH = THUMB_MAX_H } = {}) {
  if (!isLogoUrl(dataUrl) || !doc) return '';
  try {
    const img = new (doc.defaultView || globalThis).Image();
    img.decoding = 'async';
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = () => reject(new Error('ảnh hỏng')); img.src = dataUrl; });
    const sw = img.naturalWidth, sh = img.naturalHeight;
    if (!sw || !sh) return '';
    const probe = doc.createElement('canvas');
    const pk = Math.min(1, 600 / Math.max(sw, sh));               // dò lề trên bản thu nhỏ cho nhanh
    probe.width = Math.max(1, Math.round(sw * pk)); probe.height = Math.max(1, Math.round(sh * pk));
    const pctx = probe.getContext('2d', { willReadFrequently: true });
    pctx.drawImage(img, 0, 0, probe.width, probe.height);
    const box = contentBox(pctx.getImageData(0, 0, probe.width, probe.height).data, probe.width, probe.height);
    const pad = 2 / pk;
    const sx = Math.max(0, box.x / pk - pad), sy = Math.max(0, box.y / pk - pad);
    const cw = Math.min(sw - sx, box.w / pk + pad * 2), ch = Math.min(sh - sy, box.h / pk + pad * 2);
    const size = thumbSize(cw, ch, maxW, maxH);
    const out = doc.createElement('canvas');
    out.width = size.width; out.height = size.height;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, cw, ch, 0, 0, size.width, size.height);
    const url = out.toDataURL('image/png');
    return isLogoUrl(url) ? url : '';
  } catch { return ''; }
}

/**
 * Mục lưu đời cũ (nạp logo trước 4.24.0) chưa có ảnh nhỏ: tạo một lần rồi lưu lại, để bản sao trong
 * localStorage mang được logo. Chạy trong trang. Trả true nếu vừa tạo.
 */
export async function ensureThumb(api = globalThis.chrome, doc = globalThis.document) {
  try {
    const got = await api.storage.local.get({ [BRAND_KEY]: null });
    const entry = got[BRAND_KEY];
    if (!entry || !isLogoUrl(entry.dataUrl) || isLogoUrl(entry.thumb)) return false;
    const thumb = await makeThumb(entry.dataUrl, doc);
    if (!thumb) return false;
    await api.storage.local.set({ [BRAND_KEY]: { ...entry, thumb } });
    return true;
  } catch { return false; }
}

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ESC[c]);

/**
 * Khối thương hiệu ở đầu thanh điều hướng.
 *   có logo:  [logo công ty] Tên gọi công ty / Giáo Sư Cùi Bắp
 *   chỉ tên:  [dấu Cùi Bắp]  Tên gọi công ty / Giáo Sư Cùi Bắp
 *   chưa nạp: [dấu Cùi Bắp]  Giáo Sư Cùi Bắp / KHÔNG GIAN TÌM THẦU
 * Lớp keep-colors: giao diện tối của bản Safari đảo màu cả trang; khối này được đảo lại để logo giữ màu thật.
 */
/* Dấu mặc định của phần mềm. Thuộc tính src viết NGUYÊN VĂN, trỏ thẳng vào thư mục icons: bộ dựng bản Safari
   (safari/build.mjs) chỉ đổi đường dẫn ảnh chèn bằng innerHTML khi thấy đúng dạng đó; ghép đường dẫn từ biến thì
   Safari sẽ hỏi tệp ở máy chủ e-GP (bài tests/safari-ban-dung giữ điều này). */
const MARK_IMG = '<img class="ws-brand-mark" src="icons/brand-mark.svg" width="40" height="40" alt="">';
export function brandBlockHtml(brand, { product = 'Giáo Sư Cùi Bắp', tagline = 'KHÔNG GIAN TÌM THẦU' } = {}) {
  const img = brand && brand.thumb
    ? `<span class="ws-brand-logo keep-colors"><img src="${esc(brand.thumb)}" alt="" decoding="async"></span>`
    : MARK_IMG;
  const title = brand && brand.short ? brand.short : product;
  const sub = brand && brand.short ? product : tagline;
  return `${img}<span class="ws-brand-text"><b>${esc(title)}</b><small>${esc(sub)}</small></span>`;
}

/** Nhãn đọc màn hình cho liên kết thương hiệu. */
export function brandLabel(brand, product = 'Giáo Sư Cùi Bắp') {
  return brand && brand.name ? `${brand.name} — ${product}: về trang chủ` : `${product}: về trang chủ`;
}
