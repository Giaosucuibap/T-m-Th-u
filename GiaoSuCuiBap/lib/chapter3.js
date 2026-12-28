/* ============================================================================
 *  YÊU CẦU NĂNG LỰC, KINH NGHIỆM TRONG CHƯƠNG III CỦA E-HSMT (4.31.0)
 *
 *  Yêu cầu của người dùng (26/12/2026, kèm ảnh gói IB2600638454): tìm gói thầu xong phải thấy ngay Chương III đòi hợp đồng tương tự thế nào, gói này là công trình gì, để quyết định
 *  có dự hay không mà không phải mở trang gói thầu trên e-GP.
 *
 *  Nhận chữ đã đọc được (từ PDF: lib/pdf-text.js, từ trang web, hoặc do người dùng dán) → dữ liệu có cấu trúc, mỗi mục kèm CÂU TRÍCH nguyên văn để đối chiếu. Bám theo câu chữ của
 *  mẫu E-HSMT xây lắp (Mẫu số 3A, 3B): "Từ ngày … đến thời điểm đóng thầu, nhà thầu đã hoàn thành … tối thiểu 01 công trình có: loại kết cấu: …, cấp: … có giá trị là (V): … VND".
 *
 *  Không tìm thấy mục nào thì mục đó là null và màn hình nói là chưa đọc được. Không suy từ giá gói, không điền số hay gặp.
 *  Tệp thuần tính toán.
 * ========================================================================== */

