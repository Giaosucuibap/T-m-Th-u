/* ============================================================================
 *  4.37.0 — TÌM NHANH MỘT CHỦ ĐẦU TƯ TRÊN e-GP THEO CHỮ ĐANG GÕ, VÀ CHỮ VIẾT TẮT TRONG TÊN ĐƠN VỊ
 *
 *  Người dùng chọn tỉnh Đồng Nai, gõ "công ty khai thác" ở ô Chủ đầu tư và không thấy gợi ý nào: danh sách trên máy chỉ có các Ban quản lý
 *  dự án soạn sẵn và những đơn vị máy đã gặp; muốn có công ty đó thì phải cập nhật cả tỉnh, mất hơn mười phút. Từ bản này khung gợi ý có
 *  nút "Tìm trên e-GP": hỏi e-GP đúng mấy chữ đang gõ, vài giây là đơn vị có trong gợi ý.
 *
 *  Bốn phần:
 *    A. Chữ gõ → chữ gửi e-GP, và chữ viết tắt (lib/unit-words.js).
 *    B. Danh bạ đơn vị hiểu chữ viết tắt ở cả hai phía (lib/organization-directory.js).
 *    C. Câu hỏi, cách đếm đơn vị khớp, câu báo của lượt tìm (lib/owner-scan.js); các dòng chữ của khung gợi ý (investor-input.js).
 *    D. Chạy nguyên background.js với e-GP giả biết lọc theo tên chủ đầu tư.
 *
 *  Mọi tên đơn vị, mã số ở đây là BỊA. Không bài nào gọi mạng.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import { SHORT_FORMS, expandShortForms, hasShortForm, findWords, isUnitCode, FIND_MAX_LENGTH, FIND_MAX_WORDS } from '../GiaoSuCuiBap/lib/unit-words.js';
import { observationsFromRows, createOrganizationDirectory, directoryFold } from '../GiaoSuCuiBap/lib/organization-directory.js';
import { ORGANIZATION_DIRECTORY } from '../GiaoSuCuiBap/lib/organization-directory-data.js';
import * as scan from '../GiaoSuCuiBap/lib/owner-scan.js';
import { scanSummary, findOffer, headText, FIND_REPORT_MS } from '../GiaoSuCuiBap/investor-input.js';

const AREAS = { provinces: [{ code: '75', name: 'Thành phố Đồng Nai' }, { code: '68', name: 'Tỉnh Lâm Đồng' }] };
const LINK = 'https://muasamcong.mpi.gov.vn/vi/web/guest/contractor-selection?id=';
const LONG = 'CÔNG TY TNHH MỘT THÀNH VIÊN KHAI THÁC CÔNG TRÌNH THỦY LỢI AN BÌNH', SHORT = 'Công ty TNHH MTV Thủy lợi An Bình';
const row = (no, code, name, day, more = {}) => ({ planNo: no, version: '00', investorName: name, investorCode: code, locations: [{ provCode: '75', provName: 'Thành phố Đồng Nai' }], detailUrl: LINK + no, publicDate: day ? `${day}T09:00:00` : '', ...more });
const seen = (rows) => observationsFromRows(rows, AREAS, '2026-12-28T03:00:00.000Z');

/* ------------------------------------------------------------------ A. chữ gõ và chữ viết tắt --- */
test('chữ gõ → chữ gửi e-GP: "cty" thành "công ty"; chữ viết tắt e-GP ghi cả hai kiểu thì không gửi; gõ toàn chữ tắt thì gửi dạng đủ chữ', () => {
  const cases = [
    ['công ty khai thác', 'công ty khai thác'], ['  công  ty   khai thác ', 'công ty khai thác'], ['cong ty khai thac', 'cong ty khai thac'],
    ['cty khai thác', 'công ty khai thác'], ['CTY Khai Thác', 'công ty Khai Thác'], ['ctcp thủy lợi', 'công ty thủy lợi'],
    ['Cty TNHH MTV khai thác', 'công ty khai thác'], ['công ty cp thủy lợi', 'công ty thủy lợi'], ['ubnd xã tân hội', 'xã tân hội'], ['ban qlda khu vực', 'ban khu vực'], ['bqlda đtxd tân hội', 'tân hội'],
    ['ubnd', 'uy ban nhan dan'], ['tnhh mtv', 'trach nhiem huu han'], ['qlda', 'quan ly du an'],
    ['công ty, khai thác (thủy lợi)', 'công ty khai thác thủy lợi'], ['sở NN&PTNT', 'sở NN'], ['thủy lợi 9', 'thủy lợi 9']
  ];
  for (const [typed, sent] of cases) assert.equal(findWords(typed), sent, typed);
});

test('chữ gõ không đáng hỏi e-GP thì trả chuỗi rỗng: trống, một chữ cái, toàn dấu câu, nhiều mục cách nhau bằng dấu chấm phẩy', () => {
  for (const typed of ['', '   ', 'x', 'đ', '.', '---', '()', 'công ty; khai thác', 'a\nb', null, undefined, 42 === 42 ? 'k' : '']) assert.equal(findWords(typed), '', JSON.stringify(typed));
  // Hai chữ cái là đủ ("xã", "sở" là những chữ đáng hỏi).
  assert.equal(findWords('xã'), 'xã'); assert.equal(findWords('sở'), 'sở'); assert.equal(findWords('x y'), 'x y');
});

test('gõ mã đơn vị thì hỏi đúng mã đó; mã số thuế gõ trần thì thêm "vn" đứng trước; số ngắn hơn không bị coi là mã', () => {
  assert.equal(findWords('vnz000777001'), 'vnz000777001'); assert.equal(findWords(' VN0101234567 '), 'VN0101234567'); assert.equal(findWords('vn0101234567-001'), 'vn0101234567-001');
  assert.equal(findWords('0101234567'), 'vn0101234567'); assert.equal(findWords('0101234567-001'), 'vn0101234567-001');
  for (const code of ['vnz000777001', 'VN0101234567', 'vn0101234567-001']) assert.equal(isUnitCode(code), true, code);
  for (const text of ['công ty', 'vn', 'vn123', '0101234567', '', null]) assert.equal(isUnitCode(text), false, String(text));
  // Chín số không phải mã số thuế: gửi nguyên như một chữ trong tên.
  assert.equal(findWords('123456789'), '123456789'); assert.equal(isUnitCode(findWords('123456789')), false);
});

test('chữ gửi e-GP không dài quá: tối đa mười hai chữ, tám mươi ký tự, cắt ở ranh giới chữ; một chữ dài hơn giới hạn thì không hỏi', () => {
  const many = Array.from({ length: 20 }, (_, i) => `chữ${i}`).join(' ');
  assert.equal(findWords(many).split(' ').length, FIND_MAX_WORDS); assert.ok(findWords(many).length <= FIND_MAX_LENGTH);
  const wide = Array.from({ length: 12 }, () => 'trungtam').join(' '), sent = findWords(wide);
  assert.ok(sent.length <= FIND_MAX_LENGTH && sent.length > FIND_MAX_LENGTH - 9, String(sent.length)); assert.ok(sent.split(' ').every((word) => word === 'trungtam'), 'không cắt giữa chữ');
  assert.equal(findWords('x'.repeat(FIND_MAX_LENGTH + 1)), '');
});

