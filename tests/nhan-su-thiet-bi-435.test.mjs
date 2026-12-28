/* ============================================================================
 *  4.35.0 — NHÂN SỰ CHỦ CHỐT VÀ THIẾT BỊ THI CÔNG: khai một lần, so với từng gói
 *
 *  Người dùng (28/12/2026): "phần mềm đã chạy rất ok nhưng mà cập nhật thêm nhiều tính năng nữa để hoàn thiện tối đa / Bạn hãy xem áp dụng thêm nhiều tính năng
 *  của đấu thầu info". Đối chiếu thì chỗ còn hở là nhân sự và thiết bị: Chương III đòi hai bảng đó, phần mềm mới chỉ liệt kê chứ chưa so với công ty.
 *
 *  Bài này khoá phần LÕI (lib/resources.js): nhận chức danh, loại máy, con số có đơn vị từ chữ người ta hay ghi; chuẩn hoá và gộp danh sách; giấy tờ sắp hết hạn;
 *  phép so từng vị trí, từng loại máy (một người chỉ đứng một vị trí, một chiếc máy chỉ tính cho một dòng, giấy hết hạn không tính, điều kiện máy không so được thì
 *  không bao giờ báo "đủ"); bảng "các gói đã đọc đòi gì".
 *  Hai trang Excel nằm ở tests/nang-luc-excel-435.test.mjs; phần nối vào Chương III, trang Hôm nay, bản tin ở tests/chuong-3-nhan-su-435.test.mjs.
 *  Mọi họ tên, chức danh, biển số là bịa.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { jobsOf, jobLabel, JOBS, gearOf, gearLabel, GEARS, SIZED_GEARS, measuresOf, MEASURE_LABEL, degreeOf, degreeRank, degreeLabel, DEGREES, certGradeOf, CERT_GRADES, ownOf, ownLabel, OWNERSHIP, isoDay, todayVN,
  normalizePerson, normalizeMachine, personKey, machineKey, safePeople, safeMachines, mergePeople, mergeMachines, papersDue, staffNeed, matchStaff, gearNeed, matchGear, demandOf, PEOPLE_MAX, MACHINES_MAX, PAPER_SOON_DAYS } from '../GiaoSuCuiBap/lib/resources.js';

const NOW = Date.parse('2026-12-28T03:00:00Z');   // 10:00 ngày 28/12/2026 giờ Việt Nam
const BINH = { id: 'ns-1', name: 'Lê Văn Bình', job: 'Chỉ huy trưởng công trường', degree: 'dai-hoc', major: 'Kỹ thuật công trình thủy', cert: 'Giám sát thi công xây dựng công trình NN&PTNT hạng II', certGrade: 'II', certExpiry: '2028-06-30', years: 12 };
const DUNG = { id: 'ns-2', name: 'Trần Quốc Dũng', job: 'Cán bộ kỹ thuật thi công', degree: 'dai-hoc', years: 7 };
const HOA = { id: 'ns-3', name: 'Phạm Thị Hoa', job: 'Cán bộ kỹ thuật thi công; cán bộ khối lượng', degree: 'cao-dang', years: 5 };
const KHANG = { id: 'ns-4', name: 'Đỗ Minh Khang', job: 'Cán bộ phụ trách an toàn lao động', degree: 'cao-dang', years: 6, safetyExpiry: '2027-01-20' };
const LONG = { id: 'ns-5', name: 'Võ Thành Long', job: 'Trắc đạc', degree: 'trung-cap', years: 9 };
const CREW = [BINH, DUNG, HOA, KHANG, LONG];
const DAO = { id: 'tb-1', kind: 'Máy đào bánh xích', spec: 'gầu 0,8 m3', count: 2, own: 'so-huu', checkExpiry: '2027-08-31' };
const BEN = { id: 'tb-2', kind: 'Ô tô tự đổ', spec: '10 tấn', count: 3, own: 'thue', checkExpiry: '2027-02-28' };
const LU = { id: 'tb-3', kind: 'Lu rung', spec: '16 tấn', count: 1, own: 'so-huu' };
const TRON = { id: 'tb-4', kind: 'Máy trộn bê tông', spec: '250 lít', count: 4, own: 'so-huu' };
const FLEET = [DAO, BEN, LU, TRON];

/* ------------------------------------------------------------------ nhận chức danh, loại máy, con số --- */
test('chức danh: nhận từ chữ người ta hay ghi; "kỹ sư" là bằng cấp chứ không phải vị trí; chức danh lạ thì không đoán', () => {
  const cases = [['Chỉ huy trưởng công trường', ['chi-huy']], ['CHT công trình', ['chi-huy']], ['Giám đốc dự án', ['chi-huy']], ['Chủ nhiệm công trình', ['chi-huy']], ['Cán bộ kỹ thuật thi công', ['ky-thuat']], ['Kỹ thuật hiện trường', ['ky-thuat']],
    ['Cán bộ phụ trách an toàn lao động', ['an-toan']], ['Cán bộ ATLĐ - VSMT', ['an-toan']], ['Cán bộ kỹ thuật phụ trách an toàn lao động', ['an-toan', 'ky-thuat']], ['Trắc đạc', ['trac-dac']], ['Cán bộ trắc địa', ['trac-dac']],
    ['Kỹ sư trắc đạc', ['trac-dac']], ['Kỹ sư thủy lợi', ['ky-thuat']], ['Kỹ sư điện', ['co-dien']], ['Cán bộ thí nghiệm', ['thi-nghiem']], ['Cán bộ quản lý chất lượng (KCS)', ['chat-luong']], ['Cán bộ khối lượng, thanh toán', ['khoi-luong']],
    ['Cán bộ vật tư', ['vat-tu']], ['Đội trưởng thi công', ['doi-truong', 'ky-thuat']], ['Công nhân lái máy đào', ['lai-may']], ['Chỉ huy trưởng; cán bộ kỹ thuật', ['chi-huy', 'ky-thuat']],
    ['Chỉ huy phó', []], ['Đại diện nhà thầu', []], ['Kế toán trưởng', []], ['Thủ kho', []], ['', []], [null, []]];
  for (const [text, want] of cases) assert.deepEqual(jobsOf(text), want, String(text));
  assert.equal(jobLabel('chi-huy'), 'chỉ huy trưởng'); assert.equal(jobLabel('khong-co'), ''); assert.equal(new Set(JOBS.map((one) => one.id)).size, JOBS.length); assert.equal(JOBS.at(-1).id, 'ky-thuat', '"kỹ thuật" là chữ chung nhất nên đứng cuối');
});
test('loại máy: thứ tự nhận có nghĩa (ô tô tưới nước không phải ô tô tự đổ, bơm bê tông không phải máy bơm nước, xúc lật không phải máy đào)', () => {
  const cases = [['Máy đào bánh xích Komatsu PC200', 'dao'], ['Máy xúc đào gầu nghịch', 'dao'], ['Máy xúc lật 1,8 m3', 'xuc-lat'], ['Máy ủi 110CV', 'ui'], ['Máy san tự hành', 'san'], ['Lu rung Sakai', 'lu'], ['Máy lu bánh thép 8-10T', 'lu'], ['Đầm rung tự hành 25T', 'lu'],
    ['Máy đầm cóc', 'dam'], ['Máy đầm dùi 1,5 kW', 'dam'], ['Máy đầm bàn', 'dam'], ['Xe bơm bê tông', 'bom-be-tong'], ['Ô tô chuyển trộn bê tông 6 m3', 'xe-be-tong'], ['Trạm trộn bê tông 60 m3/h', 'tram-tron'], ['Máy trộn bê tông 250 lít', 'tron'],
    ['Máy trộn vữa 150 lít', 'tron'], ['Máy khoan phụt vữa XY-1', 'khoan-phut'], ['Máy bơm vữa áp lực cao', 'khoan-phut'], ['Máy khoan cọc nhồi', 'khoan'], ['Máy ép cọc', 'dong-coc'], ['Cần cẩu bánh xích 25 tấn', 'cau'], ['Ô tô cẩu tự hành', 'cau'],
    ['Ô tô tưới nước 5 m3', 'tuoi'], ['Xe téc', 'tuoi'], ['Ô tô tự đổ 10 tấn', 'o-to'], ['Xe ben Howo', 'o-to'], ['Xe tải thùng 5 tấn', 'o-to'], ['Máy bơm nước 20 CV', 'bom-nuoc'], ['Máy phát điện 75 kVA', 'phat-dien'], ['Máy hàn điện 23 kW', 'han'],
    ['Máy cắt uốn thép 5 kW', 'cat-uon'], ['Máy nén khí 600 m3/h', 'nen-khi'], ['Máy rải thảm bê tông nhựa', 'rai'], ['Máy toàn đạc điện tử Leica', 'toan-dac'], ['Máy kinh vĩ', 'toan-dac'], ['Máy thủy bình', 'thuy-binh'],
    ['Bàn ghế văn phòng', ''], ['Giàn giáo thép', ''], ['', ''], [undefined, '']];
  for (const [text, want] of cases) assert.equal(gearOf(text), want, String(text));
  assert.equal(gearLabel('o-to'), 'ô tô tự đổ'); assert.equal(gearLabel(''), ''); assert.equal(new Set(GEARS.map((one) => one.id)).size, GEARS.length);
  for (const id of SIZED_GEARS) assert.ok(GEARS.some((one) => one.id === id), `${id} phải là một loại máy có thật`);
});
test('con số có đơn vị: số kiểu Việt Nam, khoảng "8-10T", mức trần "không quá", "25 m3/h" không bị đọc thêm thành "25 m3"', () => {
  const pick = (text) => measuresOf(text).map((one) => `${one.unit}:${one.value}${one.top !== one.value ? `-${one.top}` : ''}${one.max ? ':trần' : ''}`);
  assert.deepEqual(pick('Máy đào dung tích gầu ≥ 0,8 m3'), ['m3:0.8']); assert.deepEqual(pick('gầu 1.25m³'), ['m3:1.25']); assert.deepEqual(pick('Ô tô tự đổ tải trọng từ 7 tấn trở lên'), ['tan:7']);
  assert.deepEqual(pick('Lu bánh thép 8-10T'), ['tan:8-10']); assert.deepEqual(pick('Máy ủi 130÷140CV'), ['cv:130-140']); assert.deepEqual(pick('Trạm trộn 60 m3/h'), ['m3/h:60']); assert.deepEqual(pick('Máy trộn 250 lít'), ['lit:250']); assert.deepEqual(pick('Máy trộn 350L'), ['lit:350']);
  assert.deepEqual(pick('Xe tải không quá 10 tấn'), ['tan:10:trần']); assert.deepEqual(pick('Ô tô ≤ 5T'), ['tan:5:trần']); assert.deepEqual(pick('Máy phát điện 75 kVA'), ['kva:75']); assert.deepEqual(pick('Máy hàn 23 kW'), ['kw:23']);
  assert.deepEqual(pick('Lu rung 16 tấn, lực rung 25 tấn'), ['tan:16', 'tan:25']); assert.deepEqual(pick('Máy đào PC200'), [], 'số hiệu máy không phải công suất'); assert.deepEqual(pick('Máy trộn bê tông'), []); assert.deepEqual(pick(''), []);
  for (const unit of ['m3/h', 'm3', 'tan', 'lit', 'kw', 'kva', 'cv']) assert.ok(MEASURE_LABEL[unit], unit);
});
test('trình độ, hạng chứng chỉ, sở hữu hay thuê: nhận từ chữ, không nhận ra thì để trống', () => {
  assert.deepEqual(['Đại học', 'Kỹ sư thủy lợi', 'Cử nhân kinh tế', 'Thạc sĩ', 'Cao đẳng xây dựng', 'Trung cấp', 'trung học chuyên nghiệp', '12/12', ''].map(degreeOf), ['dai-hoc', 'dai-hoc', 'dai-hoc', 'sau-dai-hoc', 'cao-dang', 'trung-cap', 'trung-cap', '', '']);
  assert.deepEqual(['Sau đại học', 'Thạc sĩ kỹ thuật, kỹ sư thủy lợi', 'Kỹ sư, cao đẳng nghề'].map(degreeOf), ['sau-dai-hoc', 'sau-dai-hoc', 'dai-hoc'], 'ghi mấy mức thì lấy mức cao nhất; "sau đại học" không phải "đại học"');
  assert.ok(degreeRank('sau-dai-hoc') > degreeRank('dai-hoc') && degreeRank('dai-hoc') > degreeRank('cao-dang') && degreeRank('cao-dang') > degreeRank('trung-cap')); assert.equal(degreeRank('tieu-hoc'), -1); assert.equal(degreeLabel('cao-dang'), 'Cao đẳng'); assert.equal(DEGREES.length, 4);
  assert.deepEqual(['Giám sát hạng II', 'hạng 3', 'Hạng I', 'hạng iii trở lên', 'Chỉ huy trưởng hạng', 'II', ''].map(certGradeOf), ['II', 'III', 'I', 'III', '', '', '']); assert.deepEqual(CERT_GRADES, ['I', 'II', 'III']);
  assert.deepEqual(['Sở hữu', 'của công ty', 'tự có', 'Thuê', 'đi thuê', 'Huy động theo hợp đồng nguyên tắc', 'mượn', ''].map(ownOf), ['so-huu', 'so-huu', 'so-huu', 'thue', 'thue', 'thue', '', '']); assert.equal(ownLabel('thue'), 'Thuê'); assert.equal(OWNERSHIP.length, 2);
  assert.deepEqual(['2027-02-28', '2027-02-30', '31/12/2027', '2027-13-01', '1989-01-01', '2028-02-29', '2027-06-30T10:00:00Z', null].map(isoDay), ['2027-02-28', '', '', '', '', '2028-02-29', '2027-06-30', '']);
  assert.equal(todayVN(Date.parse('2026-12-27T16:59:00Z')), '2026-12-27'); assert.equal(todayVN(Date.parse('2026-12-27T17:00:00Z')), '2026-12-28', '00:00 giờ Việt Nam là 17:00 UTC hôm trước');
});

