/* Máy chủ e-GP giả lập — dựng lại đúng hình dạng dữ liệu của
 * muasamcong.mof.gov.vn (địa chỉ mới) và muasamcong.mpi.gov.vn (địa chỉ cũ) để chạy thử
 * tiện ích mà không đụng vào máy chủ thật. */
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.MOCK_PORT || 8443);

const SEARCH = '/o/egp-portal-contractor-selection-v2/services/smart/search';
const LOT_OPEN = '/services/expose/ldtkqmt/bid-notification-p/lotOpenDetail';
const AREA_LIST = '/o/egp-portal-contractor-selection-v2/services/get/area-api-list';

/* MOCK_CHAOS=real — dữ liệu có HÌNH DẠNG như e-GP thật (tên pháp nhân dài, danh mục 34 tỉnh/thành kèm
   tên cũ, máy chủ lọc thật theo mã tỉnh). Xem mock-real.mjs. Chế độ mặc định không đổi. */
import { realAreaList, realDataset, realBidders, REAL_TENDERS } from './mock-real.mjs';
const REAL = /(?:^|,)real(?:,|$)/.test(String(process.env.MOCK_CHAOS || ''));
/* MOCK_CHAOS=goiy — e-GP giả BIẾT LỌC cho trang "Tìm theo từ gợi ý" (4.26.0): xem mock-goi-y.mjs. Kèm codes=1|2|3, accents=1|2|3, owners=1|2, awards=1|2, fillers=N,
   history=1 (4.28.0: có thêm các gói đã trúng từ những năm trước), firms=1 (4.30.0: lịch sử trúng thầu của tám nhà thầu cùng nghề), winners=2 (không nhận nhiều mã số thuế một câu). */
import { createGoiY } from './mock-goi-y.mjs';
import { createHsmt } from './mock-hsmt.mjs';
import { createKetQua } from './mock-ket-qua.mjs';
import { createTelegram } from './mock-telegram.mjs';
const chaosNumber = (name, fallback) => Number((String(process.env.MOCK_CHAOS || '').match(new RegExp(`(?:^|,)${name}=(\\d+)`)) || [])[1]) || fallback;
/* 4.36.0 — units=1: thêm các chủ đầu tư ở Đồng Nai với kế hoạch rải theo tháng từ đầu 2025 (công ty đổi tên, phường xã mới, đơn vị cấp huyện cũ); bulk=N: thêm N kế hoạch vào tháng 03/2026. */
const GOIY = /(?:^|,)goiy(?:,|$)/.test(String(process.env.MOCK_CHAOS || '')) ? createGoiY({ fillers: chaosNumber('fillers', 90), history: chaosNumber('history', 0) > 0, firms: chaosNumber('firms', 0) > 0,
  owners: chaosNumber('units', 0) > 0 ? (chaosNumber('bulk', 0) ? { bulk: ['2026-03', chaosNumber('bulk', 0)] } : true) : false }) : null;

/* --------------------------------------------------------------------------
 *  DANH MỤC ĐỊA BÀN
 *
 *  Từ 4.10.1, tiện ích TỪ CHỐI CHẠY khi chưa tra được danh mục này — thà không
 *  chạy còn hơn âm thầm bỏ tiêu chí tỉnh rồi tìm toàn quốc. Nên bản giả lập
 *  phải phục vụ endpoint này, nếu không mọi kịch bản trình duyệt đều dừng ở
 *  cửa đó và chẳng kiểm được gì phía sau.
 *
 *  `status`: 1 = địa bàn hiện hành, 0 = địa bàn CŨ giữ lại để tra hồ sơ đăng
 *  trước sáp nhập 1/7/2025. Lâm Đồng có cả `68` (hiện hành) lẫn `703` (cũ) —
 *  giữ đúng cặp này vì đó là bất biến canary sống đang canh.
 * ------------------------------------------------------------------------ */
const AREA_PROVINCES = [
  { code: '68', name: 'Lâm Đồng', parentCode: '', status: 1 },
  { code: '703', name: 'Tỉnh Lâm Đồng', parentCode: '', status: 0 },
  { code: '75', name: 'Đồng Nai', parentCode: '', status: 1 },
  { code: '56', name: 'Khánh Hòa', parentCode: '', status: 1 },
  { code: '66', name: 'Đắk Lắk', parentCode: '', status: 1 },
  { code: '64', name: 'Gia Lai', parentCode: '', status: 1 },
  { code: '51', name: 'Quảng Ngãi', parentCode: '', status: 1 },
  { code: '92', name: 'Cần Thơ', parentCode: '', status: 1 },
  { code: '815', name: 'TP Cần Thơ', parentCode: '', status: 0 }
];

/** Xã/phường theo mã tỉnh. Đủ để bộ lọc xã có cái mà đối chiếu. */
const AREA_WARDS = {
  68: [
    { code: '23122', name: 'Xã Đức Trọng', status: 1 },
    { code: '23125', name: 'Xã Đơn Dương', status: 1 },
    { code: '23128', name: 'Xã Đạ Tẻh', status: 1 },
    { code: '23131', name: 'Phường Bảo Lộc', status: 1 }
  ],
  703: [{ code: '70301', name: 'Xã Đức Trọng ma cu', status: 0 }],
  75: [{ code: '24101', name: 'Xã Tân Minh', status: 1 }],
  56: [{ code: '22101', name: 'Phường Nha Trang', status: 1 }],
  66: [{ code: '24501', name: 'Xã Ea Kar', status: 1 }],
  64: [{ code: '24601', name: 'Xã Chư Sê', status: 1 }],
  51: [{ code: '21101', name: 'Xã Bình Sơn', status: 1 }],
  92: [{ code: '31101', name: 'Phường Ninh Kiều', status: 1 }],
  815: [{ code: '81501', name: 'Phường Ninh Kiều ma cu', status: 0 }]
};

/** Trả đúng nhóm địa bàn mà tiện ích hỏi: areaType 1 = tỉnh, 2 = xã/phường. */
function areaListFor(body) {
  const spec = (body && body.areas && body.areas[0]) || {};
  if (REAL || GOIY) return realAreaList(spec);
  if (String(spec.areaType) === '1') return AREA_PROVINCES;
  if (String(spec.areaType) === '2') {
    const parent = String(spec.parentCode || '').trim();
    return (AREA_WARDS[parent] || []).map((w) => ({ ...w, parentCode: parent }));
  }
  return [];
}