test('bảng chữ viết tắt: khoá viết thường không dấu, nghĩa là các chữ thường không dấu; đọc ra đủ chữ thì chữ khác giữ nguyên', () => {
  for (const [short, full] of Object.entries(SHORT_FORMS)) { assert.match(short, /^[a-z]{2,6}$/, short); assert.match(full, /^[a-z]+(?: [a-z]+)+$/, full); assert.equal(directoryFold(full), full); }
  // Chữ nhiều nghĩa không được có trong bảng.
  for (const vague of ['ct', 'tt', 'kt', 'nn', 'tp', 'tx', 'th', 'xd']) assert.equal(Object.hasOwn(SHORT_FORMS, vague), false, vague);
  assert.deepEqual(expandShortForms(['cty', 'tnhh', 'mtv', 'thuy', 'loi']), ['cong', 'ty', 'trach', 'nhiem', 'huu', 'han', 'mot', 'thanh', 'vien', 'thuy', 'loi']);
  assert.deepEqual(expandShortForms(['thuy', 'loi']), ['thuy', 'loi']); assert.deepEqual(expandShortForms(null), []);
  assert.equal(hasShortForm(['ban', 'qlda']), true); assert.equal(hasShortForm(['ban', 'quan', 'ly']), false);
  // Tên khoá trùng với thuộc tính có sẵn của mọi đối tượng không được coi là chữ viết tắt.
  assert.deepEqual(expandShortForms(['constructor', 'tostring']), ['constructor', 'tostring']);
});

/* ------------------------------------------------------------------ B. danh bạ hiểu chữ viết tắt --- */
const UNITS = [row('PL1', 'vnz000777001', LONG, '2026-03-02'), row('PL2', 'vnz000777001', SHORT, '2026-12-20'), row('PL3', 'vnz000777002', 'Ủy ban nhân dân xã Tân Hội', '2026-06-06'),
  row('PL4', 'vnz000777003', 'Ban Quản lý dự án đầu tư xây dựng khu vực Tân Hội', '2026-06-06'), row('PL5', 'vnz000777004', 'UBND phường Tân Lập Đông', '2026-07-06'), row('PL6', 'vnz000777005', 'Công ty Cổ phần Cấp nước An Bình', '2026-08-06'),
  row('PL7', 'vnz000777006', 'Trung tâm Phát triển quỹ đất An Bình', '2026-08-07'), row('PL8', 'vnz000777008', 'Công ty Trách nhiệm hữu hạn Cấp thoát nước Tân Hội', '2026-09-09')];
const directory = () => createOrganizationDirectory(ORGANIZATION_DIRECTORY, seen(UNITS));
const names = (query, more = {}) => directory().search({ province: 'Thành phố Đồng Nai', query, limit: 40, ...more }).entries.filter((entry) => entry.status === 'observed').map((entry) => entry.name);

test('gõ tắt vẫn ra đơn vị ghi đủ chữ, gõ đủ chữ vẫn ra đơn vị ghi tắt: cty, tnhh, mtv, cp, ubnd, qlda, đtxd, ptqđ', () => {
  assert.deepEqual(names('cty khai thác'), [SHORT], 'tên cũ ghi đủ chữ "công ty"'); assert.deepEqual(names('cty tnhh mtv thủy lợi'), [SHORT]);
  assert.deepEqual(names('công ty một thành viên thủy lợi'), [SHORT], 'tên ghi "MTV", gõ "một thành viên"'); assert.deepEqual(names('công ty trách nhiệm hữu hạn thủy lợi'), [SHORT], 'tên ghi "TNHH", gõ đủ chữ');
  assert.deepEqual(names('cty cp cấp nước'), ['Công ty Cổ phần Cấp nước An Bình']); assert.deepEqual(names('ctcp'), ['Công ty Cổ phần Cấp nước An Bình']);
  assert.deepEqual(names('ubnd xã'), ['Ủy ban nhân dân xã Tân Hội']); assert.deepEqual(names('ủy ban nhân dân phường'), ['UBND phường Tân Lập Đông'], 'tên ghi "UBND", gõ đủ chữ');
  assert.deepEqual(names('ban qlda khu vực tân'), ['Ban Quản lý dự án đầu tư xây dựng khu vực Tân Hội']); assert.deepEqual(names('bqlda đtxd khu vực'), ['Ban Quản lý dự án đầu tư xây dựng khu vực Tân Hội']);
  assert.deepEqual(names('tt ptqđ'), [], '"tt" nhiều nghĩa nên không đoán'); assert.deepEqual(names('trung tâm ptqđ'), ['Trung tâm Phát triển quỹ đất An Bình']);
  assert.deepEqual(names('ktcttl an bình'), [SHORT]);
});

test('khớp đúng chữ đã gõ xếp trước khớp nhờ đọc chữ viết tắt; gõ dở một chữ viết tắt vẫn khớp chữ gốc trong tên', () => {
  // "ubnd": đơn vị ghi đúng chữ "UBND" đứng trước đơn vị ghi "Ủy ban nhân dân".
  assert.deepEqual(names('ubnd'), ['UBND phường Tân Lập Đông', 'Ủy ban nhân dân xã Tân Hội']);
  assert.deepEqual(names('tnh'), [SHORT], 'gõ dở "tnh" vẫn gặp "TNHH"'); assert.deepEqual(names('mt'), [SHORT]);
  // Hai công ty cùng khớp: tên nào có đúng chữ đã gõ thì đứng trước, tên chỉ khớp nhờ đọc chữ viết tắt đứng sau, gõ kiểu nào cũng vậy.
  assert.deepEqual(names('tân tnhh'), ['Công ty Trách nhiệm hữu hạn Cấp thoát nước Tân Hội']); assert.deepEqual(names('công tnhh'), [SHORT, 'Công ty Trách nhiệm hữu hạn Cấp thoát nước Tân Hội']);
  assert.deepEqual(names('ty trách nhiệm hữu hạn'), ['Công ty Trách nhiệm hữu hạn Cấp thoát nước Tân Hội', SHORT]);
  // Chữ không có trong tên nào thì đọc tắt hay không cũng không ra.
  assert.deepEqual(names('cty vàng bạc'), []); assert.deepEqual(names('ubnd huyện'), []);
});

test('câu gõ không có chữ viết tắt mà tên cũng không có: kết quả y như trước 4.37.0, với mọi câu thử trên danh mục thật', () => {
  // Bộ so cũ, chép lại ở đây để đối chiếu: nhãn đúng bằng câu gõ 100, nhãn bắt đầu bằng câu gõ 80, mỗi chữ gõ là đầu một chữ của tên 50.
  const dir = directory(), all = dir.entries.filter((entry) => (entry.provinceAliases || []).some((alias) => directoryFold(alias) === 'dong nai'));
  const legal = (value) => directoryFold(value).replace(/\b(?:tinh|thanh pho)\b/g, '').replace(/\s+/g, ' ').trim();
  for (const query of ['', 'ban', 'ban quan ly', 'thủy lợi', 'thuy loi 10', 'giao thông', 'nông nghiệp', 'công ty', 'khai thác', 'tân hội', 'cấp nước', 'xây dựng công trình', 'đồng nai', 'Ban Quản lý dự án Đầu tư xây dựng Công trình giao thông']) {
    const got = dir.search({ province: 'Thành phố Đồng Nai', query, limit: 500 }).entries, tokens = legal(query).split(' ').filter(Boolean);
    for (const entry of got) {
      if (!tokens.length) continue;
      const labels = [entry.name, ...(entry.aliases || []), ...(entry.formerNames || []), entry.eGpCode].filter(Boolean).map(legal), words = labels.flatMap((label) => [label.split(' '), `${label} dong nai`.split(' ')]);
      const plain = words.some((list) => tokens.every((token) => list.some((word) => word.startsWith(token))));
      const short = [...tokens, ...words.flat()].some((word) => Object.hasOwn(SHORT_FORMS, word));
      assert.ok(plain || short, `“${query}” ra “${entry.name}” mà không chữ nào giải thích được`);
    }
    assert.ok(got.length <= all.length);
  }
  // Ô trống: đủ mọi đơn vị của tỉnh, như cũ.
  assert.equal(dir.search({ province: 'Thành phố Đồng Nai', query: '', limit: 500 }).total, all.length);
});

