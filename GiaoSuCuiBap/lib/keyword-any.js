/* ============================================================================
 *  Ô "TỪ KHOÁ": DẤU PHẨY LÀ "HOẶC" (4.27.0)
 *
 *  Tới 4.26.0 ô này đòi tên có ĐỦ mọi chữ đã gõ, nên "hồ chứa, kè" gần như không ra gì, trong khi ai gõ như vậy cũng có ý tìm cả hai.
 *  e-GP nhận một khối từ khoá mỗi câu hỏi và không công bố cú pháp "hoặc", nên mỗi cụm là một câu hỏi riêng; kết quả gộp lại, bỏ trùng.
 *
 *  Không phải dấu phẩy nào cũng là "hoặc":
 *    "Sửa chữa, nâng cấp hồ chứa nước Tân Hòa"   một tên dự án dán vào   → vẫn đòi đủ chữ
 *    "kè, sửa chữa"                              cụm sau chỉ có chữ chung → kè VÀ sửa chữa
 *    "kè, xã Đạ Huoai"                           cụm sau là nơi chốn      → kè VÀ xã Đạ Huoai
 *    "đường 1,5 km"                              dấu phẩy giữa hai chữ số → không tách
 *  Hiểu thế nào thì dòng nhắc dưới ô ghi lại đúng như thế (lib/exclude-note.js).
 *
 *  Một chỗ đọc duy nhất, dùng chung cho câu hỏi gửi e-GP, bộ lọc tại máy, ô lọc nhanh, tệp Excel. Tệp thuần tính toán.
 * ========================================================================== */
import { compileQuery, missingWords, intended, wordsOf } from './text-match.js';
import { isVagueTitle } from './trade-words.js';
import { isProvinceName } from './province-names.js';

/** Mỗi cụm là một lượt hỏi e-GP (vài giây), nên có trần. Quá trần thì báo, không lặng lẽ bỏ bớt. */
export const MAX_KEYWORDS = 10;
/** Một cụm dài từ bấy nhiêu chữ là tên gói hoặc tên dự án dán vào, không phải danh sách từ khoá. */
const PASTED = 8;
const CODE = /^(?:IB|PL|BP)\d{8,}(?:-\d+)?$/i;
/** Mã thông báo mời thầu, mã kế hoạch: so với số hiệu của hồ sơ, không so với tên. */
export const isRecordCode = (text) => CODE.test(String(text ?? '').trim());

const SEPARATORS = new Set([',', ';', '|', '\n', '\r', '、']), digit = (ch) => ch >= '0' && ch <= '9';
/** Cắt ở dấu phẩy, chấm phẩy, gạch đứng, xuống dòng và chữ "hoặc"; chữ trong ngoặc kép và số thập phân thì giữ nguyên. */
function cut(text) {
  const parts = []; let now = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]; if (ch === '"') quoted = !quoted;
    if (quoted || !SEPARATORS.has(ch) || ch === ',' && digit(text[i - 1]) && digit(text[i + 1])) now += ch; else { parts.push(now); now = ''; }
  }
  return [...parts, now].flatMap((part) => (part.includes('"') ? [part] : part.split(/(?:^|\s)(?:hoặc|hoac)(?=\s|$)/iu)));
}

/* Nơi chốn: "xã Đạ Huoai", "ở huyện Đơn Dương", "đoạn từ cầu…", tên tỉnh. Gõ có dấu thì so có dấu, để "xả lũ" không thành "xã". */
const HEADS = ['xã', 'phường', 'huyện', 'quận', 'thôn', 'buôn', 'ấp', 'thị trấn', 'thị xã', 'thành phố', 'tp', 'khu phố', 'tổ dân phố', 'đoạn', 'lý trình'].map((head) => wordsOf(head));
const LEADS = ['trên địa bàn', 'địa bàn', 'khu vực', 'thuộc', 'tại', 'ở', 'của', 'trong'].map((lead) => wordsOf(lead)), PROVINCE = ['tỉnh', 'thành phố', 'tp'].map((head) => wordsOf(head));
const opens = (words, list) => { const side = words.every((w) => w.a === w.p) ? 'p' : 'a'; return list.find((head) => head.length < words.length && head.every((want, i) => words[i][side] === want[side])); };
/** Phần nơi chốn của một cụm ("ở xã Đạ Huoai" → "xã Đạ Huoai"; "tỉnh Lâm Đồng" → "Lâm Đồng"); không phải nơi chốn thì rỗng. */
function placeOf(part) {
  let words = wordsOf(part), rest = part;
  const from = (n) => { rest = part.normalize('NFC').slice(words[n].at); words = words.slice(n); };
  const lead = opens(words, LEADS); if (lead) from(lead.length);
  if (isProvinceName(rest)) { const head = opens(words, PROVINCE); if (head) from(head.length); return rest.trim(); }
  if (opens(words, HEADS) && !/^x[aả] l[uũ]\b/iu.test(rest)) return rest.trim();
  return '';
}

