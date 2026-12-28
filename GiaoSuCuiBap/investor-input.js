import { parseInvestorFilter } from './lib/investor-filter.js';
import { foldText } from './lib/core.js';
import { TOUCH } from './lib/device.js';
import { placePop, fitPop, onViewportChange } from './lib/suggest.js';
import { findWords, isUnitCode } from './lib/unit-words.js';

const controllers = new WeakMap();
/** Board names are long and the form field is one narrow column: a list as
 * narrow as the field showed a single board at a time on an iPad, which read
 * as "this province has only one". */
const LIST_WIDTH = 600, LIST_HEIGHT = 560, LIST_LIMIT = 40;
const textKey = value => String(value ?? '').trim().toLocaleLowerCase('vi');
const defaultSend = (type, payload) => chrome.runtime.sendMessage({type, payload});
const safeSource = value => {
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : ''; }
  catch { return ''; }
};

/** The caret identifies one OR alternative; commas remain part of its name. */
export function investorTermRange(value, caret = String(value ?? '').length) {
  const text = String(value ?? '');
  const at = Math.max(0, Math.min(text.length, Number(caret) || 0));
  const left = at === 0 ? 0 : Math.max(text.lastIndexOf(';', at - 1), text.lastIndexOf('\n', at - 1), text.lastIndexOf('\r', at - 1)) + 1;
  const tail = text.slice(at).search(/[;\r\n]/);
  return {start: left, end: tail < 0 ? text.length : at + tail, query: text.slice(left, tail < 0 ? text.length : at + tail).trim()};
}

/** Validate the whole list before committing a choice, without truncation. */
export function applyInvestorChoice(value, queryValue, {caret, append = false} = {}) {
  const choice = String(queryValue ?? '').trim();
  if (!choice || /[;\r\n]/.test(choice)) return {ok: false, message: 'Danh mục trả về tên hoặc mã không hợp lệ.'};
  const text = String(value ?? '');
  const range = investorTermRange(text, caret ?? text.length);
  return parseInvestorFilter(append ? [text.trim(), choice].filter(Boolean).join('; ')
    : text.slice(0, range.start) + choice + text.slice(range.end));
}

const provinceKey = value => foldText(String(value ?? '')).replace(/[^a-z0-9]+/g, ' ').trim().replace(/^(?:tinh|thanh pho|tp)\s+/, '');
/** Mã đơn vị của e-GP: "vn" + mã số thuế, hoặc "vnz…". Cùng quy tắc với lib/organization-directory.js. */
const EGP_CODE = /^vn(?:[a-z]\w{5,}|\d{8,}(?:-\d+)?)$/i;
const CODES_NAMED = 5;
export function directoryEntryWithinProvince(entry, province) {
  const names = String(province ?? '').split(/[,;\r\n]+/).map(provinceKey).filter(Boolean);
  if (!names.length) return true;
  const accepted = [entry?.provinceName, ...(entry?.provinceAliases || [])].map(provinceKey).filter(Boolean);
  return accepted.some(name => names.includes(name));
}

function evidenceText(entry) {
  const observed = entry.status === 'observed';
  const source = entry.evidenceLabel || (observed ? 'Đã thấy trên e-GP; chưa xác minh hoạt động' : 'Nguồn chính thức');
  // 4.36.0 — đơn vị học từ e-GP đã ghi sẵn tháng của hồ sơ gần nhất; ngày máy gặp hồ sơ không nói gì thêm.
  return `${source}${entry.sourceDate && !entry.former && !observed && !source.includes(entry.sourceDate) ? ' · ' + entry.sourceDate : ''}`;
}

/** The row already says "(tên cũ)" and whether the code is known; the full
 * wording is shown under the field once the board is chosen. */
const listEvidence = entry => evidenceText(entry).replace(/^Tên cũ · /, '').replace(' · chỉ để tìm hồ sơ đăng dưới tên này', '')
  .replace(/ · (?:tìm theo tên; chưa xác nhận mã e-GP|mã e-GP đã đối chiếu)$/, '')
  .replace(/^Tên và mã theo hồ sơ e-GP · /, '').replace(/ · chưa xác nhận tình trạng pháp lý hiện tại$/, '');

/* ---------------------------------------------------------------------------
 *  CẬP NHẬT CHỦ ĐẦU TƯ TỪ e-GP (4.36.0). Danh mục soạn sẵn chỉ có các Ban quản lý dự án. Nút này cho phần mềm đọc danh sách kế hoạch lựa
 *  chọn nhà thầu của tỉnh đang chọn, từng tháng kể từ 07/2025, để lấy đủ UBND xã phường, sở ngành, công ty… kèm tên e-GP đang ghi.
 *  Các hàm dưới đây chỉ soạn câu chữ; việc đọc do nền làm (lib/runtime-discover.js).
 * ------------------------------------------------------------------------- */
