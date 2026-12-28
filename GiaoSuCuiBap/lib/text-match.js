/* ============================================================================
 *  SO CHỮ TIẾNG VIỆT — đúng dấu, đúng từ, đúng cụm (4.26.0)
 *
 *  LỖI TÌM RA NGÀY 25/12/2026 (chạy trên 32 gói thật lấy từ Báo Đấu thầu): bản cũ bỏ hết dấu rồi tìm MẨU CHỮ.
 *      "cống"    ra 25 gói có "thi công", "công trình" — không gói nào có cống
 *      "kè"      ra "thiết kế", "kết cấu", "kênh"
 *      ô "Không chứa từ" gõ "trụ sở" loại oan 13/15 gói thủy lợi, vì "sở" bỏ dấu trùng "số" trong "Gói thầu số…"
 *
 *  LUẬT MỚI
 *    1. So theo TỪ trọn vẹn: "kè" không nằm trong "kênh".
 *    2. Gõ CÓ DẤU thì so có dấu. Gõ KHÔNG DẤU ("ho chua nuoc") thì vẫn nhận mọi cách đánh dấu, như thói quen gõ nhanh.
 *    3. Hai kiểu đặt dấu là một: "thuỷ" = "thủy", "hoà" = "hòa", "quý" = "qúy".
 *    4. Tên gói trên e-GP ghi hoàn toàn không dấu thì so không dấu, để không bỏ sót hồ sơ nhập kiểu cũ.
 *    5. Chữ và số tách nhau: "QL27" = "QL.27" = "QL 27"; "N1" = "N-1".
 *    6. Từ đơn dễ nhầm nghĩa: "hồ" không nhận "hồ sơ", "Hồ Chí Minh"; "cầu" không nhận "yêu cầu", "nhu cầu".
 *       Muốn tìm đúng các cụm đó thì gõ cả cụm. Gõ nhanh "ke", "dap", "cong" thì hiểu là kè, đập, cống.
 *
 *  Tệp thuần tính toán: không mạng, không bộ nhớ lưu trữ, không giao diện.
 * ========================================================================== */

/* Dấu thanh (huyền, sắc, hỏi, ngã, nặng) tách khỏi dấu của nguyên âm (ă â ê ô ơ ư). Dời dấu thanh về cuối từ thì mọi
   kiểu đặt dấu thanh cho cùng một chuỗi. */
const TONE = /[\u0300\u0301\u0303\u0309\u0323]/;
const MARKS = /[\u0300-\u036f]/g;

/** Dạng so CÓ DẤU của một từ (chữ thường, dấu thanh ở cuối). */
export function accentKey(word) {
  let base = '', tone = '';
  for (const ch of String(word ?? '').normalize('NFD').toLowerCase()) {
    if (TONE.test(ch)) tone = ch; else base += ch;
  }
  return base.normalize('NFC') + tone;
}
/** Dạng so KHÔNG DẤU của một từ. */
export function plainKey(word) {
  return String(word ?? '').normalize('NFD').replace(MARKS, '').replace(/[đĐ]/g, 'd').toLowerCase();
}

/* Ranh giới giữa hai đoạn chữ khác nhau (tên gói | tên dự án): một cụm không được khớp vắt qua chỗ này. */
const EDGE = Object.freeze({ a: '\u0000', p: '\u0000', at: -1, to: -1 });
const WORD = /[\p{L}\p{M}]+|\p{N}+/gu, CAPITAL = /^\p{Lu}\p{M}*\p{Ll}/u;

