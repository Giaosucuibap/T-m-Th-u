/* ============================================================================
 *  NHỚ MANG MÁNG VẪN RA (4.28.0)
 *
 *  Yêu cầu ngày 25/12/2026: "nhiều lúc mình chỉ nhớ 1 vài tên trong công trình hoặc dự án mà không nhớ rõ của ban quản lý dự án hay xã
 *  phường nào thì mình vẫn gõ một vài tên thì bạn có thể tìm luôn cho mình gói đó".
 *
 *  Người nhớ mang máng hay sai ở năm chỗ, mỗi chỗ một cách đỡ:
 *    thừa chữ        "kè suối Đạ Hàm xã Đạ Tẻh" mà tên thật không ghi xã → hỏi riêng từng TÊN RIÊNG ("Đạ Hàm", "Đạ Tẻh"), rồi xếp theo phần nhớ đúng;
 *    sai dấu         "Đa Hàm" / "Đạ Hàm" → tên riêng khác dấu vẫn nhận và ghi rõ là khác dấu; từ nghề ("kè", "cống") thì vẫn phải đúng dấu;
 *    sai chữ         "Đạ Tẻ", "Đạ Hàn" → so với những tên máy đã gặp rồi HỎI LẠI "Có phải anh tìm…", không tự đổi;
 *    chữ viết tắt    "đường BTXM" → tìm cả "đường bê tông xi măng";
 *    kèm điều đã nhớ "khoảng 15 tỷ", "năm 2025", "đã có kết quả" → thành bộ lọc bỏ được, không bắt tên gói phải có những chữ đó.
 *
 *  Tệp thuần tính toán: không mạng, không bộ nhớ lưu trữ, không giao diện.
 * ========================================================================== */
import { wordsOf, wordsIn, missingWords, accentKey, plainKey } from './text-match.js';
import { TRADE_GROUPS, mainWork, worksInRow } from './trade-words.js';
import { editDistance } from './province-names.js';
import { foldSameLength, moneyShort } from './nl-query.js';

/* ------------------------------------------------------------------ chữ nào nặng, chữ nào nhẹ --- */
/* Bảng cụm, xét cụm dài trước: "nhà văn hóa" là từ nghề nhưng "Nguyễn Văn Trỗi" thì "Văn" là tên; "thành phố" là chữ chung nhưng "Tân Thành" là tên. */
const WORK_PHRASES = [...TRADE_GROUPS.flatMap((group) => [...group.words, ...group.near]), 'đường giao thông nông thôn', 'đường giao thông', 'giao thông nông thôn', 'giao thông', 'đường nội đồng', 'mặt đường', 'đường', 'cầu dân sinh', 'cầu', 'thoát nước', 'chiếu sáng', 'cây xanh', 'trường học', 'trường mầm non',
  'trường tiểu học', 'trường trung học cơ sở', 'trường trung học phổ thông', 'trường', 'nhà văn hóa', 'nhà làm việc', 'nhà máy nước', 'nhà máy', 'nhà ở', 'nhà', 'trụ sở làm việc', 'trụ sở', 'trạm y tế', 'trạm', 'bệnh viện', 'khu dân cư', 'khu tái định cư', 'tái định cư', 'san nền', 'vỉa hè', 'hẻm', 'ngõ', 'quốc lộ',
  'tỉnh lộ', 'bê tông xi măng', 'bê tông cốt thép', 'bê tông nhựa', 'bê tông', 'cốt thép', 'nội đồng', 'liên thôn', 'liên xã', 'nông thôn', 'chợ', 'bờ trái', 'bờ phải', 'bờ tả', 'bờ hữu', 'bờ', 'thượng lưu', 'hạ lưu', 'trung tâm xã', 'kênh chính', 'kênh nhánh', 'hệ thống', 'hạ tầng kỹ thuật', 'hạ tầng',
  'đường ống', 'giếng khoan', 'đường dây', 'khắc phục', 'khẩn cấp', 'gia cố', 'kiên cố hóa', 'xử lý', 'bảo vệ', 'tường chắn', 'tường kè', 'taluy', 'mái', 'thân đập', 'cửa van', 'lũ', 'nước'];
