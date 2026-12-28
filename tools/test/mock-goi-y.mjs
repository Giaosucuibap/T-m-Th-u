/* ============================================================================
 *  e-GP GIẢ LẬP CHO TRANG "TÌM THEO TỪ GỢI Ý" (4.26.0) — MOCK_CHAOS=goiy
 *
 *  Khác các chế độ khác ở chỗ BIẾT LỌC: loại bản ghi, bước, mã tỉnh, lĩnh vực, ngày phê duyệt, từ khoá không dấu, mã kế hoạch. Có vậy
 *  mới thử được điều cốt lõi của trang này: tên công trình nằm ở KẾ HOẠCH, thông báo mời thầu chỉ ghi "Gói thầu số 04: Thi công xây
 *  dựng", và hai bản ghi nối với nhau bằng mã kế hoạch.
 *
 *  Tên công trình, chủ đầu tư, nhà thầu và mọi mã số ở đây là BỊA. Hình dạng bản ghi theo bản chụp thật PL2600333000 (kế hoạch) và
 *  IB2600455310 (mời thầu); giá trong danh sách kế hoạch KHÔNG xếp theo thứ tự tên gói, đúng như bản chụp.
 *
 *  Cách e-GP trả lời khi hỏi theo danh sách mã kế hoạch (matchFields: ['planNo'], matchType: 'any-0') CHƯA có bằng chứng thật, nên thử cả ba:
 *    codes=1  trả đúng mã đã hỏi      codes=2  không hiểu, trả rỗng      codes=3  không hiểu, lặng lẽ bỏ qua và trả mọi thứ
 *  Hỏi CÓ DẤU ('all-1') cũng vậy:
 *    accents=1  phân biệt dấu thật     accents=2  không hiểu, trả rỗng    accents=3  không hiểu, làm như không dấu
 *
 *  Từ 4.28.0 giống e-GP thật thêm ba điều: bản ghi ĐÃ CÓ KẾT QUẢ không ghi địa bàn; lọc được theo mã chủ đầu tư (`investorCode`, đã chạy thật ở bước kết quả)
 *  và theo ngày đăng bằng số mili giây; mỗi đơn vị một mã. `history: true` thêm các gói đã trúng từ những năm trước, ở nhiều tỉnh.
 *    owners=1  lọc đúng theo mã chủ đầu tư     owners=2  lặng lẽ bỏ qua bộ lọc đó, trả mọi thứ
 *  Tìm theo chữ trong tên gói ở bước đã có kết quả thì chưa có bằng chứng thật:
 *    awards=1  tìm được như các bước khác      awards=2  không hiểu, trả rỗng
 *
 *  Từ 4.30.0: `firms: true` thêm lịch sử trúng thầu của vài nhà thầu cùng nghề, mỗi nhà thầu một mã số thuế; lọc được theo `winningCode` như e-GP thật (đã chạy thật ở trang
 *  Nhà thầu trúng). Danh sách mã và danh sách tên của một liên danh KHÔNG cùng thứ tự, đúng như bản ghi thật.
 *    winners=1  lọc đúng, nhận nhiều mã một lúc     winners=2  nhiều mã một lúc thì trả rỗng, từng mã thì được
 *
 *  Từ 4.36.0: `owners: true` thêm các CHỦ ĐẦU TƯ Ở ĐỒNG NAI với kế hoạch rải theo tháng lịch từ đầu 2025 (ngày ghi tuyệt đối, vì lượt cập nhật chủ đầu tư
 *  đọc theo từng tháng): một công ty đổi sang tên ngắn hơn mà vẫn giữ mã, phường xã lập sau 01/07/2025, đơn vị cấp huyện chỉ có hồ sơ trước ngày đó,
 *  bản ghi ghi chủ đầu tư ở `procuringEntityName` (dạng bản ghi năm 2023), bản ghi thiếu mã. `owners: { bulk: ['2026-03', 1600] }` thêm một tháng đông
 *  kế hoạch hơn một câu hỏi đọc được; `owners: { crowd: ['2026-07-15', 1600] }` dồn chừng ấy kế hoạch vào một ngày (chia nhỏ mấy cũng không hết).
 * ========================================================================== */
