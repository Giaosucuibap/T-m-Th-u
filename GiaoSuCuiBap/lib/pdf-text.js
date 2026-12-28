/* ============================================================================
 *  ĐỌC CHỮ TRONG TỆP PDF (4.31.0) — không thư viện ngoài, không gửi tệp đi đâu
 *
 *  e-GP hiện hồ sơ mời thầu dưới dạng PDF do máy chủ in ra. Muốn biết Chương III đòi hợp đồng tương tự bao nhiêu mà không phải mở ra đọc thì máy phải tự đọc được chữ trong đó.
 *
 *  Đủ dùng cho PDF do phần mềm sinh ra (chữ thật, không phải ảnh quét): đối tượng thường và đối tượng nén (ObjStm), dòng nén Flate, ASCII85, ASCIIHex, phông đơn và phông Type0 có
 *  bảng ToUnicode, mẫu lồng nhau (Form XObject). Bảng có kẻ khung thì đọc cả ĐƯỜNG KẺ để tách đúng từng ô: đọc theo dòng thì chữ của các cột trộn vào nhau.
 *
 *  Không đọc được: tệp ảnh quét, tệp đặt mật khẩu, phông không kèm bảng chữ. Những trường hợp đó trả về `problem`, không đoán.
 *
 *  Tệp thuần tính toán: nhận Uint8Array, trả chữ. Dùng được ở nền, ở trang và trong bài kiểm.
 * ========================================================================== */

const WHITE = new Set([0, 9, 10, 12, 13, 32]), DELIM = new Set([40, 41, 60, 62, 91, 93, 123, 125, 47, 37]);   // ( ) < > [ ] { } / %
const isRegular = (c) => !WHITE.has(c) && !DELIM.has(c);

/* ------------------------------------------------------------------ đối tượng PDF --- */
class Name { constructor(name) { this.name = name; } }
class Ref { constructor(num) { this.num = num; } }
class Op { constructor(op) { this.op = op; } }
/** Chuỗi trong PDF là dãy byte, không phải chữ. */
class Bytes { constructor(list) { this.list = list; } }
const nameOf = (value) => (value instanceof Name ? value.name : '');
const isDict = (value) => value instanceof Map;

