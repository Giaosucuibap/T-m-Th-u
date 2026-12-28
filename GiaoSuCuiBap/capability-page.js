/* TRANG NĂNG LỰC CÔNG TY. 4.35.0: thêm danh sách nhân sự chủ chốt và thiết bị thi công (lib/resources.js), nạp và xuất bằng Excel (lib/resources-sheet.js, tệp chỉ
   được đọc ngay trên máy), bảng giấy tờ sắp hết hạn và bảng "các gói đã đọc Chương III đòi gì". Phần nghề, cỡ gói và ba con số tài chính giữ như các bản trước. */
import { normalizeCapability } from './lib/capability.js';
import { attachMoneyEcho } from './lib/money-echo.js';
import { escapeHtml } from './lib/html.js';
import { readTableFile, FILE_MAX } from './lib/xlsx-read.js';
import { GENERAL_LABEL } from './lib/contracts-sheet.js';
import { readCapabilityFile } from './lib/resources-sheet.js';
import { CONTRACTS_MAX } from './lib/contracts.js';
import { moneyShort } from './lib/nl-query.js';
import { DEGREES, CERT_GRADES, OWNERSHIP, SIZED_GEARS, MEASURE_LABEL, PEOPLE_MAX, MACHINES_MAX, PAPER_SOON_DAYS, degreeLabel, certGradeOf, ownLabel, jobsOf, jobLabel, gearOf, gearLabel, measuresOf, normalizePerson, normalizeMachine,
  personKey, machineKey, safePeople, safeMachines, mergePeople, mergeMachines, papersDue, todayVN } from './lib/resources.js';

const $ = (id) => document.getElementById(id);
const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, payload });
const esc = escapeHtml;
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
const day = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const clip = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const upper = (text) => (text ? text[0].toLocaleUpperCase('vi-VN') + text.slice(1) : '');
const tag = (text, tone = '') => `<span class="tag${tone ? ` ${tone}` : ''}">${esc(text)}</span>`;
const option = (value, label) => `<option value="${esc(value)}">${esc(label)}</option>`;
const echoes = ['maxComfortPrice', 'avgRevenue', 'liquidAssets'].map((id) => attachMoneyEcho($(id)));
$('p-degree').innerHTML = option('', 'Chưa rõ') + [...DEGREES].reverse().map((one) => option(one.value, one.label)).join('');
$('p-certGrade').innerHTML = option('', 'Không có hoặc chưa rõ') + CERT_GRADES.map((one) => option(one, `Hạng ${one}`)).join('');
$('m-own').innerHTML = option('', 'Chưa rõ') + OWNERSHIP.map((one) => option(one.value, one.label)).join('');

/** Hồ sơ năng lực đang lưu, đã chuẩn hoá; số hợp đồng tương tự đang lưu (để biết có gì mà xuất ra Excel). */
let CAP = normalizeCapability({}), CONTRACTS = 0;
const people = () => CAP.people || [], machines = () => CAP.machines || [];
/** Tệp đang xem trước: kết quả đọc cả tệp (lib/resources-sheet.js) và tên tệp. */
let PARSED = null, SOURCE = '';

function say(message, kind = 'ok') { const box = $('alert'); box.textContent = message || ''; box.className = `notice ${kind}${message ? '' : ' hidden'}`; if (message) box.scrollIntoView({ block: 'nearest' }); }

/* ------------------------------------------------------------------ đọc và ghi hồ sơ --- */
function fill(cap) {
  const c = normalizeCapability(cap || {});
  $('trades').value = c.trades.join('\n');
  $('equipment').value = c.equipment.join('\n');
  $('staff').value = c.staff.join('\n');
  $('avoidProvinces').value = c.avoidProvinces.join('\n');
  $('maxComfortPrice').value = c.maxComfortPrice || '';
  $('notes').value = c.notes || '';
  $('taxCode').value = c.taxCode || '';
  $('avgRevenue').value = c.avgRevenue || '';
  $('liquidAssets').value = c.liquidAssets || '';
  for (const paint of echoes) paint();
}
/** `form`: điền lại cả các ô nghề, cỡ gói, tài chính. Sau khi sửa danh sách người, máy thì KHÔNG điền lại: người dùng có thể đang gõ dở ở các ô đó. */
async function load({ form = true } = {}) {
  const s = await send('GET_STATE').catch(() => null); CAP = normalizeCapability(s?.settings?.capability || {}); CONTRACTS = s?.pastContracts?.length || 0;
  if (form) fill(CAP);
  paintLists(); await paintDemand();
}
/**
 * Ghi một thay đổi vào hồ sơ năng lực. Đọc lại bản đang lưu ngay trước khi ghi: trang Hợp đồng tương tự có thể vừa nạp một tệp, và các ô ở trang này có thể đang gõ dở.
 * @param {(current:object)=>object|string} change trả phần cần đổi, hoặc một câu báo lỗi
 */
