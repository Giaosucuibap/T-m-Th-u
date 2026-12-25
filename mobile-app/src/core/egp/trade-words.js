/* ============================================================================
 *  TỪ NGHỀ THỦY LỢI (4.26.0) — dùng cho chấm điểm và cho ô "từ gợi ý"
 *
 *  Đo ngày 25/12/2026 trên 25 gói xây lắp thật ở Lâm Đồng, cách chấm cũ: gói đèn chiếu sáng 70 điểm, gói tràn xả lũ hồ chứa 61.
 *  Hai nguyên nhân: "công" trong "thi công" bị tính là "cống", và mọi từ khoá nặng như nhau.
 *
 *  Bảng này viết theo cách gọi công trình trong nghề, KHÔNG rút ra từ mẫu 25 gói đó (chỉnh theo mẫu rồi lại đo trên mẫu thì
 *  số nào cũng đẹp). Thêm từ thì thêm ở đây; không cần sửa chỗ nào khác.
 * ========================================================================== */
import { hasPhrase, wordsOf, accentKey, plainKey, splitPhrases, intended } from './text-match.js';

/* Mỗi nhóm: từ gọi công trình (`words`) và từ gần nghĩa gợi ý thêm khi người dùng gõ một từ của nhóm (`near`). */
export const TRADE_GROUPS = Object.freeze([
  { id: 'ho-dap', label: 'Hồ chứa', words: ['hồ chứa nước', 'hồ chứa', 'hồ thủy lợi', 'hồ', 'lòng hồ', 'cụm đầu mối', 'đầu mối'], near: ['hồ chứa', 'đập', 'tràn xả lũ', 'cụm đầu mối'] },
  { id: 'dap', label: 'Đập', words: ['đập dâng', 'đập đất', 'thân đập', 'mái đập', 'đập', 'tràn xả lũ', 'tràn'], near: ['đập', 'hồ chứa', 'tràn xả lũ', 'cống lấy nước'] },
  { id: 'chong-tham', label: 'Khoan phụt chống thấm', words: ['khoan phụt', 'chống thấm', 'phụt vữa', 'xử lý thấm'], near: ['khoan phụt', 'chống thấm', 'đập', 'hồ chứa'] },
  { id: 'ke', label: 'Kè, chống sạt lở', words: ['kè', 'chống sạt lở', 'sạt lở', 'bảo vệ bờ', 'gia cố bờ', 'chỉnh trị'], near: ['kè', 'chống sạt lở', 'bảo vệ bờ', 'tường chắn'] },
  { id: 'kenh', label: 'Kênh mương', words: ['kênh mương', 'kênh', 'mương', 'thủy lợi nội đồng', 'thủy nông', 'tưới tiêu', 'tưới'], near: ['kênh mương', 'thủy lợi', 'cống', 'trạm bơm'] },
  { id: 'cong', label: 'Cống', words: ['cống hộp', 'cống tiêu', 'cống lấy nước', 'cống ngăn mặn', 'cống', 'cửa van'], near: ['cống', 'kênh mương', 'thoát nước'] },
  { id: 'tram-bom', label: 'Trạm bơm', words: ['trạm bơm'], near: ['trạm bơm', 'kênh mương', 'cấp nước'] },
  { id: 'de-song', label: 'Đê, sông, suối', words: ['đê điều', 'đê bao', 'đê', 'sông', 'suối', 'nạo vét', 'khơi thông', 'thoát lũ', 'tiêu úng', 'ngập úng', 'ngập lụt', 'phòng chống thiên tai', 'khắc phục thiên tai', 'hậu quả thiên tai'], near: ['nạo vét', 'thoát lũ', 'kè', 'sạt lở'] },
  { id: 'thuy-loi', label: 'Thủy lợi', words: ['thủy lợi'], near: ['thủy lợi', 'kênh mương', 'hồ chứa', 'trạm bơm'] },
  { id: 'cap-nuoc', label: 'Cấp nước', words: ['cấp nước', 'nước sạch', 'nước sinh hoạt', 'tuyến ống'], near: ['cấp nước', 'nước sạch', 'đường ống', 'trạm bơm'] }
]);
const WATER = Object.freeze(TRADE_GROUPS.flatMap((group) => group.words));
const WATER_KEYS = new Set(WATER.map((word) => wordsOf(word).map((w) => w.a).join(' ')));
export const isWaterWord = (phrase) => WATER_KEYS.has(wordsOf(intended(phrase)).map((w) => w.a).join(' '));