/* Tiếng Việt chỉ có vài nghìn âm tiết: mỗi âm tiết tính dạng so một lần rồi nhớ (lần gõ đầu trên kho 3.000 gói nhanh gấp nhiều lần). */
const syllables = new Map();
function keysOf(raw) {
  let hit = syllables.get(raw);
  if (hit) return hit;
  hit = Object.freeze([accentKey(raw), plainKey(raw)]);
  if (syllables.size < 20000) syllables.set(raw, hit);
  return hit;
}
/** Tách một đoạn chữ thành các từ, kèm vị trí trong chuỗi NFC (để tô đậm chỗ khớp). */
export function wordsOf(text) {
  const source = String(text ?? '').normalize('NFC'), out = [];
  WORD.lastIndex = 0;
  for (let m = WORD.exec(source); m; m = WORD.exec(source)) {
    const raw = m[0], digits = raw.charCodeAt(0) < 58, [a, p] = digits ? [raw, raw] : keysOf(raw);
    out.push({ a, p, at: m.index, to: m.index + raw.length, cap: !digits && raw[0] !== raw[0].toLowerCase() && CAPITAL.test(raw) });
  }
  return out;
}

/* Lọc nhanh trên kho 3.000 gói gọi lại cùng một tên gói rất nhiều lần: nhớ phần đã tách. Đầy thì bỏ nửa cũ nhất. */
const KEEP = 6000;
const seen = new Map();
function analysed(text) {
  const key = String(text ?? '');
  let hit = seen.get(key);
  if (hit) return hit;
  const words = wordsOf(key);
  hit = { words, accented: words.some((w) => w.a !== w.p) };
  if (seen.size >= KEEP) { let n = KEEP / 2; for (const old of seen.keys()) { seen.delete(old); if (--n <= 0) break; } }
  seen.set(key, hit);
  return hit;
}
/** Các từ của một đoạn chữ, nhớ lại lần sau (wordsOf thì tính mới mỗi lần). Vị trí tính trên chuỗi NFC. */
export const wordsIn = (text) => analysed(text).words;
function sheetOf(text) {
  const parts = (Array.isArray(text) ? text : [text]).filter((part) => part !== null && part !== undefined && part !== '').map(analysed);
  if (parts.length === 1) return parts[0];
  return { words: parts.flatMap((part, i) => (i ? [EDGE, ...part.words] : part.words)), accented: parts.some((part) => part.accented) };
}

/* TỪ ĐỒNG ÂM KHÁC NGHĨA. Gõ ĐÚNG MỘT từ "hồ" là tìm hồ nước, không phải "hồ sơ" hay "Hồ Chí Minh". Muốn các cụm đó thì gõ cả cụm. */
const NOT_THIS = new Map(Object.entries({
  'hồ': ['hồ sơ', 'hồ chí minh', 'hồ bơi', 'hồ cá'], 'đường': ['đường ống', 'đường dây', 'đường kính', 'đường điện', 'đường cáp', 'đường truyền'], 'cầu': ['yêu cầu', 'nhu cầu', 'toàn cầu', 'cầu thang', 'cầu lông', 'cầu truyền hình'],
  'kênh': ['kênh truyền hình', 'kênh thông tin', 'kênh phân phối'], 'đập': ['đập phá', 'đập bỏ', 'đập dỡ'], 'cống': ['cống hiến'], 'tràn': ['tràn dầu', 'tràn lan']
}).map(([word, phrases]) => [plainKey(word), phrases.map((phrase) => {
  const words = wordsOf(phrase); return { words, back: words.findIndex((w) => w.a === accentKey(word)), word: accentKey(word) };
})]));
/* "HỒ" TRONG TÊN RIÊNG không phải hồ nước: xã Vân Hồ, xã Hồ Tràm, phường Tây Hồ, đường Hồ Xuân Hương, phố Hồ Tùng Mậu. Nhận ra nhờ chữ hoa và chữ đứng liền trước, nên tên
   viết hoa toàn bộ hoặc không dấu thì không xét (thà hiện thừa). */
