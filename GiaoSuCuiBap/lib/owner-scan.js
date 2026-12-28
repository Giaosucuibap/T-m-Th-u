/* ============================================================================
 *  lib/owner-scan.js — CẬP NHẬT CHỦ ĐẦU TƯ CỦA MỘT TỈNH TỪ e-GP (4.36.0)
 *
 *  Từ 01/07/2025 cấp huyện giải thể, xã phường nhập lại, nhiều Ban và doanh nghiệp đổi tên. Danh mục soạn sẵn trong phần mềm chỉ có các
 *  Ban quản lý dự án tra được trên mạng; UBND xã phường, sở ngành, trung tâm, công ty thì chỉ e-GP có đủ, và tên đúng cũng chỉ e-GP có.
 *
 *  Lượt này đọc DANH SÁCH KẾ HOẠCH LỰA CHỌN NHÀ THẦU của một tỉnh, từng tháng một kể từ 07/2025. Gói nào muốn lựa chọn nhà thầu cũng phải
 *  có kế hoạch, nên đơn vị nào còn làm chủ đầu tư thì có mặt ở đây, kèm mã e-GP và tên đúng như e-GP ghi trên hồ sơ.
 *  Mỗi kế hoạch là một hồ sơ làm chứng cho danh bạ đơn vị (lib/organization-directory.js): tên lấy theo hồ sơ mới nhất.
 *
 *  Chạy bằng chính trang e-GP đang mở trên máy người dùng (lib/runtime-discover.js). Không gọi máy chủ nào khác, không gửi gì đi đâu.
 *
 *  SỔ CÁC THÁNG ĐÃ ĐỌC, mỗi tỉnh một sổ. Tháng đã đọc hết thì lần sau khỏi đọc lại; riêng ba tháng gần nhất thì đọc lại, vì kế hoạch phê
 *  duyệt cuối tháng có thể đăng muộn vài ngày. e-GP lọc theo NGÀY PHÊ DUYỆT kế hoạch (xem lib/khlcnt.js).
 *  Tháng nhiều kế hoạch hơn một câu hỏi đọc được (1.500) thì chia ba phần, vẫn nhiều thì chia sáu; chia sáu vẫn không hết thì ghi là
 *  CHƯA ĐỌC HẾT, không coi là đủ.
 *
 *  Mọi hàm ở đây đều thuần; kiểm thử trong tests/chu-dau-tu-436.test.mjs.
 * ========================================================================== */
import { buildKhlcntQuery, normalizeKhlcntPlan } from './khlcnt.js';
import { cleanText, VN_UTC_OFFSET_HOURS } from './core.js';
import { provinceIdentity, isEgpOrganizationCode, directoryFold, recordDayOf, ownerGroup, OWNER_GROUP_SHORT, OWNER_GROUP_ORDER, MERGER_DAY } from './organization-directory.js';

export const OWNER_BOOK_KEY = 'ownerScanBook';
/** Tháng đầu tiên phải đọc: chính quyền sau sắp xếp hoạt động từ 01/07/2025. */
export const SCAN_FROM = MERGER_DAY.slice(0, 7);
export const MONTH_PAGES = 30, PAGE_ROWS = 50, REREAD_MONTHS = 3, REREAD_AFTER_MS = 12 * 3_600_000;
const GRAINS = [1, 3, 6], VN = VN_UTC_OFFSET_HOURS * 3_600_000;