/** Từ gọi công trình CHÍNH trong một cụm người dùng gõ: "kè suối Đạ Tẻh" → "kè" (suối là chỗ đứng, không phải công trình). */
export function mainWork(phrase) {
  for (const group of TRADE_GROUPS) { const hit = phraseHits(phrase, group.words)[0]; if (hit) return hit; }
  return '';
}

/* Từ một âm tiết mà bỏ dấu thì trùng chữ hồ sơ nào cũng có ("kè"/"kế hoạch", "cống"/"thi công", "hồ"/"hồ sơ"). e-GP trả về quá nhiều thì hỏi
   thêm các cụm hay gặp chứa đúng từ đó, thay vì đọc hàng nghìn bản ghi lẫn. Cách gọi trong nghề, không rút từ mẫu nào. */
const SPREAD = new Map(Object.entries({
  'kè': ['kè chống sạt lở', 'kè bảo vệ', 'kè suối', 'kè sông', 'bờ kè', 'kè chắn'], 'cống': ['cống hộp', 'cống lấy nước', 'cống tiêu', 'cống thoát nước', 'cống qua đường', 'cống ngăn mặn'],
  'hồ': ['hồ chứa', 'hồ nước', 'hồ đập', 'hồ thủy lợi', 'lòng hồ'], 'đập': ['đập dâng', 'đập đất', 'hồ đập', 'đập tràn', 'thân đập'], 'tràn': ['tràn xả lũ', 'đập tràn', 'tràn liên hợp'],
  'đê': ['đê bao', 'tuyến đê', 'đê điều', 'đê biển', 'đê sông'], 'cầu': ['cầu dân sinh', 'cầu bê tông', 'cầu qua suối', 'cầu đường'], 'suối': ['kè suối', 'nạo vét suối', 'bờ suối'], 'sông': ['kè sông', 'bờ sông', 'nạo vét sông']
}).map(([word, phrases]) => [accentKey(word), Object.freeze(phrases)]));
export const spreadWords = (phrase) => { const words = wordsOf(intended(phrase)); return words.length === 1 ? SPREAD.get(words[0].a) || [] : []; };

/** Các cụm có mặt trong đoạn chữ, cụm dài trước; "kênh mương" đã khớp thì không đếm thêm "kênh". */
export function phraseHits(texts, phrases) {
  const unique = new Map();
  for (const phrase of phrases || []) { const key = wordsOf(phrase).map((w) => w.a).join(' '); if (key && !unique.has(key)) unique.set(key, String(phrase).trim()); }
  const hits = [];
  for (const [key, label] of [...unique].sort((a, b) => b[0].split(' ').length - a[0].split(' ').length || b[0].length - a[0].length)) {
    if (hits.some((hit) => ` ${hit.key} `.includes(` ${key} `)) || !hasPhrase(texts, label)) continue;
    hits.push({ key, label });
  }
  return hits.map((hit) => hit.label);
}
/** Từ gọi công trình thủy lợi có trong tên gói / tên dự án. */
export const waterHits = (texts) => phraseHits(texts, WATER);
/** Cấu hình của người dùng có nói tới thủy lợi không: có thì mới cộng thêm cho nghề này. */
export function wantsWater(settings = {}) {
  return waterHits([settings.requirementText, ...(settings.positiveKeywords || [])].filter(Boolean)).length > 0;
}