/* ------------------------------------------------------------------ C. câu hỏi, đếm đơn vị, câu báo, dòng chữ trong khung gợi ý --- */
test('câu hỏi của lượt tìm: tên chủ đầu tư có đủ các chữ, đúng mã tỉnh, không lọc ngày và loại gói, tối đa sáu trang; hỏi theo mã thì một trang', () => {
  const task = scan.findTask('công ty khai thác', ['75']);
  assert.deepEqual([task.step, task.mode, task.find, task.maxPages, task.purpose, task.after], ['units', 'khlcnt', 'công ty khai thác', scan.FIND_PAGES, 'results', undefined]); assert.equal(scan.FIND_PAGES, 6);
  assert.deepEqual(task.query, { index: 'es-contractor-selection', filters: [{ fieldName: 'type', searchType: 'in', fieldValues: ['es-plan-project-p'] }, { fieldName: 'locations.provCode', searchType: 'in', fieldValues: ['75'] }],
    keyWord: 'công ty khai thác', matchType: 'all-0', matchFields: ['procuringEntityName', 'procuringEntityCode', 'investorName', 'investorCode'] });
  const byCode = scan.findTask('vnz000777001', ['75', '713']); assert.equal(byCode.maxPages, 1); assert.equal(byCode.query.keyWord, 'vnz000777001'); assert.deepEqual(byCode.query.filters[1].fieldValues, ['75', '713']);
  const after = scan.codeTask('vnz000777001', ['75']); assert.deepEqual([after.after, after.maxPages, after.find, after.step, after.mode], [true, 1, 'vnz000777001', 'units', 'khlcnt']); assert.deepEqual(after.query, scan.findTask('vnz000777001', ['75']).query);
});

test('đếm đơn vị khớp: so từng chữ trọn vẹn, tên ghi tắt được đọc ra; mỗi mã một đơn vị, lấy tên trên hồ sơ mới nhất; hồ sơ mới trước', () => {
  const bag = {}, keep = (no, code, name, day, more) => scan.keepWitness(bag, scan.witnessOf({ id: no, type: 'es-plan-project-p', planNo: no, planVersion: '00', name: `Kế hoạch ${no}`, investorName: name, investorCode: code, procuringEntityCode: code, locations: [{ provCode: '75', provName: 'Thành phố Đồng Nai' }], decisionDate: `${day}T09:00:00`, publicDate: `${day}T09:00:00`, ...more }));
  keep('PL2600000001', 'vnz000777001', LONG, '2026-03-02'); keep('PL2500000002', 'vnz000777001', LONG, '2025-02-02'); keep('PL2600000003', 'vnz000777005', 'Công ty Cổ phần Cấp nước An Bình', '2026-08-06');
  keep('PL2600000004', 'vnz000777007', 'Công ty TNHH MTV Khai thác thủy lợi Tân Hội', '2026-10-10'); keep('PL2600000005', 'vnz000777002', 'Ủy ban nhân dân xã Tân Hội', '2026-06-06');
  const hits = scan.findHits(bag, 'công ty khai thác');
  assert.deepEqual(hits, [{ code: 'vnz000777007', name: 'Công ty TNHH MTV Khai thác thủy lợi Tân Hội', day: '2026-10-10' }, { code: 'vnz000777001', name: LONG, day: '2026-03-02' }]);
  assert.deepEqual(scan.findHits(bag, 'cong ty').map((hit) => hit.code), ['vnz000777007', 'vnz000777005', 'vnz000777001'], 'không dấu vẫn khớp');
  assert.deepEqual(scan.findHits(bag, 'một thành viên').map((hit) => hit.code), ['vnz000777007', 'vnz000777001'], '"MTV" trong tên đọc là "một thành viên"');
  // Chữ dở không khớp: e-GP so từng chữ trọn vẹn, lượt tìm đếm theo đúng cách đó.
  assert.deepEqual(scan.findHits(bag, 'công ty khai th'), []); assert.deepEqual(scan.findHits(bag, 'bệnh viện'), []); assert.deepEqual(scan.findHits(bag, ''), []); assert.deepEqual(scan.findHits(null, 'công ty'), []);
  // Hỏi theo mã: đúng mã đó, không phân biệt chữ hoa.
  assert.deepEqual(scan.findHits(bag, 'VNZ000777005').map((hit) => hit.name), ['Công ty Cổ phần Cấp nước An Bình']); assert.deepEqual(scan.findHits(bag, 'vnz000777999'), []);
  // Số đơn vị có mặt trong túi, khớp chữ hay không: bốn mã (một mã có hai hồ sơ).
  assert.equal(scan.bagUnits(bag), 4); assert.equal(scan.bagUnits({}), 0); assert.equal(scan.bagUnits(null), 0);
});

test('câu báo của lượt tìm: có đơn vị, đọc chưa hết, không có, hỏi theo mã', () => {
  const where = 'Thành phố Đồng Nai';
  assert.equal(scan.findText({ province: where, words: 'công ty khai thác', units: 1, plans: 3, total: 3 }), 'e-GP có 1 đơn vị ở Thành phố Đồng Nai tên chứa “công ty khai thác”, đã đưa vào danh sách gợi ý.');
  assert.equal(scan.findText({ province: where, words: 'xã', units: 1234, plans: 300, total: 5600 }), 'e-GP có 1.234 đơn vị ở Thành phố Đồng Nai tên chứa “xã”, đã đưa vào danh sách gợi ý. Mới đọc 300 kế hoạch mới nhất trong 5.600 kế hoạch khớp; chưa thấy đơn vị cần tìm thì gõ thêm chữ rồi tìm lại.');
  assert.equal(scan.findText({ province: where, words: 'khai th' }), 'e-GP không có kế hoạch nào ở Thành phố Đồng Nai mà tên chủ đầu tư có đủ các chữ “khai th”. e-GP so từng chữ trọn vẹn: gõ đủ chữ cuối, hoặc bớt chữ rồi tìm lại. Muốn có đủ mọi đơn vị của tỉnh thì bấm Cập nhật từ e-GP.');
  assert.equal(scan.findText({ province: where, words: 'vnz000777001', units: 1, plans: 4, total: 4 }), 'e-GP có hồ sơ của đơn vị mang mã vnz000777001 ở Thành phố Đồng Nai: tên đơn vị đã có trong danh sách gợi ý.');
  assert.equal(scan.findText({ province: where, words: 'vnz000777001' }), 'e-GP không có kế hoạch nào ở Thành phố Đồng Nai của đơn vị mang mã vnz000777001. Kiểm tra lại mã, hoặc đổi tỉnh.');
  // e-GP có trả kế hoạch mà không tên nào có đủ các chữ đã hỏi: không được báo là "không có".
  assert.equal(scan.findText({ province: where, words: 'công ty đường sắt', plans: 7, total: 7, seen: 2 }), 'e-GP trả 7 kế hoạch cho mấy chữ “công ty đường sắt” ở Thành phố Đồng Nai, nhưng không tên chủ đầu tư nào có đủ các chữ đó. 2 đơn vị trong các kế hoạch ấy đã vào danh sách gợi ý: gõ lại theo tên đang thấy. Bớt chữ rồi tìm lại nếu chưa thấy đơn vị cần tìm.');
  assert.equal(scan.findText({ province: where, words: 'công ty đường sắt', plans: 3, total: 3 }), 'e-GP trả 3 kế hoạch cho mấy chữ “công ty đường sắt” ở Thành phố Đồng Nai, nhưng không tên chủ đầu tư nào có đủ các chữ đó. Bớt chữ rồi tìm lại nếu chưa thấy đơn vị cần tìm.');
});

