/* ============================================================================
 *  NHÂN SỰ CHỦ CHỐT VÀ THIẾT BỊ THI CÔNG CỦA CÔNG TY (4.35.0)
 *
 *  Người dùng (28/12/2026): "cập nhật thêm nhiều tính năng nữa để hoàn thiện tối đa… xem áp dụng thêm nhiều tính năng của đấu thầu info".
 *  Đối chiếu thì phần mềm đã có tương đương gần hết; chỗ còn hở là nhân sự và thiết bị. Chương III của E-HSMT ngoài hợp đồng tương tự, vốn, doanh thu còn
 *  đòi nhân sự chủ chốt và thiết bị thi công chủ yếu. Bản 4.31.0 đã bóc được hai bảng đó (lib/chapter3.js: `staff`, `gear`) nhưng chỉ liệt kê, chưa so với công ty.
 *
 *  Tệp này giữ:
 *    · danh sách nhân sự và thiết bị của công ty (chuẩn hoá, gộp khi nạp lại);
 *    · cách nhận một chức danh, một loại máy từ chữ người ta hay ghi, và các điều kiện đọc được (trình độ, hạng chứng chỉ, số năm, công suất);
 *    · phép so với hai bảng yêu cầu của một gói: từng vị trí, từng loại máy là đủ, phải xem hay thiếu, kèm lý do;
 *    · giấy tờ sắp hết hạn (chứng chỉ hành nghề, chứng nhận an toàn, kiểm định máy);
 *    · bảng "các gói đã đọc đòi gì".
 *
 *  KỶ LUẬT: máy chỉ so được những gì đọc được. Điều kiện kiểu "đã làm chỉ huy trưởng một công trình cấp III tương tự" thì không so, và khi hồ sơ có ghi thêm điều
 *  kiện như vậy thì KHÔNG BAO GIỜ báo "đủ", chỉ báo "phải xem". Một người chỉ đứng một vị trí trong một gói, một chiếc máy chỉ tính cho một dòng yêu cầu.
 *  Giấy tờ đã hết hạn thì không tính.
 *
 *  Tệp thuần tính toán, không nhập tệp nào khác (lib/capability.js nhập tệp này: thêm đường nhập ngược lại là thành vòng).
 * ========================================================================== */

const fold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9%]+/g, ' ').trim();
const short = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const DAY = 86_400_000;
/** 'YYYY-MM-DD' có thật trên lịch, từ 1990 tới 2100; không phải thì rỗng. (Cùng luật với isoDay ở lib/contracts.js, chép lại để tệp này không phải nhập gì.) */
export function isoDay(value) {
  const m = String(value ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/); if (!m) return '';
  const [y, month, d] = m.slice(1).map(Number), at = new Date(Date.UTC(y, month - 1, d));
  return y >= 1990 && y <= 2100 && at.getUTCMonth() === month - 1 && at.getUTCDate() === d ? `${m[1]}-${m[2]}-${m[3]}` : '';
}
/** Ngày hôm nay theo giờ Việt Nam, dạng 'YYYY-MM-DD'. */
export const todayVN = (now = Date.now()) => new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);
const dmy = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const daysBetween = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / DAY);
const comma = (n) => String(n).replace('.', ',');
const clip = (text, max = 60) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** Mỗi máy giữ tối đa chừng này dòng. */
export const PEOPLE_MAX = 200, MACHINES_MAX = 400;
/** Giấy tờ còn dưới chừng này ngày thì nhắc. */
export const PAPER_SOON_DAYS = 60;

/* ------------------------------------------------------------------ chức danh --- */
/* Thứ tự có nghĩa: "Cán bộ kỹ thuật phụ trách an toàn lao động" là vị trí an toàn, nên an toàn đứng trước kỹ thuật; "kỹ thuật" là chữ chung nhất nên đứng cuối.
   "Chỉ huy phó" không phải chỉ huy trưởng; "đại diện" bỏ dấu ra có chữ "dien" nhưng không phải điện. */
export const JOBS = Object.freeze([
  { id: 'an-toan', label: 'an toàn lao động', test: /an toan|\batld\b|\batvsld\b|\bhse\b|ve sinh (?:moi truong|lao dong)|phong chong chay no|phong chay chua chay|\bpccc\b/ },
  { id: 'chi-huy', label: 'chỉ huy trưởng', test: /chi huy truong|\bcht\b|giam doc (?:du an|dieu hanh)|chu nhiem cong trinh|^chi huy$/ },
  { id: 'trac-dac', label: 'trắc đạc', test: /trac dac|trac dia|do dac/ },
  { id: 'thi-nghiem', label: 'thí nghiệm', test: /thi nghiem/ },
  { id: 'chat-luong', label: 'quản lý chất lượng', test: /chat luong|\bqa\b|\bqc\b|\bkcs\b|nghiem thu|hoan cong/ },
  { id: 'khoi-luong', label: 'khối lượng, thanh toán', test: /khoi luong|du toan|thanh toan|quyet toan|kinh te xay dung/ },
  { id: 'vat-tu', label: 'vật tư, thiết bị', test: /vat tu|vat lieu|cung ung|xe may|thiet bi/ },
  { id: 'co-dien', label: 'cơ điện', test: /co dien|co khi|(?<!dai )\bdien\b/ },
  { id: 'doi-truong', label: 'đội trưởng', test: /doi truong|to truong/ },
  { id: 'lai-may', label: 'công nhân, lái máy', test: /lai may|lai xe|van hanh|cong nhan|\btho\b/ },
  { id: 'ky-thuat', label: 'kỹ thuật thi công', test: /ky thuat|ki thuat|giam sat|hien truong|thi cong/, loose: /ky su|ki su/ }
]);
export const jobLabel = (id) => JOBS.find((one) => one.id === id)?.label || '';
/**
 * Mọi chức danh đọc được trong một ô ("Chỉ huy trưởng; cán bộ kỹ thuật" là hai). Theo thứ tự của JOBS: mục đầu là chức danh chính.
 * "Kỹ sư" là bằng cấp chứ không phải vị trí: "Kỹ sư trắc đạc" là trắc đạc, chỉ "Kỹ sư thủy lợi" (không nói vị trí nào) mới coi là kỹ thuật thi công.
 */
