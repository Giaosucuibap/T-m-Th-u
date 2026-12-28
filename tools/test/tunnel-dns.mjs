/* ============================================================================
 *  CHỜ TÊN MIỀN CỦA MỘT ĐƯỜNG HẦM CÓ TRÊN DNS — dùng trong phone-tunnel-live.mjs
 *
 *  cloudflared in link https://….trycloudflare.com ra trước khi bản ghi DNS của link đó kịp có. Hỏi tên ngay lúc ấy thì
 *  bộ phân giải của máy, và máy chủ DNS mà nó hỏi, được phép nhớ câu "không có tên này" một thời gian (RFC 2308), nên
 *  các lần gọi sau cũng hỏng theo dù đường hầm đã lên.
 *
 *  Vì sao có tệp này: ngày 28/12/2026, trong 11 lượt CI gần nhất, bốn lượt gọi link mới suốt 90 giây đều báo
 *  "fetch failed"; bảy lượt đạt thì bước đó mất từ 7 tới 85 giây. Thông báo lúc đó không ghi mã lỗi, nên nguyên nhân nêu
 *  ở trên MỚI LÀ GIẢ THUYẾT; cũng có thể chính Cloudflare đưa bản ghi lên chậm. Tệp này làm hai việc: chờ tới khi máy chủ
 *  DNS gốc của vùng (máy không nhớ câu "không có") trả lời là tên đã có, rồi mới để bài thử gọi link qua bộ phân giải của
 *  máy; và ghi đủ mã lỗi cùng số giây đã chờ, để lần hỏng sau biết chậm ở đâu.
 * ========================================================================== */
import { Resolver } from 'node:dns/promises';

const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const reason = (error) => String(error?.code || error?.message || error || 'lỗi không rõ');

/**
 * Chờ `host` có bản ghi A trên máy chủ DNS gốc của vùng. Bộ phân giải của máy chỉ được hỏi về vùng và về các máy chủ
 * gốc, KHÔNG được hỏi về `host`.
 *
 * @param {string} host tên miền của đường hầm, ví dụ ten-bat-ky.trycloudflare.com
 * @param {{ ms?: number, every?: number, now?: () => number, sleep?: (ms: number) => Promise<void>,
 *           system?: { resolveNs(name: string): Promise<string[]>, resolve4(name: string): Promise<string[]> },
 *           direct?: (servers: string[]) => { resolve4(name: string): Promise<string[]> } }} [options]
 * @returns {Promise<{ ok: boolean, ips: string[], seconds: number, via: string, why: string }>}
 *          ok=false thì `why` ghi lý do; người gọi tự quyết có gọi tiếp hay không.
 */
export async function waitForName(host, options = {}) {
  const { ms = 60000, every = 1500, now = Date.now, sleep = pause } = options;
  const system = options.system || new Resolver({ timeout: 4000, tries: 2 });
  const direct = options.direct || ((servers) => { const resolver = new Resolver({ timeout: 3000, tries: 1 }); resolver.setServers(servers); return resolver; });
  const labels = String(host || '').toLowerCase().split('.').filter(Boolean), start = now();
  const seconds = () => Math.round((now() - start) / 100) / 10;
  if (labels.length < 3) return { ok: false, ips: [], seconds: 0, via: '', why: `tên miền lạ: ${host}` };
  const zone = labels.slice(-2).join('.');
  let names = [];
  try { names = (await system.resolveNs(zone)).slice(0, 3); }
  catch (error) { return { ok: false, ips: [], seconds: seconds(), via: '', why: `không hỏi được máy chủ DNS gốc của ${zone}: ${reason(error)}` }; }
  const servers = [];
  for (const name of names) { try { servers.push(...await system.resolve4(name)); } catch { /* thử máy chủ kế tiếp */ } }
  if (!servers.length) return { ok: false, ips: [], seconds: seconds(), via: names.join(', '), why: `không lấy được địa chỉ máy chủ DNS gốc của ${zone}` };
  const asker = direct(servers.slice(0, 4)), via = names.join(', ');
  for (let why = '';;) {
    try { const ips = await asker.resolve4(labels.join('.')); if (ips.length) return { ok: true, ips, seconds: seconds(), via, why: '' }; why = 'chưa có bản ghi'; }
    catch (error) { why = reason(error); }
    if (now() - start >= ms) return { ok: false, ips: [], seconds: seconds(), via, why };
    await sleep(every);
  }
}

/** Lý do thật của một lần fetch hỏng. Node chỉ ghi "fetch failed"; mã lỗi (ENOTFOUND, ECONNRESET, hết giờ nối…) nằm trong `cause`. */
export function fetchWhy(error) {
  if (!error) return 'lỗi không rõ';
  const cause = error.cause, inner = cause?.errors?.[0];
  const detail = cause?.code || inner?.code || cause?.message || '';
  return [error.name && error.name !== 'Error' && error.name !== 'TypeError' ? error.name : '', error.message, detail].filter(Boolean).join(' · ');
}