const NOW = Date.parse('2026-12-29T02:00:00.000Z');
const place = (more) => ({ key: 'dong nai', months: 18, read: 0, left: scan.monthsSince(NOW), leftText: '', at: '', from: '07/2025', plans: 0, due: 18, ...more });
test('dòng "Tìm trên e-GP" trong khung gợi ý: khi nào mời, ghi gì, đứng đầu hay cuối danh sách', () => {
  const fresh = { place: place({}), running: null, report: null }, where = 'Thành phố Đồng Nai';
  // Chưa có gợi ý nào: dòng này đứng đầu.
  assert.deepEqual(findOffer(fresh, where, 'công ty khai thác', 0, NOW), { words: 'công ty khai thác', button: 'Tìm trên e-GP', lead: true, text: 'Hỏi thẳng e-GP xem ở Thành phố Đồng Nai có đơn vị nào tên chứa “công ty khai thác”. Thường xong trong mươi giây.' });
  assert.equal(findOffer(fresh, where, 'cty khai thác', 0, NOW).words, 'công ty khai thác', 'nói rõ chữ sẽ đem hỏi');
  assert.equal(findOffer(fresh, where, 'vnz000777001', 0, NOW).text, 'Hỏi e-GP tên của đơn vị mang mã vnz000777001 ở Thành phố Đồng Nai.');
  // Đã có vài gợi ý mà tỉnh chưa đọc hết e-GP: mời ở cuối danh sách.
  assert.deepEqual(findOffer(fresh, where, 'thủy lợi', 3, NOW), { words: 'thủy lợi', button: 'Tìm trên e-GP', lead: false, text: 'Chưa thấy đơn vị cần tìm? Hỏi thẳng e-GP mấy chữ “thủy lợi”.' });
  // Không mời: chưa chọn đúng một tỉnh, chữ gõ chưa đủ, đang có lượt chạy, chưa biết tình trạng của tỉnh, mã đã có trong gợi ý, tỉnh đã đọc đủ mà vẫn có gợi ý.
  assert.equal(findOffer(fresh, '', 'công ty khai thác', 0, NOW), null); assert.equal(findOffer(fresh, where, 'x', 0, NOW), null); assert.equal(findOffer(fresh, where, '', 0, NOW), null);
  assert.equal(findOffer({ ...fresh, running: { key: 'dong nai', province: where } }, where, 'công ty khai thác', 0, NOW), null); assert.equal(findOffer(null, where, 'công ty khai thác', 0, NOW), null); assert.equal(findOffer({ place: null }, where, 'công ty', 0, NOW), null);
  assert.equal(findOffer(fresh, where, 'vnz000777001', 1, NOW), null);
  const full = { place: place({ read: 18, left: [], due: 0 }), running: null, report: null };
  assert.equal(findOffer(full, where, 'thủy lợi', 3, NOW), null);
  // Tỉnh đã đọc đủ mà không có gợi ý nào: vẫn mời, vì lượt cập nhật chỉ đọc từ 07/2025 còn lượt tìm đọc mọi năm.
  assert.equal(findOffer(full, where, 'ban quản lý dự án huyện', 0, NOW).lead, true);
});

test('vừa hỏi e-GP đúng mấy chữ này thì không mời hỏi lại y như cũ: dòng đó ghi câu e-GP vừa trả lời; quá mười phút thì mời lại như thường', () => {
  const where = 'Thành phố Đồng Nai', at = new Date(NOW - 60_000).toISOString();
  const none = { place: place({}), running: null, report: { find: 'khai th', ok: true, units: 0, at, message: 'e-GP không có kế hoạch nào…' } };
  assert.deepEqual(findOffer(none, where, 'khai th', 0, NOW), { words: 'khai th', button: 'Tìm lại', lead: true, asked: true, text: 'e-GP không có kế hoạch nào…' });
  // Vẫn còn gợi ý (khớp phần đầu của chữ): câu trả lời nằm cuối danh sách, kèm nút Tìm lại vì e-GP không thấy gì.
  assert.deepEqual(findOffer({ ...none, report: { ...none.report, ok: false, message: 'Chưa hỏi xong e-GP về “khai th”. Mạng rớt. Bấm Tìm trên e-GP lần nữa.' } }, where, 'khai th', 1, NOW), { words: 'khai th', button: 'Tìm lại', lead: false, asked: true, text: 'Chưa hỏi xong e-GP về “khai th”. Mạng rớt. Bấm Tìm trên e-GP lần nữa.' });
  // Tìm thấy và đã có trong gợi ý: chỉ ghi câu trả lời, không nút.
  const found = { place: place({}), running: null, report: { find: 'công ty khai thác', ok: true, units: 1, at, message: 'e-GP có 1 đơn vị…' } };
  assert.deepEqual(findOffer(found, where, 'cty khai thác', 1, NOW), { words: 'công ty khai thác', button: '', lead: false, asked: true, text: 'e-GP có 1 đơn vị…' });
  // Gõ chữ khác, hoặc câu trả lời đã cũ, hoặc đó là báo cáo của lượt cập nhật cả tỉnh: mời như thường.
  assert.equal(findOffer(found, where, 'công ty cấp nước', 0, NOW).button, 'Tìm trên e-GP'); assert.equal(findOffer(found, where, 'công ty khai thác', 0, NOW + FIND_REPORT_MS).asked, undefined);
  assert.equal(findOffer({ ...found, report: { ok: true, at, message: 'Đã đọc 86 kế hoạch…' } }, where, 'công ty khai thác', 0, NOW).asked, undefined); assert.equal(FIND_REPORT_MS, 600_000);
});

