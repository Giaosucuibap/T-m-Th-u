/* ============================================================================
 *  4.32.0 — TẬP LỆNH NỐI THƯ MỤC HoSo VÀO THƯ MỤC ĐÁM MÂY (dam-may/)
 *
 *  Người dùng (27/12/2026): "viết cho mình để mình tải trên máy tính cũng được và gửi trên đám mây cho mình". Cùi Bắp lưu tệp vào Tải xuống\GiaoSuCuiBap\HoSo; tập lệnh dời thư
 *  mục đó vào thư mục đồng bộ của iCloud Drive, OneDrive… và để lại một lối tắt (junction), nên tệp tự lên đám mây mà phần mềm không phải gửi đi đâu.
 *
 *  Phần chạy thật cần Windows (PowerShell, junction): trên máy khác thì bỏ qua KÈM LÝ DO. Thư mục đám mây ở đây là thư mục giả trong chỗ tạm; chưa có bài nào chạy với iCloud hay
 *  OneDrive thật. Điều bài này giữ: không xoá tệp nào, chạy lại không hỏng, gỡ được, gặp tình huống lạ thì dừng chứ không đoán.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { DOWNLOAD_FOLDER } from '../GiaoSuCuiBap/lib/chrome-agent.js';

const root = fileURLToPath(new URL('../', import.meta.url)), dir = path.join(root, 'dam-may'), script = path.join(dir, 'noi-thu-muc-dam-may.ps1');
const WIN = process.platform === 'win32', ONLY_WIN = WIN ? {} : { skip: 'cần Windows: PowerShell và lối tắt thư mục (junction)' };

test('Tập lệnh chỉ chữ ASCII, tệp .bat xuống dòng CRLF và gọi đúng tập lệnh; không có lệnh xoá đệ quy nào', () => {
  const ps1 = fs.readFileSync(script);
  assert.equal([...ps1].some((byte) => byte > 127), false, 'Windows PowerShell 5.1 đọc tệp không BOM theo bảng mã của máy: chữ có dấu sẽ hỏng');
  const text = ps1.toString('latin1');
  for (const banned of [/Remove-Item/i, /-Recurse/i, /rmdir\s+\/s/i, /\brd\s+\/s/i, /\bdel\s/i, /Format-/i]) assert.doesNotMatch(text, banned, `có lệnh xoá: ${banned}`);
  assert.equal((text.match(/\[System\.IO\.Directory\]::Delete\(\$source, \$false\)/g) || []).length, 2, 'hai chỗ bỏ thư mục đều KHÔNG đệ quy: còn sót tệp thì lệnh báo lỗi chứ không xoá');
  assert.match(text, /New-Item -ItemType Junction -Path \$source -Target \$target/);
  for (const [bat, extra] of [['NOI-THU-MUC-DAM-MAY.bat', ''], ['GO-NOI-THU-MUC-DAM-MAY.bat', ' -Go']]) {
    const raw = fs.readFileSync(path.join(dir, bat)), body = raw.toString('latin1');
    assert.equal([...raw].some((byte) => byte > 127), false, bat); assert.equal(body.replace(/\r\n/g, '').includes('\n'), false, `${bat} phải xuống dòng CRLF`); assert.ok(body.includes('\r\n'));
    assert.ok(body.includes(`powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0noi-thu-muc-dam-may.ps1"${extra} %*`), bat); assert.match(body, /\r\npause\r\n$/);
  }
});
test('Tập lệnh, phần mềm và cầu nối nói về cùng một thư mục; tờ hướng dẫn và hộp trong phần mềm chỉ đúng tên tệp', () => {
  const text = fs.readFileSync(script, 'utf8');
  assert.equal(DOWNLOAD_FOLDER, 'GiaoSuCuiBap/HoSo'); assert.match(text, /Join-Path \(Join-Path \(Get-Downloads\) 'GiaoSuCuiBap'\) 'HoSo'/);
  assert.match(fs.readFileSync(path.join(root, 'native-agent', 'NativeHost.cs'), 'utf8'), /"Downloads", "GiaoSuCuiBap", "HoSo"/);
  assert.match(text, /\[string\]\$Ten = 'GiaoSuCuiBap-HoSo'/);
  const guide = fs.readFileSync(path.join(dir, 'DOC-TRUOC.txt'), 'utf8'), page = fs.readFileSync(path.join(root, 'GiaoSuCuiBap', 'discover.html'), 'utf8');
  for (const word of ['NOI-THU-MUC-DAM-MAY.bat', 'GO-NOI-THU-MUC-DAM-MAY.bat', 'GiaoSuCuiBap-HoSo', '00 Danh sách báo cáo đã tải.xlsx', 'Google Drive', 'iCloud', 'OneDrive', '-KiemTra', '-HoSo', '-DamMay']) assert.ok(guide.includes(word), `tờ hướng dẫn thiếu “${word}”`);
  for (const word of ['NOI-THU-MUC-DAM-MAY.bat', 'GiaoSuCuiBap-HoSo', 'dam-may']) assert.ok(page.includes(word), `hộp trong phần mềm thiếu “${word}”`);
  assert.deepEqual(fs.readdirSync(dir).sort(), ['DOC-TRUOC.txt', 'GO-NOI-THU-MUC-DAM-MAY.bat', 'NOI-THU-MUC-DAM-MAY.bat', 'noi-thu-muc-dam-may.ps1']);
});

/* ------------------------------------------------------------------ chạy thật trên Windows --- */
const ps = (args, env = {}) => spawnSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, ...args], { encoding: 'utf8', windowsHide: true, timeout: 120_000, env: { ...process.env, ...env } });
const said = (run) => `${run.stdout}\n${run.stderr}`;
/** Một "máy" giả: thư mục người dùng có Tải xuống\GiaoSuCuiBap\HoSo và các thư mục đám mây nêu tên. Tên có dấu cách, như máy thật. */
function machine(clouds = ['iCloudDrive']) {
  // Thư mục tạm của Windows có khi mang tên rút gọn (C:\Users\RUNNER~1\…): đổi ra tên đầy đủ ngay, để đường dẫn bài kiểm so và đường dẫn PowerShell ghi vào lối tắt là một.
  const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'gscb dam may '))), home = path.join(base, 'Nguoi dung'), hoso = path.join(home, 'Downloads', 'GiaoSuCuiBap', 'HoSo');
  fs.mkdirSync(hoso, { recursive: true }); for (const name of clouds) fs.mkdirSync(path.join(home, name), { recursive: true });
  return { base, home, hoso, cloud: (name = clouds[0]) => path.join(home, name), env: { USERPROFILE: home, OneDrive: '', OneDriveConsumer: '', OneDriveCommercial: '' } };
}
/** Đường dẫn thật, tên đầy đủ, chữ thường; chưa có trên đĩa thì chỉ chuẩn hoá. */
const real = (target) => { try { return fs.realpathSync.native(target).toLowerCase(); } catch { return path.resolve(target).toLowerCase(); } };
const isLink = (target) => fs.lstatSync(target).isSymbolicLink(), same = (a, b) => real(a) === real(b);
/** Mọi tệp dưới một thư mục, kèm nội dung. */
const tree = (from, at = '') => fs.readdirSync(path.join(from, at), { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? tree(from, path.join(at, entry.name)) : [[path.join(at, entry.name), fs.readFileSync(path.join(from, at, entry.name), 'utf8')]])).sort();

