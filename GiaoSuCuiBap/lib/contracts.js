import { similarWorkType } from './capability.js';
import { normalizeGates } from './hsmt-matrix.js';

function fold(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

/* 4.34.0 — hợp đồng tự khai ghi thêm được những điều E-HSMT hỏi ở mục hợp đồng tương tự: chủ đầu tư, số hợp đồng, ngày ký, ngày hoàn thành, vai trò, phần công ty
   mình làm (khi là liên danh), cấp công trình, hạng mục chính. Trường nào không khai thì không có trong bản ghi: hợp đồng lưu từ các bản trước giữ nguyên dạng. */
/** Loại công trình. Hai loại cuối thêm ở 4.34.0. */
export const WORK_TYPES = Object.freeze([
  { value: 'thuy-loi', label: 'Thủy lợi' }, { value: 'giao-thong', label: 'Giao thông' }, { value: 'cap-thoat', label: 'Cấp thoát nước' }, { value: 'ke-bo', label: 'Kè bờ' },
  { value: 'dan-dung', label: 'Dân dụng' }, { value: 'ha-tang', label: 'Hạ tầng kỹ thuật' }, { value: 'cong-nghiep', label: 'Công nghiệp, điện' }
]);
export const workTypeLabel = (value) => WORK_TYPES.find((one) => one.value === value)?.label || '';
/** Vai trò của công ty trong hợp đồng. Không khai thì là nhà thầu độc lập. */
export const ROLES = Object.freeze([{ value: 'chinh', label: 'Nhà thầu độc lập' }, { value: 'lien-danh', label: 'Thành viên liên danh' }, { value: 'thau-phu', label: 'Nhà thầu phụ' }]);
export const roleLabel = (value) => ROLES.find((one) => one.value === value)?.label || ROLES[0].label;
/** Cấp công trình, từ cao xuống thấp. */
export const GRADES = Object.freeze([{ value: 'dac-biet', label: 'Đặc biệt' }, { value: 'I', label: 'I' }, { value: 'II', label: 'II' }, { value: 'III', label: 'III' }, { value: 'IV', label: 'IV' }]);
export const gradeLabel = (value) => { const hit = GRADES.find((one) => one.value === value); return hit ? (hit.value === 'dac-biet' ? 'cấp đặc biệt' : `cấp ${hit.label}`) : ''; };
/** Thứ hạng cấp: 0 là đặc biệt, 4 là cấp IV; không có cấp thì -1. Cùng thang với lib/chapter3.js. */
export const gradeRank = (value) => GRADES.findIndex((one) => one.value === value);
/** Mỗi máy giữ tối đa chừng này hợp đồng tự khai. */
export const CONTRACTS_MAX = 500;
/** 'YYYY-MM-DD' có thật trên lịch, từ 1990 tới 2100; không phải thì rỗng. */
export function isoDay(value) {
  const m = String(value ?? '').trim().match(/^(\d{4})-(\d{2})-(\d{2})(?:$|T)/); if (!m) return '';
  const [y, month, d] = m.slice(1).map(Number), at = new Date(Date.UTC(y, month - 1, d));
  return y >= 1990 && y <= 2100 && at.getUTCMonth() === month - 1 && at.getUTCDate() === d ? `${m[1]}-${m[2]}-${m[3]}` : '';
}
const short = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);