async function store(change) {
  const state = await send('GET_STATE').catch(() => null); if (!state?.settings) return { ok: false, message: 'Chưa đọc được hồ sơ đang lưu. Thử lại.' };
  const current = normalizeCapability(state.settings.capability || {}), patch = change(current); if (typeof patch === 'string') return { ok: false, message: patch };
  const next = normalizeCapability({ ...current, ...patch }), reply = await send('UPDATE_SETTINGS', { capability: next }).catch((error) => ({ ok: false, message: String(error?.message || error) }));
  if (!reply?.ok) return { ok: false, message: reply?.message || 'Chưa lưu được.' };
  CAP = next; CONTRACTS = state.pastContracts?.length || 0; paintLists(); await paintDemand(); return { ok: true };
}

/* ------------------------------------------------------------------ hai danh sách --- */
/** Câu nhắc khi một giấy đã hết hạn hoặc còn dưới 60 ngày; còn xa thì không nhắc. */
function expiryNote(date, what) {
  if (!date) return null; const left = Math.round((Date.parse(date) - Date.parse(todayVN())) / 86_400_000);
  return left < 0 ? ['bad', `${what} đã hết hạn ngày ${day(date)}.`] : left <= PAPER_SOON_DAYS ? ['cap-soon', `${what} hết hạn ngày ${day(date)}, ${left ? `còn ${vn(left)} ngày` : 'tức hôm nay'}.`] : null;
}
function personHtml(p) {
  const jobs = jobsOf(p.job).map(jobLabel), facts = [p.name ? esc(p.job) : '', esc(p.major || ''), p.years ? `${vn(p.years)} năm kinh nghiệm` : '', p.busyAt ? `đang ở ${esc(p.busyAt)}` : ''].filter(Boolean).join(' · ');
  const papers = [p.cert ? `Chứng chỉ: ${esc(p.cert)}` : '', p.certExpiry ? `hạn chứng chỉ ${day(p.certExpiry)}` : '', p.safetyExpiry ? `an toàn lao động tới ${day(p.safetyExpiry)}` : '', p.note ? `Ghi chú: ${esc(p.note)}` : ''].filter(Boolean).join(' · ');
  const notes = [expiryNote(p.certExpiry, 'Chứng chỉ hành nghề'), expiryNote(p.safetyExpiry, 'Chứng nhận an toàn lao động'),
    jobs.length ? null : ['muted', 'Phần mềm không nhận ra chức danh này trong danh sách chức danh hay gặp: chỉ so được khi hồ sơ mời thầu ghi gần đúng những chữ này.'],
    (p.cert || p.certGrade) && !p.certExpiry ? ['muted', 'Có chứng chỉ mà chưa ghi ngày hết hạn: phần mềm chưa nhắc được, và vị trí đòi chứng chỉ sẽ báo “phải xem”.'] : null].filter(Boolean);
  return `<article class="row-item" data-row="${esc(p.id)}">
    <div class="row-main">
      <div class="row-title"><b>${esc(p.name || p.job)}</b>${jobs.map((label) => tag(upper(label))).join('')}${p.degree ? tag(degreeLabel(p.degree)) : ''}${p.certGrade ? tag(`Chứng chỉ hạng ${p.certGrade}`, 'info') : ''}</div>
      ${facts ? `<p>${facts}</p>` : ''}${papers ? `<p class="muted small">${papers}</p>` : ''}
      ${notes.map(([tone, text]) => `<p class="${tone} small">${esc(text)}</p>`).join('')}
    </div>
    <div class="result-links"><button type="button" data-edit="${esc(p.id)}">Sửa</button><button type="button" data-del="${esc(p.id)}">Xóa</button></div>
  </article>`;
}
function machineHtml(m) {
  const type = gearOf(m.kind), sized = measuresOf(`${m.kind} ${m.spec || ''}`);
  const facts = [m.plate ? `Biển số, số máy: ${esc(m.plate)}` : '', m.checkExpiry ? `kiểm định tới ${day(m.checkExpiry)}` : '', m.busyAt ? `đang ở ${esc(m.busyAt)}` : '', m.note ? `Ghi chú: ${esc(m.note)}` : ''].filter(Boolean).join(' · ');
  const notes = [expiryNote(m.checkExpiry, 'Kiểm định'),
    type ? null : ['muted', 'Phần mềm không nhận ra loại máy này trong danh sách máy hay gặp: chỉ so được khi hồ sơ mời thầu ghi gần đúng những chữ này.'],
    type && SIZED_GEARS.includes(type) && !sized.length ? ['muted', 'Chưa ghi công suất hay tải trọng: hồ sơ đòi “từ 0,8 m3”, “từ 7 tấn” thì phần mềm chưa so chắc được.'] : null].filter(Boolean);
  return `<article class="row-item" data-row="${esc(m.id)}">
    <div class="row-main">
      <div class="row-title"><b>${esc([m.kind, m.spec].filter(Boolean).join(' · '))}</b>${type ? tag(upper(gearLabel(type))) : ''}${tag(`${vn(m.count)} chiếc`, 'info')}${m.own ? tag(ownLabel(m.own), m.own === 'thue' ? 'warn' : '') : ''}</div>
      ${facts ? `<p class="muted small">${facts}</p>` : ''}
      ${notes.map(([tone, text]) => `<p class="${tone} small">${esc(text)}</p>`).join('')}
    </div>
    <div class="result-links"><button type="button" data-edit="${esc(m.id)}">Sửa</button><button type="button" data-del="${esc(m.id)}">Xóa</button></div>
  </article>`;
}
function paintLists() {
  const ps = people(), ms = machines(), units = ms.reduce((n, m) => n + m.count, 0), any = ps.length || ms.length || CONTRACTS;
  $('people-count').textContent = ps.length ? `(${vn(ps.length)})` : '';
  $('people-list').innerHTML = ps.map(personHtml).join('') || '<p class="muted">Chưa khai ai. Nạp danh sách từ Excel ở khung trên, hoặc mở khung “Thêm hoặc sửa một người bằng tay” ngay dưới.</p>';
  $('machines-count').textContent = ms.length ? `(${vn(ms.length)} dòng, ${vn(units)} chiếc)` : '';
  $('machines-list').innerHTML = ms.map(machineHtml).join('') || '<p class="muted">Chưa khai thiết bị nào. Nạp danh sách từ Excel ở khung trên, hoặc mở khung “Thêm hoặc sửa một thiết bị bằng tay” ngay dưới.</p>';
  $('export').textContent = any ? 'Xuất ra Excel' : 'Xuất ra Excel (chưa có gì)'; $('export').disabled = !any;
  paintPapers();
}

