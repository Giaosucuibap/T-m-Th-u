/* LỜI NHẮC DƯỚI Ô TỪ KHOÁ (4.26.0): chỉ hiện khi chữ đang gõ sẽ không cho ra điều người gõ nghĩ.
 *
 * Ô "KHÔNG CHỨA TỪ": mỗi cụm cách nhau bằng dấu phẩy, viết liền là MỘT cụm. Trước 4.26.0 mỗi chữ rời là một điều kiện loại: "nội thất phần mềm" loại
 * luôn mọi gói có chữ "phần". Nay loại đúng cụm, nên tiêu chí và bộ săn cũ viết liền nhiều cụm sẽ không loại gì cho tới khi thêm dấu phẩy.
 *
 * Ô "TỪ KHOÁ" ở trang Tìm gói, Kế hoạch, Bộ săn: tên phải có ĐỦ mọi chữ đã gõ. "hồ chứa, kênh mương" vì vậy gần như không ra gì, và "kênh mương" thì bỏ qua mọi
 * dự án chỉ ghi "kênh N2" (đo trên tên dự án thật: 8 tên có đủ cụm trong 117 tên có kênh hoặc mương). Trang "Tìm theo từ gợi ý" lo được cả hai việc đó. */
import { splitPhrases, wordsOf } from './text-match.js';
import { widerPhrases } from './trade-words.js';

export function excludeNote(value) {
  const list = splitPhrases(value);
  return list.length === 1 && wordsOf(list[0]).length > 3 ? `Đang loại nguyên cụm “${list[0]}”. Muốn loại riêng từng cụm thì thêm dấu phẩy ở giữa.` : '';
}
/** `hunt`: ở Bộ săn thì chỉ cách lập bộ săn, không dẫn sang trang khác. Trả { text, words }: `words` có thì kèm đường sang trang Tìm theo từ gợi ý. */
export function keywordNote(value, { hunt = false } = {}) {
  const list = splitPhrases(String(value ?? '').replace(/(^|\s)(?:hoặc|hoac)(?=\s)/giu, '$1, ')), quoted = (words, by) => words.map((word) => `“${word}”`).join(by);
  if (list.length > 1) return { text: `Ô này đòi tên có đủ mọi chữ đã gõ, dấu phẩy không có nghĩa là “hoặc”. Muốn ${quoted(list.slice(0, 4), ' hoặc ')} thì ${hunt ? 'lập mỗi cụm một bộ săn.' : 'dùng trang'}`, words: hunt ? '' : list.join(', ') };
  const wide = list.length ? widerPhrases(list[0]) : [];
  if (!wide.length) return { text: '', words: '' };
  return { text: `Chỉ ra tên có đủ các chữ “${list[0]}”. Muốn cả tên chỉ ghi ${quoted(wide, ', ')} thì ${hunt ? (wide.length > 1 ? 'lập mỗi từ một bộ săn.' : `gõ ${quoted(wide, '')}.`) : `${wide.length > 1 ? '' : `gõ ${quoted(wide, '')}, hoặc `}dùng trang`}`, words: hunt ? '' : list[0] };
}

/** Gắn dòng nhắc sau phần tử `after`. Trả về hàm vẽ lại, gọi sau khi trang tự điền giá trị (tiêu chí đã lưu, bộ săn). */
function attach(input, after, read) {
  if (!input?.after || !after?.after) return () => {};
  const note = document.createElement('small');
  note.className = 'muted field-note'; note.setAttribute('role', 'status');
  after.after(note);
  const paint = () => {
    const { text, words } = read(input.value); note.textContent = text; note.hidden = !text;
    if (!text || !words) return;
    const link = document.createElement('a'); link.href = `discover.html?q=${encodeURIComponent(words)}`; link.textContent = 'Tìm theo từ gợi ý';
    note.append(' ', link, '.');
  };
  for (const type of ['input', 'change']) input.addEventListener(type, paint);
  paint();
  return paint;
}
export const attachExcludeNote = (input) => attach(input, input, (value) => ({ text: excludeNote(value), words: '' }));
export const attachKeywordNote = (input, { after = input, hunt = false } = {}) => attach(input, after, (value) => keywordNote(value, { hunt }));