export function jobsOf(text) {
  const hay = fold(text); if (!hay) return [];
  const sure = JOBS.filter((one) => one.test.test(hay)).map((one) => one.id); return sure.length ? sure : JOBS.filter((one) => one.loose?.test(hay)).map((one) => one.id);
}

/* ------------------------------------------------------------------ trình độ, hạng chứng chỉ, số năm --- */
export const DEGREES = Object.freeze([{ value: 'trung-cap', label: 'Trung cấp' }, { value: 'cao-dang', label: 'Cao đẳng' }, { value: 'dai-hoc', label: 'Đại học' }, { value: 'sau-dai-hoc', label: 'Sau đại học' }]);
const DEGREE_RULES = [['sau-dai-hoc', /tien si|thac si|sau dai hoc|cao hoc/], ['dai-hoc', /dai hoc|ky su|ki su|cu nhan|kien truc su/], ['cao-dang', /cao dang/], ['trung-cap', /trung cap|trung hoc chuyen nghiep/]];
export const degreeRank = (value) => DEGREES.findIndex((one) => one.value === value);
export const degreeLabel = (value) => DEGREES.find((one) => one.value === value)?.label || '';
/** Trình độ ghi trong một ô. Ghi mấy mức thì lấy mức cao nhất (hồ sơ của một người). Không nhận ra thì ''. */
export function degreeOf(text) { const hay = fold(text); return hay ? DEGREE_RULES.find(([, test]) => test.test(hay))?.[0] || '' : ''; }
/** Trình độ TỐI THIỂU một yêu cầu đòi: "đại học hoặc cao đẳng" thì cao đẳng là đủ, nên lấy mức thấp nhất được nhắc. */
function degreeNeed(text) { const hay = fold(text), found = DEGREE_RULES.filter(([, test]) => test.test(hay)).map(([id]) => id); return found.length ? found.reduce((low, id) => (degreeRank(id) < degreeRank(low) ? id : low)) : ''; }
const GRADE_RANK = { I: 1, II: 2, III: 3 };
export const CERT_GRADES = Object.freeze(['I', 'II', 'III']);
/** Hạng chứng chỉ hành nghề: "hạng II", "hạng 2". Hạng I là cao nhất. Không ghi thì ''. */
export function certGradeOf(text) { const m = fold(text).match(/\bhang (iii|ii|i|[1-3])\b/); return m ? { i: 'I', ii: 'II', iii: 'III', 1: 'I', 2: 'II', 3: 'III' }[m[1]] : ''; }
/**
 * Số năm kinh nghiệm một yêu cầu đòi. Chỉ nhận con số đứng gần chữ "kinh nghiệm", "tốt nghiệp", "công tác" (hoặc nằm trong ô mở đầu bằng "Kinh nghiệm"); "trong 5 năm gần
 * đây đã làm chỉ huy trưởng một công trình" là điều kiện khác, không phải số năm kinh nghiệm. Xét riêng từng ô điều kiện (`parts`).
 *
 * `vague`: hồ sơ ghi số năm theo cách máy không biết mức nào áp cho ai, nên vị trí đó KHÔNG được báo "đủ":
 *   · ô có chữ "hoặc" ("tối thiểu 05 năm HOẶC tối thiểu 01 hợp đồng", "đại học 3 năm hoặc cao đẳng 5 năm") cho hai cách đáp ứng: con số ở ô đó không dùng để loại người;
 *   · ô nói số năm làm CÔNG VIỆC TƯƠNG TỰ: không phải tổng số năm kinh nghiệm của người đó;
 *   · nhiều mức khác nhau ("đại học: 3 năm; cao đẳng: 5 năm"): lấy mức thấp nhất để loại người (dưới mức thấp nhất thì cách nào cũng trượt), còn lại phải đối chiếu.
 * @returns {{years:number, vague:boolean}}
 */
function yearsNeed(parts) {
  const found = new Set(); let vague = false;
  for (const part of [].concat(parts)) {
    const hay = fold(part), either = /\bhoac\b/.test(hay), similar = /lam cong viec tuong tu|^kinh nghiem cong viec tuong tu/.test(hay), labelled = /^kinh nghiem\b/.test(hay);
    for (const m of hay.matchAll(/(\d{1,2}) nam/g)) {
      const end = m.index + m[0].length, around = hay.slice(Math.max(0, m.index - 40), end + 40);
      if (/^ (?:gan day|tro lai day|gan nhat)/.test(hay.slice(end, end + 14)) || /trong (?:vong )?\d{1,2} nam$/.test(hay.slice(0, end))) continue;
      if (!labelled && !/kinh nghiem|tot nghiep|cong tac|lam viec|trong nghe/.test(around)) continue;
      const n = Number(m[1]); if (!(n >= 1 && n <= 40)) continue;
      if (either || similar) vague = true; else found.add(n);
    }
  }
  return { years: found.size ? Math.min(...found) : 0, vague: vague || found.size > 1 };
}
/* Chữ trong ô điều kiện cho thấy hồ sơ còn đòi điều máy không so được (công trình đã làm, chứng nhận, hợp đồng lao động…). */
const BEYOND = /cong trinh|tuong tu|da (?:tung|lam|dam nhan|thuc hien)|hop dong|bao hiem|chung nhan|xac nhan|quyet dinh|cap [1-4i]/;

