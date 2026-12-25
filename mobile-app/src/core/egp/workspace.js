import { isEgpHost, currentEgpUrl } from './egp-host.js';
// Shared, pure search/workspace rules. No network, storage, or DOM dependencies.
import { parseMoney, parseDate, bidStatus, formatDate } from './core.js';
import { normalizeCategory, isUnknownCategory } from './tender-categories.js';
import { parseInvestorFilter } from './investor-filter.js';
import { compileQuery, matchesQuery, matchesExcludeKeywords, projectTexts } from './text-match.js';
import { matchesKeyword } from './keyword-any.js';

/* So chữ (đúng dấu, đúng từ, đúng cụm) nằm ở lib/text-match.js từ 4.26.0; vẫn xuất ở đây cho các trang đang dùng. */
export { compileQuery, matchesQuery, matchesExcludeKeywords };

export const CRITERIA_FIELDS = ['investor', 'province', 'ward', 'keyword', 'mustKeywords', 'excludeKeywords', 'minPrice', 'maxPrice', 'category'];
const TEXT_FIELDS = ['province', 'ward', 'keyword', 'mustKeywords', 'excludeKeywords'];
const identityText = value => typeof value === 'string' || (typeof value === 'number' && Number.isSafeInteger(value)) ? String(value).trim() : '';
const provinceIdentity = value => /^\d{1,3}$/.test(identityText(value)) ? identityText(value).padStart(2, '0') : '';
const wardIdentity = value => /^(?!null$|undefined$|nan$)[a-z0-9_-]{1,120}$/i.test(identityText(value)) ? identityText(value) : '';

/** Preserve selected source identities through saved searches, hunts and
 * backups. This validates syntax only: catalog membership is checked by the
 * shared hard gate, never inferred here from ward names or code prefixes. */
function retainAreaIdentities(raw, criteria) {
  const invalid = field => ({ok: false, field, message: field === 'ward' ? 'Mã xã/phường và mã tỉnh cha không hợp lệ. Hãy chọn lại xã/phường trong danh sách.' : 'Mã tỉnh/thành không hợp lệ. Hãy chọn lại địa bàn.'});
  for (const [key, normalize, field] of [['provinces', provinceIdentity, 'province'], ['wards', wardIdentity, 'ward']]) {
    if (raw[key] == null) continue;
    if (!Array.isArray(raw[key]) || raw[key].length > 100) return invalid(field);
    const values = raw[key].map(normalize);
    if (values.some(value => !value)) return invalid(field);
    if (values.length) criteria[key] = [...new Set(values)];
  }
  const entries = raw.wardIdentities;
  if (entries != null && (!Array.isArray(entries) || entries.length > 100)) return invalid('ward');
  const selected = new Map();
  for (const entry of entries || []) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return invalid('ward');
    const code = wardIdentity(entry.code), parentCode = provinceIdentity(entry.parentCode);
    if (!code || !parentCode) return invalid('ward');
    const name = typeof entry.name === 'string' ? entry.name.trim().slice(0, 200) : '';
    selected.set(`${parentCode}:${code}`, {code, parentCode, ...(name ? {name} : {})});
  }
  if (identityText(raw.wardCode) || identityText(raw.wardParentCode)) {
    const code = wardIdentity(raw.wardCode), parentCode = provinceIdentity(raw.wardParentCode);
    if (!code || !parentCode || (selected.size && !selected.has(`${parentCode}:${code}`))) return invalid('ward');
    if (!selected.size) selected.set(`${parentCode}:${code}`, {code, parentCode});
    criteria.wardCode = code;
    criteria.wardParentCode = parentCode;
  } else if ((raw.wardCode != null && raw.wardCode !== '') || (raw.wardParentCode != null && raw.wardParentCode !== '')) return invalid('ward');
  if (selected.size) {
    criteria.wardIdentities = [...selected.values()];
    if (criteria.provinces && criteria.wardIdentities.some(entry => !criteria.provinces.includes(entry.parentCode))) return invalid('ward');
    // A server query may have additional candidate codes, but it cannot be
    // persisted as a broader user selection when an exact pair was chosen.
    if (criteria.wards) criteria.wards = [...new Set(criteria.wardIdentities.map(entry => entry.code))];
  }
  return null;
}