/** Đọc lần lượt các đối tượng từ một mảng byte. Hết thì trả undefined. */
class Lexer {
  constructor(bytes, pos = 0, end = bytes.length) { this.b = bytes; this.p = pos; this.end = end; }
  skip() {
    const { b, end } = this;
    while (this.p < end) {
      const c = b[this.p];
      if (WHITE.has(c)) { this.p++; continue; }
      if (c === 37) { while (this.p < end && b[this.p] !== 10 && b[this.p] !== 13) this.p++; continue; }
      break;
    }
  }
  word() { const { b, end } = this, start = this.p; while (this.p < end && isRegular(b[this.p])) this.p++; let out = ''; for (let i = start; i < this.p; i++) out += String.fromCharCode(b[i]); return out; }
  string() {
    const { b, end } = this, out = []; let depth = 1; this.p++;
    while (this.p < end) {
      let c = b[this.p++];
      if (c === 40) depth++; else if (c === 41 && --depth === 0) break;
      else if (c === 92) {
        c = b[this.p++];
        if (c >= 48 && c <= 55) { let v = c - 48; for (let i = 0; i < 2 && b[this.p] >= 48 && b[this.p] <= 55; i++) v = v * 8 + b[this.p++] - 48; out.push(v & 255); continue; }
        if (c === 13) { if (b[this.p] === 10) this.p++; continue; } if (c === 10) continue;
        c = { 110: 10, 114: 13, 116: 9, 98: 8, 102: 12 }[c] ?? c;
      }
      out.push(c);
    }
    return new Bytes(out);
  }
  hex() {
    const { b, end } = this, out = []; let half = -1; this.p++;
    while (this.p < end) { const c = b[this.p++]; if (c === 62) break; const v = c >= 48 && c <= 57 ? c - 48 : c >= 65 && c <= 70 ? c - 55 : c >= 97 && c <= 102 ? c - 87 : -1; if (v < 0) continue; if (half < 0) half = v; else { out.push(half * 16 + v); half = -1; } }
    if (half >= 0) out.push(half * 16); return new Bytes(out);
  }
  /** @param {boolean} refs đọc "12 0 R" thành tham chiếu (trong dòng vẽ trang thì không có) */
  next(refs = true) {
    this.skip(); const { b, end } = this; if (this.p >= end) return undefined;
    const c = b[this.p];
    if (c === 47) { this.p++; let text = this.word(); if (text.includes('#')) text = text.replace(/#([0-9a-f]{2})/gi, (_, h) => String.fromCharCode(parseInt(h, 16))); return new Name(text); }
    if (c === 40) return this.string();
    if (c === 60 && b[this.p + 1] !== 60) return this.hex();
    if (c === 60) {
      this.p += 2; const map = new Map();
      for (;;) { this.skip(); if (this.p >= end) break; if (b[this.p] === 62) { this.p += b[this.p + 1] === 62 ? 2 : 1; break; } const key = this.next(refs); if (key === undefined) break; if (!(key instanceof Name)) continue; const value = this.next(refs); if (value instanceof Op) { if (value.op === 'endobj' || value.op === 'stream') break; continue; } map.set(key.name, value); }
      return map;
    }
    if (c === 91) { this.p++; const list = []; for (;;) { this.skip(); if (this.p >= end) break; if (b[this.p] === 93) { this.p++; break; } const at = this.p, value = this.next(refs); if (value === undefined) break; if (value instanceof Op && !['true', 'false', 'null'].includes(value.op)) { if (this.p === at) this.p++; continue; } list.push(value); } return list; }
    if (!isRegular(c)) { this.p++; return new Op(String.fromCharCode(c)); }
    const text = this.word();
    if (/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(text) || /^[+-]*\d*\.?\d+(?:-\d+)?$/.test(text)) {
      const value = parseFloat(text.replace(/^([+-])[+-]+/, '$1')) || 0;
      if (refs && /^\d+$/.test(text)) { const save = this.p; this.skip(); if (/^\d+$/.test(this.word())) { this.skip(); if (b[this.p] === 82 && !(this.p + 1 < end && isRegular(b[this.p + 1]))) { this.p++; return new Ref(value); } } this.p = save; }
      return value;
    }
    return text === 'true' ? true : text === 'false' ? false : text === 'null' ? null : new Op(text);
  }
}

/* ------------------------------------------------------------------ giải nén --- */
/** Giải nén zlib bằng bộ có sẵn của trình duyệt. Dòng nén thừa vài byte ở đuôi hoặc cụt đuôi thì vẫn dùng phần đã giải được. */
async function inflate(bytes, format = 'deflate') {
  const stream = new DecompressionStream(format), writer = stream.writable.getWriter(), reader = stream.readable.getReader(), parts = []; let size = 0;
  writer.write(bytes).catch(() => {}); writer.close().catch(() => {});
  try { for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); size += value.length; if (size > 80_000_000) break; } } catch { /* giữ phần đã có */ }
  if (!size && format === 'deflate' && bytes.length > 6) return inflate(bytes.subarray(2), 'deflate-raw');          // đầu dòng nén hỏng: thử bỏ hai byte đầu
  const out = new Uint8Array(size); let at = 0; for (const part of parts) { out.set(part, at); at += part.length; } return out;
}
function ascii85(bytes) {
  const out = []; let group = [], i = 0;
  for (; i < bytes.length; i++) { const c = bytes[i]; if (WHITE.has(c)) continue; if (c === 126) break; if (c === 122 && !group.length) { out.push(0, 0, 0, 0); continue; } if (c < 33 || c > 117) continue; group.push(c - 33); if (group.length === 5) { let v = 0; for (const g of group) v = v * 85 + g; out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255); group = []; } }
  if (group.length > 1) { const n = group.length; while (group.length < 5) group.push(84); let v = 0; for (const g of group) v = v * 85 + g; out.push(...[(v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255].slice(0, n - 1)); }
  return Uint8Array.from(out);
}
function asciiHex(bytes) { const lexer = new Lexer(Uint8Array.from([60, ...bytes, 62])); return Uint8Array.from(lexer.hex().list); }
function runLength(bytes) { const out = []; for (let i = 0; i < bytes.length;) { const n = bytes[i++]; if (n === 128) break; if (n < 128) { for (let k = 0; k <= n && i < bytes.length; k++) out.push(bytes[i++]); } else { const v = bytes[i++]; for (let k = 0; k < 257 - n; k++) out.push(v); } } return Uint8Array.from(out); }
function lzw(bytes, early = 1) {
  const out = []; let table = [], width = 9, buffer = 0, bits = 0, last = null; const reset = () => { table = Array.from({ length: 258 }, (_, i) => (i < 256 ? [i] : [])); width = 9; last = null; }; reset();
  for (const byte of bytes) { buffer = (buffer << 8) | byte; bits += 8; if (bits < width) continue; const code = (buffer >>> (bits - width)) & ((1 << width) - 1); bits -= width; buffer &= (1 << bits) - 1; if (code === 256) { reset(); continue; } if (code === 257) break; const entry = table[code] || (last ? [...last, last[0]] : null); if (!entry) break; for (const v of entry) out.push(v); if (last) table.push([...last, entry[0]]); last = entry; width = table.length + early >= 2048 ? 12 : table.length + early >= 1024 ? 11 : table.length + early >= 512 ? 10 : 9; }
  return Uint8Array.from(out);
}
/** Bộ dự đoán hàng (PNG, TIFF) hay gặp ở dòng ObjStm, bảng tham chiếu. */
function unpredict(bytes, parms) {
  const kind = Number(parms?.get?.('Predictor')) || 1; if (kind < 2) return bytes;
  const colors = Number(parms.get('Colors')) || 1, bpc = Number(parms.get('BitsPerComponent')) || 8, columns = Number(parms.get('Columns')) || 1, bpp = Math.max(1, (colors * bpc) >> 3), row = (colors * bpc * columns + 7) >> 3;
  if (kind === 2) { const out = Uint8Array.from(bytes); for (let r = 0; r + row <= out.length; r += row) for (let i = bpp; i < row; i++) out[r + i] = (out[r + i] + out[r + i - bpp]) & 255; return out; }
  const rows = Math.ceil(bytes.length / (row + 1)), out = new Uint8Array(rows * row);
  for (let r = 0; r < rows; r++) {
    const type = bytes[r * (row + 1)], from = r * (row + 1) + 1, to = r * row;
    for (let i = 0; i < row; i++) { const x = bytes[from + i] || 0, a = i >= bpp ? out[to + i - bpp] : 0, up = r ? out[to + i - row] : 0, c = r && i >= bpp ? out[to + i - row - bpp] : 0; let p = 0; if (type === 1) p = a; else if (type === 2) p = up; else if (type === 3) p = (a + up) >> 1; else if (type === 4) { const e = a + up - c, pa = Math.abs(e - a), pb = Math.abs(e - up), pc = Math.abs(e - c); p = pa <= pb && pa <= pc ? a : pb <= pc ? up : c; } out[to + i] = (x + p) & 255; }
  }
  return out;
}