/* ------------------------------------------------------------------ chuẩn hoá và gộp danh sách --- */
test('một người: phải có chức danh; trường không khai thì không có trong bản ghi; ngày sai, số năm sai bị bỏ; hạng lấy từ ô chứng chỉ khi ô hạng trống', () => {
  assert.deepEqual(normalizePerson({ id: 'a b/c', name: '  Lê   Văn Bình ', job: ' Chỉ huy trưởng ', degree: 'Kỹ sư thủy lợi', cert: 'Giám sát NN&PTNT hạng II', certExpiry: '2028-06-30', years: '12', safetyExpiry: '31/12/2027', busyAt: '', note: null, la: 1 }),
    { id: 'abc', job: 'Chỉ huy trưởng', name: 'Lê Văn Bình', degree: 'dai-hoc', cert: 'Giám sát NN&PTNT hạng II', certGrade: 'II', certExpiry: '2028-06-30', years: 12 });
  assert.deepEqual(normalizePerson({ job: 'Trắc đạc' }), { id: '', job: 'Trắc đạc' }); assert.deepEqual(normalizePerson({ job: 'Trắc đạc', certGrade: 'IV', years: 0, degree: 'tiểu học' }), { id: '', job: 'Trắc đạc' });
  assert.equal(normalizePerson({ job: 'Trắc đạc', certGrade: 'III', cert: 'Khảo sát địa hình hạng II' }).certGrade, 'III', 'ô hạng đã ghi thì dùng ô hạng'); assert.equal(normalizePerson({ job: 'Trắc đạc', years: 61 }).years, undefined); assert.equal(normalizePerson({ job: 'Trắc đạc', years: 7.4 }).years, 7);
  for (const bad of [{}, { name: 'Lê Văn Bình' }, { job: '' }, { job: 'ab' }, null, 'Chỉ huy trưởng', [], 5]) assert.equal(normalizePerson(bad), null, JSON.stringify(bad));
  assert.equal(normalizePerson({ job: 'x'.repeat(300), name: 'y'.repeat(300), cert: 'z'.repeat(300) }).job.length, 120);
});
test('một dòng thiết bị: phải có loại; số lượng trống hoặc sai là 1; sở hữu hay thuê nhận cả chữ lẫn mã', () => {
  assert.deepEqual(normalizeMachine({ id: 'tb 1', kind: ' Máy đào   bánh xích ', spec: 'gầu 0,8 m3', count: '2', own: 'Sở hữu', plate: '49XA-0123', checkExpiry: '2027-08-31', busyAt: 'Kè suối', note: '' }),
    { id: 'tb1', kind: 'Máy đào bánh xích', count: 2, spec: 'gầu 0,8 m3', own: 'so-huu', plate: '49XA-0123', checkExpiry: '2027-08-31', busyAt: 'Kè suối' });
  assert.deepEqual(normalizeMachine({ kind: 'Lu rung' }), { id: '', kind: 'Lu rung', count: 1 }); assert.deepEqual([0, -3, 'hai', 1000, 2.6, ''].map((count) => normalizeMachine({ kind: 'Lu rung', count }).count), [1, 1, 1, 1, 3, 1]);
  assert.equal(normalizeMachine({ kind: 'Lu rung', own: 'thue' }).own, 'thue'); assert.equal(normalizeMachine({ kind: 'Lu rung', own: 'mượn' }).own, undefined); assert.equal(normalizeMachine({ kind: 'Lu rung', checkExpiry: '30/02/2027' }).checkExpiry, undefined);
  for (const bad of [{}, { kind: 'x' }, { spec: '10 tấn' }, null, 'Máy đào', []]) assert.equal(normalizeMachine(bad), null, JSON.stringify(bad));
});
test('danh sách: bỏ dòng trùng (cùng họ tên và chức danh; cùng loại, thông số, biển số), mã không trùng nhau, không vượt mức', () => {
  const people = safePeople([BINH, { ...BINH, id: 'khac', years: 3 }, { name: 'lê văn bình', job: 'CHỈ HUY TRƯỞNG CÔNG TRƯỜNG' }, { ...DUNG, id: 'ns-1' }, { job: 'Trắc đạc' }, { job: 'Trắc đạc', cert: 'Khảo sát hạng III' }, { job: 'Trắc đạc' }, null, 'x']);
  assert.deepEqual(people.map((one) => [one.id, one.name || '', one.job]), [['ns-1', 'Lê Văn Bình', 'Chỉ huy trưởng công trường'], ['ns-1-2', 'Trần Quốc Dũng', 'Cán bộ kỹ thuật thi công'], ['ns-3', '', 'Trắc đạc'], ['ns-4', '', 'Trắc đạc']]);
  assert.equal(people[0].years, 12, 'dòng đầu được giữ'); assert.notEqual(personKey({ job: 'Trắc đạc' }), personKey({ job: 'Trắc đạc', cert: 'Khảo sát hạng III' }), 'không ghi tên thì phân biệt bằng chứng chỉ');
  const fleet = safeMachines([DAO, { ...DAO, id: 'x', count: 9 }, { ...DAO, id: 'y', plate: '49XA-0456' }, { kind: 'máy đào bánh xích', spec: 'GẦU 0,8 M3' }, BEN]);
  assert.deepEqual(fleet.map((one) => [one.id, one.count, one.plate || '']), [['tb-1', 2, ''], ['y', 2, '49XA-0456'], ['tb-2', 3, '']]); assert.equal(machineKey(DAO), machineKey({ kind: 'MÁY ĐÀO  bánh xích', spec: 'gầu 0,8 m3' }));
  assert.equal(safePeople(Array.from({ length: PEOPLE_MAX + 30 }, (_, i) => ({ job: 'Công nhân', name: `Người ${i}` }))).length, PEOPLE_MAX); assert.equal(safeMachines(Array.from({ length: MACHINES_MAX + 5 }, (_, i) => ({ kind: 'Máy đầm', plate: `M${i}` }))).length, MACHINES_MAX);
  assert.deepEqual([safePeople(null), safePeople('x'), safeMachines(undefined), safeMachines({})], [[], [], [], []]);
});
test('nạp một loạt dòng: thêm thì dòng trùng được cập nhật và giữ mã cũ, dòng khác giữ nguyên; thay thì chỉ còn các dòng trong tệp', () => {
  let n = 0; const newId = () => `moi-${++n}`;
  const added = mergePeople([BINH, DUNG], [{ ...BINH, id: 'la', years: 13 }, { name: 'Trần Quốc Dũng', job: 'Cán bộ kỹ thuật thi công', degree: 'dai-hoc', years: 7 }, LONG, { name: 'Không chức danh' }, LONG], { mode: 'them', newId });
  assert.deepEqual([added.added, added.updated, added.same, added.removed, added.dropped], [1, 1, 1, 0, 0]); assert.deepEqual(added.list.map((one) => [one.id, one.name, one.years]), [['ns-1', 'Lê Văn Bình', 13], ['ns-2', 'Trần Quốc Dũng', 7], ['moi-1', 'Võ Thành Long', 9]]);
  const kept = mergePeople([BINH, DUNG, HOA], [LONG], { mode: 'them', newId }); assert.deepEqual(kept.list.map((one) => one.name), ['Võ Thành Long', 'Lê Văn Bình', 'Trần Quốc Dũng', 'Phạm Thị Hoa'], 'dòng mới đứng trước, dòng cũ giữ nguyên');
  const replaced = mergePeople([BINH, DUNG, HOA], [{ ...BINH, id: '' }, LONG], { mode: 'thay', newId }); assert.deepEqual([replaced.added, replaced.same, replaced.removed, replaced.list.length], [1, 1, 2, 2]);
  assert.deepEqual(mergePeople([BINH], [], {}).list.map((one) => one.id), ['ns-1']); assert.deepEqual(mergePeople([BINH], 'x', { mode: 'la' }).list.length, 1, 'chế độ lạ thì là thêm'); assert.match(mergePeople([], [LONG]).list[0].id, /^ns-[a-z0-9]+$/);
  const machines = mergeMachines([DAO, BEN], [{ kind: 'Máy đào bánh xích', spec: 'gầu 0,8 m3', count: 3 }, LU], { newId }); assert.deepEqual([machines.added, machines.updated, machines.same], [1, 1, 0]); assert.deepEqual(machines.list.map((one) => [one.id, one.count]), [['tb-1', 3], ['moi-4', 1], ['tb-2', 3]]);
  assert.equal(machines.list[0].own, undefined, 'dòng trong tệp không ghi sở hữu hay thuê thì ô đó thành trống: tệp là bản mới nhất'); assert.equal(mergeMachines(undefined, [DAO]).added, 1);
  const full = mergePeople(Array.from({ length: PEOPLE_MAX }, (_, i) => ({ id: `c${i}`, job: 'Công nhân', name: `Người ${i}` })), [LONG, KHANG]); assert.equal(full.list.length, PEOPLE_MAX); assert.equal(full.dropped, 2);
});

