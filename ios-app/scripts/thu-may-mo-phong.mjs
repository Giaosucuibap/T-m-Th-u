/* ============================================================================
 *  APP iOS — DỰNG VÀ CHẠY THỬ TRÊN MÁY MÔ PHỎNG (chỉ chạy được trên máy Mac có Xcode; CI: .github/workflows/app-ios.yml)
 *
 *  node ios-app/scripts/thu-may-mo-phong.mjs [--may "iPad Pro"] [--giu]
 *
 *  1. Chuẩn bị tệp web kèm theo app TỪ MÃ NGUỒN HIỆN TẠI + kịch bản thử; sinh dự án Xcode (xcodegen); dựng bản Debug
 *     cho máy mô phỏng.
 *  2. Bật máy chủ e-GP GIẢ LẬP và proxy ánh xạ tên miền (đúng hai thứ bộ thử WebKit trên Linux vẫn dùng). App được mở
 *     với tham số -GSCBTestProxy: mọi yêu cầu của WKWebView đi qua proxy đó; tên miền nào không ánh xạ thì bị từ chối
 *     và ghi lại. KHÔNG yêu cầu nào tới muasamcong thật hay GitHub thật.
 *  3. Lượt 1 — lần chạy đầu, GitHub KHÔNG vào được: Cùi Bắp phải tự mở bằng tệp kèm theo app, tìm "Lâm Đồng · Xây lắp"
 *     ra đúng 137 · khớp 115.
 *     Lượt 2 — tắt hẳn app rồi mở lại: Cùi Bắp phải mở từ bản lưu sẵn (dữ liệu còn qua lần mở), tìm lại vẫn đúng.
 *  4. Chụp màn hình máy mô phỏng sau mỗi lượt; in ảnh (JPEG thu nhỏ, base64) vào nhật ký để đọc được từ CI.
 *
 *  Đây là nhân WebKit THẬT của iOS (cùng nhân với Safari trên iPad) — khác bộ thử trên Linux dùng WebKitGTK. Vẫn là
 *  máy mô phỏng: không có tay người, không có mạng thật, không có e-GP thật.
 * ========================================================================== */
import { spawn, spawnSync } from 'node:child_process';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { startMapProxy } from '../../tools/test/map-proxy.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const APP_DIR = path.join(ROOT, 'ios-app');
const OUT = path.join(APP_DIR, 'ket-qua');
const BUNDLE_ID = 'vn.giaosucuibap.app';
const arg = (name, def = '') => { const i = process.argv.indexOf(name); return i >= 0 && process.argv[i + 1] ? process.argv[i + 1] : def; };
const WANT = arg('--may', process.env.GSCB_MAY || 'iPad Pro');
const KEEP = process.argv.includes('--giu');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const sh = (cmd, args, options = {}) => {
  const res = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, ...options });
  if (res.error) throw new Error(`${cmd}: ${res.error.message}`);
  return res;
};
const must = (cmd, args, options) => { const res = sh(cmd, args, options); if (res.status !== 0) throw new Error(`${cmd} ${args.join(' ')} → mã thoát ${res.status}\n${String(res.stderr || res.stdout || '').slice(-2000)}`); return String(res.stdout || ''); };
const stage = (title) => console.log(`\n■ ${title}`);

/* ------------------------------------------------------------------ 1. chuẩn bị + dựng */
stage('Chuẩn bị tệp kèm theo app (dựng từ mã nguồn hiện tại) và chứng chỉ cho máy chủ giả lập');
must(process.execPath, [path.join(HERE, 'chuan-bi.mjs'), '--tu-ma-nguon', '--thu'], { stdio: 'inherit' });
const seed = JSON.parse(fs.readFileSync(path.join(APP_DIR, 'CuiBap/Resources/Web/kem-theo.json'), 'utf8'));
/* Chứng chỉ cho máy chủ giả lập. Lượt chạy đầu trên CI (30/11/2026) dùng một chứng chỉ tự ký như các bài thử trên Linux
   và hỏng ngay ở bước bắt tay TLS (NSURLErrorDomain -1200), TRƯỚC khi app kịp nhận lời hỏi "có tin chứng chỉ này không".
   iOS đòi chứng chỉ máy chủ đúng chuẩn hơn các trình duyệt trên Linux, nên ở đây dựng một bộ đủ chuẩn: một gốc thử
   (CA) và một chứng chỉ máy chủ do gốc đó ký — không phải CA, có mục đích serverAuth, ghi đủ các tên miền được ánh xạ.
   Gốc thử được đưa vào kho tin cậy CỦA MÁY MÔ PHỎNG (không đụng tới máy thật nào) ở bước bật máy. */