const COMMON_PHRASES = ['gói thầu số', 'gói thầu', 'gói số', 'gói', 'thầu', 'thi công xây dựng', 'thi công', 'xây dựng', 'xây lắp', 'xây mới', 'lắp đặt', 'công trình', 'hạng mục', 'toàn bộ', 'chi phí', 'thiết bị', 'dự phòng', 'dự án', 'đầu tư', 'phần còn lại', 'cung cấp', 'mua sắm', 'thực hiện', 'địa bàn', 'thành phố', 'khu vực',
  'giai đoạn', 'bổ sung', 'điều chỉnh', 'hoàn thiện', 'hoàn thành', 'nâng cấp', 'sửa chữa', 'cải tạo', 'mở rộng', 'làm mới', 'duy tu', 'bảo dưỡng', 'bảo đảm', 'kế hoạch', 'lựa chọn', 'nhà thầu', 'khối lượng', 'an toàn giao thông', 'an toàn lao động', 'vệ sinh môi trường', 'bảo vệ môi trường', 'phụ trợ', 'đồng bộ', 'kết hợp',
  'tư vấn', 'giám sát', 'chủ đầu tư', 'ban quản lý dự án', 'ban quản lý', 'ban qlda', 'ủy ban nhân dân', 'công ty', 'cổ phần', 'số', 'và', 'cùng', 'các', 'của', 'thuộc', 'tại', 'trên', 'theo', 'tỉnh', 'huyện', 'xã', 'phường', 'thôn', 'ấp', 'khu', 'năm', 'đợt', 'phần', 'đoạn', 'tuyến', 'từ', 'đến', 'trong', 'ngoài', 'với', 'để',
  'là', 'có', 'những', 'cho', 'về', 'ở', 'qua', 'mới', 'cũ', 'tp', 'tt', 'tx', 'xl', 'tb', 'ubnd', 'qlda', 'đi', 'tới', 'chính', 'phụ', 'khác'];
const SHORT = new Map(Object.entries({ btxm: 'bê tông xi măng', btct: 'bê tông cốt thép', btn: 'bê tông nhựa', bt: 'bê tông', gtnt: 'giao thông nông thôn', gt: 'giao thông', htkt: 'hạ tầng kỹ thuật', tdc: 'tái định cư', kdc: 'khu dân cư', kcn: 'khu công nghiệp', ccn: 'cụm công nghiệp',
  tl: 'thủy lợi', nsh: 'nước sinh hoạt', cnsh: 'cấp nước sinh hoạt', thcs: 'trung học cơ sở', thpt: 'trung học phổ thông', nvh: 'nhà văn hóa', pctt: 'phòng chống thiên tai', csht: 'cơ sở hạ tầng' }));
/** Tra theo chữ đầu: khoá → danh sách cụm, dài trước. `side`: 'a' có dấu, 'p' không dấu. */
const indexBy = (side) => {
  const map = new Map(), add = (phrase, kind) => { const keys = wordsOf(phrase).map((word) => word[side]); if (!map.has(keys[0])) map.set(keys[0], []); map.get(keys[0]).push({ keys, kind }); };
  for (const phrase of WORK_PHRASES) add(phrase, 'work'); for (const phrase of COMMON_PHRASES) add(phrase, 'common'); for (const short of SHORT.keys()) add(short, 'work');
  for (const list of map.values()) list.sort((a, b) => b.keys.length - a.keys.length || Number(b.kind === 'work') - Number(a.kind === 'work'));
  return map;
};
const PHRASES = { a: indexBy('a'), p: indexBy('p') };
/** Trọng số: tên riêng nói đúng công trình nhất, từ nghề nói loại việc, chữ chung gói nào cũng có. */
export const WEIGHT = Object.freeze({ name: 1.6, work: 1, number: 0.5, common: 0.25 });

