/* TRANG HỢP ĐỒNG TƯƠNG TỰ. 4.34.0: nạp bảng kê từ Excel (đọc ngay trên máy, lib/xlsx-read.js và lib/contracts-sheet.js), xem trước từng dòng rồi mới ghi; bảng "sức của
   công ty" và nút tạo bộ săn tự tìm gói hợp năng lực (lib/own-fit.js). Phần gõ tay từng hợp đồng vẫn còn, thêm các ô E-HSMT hay hỏi.
   4.35.0: tệp mẫu có thêm hai trang Nhân sự chủ chốt và Thiết bị thi công (lib/resources-sheet.js). Nạp tệp ở trang này thì hai trang đó cũng được nạp vào Năng lực công ty,
   để người dùng chỉ phải chọn tệp một lần. */
import { escapeHtml } from './lib/html.js';
import { contractExpiryAlert } from './lib/checklist-due.js';
import { contractMatrix, matrixSummary } from './lib/hsmt-matrix.js';
import { attachMoneyEcho } from './lib/money-echo.js';
import { readTableFile, readCsv, FILE_MAX } from './lib/xlsx-read.js';
import { moneyOf, unitLabel, UNITS, GENERAL_LABEL } from './lib/contracts-sheet.js';
import { readCapabilityFile } from './lib/resources-sheet.js';
import { mergePeople, mergeMachines, PEOPLE_MAX, MACHINES_MAX } from './lib/resources.js';
import { WORK_TYPES, ROLES, GRADES, workTypeLabel, roleLabel, gradeLabel, worthOf, doneOf, CONTRACTS_MAX } from './lib/contracts.js';
import { capacityOf, suggestHunts, sinceOf, FIT_FULL, FIT_NEAR, FIT_YEARS } from './lib/own-fit.js';
import { normalizeCapability } from './lib/capability.js';
import { moneyShort } from './lib/nl-query.js';

const $ = (id) => document.getElementById(id);
const send = (type, payload = {}) => chrome.runtime.sendMessage({ type, payload });
const esc = escapeHtml;
const vn = (n) => Number(n || 0).toLocaleString('vi-VN');
const day = (iso) => (iso ? iso.split('-').reverse().join('/') : '');
const percent = (ratio) => `${Math.round(ratio * 100)}%`;
attachMoneyEcho($('price')); attachMoneyEcho($('ownValue'));
$('workType').innerHTML = WORK_TYPES.map((one) => `<option value="${esc(one.value)}">${esc(one.label)}</option>`).join('');
$('grade').innerHTML = `<option value="">Chưa rõ</option>${GRADES.map((one) => `<option value="${esc(one.value)}">${esc(one.label)}</option>`).join('')}`;
$('role').innerHTML = ROLES.map((one) => `<option value="${one.value === 'chinh' ? '' : esc(one.value)}">${esc(one.label)}</option>`).join('');
const paintRole = () => { $('own-box').hidden = $('role').value !== 'lien-danh'; };
$('role').addEventListener('change', paintRole);
/** Đang thi công thì chưa có ngày hoàn thành: khoá ô ngày lại, để người dùng không gõ một ngày rồi thấy nó không được lưu. */
const paintOngoing = () => { $('doneDate').disabled = $('ongoing').checked; };
$('ongoing').addEventListener('change', paintOngoing);

let STATE = { pastContracts: [], hunts: [], settings: {} }, OWN = null;
/** Tệp đang xem trước: các trang tính đã đọc, kết quả nhận cột, đơn vị người dùng chọn (0 là để phần mềm tự xét). */
let SHEETS = null, PARSED = null, UNIT = 0, SOURCE = '';
/** Hai bảng nhân sự, thiết bị của tệp đang xem trước (null khi tệp không có). */
let CREW = { people: null, machines: null };

function say(message, kind = 'ok') { const box = $('alert'); box.textContent = message || ''; box.className = `notice ${kind}${message ? '' : ' hidden'}`; if (message) box.scrollIntoView({ block: 'nearest' }); }