const PROVINCES = ['Lâm Đồng', 'Đồng Nai', 'Khánh Hòa', 'Đắk Lắk', 'Gia Lai', 'Quảng Ngãi'];
const NAMES = [
  'Thi công xây lắp kênh mương nội đồng N1, N2 xã Đơn Dương',
  'Sửa chữa nâng cấp hồ chứa nước Đạ Tẻh giai đoạn 2',
  'Xây dựng trạm bơm tưới Hàm Đức và hệ thống kênh dẫn',
  'Khoan phụt chống thấm thân đập hồ Sông Quao',
  'Thi công đường giao thông nông thôn kết hợp kênh tiêu',
  'Mua sắm thiết bị văn phòng cho khối cơ quan',
  'Cải tạo cống lấy nước đầu mối hồ Cà Giây',
  'Nâng cấp kè chống sạt lở bờ sông Cái Nha Trang'
];
const INVESTORS = [
  'Ban Quản lý dự án đầu tư xây dựng huyện Đơn Dương',
  'UBND xã Hàm Đức',
  'Sở Nông nghiệp và Phát triển nông thôn tỉnh Lâm Đồng',
  'Ban QLDA đầu tư xây dựng công trình NN&PTNT tỉnh Khánh Hòa'
];

/** Một bản ghi TBMT đúng hình dạng chỉ mục Elasticsearch của e-GP. */
function record(i) {
  const n = 2600455000 + i;
  const days = (i % 20) - 4;                       // có gói đã đóng, có gói còn mở
  const close = new Date(Date.now() + days * 86400000);
  const pub = new Date(Date.now() - (30 - (i % 30)) * 86400000);
  return {
    id: String(500000 + i),
    notifyId: String(500000 + i),
    notifyNo: `IB${n}`,
    bidNo: `BP${2600643000 + i}`,
    planNo: `PL${2600259000 + i}`,
    notifyVersion: String(i % 3),
    bidName: NAMES[i % NAMES.length] + ` (gói số ${(i % 9) + 1})`,
    projectName: 'Dự án ' + NAMES[(i + 2) % NAMES.length],
    investorName: INVESTORS[i % INVESTORS.length],
    procuringEntityName: INVESTORS[(i + 1) % INVESTORS.length],
    investFieldName: i % 6 === 5 ? 'Hàng hóa' : 'Xây lắp',
    bidField: i % 6 === 5 ? 'HH' : 'XL',
    bidForm: 'DTRR',
    bidMode: 'MTQM',
    processApply: 'MTQM',
    stepCode: i % 3 === 0 ? 'notify-contractor-step-2-kqmt' : 'notify-contractor-step-1-tbmt',
    publicDateKqmt: pub.toISOString(),
    contractTypeName: 'Trọn gói',
    bidPrice: 1_000_000_000 + (i % 40) * 1_750_000_000,
    publicDate: pub.toISOString(),
    bidCloseDate: close.toISOString(),
    locations: [{ provName: PROVINCES[i % PROVINCES.length], districtName: 'Xã Đơn Dương', provCode: '68' }],
    isInternet: true,
    caseKHKQ: 1
  };
}

const ALL = Array.from({ length: 137 }, (_, i) => record(i));
/* fresh=N: thêm N gói TBMT vừa đăng (1 giờ trước lúc máy chủ khởi động) — để
   lượt "quét nhanh phần mới" có gói mới thật mà tìm. */
const FRESH = Number((String(process.env.MOCK_CHAOS || '').match(/fresh=(\d+)/) || [])[1] || 0);
const MOCK_START = Date.now();
for (let k = 0; k < FRESH; k++) {
  const r = record(1000 + k);
  r.stepCode = 'notify-contractor-step-1-tbmt';
  r.publicDate = r.publicDateKqmt = new Date(MOCK_START - 3600_000 + k * 1000).toISOString();
  r.bidName = `Gói mới đăng số ${k + 1} — kênh mương thủy lợi`;
  ALL.unshift(r);
}

/** Một bản ghi KHLCNT (`es-plan-project-p`). Một nửa là kế hoạch năm cũ —
 *  đúng thứ người dùng than phiền là bị lẫn vào kết quả. */
function plan(i) {
  // "Cũ hay mới" phải ĐỘC LẬP với tỉnh, nếu không thì bộ lọc địa bàn đã loại
  // sạch kế hoạch năm cũ trước khi bộ lọc ngày kịp làm gì — phép thử sẽ xanh
  // mà chẳng chứng minh được điều gì.
  const cu = Math.floor(i / PROVINCES.length) % 2 === 1;
  const duyet = cu
    ? new Date(2025, 10, 20, 10, 0, 0)             // 20/11/2025
    : new Date(Date.now() - (i % 60) * 86400000);  // trong vòng 60 ngày
  return {
    id: String(900000 + i),
    planNo: cu ? `PL${2500319000 + i}` : `PL${2600286000 + i}`,
    planName: 'Kế hoạch lựa chọn nhà thầu ' + NAMES[i % NAMES.length],
    projectName: 'Dự án ' + NAMES[(i + 3) % NAMES.length],
    investorName: INVESTORS[i % INVESTORS.length],
    decisionNo: `${100 + i}/QĐ-UBND`,
    decisionDate: duyet.toISOString(),
    publicDate: new Date(duyet.getTime() + 3 * 86400000).toISOString(),
    bidName: [NAMES[i % NAMES.length] + ' (gói 1)', NAMES[(i + 1) % NAMES.length] + ' (gói 2)'],
    bidPrice: [1_200_000_000 + (i % 20) * 450_000_000, 800_000_000 + (i % 15) * 320_000_000],
    totalPlanPrice: 2_000_000_000 + (i % 25) * 900_000_000,
    locations: [{ provName: PROVINCES[i % PROVINCES.length], districtName: 'Xã Đơn Dương', provCode: '68' }]
  };
}

/* plans=N: N kế hoạch (mặc định 60) — thử danh sách dài. Kế hoạch thật của e-GP chỉ ghi TÊN các gói; giá và lĩnh vực là
   những mảng rời, không ghép được theo thứ tự, nên muốn biết giá từng gói phải mở trang chi tiết (xem plandetail). */
const PLANS = Array.from({ length: Number((String(process.env.MOCK_CHAOS || '').match(/(?:^|,)plans=(\d+)/) || [])[1]) || 60 }, (_, i) => plan(i));
const PLAN_DETAIL = '/o/egp-portal-contractor-selection-v2/services/expose/lcnt/bid-po-bidp-plan-project-view/get-by-id';
/** Phản hồi trang chi tiết kế hoạch, đúng hình dạng đã chụp ngày 05/10/2026 (tests/fixtures/egp-plan-detail-…json). */
function planDetail(id) {
  const p = PLANS.find((row) => row.id === String(id));
  if (!p) return { success: false };
  return {
    bidPoBidpPlanProjectDetailView: { id: p.id, planNo: p.planNo, planVersion: '00', name: p.planName, decisionDate: p.decisionDate, publicDate: p.publicDate, bidPack: p.bidName.length },
    bidpPlanDetailToProjectList: p.bidName.map((name, k) => ({ id: `${p.id}-${k + 1}`, idPlan: p.id, planNo: p.planNo, bidNo: `BP26${p.id}${String(k + 1).padStart(2, '0')}`, bidName: name, bidField: /Mua sắm/.test(name) ? 'HH' : 'XL', bidPrice: p.bidPrice[k], bidPriceUnit: 'VND', investorCode: null, investorName: p.investorName, notifyNo: null, notifyVersion: null }))
  };
}