const few = value => (Number(value) || 0).toLocaleString('vi-VN');
const dayText = iso => { const at = Date.parse(iso); return Number.isFinite(at) ? new Date(at + 7 * 3_600_000).toISOString().slice(0, 10).split('-').reverse().join('/') : ''; };
/** Một tỉnh thì mới cập nhật được; ô tỉnh trống hoặc ghi nhiều tỉnh thì trả chuỗi rỗng. */
export function scanProvince(value) {
  const names = String(value ?? '').split(/[,;\r\n]+/).map(name => name.trim()).filter(Boolean);
  return names.length === 1 ? names[0] : '';
}
/** Dòng nằm đầu khung gợi ý: danh sách đang lấy từ đâu, đã đọc e-GP tới đâu, và nút bấm ghi gì.
 *  `brief` (4.37.0): dòng "Tìm trên e-GP" đã đứng ngay trên, nên câu mời cập nhật cả tỉnh chỉ còn nói nó khác gì cách tìm nhanh. */
export function scanSummary(state, province, typed = '', {brief = false} = {}) {
  if (!province) return {text: typed ? 'Mỗi lần cập nhật chủ đầu tư của một tỉnh/thành: để một tỉnh trong ô tỉnh rồi mở lại danh sách này.' : 'Chọn một tỉnh/thành để cập nhật chủ đầu tư của tỉnh đó từ e-GP.', button: ''};
  const place = state?.place, census = state?.census;
  if (state?.running?.find) return {text: state.running.key === place?.key || !place ? `Đang tìm “${state.running.find}” trên e-GP…` : `Đang tìm “${state.running.find}” trên e-GP ở ${state.running.province}; chờ một lát.`, button: ''};
  if (state?.running) return state.running.key === place?.key || !place ? {text: 'Đang cập nhật chủ đầu tư từ e-GP…', button: ''} : {text: `Đang cập nhật chủ đầu tư ở ${state.running.province}; xong mới cập nhật được tỉnh khác.`, button: ''};
  if (!place) return {text: '', button: ''};
  if (brief && !place.read) return {text: `Hoặc lấy một lần đủ mọi chủ đầu tư ở ${province} (xã phường, sở ngành, công ty) từ ${place.from} tới nay. Tỉnh nhiều hồ sơ có thể mất hơn mười phút.`, button: 'Cập nhật từ e-GP'};
  const seen = census?.active ? `${few(census.active)} đơn vị có hồ sơ từ ${place.from}${census.text ? ` (${census.text})` : ''}${census.renamed ? `, trong đó ${few(census.renamed)} đơn vị đã đổi tên` : ''}` : '';
  if (!place.read) return {text: `Danh sách này hiện chỉ có các Ban quản lý dự án soạn sẵn${census?.total ? ` và ${few(census.total)} đơn vị máy đã gặp khi tra cứu` : ''}. Muốn có đủ UBND xã phường, sở ngành, công ty ở ${province} theo đúng tên e-GP đang ghi, bấm Cập nhật: phần mềm đọc danh sách kế hoạch lựa chọn nhà thầu từ ${place.from} tới nay. Tỉnh nhiều hồ sơ có thể mất hơn mười phút; trong lúc đó vẫn làm việc khác được.`, button: 'Cập nhật từ e-GP'};
  if (place.left.length) return {text: `Đã đọc e-GP ${place.read}/${place.months} tháng kể từ ${place.from}${seen ? `: ${seen}` : ''}. Còn ${place.left.length} tháng chưa đọc (${place.leftText}).`, button: 'Đọc tiếp'};
  return {text: `Đã cập nhật từ e-GP${place.at ? ` ngày ${dayText(place.at)}` : ''}, đủ ${place.months} tháng kể từ ${place.from}${seen ? `: ${seen}` : ''}.`, button: place.due ? 'Cập nhật' : ''};
}

/** Câu trả lời của một lượt tìm nhanh còn được nhắc lại trong khung gợi ý bao lâu. */
export const FIND_REPORT_MS = 10 * 60_000;
/** Dòng "Tìm trên e-GP" trong khung gợi ý (4.37.0): hỏi thẳng e-GP mấy chữ đang gõ để có ngay đơn vị cần tìm, khỏi chờ cập nhật cả tỉnh.
 *  Chỉ mời khi đang chọn đúng một tỉnh, chữ gõ đủ để hỏi, không có lượt nào đang chạy, và danh sách chưa chắc đã đủ: không có gợi ý nào khớp,
 *  hoặc tỉnh này chưa đọc hết e-GP. `shown` là số gợi ý đang hiện. Trả null khi không mời.
 *  Vừa hỏi e-GP đúng mấy chữ này thì không mời hỏi lại y như cũ: dòng này ghi câu e-GP vừa trả lời (khung gợi ý che mất dòng báo dưới ô);
 *  chưa có gợi ý nào thì kèm nút Tìm lại. */
