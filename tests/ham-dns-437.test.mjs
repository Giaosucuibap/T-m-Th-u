/* ============================================================================
 *  CÔNG CỤ THỬ — chờ tên miền của đường hầm có trên DNS rồi mới gọi (tools/test/tunnel-dns.mjs)
 *
 *  Bài thử đường hầm Cloudflare thật chỉ chạy trên máy Windows của CI. Phần chờ DNS được tách riêng để kiểm ở đây, với
 *  bộ phân giải giả: không bài nào gọi mạng.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { waitForName, fetchWhy } from '../tools/test/tunnel-dns.mjs';

const HOST = 'ten-bat-ky-de-thu.trycloudflare.com';
const fail = (code) => Object.assign(new Error(`query ${code}`), { code });

/** Phòng thử: đồng hồ giả, bộ phân giải của máy và máy chủ gốc giả. `appears` = số lần hỏi máy chủ gốc trước khi tên có. */
function lab({ appears = 0, ns = ['a.ns.vi-du.example', 'b.ns.vi-du.example'], nsIps = { 'a.ns.vi-du.example': ['192.0.2.1'], 'b.ns.vi-du.example': ['192.0.2.2'] }, nsFails = '' } = {}) {
  const seen = { system: [], servers: null, direct: [], slept: [] };
  let clock = 1000, asked = 0;
  return {
    seen,
    options: {
      now: () => clock,
      sleep: async (ms) => { seen.slept.push(ms); clock += ms; },
      system: {
        resolveNs: async (name) => { seen.system.push(`NS ${name}`); if (nsFails) throw fail(nsFails); return ns; },
        resolve4: async (name) => { seen.system.push(`A ${name}`); if (!nsIps[name]) throw fail('ENOTFOUND'); return nsIps[name]; }
      },
      direct: (servers) => { seen.servers = servers; return { resolve4: async (name) => { seen.direct.push(name); clock += 40; if (asked++ < appears) throw fail('ENOTFOUND'); return ['198.51.100.7', '198.51.100.8']; } }; }
    }
  };
}

test('tên chưa có ở hai lần hỏi đầu: chờ rồi hỏi lại máy chủ gốc, có thì trả địa chỉ; bộ phân giải của máy không bị hỏi về tên đường hầm', async () => {
  const room = lab({ appears: 2 });
  const got = await waitForName(HOST, { ...room.options, every: 1500, ms: 60000 });
  assert.deepEqual([got.ok, got.ips, got.why, got.via], [true, ['198.51.100.7', '198.51.100.8'], '', 'a.ns.vi-du.example, b.ns.vi-du.example']);
  assert.equal(got.seconds, 3.1);                                   // hai lần chờ 1,5 giây + ba lần hỏi 40 ms
  assert.deepEqual(room.seen.direct, [HOST, HOST, HOST]); assert.deepEqual(room.seen.slept, [1500, 1500]);
  assert.deepEqual(room.seen.servers, ['192.0.2.1', '192.0.2.2']);
  assert.deepEqual(room.seen.system, ['NS trycloudflare.com', 'A a.ns.vi-du.example', 'A b.ns.vi-du.example']);
  assert.ok(!room.seen.system.some((line) => line.includes(HOST)), 'hỏi bộ phân giải của máy về tên đường hầm là tự làm hỏng lần gọi sau');
});

test('tên có ngay: không chờ lần nào', async () => {
  const room = lab();
  const got = await waitForName(HOST, room.options);
  assert.equal(got.ok, true); assert.deepEqual(room.seen.slept, []); assert.equal(room.seen.direct.length, 1);
});

test('quá hạn mà tên vẫn chưa có: báo chưa có kèm mã lỗi và số giây đã chờ, không chờ mãi', async () => {
  const room = lab({ appears: Infinity });
  const got = await waitForName(HOST, { ...room.options, every: 2000, ms: 9000 });
  assert.deepEqual([got.ok, got.ips, got.why], [false, [], 'ENOTFOUND']);
  assert.equal(got.seconds, 10.2);                                   // lần hỏi thứ năm xong ở 8,2 giây (chưa quá hạn 9 giây), chờ 2 giây, lần thứ sáu xong ở 10,2 giây thì thôi
  assert.equal(room.seen.direct.length, 6); assert.deepEqual(room.seen.slept, [2000, 2000, 2000, 2000, 2000]);
});

test('không hỏi được máy chủ gốc của vùng: trả lý do ngay, không hỏi gì thêm', async () => {
  const room = lab({ nsFails: 'ETIMEOUT' });
  const got = await waitForName(HOST, room.options);
  assert.deepEqual([got.ok, got.why], [false, 'không hỏi được máy chủ DNS gốc của trycloudflare.com: ETIMEOUT']);
  assert.equal(room.seen.servers, null); assert.deepEqual(room.seen.direct, []); assert.deepEqual(room.seen.slept, []);
});

test('máy chủ gốc không có địa chỉ nào: trả lý do; một máy chủ có địa chỉ là đủ', async () => {
  const none = lab({ nsIps: {} });
  assert.deepEqual([(await waitForName(HOST, none.options)).ok, (await waitForName(HOST, none.options)).why], [false, 'không lấy được địa chỉ máy chủ DNS gốc của trycloudflare.com']);
  const one = lab({ nsIps: { 'b.ns.vi-du.example': ['192.0.2.2'] } });
  assert.equal((await waitForName(HOST, one.options)).ok, true); assert.deepEqual(one.seen.servers, ['192.0.2.2']);
});

test('tên miền không đủ ba khúc: không hỏi ai', async () => {
  const room = lab();
  for (const odd of ['', 'trycloudflare.com', 'localhost']) assert.equal((await waitForName(odd, room.options)).ok, false, odd);
  assert.deepEqual(room.seen.system, []);
});

test('lý do của một lần fetch hỏng: lấy mã lỗi nằm trong cause, kể cả khi Node gộp nhiều lỗi nối', () => {
  assert.equal(fetchWhy(new TypeError('fetch failed', { cause: Object.assign(new Error('getaddrinfo ENOTFOUND x'), { code: 'ENOTFOUND' }) })), 'fetch failed · ENOTFOUND');
  assert.equal(fetchWhy(new TypeError('fetch failed', { cause: Object.assign(new AggregateError([Object.assign(new Error('connect'), { code: 'ECONNREFUSED' })], ''), {}) })), 'fetch failed · ECONNREFUSED');
  assert.equal(fetchWhy(new TypeError('fetch failed', { cause: new Error('other side closed') })), 'fetch failed · other side closed');
  assert.equal(fetchWhy(Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' })), 'TimeoutError · The operation was aborted due to timeout');
  assert.equal(fetchWhy(new Error('HTTP 502')), 'HTTP 502'); assert.equal(fetchWhy(null), 'lỗi không rõ');
});
