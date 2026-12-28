/** One traceable decision for storage, counts, alerts, display and export. */
import { matchesQuery, excludedBy, missingWords, projectTexts } from './text-match.js';
import { readKeyword, missingKeyword, matchesKeyword, isRecordCode } from './keyword-any.js';
import { matchesAreaCodes, matchesWardCodes } from './area-match.js';
import { cleanText, parseMoney, dateRangeFrom, firstStampMs, parseDayMs, isConstructionTender } from './core.js';
import { normalizeCategory, matchesTenderCategory, tenderFieldOf } from './tender-categories.js';
import { dateGate, GATE_MATCH, GATE_INSUFFICIENT, GATE_OUT } from './match-gate.js';
import { matchesInvestorFilter } from './investor-filter.js';

const list = value => Array.isArray(value) ? value : value == null ? [] : [value];
const text = value => list(value).map(cleanText).filter(Boolean).join(' ');
const present = value => cleanText(value) !== '';

export const HARD_FILTER_REASON_LABELS = Object.freeze({
  match: 'Khớp các tiêu chí đã chọn', area: 'Khác tỉnh/thành đã chọn',
  'insufficient-area': 'Chưa đủ dữ liệu tỉnh/thành', 'unresolved-area': 'Chưa nhận diện được tỉnh/thành đã chọn',
  'insufficient-price': 'Chưa có giá gói thầu để đối chiếu', 'price-low': 'Giá thấp hơn khoảng đã chọn', 'price-high': 'Giá cao hơn khoảng đã chọn',
  'invalid-price-filter': 'Khoảng giá không hợp lệ', investor: 'Khác chủ đầu tư đã chọn', 'insufficient-investor': 'Thiếu thông tin chủ đầu tư',
  contractor: 'Khác nhà thầu đã chọn',
  'no-award': 'Gói thầu đã hủy hoặc không có nhà thầu trúng thầu',
  'insufficient-winner': 'Chưa có thông tin nhà thầu trúng thầu',
  'invalid-investor-filter': 'Danh sách chủ đầu tư không hợp lệ',
  ward: 'Khác xã/phường đã chọn', 'insufficient-ward': 'Chưa đủ dữ liệu xã/phường', 'unresolved-ward': 'Chưa xác định mã xã/phường và tỉnh đã chọn',
  category: 'Khác loại gói thầu đã chọn', 'insufficient-category': 'Chưa xác định loại gói thầu', 'invalid-category': 'Loại gói thầu không hợp lệ',
  keyword: 'Tên gói và tên dự án không có từ khóa', must: 'Thiếu từ khóa bắt buộc', exclude: 'Có từ khóa loại trừ',
  required: 'Không khớp nhóm từ khóa yêu cầu', 'insufficient-title': 'Chưa có tên gói thầu', 'not-construction': 'Không thuộc gói xây lắp',
  date: 'Ngoài khoảng thời gian đã chọn', 'insufficient-date': 'Chưa có ngày để đối chiếu', 'invalid-date-filter': 'Khoảng ngày không hợp lệ',
  'insufficient-packages': 'Chưa có danh sách gói thầu trong kế hoạch'
});

export function hardFilterReason(result) {
  const raw = typeof result === 'string' ? result : result?.reason;
  const key = typeof raw === 'string' ? raw.trim() : '';
  // Nói đúng chữ nào làm gói bị loại (4.26.0): "ngoài tiêu chí" mà không nói vì sao thì người dùng không biết mình đang mất gì.
  const word = typeof result === 'object' && result ? cleanText(result.word ?? result.filterWord) : '';
  if (word && key === 'exclude') return `Có từ loại trừ “${word}”`;
  if (word && key === 'must') return `Thiếu từ bắt buộc “${word}”`;
  if (word && key === 'keyword') return `Tên gói và tên dự án không có “${word}”`;
  if (Object.hasOwn(HARD_FILTER_REASON_LABELS, key)) return HARD_FILTER_REASON_LABELS[key];
  if (key) return key;
  // Older saved results can retain the gate without its detailed reason.
  // Never describe an insufficient/outside row as a match merely because that field is absent.
  if (result?.state === GATE_MATCH) return HARD_FILTER_REASON_LABELS.match;
  if (result?.state === GATE_INSUFFICIENT) return 'Chưa đủ dữ liệu để đối chiếu; chưa lưu lý do chi tiết';
  if (result?.state === GATE_OUT) return 'Ngoài tiêu chí đã chọn; chưa lưu lý do chi tiết';
  return 'Chưa ghi nhận lý do đối chiếu';
}