export function normalizeContract(raw = {}) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const name = String(raw.name || raw.bidName || '').trim().slice(0, 240);
  const workType = raw.workType || similarWorkType(name);
  const price = Number(raw.price);
  const year = Number(raw.year);
  if (!name || name.length < 4) return null;
  const amount = Number.isFinite(price) && price > 0 ? Math.round(price) : 0, own = Math.round(Number(raw.ownValue)), signedDate = isoDay(raw.signedDate), doneDate = isoDay(raw.doneDate), dated = Number((doneDate || signedDate).slice(0, 4));
  const owner = short(raw.owner, 200), contractNo = short(raw.contractNo, 80), works = short(raw.works, 400);
  return {
    id: String(raw.id || '').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80),
    ...(typeof raw.tenderKey==='string'&&raw.tenderKey.trim()?{tenderKey:raw.tenderKey.trim().slice(0,220)}:{}),
    name,
    workType: String(workType || '').slice(0, 40),
    price: amount,
    // Không khai năm mà có ngày hoàn thành (hoặc ngày ký) thì lấy năm của ngày đó.
    year: Number.isFinite(year) && year >= 2000 && year <= 2100 ? year : dated >= 2000 ? dated : 0,
    province: String(raw.province || '').trim().slice(0, 80),
    note: String(raw.note || '').trim().slice(0, 400),
    windowYears: Number.isInteger(Number(raw.windowYears)) && Number(raw.windowYears) >= 1 && Number(raw.windowYears) <= 30 ? Number(raw.windowYears) : null,
    updatedAt: Number.isFinite(Date.parse(raw.updatedAt)) ? new Date(raw.updatedAt).toISOString() : '',
    gates: normalizeGates(raw.gates || raw),
    ...(owner ? { owner } : {}), ...(contractNo ? { contractNo } : {}), ...(signedDate ? { signedDate } : {}), ...(doneDate ? { doneDate } : {}),
    // Hợp đồng đang làm, chưa xong. Đã có ngày hoàn thành thì ngày đó nói thay (ngày ở phía trước nghĩa là chưa xong), không cần cờ này nữa.
    ...(raw.ongoing === true && !doneDate ? { ongoing: true } : {}),
    ...(['lien-danh', 'thau-phu'].includes(raw.role) ? { role: raw.role } : {}),
    // Phần công ty mình làm chỉ có nghĩa khi nhỏ hơn giá hợp đồng; bằng hoặc lớn hơn thì là làm cả hợp đồng.
    ...(Number.isFinite(own) && own > 0 && (!amount || own < amount) ? { ownValue: own } : {}),
    ...(gradeRank(raw.grade) >= 0 ? { grade: raw.grade } : {}), ...(works ? { works } : {})
  };
}

/**
 * Giá trị công ty mình được tính ở hợp đồng này. Liên danh thì chỉ phần mình làm; liên danh mà chưa khai phần đó thì `sure` sai: chưa dám tính cả giá hợp đồng.
 * @returns {{value:number, sure:boolean}}
 */
export function worthOf(contract = {}) {
  const price = Number(contract.price) || 0, own = Number(contract.ownValue) || 0;
  return contract.role === 'lien-danh' && !own ? { value: price, sure: false } : { value: own || price, sure: true };
}
/** Ngày để xét hợp đồng còn trong thời hạn tính: ngày hoàn thành; không khai thì cuối năm đã khai. Hợp đồng đang làm thì chưa có ngày nào. */
export const doneOf = (contract = {}) => (contract.ongoing ? '' : contract.doneDate || (contract.year ? `${contract.year}-12-31` : ''));
/** Hai dòng là một hợp đồng khi trùng tên và trùng số hợp đồng; không có số thì trùng tên và năm. Số hợp đồng kiểu "01/2023/HĐ-XD" nhiều chủ đầu tư cùng dùng nên không lấy riêng làm khoá. */
export function contractKey(contract = {}) {
  const no = fold(contract.contractNo);
  return `${fold(contract.name).slice(0, 90)}|${no}|${no ? '' : contract.year || ''}`;
}
const dataOf = ({ updatedAt, ...rest }) => JSON.stringify(rest);
/**
 * Nhập một loạt hợp đồng (từ tệp Excel) vào danh sách đang có.
 * `mode` 'them': hợp đồng trùng khoá thì cập nhật, còn lại giữ nguyên · 'thay': danh sách sau cùng chỉ gồm các hợp đồng trong tệp.
 * Dòng trong tệp chỉ mang những trường tệp đó có cột: trường khác của hợp đồng đang lưu (ô tự rà soát, cấp đã gõ tay…) được giữ.
 * @returns {{contracts:object[], added:number, updated:number, same:number, removed:number, dropped:number}}
 */
