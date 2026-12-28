/* ============================================================================
 *  4.36.0 — TÊN CHỦ ĐẦU TƯ THEO HỒ SƠ MỚI NHẤT, VÀ CẬP NHẬT CHỦ ĐẦU TƯ CỦA MỘT TỈNH TỪ e-GP
 *
 *  Ba phần:
 *    A. Danh bạ đơn vị (lib/organization-directory.js): một mã mang nhiều tên thì tên nào đứng tên.
 *    B. Các hàm tính của lượt cập nhật (lib/owner-scan.js): tháng, khoảng ngày, sổ các tháng đã đọc, hồ sơ làm chứng.
 *    C. Chạy nguyên background.js với e-GP giả biết lọc theo tỉnh và ngày phê duyệt: đọc từng tháng, ghi sổ, nhường lượt, chia nhỏ tháng đông.
 *
 *  Mọi tên đơn vị, mã số ở đây là BỊA. Không bài nào gọi mạng.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import { background } from './nen-gia-426.mjs';
import { createGoiY } from '../tools/test/mock-goi-y.mjs';
import { observationsFromRows, mergeDirectoryObservations, createOrganizationDirectory, ownerGroup, recordDay, recordDayOf, isStaleOwner, MERGER_DAY, OWNER_GROUP_LABEL } from '../GiaoSuCuiBap/lib/organization-directory.js';
import * as scan from '../GiaoSuCuiBap/lib/owner-scan.js';
import { discoverInvestors } from '../GiaoSuCuiBap/lib/investor.js';
import { scanSummary, scanProvince } from '../GiaoSuCuiBap/investor-input.js';
import { createDirectoryRuntime, ORGANIZATION_CACHE_KEY } from '../GiaoSuCuiBap/lib/runtime-directory.js';

const AREAS = { provinces: [{ code: '75', name: 'Thành phố Đồng Nai' }, { code: '68', name: 'Tỉnh Lâm Đồng' }] };
const LINK = 'https://muasamcong.mpi.gov.vn/vi/web/guest/contractor-selection?id=', CODE = 'vnz000777001';
const LONG = 'CÔNG TY TNHH MỘT THÀNH VIÊN KHAI THÁC CÔNG TRÌNH THỦY LỢI AN BÌNH', SHORT = 'Công ty TNHH MTV Thủy lợi An Bình';
/** Một kế hoạch e-GP đã chuẩn hoá: mã, tên đơn vị, ngày đăng. */
const row = (no, name, day, more = {}) => ({ planNo: no, version: '00', investorName: name, investorCode: CODE, locations: [{ provCode: '75', provName: 'Thành phố Đồng Nai' }], detailUrl: LINK + no, publicDate: day ? `${day}T09:00:00` : '', ...more });
const seen = (rows, at = '2026-12-28T03:00:00.000Z') => observationsFromRows(rows, AREAS, at);
const one = (list) => { assert.equal(list.length, 1, JSON.stringify(list.map((entry) => entry.name))); return list[0]; };

/* ------------------------------------------------------------------ A. danh bạ đơn vị --- */
test('một mã hai tên: đứng tên là tên trên hồ sơ MỚI NHẤT, dù e-GP trả theo thứ tự nào; tên kia thành "trước đây"', () => {
  // e-GP trả hồ sơ mới trước. Trước 4.36.0 dòng nạp sau cùng (hồ sơ CŨ NHẤT) thắng, nên công ty đã đổi sang tên ngắn vẫn hiện tên dài.
  const rows = [row('PL2600000009', SHORT, '2026-12-20'), row('PL2600000005', LONG, '2026-03-02'), row('PL2500000001', LONG, '2025-02-02')];
  // Đủ sáu thứ tự nạp của ba hồ sơ. Thứ tự (cũ nhất, mới nhất, giữa) là lúc tên cũ gặp lại ở một hồ sơ mới hơn hồ sơ đã ghi cho nó.
  const [a, b, c] = rows, orders = [[a, b, c], [a, c, b], [b, a, c], [b, c, a], [c, a, b], [c, b, a]];
  for (const order of orders) {
    const entry = one(mergeDirectoryObservations([], seen(order))), how = order.map((plan) => plan.planNo).join(' → ');
    assert.equal(entry.name, SHORT, how); assert.deepEqual(entry.aliases, [LONG], how); assert.equal(entry.egpProof.reference, 'PL2600000009', how);
    assert.deepEqual(entry.nameDays, [[SHORT, '2026-12-20'], [LONG, '2026-03-02']], how); assert.deepEqual([entry.firstRecordAt, entry.lastRecordAt], ['2025-02-02', '2026-12-20'], how);
    assert.equal(entry.evidenceLabel, `Tên và mã theo hồ sơ e-GP · hồ sơ gần nhất 12/2026 · trước đây: ${LONG} · chưa xác nhận tình trạng pháp lý hiện tại`);
    // Danh bạ đã lưu được nạp lại mỗi lần mở phần mềm: không được đổi gì, kể cả ngày của hồ sơ đầu tiên (không còn nằm trong ngày của tên nào).
    assert.deepEqual(mergeDirectoryObservations([entry], []), [entry], `nạp lại: ${how}`); assert.deepEqual(mergeDirectoryObservations([], mergeDirectoryObservations([entry], [])), [entry]);
  }
  // Hồ sơ vừa nạp mang ngày ngay trên từng tên.
  assert.deepEqual(seen([c])[0].nameDays, [[LONG, '2025-02-02']]);
});

test('tra lại hồ sơ CŨ sau khi đã biết tên mới thì tên mới vẫn đứng tên; gặp hồ sơ mới hơn thì đổi theo', () => {
  const first = mergeDirectoryObservations([], seen([row('PL2600000009', SHORT, '2026-12-20')], '2026-12-01T00:00:00.000Z'));
  // Hôm sau người dùng tra kế hoạch năm 2025: lần gặp này muộn hơn nhưng hồ sơ thì cũ hơn.
  const later = one(mergeDirectoryObservations(first, seen([row('PL2500000001', LONG, '2025-02-02')], '2026-12-02T00:00:00.000Z')));
  assert.equal(later.name, SHORT); assert.deepEqual(later.aliases, [LONG]); assert.equal(later.checkedAt, '2026-12-02T00:00:00.000Z', 'vẫn ghi là vừa gặp lại');
  const renamed = one(mergeDirectoryObservations([later], seen([row('PL2700000001', 'Công ty Cổ phần Thủy lợi An Bình', '2027-01-05')], '2027-01-06T00:00:00.000Z')));
  assert.equal(renamed.name, 'Công ty Cổ phần Thủy lợi An Bình'); assert.deepEqual(renamed.aliases, [LONG, SHORT], 'tên vừa bị thay nằm cuối'); assert.match(renamed.evidenceLabel, new RegExp(`trước đây: ${SHORT} ·`));
});

test('hồ sơ không đọc được ngày không thay được tên của hồ sơ có ngày, và chỉ được gọi là "tên khác"', () => {
  const dated = seen([row('PL2600000005', LONG, '2026-03-02')], '2026-12-01T00:00:00.000Z'), blank = seen([row('PL2600000099', SHORT, '')], '2026-12-05T00:00:00.000Z');
  for (const list of [[...dated, ...blank], [...blank, ...dated]]) {
    const entry = one(mergeDirectoryObservations([], list));
    assert.equal(entry.name, LONG); assert.deepEqual(entry.nameDays, [[LONG, '2026-03-02'], [SHORT, '']]);
    assert.match(entry.evidenceLabel, new RegExp(`hồ sơ gần nhất 03/2026 · tên khác trên e-GP: ${SHORT} ·`)); assert.doesNotMatch(entry.evidenceLabel, /trước đây/);
  }
  // Cả hai đều không rõ ngày: lần máy gặp sau đứng tên (như trước 4.36.0); gặp cùng lúc thì giữ dòng e-GP xếp trước.
  const both = one(mergeDirectoryObservations(seen([row('PL1', LONG, '')], '2026-12-01T00:00:00.000Z'), seen([row('PL2', SHORT, '')], '2026-12-05T00:00:00.000Z'))); assert.equal(both.name, SHORT);
  assert.equal(one(mergeDirectoryObservations([], seen([row('PL2', SHORT, ''), row('PL1', LONG, '')]))).name, SHORT);
  assert.equal(one(mergeDirectoryObservations([], seen([row('PL1', LONG, '')]))).evidenceLabel, 'Tên và mã theo hồ sơ e-GP · chưa rõ ngày hồ sơ · chưa xác nhận tình trạng pháp lý hiện tại');
});