export function findOffer(state, province, typed, shown = 0, now = Date.now()) {
  const words = findWords(typed), place = state?.place;
  if (!province || !words || !place || state.running) return null;
  const complete = Boolean(place.read) && !place.left?.length, code = isUnitCode(words), report = state.report;
  const asked = report?.find === words && report.message && now - Date.parse(report.at) < FIND_REPORT_MS ? report : null;
  if (asked) return {words, button: shown && asked.ok ? '' : 'Tìm lại', lead: !shown, asked: true, text: asked.message};
  if (shown) return complete || code ? null : {words, button: 'Tìm trên e-GP', lead: false, text: `Chưa thấy đơn vị cần tìm? Hỏi thẳng e-GP mấy chữ “${words}”.`};
  return {words, button: 'Tìm trên e-GP', lead: true, text: code ? `Hỏi e-GP tên của đơn vị mang mã ${words} ở ${province}.` : `Hỏi thẳng e-GP xem ở ${province} có đơn vị nào tên chứa “${words}”. Thường xong trong mươi giây.`};
}
/** Dòng đầu khung gợi ý: có bao nhiêu gợi ý, hoặc nói thẳng là danh sách trên máy chưa có đơn vị nào khớp chữ đang gõ. */
export function headText({count = 0, shown = 0, province = '', typed = ''} = {}) {
  const where = province ? ` ở ${province}` : '';
  if (!shown) return typed ? `Danh sách trên máy chưa có đơn vị nào khớp “${typed}”${where}.` : `Danh sách trên máy chưa có đơn vị nào${where}.`;
  return `${count} gợi ý${where}${count > shown ? ` · đang hiện ${shown}, gõ thêm chữ để thu hẹp` : ''}`;
}

/** Shared entry point for an organization chosen from the combined area picker. */
export function selectInvestorDirectoryEntry(input, entry, {append = false} = {}) {
  const controller = controllers.get(input);
  if (controller) return controller.select(entry, {append});
  const parsed = applyInvestorChoice(input.value, entry?.queryValue, {caret: input.selectionStart, append});
  if (!parsed.ok) return false;
  input.value = parsed.value;
  input.dispatchEvent(new Event('input', {bubbles: true}));
  input.dispatchEvent(new Event('change', {bubbles: true}));
  return true;
}

