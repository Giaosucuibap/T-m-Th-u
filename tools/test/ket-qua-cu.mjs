/* ============================================================================
 *  KẾT QUẢ LƯỢT TRƯỚC CỠ LỚN — dữ liệu thử cho việc "vào trang là treo máy"
 *
 *  Năm trang tra cứu lúc vừa mở đều hiện lại kết quả lượt gần nhất. Người dùng thật tra cả tỉnh trong 90 ngày
 *  thì có hàng trăm tới vài nghìn kế hoạch; dữ liệu thử cũ chỉ vài chục mục nên không bài nào thấy trang bị đứng
 *  (người dùng báo ngày 23/12/2026). Tệp này dựng kết quả cỡ đó, đi qua CHÍNH các hàm chuẩn hoá, phân loại và
 *  thống kê của phần mềm, nên khối dữ liệu đúng dạng phần mềm tự lưu.
 *
 *  oldPlans(n), oldAwards(n), oldDiscover(n) → các mẩu lưu trữ của từng trang; oldState(khoá, giá trị) → phần đem ghi vào kho của tiện ích.
 *  Dùng bởi khong-treo.mjs (Chromium) và safari-app.mjs (nhân Safari). Mọi tên công ty, cơ quan là tên giả.
 * ========================================================================== */
import { normalizeKhlcntPlan, classifyPlansByCriteria, dedupeKhlcnt, summarizeKhlcnt } from '../../GiaoSuCuiBap/lib/khlcnt.js';
import { normalizeKqlcntRecord, summarizeWinner } from '../../GiaoSuCuiBap/lib/kqlcnt.js';
import { summarizeArea, AREA_DISCLAIMER, AREA_SCOPE_NOTE } from '../../GiaoSuCuiBap/lib/localmarket.js';
import { summarizePricing } from '../../GiaoSuCuiBap/lib/pricing.js';
import { summarizeInvestor } from '../../GiaoSuCuiBap/lib/investor.js';
import { normalizeBbmtPackage, normalizeBidderTable } from '../../GiaoSuCuiBap/lib/bbmt.js';
import { compactPlan, compactTender, buildProjects, countProjects } from '../../GiaoSuCuiBap/lib/discover.js';

/** Trang nào hiện lại khối dữ liệu nào. */
export const OLD_PAGES = { planLookup: 'plans.html', winnerLookup: 'winners.html', bidOpenScan: 'bidopen.html', areaScan: 'market.html', investorScan: 'investor.html', discover: 'discover.html' };
/** Phần đem ghi vào chrome.storage.local. Trang "Tìm theo từ gợi ý" lưu hai mẩu: sổ điều khiển và dữ liệu. */
export const oldState = (key, value) => (key === 'discover' ? { discover: value?.job ?? null, discoverData: value?.data ?? null } : { [key]: value ?? null, [`${key}ViewRevision`]: `${value ? 'cu' : 'xoa'}-${key}` });

const DAY = 86_400_000;
const XA = ['Đức Trọng', 'Đơn Dương', 'Bảo Lâm 1', 'Di Linh', 'Tuy Phong', 'Hàm Thuận', 'Bắc Bình', 'Cư Jút', 'Đắk Mil', 'Đạ Tẻh', 'Lạc Dương', 'Phan Rí Cửa', 'Hàm Thạnh', 'Tà Hine', 'Tân Hội', 'Hiệp Thạnh'];
const VIEC = ['Sửa chữa, nâng cấp hệ thống kênh tưới hồ chứa nước, đoạn từ K2+350 đến K7+900', 'Khoan phụt chống thấm thân đập và xử lý thấm vai trái hồ chứa nước', 'Xây dựng trạm bơm và hệ thống kênh dẫn nội đồng', 'Đường giao thông liên xã, nền, mặt đường và thoát nước', 'Kè chống sạt lở bờ suối đoạn qua khu dân cư'];
const GOI = ['Tư vấn khảo sát, lập báo cáo kinh tế - kỹ thuật', 'Tư vấn thẩm tra thiết kế bản vẽ thi công và dự toán', 'Thi công xây dựng công trình', 'Tư vấn giám sát thi công xây dựng', 'Bảo hiểm công trình', 'Kiểm toán độc lập báo cáo quyết toán dự án hoàn thành'];
const CONG_TY = Array.from({ length: 420 }, (_, i) => ({ tax: String(5_800_100_000 + i * 137), name: `CÔNG TY ${i % 3 ? 'TNHH' : 'CỔ PHẦN'} XÂY DỰNG MẪU ${['THÀNH ĐẠT', 'MINH KHANG', 'HÒA BÌNH', 'PHÚ GIA', 'TÂN TIẾN', 'ĐẠI PHÁT', 'NAM VIỆT'][i % 7]} SỐ ${i + 1}` }));
const CHU_DAU_TU = Array.from({ length: 160 }, (_, i) => ({ code: `vnz${String(30000 + i).padStart(9, '0')}`, name: `${['Ban Quản lý dự án đầu tư xây dựng khu vực', 'Ủy ban nhân dân xã', 'Phòng Kinh tế xã', 'Trung tâm Dịch vụ nông nghiệp'][i % 4]} ${XA[i % XA.length]} ${Math.floor(i / 16) || ''}`.trim() }));