/* ------------------------------------------------------------------ danh sách đã lưu --- */
function itemHtml(c) {
  const worth = worthOf(c), since = sinceOf(), when = doneOf(c), old = Boolean(when) && when < since, open = Boolean(c.ongoing) || (Boolean(c.doneDate) && Date.parse(c.doneDate) > Date.now()), matrix = contractMatrix(c), reviewed = matrix.some((one) => one.status && one.status !== 'chua');
  const facts = [c.price ? `<b class="money-ink">${vn(c.price)} đ</b>${c.ownValue ? ` (phần mình ${vn(c.ownValue)} đ)` : ''}` : '', c.ongoing ? 'đang thi công' : c.doneDate ? `hoàn thành ${day(c.doneDate)}` : c.year ? `năm ${c.year}` : '', esc(c.province || ''), esc(c.owner || '')].filter(Boolean).join(' · ');
  const more = [c.contractNo ? `Số ${esc(c.contractNo)}` : '', c.signedDate ? `ký ${day(c.signedDate)}` : '', c.works ? `Hạng mục: ${esc(c.works)}` : '', c.note ? `Ghi chú: ${esc(c.note)}` : ''].filter(Boolean).join(' · ');
  const exp = c.windowYears ? contractExpiryAlert(c) : null;
  const notes = [!worth.sure ? ['bad', 'Liên danh mà chưa ghi phần công ty mình làm: chưa tính hợp đồng này khi so cỡ gói.'] : null, old ? ['bad', `Hoàn thành trước ${since.slice(0, 4)}: nhiều hồ sơ không còn tính (đang xét ${FIT_YEARS} năm gần đây).`] : null, !c.price ? ['bad', 'Chưa có giá trị hợp đồng.'] : null, open ? ['bad', `${c.ongoing ? 'Đang thi công' : 'Ngày hoàn thành còn ở phía trước'}: hồ sơ thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn, nên chưa lấy hợp đồng này để báo gói vừa sức.`] : !when ? ['muted', 'Chưa có năm hoàn thành.'] : null].filter(Boolean);
  return `<article class="row-item">
    <div class="row-main">
      <div class="row-title"><b>${esc(c.name)}</b>${c.workType ? `<span class="tag">${esc(workTypeLabel(c.workType) || c.workType)}</span>` : ''}${c.grade ? `<span class="tag">${esc(gradeLabel(c.grade))}</span>` : ''}${c.role ? `<span class="tag info">${esc(roleLabel(c.role))}</span>` : ''}</div>
      ${facts ? `<p>${facts}</p>` : ''}${more ? `<p class="muted small">${more}</p>` : ''}
      ${notes.map(([tone, text]) => `<p class="${tone} small">${esc(text)}</p>`).join('')}
      ${exp ? `<p class="${exp.ok ? 'muted small' : 'bad small'}">${esc(exp.text)}</p>` : ''}
      ${reviewed ? `<p class="muted small">${esc(matrixSummary(matrix).text)} · ${matrix.map((m) => esc(m.text)).join(' · ')}</p>` : ''}
    </div>
    <div class="result-links"><button type="button" data-edit="${esc(c.id)}">Sửa</button><button type="button" data-del="${esc(c.id)}">Xóa</button></div>
  </article>`;
}
async function refresh() {
  const [s, needs] = await Promise.all([send('GET_STATE'), send('GET_NEEDS', { own: true }).catch(() => null)]);
  STATE = { pastContracts: s?.pastContracts || [], hunts: s?.hunts || [], settings: s?.settings || {} }; OWN = needs?.own || { rows: [], contracts: STATE.pastContracts };
  $('count').textContent = STATE.pastContracts.length ? `(${vn(STATE.pastContracts.length)})` : '';
  $('list').innerHTML = STATE.pastContracts.map(itemHtml).join('') || '<p class="muted">Chưa có hợp đồng nào. Nạp bảng kê từ Excel ở khung trên, hoặc mở khung “Thêm hoặc sửa một hợp đồng bằng tay”.</p>';
  const any = STATE.pastContracts.length || STATE.settings.capability?.people?.length || STATE.settings.capability?.machines?.length;   // tệp xuất gồm cả nhân sự, thiết bị (4.35.0)
  $('export').textContent = any ? 'Xuất danh sách ra Excel' : 'Xuất danh sách ra Excel (chưa có gì)'; $('export').disabled = !any;
  paintCapacity(); paintAuto();
}

