/* ============================================================================
 *  4.36.0 — NHÓM CÔNG TRÌNH VÀ LOẠI VIỆC: theo việc của hợp đồng, không theo địa danh trong tên, không theo ô "Hạng mục chính"
 *
 *  Bảng kê thật đầu tiên người dùng gửi (28/12/2026) làm lộ ra ba kiểu xếp sai, kiểu nào cũng làm bảng sức ghi quá cao và làm gói khác nghề được báo "vừa sức":
 *    1. Ô Hạng mục chính: hợp đồng sửa chữa hồ chứa có ghi "cầu qua tràn, đường quản lý" bị xếp thêm vào nhóm giao thông.
 *    2. Địa danh trong tên thành NHÓM CÔNG TRÌNH: kênh tiêu "đoạn qua Khu dân cư X" thành hạ tầng kỹ thuật, kênh tiêu sau "Khu công nghiệp Y" thành công nghiệp,
 *       tuyến đường "vào nhà máy nước" thành công nghiệp.
 *    3. Địa danh trong tên thành LOẠI VIỆC: "đoạn từ cầu A đến cầu B" thành hợp đồng cầu, "hạ lưu đường ĐT.x" thành hợp đồng đường, "tuyến đường vào trường tiểu học"
 *       thành hợp đồng trường học.
 *  Hồ sơ mời thầu xét công trình tương tự theo loại công trình của cả hợp đồng, không theo từng hạng mục phụ bên trong, càng không theo mốc địa lý.
 *
 *  Mọi tên hợp đồng, giá trị, ngày tháng ở đây là BỊA, không lấy từ bảng kê của ai. Không bài nào gọi mạng.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { capacityOf, fitOf, groupsOf, packGroups, FIT_FULL } from '../GiaoSuCuiBap/lib/own-fit.js';
import { judgeNeeds, ownWorks, packClasses, classesOf } from '../GiaoSuCuiBap/lib/needs-fit.js';
import { mainKinds, kindClasses } from '../GiaoSuCuiBap/lib/work-kinds.js';

const T = (n) => Math.round(n * 1e9), NOW = Date.parse('2026-12-28T03:00:00Z');
/** Hợp đồng hồ chứa lớn, ô Hạng mục chính có nhắc cầu và đường (phần việc bên trong). */
const HO = { id: 'h1', name: 'Sửa chữa và nâng cao an toàn hồ chứa nước Suối Đá – Gói thầu số 21', workType: 'thuy-loi', price: T(52), doneDate: '2024-05-15', province: 'Lâm Đồng', works: 'Tôn cao đập, gia cố mái đập; khoan phụt chống thấm; tràn xả lũ; cầu qua tràn; đường quản lý vận hành 2 km; điện 3 pha' };
/** Hợp đồng đường thật sự, nhỏ hơn nhiều. */
const DUONG = { id: 'd1', name: 'Nâng cấp tuyến đường liên xã An Bình – Tân Hội', workType: 'giao-thong', price: T(11), doneDate: '2023-09-12', province: 'Lâm Đồng', works: 'Mặt đường bê tông xi măng dài 4,2 km; rãnh thoát nước' };
const own = (...contracts) => ({ taxCode: '', read: false, rows: [], contracts, cash: 0, revenue: 0 });
const classOf = (capacity, id) => capacity.classes.find((one) => one.id === id);

test('một hồ chứa có "cầu qua tràn, đường quản lý" ở ô Hạng mục chính vẫn chỉ là công trình thủy lợi', () => {
  assert.deepEqual(ownWorks(own(HO, DUONG)).map((work) => work.classes), [['thuyloi'], ['giaothong']]);
  // Tên hợp đồng tự nói hai nhóm thì vẫn là hai nhóm: tên là thứ hồ sơ đem ra xét.
  assert.deepEqual(ownWorks(own({ ...DUONG, id: 'd2', name: 'Đường giao thông kết hợp kè chống sạt lở bờ suối Đạ Ròn', workType: '' }))[0].classes.sort(), ['giaothong', 'thuyloi']);
  // Loại người khai đã chọn cũng là căn cứ: tên chỉ ghi "Gói thầu số 05" thì theo loại đã chọn, không theo hạng mục.
  assert.deepEqual(ownWorks(own({ ...HO, id: 'h2', name: 'Gói thầu số 31: Thi công xây dựng công trình' }))[0].classes, ['thuyloi']);
});