/** Số ngẫu nhiên có hạt giống: lần chạy nào cũng ra đúng một bộ dữ liệu. */
function dice(seed) {
  let h = seed;
  const next = () => { h = (h + 0x6D2B79F5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const upTo = (n) => Math.floor(next() * n);
  return { upTo, pick: (list) => list[upTo(list.length)] };
}
const iso = (ms) => new Date(ms).toISOString();

/** `n` bản ghi kế hoạch thô của cả tỉnh trong 90 ngày, mỗi kế hoạch 3–8 gói. */
function rawPlans(n, now) {
  const { upTo, pick } = dice(7);
  return Array.from({ length: n }, (_, i) => {
    const place = pick(XA), work = pick(VIEC), at = iso(now - upTo(88) * DAY);
    return { id: `id-${100000 + i}`, planNo: `PL26${10000000 + i}`, planVersion: '00', name: `Kế hoạch lựa chọn nhà thầu dự án ${work}, xã ${place} (đợt ${1 + upTo(4)})`, pname: `${work}, xã ${place}`,
      procuringEntityName: pick(['Ban Quản lý dự án đầu tư xây dựng khu vực ', 'Ủy ban nhân dân xã ', 'Phòng Kinh tế xã ']) + place, procuringEntityCode: `vn${5_800_000_000 + upTo(400)}`, investField: ['TV', 'XL'], planType: 'DTPT',
      investTotal: (2 + upTo(60)) * 1e9, decisionDate: at, publicDate: at, locations: [{ provCode: '68', provName: 'Tỉnh Lâm Đồng', districtCode: String(24000 + XA.indexOf(place)), districtName: `Xã ${place}` }],
      bidNamePlanNew: Array.from({ length: 3 + upTo(6) }, (__, j) => ({ name: `Gói thầu số ${String(j + 1).padStart(2, '0')}: ${GOI[j % GOI.length]} - ${work}, xã ${place}`, bidPrice: (20 + upTo(9000)) * 1e6, investField: j === 2 ? 'XL' : 'TV' })), bidPrice: [], bidName: [] };
  });
}

/** Một lượt tra kế hoạch đã xong, mọi gói đã có giá. */
export function oldPlans(n, now = Date.now()) {
  const raw = rawPlans(n, now);
  const criteria = { investor: '', province: 'Tỉnh Lâm Đồng', ward: '', keyword: '', category: '', provinces: ['68', '703'], wards: [], fromDate: '', toDate: '', days: 90 };
  const sorted = classifyPlansByCriteria(raw.map(normalizeKhlcntPlan).filter(Boolean), criteria, null), plans = dedupeKhlcnt(sorted.match), summary = summarizeKhlcnt(plans);
  return { id: `ke-hoach-cu-${n}`, huntId: '', criteria, queryBatch: [], qi: 0, label: 'Tỉnh Lâm Đồng', planDataVersion: 2, status: 'SUCCESS', message: `${plans.length} kế hoạch khớp.`, startedAt: iso(now - 2 * 3_600_000), finishedAt: iso(now - 2 * 3_600_000 + 120_000),
    plans, insufficientPlans: dedupeKhlcnt(sorted.insufficient), totalElements: n, serverCount: n, areaDropped: 0, dateDropped: 0, categoryDropped: 0, categoryUnknownPackages: 0, cancelled: false, applied: null, mismatched: [], summary, listFinished: true,
    resultStates: Object.fromEntries(plans.map((plan) => [plan.key, { filterState: plan.filterState, filterReason: plan.filterReason }])), matchCount: plans.length };
}

/** Bốn trang còn lại: `n` gói đã có kết quả (trang Mở thầu: tối đa 600 biên bản, mỗi biên bản 5 nhà thầu). */
export function oldAwards(n, now = Date.now()) {
  const { upTo, pick } = dice(11);
  const raw = Array.from({ length: n }, (_, i) => {
    const work = pick(VIEC), place = pick(XA), k = XA.indexOf(place), one = pick(CONG_TY), two = pick(CONG_TY), joint = upTo(8) === 0, owner = pick(CHU_DAU_TU), price = (1 + upTo(60)) * 1e9 + upTo(999) * 1e6, decided = now - upTo(1200) * DAY;
    return { id: String(700000 + i), notifyId: String(700000 + i), notifyNo: `IB${2600000000 + i}`, notifyVersion: '00', planNo: `PL${2600100000 + i}`, bidName: [`Gói thầu số ${1 + upTo(9)}: Thi công xây dựng công trình ${work}, xã ${place}`],
      investorName: owner.name, investorCode: owner.code, procuringEntityName: owner.name, procuringEntityCode: owner.code, investField: ['XL'], bidField: 'XL', bidForm: pick(['DTRR', 'CHCT', 'CDTRG']), bidMode: 'MTQM', isInternet: 1, stepCode: 'notify-contractor-step-4-kqlcnt', statusForNotify: 'CNTTT',
      winningCode: joint ? [`vn${one.tax}`, `vn${two.tax}`] : [`vn${one.tax}`], winningContractorName: joint ? [one.name, two.name] : [one.name], contractorName: [joint ? `Liên danh ${one.name} - ${two.name}` : one.name], ventureName: joint ? `Liên danh gói thầu ${i}` : '',
      bidPrice: [price], bidWinningPrice: [Math.round(price * (1 - upTo(120) / 1000))], numBidderJoin: 1 + upTo(6), decisionDate: iso(decided), publicDateKqlcnt: iso(decided + 2 * DAY), publicDate: iso(decided - 40 * DAY), bidCloseDate: iso(decided - 15 * DAY), bidOpenDate: iso(decided - 15 * DAY),
      bidRealityOpenDate: iso(now - upTo(60) * DAY), publicDateKqmt: iso(now - upTo(60) * DAY), locations: [{ provCode: '68', provName: 'Tỉnh Lâm Đồng', districtCode: String(24000 + k), districtName: `Xã ${place}`, wardCode: String(68000 + k), wardName: `Xã ${place}` }] };
  });
  const packages = raw.map((record) => normalizeKqlcntRecord(record)).filter(Boolean), owner = CHU_DAU_TU[0];
  const coverage = { text: `Đã đọc đủ ${n}/${n} bản ghi.`, complete: true, fetched: n, serverTotal: n, pagesRead: 1, totalPages: 1, match: n, insufficient: 0, outOfRange: 0 };
  const shared = { awardGateVersion: 1, status: 'SUCCESS', startedAt: iso(now - 2 * 3_600_000), finishedAt: iso(now - 2 * 3_600_000 + 120_000), totalElements: n, serverCount: n, cancelled: false, partial: false, resultStates: {}, insufficientPackages: [], excludedPackages: [], coverage, message: `${n} gói.` };
  const ofOwner = packages.map((p) => ({ ...p, investorName: owner.name, investorCode: owner.code, investorNames: [owner.name], investorCodes: [owner.code] }));
  const openings = raw.slice(0, 600).map((record) => normalizeBbmtPackage(record)).filter(Boolean).map((p, i) => ({ ...p, readState: 'OK', scannedAt: shared.finishedAt, numBidderJoin: 5,
    bidders: normalizeBidderTable(Array.from({ length: 5 }, (_, k) => { const who = CONG_TY[(i * 5 + k * 31) % CONG_TY.length]; return { contractorName: who.name, contractorCode: `vn${who.tax}`, taxCode: who.tax, bidPrice: Math.round((p.bidPrice || 1e9) * (0.97 - k * 0.01)), bidFinalPrice: Math.round((p.bidPrice || 1e9) * (0.96 - k * 0.01)), discountPercent: 1 }; })) }));
  return {
    winnerLookup: { ...shared, id: `trung-thau-cu-${n}`, mode: 'exact', label: 'Nhà thầu trúng tại Tỉnh Lâm Đồng', scopeOnly: true, query: '', focusTaxCode: '', criteria: { investor: '', province: 'Tỉnh Lâm Đồng' }, packages, summary: summarizeWinner(packages) },
    areaScan: { ...shared, id: `dia-ban-cu-${n}`, mode: 'area', label: 'Tỉnh Lâm Đồng', criteria: { investor: '', province: 'Tỉnh Lâm Đồng', ward: 'Xã Đức Trọng' }, packages, summary: summarizeArea(packages, { province: 'Tỉnh Lâm Đồng' }), pricing: summarizePricing(packages, {}), disclaimer: AREA_DISCLAIMER, scopeNote: AREA_SCOPE_NOTE },
    investorScan: { ...shared, id: `chu-dau-tu-cu-${n}`, mode: 'profile', label: owner.name, criteria: { codes: [owner.code], name: owner.name, investor: owner.name, province: '' }, packages: ofOwner, summary: summarizeInvestor(ofOwner, { codes: [owner.code], name: owner.name }) },
    bidOpenScan: { id: `mo-thau-cu-${n}`, status: 'SUCCESS', scope: { province: 'Tỉnh Lâm Đồng', days: 90, field: 'XL' }, maxPackages: 600, packages: openings, insufficientPackages: [], totalCandidates: n, startedAt: shared.startedAt, finishedAt: shared.finishedAt, message: 'Đã đọc xong.', coverage }
  };
}

/** Một lượt "Tìm theo từ gợi ý" cỡ lớn: `n` kế hoạch khớp, cứ hai kế hoạch thì một có thông báo mời thầu (đủ các giai đoạn). */
export function oldDiscover(n, now = Date.now()) {
  const raw = rawPlans(n, now), plans = raw.map((record) => compactPlan(normalizeKhlcntPlan(record)));
  const tenders = raw.filter((_, i) => i % 2 === 0).map((record, i) => { const close = now + ((i % 40) - 20) * DAY, name = record.bidNamePlanNew[2].name;
    return compactTender({ id: `tb-${i}`, notifyId: `tb-${i}`, type: 'es-notify-contractor', stepCode: 'notify-contractor-step-1-tbmt', notifyNo: `IB${2610000000 + i}`, notifyVersion: '00', planNo: record.planNo, bidName: [name], bidPrice: [record.bidNamePlanNew[2].bidPrice], investField: ['XL'],
      investorName: record.procuringEntityName, locations: record.locations, publicDate: iso(close - 20 * DAY), bidCloseDate: iso(close) }); });
  const data = { id: `goi-y-cu-${n}`, plans, tenders, dropped: [] }, criteria = { words: 'kênh, hồ chứa, trạm bơm, đường', phrases: ['kênh', 'hồ chứa', 'trạm bơm', 'đường'], relaxed: [], code: '', province: 'Tỉnh Lâm Đồng', provinces: ['68', '703'], former: [], category: 'XL', days: 365 };
  const counts = countProjects(buildProjects(data, criteria, now));
  return { data, plans, job: { id: data.id, status: 'SUCCESS', criteria, phase: 'end', queryBatch: [], qi: 0, steps: [], uncovered: [], counts, kept: true, cancelled: false, partial: false, startedAt: iso(now - 2 * 3_600_000), finishedAt: iso(now - 2 * 3_600_000 + 60_000), label: 'cũ', message: `${counts.projects} dự án.` } };
}
