/* 4.25.3 và 4.25.4 — Rà lại danh mục Ban quản lý dự án của 34 tỉnh/thành (22/12/2026, hai đợt trong ngày).
 * Người dùng báo: chọn Đồng Nai chỉ ra MỘT Ban cũ, trong khi tỉnh đã tách thành Ban giao thông, Ban dân dụng, Ban nông nghiệp.
 *  - Dữ liệu phát hành phải đúng là kết quả của công cụ tools/danh-muc/cap-nhat-danh-muc.mjs áp tệp rà soát
 *    tools/danh-muc/ra-soat-2026-12.json (chạy lại không đổi gì), và giữ các bất biến: id không trùng, nguồn https có ngày,
 *    không ngày tương lai, mỗi tỉnh còn ít nhất một Ban, không mất mã e-GP đã đối chiếu.
 *  - Ban đã tổ chức lại KHÔNG bị xoá: hồ sơ đăng trước đó trên e-GP vẫn mang tên cũ, nên bản ghi được giữ, ghi rõ
 *    "Tên cũ" và xếp sau các Ban hiện hành (Báo Đấu thầu ngày 24/11/2026 còn gọi tên Ban cũ của Đồng Nai).
 *  - Ban chỉ có báo (Báo Đấu thầu hay báo khác) làm nguồn KHÔNG được ghi là "Nguồn chính thức".
 *  - Ban của cả tỉnh đứng trước, rồi Ban khu vực/trực thuộc, rồi Ban cấp xã/phường, cuối cùng là tên cũ.
 *    Từ 4.25.5 có thêm Ban của Bộ phụ trách nhiều tỉnh, đứng ngay sau Ban của cả tỉnh (bài riêng: ban-cua-bo-4255.test.mjs).
 *  - Tên gửi lên ô tìm của e-GP không mang chữ "tỉnh"/"thành phố" đứng trước tên tỉnh: Đồng Nai, Bắc Ninh, Quảng Ninh vừa đổi từ
 *    tỉnh sang thành phố, hồ sơ cũ và mới ghi khác nhau; e-GP lại đòi khớp MỌI chữ nên trước đây chọn đúng Ban vẫn sót hồ sơ. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORGANIZATION_DIRECTORY } from '../GiaoSuCuiBap/lib/organization-directory-data.js';
import { createOrganizationDirectory, officialDirectoryEntries, portalSearchName } from '../GiaoSuCuiBap/lib/organization-directory.js';
import { applyReview, readData, nameKey, fold } from '../tools/danh-muc/cap-nhat-danh-muc.mjs';
import { createWardPicker } from '../GiaoSuCuiBap/ward-picker.js';
import { matchesInvestorFilter } from '../GiaoSuCuiBap/lib/investor-filter.js';
import { buildKhlcntQueries } from '../GiaoSuCuiBap/lib/khlcnt.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const review = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/danh-muc/ra-soat-2026-12.json'), 'utf8'));
const data = ORGANIZATION_DIRECTORY;
const directory = createOrganizationDirectory(data);
const inProvince = (province) => directory.search({ province, limit: 500, officialOnly: true }).entries;
const communeLevel = (entry) => entry.organizationLevel === 'commune-board' || /(?:^|\s)(?:xã|phường|đặc khu)\s/iu.test(entry.name);
/** Thứ tự gợi ý: 0 Ban của cả tỉnh · 1 Ban của Bộ · 2 Ban khu vực, trực thuộc, chuyên một việc · 3 Ban xã/phường/đặc khu · 4 tên cũ.
 *  Ban của cả tỉnh: tên có tên tỉnh, có số thứ tự ("số 1") hoặc loại công trình; chỉ có địa danh ("Buôn Hồ") là Ban khu vực. */
const rankOf = (entry) => {
  if (entry.former) return 4;
  if (entry.authority) return 1;
  if (communeLevel(entry)) return 3;
  if (['subordinate-board', 'specialized-board'].includes(entry.organizationLevel) || /dự án(?: đầu tư xây dựng)?(?: và phát triển quỹ đất)? khu vực(?:\s|$)/iu.test(entry.name)) return 2;
  const province = entry.provinceName.replace(/^(?:Tỉnh|Thành phố) /, '');
  return entry.name.includes(province) || /công trình|\ssố \d/iu.test(entry.name) ? 0 : 2;
};

test('danh mục: tệp phát hành đúng là kết quả của công cụ, chạy lại tệp rà soát không đổi gì', () => {
  const stored = readData();
  assert.deepEqual(stored, JSON.parse(JSON.stringify(data)), 'tệp .js đọc bằng công cụ phải trùng với mô-đun phần mềm nạp');
  const { data: again, summary } = applyReview(stored, review);
  assert.deepEqual(again, stored);
  assert.equal(summary.retired.length, 0, 'bản ghi phải gỡ đã được gỡ');
  assert.equal(summary.alreadyRetired.length, review.retire.length);
  assert.equal(summary.superseded.length, review.supersede.length);
  assert.equal(review.supersede.length, 4);
  assert.equal(summary.added.length, 0, 'bản ghi phải thêm đã có đủ');
  assert.equal(summary.droppedCodes.length, 0);
});

