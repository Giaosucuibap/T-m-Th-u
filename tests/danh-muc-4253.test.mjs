/* 4.25.3 — Rà lại danh mục Ban quản lý dự án của 34 tỉnh/thành (22/12/2026).
 * Anh Thắng báo: chọn Đồng Nai chỉ ra MỘT Ban cũ, trong khi tỉnh đã tách thành Ban giao thông, Ban dân dụng, Ban nông nghiệp.
 *  - Dữ liệu phát hành phải đúng là kết quả của công cụ tools/danh-muc/cap-nhat-danh-muc.mjs áp tệp rà soát
 *    tools/danh-muc/ra-soat-2026-12.json (chạy lại không đổi gì), và giữ các bất biến: id không trùng, nguồn https có ngày,
 *    không ngày tương lai, mỗi tỉnh còn ít nhất một Ban, không mất mã e-GP đã đối chiếu.
 *  - Ban đã tổ chức lại KHÔNG bị xoá: hồ sơ đăng trước đó trên e-GP vẫn mang tên cũ, nên bản ghi được giữ, ghi rõ
 *    "Tên cũ" và xếp sau các Ban hiện hành (Báo Đấu thầu ngày 24/11/2026 còn gọi tên Ban cũ của Đồng Nai).
 *  - Ban chỉ có Báo Đấu thầu làm nguồn KHÔNG được ghi là "Nguồn chính thức".
 *  - Ban cấp tỉnh đứng trước Ban cấp xã/phường trong danh sách gợi ý. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORGANIZATION_DIRECTORY } from '../GiaoSuCuiBap/lib/organization-directory-data.js';
import { createOrganizationDirectory, officialDirectoryEntries } from '../GiaoSuCuiBap/lib/organization-directory.js';
import { applyReview, readData, nameKey, fold } from '../tools/danh-muc/cap-nhat-danh-muc.mjs';
import { createWardPicker } from '../GiaoSuCuiBap/ward-picker.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const review = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/danh-muc/ra-soat-2026-12.json'), 'utf8'));
const data = ORGANIZATION_DIRECTORY;
const directory = createOrganizationDirectory(data);
const inProvince = (province) => directory.search({ province, limit: 500, officialOnly: true }).entries;
const communeLevel = (name) => /(?:^|\s)(?:xã|phường|đặc khu)\s/iu.test(name);

test('danh mục: tệp phát hành đúng là kết quả của công cụ, chạy lại tệp rà soát không đổi gì', () => {
  const stored = readData();
  assert.deepEqual(stored, JSON.parse(JSON.stringify(data)), 'tệp .js đọc bằng công cụ phải trùng với mô-đun phần mềm nạp');
  const { data: again, summary } = applyReview(stored, review);
  assert.deepEqual(again, stored);
  assert.equal(summary.retired.length, 0, 'bản ghi phải gỡ đã được gỡ');
  assert.equal(summary.alreadyRetired.length, review.retire.length);
  assert.equal(summary.superseded.length, review.supersede.length);
  assert.equal(review.supersede.length, 2);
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
    assert.match(entry.supersededFrom, /^\d{4}-\d{2}-\d{2}$/, entry.id);
    assert.ok(entry.supersededFrom <= data.checkedAt && entry.supersededNote.length > 40, entry.id);
  }
  assert.equal(data.coverage.officialRecords, data.entries.length);
  assert.equal(data.coverage.portalIdentities, data.entries.filter((entry) => entry.eGpCode).length);
  assert.equal(data.coverage.exhaustive, false, 'không được nhận là đã liệt kê đủ mọi Ban');
  // Mọi bản ghi phát hành đều lên được danh sách gợi ý (có nguồn hợp lệ, không ở trạng thái đã thôi).
  assert.equal(officialDirectoryEntries(data).length, data.entries.length);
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
      'Ban Quản lý dự án đầu tư xây dựng thành phố Đồng Nai'], province);
  }
  const all = inProvince('Đồng Nai');
  const road = all.find((entry) => entry.name.includes('giao thông'));
  assert.match(road.evidenceLabel, /^Nguồn chính thức · 2026-11-17 · tìm theo tên/);
  assert.equal(road.queryValue, road.name, 'chưa có mã e-GP thì tìm theo tên');
  assert.ok(!road.former);
  const old = all.at(-1);
  assert.equal(old.id, 'tinh-dong-nai-ban-quan-ly-du-an-dau-tu-xay-dung-tinh-dong-nai');
  assert.equal(old.former, true);
  assert.equal(old.evidenceLabel, 'Tên cũ · đã tổ chức lại từ 17/11/2026 · chỉ để tìm hồ sơ đăng dưới tên này');
  assert.ok(old.sources.some((source) => /quyet-dinh-120-2026-qd-ubnd-dong-nai/.test(source.url)), 'kèm quyết định bãi bỏ');
  // Gõ tên gọi tắt vẫn ra đúng Ban mới; gõ tên cũ thì ra đúng bản ghi tên cũ, không tự đổi sang Ban mới.
  const resolved = directory.resolve('Ban giao thông Đồng Nai', 'Đồng Nai');
  assert.equal(resolved.ok, true);
  assert.equal(resolved.value, road.name);
  assert.equal(directory.resolve('Ban Quản lý dự án đầu tư xây dựng tỉnh Đồng Nai', 'Đồng Nai').value, old.name);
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

test('nhãn nguồn: Ban chỉ có Báo Đấu thầu làm nguồn không được ghi là "Nguồn chính thức"', () => {
  let pressOnly = 0;
  for (const entry of officialDirectoryEntries(data)) {
    const kinds = entry.sources.map((source) => source.kind);
    for (const source of entry.sources) if (source.kind === 'bidding-newspaper') assert.equal(new URL(source.url).host, 'baodauthau.vn', entry.id);
    const primary = entry.sources.find((source) => source.date === entry.evidenceDate) || entry.sources[0];
    if (entry.former) { assert.match(entry.evidenceLabel, /^Tên cũ · đã tổ chức lại từ \d{2}\/\d{2}\/\d{4}/, entry.id); continue; }
    if (primary.kind === 'bidding-newspaper') assert.match(entry.evidenceLabel, /^Theo Báo Đấu thầu · \d{4}-\d{2}-\d{2}/, entry.id);
    else assert.match(entry.evidenceLabel, /^Nguồn chính thức/, entry.id);
    if (kinds.every((kind) => kind === 'bidding-newspaper')) {
      pressOnly += 1;
      assert.equal(entry.status, 'official', 'vẫn là bản ghi của danh mục');
      const raw = data.entries.find((candidate) => candidate.id === entry.id);
      assert.equal(raw.status, 'observed-operating', `${entry.id}: chỉ thấy hoạt động, chưa có văn bản thành lập`);
      assert.match(raw.notes, /Báo Đấu thầu/, `${entry.id}: ghi chú phải nói rõ nguồn`);
      assert.match(entry.evidenceLabel, /^Theo Báo Đấu thầu/);
    }
  }
  assert.ok(pressOnly >= 70, `có ${pressOnly} Ban chỉ theo Báo Đấu thầu`);
  const fake = { checkedAt: '2026-12-22', entries: [
    { id: 'a', name: 'Ban Quản lý dự án xã An Bình', provinceName: 'Tỉnh Lâm Đồng', evidenceDate: '2026-12-01', sources: [{ url: 'https://baodauthau.vn/x-post1.html', title: 't', date: '2026-12-01', kind: 'bidding-newspaper' }] },
    { id: 'b', name: 'Ban Quản lý dự án An Bình', provinceName: 'Tỉnh Lâm Đồng', evidenceDate: '2026-11-01', sources: [{ url: 'https://example.gov.vn/qd.pdf', title: 'QĐ', date: '2026-11-01', kind: 'legal-decision' }, { url: 'https://baodauthau.vn/x-post2.html', title: 't', date: '2026-12-02', kind: 'bidding-newspaper' }] }] };
  const [a, b] = officialDirectoryEntries(fake);
  assert.equal(a.evidenceLabel, 'Theo Báo Đấu thầu · 2026-12-01 · tìm theo tên; chưa xác nhận mã e-GP');
  assert.equal(b.evidenceLabel, 'Nguồn chính thức · 2026-11-01 · tìm theo tên; chưa xác nhận mã e-GP');
  assert.match(createOrganizationDirectory(fake).search({ province: 'Lâm Đồng' }).coverage.text, /văn bản chính thức hoặc tin của Báo Đấu thầu/);
});

test('thứ tự gợi ý: Ban cấp tỉnh, rồi Ban cấp xã/phường, cuối cùng là tên cũ — ở mọi tỉnh', () => {
  for (const province of data.provinces) {
    const entries = inProvince(province);
    assert.equal(entries.length, data.entries.filter((entry) => entry.provinceName === province).length, province);
    const ranks = entries.map((entry) => entry.former ? 2 : communeLevel(entry.name) ? 1 : 0);
    assert.deepEqual(ranks, [...ranks].sort((a, b) => a - b), `${province}: sai thứ tự ${ranks.join('')}`);
  }
  const hanoi = inProvince('Hà Nội').map((entry) => entry.name);
  assert.ok(hanoi.length >= 25);
  assert.ok(hanoi.slice(0, 3).every((name) => /thành phố Hà Nội$/.test(name)), hanoi.slice(0, 3).join(' | '));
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
      const resolved = directory.resolve(label, entry.provinceName);
      if (known.test(entry.id) && !resolved.ok) continue;
      assert.equal(resolved.ok, true, `${entry.id}: "${label}" → ${resolved.error}`);
      assert.equal(resolved.value, entry.queryValue, `${entry.id}: "${label}" dẫn sang đơn vị khác`);
    }
  }
  assert.ok(labels > 700);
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
  assert.equal(labels.length, 4);
  assert.ok(labels.slice(0, 3).every((label) => /Công trình (?:dân dụng|giao thông|nông nghiệp) thành phố Đồng Nai · Thành phố Đồng Nai · tìm theo tên$/.test(label)), labels.join('\n'));
  assert.equal(labels[3], 'Ban QLDA · Ban Quản lý dự án đầu tư xây dựng thành phố Đồng Nai (tên cũ) · Thành phố Đồng Nai · tìm theo tên');
  assert.match(hint.textContent, /^0 xã\/phường · 4 Ban QLDA\..*rà soát 2026-12-22/);
  ward.value = labels[3];
  picker.read();
  assert.equal(investor.value, 'Ban Quản lý dự án đầu tư xây dựng thành phố Đồng Nai', 'chọn tên cũ thì tìm đúng theo tên cũ');
  ward.value = labels[1];
  picker.read();
  assert.equal(investor.value, 'Ban Quản lý dự án đầu tư xây dựng thành phố Đồng Nai; Ban Quản lý dự án Đầu tư xây dựng Công trình giao thông thành phố Đồng Nai');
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
  assert.equal(JSON.stringify(base), before, 'dữ liệu gốc không bị đụng tới khi đợt rà bị từ chối');

  const { data: next, summary } = run({ upsert: [item()], confirm: [{ id: 'a-ban-quan-ly-mot', sources: [source], evidenceDate: '2026-12-01' }] });
  assert.deepEqual(summary.added, ['a-ban-quan-ly-ba']);
  assert.equal(next.checkedAt, '2026-12-22');
  const one = next.entries.find((entry) => entry.id === 'a-ban-quan-ly-mot');
  assert.equal(one.eGpCode, 'vn0123456789', 'thấy lại: giữ nguyên mã đã đối chiếu');
  assert.equal(one.sources.length, 2);
  assert.equal(one.evidenceDate, '2026-12-01');
  assert.equal(next.entries.map((entry) => entry.id).join(), 'a-ban-quan-ly-mot,a-ban-quan-ly-ba,b-ban-quan-ly-hai', 'bản ghi mới nằm cạnh các Ban cùng tỉnh');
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