const known = new Map();
/** Từng chữ của một cụm, kèm loại: 'name' tên riêng · 'work' từ nghề · 'number' số · 'common' chữ chung. */
export function anatomy(phrase) {
  const source = String(phrase ?? '').normalize('NFC');
  let hit = known.get(source);
  if (hit) return hit;
  const words = wordsOf(source).map((word) => ({ ...word, text: source.slice(word.at, word.to), kind: '', size: 1 })), plain = words.every((word) => word.a === word.p), side = plain ? 'p' : 'a';
  for (let i = 0; i < words.length;) {
    const found = (PHRASES[side].get(words[i][side]) || []).find(({ keys }) => keys.every((key, j) => words[i + j]?.[side] === key)), n = found?.keys.length || 1;
    for (let j = i; j < i + n; j++) { words[j].kind = found ? found.kind : /^\d/.test(words[j].p) ? 'number' : words[j].p.length < 2 ? 'common' : 'name'; words[j].size = n; }
    i += n;
  }
  // Tên đất hầu hết có hai chữ. Gõ không dấu thì một nửa tên hay trùng chữ chung ("nam ban", "tuyen quang"): chữ lẻ kéo chữ bên cạnh vào.
  if (plain) words.forEach((word, i) => { if (word.kind !== 'name' || words[i - 1]?.kind === 'name' || words[i + 1]?.kind === 'name') return; const mate = [words[i + 1], words[i - 1]].find((one) => one?.kind === 'common' && one.size === 1 && !['xa', 'thon', 'tinh', 'huyen', 'phuong', 'so', 'va'].includes(one.p)); if (mate) mate.kind = 'name'; });
  hit = Object.freeze(words);
  if (known.size >= 2000) known.clear();
  known.set(source, hit);
  return hit;
}
/** Các đoạn tên riêng liền nhau: "kè suối Đạ Hàm xã Đạ Tẻh" → [Đạ Hàm], [Đạ Tẻh]. Số đứng ngay sau tên thì đi theo tên ("Bảo Lâm 1"). */
export function nameRuns(phrase) {
  const runs = []; let run = null;
  for (const word of anatomy(phrase)) {
    if (word.kind === 'name' || (run && word.kind === 'number')) { if (!run) runs.push(run = []); run.push(word); } else run = null;
  }
  return runs;
}
/** Cụm có tên riêng: đủ rõ để hỏi cả nước mà không ra hàng nghìn gói. Một chữ đơn lẻ không dấu ("nghia") thì chưa đủ rõ. */
export const isNamed = (phrase) => nameRuns(phrase).some((run) => run.filter((word) => word.kind === 'name').length > 1 || (run.length === 1 && anatomy(phrase).some((word) => word.kind === 'work')));

/**
 * Không ra gì thì hỏi riêng từng tên: "kè suối Đạ Hàm xã Đạ Tẻh" → "Đạ Hàm", "Đạ Tẻh"; "sửa chữa hồ Nghĩa" → "hồ Nghĩa". Tối đa ba.
 * Khác với relaxPhrases (chỉ giữ loại công trình), bước này giữ phần CHẮC NHẤT của trí nhớ.
 */
export function namePieces(phrase, limit = 3) {
  const words = anatomy(phrase), out = [], whole = wordsOf(phrase).map((word) => word.p).join(' ');
  const add = (list) => { const text = list.map((word) => word.text).join(' '), key = wordsOf(text).map((word) => word.p).join(' '); if (key && key !== whole && !out.some((had) => had.key === key)) out.push({ key, text }); };
  for (const run of nameRuns(phrase)) {
    const names = run.filter((word) => word.kind === 'name');
    if (names.length < 2) { const at = words.indexOf(run[0]), before = words[at - 1]; if (before?.kind === 'work') add([before, ...run]); else if (names[0].p.length > 3) add(run); continue; }
    // Tên đất hầu hết hai chữ; dài hơn ba chữ là hai tên viết liền ("Đạ Hàm Đạ Tẻh").
    if (run.length <= 3) add(run); else for (let i = 0; i + 1 < run.length; i += 2) add(run.length - i === 3 ? run.slice(i) : run.slice(i, i + 2)), i += run.length - i === 3 ? 1 : 0;
  }
  return out.slice(0, limit).map((piece) => piece.text);
}