/* ------------------------------------------------------------------ loại máy --- */
/* Thứ tự có nghĩa: "ô tô tưới nước", "ô tô chuyển trộn bê tông", "ô tô cẩu" phải được nhận trước "ô tô"; "máy xúc lật" trước "máy xúc"; "bơm bê tông" trước "máy bơm". */
export const GEARS = Object.freeze([
  { id: 'xuc-lat', label: 'máy xúc lật', test: /xuc lat/ },
  { id: 'dao', label: 'máy đào', test: /may dao|may xuc|xuc dao|^dao\b|dao banh (?:xich|lop)|dao gau/ },
  { id: 'ui', label: 'máy ủi', test: /may ui|^ui\b|\bui banh\b/ },
  { id: 'san', label: 'máy san', test: /may san|san gat|san tu hanh/ },
  { id: 'lu', label: 'máy lu', test: /\blu\b|dam (?:rung )?tu hanh|dam banh/ },
  { id: 'dam', label: 'máy đầm', test: /dam coc|dam ban|dam dui|may dam|dam cam tay|dam dat/ },
  { id: 'bom-be-tong', label: 'bơm bê tông', test: /bom be tong/ },
  { id: 'xe-be-tong', label: 'xe trộn bê tông', test: /(?:xe|o to) (?:bon |chuyen )?(?:tron|van chuyen) be tong|xe bon|xe mix/ },
  { id: 'tram-tron', label: 'trạm trộn', test: /tram tron/ },
  { id: 'tron', label: 'máy trộn', test: /may tron|tron be tong|tron vua/ },
  { id: 'khoan-phut', label: 'máy khoan phụt', test: /khoan phut|phut vua|bom vua|bom phut|phut xi mang/ },
  { id: 'khoan', label: 'máy khoan', test: /may khoan|khoan coc|khoan nhoi|khoan dia chat|khoan xoay/ },
  { id: 'dong-coc', label: 'máy đóng, ép cọc', test: /dong coc|ep coc|bua rung|bua dong/ },
  { id: 'cau', label: 'cần cẩu', test: /can cau|can truc|xe cau|o to cau|cau tu hanh|cau thap|cau banh|^cau\b/ },
  { id: 'tuoi', label: 'xe tưới', test: /tuoi nuoc|tuoi nhua|xe tuoi|xi tec|xe tec/ },
  { id: 'o-to', label: 'ô tô tự đổ', test: /o to|xe ben|tu do|xe tai/ },
  { id: 'bom-nuoc', label: 'máy bơm nước', test: /bom nuoc|may bom/ },
  { id: 'phat-dien', label: 'máy phát điện', test: /phat dien/ },
  { id: 'han', label: 'máy hàn', test: /may han/ },
  { id: 'cat-uon', label: 'máy cắt uốn thép', test: /cat uon|cat thep|uon thep|cat sat|uon sat/ },
  { id: 'nen-khi', label: 'máy nén khí', test: /nen khi/ },
  { id: 'rai', label: 'máy rải', test: /may rai|rai tham|rai cap phoi|rai be tong nhua/ },
  { id: 'toan-dac', label: 'máy toàn đạc', test: /toan dac|kinh vi/ },
  { id: 'thuy-binh', label: 'máy thủy bình', test: /thuy binh|thuy chuan/ }
]);
export const gearLabel = (id) => GEARS.find((one) => one.id === id)?.label || '';
/** Loại máy mà hồ sơ mời thầu hay đòi kèm một con số (dung tích gầu, tải trọng, công suất): dòng nào không ghi con số thì phần mềm nhắc. */
export const SIZED_GEARS = Object.freeze(['dao', 'xuc-lat', 'ui', 'san', 'lu', 'o-to', 'tron', 'cau', 'xe-be-tong', 'bom-nuoc', 'phat-dien']);
/** Loại máy của một dòng chữ. Không nhận ra thì ''. */
export function gearOf(text) { const hay = fold(text); return hay ? GEARS.find((one) => one.test.test(hay))?.id || '' : ''; }

/* Công suất, dung tích ghi kèm tên máy. Số kiểu Việt Nam: 0,8 là không phẩy tám. "8-10T", "130÷140CV" là một khoảng. */
const NUM = '(\\d+(?:[.,]\\d+)?)', RANGE = `(?:${NUM}\\s*[-–÷~]\\s*)?${NUM}\\s*`;
const MEASURES = [
  ['m3/h', new RegExp(`${RANGE}m\\s*[3³]\\s*\\/\\s*(?:h|giờ|gio)`, 'giu')],
  ['m3', new RegExp(`${RANGE}(?:m\\s*[3³]|khối|khoi)(?!\\s*\\/)`, 'giu')],
  ['tan', new RegExp(`${RANGE}(?:tấn|tan|t)(?![\\p{L}\\p{N}])`, 'giu')],
  ['lit', new RegExp(`${RANGE}(?:lít|lit|l)(?![\\p{L}\\p{N}])`, 'giu')],
  ['kva', new RegExp(`${RANGE}kva(?![\\p{L}])`, 'giu')],
  ['kw', new RegExp(`${RANGE}kw(?![\\p{L}])`, 'giu')],
  ['cv', new RegExp(`${RANGE}(?:cv|hp|mã lực|ma luc)(?![\\p{L}])`, 'giu')]
];
export const MEASURE_LABEL = Object.freeze({ 'm3/h': 'm³/h', m3: 'm³', tan: 'tấn', lit: 'lít', kw: 'kW', kva: 'kVA', cv: 'CV' });
/**
 * Các con số có đơn vị trong một dòng chữ.
 * @returns {{unit:string, value:number, top:number, max:boolean}[]} `value` và `top`: đầu dưới và đầu trên của khoảng (một con số thì bằng nhau) ·
 *   `max`: con số là mức TRẦN ("không quá 10 tấn"); còn lại là mức sàn
 */