/* ------------------------------------------------------------------ giấy tờ sắp hết hạn --- */
function paintPapers() {
  const ps = people(), ms = machines(), box = $('papers'); box.hidden = !ps.length && !ms.length; if (box.hidden) return;
  const due = papersDue({ people: ps, machines: ms }), dead = due.filter((one) => one.expired).length, dated = ps.filter((p) => p.certExpiry || p.safetyExpiry).length + ms.filter((m) => m.checkExpiry).length;
  $('papers-body').innerHTML = due.length
    ? `<p>${[dead ? `<b class="bad">${vn(dead)} giấy đã hết hạn</b>` : '', due.length - dead ? `${vn(due.length - dead)} giấy hết hạn trong ${PAPER_SOON_DAYS} ngày tới` : ''].filter(Boolean).join(', ')}. Chứng chỉ hành nghề hết hạn thì người đó không được tính cho vị trí đòi chứng chỉ; máy hết hạn kiểm định thì không được tính.</p>
       <ul class="cap-papers">${due.map((one) => `<li>${tag(one.expired ? 'Đã hết hạn' : one.left ? `Còn ${vn(one.left)} ngày` : 'Hôm nay', one.expired ? 'bad' : 'warn')}<span>${esc(upper(one.text))}.</span></li>`).join('')}</ul>`
    : dated ? `<p class="muted">Không có giấy tờ nào hết hạn trong ${PAPER_SOON_DAYS} ngày tới. Đang theo dõi ${vn(dated)} dòng có ghi hạn.</p>`
      : `<p class="muted">Chưa dòng nào ghi hạn. Ghi ngày hết hạn chứng chỉ hành nghề, hạn chứng nhận an toàn lao động, hạn kiểm định máy thì phần mềm nhắc trước ${PAPER_SOON_DAYS} ngày: ở đây, ở trang Hôm nay và trong bản tin Telegram buổi sáng.</p>`;
}