const HO = accentKey('hồ'), AREA = new Set(['xã', 'phường', 'huyện', 'quận', 'thôn', 'trấn', 'ấp', 'bản', 'buôn', 'làng', 'phố'].map(accentKey)), STREET = new Set(['đường', 'phố'].map(accentKey)), LAKE_NEXT = new Set(['chứa', 'thủy', 'đập', 'điều', 'số'].map(accentKey));
function properName(words, at) {
  const word = words[at], before = words[at - 1], next = words[at + 1];
  if (word.a !== HO || !word.cap || !before?.a || before.to + 1 !== word.at || /^\d/.test(before.p)) return false;
  if (STREET.has(before.a) || AREA.has(before.a)) return Boolean(next?.cap) && !LAKE_NEXT.has(next.a);
  return before.cap && AREA.has(words[at - 2]?.a);
}
/** `asked`: mọi từ người dùng đã gõ. Gõ đủ cả cụm ("hồ sơ") thì không còn là nhầm nghĩa. */
function falseFriend(words, at, accented, asked) {
  const side = accented ? 'a' : 'p';
  if (accented && asked.size < 2 && properName(words, at)) return true;
  return Boolean(NOT_THIS.get(words[at].p)?.some(({ words: phrase, back, word }) => (!accented || words[at].a === word) && at - back >= 0
    && !phrase.every((w) => asked.has(w.p))
    && phrase.every((w, i) => words[at - back + i]?.[side] === w[side])
    // Tên ghi không dấu: "HO SO 4" là hồ số 4, không phải hồ sơ.
    && (accented || !/^\d/.test(words[at - back + phrase.length]?.p || ''))));
}

/* GÕ NHANH KHÔNG DẤU. Một chữ như "ke", "dap", "cong" bỏ dấu thì trùng quá nhiều từ (thiết kế, đắp đất, thi công). Khi CẢ ô chỉ
   gồm một từ nghề dưới đây thì hiểu là đúng từ nghề đó; gõ thêm chữ khác thì trở về cách nhận mọi kiểu dấu. */
const QUICK = new Map(['kè', 'hồ', 'đập', 'kênh', 'mương', 'cống', 'tràn', 'đê', 'suối', 'sông', 'cầu', 'đường', 'hồ chứa', 'hồ chứa nước', 'hồ đập', 'kênh mương', 'trạm bơm',
  'thủy lợi', 'khoan phụt', 'chống thấm', 'sạt lở', 'chống sạt lở', 'nạo vét', 'thoát lũ', 'thoát nước', 'cấp nước', 'nước sạch', 'chiếu sáng', 'san lấp', 'đập dâng', 'kè suối', 'kè sông', 'tràn xả lũ',
  'cống hộp', 'đường ống', 'đường dây', 'hạ tầng', 'hạ tầng kỹ thuật', 'khu dân cư', 'tái định cư', 'trường học', 'trụ sở', 'nhà văn hóa', 'cây xanh', 'bê tông'].map((word) => [plainKey(word), word]));
/** Chữ người dùng gõ, hiểu lại nếu là một từ nghề gõ không dấu ("ke" → "kè"). */
export function intended(phrase) {
  const text = String(phrase ?? '').normalize('NFC').replace(/\s+/g, ' ').trim(), bare = text.replace(/^"|"$/g, '');
  return plainKey(bare) === bare.toLowerCase() && QUICK.has(plainKey(bare)) ? QUICK.get(plainKey(bare)) : text;
}

/**
 * Các vị trí mà cụm `needle` (mảng từ) xuất hiện liền nhau trong `sheet`.
 * `exact`: so có dấu. `live`: ô lọc nhanh, chữ đang gõ dở vẫn nhận (từ cuối so phần đầu, dãy số so mẩu).
 */
