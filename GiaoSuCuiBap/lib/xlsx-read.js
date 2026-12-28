/* ============================================================================
 *  ĐỌC TỆP EXCEL (.xlsx) VÀ .csv NGAY TRÊN MÁY (4.34.0)
 *
 *  Yêu cầu ngày 27/12/2026: "mình kê khai trên Excel rồi mình upload lên cho bạn được không".
 *
 *  Tệp .xlsx là một tệp ZIP chứa vài tệp XML. Tệp này mở ZIP, giải nén (deflate, RFC 1951) và đọc XML bằng JavaScript thuần: không thư viện ngoài, không gửi tệp
 *  đi đâu. Chiều ngược lại (ghi .xlsx) nằm ở lib/xlsx.js.
 *
 *  Đọc được: .xlsx của Excel, LibreOffice, Google Sheets, WPS, Numbers (xuất ra Excel); .csv ngăn bằng chấm phẩy, dấu phẩy hoặc tab, mã UTF-8, UTF-16 hoặc
 *  Windows-1258. Không đọc: .xls kiểu cũ và tệp có mật khẩu (cả hai là tệp OLE, không phải ZIP), .ods: báo rõ để người dùng Lưu thành .xlsx.
 *
 *  Tệp do người dùng đưa vào là dữ liệu không đáng tin. Giới hạn để tệp hỏng hoặc cố ý phá không làm treo máy: tệp tới 8 MB, mỗi phần giải nén tới 40 MB và
 *  phải đúng mã kiểm CRC ghi trong ZIP, mỗi trang tính 5.000 dòng × 60 cột, 12 trang tính. Công thức không được tính lại: chỉ lấy giá trị Excel đã lưu sẵn.
 *
 *  Tệp thuần tính toán.
 * ========================================================================== */

export const FILE_MAX = 8 * 1024 * 1024;
const PART_MAX = 40 * 1024 * 1024, ROWS_MAX = 5000, COLS_MAX = 60, SHEETS_MAX = 12, CELL_MAX = 2000;
const fail = (problem, message) => ({ ok: false, problem, message });
const SAVE_AS = 'Mở tệp bằng Excel, chọn Lưu thành (Save As), kiểu Excel Workbook (.xlsx), không đặt mật khẩu, rồi nạp lại.';

/* ------------------------------------------------------------------ giải nén deflate (RFC 1951) --- */
const LEN_BASE = [3, 4, 5, 6, 7, 8, 9, 10, 11, 13, 15, 17, 19, 23, 27, 31, 35, 43, 51, 59, 67, 83, 99, 115, 131, 163, 195, 227, 258];
const LEN_EXTRA = [0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 5, 5, 0];
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193, 257, 385, 513, 769, 1025, 1537, 2049, 3073, 4097, 6145, 8193, 12289, 16385, 24577];
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6, 7, 7, 8, 8, 9, 9, 10, 10, 11, 11, 12, 12, 13, 13];
const ORDER = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
/** Bảng mã Huffman chuẩn tắc từ độ dài mã của từng ký hiệu. */
function tree(lengths) {
  const count = new Uint16Array(16), offs = new Uint16Array(16), symbol = new Uint16Array(lengths.length);
  for (const length of lengths) count[length]++;
  for (let len = 1; len < 15; len++) offs[len + 1] = offs[len] + count[len];
  for (let i = 0; i < lengths.length; i++) if (lengths[i]) symbol[offs[lengths[i]]++] = i;
  return { count, symbol };
}
let fixed = null;
function fixedTrees() {
  if (!fixed) { const lit = new Uint8Array(288); lit.fill(8, 0, 144); lit.fill(9, 144, 256); lit.fill(7, 256, 280); lit.fill(8, 280, 288); fixed = { lit: tree(lit), dist: tree(new Uint8Array(30).fill(5)) }; }
  return fixed;
}
/**
 * Giải nén một khối deflate trần. `size`: cỡ sau giải nén đã ghi trong ZIP; ra nhiều hơn hay ít hơn đều là tệp hỏng.
 * @param {Uint8Array} src @param {number} size @returns {Uint8Array}
 */