/* ------------------------------------------------------------------ các gói đã đọc Chương III đòi gì --- */
async function paintDemand() {
  const got = await send('GET_NEEDS_DEMAND').catch(() => null), box = $('demand'); box.hidden = !got?.ok; if (!got?.ok) return;
  const table = (head, unit, rows) => (rows.length ? `<table class="hd-table cap-demand"><thead><tr><th>${head}</th><th class="num">Số gói đòi</th><th class="num">Một gói đòi nhiều nhất</th><th class="num">Công ty đã khai</th><th>So với gói đòi nhiều nhất</th></tr></thead><tbody>${rows.map((row) =>
    `<tr><td><b>${esc(upper(row.label))}</b></td><td class="num">${vn(row.packs)}</td><td class="num">${vn(row.most)} ${unit}</td><td class="num">${vn(row.have)} ${unit}</td><td>${row.have >= row.most ? tag('Đủ số', 'good') : row.have ? tag(`Thiếu ${vn(row.most - row.have)} ${unit}`, 'warn') : tag('Chưa khai', 'bad')}</td></tr>`).join('')}</tbody></table>` : '');
  $('demand-body').innerHTML = got.packs
    ? `<p>Gom từ ${vn(got.packs)} gói đã đọc Chương III có bảng nhân sự hoặc thiết bị. Chức danh, loại máy nào bị đòi ở nhiều gói mà công ty chưa khai thì nên bổ sung trước.</p>
       ${table('Chức danh', 'người', got.staff)}${table('Loại máy', 'chiếc', got.gear)}
       <p class="muted small">Bảng này chỉ đếm theo chức danh và loại máy, chưa xét trình độ, chứng chỉ, số năm, công suất. Việc đó làm ở từng gói, trong khung “Chương III đòi gì” trên thẻ gói. Vị trí hay loại máy mà phần mềm không nhận ra tên thì không có trong bảng.</p>`
    : '<p class="muted">Chưa có gói nào được đọc Chương III mà có bảng nhân sự, thiết bị. Ở trang Tìm gói, bấm “Đọc Chương III” trên thẻ gói. Đọc được vài gói thì bảng này cho biết chức danh nào, loại máy nào hay bị đòi nhất và công ty đang có bao nhiêu.</p>';
}

/* ------------------------------------------------------------------ nạp từ Excel --- */
const STATE_TAG = { ok: ['good', 'Đọc được'], warn: ['warn', 'Cần xem lại'], error: ['bad', 'Bỏ qua'] };
const SHOWN_ROWS = 300;
const whyHtml = (row) => [...row.errors, ...row.warnings].map((text) => `<span class="sub hd-why">${esc(text)}</span>`).join('');
const personRow = (row) => { const k = row.item, [tone, label] = STATE_TAG[row.state];
  return `<tr class="hd-${row.state}"><td class="num">${vn(row.line)}</td><td><b>${esc(clip(row.name, 80))}</b>${k?.name && k.job ? `<span class="sub">${esc(clip(k.job, 100))}</span>` : ''}${whyHtml(row)}</td>
    <td>${k ? [degreeLabel(k.degree), k.certGrade || certGradeOf(k.cert) ? `Chứng chỉ hạng ${k.certGrade || certGradeOf(k.cert)}` : k.cert ? 'Có chứng chỉ' : '', k.years ? `${vn(k.years)} năm` : ''].filter(Boolean).map((text) => tag(text)).join(' ') : ''}</td>
    <td>${k ? esc(day(k.certExpiry || '')) : ''}</td><td>${tag(label, tone)}</td></tr>`; };
const machineRow = (row) => { const k = row.item, [tone, label] = STATE_TAG[row.state], type = k ? gearOf(k.kind) : '';
  return `<tr class="hd-${row.state}"><td class="num">${vn(row.line)}</td><td><b>${esc(clip(row.name, 100))}</b>${k?.plate ? `<span class="sub">${esc(k.plate)}</span>` : ''}${whyHtml(row)}</td>
    <td class="num">${k ? vn(k.count || 1) : ''}</td><td>${k ? [type ? upper(gearLabel(type)) : '', ownLabel(k.own)].filter(Boolean).map((text) => tag(text)).join(' ') : ''}</td>
    <td>${k ? esc(day(k.checkExpiry || '')) : ''}</td><td>${tag(label, tone)}</td></tr>`; };