const certs = path.join(ROOT, 'tools/test/certs');
fs.mkdirSync(certs, { recursive: true });
const pki = fs.mkdtempSync(path.join(os.tmpdir(), 'gscb-pki-'));
const HOSTS_ALL = ['muasamcong.mof.gov.vn', 'muasamcong.mpi.gov.vn', 'raw.githubusercontent.com', 'api.telegram.org'];
must('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-days', '3', '-keyout', path.join(pki, 'goc-key.pem'), '-out', path.join(pki, 'goc.pem'),
  '-subj', '/CN=Goc thu Giao Su Cui Bap (chi dung tren may mo phong)', '-addext', 'basicConstraints=critical,CA:TRUE', '-addext', 'keyUsage=critical,keyCertSign,cRLSign']);
must('openssl', ['req', '-newkey', 'rsa:2048', '-nodes', '-sha256', '-keyout', path.join(certs, 'key.pem'), '-out', path.join(pki, 'may-chu.csr'), '-subj', `/CN=${HOSTS_ALL[0]}`]);
fs.writeFileSync(path.join(pki, 'ext.cnf'), `basicConstraints=critical,CA:FALSE\nkeyUsage=critical,digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\nsubjectAltName=${HOSTS_ALL.map((host) => `DNS:${host}`).join(',')}\n`);
must('openssl', ['x509', '-req', '-in', path.join(pki, 'may-chu.csr'), '-CA', path.join(pki, 'goc.pem'), '-CAkey', path.join(pki, 'goc-key.pem'), '-CAcreateserial',
  '-days', '2', '-sha256', '-extfile', path.join(pki, 'ext.cnf'), '-out', path.join(pki, 'may-chu.pem')]);
fs.writeFileSync(path.join(certs, 'cert.pem'), fs.readFileSync(path.join(pki, 'may-chu.pem'), 'utf8') + fs.readFileSync(path.join(pki, 'goc.pem'), 'utf8'));
console.log(`Chứng chỉ thử: gốc + chứng chỉ máy chủ cho ${HOSTS_ALL.join(', ')} (${must('openssl', ['version']).trim()}).`);

stage('Sinh dự án Xcode (xcodegen) và chọn máy mô phỏng');
must('xcodegen', ['generate'], { cwd: APP_DIR, stdio: 'inherit' });
console.log(must('xcodebuild', ['-version']).trim().replace(/\n/g, ' · '));
const listed = JSON.parse(must('xcrun', ['simctl', 'list', 'devices', 'available', '-j'])).devices;
const candidates = [];
for (const [runtime, devices] of Object.entries(listed)) {
  const m = /iOS-(\d+)-(\d+)/.exec(runtime);
  if (!m) continue;
  for (const device of devices) candidates.push({ ...device, major: Number(m[1]), minor: Number(m[2]) });
}
const score = (d) => d.major * 1000 + d.minor + (/13-inch/.test(d.name) ? 0.5 : 0);
const pick = candidates.filter((d) => d.major >= 17 && d.name.includes(WANT)).sort((a, b) => score(b) - score(a))[0]
  || candidates.filter((d) => d.major >= 17 && /iPad/.test(d.name)).sort((a, b) => score(b) - score(a))[0];
if (!pick) throw new Error(`Không có máy mô phỏng iPad nào chạy iOS 17 trở lên. Có: ${[...new Set(candidates.map((d) => `${d.name} (${d.major}.${d.minor})`))].slice(0, 30).join(', ')}`);
const UDID = pick.udid;
console.log(`Máy mô phỏng: ${pick.name} · iOS ${pick.major}.${pick.minor} · ${UDID}`);