/* ------------------------------------------------------------------ cả tệp --- */
class PdfFile {
  constructor(bytes) { this.b = bytes; this.at = new Map(); this.cache = new Map(); this.trailer = new Map(); this.packed = []; }
  /** Dò mọi "12 0 obj" trong tệp thay vì tin bảng tham chiếu: tệp lưu nhiều lần, bảng hỏng vẫn đọc được. Đối tượng ghi sau đè đối tượng ghi trước. */
  scan() {
    const { b } = this;
    for (let i = 0; i + 3 < b.length; i++) {
      if (b[i] === 111 && b[i + 1] === 98 && b[i + 2] === 106 && !isRegular(b[i + 3] ?? 32) && i > 3) {          // "obj"
        let k = i - 1; while (k > 0 && WHITE.has(b[k])) k--; const g1 = k; while (k > 0 && b[k] >= 48 && b[k] <= 57) k--; if (k === g1 || !WHITE.has(b[k])) continue;
        while (k > 0 && WHITE.has(b[k])) k--; const n1 = k; while (k >= 0 && b[k] >= 48 && b[k] <= 57) k--; if (k === n1) continue;
        let num = 0; for (let j = k + 1; j <= n1; j++) num = num * 10 + b[j] - 48; this.at.set(num, i + 3); this.cache.delete(num);
        const skipTo = this.streamEnd(i + 3); if (skipTo > i) i = skipTo - 1;
      } else if (b[i] === 116 && b[i + 1] === 114 && b[i + 2] === 97 && b[i + 3] === 105 && b[i + 4] === 108 && b[i + 5] === 101 && b[i + 6] === 114) {          // "trailer"
        const dict = new Lexer(b, i + 7).next(); if (isDict(dict)) for (const [key, value] of dict) this.trailer.set(key, value);
      }
    }
  }
  /** Bỏ qua phần thân của một dòng dữ liệu khi dò, nếu độ dài ghi thẳng trong tệp và đúng. */
  streamEnd(from) {
    const lexer = new Lexer(this.b, from), dict = lexer.next(); if (!isDict(dict)) return 0; const body = this.bodyStart(lexer); if (!body) return 0;
    const length = dict.get('Length'); if (typeof length === 'number' && this.isEnd(body + length)) return body + length;
    return this.findEnd(body);
  }
  bodyStart(lexer) { lexer.skip(); const { b } = this, p = lexer.p; if (!(b[p] === 115 && b[p + 1] === 116 && b[p + 2] === 114 && b[p + 3] === 101 && b[p + 4] === 97 && b[p + 5] === 109)) return 0; let at = p + 6; if (b[at] === 13) at++; if (b[at] === 10) at++; return at; }
  isEnd(p) { const { b } = this; while (p < b.length && WHITE.has(b[p])) p++; return b[p] === 101 && b[p + 1] === 110 && b[p + 2] === 100 && b[p + 3] === 115 && b[p + 4] === 116; }   // "endst"
  findEnd(from) { const { b } = this; for (let p = from; p + 8 < b.length; p++) if (b[p] === 101 && b[p + 1] === 110 && b[p + 2] === 100 && b[p + 3] === 115 && b[p + 4] === 116 && b[p + 5] === 114 && b[p + 6] === 101) return p; return b.length; }
  get(value) {
    for (let hop = 0; value instanceof Ref && hop < 20; hop++) {
      const num = value.num; if (this.cache.has(num)) { value = this.cache.get(num); continue; }
      if (!this.at.has(num)) return null; const lexer = new Lexer(this.b, this.at.get(num)); let found = lexer.next();
      if (isDict(found)) { const body = this.bodyStart(lexer); if (body) found = { dict: found, from: body }; }
      if (found === undefined || found instanceof Op) found = null; this.cache.set(num, found); value = found;
    }
    return value;
  }
  dict(value) { const got = this.get(value); return isDict(got) ? got : got?.dict || null; }
  raw(stream) { const length = this.get(stream.dict.get('Length')), end = typeof length === 'number' && this.isEnd(stream.from + length) ? stream.from + length : this.findEnd(stream.from); return this.b.subarray(stream.from, end); }
  async data(value) {
    const stream = this.get(value); if (!stream?.dict) return new Uint8Array(0); if (stream.done) return stream.done;
    let bytes = stream.bytes || this.raw(stream); const one = (key, short) => { const v = this.get(stream.dict.get(key) ?? stream.dict.get(short)); return Array.isArray(v) ? v.map((x) => this.get(x)) : v ? [v] : []; }, filters = one('Filter', 'F').map(nameOf), parms = one('DecodeParms', 'DP');
    for (let i = 0; i < filters.length; i++) {
      const f = filters[i], p = isDict(parms[i]) ? parms[i] : null;
      if (f === 'FlateDecode' || f === 'Fl') bytes = unpredict(await inflate(bytes), p); else if (f === 'LZWDecode' || f === 'LZW') bytes = unpredict(lzw(bytes, this.get(p?.get('EarlyChange')) ?? 1), p);
      else if (f === 'ASCII85Decode' || f === 'A85') bytes = ascii85(bytes); else if (f === 'ASCIIHexDecode' || f === 'AHx') bytes = asciiHex(bytes); else if (f === 'RunLengthDecode' || f === 'RL') bytes = runLength(bytes);
      else return new Uint8Array(0);          // ảnh nén: không có chữ
    }
    return (stream.done = bytes);
  }
  /** Mở các đối tượng nằm trong dòng nén (PDF 1.5 trở lên). */
  async unpack() {
    for (const num of [...this.at.keys()]) {
      const got = this.get(new Ref(num)); if (!got?.dict) continue; const type = nameOf(got.dict.get('Type'));
      if (type === 'XRef') { for (const key of ['Root', 'Encrypt', 'Info']) if (got.dict.has(key)) this.trailer.set(key, got.dict.get(key)); }
      if (type === 'ObjStm') this.packed.push(got);
    }
    for (const box of this.packed) {
      const bytes = await this.data(box), n = Number(this.get(box.dict.get('N'))) || 0, first = Number(this.get(box.dict.get('First'))) || 0, head = new Lexer(bytes, 0, first), list = [];
      for (let i = 0; i < n; i++) { const num = head.next(false), offset = head.next(false); if (typeof num !== 'number' || typeof offset !== 'number') break; list.push([num, offset]); }
      for (const [num, offset] of list) if (!this.at.has(num)) { const value = new Lexer(bytes, first + offset).next(); this.at.set(num, -1); this.cache.set(num, value === undefined || value instanceof Op ? null : value); }
    }
  }
  pages(limit) {
    const out = [], seen = new Set(), walk = (ref, given) => {
      const node = this.dict(ref); if (!node || seen.has(node) || out.length >= limit) return; seen.add(node);
      const own = { ...given }; for (const key of ['Resources', 'MediaBox', 'CropBox', 'Rotate']) if (node.has(key)) own[key] = node.get(key);
      const kids = this.get(node.get('Kids')); if (Array.isArray(kids)) for (const kid of kids) walk(kid, own); else out.push({ node, ...own });
    };
    const root = this.dict(this.trailer.get('Root')); if (root) walk(root.get('Pages'), {});
    if (!out.length) for (const num of this.at.keys()) { const node = this.dict(new Ref(num)); if (node && nameOf(this.get(node.get('Type'))) === 'Page') out.push({ node, Resources: node.get('Resources'), MediaBox: node.get('MediaBox') }); if (out.length >= limit) break; }
    return out;
  }
}