/** Một bảng của tệp: dòng tóm tắt, các cột nhận ra, rồi từng dòng. */
function partHtml(got, { title, unit, max, head, row }) {
  const c = got.counts, skipped = [c.examples ? `${vn(c.examples)} dòng ví dụ` : '', c.totals ? `${vn(c.totals)} dòng tổng cộng` : '', c.numbering ? `${vn(c.numbering)} dòng đánh số cột` : ''].filter(Boolean).join(', ');
  return `<h3 class="cap-sub">${title}</h3>
    <div class="hd-sum"><b>${c.usable ? `Đọc được ${vn(c.usable)} ${unit}` : `Không đọc được ${unit} nào`}</b>${got.sheet && got.sheet !== 'CSV' ? `, trang tính “${esc(got.sheet)}”` : ''}${got.headerLine ? `, tiêu đề ở dòng ${vn(got.headerLine)}` : ''}.
      ${c.error ? `<span class="bad">${vn(c.error)} dòng có lỗi sẽ bị bỏ qua.</span>` : ''} ${c.warn ? `${vn(c.warn)} dòng cần xem lại, vẫn nạp.` : ''} ${skipped ? `Không tính ${skipped}.` : ''} ${got.more ? 'Trang tính dài quá 5.000 dòng, phần sau chưa đọc.' : ''} ${c.over ? `Chỉ nạp ${vn(max)} dòng đầu.` : ''}</div>
    <p class="hd-cols">Cột nhận ra: ${got.columns.map((one) => tag(one.header || one.key)).join(' ')}${got.unused.length ? ` <span class="muted">· Cột không dùng: ${esc(got.unused.join(', '))}</span>` : ''}</p>
    ${got.rows.length ? `<table class="hd-table"><thead><tr>${head}</tr></thead><tbody>${got.rows.slice(0, SHOWN_ROWS).map(row).join('')}</tbody></table>${got.rows.length > SHOWN_ROWS ? `<p class="muted small">Còn ${vn(got.rows.length - SHOWN_ROWS)} dòng nữa không hiện ở đây, vẫn được nạp.</p>` : ''}` : ''}`;
}
function previewHtml() {
  const { people: P, machines: M, contracts: K } = PARSED, deals = K?.ok ? K.counts.usable : 0, general = K?.general ? Object.entries(K.general).map(([key, value]) => `${GENERAL_LABEL[key]} ${key === 'taxCode' ? esc(value) : esc(moneyShort(value))}`).join(' · ') : '';
  const close = '<div class="form-actions"><button class="btn light" type="button" data-take="bo">Đóng</button></div>';
  if (!P && !M) return `<p class="notice error">Không thấy bảng nhân sự hay bảng thiết bị trong ${esc(SOURCE)}. Bảng nhân sự cần cột chức danh, bảng thiết bị cần cột loại thiết bị (hoặc tên thiết bị), và mỗi bảng thêm ít nhất một cột nữa như họ tên, trình độ, số lượng, hạn kiểm định. Bấm Tải tệp mẫu để xem cách ghi.${deals ? ` Tệp này có bảng kê ${vn(deals)} hợp đồng tương tự: nạp ở trang <a href="contracts.html">Hợp đồng tương tự</a>.` : ''}</p>${close}`;
  const np = P ? Math.min(P.counts.usable, PEOPLE_MAX) : 0, nm = M ? Math.min(M.counts.usable, MACHINES_MAX) : 0, count = [P ? `${vn(np)} người` : '', M ? `${vn(nm)} dòng thiết bị` : ''].filter(Boolean).join(', ');
  const had = (P ? people().length : 0) + (M ? machines().length : 0), lost = [P ? `${vn(people().length)} người` : '', M ? `${vn(machines().length)} dòng thiết bị` : ''].filter(Boolean).join(' và ');
  return `${P ? partHtml(P, { title: 'Nhân sự chủ chốt', unit: 'người', max: PEOPLE_MAX, head: '<th class="num">Dòng</th><th style="width:320px">Họ tên, chức danh</th><th>Trình độ, chứng chỉ</th><th>Hạn chứng chỉ</th><th>Kết quả đọc</th>', row: personRow }) : '<p class="muted">Tệp không có bảng nhân sự: danh sách nhân sự đang lưu giữ nguyên.</p>'}
    ${M ? partHtml(M, { title: 'Thiết bị thi công', unit: 'dòng thiết bị', max: MACHINES_MAX, head: '<th class="num">Dòng</th><th style="width:320px">Thiết bị</th><th class="num">Số lượng</th><th>Loại, nguồn</th><th>Hạn kiểm định</th><th>Kết quả đọc</th>', row: machineRow }) : '<p class="muted">Tệp không có bảng thiết bị: danh sách thiết bị đang lưu giữ nguyên.</p>'}
    <div class="cap-extra">
      ${deals && !K.unit.guessed ? `<label class="checkline hd-general"><input id="take-contracts" type="checkbox" checked>Nạp luôn ${vn(Math.min(deals, CONTRACTS_MAX))} hợp đồng tương tự có trong tệp (thêm mới và cập nhật hợp đồng trùng tên, trùng số)</label>` : ''}
      ${deals && K.unit.guessed ? `<p class="muted small">Tệp còn có bảng kê ${vn(deals)} hợp đồng tương tự, nhưng cột giá trị không ghi đơn vị tiền. Nạp bảng đó ở trang <a href="contracts.html">Hợp đồng tương tự</a> để chọn đơn vị.</p>` : ''}
      ${general ? `<label class="checkline hd-general"><input id="take-general" type="checkbox" checked>Cập nhật luôn số liệu chung: ${general}</label>` : ''}
    </div>
    <div class="form-actions"><button class="btn" type="button" data-take="them"${np + nm ? '' : ' disabled'}>Thêm vào danh sách (${count})</button>${had ? `<button class="btn light" type="button" data-take="thay"${np + nm ? '' : ' disabled'}>Thay cả danh sách</button>` : ''}<button class="btn light" type="button" data-take="bo">Bỏ</button>
      <span>Thêm: người trùng họ tên và chức danh, máy trùng loại, thông số và biển số thì được cập nhật, còn lại giữ nguyên.</span></div>
    <div id="replace-ask" class="notice warn" hidden>Danh sách đang có ${lost}. Thay cả danh sách thì dòng nào không có trong tệp sẽ bị xoá${P && M ? '' : `; ${P ? 'danh sách thiết bị' : 'danh sách nhân sự'} không đụng tới vì tệp không có bảng đó`}. <button class="btn" type="button" data-take="thay-chac">Thay bằng ${count} trong tệp</button> <button class="btn light" type="button" data-take="thoi">Thôi</button></div>`;
}
function closePreview() { PARSED = null; SOURCE = ''; $('preview').hidden = true; $('preview').innerHTML = ''; $('file').value = ''; }
function open(got, source) {
  if (!got.ok) { closePreview(); say(got.message, 'error'); return; }
  say(''); PARSED = readCapabilityFile(got.sheets); SOURCE = source; const box = $('preview'); box.innerHTML = previewHtml(); box.hidden = false; box.scrollIntoView({ block: 'nearest' });
}
$('pick').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const file = $('file').files?.[0]; if (!file) return;
  if (file.size > FILE_MAX) { say(`Tệp “${file.name}” nặng ${(file.size / 1048576).toFixed(1).replace('.', ',')} MB, phần mềm chỉ đọc tệp tới 8 MB. Danh sách nhân sự, thiết bị chỉ vài chục KB: chép riêng các bảng đó sang một tệp mới rồi nạp.`, 'error'); $('file').value = ''; return; }
  try { open(readTableFile(new Uint8Array(await file.arrayBuffer()), file.name), `tệp “${file.name}”`); } catch (error) { say(`Không đọc được tệp “${file.name}”: ${error?.message || error}`, 'error'); }
});
const counted = (got, unit) => (got ? `${unit}: thêm ${vn(got.added)}${got.updated ? `, cập nhật ${vn(got.updated)}` : ''}${got.same ? `, ${vn(got.same)} đã có sẵn và không đổi` : ''}${got.removed ? `, xoá ${vn(got.removed)} không có trong tệp` : ''}${got.dropped ? `, bỏ ${vn(got.dropped)} dòng cuối vì vượt mức` : ''}` : '');
$('preview').addEventListener('click', async (event) => {
  const how = event.target.closest('[data-take]')?.dataset.take; if (!how || !PARSED) return;
  if (how === 'bo') { closePreview(); return; }
  if (how === 'thay') { $('replace-ask').hidden = false; $('replace-ask').scrollIntoView({ block: 'nearest' }); return; }
  if (how === 'thoi') { $('replace-ask').hidden = true; return; }
  const { people: P, machines: M, contracts: K } = PARSED, mode = how === 'thay-chac' ? 'thay' : 'them', general = $('take-general')?.checked ? K.general : null, deals = $('take-contracts')?.checked ? K.contracts : null;
  const buttons = [...$('preview').querySelectorAll('button')]; buttons.forEach((button) => { button.disabled = true; });
  let gotPeople = null, gotMachines = null;
  const saved = await store((current) => {
    gotPeople = P ? mergePeople(current.people, P.items, { mode }) : null; gotMachines = M ? mergeMachines(current.machines, M.items, { mode }) : null;
    return { ...(general || {}), ...(gotPeople ? { people: gotPeople.list } : {}), ...(gotMachines ? { machines: gotMachines.list } : {}) };
  });
  if (!saved.ok) { buttons.forEach((button) => { button.disabled = false; }); say(saved.message, 'error'); return; }
  let extra = '';
  if (deals) {
    const reply = await send('IMPORT_CONTRACTS', { contracts: deals, mode: 'them' }).catch((error) => ({ ok: false, message: String(error?.message || error) }));
    extra = reply?.ok ? ` Hợp đồng tương tự: thêm ${vn(reply.added)}${reply.updated ? `, cập nhật ${vn(reply.updated)}` : ''}${reply.same ? `, ${vn(reply.same)} đã có sẵn` : ''}.` : ` Chưa nạp được hợp đồng tương tự: ${reply?.message || 'không rõ lý do'}`;
    if (reply?.ok) { CONTRACTS = reply.total; paintLists(); }
  }
  if (general) { for (const key of Object.keys(general)) $(key).value = CAP[key] || ''; for (const paint of echoes) paint(); }   // chỉ ba ô vừa cập nhật: các ô khác có thể đang gõ dở
  closePreview();
  say(`Đã nạp. ${[counted(gotPeople, 'Nhân sự'), counted(gotMachines, 'Thiết bị')].filter(Boolean).join('. ')}. Hiện có ${vn(people().length)} người và ${vn(machines().length)} dòng thiết bị.${general ? ' Đã cập nhật số liệu chung.' : ''}${extra}`);
});
$('template').addEventListener('click', async () => {
  const reply = await send('EXPORT_CONTRACTS_XLSX', { template: true }).catch((error) => ({ ok: false, message: String(error?.message || error) }));
  say(reply?.ok ? 'Đã tạo tệp mẫu Mau-ke-khai-nang-luc.xlsx. Điền trang “Nhân sự chủ chốt” và “Thiết bị thi công” (trang “Hợp đồng tương tự” nằm cùng tệp), lưu lại rồi bấm Chọn tệp Excel để nạp.' : reply?.message || 'Chưa tạo được tệp mẫu.', reply?.ok ? 'ok' : 'error');
});
$('export').addEventListener('click', async () => {
  const reply = await send('EXPORT_CONTRACTS_XLSX', {}).catch((error) => ({ ok: false, message: String(error?.message || error) }));
  say(reply?.ok ? `Đã xuất ra Excel: ${vn(reply.count)} hợp đồng tương tự, ${vn(reply.people)} người, ${vn(reply.machines)} dòng thiết bị. Sửa trong tệp rồi nạp lại được: dòng trùng thì cập nhật, dòng mới thì thêm.` : reply?.message || 'Chưa xuất được.', reply?.ok ? 'ok' : 'error');
});

