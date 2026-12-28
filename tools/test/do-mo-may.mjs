/* ============================================================================
 *  ĐO THỜI GIAN MỞ CÙI BẮP TRÊN SAFARI — từ lúc chạm tới lúc dùng được
 *
 *  xvfb-run -a node tools/test/do-mo-may.mjs [--goi <cuibap.js>] [--dau-trang <tệp mã dấu trang>]
 *                                            [--lap 3] [--ho-so nhanh,wifi,4g,nghen,nghen-dau] [--json <tệp>]
 *
 *  Chạy ĐÚNG MÃ DẤU TRANG trong WebKit (nhân của Safari) cỡ iPad, e-GP và GitHub đều là máy chủ
 *  giả lập qua proxy ánh xạ tên miền — không yêu cầu nào ra Internet. Mỗi "hồ sơ mạng" làm chậm
 *  RIÊNG đường tới GitHub (nơi dấu trang tải tệp cuibap.js), vì đó là thứ khác nhau giữa các
 *  cách mở; trang muasamcong giả lập thì luôn nhanh.
 *
 *  Với mỗi hồ sơ đo hai lần chạm:
 *    - lần đầu  : máy chưa có gì (kho trống, bộ đệm trống);
 *    - lần sau  : tải lại trang muasamcong rồi chạm lại (máy đã có bản lưu sẵn).
 *  Ba mốc thời gian, tính từ lúc chạm:
 *    - khung    : khung phần mềm (hoặc hộp hỏi chọn bản) hiện ra — người dùng thấy "đã chạy";
 *    - giao diện: trang đầu của phần mềm bắt đầu dựng;
 *    - trang    : trang đầu hiện đủ chữ — dùng được.
 *
 *  ĐÂY LÀ SỐ ĐO TRONG PHÒNG THỬ. Độ trễ của từng hồ sơ là giả định, không phải số đo trên
 *  mạng thật của người dùng.
 * ========================================================================== */