test('danh mục: bất biến của dữ liệu phát hành', () => {
  assert.ok(data.checkedAt >= review.reviewedAt, `ngày rà ${data.checkedAt}`);
  assert.equal(data.provinces.length, 34);
  const provinces = new Set(data.provinces), ids = new Set(), names = new Set();
  for (const entry of data.entries) {
    assert.ok(!ids.has(entry.id), `trùng id ${entry.id}`); ids.add(entry.id);
    assert.ok(provinces.has(entry.provinceName), `${entry.id}: tỉnh lạ ${entry.provinceName}`);
    assert.ok(entry.name && entry.name === entry.name.trim() && !/\s{2,}/.test(entry.name), `${entry.id}: tên thừa khoảng trắng`);
    const key = entry.provinceName + '|' + nameKey(entry.name, entry.provinceName);
    assert.ok(!names.has(key), `${entry.id}: trùng tên trong cùng tỉnh`); names.add(key);
    assert.equal(entry.taxCode, null, `${entry.id}: không ghi mã số thuế`);
    const sources = entry.sources || [];
    for (const source of sources) {
      assert.match(String(source.url), /^https:\/\//, `${entry.id}: nguồn phải là https`);
      if (source.date) assert.ok(String(source.date).slice(0, 10) <= data.checkedAt, `${entry.id}: ngày nguồn ${source.date} ở sau ngày rà`);
    }
    if (entry.reviewedAt) assert.ok(entry.reviewedAt <= data.checkedAt);
  }
  for (const province of data.provinces) assert.ok(data.entries.some((entry) => entry.provinceName === province && !entry.supersededFrom), `${province} không còn Ban hiện hành nào`);
  for (const entry of data.entries.filter((candidate) => candidate.supersededFrom)) {
    assert.match(entry.supersededFrom, /^\d{4}-(?:0[1-9]|1[0-2])(?:-\d{2})?$/, entry.id);
    assert.ok(entry.supersededFrom <= data.checkedAt && entry.supersededNote.length > 40, entry.id);
  }
  assert.equal(data.coverage.officialRecords, data.entries.length);
  assert.equal(data.coverage.portalIdentities, data.entries.filter((entry) => entry.eGpCode).length);
  assert.equal(data.coverage.exhaustive, false, 'không được nhận là đã liệt kê đủ mọi Ban');
  // Mọi bản ghi phát hành đều lên được danh sách gợi ý (có nguồn hợp lệ, không ở trạng thái đã thôi).
  assert.equal(officialDirectoryEntries(data).length, data.entries.length + data.ministryBoards.length);
});

test('danh mục: không mất mã e-GP đã đối chiếu của các Ban cũ', () => {
  const bound = officialDirectoryEntries(data).filter((entry) => entry.eGpCode);
  assert.ok(bound.length >= 57, `còn ${bound.length} mã`);
  const code = (id) => bound.find((entry) => entry.id === id)?.eGpCode;
  assert.equal(code('tinh-hung-yen-ban-quan-ly-du-an-dau-tu-xay-dung-xa-lac-dao'), 'vn0901204337');
  assert.ok(bound.some((entry) => entry.eGpCode === 'vn5800939408'), 'Ban số 1 Lâm Đồng');
  // Bản ghi thêm trong đợt này chưa đối chiếu trên e-GP nên không được mang mã.
  for (const item of review.upsert) {
    const entry = data.entries.find((candidate) => candidate.id === item.id);
    assert.ok(entry, `thiếu ${item.id}`);
    assert.equal(entry.eGpCode, null, `${item.id}: mã e-GP chỉ đến từ hồ sơ e-GP có đối chiếu`);
    assert.equal(entry.egpCodeVerified, false);
  }
});

test('Đồng Nai: ba Ban chuyên ngành đứng trước; Ban cũ còn đó nhưng ghi rõ là tên cũ', () => {
  for (const province of ['Đồng Nai', 'Thành phố Đồng Nai', 'Tỉnh Đồng Nai']) {
    const names = inProvince(province).map((entry) => entry.name);
    assert.deepEqual(names, [
      'Ban Quản lý dự án Đầu tư xây dựng Công trình dân dụng thành phố Đồng Nai',
      'Ban Quản lý dự án Đầu tư xây dựng Công trình giao thông thành phố Đồng Nai',
      'Ban Quản lý dự án Đầu tư xây dựng Công trình nông nghiệp thành phố Đồng Nai',
      'Ban Quản lý Đầu tư và Xây dựng Thủy lợi 10',
      'Ban Quản lý dự án đầu tư xây dựng thành phố Đồng Nai',
      'Ban Quản lý dự án khu vực',
      'Ban Quản lý Đầu tư và Xây dựng Thủy lợi 9'], province);
  }
  const all = inProvince('Đồng Nai').filter((entry) => !entry.authority);
  const road = all.find((entry) => entry.name.includes('giao thông'));
  assert.match(road.evidenceLabel, /^Nguồn chính thức · 2026-11-17 · tìm theo tên/);
  assert.equal(road.eGpCode, '');
  assert.equal(road.queryValue, 'Ban Quản lý dự án Đầu tư xây dựng Công trình giao thông Đồng Nai', 'chưa có mã e-GP thì tìm theo tên, bỏ chữ "thành phố"');
  assert.ok(!road.former);
  const old = all.at(-2);
  assert.equal(old.id, 'tinh-dong-nai-ban-quan-ly-du-an-dau-tu-xay-dung-tinh-dong-nai');
  assert.equal(old.former, true);
  assert.equal(old.evidenceLabel, 'Tên cũ · đã tổ chức lại từ 25/07/2026 · chỉ để tìm hồ sơ đăng dưới tên này', 'mốc là ngày quyết định thành lập ba Ban mới, không phải ngày ban hành quy định chức năng (17/11/2026)');
  assert.ok(old.sources.some((source) => /quyet-dinh-120-2026-qd-ubnd-dong-nai/.test(source.url)), 'kèm quyết định bãi bỏ');
  // 22 Ban khu vực cũ ("khu vực 07", "khu vực Lộc Ninh"…): một dòng tên chung, tìm ra hồ sơ của mọi Ban có đủ các chữ đó.
  const regional = all.at(-1);
  assert.equal(regional.former, true);
  for (const name of ['Ban Quản lý dự án khu vực 07', 'Ban Quản lý dự án khu vực Lộc Ninh']) assert.equal(matchesInvestorFilter({ investorName: name }, regional.queryValue).ok, true, name);
  for (const name of [road.name, old.name]) assert.equal(matchesInvestorFilter({ investorName: name }, regional.queryValue).ok, false, name);
  // Gõ tên gọi tắt vẫn ra đúng Ban mới; gõ tên cũ thì ra đúng bản ghi tên cũ, không tự đổi sang Ban mới.
  const resolved = directory.resolve('Ban giao thông Đồng Nai', 'Đồng Nai');
  assert.equal(resolved.ok, true);
  assert.equal(resolved.value, road.queryValue);
  assert.equal(directory.resolve('Ban Quản lý dự án đầu tư xây dựng tỉnh Đồng Nai', 'Đồng Nai').value, 'Ban Quản lý dự án đầu tư xây dựng Đồng Nai');
});

test('Hưng Yên: Ban số 1 và số 02 thành tên cũ, ba Ban mới đứng trước; Ban xã Lạc Đạo giữ nguyên', () => {
  const all = inProvince('Hưng Yên'), names = all.map((entry) => entry.name);
  for (const word of ['giao thông', 'dân dụng', 'nông nghiệp']) assert.ok(names.indexOf(`Ban Quản lý dự án đầu tư xây dựng công trình ${word}`) >= 0 && names.indexOf(`Ban Quản lý dự án đầu tư xây dựng công trình ${word}`) < 3, word);
  const former = all.filter((entry) => entry.former).map((entry) => entry.name);
  assert.deepEqual(former, ['Ban Quản lý dự án đầu tư xây dựng số 02', 'Ban Quản lý dự án đầu tư xây dựng số 1 tỉnh Hưng Yên']);
  assert.deepEqual(names.slice(-2), former, 'tên cũ nằm cuối danh sách');
  for (const entry of all.filter((candidate) => candidate.former)) assert.match(entry.evidenceLabel, /^Tên cũ · đã tổ chức lại từ 29\/09\/2026/);
  assert.ok(names.includes('Ban Quản lý dự án đầu tư xây dựng xã Lạc Đạo'));
});

test('các tỉnh có Ban cấp tỉnh mới: tên đúng như nguồn đã đọc', () => {
  const expected = {
    'Nghệ An': ['Ban Quản lý dự án công trình giao thông Nghệ An', 'Ban Quản lý dự án Nông nghiệp và Môi trường Nghệ An'],
    'Cà Mau': ['Ban Quản lý dự án xây dựng công trình giao thông Cà Mau', 'Ban Quản lý dự án công trình Nông nghiệp tỉnh Cà Mau', 'Ban Quản lý dự án Xây dựng tỉnh Cà Mau'],
    'An Giang': ['Ban Quản lý dự án Đầu tư Xây dựng - Giao thông tỉnh An Giang'],
    'Lào Cai': ['Ban Quản lý dự án đầu tư xây dựng tỉnh Lào Cai', 'Ban Quản lý dự án đầu tư xây dựng công trình giao thông tỉnh Lào Cai', 'Ban Quản lý dự án đầu tư xây dựng số 1 tỉnh Lào Cai'],
    'Phú Thọ': ['Ban Quản lý dự án Khu vực Vĩnh Phúc'],
    'Gia Lai': ['Ban Quản lý các dự án đầu tư xây dựng tỉnh Gia Lai'],
    'Quảng Ngãi': ['Ban Quản lý dự án đầu tư xây dựng các công trình dân dụng và công nghiệp tỉnh Quảng Ngãi'],
    'Thái Nguyên': ['Ban Quản lý dự án đầu tư xây dựng các công trình dân dụng và công nghiệp tỉnh Thái Nguyên'],
    'Thanh Hóa': ['Ban Quản lý dự án đầu tư xây dựng các công trình dân dụng và công nghiệp Thanh Hóa'],
    'Hồ Chí Minh': ['Ban Quản lý dự án đầu tư xây dựng hạ tầng đô thị Thành phố Hồ Chí Minh'],
    'Hà Nội': ['Ban Quản lý dự án đầu tư xây dựng công trình giao thông thành phố Hà Nội', 'Ban Quản lý dự án đầu tư xây dựng công trình hạ tầng kỹ thuật và nông nghiệp thành phố Hà Nội', 'Ban Quản lý dự án đầu tư xây dựng công trình dân dụng thành phố Hà Nội'],
    'Hà Tĩnh': ['Ban Quản lý dự án đầu tư xây dựng công trình giao thông và phát triển đô thị tỉnh Hà Tĩnh', 'Ban Quản lý dự án đầu tư xây dựng công trình nông nghiệp và phát triển nông thôn tỉnh Hà Tĩnh'],
    'Quảng Ninh': ['Ban Quản lý dự án đầu tư xây dựng khu vực I thành phố Quảng Ninh', 'Ban Quản lý dự án đầu tư xây dựng khu vực II thành phố Quảng Ninh']
  };
  for (const [province, wanted] of Object.entries(expected)) {
    const names = inProvince(province).map((entry) => entry.name);
    for (const name of wanted) assert.ok(names.includes(name), `${province}: thiếu "${name}"`);
  }
});

test('đợt hai: Vĩnh Long đủ Ban khu vực, Cần Thơ và Huế có tên cũ, Hà Nội đủ 126 Ban cấp xã', () => {
  const vinhLong = inProvince('Vĩnh Long');
  assert.equal(vinhLong.filter((entry) => /^Ban Quản lý dự án khu vực /.test(entry.name) && !entry.former).length, 26);
  assert.ok(vinhLong.filter((entry) => /khu vực/.test(entry.name)).every((entry) => entry.parentOrganizationName === 'Ban Quản lý dự án dân dụng và công nghiệp tỉnh Vĩnh Long'));
  const canTho = inProvince('Cần Thơ').filter((entry) => entry.former);
  assert.equal(canTho.length, 28, '28 Ban khu vực đã giải thể');
  assert.ok(canTho.every((entry) => entry.evidenceLabel.startsWith('Tên cũ · đã tổ chức lại từ tháng 05/2026 · ')), 'nguồn chỉ nêu "vừa có quyết định" nên ghi theo tháng, không bịa ngày');
  const hue = inProvince('Huế');
  assert.deepEqual(hue.filter((entry) => !entry.former).map((entry) => entry.name), ['Ban Quản lý dự án giao thông và nông nghiệp thành phố Huế', 'Ban Quản lý Đầu tư và Xây dựng Thủy lợi 1', 'Ban Quản lý dự án di tích Cố đô Huế', 'Ban quản lý dự án Đầu tư xây dựng Bắc Sông Hương',
    'Ban Quản lý dự án đầu tư xây dựng khu vực khu kinh tế, công nghiệp', 'Ban quản lý dự án Đầu tư xây dựng Nam Sông Hương'], 'Ban của cả thành phố trước, Ban của Bộ, rồi các Ban khu vực và trực thuộc');
  assert.equal(hue.filter((entry) => entry.former).length, 6);
  assert.equal(hue.find((entry) => entry.name === 'Ban Quản lý dự án Đầu tư xây dựng khu vực 2').evidenceLabel, 'Tên cũ · từ 01/10/2026 thay bằng Ban QLDA ĐTXD Bắc Sông Hương · chỉ để tìm hồ sơ đăng dưới tên này');
  const hanoi = inProvince('Hà Nội').filter((entry) => / - hạ tầng (?:xã|phường) /.test(entry.name));
  assert.equal(hanoi.length, 126);
  // Ban nào của Hà Nội ghép tên theo mẫu chung thì ghi chú phải nói rõ là chưa thấy nêu đích danh.
  const derived = data.entries.filter((entry) => /GHÉP theo mẫu chung/.test(entry.notes || ''));
  assert.ok(derived.length > 0 && derived.length <= 25, `${derived.length}`);
  for (const entry of derived) { assert.equal(entry.provinceName, 'Thành phố Hà Nội'); assert.match(entry.notes, /chưa thấy nêu đích danh/); }
  // Tên trên e-GP thường viết tắt: gõ "Ban QLDA ĐTXD …" vẫn ra đúng Ban dù danh mục chỉ lưu tên đủ.
  const typed = directory.resolve('Ban QLDA ĐTXD phường Yên Bái', 'Lào Cai');
  assert.equal(typed.value, 'Ban Quản lý dự án đầu tư xây dựng phường Yên Bái');
});

test('nhãn nguồn: Ban chỉ có báo chí làm nguồn không được ghi là "Nguồn chính thức"', () => {
  let pressOnly = 0;
  for (const entry of officialDirectoryEntries(data)) {
    const kinds = entry.sources.map((source) => source.kind);
    for (const source of entry.sources) {
      const host = new URL(source.url).host;
      if (source.kind === 'bidding-newspaper') assert.equal(host, 'baodauthau.vn', entry.id);
      if (source.kind === 'newspaper') assert.ok(['tuoitre.vn', 'tienphong.vn', 'nhandan.vn', 'baolaocai.vn'].includes(host), `${entry.id}: ${host}`);
      if (/^official|^legal/.test(source.kind || '')) assert.ok(!['baodauthau.vn', 'tuoitre.vn', 'tienphong.vn', 'nhandan.vn', 'baolaocai.vn'].includes(host), `${entry.id}: báo chí bị ghi là nguồn chính thức`);
    }
    const primary = entry.sources.find((source) => source.date === entry.evidenceDate) || entry.sources[0];
    if (entry.former) { assert.match(entry.evidenceLabel, /^Tên cũ · (?:đã tổ chức lại từ (?:\d{2}\/\d{2}|tháng \d{2})\/\d{4}|từ (?:\d{2}\/\d{2}|tháng \d{2})\/\d{4} thay bằng Ban [^·]+) · chỉ để tìm hồ sơ đăng dưới tên này/, entry.id); continue; }
    if (primary.kind === 'bidding-newspaper') assert.match(entry.evidenceLabel, /^Theo Báo Đấu thầu · \d{4}-\d{2}-\d{2}/, entry.id);
    else if (primary.kind === 'newspaper') assert.match(entry.evidenceLabel, /^Theo báo chí · \d{4}-\d{2}-\d{2}/, entry.id);
    else assert.match(entry.evidenceLabel, /^Nguồn chính thức/, entry.id);
    if (kinds.every((kind) => kind === 'bidding-newspaper' || kind === 'newspaper')) {
      pressOnly += 1;
      assert.equal(entry.status, 'official', 'vẫn là bản ghi của danh mục');
      const raw = data.entries.find((candidate) => candidate.id === entry.id);
      assert.equal(raw.status, 'observed-operating', `${entry.id}: chỉ thấy hoạt động, chưa có văn bản thành lập`);
      assert.match(raw.notes, /Báo Đấu thầu|bài báo/, `${entry.id}: ghi chú phải nói rõ nguồn`);
      assert.match(entry.evidenceLabel, /^Theo (?:Báo Đấu thầu|báo chí)/);
    }
  }
  assert.ok(pressOnly >= 400, `có ${pressOnly} Ban chỉ theo báo chí`);
  const fake = { checkedAt: '2026-12-22', entries: [
    { id: 'a', name: 'Ban Quản lý dự án xã An Bình', provinceName: 'Tỉnh Lâm Đồng', evidenceDate: '2026-12-01', sources: [{ url: 'https://baodauthau.vn/x-post1.html', title: 't', date: '2026-12-01', kind: 'bidding-newspaper' }] },
    { id: 'b', name: 'Ban Quản lý dự án An Bình', provinceName: 'Tỉnh Lâm Đồng', evidenceDate: '2026-11-01', sources: [{ url: 'https://example.gov.vn/qd.pdf', title: 'QĐ', date: '2026-11-01', kind: 'legal-decision' }, { url: 'https://baodauthau.vn/x-post2.html', title: 't', date: '2026-12-02', kind: 'bidding-newspaper' }] }] };
  const [a, b] = officialDirectoryEntries(fake);
  assert.equal(a.evidenceLabel, 'Theo Báo Đấu thầu · 2026-12-01 · tìm theo tên; chưa xác nhận mã e-GP');
  assert.equal(b.evidenceLabel, 'Nguồn chính thức · 2026-11-01 · tìm theo tên; chưa xác nhận mã e-GP');
  assert.match(createOrganizationDirectory(fake).search({ province: 'Lâm Đồng' }).coverage.text, /văn bản chính thức hoặc tin báo chí/);
});

test('thứ tự gợi ý: Ban của cả tỉnh, Ban của Bộ, Ban khu vực, Ban xã/phường, cuối cùng là tên cũ — ở mọi tỉnh', () => {
  for (const province of data.provinces) {
    const entries = inProvince(province);
    assert.equal(entries.length, data.entries.filter((entry) => entry.provinceName === province).length + data.ministryBoards.filter((board) => board.servesProvinces.includes(province)).length, province);
    // Tỉnh chỉ có Ban khu vực (Quảng Ninh, Phú Thọ): Ban của Bộ xếp sau các Ban khu vực đó.
    const wide = entries.some((entry) => rankOf(entry) === 0), ranks = entries.map(rankOf).map((rank) => rank === 1 && !wide ? 2.5 : rank);
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), `${province}: sai thứ tự ${ranks.join('')}`);
  }
  assert.deepEqual(inProvince('Lâm Đồng').slice(0, 5).map((entry) => entry.name.replace('Ban Quản lý dự án đầu tư xây dựng ', '')), ['số 1', 'số 2', 'số 3', 'Ban Quản lý Đầu tư và Xây dựng Thủy lợi 7', 'khu vực Bảo Lâm']);
  assert.deepEqual(inProvince('Vĩnh Long').slice(0, 3).map((entry) => entry.name), ['Ban Quản lý dự án dân dụng và công nghiệp tỉnh Vĩnh Long', 'Ban Quản lý dự án giao thông tỉnh Vĩnh Long', 'Ban Quản lý dự án nông nghiệp tỉnh Vĩnh Long'], 'ba Ban của tỉnh không bị 26 Ban khu vực chen giữa');
  const hanoi = inProvince('Hà Nội').map((entry) => entry.name);
  assert.ok(hanoi.length >= 25);
  assert.ok(hanoi.slice(0, 3).every((name) => /thành phố Hà Nội$/.test(name)), hanoi.slice(0, 3).join(' | '));
  // Tên không nói rõ cấp nào: Ban của phường Tô Châu, của các xã ở Bắc Ninh, Ban khu vực gọi theo địa danh (Buôn Hồ, Bắc Sông Hương).
  const last = (province, count, prefix) => inProvince(province).slice(0, count).map((entry) => entry.name.slice(-prefix.length)).every((tail) => tail === prefix);
  const angiang = inProvince('An Giang').map((entry) => entry.name);
  assert.ok(last('An Giang', 3, 'tỉnh An Giang'), 'ba Ban của tỉnh An Giang đứng đầu');
  assert.ok(angiang.indexOf('Ban Quản lý dự án đầu tư xây dựng Tô Châu') > angiang.indexOf('Ban Quản lý dự án đầu tư xây dựng khu vực Phú Quốc'), 'Ban của phường Tô Châu nằm sau Ban khu vực');
  assert.ok(last('Đắk Lắk', 2, 'tỉnh Đắk Lắk'), 'hai Ban của tỉnh Đắk Lắk đứng trước Buôn Hồ, Buôn Ma Thuột');
  assert.equal(inProvince('Huế')[0].name, 'Ban Quản lý dự án giao thông và nông nghiệp thành phố Huế');
  assert.ok(inProvince('Bắc Ninh').slice(0, 4).every((entry) => /thành phố Bắc Ninh số [12]$/.test(entry.name)));
  assert.equal(data.entries.filter((entry) => !entry.supersededFrom && communeLevel(entry)).length, 491, 'số Ban cấp xã ghi trong CHANGELOG');
  // Gõ chữ thì vẫn xếp theo độ khớp trước.
  const typed = directory.search({ province: 'Hà Nội', query: 'giao thông' }).entries;
  assert.equal(typed[0].name, 'Ban Quản lý dự án đầu tư xây dựng công trình giao thông thành phố Hà Nội');
});