/** e-GP thật BỎ QUA LẶNG LẼ bộ lọc nó không hiểu — không báo lỗi, trả về tất.
 *  Máy chủ giả lập cố tình cư xử y hệt: chỉ tách theo `type`, mặc kệ khoảng
 *  thời gian. Nhờ vậy phép thử chứng minh được rằng thứ bảo đảm kết quả là
 *  lớp lọc lại TẠI CHỖ, chứ không phải bộ lọc gửi lên máy chủ. */
function datasetFor(env) {
  if (GOIY) return GOIY.search(env?.query?.[0], { codes: chaosNumber('codes', 1), accents: chaosNumber('accents', 1), owners: chaosNumber('owners', 1), awards: chaosNumber('awards', 1), winners: chaosNumber('winners', 1) });
  if (REAL) return realDataset(env);
  const filters = env?.query?.[0]?.filters || [];
  const type = filters.find((f) => f.fieldName === 'type');
  const values = [].concat(type?.fieldValues || []).join(',');
  let data = values.includes('es-plan-project-p') ? PLANS : ALL;
  /* Tra nhà thầu trúng thầu: e-GP thật lọc đúng theo `winningCode` ("vn" + mã số thuế).
     Trả 7 gói có kết quả mang đúng mã đó, 2 gói trong số ấy là liên danh. */
  const winning = filters.find((f) => f.fieldName === 'winningCode' && f.searchType === 'in');
  if (winning && [].concat(winning.fieldValues || []).length) {
    const code = String([].concat(winning.fieldValues)[0]);
    data = Array.from({ length: 7 }, (_, i) => {
      const base = record(300 + i);
      return { ...base, stepCode: 'notify-contractor-step-4-kqlcnt', statusForNotify: 'DXT',
        winningCode: i % 4 === 3 ? [code, 'vn0312345678'] : [code],
        winningContractorName: i % 4 === 3 ? ['CÔNG TY TNHH XÂY LẮP THỬ NGHIỆM', 'CÔNG TY CP THỦY LỢI MIỀN NAM'] : ['CÔNG TY TNHH XÂY LẮP THỬ NGHIỆM'],
        ventureName: i % 4 === 3 ? 'Liên danh Thử Nghiệm – Miền Nam' : '',
        bidWinningPrice: [Math.round(base.bidPrice * (0.93 + i * 0.008))],
        decisionDate: new Date(Date.now() - (i + 2) * 86400000).toISOString(),
        publicDateKqlcnt: new Date(Date.now() - (i + 1) * 86400000).toISOString() };
    });
  }
  /* honordate: lọc THẬT theo publicDate (epoch ms) — mô phỏng e-GP lọc đúng.
     datelie  : lọc nhưng LẶNG LẼ bỏ sót gói mới nhất — mô phỏng e-GP hiểu
                sai trường ngày; phần mềm phải tự phát hiện khi đối soát. */
  const range = filters.find((f) => f.fieldName === 'publicDate' && f.searchType === 'range');
  if (range && CHAOS.honordate) {
    data = data.filter((r) => { const t = Date.parse(r.publicDate); return t >= range.from && t <= range.to; });
    if (CHAOS.datelie) data = data.slice(1);
  }
  return data;
}

/* MOCK_CHAOS="early,busy,slow=1500,flaky=0.3,firstslow=3000" — xem mock-page.html.
 *   slow=N      : mọi phản hồi tìm kiếm chậm N ms.
 *   firstslow=N : RIÊNG yêu cầu tìm kiếm đầu tiên chậm N ms (trang vừa mở, e-GP
 *                 còn đang khởi động).
 *   nativeslow=N: danh sách mặc định (không bộ lọc) chậm N ms MỖI LẦN mở trang.
 *   autoload    : trang TỰ TẢI danh sách mặc định khi mở, như e-GP thật.
 *   flaky=p     : cắt ngang kết nối với xác suất p — như mạng chập chờn.
 *   seed=k      : hạt giống cho flaky, để lần chạy lặp lại được.
 *   honordate   : lọc THẬT theo khoảng publicDate; datelie: lọc mà bỏ sót 1 gói.
 *   mutable     : bật /__mock/mutate (thêm gói mới + đổi giá) cho thử nhãn Mới/Đổi.
 *   fresh=N     : thêm N gói TBMT đăng 1 giờ trước lúc máy chủ khởi động.
 *   cutfirst=N  : cắt N yêu cầu tìm kiếm CÓ TIÊU CHÍ đầu tiên của cả phiên máy
 *                 chủ — e-GP chập chờn đúng lúc bắt đầu; dùng để thử tự chạy lại.
 *   pageslow=N  : bản thân TRANG e-GP tải chậm N ms (e-GP thật mất vài giây để
 *                 tải trang); dùng để đo lợi ích của tab mở sẵn.
 *   shape=obj|multi|double|blob|form : trang gửi thân yêu cầu tìm kiếm KHÁC dạng
 *                 mảng-một-phần-tử (đối tượng; JSON mã hoá hai lần; Blob — các
 *                 dạng phòng xa tiện ích nhận; multi, form = dạng KHÔNG nhận, để
 *                 xem câu báo lỗi có nói rõ dạng).
 *   side        : mỗi lần tìm, trang phát thêm một yêu cầu PHỤ không có query.
 *   sidemulti   : …và một yêu cầu ĐẾM gộp nhiều truy vấn (mảng 2 phần tử).
 *   shape=batch3: 4.25.2 — yêu cầu tìm kiếm CHÍNH là mảng 3 truy vấn giống hệt
 *                 nhau {pageSize,pageNumber,query[1]} (ảnh chụp e-GP 19/12/2026).
 *   shape=batch3t: như trên nhưng mỗi truy vấn hỏi một loại bản ghi (bộ lọc type).
 *   slowfire=N  : yêu cầu chính rời trình duyệt chậm N ms sau thao tác (luồng
 *                 chính trang e-GP mới bận) — cùng side tái hiện lỗi 4.17.1.
 *   wrap        : phản hồi bọc thêm lớp {success,data:{page}}.
 *   xfo=1|2     : mọi TRANG kèm X-Frame-Options (1 = DENY — mặc định của Liferay,
 *                 2 = SAMEORIGIN) — để thử bản Safari dựng trang e-GP trong khung.
 *   reload      : bấm "Tìm kiếm" thì trang CHUYỂN TRANG sang ?render=index (màn
 *                 hình kết quả), như e-GP thật thường làm; không còn tìm tại chỗ.
 *   bust        : trang có mã "chống nhúng khung" kiểu cũ — thấy mình nằm trong khung
 *                 thì tìm cách chuyển cả cửa sổ cấp cao nhất sang địa chỉ của mình.
 *   bustslow=N  : như bust, nhưng trang đích của cú "nhảy ra" về chậm N ms — lệnh chuyển
 *                 trang còn treo trong lúc khung đã dựng xong (mạng chậm, máy bận).
 *   csp         : mọi TRANG kèm Content-Security-Policy cấm eval / new Function
 *                 (vẫn cho script nội tuyến và blob:).
 *   nobranch    : raw.githubusercontent.com giả báo 404 cho mọi nhánh trừ `main`
 *                 (nhánh phát triển đã bị xoá sau khi gộp).
 *   rawms=N     : mỗi phản hồi của GitHub giả về chậm N ms (đường truyền quốc tế xa, bắt tay lâu).
 *   rawkbps=N   : thân phản hồi của GitHub giả nhỏ giọt N kilobit/giây (4G yếu ở công trường).
 *   rawhang     : GitHub giả nhận kết nối rồi IM LẶNG (đường truyền nghẽn hẳn, không báo lỗi).
 *   rawskew     : phien-ban.json ghi mã băm của một bản KHÁC tệp cuibap.js đang phát (hai tệp
 *                 chưa kịp đồng bộ trên máy chủ phân phối).
 *   cpu=N       : mỗi lần mở, trang e-GP bận N ms xử lý (chia 4 nhịp) — e-GP thật là một ứng dụng nặng. Bản Safari dựng
 *                 trang này CHUNG LUỒNG với giao diện, nên trang bận bao lâu thì màn hình đứng bấy lâu.
 *   plandetail  : trang chi tiết kế hoạch (step=khlcnt) gọi dữ liệu chi tiết và trả bảng gói có giá, như e-GP thật;
 *                 không bật thì trang đó không trả gì (tiện ích chờ hết hạn).
 *   plans=N     : N kế hoạch thay cho 60.
 *   real        : dữ liệu giống thật (mock-real.mjs): tên dài, 34 tỉnh/thành kèm tên cũ, lọc thật theo mã tỉnh. */
