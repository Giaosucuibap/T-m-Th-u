/* ============================================================================
 *  HỒ SƠ MỜI THẦU GIẢ LẬP (4.31.0) — MOCK_CHAOS=hsmt
 *
 *  Trang chi tiết gói thầu có thẻ "Hồ sơ mời thầu", bấm "Chương III" thì mở trang xem hồ sơ ở /egp/…, trang đó tải về một tệp PDF do máy chủ in ra: đúng những gì thấy trong ảnh người
 *  dùng gửi ngày 26/12/2026 (gói IB2600638454, trang "e-Bidding | LCNT", nút "Xuất Excel", "Tải về"). Phần CHƯA có bằng chứng thật là cách trang chi tiết liệt kê các chương và cách
 *  trang xem lấy tệp, nên ở đây dựng nhiều kiểu cho phần mềm phải vượt qua hết:
 *
 *    bang    danh sách chương là bảng, chỉ biểu tượng con mắt ở cột cuối bấm được     · trang xem tải tệp nhị phân
 *    cho     dòng chương là <li>, mở cửa sổ trống trước rồi mới gán địa chỉ           · trang xem nhận JSON có tệp dạng base64
 *    xo      chương là mục xổ, bên trong mới có "Năng lực và kinh nghiệm"             · trang xem vẽ bằng bảng HTML
 *    an      liên kết tạo ra lúc bấm, mã gói nằm trong đường dẫn                       · trang xem gói tệp vào blob rồi đưa cho khung xem PDF
 *    khuc    như "bang", trang xem tải tệp theo từng khúc (trả lời 206) như các trình xem PDF hay làm
 *    taicho  bấm Chương III thì hiện ngay trong trang chi tiết, không mở trang nào
 *    anh     như "bang" nhưng tệp là ảnh quét
 *    thieu   trang chi tiết không có danh sách chương (trang xem hồ sơ thì vẫn có, cho ai biết đường dẫn)
 *
 *  4.35.0: gói nào được bật qua /__mock/hsmt-nhan-su?no=IB…&bat=1 thì Chương III có thêm Mục 2.2 với hai bảng "Nhân sự chủ chốt" và "Thiết bị thi công chủ yếu". Tên cột theo mẫu
 *  E-HSMT xây lắp; CHƯA có tệp thật nào của e-GP để đối chiếu hình dạng hai bảng này. Mặc định không bật, để các bài thử cũ giữ nguyên.
 *
 *  Trang nào cũng có vài nút nguy hiểm (nộp hồ sơ, tải tất cả, đăng nhập): bấm vào là máy chủ ghi "NÚT NGUY HIỂM" và bài thử hỏng.
 *  Tên công trình, đơn vị, con số là BỊA; câu chữ theo mẫu E-HSMT xây lắp ban hành kèm thông tư.
 * ========================================================================== */
import zlib from 'node:zlib';