export function splitProvinceNames(value) {
  return String(value ?? '')
    .split(/\s*[;|\n]+\s*|,(?=\s*[^0-9])/g)
    .map((part) => part.trim())
    .filter((part) => part.length >= 2)
    .slice(0, 12);
}

export function validateCriteria(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {};
  const criteria = {};
  const investors = parseInvestorFilter(raw.investor);
  if (!investors.ok) return { ok: false, field: 'investor', message: investors.message };
  criteria.investor = investors.value;
  for (const key of TEXT_FIELDS) criteria[key] = String(raw[key] ?? '').trim().slice(0, 500);
  criteria.category = normalizeCategory(raw.category);
  if (isUnknownCategory(raw.category)) {
    return { ok: false, field: 'category', message: 'Loại gói thầu không hợp lệ. Hãy chọn lại trong danh sách.' };
  }
  for (const key of ['minPrice', 'maxPrice']) {
    const value = String(raw[key] ?? '').trim();
    const amount = value === '' ? 0 : parseMoney(value);
    if (amount === null || !Number.isSafeInteger(amount) || amount < 0 ||
        (value && !/^-?[\d\s.,]+(?:\s*(?:đ|đồng|vnd|tỷ|ty|tỉ|triệu|trieu|nghìn|nghin|ngàn|ngan))?$/iu.test(value))) {
      return { ok: false, field: key, message: 'Nhập giá không âm bằng đồng, hoặc dạng 3,5 tỷ / 500 triệu.' };
    }
    criteria[key] = amount;
  }
  if (criteria.maxPrice && criteria.minPrice > criteria.maxPrice) {
    return { ok: false, field: 'maxPrice', message: 'Giá đến phải lớn hơn hoặc bằng giá từ.' };
  }
  const invalidArea = retainAreaIdentities(raw, criteria);
  if (invalidArea) return invalidArea;
  if (!Object.values(criteria).some(Boolean)) return { ok: false, field: 'keyword', message: 'Nhập ít nhất một tiêu chí để tìm trên e-GP.' };
  return { ok: true, criteria };
}

/** Ô giá ghi "tỷ đồng": gõ số trần (3 hoặc 2,5) thì hiểu là tỷ; gõ kèm đơn vị ("500 triệu") thì giữ nguyên. Trả về chuỗi cho validateCriteria. */
export function billionInput(value) {
  const text = String(value ?? '').trim();
  return /^\d{1,5}(?:[.,]\d{1,3})?$/.test(text) ? `${text.replace('.', ',')} tỷ` : text;
}
/** Số tiền đã lưu → chữ để điền lại vào ô "tỷ đồng": 3000000000 → "3", 500000000 → "0,5". */
export function billionText(amount) {
  const n = Number(amount);
  return Number.isFinite(n) && n > 0 ? String(Math.round(n / 1e6) / 1000).replace('.', ',') : '';
}

export function runTenders(tenders, run) {
  const keys = new Set(Array.isArray(run?.foundKeys) ? run.foundKeys : []);
  return (tenders || []).filter(t => keys.has(t.key));
}

export function recordTitle(record = {}) {
  return [record.bidName, record.notifyName, record.packageName, record.bidPackageName, record.notifyNo]
    .filter(Boolean).join(' ');
}

/** Mọi chữ nói về gói này: tên gói, mã TBMT, rồi tên dự án (4.26.0 — tên gói trên e-GP hay chỉ là "Gói thầu số 4 Thi công xây dựng"). */
const recordTexts = record => [recordTitle(record), ...projectTexts(record)];
export function matchesAdditionalKeyword(record, criteria = {}) {
  if (!criteria.investor || !criteria.keyword) return true;
  return matchesKeyword(recordTexts(record), criteria.keyword);
}

export function matchesLocalFilters(record, criteria = {}) {
  if (!matchesAdditionalKeyword(record, criteria)) return false;
  const texts = recordTexts(record);
  if (criteria.mustKeywords && !matchesQuery(texts, criteria.mustKeywords)) return false;
  if (criteria.excludeKeywords && !matchesExcludeKeywords(texts, criteria.excludeKeywords)) return false;
  return true;
}