/* ------------------------------------------------------------------ sức của công ty --- */
const workText = (work) => `${esc(work.name.length > 80 ? `${work.name.slice(0, 79)}…` : work.name)} · <b class="hd-money">${esc(moneyShort(work.value))}</b>${work.open ? ' · đang thi công' : work.when ? ` · ${work.from === 'khai' && !work.day ? work.when.slice(0, 4) : day(work.when.slice(0, 10))}` : ''}${work.from === 'egp' ? ' · gói đã trúng trên e-GP' : ''}`;
function paintCapacity() {
  const capacity = capacityOf(OWN), box = $('capacity'); box.hidden = !capacity.total; if (!capacity.total) return;
  const own = OWN.contracts?.length || 0, won = OWN.rows?.length || 0, since = day(capacity.since);
  const row = (one) => `<tr><td><b>${esc(one.label[0].toLocaleUpperCase('vi-VN') + one.label.slice(1))}</b></td><td class="num">${vn(one.count)}</td><td>${one.best ? workText(one.best) : one.soon ? `<span class="muted">Mới có hợp đồng chưa xong: ${workText(one.soon)}</span>` : one.part ? `<span class="muted">Mới có ở dạng một phần việc trong: ${workText(one.part)}</span>` : one.old ? `<span class="muted">Đều xong trước ${since}. Lớn nhất: ${workText(one.old)}</span>` : '<span class="muted">Chỉ có hợp đồng liên danh chưa ghi phần mình làm</span>'}</td><td class="num">${one.best ? `<b>${esc(moneyShort(one.alone))}</b>` : '–'}</td><td class="num">${one.best ? esc(moneyShort(one.near)) : '–'}</td></tr>`;
  $('capacity-body').innerHTML = `<p>Tính trên ${vn(own)} hợp đồng tự khai${won ? ` và ${vn(won)} gói công ty đã trúng trên e-GP` : ''}. Chỉ tính hợp đồng hoàn thành từ ${since} (${FIT_YEARS} năm gần đây); hợp đồng liên danh tính theo phần công ty mình làm.</p>
    ${capacity.groups.length ? `<table class="hd-table hd-cap" data-fit-pin="1"><thead><tr><th>Loại việc</th><th class="num">Số hợp đồng</th><th>Hợp đồng lớn nhất còn tính</th><th class="num">Dự một mình gói tới</th><th class="num">Sát ngưỡng tới</th></tr></thead><tbody>${capacity.groups.map(row).join('')}</tbody></table>` : ''}
    ${capacity.classes.length ? `<p class="hd-classes">Gộp theo nhóm công trình: ${capacity.classes.map((one) => `<span class="tag ${one.best ? 'good' : 'warn'}">${esc(one.label)}: ${one.best ? `tới ${esc(moneyShort(one.alone))}` : 'chưa có hợp đồng còn tính'}</span>`).join(' ')}</p>
    <p class="muted small" id="capacity-classes-how">Nhóm công trình lấy theo ô Loại công trình của từng hợp đồng; tên hợp đồng chỉ thêm một nhóm khi việc chính trong tên thuộc nhóm ấy. Địa danh trong tên và ô Hạng mục chính không làm đổi nhóm. Muốn tính một hợp đồng cho nhóm khác thì sửa ô Loại công trình của nó.</p>` : ''}
    ${capacity.groups.some((one) => one.part) ? '<p class="muted small">Dòng ghi “mới có ở dạng một phần việc” chưa có con số: loại việc đó nằm trong một hợp đồng mà việc chính là loại khác, và bảng kê không ghi phần đó bao nhiêu tiền. Muốn có con số thì khai thêm một dòng riêng cho phần việc đó, ghi đúng giá trị của nó.</p>' : ''}
    ${capacity.groups.some((one) => one.soon) ? '<p class="muted small">Dòng ghi “mới có hợp đồng chưa xong” chưa có con số: hồ sơ mời thầu thường chỉ tính hợp đồng đã hoàn thành hoặc đã xong phần lớn. Hợp đồng xong rồi thì sửa lại, ghi ngày hoàn thành và bỏ dấu chọn Đang thi công.</p>' : ''}
    ${capacity.unknown ? `<p class="bad small">${vn(capacity.unknown)} hợp đồng có tên không nói rõ loại công trình nên chưa được tính: sửa hợp đồng đó và chọn Loại công trình.</p>` : ''}
    <p class="muted small">Cách tính: hồ sơ mời thầu xây lắp thường đòi một công trình tương tự bằng khoảng ${percent(FIT_FULL)} giá trị phần xây lắp của gói, có nơi ${percent(FIT_NEAR)}–${percent(FIT_FULL)} (ghi chú 13 của Mẫu 3A kèm Thông tư 79/2025/TT-BTC, theo Báo Đấu thầu trích lại; phần mềm chưa đối chiếu bản gốc thông tư). “Dự một mình gói tới” là giá gói mà hợp đồng lớn nhất còn đạt ${percent(FIT_FULL)}; “sát ngưỡng” là còn đạt ${percent(FIT_NEAR)}. Đây là ước lượng theo giá gói, lại chưa xét cấp công trình và mốc ngày của từng hồ sơ: Chương III của gói mới là căn cứ.</p>`;
}

