/* ============================================================================
 *  CẦU MẠNG CỦA PHÒNG THỬ (tools/test/map-proxy.mjs) — trình duyệt đóng ngang thì bài thử không được sập
 *
 *  25/12/2026, CI: kịch bản 38 của safari-app.mjs đạt hết rồi cả tiến trình dừng với "read ECONNRESET". Tên miền bị từ chối
 *  được trả 502 trên một kết nối không ai bắt lỗi; trình duyệt cắt ngang kết nối ấy là Node dừng vì lỗi không ai nhận.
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
