/** Hồ sơ năng lực công ty — chấm điểm bổ sung, không thay thế tiêu chí e-GP. */
import { safePeople, safeMachines } from './resources.js';

function fold(value) {
  return String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

function lines(value) {
  const rows = Array.isArray(value) ? value : String(value ?? '').split(/\r?\n|;/);
  return [...new Map(rows.map((x) => String(x).trim().slice(0, 160)).filter((x) => fold(x))
    .map((x) => [fold(x), x])).values()];
}

export function normalizeCapability(raw = {}) {
  raw = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const trades = lines(raw.trades).slice(0, 40);
  const equipment = lines(raw.equipment).slice(0, 40);
  const staff = lines(raw.staff).slice(0, 20);
  const avoid = lines(raw.avoidProvinces).slice(0, 20);
  const maxComfort = Number(raw.maxComfortPrice);
  const money = (value) => { const n = Number(value); return Number.isFinite(n) && n > 0 ? Math.min(1e15, Math.round(n)) : 0; };
  const taxDigits = String(raw.taxCode ?? '').trim().replace(/^vn/i, '').replace(/[^0-9]/g, '');
  const people = safePeople(raw.people), machines = safeMachines(raw.machines);
  return {
    trades,
    equipment,
    staff,
    avoidProvinces: avoid,
    maxComfortPrice: Number.isFinite(maxComfort) && maxComfort > 0 ? Math.round(maxComfort) : 0,
    notes: String(raw.notes || '').trim().slice(0, 2000),
    // 4.22.0 — ba số để đối chiếu yêu cầu E-HSMT và thống kê lịch sử của chính công ty. Để trống
    // thì các bảng đối chiếu ghi "chưa có dữ liệu", không đoán.
    taxCode: taxDigits.length === 10 || taxDigits.length === 13 ? taxDigits.slice(0, 10) : '',
    avgRevenue: money(raw.avgRevenue),
    liquidAssets: money(raw.liquidAssets),
    // 4.35.0 — danh sách nhân sự chủ chốt và thiết bị thi công (lib/resources.js), để so với hai bảng yêu cầu ở Chương III. Chưa khai thì không có hai khoá
    // này: hồ sơ lưu từ các bản trước giữ nguyên dạng.
    ...(people.length ? { people } : {}),
    ...(machines.length ? { machines } : {})
  };
}

export function capabilityHaystack(tender = {}) {
  return fold([tender.bidName, tender.projectName, tender.fieldRaw, tender.location, tender.rawText]
    .filter(Boolean).join(' '));
}

export function applyCapability(tender = {}, capability = {}) {
  const cap = normalizeCapability(capability);
  const hay = capabilityHaystack(tender);
  const reasons = [];
  let delta = 0;
  if (!hay && !tender.price) return { delta: 0, reasons, hits: [] };

  const tradeHits = cap.trades.filter((t) => hay.includes(fold(t)));
  if (tradeHits.length) {
    delta += Math.min(10, tradeHits.length * 3);
    reasons.push(`Khớp nghề công ty: ${tradeHits.slice(0, 3).join(', ')}`);
  } else if (cap.trades.length) {
    delta -= 4;
    reasons.push('Chưa thấy nghề đã khai trong tên gói công khai');
  }

  const equipHits = cap.equipment.filter((t) => hay.includes(fold(t)));
  if (equipHits.length) {
    delta += Math.min(4, equipHits.length * 2);
    reasons.push(`Gợi ý thiết bị: ${equipHits.slice(0, 2).join(', ')}`);
  }

  const avoidHits = cap.avoidProvinces.filter((p) => fold(tender.location || '').includes(fold(p)));
  if (avoidHits.length) {
    delta -= 12;
    reasons.push(`Địa bàn đang tránh: ${avoidHits.slice(0, 2).join(', ')}`);
  }

  if (cap.maxComfortPrice && Number.isFinite(Number(tender.price)) && Number(tender.price) > cap.maxComfortPrice) {
    delta -= 8;
    reasons.push('Giá gói vượt trần tự tin của công ty');
  }

  return { delta: Math.max(-15, Math.min(12, delta)), reasons, hits: tradeHits };
}

export const CHECKLIST_ITEMS = Object.freeze([
  { id: 'hsmt', label: 'Đã tải và đọc HSMT' },
  { id: 'lamro', label: 'Đã làm rõ HSMT (nếu cần)' },
  { id: 'baodam', label: 'Đủ bảo đảm dự thầu' },
  { id: 'tuongtu', label: 'Có hợp đồng tương tự' },
  { id: 'nhansu', label: 'Bố trí nhân sự chủ chốt' },
  { id: 'thietbi', label: 'Bố trí thiết bị thi công' },
  { id: 'gia', label: 'Đã lập giá dự thầu' },
  { id: 'nop', label: 'Sẵn sàng nộp trên e-GP' }
]);

export const CHECKLIST_XL_EXTRA = Object.freeze([
  { id: 'bienphap', label: 'Thuyết minh biện pháp thi công' },
  { id: 'bave', label: 'Đã rà bản vẽ / khối lượng' }
]);

export const CHECKLIST_TVGS_EXTRA = Object.freeze([
  { id: 'chungchi', label: 'Chứng chỉ hành nghề giám sát' },
  { id: 'nhatky', label: 'Mẫu nhật ký / biên bản giám sát' }
]);

export function checklistItemsFor(category = '') {
  const extra = category === 'TV_SUPERVISION'
    ? CHECKLIST_TVGS_EXTRA
    : category === 'XL' || category === 'HON_HOP'
      ? CHECKLIST_XL_EXTRA
      : [];
  return [...CHECKLIST_ITEMS, ...extra];
}

export function emptyChecklist(category = '') {
  return Object.fromEntries(checklistItemsFor(category).map((item) => [item.id, false]));
}

export function checklistProgress(state = {}, category = '') {
  const list = checklistItemsFor(category);
  state = state && typeof state === 'object' ? state : {};
  const raw = state.items || state;
  const items = Object.fromEntries(list.map((item) => [item.id, raw[item.id] === true]));
  const total = list.length;
  const done = list.filter((item) => items[item.id]).length;
  return { items, total, done, ratio: done / total, owner: state.owner || '', category };
}

export function similarWorkType(name = '') {
  const hay = fold(name);
  const types = [
    ['thuy-loi', ['thuy loi', 'kenh', 'kenh muong', 'ho chua', 'dap', 'tram bom', 'nao vet']],
    ['cap-thoat', ['cap nuoc', 'thoat nuoc', 'cong thoat', 'tram xu ly']],
    ['ke-bo', ['ke bo', 'ke song', 'chong sat lo']],
    ['dan-dung', ['truong hoc', 'tram y te', 'nha van hoa', 'tru so']],
    ['giao-thong', ['duong giao thong', 'duong be tong', 'duong betong', 'duong nhua', 'cau duong', 'cau giao thong', 'cong qua duong', 'duong noi']]
  ];
  for (const [key, words] of types) {
    if (words.some((w) => (` ${hay} `).includes(` ${w} `))) return key;
  }
  return '';
}