export function mergeContracts(current, incoming, { mode = 'them', now = new Date().toISOString(), newId = () => `hd-${Math.random().toString(36).slice(2, 10)}` } = {}) {
  const had = safeContracts(current), byKey = new Map(had.map((row) => [contractKey(row), row])), seen = new Set(), taken = new Set(), next = []; let added = 0, updated = 0, same = 0;
  // Hợp đồng đang làm chưa có năm hoàn thành; làm xong thì tệp ghi năm, và khoá (tên + năm) đổi theo. Nhận lại nó bằng tên và số hợp đồng, để không thành hai dòng.
  const nameKey = (row) => `${fold(row.name).slice(0, 90)}|${fold(row.contractNo)}`, going = new Map(had.filter((row) => row.ongoing).map((row) => [nameKey(row), row]));
  for (const raw of Array.isArray(incoming) ? incoming : []) {
    const row = normalizeContract({ ...raw, id: '', tenderKey: '' }); if (!row) continue;
    const key = contractKey(row); if (seen.has(key)) continue; seen.add(key);
    const open = going.get(nameKey(row)), old = byKey.get(key) || (open && !taken.has(open.id) ? open : undefined);
    if (!old) { added++; next.push({ ...row, id: String(newId()), updatedAt: now }); continue; }
    taken.add(old.id);
    const merged = normalizeContract({ ...old, ...raw, id: old.id, tenderKey: old.tenderKey, gates: old.gates, updatedAt: now });
    if (dataOf(merged) === dataOf(old)) { same++; next.push(old); } else { updated++; next.push(merged); }
  }
  const kept = mode === 'thay' ? [] : had.filter((row) => !seen.has(contractKey(row)) && !taken.has(row.id)), all = safeContracts([...next, ...kept]);
  return { contracts: all.slice(0, CONTRACTS_MAX), added, updated, same, removed: mode === 'thay' ? had.length - updated - same : 0, dropped: Math.max(0, all.length - CONTRACTS_MAX) };
}

export function safeContracts(raw) {
  const ids = new Set();
  return (Array.isArray(raw) ? raw : []).flatMap((item) => {
    const row = normalizeContract(item);
    if (!row) return [];
    let nextId = row.id || `hd-${ids.size + 1}`;
    let suffix = 1;
    while (ids.has(nextId)) nextId = `${row.id || 'hd'}-${++suffix}`;
    row.id = nextId;
    ids.add(row.id);
    return [row];
  });
}

export function matchContract(tender = {}, contract = {}) {
  const tenderType = similarWorkType(tender.bidName || tender.projectName || '');
  const typeOk = Boolean(tenderType && contract.workType && tenderType === contract.workType)
    || (contract.name && fold(tender.bidName || '').includes(fold(contract.name).slice(0, 18)));
  const price = Number(tender.price);
  let priceOk = null;
  if (contract.price && Number.isFinite(price) && price > 0) {
    priceOk = price <= contract.price * 1.5 && price >= contract.price * 0.25;
  }
  let status = 'chua';
  if (typeOk && priceOk) status = 'dat';
  else if (typeOk && priceOk === false) status = 'thieu';
  else if (!typeOk && contract.workType) status = 'lech-loai';
  return { status, typeOk, priceOk, tenderType, contract };
}

export function bestContractMatch(tender, contracts = []) {
  const rows = (contracts || []).map((c) => matchContract(tender, c));
  const dat = rows.find((r) => r.status === 'dat');
  if (dat) return dat;
  return rows.find((r) => r.typeOk) || rows[0] || { status: 'chua', typeOk: false, priceOk: null, tenderType: similarWorkType(tender.bidName || ''), contract: null };
}

export const MATCH_LABEL = Object.freeze({
  dat: 'Gợi ý HĐ gần loại việc · cần đối chiếu HSMT',
  thieu: 'Quy mô HĐ khác khoảng tham khảo',
  chua: 'Chưa đủ dữ liệu so HĐ tương tự',
  'lech-loai': 'Chưa khớp loại việc trong kho HĐ'
});