/* ------------------------------------------------------------------ phông chữ --- */
const CP1252 = '€\u0081‚ƒ„…†‡ˆ‰Š‹Œ\u008dŽ\u008f\u0090‘’“”•–—˜™š›œ\u009džŸ';
const winAnsi = (code) => (code >= 128 && code <= 159 ? CP1252[code - 128] : String.fromCharCode(code));
/* Tên nét chữ hay gặp ở phông không kèm bảng ToUnicode. Tên dạng uni1EA1, u1EA1 thì tự đổi. */
const GLYPHS = { space: ' ', exclam: '!', quotedbl: '"', numbersign: '#', dollar: '$', percent: '%', ampersand: '&', quotesingle: "'", parenleft: '(', parenright: ')', asterisk: '*', plus: '+', comma: ',', hyphen: '-', minus: '-', period: '.', slash: '/', zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', colon: ':', semicolon: ';', less: '<', equal: '=', greater: '>', question: '?', at: '@', bracketleft: '[', backslash: '\\', bracketright: ']', underscore: '_', braceleft: '{', bar: '|', braceright: '}', quoteleft: '‘', quoteright: '’', quotedblleft: '“', quotedblright: '”', endash: '–', emdash: '—', bullet: '•', degree: '°', greaterequal: '≥', lessequal: '≤', multiply: '×', nbspace: ' ', sfthyphen: '-',
  agrave: 'à', aacute: 'á', atilde: 'ã', acircumflex: 'â', abreve: 'ă', dcroat: 'đ', egrave: 'è', eacute: 'é', ecircumflex: 'ê', igrave: 'ì', iacute: 'í', itilde: 'ĩ', ograve: 'ò', oacute: 'ó', otilde: 'õ', ocircumflex: 'ô', ohorn: 'ơ', ugrave: 'ù', uacute: 'ú', utilde: 'ũ', uhorn: 'ư', yacute: 'ý', Agrave: 'À', Aacute: 'Á', Atilde: 'Ã', Acircumflex: 'Â', Abreve: 'Ă', Dcroat: 'Đ', Egrave: 'È', Eacute: 'É', Ecircumflex: 'Ê', Igrave: 'Ì', Iacute: 'Í', Itilde: 'Ĩ', Ograve: 'Ò', Oacute: 'Ó', Otilde: 'Õ', Ocircumflex: 'Ô', Ohorn: 'Ơ', Ugrave: 'Ù', Uacute: 'Ú', Utilde: 'Ũ', Uhorn: 'Ư', Yacute: 'Ý' };