test('tên và loại đều không nói nhóm nào thì mới xét ô Hạng mục chính', () => {
  const bare = { id: 'x1', name: 'Gói thầu số 31: Thi công xây dựng công trình', workType: '', price: T(9), doneDate: '2024-03-01', works: 'Mặt đường bê tông xi măng dài 3 km' };
  const [work] = ownWorks(own(bare)); assert.deepEqual(work.classes, ['giaothong']);
  assert.deepEqual(ownWorks(own({ ...bare, works: '' }))[0].classes, []);
});

test('bảng Sức của công ty: nhóm giao thông tính theo hợp đồng đường, không theo hợp đồng hồ chứa có đường quản lý', () => {
  const capacity = capacityOf(own(HO, DUONG), { now: NOW }), road = classOf(capacity, 'giaothong'), water = classOf(capacity, 'thuyloi');
  assert.deepEqual([water.count, water.best.name, water.alone], [1, HO.name, Math.round(T(52) / FIT_FULL)]);
  assert.deepEqual([road.count, road.best.name, road.alone], [1, DUONG.name, Math.round(T(11) / FIT_FULL)], 'giao thông: dự một mình tới 22 tỷ, không phải 104 tỷ');
  // Chỉ có hợp đồng hồ chứa: không có nhóm giao thông nào trong bảng.
  assert.equal(classOf(capacityOf(own(HO), { now: NOW }), 'giaothong'), undefined);
  // Bảng theo loại việc không đổi: đường quản lý trong hợp đồng hồ chứa vẫn được nêu là "mới có ở dạng một phần", không ra con số.
  const part = capacityOf(own(HO), { now: NOW }).groups.find((group) => group.id === 'duong'); assert.ok(part && !part.best && part.part?.name === HO.name, JSON.stringify(part));
});

test('gói đường lớn: không được báo sát ngưỡng nhờ hợp đồng hồ chứa; chỉ có hợp đồng hồ chứa thì là khác loại', () => {
  const pack = { name: 'Gói thầu số 27: Thi công xây dựng tuyến đường ĐT.999 đoạn qua xã An Bình', project: 'Nâng cấp, mở rộng đường ĐT.999', price: T(120), closeDate: '2027-01-20T02:00:00Z' };
  const alone = fitOf(pack, own(HO), { now: NOW }); assert.equal(alone.state, 'khac', alone.text); assert.match(alone.text, /^Khác loại: gói thuộc nhóm giao thông, mình chưa có công trình nhóm này trong danh sách\.$/);
  const both = fitOf(pack, own(HO, DUONG), { now: NOW }); assert.equal(both.state, 'lon', both.text); assert.equal(both.work.name, DUONG.name); assert.doesNotMatch(both.text, /Suối Đá/);
  // Gói đường vừa cỡ hợp đồng đường thì vẫn vừa sức.
  assert.equal(fitOf({ ...pack, price: T(20) }, own(HO, DUONG), { now: NOW }).state, 'vua');
  // Gói hồ chứa không bị ảnh hưởng.
  assert.equal(fitOf({ name: 'Gói thầu số 33: Sửa chữa, nâng cấp hồ chứa nước Đạ Quyn', project: 'Sửa chữa, nâng cấp hồ chứa nước Đạ Quyn', price: T(90), closeDate: '2027-01-20T02:00:00Z' }, own(HO, DUONG), { now: NOW }).state, 'vua');
});