export function measuresOf(text) {
  const raw = String(text ?? '').normalize('NFC'), out = [], taken = [];
  for (const [unit, pattern] of MEASURES) for (const m of raw.matchAll(pattern)) {
    if (taken.some(([from, to]) => m.index < to && m.index + m[0].length > from)) continue;   // "25 m3/h" đã lấy thì không lấy lại "25 m3"
    const high = Number(m[2].replace(',', '.')), low = m[1] ? Number(m[1].replace(',', '.')) : high; if (!(low > 0) || !(high > 0)) continue;
    const before = fold(raw.slice(Math.max(0, m.index - 24), m.index));
    out.push({ unit, value: Math.min(low, high), top: Math.max(low, high), max: /(?:khong qua|toi da|nho hon|duoi|khong lon hon)$/.test(before) || /[≤<]\s*=?\s*$/.test(raw.slice(Math.max(0, m.index - 4), m.index)) });
    taken.push([m.index, m.index + m[0].length]);
  }
  return out;
}

/* ------------------------------------------------------------------ chuẩn hoá danh sách --- */
const idOf = (raw) => String(raw ?? '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 60);
const whole = (value, min, max) => { const n = Math.round(Number(value)); return Number.isFinite(n) && n >= min && n <= max ? n : 0; };
/** Một người: phải có chức danh (không có chức danh thì máy không biết đem so với vị trí nào). */
export function normalizePerson(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const job = short(raw.job, 120), name = short(raw.name, 80); if (job.length < 3 && !jobsOf(job).length) return null;
  const cert = short(raw.cert, 200), degree = degreeRank(raw.degree) >= 0 ? raw.degree : degreeOf(raw.degree), certGrade = GRADE_RANK[raw.certGrade] ? raw.certGrade : certGradeOf(raw.certGrade ? `hạng ${raw.certGrade}` : cert);
  const major = short(raw.major, 120), certExpiry = isoDay(raw.certExpiry), safetyExpiry = isoDay(raw.safetyExpiry), years = whole(raw.years, 1, 60), busyAt = short(raw.busyAt, 120), note = short(raw.note, 200);
  return { id: idOf(raw.id), job, ...(name ? { name } : {}), ...(degree ? { degree } : {}), ...(major ? { major } : {}), ...(cert ? { cert } : {}), ...(certGrade ? { certGrade } : {}), ...(certExpiry ? { certExpiry } : {}),
    ...(years ? { years } : {}), ...(safetyExpiry ? { safetyExpiry } : {}), ...(busyAt ? { busyAt } : {}), ...(note ? { note } : {}) };
}
export const OWNERSHIP = Object.freeze([{ value: 'so-huu', label: 'Sở hữu' }, { value: 'thue', label: 'Thuê' }]);
export const ownLabel = (value) => OWNERSHIP.find((one) => one.value === value)?.label || '';
/** "Thuê", "đi thuê", "huy động" → 'thue'; "sở hữu", "của công ty", "tự có" → 'so-huu'; trống hoặc không nhận ra thì ''. */
export function ownOf(text) { const hay = fold(text); return !hay ? '' : /thue|huy dong|hop dong nguyen tac/.test(hay) ? 'thue' : /so huu|cong ty|tu co|^co$/.test(hay) ? 'so-huu' : ''; }
/** Một dòng thiết bị: phải có loại thiết bị. */
export function normalizeMachine(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const kind = short(raw.kind, 120); if (kind.length < 2) return null;
  const spec = short(raw.spec, 160), plate = short(raw.plate, 60), checkExpiry = isoDay(raw.checkExpiry), busyAt = short(raw.busyAt, 120), note = short(raw.note, 200), own = OWNERSHIP.some((one) => one.value === raw.own) ? raw.own : ownOf(raw.own);
  return { id: idOf(raw.id), kind, count: whole(raw.count, 1, 999) || 1, ...(spec ? { spec } : {}), ...(own ? { own } : {}), ...(plate ? { plate } : {}), ...(checkExpiry ? { checkExpiry } : {}), ...(busyAt ? { busyAt } : {}), ...(note ? { note } : {}) };
}
/** Hai dòng là một người khi trùng họ tên và chức danh; không ghi tên thì trùng chức danh và chứng chỉ. */
export const personKey = (one = {}) => `${fold(one.name)}|${fold(one.job)}|${one.name ? '' : fold(one.cert)}`;
/** Hai dòng là một máy khi trùng loại, thông số và biển số. */
export const machineKey = (one = {}) => `${fold(one.kind)}|${fold(one.spec)}|${fold(one.plate)}`;
function safeList(raw, normalize, keyOf, max, prefix) {
  const ids = new Set(), keys = new Set(), out = [];
  for (const item of Array.isArray(raw) ? raw : []) {
    const row = normalize(item); if (!row) continue; const key = keyOf(row); if (keys.has(key)) continue; keys.add(key);
    let id = row.id || `${prefix}-${out.length + 1}`, n = 1; while (ids.has(id)) id = `${row.id || prefix}-${++n}`;
    ids.add(id); out.push({ ...row, id }); if (out.length >= max) break;
  }
  return out;
}
export const safePeople = (raw) => safeList(raw, normalizePerson, personKey, PEOPLE_MAX, 'ns');
export const safeMachines = (raw) => safeList(raw, normalizeMachine, machineKey, MACHINES_MAX, 'tb');
const freshId = (prefix) => () => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
/**
 * Nạp một loạt dòng (từ tệp Excel) vào danh sách đang có. `mode` 'them': dòng trùng khoá thì cập nhật, còn lại giữ nguyên · 'thay': danh sách sau cùng chỉ gồm các dòng trong tệp.
 * @returns {{list:object[], added:number, updated:number, same:number, removed:number, dropped:number}}
 */
function mergeList(current, incoming, { safe, normalize, keyOf, max, prefix }, { mode = 'them', newId = freshId(prefix) } = {}) {
  const had = safe(current), byKey = new Map(had.map((row) => [keyOf(row), row])), seen = new Set(), next = []; let added = 0, updated = 0, same = 0;
  for (const raw of Array.isArray(incoming) ? incoming : []) {
    const row = normalize({ ...raw, id: '' }); if (!row) continue; const key = keyOf(row); if (seen.has(key)) continue; seen.add(key);
    const old = byKey.get(key);
    if (!old) { added++; next.push({ ...row, id: String(newId()) }); continue; }
    const merged = { ...row, id: old.id }; if (JSON.stringify(merged) === JSON.stringify(old)) { same++; next.push(old); } else { updated++; next.push(merged); }
  }
  const kept = mode === 'thay' ? [] : had.filter((row) => !seen.has(keyOf(row))), all = safe([...next, ...kept]);
  return { list: all.slice(0, max), added, updated, same, removed: mode === 'thay' ? had.length - updated - same : 0, dropped: Math.max(0, next.length + kept.length - max) };
}
const PEOPLE_KIT = { safe: safePeople, normalize: normalizePerson, keyOf: personKey, max: PEOPLE_MAX, prefix: 'ns' }, MACHINE_KIT = { safe: safeMachines, normalize: normalizeMachine, keyOf: machineKey, max: MACHINES_MAX, prefix: 'tb' };
export const mergePeople = (current, incoming, options) => mergeList(current, incoming, PEOPLE_KIT, options);
export const mergeMachines = (current, incoming, options) => mergeList(current, incoming, MACHINE_KIT, options);

/* ------------------------------------------------------------------ giấy tờ sắp hết hạn --- */
const who = (person) => person.name || person.job;
const what = (machine) => [machine.kind, machine.spec, machine.plate].filter(Boolean).join(' ');
/**
 * Giấy tờ đã hết hạn hoặc sắp hết hạn, gần nhất trước.
 * @returns {{type:'chung-chi'|'an-toan'|'kiem-dinh', what:string, label:string, date:string, left:number, expired:boolean, text:string}[]} `what`: tên loại giấy ·
 *   `label`: của ai, của máy nào · `left`: số ngày còn lại (âm là đã hết hạn) · `text`: cả câu, dùng thẳng cho tin nhắn
 */
export function papersDue({ people = [], machines = [] } = {}, now = Date.now(), { days = PAPER_SOON_DAYS } = {}) {
  const today = todayVN(now), out = [];
  const add = (type, kind, label, date, sentence) => { if (!date) return; const left = daysBetween(today, date); if (left > days) return; out.push({ type, what: kind, label, date, left, expired: left < 0, text: `${sentence} ${left < 0 ? `đã hết hạn ngày ${dmy(date)}` : left === 0 ? 'hết hạn hôm nay' : `hết hạn ngày ${dmy(date)}, còn ${left} ngày`}` }); };
  for (const person of safePeople(people)) { add('chung-chi', 'Chứng chỉ hành nghề', who(person), person.certExpiry, `Chứng chỉ hành nghề của ${who(person)}`); add('an-toan', 'Chứng nhận an toàn lao động', who(person), person.safetyExpiry, `Chứng nhận an toàn lao động của ${who(person)}`); }
  for (const machine of safeMachines(machines)) add('kiem-dinh', 'Kiểm định thiết bị', what(machine), machine.checkExpiry, `Kiểm định ${what(machine)}`);
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.label.localeCompare(b.label, 'vi'));
}