test('mốc 01/07/2025: hồ sơ ngày 30/06/2025 là trước sáp nhập, ngày 01/07/2025 thì không; hồ sơ không rõ ngày không bị coi là trước sáp nhập', () => {
  const unit = (day) => one(mergeDirectoryObservations([], seen([row('PL1', 'Ủy ban nhân dân xã Tân Hội', day)])));
  const before = unit('2025-06-30'), after = unit('2025-07-01'), early = unit('2025-06-01'), blank = unit('');
  assert.equal(before.evidenceLabel, 'Tên và mã theo hồ sơ e-GP · hồ sơ gần nhất 06/2025, trước sáp nhập · chưa xác nhận tình trạng pháp lý hiện tại'); assert.match(early.evidenceLabel, /06\/2025, trước sáp nhập/);
  assert.equal(after.evidenceLabel, 'Tên và mã theo hồ sơ e-GP · hồ sơ gần nhất 07/2025 · chưa xác nhận tình trạng pháp lý hiện tại');
  assert.deepEqual([before, early, after, blank].map(isStaleOwner), [true, true, false, false]); assert.match(blank.evidenceLabel, /chưa rõ ngày hồ sơ/);
  // Trong danh sách gợi ý: đơn vị không rõ ngày hồ sơ đứng đúng chỗ của nhóm nó, không bị đẩy xuống cuối, không hiện mờ.
  const other = (code, name, day) => row(`PL-${code}`, name, day, { investorCode: code });
  const list = createOrganizationDirectory({}, seen([other('vnz000777021', 'Công ty Điện lực An Bình', '2026-02-02'), other('vnz000777022', 'Ủy ban nhân dân xã Tân Hội', ''), other('vnz000777023', 'Ủy ban nhân dân xã Tân Lập', '2025-06-30')])).search({ province: 'Đồng Nai', query: '', limit: 40 }).entries;
  assert.deepEqual(list.map((entry) => [entry.name, Boolean(entry.stale)]), [['Ủy ban nhân dân xã Tân Hội', false], ['Công ty Điện lực An Bình', false], ['Ủy ban nhân dân xã Tân Lập', true]]);
  const count = scan.census(mergeDirectoryObservations([], seen([other('vnz000777022', 'Ủy ban nhân dân xã Tân Hội', '2025-06-30'), other('vnz000777023', 'Ủy ban nhân dân xã Tân Lập', '2025-07-01')])), 'Đồng Nai');
  assert.deepEqual([count.total, count.stale, count.active], [2, 1, 1]);
});

test('tên chỉ khác chữ hoa chữ thường là một tên: không ghi "trước đây" cho chính nó', () => {
  const entry = one(mergeDirectoryObservations([], seen([row('PL2', 'Ủy ban nhân dân xã Tân Hội', '2026-05-05'), row('PL1', 'ỦY BAN NHÂN DÂN XÃ TÂN HỘI', '2025-09-09')])));
  assert.equal(entry.name, 'Ủy ban nhân dân xã Tân Hội'); assert.deepEqual(entry.aliases, []); assert.doesNotMatch(entry.evidenceLabel, /trước đây|tên khác/);
});

test('bản lưu từ trước 4.36.0 (chưa có ngày theo từng tên) vẫn đọc được; nạp lại bao nhiêu lần cũng ra y như cũ; ngày của hồ sơ còn giữ không bị coi là hồ sơ gần nhất', () => {
  // Bản 4.35.0 trở về trước: mỗi mã một dòng, bằng chứng là hồ sơ nạp SAU CÙNG của lượt tra (thường là hồ sơ cũ nhất), chỉ có ngày phê duyệt.
  const legacyOf = (name, day, aliases = []) => { const [fresh] = seen([row('PL2600000005', name, day)], '2026-12-01T00:00:00.000Z'), { nameDays, firstRecordAt, lastRecordAt, group, ...old } = fresh;
    return { ...old, aliases, evidenceLabel: 'Mã e-GP trong hồ sơ tại tỉnh · chưa xác nhận tình trạng pháp lý hiện tại', egpProof: { ...old.egpProof, recordDate: undefined, recordDecisionDate: `${day}T09:00:00` } }; };
  const legacy = legacyOf(LONG, '2026-03-02', ['Tên rất cũ', 'Tên cũ vừa']);
  const once = mergeDirectoryObservations([], [legacy]), twice = mergeDirectoryObservations([], once), thrice = mergeDirectoryObservations([], twice);
  assert.deepEqual(twice, once); assert.deepEqual(thrice, once);
  assert.deepEqual(once[0].aliases, ['Tên rất cũ', 'Tên cũ vừa'], 'thứ tự tên gọi khác giữ nguyên'); assert.deepEqual([once[0].firstRecordAt, once[0].lastRecordAt, once[0].nameDays[0]], ['', '', [LONG, '2026-03-02']]);
  assert.equal(once[0].evidenceLabel, 'Tên và mã theo hồ sơ e-GP · chưa rõ ngày hồ sơ · tên khác trên e-GP: Tên cũ vừa · chưa xác nhận tình trạng pháp lý hiện tại');
  // Hồ sơ còn giữ là của tháng 02/2025: máy đã gặp hồ sơ mới hơn của đơn vị này mà không ghi ngày, nên KHÔNG được ghi là "trước sáp nhập", không bị đẩy xuống cuối.
  const early = one(mergeDirectoryObservations([], [legacyOf('Ủy ban nhân dân xã Tân Hội', '2025-02-02')]));
  assert.equal(isStaleOwner(early), false); assert.equal(early.evidenceLabel, 'Tên và mã theo hồ sơ e-GP · chưa rõ ngày hồ sơ · chưa xác nhận tình trạng pháp lý hiện tại');
  assert.deepEqual(createOrganizationDirectory({}, [legacyOf('Ủy ban nhân dân xã Tân Hội', '2025-02-02')]).search({ province: 'Đồng Nai', query: '' }).entries.map((entry) => Boolean(entry.stale)), [false]);
  assert.deepEqual([scan.census([early], 'Đồng Nai').stale, scan.census([early], 'Đồng Nai').undated], [0, 1]);
  // Tên mới hơn về: tên đang đứng thành "trước đây", hai tên không rõ ngày vẫn giữ; từ đây có ngày hồ sơ gần nhất, và hồ sơ của bản lưu cũ là hồ sơ đầu.
  const next = one(mergeDirectoryObservations(once, seen([row('PL2600000009', SHORT, '2026-12-20')])));
  assert.equal(next.name, SHORT); assert.deepEqual(next.aliases, ['Tên rất cũ', 'Tên cũ vừa', LONG]); assert.match(next.evidenceLabel, new RegExp(`hồ sơ gần nhất 12/2026 · trước đây: ${LONG} ·`)); assert.deepEqual([next.firstRecordAt, next.lastRecordAt], ['2026-03-02', '2026-12-20']);
  // Gặp lại ở một hồ sơ CŨ hơn hồ sơ bản lưu cũ còn giữ: tên của bản lưu cũ vẫn đứng, và ngày 03/2026 đã biết không bị mất (không thành "trước sáp nhập").
  const back = one(mergeDirectoryObservations(once, seen([row('PL2500000001', SHORT, '2025-02-02')])));
  assert.equal(back.name, LONG); assert.deepEqual([back.firstRecordAt, back.lastRecordAt, isStaleOwner(back)], ['2025-02-02', '2026-03-02', false]); assert.match(back.evidenceLabel, new RegExp(`hồ sơ gần nhất 03/2026 · trước đây: ${SHORT} ·`));
  // Hai bản lưu cũ của cùng một mã gộp với nhau (ví dụ nạp lại dữ liệu cũ): tên theo hồ sơ mới hơn, nhưng vẫn chưa rõ ngày hồ sơ gần nhất.
  const pair = one(mergeDirectoryObservations([legacyOf(SHORT, '2025-02-02')], [legacyOf(LONG, '2026-03-02')])); assert.deepEqual([pair.name, pair.firstRecordAt, pair.lastRecordAt, isStaleOwner(pair)], [LONG, '', '', false]);
  // Cả bản lưu cũ lẫn hồ sơ vừa gặp đều trước 01/07/2025: lúc này mới ghi là trước sáp nhập.
  const gone = one(mergeDirectoryObservations([early], seen([row('PL2500000003', 'Ủy ban nhân dân xã Tân Hội', '2025-05-05')]))); assert.deepEqual([gone.lastRecordAt, isStaleOwner(gone)], ['2025-05-05', true]);
});

