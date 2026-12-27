import { safeDeltaState } from './delta-scan.js';
import { validateCriteria, splitProvinceNames } from './workspace.js';

/** `short`: nhãn ngắn trong danh sách bộ săn và trang Hôm nay. */
export const HUNT_KINDS = Object.freeze([
  { value: 'words', label: 'Theo từ gợi ý: kế hoạch, gói mời thầu, kết quả', short: 'Theo từ gợi ý' },
  { value: 'tbmt', label: 'Thông báo mời thầu', short: 'Mời thầu' },
  { value: 'plan', label: 'Kế hoạch lựa chọn nhà thầu', short: 'Kế hoạch' },
  { value: 'follow', label: 'Các gói đang theo dõi', short: 'Gói theo dõi' }
]);
const KINDS = new Set(HUNT_KINDS.map((kind) => kind.value));
export const huntKind = (value) => HUNT_KINDS.find((kind) => kind.value === value) || HUNT_KINDS[1];
/** Hai loại chạy bằng bộ máy tìm theo từ gợi ý (lib/runtime-discover.js). */
export const isWordHunt = (hunt) => hunt?.kind === 'words' || hunt?.kind === 'follow';
/** Bộ săn "gói đang theo dõi" chỉ cần một: tạo hay sửa ở đâu cũng là bộ này. */
export const FOLLOW_HUNT_ID = 'goi-theo-doi';
/**
 * 4.34.0 — bộ săn theo từ gợi ý xét thêm NĂNG LỰC CÔNG TY (hợp đồng tương tự đã khai, lib/own-fit.js):
 *   ''     không xét · 'ghi'  gói nào cũng báo, mỗi gói thêm một dòng mức hợp · 'vua'  chỉ báo gói vừa sức hoặc sát ngưỡng, bỏ gói lớn hơn sức và gói khác loại.
 */
export const HUNT_FITS = Object.freeze([{ value: '', label: 'Không xét năng lực công ty' }, { value: 'ghi', label: 'Ghi mức hợp với năng lực vào từng gói' }, { value: 'vua', label: 'Chỉ báo gói vừa sức công ty mình' }]);
export const fitMode = (value) => (HUNT_FITS.some((mode) => mode.value === value) ? value : '');
/** Khoảng thời gian tìm của bộ săn theo từ, theo ngày; 0 là mọi thời gian. */
export const WORD_DAYS = Object.freeze([90, 180, 365, 730, 1825, 0]);

const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const MAX_HUNTS = 12;
const MAX_TIMES = 4;

function isoOrEmpty(value) {
  const n = Date.parse(String(value || ''));
  return Number.isFinite(n) ? new Date(n).toISOString() : '';
}

export function normalizeTime(value) {
  const raw = String(value ?? '').trim();
  return TIME.test(raw) ? raw : '';
}