test('Chương III đòi một công trình giao thông: hợp đồng hồ chứa có đường quản lý không được tính là đủ', () => {
  const need = (value) => ({ applies: true, similar: [{ count: 1, unit: 'công trình', structure: 'công trình giao thông đường bộ', grade: null, value, since: '2021-01-01', role: '', quote: 'câu trích' }], finance: null, revenue: null, joint: 'phan-viec' });
  const judge = (needs, ...contracts) => judgeNeeds(needs, { price: T(60), own: own(...contracts), now: NOW });
  const none = judge(need(T(30)), HO); assert.equal(none.rows[0].state, 'thieu', none.rows[0].text); assert.match(none.rows[0].text, /^Chưa thấy công ty mình làm công trình giao thông nào/); assert.notEqual(none.verdict.id, 'du');
  const small = judge(need(T(30)), HO, DUONG); assert.equal(small.rows[0].state, 'thieu'); assert.match(small.rows[0].text, /lớn nhất của mình mới “Nâng cấp tuyến đường liên xã An Bình – Tân Hội”, 11 tỷ/);
  assert.equal(judge(need(T(10)), HO, DUONG).rows[0].state, 'du');
  // Hồ sơ đòi công trình thủy lợi thì hợp đồng hồ chứa vẫn được tính như trước.
  const water = judgeNeeds({ ...need(T(30)), similar: [{ ...need(T(30)).similar[0], structure: 'công trình thủy lợi' }] }, { price: T(60), own: own(HO), now: NOW }); assert.equal(water.rows[0].state, 'du');
});


/* ------------------------------------------------------------------ loại việc: mốc địa lý không phải việc --- */
const kindsOf = (cases) => { for (const [name, want] of cases) assert.deepEqual(mainKinds(name), want, name); };

test('cầu chỉ là mốc đầu, mốc cuối thì không phải hợp đồng cầu; cầu máng là kênh; cầu công tác, cầu trục không phải cầu', () => {
  kindsOf([
    ['Kiên cố hóa kênh N1 kết hợp đường bê tông bờ kênh, đoạn từ cầu Ông Tư đến cầu Bà Năm', ['kenh', 'duong']], ['Nạo vét kênh tiêu T3 đoạn cầu Ông Tư', ['kenh', 'nao-vet']],
    ['Nạo vét suối Đạ Ròn đoạn hạ lưu cầu Ông Tư', ['nao-vet']], ['Kè chống sạt lở bờ sông đoạn thượng lưu cầu Bà Năm', ['ke']],
    ['Kiên cố hóa kênh tiêu T3 – Gói thầu số 31: đoạn hạ du (từ cầu Ông Tư đến cầu Bà Năm)', ['kenh']],
    ['Kênh dẫn nước và cống tiêu dưới kênh nhánh cầu Ông Tư', ['kenh', 'cong']],
    ['Tuyến ống cấp nước qua cầu Bà Năm', ['cap-nuoc']], ['Kè bảo vệ bờ khu vực gần cầu Ông Tư', ['ke']],
    ['Sửa chữa cầu máng số 2 trên kênh N1', ['kenh']], ['Cầu công tác tràn xả lũ hồ Suối Đá', ['ho-dap', 'dap']], ['Lắp đặt cầu trục gian máy trạm bơm Phú Hội', ['tram-bom']],
    ['Cải tạo kênh N1 theo yêu cầu tiêu thoát lũ', ['kenh']], ['Sửa chữa cầu máng Suối Cát', ['kenh']]
  ]);
  // Mốc nằm ở một vế riêng (trong ngoặc, sau dấu phẩy), trước nó không có loại việc nào: vẫn là mốc, nhờ chữ đứng ngay trước chữ "cầu".
  kindsOf([
    ['Nạo vét suối Đạ Ròn (đoạn qua cầu Ông Tư)', ['nao-vet']], ['Nạo vét, khơi thông dòng chảy (khu vực gần cầu Ông Tư)', ['nao-vet']],
    ['Kè chống sạt lở bờ sông, đoạn hạ lưu cầu Ông Tư', ['ke']], ['Kè chống sạt lở bờ sông (thượng lưu cầu Bà Năm)', ['ke']],
    ['Kè chống sạt lở bờ sông (từ cầu Ông Tư tới cầu Bà Năm)', ['ke']], ['Nạo vét suối Đạ Ròn (đoạn giáp cầu Ông Tư, cạnh cầu Bà Năm, dưới cầu Ông Sáu)', ['nao-vet']]
  ]);
  // Cầu thật vẫn là cầu: cầu mở đầu tên hoặc mở đầu một vế. Gạch nối có khoảng trắng hai bên, chữ "hạng mục", "gồm" cũng mở một vế.
  kindsOf([
    ['Nâng cấp đường ĐT.999 – hạng mục cầu Suối Cát', ['duong', 'cau']], ['Tuyến đường liên xã An Bình - cầu Suối Cát', ['duong', 'cau']], ['Nâng cấp đường ĐT.999 hạng mục cầu Suối Cát', ['duong', 'cau']],
    ['Sửa chữa đường ĐH.99 bao gồm cầu Bà Năm, rãnh thoát nước', ['duong', 'cau', 'thoat-nuoc']], ['Đường vào khu sản xuất — trường mầm non Hoa Sen', ['duong', 'truong']], ['Kè chắn đất – trụ sở UBND xã Tân Hội', ['ke', 'tru-so']],
    ['Xây dựng cầu Suối Cát', ['cau']], ['Xây dựng đường giao thông và cầu qua suối Đạ Ròn', ['duong', 'cau']], ['Cầu dân sinh thôn 3 và đường dẫn hai đầu cầu', ['duong', 'cau']],
    ['Sửa chữa đường, cầu trên tuyến ĐT.999', ['duong', 'cau']], ['Cầu qua kênh N2', ['cau']], ['Sửa chữa mặt cầu Bà Năm', ['cau']], ['Xây dựng cầu cảng Tân Hội', ['cau']]
  ]);
});