/** Chữ đang gõ dở (ô lọc nhanh): so phần đầu của từ; đã gõ dấu thanh thì phải đúng dấu thanh đó ("kế" không nhận "kênh"). */
function begins(have, want, exact) {
  if (!exact || want.a === want.p) return have.p.startsWith(want.p);
  const tone = TONE.test(want.a.slice(-1)) ? want.a.slice(-1) : '', base = tone ? want.a.slice(0, -1) : want.a;
  return have.a.startsWith(base) && (!tone || have.a.endsWith(tone));
}
/** Cụm có trong đoạn chữ không (không phải chữ đang gõ dở). Cùng luật với `places`, viết thẳng vì chạy nhiều nhất. */
function found({ words, accented }, needle, exact, asked) {
  const side = exact ? 'a' : 'p', n = needle.length, first = needle[0][side];
  outer: for (let i = 0; i + n <= words.length; i++) {
    if (words[i][side] !== first) continue;
    for (let j = 1; j < n; j++) if (words[i + j][side] !== needle[j][side]) continue outer;
    if (n === 1 && falseFriend(words, i, accented, asked)) continue;
    return true;
  }
  return false;
}
function* places(sheet, needle, { exact, live, asked = NONE }) {
  const { words } = sheet, side = exact ? 'a' : 'p', n = needle.length;
  outer: for (let i = 0; i + n <= words.length; i++) {
    for (let j = 0; j < n; j++) {
      const have = words[i + j], want = needle[j];
      if (have[side] === want[side]) continue;
      if (!live || have === EDGE || !(/^\d{2,}$/.test(want.p) ? have.p.includes(want.p) : j === n - 1 && begins(have, want, exact))) continue outer;
    }
    if (n === 1 && !live && falseFriend(words, i, sheet.accented, asked)) continue;
    yield i;
  }
}