test('Windows: nối thư mục HoSo vào thư mục đám mây, chuyển tệp sẵn có, giữ cả hai khi trùng tên; chạy lại không đổi gì; gỡ thì tệp vẫn còn', ONLY_WIN, () => {
  const pc = machine(), target = path.join(pc.cloud(), 'GiaoSuCuiBap-HoSo');
  fs.writeFileSync(path.join(pc.hoso, 'IB2600810005_scan0012.pdf'), 'bao cao tai ve may nay'); fs.writeFileSync(path.join(pc.hoso, '00 Danh sách báo cáo đã tải.xlsx'), 'bang ke');
  fs.mkdirSync(path.join(pc.hoso, 'cu')); fs.writeFileSync(path.join(pc.hoso, 'cu', 'ghi chu.txt'), 'trong thu muc con');
  fs.mkdirSync(target); fs.writeFileSync(path.join(target, 'IB2600810005_scan0012.pdf'), 'ban da co tren dam may');
  try {
    const first = ps(['-HoSo', pc.hoso, '-DamMay', pc.cloud(), '-KhongHoi'], pc.env);
    assert.equal(first.status, 0, said(first)); assert.match(first.stdout, /XONG\./); assert.match(first.stdout, /Da chuyen 3 muc/);
    assert.equal(isLink(pc.hoso), true, 'HoSo phải thành lối tắt'); assert.ok(same(fs.realpathSync(pc.hoso), target), `lối tắt trỏ tới ${fs.realpathSync(pc.hoso)}`);
    assert.deepEqual(tree(target), [['00 Danh sách báo cáo đã tải.xlsx', 'bang ke'], ['IB2600810005_scan0012-may-nay.pdf', 'bao cao tai ve may nay'], ['IB2600810005_scan0012.pdf', 'ban da co tren dam may'], [path.join('cu', 'ghi chu.txt'), 'trong thu muc con']].sort(), 'không tệp nào bị mất hay bị ghi đè');
    assert.equal(fs.readdirSync(target).some((name) => /thu-loi-tat/.test(name)), false, 'tệp thử còn sót lại');
    // Chrome ghi vào đường dẫn cũ thì tệp nằm trong thư mục đám mây.
    fs.writeFileSync(path.join(pc.hoso, 'IB2600810006_bao-cao.pdf'), 'tai sau khi noi'); assert.equal(fs.readFileSync(path.join(target, 'IB2600810006_bao-cao.pdf'), 'utf8'), 'tai sau khi noi');
    const before = tree(target), again = ps(['-HoSo', pc.hoso, '-DamMay', pc.cloud(), '-KhongHoi'], pc.env);
    assert.equal(again.status, 0, said(again)); assert.match(again.stdout, /Da noi tu truoc/); assert.deepEqual(tree(target), before); assert.equal(isLink(pc.hoso), true);
    const look = ps(['-HoSo', pc.hoso, '-KiemTra'], pc.env); assert.equal(look.status, 0, said(look)); assert.match(look.stdout, /DA LA LOI TAT/); assert.match(look.stdout, /1\. iCloud Drive/); assert.deepEqual(tree(target), before);
    const off = ps(['-HoSo', pc.hoso, '-Go'], pc.env);
    assert.equal(off.status, 0, said(off)); assert.match(off.stdout, /Da go loi tat/); assert.equal(isLink(pc.hoso), false); assert.equal(fs.statSync(pc.hoso).isDirectory(), true); assert.deepEqual(fs.readdirSync(pc.hoso), []);
    assert.deepEqual(tree(target), before, 'gỡ lối tắt mà mất tệp trong thư mục đám mây');
    const twice = ps(['-HoSo', pc.hoso, '-Go'], pc.env); assert.equal(twice.status, 0, said(twice)); assert.match(twice.stdout, /Khong co loi tat nao de go/);
  } finally { fs.rmSync(pc.base, { recursive: true, force: true }); }
});
test('Windows: HoSo chưa có thì tạo lối tắt luôn; tự tìm iCloud Drive và OneDrive, nhiều dịch vụ thì phải chọn; không thấy dịch vụ nào thì dừng', ONLY_WIN, () => {
  const fresh = machine(['iCloud Drive']); fs.rmSync(path.join(fresh.home, 'Downloads'), { recursive: true });
  const both = machine(['iCloudDrive', 'OneDrive']), none = machine([]);
  try {
    const made = ps(['-HoSo', fresh.hoso, '-KhongHoi'], fresh.env);
    assert.equal(made.status, 0, said(made)); assert.equal(isLink(fresh.hoso), true); assert.ok(same(fs.realpathSync(fresh.hoso), path.join(fresh.cloud(), 'GiaoSuCuiBap-HoSo')));
    fs.writeFileSync(path.join(fresh.hoso, 'a.pdf'), 'x'); assert.ok(fs.existsSync(path.join(fresh.cloud(), 'GiaoSuCuiBap-HoSo', 'a.pdf')));
    const look = ps(['-HoSo', both.hoso, '-KiemTra'], both.env); assert.match(look.stdout, /1\. iCloud Drive/); assert.match(look.stdout, /2\. OneDrive/);
    const unsure = ps(['-HoSo', both.hoso, '-KhongHoi'], both.env); assert.equal(unsure.status, 2, said(unsure)); assert.equal(isLink(both.hoso), false, 'chưa chọn dịch vụ mà đã nối');
    const picked = ps(['-HoSo', both.hoso, '-Chon', '2', '-KhongHoi'], both.env); assert.equal(picked.status, 0, said(picked)); assert.ok(same(fs.realpathSync(both.hoso), path.join(both.cloud('OneDrive'), 'GiaoSuCuiBap-HoSo')));
    const lost = ps(['-HoSo', none.hoso, '-KhongHoi'], none.env); assert.equal(lost.status, 2, said(lost)); assert.match(lost.stdout, /Chua thay thu muc dong bo dam may nao/); assert.equal(isLink(none.hoso), false);
  } finally { for (const pc of [fresh, both, none]) fs.rmSync(pc.base, { recursive: true, force: true }); }
});
test('Windows: gặp tình huống lạ thì dừng, không đổi gì: thư mục đám mây không có, HoSo đang trỏ chỗ khác, HoSo là một tệp, HoSo đã nằm trong thư mục đồng bộ', ONLY_WIN, () => {
  const pc = machine(), other = path.join(pc.base, 'cho khac'); fs.mkdirSync(other); fs.writeFileSync(path.join(pc.hoso, 'a.pdf'), 'x');
  try {
    const missing = ps(['-HoSo', pc.hoso, '-DamMay', path.join(pc.base, 'khong co'), '-KhongHoi'], pc.env);
    assert.equal(missing.status, 1, said(missing)); assert.match(missing.stdout, /Khong thay thu muc dam may/); assert.equal(isLink(pc.hoso), false); assert.deepEqual(fs.readdirSync(pc.hoso), ['a.pdf']);
    fs.rmSync(pc.hoso, { recursive: true }); fs.symlinkSync(other, pc.hoso, 'junction');
    const elsewhere = ps(['-HoSo', pc.hoso, '-DamMay', pc.cloud(), '-KhongHoi'], pc.env);
    assert.equal(elsewhere.status, 1, said(elsewhere)); assert.match(elsewhere.stdout, /dang la loi tat toi cho khac/); assert.ok(same(fs.realpathSync(pc.hoso), other)); assert.equal(fs.existsSync(path.join(pc.cloud(), 'GiaoSuCuiBap-HoSo')), false, 'đã đụng vào thư mục đám mây dù phải dừng');
    fs.rmdirSync(pc.hoso); fs.writeFileSync(pc.hoso, 'la mot tep');
    const file = ps(['-HoSo', pc.hoso, '-DamMay', pc.cloud(), '-KhongHoi'], pc.env); assert.equal(file.status, 1, said(file)); assert.match(file.stdout, /dang la mot tep/); assert.equal(fs.readFileSync(pc.hoso, 'utf8'), 'la mot tep');
    const inside = path.join(pc.cloud(), 'Tai ve', 'GiaoSuCuiBap', 'HoSo'); fs.mkdirSync(inside, { recursive: true }); fs.writeFileSync(path.join(inside, 'b.pdf'), 'y');
    const already = ps(['-HoSo', inside, '-DamMay', pc.cloud(), '-KhongHoi'], pc.env); assert.equal(already.status, 0, said(already)); assert.match(already.stdout, /da nam san trong thu muc dong bo/); assert.equal(isLink(inside), false); assert.deepEqual(fs.readdirSync(inside), ['b.pdf']);
  } finally { fs.rmSync(pc.base, { recursive: true, force: true }); }
});