test('đường chỉ là mốc, đường dây, đường ống không phải hợp đồng đường; kênh chỉ là chỗ đường chạy dọc không phải hợp đồng kênh', () => {
  kindsOf([
    ['Tuyến cống thoát nước khu vực hạ lưu đường ĐT.999', ['cong', 'thoat-nuoc']],
    ['Kênh tiêu đoạn từ đường ĐT.999 đến sông Đạ Ròn', ['kenh']], ['Kè bảo vệ bờ đoạn giáp đường Lê Lai', ['ke']],
    ['Xây dựng đường dây 22 kV và trạm biến áp 250 kVA', []], ['Xây dựng tuyến đường dây 22 kV cấp điện cho trạm bơm Phú Hội', ['tram-bom']], ['Tuyến đường ống cấp nước sạch xã Tân Hội', ['cap-nuoc']], ['Đường điện chiếu sáng thôn 3', ['chieu-sang']],
    ['Đường giao thông nội đồng dọc kênh N2 xã An Bình', ['duong']], ['Đường giao thông ven kênh mương nội đồng thôn 3', ['duong']], ['Tuyến ống cấp nước qua mương tiêu', ['cap-nuoc']]
  ]);
  // Đường thật, kênh thật vẫn còn: mốc đứng sau không xoá việc đứng trước.
  kindsOf([
    ['Nâng cấp tuyến đường từ đường ĐT.999 đến đường ven biển', ['duong']], ['Xây lắp kênh và công trình trên kênh N8', ['kenh']], ['Xây lắp công trình trên kênh N8 từ K0 đến K2', ['kenh']], ['Nâng cấp tuyến đường Điện Biên Phủ', ['duong']],
    ['Kè chống sạt lở và đường dẫn', ['ke', 'duong']], ['Kiên cố hóa kênh N1 và đường bê tông dọc kênh', ['kenh', 'duong']]
  ]);
  // Các quy tắc có từ 4.34.0 không đổi.
  kindsOf([['Cống hộp qua đường ĐT.999', ['cong']], ['Đường tràn xả lũ hồ Suối Đá', ['ho-dap', 'dap']], ['Cống lấy nước hồ Cây Dầu', ['cong']], ['Khoan phụt chống thấm thân đập hồ Suối Đá', ['chong-tham']], ['Kênh chính – hồ Suối Đá', ['kenh']], ['Kênh chính hạng mục đập dâng Suối Cát', ['kenh']]]);
});