function glyphText(name) {
  if (GLYPHS[name] !== undefined) return GLYPHS[name]; if (/^[A-Za-z]$/.test(name)) return name;
  const hex = name.match(/^(?:uni|u)([0-9A-F]{4,6})(?:\.|_|$)/i); if (hex) return String.fromCodePoint(parseInt(hex[1], 16));
  return name.includes('.') ? glyphText(name.split('.')[0]) : '';
}
/** Bảng ToUnicode: mã nét chữ → chữ, kèm số byte của một mã. */
function readCMap(bytes) {
  const lexer = new Lexer(bytes), map = new Map(), lengths = new Set(); let stack = [];
  const code = (value) => value.list.reduce((n, byte) => n * 256 + byte, 0), chars = (value) => { let out = ''; for (let i = 0; i + 1 < value.list.length; i += 2) out += String.fromCharCode(value.list[i] * 256 + value.list[i + 1]); return out || (value.list.length === 1 ? String.fromCharCode(value.list[0]) : ''); };
  for (let token; (token = lexer.next(false)) !== undefined;) {
    if (!(token instanceof Op)) { stack.push(token); continue; }
    if (token.op === 'endcodespacerange') { for (const one of stack) if (one instanceof Bytes) lengths.add(one.list.length); }
    else if (token.op === 'endbfchar') { for (let i = 0; i + 1 < stack.length; i += 2) if (stack[i] instanceof Bytes && stack[i + 1] instanceof Bytes) { map.set(code(stack[i]), chars(stack[i + 1])); lengths.add(stack[i].list.length); } }
    else if (token.op === 'endbfrange') for (let i = 0; i + 2 < stack.length; i += 3) {
      const [from, to, target] = stack.slice(i, i + 3); if (!(from instanceof Bytes) || !(to instanceof Bytes)) continue; const a = code(from), z = Math.min(code(to), a + 65_535);
      if (Array.isArray(target)) target.forEach((one, k) => { if (one instanceof Bytes) map.set(a + k, chars(one)); });
      else if (target instanceof Bytes) { const base = chars(target), head = base.slice(0, -1), last = base.charCodeAt(base.length - 1); for (let k = a; k <= z; k++) map.set(k, head + String.fromCharCode(last + k - a)); }
    }
    stack = [];
  }
  return { map, size: lengths.size === 1 ? [...lengths][0] : 0, lengths };
}
async function readFont(file, ref) {
  const dict = file.dict(ref); if (!dict) return null; const type0 = nameOf(file.get(dict.get('Subtype'))) === 'Type0', uni = file.get(dict.get('ToUnicode')), cmap = uni?.dict ? readCMap(await file.data(uni)) : null, widths = new Map(); let fallback = 500, two = false, table = null, lost = false;
  if (type0) {
    const child = file.dict((file.get(dict.get('DescendantFonts')) || [])[0]); fallback = Number(file.get(child?.get('DW'))) || 1000; two = true;
    const w = file.get(child?.get('W')) || []; for (let i = 0; i < w.length;) { const from = Number(file.get(w[i])), next = file.get(w[i + 1]); if (Array.isArray(next)) { next.forEach((v, k) => widths.set(from + k, Number(file.get(v)) || 0)); i += 2; } else { const v = Number(file.get(w[i + 2])) || 0; for (let k = from; k <= Number(next) && k - from < 65_536; k++) widths.set(k, v); i += 3; } }
    lost = !cmap?.map.size;
  } else {
    const first = Number(file.get(dict.get('FirstChar'))) || 0, w = file.get(dict.get('Widths')); if (Array.isArray(w)) w.forEach((v, k) => widths.set(first + k, Number(file.get(v)) || 0));
    fallback = Number(file.get(file.dict(dict.get('FontDescriptor'))?.get('MissingWidth'))) || 500;
    const encoding = file.get(dict.get('Encoding')), diff = isDict(encoding) ? file.get(encoding.get('Differences')) : null; table = new Map();
    if (Array.isArray(diff)) { let at = 0; for (const one of diff) { const v = file.get(one); if (typeof v === 'number') at = v; else if (v instanceof Name) table.set(at++, glyphText(v.name)); } }
  }
  const type3 = nameOf(file.get(dict.get('Subtype'))) === 'Type3', matrix = type3 ? (file.get(dict.get('FontMatrix')) || []).map(Number) : null, unit = matrix?.[0] ? Math.abs(matrix[0]) : 0.001;
  return {
    two: two && !(cmap?.size === 1), lost,
    /** @returns {{text:string, width:number, space:boolean}[]} */
    read(bytes) {
      const out = [], { list } = bytes, step = this.two ? 2 : 1;
      for (let i = 0; i + step <= list.length; i += step) {
        const code = step === 2 ? list[i] * 256 + list[i + 1] : list[i], text = cmap?.map.get(code) ?? table?.get(code) ?? (type0 ? '' : winAnsi(code));
        out.push({ text, width: (widths.get(code) ?? fallback) * unit, space: step === 1 && code === 32 });
      }
      return out;
    }
  };
}