export const monthLabel = (month) => `${month.slice(5, 7)}/${month.slice(0, 4)}`;
const monthOf = (ms) => new Date(ms + VN).toISOString().slice(0, 7);
/** Các tháng từ 07/2025 tới tháng hiện tại theo giờ Việt Nam, cũ trước. */
export function monthsSince(now, from = SCAN_FROM) {
  const out = [], end = monthOf(now);
  let [year, month] = from.split('-').map(Number);
  for (let guard = 0; guard < 600; guard++) {
    const key = `${year}-${String(month).padStart(2, '0')}`;
    if (key > end) break;
    out.push(key);
    if (++month > 12) { month = 1; year++; }
  }
  return out;
}
const lastDay = (month) => { const [year, at] = month.split('-').map(Number); return new Date(Date.UTC(year, at, 0)).getUTCDate(); };
/** Chia một tháng thành các khoảng ngày [đầu, cuối]: 1 phần là cả tháng; 3 phần là 1–10, 11–20, 21–hết; 6 phần là mỗi phần năm ngày. */
export function partsOf(month, grain = 1) {
  const end = lastDay(month);
  if (grain <= 1) return [[1, end]];
  const size = grain === 3 ? 10 : 5, out = [];
  for (let i = 0; i < grain; i++) out.push([i * size + 1, i === grain - 1 ? end : (i + 1) * size]);
  return out;
}
/** Khoảng thời gian (mili-giây) của các ngày [đầu, cuối] trong một tháng, theo giờ Việt Nam. */
export function dayRange(month, [first, last]) {
  const [year, at] = month.split('-').map(Number);
  return { from: Date.UTC(year, at - 1, first) - VN, to: Date.UTC(year, at - 1, last + 1) - VN - 1 };
}
/** Một câu hỏi: mọi kế hoạch của tỉnh phê duyệt trong khoảng ngày này, không lọc loại gói (Ban mới lập thường đăng gói tư vấn trước). */
export const scanTask = (month, part, provinces, grain = 1) => ({ step: 'units', mode: 'khlcnt', month, part, grain,
  query: buildKhlcntQuery({ provinces, dateRange: dayRange(month, part) }), maxPages: MONTH_PAGES, purpose: 'results' });
export const monthTasks = (month, provinces, grain = 1) => partsOf(month, grain).map((part) => scanTask(month, part, provinces, grain));
/** Độ chia mịn hơn kế tiếp; đã mịn nhất thì trả 0. */
export const finer = (grain) => GRAINS[GRAINS.indexOf(grain) + 1] || 0;

/** Câu hỏi vừa xong đã chạm trần trang: thay bằng các câu mịn hơn cho đúng khoảng ngày đó, và các tháng chưa hỏi cũng dùng độ chia mới.
 *  Trả hàng việc mới (`rows` là các dòng tiến độ đi kèm, `blank` tạo dòng mới cho một câu hỏi). */
export function replan(queryBatch, rows, qi, provinces, grain, blank) {
  const task = queryBatch[qi], inside = partsOf(task.month, grain).filter(([first, last]) => first >= task.part[0] && last <= task.part[1]);
  const split = inside.map((part) => scanTask(task.month, part, provinces, grain));
  const months = [...new Set(queryBatch.slice(qi + 1).filter((next) => next.month !== task.month).map((next) => next.month))];
  const sameMonth = queryBatch.map((next, i) => ({ next, row: rows[i] })).slice(qi + 1).filter(({ next }) => next.month === task.month);
  const later = months.flatMap((month) => monthTasks(month, provinces, grain));
  return {
    queryBatch: [...queryBatch.slice(0, qi + 1), ...split, ...sameMonth.map(({ next }) => next), ...later],
    steps: [...rows.slice(0, qi + 1), ...split.map(blank), ...sameMonth.map(({ row }) => row), ...later.map(blank)]
  };
}