test('dòng đầu khung gợi ý nói thẳng khi danh sách trên máy chưa có đơn vị khớp; dòng cập nhật cả tỉnh rút gọn khi dòng Tìm trên e-GP đã đứng trên', () => {
  assert.equal(headText({ count: 7, shown: 7, province: 'Thành phố Đồng Nai' }), '7 gợi ý ở Thành phố Đồng Nai'); assert.equal(headText({ count: 120, shown: 40, province: 'Lâm Đồng', typed: 'ubnd' }), '120 gợi ý ở Lâm Đồng · đang hiện 40, gõ thêm chữ để thu hẹp');
  assert.equal(headText({ count: 3, shown: 3 }), '3 gợi ý');
  assert.equal(headText({ province: 'Thành phố Đồng Nai', typed: 'công ty khai thác' }), 'Danh sách trên máy chưa có đơn vị nào khớp “công ty khai thác” ở Thành phố Đồng Nai.');
  assert.equal(headText({ typed: 'công ty khai thác' }), 'Danh sách trên máy chưa có đơn vị nào khớp “công ty khai thác”.'); assert.equal(headText({ province: 'Lâm Đồng' }), 'Danh sách trên máy chưa có đơn vị nào ở Lâm Đồng.'); assert.equal(headText(), 'Danh sách trên máy chưa có đơn vị nào.');
  const state = { place: place({}), census: null };
  assert.deepEqual(scanSummary(state, 'Thành phố Đồng Nai', 'Thành phố Đồng Nai', { brief: true }), { text: 'Hoặc lấy một lần đủ mọi chủ đầu tư ở Thành phố Đồng Nai (xã phường, sở ngành, công ty) từ 07/2025 tới nay. Tỉnh nhiều hồ sơ có thể mất hơn mười phút.', button: 'Cập nhật từ e-GP' });
  // Không rút gọn thì câu dài của 4.36.0 giữ nguyên; tỉnh đã đọc dở hoặc đủ thì rút gọn hay không cũng một câu.
  assert.match(scanSummary(state, 'Thành phố Đồng Nai').text, /^Danh sách này hiện chỉ có các Ban quản lý dự án soạn sẵn\. /);
  const half = { place: place({ read: 11, left: ['2025-07'], leftText: '07/2025' }), census: null };
  assert.deepEqual(scanSummary(half, 'Đồng Nai', 'Đồng Nai', { brief: true }), scanSummary(half, 'Đồng Nai'));
  // Lượt tìm nhanh đang chạy: dòng này nói đang tìm chữ gì, không có nút.
  assert.deepEqual(scanSummary({ running: { key: 'dong nai', province: 'Thành phố Đồng Nai', find: 'công ty khai thác' }, place: place({}) }, 'Đồng Nai'), { text: 'Đang tìm “công ty khai thác” trên e-GP…', button: '' });
  assert.deepEqual(scanSummary({ running: { key: 'lam dong', province: 'Tỉnh Lâm Đồng', find: 'sở' }, place: place({}) }, 'Đồng Nai'), { text: 'Đang tìm “sở” trên e-GP ở Tỉnh Lâm Đồng; chờ một lát.', button: '' });
});

/* ------------------------------------------------------------------ D. chạy nguyên phần nền --- */
const open = async ({ data = createGoiY({ owners: true }), initial = {}, ...rest } = {}) => ({ data, h: await background({ search: (query) => data.search(query), initial: { settings: { readOnlyMode: false }, ...initial }, ...rest }) });
const SLOW_WAIT = 45_000;
/** Bấm Tìm trên e-GP rồi chờ lượt đó xong (kết quả đang xem, nếu có, đã được trả lại chỗ cũ). */
const find = async (h, query, province = 'Đồng Nai') => {
  const before = h.calls.dispatched.length, reply = await h.send('OWNER_FIND_START', { province, query }); assert.equal(reply.ok, true, reply.message);
  await h.wait(() => h.state.discover?.id !== reply.id && !h.state.discoverKept, 'tìm xong', SLOW_WAIT);
  return { reply, state: await h.send('OWNER_SCAN_STATE', { province }), calls: h.calls.dispatched.slice(before).filter((call) => call.id === reply.id) };
};
const suggest = async (h, query = '', province = 'Đồng Nai') => (await h.send('INVESTOR_DIRECTORY', { province, query, limit: 40 }));
const observed = async (h, query, province) => (await suggest(h, query, province)).entries.filter((entry) => entry.status === 'observed');
const asked = (calls) => calls.map((call) => [call.query.keyWord, call.maxPages, call.query.filters.map((filter) => filter.fieldName).join()]);

test('Đồng Nai, gõ "công ty khai thác": trước khi tìm không có gợi ý; tìm xong có công ty dưới TÊN MỚI kèm tên cũ; hai câu hỏi; sổ các tháng không đổi; kết quả đang xem vẫn nguyên', async () => {
  const { h, data } = await open();
  const first = await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 0 }); assert.equal(first.ok, true, first.message); await h.settled();
  const before = JSON.stringify([h.job.id, h.data]);
  assert.deepEqual(await observed(h, 'công ty khai thác'), [], 'danh sách trên máy chưa có công ty này');
  const { reply, state, calls } = await find(h, 'công ty khai thác');
  assert.equal(JSON.stringify([h.job.id, h.data]), before, 'danh sách đang xem ở trang Tìm theo từ gợi ý không bị thay'); assert.deepEqual(h.calls.acquired, [true, false], 'lượt tìm chạy ở tab nền');
  // Câu đầu hỏi theo tên, sáu trang, chỉ lọc loại bản ghi và mã tỉnh. Thấy một đơn vị nên hỏi thêm đúng mã đó, một trang.
  const code = data.codeOf(data.units.old);
  assert.deepEqual(asked(calls), [['công ty khai thác', scan.FIND_PAGES, 'type,locations.provCode'], [code, 1, 'type,locations.provCode']]);
  assert.deepEqual(calls.map((call) => call.query.filters[1].fieldValues), [['75'], ['75']]); assert.deepEqual(calls.map((call) => call.query.matchType), ['all-0', 'all-0']);
  assert.deepEqual([state.running, state.report.ok, state.report.find, state.report.units, state.report.added, state.report.renamed, state.report.stopped, state.report.yielded, state.report.key], [null, true, 'công ty khai thác', 1, 1, 1, false, false, 'dong nai']);
  assert.equal(state.report.message, 'e-GP có 1 đơn vị ở Thành phố Đồng Nai tên chứa “công ty khai thác”, đã đưa vào danh sách gợi ý.');
  // Danh sách gợi ý: tên đang dùng trên e-GP, gõ chữ của tên cũ vẫn ra, kèm "trước đây".
  const company = await observed(h, 'công ty khai thác');
  assert.deepEqual(company.map((entry) => [entry.name, entry.eGpCode, entry.aliases, entry.queryValue]), [[data.units.now, code, [data.units.old], code]]);
  assert.match(company[0].evidenceLabel, new RegExp(`^Tên và mã theo hồ sơ e-GP · hồ sơ gần nhất \\d\\d/\\d{4} · trước đây: ${data.units.old} · chưa xác nhận tình trạng pháp lý hiện tại$`));
  // Tìm được một đơn vị không phải là đã đọc đủ tỉnh: sổ các tháng không có gì, nút Cập nhật từ e-GP vẫn còn.
  assert.deepEqual([state.place.read, state.place.left.length, state.place.at, state.place.plans], [0, scan.monthsSince(Date.now()).length, '', 0]); assert.equal(h.state.ownerScanBook, undefined);
  assert.equal(scanSummary(state, 'Đồng Nai').button, 'Cập nhật từ e-GP'); assert.equal(state.census.total, 1);
  // Khung gợi ý: vừa hỏi xong mà đã có gợi ý thì chỉ nhắc câu trả lời, không mời hỏi lại.
  assert.deepEqual(findOffer(state, 'Đồng Nai', 'công ty khai thác', 1), { words: 'công ty khai thác', button: '', lead: false, asked: true, text: state.report.message });
});