const DAY = 86400000, NOW = Date.now();
/** Dựng một bộ dữ liệu. `fillers`: số kế hoạch nền không liên quan (nhiều thì mô phỏng được tỉnh lớn, từ ngắn bị lẫn). */
export function createGoiY({ fillers = 90, history = false, firms = false, owners = false } = {}) {
/** Mỗi đơn vị một mã e-GP, đúng dạng "vnz…". */
const codes = new Map(), codeOf = (name) => { if (!codes.has(name)) codes.set(name, `vnz99${String(codes.size + 1).padStart(7, '0')}`); return codes.get(name); };
const iso = (days, hour = 9) => { const d = new Date(NOW + days * DAY); d.setUTCHours(hour, 0, 0, 0); return d.toISOString().slice(0, 19); };
const LD = ['68', 'Tỉnh Lâm Đồng'], LD_OLD = ['703', 'Tỉnh Lâm Đồng'], BT_OLD = ['721', 'Tỉnh Bình Thuận'], DN = ['75', 'Thành phố Đồng Nai'], QN = ['51', 'Tỉnh Quảng Ngãi'];

const plans = [], tenders = [];
let planSeq = 0, tenderSeq = 0;
/** `packs`: [tên gói, giá, lĩnh vực]. Trả về bản ghi kế hoạch; `tender()` gắn thông báo mời thầu cho một gói. */
function plan(topic, investor, place, ageDays, packs, { left = 0, title = 'Kế hoạch lựa chọn nhà thầu dự án ', ward = '', pname = topic, version = '00' } = {}) {
  const planNo = `PL26001${String(10001 + planSeq++).slice(-5)}`, [provCode, provName] = place;
  const row = { id: `goi-y-kh-${planSeq}`, type: 'es-plan-project-p', stepCode: 'plan-step-1', planNo, planVersion: version, planNoStand: `${planNo}-${version}`, planType: 'DTPT', name: `${title}${topic}`, pname,
    investorName: investor, investorCode: codeOf(investor), procuringEntityCode: codeOf(investor), bidName: packs.map(([name]) => name), bidPrice: packs.map(([, price]) => price).sort((a, b) => String(a).localeCompare(String(b))),
    investField: [...new Set(packs.map(([, , field]) => field))], locations: packs.map(() => ({ provCode, provName, ...(ward ? { districtName: ward } : {}) })), investTotal: Math.round(packs.reduce((sum, [, price]) => sum + price, 0) * 1.18),
    decisionDate: iso(-ageDays), bidCloseDate: iso(-ageDays), publicDate: iso(-ageDays + 1), haveBidNotNotify: left, approvalStatus: '01', score: 'NaN' };
  plans.push(row);
  return row;
}
/** Bộ dữ liệu cũ dùng chung một mã số thuế cho mọi đơn vị trúng; từ 4.30.0 (`firms`) thì mỗi đơn vị một mã, vì đánh giá năng lực gom theo mã. */
const codesFor = (winner) => (!firms ? ['9900000123'] : /^Liên danh Xây lắp An Bình/.test(winner) ? ['9900000101', '9900000201'] : /Miền Cao$/.test(winner) ? ['9900000201'] : /Xây lắp An Bình$/.test(winner) ? ['9900000101'] : ['9900000123']);
function tender(planRow, name, { price, step = 1, closeIn = 9, field = 'XL', planNo = planRow?.planNo, place = null, investor = planRow?.investorName, version = '00', winner = '', winPrice = null, cancelled = false, taxCodes = codesFor(winner), members = null, bidders = 3, form = 'DTRR' } = {}) {
  const n = 2600810000 + ++tenderSeq, locations = place ? [{ provCode: place[0], provName: place[1] }] : planRow.locations.slice(0, 1);
  const stepName = { 1: 'notify-contractor-step-1-tbmt', 2: 'notify-contractor-step-2-kqmt', 3: 'notify-contractor-step-3-dsntdkt', 4: 'notify-contractor-step-4-kqlcnt' }[step];
  const row = { id: `goi-y-tb-${tenderSeq}`, notifyId: `goi-y-tb-${tenderSeq}`, type: 'es-notify-contractor', stepCode: stepName, notifyNo: `IB${n}`, notifyVersion: version, notifyNoStand: `IB${n}-${version}`, bidNo: `BP${2600910000 + tenderSeq}`, planNo,
    bidName: [name], bidPrice: [price], investField: [field], investorName: investor, investorCode: codeOf(investor), procuringEntityName: investor, procuringEntityCode: codeOf(investor), ...(step === 4 ? {} : { locations }), publicDate: iso(closeIn - 20), bidCloseDate: iso(closeIn), bidOpenDate: iso(closeIn), bidForm: form, bidMode: '1_MTHS',
    isInternet: 1, statusForNotify: step === 4 ? (cancelled ? 'HUY' : 'DXT') : step > 1 ? 'DHTBMT' : '' };
  if (step === 4) row.publicDateKqlcnt = iso(closeIn + 26);
  if (step === 4 && !cancelled) Object.assign(row, { numBidderJoin: bidders, winningCode: taxCodes.map((code) => `vn${code}`), winningContractorName: members || [winner], ...(members ? { ventureName: winner, contractorName: [winner] } : {}), bidWinningPrice: [winPrice], decisionDate: iso(closeIn + 25), publicDateKqlcnt: iso(closeIn + 26) });
  tenders.push(row);
  return row;
}
const TY = 1_000_000_000;

/* --- Lâm Đồng: có "hồ chứa" trong tên dự án --- */
const tanHoa = plan('Sửa chữa, nâng cấp hồ chứa nước Tân Hòa', 'Ban Quản lý dự án thủy lợi An Bình', LD, 40, [['Gói thầu số 04: Thi công xây dựng', 38.4 * TY, 'XL'], ['Gói thầu số 05: Tư vấn giám sát thi công xây dựng', 0.92 * TY, 'TV'], ['Gói thầu số 06: Bảo hiểm công trình', 0.11 * TY, 'PTV']], { ward: 'Xã Đức Trọng' });
tender(tanHoa, 'Gói thầu số 04: Thi công xây dựng', { price: 38.4 * TY, closeIn: 6 });
tender(tanHoa, 'Gói thầu số 05: Tư vấn giám sát thi công xây dựng', { price: 0.92 * TY, closeIn: 11, field: 'TV' });
const songLua = plan('Nâng cấp cụm đầu mối và hệ thống kênh hồ chứa nước Sông Lúa', 'Ban Quản lý dự án thủy lợi An Bình', LD, 95, [['Gói thầu số 08: Xây lắp cụm đầu mối', 61.7 * TY, 'XL'], ['Gói thầu số 09: Xây lắp hệ thống kênh', 27.3 * TY, 'XL']], { left: 1, ward: 'Xã Di Linh' });
tender(songLua, 'Gói thầu số 08: Xây lắp cụm đầu mối', { price: 61.7 * TY, step: 3, closeIn: -12 });
const dakRe = plan('Sửa chữa hồ chứa nước Đắk Re và Đắk Toa', 'Công ty TNHH MTV Khai thác công trình thủy lợi An Bình', LD, 210, [['Thi công xây dựng công trình', 9.6 * TY, 'XL']], { ward: 'Xã Đắk Mil' });
tender(dakRe, 'Thi công xây dựng công trình', { price: 9.6 * TY, step: 4, closeIn: -60, winner: 'Liên danh Xây lắp An Bình – Thủy lợi Miền Cao', winPrice: 9.21 * TY });
plan('Sửa chữa hồ chứa nước Lộc Thắng', 'Ủy ban nhân dân xã Bảo Lâm 1', LD, 25, [['Gói thầu số 01: Thi công xây dựng công trình', 4.85 * TY, 'XL'], ['Gói thầu số 02: Giám sát thi công', 0.12 * TY, 'TV']], { left: 1, ward: 'Xã Bảo Lâm 1' });
/* --- kè, kênh, chống thấm --- */
const keDaLay = plan('Kè chống sạt lở suối Đạ Lây', 'Ban Quản lý dự án đầu tư xây dựng khu vực An Bình', LD, 33, [['Gói thầu số 03: Thi công xây dựng kè và đường dẫn', 22.5 * TY, 'XL'], ['Gói thầu số 04: Bảo hiểm công trình', 0.05 * TY, 'PTV']], { ward: 'Xã Đạ Tẻh' });
tender(keDaLay, 'Gói thầu số 03: Thi công xây dựng kè và đường dẫn', { price: 22.5 * TY, closeIn: 3 });
plan('Khoan phụt chống thấm đập hồ Phước Lợi', 'Ban Quản lý dự án thủy lợi An Bình', LD, 12, [['Gói thầu số 02: Khoan phụt, xử lý thấm thân đập', 12.2 * TY, 'XL']], { left: 1, ward: 'Xã Đạ Huoai' });
const kenh = plan('Kiên cố hóa kênh mương nội đồng xã Quảng Lập', 'Ủy ban nhân dân xã Quảng Lập', LD, 58, [['Xây lắp kênh N1, N2 và công trình trên kênh', 6.3 * TY, 'XL']], { ward: 'Xã Quảng Lập' });
tender(kenh, 'Xây lắp kênh N1, N2 và công trình trên kênh', { price: 6.3 * TY, step: 4, closeIn: -30, cancelled: true });
/* --- Bình Thuận cũ, nay thuộc Lâm Đồng: hồ sơ còn mang mã tỉnh cũ --- */
const hoTanLe = plan('Sửa chữa, nâng cấp hồ chứa nước Tân Lệ', 'Ban Quản lý dự án thủy lợi Bình Thuận cũ', BT_OLD, 300, [['Gói thầu số 07: Thi công xây dựng và thiết bị', 44.8 * TY, 'XL']]);
tender(hoTanLe, 'Gói thầu số 07: Thi công xây dựng và thiết bị', { price: 44.8 * TY, step: 2, closeIn: -5 });
/* --- kế hoạch phê duyệt đã lâu (ngoài 12 tháng) nhưng nay mới mời thầu: tìm thấy qua tên gói, tên dự án phải hỏi theo mã --- */
const daLau = plan('Cải tạo hồ chứa nước Tân Rai và khu tưới', 'Ban Quản lý dự án thủy lợi An Bình', LD, 700, [['Gói thầu số 12: Nâng cấp tràn xả lũ hồ chứa', 31.9 * TY, 'XL']], { ward: 'Xã Bảo Lâm 2' });
tender(daLau, 'Gói thầu số 12: Nâng cấp tràn xả lũ hồ chứa', { price: 31.9 * TY, closeIn: 14 });
/* --- duyệt từ gần một năm trước: tỉnh nhiều kế hoạch thì nằm rất sâu, hỏi không dấu ("ke", "cong") là không bao giờ đọc tới --- */
plan('Kè bờ tả sông La Ngà đoạn qua trung tâm xã', 'Ban Quản lý dự án đầu tư xây dựng khu vực An Bình', LD, 345, [['Gói thầu số 06: Thi công xây dựng', 41.3 * TY, 'XL']], { left: 1, ward: 'Xã Đạ Huoai' });
const congDau = plan('Thay thế cống lấy nước hồ Cây Dầu', 'Công ty TNHH MTV Khai thác công trình thủy lợi An Bình', LD, 350, [['Gói thầu số 02: Thi công xây dựng', 7.9 * TY, 'XL']], { ward: 'Xã Đức Trọng' });
tender(congDau, 'Gói thầu số 02: Thi công xây dựng', { price: 7.9 * TY, closeIn: 5 });
/* --- không liên quan, nhưng e-GP so KHÔNG DẤU nên vẫn trả về khi tìm "hồ", "kè" --- */
plan('Xây dựng trụ sở làm việc và thiết kế hạ tầng hỗ trợ hộ nghèo', 'Ủy ban nhân dân xã Đơn Dương', LD, 20, [['Gói thầu số 02: Thi công xây dựng nhà làm việc', 15.4 * TY, 'XL'], ['Thiết kế bản vẽ thi công, lập kế hoạch bảo vệ môi trường', 0.4 * TY, 'TV']], { ward: 'Xã Đơn Dương' });
const duong = plan('Nâng cấp đường giao thông liên xã Hòa Ninh – Hòa Bắc', 'Ban Quản lý dự án đầu tư xây dựng khu vực An Bình', LD, 45, [['Gói thầu số 03: Thi công xây dựng', 52.1 * TY, 'XL']], { ward: 'Xã Hòa Ninh' });
tender(duong, 'Gói thầu số 03: Thi công xây dựng', { price: 52.1 * TY, closeIn: 8 });
plan('Mua sắm trang thiết bị phòng làm việc', 'Ủy ban nhân dân xã Đơn Dương', LD, 9, [['Cung cấp máy tính và bàn ghế', 1.2 * TY, 'HH']], { ward: 'Xã Đơn Dương' });
/* --- tỉnh khác --- */
const dongNai = plan('Sửa chữa hồ chứa nước Cầu Mới', 'Ban Quản lý dự án thủy lợi Miền Đông', DN, 30, [['Gói thầu số 05: Thi công xây dựng', 71.5 * TY, 'XL']]);
tender(dongNai, 'Gói thầu số 05: Thi công xây dựng', { price: 71.5 * TY, closeIn: 7 });
plan('Nâng cấp hồ chứa nước Đá Bàn', 'Ban Quản lý dự án thủy lợi Miền Trung', QN, 66, [['Xây lắp', 18.8 * TY, 'XL']]);

/* --- gói đã trúng từ các năm trước (history): không còn trong danh sách kế hoạch mới, và bản ghi không ghi ở tỉnh nào --- */
const AB = 'Ban Quản lý dự án thủy lợi An Bình', past = (name, investor, price, cut, ago, winner = 'Công ty TNHH Xây lắp An Bình', more = {}) => tender(null, name, { price: price * TY, step: 4, closeIn: -ago, place: LD, planNo: `PL23009${String(10000 + tenderSeq).slice(-5)}`, investor, winner, winPrice: price * TY * (1 - cut / 100), ...more });
if (history) {
  past('Thi công xây dựng kè chống sạt lở suối Đạ Hàm, xã Đạ Tẻh', 'Ủy ban nhân dân xã Đạ Tẻh 2', 14.8, 2.4, 780, 'Công ty Cổ phần Thủy lợi Miền Cao');
  for (const [name, price, cut, ago, winner] of [['Thi công sửa chữa hồ chứa nước Đạ Lây', 11.2, 1.8, 90, 'Công ty Cổ phần Thủy lợi Miền Cao'], ['Xây lắp cụm đầu mối hồ chứa nước Ka La', 46.5, 6.2, 150, 'Liên danh gói thầu số 10'], ['Thi công nâng cấp hồ chứa nước Tuyền Lâm', 33.1, 4.1, 260, 'Công ty TNHH Xây lắp An Bình'],
    ['Thi công kênh chính và công trình trên kênh hồ chứa nước Cam Ly', 21.7, 3.3, 330, 'Công ty Cổ phần Thủy lợi Miền Cao'], ['Thi công sửa chữa mái đập hồ chứa nước Pró', 8.4, 0.9, 520, 'Công ty TNHH Xây lắp An Bình'], ['Khoan phụt chống thấm hồ chứa nước Đa Quý', 6.9, 7.5, 610, 'Công ty Cổ phần Thủy lợi Miền Cao']]) past(name, AB, price, cut, ago, winner);
  past('Thi công hồ chứa nước Suối Cát', 'Ủy ban nhân dân tỉnh Đồng Nai', 55, 2, 120); past('Thi công kè chống sạt lở suối Đạ Hàm giai đoạn 2', 'Trung tâm Khai thác công trình công cộng số 7', 9.3, 1.1, 640);
  past('Sửa chữa hồ chứa nước Đạ Hàm Nhỏ', 'Ban Quản lý dự án thủy lợi Miền Đông', 12, 3, 200, 'Công ty TNHH Xây lắp An Bình', { place: DN }); past('Tư vấn giám sát sửa chữa hồ chứa nước Đạ Lây', AB, 0.3, 0.5, 90, 'Công ty Cổ phần Tư vấn Miền Cao', { field: 'TV' });
}

/* --- NHÀ THẦU CÙNG NGHỀ (4.30.0): mỗi người một lịch sử, đủ các tình huống phải phân biệt khi đánh giá năng lực --- */
const BAN = 'Ban Quản lý dự án thủy lợi An Bình', KHU = 'Ban Quản lý dự án đầu tư xây dựng khu vực An Bình', XA = 'Ủy ban nhân dân xã Bảo Lâm 1';
const WHO = { caoNguyen: ['9900000201', 'Công ty Cổ phần Thủy lợi Miền Cao'], minh: ['9900000101', 'Công ty TNHH Xây lắp An Bình'], phut: ['9900000301', 'Công ty TNHH Khoan phụt Sao Biển'], may: ['9900000401', 'Công ty Cổ phần Hạ tầng Mây Trắng'],
  doi: ['9900000501', 'Công ty TNHH Xây dựng Đồi Thông'], ben: ['9900000601', 'Công ty TNHH Cơ giới Bến Đò'], dong: ['9900000701', 'Công ty Cổ phần Xây dựng Miền Đông'], lanh: ['9900000801', 'Công ty TNHH Thủy lợi Suối Lành'] };
/** Một gói đã trúng `ago` ngày trước. `who`: một hay nhiều nhà thầu (nhiều là liên danh, tên ghi ngược thứ tự mã). */
const won = (who, name, investor, price, cut, ago, { plan: planRow = null, place = LD, ...more } = {}) => { const list = [].concat(who).map((key) => WHO[key]), joint = list.length > 1;
  return tender(planRow, name, { price: price * TY, step: 4, closeIn: -ago - 25, place, investor, planNo: planRow?.planNo || `PL23008${String(10000 + tenderSeq).slice(-5)}`, winner: joint ? `Liên danh gói thầu số ${1 + (tenderSeq % 9)}` : list[0][1], taxCodes: list.map(([code]) => code), members: joint ? list.map(([, title]) => title).reverse() : null, winPrice: Math.round(price * TY * (1 - cut / 100)), ...more }); };
if (firms) {
  // Miền Cao: dày kinh nghiệm, có gói tự làm lớn, thắng khi có đối thủ.
  for (const [name, investor, price, cut, ago, bidders] of [['Thi công sửa chữa hồ chứa nước Đạ Sọ', BAN, 9.8, 2.1, 70, 4], ['Nâng cấp đập và tràn xả lũ hồ chứa nước Đạ Tro', BAN, 18.6, 3.4, 520, 5], ['Thi công nâng cấp hồ chứa nước Bồng Sơn', KHU, 12.4, 1.9, 760, 3], ['Sửa chữa mái đập hồ Tà Nung', BAN, 7.2, 4.8, 900, 6],
    ['Khoan phụt chống thấm thân đập hồ Liên Khang', BAN, 6.3, 6.6, 1130, 4], ['Xây lắp hồ chứa nước Đạ Bo', KHU, 14.9, 2.7, 1300, 2]]) won('caoNguyen', name, investor, price, cut, ago, { bidders });
  won('caoNguyen', 'Thi công kè chống sạt lở suối Cát Hai', KHU, 8.1, 2.2, 410); won('caoNguyen', 'Đường vào hồ chứa nước Đạ Sọ', XA, 3.3, 1.1, 430);
  // Công ty mình: đúng nghề nhưng gói còn nhỏ.
  won('minh', 'Thi công sửa chữa hồ chứa nước Lạc Sơn', XA, 6.9, 1.6, 240, { bidders: 3 }); won('minh', 'Sửa chữa đập dâng Đạ Đum', BAN, 4.4, 2.9, 830, { bidders: 2 }); won('minh', 'Khoan phụt chống thấm hồ Đạ Nhim nhỏ', BAN, 3.7, 5.2, 1010, { bidders: 4 });
  // Sao Biển: chuyên khoan phụt, gói nhỏ.
  for (const [name, price, cut, ago] of [['Khoan phụt, xử lý thấm đập hồ Đa Sa', 5.2, 4.1, 60], ['Khoan phụt chống thấm hồ chứa nước Đạ Kho', 4.6, 7.7, 340], ['Khoan phụt gia cố nền đập Suối Vàng Hai', 3.9, 8.3, 610], ['Khoan phụt chống thấm đập đất Ka Đô', 2.8, 9.1, 980]]) won('phut', name, BAN, price, cut, ago, { bidders: 5 });
  // Mây Trắng: chỉ có gói liên danh, trong đó một gói rất lớn.
  won(['may', 'caoNguyen'], 'Xây lắp cụm đầu mối hồ chứa nước Ka Nan', BAN, 61.5, 1.2, 480, { bidders: 2 }); won(['may', 'ben'], 'Nâng cấp hồ chứa nước Đạ Quyn', KHU, 22.7, 0.8, 690, { bidders: 1 });
  // Đồi Thông: vừa trúng gói đủ lớn, có thể chưa làm xong.
  won('doi', 'Thi công nâng cấp hồ chứa nước Phi Liêng', BAN, 12.9, 3.6, 110, { bidders: 3 }); won('doi', 'Sửa chữa đập tạm hồ Đạ M', XA, 2.4, 0.4, 700, { bidders: 1, form: 'CDTRG' });
  // Bến Đò: nhiều gói nhưng phần lớn là việc khác; gói hồ chứa mang tên chung chung, phải biết tên dự án mới nhận ra.
  const cu = plan('Sửa chữa, nâng cấp hồ chứa nước Đạ Khai', KHU, LD, 1500, [['Gói thầu số 04: Thi công xây dựng', 8.7 * TY, 'XL']], { ward: 'Xã Đơn Dương' });
  won('ben', 'Gói thầu số 04: Thi công xây dựng', KHU, 8.7, 2, 1200, { plan: cu, bidders: 2 });
  for (let i = 0; i < 9; i++) won('ben', `Nâng cấp đường giao thông thôn ${i + 1} xã Đinh Trang`, XA, 3 + i, 1 + i / 10, 60 + i * 90, { bidders: 1 + (i % 3) });
  // Miền Đông: đúng nghề nhưng ở tỉnh khác.
  won('dong', 'Thi công hồ chứa nước Gia Măng', 'Ủy ban nhân dân tỉnh Đồng Nai', 40, 2, 300, { place: DN }); won('dong', 'Sửa chữa đập Đa Tôn', 'Ban Quản lý dự án thủy lợi Miền Đông', 15, 3, 500, { place: DN });
  // Suối Lành: một gói từ hơn năm năm trước.
  won('lanh', 'Thi công sửa chữa hồ chứa nước Đạ Lô', BAN, 5.5, 1, 2300, { bidders: 2 });
}

/* Nền: gói và kế hoạch đủ loại của Lâm Đồng để danh sách không chỉ toàn thứ cần tìm. */
const FILL = ['Đường vào khu sản xuất thôn', 'Trường tiểu học', 'Nhà văn hóa thôn', 'Hệ thống chiếu sáng công cộng tuyến', 'Cấp nước sinh hoạt xã', 'Trạm y tế xã', 'Cầu dân sinh thôn', 'Chỉnh trang đô thị phường', 'Kênh tưới khu', 'San nền khu tái định cư'];
for (let i = 0; i < fillers; i++) {
  const row = plan(`${FILL[i % FILL.length]} số ${i + 1}`, `Ủy ban nhân dân xã Thử Nghiệm ${1 + (i % 9)}`, i % 11 === 10 ? LD_OLD : LD, 15 + (i * 7) % 330, [[`Gói thầu số ${1 + (i % 5)}: Thi công xây dựng`, (2 + (i % 30)) * TY, 'XL'], ['Tư vấn giám sát', 0.2 * TY, 'TV']], { left: i % 3 === 0 ? 1 : 0 });
  if (i % 3 !== 0) tender(row, `Gói thầu số ${1 + (i % 5)}: Thi công xây dựng`, { price: (2 + (i % 30)) * TY, step: 1 + (i % 4), closeIn: (i % 4) === 0 ? 2 + (i % 17) : -4 - (i % 40), winner: 'Công ty TNHH Xây lắp An Bình', winPrice: (1.9 + (i % 30)) * TY });
}

/* --- CHỦ ĐẦU TƯ SAU SÁP NHẬP (4.36.0): Đồng Nai, ngày tuyệt đối. Giờ ghi 09:00, ngày tránh sát đầu tháng, cuối tháng và các mốc 10, 20: máy chạy
       ở múi giờ nào thì một kế hoạch cũng nằm gọn trong đúng một khoảng ngày. --- */
const UNITS = { old: 'CÔNG TY TNHH MỘT THÀNH VIÊN KHAI THÁC CÔNG TRÌNH THỦY LỢI MIỀN ĐÔNG', now: 'Công ty TNHH MTV Thủy lợi Miền Đông', ward: 'Ủy ban nhân dân phường Trấn Biên Đông',
  board: 'Ban Quản lý dự án đầu tư xây dựng khu vực Thử Nghiệm Đông', district: 'Ban Quản lý dự án đầu tư xây dựng huyện Thử Nghiệm Đông', room: 'Phòng Kinh tế và Hạ tầng huyện Thử Nghiệm Đông',
  office: 'Sở Nông nghiệp và Môi trường Miền Đông', branch: 'Chi cục Thủy lợi Miền Đông', school: 'Trường Trung học cơ sở Thử Nghiệm Đông', clinic: 'Trung tâm Y tế khu vực Thử Nghiệm Đông',
  land: 'Trung tâm Phát triển quỹ đất Miền Đông', outside: 'Ủy ban nhân dân xã Ngoài Tỉnh', commune: (n) => `Ủy ban nhân dân xã Thử Nghiệm Đông ${n}`, crowd: (n) => `Ủy ban nhân dân xã Đông Dân ${n}` };
let unitSeq = 0;
/** Một kế hoạch phê duyệt đúng ngày `day` (YYYY-MM-DD), đăng hôm sau. `shape: 'entity'` ghi chủ đầu tư ở procuringEntityName như bản ghi năm 2023; `shape: 'bare'` thiếu mã. */
function planOn(day, investor, topic, { place = DN, field = 'XL', shape = '' } = {}) {
  const planNo = `PL${day.slice(2, 4)}007${String(10001 + unitSeq++).slice(-5)}`, [provCode, provName] = place, next = new Date(Date.parse(`${day}T00:00:00Z`) + DAY).toISOString().slice(0, 10), code = codeOf(investor);
  const who = shape === 'entity' ? { procuringEntityName: investor, procuringEntityCode: code } : shape === 'bare' ? { investorName: investor } : { investorName: investor, investorCode: code, procuringEntityCode: code };
  plans.push({ id: `chu-dau-tu-${unitSeq}`, type: 'es-plan-project-p', stepCode: 'plan-step-1', planNo, planVersion: '00', planNoStand: `${planNo}-00`, planType: 'DTPT', name: `Kế hoạch lựa chọn nhà thầu ${topic}`, pname: topic, ...who,
    bidName: ['Gói thầu số 01'], bidPrice: [2 * TY], investField: [field], locations: [{ provCode, provName }], investTotal: 3 * TY, decisionDate: `${day}T09:00:00`, bidCloseDate: `${day}T09:00:00`, publicDate: `${next}T09:00:00`, haveBidNotNotify: 0, approvalStatus: '01', score: 'NaN' });
}
if (owners) {
  // Một mã, hai tên: tên dài dùng tới 04/2026, tên ngắn từ 09/2026.
  codes.set(UNITS.now, codeOf(UNITS.old));
  for (const day of ['2025-03-14', '2025-09-16', '2026-04-08']) planOn(day, UNITS.old, 'Sửa chữa kênh chính Đông');
  for (const day of ['2026-09-16', new Date(NOW - 18 * DAY).toISOString().slice(0, 10)]) planOn(day, UNITS.now, 'Nạo vét kênh tiêu Đông');
  // Cấp huyện: Ban chỉ có hồ sơ trước sáp nhập; Phòng còn đăng một kế hoạch đầu tháng 7/2025; Ban khu vực thay thế.
  for (const day of ['2025-02-13', '2025-05-15']) planOn(day, UNITS.district, 'Đường liên xã Đông');
  planOn('2025-07-04', UNITS.room, 'Chỉnh trang chợ Đông');
  for (const day of ['2025-08-14', '2026-02-13', '2026-10-07']) planOn(day, UNITS.board, 'Trường mầm non Đông');
  for (const day of ['2025-08-13', '2026-11-13']) planOn(day, UNITS.ward, 'Vỉa hè phường Đông', { field: 'HH' });
  for (const day of ['2025-10-15', '2026-06-17']) planOn(day, UNITS.office, 'Sửa chữa hồ chứa nước Đông', { field: 'TV' });
  planOn('2026-01-15', UNITS.branch, 'Kiểm định đập Đông', { field: 'TV' });
  planOn('2025-11-04', UNITS.school, 'Sửa chữa phòng học Đông'); planOn('2026-05-13', UNITS.clinic, 'Mua sắm vật tư y tế Đông', { field: 'HH' });
  planOn('2026-08-05', UNITS.land, 'San nền khu tái định cư Đông', { shape: 'entity' });
  planOn('2026-08-06', 'Đơn vị không ghi mã Miền Đông', 'Mua văn phòng phẩm Đông', { shape: 'bare', field: 'HH' });
  planOn('2026-03-04', UNITS.outside, 'Đường thôn Ngoài Tỉnh', { place: LD });
  // Mười hai xã, mỗi xã ba tháng một kế hoạch kể từ 07/2025.
  for (let n = 1; n <= 12; n++) for (let year = 2025, month = 7 + (n % 3), guard = 0; guard < 12 && `${year}-${String(month).padStart(2, '0')}-15` < new Date(NOW - 40 * DAY).toISOString().slice(0, 10); guard++) {
    planOn(`${year}-${String(month).padStart(2, '0')}-${String(4 + (n % 5)).padStart(2, '0')}`, UNITS.commune(n), `Đường nội đồng xã Đông ${n}`);
    month += 3; if (month > 12) { month -= 12; year++; }
  }
  // Tháng đông kế hoạch: rải vào các ngày 4–8, 14–18, 24–27 của tháng đó.
  const SPREAD = [4, 5, 6, 7, 8, 14, 15, 16, 17, 18, 24, 25, 26, 27];
  if (owners.bulk) for (let i = 0; i < owners.bulk[1]; i++) planOn(`${owners.bulk[0]}-${String(SPREAD[i % SPREAD.length]).padStart(2, '0')}`, UNITS.crowd(1 + (i % 30)), `Sửa chữa nhà văn hóa thôn ${i + 1}`, { field: 'HH' });
  if (owners.crowd) for (let i = 0; i < owners.crowd[1]; i++) planOn(owners.crowd[0], UNITS.crowd(31 + (i % 30)), `Mua sắm thiết bị thôn ${i + 1}`, { field: 'HH' });
}

/* ---------------------------------------------------------------- bộ tìm: hiểu đúng phần truy vấn mà tiện ích gửi --- */
const fold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, 'd').toLowerCase();
const tokens = (value) => fold(value).match(/[a-z0-9]+/g) || [];
const marked = (value) => String(value ?? '').normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) || [];
const listOf = (value) => (Array.isArray(value) ? value : value === null || value === undefined ? [] : [value]);
/** Lọc như chỉ mục của e-GP: từ khoá so theo TỪ, KHÔNG phân biệt dấu ("hồ" trúng cả "hộ", "hỗ"). */
function search(query = {}, { codes = 1, accents = 1, owners = 1, awards = 1, winners = 1 } = {}) {
  const filters = listOf(query.filters), values = (name) => listOf(filters.find((f) => f.fieldName === name && f.searchType === 'in')?.fieldValues).map(String), types = values('type');
  let rows = types.includes('es-plan-project-p') ? plans : tenders;
  const steps = values('stepCode'), provinces = values('locations.provCode'), fields = values('investField'), units = values('investorCode');
  if (steps.length) rows = rows.filter((row) => steps.includes(row.stepCode));
  if (units.length && owners === 1) rows = rows.filter((row) => units.includes(row.investorCode));
  const taxes = values('winningCode');
  if (taxes.length) rows = winners === 2 && taxes.length > 1 ? [] : rows.filter((row) => (row.winningCode || []).some((code) => taxes.includes(code)));
  if (provinces.length) rows = rows.filter((row) => (row.locations || []).some((place) => provinces.includes(place.provCode)));
  if (fields.length) rows = rows.filter((row) => row.investField.some((field) => fields.includes(field)));
  const range = filters.find((f) => f.fieldName === 'bidCloseDate' && f.searchType === 'range');
  if (range) rows = rows.filter((row) => { const at = Date.parse(row.bidCloseDate); return (!range.from || at >= Date.parse(range.from)) && (!range.to || at <= Date.parse(range.to)); });
  const posted = filters.find((f) => f.fieldName === 'publicDate' && f.searchType === 'range');
  if (posted) rows = rows.filter((row) => { const time = Date.parse(row.publicDate); return time >= Number(posted.from) && time <= Number(posted.to); });
  const typed = String(query.keyWord || '').trim(), names = listOf(query.matchFields);
  if (typed) {
    const text = (row) => names.flatMap((name) => listOf(row[name])).join(' '), mode = String(query.matchType || 'all-0'), sharp = mode.endsWith('-1') && accents === 1, split = sharp ? marked : tokens, want = split(typed);
    const byCode = names.length === 1 && names[0] === 'planNo' && mode.startsWith('any');
    const awardsOnly = steps.length === 1 && /step-4/.test(steps[0]) && names.includes('bidName') && mode !== 'exact';
    if (byCode && codes === 2 || mode.endsWith('-1') && accents === 2 || awardsOnly && awards === 2) rows = [];
    else if (byCode && codes === 3) rows = rows.slice();
    else rows = rows.filter((row) => { if (mode === 'exact') return names.some((name) => listOf(row[name]).some((value) => fold(value) === fold(typed))); const have = new Set(split(text(row))); return mode.startsWith('any') ? want.some((word) => have.has(word)) : want.every((word) => have.has(word)); });
  }
  return [...rows].sort((a, b) => Date.parse(b.publicDate) - Date.parse(a.publicDate));
}
/** Sang ngày hôm sau trên e-GP (4.29.0): để thử bộ săn và việc theo dõi gói có báo đúng cái mới, chỉ cái mới. Trả mã thông báo mời thầu bị đổi. */
const happen = {
  /** Kế hoạch Lộc Thắng (đang "chưa mời thầu") nay có thông báo mời thầu. */
  'moi-thau': () => { const row = plans.find((one) => one.pname === 'Sửa chữa hồ chứa nước Lộc Thắng'); row.haveBidNotNotify = 0; return tender(row, 'Gói thầu số 01: Thi công xây dựng công trình', { price: 4.85 * TY, closeIn: 16 }).notifyNo; },
  /** Gói Tân Hòa đang mời thầu được gia hạn nộp thêm một tuần. */
  'gia-han': () => { const row = tenders.find((one) => one.notifyNo === 'IB2600810001'); Object.assign(row, { bidCloseDate: iso(13), bidOpenDate: iso(13), notifyVersion: '01', notifyNoStand: `${row.notifyNo}-01` }); return row.notifyNo; },
  /** Gói Sông Lúa đang chờ kết quả nay có đơn vị trúng; bản ghi đã có kết quả thì không ghi địa bàn. */
  'co-ket-qua': () => { const row = tenders.find((one) => one.notifyNo === 'IB2600810003'); delete row.locations; Object.assign(row, { stepCode: 'notify-contractor-step-4-kqlcnt', statusForNotify: 'DXT', numBidderJoin: 4, winningCode: ['vn9900000123'], winningContractorName: ['Công ty Cổ phần Thủy lợi Miền Cao'], bidWinningPrice: [59.8 * TY], decisionDate: iso(-1), publicDateKqlcnt: iso(-1) }); return row.notifyNo; },
  /** 4.30.0: gói Tân Hòa có đơn vị trúng là một nhà thầu có lịch sử trúng thầu (chỉ khi `firms`). */
  'mien-cao-trung': () => { if (!WHO) return ''; const row = tenders.find((one) => one.notifyNo === 'IB2600810001'); delete row.locations; Object.assign(row, { stepCode: 'notify-contractor-step-4-kqlcnt', statusForNotify: 'DXT', numBidderJoin: 5, winningCode: [`vn${WHO.caoNguyen[0]}`], winningContractorName: [WHO.caoNguyen[1]], bidWinningPrice: [37.2 * TY], decisionDate: iso(-1), publicDateKqlcnt: iso(-1), notifyVersion: '02' }); return row.notifyNo; }
};
return { plans, tenders, search, codeOf, happen, who: WHO, units: UNITS };
}
