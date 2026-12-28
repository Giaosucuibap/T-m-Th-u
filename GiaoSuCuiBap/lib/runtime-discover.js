/* ============================================================================
 *  TÌM THEO TỪ GỢI Ý — phần chạy ở nền (4.26.0). Phần tính toán nằm ở lib/discover.js.
 *
 *  Một lượt là một hàng việc (`queryBatch`) chạy nối tiếp trong một tab e-GP, dùng đúng bộ máy phân trang, tự đọc lại khi rớt mạng
 *  và bộ nhớ kết quả của các trang khác. Hai mẩu lưu trữ:
 *    discover      sổ điều khiển, vài KB — mọi tin nhắn từ trang e-GP đều phải đọc nó nên phải nhỏ;
 *    discoverData  bản ghi đã rút gọn (kế hoạch, gói mời thầu, phần bị loại) — chỉ đọc khi nhận trang mới và khi màn hình hỏi.
 *  planNames giữ tên dự án theo mã kế hoạch: gói mời thầu tên chung chung thấy ở bất kỳ trang nào cũng có tên dự án nếu máy từng
 *  gặp kế hoạch của nó.
 *
 *  LƯỢT RIÊNG (4.29.0; khởi đầu là nút "Kiểm tra ngay" của 4.28.0). Bộ săn chạy theo giờ và câu hỏi nhắn từ Telegram dùng đúng bộ máy này nhưng không được làm mất
 *  kết quả người dùng đang xem: lượt nào mang `aside` {kind: 'follow' | 'hunt' | 'bot', id, label} thì kết quả trên màn hình được cất vào `discoverKept`, xong việc
 *  thì giao kết quả cho nơi đã đặt lượt đó (`onAside`) rồi trả lại chỗ cũ. Người dùng bấm tìm thì lượt của bộ săn, của bot phải nhường.
 *
 *  LƯỢT ĐỌC HỒ SƠ NHÀ THẦU (4.30.0). `criteria.firms` là danh sách mã số thuế: hỏi e-GP mọi gói xây lắp các nhà thầu đó đã trúng, rồi hỏi tên dự án của các gói tên chung chung.
 *  Luôn là một lượt riêng (kết quả đang xem vẫn nguyên), kết quả ghi vào sổ của lib/runtime-firms.js.
 *
 *  LƯỢT CẬP NHẬT CHỦ ĐẦU TƯ (4.36.0). `criteria.units` là một tỉnh: đọc danh sách kế hoạch lựa chọn nhà thầu của tỉnh đó từng tháng kể từ 07/2025
 *  (lib/owner-scan.js), mỗi kế hoạch là một hồ sơ làm chứng cho danh bạ đơn vị. Cũng là lượt riêng; đọc xong tháng nào ghi sổ tháng đó, nên
 *  bị dừng giữa chừng thì lần sau đọc tiếp, không đọc lại từ đầu.
 *
 *  LƯỢT TÌM NHANH MỘT ĐƠN VỊ (4.37.0). `criteria.units.find` là mấy chữ người dùng đang gõ ở ô Chủ đầu tư: hỏi e-GP một câu theo tên chủ đầu tư trong tỉnh,
 *  thấy ít đơn vị thì hỏi thêm mỗi mã một trang để lấy tên mới nhất (lib/owner-scan.js). Cùng là lượt riêng như lượt cập nhật, nhưng không đụng tới sổ các
 *  tháng đã đọc.
 *
 *  Từ 4.28.0 lượt tìm có cả gói đã có kết quả. Bản ghi kết quả không ghi địa bàn, nên máy dùng BẢNG MÃ CHỦ ĐẦU TƯ của tỉnh: lấy từ danh bạ đơn vị đã có
 *  (lib/runtime-directory.js) cộng với các chủ đầu tư vừa thấy trong chính lượt này; xong lượt thì ghi thêm vào danh bạ, nên càng dùng càng đủ.
 * ========================================================================== */
import { readWords, readAsk, wideOf, phrasesText, sameProvince, codeIn, codeAnywhere, placeOfResult, ownerCode, OWNERS_PER_QUERY, nameKey, firstTasks, codeTasks, noticeTasks, nextTasks, buildProjects, countProjects, compactPlan, compactTender, storedTender, relevance, relevanceOf, planTexts, tenderTexts, judgeCodeReply, judgeSharp, emptyPhrases, uncovered, closeSteps, isPlanCode, projectQuery, NAMES_ONE_BY_ONE, STEP_LABEL } from './discover.js';
import { normalizeKhlcntPlan, classifyPlansByCriteria, khlcntDateRange } from './khlcnt.js';
import { normalizeCategory, isUnknownCategory, categoryField, categoryLabel } from './tender-categories.js';
import { cleanText } from './core.js';
import { planTopic, wordsOf, hasPhrase, compileQuery } from './text-match.js';
import { fixTyping } from './typing-fix.js';
import { isVagueTitle } from './trade-words.js';
import { isNamed, gatherNames, nearNames } from './recall.js';
import { buildPackages, countPackages } from './packages.js';
import { followTasks, followRest, sameFollow } from './follow.js';
import { compactAward, firmTask, firmTasks, nameTasks, sinceOf, READ_YEARS, ROWS_KEPT } from './firms.js';
import { mergedFrom, mergedInto } from './province-names.js';
import { splitProvinceNames } from './workspace.js';
import { OWNER_BOOK_KEY, safeOwnerBook, monthsToRead, monthsSince, monthTasks, monthLabel, finer, replan, closeMonth, witnessOf, keepWitness, witnessRows, bookView, groupsText, findTask, codeTask, findHits, findText, bagUnits, FIND_CODES } from './owner-scan.js';
import { findWords, isUnitCode } from './unit-words.js';
import { provinceIdentity } from './organization-directory.js';

export const PLAN_NAMES_KEPT = 4000;
const CODES_MEMO_MS = 7 * 86_400_000, SHARP_MEMO_MS = 30 * 86_400_000, STORE_KEPT = 150;
/** Bản ghi bị loại giữ lại để người dùng xem: đúng từ nhưng khác tỉnh, thời gian, loại gói là thứ cần xem nên được nhiều suất hơn thứ chỉ trùng chữ không dấu. */
const DROPPED_KEPT = { near: 50, far: 30, noise: 30 };

/** Ghi tên dự án theo mã kế hoạch; đầy thì bỏ mã cũ nhất. Trả về bảng mới, hoặc null nếu không có gì mới. */
export function rememberPlanNames(before, plans) {
  const map = new Map(Object.entries(before || {})); let changed = false;
  for (const plan of plans || []) {
    const name = cleanText(plan.projectName ?? plan.project) || planTopic(plan.name);
    if (!isPlanCode(plan.planNo) || !name || name === plan.planNo) continue;
    const short = name.slice(0, 240);
    if (map.get(plan.planNo) === short) continue;
    map.delete(plan.planNo); map.set(plan.planNo, short); changed = true;
  }
  if (!changed) return null;
  const extra = map.size - PLAN_NAMES_KEPT;
  if (extra > 0) for (const key of [...map.keys()].slice(0, extra)) map.delete(key);
  return Object.fromEntries(map);
}

