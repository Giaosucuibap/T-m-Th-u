/* ============================================================================
 *  CẦU MẠNG CỦA PHÒNG THỬ (tools/test/map-proxy.mjs) — trình duyệt đóng ngang thì bài thử không được sập
 *
 *  25/12/2026, CI: kịch bản 38 của safari-app.mjs đạt hết rồi cả tiến trình dừng với "read ECONNRESET". Tên miền bị từ chối
 *  được trả 502 trên một kết nối không ai bắt lỗi; trình duyệt cắt ngang kết nối ấy là Node dừng vì lỗi không ai nhận.
 *  Cùng ngày: bài máy mô phỏng iPad đạt đủ năm bước rồi thoát mã 13, vì close() chờ mãi một kết nối bị từ chối không ai đóng.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { startMapProxy } from '../tools/test/map-proxy.mjs';

const dial = (port, host) => new Promise((resolve, reject) => {
  const s = net.connect(port, '127.0.0.1', () => { s.write(`CONNECT ${host}:443 HTTP/1.1\r\nHost: ${host}\r\n\r\n`); resolve(s); });
  s.on('error', () => {}); setTimeout(reject, 3000, new Error('không nối được cầu mạng')).unref();
});
const settle = (ms) => new Promise((r) => setTimeout(r, ms));

test('tên miền bị từ chối, trình duyệt cắt ngang: cầu mạng vẫn sống và vẫn ghi lại tên miền', async () => {
  const upstream = net.createServer((s) => { s.on('error', () => {}); s.pipe(s); });
  await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
  const proxy = await startMapProxy({ 'muasamcong.mof.gov.vn': upstream.address().port });
  try {
    for (let i = 0; i < 12; i++) {                       // cắt ở nhiều thời điểm: ngay sau khi gửi, và khi câu trả lời 502 đang về
      const s = await dial(proxy.port, 'khong-cho-phep.example');
      if (i % 3) await settle(i % 3);
      s.resetAndDestroy();
    }
    for (let i = 0; i < 6; i++) { const s = await dial(proxy.port, 'muasamcong.mof.gov.vn'); await settle(i % 3); s.resetAndDestroy(); }
    await settle(120);   // lỗi không ai nhận trong quãng này thì node:test đánh hỏng bài
    assert.ok(proxy.refused.has('khong-cho-phep.example'));
    const ok = await dial(proxy.port, 'muasamcong.mof.gov.vn');
    const answer = await new Promise((r) => ok.once('data', (d) => r(String(d))));
    assert.match(answer, /^HTTP\/1\.1 200/, 'cầu mạng phải còn phục vụ được');
    ok.destroy();
  } finally { await proxy.close(); upstream.close(); }
});

test('đóng cầu mạng: không chờ trình duyệt, dù còn kết nối bị từ chối, kết nối đang mở hay kết nối chưa gửi gì', async () => {
  const upstream = net.createServer((s) => { s.on('error', () => {}); s.pipe(s); });
  await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
  const proxy = await startMapProxy({ 'muasamcong.mof.gov.vn': upstream.address().port });
  const kept = [];
  for (const host of ['khong-cho-phep.example', 'muasamcong.mof.gov.vn']) {
    const quiet = await dial(proxy.port, host), noisy = await dial(proxy.port, host);
    noisy.write('x'.repeat(200000));                    // gửi tiếp sau câu trả lời, không đọc, không đóng
    kept.push(quiet, noisy);
  }
  kept.push(await new Promise((r) => { const s = net.connect(proxy.port, '127.0.0.1', () => r(s)); s.on('error', () => {}); }));
  await settle(80);
  const t = Date.now(), done = await Promise.race([proxy.close().then(() => true), settle(3000).then(() => false)]);
  assert.equal(done, true, 'close() phải tự xong, không chờ phía trình duyệt đóng');
  assert.ok(Date.now() - t < 1000, `đóng mất ${Date.now() - t} ms`);
  for (const s of kept) s.destroy(); upstream.close();
});
