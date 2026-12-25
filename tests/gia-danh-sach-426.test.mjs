/* ============================================================================
 *  4.26.0 — GIÁ NGAY TỪ DANH SÁCH KẾ HOẠCH, ô "Có gói từ … tỷ"
 *
 *  Bản ghi danh sách e-GP thật (PL2600333000, chụp 05/10/2026) mang đủ sáu giá của sáu gói, chỉ không nói giá nào của gói nào.
 *  Phần mềm dùng nó cho hai việc không cần biết điều đó: tổng / gói lớn nhất, và loại kế hoạch chắc chắn không có gói đủ lớn mà
 *  khỏi mở trang chi tiết. Mới có MỘT mẫu thật nên mỗi lần mở trang chi tiết đều đối chiếu lại; lệch thì thôi dùng để loại.
 * ========================================================================== */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeKhlcntPlan, buildKhlcntDetailUrl, applyKhlcntPackageDetail, listPriceGate, listPriceTrusted, planPriceFacts, classifyPlansByCriteria, isUnreadKhlcntPlan, summarizeKhlcnt } from '../GiaoSuCuiBap/lib/khlcnt.js';
import { background } from './nen-gia-426.mjs';

const fixture = JSON.parse(fs.readFileSync(new URL('./fixtures/egp-plan-detail-PL2600333000-20261005.json', import.meta.url), 'utf8').replace(/^\uFEFF/, ''));
const clone = (value) => structuredClone(value), BILLION = 1e9;
const REAL = fixture.searchRow, TOTAL = 755279980854, LARGEST = 744649682068;
/** Kế hoạch thứ `i` nhân từ bản ghi thật: đổi mã, đổi giá trong danh sách; `prices` = null là để nguyên giá thật. */
const id = (i) => `ke-hoach-${i}`, no = (i) => `PL26004${String(10000 + i).slice(-5)}`;
const row = (i, prices = null) => ({ ...clone(REAL), id: id(i), planNo: no(i), planNoStand: `${no(i)}-00`, publicDate: '2026-12-01T09:00:00', decisionDate: '2026-12-01T08:00:00', bidCloseDate: '2026-12-01T08:00:00', ...(prices ? { bidPrice: prices } : {}) });
/** Trang chi tiết của kế hoạch thứ `i`: đúng tên, đúng giá thật; `price` đổi giá của gói xây lắp. */
const receipt = (i, price = LARGEST) => { const data = clone(fixture.data); return { url: buildKhlcntDetailUrl({ id: id(i), planNo: no(i) }), status: 200, header: { ...data.bidPoBidpPlanProjectDetailView, id: id(i), planNo: no(i), decisionDate: '2026-12-01T08:00:00' },
  packages: data.bidpPlanDetailToProjectList.map((pack, k) => ({ ...pack, id: `${id(i)}-${k}`, bidNo: `BP${i}-${k}`, idPlan: id(i), planNo: no(i), ...(Number(pack.bidPrice) === LARGEST ? { bidPrice: price, bidEstimatePrice: price } : {}) })) }; };
const plan = (i, prices) => normalizeKhlcntPlan(row(i, prices));
const SMALL = [900e6, 800e6, 40e6, 30e6, 20e6, 10e6];

test('bản ghi thật: tổng giá và gói lớn nhất có ngay khi danh sách về, bằng đúng bảng chi tiết', () => {
  const list = normalizeKhlcntPlan(clone(REAL));
  assert.deepEqual([list.listPrice.count, list.listPrice.total, list.listPrice.max], [6, TOTAL, LARGEST]);
  assert.deepEqual(planPriceFacts(list), { source: 'list', total: TOTAL, max: LARGEST, count: 6 });
  assert.ok(list.packages.every((pack) => pack.price === null || pack.price === undefined || pack.priceBindingPending), 'không gói nào bị gán giá theo thứ tự trong danh sách');
  const read = applyKhlcntPackageDetail(plan(1), receipt(1));
  assert.equal(read.ok, true, read.message); assert.equal(read.listPriceCheck, 'same');
  assert.deepEqual([planPriceFacts(read.plan).source, planPriceFacts(read.plan).total, planPriceFacts(read.plan).max], ['detail', TOTAL, LARGEST]);
  assert.equal(applyKhlcntPackageDetail(plan(1), receipt(1, 100 * BILLION)).listPriceCheck, 'different');
  const sum = summarizeKhlcnt([plan(1), plan(2, SMALL)]);
  assert.deepEqual([sum.listPriced, sum.listTotal, sum.listMax], [2, TOTAL + 1800e6, LARGEST]);
});

