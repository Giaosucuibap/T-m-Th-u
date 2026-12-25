/* ============================================================================
 *  TÌM THEO TỪ GỢI Ý — phần chạy ở nền (4.26.0). Phần tính toán nằm ở lib/discover.js.
 *
 *  Một lượt là một hàng việc (`queryBatch`) chạy nối tiếp trong một tab e-GP, dùng đúng bộ máy phân trang, tự đọc lại khi rớt mạng
 *  và bộ nhớ kết quả của các trang khác. Hai mẩu lưu trữ:
 *    discover      sổ điều khiển, vài KB — mọi tin nhắn từ trang e-GP đều phải đọc nó nên phải nhỏ;
 *    discoverData  bản ghi đã rút gọn (kế hoạch, gói mời thầu, phần bị loại) — chỉ đọc khi nhận trang mới và khi màn hình hỏi.
 *  planNames giữ tên dự án theo mã kế hoạch: gói mời thầu tên chung chung thấy ở bất kỳ trang nào cũng có tên dự án nếu máy từng
 *  gặp kế hoạch của nó.
 * ========================================================================== */
import { readWords, wideOf, phrasesText, sameProvince, codeIn, firstTasks, codeTasks, noticeTasks, nextTasks, buildProjects, countProjects, compactPlan, compactTender, storedTender, relevance, relevanceOf, planTexts, tenderTexts, judgeCodeReply, judgeSharp, uncovered, closeSteps, isPlanCode, STEP_LABEL } from './discover.js';
import { normalizeKhlcntPlan, classifyPlansByCriteria, khlcntDateRange } from './khlcnt.js';
import { normalizeCategory, isUnknownCategory, categoryField, categoryLabel } from './tender-categories.js';
import { cleanText } from './core.js';
import { planTopic } from './text-match.js';
import { mergedFrom, mergedInto } from './province-names.js';
import { splitProvinceNames } from './workspace.js';

export const PLAN_NAMES_KEPT = 4000;
const CODES_MEMO_MS = 7 * 86_400_000, SHARP_MEMO_MS = 30 * 86_400_000, STORE_KEPT = 150;
/** Bản ghi bị loại giữ lại để người dùng xem: đúng từ nhưng khác tỉnh, thời gian, loại gói là thứ cần xem nên được nhiều suất hơn thứ chỉ trùng chữ không dấu. */
const DROPPED_KEPT = { near: 50, noise: 30 };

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