import { spawn } from 'node:child_process';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openWebKit, webkitAvailable } from './webkit-driver.mjs';
import { startMapProxy } from './map-proxy.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'test-results', 'do-mo-may');
fs.mkdirSync(OUT, { recursive: true });
const arg = (name, def = '') => { const i = process.argv.indexOf(name); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def; };
const BUNDLE = path.resolve(arg('--goi', path.join(ROOT, 'safari/dist/cuibap.js')));
const MARK_FILE = path.resolve(arg('--dau-trang', path.join(ROOT, 'safari/dist/dau-trang.txt')));
const MARK = fs.readFileSync(MARK_FILE, 'utf8').trim().replace(/^javascript:/, '');
const REPEAT = Math.max(1, Number(arg('--lap', '3')) || 3);
const START_URL = 'https://muasamcong.mof.gov.vn/vi/web/guest/contractor-selection?render=search';
const HOSTS = ['muasamcong.mof.gov.vn', 'muasamcong.mpi.gov.vn', 'raw.githubusercontent.com', 'api.telegram.org'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/* Hồ sơ mạng tới GitHub. Số giả định: bắt tay TLS + một lượt hỏi đáp tới máy chủ ở nước ngoài. */
const PROFILES = {
  nhanh: { title: 'Mạng trong phòng thử (không trễ)', chaos: '' },
  wifi: { title: 'Wi-Fi văn phòng: GitHub trả lời sau 0,35 s', chaos: 'rawms=350' },
  '4g': { title: '4G yếu ở công trường: trả lời sau 0,8 s, tải 1,5 Mbit/s', chaos: 'rawms=800,rawkbps=1500' },
  nghen: { title: 'Máy đã có bản lưu sẵn, rồi đường tới GitHub nghẽn hẳn (không trả lời)', chaos: '', later: 'rawhang=1' },
  'nghen-dau': { title: 'Máy CHƯA có gì, đường tới GitHub nghẽn hẳn', chaos: 'rawhang' }
};
const WANT = arg('--ho-so', 'nhanh,wifi,4g,nghen,nghen-dau').split(',').map((s) => s.trim()).filter((s) => PROFILES[s]);
const LIMIT_MS = 75_000;

if (!webkitAvailable()) { console.error('Thiếu WebKit (apt-get install webkit2gtk-driver matchbox-window-manager).'); process.exit(1); }

/* Chạy trong trang: ghi mốc rồi chạm dấu trang ngay trong cùng một lệnh. */
const TAP = `
  const m = window.__m = { t0: performance.now() };
  const since = () => Math.round(performance.now() - m.t0);
  const tick = () => {
    const g = window.__GSCB_SAFARI__, h = g && g._hub;
    if (m.khung === undefined && (document.getElementById('gscb-safari') || document.getElementById('gscb-chon-ban'))) m.khung = since();
    if (m.hoi === undefined && document.getElementById('gscb-chon-ban')) m.hoi = since();
    try { if (m.giaoDien === undefined && h && h.ui && h.ui.hasPage()) m.giaoDien = since(); } catch (e) {}
    try {
      const f = h && h.ui && h.ui.currentFrame();
      if (m.trang === undefined && f && f.contentDocument.readyState === 'complete' && (f.contentDocument.body.innerText || '').trim().length > 200) m.trang = since();
    } catch (e) {}
    if (m.loi === undefined && /Kh\\u00f4ng n\\u1ea1p \\u0111\\u01b0\\u1ee3c/.test(document.documentElement.innerText || '')) m.loi = since();
    if (m.trang === undefined && m.loi === undefined && since() < ${LIMIT_MS}) setTimeout(tick, 10);
  };
  tick();
  ${MARK};
  return true;`;

async function measure(profile, round) {
  const port = 9900 + Math.floor(Math.random() * 400);
  const logFile = path.join(OUT, `mock-${profile}-${round}.log`);
  const logFd = fs.openSync(logFile, 'w');
  const mock = spawn('node', [path.join(ROOT, 'tools/test/mock-egp.mjs')], { env: { ...process.env, MOCK_PORT: String(port), MOCK_CHAOS: ['autoload', PROFILES[profile].chaos].filter(Boolean).join(','), MOCK_BUNDLE: BUNDLE, MOCK_DIST: path.dirname(BUNDLE) }, stdio: ['ignore', logFd, logFd] });
  for (let i = 0; i < 60 && !/giả lập chạy/.test(fs.readFileSync(logFile, 'utf8')); i++) await sleep(100);
  const proxy = await startMapProxy(Object.fromEntries(HOSTS.map((host) => [host, port])));
  const wk = await openWebKit('ipad', { args: [`--proxy=${proxy.url}`, '--ignore-tls-errors'] });
  const read = async () => {
    const end = Date.now() + LIMIT_MS + 5000;
    for (;;) {
      const m = await wk.exec('return window.__m || null').catch(() => null);
      if (m && (m.trang !== undefined || m.loi !== undefined)) return m;
      if (Date.now() > end) return m || {};
      await sleep(200);
    }
  };
  const rawLines = () => (fs.readFileSync(logFile, 'utf8').match(/\[mock\] RAW [^\n]*/g) || []).map((line) => line.replace(/^\[mock\] RAW \/Giaosucuibap\/T-m-Th-u\/[^ ]*\/safari\/dist\//, ''));
  const out = {};
  try {
    await wk.goto(START_URL);
    await wk.exec(`window.__GSCB_OPTS__ = { release: { update: 'update' } }; ${TAP}`);
    out.dau = await read();
    const seen = rawLines().length;
    out.dau.github = rawLines();
    if (out.dau.trang !== undefined) {
      await sleep(2500);                       // cho bản vừa tải kịp cất vào kho của trang
      // Hồ sơ có `later`: sau lần đầu mới đổi "thời tiết" của GitHub giả (máy đã có bản lưu sẵn rồi mạng mới xấu đi).
      if (PROFILES[profile].later) await new Promise((resolve, reject) => { const req = https.request({ host: '127.0.0.1', port, path: `/__mock/github?${PROFILES[profile].later}`, rejectUnauthorized: false, headers: { host: 'muasamcong.mof.gov.vn' } }, (res) => { res.resume(); res.on('end', resolve); }); req.on('error', reject); req.end(); });
      await wk.goto(START_URL);
      await wk.exec(`window.__GSCB_OPTS__ = { release: { update: 'update' } }; ${TAP}`);
      out.sau = await read();
      await sleep(300);
      out.sau.github = rawLines().slice(seen);
      out.sau.src = await wk.exec('const s = window.__GSCB_SRC__ || {}; return { ref: s.ref, cached: !!s.cached, nap: s.nap || 1 };').catch(() => null);
    }
  } finally {
    await wk.close(); await proxy.close(); mock.kill();
  }
  return out;
}

const median = (list) => { const a = list.filter((v) => typeof v === 'number').sort((x, y) => x - y); return a.length ? a[Math.floor((a.length - 1) / 2)] : null; };
const sec = (ms) => (ms === null || ms === undefined ? '—' : `${(ms / 1000).toFixed(2)} s`);
const report = { goi: path.relative(ROOT, BUNDLE), dauTrang: path.relative(ROOT, MARK_FILE), lap: REPEAT, hoSo: {} };
console.log(`Gói: ${report.goi} · mã dấu trang: ${report.dauTrang} · mỗi hồ sơ ${REPEAT} lượt (lấy trung vị)\n`);
for (const profile of WANT) {
  const runs = [];
  for (let i = 1; i <= (/^nghen/.test(profile) ? 1 : REPEAT); i++) runs.push(await measure(profile, i));
  const pick = (which, key) => median(runs.map((r) => r[which] && r[which][key]));
  const row = { title: PROFILES[profile].title };
  for (const which of ['dau', 'sau']) {
    row[which] = { khung: pick(which, 'khung'), giaoDien: pick(which, 'giaoDien'), trang: pick(which, 'trang'), loi: pick(which, 'loi'), github: runs[0][which] ? runs[0][which].github : [], src: runs[0][which] ? runs[0][which].src : undefined };
  }
  report.hoSo[profile] = row;
  console.log(`■ ${row.title}`);
  for (const [which, label] of [['dau', 'lần đầu '], ['sau', 'lần sau ']]) {
    const r = row[which];
    // Lần đầu không mở được thì KHÔNG có lượt đo "lần sau" (máy vẫn trống) — nói rõ, đừng in như một lượt đo hỏng.
    if (!runs.some((run) => run[which])) { console.log(`  ${label}: không đo — lần đầu chưa mở được nên máy vẫn chưa có bản lưu sẵn`); row[which] = null; continue; }
    const note = r.loi !== null ? `BÁO LỖI sau ${sec(r.loi)}` : r.trang === null ? `CHƯA MỞ ĐƯỢC sau ${LIMIT_MS / 1000} s` : `khung ${sec(r.khung)} · giao diện ${sec(r.giaoDien)} · dùng được ${sec(r.trang)}`;
    console.log(`  ${label}: ${note}${r.github && r.github.length ? `   [GitHub: ${r.github.join(' | ')}]` : '   [không hỏi GitHub trước khi mở]'}`);
  }
}
if (arg('--json')) fs.writeFileSync(path.resolve(arg('--json')), `${JSON.stringify(report, null, 2)}\n`);