test('mọi tên và tên gọi tắt dẫn về đúng một Ban — không phát sinh tên trùng gây nhầm', () => {
  // Đã có từ trước 4.25.3 và cố ý: bốn Ban "số 1/số 2" của Bắc Ninh dùng chung tên gọi tắt "ban 1", "ban 2" (phần mềm
  // yêu cầu chọn rõ), và một Ban của Đà Nẵng đang được đánh dấu có nhiều mã e-GP cần đối chiếu.
  const known = /^(?:tinh-bac-ninh-ban-quan-ly-du-an-(?:dan-dung-va-phat-trien-do-thi|giao-thong-va-nong-nghiep)-tinh-bac-ninh-so-[12]|thanh-pho-da-nang-ban-quan-ly-du-an-dau-tu-xay-dung-cac-cong-trinh-giao-thong-va-nong-nghiep)$/;
  let labels = 0;
  for (const entry of officialDirectoryEntries(data)) {
    for (const label of [entry.name, ...(entry.aliases || [])]) {
      labels += 1;
      assert.ok(!/[;\r\n]/.test(label), `${entry.id}: tên có dấu ngăn cách "${label}"`);
      const resolved = directory.resolve(label, entry.servesProvinces?.[0] || entry.provinceName);
      if (known.test(entry.id) && !resolved.ok) continue;
      assert.equal(resolved.ok, true, `${entry.id}: "${label}" → ${resolved.error}`);
      assert.equal(resolved.value, entry.eGpCode || entry.searchName || entry.queryValue, `${entry.id}: "${label}" dẫn sang đơn vị khác`);
    }
  }
  assert.ok(labels > 700);
});