/* ------------------------------------------------------------------ giấy tờ sắp hết hạn --- */
test('giấy tờ sắp hết hạn: chứng chỉ hành nghề, chứng nhận an toàn, kiểm định máy; đã hết hạn và còn dưới 60 ngày, gần nhất trước; tính ngày theo giờ Việt Nam', () => {
  const people = [{ ...BINH, certExpiry: '2027-01-02' }, KHANG, { ...LONG, certExpiry: '2027-02-26', safetyExpiry: '2027-02-27' }, { job: 'Đội trưởng', certExpiry: '2026-12-28' }], machines = [{ ...BEN, checkExpiry: '2026-11-30' }, DAO, { kind: 'Máy toàn đạc', checkExpiry: '2027-02-26' }];
  const due = papersDue({ people, machines }, NOW);
  assert.deepEqual(due.map((one) => [one.type, one.label, one.date, one.left, one.expired]), [['kiem-dinh', 'Ô tô tự đổ 10 tấn', '2026-11-30', -28, true], ['chung-chi', 'Đội trưởng', '2026-12-28', 0, false], ['chung-chi', 'Lê Văn Bình', '2027-01-02', 5, false],
    ['an-toan', 'Đỗ Minh Khang', '2027-01-20', 23, false], ['kiem-dinh', 'Máy toàn đạc', '2027-02-26', 60, false], ['chung-chi', 'Võ Thành Long', '2027-02-26', 60, false]]);
  assert.deepEqual(due.map((one) => one.what), ['Kiểm định thiết bị', 'Chứng chỉ hành nghề', 'Chứng chỉ hành nghề', 'Chứng nhận an toàn lao động', 'Kiểm định thiết bị', 'Chứng chỉ hành nghề']);
  assert.deepEqual(due.slice(0, 3).map((one) => one.text), ['Kiểm định Ô tô tự đổ 10 tấn đã hết hạn ngày 30/11/2026', 'Chứng chỉ hành nghề của Đội trưởng hết hạn hôm nay', 'Chứng chỉ hành nghề của Lê Văn Bình hết hạn ngày 02/01/2027, còn 5 ngày']);
  assert.equal(PAPER_SOON_DAYS, 60); assert.equal(papersDue({ people, machines }, NOW, { days: 7 }).length, 3); assert.deepEqual(papersDue({ people: [DUNG], machines: [LU] }, NOW), []); assert.deepEqual(papersDue(undefined, NOW), []); assert.deepEqual(papersDue({ people: 'x' }, NOW), []);
  // 23:30 ngày 27/12 giờ Việt Nam (16:30 UTC) thì giấy hết hạn ngày 28 còn 1 ngày; nửa tiếng sau đã là ngày 28.
  const one = { people: [{ job: 'Đội trưởng', certExpiry: '2026-12-28' }] }; assert.equal(papersDue(one, Date.parse('2026-12-27T16:30:00Z'))[0].left, 1); assert.equal(papersDue(one, Date.parse('2026-12-27T17:30:00Z'))[0].left, 0);
});