test('nâng cấp từ bản trước: đọc lại MỘT LẦN các hồ sơ còn trong máy, đơn vị đang mang tên cũ được sửa ngay; không còn hồ sơ thì giữ nguyên và ghi "chưa rõ ngày hồ sơ"; không đọc được kho thì lần sau thử lại', async () => {
  const legacyOf = (name, day, aliases = []) => { const [fresh] = seen([row('PL2500000001', name, day)], '2026-12-20T00:00:00.000Z'), { nameDays, firstRecordAt, lastRecordAt, group, ...old } = fresh;
    return { ...old, aliases, evidenceLabel: 'Mã e-GP trong hồ sơ tại tỉnh · chưa xác nhận tình trạng pháp lý hiện tại', egpProof: { ...old.egpProof, recordDate: undefined, recordDecisionDate: `${day}T09:00:00` } }; };
  const machine = (warehouse, entries = [legacyOf(LONG, '2025-02-02', [SHORT])]) => {
    const state = { [ORGANIZATION_CACHE_KEY]: { schema: 1, entries, updatedAt: '2026-12-21T00:00:00.000Z' } }, counts = { reads: 0, writes: 0 };
    const local = { get: async (query) => Object.fromEntries(Object.entries(query).map(([key, fallback]) => [key, state[key] ?? fallback])), set: async (patch) => { counts.writes++; Object.assign(state, structuredClone(patch)); } };
    const storage = { get: async () => { counts.reads++; if (warehouse instanceof Error) throw warehouse; return structuredClone(warehouse); } };
    return { state, counts, start: () => createDirectoryRuntime({ local, storage, data: {}, getCatalog: async () => AREAS }) };
  };
  const company = async (runtime) => (await runtime.search({ province: 'Đồng Nai', query: 'thủy lợi an bình' })).entries.filter((entry) => entry.eGpCode === CODE);
  // Lượt tra kế hoạch gần nhất còn trong máy, e-GP trả mới trước: có hồ sơ 12/2026 mang tên mới.
  const kept = machine({ planLookup: { plans: [row('PL2600000009', SHORT, '2026-12-20'), row('PL2600000005', LONG, '2026-03-02'), row('PL2500000001', LONG, '2025-02-02')] }, tenders: [], provinceCatalog: AREAS });
  const [fixed] = await company(kept.start());
  assert.deepEqual([fixed.name, fixed.aliases, fixed.firstRecordAt, fixed.lastRecordAt], [SHORT, [LONG], '2025-02-02', '2026-12-20']); assert.match(fixed.evidenceLabel, new RegExp(`hồ sơ gần nhất 12/2026 · trước đây: ${LONG} ·`));
  // Đọc lại hồ sơ cũ không phải là vừa gặp lại: thời điểm gặp là lần danh bạ được ghi gần nhất.
  assert.equal(fixed.checkedAt, '2026-12-21T00:00:00.000Z');
  const disk = kept.state[ORGANIZATION_CACHE_KEY]; assert.ok(disk.redatedAt); assert.ok(disk.entries.every((entry) => Array.isArray(entry.nameDays))); assert.deepEqual([kept.counts.reads, kept.counts.writes], [1, 1]);
  // Mở lại phần mềm (tiến trình nền khởi động lại): không đọc kho, không ghi đĩa nữa.
  const again = kept.start(); assert.equal((await company(again))[0].name, SHORT); assert.deepEqual([kept.counts.reads, kept.counts.writes], [1, 1]);
  // Kho không còn hồ sơ nào của đơn vị: tên giữ nguyên, ghi "chưa rõ ngày hồ sơ", không bị coi là trước sáp nhập; vẫn chỉ đọc kho một lần.
  const gone = machine({ tenders: [], planLookup: null }), [same] = await company(gone.start());
  assert.deepEqual([same.name, same.lastRecordAt, Boolean(same.stale)], [LONG, '', false]); assert.match(same.evidenceLabel, /chưa rõ ngày hồ sơ · tên khác trên e-GP/); await company(gone.start()); assert.deepEqual([gone.counts.reads, gone.counts.writes], [1, 1]);
  // Kho đọc hỏng: danh bạ vẫn dùng được như đang có, chưa ghi gì; lần mở sau thử lại.
  const broken = machine(Error('Kho đang bận.')), [still] = await company(broken.start()); assert.equal(still.name, LONG); assert.deepEqual([broken.counts.reads, broken.counts.writes], [1, 0]);
  await company(broken.start()); assert.equal(broken.counts.reads, 2);
  // Danh bạ đã ghi bằng bản mới (mọi dòng có ngày theo từng tên) thì không bao giờ đọc kho.
  const modern = machine(Error('Không được đọc kho.'), mergeDirectoryObservations([], seen([row('PL2600000009', SHORT, '2026-12-20')]))); assert.equal((await company(modern.start()))[0].name, SHORT); assert.equal(modern.counts.reads, 0);
});

test('ngày của hồ sơ: đọc theo giờ Việt Nam, không phụ thuộc múi giờ máy; gói đã có kết quả lấy ngày đóng thầu chứ không lấy ngày đăng kết quả', () => {
  assert.equal(recordDay('2026-12-31T23:30:00'), '2026-12-31'); assert.equal(recordDay('2026-12-31T18:30:00.000Z'), '2027-01-01'); assert.equal(recordDay('31/12/2026 08:00'), '2026-12-31');
  assert.equal(recordDay('2026-12-31'), '2026-12-31'); assert.equal(recordDay(Date.UTC(2026, 0, 1, 2)), '2026-01-01');
  // Mốc 0 của máy tính (01/01/1970) là "không có ngày", không phải một ngày đăng thật.
  for (const empty of ['', null, undefined, 'không phải ngày', {}, 0, '1970-01-01T07:00:00', '1970-01-01']) assert.equal(recordDay(empty), '', String(empty));
  assert.equal(recordDayOf({ publicDate: '2026-05-06T09:00:00', decisionDate: '2026-05-01T09:00:00' }), '2026-05-06', 'kế hoạch: ngày đăng');
  assert.equal(recordDayOf({ decisionDate: '2026-05-01T09:00:00' }), '2026-05-01');
  assert.equal(recordDayOf({ bidCloseDate: '2026-03-10T09:00:00', decisionDate: '2026-04-20T09:00:00', publicDateKqlcnt: '2026-04-21T09:00:00' }), '2026-03-10');
  assert.equal(recordDayOf({}), '');
  assert.equal(MERGER_DAY, '2025-07-01');
});

test('danh sách gợi ý: gõ tên cũ vẫn ra đơn vị dưới tên mới; đơn vị chỉ có hồ sơ trước 01/07/2025 và đơn vị mang tên cấp huyện xếp sau cùng', () => {
  const other = (code, name, day) => row(`PL-${code}`, name, day, { investorCode: code });
  const directory = createOrganizationDirectory({}, seen([row('PL9', SHORT, '2026-12-20'), row('PL5', LONG, '2026-03-02'),
    other('vnz000777002', 'Ủy ban nhân dân xã Tân Hội', '2026-06-06'), other('vnz000777003', 'Ban Quản lý dự án đầu tư xây dựng huyện Tân Hội', '2025-04-04'), other('vnz000777004', 'Sở Nông nghiệp và Môi trường An Bình', '2026-02-02'),
    other('vnz000777005', 'Phòng Kinh tế và Hạ tầng huyện Tân Hội', '2025-08-08'), other('vnz000777006', 'Ban Quản lý dự án đầu tư xây dựng khu vực Tân Hội', '2025-09-09'), other('vnz000777007', 'Trường Tiểu học Tân Hội', '2026-01-01'), other('vnz000777008', 'Công ty Điện lực An Bình', '2024-12-12')]));
  const found = directory.search({ province: 'Đồng Nai', query: 'khai thác công trình thủy lợi' }).entries;
  assert.deepEqual(found.map((entry) => [entry.name, entry.eGpCode, entry.queryValue]), [[SHORT, CODE, CODE]]);
  const all = directory.search({ province: 'Đồng Nai', query: '', limit: 40 });
  assert.deepEqual(all.entries.map((entry) => entry.name), ['Ban Quản lý dự án đầu tư xây dựng khu vực Tân Hội', 'Sở Nông nghiệp và Môi trường An Bình', 'Ủy ban nhân dân xã Tân Hội', SHORT, 'Trường Tiểu học Tân Hội',
    'Ban Quản lý dự án đầu tư xây dựng huyện Tân Hội', 'Công ty Điện lực An Bình', 'Phòng Kinh tế và Hạ tầng huyện Tân Hội']);
  const stale = all.entries.filter((entry) => entry.stale).map((entry) => entry.name); assert.deepEqual(stale, ['Ban Quản lý dự án đầu tư xây dựng huyện Tân Hội', 'Công ty Điện lực An Bình']);
  assert.match(all.entries.find((entry) => entry.stale).evidenceLabel, /hồ sơ gần nhất 04\/2025, trước sáp nhập/); assert.equal(isStaleOwner(all.entries[0]), false);
  assert.match(all.coverage.text, /0 đơn vị có nguồn trong danh mục.*, và 8 đơn vị máy đã gặp trong hồ sơ e-GP\./); assert.equal(all.coverage.observedCount, 8);
  // Tỉnh khác thì không thấy.
  assert.equal(directory.search({ province: 'Lâm Đồng', query: '' }).total, 0);
});

test('nhóm đơn vị đoán từ tên: xã phường, Ban, cấp huyện cũ, sở ngành, trường, y tế, doanh nghiệp', () => {
  const cases = { xa: ['UBND xã Tân Hội', 'Ủy ban nhân dân phường Trấn Biên', 'Ủy ban nhân dân đặc khu Phú Quý', 'Phòng Kinh tế xã Hiệp Thạnh', 'Văn phòng HĐND và UBND xã Tà Năng', 'Trung tâm Dịch vụ tổng hợp phường 1 Bảo Lộc', 'Ủy ban nhân dân Phường 2', 'UBND xã'],
    ban: ['Ban Quản lý dự án đầu tư xây dựng xã Đức Trọng', 'Ban Quản lý dự án đầu tư xây dựng khu vực Bảo Lộc', 'Ban Quản lý Đầu tư và Xây dựng Thủy lợi 7', 'Ban QLDA ĐTXD tỉnh', 'Ban Quản lý dự án quân sự'],
    huyen: ['UBND huyện Đức Trọng', 'Ủy ban nhân dân thị xã La Gi', 'Phòng Kinh tế và Hạ tầng huyện Đơn Dương', 'Ban Quản lý dự án đầu tư xây dựng huyện Lâm Hà', 'Ban QLDA ĐTXD quận 7', 'Phòng Kinh tế thị xã Bình Long', 'Trung tâm Y tế huyện Đức Linh', 'Huyện ủy Đức Trọng', 'Đội Quản lý trật tự đô thị huyện Di Linh'],
    so: ['Sở Nông nghiệp và Môi trường', 'Chi cục Thủy lợi', 'Ban Dân tộc', 'Công an tỉnh', 'Bộ Chỉ huy quân sự tỉnh', 'UBND thành phố Bảo Lộc', 'Văn phòng Ủy ban nhân dân tỉnh'],
    truong: ['Trường THPT Bảo Lộc', 'Trường Tiểu học xã Tân Hà', 'Đại học Đà Lạt'], yte: ['Trung tâm Y tế khu vực Đức Linh', 'Bệnh viện Đa khoa', 'Bệnh viện Quân y 175'],
    congty: ['Công ty TNHH MTV Thủy lợi', 'CÔNG TY CỔ PHẦN CẤP THOÁT NƯỚC', 'Ngân hàng Chính sách xã hội', 'Công ty TNHH MTV Khai thác công trình thủy lợi huyện X'],
    trungtam: ['Trung tâm Phát triển quỹ đất', 'Hạt Kiểm lâm', 'Vườn Quốc gia Cát Tiên', 'Quỹ Bảo vệ và Phát triển rừng'], khac: ['Đơn vị chưa rõ loại', ''] };
  for (const [group, names] of Object.entries(cases)) for (const name of names) assert.equal(ownerGroup(name), group, name);
  for (const group of Object.keys(cases)) assert.ok(OWNER_GROUP_LABEL[group], group);
});