const fold = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();
/** Bỏ số chú thích "(13)" đứng sau chữ hoặc số, gộp khoảng trắng. Chữ trong PDF hay để dấu phụ rời: ghép lại. */
export function flat(value) {
  return String(value ?? '').normalize('NFC').replace(/[\u00a0\u2000-\u200b\u202f\ufeff]/g, ' ').replace(/([\p{L}\p{N})”"])\s*\((\d{1,2})\)(?!\s*[a-zà-ỹ]*\s*(?:ngày|tháng))/gu, (all, before, n) => (Number(n) >= 1 && Number(n) <= 25 ? before : all)).replace(/\s+/g, ' ').replace(/\s+([.,;:])(?=\s|$)/g, '$1').trim();
}
const cut = (value, max = 900) => { const text = flat(value); return text.length > max ? `${text.slice(0, max - 1)}…` : text; };
/** "27.399.465.000", "27,399,465,000", "27 399 465 000", "27,4 tỷ" → đồng */
export function money(value, unit = '') {
  const raw = String(value ?? '').trim().replace(/\s+/g, ' '), scale = /t[ỷỉy]/iu.test(unit) ? 1e9 : /tri[ệe]u/iu.test(unit) ? 1e6 : 1;
  if (/^\d{1,3}(?:[.,  ]\d{3})+$/.test(raw)) return Number(raw.replace(/[.,  ]/g, '')) * scale; if (/^\d{1,3}(?:\.\d{3})+,\d+$/.test(raw)) return Number(raw.replace(/\./g, '').replace(',', '.')) * scale;
  const n = Number(raw.replace(',', '.')); return Number.isFinite(n) && n > 0 ? n * scale : 0;
}
const NUMBER = '(\\d[\\d.,\\u00a0 ]*\\d|\\d)', UNIT = '(VN[DĐ]|đồng|đ\\b|tỷ|tỉ|triệu)';
const COUNTS = { mot: 1, hai: 2, ba: 3, bon: 4, nam: 5 };
const dateOf = (text) => { const m = text.match(/ngày\s+(\d{1,2})\s+tháng\s+(\d{1,2})\s+năm\s+(\d{4})/iu) || text.match(/ngày\s+(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})/iu); if (!m) return ''; const [, d, mth, y] = m.map(Number); return y > 1999 && y < 2100 && mth >= 1 && mth <= 12 && d >= 1 && d <= 31 ? `${y}-${String(mth).padStart(2, '0')}-${String(d).padStart(2, '0')}` : ''; };

/* ------------------------------------------------------------------ cấp công trình --- */
const GRADE_RANK = { 'đặc biệt': 0, I: 1, II: 2, III: 3, IV: 4, V: 5 }, ARABIC = { 1: 'I', 2: 'II', 3: 'III', 4: 'IV', 5: 'V' };
const GRADE = /[,;(]?\s*(?<![\p{L}])cấp(?:\s+công\s+trình)?\s*:?\s*(đặc\s+biệt|I{1,3}|IV|V|[1-5])(?![\p{L}\p{N}])\s*(trở\s+lên|hoặc\s+cao\s+hơn|trở\s+xuống)?/iu;
function gradeOf(text) {
  const m = text.match(GRADE); if (!m) return null; const raw = m[1].replace(/\s+/g, ' ').toLowerCase(), grade = raw === 'đặc biệt' ? 'đặc biệt' : ARABIC[raw] || raw.toUpperCase();
  return { grade, rank: GRADE_RANK[grade], up: Boolean(m[2]) && !/xuống/iu.test(m[2]), at: m.index, end: m.index + m[0].length };
}

/* ------------------------------------------------------------------ hợp đồng tương tự --- */
const WORK = /tối\s+thiểu\s+(\d{1,3}|một|hai|ba|bốn|năm)\s*(?:\([^)]{0,20}\)\s*)?(công\s+trình|hạng\s+mục(?:\s+công\s+trình)?|hợp\s+đồng)/giu;
/** Tách từng công trình tương tự phải có trong ô "Yêu cầu" của mục Kinh nghiệm thực hiện hợp đồng xây lắp tương tự. */
function similarOf(raw) {
  const text = flat(raw), marks = [...text.matchAll(WORK)], out = [];
  for (const [i, mark] of marks.entries()) {
    const chunk = text.slice(mark.index, marks[i + 1]?.index ?? text.length).split(/\bNgoài ra\b|\bGhi chú\b/u)[0], value = chunk.match(new RegExp(`giá\\s+trị(?:\\s+(?:hợp\\s+đồng|công\\s+trình|tối\\s+thiểu))*\\s*(?:là|:|từ|≥|>=)?\\s*(?:\\(?\\s*V\\s*\\d{0,2}\\s*\\)?)?\\s*(?:là|:|≥|>=|tối thiểu|tối thiểu là)?\\s*:?\\s*${NUMBER}\\s*${UNIT}`, 'iu'));
    const head = chunk.slice(0, value?.index ?? chunk.length), kind = head.match(/loại\s+kết\s+cấu\s*:?\s*/iu), after = kind ? head.slice(kind.index + kind[0].length) : head.slice(mark[0].length).replace(/^\s*có\s*:?\s*/iu, ''), grade = gradeOf(after);
    const structure = flat((grade ? after.slice(0, grade.at) : after.replace(/\s*(?:,|và|có|với)\s*$/iu, ''))).replace(/^[\s:,;-]+|[\s:,;.-]+$/g, ''); if (!value && !kind) continue;
    const before = text.slice(0, mark.index), start = Math.max(0, before.lastIndexOf('Từ ngày')), since = dateOf(before.slice(start)), role = chunk.match(/với\s+tư\s+cách\s+là\s+(.+?)(?:\.(?=\s|$)|;|$)/iu), count = Number(mark[1]) || COUNTS[fold(mark[1])] || 1;
    out.push({ count, unit: fold(mark[2]).startsWith('hang muc') ? 'hạng mục' : fold(mark[2]) === 'hop dong' ? 'hợp đồng' : 'công trình', structure: structure.slice(0, 400), grade: grade ? { grade: grade.grade, rank: grade.rank, up: grade.up } : null, value: value ? money(value[1], value[2]) : 0, since, role: role ? flat(role[1]).slice(0, 200) : '',
      partly: /hoàn\s+thành\s+phần\s+lớn/iu.test(before.slice(start)), quote: cut(text.slice(i ? mark.index : start, (marks[i + 1]?.index ?? text.length)).split(/\bNgoài ra\b|\bGhi chú\b/u)[0], 700) });
  }
  return out.slice(0, 12);
}

/* ------------------------------------------------------------------ bảng → từng mục --- */
const HEAD = { tt: /^(?:tt|stt)$/, label: /^mo ta$/, need: /^yeu cau$/, solo: /doc lap$/, docs: /^tai lieu/ };
/** Ghép các hàng của bảng tiêu chuẩn năng lực, kể cả hàng bị ngắt sang trang sau và tiêu đề lặp lại ở mỗi trang. */
function logicalRows(blocks) {
  const rows = []; let cols = null, last = null;
  for (const block of blocks || []) {
    if (block.kind !== 'row') { if (/^\s*ghi chú/iu.test(block.text || '')) { cols = null; last = null; } continue; }
    const cells = block.cells.map((cell) => ({ ...cell, key: fold(cell.text).replace(/\s+/g, ' ').trim() })), head = Object.entries(HEAD).map(([name, test]) => [name, cells.find((cell) => test.test(cell.key))]).filter(([, cell]) => cell);
    if (head.length >= 3 && head.some(([name]) => name === 'need')) { cols = head.map(([name, cell]) => ({ name, left: cell.left })); continue; }
    if (cells.some((cell) => /^tong cac/.test(cell.key)) && cells.some((cell) => /^tung thanh vien/.test(cell.key))) { cols?.push({ name: 'all', left: cells.find((cell) => /^tong cac/.test(cell.key)).left }, { name: 'each', left: cells.find((cell) => /^tung thanh vien/.test(cell.key)).left }); continue; }
    if (!cols) { rows.push({ need: cells.map((cell) => cell.text).join('\n'), loose: true }); continue; }
    const row = {}; for (const cell of cells) { const col = cols.reduce((best, one) => (Math.abs(one.left - cell.left) < Math.abs((best?.left ?? 1e9) - cell.left) ? one : best), null); if (col && Math.abs(col.left - cell.left) < 12) row[col.name] = [row[col.name], cell.text].filter(Boolean).join('\n'); else row.rest = [row.rest, cell.text].filter(Boolean).join('\n'); }
    if (last && !row.tt && !row.label) { for (const [name, text] of Object.entries(row)) last[name] = [last[name], text].filter(Boolean).join('\n'); continue; }
    rows.push(last = row);
  }
  return rows;
}
/** "(tương đương với phần công việc đảm nhận)": bảng không kẻ thì chữ của cột bên có khi chen vào giữa. */
const SHARE = /tương.{0,14}đương.{0,6}phần.{0,14}công.{0,4}việc/iu;
const LABELS = { similar: /kinh nghiem thuc hien (?:cac )?hop dong (?:xay lap |thi cong |cung cap )?tuong tu|hop dong (?:xay lap )?tuong tu/, revenue: /doanh thu binh quan/, finance: /nguon luc tai chinh/, history: /khong hoan thanh hop dong/, worth: /ket qua hoat dong tai chinh|tai san rong/, tax: /ke khai thue/ };

/* ------------------------------------------------------------------ nhân sự, thiết bị --- */
/* Hai bảng của Mục 2.2 Chương III (mẫu E-HSMT xây lắp): nhân sự chủ chốt "Vị trí công việc | Số lượng | …" và thiết bị thi công chủ yếu "Loại thiết bị và đặc điểm thiết bị |
   Số lượng tối thiểu cần có". Trên e-GP hai bảng này là webform của Hệ thống (Bộ Kế hoạch và Đầu tư gọi là "Bảng số 02 (webform Hệ thống)", Báo Đấu thầu 22/04/2025), nên có
   gói chúng nằm ngay trong trang Chương III, có gói phải dán riêng. CHƯA có tệp thật nào để đối chiếu: tên cột dưới đây theo mẫu và theo cách các hồ sơ hay ghi. */
const STAFF_HEAD = /^vi tri cong viec|^vi tri(?: du kien| dam nhan| dam nhiem)?$|^chuc danh/, GEAR_HEAD = /^loai thiet bi|^ten thiet bi|^thiet bi(?: thi cong)?(?: chu yeu)?$|^loai may|^may moc,? thiet bi/, AMOUNT_HEAD = /^so luong/;
const ANY_HEAD = /^(?:stt|tt|vi tri cong viec|chuc danh|loai thiet bi|ten thiet bi|so luong)\b/;
/**
 * Một bảng "tên | số lượng | điều kiện…" → từng dòng. `more`: các ô điều kiện đi kèm; ô chỉ có một con số thì lấy nghĩa theo tên cột ("Tổng số năm kinh nghiệm": 5 thành
 * "5 năm kinh nghiệm"), cột số thứ tự thì bỏ. Hàng bị ngắt sang trang sau (không có số thứ tự, không có số lượng) được nối vào dòng trước.
 * @returns {{list:{text:string, count:number, more:string[]}[], cut:boolean}} `cut`: bảng trong hồ sơ còn dòng mà máy không lấy được (dòng có số thứ tự nhưng không đọc được
 *   số lượng, hoặc bảng dài quá `max` dòng). Bảng đọc thiếu thì nơi dùng không được báo "đủ".
 */
function listOf(blocks, title, amount, max = 30) {
  const out = []; let cols = null, last = null, short = false;
  for (const block of blocks || []) {
    if (block.kind !== 'row') continue; const cells = block.cells.map((cell) => ({ ...cell, key: fold(cell.text).replace(/\s+/g, ' ').trim() })), name = cells.find((cell) => title.test(cell.key)), count = cells.find((cell) => amount.test(cell.key));
    if (name && count && name !== count) { cols = { name: name.left, count: count.left, heads: cells.map((cell) => ({ left: cell.left, key: cell.key })) }; continue; }   // tiêu đề, kể cả tiêu đề lặp lại ở đầu trang sau
    if (!cols) continue; const near = (left) => cells.find((cell) => Math.abs(cell.left - left) < 12), what = near(cols.name), amountCell = near(cols.count), n = amountCell?.text.match(/\d{1,3}/);
    const headOf = (cell) => cols.heads.find((head) => Math.abs(head.left - cell.left) < 12)?.key || '';
    // Ô của cột kinh nghiệm được ghi kèm tên cột cho đủ nghĩa: ô chỉ có số 5 thành "5 năm kinh nghiệm", ô chữ thành "Kinh nghiệm: …". Các cột khác giữ nguyên chữ của hồ sơ.
    const extra = cells.filter((cell) => cell !== what && cell !== amountCell).map((cell) => {
      const head = headOf(cell), similar = /tuong tu/.test(head), about = /kinh nghiem|so nam/.test(head);
      if (/^\d{1,3}$/.test(cell.key)) { const years = Number(cell.key); return !years || !about ? '' : similar ? `${years} năm làm công việc tương tự` : `${years} năm kinh nghiệm`; }
      return cut(about && !/kinh nghiem/.test(cell.key) ? `${similar ? 'Kinh nghiệm công việc tương tự' : 'Kinh nghiệm'}: ${cell.text}` : cell.text, 200);
    }).filter(Boolean);
    if (what && n) {
      // Số lượng 0: hồ sơ không đòi dòng này. Bỏ qua và đọc tiếp, nhưng không để phần nối của nó dính vào dòng trước.
      if (!(Number(n[0]) > 0)) { last = null; continue; }
      if (out.length >= max) { short = true; break; }
      out.push(last = { text: cut(what.text, 240), count: Number(n[0]), more: extra.slice(0, 3) }); continue;
    }
    // Dòng tiêu đề của một bảng KHÁC (có ô "Số lượng…", hoặc ô ở cột tên là một tên cột, mà không phải một hàng có số lượng của bảng đang đọc): bảng đang đọc kết thúc ở đây.
    // Không dừng thì các hàng của bảng sau, khi nằm thẳng cột tên mà lệch cột số lượng, trông y như phần nối của một hàng bị ngắt trang và bị nối hết vào dòng cuối.
    if (cells.some((cell) => amount.test(cell.key)) || (what && ANY_HEAD.test(what.key))) { cols = null; last = null; continue; }
    // Phần còn lại của một hàng bị ngắt trang: nằm ở cột tên, không có ô nào bên trái nó (cột số thứ tự trống), không có số lượng.
    if (last && what && !amountCell && cells.every((cell) => cell.left >= what.left - 12)) { last.text = cut(`${last.text} ${what.text}`, 240); last.more = [...last.more, ...extra].slice(0, 3); continue; }
    // Một hàng của chính bảng này (có số thứ tự, có tên) mà không đọc được số lượng ("đủ dùng", để trống): không đoán, và ghi nhận là bảng đọc thiếu.
    const first = cells.reduce((low, cell) => (!low || cell.left < low.left ? cell : low), null);
    if (what && first !== what && /^\d{1,3}\.?$/.test(first.key)) short = true;
    if (cells.length >= 3) { cols = null; last = null; }
  }
  return { list: out, cut: short };
}
/** Chữ dán từ một bảng trên trang web (mỗi ô cách nhau một dấu tab) → các hàng cùng hình dạng với bảng đọc từ PDF, để hai bảng nhân sự, thiết bị dán vào cũng đọc được. */
function pastedRows(text) {
  return String(text ?? '').split(/\r?\n/).map((line) => line.split('\t').map((cell) => cell.trim())).filter((cells) => cells.filter(Boolean).length >= 2)
    .map((cells) => ({ kind: 'row', cells: cells.map((cell, i) => ({ left: i * 100, right: i * 100 + 90, text: cell })).filter((cell) => cell.text) }));
}

/**
 * Bóc yêu cầu từ chữ của Chương III.
 * @param {{blocks?:object[], text?:string, columns?:string}|string} source kết quả của readPdf, bảng đọc từ trang web cùng hình dạng, hoặc chữ dán vào
 * @returns {{ok:boolean, applies:boolean|null, similar:object[], revenue:object|null, finance:object|null, history:object|null, worth:boolean, joint:string, site:string, staff:object[], gear:object[], staffCut?:true, gearCut?:true}}
 */
export function readNeeds(source) {
  const { blocks = [], text = '', columns = '' } = typeof source === 'string' ? { text: source } : source || {}, rows = logicalRows(blocks), tables = blocks.some((block) => block.kind === 'row') ? blocks : pastedRows(text), pick = (test) => rows.find((row) => row.label && test.test(fold(row.label).replace(/\s+/g, ' ')));
  // Bảng tách ô được thì lấy đúng ô "Yêu cầu"; không thì tìm trong cả đoạn chữ, bỏ phần ghi chú vì phần đó có ví dụ kèm số.
  const plain = [text, columns].map((one) => flat(one).replace(/Phải\s+thỏa(?:\s+mãn(?:\s+yêu\s+cầu(?:\s+này)?)?)?/giu, ' ').replace(/\s+/g, ' ')), body = (from, to = 1600, want = null) => { for (const one of plain) for (const hit of one.matchAll(new RegExp(from.source, 'giu'))) { const piece = one.slice(hit.index, hit.index + to).split(/Ghi chú\s*:/u)[0]; if (!want || want.test(piece)) return piece; } return ''; };
  // `want`: tên mục nằm cả ở cột "Mô tả" lẫn cột "Yêu cầu"; chỉ nhận chỗ nào có con số đi kèm.
  const cell = (id, from, to, want) => { const row = pick(LABELS[id]); return row?.need ? { text: flat(row.need), row } : { text: body(from, to, want), row: null }; }, MIN = new RegExp(`(?:tối\\s+thiểu(?:\\s+là)?|giá\\s+trị(?:\\s+là)?)\\s*:?\\s*${NUMBER}\\s*${UNIT}`, 'iu'), WORTH = new RegExp(`giá\\s+trị(?:\\s+tối\\s+thiểu)?(?:\\s+là)?\\s*:?\\s*${NUMBER}\\s*${UNIT}`, 'iu');
  const sim = cell('similar', /kinh\s+nghiệm\s+thực\s+hiện\s+(?:các\s+)?hợp\s+đồng\s+(?:xây\s+lắp\s+)?tương\s+tự/iu, 6000), found = similarOf(sim.text), similar = found.length ? found : similarOf(body(/Từ\s+ngày[^.]{0,120}?nhà\s+thầu\s+đã\s+hoàn\s+thành/iu, 6000));
  const applies = similar.length ? true : sim.row && /^\s*không\s+(?:áp\s+dụng|yêu\s+cầu)/iu.test(sim.text) ? false : null;
  const rev = cell('revenue', /doanh\s+thu\s+bình\s+quân\s+h[ằà]ng\s+năm/iu, 500, MIN).text, revMoney = rev.match(MIN), revYears = rev.match(/(?:của|trong(?:\s+vòng)?)\s+(\d{1,2})\s*(?:\([^)]*\)\s*)?năm/iu);
  const fin = cell('finance', /nguồn\s+lực\s+tài\s+chính/iu, 1500, WORTH).text, finMoney = fin.match(WORTH), credit = fin.match(/cam\s+kết\s+cung\s+cấp\s+tín\s+dụng\s*\.?\s*(không\s+yêu\s+cầu|yêu\s+cầu)/iu);
  const his = cell('history', /(?:lịch\s+sử\s+không\s+hoàn\s+thành\s+hợp\s+đồng|Từ\s+ngày\s+\d{1,2}[^.]{0,80}?nhà\s+thầu\s+không\s+có\s+hợp\s+đồng)/iu, 400, /ngày\s+\d{1,2}[^.]{0,120}?không\s+có\s+hợp\s+đồng/iu).text, each = flat([sim.row?.each, sim.row?.rest].filter(Boolean).join(' ')) || body(SHARE, 80), site = sim.text.match(/(?:điều\s+kiện\s+tương\s+tự\s+về|tương\s+tự\s+về\s+điều\s+kiện)\s+hiện\s+trường\s*:\s*([^.]{4,300})/iu);
  const staff = listOf(tables, STAFF_HEAD, AMOUNT_HEAD), gear = listOf(tables, GEAR_HEAD, AMOUNT_HEAD);
  const out = {
    applies, similar,
    revenue: revMoney ? { value: money(revMoney[1], revMoney[2]), years: Number(revYears?.[1]) || 0, quote: cut(rev, 500) } : null,
    finance: finMoney ? { value: money(finMoney[1], finMoney[2]), credit: credit ? !/^không/iu.test(credit[1]) : null, quote: cut(fin.slice(Math.max(0, fin.search(/Nhà\s+thầu\s+phải/iu))), 600) } : null,
    history: dateOf(his) ? { since: dateOf(his) } : null, worth: /tài\s+sản\s+ròng/iu.test(plain[0]),
    // Liên danh: E-HSMT xét từng thành viên theo phần việc đảm nhận, hay đòi mỗi bên đủ như nhà thầu độc lập.
    joint: SHARE.test(each) ? 'phan-viec' : sim.row?.each && /thỏa\s+mãn/iu.test(sim.row.each) ? 'du-ca' : '', site: site ? cut(site[1], 300) : '',
    staff: staff.list, gear: gear.list,
    // Bảng nhân sự, thiết bị đọc thiếu (còn dòng không lấy được số lượng): nơi so với công ty không được báo "đủ". Chỉ có khoá khi đúng là đọc thiếu.
    ...(staff.cut ? { staffCut: true } : {}), ...(gear.cut ? { gearCut: true } : {})
  };
  return { ok: Boolean(similar.length || applies === false || out.finance || out.revenue), ...out };
}
