/* ============================================================================
 *  4.34.0 — GÓI NÀO VỪA SỨC CÔNG TY MÌNH, VÀ BỘ SĂN THEO NĂNG LỰC
 *
 *  Người dùng (27/12/2026): "bạn sẽ tự tìm hằng ngày dựa vào các kê khai năng lực của mình để bạn gửi về cho mình lựa chọn các gói thầu phù hợp".
 *
 *  Phần đầu khoá phép tính (lib/own-fit.js, lib/needs-fit.js): sức của công ty theo từng loại việc, mức hợp của một gói chưa đọc Chương III, cụm nên tự tìm.
 *  Phần sau chạy NGUYÊN background.js với e-GP giả và Telegram giả: khai hợp đồng bằng lệnh nạp, tạo bộ săn "chỉ gói vừa sức", đọc đúng tin gửi đi.
 *  Hai ngưỡng 50% và 40% lấy theo lời Báo Đấu thầu trích ghi chú (13) Mẫu số 3A kèm Thông tư 79/2025/TT-BTC; bản gốc thông tư chưa được đối chiếu (xem đầu
 *  lib/own-fit.js). Bài này khoá cách TÍNH theo hai ngưỡng đó, không chứng minh hai ngưỡng đó đúng với mọi hồ sơ.
 *  Mọi tên hợp đồng, đơn vị là bịa.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import { createTelegram } from '../tools/test/mock-telegram.mjs';
import { DEFAULT_SETTINGS } from '../GiaoSuCuiBap/lib/core.js';
import { capacityOf, fitOf, fitPacks, fitFromAsks, fitFor, fitKept, fitLine, skipText, groupsOf, packGroups, huntWords, huntProvinces, suggestHunts, capacityLines, sinceOf, FIT_FULL, FIT_NEAR, FIT_YEARS, FIT_STATE, HUNT_SETS_MAX } from '../GiaoSuCuiBap/lib/own-fit.js';
import { judgeNeeds, classesOf, ownWorks } from '../GiaoSuCuiBap/lib/needs-fit.js';
import { validateHunt, huntLabel, fitMode, HUNT_FITS } from '../GiaoSuCuiBap/lib/hunts.js';
import { signatureOf } from '../GiaoSuCuiBap/lib/hunt-news.js';
import { packCard, fitNote, huntMessages } from '../GiaoSuCuiBap/lib/telegram-cards.js';
import { packageCard } from '../GiaoSuCuiBap/lib/packages-view.js';
import { fitWorks, fitTold } from '../GiaoSuCuiBap/lib/own-fit.js';

/** Số tỷ đồng thành số đồng nguyên, như phần mềm vẫn lưu (4,1 tỷ nhân thẳng với 1e9 ra 4099999999,9999995). */
const T = (n) => Math.round(n * 1e9), TY = 1e9, NOW = Date.parse('2026-12-27T03:00:00Z');
const HO = { id: 'c1', name: 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', workType: 'thuy-loi', price: T(12), doneDate: '2024-06-30', province: 'Lâm Đồng', works: 'Đập đất cao 14 m, tràn xả lũ, khoan phụt chống thấm 850 m' };
const KE = { id: 'c2', name: 'Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3', workType: 'ke-bo', role: 'lien-danh', price: T(9.4), ownValue: T(5.64), doneDate: '2022-12-20', province: 'Lâm Đồng' };
const KENH = { id: 'c3', name: 'Kiên cố hoá kênh N2 xã Tân Lập', workType: 'thuy-loi', price: T(7.2), year: 2019, province: 'Đắk Lắk' };
const BOM = { id: 'c4', name: 'Trạm bơm điện Phú Hội', workType: 'thuy-loi', price: T(8), doneDate: '2025-09-15', province: 'Lâm Đồng', works: 'Nhà trạm, 3 tổ máy bơm' };
const DUONG = { id: 'c5', name: 'Đường giao thông nông thôn thôn 4 xã Tân Lập', workType: 'giao-thong', role: 'thau-phu', price: T(4.1), doneDate: '2023-11-10', province: 'Lâm Đồng' };
const OWN = { contracts: [HO, KE, KENH, BOM, DUONG], rows: [] };
const fit = (pack, own = OWN, more = {}) => fitOf(pack, own, { now: NOW, ...more });

/* ------------------------------------------------------------------ loại việc của một tên --- */
test('loại việc đọc từ tên: "đường" trong đường tràn xả lũ, đường hầm, cống qua đường không phải đường giao thông; "hồ sơ", "yêu cầu" không phải hồ, cầu', () => {
  const cases = [['Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', ['ho-dap']], ['Khoan phụt chống thấm thân đập', ['dap', 'chong-tham']], ['Sửa chữa đường tràn xả lũ hồ Đạ Tẻh', ['ho-dap', 'dap']], ['Sửa chữa đường tràn hồ Đạ Tẻh', ['ho-dap', 'dap']],
    ['Đường tràn qua suối Đạ Nhar', ['duong']], ['Đường hầm dẫn nước', []], ['Cống qua đường ĐH 91', ['cong']], ['Kè bảo vệ đường liên xã', ['ke']], ['Mương thoát nước dọc đường Trần Phú', ['kenh', 'thoat-nuoc']], ['Thi công xây dựng kè và đường dẫn', ['ke', 'duong']],
    ['Nâng cấp đường giao thông liên xã Hòa Ninh – Hòa Bắc', ['duong']], ['Đường ống cấp nước sinh hoạt thôn 3', ['cap-nuoc']], ['Đường dây 22kV và trạm biến áp', []], ['Lập hồ sơ mời thầu', []], ['Thi công theo yêu cầu của chủ đầu tư', []], ['Cầu thang nhà làm việc', ['tru-so']],
    ['Xây dựng cầu Suối Đá', ['cau']], ['Trạm bơm điện Phú Hội', ['tram-bom']], ['Kiên cố hoá kênh N2 xã Tân Lập', ['kenh']], ['Nạo vét suối Cam Ly', ['nao-vet']], ['Công trình thủy lợi Ia Mơr', []], ['Gói thầu số 2: Thi công xây dựng', []], ['', []]];
  for (const [name, want] of cases) assert.deepEqual(groupsOf(name), want, name);
  assert.deepEqual(groupsOf('Trạm bơm điện Phú Hội', 'Nhà trạm, kênh dẫn 400 m'), ['kenh', 'tram-bom'], 'hạng mục chính cũng được đọc');
  // Nhóm công trình (để so với Chương III) cũng không nhận nhầm chữ đứng một mình.
  for (const [name, want] of [['Thi công theo yêu cầu của chủ đầu tư', []], ['Đáp ứng nhu cầu sử dụng', []], ['Cầu thang, cầu trục nhà xưởng', []], ['Đường ống công nghệ', []], ['Sửa chữa đường tràn xả lũ', ['thuyloi']], ['Xây dựng cầu Suối Đá', ['giaothong']], ['Đường Trần Phú', ['giaothong']], ['Đường dây 22kV', ['congnghiep']]]) assert.deepEqual(classesOf(name), want, name);
});
test('loại việc CỦA GÓI: tên gói nói rõ hơn tên dự án; tên gói chỉ ghi "Thi công xây dựng" thì theo dự án; tên gói nhắc hai loại mà dự án nói một thì việc chính là loại có ở cả hai', () => {
  assert.deepEqual(packGroups({ name: 'Gói thầu số 09: Xây lắp hệ thống kênh', project: 'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa' }), ['kenh'], 'gói kênh của một dự án hồ chứa là gói kênh');
  assert.deepEqual(packGroups({ name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa' }), ['ho-dap']);
  assert.deepEqual(packGroups({ name: 'Gói thầu số 03: Thi công xây dựng kè và đường dẫn', project: 'Kè chống sạt lở suối Đạ Lây' }), ['ke']);
  assert.deepEqual(packGroups({ name: 'Gói thầu số 03: Thi công xây dựng kè và đường dẫn', project: 'Chỉnh trang đô thị' }), ['ke', 'duong'], 'dự án không giúp phân biệt thì giữ cả hai');
  // Tên có "khoan phụt", "chống thấm" là gói chuyên việc đó: hồ, đập trong tên chỉ là nơi làm.
  assert.deepEqual(packGroups({ name: 'Gói thầu số 02: Khoan phụt, xử lý thấm thân đập', project: 'Khoan phụt chống thấm đập hồ Phước Lợi' }), ['chong-tham']);
  assert.deepEqual(packGroups({ name: 'Gói thầu số 02: Thi công xây dựng', project: 'Khoan phụt chống thấm đập hồ Phước Lợi' }), ['chong-tham'], 'tên gói chung chung thì theo dự án, cũng thu về việc chuyên biệt');
  assert.deepEqual(packGroups({ name: 'Sửa chữa đập đất hồ Ea Súp', project: '' }), ['ho-dap', 'dap'], 'không có khoan phụt thì hồ, đập giữ nguyên');
  // Kể cả khi hồ, đập đứng TRƯỚC khoan phụt (tên viết theo kiểu "công trình: hạng mục"), gói vẫn là gói khoan phụt.
  assert.deepEqual(packGroups({ name: 'Đập hồ Phước Lợi: khoan phụt chống thấm thân đập', project: '' }), ['chong-tham']); assert.deepEqual(packGroups({ name: 'Sửa chữa đập đất và khoan phụt chống thấm hồ Ea Súp', project: '' }), ['chong-tham']); assert.deepEqual(packGroups({}), []); assert.deepEqual(packGroups(), []);
  // HỒ, ĐẬP ĐỨNG NGAY SAU một loại việc khác, trong cùng một vế, chỉ là nơi làm; mở đầu tên hoặc mở đầu một vế (sau dấu phẩy, chữ "và") thì vẫn là việc của gói.
  // Chỉ khi mọi chỗ nhắc hồ, đập đều là nơi làm thì mới bỏ. Tên gõ không dấu thì không dò được: giữ nguyên, không đoán.
  for (const [name, want] of [['Thay thế cống lấy nước hồ Cây Dầu', ['cong']], ['Kè bảo vệ bờ hồ Xuân Hương', ['ke']], ['Nâng cấp, sửa chữa kênh chính hồ Tuyền Lâm', ['kenh']], ['Đường quản lý vận hành hồ chứa nước Đạ Tẻh', ['duong']], ['Nạo vét lòng hồ Suối Đá', ['nao-vet']],
    ['Hồ chứa nước Ia Mơr: kênh chính và công trình trên kênh', ['ho-dap', 'kenh']], ['Sửa chữa đập, cống lấy nước hồ Ea Súp', ['ho-dap', 'dap', 'cong']], ['Nâng cấp tràn xả lũ hồ chứa', ['ho-dap', 'dap']], ['Cong lay nuoc ho Cay Dau', ['ho-dap', 'cong']],
    ['Nâng cấp kênh tưới và sửa chữa đập dâng Đạ Kho', ['dap', 'kenh']], ['Kè và đường quản lý hồ Đạ Tẻh', ['ke', 'duong']], ['Kè bảo vệ bờ hồ Xuân Hương và sửa chữa đập tràn', ['ho-dap', 'dap', 'ke']],
    ['Sửa chữa cống lấy nước, tràn xả lũ hồ Đạ Tẻh', ['ho-dap', 'dap', 'cong']], ['Kênh N1 thuộc hệ thống thủy lợi hồ Ea Súp Thượng', ['kenh']], ['Trạm bơm tưới lấy nước hồ Đắk Lông', ['kenh', 'tram-bom']]]) assert.deepEqual(packGroups({ name, project: '' }), want, name);
  assert.deepEqual(packGroups({ name: 'Gói thầu số 02: Thi công xây dựng', project: 'Thay thế cống lấy nước hồ Cây Dầu' }), ['cong'], 'tên dự án cũng xét như vậy');
  assert.deepEqual(packGroups({ name: 'Gói thầu số 12: Nâng cấp tràn xả lũ hồ chứa', project: 'Cải tạo hồ chứa nước Tân Rai và khu tưới' }), ['ho-dap'], 'tràn xả lũ và hồ chứa cùng là việc đầu mối: không bỏ bên nào');
});

/* ------------------------------------------------------------------ sức của công ty --- */
test('sức của công ty theo từng loại việc: hợp đồng lớn nhất còn trong 5 năm, giá gói dự một mình được là gấp đôi, sát ngưỡng là gấp 2,5; liên danh tính phần mình làm', () => {
  assert.deepEqual([FIT_FULL, FIT_NEAR, FIT_YEARS], [0.5, 0.4, 5]); assert.equal(sinceOf(NOW), '2021-01-01'); assert.equal(sinceOf(Date.parse('2027-01-01T00:00:00+07:00')), '2022-01-01'); assert.equal(sinceOf(Date.parse('2026-12-31T23:59:00+07:00')), '2021-01-01', 'năm tính theo giờ Việt Nam');
  const got = capacityOf(OWN, { now: NOW }); assert.deepEqual([got.since, got.total, got.usable, got.unknown], ['2021-01-01', 5, 4, 0]);
  const rows = got.groups.map((one) => [one.id, one.label, one.count, one.best?.name || '', one.alone, one.near, one.old?.name || '', one.joint, one.part?.name || '']);
  // Hồ chứa và đập là việc chính của hợp đồng Suối Đá (đập là thân hồ). Khoan phụt chỉ ghi ở ô Hạng mục chính: có tên hợp đồng, KHÔNG có con số.
  assert.deepEqual(rows, [
    ['ho-dap', 'hồ chứa', 1, HO.name, T(24), T(30), '', 0, ''], ['dap', 'đập', 1, HO.name, T(24), T(30), '', 0, ''], ['tram-bom', 'trạm bơm', 1, BOM.name, T(16), T(20), '', 0, ''],
    ['ke', 'kè', 1, KE.name, T(11.28), T(14.1), '', 0, ''], ['duong', 'đường giao thông', 1, DUONG.name, T(8.2), T(10.25), '', 0, ''], ['chong-tham', 'khoan phụt', 1, '', 0, 0, '', 0, HO.name], ['kenh', 'kênh mương', 1, '', 0, 0, KENH.name, 0, '']]);
  // Khai thêm một dòng riêng cho phần khoan phụt thì có con số, tính theo đúng giá trị của dòng đó.
  const split = capacityOf({ contracts: [...OWN.contracts, { id: 'c7', name: 'Khoan phụt chống thấm đập hồ Suối Đá (phần việc trong hợp đồng 12/HĐ-XD)', workType: 'thuy-loi', price: T(3.2), doneDate: '2024-06-30' }] }, { now: NOW }).groups.find((one) => one.id === 'chong-tham');
  assert.deepEqual([split.count, split.best.value, split.alone, split.near, split.part], [2, T(3.2), T(6.4), T(8), null]);
  assert.equal(got.groups.find((one) => one.id === 'ke').best.value, T(5.64), 'liên danh: chỉ phần công ty mình làm');
  assert.deepEqual(got.classes.map((one) => [one.id, one.count, one.fresh, one.best.name, one.alone, one.near, one.old?.name || '', one.joint]), [['thuyloi', 4, 3, HO.name, T(24), T(30), KENH.name, 0], ['giaothong', 1, 1, DUONG.name, T(8.2), T(10.25), '', 0]]);
  assert.deepEqual(capacityLines(got), ['Thủy lợi: lớn nhất “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024) → dự một mình gói tới khoảng 24 tỷ, sát ngưỡng tới 30 tỷ.', 'Giao thông: lớn nhất “Đường giao thông nông thôn thôn 4 xã Tân Lập”, 4,1 tỷ (11/2023) → dự một mình gói tới khoảng 8,2 tỷ, sát ngưỡng tới 10,25 tỷ.']);
  // Liên danh chưa khai phần mình làm thì không được lấy làm hợp đồng lớn nhất, và được đếm riêng.
  const joint = capacityOf({ contracts: [{ ...KE, ownValue: 0 }, { ...KE, id: 'c9', name: 'Kè suối Đạ Tẻh', role: '', price: T(3), ownValue: 0 }] }, { now: NOW }), ke = joint.groups.find((one) => one.id === 'ke');
  assert.deepEqual([ke.count, ke.joint, ke.best.name, ke.alone], [2, 1, 'Kè suối Đạ Tẻh', T(6)]);
  // Gói đã trúng trên e-GP cũng là sức của công ty; chưa khai gì thì bảng trống chứ không lỗi.
  const won = capacityOf({ rows: [{ no: 'IB1', name: 'Gói thầu số 2: Thi công xây dựng', project: 'Nâng cấp hồ chứa nước Đạ Quyn', value: T(45), at: '2025-05-20', joint: false }] }, { now: NOW });
  assert.deepEqual([won.total, won.groups[0].id, won.groups[0].alone], [1, 'ho-dap', T(90)]);
  assert.deepEqual(capacityOf({}, { now: NOW }), { since: '2021-01-01', total: 0, usable: 0, classes: [], groups: [], unknown: 0 }); assert.deepEqual(capacityLines(capacityOf()), []); assert.deepEqual(capacityLines(null), []);
  assert.deepEqual(capacityLines(capacityOf({ contracts: [KENH] }, { now: NOW })), ['Thủy lợi: hợp đồng đều xong trước 2021 (lớn nhất “Kiên cố hoá kênh N2 xã Tân Lập”, 7,2 tỷ (2019)).']);
  assert.deepEqual(capacityLines(capacityOf({ contracts: [{ ...KE, ownValue: 0 }] }, { now: NOW })), ['Thủy lợi: chỉ có hợp đồng liên danh chưa khai phần mình làm.']);
});

/* ------------------------------------------------------------------ mức hợp của một gói --- */
test('vừa sức từ 50% giá gói, sát ngưỡng từ 40%, dưới nữa là lớn hơn sức một mình và nói đi liên danh nhận được tới đâu; câu nào cũng kèm tên hợp đồng đem ra so', () => {
  const loc = fit({ name: 'Gói thầu số 01: Thi công xây dựng công trình', project: 'Sửa chữa hồ chứa nước Lộc Thắng', price: T(4.85) });
  assert.deepEqual([loc.state, loc.label, loc.mark, loc.tone, loc.text, loc.work.name, loc.share, loc.kind], ['vua', 'Vừa sức', '🎯', 'good', 'Vừa sức: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 247% giá gói.', HO.name, 0, 'thủy lợi']);
  // Đúng 50% là vừa sức; 49,9% là sát ngưỡng; đúng 40% là sát ngưỡng; 39,9% là lớn hơn sức.
  const at = (price) => fit({ name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', price });
  assert.deepEqual([T(24), T(24.05), T(30), T(30.1)].map((price) => at(price).state), ['vua', 'sat', 'sat', 'lon']);
  assert.equal(at(T(27.3)).text, 'Sát ngưỡng: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 43% giá gói. Hồ sơ thường đòi khoảng 50%, có nơi 40–50%: đọc Chương III rồi hãy quyết.');
  const big = at(T(38.4)); assert.deepEqual([big.state, big.mark, big.share, Math.floor(big.ratio * 100)], ['lon', '🤝', 62, 31]);
  assert.equal(big.text, 'Lớn hơn sức một mình: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 31% giá gói. Đi liên danh thì nhận được tới khoảng 62% gói.');
  // Phần trăm làm tròn XUỐNG: 49,96% không được hiện thành 50% bên cạnh chữ "sát ngưỡng".
  assert.match(at(T(24.02)).text, /bằng 49% giá gói/); assert.equal(at(T(1200)).share, 2); assert.equal(at(T(3000)).share, 1, 'gói rất lớn: phần nhận được không hiện 0%');
});
test('so ĐÚNG LOẠI VIỆC trước: gói kè so với hợp đồng kè; chỉ hợp đồng khác loại việc đủ cỡ thì tối đa là sát ngưỡng và nói rõ là khác loại việc', () => {
  const big = { ...HO, id: 'c6', name: 'Nâng cấp hồ chứa nước Đạ Quyn', price: T(45), doneDate: '2025-05-20', works: 'Đập đất, tràn xả lũ' }, own = { contracts: [...OWN.contracts, big] };
  const ke = fit({ name: 'Gói thầu số 03: Thi công xây dựng kè và đường dẫn', project: 'Kè chống sạt lở suối Đạ Lây', price: T(22.5) }, own);
  assert.deepEqual([ke.state, ke.other, ke.work.name], ['sat', true, big.name]);
  assert.equal(ke.text, 'Đúng loại việc (kè) mình có “Kè chống sạt lở bờ suối Đạ Ròn đoạn qua thôn 3”, 5,64 tỷ (12/2022), bằng 25% giá gói. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ (5/2025), bằng 200% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.');
  // Gói kênh: hợp đồng kênh của mình xong năm 2019 đã quá hạn tính → nói đúng là quá hạn, không nói là chưa có.
  const kenh = fit({ name: 'Gói thầu số 09: Xây lắp hệ thống kênh', project: 'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', price: T(27.3) });
  assert.equal(kenh.state, 'sat'); assert.equal(kenh.text, 'Hợp đồng đúng loại việc (kênh mương) của mình đều xong trước 2021. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 43% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.');
  // Chưa từng làm loại việc đó: nói là chưa có.
  const cong = fit({ name: 'Gói thầu số 1: Xây dựng cống hộp', project: 'Cống tiêu thoát lũ Đạ Mí', price: T(20) });
  assert.equal(cong.text, 'Chưa có hợp đồng đúng loại việc (cống). Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 60% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.'); assert.equal(cong.state, 'sat');
  // Cả hợp đồng khác loại việc cũng không đủ: lớn hơn sức, và phần liên danh tính theo hợp đồng lớn nhất cùng nhóm.
  const far = fit({ name: 'Gói thầu số 1: Xây dựng cống hộp', project: 'Cống tiêu thoát lũ Đạ Mí', price: T(60) });
  assert.deepEqual([far.state, far.share, far.other], ['lon', 40, true]); assert.equal(far.text, 'Lớn hơn sức một mình: chưa có hợp đồng đúng loại việc (cống); cùng nhóm thủy lợi mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 20% giá gói. Đi liên danh thì nhận được tới khoảng 40% gói.');
  // Gói thuộc hai nhóm (kè và đường dẫn): hợp đồng đường đem ra so thì nói là nhóm giao thông, không gộp thành "thủy lợi, giao thông".
  const road = fit({ name: 'Gói thầu số 03: Thi công xây dựng kè và đường dẫn', project: 'Kè chống sạt lở suối Đạ Lây', price: T(9) }, { contracts: [DUONG] });
  assert.equal(road.text, 'Chưa có hợp đồng đúng loại việc (kè). Khác loại việc nhưng cùng nhóm giao thông thì có “Đường giao thông nông thôn thôn 4 xã Tân Lập”, 4,1 tỷ (11/2023), bằng 45% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.');
  // Tên gói và dự án chỉ nói "thủy lợi": không biết loại việc thì so trong cả nhóm.
  assert.equal(fit({ name: 'Gói thầu số 1: Thi công xây dựng', project: 'Công trình thủy lợi Ia Mơr', price: T(20) }).text, 'Vừa sức: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 60% giá gói.');
});
test('VIỆC CHÍNH và hạng mục: "vừa sức" chỉ khi tên hợp đồng nói đúng loại việc của gói; loại việc chỉ ghi ở ô Hạng mục chính thì dừng ở sát ngưỡng và nói rõ việc chính của hợp đồng đó', () => {
  const drill = { name: 'Gói thầu số 02: Khoan phụt, xử lý thấm thân đập', project: 'Khoan phụt chống thấm đập hồ Phước Lợi', price: T(12.2) };
  // Chỉ có hợp đồng hồ chứa ghi khoan phụt ở ô Hạng mục chính: cả hợp đồng bằng 98% giá gói, nhưng không biết phần khoan phụt bao nhiêu tiền.
  const inside = fit(drill); assert.deepEqual([inside.state, inside.mark, inside.part, inside.work.name, Math.floor(inside.ratio * 100)], ['sat', '⚖️', true, HO.name, 98]);
  assert.equal(inside.text, 'Mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 98% giá gói, nhưng việc chính của hợp đồng đó là hồ chứa, khoan phụt chỉ là một phần trong đó: hồ sơ chỉ tính riêng phần khoan phụt thì có thể không đủ. Đọc Chương III rồi hãy quyết.');
  assert.equal(fitKept(inside), true, 'bộ săn "chỉ gói vừa sức" vẫn báo gói này');
  // Có hợp đồng mà TÊN nói khoan phụt, đủ cỡ: vừa sức, và đem đúng hợp đồng đó ra so.
  const own7 = { contracts: [...OWN.contracts, { id: 'c7', name: 'Khoan phụt chống thấm đập Đạ Tô Tôn', workType: 'thuy-loi', price: T(7), year: 2023 }] }, real = fit(drill, own7);
  assert.deepEqual([real.state, real.part, real.text], ['vua', undefined, 'Vừa sức: mình có “Khoan phụt chống thấm đập Đạ Tô Tôn”, 7 tỷ (2023), bằng 57% giá gói.']);
  // Hợp đồng khoan phụt thật thì nhỏ (24%), hợp đồng hồ chứa có hạng mục khoan phụt thì to: nói cả hai, vẫn là sát ngưỡng.
  const own3 = { contracts: [...OWN.contracts, { id: 'c7', name: 'Khoan phụt chống thấm đập Đạ Tô Tôn', workType: 'thuy-loi', price: T(3), year: 2023 }] }, both = fit(drill, own3);
  assert.deepEqual([both.state, both.part, both.work.name], ['sat', true, HO.name]);
  assert.equal(both.text, 'Đúng loại việc (khoan phụt) mình có “Khoan phụt chống thấm đập Đạ Tô Tôn”, 3 tỷ (2023), bằng 24% giá gói. Còn “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024) thì bằng 98% giá gói, nhưng việc chính của hợp đồng đó là hồ chứa, khoan phụt chỉ là một phần trong đó: hồ sơ chỉ tính riêng phần khoan phụt thì có thể không đủ. Đọc Chương III rồi hãy quyết.');
  // Gói khoan phụt lớn: cả hợp đồng cũng chỉ bằng 30%, là lớn hơn sức, và câu báo nói rõ khoan phụt chỉ là phần việc trong hợp đồng đem ra so.
  const far = fit({ ...drill, price: T(40) }); assert.deepEqual([far.state, far.part, far.share], ['lon', true, 60]);
  assert.equal(far.text, 'Lớn hơn sức một mình: hợp đồng có phần việc khoan phụt lớn nhất của mình là “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 30% giá gói. Đi liên danh thì nhận được tới khoảng 60% gói.');
  // Phần việc thì nhỏ, hợp đồng khác loại việc thì đủ cỡ: câu mở nói về phần việc, rồi mới tới hợp đồng khác loại.
  const big = { id: 'c6', name: 'Nâng cấp hồ chứa nước Đạ Quyn', workType: 'thuy-loi', price: T(45), doneDate: '2025-05-20' }, wide = fit({ ...drill, price: T(100) }, { contracts: [...OWN.contracts, big] });
  assert.deepEqual([wide.state, wide.other, wide.work.name], ['sat', true, big.name]);
  assert.equal(wide.text, 'Hợp đồng có phần việc khoan phụt lớn nhất của mình là “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 12% giá gói. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ (5/2025), bằng 45% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.');
  // Gói rất lớn, mình còn có hợp đồng khác loại việc to hơn: mốc tính phần liên danh vẫn là hợp đồng có phần việc đó, không phải hợp đồng to nhất.
  const huge = fit({ ...drill, price: T(200) }, { contracts: [...OWN.contracts, big] }); assert.deepEqual([huge.state, huge.work.name, huge.share, huge.part, huge.other], ['lon', HO.name, 12, true, true]);
  // HỒ CHỨA VÀ ĐẬP là một loại việc (đập là thân của hồ): gói đập so được với hợp đồng hồ chứa, kể cả khi hợp đồng không ghi chữ "đập" ở đâu.
  const dam = { name: 'Gói thầu số 01: Sửa chữa đập dâng Đạ Kho', project: '', price: T(10) };
  assert.equal(fit(dam).text, 'Vừa sức: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 120% giá gói.'); assert.equal(fit(dam, { contracts: [big] }).state, 'vua');
  assert.equal(fit({ name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', price: T(10) }, { contracts: [{ id: 'd1', name: 'Sửa chữa đập dâng Đạ Kho', workType: 'thuy-loi', price: T(6), year: 2024 }] }).state, 'vua', 'và ngược lại');
  // Hợp đồng KHOAN PHỤT trên một con đập không phải hợp đồng đập: gặp gói đập thì là khác loại việc.
  const onlyDrill = { contracts: [{ id: 'c7', name: 'Khoan phụt chống thấm đập Đạ Tô Tôn', workType: 'thuy-loi', price: T(7), year: 2023 }] }, other = fit(dam, onlyDrill);
  assert.deepEqual([other.state, other.other], ['sat', true]); assert.equal(other.text, 'Chưa có hợp đồng đúng loại việc (đập). Khác loại việc nhưng cùng nhóm thủy lợi thì có “Khoan phụt chống thấm đập Đạ Tô Tôn”, 7 tỷ (2023), bằng 70% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.');
  assert.deepEqual(capacityOf(onlyDrill, { now: NOW }).groups.map((one) => [one.id, one.best?.name || '']), [['chong-tham', 'Khoan phụt chống thấm đập Đạ Tô Tôn']], 'bảng sức chỉ có dòng khoan phụt, không có dòng đập');
  // NƠI LÀM KHÔNG PHẢI LOẠI VIỆC. Hợp đồng "Kè bảo vệ bờ hồ…" là hợp đồng kè: gặp gói hồ chứa thì là khác loại việc, và bảng sức chỉ có dòng kè.
  const lakeBank = { contracts: [{ id: 'k1', name: 'Kè bảo vệ bờ hồ Xuân Hương', workType: 'thuy-loi', price: T(20), doneDate: '2024-03-01' }] };
  const viaBank = fit({ name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', price: T(30) }, lakeBank); assert.deepEqual([viaBank.state, viaBank.other], ['sat', true]);
  assert.equal(viaBank.text, 'Chưa có hợp đồng đúng loại việc (hồ chứa). Khác loại việc nhưng cùng nhóm thủy lợi thì có “Kè bảo vệ bờ hồ Xuân Hương”, 20 tỷ (3/2024), bằng 66% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.');
  assert.deepEqual(capacityOf(lakeBank, { now: NOW }).groups.map((one) => one.id), ['ke']);
  // Gói cống lấy nước của một hồ là gói CỐNG. Hợp đồng hồ chứa không ghi cống ở đâu thì là khác loại việc; có ghi cống ở ô Hạng mục chính thì cống là một phần việc trong đó.
  const sluice = { name: 'Thay thế cống lấy nước hồ Cây Dầu', project: '', price: T(7.9) };
  assert.equal(fit(sluice).text, 'Chưa có hợp đồng đúng loại việc (cống). Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 151% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.');
  const withSluice = fit(sluice, { contracts: [{ ...HO, works: 'Đập đất, tràn xả lũ, cống lấy nước' }] }); assert.deepEqual([withSluice.state, withSluice.part], ['sat', true]);
  assert.equal(withSluice.text, 'Mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 151% giá gói, nhưng việc chính của hợp đồng đó là hồ chứa, cống chỉ là một phần trong đó: hồ sơ chỉ tính riêng phần cống thì có thể không đủ. Đọc Chương III rồi hãy quyết.');
  assert.equal(fit(sluice, { contracts: [{ id: 's1', name: 'Cống tiêu Đạ Mí', workType: 'thuy-loi', price: T(5), doneDate: '2024-03-01' }] }).text, 'Vừa sức: mình có “Cống tiêu Đạ Mí”, 5 tỷ (3/2024), bằng 63% giá gói.', 'có hợp đồng cống thật thì vừa sức');
  // Tên hợp đồng không nói loại việc nào: ô Hạng mục chính chính là lời tả hợp đồng, nên là việc chính.
  const plain = { contracts: [{ id: 'y', name: 'Gói thầu số 5: Thi công xây dựng', workType: 'thuy-loi', works: 'Kênh bê tông dài 3,2 km, cống qua đường', price: T(8), doneDate: '2024-03-01' }] };
  assert.equal(fit({ name: 'Kênh tưới khu số 5', project: '', price: T(10) }, plain).text, 'Vừa sức: mình có “Gói thầu số 5: Thi công xây dựng”, 8 tỷ (3/2024), bằng 80% giá gói.');
  assert.deepEqual(capacityOf(plain, { now: NOW }).groups.map((one) => [one.id, one.best?.name ? 1 : 0, one.part ? 1 : 0]), [['kenh', 1, 0], ['cong', 1, 0]]);
  // Tên và hạng mục đều không nói loại việc, nhưng người dùng đã chọn Loại công trình là Kè bờ: đó là hợp đồng kè. Tên đã nói loại việc khác thì theo tên.
  const typed = { contracts: [{ id: 'z', name: 'Gói thầu số 7: Thi công xây dựng', workType: 'ke-bo', price: T(8), doneDate: '2024-03-01' }] }, bank = { name: 'Gói thầu số 03: Thi công xây dựng', project: 'Kè chống sạt lở suối Đạ Lây', price: T(10) };
  assert.equal(fit(bank, typed).text, 'Vừa sức: mình có “Gói thầu số 7: Thi công xây dựng”, 8 tỷ (3/2024), bằng 80% giá gói.'); assert.deepEqual(capacityOf(typed, { now: NOW }).groups.map((one) => one.id), ['ke']);
  assert.equal(fit(bank, { contracts: [{ ...typed.contracts[0], name: 'Kiên cố hoá kênh N5' }] }).state, 'sat', 'tên nói kênh thì là hợp đồng kênh, dù loại chọn là Kè bờ');
  // GÓI ĐÃ TRÚNG TRÊN e-GP: loại việc lấy theo tên gói trước. Gói kênh của một dự án hồ chứa là hợp đồng kênh, không phải hợp đồng hồ chứa.
  const won = { rows: [{ no: 'IB9', name: 'Gói thầu số 09: Xây lắp hệ thống kênh', project: 'Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', value: T(30), at: '2025-05-20', joint: false }] };
  assert.equal(fit({ name: 'Kênh tưới khu số 5', project: '', price: T(20) }, won).state, 'vua');
  const lake = fit({ name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', price: T(20) }, won); assert.deepEqual([lake.state, lake.other], ['sat', true]); assert.match(lake.text, /^Chưa có hợp đồng đúng loại việc \(hồ chứa\)\. Khác loại việc nhưng cùng nhóm thủy lợi thì có /);
  assert.deepEqual(capacityOf(won, { now: NOW }).groups.map((one) => one.id), ['kenh'], 'bảng sức: chỉ có dòng kênh mương');
  // Danh sách công trình đã xếp loại việc sẵn (fitWorks) cho cùng kết quả với việc để hàm tự xếp.
  assert.deepEqual(fitOf(drill, OWN, { now: NOW, works: fitWorks(OWN) }), inside);
});
test('không biết thì nói không biết: chưa khai gì, tên gói không nói loại công trình, chưa rõ giá, chỉ có hợp đồng liên danh chưa khai phần mình; các gói này không bị bộ săn bỏ đi', () => {
  const pack = { name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', price: T(38.4) };
  const none = fit(pack, { contracts: [], rows: [] }); assert.deepEqual([none.state, none.mark, none.text], ['chua-khai', 'ℹ️', 'Chưa khai hợp đồng tương tự nào để so. Khai ở trang Năng lực công ty › Hợp đồng tương tự.']); assert.equal(fit(pack, {}).state, 'chua-khai'); assert.equal(fitOf(pack, undefined, { now: NOW }).state, 'chua-khai'); assert.equal(fitOf(pack).state, 'chua-khai');
  const vague = fit({ name: 'Gói thầu số 2: Thi công xây dựng', project: '', price: T(5) }); assert.deepEqual([vague.state, vague.text], ['chua-ro', 'Tên gói và tên dự án không nói rõ loại công trình: chưa so được với hợp đồng của mình.']);
  const free = fit({ ...pack, price: 0 }); assert.deepEqual([free.state, free.text], ['chua-gia', 'Chưa rõ giá gói. Hợp đồng hồ chứa lớn nhất của mình: “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024).']); assert.equal(fit({ ...pack, price: null }).state, 'chua-gia'); assert.equal(fit({ ...pack, price: 'x' }).state, 'chua-gia');
  const joint = fit(pack, { contracts: [{ ...HO, role: 'lien-danh' }] }); assert.deepEqual([joint.state, joint.mark, joint.text], ['lien-danh', '🤝', 'Mình chỉ có hợp đồng thủy lợi làm liên danh mà chưa khai phần mình làm: chưa so được cỡ gói.']);
  for (const state of ['vua', 'sat', 'chua-gia', 'chua-ro', 'chua-khai', 'lien-danh']) assert.equal(fitKept({ state }), true, state);
  for (const state of ['lon', 'khac', 'cu']) assert.equal(fitKept({ state }), false, state);
  assert.equal(fitKept(null), true, 'gói chưa được chấm (đã mở thầu) thì không phải việc của bộ lọc này'); assert.deepEqual(Object.keys(FIT_STATE).sort(), ['chua-gia', 'chua-khai', 'chua-ro', 'cu', 'khac', 'lien-danh', 'lon', 'sat', 'vua']);
});
test('khác nhóm công trình thì là khác loại; hợp đồng đều quá 5 năm thì nói là đã cũ; mốc 5 năm đếm lùi từ năm đóng thầu của gói', () => {
  const school = fit({ name: 'Gói thầu số 1: Thi công xây dựng', project: 'Xây dựng trường tiểu học Kim Đồng', price: T(6) }); assert.deepEqual([school.state, school.mark, school.text], ['khac', '↔️', 'Khác loại: gói thuộc nhóm dân dụng, mình chưa có công trình nhóm này trong danh sách.']);
  const old = fit({ name: 'Kênh tưới khu số 5', project: '', price: T(5) }, { contracts: [KENH] }); assert.deepEqual([old.state, old.mark, old.text, old.work.name], ['cu', '⏳', 'Hợp đồng thủy lợi của mình đều xong trước 2021, nhiều hồ sơ không còn tính. Lớn nhất “Kiên cố hoá kênh N2 xã Tân Lập”, 7,2 tỷ (2019).', KENH.name]);
  // Hợp đồng xong 30/06/2021. Gói đóng thầu trong năm 2026 thì còn tính (từ 01/01/2021); gói đóng thầu tháng 1/2027 thì mốc là 01/01/2022, hết tính.
  const mine = { contracts: [{ ...HO, doneDate: '2021-06-30' }] }, pack = { name: 'Gói thầu số 01: Thi công xây dựng', project: 'Sửa chữa hồ chứa nước Lộc Thắng', price: T(5) };
  assert.equal(fit(pack, mine).state, 'vua'); assert.equal(fit({ ...pack, closeDate: '2026-12-30T02:00:00Z' }, mine).state, 'vua');
  const late = fit({ ...pack, closeDate: '2027-01-15T02:00:00Z' }, mine); assert.equal(late.state, 'cu'); assert.match(late.text, /đều xong trước 2022/);
  assert.equal(fit({ ...pack, closeDate: '2025-01-15T02:00:00Z' }, mine).state, 'vua', 'ngày đóng thầu đã qua thì tính theo hôm nay');
  // Hợp đồng chỉ khai năm: coi như xong cuối năm đó. Hợp đồng không khai năm nào: không biết thì không loại.
  assert.equal(fit(pack, { contracts: [{ ...HO, doneDate: '', year: 2021 }] }).state, 'vua'); assert.equal(fit(pack, { contracts: [{ ...HO, doneDate: '', year: 2020 }] }).state, 'cu'); assert.equal(fit(pack, { contracts: [{ ...HO, doneDate: '', year: 0 }] }).state, 'vua');
  assert.match(fit(pack, { contracts: [{ ...HO, doneDate: '', year: 2021 }] }).text, /12 tỷ \(2021\)/, 'chỉ khai năm thì ghi năm, không bịa ra tháng');
});
test('gói đã trúng trên e-GP cũng được đem ra so; gói đã mở thầu thì không chấm; gói đã đọc Chương III thì theo kết luận của hồ sơ chứ không theo ước lượng', () => {
  const won = { rows: [{ no: 'IB2600000001', name: 'Gói thầu số 2: Thi công xây dựng', project: 'Nâng cấp hồ chứa nước Đạ Quyn', value: T(45), at: '2025-05-20', joint: false }], contracts: [] };
  assert.equal(fit({ name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', price: T(38.4) }, won).text, 'Vừa sức: mình có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ (5/2025), bằng 117% giá gói.');
  const packs = fitPacks([{ id: 'a', side: 'chua', name: 'Gói thầu số 01: Thi công xây dựng', project: 'Sửa chữa hồ chứa nước Lộc Thắng', price: T(4.85) }, { id: 'b', side: 'da', name: 'Gói thầu số 08', project: 'Hồ chứa nước Sông Lúa', price: T(61.7) }, { id: 'c', side: '', name: 'Gói thầu số 04', project: 'Hồ chứa nước Tân Hòa', price: T(38.4) }], OWN, { now: NOW });
  assert.deepEqual(packs.map((pack) => pack.fit?.state || ''), ['vua', '', 'lon']); assert.deepEqual(fitPacks(null, OWN), []);
  for (const [title, state] of [['Công ty mình đủ về giá trị và loại công trình', 'vua'], ['Gói này không đòi hợp đồng tương tự', 'vua'], ['Có thể đủ, phải xem lại hợp đồng của mình', 'sat'], ['Đủ hợp đồng tương tự, còn vướng tài chính', 'sat'], ['Dự một mình chưa đủ hợp đồng tương tự', 'lon'], ['Khác nghề: gói đòi công trình giao thông', 'khac']]) {
    const got = fitFromAsks({ title }); assert.deepEqual([got.state, got.read, got.text], [state, true, `Theo Chương III đã đọc: ${title}.`], title);
  }
  assert.equal(fitFromAsks({ title: '' }), null); assert.equal(fitFromAsks(null), null); assert.equal(fitFromAsks({ title: 'Chưa có số liệu công ty mình để so' }), null, 'hồ sơ đã đọc mà chưa so được thì vẫn dùng ước lượng');
  // Ước lượng nói "vừa sức" nhưng Chương III đã đọc nói "chưa đủ": theo Chương III, và bộ săn "chỉ gói vừa sức" không báo gói đó nữa.
  const read = { ...packs[0], asks: { title: 'Dự một mình chưa đủ hợp đồng tương tự' } }; assert.equal(fitFor(read).state, 'lon'); assert.equal(fitKept(fitFor(read)), false); assert.equal(fitFor(packs[0]).state, 'vua'); assert.equal(fitFor(packs[1]), null); assert.equal(fitFor(null), null);
  assert.equal(fitLine(packs[0]), '🎯 Vừa sức: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 247% giá gói.'); assert.equal(fitLine(packs[1]), ''); assert.equal(fitLine(read), '🤝 Theo Chương III đã đọc: Dự một mình chưa đủ hợp đồng tương tự.');
});
test('câu "không báo N gói" nói rõ vì sao: lớn hơn sức, khác loại công trình, hay hợp đồng của mình đã quá hạn tính', () => {
  assert.equal(skipText({ skipped: 2, why: { lon: 2 } }), '2 gói chưa mở lớn hơn sức một mình'); assert.equal(skipText({ skipped: 1, why: { khac: 1 } }), '1 gói chưa mở khác loại công trình'); assert.equal(skipText({ skipped: 3, why: { cu: 3 } }), '3 gói chưa mở mình chỉ còn hợp đồng đã quá hạn tính');
  assert.equal(skipText({ skipped: 6, why: { lon: 3, khac: 2, cu: 1 } }), '6 gói chưa mở (3 lớn hơn sức một mình, 2 khác loại công trình, 1 mình chỉ còn hợp đồng đã quá hạn tính)');
  assert.equal(skipText({ skipped: 4, why: {} }), '4 gói chưa mở'); assert.equal(skipText({ skipped: 4 }), '4 gói chưa mở'); assert.equal(skipText({ skipped: 5, why: { lon: 2, la: 3 } }), '5 gói chưa mở (2 lớn hơn sức một mình)');
  for (const none of [null, undefined, {}, { skipped: 0, why: { lon: 0 } }]) assert.equal(skipText(none), '');
});

/* ------------------------------------------------------------------ nên tự tìm bằng từ nào --- */
test('cụm để tự tìm rút từ tên và hạng mục chính của hợp đồng, cụm gọi đúng loại việc đứng trước, "thủy lợi" đứng sau; bốn cụm một bộ săn, các bộ lệch nhau 15 phút', () => {
  assert.deepEqual(huntWords(OWN.contracts), [{ phrase: 'đập', count: 1, value: T(12) }, { phrase: 'hồ chứa', count: 1, value: T(12) }, { phrase: 'khoan phụt', count: 1, value: T(12) }, { phrase: 'trạm bơm', count: 1, value: T(8) }, { phrase: 'kênh mương', count: 1, value: T(7.2) },
    { phrase: 'kè', count: 1, value: T(5.64) }, { phrase: 'đường giao thông', count: 1, value: T(4.1) }, { phrase: 'thủy lợi', count: 3, value: T(12) }]);
  // Loại việc làm nhiều lần đứng trước loại làm một lần, dù giá trị nhỏ hơn.
  assert.deepEqual(huntWords([HO, { name: 'Kè suối Đạ Tẻh', price: T(2) }, { name: 'Kè suối Đạ Nhar', price: T(3) }]).map((one) => `${one.phrase}:${one.count}`), ['kè:2', 'đập:1', 'hồ chứa:1', 'khoan phụt:1', 'thủy lợi:1']);
  // Hợp đồng chọn loại Thủy lợi mà tên không có từ nào: vẫn tìm được bằng chữ "thủy lợi". Tên đã có chữ đó thì không đếm hai lần.
  assert.deepEqual(huntWords([{ name: 'Gói thầu số 3: Thi công xây dựng', workType: 'thuy-loi', price: T(5) }]), [{ phrase: 'thủy lợi', count: 1, value: T(5) }]); assert.deepEqual(huntWords([{ name: 'Công trình thủy lợi Ia Mơr', workType: 'thuy-loi', price: T(5) }]), [{ phrase: 'thủy lợi', count: 1, value: T(5) }]);
  assert.deepEqual(huntWords([{ name: 'Gói thầu số 3: Thi công xây dựng', price: T(5) }, null, {}, { name: '' }]), []); assert.deepEqual(huntWords(), []);
  // Cụm để tìm xếp loại việc đúng như khi chấm gói: hồ chỉ là nơi làm thì không thành cụm "hồ chứa"; "đường tràn xả lũ" không thành "đường giao thông"; đã chọn loại Kè bờ thì có cụm "kè".
  assert.deepEqual(huntWords([{ name: 'Kè bảo vệ bờ hồ Xuân Hương', price: T(20) }, { name: 'Thay thế cống lấy nước hồ Cây Dầu', price: T(7.9) }]).map((one) => one.phrase), ['kè', 'cống']);
  assert.deepEqual(huntWords([{ name: 'Sửa chữa đường tràn xả lũ hồ Đạ Tẻh', workType: 'thuy-loi', price: T(9) }]).map((one) => one.phrase), ['đập', 'hồ chứa', 'thủy lợi']);
  assert.deepEqual(huntWords([{ name: 'Gói thầu số 7: Thi công xây dựng', workType: 'ke-bo', price: T(8) }]).map((one) => one.phrase), ['kè']);
  assert.deepEqual(huntProvinces(OWN.contracts), ['Lâm Đồng', 'Đắk Lắk']); assert.deepEqual(huntProvinces([{ province: 'Tỉnh Lâm Đồng' }, { province: 'lâm đồng' }, { province: 'TP. Đà Nẵng' }, { province: 'Thành phố Huế' }, { province: '' }, {}]), ['lâm đồng', 'Đà Nẵng', 'Huế']);
  const plan = suggestHunts(OWN.contracts, { time: '06:10' });
  assert.deepEqual(plan.hunts, [
    { name: 'Hợp năng lực: đập, hồ chứa, khoan phụt, trạm bơm', kind: 'words', enabled: true, telegram: true, times: ['06:10'], fit: 'vua', criteria: { keyword: 'đập, hồ chứa, khoan phụt, trạm bơm', province: 'Lâm Đồng, Đắk Lắk', category: 'XL', days: 365, side: 'chua' } },
    { name: 'Hợp năng lực: kênh mương, kè, đường giao thông, thủy lợi', kind: 'words', enabled: true, telegram: true, times: ['06:25'], fit: 'vua', criteria: { keyword: 'kênh mương, kè, đường giao thông, thủy lợi', province: 'Lâm Đồng, Đắk Lắk', category: 'XL', days: 365, side: 'chua' } }]);
  assert.deepEqual(plan.left, []); assert.deepEqual(plan.provinces, ['Lâm Đồng', 'Đắk Lắk']); assert.equal(plan.words.length, 8);
  // Người dùng chọn tỉnh, chế độ, giờ; giờ sai dạng thì về 06:05; giờ gần nửa đêm thì quay vòng.
  const mine = suggestHunts(OWN.contracts, { province: ' Lâm Đồng ', time: '23:50', fit: 'ghi', telegram: false }); assert.deepEqual(mine.hunts.map((hunt) => [hunt.times[0], hunt.fit, hunt.telegram, hunt.criteria.province]), [['23:50', 'ghi', false, 'Lâm Đồng'], ['00:05', 'ghi', false, 'Lâm Đồng']]);
  assert.deepEqual(suggestHunts(OWN.contracts, { time: '25:99' }).hunts.map((hunt) => hunt.times[0]), ['06:05', '06:20']); assert.equal(suggestHunts(OWN.contracts, { fit: 'lạ' }).hunts[0].fit, 'ghi', 'chế độ lạ thì chỉ ghi mức hợp, không âm thầm lọc gói');
  // Nhiều loại việc quá: tối đa ba bộ, cụm còn lại được nói ra.
  const wide = suggestHunts([{ name: 'Hồ chứa, đập, kè, kênh mương, cống, trạm bơm, cấp nước, đê bao, nạo vét, đường giao thông, cầu dân sinh, thoát nước, trường học, trụ sở, chiếu sáng', price: TY }, { name: 'Khoan phụt chống thấm', price: TY }], { max: HUNT_SETS_MAX });
  assert.equal(wide.hunts.length, 3); assert.equal(wide.words.length, 16); assert.equal(wide.left.length, 4, String(wide.left)); assert.ok(wide.hunts.every((hunt) => hunt.criteria.keyword.split(', ').length === 4 && hunt.name.length <= 70));
  assert.deepEqual(suggestHunts([]).hunts, []); assert.deepEqual(suggestHunts([{ name: 'Gói thầu số 3: Thi công xây dựng' }]).hunts, [], 'không rút được cụm nào thì không bịa ra bộ săn');
  // Mỗi bộ săn gợi ý đi qua bộ soát của trang Bộ săn mà không bị sửa gì.
  for (const hunt of plan.hunts) { const ok = validateHunt(hunt); assert.equal(ok.ok, true, ok.message); assert.deepEqual([ok.hunt.fit, ok.hunt.criteria.keyword, ok.hunt.criteria.side], [hunt.fit, hunt.criteria.keyword, 'chua']); }
});

/* ------------------------------------------------------------------ bộ săn có thêm lựa chọn xét năng lực --- */
test('bộ săn theo từ có ba lựa chọn xét năng lực; loại bộ săn khác không có; bật "chỉ gói vừa sức" là đổi tập gói nên sổ đã báo tính lại, còn "ghi mức hợp" thì không', () => {
  assert.deepEqual(HUNT_FITS.map((one) => one.value), ['', 'ghi', 'vua']); assert.deepEqual(['', 'ghi', 'vua', 'x', null, undefined, 1].map(fitMode), ['', 'ghi', 'vua', '', '', '', '']);
  const base = { name: 'Hồ chứa Lâm Đồng', kind: 'words', enabled: true, telegram: true, times: ['06:30'], criteria: { keyword: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, side: 'chua' } };
  assert.equal(validateHunt({ ...base, fit: 'vua' }).hunt.fit, 'vua'); assert.equal(validateHunt({ ...base, fit: 'ghi' }).hunt.fit, 'ghi'); assert.equal(validateHunt(base).hunt.fit, ''); assert.equal(validateHunt({ ...base, fit: 'tất cả' }).hunt.fit, '');
  const tbmt = validateHunt({ name: 'TBMT hồ chứa', kind: 'tbmt', enabled: true, times: ['06:30'], fit: 'vua', criteria: { keyword: 'hồ chứa' } }); assert.equal(tbmt.ok, true, tbmt.message); assert.equal(tbmt.hunt.fit, '');
  assert.match(huntLabel(validateHunt({ ...base, fit: 'vua' }).hunt), /· chỉ gói chưa mở thầu · chỉ gói vừa sức công ty$/); assert.match(huntLabel(validateHunt({ ...base, fit: 'ghi' }).hunt), /· ghi mức hợp năng lực$/); assert.doesNotMatch(huntLabel(validateHunt(base).hunt), /năng lực|vừa sức/);
  const plain = validateHunt(base).hunt, old = { ...plain }; delete old.fit;
  assert.equal(signatureOf(old), signatureOf(plain), 'bộ săn lưu từ bản trước (chưa có trường fit) giữ nguyên chữ ký: không bị coi là bộ săn mới, không gửi lại tin "Đã bật tự tìm"');
  assert.equal(signatureOf({ ...plain, fit: 'ghi' }), signatureOf(plain)); assert.notEqual(signatureOf({ ...plain, fit: 'vua' }), signatureOf(plain));
});
test('thẻ gói trong tin Telegram có một dòng mức hợp; gói đã có kết luận Chương III thì không lặp thêm dòng ước lượng; chữ lạ trong tên hợp đồng không phá được định dạng tin', () => {
  const pack = { id: 'p1', name: 'Gói thầu số 01: Thi công xây dựng công trình', project: 'Sửa chữa hồ chứa nước Lộc Thắng', price: T(4.85), stage: 'SOON', side: 'chua', sure: true, location: 'Xã Bảo Lâm 1, Lâm Đồng', investor: 'Ủy ban nhân dân xã Bảo Lâm 1', planNo: 'PL2600110004' };
  const [judged] = fitPacks([pack], OWN, { now: NOW }), card = packCard(judged, { now: NOW, index: 1 });
  assert.match(card, /\n🎯 Vừa sức: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/2024\), bằng 247% giá gói\.\nỦy ban nhân dân xã Bảo Lâm 1\n/); assert.doesNotMatch(packCard(pack, { now: NOW }), /Vừa sức|mình có/);
  assert.doesNotMatch(packCard({ ...judged, asks: { title: 'Dự một mình chưa đủ hợp đồng tương tự', similar: '1 công trình thủy lợi, từ 2,4 tỷ' } }, { now: NOW }), /Vừa sức/);
  const [evil] = fitPacks([pack], { contracts: [{ ...HO, name: 'Hồ chứa <b>Suối</b> & "Đá" <a href="https://x.example">bấm</a>' }] }, { now: NOW }), html = packCard(evil, { now: NOW });
  assert.match(html, /mình có “Hồ chứa &lt;b&gt;Suối&lt;\/b&gt; &amp; &quot;Đá&quot; &lt;a href=&quot;https:\/\/x\.example&quot;&gt;bấm&lt;\/a&gt;”/); assert.doesNotMatch(html, /<a href="https:\/\/x\.example">|<b>Suối<\/b>/);
  // Câu chú thích cuối tin.
  assert.equal(fitNote(null), ''); assert.equal(fitNote({ mode: 'ghi', none: false, skipped: 0 }), 'Mỗi gói chưa mở có một dòng mức hợp, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ.');
  assert.equal(fitNote({ mode: 'vua', none: false, skipped: 0 }), 'Chỉ báo gói vừa sức hoặc sát ngưỡng, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ.');
  assert.equal(fitNote({ mode: 'vua', none: false, skipped: 3, why: { lon: 2, khac: 1 } }), 'Chỉ báo gói vừa sức hoặc sát ngưỡng, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ. Không báo 3 gói chưa mở (2 lớn hơn sức một mình, 1 khác loại công trình); xem đủ ở trang Tìm theo từ gợi ý.');
  assert.equal(fitNote({ mode: 'vua', none: true, skipped: 0 }), 'Bộ săn này xét năng lực công ty nhưng chưa có hợp đồng tương tự nào được khai, nên chưa chấm được mức hợp. Khai ở trang Năng lực công ty › Hợp đồng tương tự.');
  const hunt = { id: 'h1', name: 'Hợp năng lực: hồ chứa', kind: 'words', times: ['06:10'], fit: 'vua', criteria: { keyword: 'hồ chứa', province: 'Lâm Đồng', side: 'chua' } };
  const first = huntMessages({ hunt, news: [], first: true, packs: [judged], now: NOW, fit: { mode: 'vua', none: false, skipped: 2, why: { lon: 2 } } }).join('\n');
  assert.match(first, /^✅ <b>Đã bật tự tìm: Hợp năng lực: hồ chứa<\/b>/); assert.match(first, /\n\n<i>Chỉ báo gói vừa sức hoặc sát ngưỡng, [^<]*Không báo 2 gói chưa mở lớn hơn sức một mình; xem đủ ở trang Tìm theo từ gợi ý\.<\/i>$/);
  assert.doesNotMatch(huntMessages({ hunt: { ...hunt, fit: '' }, news: [], first: true, packs: [pack], now: NOW, fit: null }).join('\n'), /ước lượng|mức hợp|vừa sức|mình có/i, 'bộ săn không xét năng lực thì tin y như trước');
});

test('thẻ gói ở trang Tìm theo từ gợi ý có một dòng mức hợp ghi rõ là ước lượng; gói đã đọc Chương III thì không hiện thêm ước lượng; chỉ hiện khi có điều để nói', () => {
  const at = (days) => new Date(NOW + days * 86_400_000).toISOString();
  const pack = { id: 'TB:IB2600000001', key: 'IB2600000001::00', name: 'Gói thầu số 04: Thi công xây dựng', project: 'Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', projectId: 'da-1', siblings: 0, investor: 'Ban Quản lý dự án thủy lợi An Bình', location: 'Xã Đức Trọng - Tỉnh Lâm Đồng', planNo: 'PL2600000001', decisionDate: at(-40), tender: {},
    notifyNo: 'IB2600000001', url: 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection?id=1', stage: 'OPEN', side: 'chua', sure: true, priceHow: '', opened: false, price: T(38.4), winner: '', winnerCodes: [], winningPrice: null, cut: null, bidders: 0, closeDate: at(6), publicDate: at(-10), awardDate: null, work: true, relevance: { tier: 5, share: 1, phrase: 'hồ chứa' } };
  const works = fitWorks(OWN), fitOfPack = (one) => fitOf(one, OWN, { now: NOW, works }), base = { words: ['hồ chứa'], now: NOW, followed: new Set() };
  assert.deepEqual(fitOfPack(pack), fit(pack), 'chấm với danh sách công trình tính sẵn cho ra đúng như chấm thẳng');
  const html = packageCard(pack, { ...base, fit: fitOfPack, needs: () => '<section class="nd" data-needs="IB2600000001" data-state="none"></section>' });
  assert.match(html, /<p class="pk-fit" data-tone="warn" data-fit="lon"><span class="pk-fit-mark" aria-hidden="true">🤝<\/span><span><span class="pk-fit-tag">Ước lượng<\/span> Lớn hơn sức một mình: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(6\/2024\), bằng 31% giá gói\. Đi liên danh thì nhận được tới khoảng 62% gói\.<\/span><\/p><section class="nd"/);
  // Gói đã đọc Chương III: khung bên dưới đã có kết luận của hồ sơ, không lặp thêm ước lượng.
  assert.doesNotMatch(packageCard(pack, { ...base, fit: fitOfPack, needs: () => '<section class="nd" data-needs="IB2600000001" data-state="read" data-tone="warn"></section>' }), /pk-fit/);
  // Trang không đưa hàm chấm (trang khác, hoặc công ty chưa khai gì) thì thẻ y như trước.
  assert.doesNotMatch(packageCard(pack, base), /pk-fit/); assert.doesNotMatch(packageCard(pack, { ...base, fit: () => null }), /pk-fit/);
  // Tên hợp đồng có ký tự lạ không chèn được thẻ vào trang.
  const evil = fitOf(pack, { contracts: [{ ...HO, price: T(45), name: 'Hồ chứa <img src=x onerror=alert(1)> "Đá"' }] }, { now: NOW }), shown = packageCard(pack, { ...base, fit: () => evil });
  assert.match(shown, /mình có “Hồ chứa &lt;img src=x onerror=alert\(1\)&gt; &quot;Đá&quot;”/); assert.doesNotMatch(shown, /<img src=x/);
  // Chỉ những trạng thái có điều để nói mới hiện trên từng thẻ; "chưa khai", "chưa rõ loại", "chưa rõ giá" thì không lặp lại ở mọi thẻ.
  assert.deepEqual(['vua', 'sat', 'lon', 'khac', 'cu', 'lien-danh', 'chua-gia', 'chua-ro', 'chua-khai'].map((state) => fitTold({ state })), [true, true, true, true, true, true, false, false, false]); assert.equal(fitTold(null), false);
});

/* ------------------------------------------------------------------ cấp công trình và liên danh khi so với Chương III --- */
const need = (value, more = {}) => ({ applies: true, similar: [{ count: 1, unit: 'công trình', structure: 'công trình thủy lợi', grade: { grade: 'III', rank: 3, up: true }, value, since: '2021-01-01', role: '', quote: 'câu trích', ...more }], finance: null, revenue: null, joint: 'phan-viec' });
const judge = (needs, contracts, price = T(22.5)) => judgeNeeds(needs, { price, own: { taxCode: '', read: false, rows: [], contracts, cash: 0, revenue: 0 }, now: NOW });
test('hợp đồng đã khai cấp: cấp bằng hoặc cao hơn cấp hồ sơ đòi thì tính và không còn phải nhắc đối chiếu cấp; cấp thấp hơn thì không tính, và nói rõ là vì cấp', () => {
  const high = judge(need(T(10)), [{ ...HO, grade: 'II' }]); assert.equal(high.verdict.id, 'du'); assert.equal(high.rows[0].text, 'Có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ, cấp II (6/2024), cần từ 10 tỷ.'); assert.doesNotMatch(high.verdict.text, /Cấp công trình e-GP không ghi/);
  assert.equal(judge(need(T(10)), [{ ...HO, grade: 'III' }]).verdict.id, 'du');
  // Không khai cấp: như các bản trước, vẫn tính và nhắc đối chiếu trong hợp đồng.
  const blank = judge(need(T(10)), [HO]); assert.equal(blank.verdict.id, 'du'); assert.match(blank.verdict.text, /Cấp công trình e-GP không ghi, anh đối chiếu trong hợp đồng\./);
  const low = judge(need(T(10)), [{ ...HO, grade: 'IV' }]); assert.equal(low.rows[0].state, 'thieu'); assert.equal(low.rows[0].text, 'Công trình thủy lợi của mình đều dưới cấp hồ sơ đòi (cấp III trở lên). Lớn nhất “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ, cấp IV (6/2024).');
  assert.equal(low.verdict.id, 'lien-danh', 'đúng nghề nhưng dưới cấp: không phải khác nghề');
  // Có hợp đồng đúng cấp nhưng nhỏ, và một hợp đồng dưới cấp đủ giá trị: nói thêm về hợp đồng dưới cấp đó.
  const mixed = judge(need(T(10)), [{ ...BOM, grade: 'III' }, { ...HO, grade: 'IV' }]); assert.equal(mixed.rows[0].text, 'Công trình thủy lợi lớn nhất của mình mới “Trạm bơm điện Phú Hội”, 8 tỷ, cấp III (9/2025), cần từ 10 tỷ. Có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ, cấp IV (6/2024) đủ giá trị nhưng hồ sơ đòi cấp III trở lên.');
  // Hồ sơ không đòi cấp thì cấp đã khai không ảnh hưởng gì.
  assert.equal(judge(need(T(10), { grade: null }), [{ ...HO, grade: 'IV' }]).verdict.id, 'du');
});
test('hai công trình cấp thấp hơn liền kề đủ giá trị: chỉ là "phải xem thêm", không kết luận là đủ; một công trình, hoặc thấp hơn hai cấp, thì vẫn là chưa đủ', () => {
  const two = judge(need(T(10)), [{ ...HO, grade: 'IV' }, { ...HO, id: 'c7', name: 'Nâng cấp hồ chứa nước Đạ Quyn', price: T(15), grade: 'IV', doneDate: '2025-05-20' }]);
  assert.equal(two.rows[0].state, 'xem'); assert.equal(two.rows[0].text, 'Chưa có công trình thủy lợi cấp III trở lên đủ giá trị, nhưng có 2 công trình cấp IV (thấp hơn liền kề) đủ giá trị, lớn nhất “Nâng cấp hồ chứa nước Đạ Quyn”, 15 tỷ, cấp IV (5/2025).');
  assert.equal(two.verdict.id, 'xem'); assert.match(two.verdict.text, /^Mẫu hồ sơ cho tính hai công trình cấp thấp hơn liền kề là một công trình tương tự khi mỗi công trình đạt mức giá trị hồ sơ ghi: đọc đúng câu đó trong Chương III của gói\./); assert.doesNotMatch(two.verdict.text, /Cấp công trình e-GP không ghi/);
  // Một trong hai công trình dưới mức giá trị: không đủ điều kiện, vẫn là chưa đủ.
  assert.equal(judge(need(T(10)), [{ ...HO, grade: 'IV' }, { ...BOM, grade: 'IV' }]).rows[0].state, 'thieu');
  // Hồ sơ đòi cấp II, mình có hai công trình cấp IV (thấp hơn hai cấp): không phải "liền kề".
  const far = judge(need(T(10), { grade: { grade: 'II', rank: 2, up: true } }), [{ ...HO, grade: 'IV' }, { ...HO, id: 'c7', name: 'Nâng cấp hồ chứa nước Đạ Quyn', price: T(15), grade: 'IV' }]); assert.equal(far.rows[0].state, 'thieu');
  // Hai công trình ấy mà một cái làm liên danh chưa khai phần mình, hoặc đã quá hạn tính: không tính.
  assert.equal(judge(need(T(10)), [{ ...HO, grade: 'IV' }, { ...HO, id: 'c7', name: 'Nâng cấp hồ chứa nước Đạ Quyn', price: T(15), grade: 'IV', role: 'lien-danh' }]).rows[0].state, 'thieu');
  assert.equal(judge(need(T(10)), [{ ...HO, grade: 'IV' }, { ...HO, id: 'c7', name: 'Nâng cấp hồ chứa nước Đạ Quyn', price: T(15), grade: 'IV', doneDate: '2020-05-20' }]).rows[0].state, 'thieu');
});
test('hợp đồng liên danh tự khai: đã ghi phần mình làm thì tính đúng phần đó; chưa ghi thì chỉ là "phải xem lại", không được coi là đủ', () => {
  const works = ownWorks({ contracts: [KE, { ...KE, id: 'c8', ownValue: 0 }, DUONG] });
  assert.deepEqual(works.map((one) => [one.no, one.value, one.joint, one.when, one.day, one.from]), [['c2', T(5.64), false, '2022-12-20', true, 'khai'], ['c8', T(9.4), true, '2022-12-20', true, 'khai'], ['c5', T(4.1), false, '2023-11-10', true, 'khai']]);
  const plain = { grade: null, structure: 'công trình kè' };
  assert.equal(judge(need(T(5), plain), [KE]).verdict.id, 'du'); assert.equal(judge(need(T(6), plain), [KE]).verdict.id, 'lien-danh', 'giá hợp đồng 9,4 tỷ nhưng phần mình chỉ 5,64 tỷ');
  const unsure = judge(need(T(6), plain), [{ ...KE, ownValue: 0 }]); assert.equal(unsure.rows[0].state, 'xem'); assert.match(unsure.rows[0].text, /nhưng là gói liên danh: chỉ tính phần công ty mình làm\.$/);
  // Loại công trình đã chọn giúp xếp nhóm khi tên không nói rõ; hạng mục chính cũng vậy.
  assert.deepEqual(ownWorks({ contracts: [{ id: 'x', name: 'Gói thầu số 3: Thi công xây dựng', workType: 'ha-tang', price: TY }, { id: 'y', name: 'Gói thầu số 5: Thi công xây dựng', works: 'Kênh bê tông dài 3,2 km', price: TY }, { id: 'z', name: 'Gói thầu số 7: Thi công xây dựng', price: TY }] }).map((one) => one.classes), [['hatang'], ['thuyloi'], []]);
});

/* ------------------------------------------------------------------ hợp đồng đang thi công --- */
const LAM = { id: 'c9', name: 'Trạm bơm điện Tân Hội', workType: 'thuy-loi', price: T(20), ongoing: true }, TRAM = { name: 'Gói thầu số 01: Xây lắp trạm bơm Đạ Kho', project: 'Trạm bơm Đạ Kho', price: T(30) };
const UNRIPE = 'Hồ sơ thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn: đọc Chương III rồi hãy quyết.';
test('hợp đồng CHƯA XONG không bao giờ cho ra "vừa sức": người khai ghi đang thi công, hoặc ngày hoàn thành còn ở sau ngày đóng thầu của gói; chỉ khai năm thì không coi là chưa xong', () => {
  const mine = (...more) => ({ contracts: [HO, BOM, ...more], rows: [] }), lead = 'Đúng loại việc (trạm bơm) mình có “Trạm bơm điện Phú Hội”, 8 tỷ (9/2025), bằng 26% giá gói.';
  // Trạm bơm 20 tỷ đang thi công bằng 66% giá gói: nếu đã xong thì là vừa sức. Chưa xong thì chỉ là sát ngưỡng, và câu báo nói rõ vì sao.
  const going = fit(TRAM, mine(LAM)); assert.deepEqual([going.state, going.soon, going.work.name, Math.floor(going.ratio * 100)], ['sat', true, LAM.name, 66]);
  assert.equal(going.text, `${lead} Còn “Trạm bơm điện Tân Hội”, 20 tỷ (đang thi công) thì bằng 66% giá gói, nhưng hợp đồng đó chưa xong. ${UNRIPE}`);
  assert.equal(fit(TRAM, mine({ ...LAM, ongoing: false, doneDate: '2026-11-30' })).state, 'vua', 'cùng hợp đồng đó, đã xong, thì vừa sức');
  // Ngày hoàn thành ở phía trước: chưa xong tính tới ngày đóng thầu của gói (gói chưa có ngày đóng thầu thì tính tới hôm nay).
  const later = { ...LAM, ongoing: false, doneDate: '2027-03-31' };
  assert.deepEqual([fit(TRAM, mine(later)).state, fit(TRAM, mine(later)).soon], ['sat', true]); assert.match(fit(TRAM, mine(later)).text, /“Trạm bơm điện Tân Hội”, 20 tỷ \(3\/2027\) thì bằng 66% giá gói, nhưng hợp đồng đó chưa xong\./);
  assert.equal(fit({ ...TRAM, closeDate: '2027-02-15T09:00:00+07:00' }, mine(later)).state, 'sat', 'đóng thầu trước ngày hoàn thành: vẫn chưa xong');
  assert.equal(fit({ ...TRAM, closeDate: '2027-04-15T09:00:00+07:00' }, mine(later)).state, 'vua', 'đóng thầu sau ngày hoàn thành: tới lúc đó hợp đồng đã xong');
  // Chỉ khai năm (2026) mà không khai ngày: không đủ căn cứ để nói là chưa xong.
  assert.equal(fit(TRAM, mine({ ...LAM, ongoing: false, year: 2026 })).state, 'vua');
  // Hợp đồng chưa xong mà nhỏ hơn hợp đồng đã xong thì không được nhắc tới; chưa đủ 40% thì cũng không cứu được gói.
  assert.equal(fit(TRAM, mine({ ...LAM, price: T(6) })).soon, undefined); assert.equal(fit({ ...TRAM, price: T(60) }, mine(LAM)).state, 'lon');
  // Hợp đồng chưa xong mà KHÁC loại việc với gói (kè 20 tỷ đang làm, gói trạm bơm) không được đem ra như thể đúng loại việc: câu báo vẫn là câu về hợp đồng đã xong.
  const kè = fit(TRAM, mine({ ...LAM, name: 'Kè chống sạt lở suối Đạ Lây', workType: 'ke-bo' })); assert.deepEqual([kè.state, kè.soon, kè.other, kè.work.name], ['sat', undefined, true, HO.name]);
  assert.equal(kè.text, `${lead} Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 40% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.`);
  // Hợp đồng đúng loại việc chưa xong và quá nhỏ; hồ chứa đã xong thì đủ cỡ: câu mở đầu nói đúng là "chưa xong", không nói "chưa có".
  assert.equal(fit({ ...TRAM, price: T(25) }, { contracts: [HO, { ...LAM, price: T(6) }], rows: [] }).text, 'Hợp đồng đúng loại việc (trạm bơm) của mình chưa xong. Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 48% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.');
  // Tên gói không nói loại việc: so trong cả nhóm, cũng chỉ lấy hợp đồng đã xong để kết luận.
  const vague = { name: 'Gói thầu số 3: Thi công xây dựng', project: 'Công trình thủy lợi Ia Mơr', price: T(40) }, loose = fit(vague, { contracts: [HO, LAM], rows: [] });
  assert.deepEqual([loose.state, loose.soon], ['sat', true]); assert.equal(loose.text, `Mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (6/2024), bằng 30% giá gói. Còn “Trạm bơm điện Tân Hội”, 20 tỷ (đang thi công) thì bằng 50% giá gói, nhưng hợp đồng đó chưa xong. ${UNRIPE}`);
  assert.equal(fit({ ...vague, price: T(20) }, { contracts: [HO, LAM], rows: [] }).state, 'vua', 'hồ chứa 12 tỷ đã xong bằng 60% giá gói');
});
test('còn trong hạn mà chỉ có hợp đồng chưa xong: đủ cỡ thì sát ngưỡng, không đủ thì lớn hơn sức; không bao giờ bị nói nhầm là "chỉ có hợp đồng liên danh" hay "đã cũ"', () => {
  const only = { contracts: [LAM], rows: [] }, enough = fit(TRAM, only);
  assert.deepEqual([enough.state, enough.soon, enough.other], ['sat', true, false]); assert.equal(enough.text, `Mình mới có hợp đồng chưa xong: “Trạm bơm điện Tân Hội”, 20 tỷ (đang thi công), bằng 66% giá gói. ${UNRIPE}`);
  const small = fit({ ...TRAM, price: T(80) }, only); assert.deepEqual([small.state, small.share, small.soon], ['lon', 50, true]);
  assert.equal(small.text, 'Lớn hơn sức một mình: hợp đồng thủy lợi lớn nhất của mình là “Trạm bơm điện Tân Hội”, 20 tỷ (đang thi công), bằng 25% giá gói, lại chưa xong. Đi liên danh thì nhận được tới khoảng 50% gói.');
  const other = fit({ name: 'Gói thầu số 02: Kiên cố hoá kênh N4', project: 'Kênh N4', price: T(10) }, only); assert.deepEqual([other.state, other.other], ['sat', true]);
  assert.equal(other.text, `Mình mới có hợp đồng chưa xong, lại khác loại việc với gói (kênh mương): “Trạm bơm điện Tân Hội”, 20 tỷ (đang thi công), bằng 200% giá gói. ${UNRIPE}`);
  const unpriced = fit({ ...TRAM, price: 0 }, only); assert.deepEqual([unpriced.state, unpriced.text], ['chua-gia', 'Chưa rõ giá gói. Hợp đồng thủy lợi lớn nhất của mình: “Trạm bơm điện Tân Hội”, 20 tỷ (đang thi công), chưa xong.']);
  // Hợp đồng đang làm ký từ 2019 (ô năm ghi 2019): đang làm thì chưa có ngày hoàn thành, không bị coi là hợp đồng đã cũ.
  assert.equal(fit(TRAM, { contracts: [{ ...LAM, year: 2019 }], rows: [] }).state, 'sat'); assert.deepEqual(ownWorks({ contracts: [{ ...LAM, year: 2019 }] }).map((one) => [one.when, one.open]), [['', true]]);
  // Bộ săn "chỉ gói vừa sức" vẫn giữ gói sát ngưỡng vì hợp đồng chưa xong: không biết chắc thì không bỏ.
  assert.equal(fitKept(enough), true); assert.equal(fitKept(small), false);
});
test('bảng sức của công ty: hợp đồng chưa xong không làm ra con số; loại việc mới có hợp đồng chưa xong thì nêu tên hợp đồng đó, hai cột số để trống', () => {
  const both = capacityOf({ contracts: [HO, BOM, LAM], rows: [] }, { now: NOW }), pump = both.groups.find((one) => one.id === 'tram-bom');
  assert.deepEqual([pump.best.name, pump.alone, pump.soon, pump.count], ['Trạm bơm điện Phú Hội', T(16), null, 2], 'đã có trạm bơm 8 tỷ xong rồi: con số theo hợp đồng đó, không theo hợp đồng 20 tỷ đang làm');
  assert.deepEqual([both.usable, both.classes[0].best.name, both.classes[0].alone], [2, HO.name, T(24)]);
  const only = capacityOf({ contracts: [LAM, { ...HO, doneDate: '2027-06-30' }], rows: [] }, { now: NOW });
  assert.deepEqual(only.groups.map((one) => [one.id, one.best, one.soon?.name, one.part?.name ?? null, one.alone, one.near, one.old]), [['tram-bom', null, LAM.name, null, 0, 0, null], ['ho-dap', null, HO.name, null, 0, 0, null], ['dap', null, HO.name, null, 0, 0, null], ['chong-tham', null, undefined, HO.name, 0, 0, null]]);
  assert.deepEqual([only.usable, only.classes.map((one) => [one.id, one.best, one.fresh])], [0, [['thuyloi', null, 0]]]);
  // Qua ngày hoàn thành thì hợp đồng đó được tính như mọi hợp đồng khác.
  assert.equal(capacityOf({ contracts: [{ ...HO, doneDate: '2027-06-30' }], rows: [] }, { now: Date.parse('2027-07-01T03:00:00Z') }).groups[0].best.name, HO.name);
});
test('so với Chương III đã đọc: hợp đồng đủ giá trị mà chưa xong thì chỉ là "phải xem thêm", không kết luận là đủ', () => {
  const plain = { grade: null };
  const going = judge(need(T(15), plain), [LAM]); assert.deepEqual([going.verdict.id, going.rows[0].state], ['xem', 'xem']); assert.match(going.verdict.text, /^Hợp đồng đủ lớn của mình thì chưa xong, nghiệm thu rồi mới được tính\./); assert.doesNotMatch(going.verdict.text, /mới trúng/); assert.equal(going.rows[0].text, 'Có “Trạm bơm điện Tân Hội”, 20 tỷ (đang thi công), đủ giá trị nhưng hợp đồng đó chưa xong: nghiệm thu rồi mới tính.');
  const later = judge(need(T(15), plain), [{ ...LAM, ongoing: false, doneDate: '2027-03-31' }]); assert.equal(later.rows[0].text, 'Có “Trạm bơm điện Tân Hội”, 20 tỷ (3/2027), đủ giá trị nhưng hợp đồng đó chưa xong: nghiệm thu rồi mới tính.');
  assert.equal(judge(need(T(15), plain), [{ ...LAM, ongoing: false, doneDate: '2026-11-30' }]).verdict.id, 'du'); assert.equal(judge(need(T(15), plain), [{ ...LAM, ongoing: false, year: 2026 }]).verdict.id, 'du', 'chỉ khai năm: không coi là chưa xong');
  // Có một hợp đồng đã xong đủ giá trị thì hợp đồng chưa xong (dù lớn hơn) không làm kết luận xấu đi.
  assert.equal(judge(need(T(10), plain), [HO, LAM]).verdict.id, 'du');
  // Hai công trình cấp thấp hơn liền kề: công trình chưa xong không được đếm.
  const two = [{ ...HO, grade: 'IV' }, { ...HO, id: 'c7', name: 'Nâng cấp hồ chứa nước Đạ Quyn', price: T(15), grade: 'IV', doneDate: '', ongoing: true }];
  assert.equal(judge(need(T(10)), two).rows[0].state, 'thieu');
});

/* ------------------------------------------------------------------ chạy nguyên phần nền --- */
const WARDS = { wardCatalog: Object.fromEntries(['68', '703', '720', '721'].map((code) => [code, { fetchedAt: new Date().toISOString(), rows: [] }])) };
const start = async ({ settings = {}, data = createGoiY({ history: true }) } = {}) => {
  const tg = createTelegram({ token: `${Math.floor(Math.random() * 1e9)}:T`, chats: ['555666777'] });
  const h = await background({ search: (query) => data.search(query), telegram: tg, initial: { ...WARDS, settings: { ...DEFAULT_SETTINGS, readOnlyMode: false, telegramEnabled: true, telegramBotToken: tg.token, telegramChatId: '555666777', ...settings } } });
  const idle = () => h.wait(() => !h.state.discover?.aside && !(h.state.telegramOutbox || []).length && !(h.state.hunts || []).some((one) => one.lastStatus === 'RUNNING'), 'bộ săn chạy xong');
  const run = async (name) => { const hunt = h.state.hunts.find((one) => one.name === name), before = tg.sent.length, reply = await h.send('RUN_HUNT', { id: hunt.id }); await idle(); return { reply, sent: tg.sent.slice(before), texts: tg.sent.slice(before).map((one) => one.text), hunt: h.state.hunts.find((one) => one.id === hunt.id) }; };
  return { h, tg, data, run };
};
/* Hợp đồng theo ngày hôm nay của máy chạy bài kiểm (e-GP giả đặt ngày theo hôm nay): xong cách đây chừng một, hai năm thì luôn còn trong thời hạn tính. */
const ago = (days) => new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10), monthOf = (day) => `${Number(day.slice(5, 7))}/${day.slice(0, 4)}`;
const DONE = ago(500), MINE = [{ name: HO.name, contractNo: '12/HĐ-XD', price: T(12), doneDate: DONE, works: HO.works, province: 'Lâm Đồng' }, { name: KE.name, contractNo: '07/HĐTC', price: T(9.4), role: 'lien-danh', ownValue: T(5.64), doneDate: ago(900), province: 'Lâm Đồng' }, { name: BOM.name, contractNo: '21/HĐXL', price: T(8), doneDate: ago(300), works: BOM.works, province: 'Lâm Đồng' }];

test('lệnh nạp bảng kê bị chặn khi đang ở chế độ chỉ xem; lệnh xuất thì không', async () => {
  const { h, tg } = await start({ settings: { readOnlyMode: true } });
  const blocked = await h.send('IMPORT_CONTRACTS', { contracts: MINE, mode: 'them' }); assert.equal(blocked.ok, false); assert.equal((h.state.pastContracts || []).length, 0);
  const out = await h.send('EXPORT_CONTRACTS_XLSX', { template: true }); assert.equal(out.ok, true, out.message); assert.equal(h.calls.downloads.at(-1).filename, 'GiaoSuCuiBap/Mau-ke-khai-hop-dong-tuong-tu.xlsx'); tg.close();
});
test('sửa một hợp đồng bằng ô gõ tay không làm mất trường mà trang không gửi (ghi chú, hạng mục nạp từ Excel); ô để trống thì vẫn là xoá', async () => {
  const { h, tg } = await start();
  await h.send('IMPORT_CONTRACTS', { contracts: [{ name: HO.name, contractNo: '12/HĐ-XD', price: T(12), doneDate: DONE, works: HO.works, note: 'đã có biên bản nghiệm thu', owner: 'Ban Quản lý dự án Bình An', grade: 'III' }], mode: 'them' });
  const [had] = h.state.pastContracts;
  // Trang của bản 4.33.0 (hoặc một trang chưa biết các trường mới) chỉ gửi năm trường: các trường còn lại của hợp đồng đang sửa phải còn nguyên.
  const old = await h.send('SAVE_CONTRACT', { id: had.id, name: HO.name, workType: 'thuy-loi', price: T(12.5), year: '', province: 'Lâm Đồng' }); assert.equal(old.ok, true, old.message); assert.equal(old.pastContracts.length, 1);
  const kept = old.pastContracts[0]; assert.deepEqual([kept.id, kept.price, kept.note, kept.works, kept.owner, kept.grade, kept.doneDate, kept.contractNo, kept.province], [had.id, T(12.5), 'đã có biên bản nghiệm thu', HO.works, 'Ban Quản lý dự án Bình An', 'III', DONE, '12/HĐ-XD', 'Lâm Đồng']);
  // Trang của bản mới gửi đủ các ô; ô nào để trống là người dùng đã xoá chữ ở đó.
  const cleared = await h.send('SAVE_CONTRACT', { id: had.id, name: HO.name, workType: 'thuy-loi', price: T(12.5), year: '', province: '', owner: '', contractNo: '12/HĐ-XD', works: '', note: '', grade: '', role: '', ownValue: 0, signedDate: '', doneDate: DONE });
  const after = cleared.pastContracts[0]; for (const key of ['note', 'works', 'owner', 'grade']) assert.ok(!after[key], key); assert.deepEqual([after.doneDate, after.contractNo, after.price], [DONE, '12/HĐ-XD', T(12.5)]);
  // Hợp đồng mới (không có mã) vẫn thêm như trước; tên quá ngắn thì bị từ chối và không ghi gì.
  assert.equal((await h.send('SAVE_CONTRACT', { name: 'Trạm bơm điện Phú Hội', price: T(8), year: 2025 })).pastContracts.length, 2); assert.equal((await h.send('SAVE_CONTRACT', { name: 'ab' })).ok, false); assert.equal(h.state.pastContracts.length, 2); tg.close();
});
test('nạp bảng kê rồi tạo bộ săn "chỉ gói vừa sức": tin đầu chỉ có gói vừa sức và sát ngưỡng, mỗi gói nói so với hợp đồng nào; khai thêm hợp đồng lớn thì các gói từng bị bỏ được báo như gói mới', async () => {
  const { h, tg, run } = await start();
  const taken = await h.send('IMPORT_CONTRACTS', { contracts: MINE, mode: 'them' }); assert.deepEqual([taken.ok, taken.added, taken.total], [true, 3, 3], taken.message); assert.equal(h.state.pastContracts.length, 3);
  const plan = suggestHunts(h.state.pastContracts, { province: 'Lâm Đồng', time: '06:10' }); assert.deepEqual(plan.hunts.map((hunt) => hunt.criteria.keyword), ['đập, hồ chứa, khoan phụt, trạm bơm', 'kè, thủy lợi']);
  for (const hunt of plan.hunts) assert.equal((await h.send('SAVE_HUNT', hunt)).ok, true);
  assert.deepEqual(h.state.hunts.map((hunt) => hunt.fit), ['vua', 'vua']); assert.ok([...h.alarms.keys()].some((name) => /:06:10$/.test(name)) && [...h.alarms.keys()].some((name) => /:06:25$/.test(name)), 'hai bộ săn hẹn giờ lệch nhau');
  const first = await run(plan.hunts[0].name), [text] = first.texts, when = monthOf(DONE);
  assert.equal(first.texts.length, 1, JSON.stringify(first.texts.map((one) => one.slice(0, 120)))); assert.match(text, /^✅ Đã bật tự tìm: Hợp năng lực: đập, hồ chứa, khoan phụt, trạm bơm\n“đập, hồ chứa, khoan phụt, trạm bơm” ở Lâm Đồng, chạy lúc 06:10 mỗi ngày\.\nHiện có 4 gói: 4 chưa mở\./);
  const line = (percent) => `🎯 Vừa sức: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (${when}), bằng ${percent}% giá gói.`;
  // Gói cống lấy nước 7,9 tỷ của hồ Cây Dầu là gói CỐNG (hồ đứng sau chỉ là nơi làm): mình chưa có hợp đồng cống, hợp đồng hồ chứa 12 tỷ là khác loại việc.
  assert.ok(text.slice(text.indexOf('Thay thế cống lấy nước hồ Cây Dầu')).split('\n\n')[0].includes(`⚖️ Chưa có hợp đồng đúng loại việc (cống). Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (${when}), bằng 151% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.`), text);
  for (const [name, percent] of [['Sửa chữa hồ chứa nước Lộc Thắng', 247]]) assert.ok(text.slice(text.indexOf(name)).split('\n\n')[0].includes(line(percent)), `${name}: ${text.slice(text.indexOf(name), text.indexOf(name) + 500)}`);
  // Gói khoan phụt 12,2 tỷ: hợp đồng hồ chứa 12 tỷ có khoan phụt ở ô Hạng mục chính. Cả hợp đồng thì bằng 98%, nhưng phần khoan phụt bao nhiêu thì không biết: sát ngưỡng, không phải vừa sức.
  const drill = text.slice(text.indexOf('Khoan phụt, xử lý thấm thân đập')).split('\n\n')[0];
  assert.ok(drill.includes(`⚖️ Mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (${when}), bằng 98% giá gói, nhưng việc chính của hợp đồng đó là hồ chứa, khoan phụt chỉ là một phần trong đó: hồ sơ chỉ tính riêng phần khoan phụt thì có thể không đủ. Đọc Chương III rồi hãy quyết.`), drill); assert.doesNotMatch(drill, /🎯/);
  // Gói kênh 27,3 tỷ của dự án hồ Sông Lúa: mình chưa có hợp đồng kênh, hợp đồng hồ chứa 12 tỷ là khác loại việc, bằng 43%.
  assert.ok(text.includes(`⚖️ Chưa có hợp đồng đúng loại việc (kênh mương). Khác loại việc nhưng cùng nhóm thủy lợi thì có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ (${when}), bằng 43% giá gói: hồ sơ tính hay không tuỳ cách ghi loại kết cấu.`), text);
  assert.doesNotMatch(text, /Tân Hòa|Tân Rai|🤝/, 'gói 38,4 tỷ và 31,9 tỷ lớn hơn sức: không có trong tin');
  assert.match(text, /\n\nChỉ báo gói vừa sức hoặc sát ngưỡng, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ\. Không báo 2 gói chưa mở lớn hơn sức một mình; xem đủ ở trang Tìm theo từ gợi ý\.$/); assert.match(first.sent[0].html, /<i>Chỉ báo gói vừa sức hoặc sát ngưỡng, [^<]+<\/i>$/);
  assert.match(first.hunt.lastMessage, /^4 gói: 4 chưa mở\. Lượt đầu, đã ghi sổ để lượt sau chỉ báo gói mới, đã nhắn Telegram\. Không báo 2 gói chưa mở lớn hơn sức một mình\.$/); assert.equal(first.hunt.lastStatus, 'SUCCESS');
  assert.deepEqual((await run(plan.hunts[0].name)).texts, [], 'chạy lại, không có gì mới thì im');
  // Khai thêm hợp đồng hồ chứa 45 tỷ: hai gói từng bị bỏ nay vừa sức, được báo như gói mới; gói đã báo không lặp lại.
  const more = await h.send('IMPORT_CONTRACTS', { contracts: [{ name: 'Nâng cấp hồ chứa nước Đạ Quyn', contractNo: '30/HĐ-XD', price: T(45), doneDate: ago(200), works: 'Đập đất, tràn xả lũ' }], mode: 'them' }); assert.deepEqual([more.added, more.same, more.total], [1, 0, 4]);
  const second = await run(plan.hunts[0].name); assert.equal(second.texts.length, 1); const [news] = second.texts;
  assert.match(news, /^🔔 Hợp năng lực: đập, hồ chứa, khoan phụt, trạm bơm: 2 tin mới\n/); assert.match(news, /\nMỚI MỜI THẦU \(2\)\n/); assert.match(news, /hồ chứa nước Tân Hòa[\s\S]*?🎯 Vừa sức: mình có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ \(\d+\/\d{4}\), bằng 117% giá gói\./); assert.match(news, /Nâng cấp tràn xả lũ hồ chứa[\s\S]*?bằng 141% giá gói\./);
  assert.doesNotMatch(news, /Lộc Thắng|Khoan phụt, xử lý thấm|Cây Dầu|Không báo \d+ gói/); assert.match(second.hunt.lastMessage, /^6 gói: 6 chưa mở\./); assert.deepEqual((await run(plan.hunts[0].name)).texts, []);
  tg.close();
});
test('bộ săn "ghi mức hợp" báo mọi gói kèm một dòng mức hợp và không bỏ gói nào; gói đã mở thầu không có dòng đó; bộ săn không xét năng lực thì tin y như trước', async () => {
  const { h, tg, run } = await start(); await h.send('IMPORT_CONTRACTS', { contracts: MINE, mode: 'them' });
  const base = { kind: 'words', enabled: true, telegram: true, times: ['06:30'], criteria: { keyword: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365 } };
  await h.send('SAVE_HUNT', { ...base, name: 'Có ghi mức hợp', fit: 'ghi' }); await h.send('SAVE_HUNT', { ...base, name: 'Không xét', times: ['07:30'] });
  // 13 gói dài hơn một tin Telegram: tin được chia phần, câu chú thích nằm ở cuối phần sau cùng.
  const noted = await run('Có ghi mức hợp'), text = noted.texts.join('\n\n'); assert.ok(noted.texts.length >= 1); assert.match(text, /Hiện có 13 gói: 6 chưa mở, 7 đã mở\./);
  assert.match(text, /hồ chứa nước Tân Hòa[\s\S]*?🤝 Lớn hơn sức một mình: mình có “Sửa chữa, nâng cấp hồ chứa nước Suối Đá”, 12 tỷ \(\d+\/\d{4}\), bằng 31% giá gói\. Đi liên danh thì nhận được tới khoảng 62% gói\./);
  const opened = text.slice(text.indexOf('ĐÃ MỞ THẦU')); assert.ok(opened.length > 50); assert.doesNotMatch(opened.split('\n\n').slice(0, -1).join('\n\n'), /🎯|⚖️|🤝|mình có/, 'gói đã mở thầu thì không còn dự được: không chấm');
  assert.equal(noted.texts.length, 2); assert.match(text, /\n\nMỗi gói chưa mở có một dòng mức hợp, ước lượng theo hợp đồng đã khai: Chương III của từng gói mới là căn cứ\.\n\nTin 2\/2$/); assert.doesNotMatch(noted.texts[0], /Mỗi gói chưa mở có một dòng mức hợp/, 'câu chú thích chỉ ghi một lần');
  assert.doesNotMatch(noted.hunt.lastMessage, /Không báo|Chưa khai/);
  const plain = await run('Không xét'); assert.match(plain.texts[0], /Hiện có 13 gói: 6 chưa mở, 7 đã mở\./); assert.doesNotMatch(plain.texts[0], /🎯|⚖️|🤝|mình có|mức hợp|vừa sức/);
  // Đổi "ghi mức hợp" sang "chỉ gói vừa sức" là đổi tập gói: bộ săn báo lại từ đầu với đúng tập mới, không phải im lặng với sổ cũ.
  const hunt = h.state.hunts.find((one) => one.name === 'Có ghi mức hợp'); assert.equal((await h.send('SAVE_HUNT', { ...hunt, fit: 'vua' })).ok, true);
  const narrowed = await run('Có ghi mức hợp'); assert.match(narrowed.texts[0], /^✅ Đã bật tự tìm: Có ghi mức hợp\n/); assert.match(narrowed.texts[0], /Không báo 2 gói chưa mở lớn hơn sức một mình/); assert.doesNotMatch(narrowed.texts[0], /Tân Hòa/);
  tg.close();
});
test('hợp đồng ĐANG THI CÔNG đi qua nguyên phần nền: nạp bảng kê có hợp đồng hồ chứa 45 tỷ đang làm, tin của bộ săn không gọi gói nào là "vừa sức" nhờ hợp đồng đó và ghi rõ là chưa xong; ghi ngày hoàn thành rồi thì là vừa sức', async () => {
  const { h, tg, run } = await start(), GOING = { name: 'Nâng cấp hồ chứa nước Đạ Quyn', price: T(45), ongoing: true, works: 'Đập đất, tràn xả lũ', province: 'Lâm Đồng' };
  const taken = await h.send('IMPORT_CONTRACTS', { contracts: [GOING], mode: 'them' }); assert.deepEqual([taken.ok, taken.added], [true, 1], taken.message); assert.deepEqual([h.state.pastContracts[0].ongoing, h.state.pastContracts[0].doneDate], [true, undefined]);
  // Đường đi tới phép tính (lib/runtime-needs.js) phải mang theo trạng thái đang làm: thiếu nó thì mọi quy tắc về hợp đồng chưa xong đều vô hiệu.
  const own = (await h.send('GET_NEEDS', { own: true })).own; assert.deepEqual(own.contracts.map((one) => [one.name, one.ongoing]), [[GOING.name, true]]);
  const base = { kind: 'words', enabled: true, telegram: true, criteria: { keyword: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365 } };
  await h.send('SAVE_HUNT', { ...base, name: 'Lúc đang làm', times: ['06:30'], fit: 'ghi' });
  const before = (await run('Lúc đang làm')).texts.join('\n\n'); assert.match(before, /Hiện có 13 gói: 6 chưa mở, 7 đã mở\./); assert.doesNotMatch(before, /🎯/, 'không gói nào được gọi là vừa sức nhờ một hợp đồng chưa xong');
  assert.match(before, /hồ chứa nước Tân Hòa[\s\S]*?⚖️ Mình mới có hợp đồng chưa xong: “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ \(đang thi công\), bằng 117% giá gói\. Hồ sơ thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn: đọc Chương III rồi hãy quyết\./);
  // Nạp lại bảng kê, nay hợp đồng đã có ngày hoàn thành: vẫn là một hợp đồng (nhận lại theo tên), hết là đang làm, và gói đó thành vừa sức.
  const done = await h.send('IMPORT_CONTRACTS', { contracts: [{ ...GOING, ongoing: false, doneDate: ago(40) }], mode: 'them' }); assert.deepEqual([done.updated, done.added, done.total], [1, 0, 1]); assert.equal('ongoing' in h.state.pastContracts[0], false);
  await h.send('SAVE_HUNT', { ...base, name: 'Lúc đã xong', times: ['07:30'], fit: 'ghi' });
  const after = (await run('Lúc đã xong')).texts.join('\n\n'); assert.match(after, /hồ chứa nước Tân Hòa[\s\S]*?🎯 Vừa sức: mình có “Nâng cấp hồ chứa nước Đạ Quyn”, 45 tỷ \(\d+\/\d{4}\), bằng 117% giá gói\./);
  // Sửa bằng ô gõ tay: đánh dấu Đang thi công thì ngày hoàn thành bị bỏ và hợp đồng lại không được lấy để báo vừa sức.
  const one = h.state.pastContracts[0], saved = await h.send('SAVE_CONTRACT', { id: one.id, name: one.name, price: one.price, year: one.year, doneDate: '', ongoing: true }); assert.equal(saved.ok, true);
  assert.deepEqual([h.state.pastContracts[0].ongoing, h.state.pastContracts[0].doneDate, h.state.pastContracts[0].works], [true, undefined, 'Đập đất, tràn xả lũ'], 'trường trang không gửi (hạng mục chính) vẫn còn');
  assert.equal((await h.send('GET_NEEDS', { own: true })).own.contracts[0].ongoing, true);
  tg.close();
});
test('bật xét năng lực mà chưa khai hợp đồng nào: tin nói rõ là chưa chấm được và không bỏ gói nào; khai rồi thì lượt sau chấm ngay', async () => {
  const { h, tg, run } = await start();
  await h.send('SAVE_HUNT', { name: 'Chưa khai gì', kind: 'words', enabled: true, telegram: true, times: ['07:00'], fit: 'vua', criteria: { keyword: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 365, side: 'chua' } });
  const first = await run('Chưa khai gì'), [text] = first.texts; assert.match(text, /Hiện có 6 gói: 6 chưa mở\./); assert.match(text, /Tân Hòa/); assert.doesNotMatch(text, /🎯|⚖️|🤝/);
  assert.match(text, /\n\nBộ săn này xét năng lực công ty nhưng chưa có hợp đồng tương tự nào được khai, nên chưa chấm được mức hợp\. Khai ở trang Năng lực công ty › Hợp đồng tương tự\.$/); assert.match(first.hunt.lastMessage, /Chưa khai hợp đồng tương tự nên chưa chấm được mức hợp\.$/);
  // Khai xong: gói lớn hơn sức rời khỏi tập đang theo, không có "tin mới" nào được bịa ra, và trạng thái lượt chạy nói đã bỏ mấy gói.
  await h.send('IMPORT_CONTRACTS', { contracts: MINE, mode: 'them' }); const next = await run('Chưa khai gì'); assert.deepEqual(next.texts, []); assert.match(next.hunt.lastMessage, /^4 gói: 4 chưa mở\. Không có gì mới\. Không báo 2 gói chưa mở lớn hơn sức một mình\.$/);
  tg.close();
});