const NONE = Object.freeze(new Set());
const askedOf = (words) => new Set(words.map((w) => w.p));
/* Một lượt gom dự án hỏi cùng vài cụm từ hàng chục nghìn lần: phần đọc cụm chỉ làm một lần. */
const phrasesSeen = new Map();
/** Cụm từ đã hiểu ("ke" → "kè") và tách từ. `exact`: có gõ dấu. */
export function phraseOf(phrase) {
  const key = String(phrase ?? ''); let hit = phrasesSeen.get(key);
  if (!hit) {
    const words = wordsOf(intended(key));
    hit = Object.freeze({ words, exact: words.some((w) => w.a !== w.p), asked: askedOf(words) });
    if (phrasesSeen.size >= 2000) phrasesSeen.clear();
    phrasesSeen.set(key, hit);
  }
  return hit;
}
const QUOTES = /[“”„‟«»″]/g;
/** Cắt một ô nhập thành các mẩu: "cụm trong ngoặc", -loại, và từng từ. Ngoặc kép cong của iPad cũng là ngoặc kép. */
function pieces(query) {
  return (String(query ?? '').replace(QUOTES, '"').match(/-?"[^"]+"|-?[^\s"]+/g) || []).map((raw) => {
    const exclude = raw.startsWith('-') && raw.length > 1;
    return { exclude, words: wordsOf((exclude ? raw.slice(1) : raw).replace(/"/g, ' ')) };
  }).filter((piece) => piece.words.length);
}
const typedAccents = (list) => list.some((piece) => piece.words.some((w) => w.a !== w.p));

/**
 * Biên dịch một ô từ khoá: MỌI mẩu đều phải có (thứ tự nào cũng được), mẩu có dấu trừ thì không được có.
 * Trả về hàm nhận một chuỗi, hoặc một mảng chuỗi (tên gói, tên dự án…).
 */
export function compileQuery(query, { live = false } = {}) {
  const list = pieces(live ? query : intended(query)), exact = typedAccents(list), asked = askedOf(list.flatMap((piece) => piece.words));
  return (text) => {
    if (!list.length) return true;
    const sheet = sheetOf(text), mode = { exact: exact && sheet.accented, live, asked };
    return list.every((piece) => {
      const found = !places(sheet, piece.words, mode).next().done;
      return piece.exclude ? !found : found;
    });
  };
}
export function matchesQuery(text, query, options) { return compileQuery(query, options)(text); }

/** Tách danh sách cụm: dấu phẩy, chấm phẩy, gạch đứng, xuống dòng, hoặc mỗi cụm trong ngoặc kép. Không có dấu tách thì cả ô là MỘT cụm. */
export function splitPhrases(value, max = 40) {
  const text = String(value ?? '').normalize('NFC').replace(QUOTES, '"'), out = [];
  const push = (part) => { const clean = part.replace(/"/g, ' ').replace(/\s+/g, ' ').trim().replace(/^-+\s*/, ''); if (clean && wordsOf(clean).length && !out.some((had) => accentPhrase(had) === accentPhrase(clean))) out.push(clean); };
  const quoted = /-?"([^"]+)"/g;
  let rest = '', last = 0;
  for (const m of text.matchAll(quoted)) { rest += `${text.slice(last, m.index)},`; push(m[1]); last = m.index + m[0].length; }
  rest += text.slice(last);
  for (const part of rest.split(/[,;|\n\r\u3001]+/)) push(part);
  return out.slice(0, max);
}
const accentPhrase = (phrase) => wordsOf(phrase).map((w) => w.a).join(' ');

/** Cụm từ (liền nhau, đúng thứ tự) có trong đoạn chữ không. */
export function hasPhrase(text, phrase) {
  const { words, exact } = phraseOf(phrase);
  if (!words.length) return false;
  const sheet = sheetOf(text);
  return found(sheet, words, exact && sheet.accented, NONE);
}
/** Cụm ĐẦU TIÊN trong danh sách loại trừ có mặt trong đoạn chữ; không có thì trả chuỗi rỗng. */
export function excludedBy(text, exclude) {
  return splitPhrases(exclude).find((phrase) => hasPhrase(text, phrase)) || '';
}
export function matchesExcludeKeywords(text, exclude) { return !excludedBy(text, exclude); }

/** Các từ của ô từ khoá KHÔNG có trong đoạn chữ (để nói rõ vì sao một gói bị loại). */
export function missingWords(text, query) {
  const typed = intended(query), sheet = sheetOf(text), exact = typedAccents(pieces(typed)) && sheet.accented;
  const source = String(typed).normalize('NFC').replace(QUOTES, '"').match(/-?"[^"]+"|-?[^\s"]+/g) || [];
  return source.map((raw) => ({ raw: raw.replace(/^-/, '').replace(/"/g, '').trim(), exclude: raw.startsWith('-') && raw.length > 1, words: wordsOf(raw) }))
    .filter((piece) => piece.words.length && !piece.exclude && places(sheet, piece.words, { exact, live: false, asked: askedOf(wordsOf(typed)) }).next().done).map((piece) => piece.raw);
}

/**
 * Mức khớp của một cụm từ gợi ý với một đoạn chữ:
 *   3 — có nguyên cụm, đúng thứ tự;  2 — có đủ mọi từ, rải rác;  1 — có một phần;  0 — không có từ nào.
 * `share`: tỷ lệ từ tìm thấy (0…1).
 */
export function matchLevel(text, phrase) {
  const { words, exact: typed, asked } = phraseOf(phrase);
  if (!words.length) return { level: 0, share: 0 };
  const sheet = sheetOf(text), exact = typed && sheet.accented;
  if (found(sheet, words, exact, asked)) return { level: 3, share: 1 };
  if (words.length === 1) return { level: 0, share: 0 };
  const seen = words.filter((word) => found(sheet, [word], exact, asked)).length;
  return { level: seen === words.length ? 2 : seen ? 1 : 0, share: seen / words.length };
}

const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** HTML an toàn của đoạn chữ, tô đậm (<mark>) đúng những chỗ khớp. Có nguyên cụm thì tô cả cụm; không thì tô từng từ. */
export function markHtml(text, phrases) {
  const source = String(text ?? '').normalize('NFC'), sheet = analysed(source), spans = [];
  for (const phrase of [].concat(phrases || [])) {
    const { words, exact, asked } = phraseOf(phrase);
    if (!words.length) continue;
    const mode = { exact: exact && sheet.accented, live: false, asked };
    let whole = false;
    for (const i of places(sheet, words, mode)) { whole = true; spans.push([sheet.words[i].at, sheet.words[i + words.length - 1].to]); }
    if (!whole && words.length > 1) for (const word of words) for (const i of places(sheet, [word], mode)) spans.push([sheet.words[i].at, sheet.words[i].to]);
  }
  if (!spans.length) return escapeHtml(source);
  spans.sort((x, y) => x[0] - y[0] || y[1] - x[1]);
  let html = '', at = 0;
  for (const [from, to] of spans) {
    if (to <= at) continue;
    const start = Math.max(from, at);
    html += `${escapeHtml(source.slice(at, start))}<mark>${escapeHtml(source.slice(start, to))}</mark>`;
    at = to;
  }
  return html + escapeHtml(source.slice(at));
}

/* --------------------------------------------------------------------------
 *  TÊN DỰ ÁN / TÊN KẾ HOẠCH
 *
 *  Tên kế hoạch trên e-GP luôn mở đầu bằng "Kế hoạch lựa chọn nhà thầu …". Để nguyên mà so thì gõ "nhà" ra mọi kế hoạch,
 *  còn loại "nhà" thì mất sạch. Bỏ phần mở đầu khuôn sáo đó, giữ phần nói về công trình.
 * ------------------------------------------------------------------------ */
const PLAN_OPENING = new RegExp('^[\\s"\'(]*(?:(?:quyet dinh|to trinh)\\s+)?(?:(?:phe duyet|dieu chinh|bo sung)[\\s,]+)*'
  + '(?:ke hoach(?: tong the)? lua chon (?:nha thau|nha dau tu)|ke hoach lcnt|kh ?lcnt)'
  + '(?:[\\s,]*(?:\\(?(?:bo sung|dieu chinh|dieu chinh bo sung|tong the|dot|lan|giai doan)(?:\\s+(?:so\\s+)?(?:\\d+|[ivx]+))?\\)?))*'
  + '[\\s:,.\\-–—]*(?:(?:doi voi|cua|cho|thuoc)\\s+)?(?:(?:cac\\s+)?goi thau(?:\\s+(?:thuoc|cua|cho))?[\\s:,\\-–—]+)?(?:(?:thuoc|cua|cho)\\s+)?(?:(?:du an|du toan|cong trinh)[\\s:,\\-–—]+)?');
export function planTopic(name) {
  const source = String(name ?? '').normalize('NFC').replace(/\s+/g, ' ').trim();
  if (!source) return '';
  const folded = [...source].map((ch) => { const base = plainKey(ch); return base.length === ch.length ? base : (base[0] || ' ').padEnd(ch.length, ' '); }).join('');
  const cut = folded.match(PLAN_OPENING)?.[0].length || 0;
  return source.slice(cut).trim();
}
/** Các chữ nói về CÔNG TRÌNH của một bản ghi, ngoài tên gói: tên dự án, chủ đề của kế hoạch. */
export function projectTexts(record = {}) {
  const out = [];
  for (const value of [record.projectName, record.planTopic, record.planName]) {
    const topic = planTopic(value);
    if (topic && !out.includes(topic)) out.push(topic);
  }
  return out;
}
/** Tên dự án để ghi dưới tên gói thầu. Rỗng khi chưa biết, hoặc khi tên gói đã nói đủ tên dự án rồi. */
export function projectOf(tender = {}) {
  const topic = planTopic(tender?.projectName), key = (text) => wordsOf(text).map((word) => word.p).join(' ');
  return topic && !` ${key(tender.bidName)} `.includes(` ${key(topic)} `) ? topic : '';
}