/* Âm hay lẫn khi nghe rồi gõ lại: tr/ch, s/x, gi/d/r, i/y, chữ cuối n/ng/nh, t/c/ch. */
export const soundKey = (word) => plainKey(word).replace(/^tr/, 'ch').replace(/^s/, 'x').replace(/^gi(?=[aeouy])|^r/, 'd').replace(/y/g, 'i').replace(/(?:ng|nh)$/, 'n').replace(/(?:ch|c)$/, 't').replace(/h$/, '');
/** Hai chữ không dấu gần giống nhau: đọc lên như nhau, hoặc khác đúng một chữ cái (chữ ngắn quá thì không đoán). */
const resembles = (a, b) => soundKey(a) === soundKey(b) || (Math.min(a.length, b.length) > 2 && editDistance(a, b, 1) <= 1);

/* ------------------------------------------------------------------ khớp một phần --- */
/**
 * Nhớ đúng được bao nhiêu phần của cụm? `share` 0…1 có tính trọng số; `missing` các chữ đáng kể không thấy; `accents` có tên riêng khác dấu.
 */
export function recallShare(texts, phrase) {
  const words = anatomy(phrase), list = (Array.isArray(texts) ? texts : [texts]).filter(Boolean);
  if (!words.length || !list.length) return { share: 0, missing: [], accents: false };
  const lost = new Set(missingWords(list, phrase).flatMap((raw) => wordsOf(raw).map((word) => word.a)));
  // Khác dấu chỉ tính khi CẢ tên riêng đứng liền nhau: "Tà Lài" với "bờ tả" trùng một chữ không dấu là tình cờ.
  const near = new Set(nameRuns(phrase).filter((run) => run.length > 1 && list.some((text) => { const have = wordsIn(text); return have.some((_, i) => run.every((word, j) => have[i + j]?.p === word.p)); })).flat().map((word) => word.at));
  // Nhớ sai một chữ trong tên ("Đạ Hàn" / "Đạ Hàm"): chữ kia đúng chỗ, chữ này gần giống thì tính một nửa để gói đó đứng trên các gói lạ.
  const alike = new Set(nameRuns(phrase).filter((run) => run.length > 1).flatMap((run) => run.filter((word, k) => word.kind === 'name' && list.some((text) => { const have = wordsIn(text); return have.some((_, i) => run.every((one, j) => (j === k ? have[i + j] && have[i + j].p !== one.p && resembles(have[i + j].p, one.p) : have[i + j]?.p === one.p))); }))).map((word) => word.at));
  let all = 0, got = 0, accents = false; const missing = [];
  for (const word of words) {
    const weight = WEIGHT[word.kind]; all += weight;
    if (!lost.has(word.a)) got += weight;
    else if (near.has(word.at)) { got += weight * 0.8; accents = true; }
    else if (alike.has(word.at)) { got += weight * 0.5; missing.push(word.text); }
    else if (word.kind !== 'common') missing.push(word.text);
  }
  return { share: all ? Math.round((got / all) * 1000) / 1000 : 0, missing: [...new Set(missing)], accents };
}

/**
 * Tên riêng khác dấu: gõ "hồ Đa Quy" mà e-GP ghi "hồ Đa Quý". Trả đúng chữ e-GP đã ghi, không phải thì rỗng.
 * Từ nghề, chữ chung vẫn phải đúng dấu ("cống" không bao giờ là "công"); tên riêng phải đứng liền nhau và có từ hai chữ, hoặc đứng ngay cạnh từ nghề.
 */
export function otherAccents(texts, phrase) {
  const words = anatomy(phrase);
  if (words.length < 2 || words.every((word) => word.a === word.p) || !words.some((word) => word.kind === 'name')) return '';
  const list = (Array.isArray(texts) ? texts : [texts]).filter(Boolean).map((text) => String(text).normalize('NFC')), same = (have, want) => (want.kind === 'name' ? have.p === want.p : have.a === want.a);
  const find = (want) => { for (const text of list) { const have = wordsIn(text); for (let i = 0; i + want.length <= have.length; i++) if (want.every((word, j) => same(have[i + j], word))) return text.slice(have[i].at, have[i + want.length - 1].to); } return ''; };
  const whole = find(words);
  if (whole) return whole;
  const runs = nameRuns(phrase).filter((run) => run.length > 1), rest = words.filter((word) => word.kind !== 'name' && word.kind !== 'number');
  if (!runs.length || runs.flat().length < words.filter((word) => word.kind === 'name').length) return '';
  const found = runs.map(find);
  return found.every(Boolean) && rest.every((word) => find([word])) ? found.join(', ') : '';
}