/* ------------------------------------------------------------------ so nhân sự với bảng Chương III đòi --- */
const STAFF = [
  { text: 'Chỉ huy trưởng công trình', count: 1, more: ['7 năm kinh nghiệm', 'Tốt nghiệp đại học trở lên; có chứng chỉ hành nghề hạng III trở lên'] },
  { text: 'Cán bộ kỹ thuật thi công', count: 2, more: ['5 năm kinh nghiệm', 'Tốt nghiệp đại học hoặc cao đẳng'] },
  { text: 'Cán bộ phụ trách an toàn lao động', count: 1, more: ['Cao đẳng trở lên'] },
  { text: 'Cán bộ trắc đạc', count: 1, more: [] }
];
const states = (got) => got.items.map((one) => one.state);
test('một vị trí hồ sơ đòi → cần gì: chức danh, trình độ thấp nhất được chấp nhận, hạng chứng chỉ, số năm; ô ghi "hoặc" thì số năm không phải mức bắt buộc', () => {
  assert.deepEqual(staffNeed(STAFF[0]), { job: 'chi-huy', degree: 'dai-hoc', grade: 'III', cert: true, years: 7, beyond: false }); assert.deepEqual(staffNeed(STAFF[1]), { job: 'ky-thuat', degree: 'cao-dang', grade: '', cert: false, years: 5, beyond: false });
  assert.deepEqual(staffNeed(STAFF[3]), { job: 'trac-dac', degree: '', grade: '', cert: false, years: 0, beyond: false }); assert.deepEqual(staffNeed({ text: 'Thủ kho', count: 1 }), { job: '', degree: '', grade: '', cert: false, years: 0, beyond: false });
  assert.equal(staffNeed({ text: 'Chỉ huy trưởng', more: ['Kinh nghiệm công việc tương tự: Tối thiểu 05 năm hoặc tối thiểu 01 hợp đồng'] }).years, 0); assert.equal(staffNeed({ text: 'Chỉ huy trưởng', more: ['Kinh nghiệm công việc tương tự: Tối thiểu 05 năm hoặc tối thiểu 01 hợp đồng'] }).beyond, true);
  assert.equal(staffNeed({ text: 'Chỉ huy trưởng', more: ['Trong 5 năm gần đây đã làm chỉ huy trưởng 01 công trình cấp III'] }).years, 0, '"trong 5 năm gần đây" không phải số năm kinh nghiệm'); assert.equal(staffNeed({ text: 'Chỉ huy trưởng', more: ['Trong 5 năm gần đây đã làm chỉ huy trưởng 01 công trình cấp III'] }).beyond, true);
  assert.equal(staffNeed({ text: 'Cán bộ kỹ thuật', more: ['có ít nhất 3 năm công tác'] }).years, 3); assert.equal(staffNeed({ text: 'Chỉ huy trưởng, đã làm chỉ huy trưởng 01 công trình tương tự', more: [] }).beyond, true, 'điều kiện ghi ngay trong ô tên vị trí');
  assert.equal(staffNeed({ text: 'Cán bộ an toàn', more: ['Có chứng nhận huấn luyện an toàn lao động'] }).beyond, true); assert.equal(staffNeed({ text: 'Chỉ huy trưởng', more: ['chứng chỉ hành nghề giám sát'] }).cert, true);
});
test('số năm kinh nghiệm hồ sơ đòi: chỉ nhận con số nói về kinh nghiệm; ô có "hoặc", ô nói công việc tương tự, hoặc ghi nhiều mức thì không dùng để báo "đủ"', () => {
  const need = (more, text = 'Cán bộ kỹ thuật thi công') => { const got = staffNeed({ text, more: [].concat(more) }); return [got.years, got.beyond]; };
  assert.deepEqual(need('Có ít nhất 05 năm kinh nghiệm thi công công trình thủy lợi'), [5, true]); assert.deepEqual(need('5 năm kinh nghiệm'), [5, false]); assert.deepEqual(need('Tốt nghiệp đại học từ 3 năm trở lên'), [3, false]);
  assert.deepEqual(need('Kinh nghiệm: đã tham gia thi công xây dựng thủy lợi, hồ đập, kênh mương với thời gian tối thiểu 05 năm'), [5, false], 'ô mở đầu bằng "Kinh nghiệm" thì con số đứng xa chữ đó vẫn là số năm kinh nghiệm');
  // Hai cách đáp ứng trong một ô: con số không dùng để loại người, và vị trí không bao giờ được báo "đủ".
  assert.deepEqual(need('Tối thiểu 05 năm kinh nghiệm hoặc đã làm chỉ huy trưởng 01 công trình tương tự'), [0, true]); assert.deepEqual(need('Đại học từ 3 năm kinh nghiệm hoặc cao đẳng từ 5 năm kinh nghiệm'), [0, true], 'không có chữ nào khác báo hiệu, riêng chữ "hoặc" đã đủ để phải xem');
  // Nhiều mức: dưới mức thấp nhất thì cách nào cũng trượt, còn lại phải đối chiếu.
  assert.deepEqual(need('Đại học: 3 năm kinh nghiệm; cao đẳng: 5 năm kinh nghiệm'), [3, true]); assert.deepEqual(need(['3 năm kinh nghiệm', 'Có 3 năm công tác trong ngành']), [3, false], 'hai ô cùng một mức thì không phải nhiều mức');
  // Số năm làm công việc tương tự không phải tổng số năm kinh nghiệm.
  assert.deepEqual(need(['7 năm kinh nghiệm', '5 năm làm công việc tương tự']), [7, true]); assert.deepEqual(need('Kinh nghiệm công việc tương tự: Tối thiểu 05 năm'), [0, true]); assert.deepEqual(need('Kinh nghiệm công việc tương tự: 3 năm'), [0, true]);
  // Con số năm nói chuyện khác.
  assert.deepEqual(need('Có kinh nghiệm làm chỉ huy trưởng trong 5 năm gần đây'), [0, false]); assert.deepEqual(need('Kinh nghiệm: trong vòng 3 năm đã thi công 2 công trình'), [0, true]); assert.deepEqual(need('Hợp đồng lao động với nhà thầu từ 2 năm trở lên'), [0, true]);
  assert.deepEqual(need('Tuổi nghề 45 năm kinh nghiệm'), [0, false], 'con số ngoài khoảng 1 tới 40 thì bỏ');
  // Tới phép so: cao đẳng 1 năm với ô "đại học 3 năm hoặc cao đẳng 5 năm" là "phải xem", không phải "đủ" và cũng không bị loại.
  const either = matchStaff([{ text: 'Cán bộ kỹ thuật thi công', count: 1, more: ['Đại học từ 3 năm kinh nghiệm hoặc cao đẳng từ 5 năm kinh nghiệm'] }], [{ ...HOA, years: 1 }], { now: NOW }); assert.equal(either.items[0].state, 'xem'); assert.match(either.items[0].note, /^Hồ sơ còn điều kiện máy không so được/);
  const tiers = [{ text: 'Cán bộ kỹ thuật thi công', count: 1, more: ['Đại học: 3 năm kinh nghiệm; cao đẳng: 5 năm kinh nghiệm'] }];
  assert.equal(matchStaff(tiers, [{ ...HOA, years: 2 }], { now: NOW }).items[0].state, 'thieu'); assert.match(matchStaff(tiers, [{ ...HOA, years: 2 }], { now: NOW }).items[0].note, /\(2 năm kinh nghiệm, hồ sơ đòi 3 năm\)/); assert.equal(matchStaff(tiers, [{ ...HOA, years: 4 }], { now: NOW }).items[0].state, 'xem');
});
test('so nhân sự: đủ người đúng chức danh và đạt các điều kiện đọc được thì "đủ"; mỗi người chỉ đứng một vị trí', () => {
  const got = matchStaff(STAFF, CREW, { now: NOW });
  assert.deepEqual([got.state, got.total, got.short], ['du', 5, 0]); assert.deepEqual(states(got), ['du', 'du', 'du', 'du']); assert.equal(got.text, 'Xếp đủ người cho 4 vị trí, các điều kiện đọc được đều đạt.');
  assert.deepEqual(got.items.map((one) => one.have), [['Lê Văn Bình (Chỉ huy trưởng công trường)'], ['Trần Quốc Dũng (Cán bộ kỹ thuật thi công)', 'Phạm Thị Hoa (Cán bộ kỹ thuật thi công; cán bộ khối lượng)'], ['Đỗ Minh Khang (Cán bộ phụ trách an toàn lao động)'], ['Võ Thành Long (Trắc đạc)']]);
  // Một người khai hai chức danh chỉ được tính một lần: Bình vừa là chỉ huy trưởng vừa là kỹ thuật, hồ sơ đòi 1 chỉ huy trưởng và 2 kỹ thuật mà công ty chỉ có Bình và Dũng.
  const two = matchStaff(STAFF.slice(0, 2), [{ ...BINH, job: 'Chỉ huy trưởng; cán bộ kỹ thuật' }, DUNG], { now: NOW }); assert.deepEqual(states(two), ['du', 'thieu']); assert.match(two.items[1].note, /^Mới xếp được 1 trong 2 người\./); assert.equal(two.short, 1);
  // Xếp sao cho được nhiều chỗ nhất: người đứng được cả hai vị trí phải nhường vị trí mà chỉ mình người kia không đứng được.
  const swap = matchStaff([{ text: 'Cán bộ kỹ thuật thi công', count: 1 }, { text: 'Cán bộ trắc đạc', count: 1 }], [{ id: 'a', name: 'An', job: 'Kỹ thuật thi công; trắc đạc' }, { id: 'b', name: 'Ba', job: 'Kỹ thuật thi công' }], { now: NOW });
  assert.deepEqual(states(swap), ['du', 'du']); assert.deepEqual(swap.items.map((one) => one.have[0]), ['Ba (Kỹ thuật thi công)', 'An (Kỹ thuật thi công; trắc đạc)']);
  assert.equal(matchStaff(STAFF, CREW.map((one) => ({ ...one, busyAt: one.id === 'ns-5' ? 'Kè suối Đạ Ròn' : '' })), { now: NOW }).items[3].have[0], 'Võ Thành Long (Trắc đạc), đang ở Kè suối Đạ Ròn');
});
test('so nhân sự: thiếu thì nói thiếu vị trí nào và vì sao người đã khai không tính được (trình độ, số năm, hạng, chứng chỉ hết hạn)', () => {
  const none = matchStaff(STAFF, CREW.filter((one) => one !== KHANG), { now: NOW }); assert.deepEqual(states(none), ['du', 'du', 'thieu', 'du']); assert.equal(none.state, 'thieu'); assert.equal(none.text, 'Thiếu 1 trong 4 vị trí: Cán bộ phụ trách an toàn lao động.'); assert.equal(none.items[2].note, 'Chưa có ai khai chức danh an toàn lao động.');
  const cases = [[{ ...BINH, degree: 'cao-dang' }, /Không tính: Lê Văn Bình \(Chỉ huy trưởng công trường\) \(trình độ cao đẳng, hồ sơ đòi đại học\)\.$/], [{ ...BINH, years: 5 }, /\(5 năm kinh nghiệm, hồ sơ đòi 7 năm\)/],
    [{ ...BINH, certExpiry: '2026-12-27' }, /\(chứng chỉ hết hạn 27\/12\/2026\)/], [{ ...BINH, cert: 'Giám sát hạng III', certGrade: 'III' }, null]];
  for (const [person, why] of cases) { const got = matchStaff([STAFF[0]], [person], { now: NOW }); if (why) { assert.equal(got.items[0].state, 'thieu', JSON.stringify(person)); assert.match(got.items[0].note, /^Người đã khai chức danh này không tính được\./); assert.match(got.items[0].note, why); } else assert.equal(got.items[0].state, 'du'); }
  assert.match(matchStaff([{ text: 'Chỉ huy trưởng', count: 1, more: ['chứng chỉ hành nghề hạng II'] }], [{ ...BINH, certGrade: 'III', cert: 'Giám sát hạng III' }], { now: NOW }).items[0].note, /\(chứng chỉ hạng III, hồ sơ đòi hạng II\)/);
  assert.equal(matchStaff([STAFF[0]], [{ ...BINH, certExpiry: '2026-12-28' }], { now: NOW }).items[0].state, 'du', 'chứng chỉ còn hạn tới hết hôm nay');
  // Chứng chỉ chỉ xét khi vị trí đòi chứng chỉ: cán bộ kỹ thuật không bị loại vì một chứng chỉ đã hết hạn.
  assert.equal(matchStaff([{ text: 'Cán bộ kỹ thuật thi công', count: 1 }], [{ ...DUNG, cert: 'Giám sát hạng III', certExpiry: '2020-01-01' }], { now: NOW }).items[0].state, 'du');
  const five = matchStaff([{ text: 'Công nhân', count: 6 }, ...STAFF], CREW, { now: NOW }); assert.equal(five.text, 'Thiếu 1 trong 5 vị trí: Công nhân.'); assert.equal(five.items[0].note, 'Chưa có ai khai chức danh công nhân, lái máy.');
  const many = matchStaff(Array.from({ length: 6 }, (_, i) => ({ text: `Cán bộ thí nghiệm số ${i + 1}`, count: 1 })), CREW, { now: NOW }); assert.match(many.text, /^Thiếu 6 trong 6 vị trí: .*Cán bộ thí nghiệm số 4…\.$/);
});
test('so nhân sự: điều chưa khai hoặc điều kiện máy không so được thì chỉ là "phải xem", không bao giờ "đủ"', () => {
  const blank = matchStaff([STAFF[0]], [{ id: 'x', name: 'Bùi Anh Tú', job: 'Chỉ huy trưởng' }], { now: NOW }); assert.equal(blank.items[0].state, 'xem'); assert.equal(blank.state, 'xem');
  assert.equal(blank.items[0].note, 'Người được xếp chưa khai chứng chỉ hành nghề, chưa khai trình độ, chưa khai số năm kinh nghiệm.'); assert.equal(blank.text, 'Xếp đủ người cho 1 vị trí theo chức danh đã khai. Còn điều kiện phải đối chiếu, xem từng vị trí bên dưới.');
  assert.match(matchStaff([STAFF[0]], [{ ...BINH, certExpiry: '' }], { now: NOW }).items[0].note, /chưa khai hạn chứng chỉ/); assert.match(matchStaff([STAFF[0]], [{ ...BINH, certGrade: '', cert: 'Giám sát công trình thủy lợi' }], { now: NOW }).items[0].note, /chưa khai hạng chứng chỉ/);
  const beyond = matchStaff([{ text: 'Chỉ huy trưởng công trình', count: 1, more: ['7 năm kinh nghiệm', '5 năm làm công việc tương tự', 'Đại học'] }], [BINH], { now: NOW }); assert.equal(beyond.items[0].state, 'xem'); assert.match(beyond.items[0].note, /^Hồ sơ còn điều kiện máy không so được/);
  // Có người đủ mọi điều thì xếp người đó, không xếp người còn điều chưa khai.
  const best = matchStaff([STAFF[0]], [{ id: 'x', name: 'Bùi Anh Tú', job: 'Chỉ huy trưởng' }, BINH], { now: NOW }); assert.equal(best.items[0].state, 'du'); assert.deepEqual(best.items[0].have, ['Lê Văn Bình (Chỉ huy trưởng công trường)']);
  // Chức danh máy không nhận ra: so theo chữ, quá nửa số chữ có nghĩa trùng thì coi là cùng chức danh.
  assert.equal(matchStaff([{ text: 'Bảo vệ công trường', count: 1 }], [{ id: 'k', name: 'Hồ Sỹ Nam', job: 'Thủ kho' }], { now: NOW }).items[0].state, 'thieu'); assert.equal(matchStaff([{ text: 'Thủ kho', count: 1 }], [{ id: 'k', name: 'Hồ Sỹ Nam', job: 'Thủ kho công trường' }], { now: NOW }).items[0].state, 'du');
  assert.equal(matchStaff([{ text: 'Thủ kho công trường', count: 1 }], [{ id: 'k', name: 'Hồ Sỹ Nam', job: 'Thủ kho' }], { now: NOW }).items[0].state, 'du', '"công trường" là chữ đệm, không tính');
  assert.equal(matchStaff([{ text: 'Thủ kho', count: 1 }], CREW, { now: NOW }).items[0].note, 'Chưa thấy ai khai chức danh này.');
});
test('so nhân sự: chưa khai ai thì nói là chưa khai; gói không có bảng nhân sự thì không có gì để so', () => {
  const blank = matchStaff(STAFF, [], { now: NOW }); assert.deepEqual([blank.state, blank.text, blank.total, blank.short], ['chua', 'Chưa khai nhân sự ở trang Năng lực công ty.', 5, 0]); assert.deepEqual(states(blank), ['chua', 'chua', 'chua', 'chua']); assert.deepEqual(blank.items[0].more, STAFF[0].more);
  assert.equal(matchStaff(STAFF, undefined, { now: NOW }).state, 'chua'); assert.equal(matchStaff(STAFF, [{ name: 'Không chức danh' }], { now: NOW }).state, 'chua');
  for (const none of [[], null, undefined, 'x', [{ text: '', count: 1 }], [{ text: 'Chỉ huy trưởng', count: 0 }], [{ count: 2 }]]) assert.equal(matchStaff(none, CREW, { now: NOW }), null, JSON.stringify(none));
  assert.deepEqual(matchStaff([{ text: 'Chỉ huy trưởng', count: 1, more: ['a', '', 5, 'b', 'c', 'd'] }], CREW, { now: NOW }).items[0].more, ['a', 'b', 'c'], 'ô điều kiện hỏng bị bỏ, giữ tối đa ba ô');
});