export function validateHunt(raw = {}) {
  const name = String(raw.name ?? '').trim().slice(0, 70);
  if (!name) return { ok: false, field: 'name', message: 'Đặt tên bộ săn (ví dụ: Thủy lợi Lâm Đồng).' };
  const kind = KINDS.has(raw.kind) ? raw.kind : 'tbmt';
  // Bộ săn các gói đang theo dõi không có tiêu chí: danh sách theo dõi chính là tiêu chí.
  const criteriaResult = kind === 'follow' ? { ok: true, criteria: {} } : validateCriteria(raw.criteria || raw);
  if (!criteriaResult.ok) return criteriaResult;
  if (kind === 'words') {
    const given = raw.criteria || raw, { keyword, province, category, minPrice, maxPrice } = criteriaResult.criteria, days = Number(given.days ?? 365);
    if (!keyword) return { ok: false, field: 'keyword', message: 'Ghi ít nhất một từ gợi ý, ví dụ: hồ chứa, kè, kênh mương.' };
    criteriaResult.criteria = { keyword, province, category, minPrice, maxPrice, days: WORD_DAYS.includes(days) ? days : 365, side: given.side === 'chua' ? 'chua' : '' };
  }
  const times = [...new Set((Array.isArray(raw.times) ? raw.times : String(raw.times || '').split(/[,\n;]/))
    .map(normalizeTime).filter(Boolean))].slice(0, MAX_TIMES);
  if ((raw.times && String(raw.times).trim()) && !times.length) {
    return { ok: false, field: 'times', message: 'Giờ chạy phải dạng 06:05, cách nhau bằng dấu phẩy.' };
  }
  const id = String(raw.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || '';
  return {
    ok: true,
    hunt: {
      id,
      name,
      kind,
      enabled: raw.enabled !== false,
      telegram: Boolean(raw.telegram),
      telegramChatId: String(raw.telegramChatId || '').trim().slice(0, 80),
      times: times.length ? times : ['06:05'],
      criteria: criteriaResult.criteria,
      lastRunAt: String(raw.lastRunAt || '').slice(0, 40),
      lastStatus: String(raw.lastStatus || '').slice(0, 40),
      lastCompletedJobId: String(raw.lastCompletedJobId || '').slice(0, 100),
      lastMessage: String(raw.lastMessage || '').slice(0, 300),
      // Trạm săn (4.19.0): mốc bộ săn bắt đầu có hiệu lực — để phân biệt "lỡ giờ"
      // với "chưa tồn tại / đang tắt / chưa có giờ đó" khi tính lượt chạy bù.
      createdAt: isoOrEmpty(raw.createdAt),
      activeSince: isoOrEmpty(raw.activeSince),
      failAlertedAt: isoOrEmpty(raw.failAlertedAt),
      lastCatchup: raw.lastCatchup && isoOrEmpty(raw.lastCatchup.slot) && isoOrEmpty(raw.lastCatchup.at)
        ? { slot: isoOrEmpty(raw.lastCatchup.slot), time: normalizeTime(raw.lastCatchup.time), at: isoOrEmpty(raw.lastCatchup.at) } : null,
      // Quét nhanh phần mới — chỉ cho TBMT, người dùng chủ động bật (lib/delta-scan.js).
      delta: kind === 'tbmt' && raw.delta === true,
      // Gói vừa có kết quả thì đọc hồ sơ đơn vị trúng và nhắn thêm năng lực của họ (4.30.0). Mặc định bật; bộ săn chỉ canh gói chưa mở thì không có gì để đọc.
      firms: kind === 'words' && criteriaResult.criteria.side !== 'chua' && raw.firms !== false,
      // Xét năng lực công ty (4.34.0): chỉ bộ săn theo từ gợi ý có. Bộ săn tạo từ các bản trước không có mục này: coi như không xét.
      fit: kind === 'words' ? fitMode(raw.fit) : '',
      deltaState: safeDeltaState(raw.deltaState)
    }
  };
}

export function safeHunts(raw) {
  const ids = new Set();
  return (Array.isArray(raw) ? raw : []).slice(0, MAX_HUNTS).flatMap((item) => {
    const result = validateHunt(item);
    if (!result.ok) return [];
    const hunt = result.hunt;
    if (!hunt.id || ids.has(hunt.id)) hunt.id = `hunt-${ids.size + 1}-${Math.abs(hash(hunt.name)).toString(36)}`;
    if (ids.has(hunt.id)) return [];
    ids.add(hunt.id);
    return [hunt];
  });
}

function hash(text) {
  let n = 0;
  for (const ch of String(text)) n = ((n << 5) - n + ch.charCodeAt(0)) | 0;
  return n || 1;
}

export function huntAlarmName(huntId, time) {
  return `gscb-hunt:${String(huntId).slice(0, 80)}:${normalizeTime(time) || '06:05'}`;
}

export function parseHuntAlarm(name) {
  const m = String(name || '').match(/^gscb-hunt:([^:]+):(\d{2}:\d{2})$/);
  return m ? { huntId: m[1], time: m[2] } : null;
}

export function huntLabel(hunt) {
  if (!hunt) return '';
  const c = hunt.criteria || {};
  const places = splitProvinceNames(c.province).join(', ');
  if (hunt.kind === 'words') return [`“${c.keyword}”`, places || 'cả nước', c.side === 'chua' ? 'chỉ gói chưa mở thầu' : 'cả gói vừa có kết quả', hunt.fit === 'vua' ? 'chỉ gói vừa sức công ty' : hunt.fit === 'ghi' ? 'ghi mức hợp năng lực' : ''].filter(Boolean).join(' · ');
  if (hunt.kind === 'follow') return 'Hỏi e-GP từng gói trong danh sách đang theo dõi';
  return [hunt.name, hunt.kind === 'plan' ? 'KHLCNT' : 'TBMT', places, c.category, c.keyword || c.mustKeywords]
    .filter(Boolean).join(' · ');
}

export const MAX_HUNTS_ALLOWED = MAX_HUNTS;

export function safeWatches(raw) {
  const ids = new Set();
  return (Array.isArray(raw) ? raw : []).slice(0, 40).flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const name = String(item.name || '').trim().slice(0, 180);
    if (name.length < 3) return [];
    const id = String(item.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || `w-${ids.size + 1}`;
    if (ids.has(id)) return [];
    ids.add(id);
    return [{
      id,
      name,
      taxCode: String(item.taxCode || item.code || '').replace(/[^\d]/g, '').slice(0, 14),
      createdAt: String(item.createdAt || '').slice(0, 40),
      lastHitAt: String(item.lastHitAt || '').slice(0, 40)
    }];
  });
}