test('trang Hồ sơ chủ đầu tư: nhãn chính là tên trên gói mới nhất, không phải tên dài nhất', () => {
  const pack = (name, day, more = {}) => ({ investorCode: 'vn3600000001', investorName: name, winningPrice: 1e9, bidCloseDate: day ? `${day}T09:00:00` : '', locations: [{ provName: 'Thành phố Đồng Nai' }], ...more });
  const [unit] = discoverInvestors([pack(LONG, '2025-03-01'), pack(SHORT, '2026-12-20'), pack(LONG, '2026-03-01')]);
  assert.deepEqual([unit.name, unit.names, unit.packages], [SHORT, [SHORT, LONG], 3]);
  // Một tên gặp lần đầu ở gói cũ rồi gặp lại ở gói mới nhất: tính theo gói mới nhất của tên đó.
  const [back] = discoverInvestors([pack(LONG, '2025-03-01'), pack(SHORT, '2026-03-01'), pack(LONG, '2026-12-20')]); assert.deepEqual([back.name, back.names], [LONG, [LONG, SHORT]]);
  // Không gói nào ghi ngày: giữ thứ tự e-GP trả về (mới trước), không còn chọn theo độ dài.
  assert.equal(discoverInvestors([pack(SHORT, ''), pack(LONG, '')])[0].name, SHORT);
  assert.equal(discoverInvestors([{ investorCode: 'vn1' }])[0].name, '(không rõ tên)');
});

/* ------------------------------------------------------------------ B. các hàm tính của lượt cập nhật --- */
const NOW = Date.UTC(2026, 11, 28, 5);          // 12:00 ngày 28/12/2026 giờ Việt Nam

test('các tháng phải đọc: từ 07/2025 tới tháng này theo giờ Việt Nam; tháng đã đọc thì bỏ, ba tháng gần nhất đọc lại sau nửa ngày, mới trước', () => {
  const all = scan.monthsSince(NOW); assert.deepEqual([all.length, all[0], all.at(-1)], [18, '2025-07', '2026-12']);
  assert.deepEqual(scan.monthsSince(Date.UTC(2026, 11, 31, 17)), [...all, '2027-01'], '00:00 ngày 01/01 giờ Việt Nam đã là tháng mới'); assert.deepEqual(scan.monthsSince(Date.UTC(2025, 5, 30)), []);
  assert.deepEqual(scan.monthsToRead(null, NOW), [...all].reverse());
  const hour = 3_600_000, at = (ago) => new Date(NOW - ago).toISOString(), place = { months: Object.fromEntries(all.map((month) => [month, { at: at(40 * 24 * hour), plans: 9 }])) };
  assert.deepEqual(scan.monthsToRead(place, NOW), ['2026-12', '2026-11', '2026-10']);
  place.months['2026-12'].at = at(hour); place.months['2026-11'].at = at(11 * hour); delete place.months['2025-09'];
  assert.deepEqual(scan.monthsToRead(place, NOW), ['2026-10', '2025-09']);
});

test('khoảng ngày của một tháng và các phần của nó; câu hỏi không lọc loại gói, đúng mã tỉnh, đúng khoảng ngày phê duyệt', () => {
  assert.deepEqual(scan.partsOf('2026-02', 1), [[1, 28]]); assert.deepEqual(scan.partsOf('2028-02', 3), [[1, 10], [11, 20], [21, 29]]); assert.deepEqual(scan.partsOf('2026-12', 6), [[1, 5], [6, 10], [11, 15], [16, 20], [21, 25], [26, 31]]);
  const range = scan.dayRange('2026-12', [1, 31]); assert.deepEqual([new Date(range.from).toISOString(), new Date(range.to).toISOString()], ['2026-11-30T17:00:00.000Z', '2026-12-31T16:59:59.999Z']);
  const task = scan.scanTask('2026-12', [11, 20], ['75', '713'], 3);
  assert.deepEqual([task.step, task.mode, task.month, task.part, task.grain, task.maxPages], ['units', 'khlcnt', '2026-12', [11, 20], 3, scan.MONTH_PAGES]);
  assert.deepEqual(task.query.filters.map((filter) => filter.fieldName), ['type', 'locations.provCode', 'bidCloseDate']); assert.deepEqual(task.query.filters[1].fieldValues, ['75', '713']);
  // Khoảng hỏi e-GP rộng hơn mỗi đầu một ngày (lib/khlcnt.js): các phần chồng mép nhau, không sót kế hoạch nào.
  assert.deepEqual([task.query.filters[2].from, task.query.filters[2].to], ['2026-12-10T00:00:00Z', '2026-12-21T23:59:59.999Z']); assert.equal(task.query.keyWord, undefined);
  assert.deepEqual([scan.finer(1), scan.finer(3), scan.finer(6)], [3, 6, 0]); assert.equal(scan.monthLabel('2025-07'), '07/2025');
});

test('tháng đông kế hoạch: chia đúng khoảng ngày vừa chạm trần, các phần còn lại của tháng giữ nguyên, tháng chưa hỏi dùng độ chia mới', () => {
  const blank = (task) => ({ status: 'WAIT', month: task.month, part: task.part });
  const queue = ['2026-12', '2026-11', '2026-10'].flatMap((month) => scan.monthTasks(month, ['75'])), rows = queue.map(blank);
  const first = scan.replan(queue, rows, 1, ['75'], 3, blank), parts = (list) => list.map((task) => `${task.month}:${task.part.join('-')}/${task.grain}`);
  assert.deepEqual(parts(first.queryBatch), ['2026-12:1-31/1', '2026-11:1-30/1', '2026-11:1-10/3', '2026-11:11-20/3', '2026-11:21-30/3', '2026-10:1-10/3', '2026-10:11-20/3', '2026-10:21-31/3']);
  assert.equal(first.steps.length, first.queryBatch.length); assert.deepEqual(first.steps.map((step) => step.month), first.queryBatch.map((task) => task.month));
  // Phần 11–20 lại chạm trần: chỉ chia phần đó làm hai, phần 21–30 vẫn chờ nguyên.
  const second = scan.replan(first.queryBatch, first.steps, 3, ['75'], 6, blank);
  assert.deepEqual(parts(second.queryBatch), ['2026-12:1-31/1', '2026-11:1-30/1', '2026-11:1-10/3', '2026-11:11-20/3', '2026-11:11-15/6', '2026-11:16-20/6', '2026-11:21-30/3',
    '2026-10:1-5/6', '2026-10:6-10/6', '2026-10:11-15/6', '2026-10:16-20/6', '2026-10:21-25/6', '2026-10:26-31/6']);
});

test('sổ các tháng đã đọc: ghi một tháng, đọc lại sổ hỏng thì bỏ phần hỏng; màn hình biết còn tháng nào', () => {
  let book = scan.closeMonth(null, 'dong nai', { name: 'Thành phố Đồng Nai', month: '2026-12', plans: 41, grain: 1, at: '2026-12-28T05:00:00.000Z' });
  book = scan.closeMonth(book, 'dong nai', { name: 'Thành phố Đồng Nai', month: '2026-11', plans: 1650, grain: 3, at: '2026-12-28T05:01:00.000Z' });
  book = scan.closeMonth(book, 'lam dong', { name: 'Tỉnh Lâm Đồng', month: '2026-12', plans: 7, grain: 1, at: '2026-12-28T05:02:00.000Z' });
  assert.deepEqual(book.places['dong nai'], { name: 'Thành phố Đồng Nai', grain: 3, at: '2026-12-28T05:01:00.000Z', months: { '2026-12': { at: '2026-12-28T05:00:00.000Z', plans: 41 }, '2026-11': { at: '2026-12-28T05:01:00.000Z', plans: 1650 } } });
  const view = scan.bookView(book, 'dong nai', NOW); assert.deepEqual([view.key, view.months, view.read, view.left.length, view.plans, view.from, view.due], ['dong nai', 18, 2, 16, 1691, '07/2025', 16]);
  assert.equal(view.leftText, '07/2025, 08/2025, 09/2025, 10/2025, 11/2025, 12/2025 và 10 tháng nữa');
  assert.deepEqual(scan.bookView(null, 'dong nai', NOW).read, 0);
  const broken = scan.safeOwnerBook({ schema: 1, places: { 'dong nai': { name: 'x', grain: 9, months: { '2026-12': { at: 'hỏng', plans: 3 }, '2026-13': { at: '2026-12-01T00:00:00Z' }, '2026-11': { at: '2026-12-01T00:00:00Z', plans: -4 } } }, 'Đồng Nai': { months: {} }, '': {}, rong: null } });
  assert.deepEqual(broken, { schema: 1, places: { 'dong nai': { name: 'x', grain: 1, months: { '2026-11': { at: '2026-12-01T00:00:00.000Z', plans: 0 } }, at: '' } } });
  for (const junk of [null, undefined, 'x', [], { schema: 2, places: { a: {} } }]) assert.deepEqual(scan.safeOwnerBook(junk), { schema: 1, places: {} });
});