test('trường học, trụ sở chỉ là nơi đường dẫn tới, nơi kè bảo vệ thì không phải hợp đồng trường học, trụ sở', () => {
  kindsOf([
    ['Sửa chữa đường thôn 3 và tuyến đường vào trường tiểu học Kim Đồng', ['duong']],
    ['Kè bảo vệ trụ sở UBND xã Tân Hội', ['ke']], ['Đường vào nhà làm việc Ban quản lý rừng', ['duong']], ['Kè chắn đất phía sau trường THCS An Bình', ['ke']]
  ]);
  // Trường, trụ sở mở đầu tên hoặc mở đầu một vế thì vẫn là việc của hợp đồng.
  kindsOf([
    ['Trường tiểu học Kim Đồng: nhà lớp học và đường nội bộ', ['duong', 'truong']], ['Xây dựng 6 phòng học và đường vào trường THCS An Bình', ['duong', 'truong']],
    ['Sửa chữa trụ sở UBND xã Tân Hội', ['tru-so']], ['Trường mầm non Hoa Sen', ['truong']]
  ]);
  // Mỗi loại nơi làm xét riêng: trường là nơi đường dẫn tới, còn cầu mở đầu vế sau thì vẫn là việc.
  kindsOf([['Sửa chữa đường vào trường tiểu học Kim Đồng và cầu qua suối Đạ Ròn', ['duong', 'cau']], ['Xây dựng cầu Suối Cát và đường vào trụ sở UBND xã Tân Hội', ['duong', 'cau']]]);
  // Hạng mục chính (groupsOf) cũng gỡ mốc như tên.
  assert.deepEqual(groupsOf('Kè đá hộc đoạn từ cầu Ông Tư đến cầu Bà Năm; rãnh thoát nước'), ['ke', 'thoat-nuoc']);
  assert.deepEqual(packGroups({ name: 'Gói thầu số 27: Thi công xây dựng', project: 'Nạo vét, khơi thông suối Đạ Ròn đoạn từ cầu Ông Tư đến cầu Bà Năm' }), ['nao-vet']);
});

test('loại việc nào thuộc nhóm công trình nào; cống không tự nói nhóm', () => {
  assert.deepEqual(kindClasses(['kenh', 'ke', 'chong-tham']), ['thuyloi']); assert.deepEqual(kindClasses(['duong', 'cau']), ['giaothong']);
  assert.deepEqual(kindClasses(['thoat-nuoc', 'cap-nuoc', 'chieu-sang']), ['hatang']); assert.deepEqual(kindClasses(['truong', 'tru-so']), ['dandung']);
  assert.deepEqual(kindClasses(['cong']), []); assert.deepEqual(kindClasses(['kenh', 'duong', 'cong']), ['thuyloi', 'giaothong']); assert.deepEqual(kindClasses(), []);
  const table = { thuyloi: ['ho-dap', 'dap', 'chong-tham', 'ke', 'kenh', 'tram-bom', 'de', 'nao-vet'], giaothong: ['duong', 'cau'], hatang: ['thoat-nuoc', 'cap-nuoc', 'chieu-sang'], dandung: ['truong', 'tru-so'] };
  for (const [kind, ids] of Object.entries(table)) for (const id of ids) assert.deepEqual(kindClasses([id]), [kind], id);
});

/* ------------------------------------------------------------------ nhóm công trình của hợp đồng tự khai --- */
const one = (name, workType, more = {}) => ({ id: `c${name.length}${workType}`, name, workType, price: T(20), doneDate: '2024-05-15', province: 'Lâm Đồng', ...more });
const classOfOwn = (name, workType, more) => ownWorks(own(one(name, workType, more)))[0].classes;