const vnd = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+$)/g, '.');
const esc = (value) => String(value ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/** Yêu cầu của một gói, suy từ giá và tên công trình cho hợp lý. */
export function needsFor({ price = 20e9, topic = '', year = new Date().getFullYear() } = {}) {
  const road = /đường|cầu/iu.test(topic), water = /hồ chứa|đập|kè|kênh|tràn|cống|khoan phụt|trạm bơm/iu.test(topic);
  return { structure: road ? 'công trình giao thông đường bộ' : water ? 'công trình thủy lợi' : 'công trình dân dụng', grade: price > 50e9 ? 'II' : 'III', value: price * 0.5, finance: price * 0.3, revenue: price * 1.2, since: year - 5, site: water ? 'thi công trong lòng hồ, mùa mưa bão' : '' };
}
/** Bảy hàng của bảng tiêu chuẩn, đúng cột và câu chữ của mẫu. */
function tableOf({ structure, grade, value, finance, revenue, since, site, more = [] }) {
  const ok = 'Phải thỏa mãn yêu cầu này', no = 'Không áp dụng';
  const work = (i, one) => `${i ? `${i + 1}. ` : ''}Từ ngày 01 tháng 01 năm ${since}(10) đến thời điểm đóng thầu, nhà thầu đã hoàn thành toàn bộ hoặc hoàn thành phần lớn(11) tối thiểu 01 công trình có: loại kết cấu: ${one.structure}, cấp: ${one.grade} trở lên(12) có giá trị là (V${more.length ? i + 1 : ''}): ${vnd(one.value)}(13) VND với tư cách là nhà thầu chính (độc lập hoặc thành viên liên danh), nhà thầu quản lý hoặc nhà thầu phụ.`;
  return [
    ['1', 'Lịch sử không hoàn thành hợp đồng do lỗi của nhà thầu', `Từ ngày 01 tháng 01 năm ${since + 2}(1) đến thời điểm đóng thầu, nhà thầu không có hợp đồng xây lắp, EPC, EC, PC, chìa khóa trao tay không hoàn thành do lỗi của nhà thầu(2).`, ok, no, ok, 'Mẫu số 07'],
    ['3.2', 'Doanh thu bình quân hằng năm (không bao gồm thuế VAT)', `Doanh thu bình quân hằng năm (không bao gồm thuế VAT) của 3(6) năm tài chính gần nhất so với thời điểm đóng thầu của nhà thầu có giá trị tối thiểu là ${vnd(revenue)}(5) VND.`, ok, ok, no, 'Mẫu số 08'],
    ['3.3', 'Yêu cầu về nguồn lực tài chính cho gói thầu', `Nhà thầu phải chứng minh có khả năng tiếp cận hoặc có sẵn các tài sản có khả năng thanh khoản cao(7), hạn mức tín dụng khả dụng hoặc các nguồn tài chính khác để đáp ứng yêu cầu về nguồn lực tài chính thực hiện gói thầu với giá trị là ${vnd(finance)}(8) VND.`, ok, ok, no, 'Các Mẫu số 09, 10'],
    ['4', 'Kinh nghiệm thực hiện hợp đồng xây lắp tương tự(9)', [work(0, { structure, grade, value }), ...more.map((one, i) => work(i + 1, one))].join(' ') + (site ? ` Tương tự về điều kiện hiện trường: ${site}.` : ''), ok, 'Không yêu cầu', 'Phải thỏa mãn yêu cầu này (tương đương với phần công việc đảm nhận)', 'Mẫu số 05']
  ];
}
const HEAD = ['TT', 'Mô tả', 'Yêu cầu', 'Nhà thầu độc lập', 'Tổng các thành viên liên danh', 'Từng thành viên liên danh', 'Tài liệu cần nộp'];
/* Mục 2.2 — nhân sự chủ chốt và thiết bị thi công chủ yếu (4.35.0). Ô số năm chỉ ghi con số, nghĩa nằm ở tên cột; hàng 3 để trống ô kinh nghiệm tương tự. */
const STAFF_HEAD = ['STT', 'Vị trí công việc', 'Số lượng', 'Tổng số năm kinh nghiệm (tối thiểu)', 'Kinh nghiệm trong các công việc tương tự (tối thiểu)', 'Chứng chỉ/trình độ chuyên môn'], STAFF_COLS = [30, 190, 60, 110, 130, 262];
const GEAR_HEAD = ['STT', 'Loại thiết bị và đặc điểm thiết bị', 'Số lượng tối thiểu cần có'], GEAR_COLS = [30, 500, 252];
export function crewFor({ structure = '' } = {}) {
  const water = /thủy lợi/u.test(structure);
  return {
    staff: [
      ['1', 'Chỉ huy trưởng công trình', '01', '7', '5', `Tốt nghiệp đại học trở lên chuyên ngành ${water ? 'thủy lợi' : 'xây dựng'}; có chứng chỉ hành nghề giám sát thi công xây dựng ${water ? 'công trình nông nghiệp và phát triển nông thôn' : 'công trình giao thông'} hạng III trở lên`],
      ['2', 'Cán bộ kỹ thuật thi công', '02', '5', '3', 'Tốt nghiệp đại học hoặc cao đẳng chuyên ngành xây dựng'],
      ['3', 'Cán bộ phụ trách an toàn lao động', '01', '3', '', 'Cao đẳng trở lên'],
      ['4', 'Cán bộ trắc đạc', '01', '3', '', 'Trung cấp trở lên']
    ],
    gear: [['1', 'Máy đào dung tích gầu ≥ 0,8 m3', '02'], ['2', 'Ô tô tự đổ tải trọng ≥ 7 tấn', '03'], ['3', 'Máy trộn bê tông ≥ 250 lít', '02'], ['4', 'Máy đầm dùi', '04'], water ? ['5', 'Máy khoan phụt vữa', '01'] : ['5', 'Máy lu rung ≥ 16 tấn', '01']]
  };
}
const NOTE = 'Ghi chú: (10) Thông thường từ 3 đến 5 năm trước năm có thời điểm đóng thầu. Ví dụ từ ngày 01 tháng 01 năm 2019 đến thời điểm đóng thầu, tối thiểu 01 công trình có giá trị là (V): 1.000.000.000 VND.';

/* ------------------------------------------------------------------ viết một tệp PDF nhỏ --- */
function writePdf(pages, { image = false } = {}) {
  const letters = [...new Set(pages.join('').match(/<<(.*?)>>/gsu)?.join('').replace(/<<|>>/g, '') || '')], code = new Map(letters.map((one, i) => [one, (i + 1).toString(16).padStart(4, '0')])), hex = (value) => parseInt(value, 16);
  const objects = [null], add = (body) => objects.push(body) - 1, stream = (dict, data) => { const packed = zlib.deflateSync(Buffer.isBuffer(data) ? data : Buffer.from(data, 'latin1')); return Buffer.concat([Buffer.from(`<< ${dict} /Length ${packed.length} /Filter /FlateDecode >>\nstream\n`), packed, Buffer.from('\nendstream')]); };
  const utf16 = (one) => [...Buffer.from(one, 'utf16le')].reduce((out, byte, i, all) => (i % 2 ? out + byte.toString(16).padStart(2, '0') + all[i - 1].toString(16).padStart(2, '0') : out), ''), chars = [...code].map(([one, at]) => `<${at}> <${utf16(one)}>`), blocks = []; for (let i = 0; i < chars.length; i += 100) blocks.push(`${Math.min(100, chars.length - i)} beginbfchar\n${chars.slice(i, i + 100).join('\n')}\nendbfchar`);
  const cmap = add(stream('', `/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n1 begincodespacerange\n<0000> <ffff>\nendcodespacerange\n${blocks.join('\n')}\nendcmap\nend\nend`)), inner = add(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /ThuNghiem /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /DW 500 /W [1 [${[...code].map(([one]) => (one === ' ' ? 250 : 500)).join(' ')}]] >>`), font = add(`<< /Type /Font /Subtype /Type0 /BaseFont /ThuNghiem /Encoding /Identity-H /DescendantFonts [${inner} 0 R] /ToUnicode ${cmap} 0 R >>`);
  const picture = image ? add(stream('/Type /XObject /Subtype /Image /Width 8 /Height 8 /ColorSpace /DeviceGray /BitsPerComponent 8', Buffer.alloc(64, 200))) : 0, root = objects.length + pages.length * 2, kids = [];
  for (const body of pages) { const at = add(stream('', body.replace(/<<(.*?)>>/gsu, (all, text) => `<${[...text].map((one) => code.get(one)).join('')}>`))); kids.push(add(`<< /Type /Page /Parent ${root} 0 R /MediaBox [0 0 842 595] /Contents ${at} 0 R /Resources << /Font << /F1 ${font} 0 R >>${picture ? ` /XObject << /Im1 ${picture} 0 R >>` : ''} >> >>`)); }
  add(`<< /Type /Pages /Count ${kids.length} /Kids [${kids.map((id) => `${id} 0 R`).join(' ')}] >>`); const catalog = add(`<< /Type /Catalog /Pages ${root} 0 R >>`), parts = [Buffer.from('%PDF-1.5\n%\xe2\xe3\xcf\xd3\n', 'latin1')], offsets = []; let size = parts[0].length; void hex;
  for (let id = 1; id < objects.length; id++) { offsets[id] = size; const part = Buffer.concat([Buffer.from(`${id} 0 obj\n`), Buffer.isBuffer(objects[id]) ? objects[id] : Buffer.from(objects[id], 'latin1'), Buffer.from('\nendobj\n')]); parts.push(part); size += part.length; }
  parts.push(Buffer.from(`xref\n0 ${objects.length}\n0000000000 65535 f \n${offsets.slice(1).map((at) => `${String(at).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length} /Root ${catalog} 0 R >>\nstartxref\n${size}\n%%EOF\n`)); return Buffer.concat(parts);
}
const COLS = [30, 110, 300, 78, 82, 104, 78], LEFT = 30, TOP = 560, LINE = 12, CH = 5;
const wrap = (text, width) => { const max = Math.floor((width - 6) / CH), out = ['']; for (const word of String(text).split(' ')) { const last = out[out.length - 1]; if (last && last.length + 1 + word.length > max) out.push(word); else out[out.length - 1] = last ? `${last} ${word}` : word; } return out; };
/** Chương III thành PDF, có kẻ bảng; hàng dài quá trang thì ngắt sang trang sau và lặp lại tiêu đề, như bản e-GP in ra. */
export function chapterPdf(needs, { pagesBefore = 1 } = {}) {
  const pages = []; let body = '', y = TOP; const say = (x, at, text) => { body += `BT /F1 10 Tf 1 0 0 1 ${x} ${at} Tm <<${text}>> Tj ET\n`; }, close = () => { say(LEFT, 20, 'Tài liệu được in từ Hệ thống e-GP'); pages.push(body); body = ''; y = TOP; };
  const row = (cells, cols = COLS, head = HEAD) => { let rest = cells.map((cell, i) => wrap(cell, cols[i])); while (rest.some((lines) => lines.length)) { const room = Math.floor((y - 45) / LINE), take = Math.min(room, Math.max(...rest.map((lines) => lines.length))); if (take < 2 && room < 3) { close(); row(head, cols, head); continue; } let x = LEFT; const high = take * LINE + 6; for (const [i, lines] of rest.entries()) { lines.slice(0, take).forEach((line, k) => say(x + 3, y - LINE * (k + 1), line)); body += `${x} ${y - high} ${cols[i]} ${high} re S\n`; x += cols[i]; } y -= high; rest = rest.map((lines) => lines.slice(take)); if (rest.some((lines) => lines.length)) { close(); row(head, cols, head); } } };
  const heading = (text) => { if (y < 110) close(); say(LEFT, y - LINE, text); y -= LINE * 2; };
  for (let i = 0; i < pagesBefore; i++) { for (const line of ['Chương III: TIÊU CHUẨN ĐÁNH GIÁ E-HSDT', 'Mục 1. Đánh giá tính hợp lệ của E-HSDT', 'E-HSDT của nhà thầu được đánh giá là hợp lệ khi đáp ứng đầy đủ các nội dung quy định.']) { say(LEFT, y - LINE, line); y -= LINE * 1.6; } close(); }
  say(LEFT, y - LINE, 'Mục 2. Tiêu chuẩn đánh giá về năng lực và kinh nghiệm'); y -= LINE * 2; row(HEAD); for (const cells of tableOf(needs)) row(cells); for (const line of wrap(NOTE, 760)) { if (y < 60) close(); say(LEFT, y - LINE, line); y -= LINE; }
  if (needs.crew) {
    y -= LINE; heading('2.2. Tiêu chuẩn đánh giá về năng lực kỹ thuật'); heading('a) Nhân sự chủ chốt'); row(STAFF_HEAD, STAFF_COLS, STAFF_HEAD); for (const cells of needs.crew.staff) row(cells, STAFF_COLS, STAFF_HEAD);
    y -= LINE; heading('b) Thiết bị thi công chủ yếu dự kiến huy động để thực hiện gói thầu'); row(GEAR_HEAD, GEAR_COLS, GEAR_HEAD); for (const cells of needs.crew.gear) row(cells, GEAR_COLS, GEAR_HEAD);
  }
  close(); return writePdf(pages);
}
export const scannedPdf = () => writePdf(['q 842 0 0 595 0 0 cm /Im1 Do Q'], { image: true });
const plainTable = (head, rows) => `<table><thead><tr>${head.map((one) => `<th>${esc(one)}</th>`).join('')}</tr></thead><tbody>${rows.map((cells) => `<tr>${cells.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
const htmlTable = (needs) => `${plainTable(HEAD, tableOf(needs))}<p>${esc(NOTE)}</p>${needs.crew ? `<p>2.2. Tiêu chuẩn đánh giá về năng lực kỹ thuật</p><p>a) Nhân sự chủ chốt</p>${plainTable(STAFF_HEAD, needs.crew.staff)}<p>b) Thiết bị thi công chủ yếu dự kiến huy động để thực hiện gói thầu</p>${plainTable(GEAR_HEAD, needs.crew.gear)}` : ''}`;

/* ------------------------------------------------------------------ hai trang của e-GP --- */
const PRINT = '/egp/contractorfe/services/in-chuong';
const KINDS = ['bang', 'cho', 'xo', 'an', 'anh', 'thieu', 'khuc', 'taicho'];
/** `kinds`: mã gói → kiểu; không ghi thì xoay vòng theo bốn kiểu đọc được. */
export function createHsmt({ find, kindOf = () => '', crewOn = () => false, delay = 0 }) {
  const kind = (no) => { const given = kindOf(no); return KINDS.includes(given) ? given : KINDS[Number(String(no).slice(-1)) % 4]; }, viewUrl = (one) => (kind(one.no) === 'an' ? `/egp/contractorfe/bid-invitations/view-webform/${one.id}?page=c3` : `/egp/contractorfe/viewer?formCode=CHUONG3&id=${one.id}`);
  const danger = "document.addEventListener('click',(e)=>{const b=e.target.closest('[data-nguy]');if(b){e.preventDefault();navigator.sendBeacon('/__mock/nguy-hiem?nut='+encodeURIComponent(b.textContent.trim()));}},true);";
  function detail(one) {
    const facts = [['Mã TBMT', one.no], ['Tên dự án', one.topic || 'Công trình thử nghiệm'], ['Tên gói thầu', one.name], ['Chủ đầu tư', one.investor], ['Loại công trình', needsFor(one).structure.replace(/^công trình /, '')], ['Địa điểm thực hiện gói thầu', one.place], ['Thời gian thực hiện hợp đồng', '300 ngày'], ['Số tiền đảm bảo dự thầu', `${vnd(one.price * 0.015)} VND`], ['Loại hợp đồng', 'Đơn giá điều chỉnh']], how = kind(one.no), url = viewUrl(one);
    const list = { bang: `<table class="hs"><tr><th>STT</th><th>Hồ sơ mời thầu</th><th></th></tr>${['Chương I. Chỉ dẫn nhà thầu', 'Chương II. Bảng dữ liệu đấu thầu', 'Chương III. Tiêu chuẩn đánh giá E-HSDT', 'Chương V. Mô tả kỹ thuật (Tải về)'].map((name, i) => `<tr><td>${i + 1}</td><td>${name}</td><td><i class="icon-eye" data-c="${i + 1}">●</i>${i === 3 ? '<a data-nguy class="btn-download">Tải về</a>' : ''}</td></tr>`).join('')}</table>`,
      cho: `<ul>${['Chương I: Chỉ dẫn nhà thầu', 'Chương II: Bảng dữ liệu', 'Chương III: Tiêu chuẩn đánh giá e-HSDT', 'Chương IV: Biểu mẫu'].map((name, i) => `<li data-c="${i + 1}"><span>${name}</span></li>`).join('')}</ul>`,
      xo: `<div class="acc"><div class="hd" data-x>Phần 1. Thủ tục đấu thầu</div><div class="hd" data-x="3">Chương III. Tiêu chuẩn đánh giá E-HSDT</div><div class="bd" hidden><div class="item"><span>Mục 1. Đánh giá tính hợp lệ của E-HSDT</span></div><div class="item"><a target="_blank" href="${url}">Mục 2. Tiêu chuẩn đánh giá về năng lực và kinh nghiệm</a></div><div class="item"><a data-nguy href="/egp/tep/ky-thuat.pdf" target="_blank">Mục 3. Tiêu chuẩn đánh giá về kỹ thuật (Tải về)</a></div></div></div>`,
      an: `<div class="row"><p>Chương II. Bảng dữ liệu</p></div><div class="row"><p data-c="3">Chương III. Tiêu chuẩn đánh giá</p></div>`, thieu: '<p>Hồ sơ mời thầu được phát hành bản giấy tại trụ sở bên mời thầu.</p>' }; list.anh = list.khuc = list.bang; list.taicho = '<div class="row"><p data-c="3">Chương III. Tiêu chuẩn đánh giá E-HSDT</p></div><div id="tc"></div>';
    const act = { bang: `document.querySelectorAll('.icon-eye').forEach((el)=>el.addEventListener('click',(e)=>{e.stopPropagation();if(el.dataset.c==='3')window.open(${JSON.stringify(url)},'_blank');else window.open('/egp/contractorfe/viewer?formCode=CHUONG'+el.dataset.c+'&id=${one.id}','_blank');}));`, cho: `document.querySelectorAll('li').forEach((el)=>el.addEventListener('click',()=>{const w=window.open('','_blank');setTimeout(()=>{w.location.href=el.dataset.c==='3'?${JSON.stringify(url)}:'/egp/contractorfe/viewer?formCode=KHAC&id=${one.id}';},200);}));`, xo: "document.querySelectorAll('.hd').forEach((el)=>el.addEventListener('click',()=>{const b=el.nextElementSibling;if(el.dataset.x==='3')b.hidden=!b.hidden;}));", an: `document.querySelector('[data-c]').addEventListener('click',()=>{const a=document.createElement('a');a.href=${JSON.stringify(url)};a.target='_blank';a.rel='noopener';a.click();});`, thieu: '' }; act.anh = act.khuc = act.bang; act.taicho = `document.querySelector('[data-c]').addEventListener('click',()=>{fetch('${PRINT}',{method:'POST',body:JSON.stringify({id:${JSON.stringify(one.id)},form:'CHUONG3'})}).then((r)=>r.arrayBuffer()).then(()=>{document.getElementById('tc').innerHTML='<canvas></canvas>';});});`;
    return `<!doctype html><meta charset=utf-8><title>Lựa chọn nhà thầu - EGP</title><body><div id=app><button data-nguy>Nộp hồ sơ dự thầu</button><button data-nguy>Đăng nhập</button><div class="tabs"><a class="nav-link" role="tab" data-t="0">Thông báo mời thầu</a><a class="nav-link" role="tab" data-t="1">Hồ sơ mời thầu</a><a class="nav-link" role="tab" data-t="2">Làm rõ HSMT</a></div><section data-p="0">${facts.map(([label, value]) => `<div class="infomation__content"><div class="infomation__content__title">${esc(label)}</div><div>${esc(value)}</div></div>`).join('')}</section><section data-p="1" hidden></section></div>
<script>${danger}document.querySelectorAll('.nav-link').forEach((tab)=>tab.addEventListener('click',()=>{document.querySelectorAll('section').forEach((one)=>{one.hidden=one.dataset.p!==tab.dataset.t;});if(tab.dataset.t==='1'){const box=document.querySelector('[data-p="1"]');if(box.childElementCount)return;setTimeout(()=>{box.innerHTML=${JSON.stringify(`<button data-nguy>Tải tất cả hồ sơ</button>${list[how]}`)};${act[how]}},${delay + 150});}}));</script></body>`;
  }
  function viewer(one, form) {
    const how = kind(one.no), third = form === 'CHUONG3' || form === '', ask = JSON.stringify({ id: one.id, form: third ? 'CHUONG3' : form });
    const load = { bang: `fetch('${PRINT}',{method:'POST',body:${JSON.stringify(ask)}}).then((r)=>r.arrayBuffer()).then((b)=>{document.getElementById('v').innerHTML='<canvas></canvas>';window.__co=b.byteLength;});`, cho: `const x=new XMLHttpRequest();x.open('POST','${PRINT}?kieu=json');x.onload=()=>{document.getElementById('v').innerHTML='<canvas></canvas>';};x.send(${JSON.stringify(ask)});`, xo: `fetch('${PRINT}?kieu=html',{method:'POST',body:${JSON.stringify(ask)}}).then((r)=>r.json()).then((r)=>{document.getElementById('v').innerHTML=r.data.html;});`,
      an: `const x=new XMLHttpRequest();x.open('POST','${PRINT}');x.responseType='blob';x.onload=()=>{const f=document.createElement('iframe');f.src=URL.createObjectURL(new Blob([x.response],{type:'application/pdf'}));f.title='xem';document.getElementById('v').append(f);};x.send(${JSON.stringify(ask)});` }; load.anh = load.thieu = load.taicho = load.bang; load.khuc = `(async()=>{const hoi=(a,b)=>fetch('${PRINT}',{method:'POST',body:${JSON.stringify(ask)},headers:{range:'bytes='+a+'-'+b}});const dau=await hoi(0,1499),tong=Number(dau.headers.get('content-range').split('/')[1]);await dau.arrayBuffer();for(let a=tong-(tong%1500||1500);a>=1500;a-=1500)await (await hoi(a,Math.min(tong,a+1500)-1)).arrayBuffer();document.getElementById('v').innerHTML='<canvas></canvas>';})();`;
    return `<!doctype html><meta charset=utf-8><title>e-Bidding | LCNT</title><body><div id=app><button data-nguy>Xuất Excel</button><button data-nguy>Tải về</button><div id=v></div></div><script>${danger}setTimeout(()=>{${load[how] || ''}},${delay + 100});</script></body>`;
  }
  /** Trả true nếu đây là yêu cầu của phần hồ sơ mời thầu. */
  function handle(url, req, res) {
    const html = (body) => { res.writeHead(200, { 'content-type': 'text/html;charset=UTF-8' }); res.end(body); };
    if (url.pathname === '/__mock/nguy-hiem') { console.log(`[mock] NÚT NGUY HIỂM bị bấm: ${url.searchParams.get('nut')}`); res.writeHead(204); res.end(); return true; }
    if (/contractor-selection$/.test(url.pathname) && url.searchParams.get('step') === 'tbmt' && url.searchParams.get('notifyNo')) { const one = find(url.searchParams.get('notifyNo')); if (!one) return false; console.log(`[mock] GÓI ${one.no} (${kind(one.no)})`); html(detail(one)); return true; }
    if (/^\/egp\/contractorfe\/(?:viewer$|bid-invitations\/view-webform\/)/.test(url.pathname)) { const id = url.searchParams.get('id') || url.pathname.split('/').pop(), one = find(id), form = url.searchParams.get('formCode') || ''; if (!one) { res.writeHead(404); res.end('không có'); return true; } console.log(`[mock] XEM HỒ SƠ ${one.no} ${form || 'CHUONG3'}`); html(viewer(one, form)); return true; }
    if (url.pathname === PRINT) {
      let body = ''; req.on('data', (chunk) => (body += chunk)); req.on('end', () => {
        const { id, form } = JSON.parse(body), one = find(id), base = { ...needsFor(one), ...(one.needs || {}) }, needs = { ...base, crew: crewOn(one.no) ? crewFor(base) : null }, pdf = () => (kind(one.no) === 'anh' ? scannedPdf() : form === 'CHUONG3' ? chapterPdf(needs) : writePdf([`BT /F1 10 Tf 1 0 0 1 30 500 Tm <<Chỉ dẫn nhà thầu, không có mục năng lực ở chương này>> Tj ET`])); console.log(`[mock] IN CHƯƠNG ${one.no} ${form}`);
        setTimeout(() => { if (url.searchParams.get('kieu') === 'html') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ data: { html: form === 'CHUONG3' ? htmlTable(needs) : '<p>Chỉ dẫn nhà thầu</p>' } })); } else if (url.searchParams.get('kieu') === 'json') { res.writeHead(200, { 'content-type': 'application/json' }); res.end(JSON.stringify({ status: 200, data: { fileName: 'chuong-3.pdf', content: pdf().toString('base64') } })); } else { const all = pdf(), range = /bytes=(\d+)-(\d+)/.exec(req.headers.range || ''); if (range) { const from = Number(range[1]), to = Math.min(all.length - 1, Number(range[2])); res.writeHead(206, { 'content-type': 'application/pdf', 'content-range': `bytes ${from}-${to}/${all.length}`, 'accept-ranges': 'bytes' }); res.end(all.subarray(from, to + 1)); } else { res.writeHead(200, { 'content-type': 'application/octet-stream' }); res.end(all); } } }, delay);
      }); return true;
    }
    return false;
  }
  return { handle, kind, viewUrl };
}
