import { parseInvestorFilter } from './investor-filter.js';
import { buildTbmtQueries } from './kqlcnt.js';
import { coverageOf } from './match-gate.js';
import { passesHardFilter } from './hard-filter.js';
import { keywordScopes } from './keyword-any.js';

/** e-GP nhận MỘT khối từ khoá mỗi câu hỏi. Có chủ đầu tư thì mỗi chủ đầu tư một câu (từ khoá so tại máy); không có thì mỗi cụm từ khoá
 * nối bằng dấu phẩy một câu (4.27.0). Không tự đặt ra cú pháp "hoặc" cho e-GP. */
export function investorScopes(scope = {}) {
  const parsed = parseInvestorFilter(scope.investor);
  if (!parsed.ok) throw new Error(parsed.message);
  return parsed.terms.length ? parsed.terms.map(investor => ({...scope, investor}))
    : keywordScopes(scope.keyword).map(keyword => ({...scope, investor: '', keyword}));
}

export function lookupBatch(criteria, queries, mode, maxPages = 0, verifyProvince = false) {
  const scope = verifyProvince && (criteria.province || criteria.provinces?.length)
    ? buildTbmtQueries({investor: criteria.investor || '', provinces: criteria.provinces || []})
      .map(query => ({query, mode: 'tbmt', purpose: 'province', maxPages: 40})) : [];
  return [...scope, ...queries.map(query => ({query, mode, purpose: 'results', maxPages}))];
}

export const batchTask = job => job?.queryBatch?.[Number(job.qi) || 0] || null;
export const batchHasNext = job => Boolean(job?.queryBatch && Number(job.qi || 0) < job.queryBatch.length - 1);
const byOwner = task => (task?.query?.matchFields || []).some(field => /^(?:investor|procuringEntity)/.test(field));
/** Đang hỏi e-GP điều gì, để ghi ở dòng tiến độ: “kè” (2/3), Ban QLDA… (1/4). */
export function batchStep(job) {
  const total = job?.queryBatch?.length || 0, task = batchTask(job), word = String(task?.query?.keyWord || '').trim(), at = `${Number(job?.qi || 0) + 1}/${total}`;
  if (!task) return '';
  if (task.purpose === 'province') return `đối chiếu tỉnh từ TBMT (${at})`;
  return `${!word ? 'theo tiêu chí đã chọn' : byOwner(task) ? `chủ đầu tư “${word}”` : `từ khoá “${word}”`}${total > 1 ? ` (${at})` : ''}`;
}

const areaFields = ['provinceCode','provinceCodes','locations','location','wardCode','wardParentCode','parentCode','wardIdentities'];
export function noticeIdentity(row = {}) {
  const raw = String(row.notifyNo || '').trim().toUpperCase();
  const match = /^(IB\d{10})(?:-(\d{2}))?$/.exec(raw);
  if (!match) return '';
  const version = String(row.version ?? row.notifyVersion ?? match[2] ?? '00');
  return `${match[1]}::${version.padStart(2, '0')}`;
}
export function provinceEvidence(row) {
  const key = noticeIdentity(row);
  if (!key) return null;
  return {key, notifyNo: row.notifyNo, version: row.version, detailUrl: row.detailUrl || '',
    ...Object.fromEntries(areaFields.filter(k => row[k] !== undefined).map(k => [k, row[k]]))};
}
export function enrichProvince(row, job = {}, areas = null) {
  const criteria = job.criteria || job.scope || {};
  const direct = passesHardFilter(row, {province: criteria.province, provinces: criteria.provinces}, areas);
  if (direct.state !== 'INSUFFICIENT') return row;
  const proof = job.provinceEvidence?.[noticeIdentity(row)];
  if (!proof) return row;
  // Link only the exact public notice revision, and never replace explicit conflicting geography.
  return {...row, ...Object.fromEntries(areaFields.filter(k => proof[k] !== undefined).map(k => [k, proof[k]])),
    areaEvidence: {type: 'linked-tbmt', notifyNo: proof.notifyNo, version: proof.version, url: proof.detailUrl}};
}

export function batchCoverage(job, receipts = {}, counts = {}) {
  const tasks = job.queryBatch || [], resultIndexes = tasks.flatMap((task, i) => task.purpose === 'results' ? [i] : []);
  const parts = resultIndexes.map(i => receipts[i]);
  const all = parts.length > 0 && parts.every(Boolean);
  const sum = key => all && parts.every(p => p[key] != null) ? parts.reduce((n, p) => n + p[key], 0) : null;
  const scopeMissing = tasks.some((task, i) => task.purpose === 'province' && !receipts[i]?.complete);
  const doneCount = parts.filter(p => p?.done).length;
  const coverage = coverageOf({serverTotal: sum('serverTotal'), totalPages: sum('totalPages'),
    pagesRead: parts.reduce((n,p) => n + (p?.pagesRead || 0), 0), fetched: parts.reduce((n,p) => n + (p?.fetched || 0), 0),
    ...counts, done: all && parts.every(p => p.done), partial: scopeMissing || parts.some(p => p?.done && !p.complete)});
  if (resultIndexes.length > 1) coverage.text += ` · Đã xong ${doneCount}/${resultIndexes.length} ${resultIndexes.every(i => byOwner(tasks[i])) ? 'mục chủ đầu tư' : 'cụm từ khoá'}; tổng nguồn/tải là lượt bản ghi theo truy vấn, có thể giao nhau. Kết quả đã loại trùng.`;
  if (scopeMissing) coverage.text += ' · Chưa lấy đủ dữ liệu TBMT để đối chiếu tỉnh; gói chưa có bằng chứng được giữ ở nhóm chưa đủ dữ liệu.';
  return coverage;
}