/* ------------------------------------------------------------------ so thiết bị với bảng Chương III đòi --- */
const GEAR = [{ text: 'Máy đào dung tích gầu ≥ 0,8 m3', count: 2 }, { text: 'Ô tô tự đổ tải trọng ≥ 7 tấn', count: 3 }, { text: 'Máy trộn bê tông ≥ 250 lít', count: 2 }, { text: 'Máy lu rung ≥ 16 tấn', count: 1 }];
test('một dòng thiết bị hồ sơ đòi → loại máy và con số; hai con số cùng đơn vị thì lấy số nhỏ và đánh dấu là chưa chắc', () => {
  assert.deepEqual(gearNeed(GEAR[0]), { kind: 'dao', measures: [{ unit: 'm3', value: 0.8, top: 0.8, max: false }] }); assert.deepEqual(gearNeed({ text: 'Máy đầm dùi' }), { kind: 'dam', measures: [] }); assert.deepEqual(gearNeed({ text: 'Giàn giáo' }), { kind: '', measures: [] });
  const vague = gearNeed({ text: 'Lu rung 16 tấn, lực rung 25 tấn' }); assert.deepEqual([vague.measures.length, vague.measures[0].value, vague.measures[0].vague], [1, 16, true]);
  assert.deepEqual(gearNeed({ text: 'Máy đào', more: ['dung tích gầu từ 0,5 m3', 'công suất 110 CV'] }).measures.map((one) => [one.unit, one.value]), [['m3', 0.5], ['cv', 110]]);
});
test('so thiết bị: đủ loại, đủ số, đủ công suất thì "đủ"; có máy thuê thì nhắc kèm hợp đồng thuê', () => {
  const got = matchGear(GEAR, FLEET, { now: NOW });
  assert.deepEqual([got.state, got.total, got.short, got.rented], ['du', 8, 0, true]); assert.deepEqual(states(got), ['du', 'du', 'du', 'du']); assert.equal(got.text, 'Đủ 4 loại máy hồ sơ đòi. Trong đó có máy thuê: nhớ kèm hợp đồng thuê.');
  assert.deepEqual(got.items.map((one) => one.have), [['2 Máy đào bánh xích gầu 0,8 m3'], ['3 Ô tô tự đổ 10 tấn (thuê)'], ['2 Máy trộn bê tông 250 lít'], ['Lu rung 16 tấn']]);
  assert.equal(matchGear(GEAR, FLEET.map((one) => ({ ...one, own: 'so-huu' })), { now: NOW }).text, 'Đủ 4 loại máy hồ sơ đòi.');
  assert.equal(matchGear([{ text: 'Xe tải không quá 10 tấn', count: 1 }], [BEN], { now: NOW }).state, 'du'); assert.equal(matchGear([{ text: 'Xe tải không quá 5 tấn', count: 1 }], [BEN], { now: NOW }).state, 'thieu');
  assert.equal(matchGear([{ text: 'Lu bánh thép 8-10T', count: 1 }], [{ kind: 'Lu bánh thép', spec: '8 tấn' }], { now: NOW }).state, 'du'); assert.equal(matchGear([{ text: 'Lu bánh thép 8-10T', count: 1 }], [{ kind: 'Lu bánh thép', spec: '6 tấn' }], { now: NOW }).state, 'thieu');
});
test('so thiết bị: thiếu số lượng, sai công suất, hết kiểm định thì "thiếu" kèm lý do; chưa ghi công suất thì "phải xem"', () => {
  const few = matchGear(GEAR, [{ ...DAO, count: 1 }, BEN, LU, TRON], { now: NOW }); assert.deepEqual(states(few), ['thieu', 'du', 'du', 'du']); assert.equal(few.items[0].note, 'Mới có 1 trong 2 chiếc.'); assert.equal(few.text, 'Thiếu 1 trong 4 loại máy: Máy đào dung tích gầu ≥ 0,8 m3.');
  const small = matchGear(GEAR, [DAO, BEN, { ...LU, spec: '12 tấn' }, TRON], { now: NOW }); assert.equal(small.items[3].state, 'thieu'); assert.equal(small.items[3].note, 'Máy đúng loại không tính được. Không tính: Lu rung 12 tấn (12 tấn, hồ sơ đòi từ 16 tấn).');
  const expired = matchGear(GEAR, [DAO, { ...BEN, checkExpiry: '2026-12-27' }, LU, TRON], { now: NOW }); assert.equal(expired.items[1].state, 'thieu'); assert.match(expired.items[1].note, /Không tính: 3 Ô tô tự đổ 10 tấn \(thuê\) \(kiểm định hết hạn 27\/12\/2026\)\.$/); assert.equal(expired.rented, false, 'máy thuê không được tính thì không nhắc hợp đồng thuê');
  assert.equal(matchGear(GEAR, [DAO, { ...BEN, checkExpiry: '2026-12-28' }, LU, TRON], { now: NOW }).items[1].state, 'du', 'kiểm định còn hạn tới hết hôm nay');
  const blank = matchGear(GEAR, [DAO, BEN, { ...LU, spec: '' }, TRON], { now: NOW }); assert.equal(blank.items[3].state, 'xem'); assert.equal(blank.items[3].note, 'Có 1 chiếc đúng loại, nhưng chưa ghi tấn nên chưa so chắc được công suất.'); assert.equal(blank.state, 'xem'); assert.equal(blank.text, 'Đủ 4 loại máy theo tên, còn loại chưa so chắc được công suất. Xem từng loại bên dưới.');
  assert.equal(matchGear([{ text: 'Máy khoan phụt vữa', count: 1 }], FLEET, { now: NOW }).items[0].note, 'Chưa có máy loại này trong danh sách.'); assert.equal(matchGear([{ text: 'Lu rung 16 tấn, lực rung 25 tấn', count: 1 }], [LU], { now: NOW }).items[0].state, 'xem');
});
test('so thiết bị: mỗi chiếc chỉ tính cho một dòng; dòng đòi công suất lớn được chọn máy trước, dòng nhỏ lấy máy vừa đủ', () => {
  // Hồ sơ đòi 1 máy đào ≥ 1,2 m3 và 2 máy đào ≥ 0,5 m3; công ty có 1 máy 1,25 m3 và 2 máy 0,8 m3: phải xếp đủ cả hai dòng dù dòng nhỏ đứng trước.
  const needs = [{ text: 'Máy đào ≥ 0,5 m3', count: 2 }, { text: 'Máy đào ≥ 1,2 m3', count: 1 }], fleet = [{ id: 'a', kind: 'Máy đào', spec: '1,25 m3', count: 1 }, { id: 'b', kind: 'Máy đào', spec: '0,8 m3', count: 2 }];
  const got = matchGear(needs, fleet, { now: NOW }); assert.deepEqual(states(got), ['du', 'du']); assert.deepEqual(got.items.map((one) => one.have), [['2 Máy đào 0,8 m3'], ['Máy đào 1,25 m3']]);
  // Dòng đòi công suất lớn hơn được chọn trước nên nhận chiếc máy đã ghi rõ dung tích; dòng đòi ít hơn nhận chiếc chưa ghi (và chỉ là "phải xem"), dù nó đứng trước trong bảng.
  const order = matchGear([{ text: 'Máy đào ≥ 0,4 m3', count: 1 }, { text: 'Máy đào ≥ 0,8 m3', count: 1 }], [{ id: 'x', kind: 'Máy đào bánh lốp', count: 1 }, { id: 'y', kind: 'Máy đào bánh xích', spec: '0,9 m3', count: 1 }], { now: NOW });
  assert.deepEqual(states(order), ['xem', 'du']); assert.deepEqual(order.items.map((one) => one.have), [['Máy đào bánh lốp'], ['Máy đào bánh xích 0,9 m3']]);
  const twice = matchGear([{ text: 'Máy đào ≥ 0,5 m3', count: 2 }, { text: 'Máy đào phục vụ bốc xúc', count: 1 }], [{ id: 'b', kind: 'Máy đào', spec: '0,8 m3', count: 2 }], { now: NOW }); assert.deepEqual(states(twice), ['du', 'thieu']); assert.equal(twice.items[1].note, 'Máy đúng loại đã phải tính cho dòng khác.');
  const split = matchGear([{ text: 'Ô tô tự đổ ≥ 7 tấn', count: 4 }], [{ id: 'a', kind: 'Ô tô tự đổ', spec: '10 tấn', count: 3 }, { id: 'b', kind: 'Xe ben', spec: '15 tấn', count: 2 }], { now: NOW }); assert.deepEqual(split.items[0].have, ['3 Ô tô tự đổ 10 tấn', 'Xe ben 15 tấn']);
  // Loại máy không nhận ra: so theo chữ.
  assert.equal(matchGear([{ text: 'Giàn giáo thép', count: 100 }], [{ kind: 'Giàn giáo thép ống', count: 120 }], { now: NOW }).state, 'du'); assert.equal(matchGear([{ text: 'Giàn giáo thép', count: 100 }], [{ kind: 'Cốp pha thép', count: 120 }], { now: NOW }).state, 'thieu');
});
test('so thiết bị: chưa khai máy nào thì nói là chưa khai; gói không có bảng thiết bị thì không có gì để so', () => {
  const blank = matchGear(GEAR, [], { now: NOW }); assert.deepEqual([blank.state, blank.text, blank.total, blank.rented], ['chua', 'Chưa khai thiết bị ở trang Năng lực công ty.', 8, false]); assert.deepEqual(states(blank), ['chua', 'chua', 'chua', 'chua']);
  for (const none of [[], null, undefined, [{ text: 'Máy đào', count: 0 }]]) assert.equal(matchGear(none, FLEET, { now: NOW }), null);
});