test('hồ sơ làm chứng: tên nào đi với mã nấy; bản ghi thiếu mã hoặc không ghi tỉnh thì bỏ; mỗi (mã, tên) giữ hồ sơ mới nhất và cũ nhất', () => {
  const raw = (more) => ({ id: 'kh-1', type: 'es-plan-project-p', planNo: 'PL2600000001', planVersion: '00', name: 'Kế hoạch', bidName: ['Gói 1'], bidPrice: [1e9], investField: ['XL'], locations: [{ provCode: '75', provName: 'Thành phố Đồng Nai' }, { provCode: '75', provName: 'Thành phố Đồng Nai' }], decisionDate: '2026-05-01T09:00:00', publicDate: '2026-05-06T09:00:00', ...more });
  const modern = scan.witnessOf(raw({ investorName: SHORT, investorCode: CODE, procuringEntityCode: CODE }));
  assert.deepEqual([modern.investorCode, modern.investorName, modern.procuringEntityCode, modern.procuringEntityName], [CODE, SHORT, undefined, undefined]); assert.equal(modern.locations.length, 1); assert.match(modern.detailUrl, /^https:\/\/muasamcong\./);
  const older = scan.witnessOf(raw({ procuringEntityName: SHORT, procuringEntityCode: CODE })); assert.deepEqual([older.procuringEntityCode, older.procuringEntityName, older.investorCode], [CODE, SHORT, undefined]);
  const both = scan.witnessOf(raw({ investorName: 'Chủ đầu tư A', investorCode: 'vnz000000001', procuringEntityName: 'Bên mời thầu B', procuringEntityCode: 'vnz000000002' }));
  assert.deepEqual(seen([both]).map((entry) => [entry.name, entry.eGpCode]), [['Chủ đầu tư A', 'vnz000000001'], ['Bên mời thầu B', 'vnz000000002']]);
  for (const bad of [raw({ investorName: SHORT }), raw({ investorName: SHORT, investorCode: '3600000001' }), raw({ investorCode: CODE }), raw({ investorName: SHORT, investorCode: CODE, locations: [] }), raw({ investorName: SHORT, investorCode: CODE, planNo: '' }), null]) assert.equal(scan.witnessOf(bad), null);
  // Hồ sơ làm chứng đi được vào danh bạ, mang đúng ngày đăng.
  const [entry] = seen([modern]); assert.deepEqual([entry.name, entry.eGpCode, entry.lastRecordAt, entry.egpProof.reference], [SHORT, CODE, '2026-05-06', 'PL2600000001']);
  const bag = {}, at = (no, name, day) => scan.witnessOf(raw({ planNo: no, investorName: name, investorCode: CODE, publicDate: `${day}T09:00:00` }));
  for (const witness of [at('PL3', LONG, '2026-03-03'), at('PL5', LONG, '2026-05-05'), at('PL1', LONG, '2026-01-01'), at('PL4', LONG, '2026-04-04'), at('PL9', SHORT, '2026-09-09')]) scan.keepWitness(bag, witness);
  assert.deepEqual(scan.witnessRows(bag).map((witness) => witness.planNo), ['PL1', 'PL5', 'PL9']);
  // Chỉ có hai hồ sơ, hồ sơ sau mới hơn: hồ sơ đầu vẫn được giữ làm hồ sơ cũ nhất. Hai hồ sơ cùng ngày thì giữ một.
  const two = {}; for (const witness of [at('PL3', LONG, '2026-03-03'), at('PL5', LONG, '2026-05-05')]) scan.keepWitness(two, witness); assert.deepEqual(scan.witnessRows(two).map((witness) => witness.planNo), ['PL3', 'PL5']);
  const same = {}; for (const witness of [at('PL3', LONG, '2026-03-03'), at('PL4', LONG, '2026-03-03')]) scan.keepWitness(same, witness); assert.deepEqual(scan.witnessRows(same).map((witness) => witness.planNo), ['PL3']);
  const merged = one(mergeDirectoryObservations([], seen(scan.witnessRows(bag)))); assert.deepEqual([merged.name, merged.firstRecordAt, merged.lastRecordAt, merged.nameDays], [SHORT, '2026-01-01', '2026-09-09', [[SHORT, '2026-09-09'], [LONG, '2026-05-05']]]);
});

test('đếm đơn vị theo nhóm cho một tỉnh; câu tóm tắt ghi nhóm đông trước', () => {
  const other = (code, name, day, more = {}) => row(`PL-${code}`, name, day, { investorCode: code, ...more });
  const entries = mergeDirectoryObservations([], seen([row('PL9', SHORT, '2026-12-20'), row('PL5', LONG, '2026-03-02'), other('vnz000777002', 'Ủy ban nhân dân xã Tân Hội', '2026-06-06'), other('vnz000777009', 'Ủy ban nhân dân phường Tân Hội', '2026-06-07'),
    other('vnz000777003', 'Ban Quản lý dự án đầu tư xây dựng huyện Tân Hội', '2025-04-04'), other('vnz000777004', 'Sở Nông nghiệp và Môi trường An Bình', ''), other('vnz000777010', 'Ủy ban nhân dân xã Ngoài Tỉnh', '2026-06-06', { locations: [{ provCode: '68', provName: 'Tỉnh Lâm Đồng' }] })]));
  const count = scan.census(entries, 'Thành phố Đồng Nai');
  assert.deepEqual([count.total, count.active, count.stale, count.undated, count.renamed], [5, 3, 1, 1, 1]); assert.deepEqual([count.groups.xa, count.groups.congty, count.groups.ban, count.groups.so], [2, 1, 0, 0]);
  // Một mã có thêm một tên KHÔNG RÕ NGÀY: chưa đủ để nói là đã đổi tên.
  const vague = mergeDirectoryObservations([], seen([other('vnz000777031', 'Trung tâm Phát triển quỹ đất An Bình', '2026-05-05'), other('vnz000777031', 'Trung tâm Quỹ đất An Bình', '')]));
  assert.deepEqual([vague.length, vague[0].nameDays.length, scan.census(vague, 'Đồng Nai').renamed], [1, 2, 0]);
  assert.equal(scan.groupsText(count.groups), '2 xã, phường; 1 doanh nghiệp'); assert.equal(scan.census(entries, 'Lâm Đồng').total, 1); assert.equal(scan.census([], 'Đồng Nai').total, 0);
  assert.equal(scan.groupsText({ xa: 1200, ban: 14, so: 31, truong: 400, yte: 60, congty: 25, trungtam: 9, khac: 3 }, 3), '1.200 xã, phường; 400 trường học; 60 đơn vị y tế; 82 đơn vị loại khác');
  assert.equal(scan.groupsText({ ban: 2, khac: 5 }), '2 Ban quản lý dự án; 5 đơn vị loại khác'); assert.equal(scan.groupsText({}), '');
});

test('dòng "Cập nhật từ e-GP" ở đầu khung gợi ý: chưa đọc, đọc dở, đọc đủ, đang chạy, chưa chọn tỉnh', () => {
  assert.equal(scanProvince('Thành phố Đồng Nai'), 'Thành phố Đồng Nai'); assert.equal(scanProvince(' Đồng Nai ; '), 'Đồng Nai'); assert.equal(scanProvince('Đồng Nai, Lâm Đồng'), ''); assert.equal(scanProvince(''), '');
  assert.deepEqual(scanSummary(null, ''), { text: 'Chọn một tỉnh/thành để cập nhật chủ đầu tư của tỉnh đó từ e-GP.', button: '' }); assert.match(scanSummary(null, '', 'Đồng Nai, Lâm Đồng').text, /^Mỗi lần cập nhật chủ đầu tư của một tỉnh/);
  const place = (more) => ({ key: 'dong nai', months: 18, read: 0, left: [], leftText: '', at: '', from: '07/2025', plans: 0, due: 18, ...more });
  const none = scanSummary({ place: place({ left: scan.monthsSince(NOW) }), census: { total: 3, active: 0 } }, 'Đồng Nai');
  assert.equal(none.button, 'Cập nhật từ e-GP'); assert.match(none.text, /^Danh sách này hiện chỉ có các Ban quản lý dự án soạn sẵn và 3 đơn vị máy đã gặp khi tra cứu\. .*ở Đồng Nai.*từ 07\/2025 tới nay\. Tỉnh nhiều hồ sơ có thể mất hơn mười phút; trong lúc đó vẫn làm việc khác được\.$/);
  const half = scanSummary({ place: place({ read: 11, left: ['2025-07'], leftText: '07/2025' }), census: { total: 900, active: 880, renamed: 12, text: '95 UBND xã' } }, 'Đồng Nai');
  assert.deepEqual(half, { text: 'Đã đọc e-GP 11/18 tháng kể từ 07/2025: 880 đơn vị có hồ sơ từ 07/2025 (95 UBND xã), trong đó 12 đơn vị đã đổi tên. Còn 1 tháng chưa đọc (07/2025).', button: 'Đọc tiếp' });
  const full = scanSummary({ place: place({ read: 18, at: '2026-12-27T18:30:00.000Z', due: 0 }), census: { total: 1300, active: 1240, renamed: 0, text: '' } }, 'Đồng Nai');
  assert.deepEqual(full, { text: 'Đã cập nhật từ e-GP ngày 28/12/2026, đủ 18 tháng kể từ 07/2025: 1.240 đơn vị có hồ sơ từ 07/2025.', button: '' });
  assert.equal(scanSummary({ place: place({ read: 18, due: 3 }), census: null }, 'Đồng Nai').button, 'Cập nhật');
  assert.deepEqual(scanSummary({ running: { key: 'dong nai', province: 'Thành phố Đồng Nai' }, place: place({}) }, 'Đồng Nai'), { text: 'Đang cập nhật chủ đầu tư từ e-GP…', button: '' });
  assert.match(scanSummary({ running: { key: 'lam dong', province: 'Tỉnh Lâm Đồng' }, place: place({}) }, 'Đồng Nai').text, /^Đang cập nhật chủ đầu tư ở Tỉnh Lâm Đồng; xong mới cập nhật được tỉnh khác\.$/);
});