export function passesHardFilter(record = {}, criteria = {}, areas = null) {
  const reasons = [];
  const add = (field, reason, state = GATE_OUT, word = '') => reasons.push({ field, reason, state, ...(word ? { word } : {}) });
  const area = matchesAreaCodes(record, criteria, areas);
  if (!area.ok) add('province', area.reason === 'unresolved-area' ? 'unresolved-area' : area.state === GATE_INSUFFICIENT ? 'insufficient-area' : 'area', area.state);

  const min = present(criteria.minPrice) ? parseMoney(criteria.minPrice) : 0;
  const max = present(criteria.maxPrice) ? parseMoney(criteria.maxPrice) : 0;
  if (min == null || max == null || min < 0 || max < 0 || (max > 0 && min > max)) add('price', 'invalid-price-filter', GATE_INSUFFICIENT);
  else if (min > 0 || max > 0) {
    const raw = Object.hasOwn(record, 'price') ? record.price : record.bidPrice ?? record.packageBidPrice;
    const price = present(raw) ? (typeof raw === 'number' ? raw : /^[+-]?\d{4,}\.\d+$/.test(String(raw).trim()) ? Number(raw) : parseMoney(raw)) : null;
    if (price == null || !Number.isFinite(price) || Math.abs(price) > Number.MAX_SAFE_INTEGER || price < 0) add('price', 'insufficient-price', GATE_INSUFFICIENT);
    else if (min > 0 && price < min) add('price', 'price-low');
    else if (max > 0 && price > max) add('price', 'price-high');
  }

  const investor = matchesInvestorFilter(record, criteria.investor);
  if (!investor.ok) add('investor', investor.reason, investor.state);

  const ward = matchesWardCodes(record, criteria, areas);
  if (!ward.ok) add('ward', ward.reason, ward.state);

  const category = normalizeCategory(criteria.category || criteria.field);
  if (present(criteria.category || criteria.field) && !category) add('category', 'invalid-category', GATE_INSUFFICIENT);
  else if (category && !tenderFieldOf(record)) add('category', 'insufficient-category', GATE_INSUFFICIENT);
  else if (category && !matchesTenderCategory(record, category)) add('category', 'category');
  const title = ['bidName','notifyName','packageName','bidPackageName','name'].map(k => text(record[k])).find(Boolean) || '';
  // Ô từ khoá có thể gồm nhiều cụm nối bằng "hoặc" (4.27.0), cụm nào là mã TBMT hay mã kế hoạch thì so với số hiệu.
  const asked = readKeyword(criteria.keyword).list, codes = asked.filter(isRecordCode), wordsAsked = asked.length > codes.length;
  const codeMatches = codes.length > 0 && ['notifyNo','planNo','bidNo','displayCode','notifyNoStand','planNoStand'].some(k => codes.some(code => cleanText(record[k]).toUpperCase() === code.trim().toUpperCase()));
  const keywordByName = wordsAsked && !codeMatches;
  const hasTitleCriteria = ['mustKeywords','excludeKeywords'].some(k => present(criteria[k])) || keywordByName || list(criteria.requiredKeywords).length > 0;
  if (codes.length && !wordsAsked && !codeMatches) add('keyword', 'keyword');
  // Từ khóa so với TÊN GÓI lẫn TÊN DỰ ÁN (4.26.0). Trước đó chỉ so tên gói: gõ "hồ chứa" thì mất cả ba hồ Ka Pét, Tư Nghĩa, Đạ Lây vì
  // gói xây lắp của chúng chỉ tên "Gói thầu số 4 Thi công xây dựng". Từ loại trừ cũng xét cả hai: loại "trụ sở" là bỏ luôn dự án trụ sở.
  const texts = [title, ...projectTexts(record)], banned = present(criteria.excludeKeywords) ? excludedBy(texts, criteria.excludeKeywords) : '';
  if (banned) add('excludeKeywords', 'exclude', GATE_OUT, banned);
  if (hasTitleCriteria && !title) add('title', 'insufficient-title', GATE_INSUFFICIENT);
  else {
    if (keywordByName && !matchesKeyword(texts, criteria.keyword)) add('keyword', 'keyword', GATE_OUT, missingKeyword(texts, criteria.keyword));
    if (present(criteria.mustKeywords) && !matchesQuery(texts, criteria.mustKeywords)) add('mustKeywords', 'must', GATE_OUT, missingWords(texts, criteria.mustKeywords).join(' '));
    if (list(criteria.requiredKeywords).length && !list(criteria.requiredKeywords).some(q => matchesQuery(texts, q))) add('requiredKeywords', 'required');
  }
  if (criteria.requireConstruction && !tenderFieldOf(record)) add('construction', 'insufficient-category', GATE_INSUFFICIENT);
  else if (criteria.requireConstruction && !isConstructionTender(record)) add('construction', 'not-construction');

  if (criteria.dateFields !== false) {
    if (['fromDate','toDate'].some(k => present(criteria[k]) && parseDayMs(criteria[k]) === null)) add('date', 'invalid-date-filter', GATE_INSUFFICIENT);
    else {
      const range = criteria.dateRange || dateRangeFrom(criteria);
      const fields = Array.isArray(criteria.dateFields) ? criteria.dateFields : ['publicDate'];
      const gate = dateGate(firstStampMs(record, fields), range);
      if (gate !== GATE_MATCH) add('date', gate === GATE_INSUFFICIENT ? 'insufficient-date' : 'date', gate);
    }
  }
  const first = reasons.find(r => r.state === GATE_OUT) || reasons[0];
  const state = first?.state || GATE_MATCH;
  return { ok: state === GATE_MATCH, state, reason: first?.reason || 'match', field: first?.field || null, ...(first?.word ? { word: first.word } : {}), reasons };
}