/* ------------------------------------------------------------------ đọc một trang --- */
const times = (a, b) => [a[0] * b[0] + a[1] * b[2], a[0] * b[1] + a[1] * b[3], a[2] * b[0] + a[3] * b[2], a[2] * b[1] + a[3] * b[3], a[4] * b[0] + a[5] * b[2] + b[4], a[4] * b[1] + a[5] * b[3] + b[5]];
const ONE = [1, 0, 0, 1, 0, 0];
async function readPage(file, page, fonts) {
  const box = (file.get(page.CropBox) || file.get(page.MediaBox) || [0, 0, 612, 792]).map((v) => Number(file.get(v)) || 0), items = [], rules = { v: [], h: [] }; let lost = 0, images = 0;
  const contents = file.get(page.node.get('Contents')), chunks = []; for (const one of Array.isArray(contents) ? contents : [page.node.get('Contents')]) { chunks.push(await file.data(one), Uint8Array.of(10)); }
  const all = new Uint8Array(chunks.reduce((n, c) => n + c.length, 0)); { let at = 0; for (const c of chunks) { all.set(c, at); at += c.length; } }
  const rule = (x0, y0, x1, y1) => { if (Math.abs(x0 - x1) < 1.2 && Math.abs(y0 - y1) > 4) rules.v.push([(x0 + x1) / 2, Math.min(y0, y1), Math.max(y0, y1)]); else if (Math.abs(y0 - y1) < 1.2 && Math.abs(x0 - x1) > 4) rules.h.push([(y0 + y1) / 2, Math.min(x0, x1), Math.max(x0, x1)]); };
  async function run(bytes, resources, base, depth) {
    const res = file.dict(resources), list = (kind, name) => file.dict(res?.get(kind))?.get(name), lexer = new Lexer(bytes); let ctm = base, saved = [], args = [], lines = [], pen = null, start = null, g = { font: null, size: 0, tc: 0, tw: 0, th: 1, tl: 0, rise: 0, mode: 0 }, tm = ONE, tlm = ONE;
    const at = (x, y) => [x * ctm[0] + y * ctm[2] + ctm[4], x * ctm[1] + y * ctm[3] + ctm[5]];
    const show = (value) => {
      if (!(value instanceof Bytes) || !g.font) return; let text = ''; const from = tm;
      for (const one of g.font.read(value)) { text += one.text; const dx = (one.width * g.size + g.tc + (one.space ? g.tw : 0)) * g.th; tm = times([1, 0, 0, 1, dx, 0], tm); }
      if (g.font.lost) lost += value.list.length; if (!text) return;
      const a = times([1, 0, 0, 1, 0, g.rise], times(from, ctm)), z = times([1, 0, 0, 1, 0, g.rise], times(tm, ctm)), size = Math.hypot(a[2], a[3]) * g.size; if (g.mode !== 3 && Math.abs(a[1]) < Math.abs(a[0]) + 0.001) items.push({ x: a[4], y: a[5], end: z[4], size, text });
    };
    const move = (x, y) => { tlm = times([1, 0, 0, 1, x, y], tlm); tm = tlm; };
    for (let token, n = 0; (token = lexer.next(false)) !== undefined;) {
      if (!(token instanceof Op)) { args.push(token); if (args.length > 400) args = args.slice(-40); continue; }
      const a = args; args = []; if (++n > 3_000_000) break;
      switch (token.op) {
        case 'q': saved.push([ctm, { ...g }]); break; case 'Q': if (saved.length) [ctm, g] = saved.pop(); break;
        case 'cm': if (a.length >= 6) ctm = times(a.slice(-6), ctm); break;
        case 'BT': tm = tlm = ONE; break; case 'ET': break;
        case 'Tf': { const name = nameOf(a[a.length - 2]), ref = list('Font', name); g.size = Number(a[a.length - 1]) || 0; const key = ref instanceof Ref ? ref.num : ref; if (ref && !fonts.has(key)) fonts.set(key, await readFont(file, ref)); g.font = ref ? fonts.get(key) : null; break; }
        case 'Tc': g.tc = Number(a[0]) || 0; break; case 'Tw': g.tw = Number(a[0]) || 0; break; case 'Tz': g.th = (Number(a[0]) || 100) / 100; break; case 'TL': g.tl = Number(a[0]) || 0; break; case 'Ts': g.rise = Number(a[0]) || 0; break; case 'Tr': g.mode = Number(a[0]) || 0; break;
        case 'Td': move(Number(a[0]) || 0, Number(a[1]) || 0); break; case 'TD': g.tl = -(Number(a[1]) || 0); move(Number(a[0]) || 0, Number(a[1]) || 0); break; case 'T*': move(0, -g.tl); break;
        case 'Tm': if (a.length >= 6) tm = tlm = a.slice(-6).map(Number); break;
        case 'Tj': show(a[a.length - 1]); break; case "'": move(0, -g.tl); show(a[a.length - 1]); break; case '"': g.tw = Number(a[0]) || 0; g.tc = Number(a[1]) || 0; move(0, -g.tl); show(a[2]); break;
        case 'TJ': for (const one of Array.isArray(a[a.length - 1]) ? a[a.length - 1] : []) { if (typeof one === 'number') tm = times([1, 0, 0, 1, (-one / 1000) * g.size * g.th, 0], tm); else show(one); } break;
        case 'm': pen = start = at(a[0], a[1]); break; case 'l': { const p = at(a[0], a[1]); if (pen) lines.push([...pen, ...p]); pen = p; break; } case 'c': case 'v': case 'y': pen = at(a[a.length - 2], a[a.length - 1]); break; case 'h': if (pen && start) lines.push([...pen, ...start]); pen = start; break;
        case 're': { const [x, y, w, h] = a.map(Number), p = at(x, y), q = at(x + w, y + h), [x0, x1] = [Math.min(p[0], q[0]), Math.max(p[0], q[0])], [y0, y1] = [Math.min(p[1], q[1]), Math.max(p[1], q[1])]; if (x1 - x0 < 3 || y1 - y0 < 3) lines.push(x1 - x0 < y1 - y0 ? [(x0 + x1) / 2, y0, (x0 + x1) / 2, y1] : [x0, (y0 + y1) / 2, x1, (y0 + y1) / 2]); else lines.push(['box', x0, y0, x1, y1]); break; }
        case 'S': case 's': case 'B': case 'B*': case 'b': case 'b*': case 'f': case 'F': case 'f*': { const stroke = /^[SsBb]/.test(token.op); for (const one of lines) { if (one[0] !== 'box') rule(...one); else if (stroke) { const [, x0, y0, x1, y1] = one; rule(x0, y0, x0, y1); rule(x1, y0, x1, y1); rule(x0, y0, x1, y0); rule(x0, y1, x1, y1); } } lines = []; pen = null; break; }
        case 'n': lines = []; pen = null; break;
        case 'BI': { const { b } = lexer; let p = lexer.p; while (p + 3 < b.length && !(WHITE.has(b[p]) && b[p + 1] === 69 && b[p + 2] === 73 && !isRegular(b[p + 3]))) p++; lexer.p = p + 3; images++; break; }          // ảnh vẽ thẳng trong dòng: nhảy tới EI
        case 'Do': { const ref = list('XObject', nameOf(a[0])), x = file.get(ref); if (!x?.dict) break; if (nameOf(file.get(x.dict.get('Subtype'))) === 'Image') { images++; break; } if (depth > 8) break; const m = file.get(x.dict.get('Matrix')); await run(await file.data(ref), x.dict.get('Resources') ?? resources, Array.isArray(m) ? times(m.map((v) => Number(file.get(v)) || 0), ctm) : ctm, depth + 1); break; }
        default: break;
      }
    }
  }
  await run(all, page.Resources, [1, 0, 0, 1, -box[0], -box[1]], 0);
  return { width: box[2] - box[0], height: box[3] - box[1], items, rules, lost, images };
}