/* ------------------------------------------------------------------ C. chạy nguyên phần nền --- */
const open = async ({ data = createGoiY({ owners: true }), initial = {}, ...rest } = {}) => ({ data, h: await background({ search: (query) => data.search(query), initial: { settings: { readOnlyMode: false }, ...initial }, ...rest }) });
/** Một lượt cập nhật hỏi e-GP vài chục câu. Máy CI chậm gấp ba máy phát triển, nên hạn chờ ở các bài này rộng hơn hạn 8 giây mặc định của khung thử. */
const SLOW_WAIT = 45_000;
/** Sổ đã ghi sẵn mọi tháng là vừa đọc xong, trừ các tháng nêu tên: bài nào chỉ cần xem vài tháng thì khỏi bắt e-GP giả trả lời đủ mười mấy tháng. */
const bookWithout = (...left) => ({ ownerScanBook: { schema: 1, places: { 'dong nai': { name: 'Thành phố Đồng Nai', grain: 1, at: new Date().toISOString(),
  months: Object.fromEntries(scan.monthsSince(Date.now()).filter((month) => !left.includes(month)).map((month) => [month, { at: new Date().toISOString(), plans: 0 }])) } } } });
/** Bấm Cập nhật rồi chờ lượt đó xong (kết quả đang xem, nếu có, đã được trả lại chỗ cũ). */
const update = async (h, province = 'Đồng Nai') => {
  const reply = await h.send('OWNER_SCAN_START', { province }); assert.equal(reply.ok, true, reply.message);
  if (!reply.nothing) await h.wait(() => h.state.discover?.id !== reply.id && !h.state.discoverKept, 'cập nhật chủ đầu tư xong', SLOW_WAIT);
  return { reply, state: await h.send('OWNER_SCAN_STATE', { province }) };
};
const monthOfCall = (call) => call.query.filters.find((filter) => filter.fieldName === 'bidCloseDate').from.slice(0, 7);
const scans = (h) => h.calls.dispatched.filter((call) => call.query.filters.some((filter) => filter.fieldName === 'bidCloseDate') && !call.query.keyWord);
const suggest = async (h, query = '', province = 'Đồng Nai') => (await h.send('INVESTOR_DIRECTORY', { province, query, limit: 40 }));
const MONTHS = scan.monthsSince(Date.now());

test('cập nhật chủ đầu tư ở Đồng Nai: đọc từng tháng từ 07/2025, mới trước; đủ xã phường, Ban, sở ngành, công ty; công ty đổi tên hiện tên mới; kết quả đang xem vẫn nguyên', async () => {
  const { h, data } = await open();
  const first = await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 0 }); assert.equal(first.ok, true, first.message); await h.settled();
  const before = JSON.stringify([h.job.id, h.data]), early = await h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' });
  assert.deepEqual([early.running, early.place.read, early.place.months, early.place.due, early.report], [null, 0, MONTHS.length, MONTHS.length, null]);
  const { reply, state } = await update(h);
  assert.equal(JSON.stringify([h.job.id, h.data]), before, 'danh sách đang xem ở trang Tìm theo từ gợi ý không bị thay');
  // Lượt tìm do người dùng bấm thì đưa tab e-GP lên trước; lượt cập nhật chạy ở tab nền, không giật người dùng khỏi trang đang xem.
  assert.deepEqual(h.calls.acquired, [true, false]);
  // Mỗi tháng một câu hỏi, mới trước, chỉ mã tỉnh Đồng Nai, không lọc loại gói, không từ khoá.
  const calls = scans(h).filter((call) => call.id === reply.id); assert.equal(calls.length, MONTHS.length);
  assert.deepEqual(calls.map((call) => call.query.filters.map((filter) => filter.fieldName).join()), Array(MONTHS.length).fill('type,locations.provCode,bidCloseDate'));
  assert.deepEqual(calls.map((call) => call.query.filters[1].fieldValues), Array(MONTHS.length).fill(['75'])); assert.deepEqual(calls.map((call) => call.maxPages), Array(MONTHS.length).fill(scan.MONTH_PAGES));
  // Câu hỏi của tháng 12 bắt đầu từ ngày 30/11 (rộng hơn một ngày), nên tháng ghi trong câu hỏi là tháng liền trước.
  assert.equal(monthOfCall(calls[0]), MONTHS.at(-2)); assert.ok(calls.every((call, i) => i === 0 || monthOfCall(call) < monthOfCall(calls[i - 1])), 'mới trước, cũ sau');
  // Sổ: đủ mọi tháng. Báo cáo: đủ, có số đơn vị mới.
  const real = data.plans.filter((plan) => plan.locations[0].provCode === '75' && plan.bidCloseDate >= '2025-07-01' && (plan.investorCode || plan.procuringEntityCode)), codes = new Set(real.map((plan) => plan.investorCode || plan.procuringEntityCode));
  assert.deepEqual([state.running, state.place.read, state.place.left, state.place.due], [null, MONTHS.length, [], 0]); assert.equal(state.place.plans, real.length + 1, 'kể cả kế hoạch không ghi mã đơn vị');
  assert.deepEqual([state.report.ok, state.report.left, state.report.added, state.report.stopped], [true, [], codes.size, false]);
  assert.equal(state.report.message, `Đã đọc ${real.length + 1} kế hoạch của ${MONTHS.length}/${MONTHS.length} tháng cần đọc ở Thành phố Đồng Nai: thêm ${codes.size} đơn vị mới vào danh sách gợi ý.`);
  assert.deepEqual([state.census.total, state.census.active, state.census.stale, state.census.renamed], [codes.size, codes.size, 0, 1]); assert.deepEqual([state.census.groups.xa, state.census.groups.ban, state.census.groups.so, state.census.groups.huyen, state.census.groups.congty], [13, 2, 2, 1, 1]);
  // Danh sách gợi ý: công ty mang tên MỚI, gõ tên cũ vẫn ra, kèm "trước đây".
  const company = (await suggest(h, 'khai thác công trình thủy lợi')).entries.filter((entry) => entry.status === 'observed');
  assert.deepEqual(company.map((entry) => [entry.name, entry.eGpCode, entry.aliases]), [[data.units.now, data.codeOf(data.units.old), [data.units.old]]]);
  assert.match(company[0].evidenceLabel, new RegExp(`^Tên và mã theo hồ sơ e-GP · hồ sơ gần nhất \\d\\d/\\d{4} · trước đây: ${data.units.old} · chưa xác nhận tình trạng pháp lý hiện tại$`));
  const names = (await suggest(h)).entries.map((entry) => entry.name);
  for (const unit of [data.units.ward, data.units.board, data.units.office, data.units.branch, data.units.commune(1), data.units.commune(12), data.units.land]) assert.ok(names.includes(unit), unit);
  assert.equal(names.at(-1), data.units.room, 'đơn vị còn mang tên cấp huyện nằm cuối'); assert.ok(!names.includes(data.units.district), 'Ban của huyện chỉ có hồ sơ trước 07/2025: lượt này không đọc tới');
  assert.ok(!names.includes(data.units.outside)); assert.equal((await suggest(h, '', 'Lâm Đồng')).entries.some((entry) => entry.name === data.units.ward), false);
});

test('bấm Cập nhật lần nữa: vừa đọc xong thì không hỏi lại e-GP; quá nửa ngày thì chỉ đọc lại ba tháng gần nhất; công ty vừa đổi tên được báo là đổi tên', async () => {
  const { h, data } = await open(), { reply } = await update(h), asked = scans(h).length;
  const again = await h.send('OWNER_SCAN_START', { province: 'Thành phố Đồng Nai' });
  assert.deepEqual([again.ok, again.nothing, again.upToDate], [true, true, true]); assert.match(again.message, new RegExp(`^Đã đọc đủ ${MONTHS.length} tháng kể từ 07/2025 ở Thành phố Đồng Nai`)); assert.equal(scans(h).length, asked);
  // Mười ba giờ sau, e-GP có thêm một kế hoạch của công ty dưới một tên mới nữa.
  const book = h.state.ownerScanBook; for (const row of Object.values(book.places['dong nai'].months)) row.at = new Date(Date.parse(row.at) - 13 * 3_600_000).toISOString(); h.set({ ownerScanBook: book });
  const newest = structuredClone(data.plans.find((plan) => plan.investorName === data.units.now)), today = new Date(Date.now() - 2 * 86_400_000).toISOString().slice(0, 10);
  data.plans.push({ ...newest, id: 'moi-nhat', planNo: 'PL2600799999', planNoStand: 'PL2600799999-00', investorName: 'Công ty Cổ phần Thủy lợi Miền Đông', decisionDate: `${today}T09:00:00`, bidCloseDate: `${today}T09:00:00`, publicDate: `${today}T10:00:00` });
  const { reply: third, state } = await update(h); assert.notEqual(third.id, reply.id);
  const calls = scans(h).filter((call) => call.id === third.id); assert.equal(calls.length, 3, 'chỉ ba tháng gần nhất');
  assert.deepEqual([state.report.ok, state.report.months, state.report.added, state.report.renamed], [true, 3, 0, 1]); assert.match(state.report.message, /3\/3 tháng cần đọc ở Thành phố Đồng Nai: không có đơn vị nào mới, 1 đơn vị đổi sang tên mới hơn\.$/);
  const [company] = (await suggest(h, 'thủy lợi miền đông')).entries.filter((entry) => entry.eGpCode === data.codeOf(data.units.old));
  assert.equal(company.name, 'Công ty Cổ phần Thủy lợi Miền Đông'); assert.deepEqual(company.aliases, [data.units.old, data.units.now]);
});

