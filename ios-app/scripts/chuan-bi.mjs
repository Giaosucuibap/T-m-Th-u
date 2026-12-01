/* ============================================================================
 *  CHUẨN BỊ TỆP CHO APP iOS trước khi dựng
 *
 *  node ios-app/scripts/chuan-bi.mjs [--tu-ma-nguon] [--thu]
 *
 *  Ghi vào ios-app/CuiBap/Resources/Web (thư mục này không nằm trong kho):
 *    - cuibap.js      tệp phần mềm KÈM THEO app — mặc định là BẢN ỔN ĐỊNH trong safari/dist (thứ người dùng nhận);
 *                     --tu-ma-nguon: dựng từ mã nguồn hiện tại (để thử chính mã đang sửa trên máy mô phỏng);
 *    - nap-app.js     đoạn mã app tiêm vào trang muasamcong (bộ nạp đời 2);
 *    - kem-theo.json  số bản của tệp kèm theo;
 *    - thu-nghiem.js  (chỉ khi có --thu) kịch bản thử chạy trong trang.
 *  In ra số bản để quy trình dựng đặt MARKETING_VERSION.
 * ========================================================================== */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../..');
const WEB = path.join(ROOT, 'ios-app/CuiBap/Resources/Web');
const fromSource = process.argv.includes('--tu-ma-nguon'), probe = process.argv.includes('--thu');

fs.rmSync(WEB, { recursive: true, force: true });
const built = spawnSync(process.execPath, [path.join(ROOT, 'safari/build.mjs'), '--app', WEB, ...(fromSource ? ['--tu-ma-nguon'] : [])], { stdio: 'inherit' });
if (built.status !== 0) process.exit(built.status || 1);
if (probe) fs.copyFileSync(path.join(HERE, 'thu-nghiem.js'), path.join(WEB, 'thu-nghiem.js'));
const info = JSON.parse(fs.readFileSync(path.join(WEB, 'kem-theo.json'), 'utf8'));
const icon = path.join(ROOT, 'ios-app/CuiBap/Resources/Assets.xcassets/AppIcon.appiconset/bieu-tuong-1024.png');
if (!fs.existsSync(icon)) { console.error('Thiếu biểu tượng app: chạy node ios-app/scripts/tao-bieu-tuong.mjs'); process.exit(1); }
console.log(`Tệp kèm theo app: cuibap.js ${info.version} (bản dựng ${info.build}, ${info.nguon})${probe ? ' + kịch bản thử' : ''}.`);
if (process.env.GITHUB_OUTPUT) fs.appendFileSync(process.env.GITHUB_OUTPUT, `version=${info.version}\nbuild=${info.build}\n`);