/* ------------------------------------------------------------------ so với nhân sự Chương III đòi --- */
const worst = (states) => (states.includes('thieu') ? 'thieu' : states.includes('xem') ? 'xem' : 'du');
const STOP = new Set(['can', 'bo', 'phu', 'trach', 'cong', 'trinh', 'truong', 'nguoi', 'chinh', 'cua', 'cho', 'cac', 'may', 'loai', 'nhan', 'vien']);
const words = (text) => fold(text).split(' ').filter((word) => word.length > 2 && !STOP.has(word));
/** Hai dòng chữ nói cùng một thứ: quá nửa số chữ có nghĩa của dòng yêu cầu nằm trong dòng của công ty. Dùng khi không nhận ra chức danh hay loại máy. */
const alike = (need, have) => { const want = words(need), got = new Set(words(have)); return want.length > 0 && want.filter((word) => got.has(word)).length / want.length >= 0.6; };
const nameOf = (person) => (person.name ? `${person.name} (${person.job})` : person.job);
const moreOf = (item) => (Array.isArray(item.more) ? item.more.filter((one) => typeof one === 'string' && one.trim()).slice(0, 3) : []);

/**
 * Một vị trí hồ sơ đòi → cần gì. `text`: tên vị trí; `more`: các ô điều kiện đi kèm.
 * @returns {{job:string, degree:string, grade:string, cert:boolean, years:number, beyond:boolean}} `cert`: hồ sơ đòi chứng chỉ hành nghề · `beyond`: hồ sơ còn điều kiện máy không so được
 */