test('rớt mạng ở một tháng: các tháng khác vẫn ghi sổ, báo rõ còn tháng nào; lần sau chỉ đọc tháng còn thiếu', async () => {
  let broken = true; const bad = MONTHS[4], { h } = await open({ fail: (payload) => (broken && payload.query.filters.some((filter) => filter.fieldName === 'bidCloseDate' && filter.to.startsWith(`${nextMonth(bad)}-01`)) ? 'Mạng rớt.' : '') });
  const { state } = await update(h);
  assert.deepEqual([state.report.ok, state.report.left, state.place.read, state.place.left], [false, [bad], MONTHS.length - 1, [bad]]);
  assert.match(state.report.message, new RegExp(`${MONTHS.length - 1}/${MONTHS.length} tháng cần đọc.* Còn 1 tháng chưa đọc hết \\(${scan.monthLabel(bad)}\\)\\. .*Bấm Cập nhật lần nữa để đọc tiếp\\.$`));
  assert.equal(scanSummary(state, 'Đồng Nai').button, 'Đọc tiếp');
  broken = false; const { reply, state: after } = await update(h); assert.equal(scans(h).filter((call) => call.id === reply.id).length, 1, 'chỉ hỏi lại tháng còn thiếu');
  assert.deepEqual([after.report.ok, after.place.read, after.place.left], [true, MONTHS.length, []]);
});
function nextMonth(month) { const [year, at] = month.split('-').map(Number); return at === 12 ? `${year + 1}-01` : `${year}-${String(at + 1).padStart(2, '0')}`; }

test('đọc xong một tháng mà không ghi được vào danh bạ (đĩa đầy): tháng đó chưa tính là đã đọc, lần sau đọc lại', async () => {
  const { h } = await open(), local = h.chrome.storage.local, set = local.set.bind(local); let full = true;
  // Chỉ lần ghi có đơn vị mới là hỏng; lần ghi sổ rỗng lúc mới cài thì vẫn được.
  local.set = async (patch) => { if (full && patch.organizationDirectoryObservations?.entries?.length) throw Error('Không ghi được: đĩa đầy.'); return set(patch); };
  const { state } = await update(h);
  // Tháng nào có kế hoạch thì phải ghi danh bạ, nên đều hỏng; tháng không có kế hoạch nào thì không có gì để ghi.
  assert.equal(state.report.ok, false); assert.ok(state.report.left.length >= MONTHS.length - 2, `còn ${state.report.left.length} tháng`); assert.deepEqual(state.place.left, state.report.left); assert.equal((await suggest(h)).coverage.observedCount, 0);
  assert.match(state.report.message, /Có tháng đọc được nhưng không ghi được vào danh bạ trên máy \(bộ nhớ của trình duyệt đầy hoặc bị chặn\)\. Bấm Cập nhật lần nữa để đọc tiếp\.$/);
  full = false; const { reply, state: after } = await update(h); assert.equal(scans(h).filter((call) => call.id === reply.id).length, state.report.left.length, 'đọc lại đúng các tháng chưa ghi được');
  assert.deepEqual([after.report.ok, after.place.left], [true, []]); assert.ok((await suggest(h)).coverage.observedCount >= 20);
});

test('tháng có nhiều kế hoạch hơn một câu hỏi đọc được: tự chia ba phần, đọc hết, nhớ độ chia cho các tháng sau và cho lần sau', async () => {
  // Sáu tháng còn phải đọc, tháng 03/2026 có 1.600 kế hoạch; các tháng khác sổ đã ghi là vừa đọc.
  const todo = ['2026-06', '2026-05', '2026-04', '2026-03', '2026-02', '2026-01'];
  const { h, data } = await open({ data: createGoiY({ owners: { bulk: ['2026-03', 1600] } }), initial: bookWithout(...todo) }), { reply, state } = await update(h);
  const calls = scans(h).filter((call) => call.id === reply.id), newer = todo.indexOf('2026-03'), older = todo.length - 1 - newer;
  // Các tháng mới hơn 03/2026: mỗi tháng một câu. Tháng 3: một câu chạm trần rồi ba câu chia nhỏ. Các tháng cũ hơn: mỗi tháng ba câu.
  assert.equal(calls.length, newer + 1 + 3 + older * 3); assert.deepEqual(calls.slice(0, newer + 1).map(monthOfCall), ['2026-05', '2026-04', '2026-03', '2026-02'], 'mới trước; câu hỏi rộng hơn một ngày nên ghi tháng liền trước');
  assert.deepEqual([state.report.ok, state.report.left, state.report.months, state.place.read], [true, [], todo.length, MONTHS.length]);
  const march = h.state.ownerScanBook.places['dong nai']; assert.equal(march.grain, 3); assert.equal(march.months['2026-03'].plans, data.plans.filter((plan) => plan.bidCloseDate.startsWith('2026-03') && plan.locations[0].provCode === '75').length, 'không đếm trùng phần đã đọc trước khi chia');
  for (let n = 1; n <= 30; n++) assert.ok((await suggest(h, `Đông Dân ${n}`)).entries.some((entry) => entry.name === data.units.crowd(n)), `xã Đông Dân ${n}`);
  // Mười ba giờ sau bấm Cập nhật: ba tháng gần nhất đọc lại, mỗi tháng chia ba ngay từ đầu vì sổ đã nhớ tỉnh này đông kế hoạch.
  const book = h.state.ownerScanBook; for (const row of Object.values(book.places['dong nai'].months)) row.at = new Date(Date.parse(row.at) - 13 * 3_600_000).toISOString(); h.set({ ownerScanBook: book });
  const { reply: next, state: later } = await update(h), again = scans(h).filter((call) => call.id === next.id);
  assert.equal(again.length, 9, 'ba tháng, mỗi tháng ba phần'); assert.deepEqual([later.report.ok, later.report.months, h.state.ownerScanBook.places['dong nai'].grain], [true, 3, 3]);
});

test('một ngày có nhiều kế hoạch hơn một câu hỏi đọc được, chia nhỏ mấy cũng không hết: tháng đó ghi là chưa đọc hết, không coi là đủ', async () => {
  // Hai tháng còn phải đọc: 07/2026 có một ngày 1.600 kế hoạch, 06/2026 bình thường.
  const { h, data } = await open({ data: createGoiY({ owners: { crowd: ['2026-07-15', 1600] } }), initial: bookWithout('2026-07', '2026-06') }), { reply, state } = await update(h);
  // 07/2026: cả tháng, rồi ba phần, rồi phần 11–20 thành hai phần năm ngày (phần 11–15 vẫn chạm trần). 06/2026 dùng luôn độ chia sáu.
  assert.equal(scans(h).filter((call) => call.id === reply.id).length, 1 + 3 + 2 + 6);
  assert.deepEqual([state.report.ok, state.report.left, state.report.months, state.place.left], [false, ['2026-07'], 2, ['2026-07']]); assert.equal(state.place.read, MONTHS.length - 1);
  assert.match(state.report.message, /của 1\/2 tháng cần đọc ở Thành phố Đồng Nai: .* Còn 1 tháng chưa đọc hết \(07\/2026\)\./); assert.equal(h.state.ownerScanBook.places['dong nai'].grain, 6);
  // Phần đã đọc được của tháng đó vẫn vào danh bạ.
  assert.ok((await suggest(h, 'Đông Dân 31')).entries.some((entry) => entry.name === data.units.crowd(31)));
});