/* ------------------------------------------------------------------ thêm, sửa, xoá bằng tay --- */
const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const PERSON_FIELDS = ['name', 'job', 'degree', 'major', 'cert', 'certGrade', 'certExpiry', 'years', 'safetyExpiry', 'busyAt', 'note'], MACHINE_FIELDS = ['kind', 'spec', 'count', 'own', 'plate', 'checkExpiry', 'busyAt', 'note'];
/** Dòng nhắc dưới ô chức danh và ô loại thiết bị: phần mềm hiểu chữ vừa gõ là gì. */
function paintHints() {
  const job = $('p-job').value.trim(), jobs = jobsOf(job).map(jobLabel), kind = $('m-kind').value.trim(), type = gearOf(kind), sized = measuresOf(`${kind} ${$('m-spec').value}`);
  $('p-job-hint').textContent = !job ? 'Đứng được hai vị trí thì ghi cả hai, cách nhau bằng dấu chấm phẩy' : jobs.length ? `Phần mềm hiểu là: ${jobs.join(', ')}` : 'Chưa nhận ra chức danh này trong danh sách hay gặp; vẫn lưu được';
  $('m-kind-hint').textContent = !kind ? 'Ghi như trong hồ sơ dự thầu' : type ? `Phần mềm hiểu là: ${gearLabel(type)}` : 'Chưa nhận ra loại máy này trong danh sách hay gặp; vẫn lưu được';
  $('m-spec-hint').textContent = sized.length ? `Đọc được: ${sized.map((one) => `${String(one.value === one.top ? one.top : `${one.value}–${one.top}`).replace(/\./g, ',')} ${MEASURE_LABEL[one.unit]}`).join(', ')}` : 'Con số hồ sơ hay đòi: m3, tấn, lít, CV';
}
function fillPerson(p) { $('p-id').value = p?.id || ''; for (const key of PERSON_FIELDS) $(`p-${key}`).value = p?.[key] ?? ''; $('p-save').textContent = p ? 'Lưu thay đổi' : 'Lưu người này'; paintHints(); }
function fillMachine(m) { $('m-id').value = m?.id || ''; for (const key of MACHINE_FIELDS) $(`m-${key}`).value = m?.[key] ?? ''; $('m-save').textContent = m ? 'Lưu thay đổi' : 'Lưu thiết bị này'; paintHints(); }
for (const id of ['p-job', 'm-kind', 'm-spec']) $(id).addEventListener('input', paintHints);
$('p-reset').addEventListener('click', () => fillPerson(null));
$('m-reset').addEventListener('click', () => fillMachine(null));