test('gõ tắt "cty khai thác": e-GP được hỏi "công ty khai thác"; gõ có cả "tnhh mtv" thì hai chữ đó không gửi đi; gợi ý trên máy vẫn khớp cả câu gõ tắt', async () => {
  const { h, data } = await open();
  const a = await find(h, 'cty khai thác'); assert.deepEqual(asked(a.calls).map((one) => one[0]), ['công ty khai thác', data.codeOf(data.units.old)]); assert.equal(a.state.report.find, 'công ty khai thác');
  assert.deepEqual((await observed(h, 'cty khai thác')).map((entry) => entry.name), [data.units.now]);
  const b = await find(h, 'Cty TNHH MTV thủy lợi'); assert.equal(asked(b.calls)[0][0], 'công ty thủy lợi'); assert.equal(b.state.report.units, 1);
  assert.deepEqual((await observed(h, 'cty tnhh mtv thủy lợi')).map((entry) => entry.name), [data.units.now]); assert.deepEqual((await observed(h, 'công ty một thành viên thủy lợi')).map((entry) => entry.name), [data.units.now]);
  // Tìm lại lần hai: không có đơn vị nào mới, không đơn vị nào đổi tên.
  assert.deepEqual([b.state.report.added, b.state.report.renamed], [0, 0]);
});

test('nhiều đơn vị khớp (mười hai xã): không hỏi thêm từng mã; ba đơn vị thì hỏi thêm ba mã; đơn vị chỉ có hồ sơ trước 07/2025 vẫn tìm được và xếp sau cùng', async () => {
  const { h, data } = await open();
  const many = await find(h, 'ủy ban nhân dân xã'); assert.deepEqual(asked(many.calls), [['ủy ban nhân dân xã', scan.FIND_PAGES, 'type,locations.provCode']]); assert.equal(many.state.report.units, 12);
  assert.equal(many.state.report.message, 'e-GP có 12 đơn vị ở Thành phố Đồng Nai tên chứa “ủy ban nhân dân xã”, đã đưa vào danh sách gợi ý.');
  assert.deepEqual((await observed(h, 'ủy ban nhân dân xã')).map((entry) => entry.name).sort(), Array.from({ length: 12 }, (_, i) => data.units.commune(i + 1)).sort());
  assert.ok(!(await observed(h, 'ngoài tỉnh')).length, 'xã ở tỉnh khác không lẫn vào'); assert.equal((await observed(h, 'ủy ban nhân dân xã', 'Lâm Đồng')).length, 0);
  const few = await find(h, 'thủy lợi'); assert.equal(few.state.report.units, 3); assert.equal(few.calls.length, 4);
  assert.deepEqual(asked(few.calls).slice(1).map((one) => one[0]).sort(), [data.units.old, 'Ban Quản lý dự án thủy lợi Miền Đông', data.units.branch].map((name) => data.codeOf(name)).sort()); assert.ok(asked(few.calls).slice(1).every((one) => one[1] === 1));
  // Ban của huyện chỉ có hai kế hoạch đầu năm 2025: lượt cập nhật cả tỉnh (từ 07/2025) không đọc tới, lượt tìm thì thấy.
  const old = await find(h, 'huyện thử nghiệm đông'); assert.equal(old.state.report.units, 2);
  const rows = await observed(h, 'huyện thử nghiệm đông'); assert.deepEqual(rows.map((entry) => entry.name).sort(), [data.units.district, data.units.room].sort());
  assert.equal(rows.find((entry) => entry.name === data.units.district).stale, true); assert.match(rows.find((entry) => entry.name === data.units.district).evidenceLabel, /hồ sơ gần nhất 05\/2025, trước sáp nhập/);
});

test('e-GP không có đơn vị nào khớp: báo rõ, không thêm gì vào danh sách; hỏi theo mã thì một câu, một trang, ra tên đơn vị', async () => {
  const { h, data } = await open();
  const none = await find(h, 'viện hải dương học'); assert.equal(none.calls.length, 1);
  assert.deepEqual([none.state.report.ok, none.state.report.units, none.state.report.added], [true, 0, 0]);
  assert.equal(none.state.report.message, 'e-GP không có kế hoạch nào ở Thành phố Đồng Nai mà tên chủ đầu tư có đủ các chữ “viện hải dương học”. e-GP so từng chữ trọn vẹn: gõ đủ chữ cuối, hoặc bớt chữ rồi tìm lại. Muốn có đủ mọi đơn vị của tỉnh thì bấm Cập nhật từ e-GP.');
  assert.equal(none.state.census.total, 0); assert.deepEqual(findOffer(none.state, 'Đồng Nai', 'viện hải dương học', 0), { words: 'viện hải dương học', button: 'Tìm lại', lead: true, asked: true, text: none.state.report.message });
  // Chữ dở: e-GP so từng chữ trọn vẹn nên không ra.
  assert.equal((await find(h, 'công ty khai th')).state.report.units, 0);
  const code = data.codeOf(data.units.ward), by = await find(h, code);
  assert.deepEqual(asked(by.calls), [[code, 1, 'type,locations.provCode']]); assert.deepEqual([by.state.report.ok, by.state.report.units, by.state.report.added], [true, 1, 1]);
  assert.equal(by.state.report.message, `e-GP có hồ sơ của đơn vị mang mã ${code} ở Thành phố Đồng Nai: tên đơn vị đã có trong danh sách gợi ý.`);
  assert.deepEqual((await observed(h, code)).map((entry) => entry.name), [data.units.ward]);
  const missing = await find(h, 'vnz990099999'); assert.equal(missing.state.report.message, 'e-GP không có kế hoạch nào ở Thành phố Đồng Nai của đơn vị mang mã vnz990099999. Kiểm tra lại mã, hoặc đổi tỉnh.');
});

test('e-GP so chữ khác với phần mềm (trả kế hoạch mà không tên nào có đủ các chữ đã hỏi): không báo là "không có"; đơn vị trong các kế hoạch ấy vẫn vào gợi ý; không hỏi thêm theo mã', async () => {
  // Chưa đo được e-GP thật so chữ thế nào. Ở đây e-GP giả trả kế hoạch của một Chi cục cho câu hỏi "công ty đường sắt".
  const data = createGoiY({ owners: true }), odd = (query) => (query.keyWord === 'công ty đường sắt' ? data.plans.filter((plan) => plan.investorName === data.units.branch) : data.search(query));
  const h = await background({ search: odd, initial: { settings: { readOnlyMode: false } } }), { state, calls } = await find(h, 'công ty đường sắt');
  assert.equal(calls.length, 1); assert.deepEqual([state.report.ok, state.report.units, state.report.added], [true, 0, 1]);
  assert.equal(state.report.message, 'e-GP trả 1 kế hoạch cho mấy chữ “công ty đường sắt” ở Thành phố Đồng Nai, nhưng không tên chủ đầu tư nào có đủ các chữ đó. 1 đơn vị trong các kế hoạch ấy đã vào danh sách gợi ý: gõ lại theo tên đang thấy. Bớt chữ rồi tìm lại nếu chưa thấy đơn vị cần tìm.');
  assert.deepEqual((await observed(h, 'chi cục')).map((entry) => entry.name), [data.units.branch]); assert.deepEqual(await observed(h, 'công ty đường sắt'), []);
  assert.deepEqual(findOffer(state, 'Đồng Nai', 'công ty đường sắt', 0), { words: 'công ty đường sắt', button: 'Tìm lại', lead: true, asked: true, text: state.report.message });
});