/* ------------------------------------------------------------------ "Có phải anh tìm…" --- */
/** Mọi tên riêng (hai, ba chữ liền nhau viết hoa) có trong các tên máy đã gặp → Map khoá không dấu → {text, count}. */
export function gatherNames(names) {
  const map = new Map();
  const add = (words, source) => { const key = words.map((word) => word.p).join(' '), had = map.get(key); if (had) had.count++; else map.set(key, { key, sound: words.map((word) => soundKey(word.p)).join(' '), text: source.slice(words[0].at, words[words.length - 1].to), count: 1 }); };
  for (const name of names || []) {
    const source = String(name ?? '').normalize('NFC'), words = wordsIn(source);
    for (let i = 0; i + 1 < words.length; i++) {
      if (!words[i].cap || !words[i + 1].cap || words[i].to + 1 !== words[i + 1].at) continue;
      add(words.slice(i, i + 2), source);
      if (words[i + 2]?.cap && words[i + 1].to + 1 === words[i + 2].at) add(words.slice(i, i + 3), source);
    }
  }
  return map;
}
/** Tên gần giống nhất với các tên riêng trong cụm đã gõ. Trả các cụm đã sửa, có dấu; tên gõ đúng rồi thì không gợi ý gì. */
export function nearNames(phrase, vocabulary, limit = 3) {
  const source = String(phrase ?? '').normalize('NFC'), out = [];
  for (const run of nameRuns(source)) {
    const names = run.filter((word) => word.kind === 'name');
    if (names.length < 2 || names.length > 3) continue;
    const typed = names.map((word) => word.p).join(' '), sound = names.map((word) => soundKey(word.p)).join(' '), slack = typed.length > 9 ? 2 : 1;
    if (vocabulary.has(typed)) continue;                                  // máy đã gặp đúng tên này rồi: chữ không sai
    for (const one of vocabulary.values()) {
      if (one.key.split(' ').length !== names.length) continue;
      const far = one.sound === sound ? 0.5 : editDistance(typed, one.key, slack);
      if (far <= slack) out.push({ far, count: one.count, text: `${source.slice(0, names[0].at)}${one.text}${source.slice(names[names.length - 1].to)}` });
    }
  }
  return [...new Map(out.sort((a, b) => a.far - b.far || b.count - a.count).map((row) => [row.text, row])).values()].slice(0, limit).map((row) => row.text);
}

/* ------------------------------------------------------------------ chữ viết tắt trong nghề --- */
/** Cách viết khác của cả cụm khi có chữ tắt: "đường BTXM thôn 4" → "đường bê tông xi măng thôn 4". Không có thì rỗng. Chữ đứng cạnh số ("TL 725") là số hiệu đường, không đụng tới. */
export function spelledOut(phrase) {
  const source = String(phrase ?? '').normalize('NFC'), words = wordsOf(source); let out = '', at = 0, changed = false;
  words.forEach((word, i) => { const full = SHORT.get(word.p); if (!full || /^\d/.test(words[i + 1]?.p || '') || (words.length === 1 && word.p.length < 3)) return; out += source.slice(at, word.at) + full; at = word.to; changed = true; });
  return changed ? (out + source.slice(at)).replace(/\s+/g, ' ').trim() : '';
}