/** Sổ đọc từ bộ nhớ: sai dạng thì bỏ phần sai, không làm hỏng cả sổ. */
export function safeOwnerBook(raw) {
  const places = {}, source = raw?.schema === 1 && raw.places && typeof raw.places === 'object' && !Array.isArray(raw.places) ? raw.places : {};
  for (const [key, one] of Object.entries(source)) {
    if (!one || typeof one !== 'object' || !key || key !== provinceIdentity(key)) continue;
    const months = {};
    for (const [month, row] of Object.entries(one.months && typeof one.months === 'object' ? one.months : {})) {
      if (!/^\d{4}-(?:0[1-9]|1[0-2])$/.test(month) || !row || !Number.isFinite(Date.parse(row.at))) continue;
      months[month] = { at: new Date(Date.parse(row.at)).toISOString(), plans: Math.max(0, Math.trunc(Number(row.plans)) || 0) };
    }
    places[key] = { name: cleanText(one.name).slice(0, 80), grain: GRAINS.includes(Number(one.grain)) ? Number(one.grain) : 1, months,
      at: Number.isFinite(Date.parse(one.at)) ? new Date(Date.parse(one.at)).toISOString() : '' };
  }
  return { schema: 1, places };
}
/** Tháng phải đọc trong lượt này, MỚI TRƯỚC: chưa đọc xong lần nào, hoặc là một trong ba tháng gần nhất mà lần đọc đã quá nửa ngày. */
export function monthsToRead(place, now) {
  const all = monthsSince(now), recent = new Set(all.slice(-REREAD_MONTHS));
  return all.filter((month) => { const row = place?.months?.[month]; return !row || (recent.has(month) && now - Date.parse(row.at) > REREAD_AFTER_MS); }).reverse();
}
/** Ghi một tháng đã đọc hết vào sổ của tỉnh. */
export function closeMonth(book, key, { name, month, plans, grain, at }) {
  const safe = safeOwnerBook(book), place = safe.places[key] || { name: '', grain: 1, months: {}, at: '' };
  return { schema: 1, places: { ...safe.places, [key]: { ...place, name: cleanText(name).slice(0, 80) || place.name, grain: GRAINS.includes(grain) ? Math.max(grain, place.grain) : place.grain, at,
    months: { ...place.months, [month]: { at, plans: Math.max(0, Math.trunc(Number(plans)) || 0) } } } } };
}

const MONTHS_SHOWN = 6;
const monthList = (months) => { const sorted = [...months].sort(); return `${sorted.slice(0, MONTHS_SHOWN).map(monthLabel).join(', ')}${sorted.length > MONTHS_SHOWN ? ` và ${sorted.length - MONTHS_SHOWN} tháng nữa` : ''}`; };
/** Tình trạng sổ của một tỉnh, cho màn hình: đã đọc mấy tháng, còn tháng nào, lần gần nhất. */
export function bookView(book, key, now) {
  const place = safeOwnerBook(book).places[key] || null, all = monthsSince(now), read = all.filter((month) => place?.months?.[month]), left = all.filter((month) => !place?.months?.[month]);
  return { key, months: all.length, read: read.length, left, leftText: left.length ? monthList(left) : '', at: place?.at || '', from: monthLabel(all[0] || SCAN_FROM),
    plans: read.reduce((sum, month) => sum + (place.months[month].plans || 0), 0), due: monthsToRead(place, now).length };
}

/** Rút một kế hoạch e-GP trả về thành hồ sơ làm chứng gọn cho danh bạ: mã kế hoạch, đường dẫn, tỉnh, ngày, và TỪNG CẶP tên – mã đúng như
 *  bản ghi ghi (tên nào đi với mã nấy). Bản ghi không có mã đơn vị hợp lệ hoặc không ghi tỉnh thì bỏ. */