test('e-GP có nhiều kế hoạch khớp hơn sáu trang: đọc ba trăm kế hoạch mới nhất, báo rõ là chưa đọc hết, không chia nhỏ và không hỏi thêm', async () => {
  const month = scan.monthsSince(Date.now()).at(-3), { h, data } = await open({ data: createGoiY({ owners: { bulk: [month, 1600] } }) });
  const { state, calls } = await find(h, 'xã đông dân');
  // e-GP so từng chữ, không cần liền nhau: "Ủy ban nhân DÂN XÃ Thử Nghiệm ĐÔNG" cũng khớp. Số đúng lấy từ chính e-GP giả: ba trăm kế hoạch mới nhất.
  const rows = data.search(scan.findTask('xã đông dân', ['75']).query), read = rows.slice(0, scan.FIND_PAGES * 50), units = new Set(read.map((plan) => plan.investorCode)).size;
  assert.ok(rows.length > 1600 && units >= 30, `${rows.length} kế hoạch, ${units} đơn vị`);
  assert.equal(calls.length, 1, 'hơn năm đơn vị: không hỏi thêm từng mã'); assert.equal(state.report.units, units); assert.equal(state.report.ok, true);
  assert.equal(state.report.message, `e-GP có ${units} đơn vị ở Thành phố Đồng Nai tên chứa “xã đông dân”, đã đưa vào danh sách gợi ý. Mới đọc 300 kế hoạch mới nhất trong ${rows.length.toLocaleString('vi-VN')} kế hoạch khớp; chưa thấy đơn vị cần tìm thì gõ thêm chữ rồi tìm lại.`);
  assert.equal((await observed(h, 'xã đông dân')).length, units); assert.equal(state.place.read, 0, 'sổ các tháng không đổi');
});

test('rớt mạng ở câu hỏi đầu: báo chưa hỏi xong, không ghi nhầm là e-GP không có; rớt ở câu hỏi thêm: đơn vị vẫn vào gợi ý với tên của hồ sơ đã thấy', async () => {
  let broken = true; const first = await open({ fail: (payload) => (broken && payload.query.keyWord === 'công ty khai thác' ? 'Mạng rớt.' : '') });
  const a = await find(first.h, 'công ty khai thác');
  assert.deepEqual([a.state.report.ok, a.state.report.units, a.state.report.stopped], [false, 0, false]); assert.equal(a.state.report.message, 'Chưa hỏi xong e-GP về “công ty khai thác”. Mạng rớt. Bấm Tìm trên e-GP lần nữa.');
  assert.deepEqual(await observed(first.h, 'công ty khai thác'), []); assert.equal(findOffer(a.state, 'Đồng Nai', 'công ty khai thác', 0).button, 'Tìm lại');
  broken = false; const again = await find(first.h, 'công ty khai thác'); assert.deepEqual([again.state.report.ok, again.state.report.units], [true, 1]);
  // Câu hỏi thêm (theo mã) hỏng: câu đầu đã có trả lời nên vẫn là tìm xong. Chỉ thiếu tên mới nhất: gợi ý mang tên của hồ sơ khớp chữ đã gõ.
  const second = await open({ fail: (payload) => (/^vnz/.test(payload.query.keyWord || '') ? 'Mạng rớt.' : '') }), b = await find(second.h, 'công ty khai thác');
  assert.deepEqual([b.state.report.ok, b.state.report.units, b.state.report.added, b.state.report.renamed], [true, 1, 1, 0]); assert.equal(b.calls.length, 2);
  assert.deepEqual((await observed(second.h, 'công ty khai thác')).map((entry) => [entry.name, entry.aliases]), [[second.data.units.old, []]]);
  // Câu đầu về đủ trang nhưng có bản ghi sai cấu trúc: không tin được là đã đủ, nên không hỏi thêm và báo là chưa hỏi xong. Hồ sơ đã đọc vẫn là hồ sơ thật, vẫn vào danh bạ.
  const third = await open({ lose: (payload) => (payload.query.keyWord === 'công ty khai thác' ? 'schema' : false) }), c = await find(third.h, 'công ty khai thác');
  assert.equal(c.calls.length, 1, 'không hỏi thêm theo mã'); assert.deepEqual([c.state.report.ok, c.state.report.units], [false, 1]);
  assert.equal(c.state.report.message, 'Chưa hỏi xong e-GP về “công ty khai thác”. Có bản ghi e-GP sai cấu trúc. Bấm Tìm trên e-GP lần nữa.');
  assert.deepEqual((await observed(third.h, 'công ty khai thác')).map((entry) => entry.name), [third.data.units.old]);
});

test('các chốt chặn của lượt tìm: chưa chọn tỉnh, nhiều tỉnh, tỉnh lạ, chữ gõ chưa đủ, tên tỉnh cũ, đang chỉ xem', async () => {
  const { h } = await open();
  assert.deepEqual(await h.send('OWNER_FIND_START', { query: 'công ty khai thác' }), { ok: false, field: 'province', message: 'Chọn một tỉnh/thành trước khi tìm đơn vị trên e-GP.' });
  assert.deepEqual(await h.send('OWNER_FIND_START', { province: 'Đồng Nai; Lâm Đồng', query: 'công ty khai thác' }), { ok: false, field: 'province', message: 'Mỗi lần tìm đơn vị ở một tỉnh/thành. Hãy để một tỉnh trong ô rồi bấm lại.' });
  for (const query of [undefined, '', 'x', 'a; b']) assert.deepEqual(await h.send('OWNER_FIND_START', { province: 'Đồng Nai', query }), { ok: false, field: 'investor', message: 'Gõ ít nhất hai chữ cái trong tên đơn vị, hoặc mã đơn vị, rồi bấm Tìm trên e-GP.' }, String(query));
  assert.match((await h.send('OWNER_FIND_START', { province: 'Xứ Sở Thần Tiên', query: 'công ty khai thác' })).message, /^Không nhận ra tỉnh\/thành “Xứ Sở Thần Tiên”/);
  assert.equal(h.calls.dispatched.length, 0, 'chưa câu nào được gửi tới e-GP');
  // Tên tỉnh cũ: tìm ở tỉnh đã nhận sáp nhập.
  const old = await find(h, 'công ty khai thác', 'Bình Phước'); assert.equal(old.state.report.province, 'Thành phố Đồng Nai'); assert.equal(old.state.report.units, 1);
  // Lệnh cập nhật cả tỉnh (không có `find`) vẫn là lượt đọc từng tháng như trước.
  const full = await h.send('OWNER_SCAN_START', { province: 'Đồng Nai' }); assert.equal(full.ok, true); assert.equal(h.state.discover.criteria.units.find, undefined); assert.equal(h.state.discover.criteria.units.months.length, scan.monthsSince(Date.now()).length);
  await h.send('OWNER_SCAN_STOP'); await h.wait(() => h.state.discover?.id !== full.id, 'đã dừng', SLOW_WAIT);
  // Đang khoá chỉnh sửa và tự động hoá: không mở e-GP.
  const locked = await open({ initial: { settings: { readOnlyMode: true } } }), refused = await locked.h.send('OWNER_FIND_START', { province: 'Đồng Nai', query: 'công ty khai thác' });
  assert.equal(refused.ok, false); assert.equal(locked.h.calls.dispatched.length, 0);
});