export function createDiscoverRuntime({ store, local, withLock, save, claim, acquire, bind, dispatch, acknowledge, setAlarm, clearAlarm, resolveProvinces, ingestTenders, newId, now = Date.now }) {
  const KEY = 'discover', DATA = 'discoverData';
  const read = async () => { const state = await store.get({ [KEY]: null, [DATA]: null, areas: null }); return { job: state[KEY], data: state[DATA]?.id === state[KEY]?.id ? state[DATA] : null, areas: state.areas }; };
  /* Gói đang mời thầu vừa thấy: gom lại, ghi vào kho trên máy MỘT lần khi xong lượt. Kho vài nghìn gói mỗi lần ghi mất cả giây trên iPad,
     ghi theo từng trang kết quả là màn hình khựng từng nhịp. */
  const openFound = new Map();
  const live = (job, id) => Boolean(job && job.id === id && job.status === 'RUNNING' && !job.cancelled);
  const stepRow = (task) => ({ step: task.step, kind: task.kind || '', phrase: task.phrase || '', ...(task.of ? { of: task.of } : {}), ...(task.wide ? { wide: task.wide } : {}), relaxed: Boolean(task.relaxed), codes: task.codes?.length || 0, status: 'WAIT', got: 0, total: null, kept: 0, hits: 0, controlSeen: false, verdict: '', capped: false });
  const say = (job, qi) => { const task = job.queryBatch[qi], where = job.criteria.province ? ` ở ${job.criteria.province}` : ' trên cả nước';
    const what = task.step === 'plans' ? 'kế hoạch' : 'gói mời thầu';
    return ['plans', 'tenders'].includes(task.step) ? (task.kind === 'sharp' ? `Nhiều ${what} trùng chữ không dấu, đang hỏi lại e-GP đúng dấu “${task.phrase}”${where}…` : task.kind === 'full' ? `Đang đọc thêm ${what} có “${task.phrase}”${where}…` : task.kind === 'spread' ? `Từ “${task.of}” trùng quá nhiều chữ khác, đang hỏi thêm ${what} có “${task.phrase}”${where}…` : `Đang hỏi e-GP các ${what} có “${task.phrase}”${where}…`)
      : task.step === 'projects' ? 'Đang tìm tên dự án của các gói vừa thấy…' : task.step === 'links' ? `Đang tìm gói mời thầu của ${task.codes.length} kế hoạch vừa thấy…` : `Đang đối chiếu với danh sách gói mời thầu${where}…`; };

  async function start(payload = {}) {
    const typed = cleanText(payload.words).slice(0, 300), { plan: code, notice } = codeIn(typed), asCode = Boolean(code || notice);
    let province = cleanText(payload.province).slice(0, 200);
    /* Tên tỉnh gõ lẫn trong ô từ gợi ý. Ô tỉnh trống hoặc cùng một tỉnh thì hiểu là chọn tỉnh; đòi tên dự án có chữ "Lâm Đồng" là mất gần hết. Ô tỉnh đang ghi
       tỉnh KHÁC thì không tự đổi: tìm đúng như đã gõ, và màn hình hỏi lại bằng một nút (`hint`). */
    const inside = asCode ? { phrases: [], skipped: [], province: '' } : readWords(typed, { places: true });
    const agreed = !inside.province || !province || province.split(/[,;]/).some((name) => sameProvince(name, inside.province)), read1 = agreed ? inside : readWords(typed);
    if (agreed && !province) province = inside.province;
    const { phrases, skipped } = read1, hint = agreed || !inside.phrases.length ? null : { province: inside.province, words: inside.phrases.join(', ') };
    if (!asCode && !phrases.length) return { ok: false, field: 'words', message: inside.province ? `Đã hiểu tỉnh ${inside.province}. Gõ thêm công trình cần tìm, ví dụ: hồ chứa, kè, kênh mương.` : 'Gõ ít nhất một từ gợi ý, ví dụ: hồ chứa, kè, kênh mương.' };
    if (isUnknownCategory(payload.category)) return { ok: false, field: 'category', message: 'Loại gói thầu không hợp lệ. Hãy chọn lại trong danh sách.' };
    const category = normalizeCategory(payload.category), days = Math.max(0, Math.min(3660, Math.trunc(Number(payload.days)) || 0));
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
    const criteria = { words: code || notice || phrases.join(', '), typed, phrases, wide: wideOf(phrases), skipped, relaxed: [], code, notice, province: asCode ? '' : province, provinces, former, joined, hint, category, days, dateRange: khlcntDateRange({ days }) };
    const queryBatch = code ? codeTasks(code) : notice ? noticeTasks(notice) : firstTasks(phrases, { ...scope, dateRange: criteria.dateRange });
    const at = new Date(now()).toISOString();
    const job = { id: newId(), status: 'RUNNING', criteria, phase: 'words', queryBatch, qi: 0, steps: queryBatch.map(stepRow), startedAt: at, lastProgressAt: at, finishedAt: null, cancelled: false, partial: false,
      codesBroken: Boolean(memo?.broken && now() - Number(memo.at) < CODES_MEMO_MS), sharpProven: now() - Number(memo?.sharpAt || 0) < SHARP_MEMO_MS, sharpBroken: now() - Number(memo?.sharpBadAt || 0) < CODES_MEMO_MS, controlCode: '', counts: null,
      label: [code || notice || phrasesText(criteria), criteria.province, category && categoryLabel(category)].filter(Boolean).join(' · ') };
    job.message = say(job, 0); job.steps[0].status = 'RUN';
    const claimed = await claim(KEY, job);
    if (!claimed.ok) return { ok: false, message: 'Đang có một lượt tra khác chạy. Chờ xong hoặc bấm Dừng rồi tìm lại.' };
    await store.set({ [DATA]: { id: job.id, plans: [], tenders: [], dropped: [] } });
    try {
      const tab = await acquire(payload.focusTab !== false);
      await bind(KEY, job.id, tab.id);
      await setAlarm(job.id);
      // Kho trên máy đọc song song: có gói nào khớp thì hiện ngay trong lúc e-GP chưa trả lời.
      void fromStore(job.id).catch(() => {});
      await dispatch(KEY, job.id);
      return { ok: true, id: job.id };
    } catch (error) {
      await finish(job.id, String(error?.message || error));
      return { ok: false, message: String(error?.message || error) };
    }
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
  const counted = (job, data) => countProjects(buildProjects(data, job.criteria, now()));

  /** Hết hàng đợi thì hỏi xem còn việc gì nối tiếp không (hỏi lại đúng dấu, nới từ, nối theo mã kế hoạch…). */
  function extend(patch, data) {
    if (Number(patch.qi || 0) < patch.queryBatch.length - 1) return;
    const plan = nextTasks(patch, data, now());
    patch.phase = plan.phase;
    if (plan.code) patch.criteria = { ...patch.criteria, code: plan.code };
    if (plan.relaxed) patch.criteria = { ...patch.criteria, relaxed: plan.relaxed };
    if (plan.linked) patch.linked = plan.linked;
    if (plan.tasks.length) { patch.queryBatch = [...patch.queryBatch, ...plan.tasks]; patch.steps = [...patch.steps, ...plan.tasks.map(stepRow)]; }
  }
  /** Việc PHỤ hỏng (hỏi đúng dấu, nối theo mã) thì ghi lại rồi làm việc kế tiếp; hỏng hai việc liền là mạng hoặc e-GP có vấn đề, dừng. */
  const optional = (task) => task.kind === 'sharp' || ['projects', 'links', 'area'].includes(task.step);
  /* Hai KIỂU hỏi chưa có bằng chứng chạy thật: đúng dấu, và theo danh sách mã. e-GP báo lỗi với một câu thì các câu cùng kiểu đang chờ cũng sẽ
     lỗi: bỏ luôn, chuyển sang cách khác. Câu kế tiếp chạy được thì biết lỗi không do mạng; hai LƯỢT liền như vậy mới nhớ là e-GP không nhận. */
  const styleOf = (task) => (task.kind === 'sharp' ? 'sharp' : task.codes?.length && task.kind !== 'one' ? 'codes' : '');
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
    return withLock(async () => {
      const { job, data } = await read(), qi = Number(job?.qi) || 0, task = job?.queryBatch?.[qi];
      if (!live(job, id) || !data || !task || job.criteria.code || job.criteria.notice || !optional(task) || Number(job.failures) > 0) return false;
      const patch = { ...job, failures: 1, partial: Boolean(job.partial || task.kind !== 'sharp'), steps: job.steps.map((row, i) => (i === qi ? { ...row, status: 'FAIL', verdict: task.kind === 'sharp' ? 'weak' : task.step === 'links' ? 'doubt' : '', why: cleanText(message).slice(0, 300) } : row)), lastProgressAt: new Date(now()).toISOString() };
      const style = styleOf(task), stays = (i) => i <= qi || styleOf(job.queryBatch[i]) !== style;
      if (style) { patch.failedStyle = style; patch[style === 'sharp' ? 'sharpBroken' : 'codesFailed'] = true; patch.queryBatch = job.queryBatch.filter((_, i) => stays(i)); patch.steps = patch.steps.filter((_, i) => stays(i)); }
      extend(patch, data);
      await save({ [KEY]: patch });
      return true;
    });
  }

  /** Nhận một trang của việc đang chạy. Trang cuối thì quyết định luôn việc tiếp theo, để tín hiệu "xong" chỉ còn phải bước tới. */
  async function ingestPage(payload = {}) {
    const open = [];
    const outcome = await withLock(async () => {
      const { job, data, areas } = await read();
      if (!live(job, payload.planId) || !data) return { ok: false };
      const qi = Number(job.qi) || 0, task = job.queryBatch[qi], step = { ...job.steps[qi], status: 'RUN' }, c = job.criteria, rows = Array.isArray(payload.records) ? payload.records : [];
      const next = { ...data, plans: [...data.plans], tenders: [...data.tenders], dropped: [...data.dropped] };
      const asked = new Set(task.codes || []), relaxed = task.relaxed ? c.relaxed || [] : [];
      const levelOf = (texts) => { const own = relevanceOf(texts, c.phrases, c.wide); return own.tier || !relaxed.length ? own.tier : relevance(texts, relaxed).tier; };
      let droppedCount = Number(job.droppedCount) || 0;
      const drop = (row, why, matched) => {
        droppedCount++;
        const type = matched ? 'near' : 'noise';
        if (next.dropped.filter((had) => had.type === type).length >= DROPPED_KEPT[type] || next.dropped.some((had) => had.key === row.key)) return;
        next.dropped.push({ key: row.key, name: row.name, project: row.project || row.topic || '', investor: row.investor, code: row.planNo && !row.notifyNo ? row.planNo : row.notifyNo, why, type });
      };
      /* Một bản ghi có thể về nhiều lần (câu không dấu, câu có dấu, câu theo mã): giữ một dòng, nhớ những câu nào đã trả nó (`by`). */
      const keep = (list, row) => { const at = list.findIndex((had) => had.key === row.key && had.source === row.source), had = at >= 0 ? list[at] : null;
        const merged = { ...row, how: had?.how === 'words' ? 'words' : row.how, by: [...new Set([...(had?.by || []), qi])] }; if (had) list[at] = merged; else list.push(merged);
        // Câu trước loại (chưa đúng cụm), câu sau nhận (tìm nới): không để nằm cả hai nơi.
        if (next.dropped.some((lost) => lost.key === row.key)) next.dropped = next.dropped.filter((lost) => lost.key !== row.key); };
      // Bản ghi có đúng từ đang hỏi ở chỗ e-GP tìm không: tên kế hoạch và tên gói; ở thông báo mời thầu chỉ có tên gói. Địa chỉ, chủ đầu tư thì e-GP không tìm.
      const says = (row) => task.kind && relevance(task.mode === 'khlcnt' ? { project: [row.topic].filter(Boolean), packages: row.packages } : { packages: [row.name] }, [task.phrase]).tier > 0;
      let names = null, learnt = null;

      if (task.mode === 'khlcnt') {
        const plans = rows.map(normalizeKhlcntPlan).filter(Boolean);
        names = plans;
        if (task.step === 'projects' || c.code) for (const plan of plans) { if (!asked.has(plan.planNo)) continue; step.hits++; step.kept++; keep(next.plans, compactPlan(plan, c.code ? 'words' : 'linked')); }
        else {
          // Tỉnh, loại gói, ngày phê duyệt soát lại tại chỗ bằng đúng cổng của trang Kế hoạch; riêng từ khoá do mức liên quan quyết định.
          const gate = classifyPlansByCriteria(plans, { province: c.province, provinces: c.provinces, dateRange: c.dateRange || undefined }, areas), field = categoryField(c.category);
          const kept = new Map([...gate.match, ...gate.insufficient].map((plan) => [plan.key, plan]));
          for (const plan of plans) {
            const row = compactPlan(plan), fits = levelOf(planTexts(row)) > 0;
            if (says(row)) step.hits++;
            if (!fits) { drop(row, `Không có “${task.phrase}” đúng dấu, đúng từ`, false); continue; }
            if (!kept.has(plan.key)) { drop(row, 'Khác tỉnh hoặc ngoài khoảng thời gian', true); continue; }
            if (field && plan.fieldCodes.length && !plan.fieldCodes.includes(field)) { drop(row, `Kế hoạch không có gói ${categoryLabel(c.category)}`, true); continue; }
            step.kept++; keep(next.plans, row);
          }
        }
      } else {
        const known = new Set([...next.plans, ...next.tenders].map((row) => row.planNo).filter(isPlanCode)), field = categoryField(c.category);
        for (const raw of rows) {
          const row = compactTender(raw, task.step === 'tenders' ? 'words' : 'linked');
          if (!row) continue;
          if (row.planNo && row.planNo === task.control) step.controlSeen = true;
          if (c.notice && task.step === 'tenders') { if (row.notifyNo !== c.notice) continue; step.hits++; }
          else if (task.step === 'links') { if (!asked.has(row.planNo)) continue; step.hits++; }
          else if (task.step === 'area') { if (!known.has(row.planNo)) continue; step.hits++; }
          else {
            if (says(row)) step.hits++;
            if (!levelOf(tenderTexts(row))) { drop(row, `Không có “${task.phrase}” đúng dấu, đúng từ`, false); continue; }
            if (c.provinces.length && row.provinceCodes.length && !row.provinceCodes.some((value) => c.provinces.includes(String(value)))) { drop(row, 'Khác tỉnh đã chọn', true); continue; }
            if (field && row.field && row.field !== field) { drop(row, `Không phải gói ${categoryLabel(c.category)}`, true); continue; }
          }
          step.kept++; next.tenders = next.tenders.filter((had) => !(had.notifyNo === row.notifyNo && had.source === 'kho')); keep(next.tenders, row);
          if (row.step === 1 && row.closeDate && Date.parse(row.closeDate) > now()) open.push(raw);
        }
      }
      step.got += rows.length;
      if (payload.totalElements !== null && payload.totalElements !== undefined) step.total = Number(payload.totalElements);

      const patch = { ...job, droppedCount, steps: job.steps.map((row, i) => (i === qi ? step : row)), lastProgressAt: new Date(now()).toISOString() };
      if (payload.done) {
        // Đọc tới trần là chủ ý (còn nấc sau); chỉ mất trang giữa chừng hoặc bản ghi sai cấu trúc mới là "nhận thiếu".
        const lost = payload.schemaIssue || payload.cancelled || (payload.partial && (!payload.capped || /^Thiếu \d+ trang/.test(payload.deliveryMessage || '')));
        step.status = lost ? 'PART' : 'OK'; step.capped = Boolean(payload.capped); if (lost) step.why = cleanText(payload.deliveryMessage || payload.failureReason).slice(0, 300);
        if (step.status === 'PART') patch.partial = true;
        if (task.kind === 'sharp') {
          const first = job.steps.findIndex((row) => row.step === task.step && row.phrase === task.phrase && row.kind === 'quick'), list = task.mode === 'khlcnt' ? next.plans : next.tenders;
          // Chỉ tính bản ghi có ĐÚNG từ của câu này: tìm hai từ một lúc thì câu "kè" cũng giữ các hồ chứa, câu có dấu không trả chúng là phải.
          const missed = list.filter((row) => row.by?.includes(first) && !row.by.includes(qi) && says(row)).length;
          step.verdict = judgeSharp({ got: step.got, hits: step.hits, total: step.total, quickTotal: first >= 0 ? job.steps[first].total : null, missed, proven: Boolean(job.sharpProven) });
          if (step.verdict === 'ok' && step.got) { patch.sharpProven = true; learnt = { sharpAt: now(), sharpBadAt: 0 }; }
          // Câu không dấu thấy bản ghi đúng dấu mà câu có dấu trả rỗng: e-GP không hiểu cách hỏi này, lần sau khỏi hỏi.
          if (missed && !step.got) { patch.sharpBroken = true; learnt = { sharpBadAt: now() }; }
        }
        if (task.step === 'links' && !c.code) step.verdict = judgeCodeReply({ control: task.control, controlSeen: step.controlSeen, hits: step.hits, got: step.got, announced: next.plans.some((plan) => plan.unannounced === false && asked.has(plan.planNo)) });
        patch.failures = lost ? Number(job.failures || 0) + 1 : 0;
        if (job.failedStyle && !lost) { patch.failedStyle = ''; learnt = { ...learnt, failed: job.failedStyle }; }
        if (!payload.cancelled) extend(patch, next);
      }
      // Đếm dự án phải gom lại cả danh sách: chỉ làm khi xong một bước; màn hình tự đếm trên dữ liệu nó vừa nhận.
      if (payload.done || !patch.counts) patch.counts = counted(patch, next);
      const saved = names?.length ? rememberPlanNames((await store.get({ planNames: {} })).planNames, names) : null;
      await store.set({ [DATA]: next, ...(saved ? { planNames: saved } : {}) });
      await save({ [KEY]: patch });
      if (payload.done && task.step === 'links' && ['ok', 'broken'].includes(step.verdict)) learnt = { ...learnt, broken: step.verdict === 'broken', at: now() };
      if (learnt) await local.set({ discoverMemo: remember((await local.get({ discoverMemo: null })).discoverMemo, learnt) });
      return { ok: true };
    });
    if (outcome.ok && open.length) { const have = openFound.get(payload.planId) || new Map(); for (const raw of open) have.set(`${raw.notifyNo || raw.id}:${raw.notifyVersion || ''}`, raw); openFound.set(payload.planId, have); }
    return outcome;
  }

  /** Đưa các gói đang mời thầu vừa thấy vào kho (để mở hồ sơ, theo dõi). Không báo động, không nhắn Telegram: người dùng đang ngồi xem. */
  async function keepOpen(id) {
    const rows = [...(openFound.get(id)?.values() || [])];
    openFound.delete(id); while (openFound.size > 3) openFound.delete(openFound.keys().next().value);
    if (rows.length && !(await ingestTenders(rows).then(() => true, () => false))) return;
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
      const counts = data ? counted(job, data) : job.counts, qi = Number(job.qi) || 0, steps = closeSteps(job.steps, { failedAt: failed ? qi : -1 }), left = uncovered({ ...job, steps }), partial = Boolean(job.partial || failed || left.length);
      const any = Boolean(data && (data.plans.length || data.tenders.length)) || steps.some((row) => row.status === 'OK');
      await save({ [KEY]: { ...job, steps, counts, partial, uncovered: left, status: failed && !any ? 'ERROR' : partial ? 'PARTIAL' : 'SUCCESS', finishedAt: new Date(now()).toISOString(), problem: String(problem || '').slice(0, 800),
        message: failed && !any ? String(problem).slice(0, 800) : tally(counts) } });
    });
    await clearAlarm(id);
    await keepOpen(id);
  }
  const tally = (counts) => `${counts?.projects || 0} dự án · ${counts?.plans || 0} kế hoạch · ${counts?.tenders || 0} gói mời thầu.`;
  /** Người dùng bấm Dừng, hoặc tab e-GP bị đóng: phần cần ghi thêm vào sổ. Phần đã lấy được vẫn giữ và vẫn xem được. */
  const stopped = (job) => ({ steps: closeSteps(job.steps, { stopped: true }), uncovered: uncovered({ ...job, steps: closeSteps(job.steps, { stopped: true }) }), message: `Đã dừng: giữ lại ${tally(job.counts)}` });

  /** Trạng thái cho màn hình. Gửi lại dữ liệu chỉ khi sổ điều khiển đã đổi (mỗi lần lưu có một mã `_viewRevision` mới). */
  async function reply(payload = {}) {
    const { discover: job } = await store.get({ [KEY]: null });
    const revision = job ? job._viewRevision || job.id : 'empty';
    if (payload.revision === revision) return { ok: true, unchanged: true, revision };
    if (!job) return { ok: true, job: null, data: null, revision };
    const { data } = await read(), { queryBatch, receivedPages, queryKeys, batchReceipts, finalPageReceipt, ...view } = job;
    return { ok: true, job: { ...view, tasks: queryBatch.length }, data, revision };
  }
  async function clear() { await store.set({ [DATA]: null }); await save({ [KEY]: null }); return { ok: true }; }
  return { start, ingestPage, done, finish, stopped, keepOpen, reply, clear, stepLabel: (step) => STEP_LABEL[step] || step };
}