test('tên gửi lên e-GP: hồ sơ ghi "tỉnh", "thành phố" hay "TP." đều khớp, không Ban nào bị loại oan', () => {
  const nameOf = (province) => province.replace(/^(?:Tỉnh|Thành phố) /, '');
  let checked = 0;
  for (const entry of officialDirectoryEntries(data)) {
    if (entry.eGpCode) continue;
    const written = new RegExp(`(?:tỉnh|thành phố) ${nameOf(entry.provinceName)}`, 'iu');
    if (!written.test(entry.name)) continue;
    checked += 1;
    for (const level of ['tỉnh', 'thành phố', 'TP.', 'TP']) {
      const onPortal = entry.name.replace(written, `${level} ${nameOf(entry.provinceName)}`);
      for (const query of [entry.queryValue, directory.resolve(entry.queryValue, entry.provinceName).value]) assert.equal(matchesInvestorFilter({ investorName: onPortal }, query).ok, true, `${onPortal} ⟵ ${query}`);
    }
  }
  assert.ok(checked >= 60, `${checked}`);
  // Đúng tên ghi trên e-GP khi còn là tỉnh (đối chiếu ngày 18/8 và 17/9/2026: "…khu vực I tỉnh Quảng Ninh", "…tỉnh Bắc Ninh số 2").
  const quangNinh2 = inProvince('Quảng Ninh').find((entry) => / khu vực II /.test(entry.name));
  assert.equal(quangNinh2.queryValue, 'Ban Quản lý dự án đầu tư xây dựng khu vực II Quảng Ninh');
  assert.equal(matchesInvestorFilter({ investorName: 'Ban Quản lý dự án đầu tư xây dựng khu vực II tỉnh Quảng Ninh' }, quangNinh2.queryValue).ok, true);
  assert.equal(matchesInvestorFilter({ investorName: 'Ban Quản lý dự án đầu tư xây dựng khu vực I tỉnh Quảng Ninh' }, quangNinh2.queryValue).ok, false, 'khu vực I và II không lẫn nhau');
  const bacNinh1 = inProvince('Bắc Ninh').find((entry) => /Giao thông.*số 1$/.test(entry.name));
  assert.equal(matchesInvestorFilter({ investorName: 'Ban Quản lý dự án Giao thông và Nông nghiệp tỉnh Bắc Ninh số 1' }, bacNinh1.queryValue).ok, true);
  // Chỉ bỏ chữ chỉ cấp đứng ngay trước tên của CHÍNH tỉnh đó; tên khác giữ nguyên.
  assert.equal(portalSearchName('Ban Quản lý dự án đầu tư xây dựng khu vực thành phố Thủ Đức', 'Thành phố Hồ Chí Minh'), 'Ban Quản lý dự án đầu tư xây dựng khu vực thành phố Thủ Đức');
  assert.equal(portalSearchName('Ban Quản lý dự án đầu tư xây dựng tỉnh Bình Dương', 'Thành phố Hồ Chí Minh'), 'Ban Quản lý dự án đầu tư xây dựng tỉnh Bình Dương');
  assert.equal(portalSearchName('BAN QUẢN LÝ DỰ ÁN KHU VỰC TÁNH LINH, TỈNH LÂM ĐỒNG', 'Tỉnh Lâm Đồng'), 'BAN QUẢN LÝ DỰ ÁN KHU VỰC TÁNH LINH, LÂM ĐỒNG');
  // Truy vấn thật sự gửi đi mang đúng tên đã bỏ chữ, vẫn kẹp mã tỉnh.
  const [query] = buildKhlcntQueries({ investor: directory.resolve('Ban giao thông Đồng Nai', 'Đồng Nai').value, provinces: ['75'] });
  assert.equal(query.keyWord, 'Ban Quản lý dự án Đầu tư xây dựng Công trình giao thông Đồng Nai');
  assert.equal(query.matchType, 'all-0');
  assert.ok(query.filters.some((filter) => filter.fieldName === 'locations.provCode' && filter.fieldValues.includes('75')));
});