export function createDiscoverRuntime({ store, local, withLock, save, claim, acquire, bind, dispatch, acknowledge, setAlarm, clearAlarm, resolveProvinces, ingestTenders, newId, now = Date.now,
  follows = null, firms = null, ownersIn = async () => [], provincesOf = async () => new Map(), learnOwners = async () => {}, wardsOf = async () => [], censusOf = async () => null, cancel = null, onAside = null }) {
  const KEY = 'discover', DATA = 'discoverData', KEPT = 'discoverKept';
  /** Lượt này do ai đặt? null là người dùng bấm tìm. */
  const asideOf = (job) => job?.aside || (job?.criteria?.follow ? { kind: 'follow', id: '', label: '' } : job?.criteria?.firms ? { kind: 'firms', id: '', label: '' } : job?.criteria?.units ? { kind: 'units', id: '', label: '' } : null);
  const read = async () => { const state = await store.get({ [KEY]: null, [DATA]: null, areas: null }); return { job: state[KEY], data: state[DATA]?.id === state[KEY]?.id ? state[DATA] : null, areas: state.areas }; };
  /* Gói đang mời thầu vừa thấy: gom lại, ghi vào kho trên máy MỘT lần khi xong lượt. Kho vài nghìn gói mỗi lần ghi mất cả giây trên iPad,
     ghi theo từng trang kết quả là màn hình khựng từng nhịp. */
  const openFound = new Map();
  /* Chủ đầu tư vừa gặp trong lượt: mã → một hồ sơ làm chứng. Ghi vào danh bạ một lần khi xong lượt. */
  const ownersFound = new Map();
  /* Tên xã, huyện của tỉnh đang tìm, để đoán nơi của gói đã có kết quả. Lấy song song, chưa có thì thôi. */
  let wards = { id: '', names: null };
  /* Danh sách theo dõi lúc bắt đầu một lượt "Kiểm tra ngay". */
  let followed = { id: '', list: [] };
  const live = (job, id) => Boolean(job && job.id === id && job.status === 'RUNNING' && !job.cancelled);
  const stepRow = (task) => ({ step: task.step, kind: task.kind || '', phrase: task.phrase || '', ...(task.of ? { of: task.of } : {}), ...(task.wide ? { wide: task.wide } : {}), ...(task.place ? { place: task.place } : {}), relaxed: Boolean(task.relaxed), codes: task.codes?.length || task.owners || 0, status: 'WAIT', got: 0, total: null, kept: 0, own: 0, hits: 0, controlSeen: false, verdict: '', capped: false });
  const say = (job, qi) => { const task = job.queryBatch[qi], where = job.criteria.province ? ` ở ${job.criteria.province}` : ' trên cả nước';
    const what = task.step === 'plans' ? 'kế hoạch' : task.step === 'results' ? 'gói đã có kết quả' : 'gói mời thầu';
    if (task.step === 'follow') return task.owners ? `Đang xem các gói mới của ${task.owners} chủ đầu tư đang theo dõi…` : task.codes ? `Đang hỏi e-GP theo mã kế hoạch của ${task.codes.length} gói sắp mời…` : `Đang hỏi e-GP gói ${task.phrase}…`;
    if (job.criteria.units?.find) return task.after ? `Đang lấy tên mới nhất của ${job.found?.units > 1 ? `${job.found.units} đơn vị` : 'đơn vị'} vừa thấy trên e-GP…` : isUnitCode(task.find) ? `Đang hỏi e-GP đơn vị mang mã ${task.find} ở ${job.criteria.province}…` : `Đang hỏi e-GP các chủ đầu tư ở ${job.criteria.province} có tên chứa “${task.find}”…`;
    if (job.criteria.units) return `Đang đọc kế hoạch phê duyệt tháng ${monthLabel(task.month)}${task.grain > 1 ? `, ngày ${task.part[0]}–${task.part[1]}` : ''} ở ${job.criteria.province} (bước ${qi + 1}/${job.queryBatch.length})…`;
    if (job.criteria.firms) return task.step === 'firms' ? `Đang đọc các gói đã trúng của ${task.firms.length > 1 ? `${task.firms.length} nhà thầu` : 'một nhà thầu'} (bước ${qi + 1}/${job.queryBatch.length})…` : 'Đang tìm tên công trình của các gói chỉ ghi “Thi công xây dựng”…';
    if (task.kind === 'older') return `Ít kết quả, đang tìm thêm ${what} có “${task.phrase}” trong mọi năm${where}…`;
    if (task.kind === 'extra') return `Đang tìm thêm gói đã có kết quả có “${task.phrase}” trên cả nước…`;
    if (task.step === 'owners') return `Đang đối chiếu với mọi gói của ${task.owners} chủ đầu tư vừa thấy…`;
    if (task.step === 'probe') return 'Chưa thấy gói nào đã có kết quả, đang hỏi thử e-GP một câu để biết chắc…';
    if (task.step === 'awards') return `Đang đọc danh sách kết quả của ${task.owners} chủ đầu tư${where}…`;
    return ['plans', 'tenders', 'results'].includes(task.step) ? (task.kind === 'sharp' ? `Nhiều ${what} trùng chữ không dấu, đang hỏi lại e-GP đúng dấu “${task.phrase}”${where}…` : task.kind === 'full' ? `Đang đọc thêm ${what} có “${task.phrase}”${where}…` : task.kind === 'spread' ? `Từ “${task.of}” trùng quá nhiều chữ khác, đang hỏi thêm ${what} có “${task.phrase}”${where}…` : `Đang hỏi e-GP các ${what} có “${task.phrase}”${where}…`)
      : task.step === 'projects' ? 'Đang tìm tên dự án của các gói vừa thấy…' : task.step === 'links' ? `Đang tìm gói mời thầu của ${task.codes.length} kế hoạch vừa thấy…` : `Đang đối chiếu với danh sách gói mời thầu${where}…`; };

  /** Hỏi e-GP các gói đang theo dõi: nút "Kiểm tra ngay", bộ săn theo giờ, hoặc nhắn từ Telegram. */
  async function startFollow(payload) {
    const list = follows ? await follows.read() : [], queryBatch = followTasks(list);
    if (!queryBatch.length) return { ok: false, nothing: true, message: list.length ? 'Các gói đang theo dõi đều đã có kết quả hoặc chưa có mã để hỏi.' : 'Chưa theo dõi gói nào.' };
    const at = new Date(now()).toISOString(), id = newId();
    followed = { id, list };
    return launch({ id, aside: payload.aside || { kind: 'follow', id: '', label: '' }, status: 'RUNNING', criteria: { follow: true, words: '', phrases: [], wide: [], relaxed: [], provinces: [], province: '', category: '', days: 0, follows: list.length }, phase: 'words', queryBatch, qi: 0, steps: queryBatch.map(stepRow), startedAt: at, lastProgressAt: at, finishedAt: null, cancelled: false, partial: false, counts: null, label: 'gói đang theo dõi' }, payload);
  }
  /** Đọc đủ các gói đã trúng của vài nhà thầu, hỏi theo mã số thuế. */
  async function startFirms(payload) {
    const since = sinceOf(READ_YEARS, now()), queryBatch = firmTasks(Array.isArray(payload.firms) ? payload.firms : [], { since, until: now() + 86_400_000 }), codes = queryBatch.flatMap((task) => task.firms);
    if (!codes.length) return { ok: false, nothing: true, message: 'Chưa có mã số thuế nhà thầu nào để đọc.' };
    const at = new Date(now()).toISOString(), id = newId(), broken = (await local.get({ discoverMemo: null })).discoverMemo;
    return launch({ id, aside: payload.aside || { kind: 'firms', id: '', label: '' }, status: 'RUNNING', criteria: { firms: codes, since, words: '', phrases: [], wide: [], relaxed: [], provinces: [], province: '', category: '', days: 0 }, phase: 'words', queryBatch, qi: 0, steps: queryBatch.map(stepRow), codesBroken: Boolean(broken?.broken && now() - Number(broken.at) < CODES_MEMO_MS),
      startedAt: at, lastProgressAt: at, finishedAt: null, cancelled: false, partial: false, counts: null, label: `hồ sơ ${codes.length} nhà thầu` }, payload);
  }
  /** Nhà thầu nào e-GP trả chưa hết: chưa hỏi tới, rớt mạng, còn trang chưa đọc. */
  function firmsLeft(job) {
    const done = new Set();
    job.queryBatch.forEach((task, i) => { const row = job.steps[i]; if (task.step === 'firms' && row?.status === 'OK' && !row.capped && row.verdict !== 'broken') for (const code of task.firms) done.add(code); });
    return new Set(job.criteria.firms.filter((code) => !done.has(code)));
  }
  /** Nhận một trang của lượt đọc hồ sơ nhà thầu. */
  async function takeFirms(job, data, payload) {
    const qi = Number(job.qi) || 0, task = job.queryBatch[qi], step = { ...job.steps[qi], status: 'RUN' }, rows = Array.isArray(payload.records) ? payload.records : [], next = { ...data, awards: data.awards || [], names: { ...(data.names || {}) } }, { planNames = {} } = await store.get({ planNames: {} });
    if (task.step === 'firms') {
      const asked = new Set(task.firms), have = new Map(next.awards.map((award) => [award.no, award]));
      for (const award of rows.map(compactAward)) { if (!award || !award.codes.some((code) => asked.has(code))) continue; step.hits++; step.kept++; const had = have.get(award.no); if (!had || Date.parse(award.at || 0) >= Date.parse(had.at || 0)) have.set(award.no, award); }
      next.awards = [...have.values()];
    } else {
      const wanted = new Set(task.codes), plans = rows.map(normalizeKhlcntPlan).filter((plan) => plan && wanted.has(plan.planNo));
      for (const plan of plans) { step.hits++; step.kept++; next.names[plan.planNo] = (cleanText(plan.projectName) || planTopic(plan.name)).slice(0, 240); }
      const saved = rememberPlanNames(planNames, plans); if (saved) await store.set({ planNames: saved });
    }
    step.got += rows.length; if (payload.totalElements !== null && payload.totalElements !== undefined) step.total = Number(payload.totalElements);
    const patch = { ...job, steps: job.steps.map((row, i) => (i === qi ? step : row)), lastProgressAt: new Date(now()).toISOString() };
    if (payload.done) {
      const lost = payload.schemaIssue || payload.cancelled || (payload.partial && (!payload.capped || /^Thiếu \d+ trang/.test(payload.deliveryMessage || '')));
      step.status = lost ? 'PART' : 'OK'; step.capped = Boolean(payload.capped); if (lost) { step.why = cleanText(payload.deliveryMessage || payload.failureReason).slice(0, 300); patch.partial = true; }
      // Mỗi nhà thầu đem hỏi đều đã thấy trúng ít nhất một gói: hỏi gộp mà không ra gì là e-GP không nhận nhiều mã một lúc.
      if (task.step === 'firms' && !lost) step.verdict = !step.hits && task.firms.length > 1 ? 'broken' : 'ok';
      patch.failures = lost ? Number(job.failures || 0) + 1 : 0;
      if (!payload.cancelled) extendFirms(patch, next, { ...planNames, ...next.names });
    }
    await store.set({ [DATA]: next }); await save({ [KEY]: patch });
    return { ok: true };
  }
  /** Hết hàng đợi: nhóm nào không trả lời được hoặc còn trang chưa đọc thì hỏi lại từng nhà thầu; sau cùng tìm tên dự án của các gói tên chung chung. */
  function extendFirms(patch, data, names) {
    if (Number(patch.qi || 0) < patch.queryBatch.length - 1) return;
    const push = (tasks) => { patch.queryBatch = [...patch.queryBatch, ...tasks]; patch.steps = [...patch.steps, ...tasks.map(stepRow)]; };
    if (patch.phase === 'words') {
      patch.phase = 'one';
      const again = patch.queryBatch.flatMap((task, i) => (task.step === 'firms' && task.firms.length > 1 && (patch.steps[i].verdict === 'broken' || patch.steps[i].capped) ? task.firms : []));
      if (again.length) { push(again.map((code) => ({ ...firmTask([code], { since: patch.criteria.since, until: now() + 86_400_000 }), maxPages: Math.ceil(ROWS_KEPT / 50) }))); return; }
    }
    if (patch.phase === 'one') {
      patch.phase = 'end';
      const tasks = nameTasks(data.awards || [], names);
      // Máy đã biết e-GP không nhận danh sách mã kế hoạch: hỏi đích danh vài mã đầu, cách này đã chạy thật.
      push(patch.codesBroken ? tasks.flatMap((task) => task.codes).slice(0, NAMES_ONE_BY_ONE).map((code) => ({ step: 'projects', mode: 'khlcnt', kind: 'one', codes: [code], control: '', query: { ...projectQuery([code]), matchType: 'exact' }, maxPages: 1, purpose: 'results' })) : tasks);
    }
  }
  /* ----------------------------------------------------------- cập nhật chủ đầu tư của một tỉnh (4.36.0) --- */
  const readBook = async () => safeOwnerBook((await local.get({ [OWNER_BOOK_KEY]: null }))[OWNER_BOOK_KEY]);
  /** Đọc danh sách kế hoạch lựa chọn nhà thầu của một tỉnh từ 07/2025, tháng mới trước; tháng đã đọc hết ở lần trước thì bỏ qua. */
  async function startUnits(payload) {
    const names = splitProvinceNames(cleanText(payload.units?.province).slice(0, 200));
    // 4.37.0 — có `find` (kể cả chuỗi rỗng) là lượt tìm nhanh một đơn vị theo chữ đang gõ, không phải cập nhật cả tỉnh.
    const finding = Object.hasOwn(payload.units || {}, 'find'), words = finding ? findWords(cleanText(payload.units.find).slice(0, 200)) : '';
    if (!names.length) return { ok: false, field: 'province', message: finding ? 'Chọn một tỉnh/thành trước khi tìm đơn vị trên e-GP.' : 'Chọn một tỉnh/thành trước khi cập nhật chủ đầu tư từ e-GP.' };
    if (names.length > 1) return { ok: false, field: 'province', message: finding ? 'Mỗi lần tìm đơn vị ở một tỉnh/thành. Hãy để một tỉnh trong ô rồi bấm lại.' : 'Mỗi lần cập nhật chủ đầu tư của một tỉnh/thành. Hãy để một tỉnh trong ô rồi bấm lại.' };
    if (finding && !words) return { ok: false, field: 'investor', message: 'Gõ ít nhất hai chữ cái trong tên đơn vị, hoặc mã đơn vị, rồi bấm Tìm trên e-GP.' };
    // Gõ tên tỉnh cũ ("Bình Phước") thì đọc tỉnh đã nhận sáp nhập: hồ sơ đăng từ 01/07/2025 mang tên tỉnh mới.
    const resolved = await resolveProvinces(mergedInto(names[0])?.into || names[0]);
    if (resolved.unavailable) return { ok: false, field: 'province', message: 'Chưa tải được danh mục tỉnh/thành từ e-GP. Kiểm tra mạng rồi thử lại.' };
    if (!resolved.ok || !resolved.codes.length) return { ok: false, field: 'province', message: `Không nhận ra tỉnh/thành “${names[0]}”. Hãy chọn trong danh sách gợi ý.` };
    const province = (resolved.official || resolved.names)[0], key = provinceIdentity(province), place = (await readBook()).places[key] || null;
    // Đang cập nhật một tỉnh thì không tự bỏ ngang để chạy tỉnh khác: người dùng chờ xong hoặc bấm Dừng.
    const { [KEY]: busy } = await store.get({ [KEY]: null });
    if (busy?.criteria?.units && busy.status === 'RUNNING' && !busy.cancelled) {
      const b = busy.criteria.units;
      // Lượt tìm nhanh chỉ hỏi một hai câu; lượt cập nhật cả tỉnh thì dài. Không lượt nào tự bỏ ngang lượt kia: người dùng chờ, hoặc bấm Dừng.
      if (b.find) return finding && b.key === key && b.find === words ? { ok: true, id: busy.id, already: true } : { ok: false, busy: true, message: `Đang tìm “${b.find}” trên e-GP. Chờ một lát rồi bấm lại.` };
      if (finding) return { ok: false, busy: true, message: `Đang cập nhật chủ đầu tư ở ${b.province}: xong lượt đó là có đủ đơn vị. Muốn tìm ngay thì bấm Dừng rồi bấm Tìm trên e-GP.` };
      return b.key === key ? { ok: true, id: busy.id, already: true } : { ok: false, busy: true, message: `Đang cập nhật chủ đầu tư ở ${b.province}. Chờ xong hoặc bấm Dừng rồi cập nhật tỉnh khác.` };
    }
    if (finding) {
      const queryBatch = [findTask(words, resolved.codes)], at = new Date(now()).toISOString(), id = newId();
      return launch({ id, aside: payload.aside || { kind: 'units', id: '', label: province }, status: 'RUNNING',
        criteria: { units: { key, province, find: words, months: [], all: 0, grain: 1 }, words: '', phrases: [], wide: [], relaxed: [], provinces: resolved.codes, province, category: '', days: 0 },
        phase: 'words', queryBatch, qi: 0, steps: queryBatch.map(stepRow), startedAt: at, lastProgressAt: at, finishedAt: null, cancelled: false, partial: false, counts: null, unitStats: { added: 0, renamed: 0 }, found: null, label: `đơn vị “${words}” ở ${province}` },
        { ...payload, focusTab: payload.focusTab === true });
    }
    const months = monthsToRead(place, now()), all = monthsSince(now()).length;
    if (!months.length) return { ok: true, nothing: true, upToDate: true, message: `Đã đọc đủ ${all} tháng kể từ 07/2025 ở ${province}; ba tháng gần nhất vừa đọc trong nửa ngày qua.` };
    const queryBatch = months.flatMap((month) => monthTasks(month, resolved.codes, place?.grain || 1)), at = new Date(now()).toISOString(), id = newId();
    return launch({ id, aside: payload.aside || { kind: 'units', id: '', label: province }, status: 'RUNNING',
      criteria: { units: { key, province, months, all, grain: place?.grain || 1 }, words: '', phrases: [], wide: [], relaxed: [], provinces: resolved.codes, province, category: '', days: 0 },
      phase: 'words', queryBatch, qi: 0, steps: queryBatch.map(stepRow), startedAt: at, lastProgressAt: at, finishedAt: null, cancelled: false, partial: false, counts: null, unitStats: { added: 0, renamed: 0 }, label: `chủ đầu tư ở ${province}` },
      { ...payload, focusTab: payload.focusTab === true });
  }
  /** Tháng nào của lượt này chưa đọc hết: còn câu chưa hỏi, hỏi hỏng, chạm trần mà không chia nhỏ được nữa, hoặc đọc xong mà chưa ghi được vào danh bạ. */
  function unitsLeft(job) {
    const bad = new Set(job.unitsLost || []);
    job.queryBatch.forEach((task, i) => { const row = job.steps[i]; if (row?.status !== 'OK' || (row.capped && !row.split)) bad.add(task.month); });
    return job.criteria.units.months.filter((month) => bad.has(month));
  }
  const unitPlans = (job, month) => job.queryBatch.reduce((sum, task, i) => sum + (task.month === month && !job.steps[i]?.split ? Number(job.steps[i]?.got) || 0 : 0), 0);
  /** Nhận một trang kế hoạch của lượt cập nhật chủ đầu tư. Xong một câu hỏi thì trả các hồ sơ làm chứng để ghi vào danh bạ (`flush`). */
  async function takeUnits(job, data, payload) {
    const qi = Number(job.qi) || 0, task = job.queryBatch[qi], step = { ...job.steps[qi], status: 'RUN' }, rows = Array.isArray(payload.records) ? payload.records : [], bag = { ...(data.owners || {}) };
    for (const raw of rows) { const witness = witnessOf(raw); if (!witness) continue; step.hits++; step.kept++; keepWitness(bag, witness); }
    step.got += rows.length; if (payload.totalElements !== null && payload.totalElements !== undefined) step.total = Number(payload.totalElements);
    let patch = { ...job, steps: job.steps.map((row, i) => (i === qi ? step : row)), lastProgressAt: new Date(now()).toISOString() }, flush = null;
    if (payload.done) {
      const lost = payload.schemaIssue || payload.cancelled || (payload.partial && (!payload.capped || /^Thiếu \d+ trang/.test(payload.deliveryMessage || '')));
      step.status = lost ? 'PART' : 'OK'; step.capped = Boolean(payload.capped); if (lost) { step.why = cleanText(payload.deliveryMessage || payload.failureReason).slice(0, 300); patch.partial = true; }
      patch.failures = lost ? Number(job.failures || 0) + 1 : 0;
      if (task.find) {
        // Lượt tìm nhanh: đọc chưa hết trang là chuyện thường (e-GP trả hồ sơ mới trước), không chia nhỏ. Xong câu đầu thì đếm đơn vị khớp;
        // ít đơn vị thì hỏi thêm mỗi mã một trang để có tên trên hồ sơ mới nhất của mã đó.
        if (!task.after) {
          const hits = findHits(bag, task.find);
          patch.found = { units: hits.length, plans: step.got, total: Math.max(Number(step.total) || 0, step.got), seen: bagUnits(bag) };
          const more = !lost && !isUnitCode(task.find) && hits.length <= FIND_CODES ? hits.map((hit) => codeTask(hit.code, job.criteria.provinces)) : [];
          if (more.length) { patch.queryBatch = [...patch.queryBatch, ...more]; patch.steps = [...patch.steps, ...more.map(stepRow)]; }
        }
      }
      // Tháng nhiều kế hoạch hơn một câu hỏi đọc được: hỏi lại đúng khoảng ngày đó bằng các câu hẹp hơn; các tháng chưa hỏi cũng chia như vậy.
      else if (step.capped && !lost) {
        const next = finer(task.grain);
        // Đã chia mịn nhất mà vẫn chạm trần: câu này giữ dấu `capped` mà không có `split`, nên `unitsLeft` tính tháng đó là chưa đọc hết.
        if (next) { step.split = true; patch = { ...patch, ...replan(patch.queryBatch, patch.steps, qi, job.criteria.provinces, next, stepRow), criteria: { ...patch.criteria, units: { ...patch.criteria.units, grain: next } } }; }
      }
      flush = witnessRows(bag);
    }
    await store.set({ [DATA]: { ...data, owners: payload.done ? {} : bag } }); await save({ [KEY]: patch });
    return { ok: true, ...(flush ? { flush, month: task.month } : {}) };
  }
  /** Ghi các hồ sơ làm chứng của câu hỏi vừa xong vào danh bạ; tháng đã đọc hết mọi câu thì ghi vào sổ, lần sau khỏi đọc lại. */
  async function absorbUnits(id, { flush, month }) {
    let learnt = { added: 0, renamed: 0 }, kept = true;
    if (flush.length) { try { learnt = (await learnOwners(flush)) || learnt; } catch { kept = false; } }
    await withLock(async () => {
      const { [KEY]: job } = await store.get({ [KEY]: null });
      if (job?.id !== id || !job.criteria?.units) return;
      const tally = job.unitStats || { added: 0, renamed: 0 }, patch = { ...job, unitStats: { added: tally.added + (Number(learnt.added) || 0), renamed: tally.renamed + (Number(learnt.renamed) || 0) }, ...(kept ? {} : { unitsLost: [...new Set([...(job.unitsLost || []), month])] }) };
      await save({ [KEY]: patch });
      // Lượt tìm nhanh không có tháng nào để ghi sổ.
      if (!month || unitsLeft(patch).includes(month) || patch.queryBatch.some((task, i) => task.month === month && ['WAIT', 'RUN'].includes(patch.steps[i]?.status))) return;
      const u = patch.criteria.units, at = new Date(now()).toISOString();
      await local.set({ [OWNER_BOOK_KEY]: closeMonth(await readBook(), u.key, { name: u.province, month, plans: unitPlans(patch, month), grain: u.grain, at }) });
    });
  }
  /** Câu tóm tắt một lượt cập nhật chủ đầu tư, đọc từ sổ lượt. */
  function unitsText(job) {
    if (job.criteria.units.find) return findText({ province: job.criteria.units.province, words: job.criteria.units.find, ...(job.found || {}) });
    const u = job.criteria.units, left = unitsLeft(job), read = u.months.length - left.length, stats = job.unitStats || { added: 0, renamed: 0 };
    const plans = job.steps.reduce((sum, row) => sum + (row.split ? 0 : Number(row.got) || 0), 0), few = (n) => n.toLocaleString('vi-VN');
    const found = `${stats.added ? `thêm ${few(stats.added)} đơn vị mới vào danh sách gợi ý` : 'không có đơn vị nào mới'}${stats.renamed ? `, ${few(stats.renamed)} đơn vị đổi sang tên mới hơn` : ''}`;
    if (!read) return `Chưa đọc xong tháng nào ở ${u.province}.`;
    return `Đã đọc ${few(plans)} kế hoạch của ${read}/${u.months.length} tháng cần đọc ở ${u.province}: ${found}.${left.length ? ` Còn ${left.length} tháng chưa đọc hết (${[...left].sort().slice(0, 4).map(monthLabel).join(', ')}${left.length > 4 ? '…' : ''}).` : ''}`;
  }
  /** Người dùng vừa bấm một lượt tra ở trang khác (Kế hoạch, Tìm gói, Kết quả…): lượt cập nhật chủ đầu tư nhường ngay. Tháng nào đã đọc xong thì đã
   *  ghi sổ, lần sau đọc tiếp từ tháng dở. */
  async function yieldUnits() {
    const { [KEY]: job } = await store.get({ [KEY]: null });
    if (!job?.criteria?.units || job.status !== 'RUNNING' || job.cancelled || !cancel) return false;
    yielded.add(job.id); await cancel(job.id); await settle(job.id);
    return true;
  }
  /** Tình trạng cho ô Chủ đầu tư: đang chạy tới đâu, sổ của tỉnh đã đọc mấy tháng, danh bạ đang có bao nhiêu đơn vị, lượt gần nhất nói gì. */
  async function unitsState(payload = {}) {
    const { [KEY]: job, unitReport } = await store.get({ [KEY]: null, unitReport: null });
    const live1 = job?.criteria?.units && job.status === 'RUNNING' && !job.cancelled ? job : null;
    // Lượt đã xong mà chưa kịp trả lại kết quả cũ (trình duyệt tắt giữa chừng): làm nốt.
    if (job?.criteria?.units && !live1) await settle(job.id);
    const names = splitProvinceNames(cleanText(payload.province).slice(0, 200)), name = names.length === 1 ? mergedInto(names[0])?.into || names[0] : '', key = name ? provinceIdentity(name) : '';
    const running = live1 ? { id: live1.id, key: live1.criteria.units.key, province: live1.criteria.units.province, find: live1.criteria.units.find || '', message: live1.message, step: (Number(live1.qi) || 0) + 1, steps: live1.queryBatch.length, startedAt: live1.startedAt, added: live1.unitStats?.added || 0, renamed: live1.unitStats?.renamed || 0 } : null;
    if (!key) return { ok: true, running, place: null, census: null, report: null };
    const view = bookView(await readBook(), key, now()), count = await Promise.resolve().then(() => censusOf(name)).catch(() => null);
    const fresh = (await store.get({ unitReport: null })).unitReport || unitReport;
    return { ok: true, running, place: view, census: count ? { ...count, text: groupsText(count.groups) } : null, report: fresh?.key === key ? fresh : null };
  }

  /** Xong một lượt riêng (kể cả bị dừng giữa chừng): giao kết quả cho nơi đã đặt, rồi trả lại kết quả đang có trên màn hình. Gọi mấy lần cũng chỉ làm một lần. */
  const settling = new Map(), yielded = new Set();
  function settle(id) {
    if (!settling.has(id)) settling.set(id, settleOnce(id).finally(() => settling.delete(id)));
    return settling.get(id);
  }
  async function settleOnce(id) {
    const { [KEY]: job, [DATA]: stored } = await store.get({ [KEY]: null, [DATA]: null }), aside = asideOf(job);
    if (job?.id !== id || !aside || job.status === 'RUNNING' && !job.cancelled) return;
    const data = stored?.id === id ? stored : { id, plans: [], tenders: [], dropped: [] };
    let report = null;
    if (job.criteria.follow) {
      // Câu gộp hỏng nhưng đã hỏi đích danh được hết từng gói thì vẫn là kiểm tra đủ.
      const single = job.steps.filter((step) => step.kind !== 'owners'), whole = !job.cancelled && !job.followLeft && (job.status === 'SUCCESS' && !job.partial || single.length > 0 && single.every((step) => step.status === 'OK')), news = follows ? await follows.learn(data.tenders, { asked: whole }).catch(() => 0) : 0;
      report = { at: new Date(now()).toISOString(), news, ok: whole, message: whole ? (news ? `Có ${news} tin mới về các gói đang theo dõi.` : 'Đã hỏi e-GP, các gói đang theo dõi chưa có gì mới.') : `Chưa kiểm tra hết: ${job.problem || job.message || 'lượt hỏi bị dừng'}` };
    }
    if (job.criteria.firms) {
      // Nhà thầu chưa nhận được trang nào thì đừng ghi vào sổ: vài gói liên danh của họ có thể đã thấy khi đọc người khác, nhưng đó không phải là đã đọc hồ sơ họ.
      const unfinished = firmsLeft(job), touched = new Set(job.queryBatch.flatMap((task, i) => (task.step === 'firms' && job.steps[i]?.got > 0 ? task.firms : [])));
      const learnt = firms ? await firms.learn({ codes: job.criteria.firms.filter((code) => !unfinished.has(code) || touched.has(code)), awards: data.awards || [], names: data.names || {}, since: job.criteria.since, unfinished }).catch(() => null) : null;
      report = { at: new Date(now()).toISOString(), firms: job.criteria.firms, left: [...unfinished], awards: (data.awards || []).length, ok: Boolean(learnt) && !unfinished.size, message: job.message };
    }
    if (job.criteria.units) {
      // Lượt bị dừng giữa một tháng: các kế hoạch đã đọc của tháng dở vẫn là hồ sơ thật, ghi nốt vào danh bạ (tháng đó vẫn tính là chưa đọc hết).
      const rest = witnessRows(data.owners);
      if (rest.length) { const more = await learnOwners(rest).catch(() => null); if (more) job.unitStats = { added: (job.unitStats?.added || 0) + (Number(more.added) || 0), renamed: (job.unitStats?.renamed || 0) + (Number(more.renamed) || 0) }; }
      const u = job.criteria.units, left = unitsLeft(job).sort(), gave = yielded.has(id);
      if (u.find) {
        // Lượt tìm nhanh: câu hỏi đầu đã có trả lời trọn vẹn thì coi là tìm xong, dù câu hỏi thêm (lấy tên mới nhất) có hỏng.
        const asked = job.steps[0]?.status === 'OK';
        // Câu hỏi hỏng được ghi lý do ngay trên bước đó (`why`); lượt bị chốt vì lỗi thì lý do nằm ở `problem`.
        const cause = cleanText(job.problem || job.steps.find((step) => step.status !== 'OK' && step.why)?.why).slice(0, 200);
        const why = gave ? 'Lượt tìm đã nhường cho lượt tra anh vừa bấm; bấm Tìm trên e-GP lần nữa.' : job.cancelled ? 'Đã dừng theo yêu cầu.' : `${cause || 'e-GP ngừng trả dữ liệu giữa chừng.'} Bấm Tìm trên e-GP lần nữa.`;
        report = { at: new Date(now()).toISOString(), key: u.key, province: u.province, find: u.find, units: job.found?.units || 0, added: job.unitStats?.added || 0, renamed: job.unitStats?.renamed || 0, ok: asked, stopped: Boolean(job.cancelled), yielded: gave,
          message: asked ? unitsText(job) : `Chưa hỏi xong e-GP về “${u.find}”. ${why}` };
      } else {
      // Vì sao còn tháng chưa đọc: nhường lượt, người dùng bấm Dừng, đọc được mà không ghi được vào danh bạ, hoặc e-GP trục trặc.
      const why = gave ? 'Lượt cập nhật đã nhường cho lượt tra anh vừa bấm; bấm Cập nhật lần nữa để đọc tiếp.' : job.cancelled ? 'Đã dừng theo yêu cầu; bấm Cập nhật lần nữa để đọc tiếp.'
        : `${job.unitsLost?.length ? 'Có tháng đọc được nhưng không ghi được vào danh bạ trên máy (bộ nhớ của trình duyệt đầy hoặc bị chặn).' : cleanText(job.problem).slice(0, 200) || 'e-GP ngừng trả dữ liệu giữa chừng.'} Bấm Cập nhật lần nữa để đọc tiếp.`;
      report = { at: new Date(now()).toISOString(), key: u.key, province: u.province, months: u.months.length, left, added: job.unitStats?.added || 0, renamed: job.unitStats?.renamed || 0, ok: !left.length, stopped: Boolean(job.cancelled), yielded: gave,
        message: `${unitsText(job)}${left.length ? ` ${why}` : ''}` };
      }
    }
    // Nơi đặt lượt phải ghi xong phần cần nhớ trước khi trả lại chỗ: tắt máy đúng lúc này thì lần mở sau làm lại, không mất tin.
    // Lượt cập nhật chủ đầu tư không có nơi đặt: người dùng bấm, sổ của tỉnh đã ghi theo từng tháng.
    if (!['follow', 'units'].includes(aside.kind) && onAside) await onAside({ job, data, packs: job.criteria.follow || job.criteria.firms ? [] : packsOf(job, data), report, yielded: yielded.has(id) }).catch(() => {});
    yielded.delete(id);
    const { [KEPT]: kept } = await store.get({ [KEPT]: null });
    await store.set({ [DATA]: kept?.data || null, [KEPT]: null, ...(report ? { [job.criteria.firms ? 'firmReport' : job.criteria.units ? 'unitReport' : 'followReport']: report } : {}) });
    await save({ [KEY]: kept?.job || null });
  }
  /** Cất kết quả đang có trên màn hình trước khi chạy một lượt riêng. */
  async function shelve() {
    const { [KEY]: job, [DATA]: data } = await store.get({ [KEY]: null, [DATA]: null });
    if (job && job.status !== 'RUNNING' && !asideOf(job)) await store.set({ [KEPT]: { job, data } });
  }
  /** Người dùng vừa bấm tìm mà bộ săn hoặc câu hỏi từ Telegram đang chiếm lượt: dừng lượt đó, nơi đã đặt sẽ tự xếp chạy lại. */
  async function takeTurn() {
    const { [KEY]: job } = await store.get({ [KEY]: null }), aside = asideOf(job);
    if (!aside || aside.kind === 'follow') return;
    if (job.status === 'RUNNING' && !job.cancelled) { if (!cancel) return; yielded.add(job.id); await cancel(job.id); }
    await settle(job.id);
  }
  /** Lượt tìm mà màn hình đang hiện, kể cả khi một lượt riêng đang chạy: tệp Excel và nút Gửi Telegram lấy từ đây. */
  async function current() {
    const { [KEY]: job, [DATA]: data, [KEPT]: kept } = await store.get({ [KEY]: null, [DATA]: null, [KEPT]: null }), own = asideOf(job) ? kept || {} : { job, data };
    return { job: own.job || null, data: own.data && own.data.id === own.job?.id ? own.data : null };
  }
  const packsOf = (job, data) => buildPackages(buildProjects(data, job.criteria, now()), job.criteria, now());
  /** Ghi sổ, chiếm lượt, mở tab e-GP rồi gửi câu hỏi đầu tiên. */
  async function launch(job, payload) {
    // Người dùng bấm đọc hồ sơ nhà thầu (không phải bộ săn đặt) thì cũng được ưu tiên hơn việc chạy ngầm.
    if (!job.aside || (['firms', 'units'].includes(job.aside.kind) && !job.aside.id)) await takeTurn();
    if (job.aside) await shelve();
    job.message = say(job, 0); job.steps[0].status = 'RUN';
    const claimed = await claim(KEY, job);
    if (!claimed.ok) return { ok: false, busy: true, message: 'Đang có một lượt tra khác chạy. Chờ xong hoặc bấm Dừng rồi tìm lại.' };
    await store.set({ [DATA]: { id: job.id, plans: [], tenders: [], dropped: [] } });
    try {
      const tab = await acquire(payload.focusTab !== false);
      await bind(KEY, job.id, tab.id);
      await setAlarm(job.id);
      // Kho trên máy đọc song song: có gói nào khớp thì hiện ngay trong lúc e-GP chưa trả lời.
      if (!job.criteria.follow && !job.criteria.firms && !job.criteria.units) void fromStore(job.id).catch(() => {});
      await dispatch(KEY, job.id);
      return { ok: true, id: job.id };
    } catch (error) {
      await finish(job.id, String(error?.message || error));
      return { ok: false, message: String(error?.message || error) };
    }
  }
  async function start(payload = {}) {
    if (payload.follow) return startFollow(payload);
    if (payload.firms) return startFirms(payload);
    if (payload.units) return startUnits(payload);
    /* 4.28.0: `results` tìm cả gói đã có kết quả; `exact` tìm đúng chữ đã gõ, không đọc lại hộ. Mã nằm lẫn trong đoạn chữ dán vào cũng nhận. */
    const typed = cleanText(payload.words).slice(0, 500), { plan: code, notice, more = [] } = payload.exact ? codeIn(typed) : codeAnywhere(typed), asCode = Boolean(code || notice);
    const ask = asCode ? { text: typed, typo: null, view: {}, said: [] } : readAsk(typed, { exact: Boolean(payload.exact), now: now() }), results = Boolean(payload.results) && !asCode;
    let province = cleanText(payload.province).slice(0, 200);
    /* Tên tỉnh gõ lẫn trong ô từ gợi ý. Ô tỉnh trống hoặc cùng một tỉnh thì hiểu là chọn tỉnh; đòi tên dự án có chữ "Lâm Đồng" là mất gần hết. Ô tỉnh đang ghi
       tỉnh KHÁC thì không tự đổi: tìm đúng như đã gõ, và màn hình hỏi lại bằng một nút (`hint`). */
    const inside = asCode ? { phrases: [], skipped: [], province: '', locals: [] } : readWords(ask.text, { places: true });
    const agreed = !inside.province || !province || province.split(/[,;]/).some((name) => sameProvince(name, inside.province)), read1 = agreed ? inside : { ...readWords(ask.text), locals: [] };
    if (agreed && !province) province = inside.province;
    const { phrases, skipped, locals = [] } = read1, hint = agreed || !inside.phrases.length ? null : { province: inside.province, words: inside.phrases.join(', ') };
    if (!asCode && !phrases.length) return { ok: false, field: 'words', message: inside.province || ask.said.length ? `Đã hiểu ${[inside.province && `tỉnh ${inside.province}`, ...ask.said.map((one) => one.label)].filter(Boolean).join(', ')}. Gõ thêm công trình cần tìm, ví dụ: hồ chứa, kè, kênh mương.` : 'Gõ ít nhất một từ gợi ý, ví dụ: hồ chứa, kè, kênh mương.' };
    if (isUnknownCategory(payload.category)) return { ok: false, field: 'category', message: 'Loại gói thầu không hợp lệ. Hãy chọn lại trong danh sách.' };
    const category = normalizeCategory(payload.category);
    let days = Math.max(0, Math.min(3660, Math.trunc(Number(payload.days)) || 0));
    // Nhớ là "năm 2024" thì khoảng thời gian phải bao được năm đó, nếu không thì bộ lọc năm chỉ ra danh sách rỗng.
    if (ask.view.year && days && Date.UTC(ask.view.year, 0, 1) < now() - days * 86_400_000) days = 0;
    let provinces = [], former = [], joined = [];
    if (province && !asCode) {
      // Gõ tên tỉnh cũ ("Đắk Nông"): hồ sơ đăng từ 1/7/2025 mang tên tỉnh mới, chỉ tìm tên cũ là gần như không ra gì. Tìm cả tỉnh mới và nói rõ.
      const names = splitProvinceNames(province);
      joined = names.map(mergedInto).filter(Boolean).map(({ old, into }) => ({ old, into }));
      const resolved = await resolveProvinces([...new Set(names.map((name) => mergedInto(name)?.into || name))].join(', '));
      if (resolved.unavailable) return { ok: false, field: 'province', message: 'Chưa tải được danh mục tỉnh/thành từ e-GP. Kiểm tra mạng rồi thử lại; tiêu chí tỉnh chưa bị bỏ qua.' };
      if (!resolved.ok) return { ok: false, field: 'province', message: `Không nhận ra tỉnh/thành “${resolved.unknown.join(', ')}”. Hãy chọn trong danh sách gợi ý.` };
      province = (resolved.official || resolved.names).join(', ');
      for (const row of joined) row.into = (resolved.official || []).find((name) => sameProvince(name, row.into)) || row.into;
      // Lâm Đồng nay gồm cả Bình Thuận, Đắk Nông: hồ sơ đăng trước 1/7/2025 ở đó còn mang mã tỉnh cũ, bỏ qua là sót.
      former = resolved.names.flatMap(mergedFrom);
      const old = former.length ? await resolveProvinces(former.join(', ')) : { codes: [] };
      provinces = [...new Set([...resolved.codes, ...old.codes])];
    }
    const memo = (await local.get({ discoverMemo: null })).discoverMemo, scope = { provinces, category, days };
    const criteria = { words: code || notice || `${phrases.join(', ')}${locals.length ? ` ở ${locals.join(', ')}` : ''}`, typed, phrases, wide: wideOf(phrases), locals, skipped: asCode ? more : skipped, relaxed: [], code, notice, province: asCode ? '' : province, provinces, former, joined, hint, category, days, dateRange: khlcntDateRange({ days }),
      since: days ? now() - days * 86_400_000 : 0, until: now() + 86_400_000, view: ask.view, said: ask.said, typo: ask.typo, results };
    const queryBatch = code ? codeTasks(code) : notice ? noticeTasks(notice) : firstTasks(phrases, { ...scope, locals, dateRange: criteria.dateRange });
    const owners = results && provinces.length ? (await ownersIn([...splitProvinceNames(province), ...former]).catch(() => [])).map(ownerCode).filter(Boolean).slice(0, OWNERS_PER_QUERY) : [];
    const at = new Date(now()).toISOString();
    const job = { id: newId(), ...(payload.aside ? { aside: payload.aside } : {}), status: 'RUNNING', criteria, phase: 'words', queryBatch, qi: 0, steps: queryBatch.map(stepRow), startedAt: at, lastProgressAt: at, finishedAt: null, cancelled: false, partial: false,
      results, owners, codesBroken: Boolean(memo?.broken && now() - Number(memo.at) < CODES_MEMO_MS), sharpProven: now() - Number(memo?.sharpAt || 0) < SHARP_MEMO_MS, sharpBroken: now() - Number(memo?.sharpBadAt || 0) < CODES_MEMO_MS, awardsProven: now() - Number(memo?.awardAt || 0) < SHARP_MEMO_MS, controlCode: '', counts: null,
      label: [code || notice || phrasesText(criteria), criteria.province, category && categoryLabel(category)].filter(Boolean).join(' · ') };
    // Tỉnh, loại gói, khoảng thời gian người dùng chọn lần gần nhất: câu hỏi nhắn từ Telegram mà không ghi tỉnh thì dùng lại.
    if (!payload.aside && !asCode) await local.set({ discoverScope: { province: criteria.province, category, days } });
    return launch(job, payload);
  }

  /** Kết quả tức thì: gói mời thầu đã lưu trên máy khớp từ và tỉnh. Không hỏi e-GP, ghi rõ là lấy từ kho. */
  async function fromStore(id) {
    const { tenders = [], planNames = {} } = await store.get({ tenders: [], planNames: {} });
    const { job } = await read();
    if (!live(job, id)) return;
    const c = job.criteria, field = categoryField(c.category), rows = []; let control = '';
    for (const t of tenders) {
      if (!t?.notifyNo) continue;
      if (!control && isPlanCode(t.planNo)) control = t.planNo;
      const codes = [...(t.provinceCodes || []), t.provinceCode].filter(Boolean);
      if (c.provinces.length && !codes.some((value) => c.provinces.includes(String(value)))) continue;
      if (field && t.fieldCode !== field) continue;
      const row = storedTender(t.projectName || !planNames[t.planNo] ? t : { ...t, projectName: planNames[t.planNo] });
      if (c.code || c.notice ? (c.code && row.planNo === c.code) || row.notifyNo === c.notice : relevanceOf(tenderTexts(row), c.phrases, c.wide).tier > 0) rows.push(row);
      if (rows.length >= STORE_KEPT) break;
    }
    await withLock(async () => {
      const state = await read();
      if (!live(state.job, id) || !state.data) return;
      const have = new Set(state.data.tenders.map((row) => row.notifyNo)), fresh = rows.filter((row) => !have.has(row.notifyNo));
      if (fresh.length) await store.set({ [DATA]: { ...state.data, tenders: [...state.data.tenders, ...fresh] } });
      if (fresh.length || control) await save({ [KEY]: { ...state.job, controlCode: state.job.controlCode || control, storeHits: fresh.length, counts: counted(state.job, { ...state.data, tenders: [...state.data.tenders, ...fresh] }) } });
    });
  }
  const counted = (job, data) => { const projects = buildProjects(data, job.criteria, now()), at = now(); return { ...countProjects(projects), ...(job.results ? { packages: countPackages(buildPackages(projects, job.criteria, at)) } : {}) }; };

  /** Hết hàng đợi thì hỏi xem còn việc gì nối tiếp không (hỏi lại đúng dấu, nới từ, nối theo mã kế hoạch…). */
  function extend(patch, data) {
    if (Number(patch.qi || 0) < patch.queryBatch.length - 1) return;
    if (patch.criteria.follow) {
      const { tasks, left } = patch.phase === 'words' && followed.id === patch.id && patch.steps.some((row) => row.kind === 'owners') ? followRest(followed.list, data.tenders, now()) : { tasks: [], left: 0 }; patch.phase = 'end';
      if (left) patch.followLeft = left;
      if (tasks.length) { patch.queryBatch = [...patch.queryBatch, ...tasks]; patch.steps = [...patch.steps, ...tasks.map(stepRow)]; }
      return;
    }
    const plan = nextTasks(patch, data, now()), c = patch.criteria;
    patch.phase = plan.phase;
    if (plan.phase === 'results' && c.provinces.length && wards.id !== patch.id) { const list = wards = { id: patch.id, names: null }; void Promise.resolve().then(() => wardsOf([...splitProvinceNames(c.province), ...(c.former || [])])).then((names) => { list.names = new Set(names); }).catch(() => {}); }
    if (plan.code) patch.criteria = { ...patch.criteria, code: plan.code };
    if (plan.relaxed) patch.criteria = { ...patch.criteria, relaxed: [...new Set([...(patch.criteria.relaxed || []), ...plan.relaxed])] };
    if (plan.older) patch.criteria = { ...patch.criteria, older: true };
    if (plan.olderFor?.length) patch.criteria = { ...patch.criteria, olderFor: plan.olderFor };
    if (plan.linked) patch.linked = plan.linked;
    if (plan.tasks.length) { patch.queryBatch = [...patch.queryBatch, ...plan.tasks]; patch.steps = [...patch.steps, ...plan.tasks.map(stepRow)]; }
  }
  /** Việc PHỤ hỏng (hỏi đúng dấu, nối theo mã) thì ghi lại rồi làm việc kế tiếp; hỏng hai việc liền là mạng hoặc e-GP có vấn đề, dừng. */
  const optional = (task) => ['sharp', 'older', 'extra'].includes(task.kind) || ['results', 'probe', 'awards', 'projects', 'links', 'owners', 'area', 'follow', 'firms', 'units'].includes(task.step);
  /* Ba KIỂU hỏi chưa có bằng chứng chạy thật: đúng dấu, theo danh sách mã, và theo chữ ở nhóm đã có kết quả. e-GP báo lỗi với một câu thì các câu cùng kiểu
     đang chờ cũng sẽ lỗi: bỏ luôn, chuyển sang cách khác. Câu kế tiếp chạy được thì biết lỗi không do mạng; hai LƯỢT liền như vậy mới nhớ là e-GP không nhận.
     Riêng kiểu thứ ba là một nửa của kết quả nên thử đủ hai câu mới bỏ, và không nhớ sang lượt sau. */
  const STYLE_FLAG = { sharp: 'sharpBroken', codes: 'codesFailed', awards: 'awardsFailed' };
  const styleOf = (task) => (task.kind === 'sharp' ? 'sharp' : ['results', 'probe'].includes(task.step) ? 'awards' : task.codes?.length && task.kind !== 'one' ? 'codes' : '');
  /** Sổ nhớ của máy về e-GP. `failed`: kiểu hỏi vừa bị e-GP báo lỗi (đã loại trừ do mạng). */
  function remember(memo, { failed = '', ...learnt }) {
    const next = { ...memo, ...learnt };
    if (learnt.sharpAt) next.sharpErrors = 0;
    if (learnt.broken === false) next.codeErrors = 0;
    if (failed === 'sharp') { next.sharpErrors = (Number(memo?.sharpErrors) || 0) + 1; if (next.sharpErrors > 1) next.sharpBadAt = now(); }
    if (failed === 'codes') { next.codeErrors = (Number(memo?.codeErrors) || 0) + 1; if (next.codeErrors > 1) Object.assign(next, { broken: true, at: now() }); }
    return next;
  }
  async function passOver(id, message) {
    if (follows && followed.id !== id) { const { [KEY]: current } = await store.get({ [KEY]: null }); if (current?.id === id && current.criteria?.follow) followed = { id, list: await follows.read().catch(() => []) }; }
    return withLock(async () => {
      const { job, data } = await read(), qi = Number(job?.qi) || 0, task = job?.queryBatch?.[qi];
      if (!live(job, id) || !data || !task || job.criteria.code || job.criteria.notice || !optional(task)) return false;
      const style = styleOf(task), again = Number(job.failures) > 0;
      if (again && !(style === 'awards' && job.failedStyle === style)) return false;
      const patch = { ...job, failures: 1, partial: Boolean(job.partial || task.kind !== 'sharp'), steps: job.steps.map((row, i) => (i === qi ? { ...row, status: 'FAIL', verdict: task.kind === 'sharp' ? 'weak' : task.step === 'links' ? 'doubt' : '', why: cleanText(message).slice(0, 300) } : row)), lastProgressAt: new Date(now()).toISOString() };
      const stays = (i) => i <= qi || styleOf(job.queryBatch[i]) !== style;
      if (style) patch.failedStyle = style;
      if (style && (style !== 'awards' || again)) { patch[STYLE_FLAG[style]] = true; patch.queryBatch = job.queryBatch.filter((_, i) => stays(i)); patch.steps = patch.steps.filter((_, i) => stays(i)); }
      if (job.criteria.firms) extendFirms(patch, data, { ...(await store.get({ planNames: {} })).planNames, ...(data.names || {}) }); else if (!job.criteria.units) extend(patch, data);
      await save({ [KEY]: patch });
      return true;
    });
  }

  /** Nhận một trang của việc đang chạy. Trang cuối thì quyết định luôn việc tiếp theo, để tín hiệu "xong" chỉ còn phải bước tới. */
  async function ingestPage(payload = {}) {
    const open = [];
    if (follows && followed.id !== payload.planId) followed = { id: payload.planId, list: await follows.read().catch(() => []) };
    const outcome = await withLock(async () => {
      const { job, data, areas } = await read();
      if (!live(job, payload.planId) || !data) return { ok: false };
      if (job.criteria.firms) return takeFirms(job, data, payload);
      if (job.criteria.units) return takeUnits(job, data, payload);
      const qi = Number(job.qi) || 0, task = job.queryBatch[qi], step = { ...job.steps[qi], status: 'RUN' }, c = job.criteria, rows = Array.isArray(payload.records) ? payload.records : [];
      const next = { ...data, plans: [...data.plans], tenders: [...data.tenders], dropped: [...data.dropped] };
      // Chủ đầu tư nào có hồ sơ ở tỉnh đang tìm thì ghi lại mã: lát nữa hỏi gói đã có kết quả theo các mã này.
      const inside = (raw) => (Array.isArray(raw?.locations) ? raw.locations : []).some((spot) => c.provinces.includes(String(spot?.provCode ?? ''))), met = new Set(), meet = (code, witness) => { if (!code) return; met.add(code); const list = ownersFound.get(job.id) || new Map(); if (!list.has(code)) { list.set(code, witness); ownersFound.set(job.id, list); } };
      const asked = new Set(task.codes || []), relaxed = task.relaxed ? c.relaxed || [] : [];
      const levelOf = (texts) => { const own = relevanceOf(texts, c.phrases, c.wide); return own.tier || !relaxed.length ? own.tier : relevance(texts, relaxed).tier; };
      let droppedCount = Number(job.droppedCount) || 0;
      const drop = (row, why, matched) => {
        droppedCount++;
        const type = matched === 'far' ? 'far' : matched ? 'near' : 'noise';
        if (next.dropped.filter((had) => had.type === type).length >= DROPPED_KEPT[type] || next.dropped.some((had) => had.key === row.key)) return;
        next.dropped.push({ key: row.key, name: row.name, project: row.project || row.topic || '', investor: row.investor, code: row.planNo && !row.notifyNo ? row.planNo : row.notifyNo, why, type });
      };
      /* Một bản ghi có thể về nhiều lần (câu không dấu, câu có dấu, câu theo mã): giữ một dòng, nhớ những câu nào đã trả nó (`by`). */
      const keep = (list, row) => { const at = list.findIndex((had) => had.key === row.key && had.source === row.source), had = at >= 0 ? list[at] : null;
        const merged = { ...row, ...(had?.place && !row.place ? { place: had.place, location: row.location || had.location } : {}), how: had?.how === 'words' ? 'words' : row.how, by: [...new Set([...(had?.by || []), qi])] }; if (had) list[at] = merged; else list.push(merged);
        // Câu trước loại (chưa đúng cụm), câu sau nhận (tìm nới): không để nằm cả hai nơi.
        if (next.dropped.some((lost) => lost.key === row.key)) next.dropped = next.dropped.filter((lost) => lost.key !== row.key); };
      // Bản ghi có đúng từ đang hỏi ở chỗ e-GP tìm không: tên kế hoạch và tên gói; ở thông báo mời thầu chỉ có tên gói. Địa chỉ, chủ đầu tư thì e-GP không tìm.
      const says = (row) => task.kind && relevance(task.mode === 'khlcnt' ? { project: [row.topic].filter(Boolean), packages: row.packages } : { packages: [row.name] }, [task.phrase]).tier > 0;
      // Giữ lại vì ĐÚNG cụm của câu đang hỏi (không phải nhờ cụm khác). Chỉ cần khi tìm nhiều cụm một lúc.
      const several = Boolean(task.phrase) && c.phrases.length > 1, ownWide = several ? wideOf([task.phrase]) : [], mine = (texts) => several && relevanceOf(texts, [task.phrase], ownWide).tier > 0;
      let names = null, learnt = null;

      if (task.mode === 'khlcnt') {
        const plans = rows.map(normalizeKhlcntPlan).filter(Boolean);
        names = plans;
        if (job.results && c.provinces.length) rows.forEach((raw, i) => { if (inside(raw)) meet(ownerCode(raw.procuringEntityCode) || ownerCode(raw.investorCode), plans.find((plan) => plan.planNo === raw.planNo)); });
        if (task.step === 'projects' || c.code) for (const plan of plans) { if (!asked.has(plan.planNo)) continue; step.hits++; step.kept++; keep(next.plans, compactPlan(plan, c.code ? 'words' : 'linked')); }
        else {
          // Tỉnh, loại gói, ngày phê duyệt soát lại tại chỗ bằng đúng cổng của trang Kế hoạch; riêng từ khoá do mức liên quan quyết định.
          const gate = classifyPlansByCriteria(plans, { province: c.province, provinces: c.provinces, dateRange: task.kind === 'older' ? undefined : c.dateRange || undefined }, areas), field = categoryField(c.category);
          const kept = new Map([...gate.match, ...gate.insufficient].map((plan) => [plan.key, plan]));
          for (const plan of plans) {
            const row = compactPlan(plan), fits = levelOf(planTexts(row)) > 0;
            if (says(row)) step.hits++;
            if (!fits) { drop(row, `Không có “${task.phrase}” đúng dấu, đúng từ`, false); continue; }
            if (!kept.has(plan.key)) { drop(row, 'Khác tỉnh hoặc ngoài khoảng thời gian', true); continue; }
            if (field && plan.fieldCodes.length && !plan.fieldCodes.includes(field)) { drop(row, `Kế hoạch không có gói ${categoryLabel(c.category)}`, true); continue; }
            step.kept++; if (mine(planTexts(row))) step.own++; keep(next.plans, row);
          }
        }
      } else {
        const known = new Set([...next.plans, ...next.tenders].map((row) => row.planNo).filter(isPlanCode)), field = categoryField(c.category);
        const wanted = [...splitProvinceNames(c.province), ...(c.former || [])], ours = new Set(next.plans.map((plan) => plan.planNo)), asking = new Set(task.step === 'owners' ? task.query.filters.find((filter) => filter.fieldName === 'investorCode').fieldValues : []);
        const award = ['results', 'awards'].includes(task.step), named = task.step === 'awards' ? c.phrases.some(isNamed) : isNamed(task.phrase);
        const seen = award ? await provincesOf(rows.map((raw) => ownerCode(raw?.investorCode)).filter(Boolean)).catch(() => new Map()) : null;
        for (const raw of rows) {
          const row = compactTender(raw, award || task.step === 'tenders' ? 'words' : 'linked');
          if (!row) continue;
          if (task.step === 'probe') { if (relevance({ packages: [row.name] }, [task.phrase]).tier > 0) step.hits++; continue; }
          if (job.results && c.provinces.length && inside(raw)) meet(row.owner, { ...raw, bidName: row.name, detailUrl: row.url });
          if (row.planNo && row.planNo === task.control) step.controlSeen = true;
          if (c.follow) { if (!followed.list.some((entry) => sameFollow(entry, row))) continue; step.hits++; }
          else if (c.notice && task.step === 'tenders') { if (row.notifyNo !== c.notice) continue; step.hits++; }
          else if (task.step === 'links') { if (!asked.has(row.planNo)) continue; step.hits++; }
          else if (task.step === 'area') { if (!known.has(row.planNo)) continue; step.hits++; }
          else if (task.step === 'owners') { if (asking.has(row.owner)) step.controlSeen = true; if (!known.has(row.planNo)) continue; step.hits++; }
          else {
            if (says(row)) step.hits++;
            if (!levelOf(tenderTexts(row))) { if (task.step !== 'awards') drop(row, `Không có “${task.phrase}” đúng dấu, đúng từ`, false); continue; }
            if (task.step === 'awards') step.hits++;
            if (award) {
              // Bản ghi kết quả không ghi địa bàn: gói của một kế hoạch đang có thì chắc chắn đúng tỉnh, còn lại xét theo mã và tên chủ đầu tư.
              const spot = ours.has(row.planNo) && row.planNo ? { place: 'in', where: '' } : placeOfResult(row, { wanted, seen: seen.get(row.owner) || (met.has(row.owner) || job.owners?.includes(row.owner) ? [c.province] : []), wards: wards.id === job.id ? wards.names : null });
              if (spot.place === 'out') { drop(row, `Gói ở ${spot.where}, khác tỉnh đã chọn`, 'far'); continue; }
              // Từ chung ("hồ chứa") hỏi cả nước thì gói không rõ tỉnh nhiều vô kể: bỏ. Cụm có tên riêng thì chỉ vài gói, giữ lại và ghi rõ là chưa rõ tỉnh.
              if (!spot.place && !named) { drop(row, 'Chưa rõ ở tỉnh nào', 'far'); continue; }
              row.place = spot.place || 'unknown'; if (!row.location && spot.where) row.location = spot.where;
            }
            if (c.provinces.length && row.provinceCodes.length && !row.provinceCodes.some((value) => c.provinces.includes(String(value)))) { drop(row, 'Khác tỉnh đã chọn', true); continue; }
            if (field && row.field && row.field !== field) { drop(row, `Không phải gói ${categoryLabel(c.category)}`, true); continue; }
          }
          step.kept++; if (mine(tenderTexts(row))) step.own++; next.tenders = next.tenders.filter((had) => !(had.notifyNo === row.notifyNo && had.source === 'kho')); keep(next.tenders, row);
          if (row.step === 1 && row.closeDate && Date.parse(row.closeDate) > now()) open.push(raw);
        }
      }
      step.got += rows.length;
      if (payload.totalElements !== null && payload.totalElements !== undefined) step.total = Number(payload.totalElements);

      const patch = { ...job, droppedCount, steps: job.steps.map((row, i) => (i === qi ? step : row)), lastProgressAt: new Date(now()).toISOString() };
      if (met.size) patch.owners = [...new Set([...met, ...(job.owners || [])])].slice(0, OWNERS_PER_QUERY);
      if (payload.done) {
        // Đọc tới trần là chủ ý (còn nấc sau); chỉ mất trang giữa chừng hoặc bản ghi sai cấu trúc mới là "nhận thiếu".
        const lost = payload.schemaIssue || payload.cancelled || (payload.partial && (!payload.capped || /^Thiếu \d+ trang/.test(payload.deliveryMessage || '')));
        step.status = lost ? 'PART' : 'OK'; step.capped = Boolean(payload.capped); if (lost) step.why = cleanText(payload.deliveryMessage || payload.failureReason).slice(0, 300);
        if (step.status === 'PART') patch.partial = true;
        if (task.kind === 'sharp') {
          const first = job.steps.findIndex((row) => row.step === task.step && row.phrase === task.phrase && row.kind === 'quick' && (row.place || '') === (task.place || '')), list = task.mode === 'khlcnt' ? next.plans : next.tenders;
          // Chỉ tính bản ghi có ĐÚNG từ của câu này: tìm hai từ một lúc thì câu "kè" cũng giữ các hồ chứa, câu có dấu không trả chúng là phải.
          const missed = list.filter((row) => row.by?.includes(first) && !row.by.includes(qi) && says(row)).length;
          step.verdict = judgeSharp({ got: step.got, hits: step.hits, total: step.total, quickTotal: first >= 0 ? job.steps[first].total : null, missed, proven: Boolean(job.sharpProven) });
          if (step.verdict === 'ok' && step.got) { patch.sharpProven = true; learnt = { sharpAt: now(), sharpBadAt: 0 }; }
          // Câu không dấu thấy bản ghi đúng dấu mà câu có dấu trả rỗng: e-GP không hiểu cách hỏi này, lần sau khỏi hỏi.
          if (missed && !step.got) { patch.sharpBroken = true; learnt = { sharpBadAt: now() }; }
        }
        if (task.step === 'links' && !c.code) step.verdict = judgeCodeReply({ control: task.control, controlSeen: step.controlSeen, hits: step.hits, got: step.got, announced: next.plans.some((plan) => plan.unannounced === false && asked.has(plan.planNo)) });
        // Hỏi theo mã chủ đầu tư mà không bản ghi nào của các đơn vị đó: e-GP không lọc theo cách này.
        if (task.step === 'owners') step.verdict = step.got && !step.controlSeen ? 'broken' : 'ok';
        // Câu hỏi thử không ra gói nào có đúng chữ: tìm theo chữ ở nhóm đã có kết quả không dùng được. Câu nào ra đúng chữ thì máy nhớ là dùng được.
        if (task.step === 'probe') step.verdict = step.hits ? 'ok' : 'broken';
        if (styleOf(task) === 'awards' && step.hits && !job.awardsProven) { patch.awardsProven = true; learnt = { ...learnt, awardAt: now() }; }
        patch.failures = lost ? Number(job.failures || 0) + 1 : 0;
        if (job.failedStyle && !lost) { patch.failedStyle = ''; learnt = { ...learnt, failed: job.failedStyle }; }
        if (!payload.cancelled) extend(patch, next);
      }
      // Đếm dự án phải gom lại cả danh sách: chỉ làm khi xong một bước; màn hình tự đếm trên dữ liệu nó vừa nhận.
      if ((payload.done || !patch.counts) && !c.follow) patch.counts = counted(patch, next);
      const saved = names?.length ? rememberPlanNames((await store.get({ planNames: {} })).planNames, names) : null;
      await store.set({ [DATA]: next, ...(saved ? { planNames: saved } : {}) });
      await save({ [KEY]: patch });
      if (payload.done && task.step === 'links' && ['ok', 'broken'].includes(step.verdict)) learnt = { ...learnt, broken: step.verdict === 'broken', at: now() };
      if (learnt) await local.set({ discoverMemo: remember((await local.get({ discoverMemo: null })).discoverMemo, learnt) });
      return { ok: true };
    });
    if (outcome.flush) { const { flush, month, ...plain } = outcome; await absorbUnits(payload.planId, { flush, month }); return plain; }
    if (outcome.ok && open.length) { const have = openFound.get(payload.planId) || new Map(); for (const raw of open) have.set(`${raw.notifyNo || raw.id}:${raw.notifyVersion || ''}`, raw); openFound.set(payload.planId, have); }
    return outcome;
  }

  /** Đưa các gói đang mời thầu vừa thấy vào kho (để mở hồ sơ, theo dõi). Không báo động: người dùng đang ngồi xem, còn bộ săn thì tự soạn tin của mình. */
  async function keepOpen(id) {
    const { [KEY]: current } = await store.get({ [KEY]: null }), aside = current?.id === id ? asideOf(current) : null;
    if (aside && (current.criteria?.follow || current.criteria?.firms || current.criteria?.units)) { await settle(id); return; }
    // Gói đang theo dõi mà lượt tìm này vừa gặp: ghi thành tin.
    if (follows) { const { data } = await read(); if (data?.id === id) await follows.learn(data.tenders.filter((row) => row.source !== 'kho')).catch(() => 0); }
    const rows = [...(openFound.get(id)?.values() || [])];
    openFound.delete(id); while (openFound.size > 3) openFound.delete(openFound.keys().next().value);
    const owners = [...(ownersFound.get(id)?.values() || [])].filter(Boolean); ownersFound.delete(id); while (ownersFound.size > 3) ownersFound.delete(ownersFound.keys().next().value);
    if (owners.length) await learnOwners(owners).catch(() => {});
    const stored = !rows.length || (await ingestTenders(rows).then(() => true, () => false));
    if (aside) { await settle(id); return; }
    if (!stored) return;
    await withLock(async () => { const { job, data } = await read(); if (job?.id !== id || job.kept) return; const counts = data ? counted(job, data) : job.counts;
      await save({ [KEY]: { ...job, kept: true, counts, ...(job.cancelled && data && (data.plans.length || data.tenders.length) ? { message: `Đã dừng: giữ lại ${tally(counts)}` } : {}) } }); });
  }

  /** Tín hiệu "xong một việc" từ trang e-GP: hỏng thì chốt lượt với phần đã có, còn việc thì làm tiếp. */
  async function done(job, payload = {}) {
    const id = job.id;
    if (payload.ok === false) {
      /* Trang cuối đã nhận mà lượt hỏi vẫn "chưa trọn" (tổng số trên e-GP đổi trong lúc đọc, rớt một trang): bước đó đã ghi là nhận thiếu,
         cứ làm bước sau. Hai bước liền như vậy thì dừng. Chưa nhận trang cuối thì việc phụ được bỏ qua, việc chính thì chốt lượt. */
      const why = payload.message || 'Lượt hỏi e-GP bị gián đoạn.', received = job.finalPageReceipt?.queryIndex === (Number(job.qi) || 0);
      if (received ? Number(job.failures) > 1 : !(await passOver(id, why))) { await finish(id, why, true); return { ok: true, acknowledged: true }; }
      if (received) await acknowledge(KEY, id, Number(job.qi) || 0);
    } else await acknowledge(KEY, id, Number(job.qi) || 0);
    const advanced = await withLock(async () => {
      const { job: current } = await read();
      if (!live(current, id) || Number(current.qi || 0) >= current.queryBatch.length - 1) return false;
      const qi = Number(current.qi || 0) + 1;
      const next = { ...current, qi, receivedPages: [], queryKeys: [], pageDone: false, finalPageReceipt: null, steps: current.steps.map((row, i) => (i === qi ? { ...row, status: 'RUN' } : row)), lastProgressAt: new Date(now()).toISOString() };
      next.message = say(next, qi);
      await save({ [KEY]: next });
      return true;
    });
    if (!advanced) { await finish(id); return { ok: true, acknowledged: true }; }
    try { await setAlarm(id); await dispatch(KEY, id); } catch (error) { await finish(id, String(error?.message || error), true); }
    return { ok: true, acknowledged: true };
  }

  /** Chốt lượt. Có gì giữ nấy; chưa có gì mà hỏng thì là lỗi, không phải "không có kết quả". */
  async function finish(id, problem = '', failed = Boolean(problem)) {
    await withLock(async () => {
      const { job, data } = await read();
      if (!job || job.id !== id || job.status !== 'RUNNING') return;
      // Danh mục xã vừa về sau khi đã nhận kết quả: xét lại các gói chưa rõ tỉnh.
      if (data && wards.id === id && wards.names?.size && data.tenders.some((row) => row.place === 'unknown')) {
        const wanted = [...splitProvinceNames(job.criteria.province), ...(job.criteria.former || [])];
        data.tenders = data.tenders.map((row) => (row.place === 'unknown' ? { ...row, place: placeOfResult(row, { wanted, wards: wards.names }).place || 'unknown' } : row));
        await store.set({ [DATA]: data });
      }
      const units = job.criteria.units, reading = job.criteria.firms || units, counts = data && !job.criteria.follow && !reading ? counted(job, data) : job.counts, qi = Number(job.qi) || 0, steps = closeSteps(job.steps, { failedAt: failed ? qi : -1 }), left = uncovered({ ...job, steps }), partial = Boolean(job.partial || failed || left.length || (units && unitsLeft({ ...job, steps }).length));
      const any = Boolean(data && (data.plans.length || data.tenders.length || data.awards?.length)) || steps.some((row) => row.status === 'OK'), hints = job.results && data ? await hintsFor(job, data, counts) : [];
      await save({ [KEY]: { ...job, steps, counts, partial, uncovered: left, ...(hints.length ? { hints } : {}), status: failed && !any ? 'ERROR' : partial ? 'PARTIAL' : 'SUCCESS', finishedAt: new Date(now()).toISOString(), problem: String(problem || '').slice(0, 800),
        message: failed && !any ? String(problem).slice(0, 800) : units ? unitsText({ ...job, steps }) : reading ? readText({ ...job, steps }, data) : tally(counts) } });
    });
    await clearAlarm(id);
    await keepOpen(id);
  }
  const readText = (job, data) => { const left = firmsLeft(job).size, all = job.criteria.firms.length; return `Đã đọc ${data?.awards?.length || 0} gói trúng thầu của ${all - left} nhà thầu${left ? `, còn ${left} nhà thầu chưa đọc hết` : ''}.`; };
  const tally = (counts) => (counts?.packages ? `${counts.packages.all} gói thầu: ${counts.packages.chua} chưa mở, ${counts.packages.da} đã mở${counts.packages.stages?.KNOWN ? `, ${counts.packages.stages.KNOWN} chưa rõ` : ''} · ${counts.projects || 0} dự án.` : `${counts?.projects || 0} dự án · ${counts?.plans || 0} kế hoạch · ${counts?.tenders || 0} gói mời thầu.`);
  /** "Có phải anh tìm…": ít kết quả đúng mà cụm có tên riêng thì so với những tên máy đã gặp (tên dự án, tên gói, tên chủ đầu tư). Chỉ gợi ý, không tự đổi. */
  async function hintsFor(job, data, counts) {
    const { code, notice } = job.criteria, phrases = (counts?.packages?.sure ?? counts?.projects ?? 0) >= 3 ? emptyPhrases(job) : job.criteria.phrases || [];
    if (code || notice || !phrases.some(isNamed)) return [];
    const { planNames, tenders } = await store.get({ planNames: {}, tenders: [] });
    const vocabulary = gatherNames([...Object.values(planNames || {}), ...(tenders || []).flatMap((t) => [t.bidName, t.projectName, t.investorName]), ...data.plans.flatMap((plan) => [plan.name, plan.project, plan.investor, plan.location]), ...data.tenders.flatMap((t) => [t.name, t.investor]), ...data.dropped.flatMap((row) => [row.name, row.project, row.investor])].filter(Boolean));
    return [...new Set(phrases.flatMap((phrase) => nearNames(phrase, vocabulary)))].slice(0, 4);
  }
  /** Người dùng bấm Dừng, hoặc tab e-GP bị đóng: phần cần ghi thêm vào sổ. Phần đã lấy được vẫn giữ và vẫn xem được. */
  const stopped = (job) => ({ steps: closeSteps(job.steps, { stopped: true }), uncovered: uncovered({ ...job, steps: closeSteps(job.steps, { stopped: true }) }), message: job.criteria?.units?.find ? 'Đã dừng tìm đơn vị trên e-GP.' : job.criteria?.units ? 'Đã dừng cập nhật chủ đầu tư, các tháng đã đọc xong vẫn giữ.' : job.criteria?.firms ? 'Đã dừng đọc hồ sơ nhà thầu, phần đọc được vẫn giữ.' : `Đã dừng: giữ lại ${tally(job.counts)}` });

  /** Trạng thái cho màn hình. Gửi lại dữ liệu chỉ khi sổ điều khiển đã đổi (mỗi lần lưu có một mã `_viewRevision` mới). */
  async function reply(payload = {}) {
    let { discover: job } = await store.get({ [KEY]: null });
    // Lượt riêng đã xong mà chưa kịp trả lại kết quả cũ (trình duyệt tắt giữa chừng): làm nốt.
    if (asideOf(job) && (job.status !== 'RUNNING' || job.cancelled)) { await settle(job.id); ({ discover: job } = await store.get({ [KEY]: null })); }
    const revision = job ? job._viewRevision || job.id : 'empty', aside = asideOf(job);
    if (payload.revision === revision) return { ok: true, unchanged: true, revision };
    /* Đang có lượt riêng: màn hình vẫn nhận kết quả của lượt người dùng tìm, kèm một dòng cho biết việc gì đang chạy (`other`). `have`: mã lượt màn hình đã có
       sẵn, khỏi gửi lại cả danh sách mỗi giây. */
    if (aside) {
      const { [KEPT]: kept } = await store.get({ [KEPT]: null }), same = Boolean(kept?.job) && payload.have === kept.job.id;
      return { ok: true, other: { id: job.id, kind: aside.kind, label: aside.label || '', message: job.message, startedAt: job.startedAt, step: (Number(job.qi) || 0) + 1, steps: job.queryBatch?.length || 0, firms: job.criteria.firms?.length || 0 }, ...(same ? { same: true } : { job: viewOf(kept?.job), data: kept?.data || null }), revision };
    }
    if (!job) return { ok: true, job: null, data: null, revision };
    const { data } = await read();
    return { ok: true, job: viewOf(job), data, revision };
  }
  function viewOf(job) {
    if (!job) return null;
    const { queryBatch, receivedPages, queryKeys, batchReceipts, finalPageReceipt, owners, ...view } = job;
    return { ...view, tasks: queryBatch.length, ownersKnown: owners?.length || 0 };
  }
  /* Gợi ý khi đang gõ: tên dự án, tên gói máy đã gặp. Gom một lần rồi dùng lại trong một phút, vì mỗi phím gõ là một lần hỏi. */
  let nameList = { at: 0, rows: [] };
  async function namesKnown() {
    if (now() - nameList.at < 60_000 && nameList.rows.length) return nameList.rows;
    const { planNames, tenders } = await store.get({ planNames: {}, tenders: [] }), { data: discoverData } = await current(), seen = new Map();
    const add = (name, sub) => { const text = cleanText(name); if (text.length < 8 || isVagueTitle(text)) return; const key = nameKey(text), had = seen.get(key); if (had) { had.count++; if (!had.sub && sub) had.sub = sub; } else seen.set(key, { text, sub: sub || '', count: 1 }); };
    for (const plan of discoverData?.plans || []) add(plan.project || plan.topic, plan.investor);
    for (const t of [...(discoverData?.tenders || []).map((row) => [row.name, row.investor]), ...(tenders || []).slice(0, 4000).flatMap((t) => [[t.projectName, t.investorName], [t.bidName, t.investorName]])]) add(t[0], t[1]);
    for (const name of Object.values(planNames || {}).reverse()) add(name, '');
    nameList = { at: now(), rows: [...seen.values()] };
    return nameList.rows;
  }
  async function suggest(payload = {}) {
    const typed = cleanText(payload.text).slice(0, 200), fixed = fixTyping(typed), text = fixed.text, out = [];
    if (typed.length < 2) return { ok: true, items: [] };
    if (fixed.from) out.push({ kind: 'fix', text, sub: 'Đọc lại chữ đã gõ khi bộ gõ tiếng Việt chưa bật' });
    // Gợi ý từ hai chữ trở lên mới có ích: một chữ "kè" thì ra hàng trăm tên.
    if (codeIn(text).plan || codeIn(text).notice || wordsOf(text).length < 2) return { ok: true, items: out };
    const live = compileQuery(text, { live: true }), rows = [];
    for (const row of await namesKnown()) if (live(row.text)) rows.push({ row, rank: (hasPhrase(row.text, text) ? 0 : 1000) + row.text.length });
    rows.sort((a, b) => a.rank - b.rank || b.row.count - a.row.count);
    return { ok: true, items: [...out, ...rows.slice(0, 7).map(({ row }) => ({ kind: 'name', text: row.text, sub: row.sub }))] };
  }
  async function clear() { await store.set({ [DATA]: null, [KEPT]: null }); await save({ [KEY]: null }); return { ok: true }; }
  return { start, ingestPage, done, finish, stopped, keepOpen, reply, clear, suggest, current, packsOf, unitsState, yieldUnits, stepLabel: (step) => STEP_LABEL[step] || step };
}