stage('Dựng app (Debug, máy mô phỏng)');
const buildLog = path.join(OUT, 'xcodebuild.log');
const derived = path.join(APP_DIR, 'build');
const built = sh('xcodebuild', ['-project', path.join(APP_DIR, 'CuiBap.xcodeproj'), '-scheme', 'CuiBap', '-configuration', 'Debug', '-sdk', 'iphonesimulator',
  '-destination', `platform=iOS Simulator,id=${UDID}`, '-derivedDataPath', derived, 'CODE_SIGNING_ALLOWED=NO', `MARKETING_VERSION=${seed.version}`, 'build']);
fs.writeFileSync(buildLog, `${built.stdout || ''}\n${built.stderr || ''}`);
if (built.status !== 0) {
  const lines = fs.readFileSync(buildLog, 'utf8').split('\n');
  console.log(lines.filter((line) => /error:|warning: unre|fatal/.test(line)).slice(0, 80).join('\n'));
  console.log('…\n' + lines.slice(-40).join('\n'));
  throw new Error(`xcodebuild hỏng (mã thoát ${built.status}) — nhật ký đầy đủ: ${path.relative(ROOT, buildLog)}`);
}
const warnings = fs.readFileSync(buildLog, 'utf8').split('\n').filter((line) => /\.swift:\d+:\d+: warning:/.test(line));
console.log(`Dựng xong${warnings.length ? ` · ${warnings.length} cảnh báo của Swift:` : ', không có cảnh báo của Swift.'}`);
for (const line of [...new Set(warnings)].slice(0, 20)) console.log(`  ${line.replace(`${ROOT}/`, '')}`);
const APP = path.join(derived, 'Build/Products/Debug-iphonesimulator/CuiBap.app');
assert.ok(fs.existsSync(path.join(APP, 'Info.plist')), `không thấy ${APP}`);
for (const name of ['cuibap.js', 'nap-app.js', 'thu-nghiem.js', 'Assets.car', 'PrivacyInfo.xcprivacy']) assert.ok(fs.existsSync(path.join(APP, name)), `gói app thiếu ${name}`);
console.log(`Gói app: ${(Number(must('du', ['-sk', APP]).split(/\s/)[0]) / 1024).toFixed(1)} MB, đủ tệp kèm theo.`);

stage('Bật máy mô phỏng và cài app');
sh('xcrun', ['simctl', 'boot', UDID]);
must('xcrun', ['simctl', 'bootstatus', UDID, '-b'], { stdio: 'inherit', timeout: 600_000 });
must('xcrun', ['simctl', 'keychain', UDID, 'add-root-cert', path.join(pki, 'goc.pem')]);
console.log('Đã đưa gốc thử vào kho tin cậy của máy mô phỏng.');
sh('xcrun', ['simctl', 'uninstall', UDID, BUNDLE_ID]);
must('xcrun', ['simctl', 'install', UDID, APP]);
const container = must('xcrun', ['simctl', 'get_app_container', UDID, BUNDLE_ID, 'data']).trim();
const docs = path.join(container, 'Documents');
console.log(`Thư mục dữ liệu của app: ${container}`);

/* ------------------------------------------------------------------ 2. máy chủ giả lập + proxy */
stage('Bật máy chủ e-GP giả lập và proxy ánh xạ tên miền');
const MOCK_PORT = 9480 + Math.floor(Math.random() * 400);
const mockLogFile = path.join(OUT, 'may-chu-gia-lap.log');
const mockFd = fs.openSync(mockLogFile, 'w');
const mock = spawn(process.execPath, [path.join(ROOT, 'tools/test/mock-egp.mjs')], { env: { ...process.env, MOCK_PORT: String(MOCK_PORT), MOCK_CHAOS: 'autoload', MOCK_BUNDLE: path.join(APP_DIR, 'CuiBap/Resources/Web/cuibap.js') }, stdio: ['ignore', mockFd, mockFd] });
for (let i = 0; i < 80 && !/giả lập chạy/.test(fs.readFileSync(mockLogFile, 'utf8')); i++) await sleep(100);
assert.match(fs.readFileSync(mockLogFile, 'utf8'), /giả lập chạy/, 'máy chủ giả lập không khởi động');
const EGP_HOSTS = ['muasamcong.mof.gov.vn', 'muasamcong.mpi.gov.vn'];
const proxy = await startMapProxy(Object.fromEntries(EGP_HOSTS.map((host) => [host, MOCK_PORT])));
console.log(`e-GP giả lập ở cổng ${MOCK_PORT}; proxy ở ${proxy.url} (lượt 1: GitHub KHÔNG được ánh xạ → coi như không vào được).`);