/* ------------------------------------------------------------------ tự tìm gói hợp năng lực --- */
/** Lựa chọn của người dùng ở khung này. `province` null là chưa đụng tới: lấy các tỉnh đã làm nhiều nhất trong bảng kê. */
const AUTO = { province: null, time: '06:05', fit: 'vua', telegram: true };
const fitHunts = () => STATE.hunts.filter((hunt) => hunt.kind === 'words' && hunt.fit);
const autoProvince = () => AUTO.province ?? suggestHunts(STATE.pastContracts, {}).provinces.slice(0, 2).join(', ');
const autoPlan = () => suggestHunts(STATE.pastContracts, { province: autoProvince(), time: AUTO.time, fit: AUTO.fit, telegram: AUTO.telegram });
/** Khung nhập chỉ dựng MỘT lần: vẽ lại cả ô nhập mỗi khi đổi một ô thì con trỏ đang gõ dở bị mất. Phần thay đổi theo lựa chọn nằm riêng ở #auto-plan. */
function paintAuto() {
  const box = $('auto'); box.hidden = !STATE.pastContracts.length; if (!STATE.pastContracts.length) return;
  if (!$('auto-plan')) $('auto-body').innerHTML = `<p id="auto-words"></p>
    <div class="fields">
      <div class="wide"><label for="auto-province">Tìm ở tỉnh / thành phố</label><input id="auto-province" maxlength="300" placeholder="VD: Lâm Đồng, Đắk Lắk"><small class="muted">Nhiều tỉnh cách nhau bằng dấu phẩy; để trống là cả nước</small></div>
      <div><label for="auto-time">Giờ chạy bộ đầu</label><input id="auto-time" maxlength="5" placeholder="06:05"><small class="muted">Chọn giờ máy đang mở, dạng 06:05</small></div>
      <div><label for="auto-fit">Báo những gói nào</label><select id="auto-fit"><option value="vua">Chỉ gói vừa sức</option><option value="ghi">Mọi gói, kèm mức hợp</option></select><small class="muted">Vừa sức gồm cả gói sát ngưỡng</small></div>
    </div>
    <div class="more-row"><label class="checkline"><input id="auto-telegram" type="checkbox">Nhắn Telegram khi có gói mới</label></div>
    <div id="auto-plan"></div>
    <p class="muted small">Bộ săn chỉ chạy khi máy đang mở phần mềm: máy tính có Chrome đang chạy, hoặc iPad đang mở Cùi Bắp. Tới giờ mà máy tắt thì lượt đó được chạy bù khi mở lại. Mức hợp là ước lượng theo hợp đồng đã khai.</p>`;
  // Ô nào người dùng đang gõ thì không ghi đè.
  for (const [id, value] of [['auto-province', autoProvince()], ['auto-time', AUTO.time]]) if (document.activeElement !== $(id) && $(id).value !== value) $(id).value = value;
  $('auto-fit').value = AUTO.fit; $('auto-telegram').checked = AUTO.telegram;
  paintPlan();
}
function paintPlan() {
  const plan = autoPlan(), have = fitHunts(), wired = Boolean(STATE.settings.telegramEnabled && STATE.settings.hasTelegramToken && STATE.settings.hasTelegramChat), known = (hunt) => have.some((one) => one.criteria?.keyword === hunt.criteria.keyword);
  $('auto-words').innerHTML = plan.words.length
    ? `Từ bảng kê, phần mềm thấy công ty đã làm: ${plan.words.map((one) => `<span class="tag info">${esc(one.phrase)} · ${vn(one.count)}</span>`).join(' ')}. Mỗi ngày nó tìm các gói chưa mở thầu có những chữ này, so với hợp đồng của mình rồi ${AUTO.fit === 'vua' ? 'chỉ báo gói vừa sức hoặc sát ngưỡng' : 'báo từng gói kèm mức hợp'}.`
    : 'Chưa rút được loại việc nào từ tên các hợp đồng đã khai. Ghi thêm ô Hạng mục chính (ví dụ: kè, kênh mương, hồ chứa), hoặc tự tạo bộ săn ở trang <a href="hunts.html">Bộ săn</a> rồi chọn “Chỉ báo gói vừa sức công ty mình”.';
  $('auto-plan').innerHTML = `${AUTO.telegram && !wired ? '<p class="notice warn">Chưa nối Telegram nên bộ săn vẫn chạy nhưng chưa nhắn được. <a href="options.html#telegram">Nối Telegram</a></p>' : ''}
    <ol class="hd-hunts">${plan.hunts.map((hunt) => `<li><b>${esc(hunt.name)}</b><span>${esc(hunt.times[0])} mỗi ngày · ${esc(hunt.criteria.province || 'cả nước')}${known(hunt) ? ' · <span class="tag good">đã có, sẽ cập nhật</span>' : ''}</span></li>`).join('')}</ol>
    ${plan.left.length ? `<p class="muted small">Chưa đưa vào bộ nào: ${esc(plan.left.join(', '))}. Mỗi bộ săn tìm tối đa bốn cụm; thêm bộ ở trang Bộ săn nếu cần.</p>` : ''}
    <div class="form-actions"><button class="btn" id="auto-make" type="button"${plan.hunts.length ? '' : ' disabled'}>${plan.hunts.length && plan.hunts.every(known) ? 'Cập nhật' : 'Tạo'} ${vn(plan.hunts.length)} bộ săn</button><a class="btn light" href="hunts.html">Mở trang Bộ săn</a></div>`;
}
/** Đọc các ô của khung vào AUTO. Giờ gõ sai dạng thì giữ giờ cũ và trả ô về giờ đó khi rời ô. */
function readAuto(event) {
  const id = event.target.id, value = String(event.target.value ?? '').trim();
  if (id === 'auto-province') AUTO.province = value;
  else if (id === 'auto-time') { if (/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) AUTO.time = value; else if (event.type === 'change') event.target.value = AUTO.time; }
  else if (id === 'auto-fit') AUTO.fit = value === 'ghi' ? 'ghi' : 'vua';
  else if (id === 'auto-telegram') AUTO.telegram = event.target.checked;
  else return;
  paintPlan();
}
$('auto').addEventListener('input', readAuto); $('auto').addEventListener('change', readAuto);
$('auto').addEventListener('click', async (event) => {
  const button = event.target.closest('#auto-make'); if (!button) return;
  button.disabled = true; const plan = autoPlan(), have = fitHunts(), done = [];
  for (const hunt of plan.hunts) {
    const old = have.find((one) => one.criteria?.keyword === hunt.criteria.keyword), reply = await send('SAVE_HUNT', { ...hunt, ...(old ? { id: old.id } : {}) }).catch((error) => ({ ok: false, message: String(error?.message || error) }));
    if (!reply?.ok) { say(`${done.length ? `Đã lưu ${done.length} bộ săn. ` : ''}Chưa lưu được bộ “${hunt.name}”: ${reply?.message || 'không rõ lý do'}`, 'error'); await refresh(); return; }
    done.push(hunt.name);
  }
  say(`Đã lưu ${done.length} bộ săn, chạy lúc ${plan.hunts.map((hunt) => hunt.times[0]).join(', ')} mỗi ngày. Muốn xem ngay thì mở trang Bộ săn, bấm Chạy ngay.`);
  await refresh();
});