/** Lưu một dòng gõ tay vào danh sách: đang sửa thì thay đúng dòng đó, còn lại thì thêm mới. Trùng với một dòng khác thì báo, không lặng lẽ gộp. */
function upsert(list, row, id, { keyOf, max, prefix, same, full }) {
  const at = id ? list.findIndex((one) => one.id === id) : -1, clash = list.find((one, i) => i !== at && keyOf(one) === keyOf(row)); if (clash) return same;
  if (at < 0 && list.length >= max) return full;
  return at >= 0 ? list.map((one, i) => (i === at ? { ...row, id: one.id } : one)) : [...list, { ...row, id: newId(prefix) }];
}
$('p-save').addEventListener('click', async () => {
  const raw = Object.fromEntries(PERSON_FIELDS.map((key) => [key, $(`p-${key}`).value])), row = normalizePerson(raw), id = $('p-id').value;
  if (!row) { say('Chưa ghi chức danh. Phải có chức danh thì phần mềm mới biết đem người này so với vị trí nào của hồ sơ mời thầu.', 'error'); $('p-job').focus(); return; }
  if (raw.years.trim() && !row.years) { say('Số năm kinh nghiệm ghi số nguyên từ 1 tới 60.', 'error'); $('p-years').focus(); return; }
  const saved = await store((current) => { const next = upsert(safePeople(current.people), row, id, { keyOf: personKey, max: PEOPLE_MAX, prefix: 'ns', same: 'Đã có một người trùng họ tên và chức danh trong danh sách. Sửa dòng đó, hoặc ghi khác đi.', full: `Danh sách đã đủ ${vn(PEOPLE_MAX)} người.` }); return typeof next === 'string' ? next : { people: next }; });
  say(saved.ok ? `Đã lưu ${row.name || row.job}.` : saved.message, saved.ok ? 'ok' : 'error'); if (saved.ok) fillPerson(null);
});
$('m-save').addEventListener('click', async () => {
  const raw = Object.fromEntries(MACHINE_FIELDS.map((key) => [key, $(`m-${key}`).value])), row = normalizeMachine(raw), id = $('m-id').value, count = raw.count.trim();
  if (!row) { say('Chưa ghi loại thiết bị.', 'error'); $('m-kind').focus(); return; }
  if (count && !(Number.isInteger(Number(count)) && Number(count) >= 1 && Number(count) <= 999)) { say('Số lượng ghi số nguyên từ 1 tới 999.', 'error'); $('m-count').focus(); return; }
  const saved = await store((current) => { const next = upsert(safeMachines(current.machines), row, id, { keyOf: machineKey, max: MACHINES_MAX, prefix: 'tb', same: 'Đã có một dòng trùng loại, thông số và biển số. Hai máy giống nhau thì sửa số lượng của dòng đó, hoặc ghi biển số từng máy.', full: `Danh sách đã đủ ${vn(MACHINES_MAX)} dòng thiết bị.` }); return typeof next === 'string' ? next : { machines: next }; });
  say(saved.ok ? `Đã lưu ${[row.kind, row.spec].filter(Boolean).join(' ')}.` : saved.message, saved.ok ? 'ok' : 'error'); if (saved.ok) fillMachine(null);
});
/** Sửa và xoá ngay trên danh sách. Xoá phải bấm hai lần: lần đầu nút đổi thành câu hỏi lại, sau 5 giây không bấm thì trở về như cũ. */
function wireList({ list, rows, key, manual, focus, fillOne, name }) {
  $(list).addEventListener('click', async (event) => {
    const edit = event.target.closest('[data-edit]');
    if (edit) { const one = rows().find((row) => row.id === edit.dataset.edit); if (one) { fillOne(one); $(manual).open = true; $(manual).scrollIntoView({ block: 'start' }); $(focus).focus({ preventScroll: true }); } return; }
    const del = event.target.closest('[data-del]'); if (!del) return;
    if (!del.dataset.sure) { del.dataset.sure = '1'; del.textContent = 'Bấm lần nữa để xóa'; setTimeout(() => { if (del.isConnected) { delete del.dataset.sure; del.textContent = 'Xóa'; } }, 5000); return; }
    const one = rows().find((row) => row.id === del.dataset.del), saved = await store((current) => ({ [key]: (current[key] || []).filter((row) => row.id !== del.dataset.del) }));
    say(saved.ok ? `Đã xóa ${one ? name(one) : 'dòng đó'}.` : saved.message, saved.ok ? 'ok' : 'error');
  });
}
wireList({ list: 'people-list', rows: people, key: 'people', manual: 'person-manual', focus: 'p-job', fillOne: fillPerson, name: (p) => p.name || p.job });
wireList({ list: 'machines-list', rows: machines, key: 'machines', manual: 'machine-manual', focus: 'm-kind', fillOne: fillMachine, name: (m) => [m.kind, m.spec].filter(Boolean).join(' ') });

/* ------------------------------------------------------------------ nghề, cỡ gói, tài chính --- */
$('form').onsubmit = async (e) => {
  e.preventDefault();
  // Hai danh sách nhân sự, thiết bị không nằm trong các ô của khung này: store() giữ nguyên bản đang lưu, chỉ thay các ô dưới đây.
  const saved = await store(() => ({
    trades: $('trades').value,
    equipment: $('equipment').value,
    staff: $('staff').value,
    avoidProvinces: $('avoidProvinces').value,
    maxComfortPrice: $('maxComfortPrice').value,
    notes: $('notes').value,
    taxCode: $('taxCode').value,
    avgRevenue: $('avgRevenue').value,
    liquidAssets: $('liquidAssets').value
  }));
  say(saved.ok ? 'Đã lưu hồ sơ năng lực và chấm lại các gói đang lưu.' : saved.message, saved.ok ? 'ok' : 'error');
  if (saved.ok) fill(CAP);
};

fillPerson(null); fillMachine(null);
load();