/* ------------------------------------------------------------------ điều nhớ kèm: giá, năm, tình trạng --- */
const NUM = '(\\d{1,4}(?:[.,]\\d{1,3})?)', UNIT = '\\s*(ty|ti|trieu)(?:\\s*(?:dong|vnd|d))?\\b(?!\\s+(?:le|trong|gia)\\b)';
const PRICE = [
  [new RegExp(`\\b(?:gia\\s+)?(?:tu\\s+)?${NUM}(?:\\s*(?:ty|ti|trieu))?\\s*(?:den|toi|-|–)\\s*${NUM}${UNIT}`), (m) => ({ min: money(m[1], m[3]), max: money(m[2], m[3]) })],
  [new RegExp(`\\b(?:gia\\s+)?(?:duoi|nho hon|be hon|toi da|khong qua|chua toi|chua den)\\s+${NUM}${UNIT}`), (m) => ({ min: 0, max: money(m[1], m[2]) })],
  [new RegExp(`\\b(?:gia\\s+)?(?:tren|lon hon|hon|toi thieu|it nhat|tu)\\s+${NUM}${UNIT}(?:\\s+tro len)?`), (m) => ({ min: money(m[1], m[2]), max: 0 })],
  // "khoảng 15 tỷ", "tầm 15 tỷ", hoặc chỉ "15 tỷ": nhớ mang máng nên lấy rộng 30% mỗi bên.
  [new RegExp(`\\b(?:gia\\s+)?(?:khoang|tam|chung|gan|co|do|tren duoi|xap xi)?\\s*${NUM}${UNIT}(?:\\s+(?:gi do|do lai|tro lai))?`), (m) => { const value = money(m[1], m[2]); return { min: Math.round(value * 0.7), max: Math.round(value * 1.3), about: value }; }]
];
const money = (text, unit) => Math.round(Number(String(text).replace(/^(\d+)[.,](\d+)$/, '$1.$2')) * (unit === 'trieu' ? 1e6 : 1e9)) || 0;
/* Tình trạng. Viết không dấu nên phải tránh "đầu tư", "đầu mối", "đấu nối"; câu dài xét trước. */
const NOT_DAU = '(?!\\s+(?:tu|moi|noi|nguon|cau))';
const STATE = [
  [new RegExp(`\\b(?:da\\s+)?(?:co\\s+)?ket qua(?:\\s+(?:trung thau|dau thau|lua chon nha thau|roi))*\\b|\\b(?:da\\s+)?trung thau(?:\\s+roi)?\\b|\\b(?:ai|don vi nao|cong ty nao|nha thau nao)\\s+trung(?:\\s+thau)?\\b`), { side: 'da', stage: 'DONE' }, 'đã có kết quả'],
  [new RegExp(`\\bda\\s+(?:mo thau|mo|dong thau|dau thau|dau${NOT_DAU})(?:\\s+(?:roi|xong))*(?=\\s|$)|\\bdau xong(?:\\s+roi)?\\b`), { side: 'da', stage: '' }, 'đã mở thầu'],
  [new RegExp(`\\b(?:sap(?:\\s+(?:toi|chuan bi|sua))?|chuan bi)\\s+(?:moi thau|moi|dau thau|dau${NOT_DAU})(?=\\s|$)|\\bchua moi(?:\\s+thau)?\\b`), { side: 'chua', stage: 'SOON' }, 'sắp mời thầu'],
  [new RegExp(`\\bdang (?:moi thau|moi|nhan ho so)(?=\\s|$)|\\bcon han(?:\\s+nop)?\\b`), { side: 'chua', stage: 'OPEN' }, 'đang mời thầu'],
  [new RegExp(`\\b(?:chua|sap)\\s+(?:mo thau|mo|dong thau|dau thau|dau${NOT_DAU})(?=\\s|$)`), { side: 'chua', stage: '' }, 'chưa mở thầu']
];
/** Chữ không dấu trùng thì xem lại dấu: người gõ có dấu mà ghi "đá dầu", "sắp đầu tư" thì không phải tình trạng gói thầu. */
const REAL = { da: 'đã', moi: 'mời', mo: 'mở', dau: 'đấu', dong: 'đóng', thau: 'thầu', sap: 'sắp', chua: 'chưa', trung: 'trúng', dang: 'đang', con: 'còn', han: 'hạn', qua: 'quả', ket: 'kết' };
const realAccents = (text) => wordsOf(text).every((word) => word.a === word.p || !REAL[word.p] || accentKey(REAL[word.p]) === word.a);