/* CHỮ KHÔNG NÓI LÊN LOẠI CÔNG TRÌNH. Tên gói chỉ gồm những chữ này ("Gói thầu số 4 Thi công xây dựng công trình") là tên chung chung:
   muốn biết làm gì phải xem tên dự án. Cũng dùng để không cộng điểm "giống yêu cầu" cho các chữ gói nào cũng có.
   Cụm chung xét TRƯỚC từng chữ: "vệ sinh môi trường" là chữ chung, nhưng "trường" trong "trường học" thì không. */
const GENERIC_PHRASES = ['an toàn giao thông', 'an toàn lao động', 'vệ sinh môi trường', 'bảo vệ môi trường', 'lựa chọn nhà thầu', 'nhà thầu', 'trang thiết bị', 'chi phí khác', 'cơ sở hạ tầng'].map((phrase) => wordsOf(phrase).map((w) => w.a));
const GENERIC = new Set(('gói thầu số thi công xây dựng xây lắp lắp đặt công trình hạng mục toàn bộ chi phí thiết bị dự phòng và cùng các của thuộc dự án đầu tư phần chính phụ trợ cung cấp mua sắm thực hiện '
  + 'theo tại trên địa bàn tỉnh thành phố huyện xã phường thôn ấp khu vực giai đoạn đợt năm bổ sung điều chỉnh trừ còn lại khác hoàn thiện hoàn thành nâng cấp sửa chữa cải tạo mở rộng làm mới bảo đảm '
  + 'ưu tiên việc cần tìm loại từ đến trong ngoài với để là có những khối lượng kế hoạch tc xl tb tbxl cptb').split(' ').map(accentKey));
const GENERIC_PLAIN = new Set([...GENERIC].map((key) => plainKey(key)));
/** Các từ còn lại sau khi bỏ cụm chung và chữ chung. Tên ghi hoàn toàn không dấu thì so không dấu. */
function specificWords(text) {
  const words = wordsOf(text), plain = words.every((w) => w.a === w.p), side = plain ? 'p' : 'a', dropped = new Set();
  for (const phrase of GENERIC_PHRASES) {
    const keys = plain ? phrase.map(plainKey) : phrase;
    for (let i = 0; i + keys.length <= words.length; i++) if (keys.every((key, j) => words[i + j][side] === key)) for (let j = 0; j < keys.length; j++) dropped.add(i + j);
  }
  return words.filter((w, i) => !dropped.has(i) && !/^\d/.test(w.p) && w.p.length >= 2 && !(plain ? GENERIC_PLAIN : GENERIC).has(w[side]));
}
/** Tên gói không cho biết làm công trình gì (chỉ có chữ chung, số, mã gói). */
export const isVagueTitle = (name) => specificWords(name).length === 0;
/** Các từ đáng kể của một đoạn mô tả (bỏ chữ chung, số), so có dấu; để chấm "giống yêu cầu". */
export function meaningfulWords(text) {
  const source = String(text ?? '').normalize('NFC');
  return [...new Map(specificWords(source).map((w) => [w.a, { ...w, text: source.slice(w.at, w.to).toLowerCase() }])).values()];
}

/** Chủ đầu tư chuyên ngành thủy lợi: tên gói chung chung mà chủ đầu tư là đơn vị này thì vẫn đáng xem. */
export const isWaterOwner = (name) => ['thủy lợi', 'thủy nông', 'đê điều', 'phòng chống thiên tai', 'hồ chứa'].some((phrase) => hasPhrase(name, phrase));

/** Từ gần nghĩa nên tìm thêm, theo các từ người dùng đã gõ (bỏ những từ đã có). */
export function nearWords(typed, limit = 5) {
  const phrases = splitPhrases(typed).map(intended), have = new Set(phrases.map((phrase) => wordsOf(phrase).map((w) => w.a).join(' '))), out = [];
  for (const group of TRADE_GROUPS) {
    if (!phrases.some((phrase) => group.words.some((word) => hasPhrase(phrase, word)))) continue;
    for (const word of group.near) { const key = wordsOf(word).map((w) => w.a).join(' '); if (!have.has(key) && !out.includes(word)) out.push(word); }
  }
  return out.slice(0, limit);
}