/* ------------------------------------------------------------------ ghép chữ thành dòng, thành ô --- */
/** Số chú thích nhỏ, nhô cao, kiểu ⁽¹³⁾: bỏ, kẻo dính vào con số đứng trước ("27.399.465.000" + "(13)"). */
const isMark = (item, line) => item.size < line.size * 0.82 && /^[\s(]*\d{0,2}[\s)]*$/.test(item.text);
/** Gom các mẩu chữ cùng một hàng, bỏ số chú thích, xếp từ trái sang. */
function groupRows(items) {
  const rows = [];
  for (const item of [...items].filter((one) => one.text.trim()).sort((a, b) => b.size - a.size || b.y - a.y || a.x - b.x)) {
    const row = rows.find((one) => (item.size < one.size * 0.82 ? item.y - one.y > -one.size * 0.35 && item.y - one.y < one.size * 0.7 : Math.abs(item.y - one.y) < one.size * 0.35)); if (row) row.items.push(item); else rows.push({ y: item.y, size: item.size, items: [item] });
  }
  return rows.sort((a, b) => b.y - a.y).map((row) => ({ ...row, kept: row.items.filter((one) => !isMark(one, row)).sort((a, b) => a.x - b.x) }));
}
/** Mỗi hàng thành một dòng chữ. Khoảng cách rộng hơn một phần tư cỡ chữ là một dấu cách. */
function toLines(items) {
  return groupRows(items).map((row) => {
    let text = '', end = null; for (const one of row.kept) { if (end !== null && one.x - end > row.size * 0.22 && !/\s$/.test(text) && !/^\s/.test(one.text)) text += ' '; text += one.text; end = one.end; }
    return { y: row.y, x: row.kept[0]?.x ?? 0, size: row.size, text: text.replace(/\s+/g, ' ').trim() };
  }).filter((row) => row.text);
}
/**
 * Đường dự phòng cho bảng không có kẻ khung: tách cột theo mép trái của chữ. Trong một hàng, khoảng trống rộng hơn một cỡ chữ là sang ô khác; mép trái nào lặp lại từ ba hàng trở lên là một cột.
 * Không biết được hàng nào của bảng, nhưng chữ của từng cột liền mạch, đủ để tìm một câu dài.
 */