export function inflateRaw(src, size) {
  const out = new Uint8Array(size), bad = (why) => new Error(`dữ liệu nén hỏng: ${why}`);
  let at = 0, pos = 0, hold = 0, held = 0;
  const bits = (n) => {
    if (!n) return 0;
    while (held < n) { if (pos >= src.length) throw bad('hết dữ liệu giữa chừng'); hold |= src[pos++] << held; held += 8; }
    const value = hold & ((1 << n) - 1); hold >>>= n; held -= n; return value;
  };
  const symbol = (codes) => {
    let code = 0, first = 0, index = 0;
    for (let len = 1; len < 16; len++) {
      code |= bits(1); const count = codes.count[len];
      if (code - count < first) return codes.symbol[index + (code - first)];
      index += count; first = (first + count) << 1; code <<= 1;
    }
    throw bad('mã không có trong bảng');
  };
  for (let last = 0; !last;) {
    last = bits(1); const type = bits(2);
    if (type === 0) {
      hold = 0; held = 0;
      if (pos + 4 > src.length) throw bad('khối không nén thiếu đầu');
      const len = src[pos] | (src[pos + 1] << 8), check = src[pos + 2] | (src[pos + 3] << 8); pos += 4;
      if ((len ^ 0xffff) !== check || pos + len > src.length || at + len > size) throw bad('khối không nén sai cỡ');
      out.set(src.subarray(pos, pos + len), at); at += len; pos += len; continue;
    }
    if (type === 3) throw bad('kiểu khối lạ');
    let lit, dist;
    if (type === 1) ({ lit, dist } = fixedTrees());
    else {
      const nlit = bits(5) + 257, ndist = bits(5) + 1, ncode = bits(4) + 4, lengths = new Uint8Array(320);
      if (nlit > 286 || ndist > 30) throw bad('bảng mã quá cỡ');
      for (let i = 0; i < ncode; i++) lengths[ORDER[i]] = bits(3);
      const codes = tree(lengths.subarray(0, 19));
      for (let i = 0; i < nlit + ndist;) {
        const sym = symbol(codes);
        if (sym < 16) { lengths[i++] = sym; continue; }
        if (sym === 16 && !i) throw bad('lặp khi chưa có gì');
        const prev = sym === 16 ? lengths[i - 1] : 0; let repeat = sym === 16 ? 3 + bits(2) : sym === 17 ? 3 + bits(3) : 11 + bits(7);
        if (i + repeat > nlit + ndist) throw bad('lặp quá bảng');
        while (repeat--) lengths[i++] = prev;
      }
      lit = tree(lengths.slice(0, nlit)); dist = tree(lengths.slice(nlit, nlit + ndist));
    }
    for (;;) {
      const sym = symbol(lit);
      if (sym < 256) { if (at >= size) throw bad('ra nhiều hơn cỡ đã ghi'); out[at++] = sym; continue; }
      if (sym === 256) break;
      if (sym > 285) throw bad('ký hiệu độ dài lạ');
      const len = LEN_BASE[sym - 257] + bits(LEN_EXTRA[sym - 257]), far = symbol(dist);
      if (far > 29) throw bad('ký hiệu khoảng cách lạ');
      const back = DIST_BASE[far] + bits(DIST_EXTRA[far]);
      if (back > at || at + len > size) throw bad('chép ra ngoài vùng');
      for (let k = 0; k < len; k++, at++) out[at] = out[at - back];
    }
  }
  if (at !== size) throw bad('ra ít hơn cỡ đã ghi');
  return out;
}