test('danh sách giá không trọn vẹn thì coi như không có: thiếu giá, giá lạ, số giá khác số gói', () => {
  for (const [prices, why] of [[[1e9, 2e9], 'ít giá hơn số gói'], [[1e9, 2e9, 3e9, 4e9, 5e9, null], 'một giá trống'], [[1e9, 2e9, 3e9, 4e9, 5e9, 'thoả thuận'], 'chữ'], [[1e9, 2e9, 3e9, 4e9, 5e9, -1], 'số âm'], [[1e9, 2e9, 3e9, 4e9, 5e9, 6e9, 7e9], 'nhiều giá hơn số gói'], [[], 'không có giá']]) {
    assert.equal(plan(1, prices).listPrice, null, why);
    assert.equal(listPriceGate(plan(1, prices), { minPrice: 3 * BILLION }), '', `${why}: không được dùng để loại`);
  }
  assert.equal(plan(1, [0, 1e9, 2e9, 3e9, 4e9, 5e9]).listPrice.min, 0, 'gói 0 đồng là có thật trên e-GP');
});

test('"Có gói từ … tỷ": chỉ loại khi CHẮC CHẮN không có gói nào trong khoảng', () => {
  const gate = (prices, criteria) => listPriceGate(plan(1, prices), criteria);
  assert.equal(gate(SMALL, { minPrice: 3 * BILLION }), 'price-low'); assert.equal(gate(null, { minPrice: 3 * BILLION }), '');
  assert.equal(gate(null, { minPrice: 10 * BILLION, maxPrice: 100 * BILLION }), 'price-high', 'có gói 744 tỷ và gói 6,5 tỷ, không gói nào từ 10 tới 100 tỷ');
  assert.equal(gate(null, { minPrice: 5 * BILLION, maxPrice: 100 * BILLION }), '', 'gói 6,49 tỷ nằm trong khoảng');
  assert.equal(gate(SMALL, { maxPrice: 50e6 }), ''); assert.equal(gate(SMALL, {}), '', 'không đặt khoảng giá thì không loại ai');
  assert.equal(gate([3 * BILLION, 1, 1, 1, 1, 1], { minPrice: 3 * BILLION }), '', 'bằng đúng ngưỡng là đạt');
});

test('xếp nhóm: kế hoạch không có gói đủ lớn thì loại ngay kèm lý do; có thì chờ đọc trang chi tiết, không nói liều là khớp', () => {
  const criteria = { minPrice: 3 * BILLION, category: 'XL' }, sorted = classifyPlansByCriteria([plan(1), plan(2, SMALL), plan(3, [1e9, 2e9])], criteria);
  assert.deepEqual([sorted.match.length, sorted.insufficient.map((p) => p.planNo), sorted.outOfRange.map((p) => p.planNo)], [0, [no(1), no(3)], [no(2)]]);
  const [dropped] = sorted.outOfRange;
  assert.equal(dropped.filterReason, 'price-low');
  assert.equal(isUnreadKhlcntPlan(sorted.insufficient[0], criteria), true, 'danh sách cho thấy có gói đủ lớn: khớp, chỉ còn chưa biết gói nào');
  assert.equal(isUnreadKhlcntPlan(sorted.insufficient[1], criteria), false, 'không có giá trong danh sách thì vẫn là thiếu dữ liệu, không nhận là khớp');
  const cautious = classifyPlansByCriteria([plan(2, SMALL)], criteria, null, { trustListPrice: false });
  assert.deepEqual([cautious.outOfRange.length, cautious.insufficient.length], [0, 1], 'không còn tin giá danh sách thì không loại ai vì giá');
});