export function staffNeed(item = {}) {
  const title = String(item.text || ''), more = Array.isArray(item.more) ? item.more : [], detail = [title, ...more].join(' . ');
  const grade = certGradeOf(detail), span = yearsNeed([title, ...more]);
  return { job: jobsOf(title)[0] || '', degree: degreeNeed(detail), grade, cert: Boolean(grade) || /chung chi/.test(fold(detail)), years: span.years, beyond: span.vague || BEYOND.test(fold(more.join(' . '))) || BEYOND.test(fold(title.replace(/^[^,;(]*/u, ''))) };
}
/** Một người có đứng được vị trí này không. `no`: lý do bị loại; `unsure`: điều chưa khai nên chưa so được. Khác chức danh thì null. */
function personFits(person, need, title, today) {
  const right = need.job ? jobsOf(person.job).includes(need.job) : alike(title, person.job); if (!right) return null;
  const no = [], unsure = [], lower = (text) => text.toLocaleLowerCase('vi-VN');
  // Chứng chỉ chỉ được xét khi vị trí này đòi chứng chỉ: cán bộ kỹ thuật không bị loại vì một chứng chỉ chỉ huy trưởng đã hết hạn.
  if (need.cert) { if (!person.cert && !person.certGrade) unsure.push('chưa khai chứng chỉ hành nghề'); else if (person.certExpiry && person.certExpiry < today) no.push(`chứng chỉ hết hạn ${dmy(person.certExpiry)}`); else if (!person.certExpiry) unsure.push('chưa khai hạn chứng chỉ'); }
  if (need.degree) { if (!person.degree) unsure.push('chưa khai trình độ'); else if (degreeRank(person.degree) < degreeRank(need.degree)) no.push(`trình độ ${lower(degreeLabel(person.degree))}, hồ sơ đòi ${lower(degreeLabel(need.degree))}`); }
  if (need.grade && (person.cert || person.certGrade)) { if (!person.certGrade) unsure.push('chưa khai hạng chứng chỉ'); else if (GRADE_RANK[person.certGrade] > GRADE_RANK[need.grade]) no.push(`chứng chỉ hạng ${person.certGrade}, hồ sơ đòi hạng ${need.grade}`); }
  if (need.years) { if (!person.years) unsure.push('chưa khai số năm kinh nghiệm'); else if (person.years < need.years) no.push(`${person.years} năm kinh nghiệm, hồ sơ đòi ${need.years} năm`); }
  return { no, unsure };
}
/** Xếp người vào chỗ sao cho được nhiều chỗ nhất, mỗi người một chỗ (ghép cặp trên đồ thị hai phía). `options[chỗ]`: những người đứng được, người nên xếp trước đứng đầu. */
function assign(slots, options) {
  const holder = new Map();   // người → chỗ đang đứng
  const place = (slot, seen) => { for (const person of options[slot]) { if (seen.has(person)) continue; seen.add(person); if (!holder.has(person) || place(holder.get(person), seen)) { holder.set(person, slot); return true; } } return false; };
  for (const slot of slots) place(slot, new Set());
  return new Map([...holder].map(([person, slot]) => [slot, person]));
}
/**
 * So bảng nhân sự chủ chốt của một gói với danh sách của công ty.
 * @param {{text:string, count:number, more?:string[]}[]} needs kết quả `staff` của lib/chapter3.js
 * @param {object[]} people danh sách nhân sự đã khai
 * @returns {{state:'du'|'xem'|'thieu'|'chua', text:string, total:number, short:number, items:{text:string, count:number, more:string[], state:string, note:string, have:string[]}[]}|null} null khi gói không có bảng nhân sự
 */
export function matchStaff(needs, people, { now = Date.now() } = {}) {
  const asked = (Array.isArray(needs) ? needs : []).filter((item) => item?.text && Number(item.count) > 0); if (!asked.length) return null;
  const list = safePeople(people), total = asked.reduce((sum, item) => sum + Number(item.count), 0);
  if (!list.length) return { state: 'chua', text: 'Chưa khai nhân sự ở trang Năng lực công ty.', total, short: 0, items: asked.map((item) => ({ text: item.text, count: Number(item.count), more: moreOf(item), state: 'chua', note: '', have: [] })) };
  const today = todayVN(now), parsed = asked.map((item) => staffNeed(item)), fits = asked.map((item, i) => list.map((person) => personFits(person, parsed[i], item.text, today)));
  // Mỗi vị trí cần mấy người thì có bấy nhiêu chỗ. Người đủ mọi điều kiện đọc được đứng trước, rồi tới người còn điều chưa khai.
  const slots = [], options = {}, able = asked.map((item, i) => list.map((person, p) => p).filter((p) => fits[i][p] && !fits[i][p].no.length).sort((a, b) => fits[i][a].unsure.length - fits[i][b].unsure.length));
  asked.forEach((item, i) => { for (let n = 0; n < Number(item.count); n++) { slots.push(`${i}:${n}`); options[`${i}:${n}`] = able[i]; } });
  const placed = assign(slots, options);
  const items = asked.map((item, i) => {
    const mine = slots.filter((slot) => slot.startsWith(`${i}:`)).map((slot) => placed.get(slot)).filter((p) => p !== undefined).sort((a, b) => a - b), need = parsed[i], count = Number(item.count);   // kể tên theo thứ tự đã khai
    const out = list.map((person, p) => ({ person, fit: fits[i][p] })).filter(({ fit }) => fit?.no.length), unsure = [...new Set(mine.flatMap((p) => fits[i][p].unsure))];
    const have = mine.map((p) => `${nameOf(list[p])}${list[p].busyAt ? `, đang ở ${list[p].busyAt}` : ''}`);
    if (mine.length < count) {
      const why = out.length ? ` Không tính: ${out.slice(0, 3).map(({ person, fit }) => `${nameOf(person)} (${fit.no.join('; ')})`).join('; ')}.` : '';
      const head = mine.length ? `Mới xếp được ${mine.length} trong ${count} người` : able[i].length ? 'Người đứng được vị trí này đã phải xếp vào vị trí khác' : out.length ? 'Người đã khai chức danh này không tính được' : need.job ? `Chưa có ai khai chức danh ${jobLabel(need.job)}` : 'Chưa thấy ai khai chức danh này';
      return { text: item.text, count, more: moreOf(item), state: 'thieu', have, note: `${head}.${why}` };
    }
    if (unsure.length || need.beyond) return { text: item.text, count, more: moreOf(item), state: 'xem', have, note: [unsure.length ? `Người được xếp ${unsure.join(', ')}.` : '', need.beyond ? 'Hồ sơ còn điều kiện máy không so được (lĩnh vực của chứng chỉ, kinh nghiệm công việc tương tự, công trình đã làm, giấy tờ khác): đối chiếu các điều kiện ghi kèm.' : ''].filter(Boolean).join(' ') };
    return { text: item.text, count, more: moreOf(item), state: 'du', have, note: '' };
  });
  const state = worst(items.map((item) => item.state)), lack = items.filter((item) => item.state === 'thieu'), short = lack.length;
  const text = short ? `Thiếu ${short} trong ${asked.length} vị trí: ${lack.slice(0, 4).map((item) => clip(item.text)).join('; ')}${short > 4 ? '…' : ''}.`
    : state === 'xem' ? `Xếp đủ người cho ${asked.length} vị trí theo chức danh đã khai. Còn điều kiện phải đối chiếu, xem từng vị trí bên dưới.` : `Xếp đủ người cho ${asked.length} vị trí, các điều kiện đọc được đều đạt.`;
  return { state, text, total, short, items };
}

/* ------------------------------------------------------------------ so với thiết bị Chương III đòi --- */
/**
 * Một dòng thiết bị hồ sơ đòi → loại máy và các con số kèm theo. Một đơn vị mà hồ sơ ghi hai con số khác nhau ("lu 16 tấn, lực rung 25 tấn") thì máy không biết
 * con số nào là công suất: lấy số nhỏ nhất để so và đánh dấu `vague`.
 */
export function gearNeed(item = {}) {
  const title = String(item.text || ''), detail = [title, ...(Array.isArray(item.more) ? item.more : [])].join(' . '), byUnit = new Map();
  for (const one of measuresOf(detail)) { const had = byUnit.get(one.unit); byUnit.set(one.unit, !had ? one : { ...(one.value < had.value ? one : had), vague: had.value !== one.value || had.vague }); }
  return { kind: gearOf(title), measures: [...byUnit.values()] };
}
/** Một máy của công ty có dùng được cho dòng yêu cầu này không. Khác loại thì null. */
function machineFits(machine, need, title, today) {
  const right = need.kind ? gearOf(machine.kind) === need.kind : alike(title, machine.kind); if (!right) return null;
  const no = [], unsure = [], mine = measuresOf(`${machine.kind} ${machine.spec || ''}`);
  if (machine.checkExpiry && machine.checkExpiry < today) no.push(`kiểm định hết hạn ${dmy(machine.checkExpiry)}`);
  for (const want of need.measures) {
    const same = mine.filter((one) => one.unit === want.unit); if (!same.length) { unsure.push(`chưa ghi ${MEASURE_LABEL[want.unit]}`); continue; }
    const ok = same.some((one) => (want.max ? one.value <= want.top : one.top >= want.value));
    if (!ok) no.push(`${comma(same[0].top)} ${MEASURE_LABEL[want.unit]}, hồ sơ đòi ${want.max ? 'không quá' : 'từ'} ${comma(want.max ? want.top : want.value)} ${MEASURE_LABEL[want.unit]}`);
    else if (want.vague) unsure.push(`hồ sơ ghi nhiều con số ${MEASURE_LABEL[want.unit]}`);
  }
  return { no, unsure, size: mine[0]?.top || 0 };
}
const machineText = (machine, n) => `${n > 1 ? `${n} ` : ''}${[machine.kind, machine.spec].filter(Boolean).join(' ')}${machine.own === 'thue' ? ' (thuê)' : ''}`;
/**
 * So bảng thiết bị thi công của một gói với danh sách của công ty. Dòng đòi công suất lớn được chọn máy trước; mỗi dòng lấy máy vừa đủ trước, để dành máy lớn.
 * @returns {{state:'du'|'xem'|'thieu'|'chua', text:string, total:number, short:number, rented:boolean, items:{text:string, count:number, state:string, note:string, have:string[]}[]}|null}
 */
export function matchGear(needs, machines, { now = Date.now() } = {}) {
  const asked = (Array.isArray(needs) ? needs : []).filter((item) => item?.text && Number(item.count) > 0); if (!asked.length) return null;
  const list = safeMachines(machines), total = asked.reduce((sum, item) => sum + Number(item.count), 0);
  if (!list.length) return { state: 'chua', text: 'Chưa khai thiết bị ở trang Năng lực công ty.', total, short: 0, rented: false, items: asked.map((item) => ({ text: item.text, count: Number(item.count), more: moreOf(item), state: 'chua', note: '', have: [] })) };
  const today = todayVN(now), left = new Map(list.map((machine) => [machine.id, machine.count])), parsed = asked.map((item) => gearNeed(item)), items = []; let rented = false;
  const strict = (need) => Math.max(0, ...need.measures.filter((one) => !one.max).map((one) => one.value)), order = asked.map((item, i) => i).sort((a, b) => strict(parsed[b]) - strict(parsed[a]) || a - b);
  for (const i of order) {
    const item = asked[i], need = parsed[i], count = Number(item.count), fits = list.map((machine) => ({ machine, fit: machineFits(machine, need, item.text, today) })).filter(({ fit }) => fit);
    const usable = fits.filter(({ fit }) => !fit.no.length).sort((a, b) => a.fit.unsure.length - b.fit.unsure.length || a.fit.size - b.fit.size), out = fits.filter(({ fit }) => fit.no.length), taken = []; let need_left = count;
    for (const { machine, fit } of usable) { const n = Math.min(left.get(machine.id), need_left); if (n <= 0) continue; left.set(machine.id, left.get(machine.id) - n); need_left -= n; taken.push({ machine, n, unsure: fit.unsure }); if (machine.own === 'thue') rented = true; }
    const sure = taken.filter((one) => !one.unsure.length).reduce((n, one) => n + one.n, 0), all = taken.reduce((n, one) => n + one.n, 0), have = taken.map(({ machine, n }) => machineText(machine, n));
    const why = out.length ? ` Không tính: ${out.slice(0, 3).map(({ machine, fit }) => `${machineText(machine, machine.count)} (${fit.no.join('; ')})`).join('; ')}.` : '';
    const base = { text: item.text, count, more: moreOf(item), have };
    items[i] = sure >= count ? { ...base, state: 'du', note: '' }
      : all >= count ? { ...base, state: 'xem', note: `Có ${all} chiếc đúng loại, nhưng ${[...new Set(taken.flatMap((one) => one.unsure))].join(', ')} nên chưa so chắc được công suất.${why}` }
        : { ...base, state: 'thieu', note: `${all ? `Mới có ${all} trong ${count} chiếc` : usable.length ? 'Máy đúng loại đã phải tính cho dòng khác' : out.length ? 'Máy đúng loại không tính được' : 'Chưa có máy loại này trong danh sách'}.${why}` };
  }
  const state = worst(items.map((item) => item.state)), lack = items.filter((item) => item.state === 'thieu'), short = lack.length;
  const text = short ? `Thiếu ${short} trong ${asked.length} loại máy: ${lack.slice(0, 4).map((item) => clip(item.text)).join('; ')}${short > 4 ? '…' : ''}.`
    : state === 'xem' ? `Đủ ${asked.length} loại máy theo tên, còn loại chưa so chắc được công suất. Xem từng loại bên dưới.` : `Đủ ${asked.length} loại máy hồ sơ đòi.${rented ? ' Trong đó có máy thuê: nhớ kèm hợp đồng thuê.' : ''}`;
  return { state, text, total, short, rented, items };
}

/* ------------------------------------------------------------------ các gói đã đọc đòi gì --- */
/**
 * Gom yêu cầu nhân sự, thiết bị của các gói đã đọc Chương III: chức danh nào, loại máy nào được đòi ở nhiều gói nhất, một gói đòi nhiều nhất mấy người, mấy chiếc;
 * công ty đang có bao nhiêu. Để biết nên bổ sung ai, sắm hay thuê máy gì.
 * @param {{needs?:{staff?:object[], gear?:object[]}}[]} entries các mục đã đọc (lib/runtime-needs.js)
 * @returns {{packs:number, staff:{id:string, label:string, packs:number, most:number, have:number}[], gear:{id:string, label:string, packs:number, most:number, have:number}[]}}
 */
export function demandOf(entries, { people = [], machines = [] } = {}) {
  const staff = new Map(), gear = new Map(); let packs = 0;
  const tally = (map, rows, idOf2, labelOf) => {
    const once = new Map(); for (const item of rows || []) { const id = idOf2(item.text), n = Number(item.count); if (id && n > 0) once.set(id, (once.get(id) || 0) + n); }
    for (const [id, n] of once) { const row = map.get(id) || { id, label: labelOf(id), packs: 0, most: 0 }; row.packs++; row.most = Math.max(row.most, n); map.set(id, row); }
  };
  for (const entry of Array.isArray(entries) ? entries : []) {
    const needs = entry?.needs; if (!needs?.staff?.length && !needs?.gear?.length) continue; packs++;
    tally(staff, needs.staff, (text) => jobsOf(text)[0] || '', jobLabel); tally(gear, needs.gear, gearOf, gearLabel);
  }
  const mine = safePeople(people), fleet = safeMachines(machines), done = (map, have) => [...map.values()].map((row) => ({ ...row, have: have(row.id) })).sort((a, b) => b.packs - a.packs || b.most - a.most || a.label.localeCompare(b.label, 'vi'));
  return { packs, staff: done(staff, (id) => mine.filter((person) => jobsOf(person.job).includes(id)).length), gear: done(gear, (id) => fleet.filter((machine) => gearOf(machine.kind) === id).reduce((n, machine) => n + machine.count, 0)) };
}