const mockLog = () => fs.readFileSync(mockLogFile, 'utf8');
const shots = [];
/** Chụp màn hình máy mô phỏng; in bản JPEG thu nhỏ (base64) vào nhật ký. */
function screenshot(name) {
  const png = path.join(OUT, `${name}.png`), jpg = path.join(OUT, `${name}.jpg`);
  const shot = sh('xcrun', ['simctl', 'io', UDID, 'screenshot', png]);
  if (shot.status !== 0 || !fs.existsSync(png)) { console.log(`  (không chụp được màn hình: ${String(shot.stderr).trim().slice(0, 200)})`); return; }
  sh('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '50', '-Z', '1100', png, '--out', jpg]);
  if (fs.existsSync(jpg)) shots.push([name, jpg]);
}
/** Mở app, chờ tệp kết quả của kịch bản thử. */
async function launch(label, seconds) {
  fs.rmSync(path.join(docs, 'ket-qua.json'), { force: true });
  fs.rmSync(path.join(docs, 'giai-doan.txt'), { force: true });
  sh('xcrun', ['simctl', 'terminate', UDID, BUNDLE_ID]);
  await sleep(1500);
  const started = Date.now();
  must('xcrun', ['simctl', 'launch', UDID, BUNDLE_ID, '-GSCBTestProxy', `127.0.0.1:${proxy.port}`]);
  const file = path.join(docs, 'ket-qua.json');
  let result = null;
  while (Date.now() - started < seconds * 1000) {
    if (fs.existsSync(file)) { try { result = JSON.parse(fs.readFileSync(file, 'utf8')); break; } catch { /* đang ghi dở */ } }
    await sleep(500);
  }
  const took = ((Date.now() - started) / 1000).toFixed(1);
  screenshot(label);
  const stages = fs.existsSync(path.join(docs, 'giai-doan.txt')) ? fs.readFileSync(path.join(docs, 'giai-doan.txt'), 'utf8').trim() : '(app không ghi chặng nào)';
  console.log(`  Các chặng app ghi lại:\n${stages.split('\n').map((line) => `    ${line}`).join('\n')}`);
  if (!result) throw new Error(`${label}: sau ${seconds} giây app chưa ghi kết quả.`);
  fs.writeFileSync(path.join(OUT, `${label}.json`), `${JSON.stringify(result, null, 2)}\n`);
  console.log(`  Kết quả sau ${took} s: ${JSON.stringify({ ok: result.ok, version: result.version, build: result.build, src: result.src, mode: result.mode, navigationApi: result.navigationApi, run: result.run, timing: result.timing, viewport: result.viewport, error: result.error })}`);
  console.log(`  Trình duyệt trong app: ${result.ua}`);
  return result;
}
const checks = [];
async function check(name, fn) {
  try { await fn(); checks.push([name, true]); console.log(`  ĐẠT  ${name}`); }
  catch (error) { checks.push([name, false]); console.log(`  HỎNG ${name}\n       ${String(error && error.message || error).slice(0, 900)}`); }
}
const assertRun = (r) => {
  assert.equal(r.ok, true, `kịch bản thử báo lỗi: ${r.error}\n${(r.diagnostics || []).join('\n')}`);
  assert.deepEqual([r.version, r.build], [seed.version, seed.build], 'app chạy đúng tệp vừa dựng từ mã nguồn');
  assert.deepEqual(r.run, { status: 'SUCCESS', source: 137, matched: 115, partial: false });
  assert.equal(r.mode, 'frame', 'chế độ đầy đủ (trang e-GP dựng trong khung ẩn)');
  assert.deepEqual(r.errors, []);
  assert.equal(r.app, true);
  assert.equal(r.wake, true, 'phần gốc của app trả lời lời nhờ giữ máy thức');
  assert.ok(r.bar.scroll <= r.bar.client + 1, `thanh trên cùng tràn: ${JSON.stringify(r.bar)}`);
};

let failed = null;
try {
  stage(`Lượt 1 — lần chạy đầu trên ${pick.name}, GitHub không vào được`);
  const first = await launch('luot-1-lan-dau', 300);
  await check('Cùi Bắp tự mở bằng TỆP KÈM THEO APP (máy chưa có gì, GitHub không vào được)', () => {
    assert.deepEqual([first.src && first.src.kieu, first.src && first.src.ref, first.src && first.src.cached, first.src && first.src.hong], ['app', 'ban kem theo app', false, '']);
  });
  await check('Tìm "Lâm Đồng · Xây lắp" trên e-GP giả lập ra đúng 137 · khớp 115, chế độ đầy đủ, không lỗi', () => assertRun(first));
  await check('Không yêu cầu nào đi ra ngoài: mọi kết nối của app đi qua proxy tới máy chủ giả lập; proxy chỉ từ chối GitHub (đang bị chặn cho lượt này), không có tên miền lạ', () => {
    const strange = [...proxy.refused].filter((host) => host !== 'raw.githubusercontent.com');
    assert.deepEqual(strange, []);
    assert.ok(proxy.connected.has('muasamcong.mof.gov.vn'), `proxy đã nối: ${[...proxy.connected].join(', ')}`);
  });

  stage('Lượt 2 — tắt hẳn app rồi mở lại (GitHub giả lập đã vào được)');
  proxy.map['raw.githubusercontent.com'] = MOCK_PORT;
  const second = await launch('luot-2-mo-lai', 300);
  await check('Mở lại: Cùi Bắp mở từ BẢN LƯU SẴN trong máy (dữ liệu của app còn qua lần mở), không tải lại tệp từ GitHub', () => {
    assert.deepEqual([second.src && second.src.kieu, second.src && second.src.ref, second.src && second.src.cached], ['app', 'ban luu san', true]);
    assert.equal((mockLog().match(/RAW [^\n]*cuibap\.js -> 200/g) || []).length, 0);
  });
  await check('Tìm lại vẫn đúng 137 · 115', () => assertRun(second));
  console.log(`  Thời gian (ms) — lượt 1: lõi ${first.timing?.background} · giao diện ${first.timing?.ui} · nối e-GP ${first.timing?.egp}; lượt 2: lõi ${second.timing?.background} · giao diện ${second.timing?.ui} · nối e-GP ${second.timing?.egp}; bộ nạp lượt 2: ${second.src?.ms} ms`);
} catch (error) {
  failed = error;
  console.log(`\nHỎNG: ${String(error && error.stack || error).slice(0, 3000)}`);
  screenshot('luc-hong');
  console.log(`\n── 40 dòng cuối của máy chủ giả lập ──\n${mockLog().trimEnd().split('\n').slice(-40).join('\n')}`);
  console.log(`── tên miền bị proxy từ chối: ${[...proxy.refused].join(', ') || '(không)'} · tên miền proxy đã nối: ${[...proxy.connected].join(', ') || '(KHÔNG CÓ — app chưa hề đi qua proxy)'}`);
} finally {
  for (const [name, jpg] of shots) {
    console.log(`\n-----ANH ${name} BAT-DAU-----`);
    console.log(fs.readFileSync(jpg).toString('base64').replace(/(.{120})/g, '$1\n'));
    console.log(`-----ANH ${name} HET-----`);
  }
  mock.kill();
  await proxy.close();
  if (!KEEP) { sh('xcrun', ['simctl', 'terminate', UDID, BUNDLE_ID]); sh('xcrun', ['simctl', 'shutdown', UDID]); }
}
const bad = checks.filter(([, ok]) => !ok);
console.log(`\nApp iOS trên máy mô phỏng (${pick.name}, iOS ${pick.major}.${pick.minor}): ĐẠT ${checks.length - bad.length}/${checks.length}${failed ? ' — DỪNG GIỮA CHỪNG' : ''}`);
process.exit(failed || bad.length ? 1 : 0);
