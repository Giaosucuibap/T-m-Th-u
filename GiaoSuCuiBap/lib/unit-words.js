/* ============================================================================
 *  lib/unit-words.js — CHỮ TRONG TÊN ĐƠN VỊ (4.37.0)
 *
 *  Hai việc nhỏ, dùng chung cho danh bạ đơn vị (lib/organization-directory.js), lượt tìm nhanh một đơn vị trên e-GP (lib/owner-scan.js)
 *  và ô Chủ đầu tư (investor-input.js). Tệp này không nhập gì ngoài lib/core.js để trang nào dùng ô Chủ đầu tư cũng nạp nhẹ.
 *
 *  1. CHỮ VIẾT TẮT. Người dùng gõ "cty", "ubnd", "ban qlda"; e-GP thì ghi khi đủ chữ, khi viết tắt ("Công ty TNHH MTV …",
 *     "CÔNG TY TNHH MỘT THÀNH VIÊN …"). Khi so gợi ý, cả chữ gõ lẫn tên đơn vị đều được đọc ra đủ chữ, nên gõ kiểu nào cũng gặp.
 *     Bảng chỉ có những chữ viết tắt một nghĩa trong tên cơ quan, doanh nghiệp. "ct" (công ty, công trình), "tt" (trung tâm, thị trấn),
 *     "kt" (kinh tế, kỹ thuật, khai thác) nhiều nghĩa nên không có.
 *
 *  2. CHỮ ĐEM HỎI e-GP. e-GP so từng chữ TRỌN VẸN, không phân biệt dấu, và đòi tên đơn vị có đủ mọi chữ đã hỏi. Vì vậy:
 *       · "cty" phải gửi thành "công ty": không tên nào trên e-GP ghi "cty";
 *       · chữ viết tắt mà e-GP ghi cả hai kiểu ("tnhh", "mtv", "ubnd"…) thì KHÔNG gửi: gửi kiểu nào cũng bỏ sót kiểu kia. Các chữ còn
 *         lại đủ để khoanh, và danh bạ trên máy so lại cả hai kiểu;
 *       · gõ toàn chữ viết tắt thì gửi dạng đủ chữ của chữ đầu tiên.
 * ========================================================================== */
import { cleanText, foldText } from './core.js';

export const SHORT_FORMS = Object.freeze({
  cty: 'cong ty', ctcp: 'cong ty co phan', tnhh: 'trach nhiem huu han', mtv: 'mot thanh vien', cp: 'co phan',
  ubnd: 'uy ban nhan dan', hdnd: 'hoi dong nhan dan', bql: 'ban quan ly', bqlda: 'ban quan ly du an', qlda: 'quan ly du an', dtxd: 'dau tu xay dung',
  ptqd: 'phat trien quy dat', ktcttl: 'khai thac cong trinh thuy loi', cttl: 'cong trinh thuy loi', ptnt: 'phat trien nong thon', gtvt: 'giao thong van tai',
  ttyt: 'trung tam y te', thcs: 'trung hoc co so', thpt: 'trung hoc pho thong', kcn: 'khu cong nghiep', kkt: 'khu kinh te', vqg: 'vuon quoc gia'
});
/** Các chữ (đã bỏ dấu, viết thường) của một tên hoặc một câu gõ: chữ viết tắt được thay bằng các chữ đủ. */
export const expandShortForms = (words) => (Array.isArray(words) ? words : []).flatMap((word) => (Object.hasOwn(SHORT_FORMS, word) ? SHORT_FORMS[word].split(' ') : [word]));
/** Tên này có chữ viết tắt nào trong bảng không. */
export const hasShortForm = (words) => (Array.isArray(words) ? words : []).some((word) => Object.hasOwn(SHORT_FORMS, word));

/** Chữ viết tắt phải gửi e-GP ở dạng đủ chữ: không hồ sơ nào ghi kiểu tắt này. */
const SENT_AS = Object.freeze({ cty: 'công ty', ctcp: 'công ty' });
export const FIND_MIN_LETTERS = 2, FIND_MAX_LENGTH = 80, FIND_MAX_WORDS = 12;
const key = (word) => foldText(word).replace(/[^a-z0-9]+/g, '');
/** Mã đơn vị trên e-GP: "vn" + mã số thuế, hoặc "vnz…". Cùng quy tắc với lib/organization-directory.js. */
const UNIT_CODE = /^vn(?:[a-z]\w{5,}|\d{8,}(?:-\d+)?)$/i;
/** Mã số thuế gõ trần (10 số, hoặc 10 số và 3 số chi nhánh): mã đơn vị trên e-GP là "vn" đứng trước mã số thuế. */
const TAX_CODE = /^\d{10}(?:-\d{3})?$/;

/** Chữ gõ ở ô Chủ đầu tư → chữ gửi e-GP để tìm đơn vị. Trả chuỗi rỗng khi không có gì đáng hỏi (trống, một chữ cái, toàn dấu câu).
 *  Gõ mã đơn vị thì hỏi đúng mã đó. */
export function findWords(typed) {
  // Dấu chấm phẩy và xuống dòng tách các mục trong ô Chủ đầu tư: mỗi lần chỉ hỏi một mục.
  if (/[;\r\n]/.test(String(typed ?? ''))) return '';
  const text = cleanText(typed);
  if (!text) return '';
  if (UNIT_CODE.test(text)) return text;
  if (TAX_CODE.test(text)) return `vn${text}`;
  const words = text.replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter(Boolean), kept = [], dropped = [];
  for (const word of words) {
    const short = key(word);
    if (Object.hasOwn(SENT_AS, short)) kept.push(SENT_AS[short]);
    else if (Object.hasOwn(SHORT_FORMS, short)) dropped.push(short);
    else kept.push(word);
  }
  const chosen = kept.length ? kept : dropped.length ? SHORT_FORMS[dropped[0]].split(' ') : [];
  let out = '';
  for (const word of chosen.join(' ').split(' ').slice(0, FIND_MAX_WORDS)) { const next = out ? `${out} ${word}` : word; if (next.length > FIND_MAX_LENGTH) break; out = next; }
  return key(out).length >= FIND_MIN_LETTERS ? out : '';
}
/** Chữ gửi e-GP có phải là một mã đơn vị không (khi đó chỉ cần một trang, không hỏi thêm). */
export const isUnitCode = (words) => UNIT_CODE.test(String(words || ''));