test('TP.HCM: 37 Ban khu vực cũ nối đúng 37 Ban phường, xã theo Quyết định 699/QĐ-UBND', () => {
  const all = inProvince('Hồ Chí Minh'), old = all.filter((entry) => / xây dựng khu vực /.test(entry.name));
  assert.equal(old.length, 37);
  assert.ok(old.every((entry) => entry.former && entry.supersededFrom === '2026-02-01' && entry.sources.some((source) => /quyet-dinh-699-qd-ubnd/.test(source.url))));
  const heirs = old.map((entry) => entry.evidenceLabel.match(/từ 01\/02\/2026 thay bằng Ban QLDA ĐTXD ((?:phường|xã) [^·]+) · /)?.[1]);
  assert.equal(new Set(heirs).size, 37, 'mỗi Ban cũ có đúng một Ban thay, không trùng');
  const pairs = { 'Quận 1': 'phường Bến Thành', 'Quận 12': 'phường Thới An', 'huyện Bình Chánh': 'xã Tân Nhựt', 'huyện Củ Chi': 'xã Tân An Hội', 'Thuận An': 'phường Lái Thiêu', 'Vũng Tàu': 'phường Tam Thắng', 'Long Đất': 'xã Đất Đỏ', 'thành phố Thủ Đức': 'phường Cát Lái' };
  for (const [before, after] of Object.entries(pairs)) {
    assert.match(old.find((entry) => entry.name.endsWith('khu vực ' + before)).evidenceLabel, new RegExp(`thay bằng Ban QLDA ĐTXD ${after} · `), before);
    const now = all.find((entry) => entry.name === 'Ban Quản lý dự án đầu tư xây dựng ' + after);
    assert.match(now.evidenceLabel, new RegExp(`^Nguồn chính thức · 2026-01-30 · thay cho Ban QLDA ĐTXD khu vực ${before} · `));
    // Gõ tên quận/huyện cũ: Ban đang hoạt động hiện trước, tên cũ hiện ngay sau.
    const typed = directory.search({ province: 'Hồ Chí Minh', query: before }).entries.map((entry) => entry.name);
    assert.ok(typed.indexOf(now.name) >= 0 && typed.indexOf(now.name) < typed.indexOf('Ban Quản lý dự án đầu tư xây dựng khu vực ' + before), `${before}: ${typed.join(' | ')}`);
  }
  // Gõ trọn tên cũ vẫn ra đúng bản ghi tên cũ, không tự đổi sang Ban mới.
  assert.equal(directory.resolve('Ban Quản lý dự án đầu tư xây dựng khu vực Quận 12', 'Hồ Chí Minh').value, 'Ban Quản lý dự án đầu tư xây dựng khu vực Quận 12');
  // e-GP ghi "… các công trình giao thông" không kèm tên thành phố: đã chọn tỉnh thì tìm bằng tên ngắn, chưa chọn tỉnh thì giữ tên thành phố.
  const road = all.find((entry) => /các công trình giao thông Thành phố Hồ Chí Minh$/.test(entry.name));
  assert.equal(road.queryValue, 'Ban Quản lý dự án đầu tư xây dựng các công trình giao thông Hồ Chí Minh');
  assert.equal(directory.resolve(road.queryValue, 'Hồ Chí Minh').value, 'Ban Quản lý dự án đầu tư xây dựng các công trình giao thông');
  assert.equal(directory.resolve(road.queryValue).value, road.queryValue);
  assert.equal(directory.resolve('Ban Quản lý dự án đầu tư xây dựng các công trình giao thông').value, 'Ban Quản lý dự án đầu tư xây dựng các công trình giao thông', 'gõ tay không kèm tỉnh thì để nguyên, không đoán là của tỉnh nào');
  for (const entry of data.entries.filter((candidate) => candidate.searchName)) {
    const legal = new Set(fold(entry.name).split(' '));
    assert.ok(fold(entry.searchName).split(' ').every((word) => legal.has(word)) && entry.searchName.length < entry.name.length, entry.id);
  }
});