/* ------------------------------------------------------------------ ZIP --- */
const CRC_TABLE = (() => { const table = new Uint32Array(256); for (let i = 0; i < 256; i++) { let c = i; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; table[i] = c >>> 0; } return table; })();
function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }
const u16 = (b, at) => b[at] | (b[at + 1] << 8), u32 = (b, at) => (b[at] | (b[at + 1] << 8) | (b[at + 2] << 16) | (b[at + 3] << 24)) >>> 0;
const ascii = (bytes) => { let text = ''; for (const byte of bytes) text += String.fromCharCode(byte); return text; };
/** Mục lục của ZIP: tên (chữ thường) → chỗ nằm. Sai dạng thì null. Cỡ và mã kiểm lấy ở mục lục cuối tệp, không tin phần đầu từng mục. */
function openZip(bytes) {
  let end = -1;
  for (let at = bytes.length - 22, stop = Math.max(0, bytes.length - 22 - 65535); at >= stop; at--) if (u32(bytes, at) === 0x06054b50) { end = at; break; }
  if (end < 0) return null;
  const count = u16(bytes, end + 10), start = u32(bytes, end + 16);
  if (count === 0xffff || start === 0xffffffff) return null;
  const files = new Map(); let at = start;
  for (let i = 0; i < count; i++) {
    if (at + 46 > bytes.length || u32(bytes, at) !== 0x02014b50) return null;
    const nameLen = u16(bytes, at + 28), name = ascii(bytes.subarray(at + 46, at + 46 + nameLen)).replace(/\\/g, '/').replace(/^\/+/, '').toLowerCase();
    files.set(name, { flags: u16(bytes, at + 8), method: u16(bytes, at + 10), crc: u32(bytes, at + 16), packed: u32(bytes, at + 20), size: u32(bytes, at + 24), local: u32(bytes, at + 42) });
    at += 46 + nameLen + u16(bytes, at + 30) + u16(bytes, at + 32);
  }
  return files;
}
function partOf(bytes, entry) {
  if (entry.flags & 1) throw new Error('phần này bị khoá bằng mật khẩu');
  if (entry.size > PART_MAX) throw new Error('một phần của tệp quá lớn');
  const at = entry.local; if (at + 30 > bytes.length || u32(bytes, at) !== 0x04034b50) throw new Error('mục lục ZIP chỉ sai chỗ');
  const from = at + 30 + u16(bytes, at + 26) + u16(bytes, at + 28), raw = bytes.subarray(from, from + entry.packed);
  if (raw.length !== entry.packed) throw new Error('tệp bị cụt');
  if (entry.method !== 0 && entry.method !== 8) throw new Error(`kiểu nén ${entry.method} không đọc được`);
  const data = entry.method === 0 ? raw : inflateRaw(raw, entry.size);
  if (data.length !== entry.size || crc32(data) !== entry.crc) throw new Error('nội dung không khớp mã kiểm');
  return data;
}
function decodeText(bytes) {
  if (bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return new TextDecoder('utf-8').decode(bytes.subarray(3));
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { return new TextDecoder('windows-1258').decode(bytes); }
}

/* ------------------------------------------------------------------ XML của sổ tính --- */
const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const point = (code) => (code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff) ? String.fromCodePoint(code) : '');
const unxml = (text) => String(text ?? '').replace(/&(#[xX][0-9a-fA-F]{1,6}|#\d{1,7}|amp|lt|gt|quot|apos);/g, (_, name) => (name[0] === '#' ? point(/^#x/i.test(name) ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)) : NAMED[name]));
/** Chữ trong ô: bỏ ký tự điều khiển Excel ghi kiểu _x000D_, gộp xuống dòng thành một kiểu. */
const cellText = (text) => unxml(text).replace(/_x([0-9A-Fa-f]{4})_/g, (_, hex) => { const code = parseInt(hex, 16); return code === 9 || code === 10 || code === 13 ? String.fromCharCode(code) : code < 32 ? '' : String.fromCharCode(code); }).replace(/\r\n?/g, '\n').trim().slice(0, CELL_MAX);
const attrsOf = (tag) => Object.fromEntries([...String(tag ?? '').matchAll(/([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map((m) => [m[1].replace(/^.*:/, ''), unxml(m[2] ?? m[3])]));
const NS = '(?:[\\w.-]+:)?';
const each = (xml, name) => [...xml.matchAll(new RegExp(`<${NS}${name}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${NS}${name}>)`, 'g'))].map((m) => ({ attrs: attrsOf(m[1]), body: m[2] ?? '' }));
const T_TAG = new RegExp(`<${NS}t\\b[^>]*?(?:/>|>([\\s\\S]*?)</${NS}t>)`, 'g'), PHONETIC = new RegExp(`<${NS}rPh\\b[\\s\\S]*?</${NS}rPh>`, 'g'), V_TAG = new RegExp(`<${NS}v\\b[^>]*>([\\s\\S]*?)</${NS}v>`);
/** Chữ của một ô chuỗi: nối các đoạn <t>, bỏ phần phiên âm. */
const runsText = (body) => cellText([...String(body).replace(PHONETIC, '').matchAll(T_TAG)].map((m) => m[1] ?? '').join(''));

/* Kiểu số nào là ngày tháng. Mã dựng sẵn của Excel; kiểu tự đặt thì nhìn chữ d, m, y, h, s nằm ngoài ngoặc kép và ngoặc vuông. */
const BUILTIN_DATE = new Set([14, 15, 16, 17, 18, 19, 20, 21, 22, 27, 28, 29, 30, 31, 32, 33, 34, 35, 36, 45, 46, 47, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
export const isDateFormat = (code) => /[dmyhs]/i.test(String(code ?? '').replace(/"[^"]*"/g, '').replace(/\\./g, '').replace(/\[[^\]]*\]/g, '').replace(/[_*]./g, '').replace(/general/gi, ''));
function dateStyles(xml) {
  const custom = new Map(each(xml, 'numFmt').map(({ attrs }) => [Number(attrs.numFmtId), attrs.formatCode || '']));
  const xfs = xml.match(new RegExp(`<${NS}cellXfs\\b[^>]*>([\\s\\S]*?)</${NS}cellXfs>`))?.[1] || '';
  return each(xfs, 'xf').map(({ attrs }) => { const id = Number(attrs.numFmtId) || 0; return custom.has(id) ? isDateFormat(custom.get(id)) : BUILTIN_DATE.has(id); });
}
/** Số ngày của Excel → 'YYYY-MM-DD'. Mốc 30/12/1899 đúng cho mọi ngày từ 1/3/1900 (trước đó lệch một ngày vì năm nhuận giả của Excel). */
export function serialDate(serial, date1904 = false) {
  const days = Math.floor(Number(serial) + 1e-7) + (date1904 ? 1462 : 0);
  return days >= 1 && days <= 2958465 ? new Date(Date.UTC(1899, 11, 30) + days * 86_400_000).toISOString().slice(0, 10) : '';
}
const columnOf = (ref) => { let n = 0; for (const ch of String(ref || '').toUpperCase()) { if (ch < 'A' || ch > 'Z') break; n = n * 26 + ch.charCodeAt(0) - 64; } return n; };
const dirOf = (path) => path.slice(0, path.lastIndexOf('/') + 1);
function resolve(base, target) {
  const out = []; for (const piece of (target.startsWith('/') ? target : `${base}${target}`).split('/')) { if (piece === '..') out.pop(); else if (piece && piece !== '.') out.push(piece); }
  return out.join('/').toLowerCase();
}
/** Dọn dòng: bỏ ô trống ở cuối dòng, bỏ dòng trống hẳn ở cuối trang. `at`: số dòng trên Excel của từng dòng. */
function tidy(name, rows, at, extra = {}) {
  const cut = rows.map((row) => { let n = row.length; while (n && (row[n - 1] === '' || row[n - 1] === undefined)) n--; return Array.from({ length: n }, (_, i) => row[i] ?? ''); });
  let n = cut.length; while (n && !cut[n - 1].length) n--;
  return { name, rows: cut.slice(0, n), at: at.slice(0, n), ...extra };
}

/**
 * Đọc một tệp .xlsx.
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {{ok:true, sheets:{name:string, hidden:boolean, rows:(string|number)[][], at:number[], more:boolean}[]}|{ok:false, problem:string, message:string}}
 *   Ô là chuỗi, số, hoặc ngày dạng 'YYYY-MM-DD' (khi ô mang kiểu ngày); ô trống là ''. `more`: trang tính bị cắt vì quá dài.
 */
export function readXlsx(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input || 0);
  if (bytes.length > FILE_MAX) return fail('qua-lon', `Tệp nặng ${(bytes.length / 1048576).toFixed(1).replace('.', ',')} MB, phần mềm chỉ đọc tệp tới 8 MB. Bảng kê hợp đồng chỉ vài chục KB: chép riêng bảng đó sang một tệp mới rồi nạp.`);
  if (bytes.length >= 8 && u32(bytes, 0) === 0xe011cfd0 && u32(bytes, 4) === 0xe11ab1a1) return fail('xls-cu', `Đây là tệp .xls kiểu cũ hoặc tệp Excel có đặt mật khẩu. ${SAVE_AS}`);
  if (!(bytes[0] === 0x50 && bytes[1] === 0x4b)) return fail('khong-phai-xlsx', 'Tệp này không phải tệp Excel .xlsx. Phần mềm đọc được tệp .xlsx và .csv.');
  try {
    const zip = openZip(bytes); if (!zip) return fail('hong', `Tệp Excel bị hỏng hoặc bị cắt cụt khi gửi. ${SAVE_AS}`);
    const xml = (path) => { const entry = zip.get(path); return entry ? decodeText(partOf(bytes, entry)) : ''; };
    const rels = (path) => new Map(each(xml(`${dirOf(path)}_rels/${path.slice(dirOf(path).length)}.rels`), 'Relationship').map(({ attrs }) => [attrs.Id, { type: attrs.Type || '', path: resolve(dirOf(path), attrs.Target || '') }]));
    const main = [...rels('').values()].find((rel) => rel.type.endsWith('/officeDocument'))?.path || 'xl/workbook.xml', book = xml(main);
    if (!book) return fail('khong-phai-xlsx', zip.has('content.xml') ? `Đây là tệp .ods của LibreOffice. ${SAVE_AS}` : `Tệp này không có sổ tính Excel bên trong. ${SAVE_AS}`);
    const links = rels(main), kind = (tail) => [...links.values()].find((rel) => rel.type.endsWith(tail))?.path;
    const strings = each(xml(kind('/sharedStrings') || `${dirOf(main)}sharedstrings.xml`), 'si').map(({ body }) => runsText(body));
    const dates = dateStyles(xml(kind('/styles') || `${dirOf(main)}styles.xml`)), date1904 = /^(1|true)$/i.test(each(book, 'workbookPr')[0]?.attrs.date1904 || '');
    const sheets = [];
    for (const { attrs } of each(book, 'sheet').slice(0, SHEETS_MAX)) {
      const path = links.get(attrs.id)?.path; if (!path || !zip.has(path)) continue;
      const rows = [], at = []; let line = 0, more = false;
      for (const row of each(xml(path), 'row')) {
        line = Number(row.attrs.r) > 0 ? Number(row.attrs.r) : line + 1;
        if (rows.length >= ROWS_MAX) { more = true; break; }
        const cells = []; let col = 0;
        for (const cell of each(row.body, 'c')) {
          col = columnOf(cell.attrs.r) || col + 1; if (col > COLS_MAX) continue;
          const type = cell.attrs.t || 'n', raw = cell.body.match(V_TAG)?.[1];
          let value = '';
          if (type === 'inlineStr') value = runsText(cell.body);
          else if (raw === undefined || raw === '') value = '';
          else if (type === 's') value = strings[Number(raw)] ?? '';
          else if (type === 'str') value = cellText(raw);
          else if (type === 'b') value = raw.trim() === '1' ? 'TRUE' : 'FALSE';
          else if (type === 'e') value = '';
          else if (type === 'd') value = /^\d{4}-\d{2}-\d{2}/.test(raw.trim()) ? raw.trim().slice(0, 10) : cellText(raw);
          else { const number = Number(raw); value = !Number.isFinite(number) ? cellText(raw) : dates[Number(cell.attrs.s) || 0] ? serialDate(number, date1904) || number : number; }
          if (value !== '') cells[col - 1] = value;
        }
        if (cells.length) { rows.push(cells); at.push(line); }
      }
      sheets.push(tidy(attrs.name || `Trang ${sheets.length + 1}`, rows, at, { hidden: Boolean(attrs.state && attrs.state !== 'visible'), more }));
    }
    return sheets.length ? { ok: true, sheets } : fail('rong', 'Tệp Excel không có trang tính nào đọc được.');
  } catch (error) {
    return fail(/mật khẩu/.test(error?.message || '') ? 'xls-cu' : 'hong', `Không đọc được tệp Excel này (${error?.message || error}). ${SAVE_AS}`);
  }
}

/* ------------------------------------------------------------------ .csv --- */
function splitLines(text, sep) {
  const rows = []; let row = [], cell = '', quoted = false, wasQuoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) { if (ch !== '"') cell += ch; else if (text[i + 1] === '"') { cell += '"'; i++; } else quoted = false; continue; }
    if (ch === '"' && !cell.trim() && !wasQuoted) { quoted = true; wasQuoted = true; cell = ''; continue; }
    if (ch === sep) { row.push(cell); cell = ''; wasQuoted = false; continue; }
    if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; wasQuoted = false; continue; }
    cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
/** Dấu ngăn cột: dòng "sep=;" của Excel, không thì dấu xuất hiện nhiều nhất (ngoài ngoặc kép) ở các dòng đầu. Bằng nhau thì chấm phẩy: Excel tiếng Việt dùng dấu đó. */
function separatorOf(text) {
  const head = text.slice(0, 20_000), counts = { ';': 0, ',': 0, '\t': 0, '|': 0 }; let quoted = false;
  for (const ch of head) { if (ch === '"') quoted = !quoted; else if (!quoted && ch in counts) counts[ch]++; }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0][0];
}
/**
 * Đọc một tệp .csv (hoặc chữ dán từ Excel, các cột cách nhau bằng tab). Mọi ô là chuỗi.
 * @param {Uint8Array|ArrayBuffer|string} input
 */
export function readCsv(input) {
  let text = input;
  if (typeof input !== 'string') {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input || 0);
    if (bytes.length > FILE_MAX) return fail('qua-lon', 'Tệp .csv quá lớn (trên 8 MB).');
    const wide = (bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff);
    if (!wide && bytes.subarray(0, 4000).includes(0)) return fail('khong-phai-xlsx', 'Tệp này không phải tệp Excel .xlsx hay tệp .csv đọc được.');
    text = decodeText(bytes);
  }
  text = String(text).replace(/^\ufeff/, '');
  const hint = text.match(/^sep=(.)\r?\n/i), body = hint ? text.slice(hint[0].length) : text, sep = hint ? hint[1] : separatorOf(body);
  const all = splitLines(body, sep), rows = [], at = [];
  all.forEach((row, i) => { const cells = row.map((cell) => cell.replace(/\r\n?/g, '\n').trim().slice(0, CELL_MAX)).slice(0, COLS_MAX); if (cells.some(Boolean) && rows.length < ROWS_MAX) { rows.push(cells); at.push(i + 1 + (hint ? 1 : 0)); } });
  return rows.length ? { ok: true, sheets: [tidy('CSV', rows, at, { hidden: false, more: all.length > ROWS_MAX })] } : fail('rong', 'Tệp .csv không có dòng nào.');
}

/** Đọc tệp người dùng chọn: nhìn mấy byte đầu để biết là .xlsx hay .csv, không tin đuôi tên. */
export function readTableFile(input, name = '') {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input || 0);
  if (!bytes.length) return fail('rong', 'Tệp rỗng.');
  const zipLike = bytes[0] === 0x50 && bytes[1] === 0x4b, ole = bytes.length >= 8 && u32(bytes, 0) === 0xe011cfd0;
  if (zipLike || ole) return readXlsx(bytes);
  if (bytes.length >= 5 && ascii(bytes.subarray(0, 5)) === '%PDF-') return fail('khong-phai-xlsx', 'Đây là tệp PDF. Phần mềm nạp bảng kê từ tệp Excel .xlsx hoặc .csv.');
  if (/\.xlsx$/i.test(name)) return fail('hong', `Tệp mang đuôi .xlsx nhưng bên trong không phải sổ tính Excel. ${SAVE_AS}`);
  return readCsv(bytes);
}