export function safeSavedSearches(raw) {
  const ids = new Set();
  return (Array.isArray(raw) ? raw : []).slice(0, 30).flatMap(item => {
    if (!item || typeof item !== 'object') return [];
    const result = validateCriteria(item.criteria);
    const id = String(item.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
    const name = String(item.name || '').trim().slice(0, 70);
    if (!result.ok || !id || !name || ids.has(id)) return [];
    ids.add(id);
    return [{ id, name, criteria: result.criteria }];
  });
}

export function deadlineInfo(t, now = Date.now()) {
  const iso = parseDate(t?.closeDate);
  const ms = iso ? Date.parse(iso) - now : NaN;
  if (!t?.notifyNo) return { label: 'Chờ thông báo mời thầu', level: 'neutral' };
  if (!Number.isFinite(ms)) return { label: 'Chưa rõ hạn nộp', level: 'warn' };
  if (ms <= 0) return { label: 'Đã đóng thầu', level: 'closed' };
  const minutes = Math.ceil(ms / 60000);
  if (minutes < 60) return { label: `Còn ${minutes} phút`, level: 'danger' };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { label: `Còn ${hours} giờ${minutes % 60 ? ` ${minutes % 60} phút` : ''}`, level: 'danger' };
  const days = Math.floor(hours / 24);
  return { label: `Còn ${days} ngày${hours % 24 ? ` ${hours % 24} giờ` : ''}`, level: days < 3 ? 'warn' : 'good' };
}

export function freshness(t, now = Date.now()) {
  const iso = parseDate(t?.lastSeenAt || t?.capturedAt);
  const age = iso ? now - Date.parse(iso) : NaN;
  if (!Number.isFinite(age) || age < -60000) return { stale: true, label: 'Chưa rõ thời điểm cập nhật' };
  return { stale: age > 86400000, label: `Ghi nhận ${formatDate(iso)}` };
}

export function safeSource(value) {
  try {
    const u = new URL(value);
    // Nhận cả địa chỉ cũ, trả về địa chỉ mới để người dùng bấm vào trang đang hoạt động.
    return u.protocol === 'https:' && isEgpHost(u.hostname) && !u.username && !u.password && !u.port ? currentEgpUrl(u.href) : '';
  } catch { return ''; }
}

const icsText = value => String(value ?? '').replace(/\\/g, '\\\\').replace(/\r\n|\n|\r/g, '\\n').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
const utcStamp = value => new Date(value).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, 'Z');

// RFC 5545: fold at 75 OCTETS, without breaking a UTF-8 character.
export function foldCalendarLine(line) {
  let current = '', bytes = 0;
  const out = [];
  for (const ch of line) {
    const size = new TextEncoder().encode(ch).length;
    if (bytes + size > 75) { out.push(current); current = ' '; bytes = 1; }
    current += ch; bytes += size;
  }
  return [...out, current].join('\r\n');
}

export function buildDeadlineCalendar(tenders, now = Date.now()) {
  const seen = new Set();
  const rows = (tenders || []).filter(t => {
    if (bidStatus(t, now) !== 'OPEN' || seen.has(t.key)) return false;
    seen.add(t.key); return true;
  });
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//GiaoSuCuiBap//Tender Workspace 4.3//VI', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Hạn đóng thầu'];
  for (const t of rows) {
    const close = parseDate(t.closeDate);
    const url = safeSource(t.detailUrl);
    lines.push('BEGIN:VEVENT', `UID:${encodeURIComponent(t.key)}@giaosucuibap.local`, `DTSTAMP:${utcStamp(now)}`,
      `DTSTART:${utcStamp(close)}`, `DTEND:${utcStamp(Date.parse(close) + 60000)}`,
      `SUMMARY:${icsText(`Đóng thầu · ${t.bidName || t.notifyNo}`)}`,
      `DESCRIPTION:${icsText(`${t.displayCode || t.notifyNo}\nChủ đầu tư: ${t.investorName || 'Chưa xác định'}\nMốc giờ theo dữ liệu đã ghi nhận; kiểm tra gia hạn trên e-GP trước khi nộp.\n${url}`)}`,
      `LOCATION:${icsText(t.location || '')}`, 'STATUS:CONFIRMED', 'TRANSP:TRANSPARENT');
    if (url) lines.push(`URL:${url}`);
    lines.push('BEGIN:VALARM', 'TRIGGER:-PT24H', 'ACTION:DISPLAY', 'DESCRIPTION:Kiểm tra hạn đóng thầu và hồ sơ trên e-GP', 'END:VALARM', 'END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return { count: rows.length, text: lines.map(foldCalendarLine).join('\r\n') + '\r\n' };
}