const SHAPE = (String(process.env.MOCK_CHAOS || '').match(/shape=([a-z0-9]+)/) || [])[1] || '';
const CHAOS = Object.fromEntries(String(process.env.MOCK_CHAOS || '').split(',').filter(Boolean)
  .map((part) => { const [k, v] = part.split('='); return [k.trim(), v === undefined ? true : Number(v)]; }));
/* MOCK_CHAOS=hsmt[=ms] — trang chi tiết gói thầu có thẻ Hồ sơ mời thầu, có trang xem Chương III (4.31.0): xem mock-hsmt.mjs. Đổi kiểu trang của một gói: /__mock/hsmt-kieu?no=IB…&kieu=xo */
const hsmtKinds = new Map(), hsmtFind = (key) => { const row = (GOIY ? GOIY.tenders : ALL).find((one) => one.notifyNo === key || one.id === key); if (!row) return null; const name = [].concat(row.bidName)[0], plan = GOIY?.plans.find((one) => one.planNo === row.planNo); return { no: row.notifyNo, id: row.id, name, topic: plan?.pname || row.projectName || name, investor: row.investorName, price: Number([].concat(row.bidPrice)[0]), place: (row.locations || []).map((one) => [one.districtName, one.provName].filter(Boolean).join(', '))[0] || '' }; };
const hsmtCrew = new Set();   // gói có thêm hai bảng nhân sự, thiết bị trong Chương III (4.35.0): /__mock/hsmt-nhan-su?no=IB…&bat=1
const HSMT = CHAOS.hsmt ? createHsmt({ find: hsmtFind, crewOn: (no) => hsmtCrew.has(no) || hsmtCrew.has('*'), kindOf: (no) => hsmtKinds.get(no) || hsmtKinds.get('*') || '', delay: CHAOS.hsmt === true || CHAOS.hsmt === 1 || CHAOS.hsmt === '1' ? 0 : Number(CHAOS.hsmt) || 0 }) : null;
/* MOCK_CHAOS=ketqua[=ms] — trang kết quả lựa chọn nhà thầu tự nạp danh sách tệp quyết định, báo cáo đánh giá (4.32.0): xem mock-ket-qua.mjs. Đổi kiểu trang của một gói: /__mock/ket-qua-kieu?no=IB…&kieu=qd */
const ketQuaKinds = new Map();
const KETQUA = CHAOS.ketqua ? createKetQua({ find: hsmtFind, kindOf: (no) => ketQuaKinds.get(no) || ketQuaKinds.get('*') || '', delay: CHAOS.ketqua === true || CHAOS.ketqua === 1 ? 0 : Number(CHAOS.ketqua) || 0 }) : null;
let chaosSeed = Number(CHAOS.seed || 1), searchCount = 0, cutCount = 0, mutateCount = 0, lotOpenCount = 0;
/* Telegram giả (viết lại ở 4.29.0): dùng CHUNG một bot giả với bài kiểm phần nền (mock-telegram.mjs), nên đếm chữ, bắt lỗi thẻ HTML, giới hạn nút bấm và
   getUpdates chờ dài đều như Telegram. Mỗi Bot Token một bot; mặc định token nào, chat nào cũng nhận (các kịch bản cũ dùng tuỳ ý). Kịch bản đóng vai người
   dùng Telegram qua /__mock/telegram/…: setup (khoá còn một token, ai chưa bấm START thì "chat not found"), say, press, mode, state.
   telepoll=N: getUpdates chờ dài N mili giây (Telegram thật: đúng số giây được hỏi) thay cho 1.500. */
const telegramBots = new Map();
let telegramOnly = '', telegramMode = '', lastTelegramFile = null;
const telegramBot = (token) => {
  if (!telegramBots.has(token)) telegramBots.set(token, createTelegram({ token, chats: [], anyone: !telegramOnly, pollMs: chaosNumber('telepoll', 1500), log: (line) => console.log(`[mock] ${line}`) }));
  return telegramBots.get(token);
};
/** Thân yêu cầu gửi tới Telegram: JSON, biểu mẫu thường (bản Safari) hoặc biểu mẫu kèm tệp. Trường lồng nhau trong biểu mẫu là một chuỗi JSON, như Telegram quy định. */
function telegramParams(type, body) {
  let out = {};
  const boundary = (type.match(/boundary=("?)([^";]+)\1/) || [])[2];
  if (boundary) {
    const mark = Buffer.from(`--${boundary}`);
    for (let at = body.indexOf(mark), next; at >= 0 && (next = body.indexOf(mark, at + mark.length)) >= 0; at = next) {
      const part = body.subarray(at + mark.length + 2, next - 2), split = part.indexOf('\r\n\r\n');
      if (split <= 0) continue;
      const head = part.subarray(0, split).toString('utf8'), data = Buffer.from(part.subarray(split + 4)), field = (head.match(/name="([^"]+)"/) || [])[1], name = (head.match(/filename="([^"]*)"/) || [])[1];
      out[field] = name === undefined ? data.toString('utf8') : { name, bytes: data, size: data.length, type: ((head.match(/content-type:\s*([^\r\n;]+)/i) || [])[1] || '').trim() };
    }
  } else if (/json/i.test(type)) out = JSON.parse(body.toString('utf8') || '{}');
  else out = Object.fromEntries(new URLSearchParams(body.toString('utf8')));
  for (const key of ['reply_markup', 'reply_parameters', 'link_preview_options', 'allowed_updates', 'commands']) if (typeof out[key] === 'string') out[key] = JSON.parse(out[key]);
  return out;
}
const chaosRandom = () => { chaosSeed = (chaosSeed * 1103515245 + 12345) % 2147483648; return chaosSeed / 2147483648; };
if (Object.keys(CHAOS).length) console.log('[mock] CHẾ ĐỘ KHÓ TÍNH:', JSON.stringify(CHAOS));
const PAGE_HTML = fs.readFileSync(path.join(HERE, 'mock-page.html'), 'utf8')
  .replace('<script>', `<script>window.__CHAOS=${JSON.stringify({ early: Boolean(CHAOS.early), busy: Boolean(CHAOS.busy), autoload: Boolean(CHAOS.autoload),
    side: Boolean(CHAOS.side), sidemulti: Boolean(CHAOS.sidemulti), slowfire: Number(CHAOS.slowfire) || 0, shape: SHAPE, reload: Boolean(CHAOS.reload), bust: Boolean(CHAOS.bust || CHAOS.bustslow), bustslow: Number(CHAOS.bustslow) || 0, cpu: Number(CHAOS.cpu) || 0 })};</script>\n<script>`);