export function witnessOf(raw) {
  const plan = normalizeKhlcntPlan(raw);
  if (!plan) return null;
  const pair = (code, name) => (isEgpOrganizationCode(cleanText(code)) && typeof name === 'string' && cleanText(name) ? { code: cleanText(code), name: cleanText(name) } : null);
  const owner = pair(raw.procuringEntityCode, raw.procuringEntityName), investor = pair(raw.investorCode, raw.investorName);
  const locations = (plan.locations || []).map((spot) => ({ provCode: cleanText(spot.provCode ?? spot.provinceCode), provName: cleanText(spot.provName ?? spot.provinceName) })).filter((spot) => spot.provCode || spot.provName);
  if ((!owner && !investor) || !locations.length || !plan.detailUrl) return null;
  // Một tỉnh ghi nhiều xã thì bản ghi lặp lại tỉnh đó nhiều lần: giữ một.
  const places = [...new Map(locations.map((spot) => [`${spot.provCode}|${spot.provName}`, spot])).values()];
  return { key: plan.key, planNo: plan.planNo, version: plan.version, detailUrl: plan.detailUrl, locations: places, publicDate: plan.publicDate || '', decisionDate: plan.decisionDate || '',
    ...(investor ? { investorCode: investor.code, investorName: investor.name } : {}), ...(owner ? { procuringEntityCode: owner.code, procuringEntityName: owner.name } : {}) };
}
/** Gom hồ sơ làm chứng của một tháng: mỗi (mã, tên) giữ hồ sơ MỚI NHẤT và hồ sơ CŨ NHẤT, đủ để biết tên nào dùng từ khi nào tới khi nào. */
export function keepWitness(bag, witness) {
  const day = recordDayOf(witness);
  for (const [codeField, nameField] of [['investorCode', 'investorName'], ['procuringEntityCode', 'procuringEntityName']]) {
    if (!witness[codeField]) continue;
    const row = { key: witness.key, planNo: witness.planNo, version: witness.version, detailUrl: witness.detailUrl, locations: witness.locations, publicDate: witness.publicDate, decisionDate: witness.decisionDate, [codeField]: witness[codeField], [nameField]: witness[nameField] };
    const id = `${witness[codeField].toLowerCase()}|${directoryFold(witness[nameField])}|${codeField}`, had = bag[id];
    if (!had) { bag[id] = { day, new: row, old: null, oldDay: day }; continue; }
    if (day > had.day) { if (!had.old) { had.old = had.new; had.oldDay = had.day; } had.new = row; had.day = day; }
    else if (day && day < had.oldDay) { had.old = row; had.oldDay = day; }
  }
  return bag;
}
/** Các hồ sơ đem ghi vào danh bạ, cũ trước, mới sau. */
export const witnessRows = (bag) => Object.values(bag || {}).flatMap((had) => [had.old, had.new].filter(Boolean)).sort((a, b) => recordDayOf(a).localeCompare(recordDayOf(b)));

/** Đếm các đơn vị máy đã gặp trên e-GP ở một tỉnh, theo nhóm. `entries` là danh bạ đã gộp (mỗi mã một dòng cho mỗi tỉnh). */
export function census(entries, province) {
  const key = provinceIdentity(province), groups = Object.fromEntries(OWNER_GROUP_ORDER.map((group) => [group, 0]));
  let total = 0, active = 0, stale = 0, renamed = 0, undated = 0;
  for (const entry of entries || []) {
    if (entry?.status !== 'observed' || provinceIdentity(entry.provinceName) !== key) continue;
    total++;
    const last = entry.lastRecordAt || '';
    if (!last) undated++; else if (last < MERGER_DAY) stale++; else { active++; groups[OWNER_GROUP_ORDER.includes(entry.group) ? entry.group : ownerGroup(entry.name)]++; }
    if ((entry.nameDays || []).filter((pair) => pair?.[1]).length > 1) renamed++;
  }
  return { total, active, stale, undated, renamed, groups };
}
/** "95 xã, phường; 14 Ban quản lý dự án; 31 sở, ngành; 12 đơn vị loại khác": chỉ nhóm có đơn vị, nhóm đông trước, tối đa `limit` nhóm. */
export function groupsText(groups, limit = 4) {
  const rows = OWNER_GROUP_ORDER.filter((group) => group !== 'khac').map((group) => [group, Number(groups?.[group]) || 0]).filter(([, count]) => count > 0).sort((a, b) => b[1] - a[1]), few = (count) => count.toLocaleString('vi-VN');
  const rest = rows.slice(limit).reduce((sum, [, count]) => sum + count, 0) + (Number(groups?.khac) || 0);
  return [...rows.slice(0, limit).map(([group, count]) => `${few(count)} ${OWNER_GROUP_SHORT[group]}`), ...(rest ? [`${few(rest)} đơn vị loại khác`] : [])].join('; ');
}