test('đã chọn loại thì nhóm theo loại đã chọn; địa danh trong tên (Khu dân cư, Khu công nghiệp, nhà máy nước, trường tiểu học) không thêm nhóm', () => {
  const cases = [
    ['Kiên cố hóa kênh tiêu T3 đoạn qua Khu dân cư Tân Phong', 'thuy-loi', ['thuyloi']],
    ['Nạo vét kênh tiêu T5 phía sau Khu công nghiệp Bàu Sen', 'thuy-loi', ['thuyloi']],
    ['Kè bảo vệ khu dân cư thôn 3 xã An Bình', 'ke-bo', ['thuyloi']], ['Hạ tầng kỹ thuật khu trung tâm xã Tân Hội: kè bờ suối Đạ Ròn', 'ke-bo', ['thuyloi']],
    ['Nâng cấp đường thôn 2 đoạn từ ngã tư An Bình vào nhà máy nước', 'giao-thong', ['giaothong']],
    ['Sửa chữa tuyến đường vào trường tiểu học Kim Đồng', 'giao-thong', ['giaothong']], ['Láng nhựa đường nội bộ khu dân cư Tân Phong', 'giao-thong', ['giaothong']],
    ['Đường giao thông nội đồng dọc kênh N2 xã An Bình', 'giao-thong', ['giaothong']], ['Sửa chữa đường quản lý đập dâng Suối Cát', 'giao-thong', ['giaothong']],
    ['Nhà trực, hàng rào trụ sở Chi nhánh thủy lợi Tân Hội', 'dan-dung', ['dandung']], ['Cải tạo nhà ăn ca – Nhà máy thủy điện Suối Mơ', 'dan-dung', ['dandung']],
    // "hồ" là một loại việc nhưng chữ "hồ" đứng một mình không nói nhóm công trình: nhà trực ở hồ vẫn chỉ là dân dụng.
    ['Xây dựng nhà trực bảo vệ hồ Suối Đá', 'dan-dung', ['dandung']],
    ['Rải nhựa đường nội bộ Nhà máy chế biến mủ cao su An Bình', 'giao-thong', ['giaothong']], ['Chỉnh trang công viên trung tâm xã Tân Hội', 'ha-tang', ['hatang']]
  ];
  for (const [name, type, want] of cases) assert.deepEqual(classOfOwn(name, type), want, name);
});

test('đã chọn loại mà VIỆC CHÍNH trong tên thuộc nhóm khác thì hợp đồng thuộc cả hai nhóm', () => {
  const cases = [
    // Khoan phụt đập ở nhà máy thủy điện: công nghiệp theo loại đã chọn, và thủy lợi vì việc là khoan phụt.
    ['Khoan phụt chống thấm nền đập – Nhà máy thủy điện Suối Mơ', 'cong-nghiep', ['thuyloi', 'congnghiep']],
    ['Kiên cố hóa kênh N1 kết hợp đường bê tông bờ kênh, đoạn từ cầu Ông Tư đến cầu Bà Năm', 'thuy-loi', ['thuyloi', 'giaothong']],
    ['Kè chống sạt lở bờ sông Đạ Ròn và đường dẫn', 'ke-bo', ['thuyloi', 'giaothong']], ['Hệ thống cấp nước sinh hoạt xã An Bình – trạm bơm tăng áp', 'thuy-loi', ['thuyloi', 'hatang']],
    ['Đường giao thông kết hợp kè chống sạt lở bờ suối Đạ Ròn', 'giao-thong', ['thuyloi', 'giaothong']]
  ];
  for (const [name, type, want] of cases) assert.deepEqual(classOfOwn(name, type), want, name);
  // Ô Hạng mục chính không thêm được nhóm nào khi đã chọn loại.
  assert.deepEqual(classOfOwn('Gói thầu số 31: Thi công xây dựng công trình', 'thuy-loi', { works: 'Đường bê tông 3 km; trường học; khu dân cư' }), ['thuyloi']);
  // Kể cả khi tên có chữ của nhóm đó (Khu dân cư) và ô Hạng mục chính có đúng loại việc của nhóm đó (cống thoát nước): việc chính phải nằm ở TÊN.
  assert.deepEqual(classOfOwn('Kiên cố hóa kênh tiêu T3 đoạn qua Khu dân cư Tân Phong', 'thuy-loi', { works: 'Bê tông mái kênh; cống thoát nước D800; đường bê tông' }), ['thuyloi']);
});

test('chưa chọn loại thì theo tên như trước; gói đã trúng trên e-GP tính thêm nhóm của loại việc chính', () => {
  assert.deepEqual(classOfOwn('Kè chống sạt lở bờ sông Đạ Ròn và đường dẫn', ''), ['thuyloi', 'giaothong']);
  assert.deepEqual(classOfOwn('Kiên cố hóa kênh tiêu T3 đoạn qua Khu dân cư Tân Phong', ''), ['thuyloi', 'hatang'], 'chưa chọn loại: giữ cách đọc theo chữ, không đoán');
  const won = ownWorks({ rows: [{ no: 'IB2600000001', project: 'Kè bảo vệ khu dân cư thôn 3 xã An Bình', name: 'Gói thầu số 31: Thi công xây dựng', value: T(30), at: '2024-05-15' }], contracts: [] });
  assert.deepEqual(won[0].classes, ['thuyloi', 'hatang'], 'chữ nói rõ nhất là "khu dân cư", nhưng việc là kè');
});