const keyOf = (text) => wordsOf(text).map((w) => w.a).join(' ');
const unique = (list) => { const had = new Set(); return list.filter((text) => { const key = keyOf(text); if (!key || had.has(key)) return false; had.add(key); return true; }); };
const seen = new Map();
/**
 * Đọc ô từ khoá.
 *   any    các cụm nối nhau bằng "hoặc" (một phần tử khi người dùng chỉ gõ một điều)
 *   all    chữ chung phải kèm theo mọi cụm;  places: nơi chốn, cũng phải kèm
 *   list   câu hoàn chỉnh cho từng lượt hỏi e-GP, cũng là các vế để so tại máy
 */
export function readKeyword(query) {
  const key = String(query ?? ''); let hit = seen.get(key);
  if (!hit) { hit = Object.freeze(read(key)); if (seen.size >= 500) seen.clear(); seen.set(key, hit); }
  return hit;
}
function read(raw) {
  let text = raw.normalize('NFC').replace(/[“”„‟«»″]/g, '"').replace(/[^\S\n\r]+/g, ' ').trim();
  if ((text.match(/"/g) || []).length % 2) text = text.replace(/"/g, ' ').trim();
  const single = (words) => ({ any: words ? [words] : [], all: [], places: [], list: words ? [words] : [], split: false }), whole = text.replace(/\s+/g, ' '), pieces = cut(text);
  // Mẩu có dấu trừ đứng ở cụm nào cũng là loại khỏi cả lượt.
  const minus = [], parts = unique(pieces.map((part) => part.replace(/(^|\s)-("[^"]+"|[^\s"]+)/g, (_, gap, word) => { minus.push(`-${word}`); return gap; }).replace(/\s+/g, ' ').trim())
    .filter((part) => wordsOf(part).some((w) => w.p.length > 1 || digit(w.p[0]))));
  if (!wordsOf(whole).length) return single('');                             // chỉ có dấu câu: coi như ô trống
  if (pieces.length < 2 || !parts.length || parts.some((part) => !part.includes('"') && wordsOf(part).length >= PASTED)) return single(whole);
  if (parts.length < 2) return single([parts[0], ...minus].join(' '));      // "kè, " hay "kè, k": đang gõ dở cụm sau
  const any = [], all = [], places = [];
  for (const part of parts) {
    const place = part.includes('"') ? '' : placeOf(part);
    if (place) places.push(place); else if (!part.includes('"') && !isRecordCode(part) && isVagueTitle(intended(part))) all.push(part); else any.push(intended(part));
  }
  // Chỉ gồm chữ chung ("sửa chữa, nâng cấp") hoặc chỉ gồm nơi chốn: khi đó chính chúng là các lựa chọn.
  if (!any.length) any.push(...(all.length ? all : places).splice(0));
  const list = any.flatMap((word) => (places.length ? places : ['']).map((place) => (isRecordCode(word) ? word : [word, place, ...all, ...minus].filter(Boolean).join(' '))));
  return { any, all, places, list: unique(list), split: any.length * Math.max(1, places.length) > 1 };
}
/** Các lượt hỏi e-GP cho một ô từ khoá; ô trống thì một lượt không từ khoá. */
export const keywordScopes = (query) => (readKeyword(query).list.length ? readKeyword(query).list : ['']);
/** Câu báo khi quá nhiều cụm; rỗng là được. */
export function keywordLimit(query) {
  const n = readKeyword(query).list.length;
  return n > MAX_KEYWORDS ? `Ô từ khoá đang có ${n} cụm, mỗi lượt nhận nhiều nhất ${MAX_KEYWORDS}. Bớt lại, hoặc chia làm hai lượt.` : '';
}
/** Chữ gửi cho e-GP: bỏ ngoặc kép và các mẩu "-loại" (e-GP sẽ đòi tên phải CÓ các chữ đó); việc loại làm ở bộ lọc tại máy. */
export function serverKeyword(text) {
  return (String(text ?? '').replace(/[“”„‟«»″]/g, '"').match(/-?"[^"]+"|[^\s"]+/g) || []).filter((raw) => !(raw.startsWith('-') && raw.length > 1 && raw[1] !== '-')).join(' ').replace(/"/g, ' ').replace(/\s+/g, ' ').trim();
}

const compiled = new Map();
/** Hàm so ô từ khoá với một chuỗi hoặc một mảng chuỗi. `live`: ô lọc nhanh, chữ đang gõ dở vẫn nhận. */
export function compileKeyword(query, { live = false } = {}) {
  const key = `${live ? 1 : 0}${query ?? ''}`; let test = compiled.get(key);
  if (!test) {
    const { list } = readKeyword(query), tests = list.map((phrase) => compileQuery(phrase, { live }));
    test = tests.length < 2 ? tests[0] || (() => true) : (text) => tests.some((one) => one(text));
    if (compiled.size >= 200) compiled.clear(); compiled.set(key, test);
  }
  return test;
}
export const matchesKeyword = (text, query) => compileKeyword(query)(text);
/** Điều còn thiếu, để ghi vào câu “Tên gói và tên dự án không có “…””. */
export function missingKeyword(text, query) {
  const { list } = readKeyword(query);
  return list.length < 2 ? missingWords(text, list[0] || '').join(' ') : `${list.slice(0, 4).join('” hoặc “')}${list.length > 4 ? '”, “…' : ''}`;
}
/** Các cụm để tô đậm trong tên. */
export const keywordMarks = (query) => { const { any, places } = readKeyword(query); return [...any, ...places].filter((word) => !isRecordCode(word)).map(intended); };