/* ------------------------------------------------------------------ các gói đã đọc đòi gì --- */
test('bảng "các gói đã đọc đòi gì": chức danh, loại máy nào bị đòi ở nhiều gói nhất, một gói đòi nhiều nhất bao nhiêu, công ty đang có bao nhiêu', () => {
  const entries = [{ needs: { staff: STAFF, gear: GEAR } }, { needs: { staff: [{ text: 'Chỉ huy trưởng', count: 1 }, { text: 'Cán bộ kỹ thuật', count: 3 }, { text: 'Kỹ thuật hiện trường', count: 1 }, { text: 'Thủ kho', count: 1 }], gear: [{ text: 'Máy đào ≥ 1,2 m3', count: 1 }, { text: 'Máy khoan phụt', count: 2 }] } },
    { needs: { staff: [], gear: [] } }, { needs: null }, { problem: 'loi' }, null, { needs: { gear: [{ text: 'Ô tô tự đổ', count: 5 }] } }];
  const got = demandOf(entries, { people: CREW, machines: FLEET });
  assert.equal(got.packs, 3, 'chỉ đếm gói có bảng nhân sự hoặc thiết bị');
  // Xếp theo số gói đòi, rồi theo số người một gói đòi nhiều nhất.
  assert.deepEqual(got.staff, [{ id: 'ky-thuat', label: 'kỹ thuật thi công', packs: 2, most: 4, have: 2 }, { id: 'chi-huy', label: 'chỉ huy trưởng', packs: 2, most: 1, have: 1 }, { id: 'an-toan', label: 'an toàn lao động', packs: 1, most: 1, have: 1 }, { id: 'trac-dac', label: 'trắc đạc', packs: 1, most: 1, have: 1 }]);
  assert.deepEqual(got.gear, [{ id: 'o-to', label: 'ô tô tự đổ', packs: 2, most: 5, have: 3 }, { id: 'dao', label: 'máy đào', packs: 2, most: 2, have: 2 }, { id: 'khoan-phut', label: 'máy khoan phụt', packs: 1, most: 2, have: 0 }, { id: 'tron', label: 'máy trộn', packs: 1, most: 2, have: 4 }, { id: 'lu', label: 'máy lu', packs: 1, most: 1, have: 1 }]);
  assert.deepEqual(demandOf([], {}), { packs: 0, staff: [], gear: [] }); assert.deepEqual(demandOf(undefined), { packs: 0, staff: [], gear: [] }); assert.equal(demandOf(entries).staff[0].have, 0);
});
