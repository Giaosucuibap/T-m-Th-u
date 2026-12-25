/* Ô "KHÔNG CHỨA TỪ" (4.26.0): mỗi cụm cách nhau bằng dấu phẩy, viết liền là MỘT cụm.
 *
 * Trước 4.26.0 mỗi chữ rời là một điều kiện loại: "nội thất phần mềm" loại luôn mọi gói có chữ "phần". Nay loại đúng cụm, nên tiêu chí
 * và bộ săn cũ viết liền nhiều cụm sẽ không loại gì cho tới khi thêm dấu phẩy. Chỗ này nói ra điều đó ngay dưới ô nhập. */
import { splitPhrases, wordsOf } from './text-match.js';

export function excludeNote(value) {
  const list = splitPhrases(value);
  return list.length === 1 && wordsOf(list[0]).length > 3 ? `Đang loại nguyên cụm “${list[0]}”. Muốn loại riêng từng cụm thì thêm dấu phẩy ở giữa.` : '';
}
/** Gắn dòng nhắc dưới ô nhập. Trả về hàm vẽ lại, gọi sau khi trang tự điền giá trị (tiêu chí đã lưu, bộ săn). */
export function attachExcludeNote(input) {
  if (!input?.after) return () => {};
  const note = document.createElement('small');
  note.className = 'muted field-note'; note.setAttribute('role', 'status');
  input.after(note);
  const paint = () => { const text = excludeNote(input.value); note.textContent = text; note.hidden = !text; };
  for (const type of ['input', 'change']) input.addEventListener(type, paint);
  paint();
  return paint;
}