function toColumns(items) {
  const pieces = [];
  for (const line of groupRows(items)) { let piece = null; for (const one of line.kept) { if (piece && one.x - piece.end < line.size * 1.1) { piece.text += one.x - piece.end > line.size * 0.22 && !/\s$/.test(piece.text) && !/^\s/.test(one.text) ? ` ${one.text}` : one.text; piece.end = one.end; } else pieces.push(piece = { x: one.x, end: one.end, y: line.y, text: one.text }); } }
  const edges = []; for (const { x } of [...pieces].sort((a, b) => a.x - b.x)) { const last = edges[edges.length - 1]; if (last && x - last.x < 4) last.n++; else edges.push({ x, n: 1 }); }
  const cols = edges.filter((one) => one.n >= 3); if (cols.length < 2) return pieces.map((one) => one.text).join('\n');
  const out = cols.map(() => []); for (const one of pieces) { let i = 0; while (i + 1 < cols.length && cols[i + 1].x <= one.x + 4) i++; out[i].push(one.text); }
  return out.map((list) => list.join('\n')).join('\n\n');
}
/** Gộp các đoạn kẻ thẳng hàng, nối đuôi nhau. */
function mergeRules(list) {
  const out = []; for (const [at, from, to] of [...list].sort((a, b) => a[0] - b[0] || a[1] - b[1])) { const had = out.find((one) => Math.abs(one[0] - at) < 1.5 && from <= one[2] + 2.5 && to >= one[1] - 2.5); if (had) { had[1] = Math.min(had[1], from); had[2] = Math.max(had[2], to); } else out.push([at, from, to]); }
  return out;
}
/** Chữ nằm trong ô nào của bảng kẻ khung. Ô là khoảng giữa hai đường dọc và hai đường ngang gần nhất ôm lấy mẩu chữ. */
function toBlocks(page) {
  const v = mergeRules(page.rules.v), h = mergeRules(page.rules.h), cells = new Map(), free = [];
  for (const item of page.items) {
    if (!item.text.trim()) continue; const x = (item.x + Math.min(item.end, item.x + item.size * 2)) / 2, y = item.y + item.size * 0.25; let left = null, right = null, top = null, bottom = null;
    for (const [at, from, to] of v) if (from <= y && to >= y) { if (at <= x + 1 && (left === null || at > left)) left = at; if (at > x + 1 && (right === null || at < right)) right = at; }
    if (left !== null && right !== null) for (const [at, from, to] of h) if (from <= x && to >= x) { if (at <= y + 1 && (bottom === null || at > bottom)) bottom = at; if (at > y + 1 && (top === null || at < top)) top = at; }
    // Ô bị ngắt trang thì thiếu nét ngang ở mép trang: lấy đầu mút của hai đường dọc ôm lấy nó.
    if (left !== null && right !== null && (top === null || bottom === null)) { const sides = v.filter(([at, from, to]) => (at === left || at === right) && from <= y && to >= y); if (bottom === null) bottom = Math.max(...sides.map((one) => one[1])); if (top === null) top = Math.min(...sides.map((one) => one[2])); }
    if (left === null || right === null) { free.push(item); continue; }
    const key = [left, right, top, bottom].map((n) => Math.round(n / 2)).join(':'); if (!cells.has(key)) cells.set(key, { left, right, top, bottom, items: [] }); cells.get(key).items.push(item);
  }
  // Mỗi hàng của bảng là các ô có cùng mép trên; ô gộp nhiều hàng thì đứng ở hàng đầu.
  const rows = []; for (const cell of [...cells.values()].sort((a, b) => b.top - a.top || a.left - b.left)) { const text = toLines(cell.items).map((line) => line.text).join('\n'), row = rows.find((one) => Math.abs(one.top - cell.top) < 3), piece = { left: cell.left, right: cell.right, text }; if (row) row.cells.push(piece); else rows.push({ kind: 'row', top: cell.top, cells: [piece] }); }
  const lines = toLines(free).map((line) => ({ kind: 'line', top: line.y, x: line.x, size: line.size, text: line.text }));
  return [...rows.map((row) => ({ ...row, cells: row.cells.sort((a, b) => a.left - b.left) })), ...lines].sort((a, b) => b.top - a.top);
}

/**
 * Chữ trong một tệp PDF.
 * @param {Uint8Array|ArrayBuffer} input
 * @returns {Promise<{ok:boolean, problem?:'khong-phai-pdf'|'mat-khau'|'anh-quet'|'phong-la'|'hong', pages:number, blocks:{kind:'row'|'line', page:number, text?:string, cells?:{left:number,right:number,text:string}[]}[], text:string, columns?:string}>}
 *   blocks: từng dòng, từng hàng của bảng · text: đọc theo hàng · columns: đọc theo cột, dùng khi bảng không có kẻ khung
 */
export async function readPdf(input, { maxPages = 300, rest = () => new Promise((resolve) => setTimeout(resolve)) } = {}) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input || 0), fail = (problem, pages = 0) => ({ ok: false, problem, pages, blocks: [], text: '' });
  if (!looksLikePdf(bytes)) return fail('khong-phai-pdf');
  try {
    const file = new PdfFile(bytes); file.scan(); await file.unpack(); if (file.get(file.trailer.get('Encrypt'))) return fail('mat-khau');
    const pages = file.pages(maxPages), fonts = new Map(), blocks = [], columns = []; let lost = 0, images = 0, letters = 0, since = Date.now();
    // Trên iPad phần nền chạy chung luồng với giao diện: tệp dài thì cứ vài trang nhả luồng một nhịp, màn hình không khựng.
    for (const [i, one] of pages.entries()) { if (Date.now() - since > 16) { await rest(); since = Date.now(); } const page = await readPage(file, one, fonts); columns.push(toColumns(page.items)); lost += page.lost; images += page.images; for (const block of toBlocks(page)) { letters += block.text?.length || block.cells.reduce((n, cell) => n + cell.text.length, 0); blocks.push({ ...block, page: i + 1 }); } }
    if (!pages.length) return fail('hong'); if (letters < 20) return fail(lost > 20 ? 'phong-la' : images ? 'anh-quet' : 'hong', pages.length);
    return { ok: true, pages: pages.length, blocks, columns: columns.join('\n\n'), text: blocks.map((block) => (block.kind === 'row' ? block.cells.map((cell) => cell.text).filter(Boolean).join('\n') : block.text)).join('\n') };
  } catch { return fail('hong'); }
}
export function looksLikePdf(bytes) { for (let i = 0; i < Math.min(1024, bytes.length - 4); i++) if (bytes[i] === 37 && bytes[i + 1] === 80 && bytes[i + 2] === 68 && bytes[i + 3] === 70) return true; return false; }
export const PDF_PROBLEM = Object.freeze({ 'khong-phai-pdf': 'Tệp này không phải PDF.', 'mat-khau': 'Tệp PDF có đặt mật khẩu nên máy không đọc được chữ.', 'anh-quet': 'Tệp PDF là ảnh quét, không có chữ để đọc.', 'phong-la': 'Tệp PDF dùng phông không kèm bảng chữ nên máy không đọc được.', hong: 'Không đọc được tệp PDF này.' });