test('đang cập nhật mà bấm tra cứu ở trang khác: lượt cập nhật nhường ngay, tháng đã đọc vẫn giữ, lượt tra chạy được; bấm Cập nhật lại thì đọc tiếp', async () => {
  for (const [type, payload, ran] of [['DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 0 }, (h) => h.state.discover?.criteria?.words === 'hồ chứa'], ['PLAN_LOOKUP', { province: 'Lâm Đồng' }, (h) => Boolean(h.state.planLookup)]]) {
    let hold = true; const stuck = MONTHS.at(-4), { h } = await open({ hold: (payload) => hold && payload.query.filters.some((filter) => filter.fieldName === 'bidCloseDate' && filter.to.startsWith(`${nextMonth(stuck)}-01`) && !payload.query.keyWord && payload.query.filters.length === 3) });
    const started = await h.send('OWNER_SCAN_START', { province: 'Đồng Nai' }); assert.equal(started.ok, true);
    await h.wait(() => h.state.discover?.id === started.id && h.state.discover.qi === 3, 'tháng thứ tư đang treo', SLOW_WAIT);
    const running = (await h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' })).running; assert.deepEqual([running.id, running.step, running.steps, running.key], [started.id, 4, MONTHS.length, 'dong nai']); assert.match(running.message, new RegExp(`^Đang đọc kế hoạch phê duyệt tháng ${scan.monthLabel(stuck)} ở Thành phố Đồng Nai \\(bước 4/${MONTHS.length}\\)…$`));
    hold = false; const reply = await h.send(type, payload); assert.equal(reply.ok, true, `${type}: ${reply.message}`);
    await h.wait(() => ran(h), `${type} chạy được`, SLOW_WAIT);
    const state = await h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' });
    assert.equal(state.running, null); assert.deepEqual([state.report.ok, state.report.yielded, state.report.stopped, state.place.read], [false, true, true, 3], type); assert.equal(state.report.left.length, MONTHS.length - 3);
    assert.match(state.report.message, /Lượt cập nhật đã nhường cho lượt tra anh vừa bấm; bấm Cập nhật lần nữa để đọc tiếp\.$/);
    if (type === 'DISCOVER_START') await h.settled(); else await h.send('CANCEL_PLAN_LOOKUP');
    const { reply: more, state: after } = await update(h); assert.equal(scans(h).filter((call) => call.id === more.id).length, MONTHS.length - 3, 'chỉ đọc các tháng còn lại'); assert.deepEqual([after.report.ok, after.place.read], [true, MONTHS.length]);
  }
});

test('bấm Dừng: lượt cập nhật dừng, các kế hoạch đã đọc của tháng dở vẫn vào danh bạ, tháng dở chưa tính là đã đọc', async () => {
  let hold = true; const { h, data } = await open({ data: createGoiY({ owners: { bulk: [MONTHS.at(-2), 120] } }), hold: (payload, index) => hold && payload.queryIndex === 1 });
  const started = await h.send('OWNER_SCAN_START', { province: 'Đồng Nai' }); await h.wait(() => h.state.discover?.id === started.id && h.state.discover.qi === 1, 'tháng thứ hai đang treo');
  // Tháng thứ hai về được hai trang rồi người dùng bấm Dừng.
  const call = h.calls.dispatched.find((one) => one.id === started.id && one.queryIndex === 1), rows = data.search(call.query), base = { planId: started.id, mode: 'khlcnt', queryIndex: 1, totalElements: rows.length, totalPages: Math.ceil(rows.length / 50) };
  for (const page of [0, 1]) assert.equal((await h.send('KQLCNT_RESULTS', { ...base, pageIndex: page, records: rows.slice(page * 50, page * 50 + 50) }, call.tabId)).ok, true);
  const stopped = await h.send('OWNER_SCAN_STOP'); assert.equal(stopped.ok, true); hold = false;
  await h.wait(() => h.state.discover?.id !== started.id, 'lượt đã dừng', SLOW_WAIT); const state = await h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' });
  assert.deepEqual([state.running, state.report.stopped, state.report.yielded, state.report.ok, state.place.read], [null, true, false, false, 1]); assert.match(state.report.message, /Đã dừng theo yêu cầu; bấm Cập nhật lần nữa để đọc tiếp\.$/);
  const met = new Set(rows.slice(0, 100).map((plan) => plan.investorName)), names = new Set((await suggest(h, 'Đông Dân')).entries.map((entry) => entry.name)); assert.ok(met.size >= 20);
  for (const name of met) if (/Đông Dân/.test(name)) assert.ok(names.has(name), name);
  assert.deepEqual((await h.send('OWNER_SCAN_STOP')), { ok: true, stopped: [], message: 'Không có lượt cập nhật chủ đầu tư nào đang chạy.' });
});

test('các chốt chặn: chưa chọn tỉnh, nhiều tỉnh, tỉnh lạ, tên tỉnh cũ, đang chỉ xem, đang cập nhật tỉnh khác, đang có lượt tra của người dùng', async () => {
  let hold = true; const { h } = await open({ hold: () => hold });
  assert.deepEqual(await h.send('OWNER_SCAN_START', {}), { ok: false, field: 'province', message: 'Chọn một tỉnh/thành trước khi cập nhật chủ đầu tư từ e-GP.' });
  assert.match((await h.send('OWNER_SCAN_START', { province: 'Đồng Nai; Lâm Đồng' })).message, /^Mỗi lần cập nhật chủ đầu tư của một tỉnh\/thành/);
  assert.match((await h.send('OWNER_SCAN_START', { province: 'Xứ Sở Thần Tiên' })).message, /^Không nhận ra tỉnh\/thành “Xứ Sở Thần Tiên”/);
  assert.equal(h.calls.dispatched.length, 0);
  // Tên tỉnh cũ: đọc tỉnh đã nhận sáp nhập.
  const old = await h.send('OWNER_SCAN_START', { province: 'Bình Phước' }); assert.equal(old.ok, true, old.message); assert.equal(h.state.discover.criteria.units.province, 'Thành phố Đồng Nai');
  assert.deepEqual(await h.send('OWNER_SCAN_START', { province: 'Đồng Nai' }), { ok: true, id: old.id, already: true });
  assert.deepEqual(await h.send('OWNER_SCAN_START', { province: 'Lâm Đồng' }), { ok: false, busy: true, message: 'Đang cập nhật chủ đầu tư ở Thành phố Đồng Nai. Chờ xong hoặc bấm Dừng rồi cập nhật tỉnh khác.' });
  await h.send('OWNER_SCAN_STOP'); await h.wait(() => h.state.discover?.id !== old.id, 'đã dừng');
  // Người dùng đang tìm theo từ gợi ý: lượt cập nhật không chen ngang.
  const search = await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 0 }); assert.equal(search.ok, true);
  assert.deepEqual(await h.send('OWNER_SCAN_START', { province: 'Đồng Nai' }), { ok: false, busy: true, message: 'Đang có một lượt tra khác chạy. Chờ xong hoặc bấm Dừng rồi tìm lại.' }); assert.equal(h.state.discover.id, search.id);
  hold = false; await h.send('CANCEL_DISCOVER');
  // Đang khoá chỉnh sửa và tự động hoá: không mở e-GP.
  const locked = await open({ initial: { settings: { readOnlyMode: true } } }), refused = await locked.h.send('OWNER_SCAN_START', { province: 'Đồng Nai' });
  assert.equal(refused.ok, false); assert.equal(locked.h.calls.dispatched.length, 0); assert.equal((await locked.h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' })).ok, true, 'xem tình trạng thì vẫn được');
});

test('trang Tìm theo từ gợi ý không mở được lượt cập nhật: gửi kèm `units` thì vẫn là một lượt tìm thường', async () => {
  const { h } = await open(), reply = await h.send('DISCOVER_START', { words: 'hồ chứa', province: 'Lâm Đồng', category: 'XL', days: 0, units: { province: 'Đồng Nai' } }); assert.equal(reply.ok, true, reply.message);
  await h.settled(); assert.equal(h.job.criteria.units, undefined); assert.deepEqual(h.job.criteria.phrases, ['hồ chứa']); assert.equal(h.job.aside, undefined); assert.equal(scans(h).length, 0);
  assert.equal((await h.send('OWNER_SCAN_STATE', { province: 'Đồng Nai' })).place.read, 0);
});

test('bộ săn đang chạy ngầm mà người dùng bấm Cập nhật: bộ săn nhường rồi tự chạy lại, lượt cập nhật chạy được', async () => {
  let block = false; const { h } = await open({ hold: (payload) => block && Boolean(payload.query.keyWord) });
  await h.send('SAVE_HUNT', { name: 'Kè', kind: 'words', enabled: true, telegram: false, times: ['06:30'], criteria: { keyword: 'kè', province: 'Lâm Đồng', category: 'XL', days: 365 } });
  block = true; await h.send('RUN_HUNT', { id: h.state.hunts[0].id }); await h.wait(() => h.job?.aside?.kind === 'hunt', 'bộ săn chiếm lượt'); block = false;
  const { state } = await update(h);
  assert.deepEqual([state.report.ok, state.place.read], [true, MONTHS.length]);
  assert.equal(h.state.hunts[0].lastStatus, 'QUEUED'); assert.match(h.state.hunts[0].lastMessage, /^Đã nhường cho lượt tìm bạn vừa bấm/); assert.ok([...h.alarms.keys()].some((name) => name.startsWith('gscb-hunt-wait:')), 'bộ săn được hẹn chạy lại');
});

test('dữ liệu của bản trước: đơn vị đang mang tên cũ (do thứ tự nạp) được sửa thành tên mới ngay ở lượt cập nhật đầu tiên', async () => {
  const data = createGoiY({ owners: true }), plans = data.plans.filter((plan) => plan.investorCode === data.codeOf(data.units.old)).map((plan) => scan.witnessOf(plan));
  // Bản 4.35.0 trở về trước: mỗi mã một dòng, tên là tên của hồ sơ nạp sau cùng (hồ sơ cũ nhất), không có ngày theo từng tên.
  const oldest = plans.sort((a, b) => a.publicDate.localeCompare(b.publicDate))[0], [fresh] = observationsFromRows([oldest], { provinces: [{ code: '75', name: 'Thành phố Đồng Nai' }] }, '2026-12-20T00:00:00.000Z');
  const { nameDays, firstRecordAt, lastRecordAt, group, ...legacy } = fresh; legacy.aliases = [data.units.now]; legacy.evidenceLabel = 'Mã e-GP trong hồ sơ tại tỉnh · chưa xác nhận tình trạng pháp lý hiện tại'; delete legacy.egpProof.recordDate;
  const { h } = await open({ data, initial: { organizationDirectoryObservations: { schema: 1, entries: [legacy] } } });
  const before = (await suggest(h, 'thủy lợi miền đông')).entries.find((entry) => entry.eGpCode === legacy.eGpCode); assert.equal(before.name, data.units.old, 'trước khi cập nhật vẫn là tên cũ');
  const { state } = await update(h); assert.equal(state.report.renamed, 1); assert.match(state.report.message, /1 đơn vị đổi sang tên mới hơn\.$/);
  const after = (await suggest(h, 'thủy lợi miền đông')).entries.find((entry) => entry.eGpCode === legacy.eGpCode);
  assert.equal(after.name, data.units.now); assert.deepEqual(after.aliases, [data.units.old]); assert.match(after.evidenceLabel, new RegExp(`trước đây: ${data.units.old} ·`));
});