test('ô chọn xã/phường: Ban tên cũ mang chữ "(tên cũ)" ngay trong dòng gợi ý và vẫn chọn được', async () => {
  const organizationOptions = inProvince('Đồng Nai');
  const list = { innerHTML: '' }, hint = { textContent: '' };
  const ward = { value: '', setCustomValidity() {}, dispatchEvent() {} };
  const investor = { value: '', selectionStart: 0, dispatchEvent() {} };
  const picker = createWardPicker({ province: { value: 'Thành phố Đồng Nai' }, ward, investor, list, hint,
    send: async () => ({ ok: true, wardIdentities: [], organizationOptions, organizationCoverage: directory.search({ province: 'Đồng Nai' }).coverage }) });
  await picker.load();
  const labels = [...list.innerHTML.matchAll(/value="([^"]*)"/g)].map((match) => match[1]);
  assert.equal(labels.length, 7);
  assert.ok(labels.slice(0, 3).every((label) => /Công trình (?:dân dụng|giao thông|nông nghiệp) thành phố Đồng Nai · Thành phố Đồng Nai · tìm theo tên$/.test(label)), labels.join('\n'));
  assert.equal(labels[3], 'Ban QLDA · Ban Quản lý Đầu tư và Xây dựng Thủy lợi 10 · Bộ Nông nghiệp và Môi trường · tìm theo tên');
  assert.equal(labels[4], 'Ban QLDA · Ban Quản lý dự án đầu tư xây dựng thành phố Đồng Nai (tên cũ) · Thành phố Đồng Nai · tìm theo tên');
  // 4.25.6: trên màn hình một câu ngắn có ngày rà soát; phần giải thích nguồn nằm ở chú thích và mục "Cách tra cứu".
  assert.equal(hint.textContent, '0 xã/phường, 7 Ban QLDA');
  assert.match(hint.title, /^Chọn Ban thì tên Ban vào ô Chủ đầu tư \(danh mục Ban rà soát 22\/12\/2026\)\./, 'phần giải thích nằm ở lời nhắc, không chiếm ba dòng dưới ô nhập');
  assert.match(hint.title, /rà soát 2026-12-22/);
  ward.value = labels[4];
  picker.read();
  assert.equal(investor.value, 'Ban Quản lý dự án đầu tư xây dựng Đồng Nai', 'chọn tên cũ thì tìm đúng theo tên cũ, khớp cả hồ sơ ghi "tỉnh" lẫn "thành phố"');
  ward.value = labels[1];
  picker.read();
  assert.equal(investor.value, 'Ban Quản lý dự án đầu tư xây dựng Đồng Nai; Ban Quản lý dự án Đầu tư xây dựng Công trình giao thông Đồng Nai');
});