/**
 * Tách khỏi ô từ gợi ý những điều KHÔNG nằm trong tên công trình: giá, năm, tình trạng.
 * Trả { text: phần còn lại, view: {minPrice, maxPrice, year, side, stage}, said: [{kind, label}] }. Không thấy gì thì `said` rỗng và `text` giữ nguyên.
 */
export function readRemembered(value, { now = Date.now() } = {}) {
  let text = String(value ?? '').normalize('NFC').replace(/[ \t\u00a0]+/g, ' '); const view = {}, said = [];
  const cut = (match) => { const from = match.index, to = from + match[0].length, before = text.slice(0, from).replace(/\s*(?:,\s*)?(?:có\s+)?(?:giá|gia)?\s*$/iu, ''), after = text.slice(to); text = `${before}${before && after && !/^[\s,;]/.test(after) ? ' ' : ''}${after}`; };
  for (const [pattern, read] of PRICE) {
    const match = pattern.exec(foldSameLength(text)), range = match && read(match);
    // "công ty", "số 15 tỷ lệ": phải có số tiền thật và chữ "tỷ" đúng dấu nếu người dùng gõ có dấu.
    if (!match || !(range.min > 0 || range.max > 0) || (range.min && range.max && range.min > range.max) || /t[ỉịìí]|tỳ|tỵ/iu.test(text.slice(match.index, match.index + match[0].length))) continue;
    view.minPrice = range.min; view.maxPrice = range.max;
    said.push({ kind: 'price', label: range.about ? `giá khoảng ${moneyShort(range.about)}` : range.min && range.max ? `giá từ ${moneyShort(range.min)} đến ${moneyShort(range.max)}` : range.min ? `giá từ ${moneyShort(range.min)}` : `giá đến ${moneyShort(range.max)}` });
    cut(match); break;
  }
  for (const [pattern, state, label] of STATE) {
    const match = pattern.exec(foldSameLength(text));
    if (!match || !realAccents(text.slice(match.index, match.index + match[0].length))) continue;
    Object.assign(view, state); said.push({ kind: 'state', label }); cut(match); break;
  }
  // Một năm đứng riêng. "giai đoạn 2021-2025", "2025-2030" là tên chương trình, để nguyên trong tên.
  const years = [...foldSameLength(text).matchAll(/\b(?:trong\s+)?(?:nam\s+)?(20[12]\d)\b/g)], top = new Date(now).getUTCFullYear() + 1;
  if (years.length === 1 && Number(years[0][1]) <= top && !/(?:giai doan|den nam|tu nam|[-–/])\s*$/.test(foldSameLength(text).slice(0, years[0].index)) && !/^\s*[-–/]\s*\d/.test(text.slice(years[0].index + years[0][0].length))) {
    view.year = Number(years[0][1]); said.push({ kind: 'year', label: `năm ${view.year}` }); cut(years[0]);
  }
  const rest = text.replace(/\s+([,;])/g, '$1').replace(/([,;])(?:\s*[,;])+/g, '$1').replace(/\s+/g, ' ').replace(/^[\s,;:–-]+|[\s,;:–-]+$/g, '');
  return said.length ? { text: rest, view, said } : { text: String(value ?? ''), view: {}, said: [] };
}

/** Mã kế hoạch, mã thông báo mời thầu nằm lẫn trong đoạn chữ dán vào (tin Zalo, thư, văn bản). */
export const codesIn = (text) => [...new Set([...String(text ?? '').matchAll(/(?:^|[^A-Za-z0-9])((?:PL|IB)\d{10})(?!\d)/gi)].map((match) => match[1].toUpperCase()))];

/** Đoạn chữ chỉ có chữ chung ("Sửa chữa", "nâng cấp"): dấu phẩy đứng sau nó là dấu phẩy trong tên dự án, không phải "hoặc". */
export const isBare = (phrase) => anatomy(phrase).every((word) => word.kind === 'common' || word.kind === 'number');
/** Cụm vừa là loại công trình vừa không có tên riêng: "hồ chứa", "kè suối". */
export const isKindOnly = (phrase) => !nameRuns(phrase).length && Boolean(mainWork(phrase) || worksInRow(phrase).length);