/* ------------------------------------------------------------------ nhóm công trình của gói thầu --- */
test('gói thầu: "Khu công nghiệp" là nơi làm, không phải công trình công nghiệp; việc chính của gói cho thêm nhóm', () => {
  const cases = [
    [{ project: 'Hạ tầng kỹ thuật Khu công nghiệp Bàu Sen', name: 'Gói thầu số 27: Xây lắp' }, ['hatang']],
    [{ project: 'San nền và đường giao thông Cụm công nghiệp Tân Hội', name: 'Gói thầu số 27: Xây lắp' }, ['giaothong', 'hatang']],
    [{ project: 'Ha tang ky thuat khu cong nghiep Bau Sen', name: 'Goi thau so 27: Xay lap' }, ['hatang']],
    [{ project: 'Nhà máy chế biến nông sản An Bình', name: 'Gói thầu số 27: Xây dựng nhà xưởng công nghiệp' }, ['congnghiep']],
    [{ project: 'Xây dựng đường dây 22 kV và trạm biến áp 250 kVA', name: 'Gói thầu số 27: Xây lắp' }, ['congnghiep']],
    [{ project: 'Kè bảo vệ khu dân cư thôn 5 xã Tân Hội', name: 'Gói thầu số 27: Thi công xây dựng' }, ['thuyloi', 'hatang']],
    [{ project: 'Hạ tầng kỹ thuật khu dân cư Tân Phong', name: 'Gói thầu số 27: Thi công xây dựng' }, ['hatang']],
    [{ project: 'Sửa chữa, nâng cấp hồ chứa nước Suối Đá', name: 'Gói thầu số 27: Thi công xây dựng' }, ['thuyloi']]
  ];
  for (const [pack, want] of cases) assert.deepEqual(packClasses(pack), want, pack.project);
  assert.deepEqual(classesOf('công trình hạ tầng kỹ thuật khu công nghiệp'), ['hatang']); assert.deepEqual(classesOf('công trình công nghiệp'), ['congnghiep']);
});

/* ------------------------------------------------------------------ hệ quả: mức hợp của gói, bảng sức, Chương III --- */
const KENH = one('Kiên cố hóa kênh tiêu T3 đoạn qua Khu dân cư Tân Phong', 'thuy-loi', { id: 'k1', price: T(40) });
const KE = one('Kè bảo vệ khu dân cư thôn 3 xã An Bình', 'ke-bo', { id: 'k2', price: T(32) });
const KP = one('Khoan phụt chống thấm nền đập – Nhà máy thủy điện Suối Mơ', 'cong-nghiep', { id: 'k3', price: T(70) });
const BO = one('Kiên cố hóa kênh N1 kết hợp đường bê tông bờ kênh, đoạn từ cầu Ông Tư đến cầu Bà Năm', 'thuy-loi', { id: 'k4', price: T(13) });
const VAO = one('Sửa chữa tuyến đường vào trường tiểu học Kim Đồng', 'giao-thong', { id: 'k5', price: T(14) });
const pack = (project, ty, name = 'Gói thầu số 27: Thi công xây dựng') => ({ name, project, price: T(ty), closeDate: '2027-01-20T02:00:00Z' });
const fit = (project, ty, ...contracts) => fitOf(pack(project, ty), own(...contracts), { now: NOW });

test('gói khu dân cư, gói khu công nghiệp, gói cầu, gói trường học không còn được báo vừa sức nhờ hợp đồng kênh, khoan phụt, đường', () => {
  const town = fit('Hạ tầng kỹ thuật khu dân cư Tân Phong', 60, KENH, KE); assert.equal(town.state, 'khac', town.text); assert.match(town.text, /^Khác loại: gói thuộc nhóm hạ tầng kỹ thuật, mình chưa có công trình nhóm này/);
  const park = fit('Hạ tầng kỹ thuật Khu công nghiệp Bàu Sen', 120, KP, KENH); assert.equal(park.state, 'khac', park.text);
  const bridge = fit('Xây dựng cầu Suối Cát', 20, BO); assert.equal(bridge.state, 'sat', bridge.text); assert.equal(bridge.other, true);
  assert.match(bridge.text, /^Chưa có hợp đồng đúng loại việc \(cầu\)\. Khác loại việc nhưng cùng nhóm giao thông thì có “Kiên cố hóa kênh N1 kết hợp đường bê tông/);
  const school = fit('Trường tiểu học Kim Đồng: nhà lớp học 2 tầng 8 phòng', 10, VAO); assert.equal(school.state, 'khac', school.text);
});