/** Ô "Xã / Phường / Ban QLDA" với phần trả lời cho sẵn; trả về các dòng gợi ý theo đúng thứ tự. */
async function openWardPicker(province, answer) {
  const list = { innerHTML: '' }, hint = { textContent: '' };
  const ward = { value: '', setCustomValidity() {}, dispatchEvent() {} }, investor = { value: '', selectionStart: 0, dispatchEvent() {} };
  const picker = createWardPicker({ province: { value: province }, ward, investor, list, hint, send: async () => answer });
  await picker.load();
  return { picker, ward, investor, hint, labels: [...list.innerHTML.matchAll(/value="([^"]*)"/g)].map((match) => match[1]) };
}

test('ô chọn xã/phường: Ban của tỉnh trước, rồi xã/phường, rồi Ban cấp xã và tên cũ — 126 Ban cấp xã của Hà Nội không đẩy xã/phường đi', async () => {
  const ward = (name, i) => ({ name, code: `0${i}`, parentCode: '01', current: true });
  const hanoi = await openWardPicker('Thành phố Hà Nội', { ok: true, wardIdentities: [ward('Phường Ba Đình', 1), ward('Xã Sóc Sơn', 2)], organizationOptions: inProvince('Hà Nội') });
  assert.equal(hanoi.labels.length, 133);
  assert.equal(hanoi.labels[3], 'Ban QLDA · Ban Quản lý Đầu tư và Xây dựng Thủy lợi 1 · Bộ Nông nghiệp và Môi trường · tìm theo tên');
  const ofCity = hanoi.labels.slice(0, 5).filter((label) => !/ Thủy lợi 1 /.test(label));
  assert.ok(ofCity.length === 4 && ofCity.every((label) => /^Ban QLDA · .+ Hà Nội · Thành phố Hà Nội · /.test(label) && !/ (?:xã|phường) /.test(label)), hanoi.labels.slice(0, 5).join('\n'));
  assert.deepEqual(hanoi.labels.slice(5, 7), ['Phường Ba Đình · mã 01 · tỉnh 01 · hiện hành', 'Xã Sóc Sơn · mã 02 · tỉnh 01 · hiện hành']);
  assert.ok(hanoi.labels.slice(7).every((label) => / - hạ tầng (?:xã|phường) /.test(label)));
  const dongnai = await openWardPicker('Thành phố Đồng Nai', { ok: true, wardIdentities: [ward('Phường Trấn Biên', 1)], organizationOptions: inProvince('Đồng Nai') });
  assert.deepEqual(dongnai.labels.map((label) => /tên cũ/.test(label) ? 'cũ' : /^Ban QLDA/.test(label) ? 'Ban' : 'xã'), ['Ban', 'Ban', 'Ban', 'Ban', 'xã', 'cũ', 'cũ', 'cũ']);
});

test('ô chọn xã/phường: e-GP chưa trả danh mục thì vẫn nói rõ lỗi và vẫn chọn được Ban QLDA có sẵn', async () => {
  const down = await openWardPicker('Thành phố Đồng Nai', { ok: false, message: 'Chưa lấy đủ danh mục xã/phường của tỉnh đã chọn: HTTP 503', organizationOptions: inProvince('Đồng Nai') });
  assert.match(down.hint.textContent, /^e-GP chưa trả được danh mục xã\/phường \(HTTP 503\)\..* Vẫn chọn được 7 Ban QLDA trong ô này\.$/);
  assert.equal(down.labels.length, 7);
  down.ward.value = down.labels[1];
  assert.deepEqual(down.picker.read(), { ward: '' });
  assert.equal(down.investor.value, 'Ban Quản lý dự án Đầu tư xây dựng Công trình giao thông Đồng Nai');
  const nothing = await openWardPicker('Tỉnh Không Có', { ok: false, message: 'HTTP 503', organizationOptions: [] });
  assert.equal(nothing.labels.length, 0);
  assert.doesNotMatch(nothing.hint.textContent, /Vẫn chọn được/);
});

test('công cụ cập nhật: từ chối đợt rà sai, không ghi nửa chừng', () => {
  const base = { provinces: ['Tỉnh A', 'Tỉnh B'], coverage: {}, entries: [
    { id: 'a-ban-quan-ly-mot', provinceName: 'Tỉnh A', name: 'Ban Quản lý dự án Một', legalName: 'Ban Quản lý dự án Một', status: 'established', taxCode: null, eGpCode: 'vn0123456789', egpCodeVerified: true, egpProof: { reference: 'IB1' }, sources: [{ url: 'https://a.gov.vn/1', title: 't', date: '2026-01-01', kind: 'legal-decision' }] },
    { id: 'b-ban-quan-ly-hai', provinceName: 'Tỉnh B', name: 'Ban Quản lý dự án Hai', legalName: 'Ban Quản lý dự án Hai', status: 'established', taxCode: null, eGpCode: null, sources: [{ url: 'https://b.gov.vn/1', title: 't', date: '2026-01-01', kind: 'legal-decision' }] }] };
  const source = { url: 'https://a.gov.vn/2', title: 'QĐ', date: '2026-12-01', kind: 'legal-decision' };
  const item = (extra = {}) => ({ id: 'a-ban-quan-ly-ba', provinceName: 'Tỉnh A', legalName: 'Ban Quản lý dự án Ba', status: 'established', evidenceDate: '2026-12-01', sources: [source], ...extra });
  const run = (review) => applyReview(base, { reviewedAt: '2026-12-22', ...review });
  const before = JSON.stringify(base);
  assert.throws(() => run({ upsert: [item({ sources: [{ ...source, url: 'http://a.gov.vn/2' }] })] }), /https/);
  assert.throws(() => run({ upsert: [item({ sources: [{ ...source, date: '2026-12-23' }], evidenceDate: '2026-12-23' })] }), /sau ngày rà/);
  assert.throws(() => run({ upsert: [item({ eGpCode: 'vn0000000001' })] }), /mã e-GP/);
  assert.throws(() => run({ upsert: [item({ provinceName: 'Tỉnh C' })] }), /không thuộc 34 tỉnh/);
  assert.throws(() => run({ upsert: [item({ id: 'a-ban-khac-ten', legalName: 'BQLDA Một tỉnh A' })] }), /Trùng tên trong một tỉnh/);
  assert.throws(() => run({ retire: [{ id: 'b-ban-quan-ly-hai', reason: 'thử', sources: [source] }] }), /không còn bản ghi nào/);
  assert.throws(() => run({ retire: [{ id: 'a-ban-quan-ly-mot', sources: [source] }] }), /thiếu lý do/);
  assert.throws(() => run({ confirm: [{ id: 'khong-co', sources: [source] }] }), /không có bản ghi này/);
  assert.throws(() => run({ supersede: [{ id: 'a-ban-quan-ly-mot', from: '2026-12-23', note: 'đã tổ chức lại', sources: [source] }] }), /không sau ngày rà/);
  assert.throws(() => run({ supersede: [{ id: 'a-ban-quan-ly-mot', from: '2026-12-01', sources: [source] }] }), /thiếu note/);
  assert.throws(() => run({ supersede: [{ id: 'b-ban-quan-ly-hai', from: '2026-12-01', note: 'đã tổ chức lại', sources: [source] }] }), /không còn bản ghi nào/, 'tỉnh phải còn ít nhất một Ban hiện hành');
  assert.throws(() => run({ supersede: [{ id: 'a-ban-quan-ly-mot', from: '2026-12-01', note: 'x', sources: [source] }], confirm: [{ id: 'a-ban-quan-ly-mot', sources: [source] }] }), /retire, supersede hoặc upsert/);
  assert.throws(() => run({ confirm: [{ id: 'a-ban-quan-ly-mot', sources: [source], legalName: 'Tên khác' }] }), /không đổi tên hay mã/);
  assert.throws(() => run({ confirm: [{ id: 'a-ban-quan-ly-mot', sources: [source], formerNames: [' Ban cũ'] }] }), /formerNames/);
  const longName = 'Ban Quản lý dự án đầu tư xây dựng công trình giao thông tỉnh A';
  assert.throws(() => run({ upsert: [item({ legalName: longName, searchName: 'Ban Quản lý dự án đầu tư xây dựng công trình thủy lợi' })] }), /chỉ gồm chữ có trong tên đó/);
  assert.throws(() => run({ upsert: [item({ legalName: longName, searchName: 'Ban giao thông' })] }), /quá ngắn/);
  assert.throws(() => run({ confirm: [{ id: 'a-ban-quan-ly-mot', sources: [source], searchName: 'Ban Quản lý dự án đầu tư xây dựng Một' }] }), /chỉ gồm chữ có trong tên đó/);
  assert.equal(JSON.stringify(base), before, 'dữ liệu gốc không bị đụng tới khi đợt rà bị từ chối');

  const { data: next, summary } = run({ upsert: [item()], confirm: [{ id: 'a-ban-quan-ly-mot', sources: [source], evidenceDate: '2026-12-01' }] });
  assert.deepEqual(summary.added, ['a-ban-quan-ly-ba']);
  assert.equal(next.checkedAt, '2026-12-22');
  const one = next.entries.find((entry) => entry.id === 'a-ban-quan-ly-mot');
  assert.equal(one.eGpCode, 'vn0123456789', 'thấy lại: giữ nguyên mã đã đối chiếu');
  assert.equal(one.sources.length, 2);
  assert.equal(one.evidenceDate, '2026-12-01');
  assert.equal(next.entries.map((entry) => entry.id).join(), 'a-ban-quan-ly-mot,a-ban-quan-ly-ba,b-ban-quan-ly-hai', 'bản ghi mới nằm cạnh các Ban cùng tỉnh');
  // Nối tên cũ và tên ngắn trên e-GP: chỉ là phần thêm, tên pháp lý và mã không đổi.
  const linked = run({ upsert: [item({ legalName: longName, searchName: 'Ban Quản lý dự án đầu tư xây dựng công trình giao thông' })], confirm: [{ id: 'a-ban-quan-ly-mot', sources: [source], formerNames: ['Ban Quản lý dự án Không'] }] }).data.entries;
  assert.equal(linked.find((entry) => entry.id === 'a-ban-quan-ly-ba').searchName, 'Ban Quản lý dự án đầu tư xây dựng công trình giao thông');
  assert.deepEqual(linked[0].formerNames, ['Ban Quản lý dự án Không']);
  assert.equal(linked[0].name, 'Ban Quản lý dự án Một'); assert.equal(linked[0].eGpCode, 'vn0123456789');
  // Tổ chức lại: Ban cũ được GIỮ kèm ngày và lý do, mã đã đối chiếu vẫn đi theo nó; Ban mới đứng cạnh.
  const split = run({ upsert: [item()], supersede: [{ id: 'a-ban-quan-ly-mot', from: '2026-12-01', note: 'Đã tổ chức lại thành Ban Ba theo QĐ thử.', sources: [source] }] });
  const kept = split.data.entries.find((entry) => entry.id === 'a-ban-quan-ly-mot');
  assert.equal(kept.supersededFrom, '2026-12-01');
  assert.equal(kept.eGpCode, 'vn0123456789');
  assert.equal(split.data.entries.length, 3);
  assert.deepEqual(split.summary.superseded, ['a-ban-quan-ly-mot']);
  const [formerEntry] = officialDirectoryEntries({ entries: [{ ...kept, egpProof: undefined, eGpCode: null }] });
  assert.equal(formerEntry.former, true);
  assert.equal(formerEntry.evidenceLabel, 'Tên cũ · đã tổ chức lại từ 01/12/2026 · chỉ để tìm hồ sơ đăng dưới tên này');
  // Sửa tên pháp lý của một Ban đang có mã: mã cũ không được đi theo tên mới.
  const renamed = run({ upsert: [item({ id: 'a-ban-quan-ly-mot', legalName: 'Ban Quản lý dự án Một Mới' })] });
  assert.equal(renamed.data.entries.find((entry) => entry.id === 'a-ban-quan-ly-mot').eGpCode, null);
  assert.deepEqual(renamed.summary.droppedCodes, ['a-ban-quan-ly-mot']);
  assert.equal(fold('Ban QLDA ĐTXD số 1'), 'ban qlda dtxd so 1');
});
