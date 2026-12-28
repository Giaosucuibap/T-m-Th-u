/* ============================================================================
 *  GHI CHÚ PHÁT HÀNH CỦA BẢN SAFARI KHÔNG BỊ CẮT CỤT (4.36.1)
 *
 *  Hộp "Có bản mới" trên iPad hiện tối đa 8 dòng, mỗi dòng tối đa 160 ký tự (safari/build.mjs, releaseNotes). Dòng dài hơn bị cắt giữa chữ mà không ai báo:
 *  bản 4.36.0 phát hành với một dòng 200 ký tự, người dùng đọc thấy "…không còn bị tính thành việc đã là". Bài này bắt chuyện đó trước khi phát hành.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { releaseNotes } from '../safari/build.mjs';

const lines = fs.readFileSync(new URL('../safari/ghi-chu-phat-hanh.txt', import.meta.url), 'utf8').replace(/\r\n/g, '\n').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));

test('ghi chú phát hành: không quá 8 dòng, không dòng nào quá 160 ký tự; bộ dựng giữ nguyên từng dòng, không cắt', () => {
  assert.ok(lines.length >= 1 && lines.length <= 8, `${lines.length} dòng: hộp "Có bản mới" chỉ hiện 8 dòng đầu`);
  for (const line of lines) assert.ok(line.length <= 160, `dòng ${line.length} ký tự sẽ bị cắt cụt ở ký tự 160: “${line.slice(0, 60)}…”`);
  assert.deepEqual(releaseNotes(), lines);
});

test('ghi chú phát hành: dòng nào cũng kết thúc tròn câu (dấu chấm), không dòng nào trùng nhau', () => {
  for (const line of lines) assert.match(line, /[.!?]$/u, `dòng không kết thúc bằng dấu câu: “${line.slice(-40)}”`);
  assert.equal(new Set(lines).size, lines.length);
});
