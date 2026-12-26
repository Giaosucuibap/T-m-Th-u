/* LỜI NHẮC DƯỚI Ô TỪ KHOÁ: nói ô đang được hiểu thế nào, kèm một nút sửa giúp khi chữ vừa gõ sẽ không cho ra điều người gõ nghĩ.
 *
 * Ô "TỪ KHOÁ" (4.27.0): dấu phẩy là "hoặc" (lib/keyword-any.js). Dòng nhắc ghi lại đúng các cụm sẽ tìm, vì "kè, xã Đạ Huoai" lại là "và".
 * Viết liền "hồ chứa kè", hoặc "kênh mương" (tên thật thường chỉ ghi "kênh N2": 8 tên có đủ cụm trong 117 tên có kênh hoặc mương) thì có nút đổi giúp.
 *
 * Ô "KHÔNG CHỨA TỪ" (4.26.0): mỗi cụm cách nhau bằng dấu phẩy, viết liền là MỘT cụm. Trước 4.26.0 mỗi chữ rời là một điều kiện loại: "nội thất phần
 * mềm" loại luôn mọi gói có chữ "phần". Tiêu chí và bộ săn cũ viết liền nhiều cụm vì vậy gần như không loại gói nào; nút "Tách thành" thêm dấu phẩy giúp. */
import { splitPhrases, wordsOf } from './text-match.js';
import { widerPhrases, splitWorks, splitRun } from './trade-words.js';
import { readKeyword, keywordLimit, isRecordCode } from './keyword-any.js';
import { isProvinceName } from './province-names.js';

const NONE = Object.freeze({ text: '' });
/** “kè”, “cống” hoặc “đập” */
const quoted = (words, last = ' hoặc ') => { const list = words.map((word) => `“${word}”`); return list.length > 1 ? `${list.slice(0, -1).join(', ')}${last}${list.at(-1)}` : list.join(''); };

/** Trả { text, fix? }: `fix` = { label, value } là nút đổi ô thành `value`. */
export function excludeNote(value) {
  const list = splitPhrases(value), parts = list.flatMap((part) => (wordsOf(part).length > 3 ? splitRun(part) : [part]));
  const fix = parts.length > list.length ? { label: `Tách thành: ${parts.join(', ')}`, value: parts.join(', ') } : null;
  if (list.length === 1 && wordsOf(list[0]).length > 3) return { text: `Đang loại nguyên cụm “${list[0]}”. Muốn loại riêng từng cụm thì thêm dấu phẩy ở giữa.`, ...(fix ? { fix } : {}) };
  return fix ? { text: `Cụm “${list.find((part) => splitRun(part).length > 1)}” đang viết liền nên chỉ loại tên có nguyên cụm đó.`, fix } : NONE;
}

export function keywordNote(value) {
  const tooMany = keywordLimit(value); if (tooMany) return { text: tooMany, bad: true };
  const { any, all, places, list } = readKeyword(value);
  if (!list.length) return NONE;
  if (any.length > 1 && any.every(isRecordCode)) return { text: `Tìm ${any.length} hồ sơ theo mã.` };
  // Tên dự án dán nguyên vào ("Sửa chữa, nâng cấp hồ…"): đòi đủ chữ như mọi khi, không cần nhắc.
  if (any.length === 1 && !places.length && all.length && wordsOf(any[0]).length > 3) return NONE;
  if (any.length > 1 || places.length || all.length) {
    const along = [places.length && quoted(places), all.length && quoted(all, ' và ')].filter(Boolean).join(' và ');
    const province = places.find(isProvinceName);
    return { text: `Tìm tên có ${quoted(any)}${along ? `, và phải có ${along}` : ''}.${province ? ` “${province}” là tên tỉnh: chọn ở ô Tỉnh thì đủ hơn, vì ít tên gói ghi tên tỉnh.` : any.length > 1 && !along ? ` Muốn tên có đủ cả ${any.length === 2 ? 'hai' : 'các cụm này'} thì bỏ dấu phẩy.` : ''}` };
  }
  const works = splitWorks(list[0]), wide = widerPhrases(list[0]);
  if (works.length > 1) return { text: `Đang đòi tên có đủ mọi chữ “${list[0]}”.`, fix: { label: `Tìm ${quoted(works)}`, value: works.join(', ') } };
  if (wide.length) return { text: `Chỉ ra tên có đủ các chữ “${list[0]}”.`, fix: { label: `Tìm ${wide.length > 1 ? 'cả' : 'mọi'} tên có ${quoted(wide)}`, value: wide.join(', ') } };
  return NONE;
}
/** Ô "Phải có từ": dấu phẩy là "và". */
export function mustNote(value) {
  const list = splitPhrases(value);
  return list.length > 1 ? { text: `Tên phải có đủ ${quoted(list, ' và ')}.` } : NONE;
}

/** Gắn dòng nhắc sau phần tử `after`. Trả về hàm vẽ lại, gọi sau khi trang tự điền giá trị (tiêu chí đã lưu, bộ săn). */
function attach(input, after, read) {
  if (!input?.after || !after?.after) return () => {};
  const note = document.createElement('small');
  note.className = 'muted field-note'; note.setAttribute('role', 'status');
  after.after(note);
  const paint = () => {
    const { text, fix, bad } = read(input.value); note.textContent = text; note.hidden = !text; note.className = `${bad ? 'bad' : 'muted'} field-note`;
    if (!text || !fix) return;
    const button = document.createElement('button'); button.type = 'button'; button.className = 'note-fix'; button.textContent = fix.label;
    button.addEventListener('click', () => { input.value = fix.value; for (const type of ['input', 'change']) input.dispatchEvent(new Event(type, { bubbles: true })); });
    note.append(' ', button);
  };
  for (const type of ['input', 'change']) input.addEventListener(type, paint);
  paint();
  return paint;
}
export const attachExcludeNote = (input) => attach(input, input, excludeNote);
export const attachKeywordNote = (input, { after = input } = {}) => attach(input, after, keywordNote);
export const attachMustNote = (input) => attach(input, input, mustNote);