test('hai lượt không chen nhau: đang cập nhật cả tỉnh thì chưa tìm nhanh được (lượt cập nhật vẫn chạy); đang tìm nhanh thì chưa cập nhật được; bấm Tìm hai lần liền là một lượt', async () => {
  let hold = true; const { h } = await open({ hold: () => hold });
  const full = await h.send('OWNER_SCAN_START', { province: 'Đồng Nai' }); assert.equal(full.ok, true);
  assert.deepEqual(await h.send('OWNER_FIND_START', { province: 'Đồng Nai', query: 'công ty khai thác' }), { ok: false, busy: true, message: 'Đang cập nhật chủ đầu tư ở Thành phố Đồng Nai: xong lượt đó là có đủ đơn vị. Muốn tìm ngay thì bấm Dừng rồi bấm Tìm trên e-GP.' });
  assert.equal(h.state.discover.id, full.id, 'lượt cập nhật không bị bỏ ngang'); assert.equal(h.state.discover.status, 'RUNNING'); assert.equal(Boolean(h.state.discover.cancelled), false);
  await h.send('OWNER_SCAN_STOP'); await h.wait(() => h.state.discover?.id !== full.id, 'đã dừng', SLOW_WAIT);
  const quick = await h.send('OWNER_FIND_START', { province: 'Đồng Nai', query: 'công ty khai thác' }); assert.equal(quick.ok, true, quick.message);
  const running = (await h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' })).running;
  assert.deepEqual([running.id, running.key, running.find, running.step, running.steps], [quick.id, 'dong nai', 'công ty khai thác', 1, 1]); assert.equal(running.message, 'Đang hỏi e-GP các chủ đầu tư ở Thành phố Đồng Nai có tên chứa “công ty khai thác”…');
  assert.deepEqual(await h.send('OWNER_FIND_START', { province: 'Thành phố Đồng Nai', query: 'cty khai thác' }), { ok: true, id: quick.id, already: true }, 'cùng tỉnh, cùng chữ gửi e-GP');
  assert.deepEqual(await h.send('OWNER_FIND_START', { province: 'Đồng Nai', query: 'sở nông nghiệp' }), { ok: false, busy: true, message: 'Đang tìm “công ty khai thác” trên e-GP. Chờ một lát rồi bấm lại.' });
  assert.deepEqual(await h.send('OWNER_SCAN_START', { province: 'Đồng Nai' }), { ok: false, busy: true, message: 'Đang tìm “công ty khai thác” trên e-GP. Chờ một lát rồi bấm lại.' });
  // Bấm Dừng lượt tìm: báo là đã dừng, không ghi là e-GP không có.
  const stopped = await h.send('OWNER_SCAN_STOP'); assert.equal(stopped.ok, true); hold = false;
  await h.wait(() => h.state.discover?.id !== quick.id, 'lượt tìm đã dừng', SLOW_WAIT);
  const state = await h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' });
  assert.deepEqual([state.running, state.report.ok, state.report.stopped, state.report.yielded, state.report.find], [null, false, true, false, 'công ty khai thác']); assert.equal(state.report.message, 'Chưa hỏi xong e-GP về “công ty khai thác”. Đã dừng theo yêu cầu.');
});

test('đang tìm nhanh mà người dùng bấm tra cứu ở trang khác: lượt tìm nhường ngay, lượt tra chạy được; người dùng đang có lượt tra thì lượt tìm không chen ngang', async () => {
  let hold = true; const { h } = await open({ hold: (payload) => hold && payload.query.keyWord === 'công ty khai thác' });
  const quick = await h.send('OWNER_FIND_START', { province: 'Đồng Nai', query: 'công ty khai thác' }); assert.equal(quick.ok, true);
  const search = await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 0 }); assert.equal(search.ok, true, search.message);
  await h.wait(() => h.state.discover?.criteria?.words === 'hồ chứa', 'lượt tra của người dùng chạy được', SLOW_WAIT);
  const state = await h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' });
  assert.deepEqual([state.running, state.report.ok, state.report.yielded, state.report.find], [null, false, true, 'công ty khai thác']); assert.equal(state.report.message, 'Chưa hỏi xong e-GP về “công ty khai thác”. Lượt tìm đã nhường cho lượt tra anh vừa bấm; bấm Tìm trên e-GP lần nữa.');
  // Lượt tra của người dùng đang chạy: lượt tìm nhanh không chen ngang.
  hold = true; const other = await open({ hold: () => hold }), busy = await other.h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 0 }); assert.equal(busy.ok, true);
  assert.deepEqual(await other.h.send('OWNER_FIND_START', { province: 'Đồng Nai', query: 'công ty khai thác' }), { ok: false, busy: true, message: 'Đang có một lượt tra khác chạy. Chờ xong hoặc bấm Dừng rồi tìm lại.' }); assert.equal(other.h.state.discover.id, busy.id);
  hold = false; await other.h.send('CANCEL_DISCOVER'); await h.send('CANCEL_DISCOVER');
});

test('sau khi tìm nhanh rồi cập nhật cả tỉnh: sổ đủ mọi tháng, đơn vị đã tìm không bị ghi hai lần; tìm nhanh sau khi cập nhật không làm mất dấu "đã cập nhật"', async () => {
  const { h, data } = await open(), MONTHS = scan.monthsSince(Date.now());
  await find(h, 'công ty khai thác');
  const full = await h.send('OWNER_SCAN_START', { province: 'Đồng Nai' }); assert.equal(full.ok, true); await h.wait(() => h.state.discover?.id !== full.id && !h.state.discoverKept, 'cập nhật xong', SLOW_WAIT);
  const after = await h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' });
  assert.deepEqual([after.place.read, after.place.left, after.report.ok, after.report.find], [MONTHS.length, [], true, undefined]);
  assert.equal((await observed(h, 'công ty khai thác')).length, 1, 'một mã một dòng'); assert.equal(after.report.added, after.census.total - 1, 'công ty đã có từ lượt tìm nhanh');
  const again = await find(h, 'huyện thử nghiệm đông');
  assert.deepEqual([again.state.place.read, again.state.place.left, again.state.place.at], [MONTHS.length, [], after.place.at]); assert.equal(scanSummary(again.state, 'Đồng Nai').button, '');
  assert.match(scanSummary(again.state, 'Đồng Nai').text, /^Đã cập nhật từ e-GP ngày /);
  // Tỉnh đã đọc đủ và đang có gợi ý: không mời tìm nữa (trừ khi vừa hỏi đúng chữ đó thì nhắc câu trả lời).
  assert.equal(findOffer(again.state, 'Đồng Nai', 'thủy lợi', 3), null); assert.equal(findOffer(again.state, 'Đồng Nai', 'huyện thử nghiệm đông', 2).button, '');
  assert.ok(data.plans.length > 0);
});
