/* 4.25.5 — Ban Quản lý Đầu tư và Xây dựng Thủy lợi 1, 7, 10 của Bộ Nông nghiệp và Môi trường (người dùng yêu cầu 23/12/2026).
 * Khác các Ban trước đây: một Ban làm chủ đầu tư ở NHIỀU tỉnh, không thuộc riêng tỉnh nào.
 *  - Dữ liệu nằm ở danh sách riêng (ministryBoards), ghi tên Bộ và các tỉnh phụ trách, không ghi tên một tỉnh.
 *  - Chọn tỉnh nào cũng thấy ĐÚNG MỘT Ban đang hoạt động của Bộ, đứng ngay sau các Ban của tỉnh; không thấy Ban của vùng khác.
 *  - Ban 2, 4, 8, 9 đã sáp nhập từ năm 2025: giữ làm "tên cũ" để tìm hồ sơ đăng trước đó, nói rõ Ban nào thay.
 *  - "Thủy lợi 1" không được lẫn với "Thủy lợi 10"; viết "Thủy" hay "Thuỷ" đều khớp.
 *  - Phần địa bàn nào chỉ là suy ra thì ghi chú phải nói rõ; chưa có mã e-GP thì tìm theo tên, không điền mã đoán.
 *  - Công cụ cập nhật từ chối bản ghi sai: có provinceName, tỉnh lạ, thiếu tên Bộ, tự điền mã, ngày không khớp nguồn.
 *  - Nạp hồ sơ mới không chậm theo cỡ danh mục: từ 4.25.3 đến 4.25.4 phần mềm so từng Ban với từng đơn vị đã thấy, danh mục
 *    tăng từ 173 lên 781 tên làm mỗi lần nạp mất 3,4 giây trên nhân Safari khi máy đã thấy 1.500 đơn vị. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ORGANIZATION_DIRECTORY as data } from '../GiaoSuCuiBap/lib/organization-directory-data.js';
import { createOrganizationDirectory, observationsFromRows, officialDirectoryEntries } from '../GiaoSuCuiBap/lib/organization-directory.js';
import { directoryEntryWithinProvince } from '../GiaoSuCuiBap/investor-input.js';
import { matchesInvestorFilter } from '../GiaoSuCuiBap/lib/investor-filter.js';
import { buildKhlcntQueries } from '../GiaoSuCuiBap/lib/khlcnt.js';
import { applyReview } from '../tools/danh-muc/cap-nhat-danh-muc.mjs';

const MINISTRY = 'Bộ Nông nghiệp và Môi trường', PREFIX = 'Ban Quản lý Đầu tư và Xây dựng ';
const directory = createOrganizationDirectory(data);
const suggest = (province, query = '') => directory.search({ province, query, limit: 500 }).entries;
const short = (entry) => entry.name.replace(PREFIX, '') + (entry.former ? ' (tên cũ)' : '');
const board = (number) => data.ministryBoards.find((item) => item.legalName === `${PREFIX}Thủy lợi ${number}`);
const plain = (names) => names.map((name) => name.replace(/^(?:Tỉnh|Thành phố) /, '')).sort((a, b) => a.localeCompare(b, 'vi'));

test('dữ liệu: ba Ban đang hoạt động, bốn tên cũ; mỗi tỉnh thuộc đúng một Ban', () => {
  assert.equal(data.ministryBoards.length, 7);
  assert.equal(data.coverage.ministryRecords, 7);
  const now = data.ministryBoards.filter((item) => !item.supersededFrom), old = data.ministryBoards.filter((item) => item.supersededFrom);
  assert.deepEqual(now.map((item) => item.legalName), [1, 7, 10].map((n) => `${PREFIX}Thủy lợi ${n}`));
  assert.deepEqual(old.map((item) => item.legalName), [2, 4, 8, 9].map((n) => `${PREFIX}Thủy lợi ${n}`));
  // Quyết định 3564 và 3565/QĐ-BNNMT, khoản 2 Điều 1.
  assert.deepEqual(plain(board(7).servesProvinces), plain(['Đà Nẵng', 'Quảng Ngãi', 'Gia Lai', 'Khánh Hòa', 'Đắk Lắk', 'Lâm Đồng']));
  assert.deepEqual(plain(board(10).servesProvinces), plain(['Đồng Nai', 'Hồ Chí Minh', 'Tây Ninh', 'Đồng Tháp', 'Vĩnh Long', 'Cần Thơ', 'An Giang', 'Cà Mau']));
  const all = now.flatMap((item) => item.servesProvinces);
  assert.equal(all.length, 34);
  assert.deepEqual([...new Set(all)].sort(), [...data.provinces].sort(), 'không tỉnh nào thiếu, không tỉnh nào thuộc hai Ban');
  for (const item of data.ministryBoards) {
    assert.equal(item.authority, MINISTRY);
    assert.ok(!('provinceName' in item), `${item.id}: Ban của Bộ không thuộc riêng tỉnh nào`);
    assert.ok(!data.entries.some((entry) => entry.id === item.id), `${item.id}: không nằm lẫn trong danh sách theo tỉnh`);
    assert.equal(item.eGpCode, null, 'mã e-GP chỉ đến từ hồ sơ e-GP có đối chiếu');
    assert.equal(item.taxCode, null);
    assert.ok(item.sources.some((source) => source.date === item.evidenceDate && source.kind === 'official-legal-text'), `${item.id}: có văn bản làm nguồn chính`);
    for (const source of item.sources) { assert.match(source.url, /^https:\/\/(?:luatvietnam\.vn|baodauthau\.vn)\//); assert.ok(source.title && source.date <= data.checkedAt); }
  }
  // Ban đang hoạt động nào nhận Ban cũ nào — khớp với khoản 13, 14, 15 Điều 2 Quyết định 1811/QĐ-TTg.
  assert.deepEqual([1, 7, 10].map((n) => board(n).formerNames.map((name) => name.replace(PREFIX, ''))), [['Thủy lợi 2', 'Thủy lợi 4'], ['Thủy lợi 8'], ['Thủy lợi 9']]);
});

test('dữ liệu: địa bàn suy ra của Ban Thủy lợi 1 được ghi rõ từng tỉnh, không nhận là có văn bản', () => {
  const inferred = board(1).notes.match(/SUY RA[^:]+: ([^.]+)\./)?.[1].split(', ');
  assert.deepEqual(plain(inferred), plain(['Hải Phòng', 'Huế', 'Hưng Yên', 'Quảng Ninh', 'Quảng Trị', 'Thanh Hóa']));
  for (const name of inferred) assert.ok(plain(board(1).servesProvinces).includes(name), name);
  for (const n of [7, 10]) assert.doesNotMatch(board(n).notes, /SUY RA/, `Ban ${n}: quyết định nêu đủ tên tỉnh`);
});

test('chọn Lâm Đồng: Ban số 1, 2, 3, rồi Ban Thủy lợi 7, rồi các Ban khu vực; Ban Thủy lợi 8 ở cuối và ghi rõ là tên cũ', () => {
  for (const province of ['Lâm Đồng', 'Tỉnh Lâm Đồng', 'lam dong']) {
    const entries = suggest(province);
    assert.equal(entries.length, 33, province);
    assert.deepEqual(entries.slice(0, 5).map((entry) => short(entry).replace('Ban Quản lý dự án đầu tư xây dựng ', '')), ['số 1', 'số 2', 'số 3', 'Thủy lợi 7', 'khu vực Bảo Lâm'], province);
    assert.equal(short(entries.at(-1)), 'Thủy lợi 8 (tên cũ)');
  }
  const [seven, eight] = suggest('Lâm Đồng', 'thủy lợi');
  assert.equal(seven.provinceName, MINISTRY, 'dòng gợi ý cho thấy đây là Ban của Bộ, không phải của tỉnh');
  assert.equal(seven.evidenceLabel, 'Nguồn chính thức · 2025-08-29 · thay cho Ban Thủy lợi 8 · tìm theo tên; chưa xác nhận mã e-GP');
  assert.equal(eight.evidenceLabel, 'Tên cũ · từ 01/09/2025 thay bằng Ban Thủy lợi 7 · chỉ để tìm hồ sơ đăng dưới tên này');
  assert.match(suggest('Hà Nội', 'thủy lợi 1')[0].evidenceLabel, / · thay cho Ban Thủy lợi 2 và Ban Thủy lợi 4 · /, 'gọi tắt cho dòng gợi ý ngắn lại trên điện thoại');
});

test('mọi tỉnh: đúng một Ban đang hoạt động của Bộ, đứng sau các Ban của tỉnh và trước Ban cấp xã', () => {
  for (const province of data.provinces) {
    const entries = suggest(province), current = entries.filter((entry) => entry.authority && !entry.former);
    assert.equal(current.length, 1, `${province}: ${current.map(short)}`);
    const at = entries.indexOf(current[0]);
    assert.ok(at >= 1 && at <= 4, `${province}: Ban của Bộ ở dòng ${at + 1}`);
    assert.ok(entries.slice(0, at).every((entry) => entry.provinceName === province && !entry.former), province);
    assert.ok(!entries.slice(0, at).some((entry) => / (?:xã|phường|đặc khu) /.test(entry.name)), province);
  }
  const names = (province) => suggest(province).filter((entry) => entry.authority).map(short);
  assert.deepEqual(names('Hà Nội'), ['Thủy lợi 1']);
  assert.deepEqual(names('Nghệ An'), ['Thủy lợi 1', 'Thủy lợi 4 (tên cũ)']);
  assert.deepEqual(names('Đồng Nai'), ['Thủy lợi 10', 'Thủy lợi 9 (tên cũ)']);
  assert.deepEqual(names('Khánh Hòa'), ['Thủy lợi 7']);
  // Quảng Ninh, Phú Thọ chỉ có Ban khu vực: các Ban đó vẫn đứng trước Ban của Bộ.
  for (const [province, regional] of [['Quảng Ninh', 2], ['Phú Thọ', 3]]) {
    const entries = suggest(province);
    assert.ok(entries.slice(0, regional).every((entry) => /khu vực/iu.test(entry.name)), province);
    assert.equal(short(entries[regional]), 'Thủy lợi 1', province);
  }
  // Chọn hai tỉnh thuộc hai vùng: hiện Ban của cả hai, mỗi Ban một dòng.
  assert.deepEqual(suggest('Tỉnh Lâm Đồng; Thành phố Đồng Nai').filter((entry) => entry.authority).map(short), ['Thủy lợi 10', 'Thủy lợi 7', 'Thủy lợi 8 (tên cũ)', 'Thủy lợi 9 (tên cũ)']);
  assert.deepEqual(suggest('Tỉnh Lâm Đồng; Tỉnh Gia Lai').filter((entry) => entry.authority).map(short), ['Thủy lợi 7', 'Thủy lợi 8 (tên cũ)']);
});

test('gõ chữ: "thủy lợi 7", "thuỷ lợi 7", không dấu, viết tắt đều ra; số 1 không lẫn số 10', () => {
  for (const typed of ['thủy lợi 7', 'thuỷ lợi 7', 'THUY LOI 7', 'Ban Thủy lợi 7', 'BQL thủy lợi 7', 'Ban QLĐT&XD Thủy lợi 7']) assert.deepEqual(suggest('Lâm Đồng', typed).map(short), ['Thủy lợi 7'], typed);
  assert.deepEqual(suggest('Hà Nội', 'thủy lợi 7'), [], 'Ban 7 không phụ trách Hà Nội');
  assert.deepEqual(suggest('Lâm Đồng', 'thủy lợi 8').map(short), ['Thủy lợi 7', 'Thủy lợi 8 (tên cũ)'], 'gõ tên cũ: Ban đang hoạt động hiện trước');
  // Chưa chọn tỉnh: gõ kèm tên tỉnh vẫn ra.
  assert.deepEqual(suggest('', 'thủy lợi 7 lâm đồng').map(short), ['Thủy lợi 7']);
  assert.deepEqual(suggest('', 'thủy lợi 10').map(short), ['Thủy lợi 10']);
  assert.equal(short(suggest('', 'thủy lợi 1')[0]), 'Thủy lợi 1');
  // Gõ đúng tên gọi tắt rồi bấm tìm luôn, không chọn trong danh sách.
  assert.equal(directory.resolve('Ban Thủy lợi 7', 'Lâm Đồng').value, `${PREFIX}Thủy lợi 7`);
  assert.equal(directory.resolve('Ban Thủy lợi 1', 'Hà Nội').value, `${PREFIX}Thủy lợi 1`);
  assert.equal(directory.resolve('Ban Thủy lợi 8', 'Lâm Đồng').value, `${PREFIX}Thủy lợi 8`, 'tên cũ không tự đổi sang Ban mới');
});

test('gửi lên e-GP: đúng tên, khớp mọi từ không phân biệt dấu, kẹp mã tỉnh đã chọn; lọc không lẫn số', () => {
  const seven = suggest('Lâm Đồng', 'thủy lợi 7')[0];
  assert.equal(seven.queryValue, `${PREFIX}Thủy lợi 7`);
  const [query] = buildKhlcntQueries({ investor: directory.resolve(seven.queryValue, 'Lâm Đồng').value, provinces: ['68'] });
  assert.equal(query.keyWord, `${PREFIX}Thủy lợi 7`);
  assert.equal(query.matchType, 'all-0');
  assert.ok(query.filters.some((filter) => filter.fieldName === 'locations.provCode' && filter.fieldValues.includes('68')));
  for (const written of ['BAN QUẢN LÝ ĐẦU TƯ VÀ XÂY DỰNG THỦY LỢI 7', 'Ban Quản lý đầu tư và xây dựng thuỷ lợi 7', 'Ban Quản lý Đầu tư và Xây dựng Thủy lợi 7 - Bộ Nông nghiệp và Môi trường']) assert.equal(matchesInvestorFilter({ investorName: written }, seven.queryValue).ok, true, written);
  for (const written of [1, 10, 17, 70].map((n) => `${PREFIX}Thủy lợi ${n}`)) assert.equal(matchesInvestorFilter({ investorName: written }, seven.queryValue).ok, false, written);
  const one = suggest('Hà Nội', 'thủy lợi 1')[0];
  assert.equal(matchesInvestorFilter({ investorName: `${PREFIX}Thủy lợi 10` }, one.queryValue).ok, false);
});

test('lựa chọn đã lưu: chỉ hợp lệ ở tỉnh Ban đó phụ trách; đổi sang tỉnh khác thì ô báo và chặn tra cứu', () => {
  const seven = suggest('Lâm Đồng', 'thủy lợi 7')[0];
  for (const province of ['Tỉnh Lâm Đồng', 'Lâm Đồng', 'Tỉnh Gia Lai', 'Thành phố Đà Nẵng', 'Tỉnh Lâm Đồng; Thành phố Hà Nội', '']) assert.equal(directoryEntryWithinProvince(seven, province), true, province);
  for (const province of ['Thành phố Đồng Nai', 'Thành phố Hà Nội', 'Tỉnh Nghệ An']) assert.equal(directoryEntryWithinProvince(seven, province), false, province);
});

test('mã e-GP thấy trong hồ sơ ở một tỉnh thì dùng được ở mọi tỉnh Ban đó phụ trách; hồ sơ ngoài vùng không gán vào', () => {
  const row = (extra) => ({ notifyNo: 'IB2600000001', version: '00', investorName: 'BAN QUẢN LÝ ĐẦU TƯ VÀ XÂY DỰNG THUỶ LỢI 7', investorCode: 'vn0000000007', detailUrl: 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection?id=1', ...extra });
  const seen = observationsFromRows([row({ locations: [{ provName: 'Tỉnh Gia Lai' }] })]);
  assert.equal(seen.length, 1);
  const linked = createOrganizationDirectory(data, seen);
  for (const province of ['Gia Lai', 'Lâm Đồng']) {
    const found = linked.search({ province, query: 'thủy lợi 7' }).entries;
    assert.deepEqual(found.map((entry) => [short(entry), entry.eGpCode, entry.status]), [['Thủy lợi 7', 'vn0000000007', 'official']], province);
    assert.match(found[0].evidenceLabel, /mã e-GP đã đối chiếu$/);
  }
  // Cùng tên nhưng hồ sơ ở Hà Nội (ngoài vùng Ban 7): để riêng, không lấy mã đó cho Ban 7.
  const outside = createOrganizationDirectory(data, observationsFromRows([row({ locations: [{ provName: 'Thành phố Hà Nội' }] })]));
  assert.equal(outside.search({ province: 'Lâm Đồng', query: 'thủy lợi 7' }).entries[0].eGpCode, '');
  assert.deepEqual(outside.search({ province: 'Hà Nội', query: 'thủy lợi 7' }).entries.map((entry) => entry.status), ['observed']);
  // Hai mã khác nhau cho cùng một tên: không tự chọn, quay về tìm theo tên.
  const twice = createOrganizationDirectory(data, observationsFromRows([row({ locations: [{ provName: 'Tỉnh Gia Lai' }] }), row({ notifyNo: 'IB2600000002', investorCode: 'vn0000000008', locations: [{ provName: 'Tỉnh Lâm Đồng' }] })]));
  const conflict = twice.search({ province: 'Lâm Đồng', query: 'ban thủy lợi 7' }).entries.find((entry) => entry.status === 'official');
  assert.equal(conflict.eGpCode, ''); assert.equal(conflict.codeConflict, true); assert.equal(conflict.queryValue, `${PREFIX}Thủy lợi 7`);
});

test('nối mã: nhiều hồ sơ cùng một mã thì lấy hồ sơ mới nhất làm bằng chứng, dù ở tỉnh nào trong vùng', () => {
  const row = (reference, province) => ({ notifyNo: reference, version: '00', investorName: `${PREFIX}Thủy lợi 7`, investorCode: 'vn0000000007', detailUrl: 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection?id=1', locations: [{ provName: province }] });
  const older = observationsFromRows([row('IB2600000001', 'Thành phố Đà Nẵng')], {}, '2026-10-01T00:00:00.000Z'), newer = observationsFromRows([row('IB2600000002', 'Tỉnh Lâm Đồng')], {}, '2026-12-01T00:00:00.000Z');
  for (const seen of [[...older, ...newer], [...newer, ...older]]) {
    const built = createOrganizationDirectory(data, seen), found = built.search({ province: 'Gia Lai', query: 'thủy lợi 7' }).entries;
    assert.deepEqual(found.map((entry) => [entry.eGpCode, entry.egpProof.reference]), [['vn0000000007', 'IB2600000002']]);
    assert.equal(built.entries.filter((entry) => entry.status === 'observed').length, 0, 'cả hai hồ sơ đã gộp vào bản ghi của Bộ');
  }
});

test('tốc độ: máy đã thấy 3.000 đơn vị trên e-GP, nạp thêm hồ sơ vẫn nhanh', () => {
  const url = 'https://muasamcong.mpi.gov.vn/web/guest/contractor-selection';
  const seen = Array.from({ length: 3000 }, (_, i) => {
    const known = data.entries[i % data.entries.length], name = i % 3 ? `Ủy ban nhân dân xã Số ${i}` : known.name, provinceName = i % 3 ? data.provinces[i % 34] : known.provinceName, eGpCode = `vn${1000000000 + i}`;
    return { id: `x${i}`, kind: 'organization', name, eGpCode, provinceName, aliases: [], status: 'observed', queryValue: eGpCode, checkedAt: '2026-12-22T00:00:00.000Z', sourceUrl: url, egpProof: { sourceUrl: url, reference: 'IB2600000001', nameAtSource: name, codeAtSource: eGpCode, provinceName } };
  });
  createOrganizationDirectory(data, []);
  const started = performance.now(), built = createOrganizationDirectory(data, seen), took = performance.now() - started;
  assert.ok(built.entries.filter((entry) => entry.status === 'official' && entry.egpProof?.reference === 'IB2600000001').length > 300, 'vẫn nối được mã');
  // Đo tại chỗ: khoảng 0,2 giây; cách cũ hơn 8 giây. Mốc 3 giây chừa rộng cho máy dựng chậm.
  assert.ok(took < 3000, `dựng chỉ mục mất ${Math.round(took)} ms`);
});

test('công cụ cập nhật: bản ghi sai của Bộ bị từ chối; không có phần "ministry" thì giữ nguyên danh sách cũ', () => {
  const source = { url: 'https://luatvietnam.vn/a-d1.html', title: 'QĐ thử', date: '2025-08-29', kind: 'official-legal-text' };
  const base = { provinces: ['Tỉnh A', 'Tỉnh B'], coverage: {}, entries: ['A', 'B'].map((name) => ({ id: `ban-cua-tinh-${name.toLowerCase()}`, provinceName: `Tỉnh ${name}`, name: `Ban Quản lý dự án ${name}`, legalName: `Ban Quản lý dự án ${name}`, status: 'established', taxCode: null, eGpCode: null, sources: [source] })) };
  const item = (extra = {}) => ({ id: 'bo-thu-ban-thuy-loi-7', authority: MINISTRY, legalName: `${PREFIX}Thủy lợi 7`, servesProvinces: ['Tỉnh B', 'Tỉnh A'], status: 'established', evidenceDate: '2025-08-29', sources: [source], ...extra });
  const run = (ministry, from = base) => applyReview(from, { reviewedAt: '2026-12-22', ...(ministry ? { ministry } : {}) });
  const refused = [
    [{ provinceName: 'Tỉnh A' }, /không ghi provinceName/], [{ authority: '' }, /phải ghi authority/], [{ servesProvinces: [] }, /servesProvinces trống/],
    [{ servesProvinces: ['Tỉnh A', 'Tỉnh A'] }, /lặp tỉnh/], [{ servesProvinces: ['Tỉnh C'] }, /không thuộc 34 tỉnh/], [{ eGpCode: 'vn0000000007' }, /mã e-GP/], [{ taxCode: '0000000007' }, /mã số thuế/],
    [{ evidenceDate: '2025-08-30' }, /evidenceDate phải là ngày của một nguồn/], [{ sources: [{ ...source, url: 'http://luatvietnam.vn/a' }] }, /https/], [{ status: 'dissolved' }, /status phải là/],
    [{ supersededFrom: '2025-09-01' }, /đi cùng nhau/], [{ supersededFrom: '2027-01-01', supersededNote: 'x' }, /đi cùng nhau và hợp lệ/], [{ id: 'ban-cua-tinh-a' }, /id thiếu, sai dạng hoặc lặp/], [{ legalName: ' Ban thừa trắng' }, /thừa khoảng trắng/]
  ];
  const before = JSON.stringify(base);
  for (const [extra, reason] of refused) assert.throws(() => run([item(extra)]), reason, JSON.stringify(extra));
  assert.throws(() => run([item(), item({ id: 'bo-thu-ban-thuy-loi-7b' })]), /trùng tên với một Ban khác của Bộ/);
  assert.equal(JSON.stringify(base), before);

  const { data: next, summary } = run([item({ formerNames: [`${PREFIX}Thủy lợi 8`] })]);
  assert.deepEqual(summary.ministry, ['bo-thu-ban-thuy-loi-7']);
  assert.equal(next.entries.length, 2, 'danh sách theo tỉnh không đổi');
  assert.deepEqual(next.ministryBoards[0].servesProvinces, ['Tỉnh A', 'Tỉnh B'], 'xếp theo thứ tự tỉnh của danh mục');
  assert.equal(next.coverage.ministryRecords, 1); assert.equal(next.coverage.officialRecords, 2);
  assert.deepEqual(run(null, next).data.ministryBoards, next.ministryBoards, 'đợt rà sau không nhắc tới Ban của Bộ thì giữ nguyên');
  assert.equal(run([], next).data.ministryBoards, undefined, 'danh sách rỗng nghĩa là gỡ hết');
  // Mã đã đối chiếu theo Ban qua đợt rà sau khi tên không đổi; đổi tên thì mã không đi theo.
  const coded = structuredClone(next); Object.assign(coded.ministryBoards[0], { eGpCode: 'vn0000000007', egpCodeVerified: true, egpProof: { reference: 'IB1' } });
  assert.equal(run([item()], coded).data.ministryBoards[0].eGpCode, 'vn0000000007');
  assert.equal(run([item({ legalName: `${PREFIX}Thủy lợi 6` })], coded).data.ministryBoards[0].eGpCode, null);
  // Bản ghi của Bộ thiếu nguồn hợp lệ thì không lên danh sách gợi ý.
  assert.equal(officialDirectoryEntries({ ...next, ministryBoards: [{ ...next.ministryBoards[0], sources: [] }] }).length, 2);
});