test('gói đúng nghề vẫn được nhận ra: kè bảo vệ khu dân cư là gói kè, khoan phụt đập hồ so được với khoan phụt ở thủy điện', () => {
  const guard = fit('Kè bảo vệ khu dân cư thôn 5 xã Tân Hội', 50, KE, KENH); assert.equal(guard.state, 'vua', guard.text); assert.equal(guard.work.name, KE.name);
  const grout = fitOf(pack('Sửa chữa, nâng cấp hồ chứa nước Suối Đá', 100, 'Gói thầu số 33: Khoan phụt chống thấm thân đập'), own(KP, KENH), { now: NOW }); assert.equal(grout.state, 'vua', grout.text); assert.equal(grout.work.name, KP.name);
  const canal = fit('Kiên cố hóa kênh mương nội đồng xã An Bình', 70, KENH, KP); assert.equal(canal.state, 'vua', canal.text); assert.equal(canal.work.name, KENH.name);
  const road = fit('Nâng cấp đường giao thông liên xã An Bình – Tân Hội', 24, BO, VAO); assert.equal(road.state, 'vua', road.text); assert.equal(road.work.name, VAO.name);
});

test('bảng Sức của công ty: không còn dòng cầu, dòng trường học, nhóm hạ tầng, nhóm công nghiệp từ địa danh', () => {
  const capacity = capacityOf(own(KENH, KE, BO, VAO), { now: NOW }), ids = (list) => list.map((item) => item.id).sort();
  assert.deepEqual(ids(capacity.classes), ['giaothong', 'thuyloi']); assert.deepEqual(ids(capacity.groups), ['duong', 'ke', 'kenh']);
  assert.equal(classOf(capacity, 'thuyloi').best.name, KENH.name); assert.equal(classOf(capacity, 'giaothong').best.name, VAO.name);
  // Cầu chỉ có ở ô Hạng mục chính của hợp đồng hồ chứa: vẫn nêu là "mới có ở dạng một phần", không ra con số.
  const bridge = capacityOf(own(HO, BO), { now: NOW }).groups.find((group) => group.id === 'cau'); assert.ok(bridge && !bridge.best && bridge.part?.name === HO.name, JSON.stringify(bridge));
});

test('Chương III: địa danh trong tên hợp đồng không làm đủ được yêu cầu về hạ tầng kỹ thuật, công nghiệp; khoan phụt ở thủy điện vẫn tính cho thủy lợi', () => {
  const need = (structure, value) => ({ applies: true, similar: [{ count: 1, unit: 'công trình', structure, grade: null, value, since: '2021-01-01', role: '', quote: 'câu trích' }], finance: null, revenue: null, joint: 'phan-viec' });
  const row = (structure, value, ...contracts) => judgeNeeds(need(structure, value), { price: T(60), own: own(...contracts), now: NOW }).rows[0];
  assert.equal(row('công trình hạ tầng kỹ thuật', T(30), KENH, KE).state, 'thieu'); assert.match(row('công trình hạ tầng kỹ thuật', T(30), KENH, KE).text, /^Chưa thấy công ty mình làm công trình hạ tầng kỹ thuật nào/);
  assert.equal(row('công trình hạ tầng kỹ thuật khu công nghiệp', T(30), KP).state, 'thieu');
  assert.equal(row('công trình công nghiệp', T(30), KP).state, 'du'); assert.equal(row('công trình thủy lợi', T(30), KP).state, 'du'); assert.equal(row('công trình thủy lợi', T(30), KENH).state, 'du');
  assert.equal(row('công trình dân dụng', T(10), VAO).state, 'thieu'); assert.equal(row('công trình giao thông', T(10), VAO).state, 'du');
});