/** Tiêu đề của mọi trang HTML: thêm X-Frame-Options khi bật xfo, CSP cấm eval khi bật csp. */
const pageHeaders = () => ({ 'content-type': 'text/html;charset=UTF-8', ...(CHAOS.xfo ? { 'x-frame-options': CHAOS.xfo === 2 ? 'SAMEORIGIN' : 'DENY' } : {}),
  ...(CHAOS.csp ? { 'content-security-policy': "script-src 'self' 'unsafe-inline' blob:" } : {}) });

/* GitHub giả (raw.githubusercontent.com) cho bản Safari: bài thử ánh xạ tên miền đó về đây, để DẤU TRANG THẬT tải
   safari/dist/cuibap.js đúng như trên iPad. MOCK_BUNDLE = tệp cuibap.js cần phát (đọc lại ở MỖI yêu cầu — bài thử
   chép đè tệp là "phát hành bản mới"). phien-ban.json tính từ chính tệp đó, trừ khi có MOCK_MANIFEST. Các tệp khác
   của safari/dist (cuibap.user.js, cuibap.meta.js, dau-trang-2.txt) lấy ở thư mục MOCK_DIST. */
const gzipCache = new Map();
function rawGzip(etag, body) {
  if (!gzipCache.has(etag)) { if (gzipCache.size > 6) gzipCache.clear(); gzipCache.set(etag, zlib.gzipSync(body, { level: 6 })); }
  return gzipCache.get(etag);
}
function rawFile(name) {
  try {
    if (name === 'cuibap.js') return process.env.MOCK_BUNDLE ? fs.readFileSync(process.env.MOCK_BUNDLE) : null;
    if (name === 'phien-ban.json') {
      if (process.env.MOCK_MANIFEST) return fs.readFileSync(process.env.MOCK_MANIFEST);
      if (!process.env.MOCK_BUNDLE) return null;
      const code = fs.readFileSync(process.env.MOCK_BUNDLE);
      const head = code.subarray(0, 600).toString('utf8');
      const m = /Giáo Sư Cùi Bắp (\d+\.\d+\.\d+)[^\n]*?Bản dựng ([0-9a-f]{12})/.exec(head);
      if (!m) return null;
      let notes = [];
      // Gói dữ liệu PACK nằm ở CUỐI hàm bao: })({"version":…,"build":…,"notes":[…],…
      const text = code.toString('utf8'), at = text.indexOf('\n})({"version":');
      try { notes = JSON.parse((/"notes":(\[(?:"(?:[^"\\]|\\.)*",?)*\])/.exec(at >= 0 ? text.slice(at, at + 8000) : '') || [])[1] || '[]'); } catch { /* không có ghi chú */ }
      const sha256 = CHAOS.rawskew ? createHash('sha256').update('một bản khác').digest('hex') : createHash('sha256').update(code).digest('hex');
      return Buffer.from(`${JSON.stringify({ version: m[1], build: m[2], bytes: code.length, sha256, ghiChu: notes }, null, 2)}\n`);
    }
    return process.env.MOCK_DIST ? fs.readFileSync(path.join(process.env.MOCK_DIST, name)) : null;
  } catch { return null; }
}

const server = https.createServer(
  {
    key: fs.readFileSync(path.join(HERE, 'certs/key.pem')),
    cert: fs.readFileSync(path.join(HERE, 'certs/cert.pem'))
  },
  (req, res) => {
    const url = new URL(req.url, 'https://muasamcong.mpi.gov.vn');

    /* raw.githubusercontent.com giả: bài thử bản Safari ánh xạ tên miền đó về đây, để DẤU
       TRANG THẬT tải safari/dist/cuibap.js đúng như trên iPad (văn bản thuần, cho mọi nguồn
       đọc). MOCK_BUNDLE = đường dẫn tệp cần phát. */
    if (/^raw\.githubusercontent\.com(?::\d+)?$/i.test(req.headers.host || '')) {
      const name = (/\/safari\/dist\/(cuibap\.js|phien-ban\.json|cuibap\.user\.js|cuibap\.meta\.js|dau-trang-2\.txt)$/.exec(url.pathname) || [])[1];
      const body = name && (!CHAOS.nobranch || /\/main\/safari\//.test(url.pathname)) ? rawFile(name) : null;
      if (CHAOS.rawhang) { console.log(`[mock] RAW ${url.pathname} -> IM LẶNG`); return; }
      const send = () => {
        const base = { 'content-type': 'text/plain; charset=utf-8', 'access-control-allow-origin': '*', 'x-content-type-options': 'nosniff', 'cache-control': 'max-age=300' };
        if (!body) { console.log(`[mock] RAW ${url.pathname} -> KHÔNG CÓ`); res.writeHead(404, base); res.end('404: Not Found'); return; }
        // Như GitHub thật: có ETag (trình duyệt hỏi lại bằng If-None-Match → 304 không kèm thân) và nén gzip.
        const etag = `W/"${createHash('sha256').update(body).digest('hex').slice(0, 32)}"`;
        if (req.headers['if-none-match'] === etag) { console.log(`[mock] RAW ${url.pathname} -> 304`); res.writeHead(304, { ...base, etag }); res.end(); return; }
        const gzip = /\bgzip\b/.test(String(req.headers['accept-encoding'] || ''));
        const wire = gzip ? rawGzip(etag, body) : body;
        console.log(`[mock] RAW ${url.pathname} -> 200 (${wire.length} byte${gzip ? ', gzip' : ''})`);
        res.writeHead(200, { ...base, etag, ...(gzip ? { 'content-encoding': 'gzip' } : {}), 'content-length': wire.length });
        if (!CHAOS.rawkbps) { res.end(wire); return; }
        // Nhỏ giọt: mỗi 100 ms một mẩu, đúng tốc độ đã cho.
        const chunk = Math.max(256, Math.round(Number(CHAOS.rawkbps) * 1000 / 8 / 10));
        let at = 0;
        const timer = setInterval(() => {
          if (res.destroyed) { clearInterval(timer); return; }
          res.write(wire.subarray(at, at + chunk)); at += chunk;
          if (at >= wire.length) { clearInterval(timer); res.end(); }
        }, 100);
      };
      if (CHAOS.rawms) setTimeout(send, Number(CHAOS.rawms)); else send();
      return;
    }

    /* Đổi độ chậm của mọi phản hồi tìm kiếm GIỮA bài thử (4.37.0): /__mock/slow?ms=5000 · ?ms=0 là hết chậm. Bài thử cần e-GP trả lời chậm đúng một bước
       (bấm Tra cứu trong lúc lượt tìm chủ đầu tư còn đang hỏi) mà không muốn cả bài chậm theo. */
    if (url.pathname === '/__mock/slow') {
      const ms = Math.max(0, Math.min(Number(url.searchParams.get('ms')) || 0, 30000));
      if (ms) CHAOS.slow = ms; else delete CHAOS.slow;
      console.log(`[mock] ĐỔI ĐỘ CHẬM: ${ms} ms`);
      res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' });
      res.end(JSON.stringify({ ok: true, slow: ms }));
      return;
    }

    /* Đổi "thời tiết" của GitHub giả GIỮA bài thử: /__mock/github?rawhang=1 · ?rawhang=0&rawms=800 … Chỉ nhận các
       khoá raw* (xem danh sách ở trên); giá trị rỗng hoặc 0 là tắt. */
    if (url.pathname === '/__mock/github') {
      for (const [key, value] of url.searchParams) {
        if (!/^raw[a-z]+$/.test(key)) continue;
        if (value === '' || value === '0') delete CHAOS[key]; else CHAOS[key] = Number(value) || true;
      }
      console.log(`[mock] GITHUB GIẢ đổi chế độ: ${JSON.stringify(Object.fromEntries(Object.entries(CHAOS).filter(([key]) => key.startsWith('raw'))))}`);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end('{"ok":true}');
      return;
    }

    /* mutable: /__mock/mutate thêm 2 gói TBMT mới đăng và đổi giá 1 gói —
       để thử nhãn Mới/Đổi giữa hai lượt tìm cùng tiêu chí. */
    /* Telegram giả: kịch bản trỏ api.telegram.org về đây để đọc ĐÚNG tin phần mềm gửi đi, không bao giờ nhắn ra ngoài. */
    if (/^(?:blocked|silent)$/.test(telegramMode) && /^api\.telegram\.org(?::\d+)?$/i.test(req.headers.host || '')) { if (telegramMode === 'blocked') req.socket.destroy(); return; }   // nhà mạng chặn: cắt ngang, hoặc im lặng không trả lời gì
    const toBot = url.pathname.match(/^\/bot([^/]+)\/(\w+)$/);
    if (toBot) {
      // Một TRANG WEB (bản Safari) gọi Telegram chịu luật CORS. Giả lập trường hợp xấu nhất: máy chủ KHÔNG trả lời câu "hỏi trước" (preflight) — phần mềm phải gửi kiểu không cần hỏi.
      if (req.method === 'OPTIONS') { console.log(`[mock] TELEGRAM ${toBot[2] === 'sendDocument' ? 'TỆP ' : ''}HỎI TRƯỚC (preflight) — từ chối (${toBot[2]})`); res.writeHead(403, { 'content-type': 'text/plain' }); res.end('no preflight'); return; }
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', async () => {
        const token = decodeURIComponent(toBot[1]);
        // cham=N: như khi tệp nặng mà đường lên chậm, N mili giây sau Telegram mới nhận xong tệp (4.33.0). Bên gửi bỏ đi giữa chừng (Chrome tắt phần nền của tiện ích) thì coi như chưa nhận tệp nào.
        if (/^cham/.test(telegramMode) && toBot[2] === 'sendDocument') { await new Promise((resolve) => setTimeout(resolve, Number(telegramMode.split('=')[1]) || 2500)); if (res.destroyed || res.socket?.destroyed) return; }
        let reply;
        if (token === '0') reply = { status: 404, body: { ok: false, error_code: 404, description: 'Not Found' } };   // phép thử "có tới được Telegram không": không được đẻ thêm một bot
        else try {
          const params = telegramParams(String(req.headers['content-type'] || ''), Buffer.concat(chunks));
          if (params.document?.bytes) lastTelegramFile = { name: params.document.name, data: params.document.bytes };
          reply = telegramOnly && token !== telegramOnly ? { status: 401, body: { ok: false, error_code: 401, description: 'Unauthorized' } } : await telegramBot(token).handle(token, toBot[2], params);
        } catch (error) { reply = { status: 400, body: { ok: false, error_code: 400, description: `Bad Request: ${error.message}` } }; }
        if (res.destroyed) return;
        if (telegramMode === 'portal') { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'access-control-allow-origin': '*' }); res.end('<html><body>Trang này bị chặn theo chính sách của công ty.</body></html>'); return; }
        // blind: tin đã tới nhưng trình duyệt không cho trang web đọc câu trả lời (không có tiêu đề cho phép CORS).
        res.writeHead(reply.status, { 'content-type': 'application/json', ...(telegramMode === 'blind' ? {} : { 'access-control-allow-origin': '*' }) });
        res.end(JSON.stringify(reply.body));
      });
      return;
    }
    if (GOIY && url.pathname.startsWith('/__mock/goiy/')) {
      const what = url.pathname.split('/').pop(), notice = GOIY.happen[what]?.() || '';
      console.log(`[mock] e-GP ĐỔI ${what} ${notice}`);
      res.writeHead(notice ? 200 : 404, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' }); res.end(JSON.stringify({ ok: Boolean(notice), notice })); return;
    }
    if (url.pathname.startsWith('/__mock/telegram/')) {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        const what = url.pathname.split('/').pop(), given = { ...Object.fromEntries(url.searchParams), ...JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}') };
        const bot = () => telegramBot(given.token || telegramOnly || [...telegramBots.keys()].pop() || '123456:TEST-ONLY');
        let out = { ok: true };
        try {
          if (what === 'setup') { telegramOnly = given.token || ''; telegramMode = ''; telegramBots.clear(); if (telegramOnly) { const own = telegramBot(telegramOnly); for (const chat of given.chats || []) own.start(chat); } }
          else if (what === 'mode') telegramMode = given.mode || '';
          else if (what === 'say') out.id = bot().say(given.text, { chat: given.chat || 555666777, at: Date.now() - (Number(given.ago) || 0) });
          else if (what === 'press') { const message = bot().sent.find((one) => one.id === Number(given.id)); out.data = bot().press(message, given.label); }
          else if (what === 'state') { const own = bot(), { sent, answers, deleted, commands, pending } = own, methods = {}; for (const call of own.calls) methods[call.method] = (methods[call.method] || 0) + 1; out = { ok: true, sent, visible: own.visible(given.chat), files: own.files.map(({ bytes, ...file }) => ({ ...file, head: bytes ? bytes.subarray(0, 4).toString('hex') : '', sha: bytes ? createHash('sha256').update(bytes).digest('hex').slice(0, 16) : '' })), answers, deleted, commands, pending, methods }; }
          else out = { ok: false, message: `không có lệnh ${what}` };
        } catch (error) { out = { ok: false, message: error.message }; }
        res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
        res.end(JSON.stringify(out));
      });
      return;
    }
    if (url.pathname === '/__mock/telegram-file') {
      if (!lastTelegramFile) { res.writeHead(404, { 'content-type': 'text/plain' }); res.end('chưa có tệp'); return; }
      res.writeHead(200, { 'content-type': 'application/octet-stream', 'x-file-name': encodeURIComponent(lastTelegramFile.name), 'access-control-expose-headers': 'x-file-name', 'access-control-allow-origin': '*', 'cache-control': 'no-store' });
      res.end(lastTelegramFile.data); return;
    }
    if (url.pathname === '/__mock/mutate' && CHAOS.mutable) {
      for (let k = 0; k < 2; k++) {
        const r = record(2000 + mutateCount * 2 + k);
        r.stepCode = 'notify-contractor-step-1-tbmt';
        r.publicDate = r.publicDateKqmt = new Date().toISOString();
        r.bidName = `Gói vừa đăng ${mutateCount * 2 + k + 1} — nạo vét kênh`;
        ALL.unshift(r);
      }
      const doi = ALL.find((r) => r.stepCode === 'notify-contractor-step-1-tbmt' && !/vừa đăng/.test(r.bidName));
      doi.bidPrice += 123_000_000;
      mutateCount += 1;
      console.log(`[mock] MUTATE: +2 gói mới, đổi giá ${doi.notifyNo}`);
      res.writeHead(200, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ ok: true, changed: doi.notifyNo }));
      return;
    }
    if (HSMT && url.pathname === '/__mock/hsmt-kieu') { hsmtKinds.set(url.searchParams.get('no') || '*', url.searchParams.get('kieu') || ''); res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); res.end('{"ok":true}'); return; }
    if (HSMT && url.pathname === '/__mock/hsmt-nhan-su') { const no = url.searchParams.get('no') || '*'; if (url.searchParams.get('bat') === '0') hsmtCrew.delete(no); else hsmtCrew.add(no); res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); res.end('{"ok":true}'); return; }
    if (HSMT && HSMT.handle(url, req, res)) return;
    if (KETQUA && url.pathname === '/__mock/ket-qua-kieu') { ketQuaKinds.set(url.searchParams.get('no') || '*', url.searchParams.get('kieu') || ''); res.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }); res.end('{"ok":true}'); return; }
    if (KETQUA && KETQUA.handle(url, req, res)) return;
    if (url.pathname === SEARCH) {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        let env = {}, nhieu = 0, envs = [];
        try {
          let parsed = JSON.parse(body);
          if (typeof parsed === 'string') parsed = JSON.parse(parsed);
          if (Array.isArray(parsed)) { nhieu = parsed.length; envs = parsed; }
          /* Nhiều truy vấn trong một yêu cầu (4.25.2, e-GP 19/12/2026): ghi nhật ký
             theo truy vấn mang nhiều bộ lọc nhất — truy vấn của lượt tra cứu nếu có. */
          env = (Array.isArray(parsed)
            ? parsed.reduce((a, b) => ((b?.query?.[0]?.filters || []).length > (a?.query?.[0]?.filters || []).length ? b : a), parsed[0])
            : parsed) || {};
        } catch {}
        if (!Array.isArray(env.query)) {
          // Yêu cầu phụ (thống kê/gợi ý) — không phải danh sách.
          console.log('[mock] SEARCH phụ (không có query)');
          res.writeHead(200, { 'content-type': 'application/json' });
          res.end(JSON.stringify({ total: ALL.length }));
          return;
        }
        const size = Number(env.pageSize || 10);
        const page = Number(env.pageNumber ?? env.pageNo ?? env.page ?? 0);
        const start = page * size;
        const data = datasetFor(env);
        const content = data.slice(start, start + size);
        searchCount += 1;
        if (CHAOS.cutfirst && (env.query?.[0]?.filters || []).length && cutCount < CHAOS.cutfirst) {
          cutCount += 1;
          console.log(`[mock] SEARCH page=${page} -> CẮT KẾT NỐI (cutfirst ${cutCount}/${CHAOS.cutfirst})`);
          req.socket.destroy();
          return;
        }
        if (CHAOS.flaky && chaosRandom() < CHAOS.flaky) {
          console.log(`[mock] SEARCH page=${page} -> CẮT KẾT NỐI (flaky)`);
          req.socket.destroy();
          return;
        }
        // Yêu cầu KHÔNG mang bộ lọc nào là danh sách mặc định trang tự tải khi mở.
        const macDinh = !(env.query?.[0]?.filters || []).length;
        const delay = (searchCount === 1 && CHAOS.firstslow ? CHAOS.firstslow : 0)
          + (macDinh && CHAOS.nativeslow ? CHAOS.nativeslow : 0) + (CHAOS.slow || 0);
        // Yêu cầu đếm gộp nhiều truy vấn (mọi phần tử xin ≤ 1 bản ghi) ghi riêng, để kịch bản không đếm nhầm là lượt tra cứu.
        const demGop = nhieu > 1 && envs.every((e) => Number(e?.pageSize) <= 1);
        console.log(`[mock] ${demGop ? 'SEARCH-DEM' : 'SEARCH'} page=${page} size=${size} -> ${content.length}/${data.length} bản ghi` +
          (nhieu > 1 && !demGop ? ` (gộp ${nhieu} truy vấn)` : '') +
          (delay ? ` (chậm ${delay} ms)` : '') +
          (env.query ? ` | query.filters=${(env.query[0]?.filters || []).map((f) => f.fieldName).join(',')}` : '') + (env.query?.[0]?.keyWord ? ` | keyWord=“${env.query[0].keyWord}”` : ''));
        setTimeout(() => {
        res.writeHead(200, { 'content-type': 'application/json;charset=UTF-8' });
        const ket = { page: { content, totalPages: Math.ceil(data.length / size), totalElements: data.length, currentPage: page, pageSize: size } };
        /* Nhiều truy vấn: trả lời TỪNG truy vấn theo đúng thứ tự, mỗi truy vấn theo
           bộ lọc và phân trang của chính nó. */
        const ketCua = (e) => {
          const sz = Number(e?.pageSize || 10), pg = Number(e?.pageNumber ?? 0), d = datasetFor(e || {});
          return { page: { content: d.slice(pg * sz, pg * sz + sz), totalPages: Math.ceil(d.length / sz), totalElements: d.length, currentPage: pg, pageSize: sz } };
        };
        res.end(JSON.stringify(nhieu > 1 ? envs.map(ketCua)
          : CHAOS.wrap ? { success: true, data: ket } : ket));
        }, delay);
      });
      return;
    }

    // Trình duyệt tự xin favicon. Nếu để 404 thì kịch bản đếm nó thành LỖI, và
    // một lỗi 404 THẬT sẽ núp ngay sau nó mà không ai để ý.
    /* Một tệp đính kèm (PDF) mà e-GP trả thẳng cho trình duyệt — để thử: trang trong khung
       chuyển tới địa chỉ tệp thì bản Safari phải LƯU TỆP chứ không được dựng nó thành trang. */
    if (url.pathname === '/o/egp-portal-contractor-selection-v2/tep-dinh-kem') {
      console.log('[mock] TỆP đính kèm được tải');
      res.writeHead(200, { 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="HSMT-IB2600000001.pdf"' });
      res.end(Buffer.from('%PDF-1.4\n% tep gia lap\n'));
      return;
    }
    if (url.pathname === '/favicon.ico') {
      res.writeHead(204);
      res.end();
      return;
    }

    if (url.pathname === AREA_LIST) {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        let parsed = {};
        try { parsed = JSON.parse(body) || {}; } catch {}
        const data = areaListFor(parsed);
        console.log(`[mock] AREA areaType=${parsed?.areas?.[0]?.areaType} `
          + `parentCode=${parsed?.areas?.[0]?.parentCode || '-'} -> ${data.length} bản ghi`);
        res.writeHead(200, { 'content-type': 'application/json;charset=UTF-8' });
        res.end(JSON.stringify({ data }));
      });
      return;
    }

    if (url.pathname === PLAN_DETAIL && CHAOS.plandetail) {
      let body = '';
      req.on('data', (c) => (body += c));
      req.on('end', () => {
        let id = ''; try { id = JSON.parse(body).id; } catch { /* thân rỗng */ }
        console.log(`[mock] CHI TIẾT KẾ HOẠCH ${id}`);
        res.writeHead(200, { 'content-type': 'application/json;charset=UTF-8' });
        res.end(JSON.stringify(planDetail(id)));
      });
      return;
    }

    if (url.pathname === LOT_OPEN) {
      res.writeHead(200, { 'content-type': 'application/json;charset=UTF-8' });
      res.end(JSON.stringify(REAL ? realBidders(lotOpenCount++) : [
        { contractorName: 'CÔNG TY TNHH XÂY DỰNG A', taxCode: '3401122219', bidValue: 4683763268 },
        { contractorName: 'CÔNG TY TNHH XÂY DỰNG B', taxCode: '3401080939', bidValue: 4701963066 }
      ]));
      return;
    }

    if (url.pathname.startsWith('/vi/web/guest/') || url.pathname === '/web/guest/home' || url.pathname === '/') {
      // Trang chi tiết một kế hoạch (địa chỉ của nó cũng mang notifyNo=undefined, nên phải xét trước trang biên bản).
      if (CHAOS.plandetail && url.searchParams.get('step') === 'khlcnt') {
        const id = url.searchParams.get('id') || '';
        console.log(`[mock] PAGE chi tiết kế hoạch ${id}`);
        res.writeHead(200, pageHeaders());
        res.end(`<!doctype html><meta charset=utf-8><title>Kế hoạch ${id}</title><body><h1>Chi tiết kế hoạch lựa chọn nhà thầu</h1><script>
          let nhip = 0; (function ban() { const het = performance.now() + ${Number(CHAOS.cpu) || 0} / 4; while (performance.now() < het); if (++nhip < 4) return setTimeout(ban, 0);
            const x = new XMLHttpRequest(); x.open('POST', '${PLAN_DETAIL}'); x.setRequestHeader('content-type', 'application/json'); x.send(JSON.stringify({ id: ${JSON.stringify(id)} })); })();</script></body>`);
        return;
      }
      // Trang chi tiết một biên bản. Cứ 2 gói thì 1 gói KHÔNG gọi lotOpenDetail
      // — đúng tình huống thật, và là chỗ trước đây vòng lặp nằm chết 20 giây.
      if (url.searchParams.get('step') === 'bbmt' || url.searchParams.get('notifyNo')) {
        const no = url.searchParams.get('notifyNo') || '';
        // real: gần như gói nào cũng có biên bản (cứ 6 gói thì 1 gói chưa có), để các bảng nhà thầu dự có dữ liệu mà đo.
        const coDuLieu = REAL ? (Number(no.replace(/\D/g, '')) % 6) !== 1 : (Number(no.replace(/\D/g, '').slice(-1)) % 2) === 0;
        console.log(`[mock] chi tiết ${no} — ${coDuLieu ? 'CÓ' : 'KHÔNG'} trả nhà thầu`);
        res.writeHead(200, pageHeaders());
        res.end(`<!doctype html><meta charset=utf-8><title>Biên bản ${no}</title>
          <body><h1>Biên bản mở thầu ${no}</h1>
          <script>${coDuLieu ? `
            const x = new XMLHttpRequest();
            x.open('POST', '${LOT_OPEN}'); x.send('{}');` : ''}</script></body>`);
        return;
      }
      const gui = () => { res.writeHead(200, pageHeaders()); res.end(PAGE_HTML); };
      // bustslow: chỉ trang đích của cú "nhảy ra" (địa chỉ mang dấu gscb_bust) về chậm.
      const cham = (CHAOS.bustslow && url.searchParams.has('gscb_bust') ? Number(CHAOS.bustslow) : 0) || CHAOS.pageslow || 0;
      console.log(`[mock] PAGE host=${req.headers.host || ''} ${url.pathname}${cham ? ` (chậm ${cham} ms)` : ''}`);
      if (cham) setTimeout(gui, cham); else gui();
      return;
    }

    // GHI RA đường dẫn không khớp. Trước đây im lặng, nên một lỗi 404 trong
    // kịch bản không truy được về đâu — mất cả buổi mới biết nó là gì.
    console.log(`[mock] 404 ${req.method} ${url.pathname}`);
    res.writeHead(404, { 'content-type': 'text/plain' });
    res.end('not found');
  }
);

/* Bắt tay TLS hỏng (trình duyệt không tin chứng chỉ thử, sai giao thức…): yêu cầu không bao giờ tới phần xử lý ở trên, nên
   không ghi lại thì nhật ký trống trơn — đúng thứ đã xảy ra ở lượt chạy đầu của app iOS trên máy mô phỏng. */
server.on('tlsClientError', (error, socket) => console.log(`[mock] BẮT TAY TLS HỎNG từ ${socket && socket.remoteAddress}: ${error && (error.code || '')} ${error && error.message}`));

server.listen(PORT, '127.0.0.1', () => console.log(`[mock] e-GP giả lập chạy ở https://127.0.0.1:${PORT} (${REAL ? REAL_TENDERS.length : ALL.length} gói thầu${REAL ? ', dữ liệu giống thật' : ''})`));
