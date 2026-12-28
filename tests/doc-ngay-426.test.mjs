/* 4.26.0 — hàm đọc ngày nhớ kết quả của chuỗi đã đọc. Nhớ thì nhanh, nhưng kết quả phải y như đọc lại từ đầu. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseDate } from '../GiaoSuCuiBap/lib/core.js';

const CASES = {
  '2026-12-31T09:00:00': '2026-12-31T02:00:00.000Z', '2026-12-31T02:00:00.000Z': '2026-12-31T02:00:00.000Z', '2026-12-31': '2026-12-30T17:00:00.000Z', '31/12/2026 09:00': '2026-12-31T02:00:00.000Z', '31-12-2026': '2026-12-30T17:00:00.000Z',
  '2026-12-31T09:00:00+07:00': '2026-12-31T02:00:00.000Z', '2026-02-29': null, '31/02/2026': null, '2026-13-01': null, '31/12/2026 25:00': null, 'chưa có': null, '   ': null
};

test('đọc lần đầu, lần sau và sau khi bộ nhớ đầy đều ra cùng một mốc', () => {
  const read = () => Object.keys(CASES).map((text) => parseDate(text));
  assert.deepEqual(read(), Object.values(CASES)); assert.deepEqual(read(), Object.values(CASES));
  for (let i = 0; i < 12_000; i++) parseDate(new Date(Date.UTC(2026, 0, 1) + i * 60_000).toISOString());   // vượt trần 5.000 mục hai lần
  assert.deepEqual(read(), Object.values(CASES));
});

test('giá trị không phải chuỗi, chuỗi dài bất thường: không nhớ, vẫn đọc như trước', () => {
  const at = new Date('2026-12-31T02:00:00Z');
  assert.equal(parseDate(at), '2026-12-31T02:00:00.000Z'); at.setUTCFullYear(2027); assert.equal(parseDate(at), '2027-12-31T02:00:00.000Z', 'đối tượng ngày sửa được nên không được nhớ');
  assert.equal(parseDate(at.getTime()), '2027-12-31T02:00:00.000Z'); assert.equal(parseDate(Math.trunc(at.getTime() / 1000)), '2027-12-31T02:00:00.000Z', 'mốc tính bằng giây');
  for (const nothing of [null, undefined, '', 0, NaN, {}, []]) assert.equal(parseDate(nothing), null);
  assert.equal(parseDate(`Hạn nộp hồ sơ dự thầu là 31/12/2026 09:00 theo giờ Việt Nam${' '.repeat(20)}`), '2026-12-31T02:00:00.000Z');
});