/* ------------------------------------------------------------------ nạp từ Excel --- */
const STATE_TAG = { ok: ['good', 'Đọc được'], warn: ['warn', 'Cần xem lại'], error: ['bad', 'Bỏ qua'] };
const SHOWN_ROWS = 300;
/** Nhân sự, thiết bị có trong tệp: mấy dòng nạp được, mấy dòng lỗi. */
function crewOf() {
  const people = CREW.people ? Math.min(CREW.people.counts.usable, PEOPLE_MAX) : 0, machines = CREW.machines ? Math.min(CREW.machines.counts.usable, MACHINES_MAX) : 0, bad = (CREW.people?.counts.error || 0) + (CREW.machines?.counts.error || 0);
  return { count: people + machines, bad, text: [people ? `${vn(people)} nhân sự chủ chốt` : '', machines ? `${vn(machines)} dòng thiết bị` : ''].filter(Boolean).join(' và ') };
}
function previewHtml(got) {
  const crew = crewOf(), crewBad = crew.bad ? `<p class="muted small">Bảng nhân sự, thiết bị có ${vn(crew.bad)} dòng lỗi sẽ bị bỏ qua. Muốn xem từng dòng thì nạp tệp này ở trang <a href="capability.html">Năng lực công ty</a>.</p>` : '';
  // Tệp chỉ có nhân sự, thiết bị (danh sách riêng của công ty): không phải lỗi, nạp thẳng vào Năng lực công ty.
  if (!got.ok && crew.count) return `<div class="hd-sum"><b>${SOURCE ? esc(SOURCE[0].toLocaleUpperCase('vi-VN') + SOURCE.slice(1)) : 'Tệp'} không có bảng kê hợp đồng tương tự.</b> Có ${crew.text}: hai danh sách này nằm ở trang Năng lực công ty.</div>${crewBad}
    <div class="form-actions"><button class="btn" type="button" data-take="nhan-su">Nạp ${crew.text}</button><a class="btn light" href="capability.html">Mở trang Năng lực công ty</a><button class="btn light" type="button" data-take="bo">Đóng</button></div>`;
  if (!got.ok) return `<p class="notice error">${esc(got.message)}</p><div class="form-actions"><button class="btn light" type="button" data-take="bo">Đóng</button></div>`;
  const c = got.counts, skipped = [c.examples ? `${vn(c.examples)} dòng ví dụ` : '', c.totals ? `${vn(c.totals)} dòng tổng cộng` : '', c.headings ? `${vn(c.headings)} dòng mục chia nhóm` : '', c.numbering ? `${vn(c.numbering)} dòng đánh số cột` : ''].filter(Boolean).join(', '), general = got.general ? Object.entries(got.general).map(([key, value]) => `${GENERAL_LABEL[key]} ${key === 'taxCode' ? esc(value) : esc(moneyShort(value))}`).join(' · ') : '';
  const rowHtml = (row) => { const k = row.contract, [tone, label] = STATE_TAG[row.state], worth = k ? worthOf(k) : null;
    return `<tr class="hd-${row.state}"><td class="num">${vn(row.line)}</td><td><b>${esc(row.name.length > 120 ? `${row.name.slice(0, 119)}…` : row.name)}</b>${k && (k.contractNo || k.owner) ? `<span class="sub">${esc([k.contractNo, k.owner].filter(Boolean).join(' · '))}</span>` : ''}${[...row.errors, ...row.warnings].map((text) => `<span class="sub hd-why">${esc(text)}</span>`).join('')}</td>
      <td class="num">${k?.price ? `<b>${esc(moneyShort(k.price))}</b>${k.ownValue ? `<span class="sub">phần mình ${esc(moneyShort(worth.value))}</span>` : ''}` : ''}</td><td>${k ? esc(k.doneDate ? day(k.doneDate) : k.year || '') : ''}</td>
      <td>${k ? [workTypeLabel(k.workType), gradeLabel(k.grade), k.role ? roleLabel(k.role) : ''].filter(Boolean).map((text) => `<span class="tag">${esc(text)}</span>`).join(' ') : ''}</td>
      <td><span class="tag ${tone}">${label}</span></td></tr>`; };
  return `<div class="hd-sum"><b>${c.usable ? `Đọc được ${vn(c.usable)} hợp đồng` : 'Không đọc được hợp đồng nào'}</b>${SOURCE ? ` từ ${esc(SOURCE)}` : ''}${got.sheet && got.sheet !== 'CSV' ? `, trang tính “${esc(got.sheet)}”` : ''}${got.headerLine ? `, tiêu đề ở dòng ${vn(got.headerLine)}` : ''}.
      ${c.error ? `<span class="bad">${vn(c.error)} dòng có lỗi sẽ bị bỏ qua.</span>` : ''} ${c.warn ? `${vn(c.warn)} dòng cần xem lại, vẫn nạp.` : ''} ${skipped ? `Không tính ${skipped}.` : ''} ${got.more ? 'Trang tính dài quá 5.000 dòng, phần sau chưa đọc.' : ''} ${c.over ? `Chỉ nạp ${vn(CONTRACTS_MAX)} hợp đồng đầu.` : ''}</div>
    ${got.guessed ? '<p class="notice warn">Không thấy dòng tiêu đề, phần mềm đang đoán cột theo nội dung: cột chữ dài nhất là tên, cột số lớn là giá trị, cột toàn năm là năm. Dán kèm dòng tiêu đề thì chắc hơn.</p>' : ''}
    <p class="hd-cols">${got.columns.length ? `Cột nhận ra: ${got.columns.map((one) => `<span class="tag">${esc(one.header || one.key)}</span>`).join(' ')}` : ''}${got.unused.length ? ` <span class="muted">· Cột không dùng: ${esc(got.unused.join(', '))}</span>` : ''}</p>
    ${(got.notes || []).map((text) => `<p class="hd-note muted small">${esc(text)}</p>`).join('')}
    ${got.unit.guessed || got.unit.chosen || got.unit.line ? `<div class="hd-unit"><label for="unit">Cột giá trị ghi theo</label><select id="unit">${UNITS.map((unit) => `<option value="${unit}"${unit === got.unit.value ? ' selected' : ''}>${esc(unitLabel(unit))}</option>`).join('')}</select><span class="${got.unit.guessed ? 'bad' : 'muted'} small">${got.unit.guessed ? `Tiêu đề cột không ghi đơn vị mà số nào cũng nhỏ, nên phần mềm đang hiểu là ${esc(unitLabel(got.unit.value))}. Sai thì chọn lại.` : got.unit.line ? `Theo dòng “${esc(got.unit.line)}” ghi phía trên bảng. Sai thì chọn lại.` : 'Đơn vị anh vừa chọn.'}</span></div>` : ''}
    ${general ? `<label class="checkline hd-general"><input id="take-general" type="checkbox" checked>Cập nhật luôn trang Năng lực công ty: ${general}</label>` : ''}
    ${crew.count ? `<label class="checkline hd-general"><input id="take-crew" type="checkbox" checked>Nạp luôn ${crew.text} có trong tệp vào trang Năng lực công ty (thêm mới, cập nhật dòng trùng)</label>${crewBad}` : ''}
    ${got.rows.length ? `<table class="hd-table" data-fit-pin="2"><thead><tr><th class="num">Dòng</th><th>Hợp đồng</th><th class="num">Giá trị</th><th>Hoàn thành</th><th>Loại, cấp, vai trò</th><th>Kết quả đọc</th></tr></thead><tbody>${got.rows.slice(0, SHOWN_ROWS).map(rowHtml).join('')}</tbody></table>${got.rows.length > SHOWN_ROWS ? `<p class="muted small">Còn ${vn(got.rows.length - SHOWN_ROWS)} dòng nữa không hiện ở đây, vẫn được nạp.</p>` : ''}` : ''}
    <div class="form-actions"><button class="btn" type="button" data-take="them"${c.usable ? '' : ' disabled'}>Thêm vào danh sách (${vn(Math.min(c.usable, CONTRACTS_MAX))})</button>${STATE.pastContracts.length ? `<button class="btn light" type="button" data-take="thay"${c.usable ? '' : ' disabled'}>Thay cả danh sách</button>` : ''}<button class="btn light" type="button" data-take="bo">Bỏ</button>
      <span>Thêm: hợp đồng trùng tên và số hợp đồng thì được cập nhật, còn lại giữ nguyên.</span></div>
    <div id="replace-ask" class="notice warn" hidden>Danh sách đang có ${vn(STATE.pastContracts.length)} hợp đồng. Thay cả danh sách thì hợp đồng nào không có trong tệp sẽ bị xoá. <button class="btn" type="button" data-take="thay-chac">Thay bằng ${vn(Math.min(c.usable, CONTRACTS_MAX))} hợp đồng trong tệp</button> <button class="btn light" type="button" data-take="thoi">Thôi</button></div>`;
}
function showPreview() { const all = readCapabilityFile(SHEETS, { unit: UNIT }); PARSED = all.contracts; CREW = { people: all.people, machines: all.machines }; const box = $('preview'); box.innerHTML = previewHtml(PARSED); box.hidden = false; box.scrollIntoView({ block: 'nearest' }); }
function closePreview() { SHEETS = null; PARSED = null; CREW = { people: null, machines: null }; UNIT = 0; SOURCE = ''; $('preview').hidden = true; $('preview').innerHTML = ''; $('file').value = ''; }
/**
 * Ghi vào Năng lực công ty: ba con số chung (`general`) và hai danh sách nhân sự, thiết bị của tệp (`crew`). Đọc lại bản đang lưu ngay trước khi ghi.
 * @returns {Promise<string>} câu báo nối vào sau câu "Đã nạp…"
 */
