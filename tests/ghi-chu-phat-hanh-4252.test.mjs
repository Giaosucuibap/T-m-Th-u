/* 4.25.2 — Hộp "Có bản mới" của bản Safari cắt lời nhắn ở 400 ký tự. Lời nhắn = 3 ý đầu của ghi chú phát hành + câu
 * "Bản mới chỉ thay khi anh đồng ý.". Ghi chú dài thì câu đó bị cắt mất (bài đầu-cuối Safari bắt được ngày 19/12/2026).
 *  - Ghi chú phát hành phải đủ ngắn để CẢ BẢN CŨ đang cài (hiện theo cách cũ) cũng hiện đủ câu cuối.
 *  - Từ 4.25.2, cách hiện mới lấy trọn từng ý vừa khung và luôn giữ câu cuối. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { releaseNotes } from '../safari/build.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TAIL = 'Bản mới chỉ thay khi anh đồng ý.';

test('ghi chú phát hành: 3 ý đầu + câu cuối vừa hộp báo 400 ký tự (bản cũ hiện đủ)', () => {
  const notes = releaseNotes();
  assert.ok(notes.length >= 1 && notes.length <= 8);
  const oldStyle = `${notes.slice(0, 3).join(' ')} ${TAIL}`;
  assert.ok(oldStyle.length <= 400, `dài ${oldStyle.length} ký tự — rút ngắn 3 dòng đầu của safari/ghi-chu-phat-hanh.txt`);
});

const src = fs.readFileSync(path.join(ROOT, 'safari/src/80-phat-hanh.js'), 'utf8');
const start = src.indexOf('const UPDATE_TAIL');
const end = src.indexOf('\n/** Lời báo ở góc màn hình. */');
assert.ok(start > 0 && end > start, 'tìm thấy updateMessage trong 80-phat-hanh.js');
const updateMessage = new Function(`${src.slice(start, end)}; return updateMessage;`)();

test('updateMessage: ghi chú ngắn giữ nguyên 3 ý đầu, kết bằng câu cuối', () => {
  assert.equal(updateMessage(['Một.', 'Hai.', 'Ba.', 'Bốn.']), `Một. Hai. Ba. ${TAIL}`);
});

test('updateMessage: ghi chú dài — bỏ trọn ý không vừa, câu cuối vẫn còn và không quá 400 ký tự', () => {
  const long = 'x'.repeat(160);
  const msg = updateMessage([long, long, long]);
  assert.ok(msg.endsWith(TAIL));
  assert.ok(msg.length <= 400, String(msg.length));
  assert.equal(msg, `${long} ${long} ${TAIL}`);
});

test('updateMessage: một ý duy nhất dài quá khung thì cắt kèm dấu "…", câu cuối vẫn còn', () => {
  const msg = updateMessage(['y'.repeat(900)]);
  assert.ok(msg.endsWith(`… ${TAIL}`));
  assert.ok(msg.length <= 400, String(msg.length));
});

test('updateMessage: không có ghi chú', () => {
  assert.equal(updateMessage([]), `Bản mới đã tải về máy. ${TAIL}`);
  assert.equal(updateMessage(undefined), `Bản mới đã tải về máy. ${TAIL}`);
});

test('lời báo ở góc màn hình dùng updateMessage', () => {
  assert.match(src, /message: updateMessage\(next\.notes\)/);
});