test('sổ đối chiếu: một lần lệch là thôi tin, trừ khi đã trùng ít nhất năm mươi lần cho mỗi lần lệch', () => {
  assert.equal(listPriceTrusted(), true); assert.equal(listPriceTrusted(null), true); assert.equal(listPriceTrusted({ same: 9, different: 0 }), true);
  assert.equal(listPriceTrusted({ same: 0, different: 1 }), false); assert.equal(listPriceTrusted({ same: 49, different: 1 }), false); assert.equal(listPriceTrusted({ same: 50, different: 1 }), true);
});

test('tra trên nền: đặt "có gói từ 3 tỷ" thì chỉ mở trang chi tiết của kế hoạch có gói đủ lớn; phần bị loại xem được vì sao', async () => {
  const h = await background({ search: () => [row(1), row(2, SMALL), row(3, SMALL), row(4)], detail: (url) => receipt(Number(url.searchParams.get('id').split('-').pop())) });
  const started = await h.send('PLAN_LOOKUP', { province: 'Tỉnh Lâm Đồng', category: 'XL', minPrice: 3 * BILLION, days: 0 });
  assert.equal(started.ok, true, started.message);
  await h.wait(() => h.state.planLookup?.detailStatus === 'DONE' && h.state.planLookup.status !== 'RUNNING', 'đọc xong giá');
  const lookup = h.state.planLookup;
  assert.deepEqual([...h.calls.details].sort(), [no(1), no(4)], 'hai kế hoạch chỉ có gói dưới 1 tỷ: không mất công mở');
  assert.deepEqual(lookup.plans.map((p) => p.planNo).sort(), [no(1), no(4)]);
  assert.ok(lookup.plans.every((p) => p.packages.length === 1 && p.packages[0].price === LARGEST), 'chỉ còn gói xây lắp đủ lớn');
  assert.deepEqual(lookup.droppedPlans.map((p) => [p.planNo, p.filterReason]).sort(), [[no(2), 'price-low'], [no(3), 'price-low']]);
  assert.deepEqual([h.state.planPriceAudit.same, h.state.planPriceAudit.different], [2, 0]);
});

test('e-GP trả giá trong danh sách khác trang chi tiết: ghi sổ, lượt sau thôi loại theo giá danh sách và mở đủ các trang', async () => {
  const h = await background({ search: () => [row(1), row(2, SMALL)], detail: (url) => receipt(Number(url.searchParams.get('id').split('-').pop()), 100 * BILLION) });
  const ask = async () => { h.calls.details.length = 0; const started = await h.send('PLAN_LOOKUP', { province: 'Tỉnh Lâm Đồng', category: 'XL', minPrice: 3 * BILLION, days: 0, force: true }); assert.equal(started.ok, true, started.message); const job = h.state.planLookup.id;
    await h.wait(() => h.state.planLookup?.id === job && h.state.planLookup.detailStatus === 'DONE' && h.state.planLookup.status !== 'RUNNING', 'đọc xong giá'); return [...h.calls.details].sort(); };
  assert.deepEqual(await ask(), [no(1)]);
  assert.deepEqual([h.state.planPriceAudit.same, h.state.planPriceAudit.different, h.state.planPriceAudit.lastDifferent.planNo], [0, 1, no(1)]);
  assert.deepEqual(await ask(), [no(2)], 'không còn tin danh sách nên mở cả kế hoạch lần trước bị loại; kế hoạch số 1 đã đọc rồi, dùng lại');
  assert.deepEqual(h.state.planLookup.plans.map((p) => p.planNo).sort(), [no(1), no(2)], 'kế hoạch số 2 thật ra có gói 100 tỷ, trước đó bị loại oan');
});