async function saveCapability(general, crew) {
  if (!general && !crew) return '';
  const state = await send('GET_STATE').catch(() => null), current = normalizeCapability(state?.settings?.capability || {});
  const people = crew?.people ? mergePeople(current.people, crew.people.items) : null, machines = crew?.machines ? mergeMachines(current.machines, crew.machines.items) : null;
  const saved = await send('UPDATE_SETTINGS', { capability: normalizeCapability({ ...current, ...(general || {}), ...(people ? { people: people.list } : {}), ...(machines ? { machines: machines.list } : {}) }) }).catch(() => null);
  if (!saved?.ok) return ` Chưa cập nhật được trang Năng lực công ty${saved?.message ? `: ${saved.message}` : '.'}`;
  const told = (got, unit) => (got ? ` ${unit}: thêm ${vn(got.added)}${got.updated ? `, cập nhật ${vn(got.updated)}` : ''}${got.same ? `, ${vn(got.same)} đã có sẵn` : ''}.` : '');
  return ` Đã cập nhật trang Năng lực công ty.${told(people, 'Nhân sự')}${told(machines, 'Thiết bị')}`;
}
function open(got, source) {
  if (!got.ok) { closePreview(); say(got.message, 'error'); return; }
  say(''); SHEETS = got.sheets; UNIT = 0; SOURCE = source; showPreview();
}
$('pick').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const file = $('file').files?.[0]; if (!file) return;
  if (file.size > FILE_MAX) { say(`Tệp “${file.name}” nặng ${(file.size / 1048576).toFixed(1).replace('.', ',')} MB, phần mềm chỉ đọc tệp tới 8 MB. Bảng kê hợp đồng chỉ vài chục KB: chép riêng bảng đó sang một tệp mới rồi nạp.`, 'error'); $('file').value = ''; return; }
  try { open(readTableFile(new Uint8Array(await file.arrayBuffer()), file.name), `tệp “${file.name}”`); } catch (error) { say(`Không đọc được tệp “${file.name}”: ${error?.message || error}`, 'error'); }
});
$('read-paste').addEventListener('click', () => { const text = $('paste').value; if (!text.trim()) { say('Chưa dán gì. Trong Excel bôi đen các dòng, kể cả dòng tiêu đề, chép rồi dán vào ô.', 'error'); return; } open(readCsv(text), 'phần vừa dán'); });
$('preview').addEventListener('change', (event) => { if (event.target.id === 'unit') { UNIT = Number(event.target.value) || 0; showPreview(); } });
$('preview').addEventListener('click', async (event) => {
  const how = event.target.closest('[data-take]')?.dataset.take; if (!how) return;
  if (how === 'bo') { closePreview(); return; }
  if (how === 'thay') { $('replace-ask').hidden = false; $('replace-ask').scrollIntoView({ block: 'nearest' }); return; }
  if (how === 'thoi') { $('replace-ask').hidden = true; return; }
  const general = $('take-general')?.checked ? PARSED.general : null, crew = how === 'nhan-su' || $('take-crew')?.checked ? CREW : null, buttons = [...$('preview').querySelectorAll('button')]; buttons.forEach((button) => { button.disabled = true; });
  if (how === 'nhan-su') {   // tệp chỉ có nhân sự, thiết bị
    const told = await saveCapability(null, crew); if (/^ Chưa cập nhật/.test(told)) { buttons.forEach((button) => { button.disabled = false; }); say(told.trim(), 'error'); return; }
    closePreview(); $('paste').value = ''; say(told.trim()); await refresh(); return;
  }
  const reply = await send('IMPORT_CONTRACTS', { contracts: PARSED.contracts, mode: how === 'thay-chac' ? 'thay' : 'them' }).catch((error) => ({ ok: false, message: String(error?.message || error) }));
  if (!reply?.ok) { buttons.forEach((button) => { button.disabled = false; }); say(reply?.message || 'Chưa nạp được.', 'error'); return; }
  const extra = await saveCapability(general, crew);
  closePreview(); $('paste').value = '';
  say(`Đã nạp: thêm ${vn(reply.added)} hợp đồng${reply.updated ? `, cập nhật ${vn(reply.updated)}` : ''}${reply.same ? `, ${vn(reply.same)} hợp đồng đã có sẵn và không đổi` : ''}${reply.removed ? `, xoá ${vn(reply.removed)} hợp đồng không có trong tệp` : ''}${reply.dropped ? `. Vượt ${vn(CONTRACTS_MAX)} hợp đồng nên bỏ ${vn(reply.dropped)} hợp đồng cuối` : ''}. Danh sách hiện có ${vn(reply.total)} hợp đồng.${extra}`);
  await refresh();
});
$('template').addEventListener('click', async () => { const reply = await send('EXPORT_CONTRACTS_XLSX', { template: true }).catch((error) => ({ ok: false, message: String(error?.message || error) })); say(reply?.ok ? 'Đã tạo tệp mẫu Mau-ke-khai-nang-luc.xlsx. Điền trang “Hợp đồng tương tự”, lưu lại rồi bấm Chọn tệp Excel để nạp. Hai trang “Nhân sự chủ chốt” và “Thiết bị thi công” nằm cùng tệp: điền thêm thì phần mềm so được cả nhân sự, thiết bị mà Chương III đòi.' : reply?.message || 'Chưa tạo được tệp mẫu.', reply?.ok ? 'ok' : 'error'); });
$('export').addEventListener('click', async () => { const reply = await send('EXPORT_CONTRACTS_XLSX', {}).catch((error) => ({ ok: false, message: String(error?.message || error) })); say(reply?.ok ? `Đã xuất ${vn(reply.count)} hợp đồng${reply.people || reply.machines ? `, ${vn(reply.people)} nhân sự và ${vn(reply.machines)} dòng thiết bị` : ''} ra Excel. Sửa trong tệp rồi nạp lại được: hợp đồng trùng tên và số hợp đồng sẽ được cập nhật.` : reply?.message || 'Chưa xuất được.', reply?.ok ? 'ok' : 'error'); });