/** Names are OR alternatives; province remains an independent required scope. */
export function initInvestorInput(input, {province = true, provinceInput, send = defaultSend} = {}) {
  if (!input || controllers.has(input)) return input;
  const provinceField = province === false ? null : (provinceInput || document.getElementById('province'));
  input.maxLength = 500;
  input.placeholder = 'Đức Trọng; Đơn Dương; Phan Thiết';
  input.autocomplete = 'off';
  const parent = input.parentElement;
  const wrap = document.createElement('div');
  wrap.className = 'investor-directory-control';
  parent.insertBefore(wrap, input);
  wrap.append(input);
  const list = document.createElement('div');
  list.id = `${input.id}-directory-list`;
  list.className = 'investor-directory-list';
  list.setAttribute('role', 'listbox');
  list.setAttribute('aria-label', 'Chủ đầu tư và Ban quản lý dự án');
  list.hidden = true;
  wrap.append(list);
  const selections = document.createElement('div');
  selections.className = 'investor-directory-selections';
  selections.hidden = true;
  wrap.insertAdjacentElement('afterend', selections);
  const hint = document.createElement('small');
  hint.id = `${input.id}-multi-hint`;
  hint.className = 'muted investor-multi-hint';
  // Một dòng ngắn dưới ô nhập (4.27.0: câu dài bốn dòng làm các ô cùng hàng so le nhau); phần còn lại nằm ở lời nhắc khi giữ hoặc rê vào.
  hint.textContent = 'Nhiều đơn vị cách nhau bằng dấu ;';
  hint.title = 'Tối đa 20 tên hoặc mã. Khớp một trong các tên hoặc mã' + (province ? ', đồng thời thuộc tỉnh đã chọn.' : ' trong kho quan sát đã lưu.');
  selections.insertAdjacentElement('afterend', hint);
  const message = document.createElement('small');
  message.id = `${input.id}-directory-message`;
  message.className = 'investor-directory-message muted';
  message.setAttribute('role', 'status');
  message.setAttribute('aria-live', 'polite');
  message.hidden = true;
  hint.insertAdjacentElement('afterend', message);
  // 4.36.0 — dòng tiến độ khi đang cập nhật chủ đầu tư từ e-GP. Bình thường ẩn, không làm ô này cao hơn các ô cùng hàng.
  const scan = document.createElement('div');
  scan.className = 'investor-scan';
  scan.hidden = true;
  const scanText = document.createElement('small');
  scanText.id = `${input.id}-scan-status`;
  scanText.className = 'investor-scan-text';
  scanText.setAttribute('role', 'status');
  scanText.setAttribute('aria-live', 'polite');
  const scanStop = document.createElement('button');
  scanStop.type = 'button';
  scanStop.className = 'investor-scan-stop';
  scanStop.textContent = 'Dừng';
  scan.append(scanText, scanStop);
  message.insertAdjacentElement('afterend', scan);
  input.setAttribute('role', 'combobox');
  input.setAttribute('aria-autocomplete', 'list');
  input.setAttribute('aria-expanded', 'false');
  input.setAttribute('aria-controls', list.id);
  input.setAttribute('aria-describedby', [input.getAttribute('aria-describedby'), hint.id, message.id].filter(Boolean).join(' '));
  input.title = 'Gõ tên hoặc tên viết tắt để xem gợi ý có nguồn. Chọn gợi ý dùng mã e-GP đã đối chiếu nếu có; mục chưa có mã tìm theo tên. Dấu ; tách các mục, dấu phẩy trong tên được giữ nguyên.';

  let entries = [], active = -1, request = 0, timer, blurTimer, selected = new Map(), choosing = false;
  let scanState = null, scanTimer = 0, scanFor = '', scanBusy = false, scanMisses = 0, scanOpen = false, finding = false;
  const cache = new Map();
  const provinceValue = () => provinceField?.value.trim() || '';
  const notice = (text, error = false) => {
    message.textContent = text;
    message.hidden = !text;
    message.classList.toggle('is-error', error);
  };
  const fit = (allowScroll = false) => {
    if (list.hidden) return;
    placePop(input, wrap, list, LIST_WIDTH);
    fitPop(input, wrap, list, {allowScroll, least: 380, tallest: LIST_HEIGHT});
  };
  const close = () => {
    list.hidden = true;
    active = -1;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
  };
  function syncSelections() {
    const parsed = parseInvestorFilter(input.value);
    const terms = new Set((parsed.terms || []).map(textKey));
    selected = new Map([...selected].filter(([key]) => terms.has(key)));
    selections.replaceChildren();
    const wrong = [];
    for (const [key, entry] of selected) {
      const chip = document.createElement('div');
      chip.className = 'investor-directory-chip';
      const mismatch = provinceField && !directoryEntryWithinProvince(entry, provinceValue());
      // Thẻ do phần mềm tự ghi tên cho một mã gõ tay (4.36.0) không phải lựa chọn của người dùng: sai tỉnh thì bỏ thẻ, mã vẫn nằm trong ô và vẫn tra được.
      if (mismatch && entry.autoNamed) { selected.delete(key); continue; }
      if (mismatch) { chip.classList.add('is-mismatch'); wrong.push(entry.name); }
      const name = document.createElement('span');
      name.textContent = entry.name;
      const detail = document.createElement('small');
      detail.textContent = [entry.provinceName, entry.eGpCode ? `Mã e-GP ${entry.eGpCode}` : 'Tìm theo tên; chưa có mã e-GP'].filter(Boolean).join(' · ');
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'investor-directory-remove';
      remove.textContent = '×';
      remove.setAttribute('aria-label', `Xóa lựa chọn ${entry.name}`);
      remove.addEventListener('click', () => {
        const current = parseInvestorFilter(input.value);
        if (!current.ok) return;
        input.value = current.terms.filter(term => textKey(term) !== key).join('; ');
        selected.delete(key);
        input.dispatchEvent(new Event('input', {bubbles: true}));
        input.dispatchEvent(new Event('change', {bubbles: true}));
        syncSelections();
      });
      chip.append(name, detail, remove);
      selections.append(chip);
    }
    selections.hidden = !selected.size;
    const invalid = wrong.length ? `Lựa chọn đã lưu gắn với tỉnh khác: ${wrong.join('; ')}. Chọn lại tỉnh phù hợp hoặc xóa lựa chọn đó trước khi tra cứu.` : '';
    input.setCustomValidity(invalid);
    input.setAttribute('aria-invalid', invalid ? 'true' : 'false');
    if (invalid) { close(); notice(invalid, true); }
    else if (message.classList.contains('is-error')) notice('');
    return invalid;
  }
  function setActive(index) {
    const options = [...list.querySelectorAll('[role="option"]')];
    if (!options.length) return;
    active = Math.max(0, Math.min(index, options.length - 1));
    options.forEach((option, i) => {
      option.setAttribute('aria-selected', String(i === active));
      option.classList.toggle('is-active', i === active);
    });
    input.setAttribute('aria-activedescendant', options[active].id);
    options[active].scrollIntoView({block: 'nearest'});
  }
  function render(result) {
    entries = (result.entries || []).filter(entry => entry && entry.name && entry.queryValue
      && (!provinceField || directoryEntryWithinProvince(entry, provinceValue()))).slice(0, LIST_LIMIT);
    list.replaceChildren();
    active = -1;
    input.removeAttribute('aria-activedescendant');
    const opened = list.hidden;
    const count = Number.isFinite(Number(result.total)) ? Number(result.total) : entries.length;
    const head = document.createElement('div'), typed = investorTermRange(input.value, input.selectionStart ?? input.value.length).query;
    head.className = 'investor-directory-head';
    // 4.37.0 — không có gợi ý nào thì dòng đầu nói thẳng điều đó (trước đây khung chỉ còn dòng cập nhật và chân khung, trông như bị hỏng).
    head.textContent = headText({count, shown: entries.length, province: provinceValue(), typed});
    head.classList.toggle('is-empty', !entries.length);
    list.append(head);
    // Hỏi thẳng e-GP mấy chữ đang gõ. Chưa có gợi ý nào thì dòng này đứng ngay dưới dòng đầu; đã có vài gợi ý thì nằm cuối danh sách.
    const offer = provinceField ? findOffer(scanState, scanProvince(provinceValue()), typed, entries.length) : null;
    if (offer?.lead) list.append(findRow(offer));
    // Đang gõ mà đã có gợi ý: gợi ý lên trước, dòng cập nhật cả tỉnh xuống cuối. Ô còn trống (đang xem lướt) thì dòng cập nhật vẫn đứng đầu như 4.36.0.
    const scanFirst = !typed || !entries.length;
    if (provinceField && scanFirst) list.append(scanRow(Boolean(offer?.lead)));
    entries.forEach((entry, index) => {
      const option = document.createElement('div');
      option.className = 'investor-directory-option';
      option.id = `${list.id}-${index}`;
      option.setAttribute('role', 'option');
      option.setAttribute('aria-selected', 'false');
      option.dataset.index = String(index);
      const name = document.createElement('strong');
      name.textContent = entry.name + (entry.former ? ' (tên cũ)' : '');
      // Đơn vị máy chỉ gặp trong hồ sơ trước 01/07/2025, hoặc tên còn mang cấp huyện: có thể đã giải thể hoặc đổi tên, hiện mờ hơn và nằm cuối.
      if (entry.stale || (entry.status === 'observed' && entry.group === 'huyen')) option.classList.add('is-former');
      const meta = document.createElement('span');
      meta.className = 'investor-directory-meta';
      // One province chosen: every row is in it, so the row does not repeat it. A ministry's board says whose it is.
      meta.textContent = [entry.authority || /[,;]/.test(provinceValue()) || !provinceValue() ? entry.provinceName : '', entry.eGpCode ? `Mã e-GP ${entry.eGpCode}` : 'Tìm theo tên; chưa có mã e-GP', listEvidence(entry)].filter(Boolean).join(' · ');
      if (entry.former) option.classList.add('is-former');
      option.append(name, meta);
      const source = safeSource(entry.sourceUrl);
      if (source) {
        const link = document.createElement('a');
        link.href = source;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.tabIndex = -1;
        link.className = 'investor-directory-source';
        link.textContent = 'Xem nguồn ↗';
        link.setAttribute('aria-label', `Xem nguồn của ${entry.name}`);
        option.append(link);
      }
      list.append(option);
    });
    if (offer && !offer.lead) list.append(findRow(offer));
    if (provinceField && !scanFirst) list.append(scanRow(false));
    const footer = document.createElement('div');
    footer.className = 'investor-directory-coverage';
    footer.textContent = [entries.length ? '' : 'Không chọn gợi ý vẫn tra cứu được theo tên hoặc mã đang gõ.', result.coverage?.text].filter(Boolean).join(' · ');
    list.append(footer);
    list.hidden = false;
    list.scrollTop = 0;
    input.setAttribute('aria-expanded', 'true');
    fit(opened && TOUCH);
    // The on-screen keyboard slides up after the field is focused and the
    // resize event does not always reach a framed page: measure again.
    if (opened && TOUCH) for (const ms of [380, 900]) setTimeout(() => fit(document.activeElement === input), ms);
    if (entries.length && list.scrollHeight > list.clientHeight + 4) head.textContent += ' · cuộn xuống để xem hết';
  }
  /** Ô đang ghi mã e-GP mà chưa có thẻ tên (gõ tay, hoặc trang vừa mở lại và điền sẵn tiêu chí lần trước): hỏi danh bạ trên máy để ghi tên đơn vị ĐANG DÙNG
   *  trên e-GP ngay dưới ô. Chỉ đọc danh bạ trên máy, không hỏi e-GP. Mã chưa gặp bao giờ thì để nguyên. */
  let naming = 0;
  async function nameCodes() {
    const parsed = parseInvestorFilter(input.value);
    if (!parsed.ok) return;
    const codes = parsed.terms.filter(term => EGP_CODE.test(term) && !selected.has(textKey(term))).slice(0, CODES_NAMED);
    if (!codes.length) return;
    const turn = ++naming, typed = input.value, atProvince = provinceValue(), found = [];
    for (const code of codes) {
      const reply = await send('INVESTOR_DIRECTORY', {province: atProvince, query: code, limit: 8}).catch(() => null);
      if (turn !== naming || input.value !== typed || atProvince !== provinceValue()) return;
      const hits = (reply?.entries || []).filter(entry => String(entry?.eGpCode || '').toLowerCase() === code.toLowerCase() && entry.name && (!provinceField || directoryEntryWithinProvince(entry, atProvince)));
      // Một mã gặp ở nhiều tỉnh thì chỉ ghi tên khi mọi nơi cùng một tên.
      if (hits.length && hits.every(entry => textKey(entry.name) === textKey(hits[0].name))) found.push([textKey(code), {...hits[0], autoNamed: true}]);
    }
    if (!found.length) return;
    for (const [key, entry] of found) if (!selected.has(key)) selected.set(key, entry);
    syncSelections();
  }
  /** Dòng "Tìm trên e-GP": hỏi thẳng e-GP mấy chữ đang gõ (4.37.0). */
  function findRow(offer) {
    const row = document.createElement('div'), text = document.createElement('span');
    row.className = 'investor-directory-find';
    row.classList.toggle('is-lead', Boolean(offer.lead));
    row.classList.toggle('is-asked', Boolean(offer.asked));
    text.textContent = offer.text;
    row.append(text);
    if (offer.button) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'investor-directory-scan-button investor-directory-find-button';
      button.textContent = offer.button;
      button.disabled = scanBusy;
      button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); void startFind(); });
      row.append(button);
    }
    return row;
  }
  /** Dòng "Cập nhật từ e-GP" ở đầu khung gợi ý. `quiet`: dòng "Tìm trên e-GP" đang đứng trên, dòng này lùi xuống làm lựa chọn thứ hai. */
  function scanRow(quiet = false) {
    const row = document.createElement('div'), info = scanSummary(scanState, scanProvince(provinceValue()), provinceValue(), {brief: quiet});
    row.className = 'investor-directory-scan';
    row.classList.toggle('is-quiet', quiet);
    const text = document.createElement('span');
    text.textContent = info.text;
    // Màn hình hẹp chỉ hiện hai dòng đầu của câu này (workspace.css); chạm vào chữ thì mở đủ, chạm lần nữa thì thu lại.
    row.classList.toggle('is-open', scanOpen);
    text.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); scanOpen = !scanOpen; row.classList.toggle('is-open', scanOpen); });
    row.append(text);
    if (info.button) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'investor-directory-scan-button';
      button.textContent = info.button;
      button.disabled = scanBusy;
      button.addEventListener('click', event => { event.preventDefault(); event.stopPropagation(); void startScan(); });
      row.append(button);
    }
    row.hidden = !info.text;
    return row;
  }
  /** Vẽ dòng tiến độ dưới ô. Chỉ hiện khi đang cập nhật tỉnh đang chọn, hoặc lượt vừa xong ở trang này. */
  function paintScan(done = '') {
    const running = scanState?.running, mine = running && scanFor && running.key === scanState?.place?.key;
    scan.hidden = !(mine || done);
    scan.classList.toggle('is-running', Boolean(mine));
    scanStop.hidden = !mine;
    // Lượt tìm nhanh chỉ hỏi một hai câu: không cần dặn "cứ làm việc khác". Dòng tiến độ không mang màu báo lỗi của lần bấm trước.
    if (mine) scan.classList.remove('is-error');
    scanText.textContent = !mine ? done : running.find ? (running.message || `Đang tìm “${running.find}” trên e-GP…`)
      : `${running.message || 'Đang cập nhật chủ đầu tư từ e-GP…'}${running.added ? ` Đã thêm ${few(running.added)} đơn vị.` : ''} Cứ làm việc khác, bấm tra cứu thì lượt này tự nhường.`;
  }
  async function readScan() {
    const province = scanProvince(provinceValue());
    const reply = await send('OWNER_SCAN_STATE', {province}).catch(() => null);
    if (province !== scanProvince(provinceValue())) return null;
    scanState = reply?.ok ? reply : null;
    return scanState;
  }
  /** Hỏi tiến độ mỗi giây rưỡi cho tới khi lượt cập nhật xong; xong thì bỏ bộ nhớ gợi ý để danh sách có ngay các đơn vị mới. */
  function watchScan() {
    clearTimeout(scanTimer);
    scanTimer = setTimeout(async () => {
      if (!input.isConnected || !scanFor) return;
      const state = await readScan();
      // Không hỏi được nền (trang vừa thức dậy): thử lại vài lần rồi mới thôi.
      if (!state) { if (++scanMisses < 6) watchScan(); return; }
      scanMisses = 0;
      if (state.running && state.running.key === state.place?.key) { paintScan(); watchScan(); return; }
      // Lượt tìm nhanh xong thì mở lại khung gợi ý (ô vẫn đang được gõ): đơn vị vừa tìm thấy hiện ra ngay, khỏi phải gõ lại.
      const reopen = !list.hidden || (finding && document.activeElement === input);
      cache.clear(); paintScan(state.report?.message || (finding ? 'Lượt tìm trên e-GP đã dừng.' : 'Lượt cập nhật chủ đầu tư đã dừng.')); finding = false; if (reopen) void loadSuggestions();
      // Thẻ tên tự ghi có thể đang mang tên cũ: ghi lại theo danh bạ vừa cập nhật.
      for (const [key, entry] of selected) if (entry.autoNamed) selected.delete(key);
      syncSelections(); void nameCodes();
    }, 1500);
  }
  async function startScan() {
    const province = scanProvince(provinceValue());
    if (!province || scanBusy) return;
    scanBusy = true;
    scanFor = province;
    close();
    notice('');
    scan.hidden = false; scanStop.hidden = true; scanText.textContent = `Đang mở e-GP để cập nhật chủ đầu tư ở ${province}…`;
    const reply = await send('OWNER_SCAN_START', {province}).catch(error => ({ok: false, message: String(error?.message || error)}));
    scanBusy = false;
    if (!reply?.ok || reply.nothing) { paintScan(reply?.message || 'Chưa bắt đầu được lượt cập nhật chủ đầu tư.'); scan.classList.toggle('is-error', !reply?.ok); return; }
    scan.classList.remove('is-error');
    await readScan();
    paintScan(scanState?.running ? '' : `Đang mở e-GP để cập nhật chủ đầu tư ở ${province}…`);
    watchScan();
  }
  /** Bấm "Tìm trên e-GP": hỏi e-GP mấy chữ đang gõ ở ô này, trong tỉnh đang chọn. Xong thì đơn vị tìm thấy có ngay trong gợi ý. */
  async function startFind() {
    const province = scanProvince(provinceValue()), typed = investorTermRange(input.value, input.selectionStart ?? input.value.length).query, words = findWords(typed);
    if (!province || scanBusy || !words) return;
    scanBusy = true;
    scanFor = province;
    finding = true;
    close();
    notice('');
    scan.classList.remove('is-error');
    scan.hidden = false; scanStop.hidden = true; scanText.textContent = `Đang mở e-GP để tìm “${words}” ở ${province}…`;
    const reply = await send('OWNER_FIND_START', {province, query: typed}).catch(error => ({ok: false, message: String(error?.message || error)}));
    scanBusy = false;
    if (!reply?.ok) { finding = false; paintScan(reply?.message || 'Chưa bắt đầu được lượt tìm trên e-GP.'); scan.classList.add('is-error'); return; }
    await readScan();
    paintScan(scanState?.running ? '' : `Đang mở e-GP để tìm “${words}” ở ${province}…`);
    watchScan();
  }
  scanStop.addEventListener('click', async () => {
    scanStop.disabled = true;
    await send('OWNER_SCAN_STOP', {}).catch(() => null);
    scanStop.disabled = false;
    watchScan();
  });
  async function loadSuggestions() {
    // A validity focus must leave the mismatched selection's remove button
    // visible; typing a replacement first releases this mismatch guard.
    if(syncSelections())return;
    const id = ++request;
    const atProvince = provinceValue();
    const query = investorTermRange(input.value, input.selectionStart ?? input.value.length).query;
    const key = `${atProvince}\n${query}`;
    try {
      let result = cache.get(key);
      const fresh = result && Date.now() - result.at <= 60_000;
      // Tình trạng cập nhật từ e-GP hỏi lại mỗi lần mở khung (rất nhẹ); danh sách gợi ý thì nhớ một phút.
      const [response] = await Promise.all([fresh ? result.value : send('INVESTOR_DIRECTORY', {province: atProvince, query, limit: LIST_LIMIT}), provinceField ? readScan() : null]);
      if (!fresh) {
        if (!response?.ok) throw new Error(response?.message || 'Chưa tải được danh mục chủ đầu tư.');
        result = {at: Date.now(), value: response};
        cache.set(key, result);
        if (cache.size > 40) cache.delete(cache.keys().next().value);
      }
      if (id !== request || atProvince !== provinceValue() || document.activeElement !== input) return;
      render(result.value);
      // Lượt cập nhật đang chạy (bấm ở trang khác, hoặc trang vừa tải lại): hiện tiến độ và theo dõi tiếp.
      if (scanState?.running && scanState.running.key === scanState.place?.key && scan.hidden) { scanFor = scanProvince(atProvince); paintScan(); watchScan(); }
    } catch {
      if (id !== request || document.activeElement !== input) return;
      close();
      if (!syncSelections()) notice('Chưa tải được gợi ý. Bạn vẫn có thể nhập tên hoặc mã; kiểm tra nguồn trước khi chọn đơn vị.');
    }
  }
  function select(entry, {append = false} = {}) {
    if(!entry?.queryValue || !entry.name)return false;
    if (provinceField && !directoryEntryWithinProvince(entry, provinceValue())) {
      notice('Gợi ý này không nằm trong phạm vi tỉnh đã chọn. Kiểm tra lại tỉnh trước khi thêm.', true);
      return false;
    }
    const parsed = applyInvestorChoice(input.value, entry.queryValue, {caret: input.selectionStart ?? input.value.length, append});
    if (!parsed.ok) { notice(parsed.message, true); return false; }
    choosing = true;
    selected.set(textKey(entry.queryValue), entry);
    input.value = parsed.value;
    input.setSelectionRange(input.value.length, input.value.length);
    input.dispatchEvent(new Event('input', {bubbles: true}));
    input.dispatchEvent(new Event('change', {bubbles: true}));
    choosing = false;
    close();
    clearTimeout(timer);
    request++;
    if (!syncSelections()) notice(`${entry.name} · ${entry.eGpCode ? 'dùng mã e-GP đã đối chiếu' : 'tìm theo tên; chưa có mã e-GP'}. ${evidenceText(entry)}`);
    return true;
  }
  controllers.set(input, {select, validate: syncSelections});
  onViewportChange(() => fit(TOUCH && document.activeElement === input));
  input.addEventListener('focus', () => { clearTimeout(blurTimer); clearTimeout(timer); loadSuggestions(); });
  input.addEventListener('input', () => {
    syncSelections();
    request++;
    clearTimeout(timer);
    if (!choosing) { close(); timer = setTimeout(loadSuggestions, 180); }
  });
  input.addEventListener('change', () => { syncSelections(); void nameCodes(); });
  input.addEventListener('click', () => { clearTimeout(timer); timer=setTimeout(loadSuggestions,180); });
  input.addEventListener('keyup', event => {
    if(['ArrowLeft','ArrowRight','Home','End'].includes(event.key)){
      clearTimeout(timer);timer=setTimeout(loadSuggestions,180);
    }
  });
  input.addEventListener('blur', () => { clearTimeout(timer); request++; blurTimer=setTimeout(close, 120); });
  input.addEventListener('keydown', async event => {
    if (event.key === 'Escape') { close(); request++; clearTimeout(timer); return; }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (list.hidden) await loadSuggestions();
      if (document.activeElement === input) setActive(active < 0 ? (event.key === 'ArrowDown' ? 0 : entries.length - 1) : active + (event.key === 'ArrowDown' ? 1 : -1));
    } else if (event.key === 'Enter' && !list.hidden && active >= 0 && entries[active]) {
      event.preventDefault();
      // Some legacy pages attach a second Enter handler to this same input.
      // Choosing a suggestion must not start their network scan as well.
      event.stopImmediatePropagation();
      select(entries[active]);
    }
  });
  list.addEventListener('mousedown', event => { if (!event.target.closest('a')) event.preventDefault(); });
  list.addEventListener('click', event => {
    if (event.target.closest('a')) return;
    const option = event.target.closest('[role="option"]');
    if (option) select(entries[Number(option.dataset.index)]);
  });
  for (const event of ['input', 'change']) provinceField?.addEventListener(event, () => {
    request++;
    clearTimeout(timer);
    close();
    syncSelections();
    // Đổi tỉnh: dòng tiến độ của tỉnh trước không còn đúng chỗ. Lượt đang chạy ở nền vẫn chạy tiếp.
    if (scanFor && scanFor !== scanProvince(provinceValue())) { clearTimeout(scanTimer); scanFor = ''; scanState = null; scan.hidden = true; finding = false; }
    void nameCodes();
  });
  // Trang điền sẵn tiêu chí lần trước sau khi dựng ô này, không phát sự kiện nào: chờ một nhịp rồi ghi tên cho mã đang có trong ô.
  setTimeout(() => { if (input.isConnected) void nameCodes(); }, 600);
  return input;
}

export function readInvestorInput(input) {
  const mismatch = controllers.get(input)?.validate();
  if (mismatch) { input.reportValidity(); return null; }
  const parsed = parseInvestorFilter(input.value);
  if (!parsed.ok) {
    input.setCustomValidity(parsed.message || 'Kiểm tra danh sách chủ đầu tư.');
    input.reportValidity();
    input.setCustomValidity('');
    return null;
  }
  input.value = parsed.value;
  return parsed;
}