/* ------------------------------------------------------------------ gõ tay một hợp đồng --- */
$('parse').onclick = async () => {
  const r = await send('PARSE_HSMT', { text: $('hsmt').value });
  if (!r?.ok) { $('hsmt-out').textContent = r?.message || 'Không đọc được văn bản.'; return; }
  const labels = { similar: 'HĐ tương tự', staff: 'nhân sự', equip: 'thiết bị', finance: 'tài chính' };
  const found = Object.keys(labels).filter((key) => r.hits?.[key]).map((key) => labels[key]);
  $('hsmt-out').textContent = (found.length ? `Văn bản có nhắc: ${found.join(', ')}.` : 'Chưa nhận diện được các mục bằng từ khóa.') + ' Đây chỉ là mục được nhắc, không xác nhận công ty đáp ứng. Các lựa chọn tự rà soát giữ nguyên.';
};
const TEXT_FIELDS = ['name', 'price', 'year', 'province', 'windowYears', 'owner', 'contractNo', 'works', 'note', 'ownValue', 'signedDate', 'doneDate'];
function fillForm(c) {
  $('id').value = c?.id || '';
  for (const key of TEXT_FIELDS) $(key).value = c?.[key] || '';
  $('workType').value = c?.workType && WORK_TYPES.some((one) => one.value === c.workType) ? c.workType : WORK_TYPES[0].value; $('grade').value = c?.grade || ''; $('role').value = c?.role || ''; $('ongoing').checked = Boolean(c?.ongoing);
  for (const gate of ['similar', 'staff', 'equip', 'finance']) $(`g-${gate}`).value = ['dat', 'thieu'].includes(c?.gates?.[gate]) ? c.gates[gate] : 'chua';
  $('save').textContent = c ? 'Lưu thay đổi' : 'Lưu hợp đồng'; paintRole(); paintOngoing();
  for (const id of ['price', 'ownValue']) $(id).dispatchEvent(new Event('input', { bubbles: true }));
}
$('reset').onclick = () => fillForm(null);
/** Ô tiền gõ kiểu nào cũng nhận: 38400000000, 38.400.000.000, "38,4 tỷ". Không đọc được thì NaN. */
const amountOf = (id) => { const got = moneyOf($(id).value.trim(), 1); return got.bad ? NaN : got.value; };
$('save').onclick = async () => {
  const joint = $('role').value === 'lien-danh', price = amountOf('price'), own = joint ? amountOf('ownValue') : 0;
  if (Number.isNaN(price) || Number.isNaN(own)) { say(`Không đọc được số tiền ở ô ${Number.isNaN(price) ? 'Giá hợp đồng' : 'Phần công ty mình làm'}. Ghi đủ số đồng, ví dụ 38400000000, hoặc “38,4 tỷ”.`, 'error'); return; }
  if (own && price && own >= price) { say('Phần công ty mình làm phải nhỏ hơn giá hợp đồng. Làm cả hợp đồng thì chọn vai trò Nhà thầu độc lập.', 'error'); return; }
  const r = await send('SAVE_CONTRACT', {
    ...($('id').value ? { id: $('id').value, tenderKey: STATE.pastContracts.find((one) => one.id === $('id').value)?.tenderKey } : {}),
    name: $('name').value, workType: $('workType').value, price,
    year: $('year').value, province: $('province').value, windowYears: $('windowYears').value,
    owner: $('owner').value, contractNo: $('contractNo').value, works: $('works').value, note: $('note').value, grade: $('grade').value, role: $('role').value,
    ownValue: own, signedDate: $('signedDate').value, doneDate: $('ongoing').checked ? '' : $('doneDate').value, ongoing: $('ongoing').checked,
    gates: {
      similar: $('g-similar').value,
      staff: $('g-staff').value,
      equip: $('g-equip').value,
      finance: $('g-finance').value
    }
  });
  say(r.ok ? 'Đã lưu.' : (r.message || 'Lỗi'), r.ok ? 'ok' : 'error');
  if (r.ok) { fillForm(null); $('hsmt').value = ''; $('hsmt-out').textContent = ''; await refresh(); }
};

$('list').onclick = async (e) => {
  const edit = e.target.closest('[data-edit]');
  if (edit) { const c = STATE.pastContracts.find((one) => one.id === edit.dataset.edit); if (c) { fillForm(c); $('manual').open = true; $('manual').scrollIntoView({ block: 'start' }); $('name').focus({ preventScroll: true }); } return; }
  const b = e.target.closest('[data-del]');
  if (!b) return;
  await send('DELETE_CONTRACT', { id: b.dataset.del });
  refresh();
};

fillForm(null);
refresh();
